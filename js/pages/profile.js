// Public professional profile (shareable: profile.html?u=<slug>). Visible to anyone when is_public.
import { initPublicChrome } from "../auth.js";
import { getPublicProfile, openEvidence } from "../api.js";
import { $, $$, esc, toast, friendlyError, loadingHtml, emptyHtml, badge, reviewHtml, fmtDate, safeUrl, pageHref, getProjectImage, getLinkedInInfo, getEmailInfo, AVAILABILITY, WORK_PREF, formatRate, backendNotice, renderChrome } from "../ui.js";

const app = $("#app");
const slug = new URLSearchParams(location.search).get("u");

if (backendNotice(app)) renderChrome(null);
else {
  await initPublicChrome();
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
  const linkedin = getLinkedInInfo(p);
  const emailInfo = getEmailInfo(p);
  const otherContact = emailInfo || (linkedin && contact === linkedin.url) ? null : contact;
  const otherPortfolio = linkedin && portfolio === linkedin.url ? null : portfolio;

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
  const workDetails = (prof) => {
    if (!prof) return "";
    const facts = [];
    if (prof.availability && AVAILABILITY[prof.availability]) {
      facts.push(`<dt>Availability</dt><dd>${esc(AVAILABILITY[prof.availability])}</dd>`);
    }
    if (prof.work_preference && WORK_PREF[prof.work_preference]) {
      facts.push(`<dt>Work preference</dt><dd>${esc(WORK_PREF[prof.work_preference])}</dd>`);
    }
    if (prof.experience_years !== null && prof.experience_years !== undefined && prof.experience_years !== "") {
      const y = Number(prof.experience_years);
      facts.push(`<dt>Experience</dt><dd>${esc(y)} year${y === 1 ? "" : "s"}</dd>`);
    }
    const rateStr = formatRate(prof);
    if (rateStr) {
      facts.push(`<dt>Expected rate</dt><dd>${esc(rateStr)}</dd>`);
    }
    if (Array.isArray(prof.languages) && prof.languages.length) {
      facts.push(`<dt>Languages</dt><dd>${esc(prof.languages.join(", "))}</dd>`);
    }

    const hasExp = Boolean(prof.experience && prof.experience.trim());
    const hasEdu = Boolean(prof.education && prof.education.trim());

    if (!facts.length && !hasExp && !hasEdu) return "";

    return `<section class="card" aria-label="Work details">
      <div class="row between"><h2 style="margin:0">Work details</h2>${badge("self")}</div>
      ${facts.length ? `<dl class="facts">${facts.join("")}</dl>` : ""}
      ${hasExp ? `<h3>Experience</h3><p style="white-space:pre-wrap">${esc(prof.experience)}</p>` : ""}
      ${hasEdu ? `<h3>Education & training</h3><p style="white-space:pre-wrap">${esc(prof.education)}</p>` : ""}
    </section>`;
  };

  app.innerHTML = `<div class="stack">
    <section class="card"><div class="row" style="align-items:flex-start"><div class="avatar" aria-hidden="true">${esc(p.display_name.charAt(0).toUpperCase())}</div>
      <div><h1 style="margin:0">${esc(p.display_name)}</h1>
        ${p.headline ? `<p style="margin:.25rem 0">${esc(p.headline)}</p>` : ""}
        ${p.location ? `<p class="small muted" style="margin:0">📍 ${esc(p.location)}</p>` : ""}</div></div>
      <div class="section-label" style="margin-top:1rem"><strong>About & skills</strong> ${badge("self")}</div>
      ${p.bio ? `<p style="white-space:pre-wrap">${esc(p.bio)}</p>` : ""}
      <div>${p.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join("") || `<span class="muted small">No skills listed.</span>`}</div>
      <div class="row" style="margin-top:.75rem;flex-wrap:wrap;gap:.5rem">
        ${linkedin ? `
          <a class="btn btn-linkedin btn-sm" href="${esc(linkedin.url)}" target="_blank" rel="noopener noreferrer"
             aria-label="Verified LinkedIn profile of ${esc(p.display_name)} (opens in a new tab)"
             title="Open ${esc(p.display_name)}'s verified LinkedIn profile">
            <svg class="icon-linkedin" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="vertical-align:middle;margin-right:.25rem">
              <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
            </svg>
            <span>LinkedIn</span>
            <span class="badge badge-verified" aria-hidden="true">✓ Verified</span>
            <span class="sr-only">(opens in new tab)</span>
          </a>
        ` : ""}
        ${emailInfo ? `
          <a class="btn btn-email btn-sm" href="${esc(emailInfo.mailtoUrl)}"
             aria-label="Send email to verified address ${esc(emailInfo.email)} (opens email client)"
             title="Send email to ${esc(emailInfo.email)}">
            <svg class="icon-email" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="vertical-align:middle;margin-right:.25rem">
              <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
            </svg>
            <span>Email</span>
            <span class="badge badge-verified" aria-hidden="true">✓ Verified</span>
          </a>
        ` : ""}
        ${otherContact ? `<a class="btn btn-primary btn-sm" href="${esc(otherContact)}" ${otherContact.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>Contact</a>` : ""}
        ${otherPortfolio ? `<a class="btn btn-secondary btn-sm" href="${esc(otherPortfolio)}" target="_blank" rel="noopener noreferrer" aria-label="External portfolio of ${esc(p.display_name)} (opens in a new tab)">External portfolio <span class="sr-only">(opens in new tab)</span></a>` : ""}
        <button class="btn btn-secondary btn-sm" id="copy" type="button" aria-label="Copy profile link to clipboard">Copy profile link</button></div>
    </section>
    ${workDetails(p)}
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
