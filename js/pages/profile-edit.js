// Professional: create/update public profile + private details.
import { requireAuth } from "../auth.js";
import { getProfessionalProfile, saveProfessionalProfile, getPrivateDetails, savePrivateDetails, updateAccountName, uploadAvatar } from "../api.js";
import { $, esc, toast, friendlyError, setBusy, slugify, parseSkills, isHttpUrl, loadingHtml, badge, pageHref, isLinkedInUrl, verifyLinkedInUrl, isEmailAddress, verifyEmailAddress, renderAvatar, AVAILABILITY, WORK_PREF, RATE_PERIOD, CURRENCIES } from "../ui.js";

const app = $("#app");
app.innerHTML = loadingHtml();

const me = await requireAuth(["professional"], app);
if (me) init();

async function init() {
  let pp, priv;
  try { [pp, priv] = await Promise.all([getProfessionalProfile(me.id), getPrivateDetails(me.id)]); }
  catch (e) { app.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e))}</div>`; return; }
  render(pp, priv);
}

function publicUrl(slug) {
  return new URL(pageHref(`profile.html?u=${encodeURIComponent(slug)}`), location.href).href;
}

function getContactDisplayValue(link) {
  if (!link || isLinkedInUrl(link)) return "";
  if (link.toLowerCase().startsWith("mailto:")) return link.slice(7).trim();
  return link;
}

function render(pp, priv) {
  const defaultSlug = slugify(me.full_name) || "member";
  app.innerHTML = `
  <div class="stack">
    <div class="row between">
      <div><h1>My profile</h1>
        <p class="muted" style="margin:0">Everything in the “Public profile” section is what employers see when your profile is public.</p></div>
      <div id="share"></div>
    </div>
    <div id="msg"></div>
    <form id="form" class="stack" novalidate>
      <section class="card">
        <h2>Public profile ${badge("self")}</h2>
        <p class="small muted">Details you write yourself are always labelled <em>Self-reported</em> until a reviewer evaluates your work.</p>
        <div class="field">
          <label>Profile picture (optional)</label>
          <div class="avatar-picker-wrap">
            <div id="avatar-preview-box">
              ${renderAvatar(pp || { display_name: me.full_name }, { size: "large" })}
            </div>
            <div class="avatar-upload-btns">
              <input id="avatar_file" type="file" accept="image/png, image/jpeg, image/webp, image/gif" style="display:none">
              <input id="avatar_url" type="hidden" value="${esc(pp?.avatar_url || "")}">
              <div class="row" style="gap:.5rem">
                <button class="btn btn-secondary btn-sm" id="btn-choose-avatar" type="button">Upload photo</button>
                <button class="btn btn-secondary btn-sm" id="btn-remove-avatar" type="button" ${pp?.avatar_url ? "" : 'style="display:none"'}>Remove</button>
              </div>
              <div class="hint">JPG, PNG, or WebP. Max 5 MB.</div>
            </div>
          </div>
        </div>
        <div class="field"><label for="display_name">Display name</label>
          <input id="display_name" type="text" maxlength="120" required value="${esc(pp?.display_name || me.full_name)}"></div>
        <div class="field"><label for="slug">Profile address</label>
          <input id="slug" type="text" maxlength="60" required value="${esc(pp?.slug || `${defaultSlug}-${Math.floor(1000 + Math.random() * 9000)}`)}" aria-describedby="slug-hint">
          <div class="hint" id="slug-hint">Lowercase letters, numbers and hyphens. Your link will look like <code>profile.html?u=your-address</code>.</div></div>
        <div class="field"><label for="headline">Headline</label>
          <input id="headline" type="text" maxlength="140" placeholder="e.g. Front-end developer building accessible websites" value="${esc(pp?.headline || "")}"></div>
        <div class="field"><label for="bio">About you</label>
          <textarea id="bio" maxlength="2000" placeholder="Your experience, what you enjoy building, the kind of work you want.">${esc(pp?.bio || "")}</textarea></div>
        <div class="field"><label for="location">Location</label>
          <input id="location" type="text" maxlength="120" placeholder="City / country, or “Remote”" value="${esc(pp?.location || "")}"></div>
        <div class="field"><label for="skills">Skills</label>
          <input id="skills" type="text" placeholder="HTML, CSS, JavaScript, Figma" value="${esc((pp?.skills || []).join(", "))}">
          <div class="hint">Separate with commas (up to 20).</div></div>
        <div class="field"><label for="linkedin_url">LinkedIn profile (verified format)</label>
          <input id="linkedin_url" type="url" placeholder="https://linkedin.com/in/your-name" value="${esc(pp?.linkedin_url || (isLinkedInUrl(pp?.contact_link) ? pp.contact_link : (isLinkedInUrl(pp?.portfolio_url) ? pp.portfolio_url : "")))}" aria-describedby="linkedin-hint">
          <div class="hint" id="linkedin-hint">Displayed with a verified badge and accessible link on your profile. Format: <code>https://linkedin.com/in/your-name</code></div></div>
        <div class="field"><label for="portfolio_url">External portfolio link</label>
          <input id="portfolio_url" type="url" placeholder="https://" value="${esc(isLinkedInUrl(pp?.portfolio_url) ? "" : (pp?.portfolio_url || ""))}"></div>
        <div class="field"><label for="contact_link">Email / contact link (optional)</label>
          <input id="contact_link" type="text" placeholder="you@example.com or website link" value="${esc(getContactDisplayValue(pp?.contact_link))}" aria-describedby="contact-hint">
          <div class="hint" id="contact-hint">Shown publicly so employers can reach you. Enter your email address (e.g. <code>you@example.com</code>). You do not need to type “mailto:”.</div></div>
        <div class="field"><label class="check"><input id="is_public" type="checkbox" ${pp?.is_public ? "checked" : ""}>
          <span>Make my profile public<br><span class="hint">When off, nobody but you can see it. Projects need their own “public” switch as well.</span></span></label></div>
      </section>
      <section class="card">
        <div class="row between"><h2 style="margin:0">Experience & availability</h2>${badge("self")}</div>
        <p class="small muted">Details you write yourself are always labelled <em>Self-reported</em>. Employers see these publicly to understand your background and availability.</p>
        <div class="alert alert-info" style="margin:.75rem 0 1rem;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534">
          <strong>✓ Compliance & Onboarding Readiness:</strong> Your profile automatically highlights remote contracting eligibility and standard digital payout rails (Wise, Bank Transfer, Mobile Money) so employers can contract and onboard you without legal friction.
        </div>
        <div class="field"><label for="availability">Availability</label>
          <select id="availability">
            <option value="">Not specified</option>
            ${Object.entries(AVAILABILITY).map(([k, label]) => `<option value="${esc(k)}" ${pp?.availability === k ? "selected" : ""}>${esc(label)}</option>`).join("")}
          </select></div>
        <div class="field"><label for="work_preference">Work preference</label>
          <select id="work_preference">
            <option value="">Not specified</option>
            ${Object.entries(WORK_PREF).map(([k, label]) => `<option value="${esc(k)}" ${pp?.work_preference === k ? "selected" : ""}>${esc(label)}</option>`).join("")}
          </select></div>
        <div class="field"><label for="experience_years">Years of experience</label>
          <input id="experience_years" type="number" min="0" max="60" step="1" placeholder="e.g. 3" value="${esc(pp?.experience_years !== null && pp?.experience_years !== undefined ? pp.experience_years : "")}"></div>
        <div class="field"><label for="experience">Work experience</label>
          <textarea id="experience" maxlength="2000" placeholder="Summarize your past roles, clients, or practical project experience.">${esc(pp?.experience || "")}</textarea></div>
        <div class="field"><label for="education">Education & training</label>
          <textarea id="education" maxlength="1500" placeholder="Degrees, bootcamps, certificates, or self-directed coursework.">${esc(pp?.education || "")}</textarea></div>
        <div class="field"><label for="languages">Languages</label>
          <input id="languages" type="text" placeholder="English, Swahili, French" value="${esc((pp?.languages || []).join(", "))}">
          <div class="hint">Separate with commas (up to 10).</div></div>
        <div class="field">
          <label for="expected_rate">Expected rate (optional)</label>
          <div class="row" style="gap:.5rem;align-items:flex-start">
            <div style="flex:2;min-width:120px">
              <input id="expected_rate" type="number" min="0" max="99999999.99" step="any" placeholder="e.g. 25" value="${esc(pp?.expected_rate !== null && pp?.expected_rate !== undefined ? pp.expected_rate : "")}">
            </div>
            <div style="flex:1;min-width:100px">
              <label for="rate_currency" class="sr-only">Currency</label>
              <select id="rate_currency">
                ${CURRENCIES.map((c) => `<option value="${esc(c)}" ${(pp?.rate_currency || "USD") === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </div>
            <div style="flex:1.5;min-width:130px">
              <label for="rate_period" class="sr-only">Period</label>
              <select id="rate_period">
                ${Object.entries(RATE_PERIOD).map(([k, label]) => `<option value="${esc(k)}" ${(pp?.rate_period || "month") === k ? "selected" : ""}>${esc(label)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="hint">Shown publicly. Leave the amount empty to hide it.</div>
        </div>
      </section>
      <section class="card">
        <h2>Private details ${badge("private")}</h2>
        <p class="small muted">Only you can see these. They are stored separately and are never shown on your public profile.</p>
        <div class="field"><label for="phone">Phone (optional)</label>
          <input id="phone" type="tel" maxlength="40" value="${esc(priv?.phone || "")}"></div>
        <div class="field"><label for="notes">Private notes (optional)</label>
          <textarea id="notes" maxlength="1000" style="min-height:80px">${esc(priv?.notes || "")}</textarea></div>
      </section>
      <button class="btn btn-primary" type="submit">Save profile</button>
    </form>
  </div>`;
  renderShare(pp);

  // Avatar picker events
  const fileInput = $("#avatar_file");
  const urlInput = $("#avatar_url");
  const previewBox = $("#avatar-preview-box");
  const removeBtn = $("#btn-remove-avatar");
  $("#btn-choose-avatar").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast("Please choose an image file (PNG, JPG, or WebP).", "error");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      toast("Image must be smaller than 5 MB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      previewBox.innerHTML = `<img src="${esc(ev.target.result)}" alt="Preview" class="avatar avatar-img avatar-lg">`;
      removeBtn.style.display = "";
    };
    reader.readAsDataURL(f);
  });
  removeBtn.addEventListener("click", () => {
    fileInput.value = "";
    urlInput.value = "";
    previewBox.innerHTML = renderAvatar({ display_name: $("#display_name").value || me.full_name }, { size: "large" });
    removeBtn.style.display = "none";
  });

  $("#form").addEventListener("submit", (e) => onSave(e, pp));
}

function renderShare(pp) {
  const box = $("#share");
  if (!pp) { box.innerHTML = ""; return; }
  if (!pp.is_public) { box.innerHTML = `${badge("private")}`; return; }
  const url = publicUrl(pp.slug);
  box.innerHTML = `<a class="btn btn-secondary btn-sm" href="${esc(url)}">View public page</a>
    <button class="btn btn-secondary btn-sm" type="button" id="copy">Copy link</button>`;
  $("#copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(url); toast("Link copied."); }
    catch { window.prompt("Copy this link:", url); }
  });
}

async function onSave(e, existing) {
  e.preventDefault();
  const msg = $("#msg"), btn = e.submitter;
  const v = (id) => $("#" + id).value.trim();
  const problems = [];
  const rawLinkedIn = v("linkedin_url");
  let verifiedLinkedIn = null;
  if (rawLinkedIn) {
    const res = verifyLinkedInUrl(rawLinkedIn);
    if (!res.valid) problems.push(res.reason);
    else verifiedLinkedIn = res.url;
  }
  const rawContact = v("contact_link");
  let verifiedContact = null;
  if (rawContact) {
    if (isEmailAddress(rawContact)) {
      const emailRes = verifyEmailAddress(rawContact);
      if (!emailRes.valid) problems.push(emailRes.reason);
      else verifiedContact = emailRes.mailtoUrl;
    } else if (isHttpUrl(rawContact)) {
      verifiedContact = rawContact;
    } else {
      problems.push("Please enter a valid email address (e.g. you@example.com) or a website link starting with http:// or https://.");
    }
  }

  const rawExpYears = v("experience_years");
  let expYears = null;
  if (rawExpYears !== "") {
    const num = Number(rawExpYears);
    if (!Number.isInteger(num) || num < 0 || num > 60) {
      problems.push("Years of experience must be a whole number between 0 and 60.");
    } else {
      expYears = num;
    }
  }

  const rawRate = v("expected_rate");
  let rateNum = null, rateCurr = null, ratePeriod = null;
  if (rawRate !== "") {
    const r = Number(rawRate);
    if (isNaN(r) || r < 0 || r >= 100000000) {
      problems.push("Expected rate must be a non-negative number below 100,000,000.");
    } else {
      rateNum = r;
      rateCurr = v("rate_currency") || "USD";
      ratePeriod = v("rate_period") || "month";
    }
  }

  const languages = parseSkills(v("languages"));
  if (languages.length > 10) {
    problems.push("Please list at most 10 languages.");
  }

  let avatarUrl = v("avatar_url") || null;
  const avatarFile = $("#avatar_file")?.files?.[0];
  if (avatarFile) {
    try {
      avatarUrl = await uploadAvatar(me.id, avatarFile);
    } catch (err) {
      problems.push(`Avatar upload: ${err.message}`);
    }
  }

  const fields = {
    display_name: v("display_name"), slug: slugify(v("slug")), headline: v("headline") || null, bio: v("bio") || null,
    avatar_url: avatarUrl,
    location: v("location") || null, skills: parseSkills(v("skills")),
    portfolio_url: v("portfolio_url") || null,
    contact_link: verifiedContact || (verifiedLinkedIn ? verifiedLinkedIn : null),
    linkedin_url: verifiedLinkedIn,
    availability: v("availability") || null,
    work_preference: v("work_preference") || null,
    experience_years: expYears,
    experience: v("experience") || null,
    education: v("education") || null,
    languages,
    expected_rate: rateNum,
    rate_currency: rateCurr,
    rate_period: ratePeriod,
    is_public: $("#is_public").checked,
  };
  if (!fields.display_name) problems.push("Enter a display name.");
  if (fields.slug.length < 3) problems.push("Profile address needs at least 3 letters or numbers.");
  if (fields.portfolio_url && !isHttpUrl(fields.portfolio_url)) problems.push("Portfolio link must start with http:// or https://.");
  if (fields.is_public && !fields.headline) problems.push("Add a headline before making your profile public.");
  if (problems.length) { msg.innerHTML = `<div class="alert alert-error" role="alert">${problems.map(esc).join("<br>")}</div>`; msg.scrollIntoView({ block: "center" }); return; }
  msg.innerHTML = "";
  setBusy(btn, true);
  try {
    const saved = await saveProfessionalProfile(me.id, fields);
    await savePrivateDetails(me.id, { phone: v("phone") || null, notes: v("notes") || null });
    if (saved.display_name !== me.full_name) await updateAccountName(me.id, saved.display_name, null);
    $("#slug").value = saved.slug;
    renderShare(saved);
    toast("Profile saved.");
  } catch (err) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))}</div>`;
  } finally { setBusy(btn, false); }
}
