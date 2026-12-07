// Shared UI helpers: escaping, toasts, nav, badges, validation, formatting.
import { isConfigured, loadFailed } from "./supabase.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

export function fmtDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function safeUrl(url) {
  try {
    const u = new URL(url);
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}

export function slugify(text) {
  return String(text).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
}

export function parseSkills(text) {
  const seen = new Set();
  return String(text || "").split(",").map((s) => s.trim()).filter((s) => {
    const k = s.toLowerCase();
    if (!s || s.length > 40 || seen.has(k)) return false;
    seen.add(k); return true;
  }).slice(0, 20);
}

export function isHttpUrl(v) { return /^https?:\/\/\S+\.\S+/i.test(v); }

// ---- Toasts ----
export function toast(message, type = "ok") {
  let wrap = $(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");
    document.body.appendChild(wrap);
  }
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = message;
  wrap.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

export function showError(container, message) {
  container.innerHTML = `<div class="alert alert-error" role="alert">${esc(message)}</div>`;
}

export const loadingHtml = (label = "Loading…") => `<div class="loading" role="status"><span class="spinner"></span>${esc(label)}</div>`;
export const emptyHtml = (title, text = "", actionHtml = "") =>
  `<div class="empty"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}${actionHtml}</div>`;

export function friendlyError(err) {
  const m = (err && err.message) || String(err || "");
  if (/duplicate key|already exists|unique/i.test(m)) return "That value is already taken. Please choose another.";
  if (/row-level security|permission denied/i.test(m)) return "You don't have permission to do that.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Network problem. Check your connection and try again.";
  if (/Invalid login credentials/i.test(m)) return "Email or password is incorrect.";
  if (/Email not confirmed/i.test(m)) return "Please confirm your email first, then log in.";
  if (/Password should be/i.test(m)) return "Password must meet the minimum security requirements.";
  if (/already registered/i.test(m)) return "An account with this email already exists. Try logging in.";
  if (/rate limit|too many requests/i.test(m)) return "Too many attempts right now. Please wait a moment and try again.";
  return m || "Something went wrong. Please try again.";
}

// ---- Badges ----
export function badge(kind) {
  const map = {
    self: ["badge-self", "Self-reported"],
    pending: ["badge-pending", "Awaiting review"],
    reviewed: ["badge-reviewed", "Reviewed"],
    draft: ["badge-draft", "Not yet submitted"],
    public: ["badge-public", "Public"],
    private: ["badge-draft", "Private"],
    meets_standard: ["badge-reviewed", "Meets standard"],
    developing: ["badge-pending", "Developing"],
    needs_improvement: ["badge-needs", "Needs improvement"],
  };
  const [cls, label] = map[kind] || ["badge-draft", kind];
  return `<span class="badge ${cls}">${label}</span>`;
}

// ---- Rubric (shared by reviewer form and public display) ----
export const RUBRIC = [
  { key: "score_technical", label: "Technical quality" },
  { key: "score_completeness", label: "Completeness vs. the brief" },
  { key: "score_clarity", label: "Clarity of explanation" },
  { key: "score_professional", label: "Professional practice" },
];
export const SCORE_LABELS = { 1: "Not yet", 2: "Developing", 3: "Proficient", 4: "Strong" };

export function reviewHtml(r) {
  if (!r) return "";
  const rows = RUBRIC.map((c) => `<tr><td>${c.label}</td><td>${r[c.key]}/4 · ${SCORE_LABELS[r[c.key]]}</td></tr>`).join("");
  return `<div class="review-box">
    <h4>Reviewer feedback ${badge(r.overall)}</h4>
    <table class="rubric"><tbody>${rows}</tbody></table>
    <p style="white-space:pre-wrap;margin:.5rem 0">${esc(r.feedback)}</p>
    <p class="small muted" style="margin:0">Reviewed by ${esc(r.reviewer_name || "a reviewer")} on ${fmtDate(r.reviewed_at)}</p>
  </div>`;
}

// ---- Header / footer / nav ----
const NAV = {
  professional: [
    ["dashboard.html", "Dashboard"], ["profile-edit.html", "My profile"],
    ["projects.html", "Projects"], ["assessments.html", "Assessments"], ["browse.html", "Browse talent"],
  ],
  reviewer: [["review.html", "Review queue"], ["browse.html", "Browse talent"]],
  employer: [["browse.html", "Browse talent"]],
  guest: [["browse.html", "Browse talent"], ["login.html", "Log in"], ["register.html", "Register"]],
};

export function pageHref(target) {
  const clean = location.pathname !== "/" && !location.pathname.endsWith(".html");
  return clean ? target.replace(/\.html(?=\?|$)/, "") : target;
}

export function renderChrome(profile) {
  const role = profile ? profile.role : "guest";
  const here = location.pathname.split("/").pop() || "index.html";
  const links = (NAV[role] || NAV.guest).map(([href, label]) => {
    const active = href === here || href === `${here}.html`;
    return `<a href="${pageHref(href)}" ${active ? 'aria-current="page"' : ""}>${label}</a>`;
  }).join("");
  const out = profile
    ? `<div class="nav-user">
        <a href="${pageHref(profile.role === "professional" ? "profile-edit.html" : homeFor(profile.role))}" class="nav-avatar-link" title="${esc(profile.full_name)}" aria-label="${esc(profile.full_name)}'s profile">
          ${renderAvatar(profile, { size: "small", className: "nav-avatar" })}
        </a>
        <button class="linklike" id="logout-btn" type="button">Log out</button>
      </div>`
    : "";
  const header = document.getElementById("site-header");
  if (header) {
    header.innerHTML = `<a class="skip-link" href="#main">Skip to content</a>
      <div class="container">
        <a class="brand" href="${role === "guest" ? "index.html" : homeFor(role)}"><span class="brand-mark" aria-hidden="true">H</span>Huntersbridge</a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
        <nav class="nav" id="site-nav" aria-label="Main">${links}${out}</nav>
      </div>`;
    const toggle = $(".nav-toggle", header), nav = $("#site-nav", header);
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }
  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.innerHTML = `<div class="container"><strong>Huntersbridge</strong> — Show your skills. Build trust. Unlock opportunities.</div>`;
  }
}

export function homeFor(role) {
  return role === "reviewer" ? "review.html" : role === "employer" ? "browse.html" : "dashboard.html";
}

export function backendNotice(container) {
  if (isConfigured) return false;
  container.innerHTML = loadFailed
    ? `<div class="alert alert-error" role="alert"><strong>Couldn't load the data service.</strong>
        Check your internet connection and reload the page.</div>`
    : `<div class="alert alert-warn" role="alert"><strong>Backend not connected.</strong>
        Add your Supabase URL and anon key to <code>js/config.js</code> (see README). Until then, sign-in, saving and
        browsing are unavailable — nothing here is simulated.</div>`;
  return true;
}

// Native <dialog> helpers
export function openDialog(id) { const d = document.getElementById(id); if (d && !d.open) d.showModal(); return d; }
export function closeDialog(id) { const d = document.getElementById(id); if (d && d.open) d.close(); }

export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || "Saving…"; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}

