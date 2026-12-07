# Huntersbridge

**Show your skills. Build trust. Unlock opportunities.**
Portfolio, practical-assessment and reviewer-feedback platform for skilled refugee digital professionals
(PLP × ILO Mini-Hackathon). Vanilla HTML/CSS/JS + Supabase (Auth, Postgres, Storage), hosted on Vercel.

> **Status:** connected to a real Supabase project and verified end-to-end (Auth, Postgres RLS, Storage signed URLs, desktop & 375 px mobile); **ready for GitHub push & Vercel deployment**.
> See [Known limitations](#known-limitations) and [Testing](#testing).
> **Spec note:** the ten spec documents in `docs/planning/` (`01-…` to `10-…`) were reconstructed from the implementation brief,
> concept note, and built application.

## Folder structure
```
index.html, login.html, register.html     public / auth pages
dashboard.html, profile-edit.html,        professional pages
projects.html, assessments.html
review.html                               reviewer queue + review form
browse.html, profile.html?u=<slug>        public talent browse + shareable public profile
css/styles.css                            design tokens + components (mobile-first)
js/config.js                              Supabase URL + anon key (public values only)
js/supabase.js, auth.js, api.js, ui.js    client, session/guards, data layer, shared UI helpers
js/pages/*.js                             one module per page
supabase/migrations/001–009_*.sql         schema, RLS, storage buckets, assessment seed, public catalogue, work details, avatar & performance ratings
supabase/admin/grant_reviewer.sql         how to promote a user to reviewer
supabase/tests/                           RLS test suite (local Postgres) + run.sh
tests/ui/                                 headless smoke test + fake backend (test-only)
scripts/build.js, generate-config.js      Vercel build / local config generation
vercel.json, .env.example, package.json
```

## Feature checklist
| Area | Status |
|---|---|
| Register, login, logout, password recovery, session, role-based nav, protected pages | ✅ implemented |
| Profile create/update: headline, bio, location, skills, portfolio + contact links, visibility switch | ✅ |
| Work details: availability, work preference, experience (years + text), education, languages, expected rate | ✅ (self-reported badge on profile & editor) |
| Private details (phone, notes) kept in a separate owner-only table | ✅ |
| Projects: create / edit / delete, description, link, skills, public toggle, review status badge | ✅ |
| Evidence upload (PDF, PNG, JPG, WebP, TXT, ZIP; ≤ 5 MB) to private bucket, signed-URL viewing | ✅ |
| Assessments: list, instructions, submit (text/link/files), history, share toggle, withdraw while pending | ✅ (4 task briefs seeded; **no results or scores are seeded**) |
| Reviewer: queue (pending/reviewed), open evidence, 4-criterion rubric + overall + written feedback, immutable once saved, name/date stamped by the database | ✅ |
| Public profile: shareable URL, self-reported vs reviewed clearly labelled, reviewed evidence + feedback, contact/portfolio links | ✅ |
| Employer/visitor: browse + search public profiles, inspect public evidence and reviews | ✅ |
| Employer registration (role `employer`) | ✅ |
| Loading, empty, success (toast) and error states; keyboard focus styles, skip link, reduced-motion | ✅ |

## Setup (local)
1. Create a Supabase project. In **SQL Editor** run, in order, every file in `supabase/migrations/` (001 → 009).
2. **Authentication → Providers → Email:** for a quick demo turn off "Confirm email" (otherwise users must click the emailed link before logging in).
3. Copy the project URL and **anon** key (Project Settings → API) into your shell, then generate config and serve:
   ```bash
   cp .env.example .env            # fill in values, then:
   export $(grep -v '^#' .env | xargs)
   node scripts/generate-config.js # writes js/config.js
   npx serve . -l 3000             # or: python3 -m http.server 3000
   ```
4. Register a normal account for your reviewer, then promote it (edit the email first): `supabase/admin/grant_reviewer.sql`.

### Environment variables
| Name | Where | Notes |
|---|---|---|
| `SUPABASE_URL` | build/local | Public project URL |
| `SUPABASE_ANON_KEY` | build/local | Public anon key. Safe in the browser **only because RLS is on** |
| ~~service-role key~~ | **never** | Not used and must never be added to this app; `generate-config.js` refuses to write it |

## Deploy to Vercel
1. Push this folder to a GitHub repo (none is connected yet) and import it in Vercel.
2. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as environment variables.
3. `vercel.json` already sets build command `node scripts/build.js` and output `dist/` (only `*.html`, `css/`, `js/` are published; `supabase/`, `scripts/`, `tests/` are not).
4. In Supabase → Authentication → URL Configuration, add the Vercel URL as Site URL / redirect.

## Security model (enforced in the database, not the UI)
Row Level Security is enabled on all 8 tables and on the storage bucket. Highlights (`002_rls.sql`, `003_storage.sql`):
- `profiles.role` cannot be written by clients (column grants + no insert policy). The signup trigger turns any requested role other than `professional`/`employer` into `professional`; reviewers are granted only via SQL by an admin.
- Professionals can only read/write their own profile, private details, projects, submissions and files. Employers cannot create profiles/projects/submissions.
- Reviewers can read submissions, the projects/files attached to submissions, and insert **one** review per pending submission as themselves. Reviews have **no update or delete** permission for anyone, so a professional cannot alter feedback (nor can a reviewer after saving). A trigger blocks self-review and stamps reviewer name and date server-side.
- Visitors (`anon`) see a profile only if `is_public`; a project/review/evidence file only if the profile **and** the project are public (assessments additionally need the owner's "share" flag) and the submission is reviewed. `profile_private` is never readable by anyone but its owner.
- Storage: private bucket, 5 MB limit and MIME allow-list at bucket level, owner-folder upload policy, reviewer and public-evidence read policies. DB checks also cap size and force link formats (`https?://`).

## Testing
Run what was actually run:
- **UI smoke — 51 / 51 passed**, headless Chromium, desktop 1280px and mobile 375px, all 10 pages, no JS errors or horizontal overflow, form validation, route guards, public-profile labelling, work details & rate rendering, dialog reload/close flow, styled logout confirmation dialog, and error mapping: `NODE_PATH=<playwright-node-modules> node tests/ui/smoke.js` (uses `tests/ui/fake-supabase.js`, test-only).
- **Real Supabase E2E & security verification — passed** against the connected Supabase project (`http://localhost:3000` with generated `js/config.js`):
  - Full acceptance checklist in `docs/planning/09-TESTING-AND-DEMO.md` verified end-to-end across professional (`emmanuel@gmail.com`, `daniel@gmail.com`), reviewer (`james@gmail.com`), employer (`salah@gmail.com`), and anonymous visitor flows on desktop (1280px) and mobile (375px), including real PNG/PDF uploads, signed URLs, 6 MB / `.exe` rejections, and 0 console/page errors.
  - 28 / 28 live RLS and Storage security checks passed using real account JWTs and anonymous requests (no `service_role` key anywhere in repo or `dist/`).
- **Database/RLS local script (`supabase/tests/run.sh`)**: baseline 72 / 72 passed on local PostgreSQL 16 (not re-run on this Windows host because `psql`/Docker are unavailable locally; SQL migrations `001`–`005` are unchanged).

**Not yet tested:** live Vercel deployment URL (pending GitHub push + Vercel import + Supabase Auth URL configuration), screen-reader testing, load.

## Design & rubric notes (reconstructed specs)
- Visual identity: crimson + teal palette on warm white (Power Learn Project-style), Poppins, 12px radii, 44px touch targets.
- Rubric: four criteria (technical quality, completeness vs brief, clarity, professional practice) scored 1–4, plus an overall outcome (*Meets standard / Developing / Needs improvement*) and 20+ chars of feedback.
- Review labels are deliberately not "verified"/"certified": a *Reviewed* badge means a named reviewer scored that specific piece of work.
- Any reviewer can pick up any pending submission (no assignment workflow).
- Information architecture and wireframes in `docs/planning/03` and `05` were documented from the built application.

## Known limitations
- Not yet pushed to GitHub or imported into Vercel from this environment (no `gh`/`vercel` CLI installed).
- Editing a project after it was reviewed does not reset the *Reviewed* badge; the review applies to the version that was submitted (a new review can be requested).
- Deleting a project removes its files client-side on a best-effort basis; a failed call can leave orphaned storage objects.
- Public projects expose their evidence files to visitors even before review (labelled *Self-reported*).
- Browse queries up to 60 public profiles ordered by `updated_at desc` for text search; skill search runs client-side over up to 200 public profiles.
- Supabase JS is loaded from jsDelivr (pinned `2.45.4`); offline use shows an error message rather than working.
- No email change, admin UI, notifications, or credential/legal/work-authorisation modules (outside the stated MVP).

## Outstanding tasks
1. Push the initialised Git repository to GitHub, import into Vercel (`node scripts/build.js`, output `dist`), set `SUPABASE_URL` and `SUPABASE_ANON_KEY`, add the Vercel URL to Supabase Auth → URL Configuration, and run a final live verification against the deployed URL.
