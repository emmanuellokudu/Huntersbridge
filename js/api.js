// Data access layer. Every call goes through Supabase; access control lives in RLS.
import { supabase, EVIDENCE_BUCKET, MAX_FILE_BYTES, ALLOWED_FILE_TYPES } from "./supabase.js";

const unwrap = ({ data, error }) => { if (error) throw error; return data; };
const one = (v) => (Array.isArray(v) ? v[0] || null : v || null);

function isImage(f) {
  const mime = (f?.mime_type || "").toLowerCase();
  if (mime.startsWith("image/")) return true;
  const name = (f?.file_name || f?.name || "").toLowerCase();
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(name);
}

export async function attachSignedUrls(files) {
  if (!files || !files.length || !supabase) return files;
  const imgFiles = files.filter(isImage);
  if (!imgFiles.length) return files;
  try {
    const paths = imgFiles.map((f) => f.storage_path);
    const { data, error } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrls(paths, 3600);
    if (!error && Array.isArray(data)) {
      const map = new Map(data.filter((item) => item && item.signedUrl).map((item) => [item.path, item.signedUrl]));
      for (const f of imgFiles) {
        if (map.has(f.storage_path)) f.signedUrl = map.get(f.storage_path);
      }
    }
  } catch (e) {
    console.warn("Huntersbridge: unable to sign evidence image URLs", e);
  }
  return files;
}

// ---------- Professional profile ----------
export async function getProfessionalProfile(uid) {
  return unwrap(await supabase.from("professional_profiles").select("*").eq("user_id", uid).maybeSingle());
}

export async function saveProfessionalProfile(uid, fields) {
  try {
    return unwrap(await supabase.from("professional_profiles")
      .upsert({ user_id: uid, ...fields }, { onConflict: "user_id" }).select().single());
  } catch (err) {
    if (err && err.message && (err.message.includes("linkedin_url") || err.message.includes("avatar_url"))) {
      const fallback = { ...fields };
      if (!fallback.contact_link && fallback.linkedin_url) fallback.contact_link = fallback.linkedin_url;
      delete fallback.linkedin_url;
      delete fallback.avatar_url;
      return unwrap(await supabase.from("professional_profiles")
        .upsert({ user_id: uid, ...fallback }, { onConflict: "user_id" }).select().single());
    }
    throw err;
  }
}

export async function getPrivateDetails(uid) {
  return unwrap(await supabase.from("profile_private").select("*").eq("user_id", uid).maybeSingle());
}

export async function savePrivateDetails(uid, fields) {
  return unwrap(await supabase.from("profile_private")
    .upsert({ user_id: uid, ...fields }, { onConflict: "user_id" }).select().single());
}

export async function updateAccountName(uid, fullName, organisation) {
  return unwrap(await supabase.from("profiles")
    .update({ full_name: fullName, organisation: organisation || null }).eq("id", uid).select().single());
}

// ---------- Projects ----------
export async function listMyProjects(uid) {
  const projects = unwrap(await supabase.from("projects").select("*").eq("user_id", uid).order("created_at", { ascending: false }));
  if (!projects.length) return [];
  const ids = projects.map((p) => p.id);
  const subs = unwrap(await supabase.from("submissions")
    .select("id, project_id, status, submitted_at, reviews(*)").eq("kind", "project").in("project_id", ids)
    .order("submitted_at", { ascending: false }));
  const files = unwrap(await supabase.from("evidence_files").select("*").in("project_id", ids).order("created_at"));
  await attachSignedUrls(files);
  return projects.map((p) => {
    const psubs = subs.filter((s) => s.project_id === p.id);
    const latest = psubs[0] || null;
    const reviewedSub = psubs.find((s) => s.status === "reviewed") || null;
    return {
      ...p,
      files: files.filter((f) => f.project_id === p.id),
      pendingSubmission: psubs.find((s) => s.status === "pending") || null,
      review: reviewedSub ? one(reviewedSub.reviews) : null,
      latestSubmission: latest,
    };
  });
}

export async function saveProject(uid, id, fields) {
  if (id) return unwrap(await supabase.from("projects").update(fields).eq("id", id).select().single());
  return unwrap(await supabase.from("projects").insert({ user_id: uid, ...fields }).select().single());
}

export async function deleteProject(id, files = []) {
  if (files.length) await supabase.storage.from(EVIDENCE_BUCKET).remove(files.map((f) => f.storage_path));
  unwrap(await supabase.from("projects").delete().eq("id", id));
}

// ---------- Evidence files ----------
export function validateFile(file) {
  if (!file) return "Choose a file first.";
  if (!ALLOWED_FILE_TYPES[file.type]) return `Unsupported file type. Allowed: ${Object.values(ALLOWED_FILE_TYPES).join(", ")}.`;
  if (file.size > MAX_FILE_BYTES) return "File is too large (maximum 5 MB).";
  if (file.size === 0) return "That file is empty.";
  return null;
}