export function confirmAction(message, { title = "Please confirm", confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false } = {}) {
  return new Promise((resolve) => {
    let d = document.getElementById("confirm-dlg");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "confirm-dlg";
      d.className = "confirm-dialog";
      d.setAttribute("aria-labelledby", "confirm-title");
      document.body.appendChild(d);
    }
    d.innerHTML = `<div class="dialog-body">
      <h2 id="confirm-title">${esc(title)}</h2>
      <p class="muted" style="margin:.5rem 0 0">${esc(message)}</p>
      <div class="confirm-actions">
        <button class="btn btn-secondary" type="button" data-confirm="no">${esc(cancelLabel)}</button>
        <button class="btn ${danger ? "btn-danger" : "btn-primary"}" type="button" data-confirm="yes">${esc(confirmLabel)}</button>
      </div>
    </div>`;
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (d.open) d.close();
      resolve(ok);
    };
    $("[data-confirm='no']", d).addEventListener("click", () => finish(false));
    $("[data-confirm='yes']", d).addEventListener("click", () => finish(true));
    d.oncancel = (e) => { e.preventDefault(); finish(false); };
    d.onclick = (e) => { if (e.target === d) finish(false); };
    d.showModal();
  });
}

export function isImageFile(file) {
  if (!file) return false;
  const mime = (file.mime_type || "").toLowerCase();
  if (mime.startsWith("image/")) return true;
  const name = (file.file_name || file.name || "").toLowerCase();
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(name);
}

