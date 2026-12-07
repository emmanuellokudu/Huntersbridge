import { isConfigured, supabase } from "../supabase.js";
import { getSession, updatePassword } from "../auth.js";
import { $, renderChrome, esc, friendlyError, backendNotice, setBusy } from "../ui.js";

renderChrome(null);
const app = $("#app");

function render() {
  app.innerHTML = `<div class="card auth-card">
    <h1>Choose a new password</h1>
    <div id="msg"></div>
    <form id="form" novalidate>
      <div class="field"><label for="password">New password</label><input id="password" type="password" autocomplete="new-password" minlength="8" required><div class="hint">At least 8 characters.</div></div>
      <div class="field"><label for="confirm">Confirm password</label><input id="confirm" type="password" autocomplete="new-password" minlength="8" required></div>
      <button class="btn btn-primary btn-block" type="submit">Update password</button>
    </form>
  </div>`;
  $("#form").addEventListener("submit", onSubmit);
}

async function onSubmit(e) {
  e.preventDefault();
  const msg = $("#msg"), btn = e.submitter;
  const password = $("#password").value, confirm = $("#confirm").value;
  if (password.length < 8) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">Password must be at least 8 characters.</div>`;
    return;
  }
  if (password !== confirm) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">Passwords do not match.</div>`;
    return;
  }
  setBusy(btn, true, "Updating…");
  try {
    await updatePassword(password);
    await supabase.auth.signOut();
    app.innerHTML = `<div class="card auth-card">
      <h1>Password updated</h1>
      <p>Your password has been changed. <a href="login.html">Log in with your new password</a>.</p>
    </div>`;
  } catch (err) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))}</div>`;
    setBusy(btn, false);
  }
}

async function init() {
  if (backendNotice(app)) return;
  const session = await getSession();
  if (!session) {
    app.innerHTML = `<div class="card auth-card"><h1>Reset link expired</h1>
      <p class="muted">This password reset link is invalid or has expired.</p>
      <p><a class="btn btn-primary" href="forgot-password.html">Request a new link</a></p></div>`;
    return;
  }
  render();
}

init();
