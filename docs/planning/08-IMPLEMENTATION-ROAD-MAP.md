# 08 · Implementation Roadmap

Hackathon window: **25–26 Nov 2026**; submission deadline **27 Nov 2026**.

## Status
| Stage | Scope | Status |
|---|---|---|
| 1 Inspect & plan | Read brief + concept note, checklist | ✅ done |
| 2 Foundation | Structure, design system, Supabase client, migrations | ✅ done |
| 3 Core | Auth, profiles, projects, evidence, assessments, review, public profiles, browse | ✅ done |
| 4 Integration | Loading/empty/success/error states, role guards | ✅ done (verified with fake backend) |
| 5 Test & deploy | RLS suite, UI smoke, build config | ✅ tests; ⛔ **deploy not done** (needs Supabase + Vercel access) |

## Remaining to demo (do in this order, ~1–2 h)
1. Create Supabase project; run migrations 001→005 (SQL Editor).
2. Auth → Email: disable "Confirm email" for the demo.
3. Put URL + anon key in Vercel env vars (or `js/config.js` locally).
4. Register 2 professionals + 1 employer + 1 reviewer; promote reviewer via `supabase/admin/grant_reviewer.sql`.
5. Walk the demo script in doc 09 on a real phone and a laptop; fix anything found.
6. Push to GitHub, deploy on Vercel, add the URL to Supabase Auth URL config.
7. Record a 2-minute backup video of the happy path.

## Post-hackathon backlog
- Password reset, email change.
- Re-review flow when a reviewed project is edited.
- Reviewer assignment, SLA reminders.
- Employer shortlist + contact request logging.
- Credential-bridging and legal/financial onboarding modules (concept-note tracks 2–3).
- Server-side search, pagination, analytics on profile views.
- Offline-safe asset bundling instead of CDN.
