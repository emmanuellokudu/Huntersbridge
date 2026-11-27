// Writes js/config.js from environment variables (for local dev; Vercel uses scripts/build.js).
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/generate-config.js
const fs = require("fs");
const path = require("path");
const url = process.env.SUPABASE_URL || "";
const key = process.env.SUPABASE_ANON_KEY || "";
if (process.env.SUPABASE_SERVICE_ROLE_KEY && key === process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Refusing to write: SUPABASE_ANON_KEY must not be the service-role key."); process.exit(1);
}
const out = `// Generated from environment variables. Public values only (anon key).
window.HUNTERSBRIDGE_CONFIG = ${JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: key }, null, 2)};
window.TALENTBRIDGE_CONFIG = window.HUNTERSBRIDGE_CONFIG;
`;
const target = process.argv[2] || path.join(__dirname, "..", "js", "config.js");
fs.writeFileSync(target, out);
console.log(url && key ? `Wrote ${target}` : `Wrote ${target} with EMPTY values — set SUPABASE_URL and SUPABASE_ANON_KEY.`);