export async function uploadEvidence(uid, file, { projectId = null, submissionId = null }) {
  const problem = validateFile(file);
  if (problem) throw new Error(problem);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-100);
  const path = `${uid}/${crypto.randomUUID()}-${safeName}`;
  const up = await supabase.storage.from(EVIDENCE_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw up.error;
  const ins = await supabase.from("evidence_files").insert({
    user_id: uid, project_id: projectId, submission_id: submissionId,
    storage_path: path, file_name: file.name.slice(0, 200), mime_type: file.type, size_bytes: file.size,
  }).select().single();
  if (ins.error) {
    await supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    throw ins.error;
  }
  return ins.data;
}

export async function deleteEvidence(file) {
  const rm = await supabase.storage.from(EVIDENCE_BUCKET).remove([file.storage_path]);
  if (rm.error) throw rm.error;
  unwrap(await supabase.from("evidence_files").delete().eq("id", file.id));
}

export async function openEvidence(file) {
  const { data, error } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(file.storage_path, 300);
  if (error) throw error;
  window.open(data.signedUrl, "_blank", "noopener");
}

// ---------- Assessments & submissions ----------
export async function listAssessments() {
  return unwrap(await supabase.from("assessments").select("*").eq("is_active", true).order("created_at"));
}

export async function requestProjectReview(uid, projectId) {
  return unwrap(await supabase.from("submissions")
    .insert({ user_id: uid, kind: "project", project_id: projectId }).select().single());
}

export async function submitAssessment(uid, { assessmentId, responseText, linkUrl, sharePublicly }) {
  return unwrap(await supabase.from("submissions").insert({
    user_id: uid, kind: "assessment", assessment_id: assessmentId,
    response_text: responseText || null, link_url: linkUrl || null, share_publicly: !!sharePublicly,
  }).select().single());
}

export async function listMySubmissions(uid) {
  const rows = unwrap(await supabase.from("submissions")
    .select("*, assessments(title, skill_area), projects(title), reviews(*)")
    .eq("user_id", uid).order("submitted_at", { ascending: false }));
  if (!rows.length) return [];
  const files = unwrap(await supabase.from("evidence_files").select("*").in("submission_id", rows.map((r) => r.id)));
  return rows.map((r) => ({ ...r, review: one(r.reviews), files: files.filter((f) => f.submission_id === r.id) }));
}

export async function setSubmissionShare(id, share) {
  unwrap(await supabase.from("submissions").update({ share_publicly: share }).eq("id", id));
}

export async function withdrawSubmission(id, files = []) {
  if (files.length) await supabase.storage.from(EVIDENCE_BUCKET).remove(files.map((f) => f.storage_path));
  unwrap(await supabase.from("submissions").delete().eq("id", id));
}

// ---------- Reviewer ----------
export async function listQueue(status) {
  const rows = unwrap(await supabase.from("submissions")
    .select("id, kind, status, submitted_at, user_id, profiles(full_name), assessments(title, skill_area), projects(title), reviews(reviewed_at, overall)")
    .eq("status", status).order("submitted_at", { ascending: status === "pending" }));
  return rows.map((r) => ({ ...r, review: one(r.reviews) }));
}

export async function getSubmissionForReview(id) {
  const s = unwrap(await supabase.from("submissions")
    .select("*, profiles(full_name), assessments(title, skill_area, instructions), projects(*), reviews(*)")
    .eq("id", id).maybeSingle());
  if (!s) return null;
  const projectFiles = s.project_id
    ? unwrap(await supabase.from("evidence_files").select("*").eq("project_id", s.project_id)) : [];
  const subFiles = unwrap(await supabase.from("evidence_files").select("*").eq("submission_id", id));
  const allFiles = [...projectFiles, ...subFiles];
  await attachSignedUrls(allFiles);
  return { ...s, review: one(s.reviews), project: one(s.projects), files: allFiles };
}

export async function submitReview(reviewerId, submissionId, form) {
  return unwrap(await supabase.from("reviews").insert({
    submission_id: submissionId, reviewer_id: reviewerId, ...form,
  }).select().single());
}

