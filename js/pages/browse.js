// Employer / visitor: browse and search public profiles.
import { initPublicChrome } from "../auth.js";
import { listPublicProfiles, listAllPerformanceRatings, computeAverageRating } from "../api.js";
import { $, esc, friendlyError, loadingHtml, emptyHtml, backendNotice, renderChrome, pageHref, AVAILABILITY, renderAvatar, renderStarRating } from "../ui.js";

const app = $("#app");
if (backendNotice(app)) renderChrome(null);
else {
  await initPublicChrome();

  const urlParams = new URLSearchParams(window.location.search);
  const initialQ = (urlParams.get("q") || "").trim();

  app.innerHTML = `<div class="stack">
    <div><h1>Browse talent</h1><p class="muted">Public profiles only. Open a profile to inspect evidence and reviewer feedback.</p></div>
    <form id="search" role="search" class="row" style="align-items:flex-end;gap:.5rem;flex-wrap:wrap">
      <div class="field" style="flex:1;min-width:220px;margin:0">
        <label for="q">Search by name, skill, headline or location</label>
        <input id="q" type="search" maxlength="60" placeholder="e.g. JavaScript, Mobile, Nairobi, Emmanuel" value="${esc(initialQ)}">
      </div>
      <button class="btn btn-primary" type="submit">Search</button>
      <button class="btn btn-secondary" type="button" id="btn-clear" style="${initialQ ? "" : "display:none"}">Clear</button>
    </form>
    <div id="results">${loadingHtml()}</div></div>`;

  const qInput = $("#q");
  const clearBtn = $("#btn-clear");
  let debounceTimer = null;
  let activeSearchId = 0;

  function updateUrlQuery(term) {
    try {
      const url = new URL(window.location.href);
      if (term) url.searchParams.set("q", term);
      else url.searchParams.delete("q");
      window.history.replaceState({}, "", url.toString());
    } catch {}
  }

  function triggerSearch(term, updateUrl = true) {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    const clean = term.trim();
    if (clearBtn) clearBtn.style.display = clean ? "" : "none";
    if (updateUrl) updateUrlQuery(clean);
    run(clean);
  }

  $("#search").addEventListener("submit", (e) => {
    e.preventDefault();
    triggerSearch(qInput.value);
  });

  qInput.addEventListener("input", () => {
    const val = qInput.value;
    if (clearBtn) clearBtn.style.display = val.trim() ? "" : "none";
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      triggerSearch(val);
    }, 250);
  });

  clearBtn.addEventListener("click", () => {
    qInput.value = "";
    qInput.focus();
    triggerSearch("");
  });

  run(initialQ);

  async function run(term) {
    const searchId = ++activeSearchId;
    const out = $("#results");
    out.innerHTML = loadingHtml("Searching…");
    try {
      const [rows, allRatings] = await Promise.all([
        listPublicProfiles(term),
        listAllPerformanceRatings(),
      ]);

      if (searchId !== activeSearchId) return; // Superseded by a newer search

      const ratingsByTarget = new Map();
      for (const r of (allRatings || [])) {
        if (!ratingsByTarget.has(r.target_id)) ratingsByTarget.set(r.target_id, []);
        ratingsByTarget.get(r.target_id).push(r);
      }

      if (!rows.length) {
        if (term) {
          out.innerHTML = `
            <div class="empty">
              <p class="lead"><strong>No matches found</strong></p>
              <p class="muted">No profiles matched "${esc(term)}". Try another skill, name, or location.</p>
              <button class="btn btn-secondary btn-sm" id="btn-reset-search" style="margin-top:.75rem">Clear search</button>
            </div>`;
          const resetBtn = $("#btn-reset-search");
          if (resetBtn) {
            resetBtn.addEventListener("click", () => {
              qInput.value = "";
              triggerSearch("");
            });
          }
        } else {
          out.innerHTML = emptyHtml("No public profiles yet", "Profiles appear here once professionals make them public.");
        }
        return;
      }

      out.innerHTML = `<p class="small muted">${rows.length} profile${rows.length === 1 ? "" : "s"}${term ? ` matching "${esc(term)}"` : ""}</p><div class="grid cols-3">${rows.map((p) => {
        const href = pageHref(`profile.html?u=${encodeURIComponent(p.slug)}`);
        const pRatings = ratingsByTarget.get(p.user_id) || [];
        const rSum = computeAverageRating(pRatings);
        return `<article class="card">
        <div class="row" style="align-items:flex-start;gap:.75rem;margin-bottom:.5rem">
          ${renderAvatar(p, { size: "small" })}
          <div style="flex:1;min-width:0">
            <h3 style="margin:0"><a href="${href}">${esc(p.display_name)}</a></h3>
            ${p.headline ? `<p class="small" style="margin:.15rem 0 .25rem">${esc(p.headline)}</p>` : ""}
          </div>
        </div>
        <div style="margin:0 0 .5rem">
          ${renderStarRating(rSum.average, rSum.count, { isTop: rSum.isTop })}
        </div>
        ${p.location ? `<p class="small muted" style="margin:0 0 .25rem">📍 ${esc(p.location)}</p>` : ""}
        ${p.availability && AVAILABILITY[p.availability] ? `<p style="margin:0 0 .4rem"><span class="badge ${p.availability === "available_now" ? "badge-reviewed" : "badge-self"}">${esc(AVAILABILITY[p.availability])}</span> <span class="badge" style="background:#e6f4ea;color:#137333">✓ Contract Ready</span></p>` : `<p style="margin:0 0 .4rem"><span class="badge" style="background:#e6f4ea;color:#137333">✓ Contract Ready</span></p>`}
        <div>${(p.skills || []).slice(0, 5).map((s) => `<span class="chip">${esc(s)}</span>`).join("")}</div>
        <a class="btn btn-secondary btn-sm" href="${href}">View profile</a></article>`;
      }).join("")}</div>`;
    } catch (e) {
      if (searchId !== activeSearchId) return;
      out.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`;
    }
  }
}
