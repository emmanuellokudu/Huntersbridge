# 09 · Testing and Demo

## What has been run
| Suite | Command | Result |
|---|---|---|
| RLS / database (local Postgres 16 + Supabase shim) | `supabase/tests/run.sh` | **72 / 72 pass** (baseline; not re-run locally on Windows without `psql`) |
| UI smoke (headless Chromium, fake backend) | `NODE_PATH=<playwright> node tests/ui/smoke.js` | **43 / 43 pass** |
| Real Supabase E2E & 28 live security checks | Playwright + PostgREST/Storage probes against `localhost:3000` | **All checklist items & 28 / 28 security checks pass** |
| JS syntax check of all modules | `node --check` | **pass** |

**Not yet tested:** live deployed Vercel URL (pending GitHub push + Vercel import), real devices, screen readers.

## RLS coverage (examples)
Self-promotion to reviewer denied · signup with `role=reviewer` downgraded · cross-user reads/writes blocked · private details unreadable by anyone else · employer/reviewer cannot create professional content · duplicate pending review blocked · professional cannot set status, insert or edit reviews · reviewer cannot spoof id or review twice · reviews immutable · anon sees only public + reviewed content · storage: own-folder uploads only, private until public, reviewers can open evidence.

## Manual acceptance checklist (real Supabase)
- [x] Register professional → log in → log out
- [x] Save profile, make public, open `profile.html?u=…` in a private window
- [x] Add project + PNG/PDF; try a 6 MB file and an .exe (both rejected)
- [x] Request review → appears in reviewer queue
- [x] Reviewer opens evidence, saves review; second attempt impossible
- [x] Professional sees feedback; cannot edit it
- [x] Submit an assessment with a link; share after review
- [x] Employer/anonymous browses, searches, opens evidence
- [x] Private project and notes not visible anonymously
- [x] Professional visiting `review.html` is redirected
- [x] 375 px layout has no horizontal scroll

## Demo script (5 min)
1. **Problem (30 s):** skilled refugees lack recognised credentials; employers can't see ability.
2. **Amina (90 s):** register → profile → add "Clinic website" with screenshot → request review.
3. **Rita (60 s):** reviewer queue → open evidence → score rubric → save feedback.
4. **Back to Amina (30 s):** feedback appears; share on public profile.
5. **Eve (60 s):** browse → open Amina → point out *Self-reported* vs *Reviewed* → open evidence → Contact.
6. **Trust & scale (30 s):** database-enforced permissions, immutable reviews, repeatable with volunteer reviewers.

Seed demo accounts only in your own Supabase project; label demo content as demo.
