import { isConfigured } from "../supabase.js";
import { requestPasswordReset } from "../auth.js";
import { $, renderChrome, esc, friendlyError, backendNotice, setBusy } from "../ui.js";

renderChrome(null);
const app = $("#app");

function render() {
  app.innerHTML = `<div class="card auth-card">
    <h1>Forgot password?</h1>
    <p class="muted">Enter your email and we’ll send you a link to choose a new password.</p>
    <div id="msg"></div>
    <form id="form" novalidate>
      <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div>
      <button class="btn btn-primary btn-block" type="submit">Send reset link</button>
    </form>
    <p class="small muted" style="margin-top:1rem"><a href="login.html">Back to log in</a></p>
  </div>`;
  $("#form").addEventListener("submit", onSubmit);
}

async function onSubmit(e) {
  e.preventDefault();
  const msg = $("#msg"), btn = e.submitter;
  const email = $("#email").value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">Enter a valid email address.</div>`;
    return;
  }
  setBusy(btn, true, "Sending…");
  try {
    await requestPasswordReset(email);
    app.innerHTML = `<div class="card auth-card">
      <h1>Check your email</h1>
      <p>If an account exists for <strong>${esc(email)}</strong>, a password reset link has been sent.</p>
      <p class="small muted">The link will expire for security. <a href="login.html">Back to log in</a></p>
    </div>`;
  } catch (err) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))}</div>`;
    setBusy(btn, false);
  }
}

if (!backendNotice(app)) render();
