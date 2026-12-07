import { getPasswordRecoverySession, supabase } from "../supabase.js";
import { getSession, updatePassword } from "../auth.js";
import { $, renderChrome, esc, friendlyError, backendNotice, setBusy } from "../ui.js";

renderChrome(null);
const app = $("#app");

function render(recoverySession) {
  app.innerHTML = `<div class="card auth-card">
    <h1>Choose a new password</h1>
    <div id="msg"></div>
    <form id="form" novalidate>
      <div class="field"><label for="password">New password</label><input id="password" type="password" autocomplete="new-password" minlength="8" required><div class="hint">At least 8 characters.</div></div>
      <div class="field"><label for="confirm">Confirm password</label><input id="confirm" type="password" autocomplete="new-password" minlength="8" required></div>
      <button class="btn btn-primary btn-block" type="submit">Update password</button>
    </form>
  </div>`;
  $("#form").addEventListener("submit", (e) => onSubmit(e, recoverySession));
}

async function onSubmit(e, recoverySession) {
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
    await updatePassword(password, recoverySession);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      const { error: localSignOutError } = await supabase.auth.signOut({ scope: "local" });
      if (localSignOutError) {
        throw new Error("Your password was changed, but we couldn't sign you out. Please close this page and log in again.");
      }
    }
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
  const recoverySession = getPasswordRecoverySession();
  if (!recoverySession) {
    app.innerHTML = `<div class="card auth-card"><h1>Reset link expired</h1>
      <p class="muted">This password reset link is invalid or has expired.</p>
      <p><a class="btn btn-primary" href="forgot-password.html">Request a new link</a></p></div>`;
    return;
  }
  if (!session || session.user.id !== recoverySession.userId) {
    app.innerHTML = `<div class="card auth-card"><h1>Account mismatch</h1>
      <p class="muted">This reset link belongs to a different account than the one currently signed in. Request a new link or open it in a separate browser session.</p>
      <p><a class="btn btn-primary" href="forgot-password.html">Request a new link</a></p></div>`;
    return;
  }
  render(recoverySession);
}

init();
