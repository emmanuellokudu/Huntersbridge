// Supabase client + configuration check.
// The client library is loaded from a pinned CDN version. If it can't be loaded (offline, blocked),
// `loadFailed` is set so pages can show a clear message instead of hanging.
const SUPABASE_JS_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const cfg = window.HUNTERSBRIDGE_CONFIG || window.TALENTBRIDGE_CONFIG || {};

export const hasCredentials = Boolean(
  cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && /^https:\/\//.test(cfg.SUPABASE_URL)
);

let client = null;
let passwordRecoverySession = null;
export let loadFailed = false;
if (hasCredentials) {
  try {
    const { createClient } = await import(SUPABASE_JS_URL);
    client = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session?.user?.id && session.access_token && session.refresh_token) {
        passwordRecoverySession = {
          userId: session.user.id,
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
        };
      } else if (event === "SIGNED_OUT") {
        passwordRecoverySession = null;
      }
    });
  } catch (e) {
    loadFailed = true;
    console.error("Huntersbridge: could not load the Supabase client library.", e);
  }
}

export const supabase = client;
export const isConfigured = Boolean(client);

export function getPasswordRecoverySession() {
  return passwordRecoverySession;
}

export async function updatePasswordFromRecovery(recoverySession, password) {
  const { createClient } = await import(SUPABASE_JS_URL);
  let storedSession = null;
  const storage = {
    getItem: async () => storedSession,
    setItem: async (_key, value) => { storedSession = value; },
    removeItem: async () => { storedSession = null; },
  };
  const recoveryClient = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storage },
  });
  const { data, error } = await recoveryClient.auth.setSession({
    access_token: recoverySession.accessToken,
    refresh_token: recoverySession.refreshToken,
  });
  if (error) throw error;
  if (data.session?.user?.id !== recoverySession.userId) {
    throw new Error("The recovery link is no longer valid for this account. Request a new link.");
  }
  const { data: updated, error: updateError } = await recoveryClient.auth.updateUser({ password });
  if (updateError) throw updateError;
  return updated;
}

export const EVIDENCE_BUCKET = "evidence";
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_FILE_TYPES = {
  "application/pdf": "PDF",
  "image/png": "PNG",
  "image/jpeg": "JPG",
  "image/webp": "WebP",
  "text/plain": "TXT",
  "application/zip": "ZIP",
};
