// Professional: create / edit / delete projects, upload evidence, request review.
import { requireAuth } from "../auth.js";
import { listMyProjects, saveProject, deleteProject, uploadEvidence, deleteEvidence, openEvidence, validateFile, requestProjectReview, getProfessionalProfile } from "../api.js";
import { ALLOWED_FILE_TYPES } from "../supabase.js";
import { $, $$, esc, toast, friendlyError, setBusy, parseSkills, isHttpUrl, loadingHtml, emptyHtml, badge, reviewHtml, fmtDate, openDialog, closeDialog, confirmAction, safeUrl, getProjectImage } from "../ui.js";

const app = $("#app");
app.innerHTML = loadingHtml();
const me = await requireAuth(["professional"], app);
let projects = [], hasProfile = false;
if (me) await load();

async function load() {
  try {
    [projects, hasProfile] = await Promise.all([listMyProjects(me.id), getProfessionalProfile(me.id).then(Boolean)]);
  } catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; return; }
  render();
}

function statusBadge(p) {
  if (p.review) return badge("reviewed");
  if (p.pendingSubmission) return badge("pending");
  return badge("self");
}

function render() {
  app.innerHTML = `<div class="stack">
    <div class="row between"><div><h1>Projects</h1>
      <p class="muted" style="margin:0">Add real work, attach evidence, then request a review.</p></div>
      <button class="btn btn-primary" id="new" type="button">Add project</button></div>
    ${hasProfile ? "" : `<div class="alert alert-info">Tip: <a href="profile-edit.html">create your profile</a> so you can make projects public.</div>`}
    <div id="list" class="stack">${projects.length ? projects.map(card).join("") : emptyHtml("No projects yet", "Add your first project to start building evidence.")}</div>
  </div>
  <dialog id="dlg" aria-labelledby="dlg-title"><div class="dialog-body" id="dlg-body"></div></dialog>`;
  $("#new").addEventListener("click", () => openForm(null));
  $$("[data-act]").forEach((b) => b.addEventListener("click", () => handle(b.dataset.act, b.dataset.id, b.dataset.file, b)));
}

function card(p) {
  const url = safeUrl(p.project_url);
  const img = getProjectImage(p, p.files);
  const files = p.files.map((f) => `<li><span>${esc(f.file_name)} <span class="muted small">(${(f.size_bytes / 1024).toFixed(0)} KB)</span></span>
      <span class="row"><button class="btn btn-secondary btn-sm" data-act="open-file" data-file="${f.id}" data-id="${p.id}" type="button">Open</button>
      <button class="btn btn-danger btn-sm" data-act="del-file" data-file="${f.id}" data-id="${p.id}" type="button">Remove</button></span></li>`).join("");
  return `<article class="card project-card ${img ? "has-media" : ""}" aria-label="${esc(p.title)}">
    ${img ? `<div class="project-media"><a href="${esc(img.url)}" target="_blank" rel="noopener noreferrer" title="View full image"><img src="${esc(img.url)}" alt="${esc(img.alt)}" class="project-img" loading="lazy" onerror="this.closest('.project-media').style.display='none'"></a></div>` : ""}
    <div class="project-body">
      <div class="row between"><h3 style="margin:0">${esc(p.title)}</h3>
        <span class="row">${statusBadge(p)} ${p.is_public ? badge("public") : badge("private")}</span></div>
      <p class="small muted">Added ${fmtDate(p.created_at)}${p.pendingSubmission ? ` · review requested ${fmtDate(p.pendingSubmission.submitted_at)}` : ""}</p>
      <p style="white-space:pre-wrap">${esc(p.description)}</p>
      ${url ? `<p class="small"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></p>` : ""}
      <div>${p.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join("")}</div>
      ${files ? `<ul class="file-list">${files}</ul>` : `<p class="small muted">No evidence files attached.</p>`}
      ${reviewHtml(p.review)}
      <div class="row" style="margin-top:.75rem">
        <button class="btn btn-secondary btn-sm" data-act="edit" data-id="${p.id}" type="button">Edit / add files</button>
        ${p.review || p.pendingSubmission ? "" : `<button class="btn btn-primary btn-sm" data-act="request" data-id="${p.id}" type="button">Request review</button>`}
        ${p.review && !p.pendingSubmission ? `<button class="btn btn-secondary btn-sm" data-act="request" data-id="${p.id}" type="button">Request new review</button>` : ""}
        <button class="btn btn-danger btn-sm" data-act="delete" data-id="${p.id}" type="button">Delete</button>
      </div>
    </div>
  </article>`;
}

