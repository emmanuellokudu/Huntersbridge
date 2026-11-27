// Supabase client + configuration check.
// The client library is loaded from a pinned CDN version. If it can't be loaded (offline, blocked),
// `loadFailed` is set so pages can show a clear message instead of hanging.
const SUPABASE_JS_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const cfg = window.HUNTERSBRIDGE_CONFIG || window.TALENTBRIDGE_CONFIG || {};

export const hasCredentials = Boolean(
  cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && /^https:\/\//.test(cfg.SUPABASE_URL)
);

let client = null;
export let loadFailed = false;
if (hasCredentials) {
  try {
    const { createClient } = await import(SUPABASE_JS_URL);
    client = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  } catch (e) {
    loadFailed = true;
    console.error("Huntersbridge: could not load the Supabase client library.", e);
  }
}

export const supabase = client;
export const isConfigured = Boolean(client);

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
