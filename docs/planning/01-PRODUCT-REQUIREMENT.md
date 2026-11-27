# 01 · Product Requirements — TalentBridge

> **Provenance:** the original planning documents arrived empty (0 bytes). This set was written afterwards from the implementation brief, the Mini-Hackathon concept note and the application as built. It describes what the MVP *does*; treat it as the working spec until the originals are recovered.

**Tagline:** Show your skills. Build trust. Unlock opportunities.

## 1. Problem
Skilled refugees often hold real technical skills but lack recognised credentials, local experience and networks, so they end up underemployed ("brain waste"). Employers cannot tell who can actually do the work. (Concept note, Track 1: *Credential Recognition & Skills Validation*, SDGs 4 & 8.)

## 2. Product idea
A lightweight web platform where refugee digital professionals **demonstrate** skills with real work instead of paper credentials:
1. publish a portfolio with evidence,
2. complete short practical assessments,
3. receive structured, named reviewer feedback,
4. share a public profile employers can inspect.

## 3. Users
| Role | Goal |
|---|---|
| Professional | Prove practical skill; be discoverable |
| Reviewer | Evaluate submitted work fairly against a rubric |
| Employer / client | Find talent and inspect evidence before contacting |

## 4. Scope (MVP)
**In:** registration/login, role-based access, profile (public + private parts), projects with evidence files, 4 practical assessments, reviewer queue + rubric review, public profile URL, browse/search public profiles.
**Out:** legal/work-authorisation and banking onboarding (Tracks 2), mentorship/matching (Track 3), payments, messaging, password reset UI, admin UI, notifications, official certification.

## 5. Functional requirements
| ID | Requirement |
|---|---|
| FR1 | Users register as professional or employer; reviewer role is granted only by an admin |
| FR2 | Professionals create/edit a profile: display name, address (slug), headline, bio, location, skills, portfolio link, contact link, visibility |
| FR3 | Private details (phone, notes) are stored separately and never public |
| FR4 | Projects: create, edit, delete; description, link, skills, public toggle |
| FR5 | Upload evidence (PDF, PNG, JPG, WebP, TXT, ZIP; ≤ 5 MB) to a private store |
| FR6 | Request a review of a project; one open request per project |
| FR7 | Assessments: list, read instructions, submit text/link/files, view history, withdraw while pending |
| FR8 | Reviewers see pending/reviewed submissions, open evidence, score 4 rubric criteria (1–4), choose an overall outcome, write ≥ 20 chars of feedback |
| FR9 | Reviews are immutable; reviewer name and date are stamped by the database |
| FR10 | Public profile at `profile.html?u=<slug>` shows self-reported and reviewed content with distinct labels |
| FR11 | Visitors browse and search public profiles and open evidence of public work |
| FR12 | Professionals control what is public (profile, each project, each assessment) |
| FR13 | Professionals can add work details (availability, work preference, experience years and text, education, languages, and expected rate with currency/period), which are self-reported and displayed publicly on public profiles |

## 6. Non-functional requirements
- **Security:** enforced by Postgres RLS and storage policies, not UI hiding; no service-role key in the client.
- **Accessibility:** semantic HTML, labelled forms, skip link, visible focus, 44 px touch targets, reduced-motion support.
- **Performance:** no framework, no build step beyond copying files; one CDN dependency (supabase-js, pinned).
- **Responsive:** mobile-first; verified at 375 px and 1280 px.
- **Honesty:** no fake verification, no invented scores or users; an unconfigured app says so.

## 7. Success measures (mapped to concept-note benchmarks)
1. *Skills verification* — share of professionals with ≥ 1 reviewed item.
2. *Market fit* — employer profile views → contact-link clicks (not instrumented in MVP).
3. *Sustainability* — reviews completed per reviewer; no manual steps except granting reviewer role.