export function isImageUrl(url) {
  if (!url || typeof url !== "string") return false;
  return /^https?:\/\/.*\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url.trim());
}

export function isLinkedInUrl(url) {
  if (!url || typeof url !== "string") return false;
  return /^(https?:\/\/)?([a-z]{2,3}\.)?linkedin\.com\/(in|company|pub|profile)\/[a-zA-Z0-9_\-À-ÿ%]+/i.test(url.trim());
}

export function normalizeLinkedInUrl(url) {
  if (!url || typeof url !== "string") return "";
  let clean = url.trim();
  if (!clean) return "";
  if (!/^https?:\/\//i.test(clean)) {
    clean = "https://" + clean;
  }
  try {
    const u = new URL(clean);
    if (!u.hostname.toLowerCase().includes("linkedin.com")) return "";
    return u.href;
  } catch {
    return "";
  }
}

export function verifyLinkedInUrl(url) {
  if (!url || typeof url !== "string") return { valid: false, reason: "LinkedIn link is empty." };
  const normalized = normalizeLinkedInUrl(url);
  if (!normalized) return { valid: false, reason: "Please enter a valid LinkedIn URL (e.g. https://linkedin.com/in/your-name)." };
  try {
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();
    if (!host.endsWith("linkedin.com")) {
      return { valid: false, reason: "LinkedIn link must be on linkedin.com." };
    }
    const path = u.pathname;
    if (!/^\/(in|pub|company|profile)\/[a-zA-Z0-9_\-À-ÿ%]+/i.test(path)) {
      return { valid: false, reason: "LinkedIn link must be a profile address (e.g. https://linkedin.com/in/your-name)." };
    }
    const handle = path.replace(/^\/(in|pub|company|profile)\/?/i, "").replace(/\/$/, "");
    return { valid: true, url: normalized, handle };
  } catch {
    return { valid: false, reason: "Invalid LinkedIn URL structure." };
  }
}

export function getLinkedInInfo(p) {
  if (!p) return null;
  const candidates = [p.linkedin_url, p.contact_link, p.portfolio_url];
  for (const c of candidates) {
    if (c && isLinkedInUrl(c)) {
      const res = verifyLinkedInUrl(c);
      if (res.valid) return res;
    }
  }
  return null;
}

export function isEmailAddress(str) {
  if (!str || typeof str !== "string") return false;
  const clean = str.trim().replace(/^mailto:/i, "");
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/.test(clean);
}

export function normalizeEmailAddress(str) {
  if (!str || typeof str !== "string") return "";
  const clean = str.trim().replace(/^mailto:/i, "").toLowerCase();
  return isEmailAddress(clean) ? clean : "";
}

export function verifyEmailAddress(str) {
  if (!str || typeof str !== "string" || !str.trim()) {
    return { valid: false, reason: "Email address cannot be empty." };
  }
  const clean = str.trim().replace(/^mailto:/i, "").toLowerCase();
  if (!isEmailAddress(clean)) {
    return { valid: false, reason: "Please enter a valid email address (e.g. you@example.com)." };
  }
  return { valid: true, email: clean, mailtoUrl: `mailto:${clean}` };
}

export function getEmailInfo(p) {
  if (!p) return null;
  const val = p.contact_link;
  if (val && isEmailAddress(val)) {
    const res = verifyEmailAddress(val);
    if (res.valid) return res;
  }
  return null;
}

