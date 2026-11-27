import { signUp } from "../auth.js";
import { $, renderChrome, esc, friendlyError, backendNotice, setBusy } from "../ui.js";

renderChrome(null);
const app = $("#app");

function render() {
  app.innerHTML = `<div class="card auth-card">
    <h1>Create your account</h1>
    <div id="msg"></div>
    <form id="form" novalidate>
      <fieldset>
        <legend>I am a…</legend>
        <label class="check"><input type="radio" name="role" value="professional" checked> Professional — I want to show my skills</label>
        <label class="check" style="margin-top:.5rem"><input type="radio" name="role" value="employer"> Employer / client — I want to find talent</label>
      </fieldset>
      <div class="field"><label for="name">Full name</label><input id="name" type="text" autocomplete="name" maxlength="120" required></div>
      <div class="field" id="org-field" hidden><label for="org">Organisation (optional)</label><input id="org" type="text" maxlength="160"></div>
      <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="password">Password</label><input id="password" type="password" autocomplete="new-password" minlength="8" required><div class="hint">At least 8 characters.</div></div>
      <button class="btn btn-primary btn-block" type="submit">Create account</button>
    </form>
    <p class="small muted" style="margin-top:1rem">Already registered? <a href="login.html">Log in</a>. Reviewer accounts are granted by the Huntersbridge team and can't be self-selected.</p>
  </div>`;
  const orgField = $("#org-field");
  app.querySelectorAll('input[name="role"]').forEach((r) =>
    r.addEventListener("change", () => { orgField.hidden = r.value !== "employer" || !r.checked; }));
  $("#form").addEventListener("submit", onSubmit);
}

async function onSubmit(e) {
  e.preventDefault();
  const msg = $("#msg"), btn = e.submitter;
  const role = app.querySelector('input[name="role"]:checked').value;
  const fullName = $("#name").value.trim(), email = $("#email").value.trim(), password = $("#password").value;
  const organisation = role === "employer" ? $("#org").value.trim() : "";
  const err = !fullName ? "Enter your full name." : !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email address."
    : password.length < 8 ? "Password must be at least 8 characters." : "";
  if (err) { msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(err)}</div>`; return; }
  setBusy(btn, true, "Creating account…");
  try {
    const data = await signUp({ email, password, fullName, role, organisation });
    if (data.session) { location.href = role === "employer" ? "browse.html" : "profile-edit.html"; return; }
    app.innerHTML = `<div class="card auth-card"><h1>Check your email</h1>
      <p>We sent a confirmation link to <strong>${esc(email)}</strong>. Open it, then <a href="login.html">log in</a>.</p></div>`;
  } catch (e2) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(e2))}</div>`;
    setBusy(btn, false);
  }
}

if (!backendNotice(app)) render();
