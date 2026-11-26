// Professional: browse assessments, submit responses, see submission history and feedback.
import { requireAuth } from "../auth.js";
import { listAssessments, submitAssessment, listMySubmissions, uploadEvidence, validateFile, openEvidence, setSubmissionShare, withdrawSubmission } from "../api.js";
import { ALLOWED_FILE_TYPES } from "../supabase.js";
import { $, $$, esc, toast, friendlyError, setBusy, isHttpUrl, loadingHtml, emptyHtml, badge, reviewHtml, fmtDate, openDialog, closeDialog, confirmAction, safeUrl } from "../ui.js";

const app = $("#app");
app.innerHTML = loadingHtml();
const me = await requireAuth(["professional"], app);
let assessments = [], subs = [];
if (me) await load();

async function load() {
  try { [assessments, subs] = await Promise.all([listAssessments(), listMySubmissions(me.id)]); }
  catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; return; }
  render();
}

function render() {
  const history = subs.filter((s) => s.kind === "assessment");
  app.innerHTML = `<div class="stack">
    <div><h1>Practical assessments</h1>
      <p class="muted">Complete a short practical task. A reviewer will score it against a four-part rubric and leave written feedback. Nothing is scored automatically.</p></div>
    <div class="grid cols-2">${assessments.length ? assessments.map(aCard).join("") : emptyHtml("No assessments available", "Check back soon.")}</div>
    <h2>My submissions</h2>
    <div class="stack">${history.length ? history.map(sCard).join("") : emptyHtml("No submissions yet", "Pick an assessment above to get started.")}</div>
  </div>
  <dialog id="dlg" aria-labelledby="dlg-title"><div class="dialog-body" id="dlg-body"></div></dialog>`;
  $$("[data-start]").forEach((b) => b.addEventListener("click", () => openForm(b.dataset.start)));
  $$("[data-act]").forEach((b) => b.addEventListener("click", () => act(b.dataset.act, b.dataset.id, b.dataset.file, b)));
}

function aCard(a) {
  return `<article class="card"><span class="badge badge-public">${esc(a.skill_area)}</span>
    <h3 style="margin-top:.5rem">${esc(a.title)}</h3>
    <p class="small muted">About ${a.est_hours} hour${a.est_hours > 1 ? "s" : ""}</p>
    <p>${esc(a.summary)}</p>
    <details><summary>Instructions</summary><p style="white-space:pre-wrap;margin-top:.5rem">${esc(a.instructions)}</p></details>
    <button class="btn btn-primary btn-sm" style="margin-top:.75rem" data-start="${a.id}" type="button">Start submission</button></article>`;
}

function sCard(s) {
  const link = safeUrl(s.link_url);
  const files = s.files.map((f) => `<li><span>${esc(f.file_name)}</span><button class="btn btn-secondary btn-sm" data-act="open-file" data-id="${s.id}" data-file="${f.id}" type="button">Open</button></li>`).join("");
  return `<article class="card">
    <div class="row between"><h3 style="margin:0">${esc(s.assessments?.title || "Assessment")}</h3>
      <span class="row">${badge(s.status)} ${s.status === "reviewed" ? (s.share_publicly ? badge("public") : badge("private")) : ""}</span></div>
    <p class="small muted">Submitted ${fmtDate(s.submitted_at)}</p>
    ${s.response_text ? `<p style="white-space:pre-wrap">${esc(s.response_text)}</p>` : ""}
    ${link ? `<p class="small"><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(link)}</a></p>` : ""}
    ${files ? `<ul class="file-list">${files}</ul>` : ""}
    ${reviewHtml(s.review)}
    <div class="row" style="margin-top:.75rem">
      ${s.status === "reviewed" ? `<button class="btn btn-secondary btn-sm" data-act="share" data-id="${s.id}" type="button">${s.share_publicly ? "Hide from public profile" : "Show on public profile"}</button>` : ""}
      ${s.status === "pending" ? `<button class="btn btn-danger btn-sm" data-act="withdraw" data-id="${s.id}" type="button">Withdraw</button>` : ""}
    </div></article>`;
}

