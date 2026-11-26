// Vercel build: copies the static site into dist/ (so supabase/ and scripts/ are not published)
// and writes dist/js/config.js from SUPABASE_URL / SUPABASE_ANON_KEY.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const f of fs.readdirSync(root)) if (f.endsWith(".html")) fs.copyFileSync(path.join(root, f), path.join(dist, f));
fs.cpSync(path.join(root, "css"), path.join(dist, "css"), { recursive: true });
fs.cpSync(path.join(root, "js"), path.join(dist, "js"), { recursive: true });
execFileSync(process.execPath, [path.join(__dirname, "generate-config.js"), path.join(dist, "js", "config.js")], { stdio: "inherit", env: process.env });
console.log("Build complete -> dist/");
