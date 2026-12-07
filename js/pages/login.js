import { isConfigured } from "../supabase.js";
import { signIn, getMyProfile } from "../auth.js";
import { $, renderChrome, esc, friendlyError, backendNotice, setBusy, homeFor } from "../ui.js";

renderChrome(null);
const app = $("#app");

function render() {
  app.innerHTML = `<div class="card auth-card">
    <h1>Log in</h1>
    <form id="form" novalidate>
      <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required></div>
      <div id="msg"></div>
      <p class="small" style="text-align:right;margin:-.25rem 0 .75rem"><a href="forgot-password.html">Forgot password?</a></p>
      <button class="btn btn-primary btn-block" type="submit">Log in</button>
    </form>
    <p class="small muted" style="margin-top:1rem">New here? <a href="register.html">Create an account</a></p>
  </div>`;
  $("#form").addEventListener("submit", onSubmit);
}

async function onSubmit(e) {
  e.preventDefault();
  const msg = $("#msg"), btn = e.submitter;
  const email = $("#email").value.trim(), password = $("#password").value;
  if (!email || !password) { msg.innerHTML = `<div class="alert alert-error" role="alert">Enter your email and password.</div>`; return; }
  setBusy(btn, true, "Logging in…");
  try {
    await signIn(email, password);
    const profile = await getMyProfile();
    const next = new URLSearchParams(location.search).get("next");
    const safeNext = next && /^[a-z-]+(\.html)?(\?[\w=&%.-]*)?$/i.test(next) ? next : homeFor(profile?.role);
    location.href = safeNext;
  } catch (err) {
    msg.innerHTML = `<div class="alert alert-error" role="alert">${esc(friendlyError(err))}</div>`;
    setBusy(btn, false);
  }
}

if (!backendNotice(app)) render();