export function getProjectImage(proj, files = []) {
  const imgFile = (files || []).find(isImageFile);
  if (imgFile?.signedUrl) return { url: imgFile.signedUrl, alt: proj?.title || imgFile.file_name, file: imgFile };
  if (isImageUrl(proj?.project_url)) return { url: proj.project_url, alt: proj?.title || "Project image" };
  return null;
}

export const AVAILABILITY = {
  available_now: "Available now",
  open_to_offers: "Open to offers",
  part_time: "Part-time only",
  unavailable: "Not available",
};

export const WORK_PREF = {
  remote: "Remote",
  on_site: "On-site",
  hybrid: "Hybrid",
  flexible: "Flexible",
};

export const RATE_PERIOD = {
  hour: "per hour",
  day: "per day",
  month: "per month",
  project: "per project",
};

export const CURRENCIES = ["USD", "EUR", "GBP", "KES", "UGX", "TZS", "RWF", "ETB", "SSP", "ZAR"];

export function formatRate(p) {
  if (!p) return "";
  const { expected_rate, rate_currency, rate_period } = p;
  if (expected_rate === null || expected_rate === undefined || expected_rate === "" || !rate_currency || !rate_period) return "";
  const num = Number(expected_rate);
  if (isNaN(num)) return "";
  const periodLabel = RATE_PERIOD[rate_period] || rate_period;
  try {
    const formatted = new Intl.NumberFormat("en", { style: "currency", currency: rate_currency }).format(num);
    return `${formatted} ${periodLabel}`;
  } catch {
    return `${rate_currency} ${num.toFixed(2)} ${periodLabel}`;
  }
}

export function renderAvatar(userOrProfile, { size = "normal", className = "" } = {}) {
  const name = userOrProfile?.display_name || userOrProfile?.full_name || "User";
  const initial = (name.trim().charAt(0) || "U").toUpperCase();
  const url = userOrProfile?.avatar_url;
  const sizeClass = size === "small" ? "avatar-sm" : size === "large" ? "avatar-lg" : "";
  const extra = [sizeClass, className].filter(Boolean).join(" ");
  if (url) {
    return `<img src="${esc(url)}" alt="${esc(name)}" class="avatar avatar-img ${extra}" loading="lazy" onerror="this.onerror=null;this.replaceWith(Object.assign(document.createElement('div'),{className:'avatar ${extra}',innerText:'${esc(initial)}'}))">`;
  }
  return `<div class="avatar ${extra}" aria-hidden="true">${esc(initial)}</div>`;
}

export function renderStarRating(average, count = null, { showCount = true, className = "", isTop = false } = {}) {
  if (average === null || average === undefined || isNaN(average) || count === 0) {
    return `<span class="rating-stars rating-empty ${className}" title="No performance ratings yet"><span class="stars-gold" aria-hidden="true">☆☆☆☆☆</span> <span class="small muted">New</span></span>`;
  }
  const score = Math.max(1, Math.min(5, Number(average)));
  const rounded = Math.round(score * 10) / 10;
  const fullStars = Math.floor(score);
  const hasHalf = (score - fullStars) >= 0.3 && (score - fullStars) <= 0.7;
  const extraFull = (score - fullStars) > 0.7 ? 1 : 0;
  const actualFull = fullStars + extraFull;
  const emptyStars = Math.max(0, 5 - actualFull - (hasHalf ? 1 : 0));
  const starsStr = "★".repeat(actualFull) + (hasHalf ? "½" : "") + "☆".repeat(emptyStars);
  const topBadge = (isTop || (score >= 4.5 && count >= 1)) ? `<span class="badge badge-top-performer" title="Top performer rating">★ Top Performer</span>` : "";

  return `<span class="rating-stars ${className}" title="${rounded} out of 5 stars based on ${count || 1} rating${count === 1 ? '' : 's'}">
    <span class="stars-gold" aria-hidden="true">${starsStr}</span>
    <span class="rating-number font-semibold">${rounded.toFixed(1)}</span>
    ${showCount && count !== null ? `<span class="rating-count muted small">(${count})</span>` : ""}
    ${topBadge}
  </span>`;
}