// ---------- Public / employer ----------
export async function listPublicProfiles(search = "") {
  let selectCols = "slug, display_name, headline, location, skills, availability, avatar_url, user_id, bio, experience, education, work_preference, languages";
  let q = supabase.from("professional_profiles")
    .select(selectCols).eq("is_public", true)
    .order("updated_at", { ascending: false }).limit(200);
  let res = await q;
  if (res.error && res.error.message && res.error.message.includes("avatar_url")) {
    selectCols = "slug, display_name, headline, location, skills, availability, user_id, bio, experience, education, work_preference, languages";
    let fallbackQ = supabase.from("professional_profiles")
      .select(selectCols).eq("is_public", true)
      .order("updated_at", { ascending: false }).limit(200);
    res = await fallbackQ;
    if (res.error && res.error.message && (res.error.message.includes("work_preference") || res.error.message.includes("languages"))) {
      res = await supabase.from("professional_profiles")
        .select("slug, display_name, headline, location, skills, availability, user_id, bio").eq("is_public", true)
        .order("updated_at", { ascending: false }).limit(200);
    }
  }
  let rows = unwrap(res);
  const clean = (search || "").trim();
  if (clean) {
    const words = clean.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((p) => {
      const text = [
        p.display_name,
        p.headline,
        p.location,
        p.bio,
        p.experience,
        p.education,
        p.availability,
        p.work_preference,
        ...(Array.isArray(p.skills) ? p.skills : []),
        ...(Array.isArray(p.languages) ? p.languages : []),
      ].filter(Boolean).join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }
  return rows.slice(0, 60);
}

export async function getPublicProfile(slug) {
  const pp = unwrap(await supabase.from("professional_profiles").select("*").eq("slug", slug).eq("is_public", true).maybeSingle());
  if (!pp) return null;
  const projects = unwrap(await supabase.from("projects").select("*").eq("user_id", pp.user_id).eq("is_public", true).order("created_at", { ascending: false }));
  const projectIds = new Set(projects.map((p) => p.id));
  const allSubs = unwrap(await supabase.from("submissions")
    .select("*, assessments(title, skill_area)").eq("user_id", pp.user_id).eq("status", "reviewed"));
  // RLS already limits what visitors get; this also keeps an owner/reviewer viewing the page honest.
  const subs = allSubs.filter((s) => (s.kind === "assessment" ? s.share_publicly : projectIds.has(s.project_id)));
  const subIds = subs.map((s) => s.id);
  const reviews = subIds.length ? unwrap(await supabase.from("reviews").select("*").in("submission_id", subIds)) : [];
  const fileFilters = [];
  if (projectIds.size) fileFilters.push(`project_id.in.(${[...projectIds].join(",")})`);
  if (subIds.length) fileFilters.push(`submission_id.in.(${subIds.join(",")})`);
  const files = fileFilters.length ? unwrap(await supabase.from("evidence_files").select("*").or(fileFilters.join(","))) : [];
  await attachSignedUrls(files);
  return { profile: pp, projects, submissions: subs, reviews, files };
}

// ---------- Avatars & Performance Ratings ----------
export async function uploadAvatar(uid, file) {
  if (!file) throw new Error("No image file provided.");
  if (!/^image\/(png|jpe?g|webp|gif)/i.test(file.type)) {
    throw new Error("Please select an image file (PNG, JPG, or WebP).");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Profile picture must be under 5 MB.");
  }

  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${uid}/avatar-${Date.now()}.${ext}`;

  // Attempt storage bucket upload
  try {
    const up = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
    if (!up.error) {
      const pub = supabase.storage.from("avatars").getPublicUrl(path);
      if (pub?.data?.publicUrl) return pub.data.publicUrl;
    }
  } catch (e) {
    console.warn("Storage upload fallback:", e);
  }

  // Graceful fallback: data URL
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export async function listPerformanceRatings(targetId) {
  if (!targetId) return [];
  try {
    const { data, error } = await supabase
      .from("performance_ratings")
      .select("id, rater_id, target_id, rating, review_title, review_text, created_at, profiles:rater_id (full_name, organisation, role, avatar_url)")
      .eq("target_id", targetId)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Could not list ratings:", error.message);
      return [];
    }
    return data || [];
  } catch {
    return [];
  }
}

export async function listAllPerformanceRatings() {
  try {
    const { data, error } = await supabase
      .from("performance_ratings")
      .select("target_id, rating");
    if (error) return [];
    return data || [];
  } catch {
    return [];
  }
}

export async function submitPerformanceRating({ targetId, rating, reviewTitle = null, reviewText = null }) {
  const user = (await supabase.auth.getUser())?.data?.user;
  if (!user) throw new Error("Please log in to submit a rating.");
  if (user.id === targetId) throw new Error("You cannot rate your own profile.");

  const payload = {
    rater_id: user.id,
    target_id: targetId,
    rating: Number(rating),
    review_title: reviewTitle?.trim() || null,
    review_text: reviewText?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("performance_ratings")
    .upsert(payload, { onConflict: "rater_id, target_id" })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export function computeAverageRating(ratings = []) {
  if (!ratings || !ratings.length) return { average: null, count: 0, isTop: false };
  const sum = ratings.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  const average = sum / ratings.length;
  const isTop = average >= 4.5 && ratings.length >= 1;
  return { average, count: ratings.length, isTop };
}
