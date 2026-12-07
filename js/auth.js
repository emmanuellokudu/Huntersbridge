// Authentication and session helpers.
// Role comes from public.profiles (set server-side); the frontend only reads it.
import { supabase, isConfigured, updatePasswordFromRecovery } from "./supabase.js";
import { renderChrome, homeFor, backendNotice, confirmAction, pageHref } from "./ui.js";

export async function getSession() {
  if (!isConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session || null;
}

export async function getMyProfile() {
  const session = await getSession();
  if (!session) return null;
  let res = await supabase
    .from("profiles").select("id, role, full_name, organisation, avatar_url").eq("id", session.user.id).maybeSingle();
  if (res.error && res.error.message && res.error.message.includes("avatar_url")) {
    res = await supabase
      .from("profiles").select("id, role, full_name, organisation").eq("id", session.user.id).maybeSingle();
  }
  if (res.error) throw res.error;
  const data = res.data;
  if (!data) return null;
  if (!data.avatar_url && data.role === "professional") {
    try {
      const pp = await supabase.from("professional_profiles").select("avatar_url").eq("user_id", session.user.id).maybeSingle();
      if (pp?.data?.avatar_url) data.avatar_url = pp.data.avatar_url;
    } catch {}
  }
  return { ...data, email: session.user.email };
}

export async function signUp({ email, password, fullName, role, organisation }) {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, role, organisation: organisation || null } },
  });
  if (error) throw error;
  return data; // data.session is null when email confirmation is required
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function requestPasswordReset(email) {
  const redirectTo = new URL(pageHref("reset-password.html"), location.href).href;
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
  return data;
}

export async function updatePassword(password, recoverySession) {
  if (!recoverySession) throw new Error("This password reset link is invalid or has expired. Request a new link.");
  const session = await getSession();
  if (!session || session.user.id !== recoverySession.userId) {
    throw new Error("This reset link belongs to a different account than the one currently signed in. Request a new link or open it in a separate browser session.");
  }
  return updatePasswordFromRecovery(recoverySession, password);
}

export async function signOut() {
  const ok = await confirmAction("You will need to log in again to manage your account.", {
    title: "Log out of Huntersbridge?",
    confirmLabel: "Log out",
    cancelLabel: "Stay logged in",
  });
  if (!ok) return;
  if (supabase) await supabase.auth.signOut();
  location.href = "index.html";
}

/**
 * Guard for protected pages. Redirects guests to login and wrong-role users to their home.
 * This is UX only — real enforcement is Row Level Security in the database.
 * Returns the profile, or null if the page should stop rendering.
 */
export async function requireAuth(allowedRoles, mainEl) {
  if (backendNotice(mainEl)) { renderChrome(null); return null; }
  let profile;
  try { profile = await getMyProfile(); }
  catch (e) { renderChrome(null); mainEl.innerHTML = `<div class="alert alert-error">Could not load your account. ${e.message}</div>`; return null; }
  if (!profile) { location.replace(pageHref(`login.html?next=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`)); return null; }
  if (allowedRoles && !allowedRoles.includes(profile.role)) { location.replace(homeFor(profile.role)); return null; }
  renderChrome(profile);
  document.getElementById("logout-btn")?.addEventListener("click", signOut);
  return profile;
}

// For public pages: show the right nav whether or not someone is logged in.
export async function initPublicChrome() {
  let profile = null;
  try { profile = await getMyProfile(); } catch { /* guest */ }
  renderChrome(profile);
  document.getElementById("logout-btn")?.addEventListener("click", signOut);
  return profile;
}
