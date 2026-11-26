// Professional profile details (profile.html?u=<slug>). Requires login; shows public content when is_public.
import { requireAuth } from "../auth.js";
import { getPublicProfile, openEvidence } from "../api.js";
import { $, $$, esc, toast, friendlyError, loadingHtml, emptyHtml, badge, reviewHtml, fmtDate, safeUrl, pageHref, getProjectImage } from "../ui.js";

const app = $("#app");
const slug = new URLSearchParams(location.search).get("u");

app.innerHTML = loadingHtml();
const me = await requireAuth(null, app);
if (me) {
  if (!slug) app.innerHTML = emptyHtml("No profile specified", "Use a link like profile.html?u=name.", `<a class="btn btn-primary" href="${pageHref("browse.html")}">Browse talent</a>`);
  else load();
}

async function load() {
  app.innerHTML = loadingHtml();
  let data;
  try { data = await getPublicProfile(slug); } catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; return; }
  if (!data) { app.innerHTML = emptyHtml("Profile not found", "This profile doesn't exist or is not public.", `<a class="btn btn-primary" href="${pageHref("browse.html")}">Browse talent</a>`); return; }
  const { profile: p, projects, submissions, reviews, files } = data;
  document.title = `${p.display_name} · TalentBridge`;
  const reviewFor = (sid) => reviews.find((r) => r.submission_id === sid);
  const filesFor = (pred) => files.filter(pred);
  const reviewedByProject = new Map(submissions.filter((s) => s.kind === "project").map((s) => [s.project_id, s]));
  const reviewedProjects = projects.filter((x) => reviewedByProject.has(x.id));
  const unreviewedProjects = projects.filter((x) => !reviewedByProject.has(x.id));
  const assessments = submissions.filter((s) => s.kind === "assessment");
  const portfolio = safeUrl(p.portfolio_url), contact = safeUrl(p.contact_link);

  const fileList = (list) => list.length ? `<ul class="file-list">${list.map((f) => `<li><span>${esc(f.file_name)}</span><button class="btn btn-secondary btn-sm" data-file="${f.id}" type="button">View evidence</button></li>`).join("")}</ul>` : "";
  const projectCard = (proj, sub) => {
    const url = safeUrl(proj.project_url), r = sub ? reviewFor(sub.id) : null;
    const projFiles = filesFor((f) => f.project_id === proj.id);
    const img = getProjectImage(proj, projFiles);
    return `<article class="card project-card ${img ? "has-media" : ""}">
      ${img ? `<div class="project-media"><a href="${esc(img.url)}" target="_blank" rel="noopener noreferrer" title="View full image"><img src="${esc(img.url)}" alt="${esc(img.alt)}" class="project-img" loading="lazy" onerror="this.closest('.project-media').style.display='none'"></a></div>` : ""}
      <div class="project-body">
        <div class="row between"><h3 style="margin:0">${esc(proj.title)}</h3>${r ? badge("reviewed") : badge("self")}</div>
        <p class="small muted">${r ? "Description is self-reported; the review below is independent." : "Self-reported — not yet reviewed."}</p>
        <p style="white-space:pre-wrap">${esc(proj.description)}</p>
        ${url ? `<p class="small"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></p>` : ""}
        <div>${proj.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join("")}</div>
        ${fileList(projFiles)}${reviewHtml(r)}
      </div>
    </article>`;
  };
  app.innerHTML = `<div class="stack">
    <section class="card"><div class="row" style="align-items:flex-start"><div class="avatar" aria-hidden="true">${esc(p.display_name.charAt(0).toUpperCase())}</div>
      <div><h1 style="margin:0">${esc(p.display_name)}</h1>
        ${p.headline ? `<p style="margin:.25rem 0">${esc(p.headline)}</p>` : ""}
        ${p.location ? `<p class="small muted" style="margin:0">📍 ${esc(p.location)}</p>` : ""}</div></div>
      <div class="section-label" style="margin-top:1rem"><strong>About & skills</strong> ${badge("self")}</div>
      ${p.bio ? `<p style="white-space:pre-wrap">${esc(p.bio)}</p>` : ""}
      <div>${p.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join("") || `<span class="muted small">No skills listed.</span>`}</div>
      <div class="row" style="margin-top:.75rem">
        ${contact ? `<a class="btn btn-primary btn-sm" href="${esc(contact)}" ${contact.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>Contact</a>` : ""}
        ${portfolio ? `<a class="btn btn-secondary btn-sm" href="${esc(portfolio)}" target="_blank" rel="noopener noreferrer">External portfolio</a>` : ""}
        <button class="btn btn-secondary btn-sm" id="copy" type="button">Copy profile link</button></div>
    </section>
    <div class="alert alert-info"><strong>How to read this page:</strong> ${badge("self")} items are written by the professional. ${badge("reviewed")} items have been scored by a TalentBridge reviewer against a rubric. Reviews are not official certifications.</div>
    <h2>Reviewed evidence</h2>
    ${reviewedProjects.length || assessments.length ? `<div class="stack">
      ${reviewedProjects.map((x) => projectCard(x, reviewedByProject.get(x.id))).join("")}
      ${assessments.map((s) => {
        const sl = safeUrl(s.link_url);
        return `<article class="card"><div class="row between"><h3 style="margin:0">${esc(s.assessments?.title)}</h3>${badge("reviewed")}</div>
        <p class="small muted">${esc(s.assessments?.skill_area)} assessment · submitted ${fmtDate(s.submitted_at)}</p>
        ${s.response_text ? `<p style="white-space:pre-wrap">${esc(s.response_text)}</p>` : ""}
        ${sl ? `<p class="small"><a href="${esc(sl)}" target="_blank" rel="noopener noreferrer">${esc(sl)}</a></p>` : ""}
        ${fileList(filesFor((f) => f.submission_id === s.id))}${reviewHtml(reviewFor(s.id))}</article>`;
      }).join("")}</div>`
      : emptyHtml("No reviewed evidence yet", "This professional has not published any reviewed work.")}
    ${unreviewedProjects.length ? `<h2>Other projects ${badge("self")}</h2><div class="stack">${unreviewedProjects.map((x) => projectCard(x, null)).join("")}</div>` : ""}
  </div>`;
  $("#copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(location.href); toast("Link copied."); } catch { window.prompt("Copy this link:", location.href); }
  });
  $$("[data-file]").forEach((b) => b.addEventListener("click", async () => {
    try { await openEvidence(files.find((f) => f.id === b.dataset.file)); } catch (e) { toast(friendlyError(e), "error"); }
  }));
}
