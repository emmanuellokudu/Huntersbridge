// Reviewer dashboard: queue, evidence inspection, rubric form. Authorisation is enforced by RLS.
import { requireAuth } from "../auth.js";
import { listQueue, getSubmissionForReview, submitReview, openEvidence } from "../api.js";
import { $, $$, esc, toast, friendlyError, setBusy, loadingHtml, emptyHtml, badge, reviewHtml, fmtDate, safeUrl, pageHref, RUBRIC, SCORE_LABELS, getProjectImage } from "../ui.js";

const app = $("#app");
app.innerHTML = loadingHtml();
const me = await requireAuth(["reviewer"], app);
if (me) route();

function route() {
  const id = new URLSearchParams(location.search).get("id");
  return id ? detail(id) : queue(new URLSearchParams(location.search).get("tab") === "reviewed" ? "reviewed" : "pending");
}

async function queue(tab) {
  app.innerHTML = loadingHtml();
  let rows;
  try { rows = await listQueue(tab); } catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; return; }
  app.innerHTML = `<div class="stack">
    <div><h1>Review queue</h1><p class="muted">Evaluate submitted work against the rubric. Reviews cannot be edited once saved.</p></div>
    <div class="row" role="tablist">
      <a class="btn ${tab === "pending" ? "btn-primary" : "btn-secondary"} btn-sm" href="${pageHref("review.html")}">Pending</a>
      <a class="btn ${tab === "reviewed" ? "btn-primary" : "btn-secondary"} btn-sm" href="${pageHref("review.html?tab=reviewed")}">Reviewed</a>
    </div>
    ${rows.length ? rows.map((r) => `<article class="card"><div class="row between">
        <div><h3 style="margin:0">${esc(r.kind === "project" ? r.projects?.title : r.assessments?.title) || "Submission"}</h3>
          <p class="small muted" style="margin:0">${esc(r.profiles?.full_name || "Professional")} · ${r.kind === "project" ? "Project" : esc(r.assessments?.skill_area || "Assessment")} · submitted ${fmtDate(r.submitted_at)}</p></div>
        <span class="row">${badge(r.status)}${r.review ? badge(r.review.overall) : ""}<a class="btn btn-primary btn-sm" href="${pageHref(`review.html?id=${r.id}`)}">${tab === "pending" ? "Review" : "View"}</a></span></div></article>`).join("")
      : emptyHtml(tab === "pending" ? "Nothing waiting" : "No reviews yet", tab === "pending" ? "New submissions will appear here." : "Completed reviews will appear here.")}
  </div>`;
}

async function detail(id) {
  app.innerHTML = loadingHtml();
  let s;
  try { s = await getSubmissionForReview(id); } catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; return; }
  if (!s) { app.innerHTML = `${emptyHtml("Submission not found", "It may have been withdrawn.", `<a class="btn btn-secondary" href="review.html">Back to queue</a>`)}`; return; }
  const title = s.kind === "project" ? s.project?.title : s.assessments?.title;
  const link = safeUrl(s.kind === "project" ? s.project?.project_url : s.link_url);
  const own = s.user_id === me.id;
  const img = s.kind === "project" ? getProjectImage(s.project, s.files) : null;
  app.innerHTML = `<div class="stack">
    <p><a href="review.html">← Back to queue</a></p>
    <div class="row between"><h1 style="margin:0">${esc(title || "Submission")}</h1>${badge(s.status)}</div>
    <p class="muted">By ${esc(s.profiles?.full_name || "Professional")} · ${s.kind === "project" ? "Portfolio project" : esc(s.assessments?.skill_area)} · submitted ${fmtDate(s.submitted_at)}</p>
    <section class="card project-card ${img ? "has-media" : ""}">
      ${img ? `<div class="project-media"><a href="${esc(img.url)}" target="_blank" rel="noopener noreferrer" title="View full image"><img src="${esc(img.url)}" alt="${esc(img.alt)}" class="project-img" loading="lazy" onerror="this.closest('.project-media').style.display='none'"></a></div>` : ""}
      <div class="project-body">
        ${s.kind === "assessment" ? `<details><summary>Assessment brief</summary><p class="small" style="white-space:pre-wrap">${esc(s.assessments?.instructions)}</p></details>` : ""}
        <h3>${s.kind === "project" ? "Project description (self-reported)" : "Response"}</h3>
        <p style="white-space:pre-wrap">${esc(s.kind === "project" ? s.project?.description : s.response_text) || "—"}</p>
        ${link ? `<p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(link)}</a></p>` : ""}
        ${s.files.length ? `<ul class="file-list">${s.files.map((f) => `<li><span>${esc(f.file_name)}</span><button class="btn btn-secondary btn-sm" data-file="${f.id}" type="button">Open evidence</button></li>`).join("")}</ul>` : `<p class="small muted">No files attached.</p>`}
      </div>
    </section>
    <section id="review-area"></section></div>`;
  $$("[data-file]").forEach((b) => b.addEventListener("click", async () => {
    try { await openEvidence(s.files.find((f) => f.id === b.dataset.file)); } catch (e) { toast(friendlyError(e), "error"); }
  }));
  const area = $("#review-area");
  if (s.review) { area.innerHTML = `<h2>Review</h2>${reviewHtml(s.review)}`; return; }
  if (own) { area.innerHTML = `<div class="alert alert-warn">You cannot review your own submission.</div>`; return; }
  area.innerHTML = `<h2>Your review</h2><div id="rmsg"></div>
    <form id="rform" class="card stack" novalidate>
      ${RUBRIC.map((c) => `<div class="field"><label for="${c.key}">${c.label}</label>
        <select id="${c.key}" required><option value="">Select a score…</option>${[1, 2, 3, 4].map((n) => `<option value="${n}">${n} · ${SCORE_LABELS[n]}</option>`).join("")}</select></div>`).join("")}
      <div class="field"><label for="overall">Overall outcome</label><select id="overall" required>
        <option value="">Select…</option><option value="meets_standard">Meets standard</option><option value="developing">Developing</option><option value="needs_improvement">Needs improvement</option></select></div>
      <div class="field"><label for="feedback">Written feedback</label><textarea id="feedback" maxlength="3000" style="min-height:140px" placeholder="What is strong, and what should improve? (20+ characters)"></textarea>
        <div class="hint">Visible to the professional, and to employers if the work is public. Reviews can't be edited after saving.</div></div>
      <button class="btn btn-primary" type="submit">Save review</button>
    </form>`;
  $("#rform").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.submitter, msg = $("#rmsg");
    const form = { overall: $("#overall").value, feedback: $("#feedback").value.trim() };
    RUBRIC.forEach((c) => { form[c.key] = Number($("#" + c.key).value); });
    const bad = RUBRIC.some((c) => !form[c.key]) ? "Score every rubric criterion." : !form.overall ? "Choose an overall outcome."
      : form.feedback.length < 20 ? "Feedback needs at least 20 characters." : "";
    if (bad) { msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(bad)}</div>`; return; }
    setBusy(btn, true, "Saving…");
    try { await submitReview(me.id, id, form); toast("Review saved."); detail(id); }
    catch (err) { msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))}</div>`; setBusy(btn, false); }
  });
}
