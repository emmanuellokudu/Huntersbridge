// Headless smoke test: renders every page (desktop + 375px mobile) with a fake backend and checks
// for JS errors, horizontal overflow and a few key interactions. Run: node tests/ui/smoke.js
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const stub = fs.readFileSync(path.join(__dirname, "fake-supabase.js"), "utf8");
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); if (!ok) failures++; };

const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const f = path.join(root, u === "/" ? "index.html" : u);
  fs.readFile(f, (e, d) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }), r.end(d)));
}).listen(8099, async () => {
  const b = await chromium.launch();
  async function open(ctx, url, { role = "professional", guest = false, configured = true, recovery = null } = {}) {
    const pg = await ctx.newPage(); const errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    pg.on("console", (m) => m.type() === "error" && !/ERR_TUNNEL|fonts\.g|net::ERR/.test(m.text()) && errs.push(m.text()));
    await pg.route(/cdn\.jsdelivr\.net.*supabase/, (route) => route.fulfill({ contentType: "text/javascript", body: stub }));
    await pg.route(/fonts\.(googleapis|gstatic)/, (route) => route.abort());
    await pg.addInitScript(([c, role, guest, recovery]) => {
      window.__TB_ROLE = role; window.__TB_GUEST = guest;
      window.__TB_RECOVERY = recovery;
      if (c) {
        window.HUNTERSBRIDGE_CONFIG = { SUPABASE_URL: "https://fake.supabase.co", SUPABASE_ANON_KEY: "anon" };
        window.TALENTBRIDGE_CONFIG = window.HUNTERSBRIDGE_CONFIG;
      }
    }, [configured, role, guest, recovery]);
    // config.js may contain real values locally; always intercept it so configured/unconfigured states are isolated
    await pg.route("**/js/config.js", (route) => route.fulfill({
      contentType: "text/javascript",
      body: configured ? "" : "window.HUNTERSBRIDGE_CONFIG = {}; window.TALENTBRIDGE_CONFIG = {};",
    }));
    await pg.goto(`http://localhost:8099/${url}`, { waitUntil: "networkidle" });
    return { pg, errs };
  }
  const shots = process.env.SHOTS;
  for (const mobile of [false, true]) {
    const ctx = await b.newContext({ viewport: mobile ? { width: 375, height: 800 } : { width: 1280, height: 800 } });
    const tag = mobile ? "mobile" : "desktop";
    const cases = [
      ["index.html", { guest: true }], ["login.html", { guest: true }], ["register.html", { guest: true }],
      ["dashboard.html", {}], ["profile-edit.html", {}], ["projects.html", {}], ["assessments.html", {}],
      ["review.html", { role: "reviewer" }], ["review.html?id=s2", { role: "reviewer" }], ["browse.html", { guest: true }],
      ["profile.html?u=test-user", { role: "employer" }], ["profile.html?u=nobody", { role: "employer" }],
    ];
    for (const [url, opts] of cases) {
      const { pg, errs } = await open(ctx, url, opts);
      const overflow = await pg.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      const text = await pg.locator("main").innerText();
      check(!errs.length && !overflow && !/^\s*Loading…\s*$/.test(text), `${tag} ${url}${errs.length ? " errors: " + errs[0] : ""}${overflow ? " (horizontal overflow)" : ""}`);
      if (shots && !url.includes("nobody")) await pg.screenshot({ path: path.join(shots, `${tag}-${url.replace(/[^a-z0-9]+/gi, "_")}.png`), fullPage: true });
      await pg.close();
    }
    await ctx.close();
  }
  // ---- content / interaction checks (desktop) ----
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  let pg;
  ({ pg } = await open(ctx, "reset-password.html"));
  check(/Reset link expired/.test(await pg.locator("main").innerText()), "reset page rejects sessions without a recovery link");
  await pg.close();
  ({ pg } = await open(ctx, "reset-password.html", { recovery: { user: { id: "u2" }, access_token: "recovery-token", refresh_token: "recovery-refresh" } }));
  check(/Account mismatch/.test(await pg.locator("main").innerText()) && !(await pg.locator("#form").count()), "reset page rejects a recovery link for a different signed-in account");
  await pg.close();
  const recovery = { user: { id: "u1", email: "test@example.com" }, access_token: "recovery-token", refresh_token: "recovery-refresh" };
  ({ pg } = await open(ctx, "reset-password.html", { recovery }));
  await pg.fill("#password", "new-password-123");
  await pg.fill("#confirm", "new-password-123");
  await pg.evaluate(() => { window.__SIGNOUT_GLOBAL_ERROR = true; });
  await pg.click("#form button[type=submit]");
  await pg.waitForSelector("text=Password updated");
  check(await pg.evaluate(() => window.__UPDATED_PASSWORD) === "new-password-123" && (await pg.evaluate(() => window.__SIGNOUT_CALLS)).length === 2, "password recovery updates the bound account and retries local sign-out");
  await pg.close();
  ({ pg } = await open(ctx, "reset-password.html", { recovery }));
  await pg.evaluate(() => { window.__TB_SESSION_USER = "u2"; });
  await pg.fill("#password", "new-password-123");
  await pg.fill("#confirm", "new-password-123");
  await pg.click("#form button[type=submit]");
  check(/different account/.test(await pg.locator("#msg").innerText()) && !(await pg.evaluate(() => window.__UPDATED_PASSWORD)), "password update rechecks the signed-in account before changing it");
  await pg.close();
  ({ pg } = await open(ctx, "reset-password.html", { recovery }));
  await pg.fill("#password", "new-password-123");
  await pg.fill("#confirm", "new-password-123");
  await pg.evaluate(() => { window.__SIGNOUT_GLOBAL_ERROR = true; window.__SIGNOUT_LOCAL_ERROR = true; });
  await pg.click("#form button[type=submit]");
  check(/couldn't sign you out/.test(await pg.locator("#msg").innerText()) && !(await pg.locator("h1").innerText()).includes("Password updated"), "reset page does not show success if both sign-out attempts fail");
  await pg.close();
  ({ pg } = await open(ctx, "profile.html?u=test-user", { role: "employer" }));
  let t = await pg.locator("main").innerText();
  check(/Self-reported/.test(t) && /Reviewed/.test(t) && /Fixture feedback text/.test(t) && /Test Reviewer/.test(t), "public profile shows self-reported + reviewed labels and reviewer feedback");
  check(/Available now/.test(t) && /\$25\.00 per hour/.test(t) && /English, Swahili/.test(t) && /4 years building responsive web apps/.test(t) && /BSc Computer Science/.test(t), 'public profile shows availability, "$25.00 per hour", languages, experience and education, with the Self-reported label');
  check(await pg.locator(".btn-linkedin").isVisible() && /Verified/.test(await pg.locator(".btn-linkedin").innerText()), "public profile renders verified accessible LinkedIn link");
  check(await pg.locator(".btn-email").isVisible() && /Verified/.test(await pg.locator(".btn-email").innerText()) && await pg.locator(".icon-email").isVisible(), "public profile renders verified accessible email button with icon");
  check(await pg.locator(".avatar-img").first().isVisible(), "public profile renders avatar image");
  check(await pg.locator(".stars-gold").first().isVisible() && await pg.locator(".badge-top-performer").first().isVisible(), "public profile renders star rating and Top Performer badge");
  await pg.click("#btn-open-rate");
  check(await pg.locator("#rate-dlg[open]").isVisible(), "Rate professional button opens rating dialog");
  await pg.click("#btn-close-rate");
  check(!(await pg.locator("text=Private notes").count()), "public profile contains no private-details section");
  ({ pg } = await open(ctx, "profile.html?u=nobody", { role: "employer" }));
  check(/not found|not public/i.test(await pg.locator("main").innerText()), "unknown/private slug shows 'Profile not found'");
  ({ pg } = await open(ctx, "browse.html", { guest: true }));
  check(/Test User/.test(await pg.locator("main").innerText()), "browse lists public profiles");
  check(await pg.locator("article.card .avatar").first().isVisible(), "browse cards render avatars");
  check(await pg.locator("article.card .stars-gold").first().isVisible(), "browse cards render performance star ratings");
  await pg.fill("#q", "HTML");
  await pg.click("#search button[type=submit]");
  check(/Test User/.test(await pg.locator("#results").innerText()), "browse search filters by skill");
  await pg.fill("#q", "nonexistentquery123");
  await pg.click("#search button[type=submit]");
  check(/No matches found/.test(await pg.locator("#results").innerText()), "browse search shows empty message on no match");
  await pg.click("#btn-reset-search");
  check(/Test User/.test(await pg.locator("#results").innerText()), "clear search resets results");
  check((await pg.locator("header nav a").allInnerTexts()).join(",").includes("Log in"), "guest nav shows Log in / Register");
  check(!/Mini-Hackathon|official credential/i.test(await pg.locator("#site-footer").innerText()), "public footer omits hackathon/credential line");
  await pg.click('a:has-text("View profile")');
  await pg.waitForURL(/profile.*[?&]u=test-user/);
  check(/Test User/.test(await pg.locator("main").innerText()), "guest clicking View profile opens public profile");
  ({ pg } = await open(ctx, "browse.html", { role: "employer" }));
  await pg.click('a:has-text("View profile")');
  await pg.waitForURL(/profile.*[?&]u=test-user/);
  check(/Test User/.test(await pg.locator("main").innerText()), "logged-in user clicking View profile opens profile detail");
  ({ pg } = await open(ctx, "projects.html"));
  await pg.click("#new"); check(await pg.locator("dialog[open] #p-title").isVisible(), "Add project opens form dialog");
  await pg.fill("#p-title", "ab"); await pg.click("dialog button[type=submit]");
  check(/at least 3 characters/.test(await pg.locator("#fmsg").innerText()), "project form validates input before saving");
  await pg.fill("#p-title", "Valid project"); await pg.fill("#p-desc", "A valid project description with enough characters.");
  await pg.click("dialog button[type=submit]");
  await pg.waitForSelector("dialog[open]", { state: "detached" });
  check(true, "project form reloads and closes dialog cleanly on valid save");
  ({ pg } = await open(ctx, "assessments.html"));
  await pg.click("[data-start]"); await pg.click("dialog button[type=submit]");
  check(/Add a written response/.test(await pg.locator("#fmsg").innerText()), "assessment submit requires a response, link or file");
  await pg.fill("#s-text", "My valid assessment response text.");
  await pg.click("dialog button[type=submit]");
  await pg.waitForSelector("dialog[open]", { state: "detached" });
  check(true, "assessment form reloads and closes dialog cleanly on valid submit");
  ({ pg } = await open(ctx, "profile-edit.html"));
  check(await pg.locator("#availability").isVisible() && await pg.locator("#work_preference").isVisible() && await pg.locator("#experience_years").isVisible() && await pg.locator("#expected_rate").isVisible(), "the profile form has the new fields");
  check(await pg.locator("#btn-choose-avatar").isVisible(), "profile form has avatar upload button");
  check((await pg.locator("#contact_link").inputValue()) === "test@example.com", "profile-edit displays clean email without mailto: prefix");
  await pg.fill("#contact_link", "invalid-email-format"); await pg.click("#form button[type=submit]");
  check(/valid email address/i.test(await pg.locator("#msg").innerText()), "profile form rejects invalid email format");
  await pg.fill("#contact_link", "test@example.com");
  await pg.fill("#experience_years", "99"); await pg.click("#form button[type=submit]");
  check(/whole number between 0 and 60/i.test(await pg.locator("#msg").innerText()), "profile form rejects experience years of 99");
  await pg.fill("#experience_years", "4");
  await pg.fill("#headline", ""); await pg.fill("#portfolio_url", "notaurl"); await pg.click("#form button[type=submit]");
  check(/Portfolio link must start with http/.test(await pg.locator("#msg").innerText()), "profile form validates links");
  ({ pg } = await open(ctx, "review.html?id=s2", { role: "reviewer" }));
  await pg.click("#rform button[type=submit]");
  check(/Score every rubric criterion/.test(await pg.locator("#rmsg").innerText()), "review form requires all rubric scores");
  ({ pg } = await open(ctx, "review.html", { role: "professional" }));
  await pg.waitForURL(/dashboard\.html/); check(true, "professional is redirected away from reviewer page");
  ({ pg } = await open(ctx, "dashboard.html", { guest: true }));
  await pg.waitForURL(/login\.html/); check(true, "guest is redirected from protected page to login");
  ({ pg } = await open(ctx, "register.html", { guest: true }));
  check(await pg.locator("input[name=role][value=reviewer]").count() === 0, "registration offers no reviewer role");
  ({ pg } = await open(ctx, "dashboard.html"));
  check(await pg.locator("#site-nav .nav-avatar").isVisible(), "navbar renders user avatar next to logout button");
  check((await pg.locator("#logout-btn").innerText()).trim() === "Log out", "logout button displays 'Log out' without raw name");
  check(!/Mini-Hackathon|official credential/i.test(await pg.locator("#site-footer").innerText()), "dashboard footer omits hackathon/credential line");
  await pg.click("#logout-btn");
  check(await pg.locator("dialog#confirm-dlg[open]").isVisible(), "logout opens designed confirmation dialog");
  await pg.click('#confirm-dlg [data-confirm="no"]');
  check(!(await pg.locator("dialog#confirm-dlg[open]").count()) && /dashboard\.html/.test(pg.url()), "logout stays on page when confirmation is cancelled");
  await pg.click("#logout-btn");
  await pg.click('#confirm-dlg [data-confirm="yes"]');
  await pg.waitForURL(/index\.html/);
  check(/index\.html/.test(pg.url()), "logout redirects to index.html when confirmed");
  ({ pg } = await open(ctx, "dashboard.html", { configured: false, guest: true }));
  check(/Backend not connected/.test(await pg.locator("main").innerText()), "unconfigured app says so honestly");
  const rateLimitMsg = await pg.evaluate(async () => {
    const { friendlyError } = await import("./js/ui.js");
    return friendlyError({ message: "email rate limit exceeded" });
  });
  check(/Too many attempts/.test(rateLimitMsg), "friendlyError maps rate limit errors cleanly");
  await b.close(); srv.close();
  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll UI smoke checks passed");
  process.exit(failures ? 1 : 0);
});
