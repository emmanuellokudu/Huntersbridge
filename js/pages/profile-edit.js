// Professional: create/update public profile + private details.
import { requireAuth } from "../auth.js";
import { getProfessionalProfile, saveProfessionalProfile, getPrivateDetails, savePrivateDetails, updateAccountName } from "../api.js";
import { $, esc, toast, friendlyError, setBusy, slugify, parseSkills, isHttpUrl, loadingHtml, badge, pageHref, isLinkedInUrl, verifyLinkedInUrl } from "../ui.js";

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
        <div class="field"><label for="contact_link">Contact / email link (optional)</label>
          <input id="contact_link" type="text" placeholder="mailto:you@example.com or phone/web link" value="${esc(isLinkedInUrl(pp?.contact_link) ? "" : (pp?.contact_link || ""))}">
          <div class="hint">Shown publicly so employers can reach you directly.</div></div>
        <div class="field"><label class="check"><input id="is_public" type="checkbox" ${pp?.is_public ? "checked" : ""}>
          <span>Make my profile public<br><span class="hint">When off, nobody but you can see it. Projects need their own “public” switch as well.</span></span></label></div>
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
  const fields = {
    display_name: v("display_name"), slug: slugify(v("slug")), headline: v("headline") || null, bio: v("bio") || null,
    location: v("location") || null, skills: parseSkills(v("skills")),
    portfolio_url: v("portfolio_url") || null,
    contact_link: rawContact || (verifiedLinkedIn ? verifiedLinkedIn : null),
    linkedin_url: verifiedLinkedIn,
    is_public: $("#is_public").checked,
  };
  if (!fields.display_name) problems.push("Enter a display name.");
  if (fields.slug.length < 3) problems.push("Profile address needs at least 3 letters or numbers.");
  if (fields.portfolio_url && !isHttpUrl(fields.portfolio_url)) problems.push("Portfolio link must start with http:// or https://.");
  if (rawContact && !(isHttpUrl(rawContact) || /^mailto:\S+@\S+\.\S+$/i.test(rawContact)))
    problems.push("Contact link must be a web link or a mailto: address.");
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
