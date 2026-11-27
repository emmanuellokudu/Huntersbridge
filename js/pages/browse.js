// Employer / visitor: browse and search public profiles.
import { initPublicChrome } from "../auth.js";
import { listPublicProfiles } from "../api.js";
import { $, esc, friendlyError, loadingHtml, emptyHtml, backendNotice, renderChrome, pageHref, AVAILABILITY } from "../ui.js";

const app = $("#app");
if (backendNotice(app)) renderChrome(null);
else {
  await initPublicChrome();
  app.innerHTML = `<div class="stack">
    <div><h1>Browse talent</h1><p class="muted">Public profiles only. Open a profile to inspect evidence and reviewer feedback.</p></div>
    <form id="search" role="search" class="row" style="align-items:flex-end">
      <div class="field" style="flex:1;min-width:220px;margin:0"><label for="q">Search by name, skill, headline or location</label><input id="q" type="search" maxlength="60"></div>
      <button class="btn btn-primary" type="submit">Search</button></form>
    <div id="results">${loadingHtml()}</div></div>`;
  $("#search").addEventListener("submit", (e) => { e.preventDefault(); run($("#q").value); });
  run("");
}

async function run(term) {
  const out = $("#results");
  out.innerHTML = loadingHtml("Searching…");
  try {
    const rows = await listPublicProfiles(term);
    out.innerHTML = rows.length
      ? `<p class="small muted">${rows.length} profile${rows.length === 1 ? "" : "s"}</p><div class="grid cols-3">${rows.map((p) => {
          const href = pageHref(`profile.html?u=${encodeURIComponent(p.slug)}`);
          return `<article class="card">
          <h3><a href="${href}">${esc(p.display_name)}</a></h3>
          ${p.headline ? `<p style="margin:0 0 .4rem">${esc(p.headline)}</p>` : ""}
          ${p.location ? `<p class="small muted" style="margin:0 0 .25rem">📍 ${esc(p.location)}</p>` : ""}
          ${p.availability && AVAILABILITY[p.availability] ? `<p style="margin:0 0 .4rem"><span class="badge ${p.availability === "available_now" ? "badge-reviewed" : "badge-self"}">${esc(AVAILABILITY[p.availability])}</span></p>` : ""}
          <div>${p.skills.slice(0, 5).map((s) => `<span class="chip">${esc(s)}</span>`).join("")}</div>
          <a class="btn btn-secondary btn-sm" href="${href}">View profile</a></article>`;
        }).join("")}</div>`
      : emptyHtml(term ? "No matches" : "No public profiles yet", term ? "Try a different search." : "Profiles appear here once professionals make them public.");
  } catch (e) { out.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; }
}