async function handle(act, id, fileId, btn) {
  const p = projects.find((x) => x.id === id);
  try {
    if (act === "edit") return openForm(p);
    if (act === "open-file") return await openEvidence(p.files.find((f) => f.id === fileId));
    if (act === "del-file") {
      if (!(await confirmAction("Remove this file?"))) return;
      setBusy(btn, true, "Removing…");
      await deleteEvidence(p.files.find((f) => f.id === fileId)); toast("File removed."); return await load();
    }
    if (act === "delete") {
      if (!(await confirmAction(`Delete “${p.title}” and its evidence files? This can't be undone.`))) return;
      setBusy(btn, true, "Deleting…");
      await deleteProject(id, p.files); toast("Project deleted."); return await load();
    }
    if (act === "request") {
      if (!(await confirmAction("Send this project to a reviewer? Reviews are final once saved, so make sure your description and files are ready."))) return;
      setBusy(btn, true, "Requesting…");
      await requestProjectReview(me.id, id); toast("Review requested."); return await load();
    }
  } catch (e) { setBusy(btn, false); toast(friendlyError(e), "error"); }
}

function openForm(p) {
  const types = Object.values(ALLOWED_FILE_TYPES).join(", ");
  $("#dlg-body").innerHTML = `<h2 id="dlg-title">${p ? "Edit project" : "Add project"}</h2><div id="fmsg"></div>
    <form id="pform" novalidate>
      <div class="field"><label for="p-title">Title</label><input id="p-title" type="text" maxlength="140" required value="${esc(p?.title || "")}"></div>
      <div class="field"><label for="p-desc">Description</label><textarea id="p-desc" maxlength="4000" required placeholder="What did you build, what was your role, which tools did you use?">${esc(p?.description || "")}</textarea></div>
      <div class="field"><label for="p-url">Project link (optional)</label><input id="p-url" type="url" placeholder="https://" value="${esc(p?.project_url || "")}"></div>
      <div class="field"><label for="p-skills">Skills used</label><input id="p-skills" type="text" placeholder="HTML, CSS, Figma" value="${esc((p?.skills || []).join(", "))}"></div>
      <div class="field"><label for="p-files">Evidence files (optional)</label><input id="p-files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.zip">
        <div class="hint">${types}. Max 5 MB each. Files are private until the project is public.</div></div>
      <div class="field"><label class="check"><input id="p-public" type="checkbox" ${p?.is_public ? "checked" : ""} ${hasProfile ? "" : "disabled"}>
        <span>Show on my public profile${hasProfile ? "" : " (create your profile first)"}<br><span class="hint">Employers only see reviewed feedback and files once your profile and this project are public.</span></span></label></div>
      <div class="row"><button class="btn btn-primary" type="submit">${p ? "Save changes" : "Add project"}</button>
        <button class="btn btn-secondary" type="button" id="cancel">Cancel</button></div>
    </form>`;
  $("#cancel").addEventListener("click", () => closeDialog("dlg"));
  $("#pform").addEventListener("submit", (e) => submitForm(e, p));
  openDialog("dlg");
}

async function submitForm(e, p) {
  e.preventDefault();
  const msg = $("#fmsg"), btn = e.submitter;
  const fields = {
    title: $("#p-title").value.trim(), description: $("#p-desc").value.trim(),
    project_url: $("#p-url").value.trim() || null, skills: parseSkills($("#p-skills").value),
    is_public: $("#p-public").checked,
  };
  const files = [...$("#p-files").files];
  const problems = [];
  if (fields.title.length < 3) problems.push("Title needs at least 3 characters.");
  if (fields.description.length < 10) problems.push("Description needs at least 10 characters.");
  if (fields.project_url && !isHttpUrl(fields.project_url)) problems.push("Project link must start with http:// or https://.");
  files.forEach((f) => { const m = validateFile(f); if (m) problems.push(`${f.name}: ${m}`); });
  if (problems.length) { msg.innerHTML = `<div class="alert alert-error" role="alert">${problems.map(esc).join("<br>")}</div>`; return; }
  setBusy(btn, true, "Saving…");
  try {
    const saved = await saveProject(me.id, p?.id, fields);
    const failed = [];
    for (const f of files) {
      try { await uploadEvidence(me.id, f, { projectId: saved.id }); } catch (err) { failed.push(`${f.name}: ${friendlyError(err)}`); }
    }
    if (failed.length) { await load(); msg.innerHTML = `<div class="alert alert-error" role="alert">Project saved, but some files failed:<br>${failed.map(esc).join("<br>")}</div>`; setBusy(btn, false); return; }
    await load(); closeDialog("dlg"); toast(p ? "Project updated." : "Project added.");
  } catch (err) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))}</div>`; setBusy(btn, false);
  }
}