async function act(kind, id, fileId, btn) {
  const s = subs.find((x) => x.id === id);
  try {
    if (kind === "open-file") return await openEvidence(s.files.find((f) => f.id === fileId));
    if (kind === "share") {
      setBusy(btn, true, "Updating…");
      await setSubmissionShare(id, !s.share_publicly);
      toast(s.share_publicly ? "Hidden from your public profile." : "Visible on your public profile (if your profile is public).");
      return await load();
    }
    if (kind === "withdraw") {
      if (!(await confirmAction("Withdraw this submission?"))) return;
      setBusy(btn, true, "Withdrawing…");
      await withdrawSubmission(id, s.files); toast("Submission withdrawn."); return await load();
    }
  } catch (e) { setBusy(btn, false); toast(friendlyError(e), "error"); }
}

function openForm(assessmentId) {
  const a = assessments.find((x) => x.id === assessmentId);
  $("#dlg-body").innerHTML = `<h2 id="dlg-title">${esc(a.title)}</h2>
    <details open><summary>Instructions</summary><p class="small" style="white-space:pre-wrap">${esc(a.instructions)}</p></details>
    <div id="fmsg"></div>
    <form id="sform" novalidate>
      <div class="field"><label for="s-text">Your response</label><textarea id="s-text" maxlength="6000" style="min-height:160px"></textarea>
        <div class="hint">Written answer, notes or rationale. Provide this, a link, or a file (or any combination).</div></div>
      <div class="field"><label for="s-url">Link to your work (optional)</label><input id="s-url" type="url" placeholder="https://"></div>
      <div class="field"><label for="s-files">Files (optional)</label><input id="s-files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.zip">
        <div class="hint">${Object.values(ALLOWED_FILE_TYPES).join(", ")}. Max 5 MB each.</div></div>
      <div class="field"><label class="check"><input id="s-share" type="checkbox"><span>After review, show this on my public profile<br><span class="hint">You can change this later. Only reviewed work is ever shown.</span></span></label></div>
      <div class="row"><button class="btn btn-primary" type="submit">Submit for review</button><button class="btn btn-secondary" type="button" id="cancel">Cancel</button></div>
    </form>`;
  $("#cancel").addEventListener("click", () => closeDialog("dlg"));
  $("#sform").addEventListener("submit", (e) => submit(e, assessmentId));
  openDialog("dlg");
}

async function submit(e, assessmentId) {
  e.preventDefault();
  const msg = $("#fmsg"), btn = e.submitter;
  const responseText = $("#s-text").value.trim(), linkUrl = $("#s-url").value.trim();
  const files = [...$("#s-files").files];
  const problems = [];
  if (!responseText && !linkUrl && !files.length) problems.push("Add a written response, a link or a file.");
  if (linkUrl && !isHttpUrl(linkUrl)) problems.push("Link must start with http:// or https://.");
  files.forEach((f) => { const m = validateFile(f); if (m) problems.push(`${f.name}: ${m}`); });
  if (problems.length) { msg.innerHTML = `<div class="alert alert-error" role="alert">${problems.map(esc).join("<br>")}</div>`; return; }
  setBusy(btn, true, "Submitting…");
  let created = null;
  try {
    created = await submitAssessment(me.id, { assessmentId, responseText, linkUrl, sharePublicly: $("#s-share").checked });
    for (const f of files) await uploadEvidence(me.id, f, { submissionId: created.id });
    await load(); closeDialog("dlg"); toast("Submission sent for review.");
  } catch (err) {
    if (created) { // keep the record consistent: a failed upload withdraws the half-finished submission
      try { await withdrawSubmission(created.id, []); } catch { /* ignore */ }
    }
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))} Nothing was submitted — please try again.</div>`;
    setBusy(btn, false);
  }
}
