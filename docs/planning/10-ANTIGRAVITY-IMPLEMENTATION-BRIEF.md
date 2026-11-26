# 10 · Implementation Brief (handoff)

You are continuing TalentBridge, a working vanilla-JS + Supabase app. **Read first:** `README.md`, then docs 01–09 in this folder.

## Current state
All MVP pages exist and are wired to Supabase through `js/api.js`. Database and policies are in `supabase/migrations/`. Tests exist and pass locally. **Not yet done:** connecting a real Supabase project, deploying to Vercel, GitHub repo.

## Rules
1. Don't add frameworks. Keep modules small and named by page.
2. Never put or request the Supabase service-role key. Only the anon key goes to the client.
3. Every access rule belongs in RLS; add a test to `supabase/tests/01_rls_tests.sql` for any new policy.
4. Don't add "verified"/"certified" wording or invent scores/users. Reviewed = a named reviewer scored that item.
5. Keep Self-reported vs Reviewed labelling on every public surface.
6. Escape all user text (`esc`) and pass links through `safeUrl`.
7. Re-run both test suites before finishing; report only what was actually run.

## Tasks in order
1. Create Supabase project → run migrations 001–005 → disable email confirmation (demo).
2. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`; `node scripts/generate-config.js`; serve locally.
3. Create reviewer via `supabase/admin/grant_reviewer.sql`.
4. Execute the manual checklist in doc 09; fix defects found (expect surprises around embedded selects and storage signed URLs, which are only tested against fakes).
5. Deploy: GitHub → Vercel (build `node scripts/build.js`, output `dist`), add env vars, set Supabase redirect URL.
6. Update README "Status", test results and public URL.

## Definition of done
Acceptance list in the original brief: register/login; profile; project evidence; assessment submission; reviewer review; feedback displays; public profile shareable; employers inspect public evidence; access restrictions hold; works on mobile and desktop; no dead buttons.

## Report back with
Folder structure · feature checklist · migrations & policies · env vars · setup + deploy steps · test results (real) · known limitations · outstanding tasks · public URL and repo (if they exist).
