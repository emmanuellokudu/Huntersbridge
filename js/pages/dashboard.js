// Professional dashboard: real counts from the database, next steps.
import { requireAuth } from "../auth.js";
import { getProfessionalProfile, listMyProjects, listMySubmissions } from "../api.js";
import { $, esc, friendlyError, loadingHtml, badge, fmtDate, pageHref } from "../ui.js";

const app = $("#app");
app.innerHTML = loadingHtml();
const me = await requireAuth(["professional"], app);
if (me) {
  try {
    const [pp, projects, subs] = await Promise.all([getProfessionalProfile(me.id), listMyProjects(me.id), listMySubmissions(me.id)]);
    const pending = subs.filter((s) => s.status === "pending").length;
    const reviewed = subs.filter((s) => s.status === "reviewed");
    const steps = [
      [Boolean(pp), "Create your profile", "profile-edit.html"],
      [Boolean(pp?.is_public), "Make your profile public", "profile-edit.html"],
      [projects.length > 0, "Add a project with evidence", "projects.html"],
      [subs.length > 0, "Request a review or submit an assessment", "assessments.html"],
    ];
    const recent = reviewed.slice(0, 3);
    app.innerHTML = `<div class="stack">
      <div><h1>Welcome, ${esc(me.full_name.split(" ")[0])}</h1><p class="muted">Here is where your evidence stands.</p></div>
      <div class="grid cols-3">
        <div class="card"><div class="small muted">Projects</div><h2 style="margin:0">${projects.length}</h2></div>
        <div class="card"><div class="small muted">Awaiting review</div><h2 style="margin:0">${pending}</h2></div>
        <div class="card"><div class="small muted">Reviewed</div><h2 style="margin:0">${reviewed.length}</h2></div>
      </div>
      <section class="card"><h2>Getting started</h2>
        <ul style="list-style:none;padding:0;margin:0">${steps.map(([done, label, href]) =>
          `<li style="padding:.4rem 0;border-top:1px solid var(--line)">${done ? "✅" : "⬜"} <a href="${href}">${label}</a></li>`).join("")}</ul>
        ${pp?.is_public ? `<p class="small" style="margin-top:.75rem">Your public page: <a href="${pageHref(`profile.html?u=${encodeURIComponent(pp.slug)}`)}">profile.html?u=${esc(pp.slug)}</a></p>` : ""}
      </section>
      <section><h2>Recent feedback</h2>
        ${recent.length ? recent.map((s) => `<div class="card" style="margin-bottom:.75rem"><div class="row between"><strong>${esc(s.assessments?.title || s.projects?.title || "Submission")}</strong>${badge(s.review?.overall)}</div>
          <p class="small muted" style="margin:0">Reviewed ${fmtDate(s.review?.reviewed_at)} — <a href="${s.kind === "project" ? "projects.html" : "assessments.html"}">read full feedback</a></p></div>`).join("")
          : `<div class="empty"><h3>No feedback yet</h3><p>Once a reviewer evaluates your work, it appears here.</p></div>`}
      </section></div>`;
  } catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; }
}
