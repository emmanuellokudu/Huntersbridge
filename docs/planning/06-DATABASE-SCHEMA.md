# 06 · Database Schema

Authoritative SQL: `supabase/migrations/001–009`. Postgres on Supabase; Row Level Security enabled on every table.

## Tables
| Table | Purpose | Key columns |
|---|---|---|
| `profiles` | One per auth user | `id → auth.users`, `role` (professional/reviewer/employer), `full_name`, `organisation`, `avatar_url` |
| `professional_profiles` | Public-facing profile | `user_id` PK, `slug` unique, `display_name`, `headline`, `bio`, `location`, `skills[]`, `portfolio_url`, `contact_link`, `linkedin_url`, `avatar_url`, `availability`, `work_preference`, `experience_years`, `experience`, `education`, `languages[]`, `expected_rate`, `rate_currency`, `rate_period`, `is_public` |
| `profile_private` | Owner-only details | `user_id` PK, `phone`, `notes` |
| `projects` | Portfolio items | `user_id`, `title`, `description`, `project_url`, `skills[]`, `is_public` |
| `assessments` | Task catalogue (admin-managed) | `title`, `skill_area`, `summary`, `instructions`, `est_hours`, `is_active` |
| `submissions` | Project review request **or** assessment response | `kind`, `project_id` / `assessment_id` (exactly one), `response_text`, `link_url`, `share_publicly`, `status` (pending/reviewed) |
| `evidence_files` | File metadata (bytes live in Storage) | `project_id` xor `submission_id`, `storage_path` unique, `file_name`, `mime_type`, `size_bytes` ≤ 5 MB |
| `reviews` | Rubric review | `submission_id` unique, `reviewer_id`, `reviewer_name`, 4 × score 1–4, `overall`, `feedback` 20–3000, `reviewed_at` |
| `performance_ratings` | Client & peer performance reviews | `id` PK, `rater_id → profiles`, `target_id → profiles`, `rating` (1–5), `review_title`, `review_text`, `created_at` |

## Relationships
```
auth.users 1─1 profiles 1─0..1 professional_profiles
                       1─0..1 profile_private
                       1─* projects ─┬─* evidence_files
                       1─* submissions ─┬─* evidence_files
                                        └─0..1 reviews
assessments 1─* submissions
```

## Integrity rules (CHECK / unique / triggers)
- Slug regex `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60 chars, unique.
- All URLs must start `http(s)://` (contact link also `mailto:`).
- `availability` in ('available_now','open_to_offers','part_time','unavailable').
- `work_preference` in ('remote','on_site','hybrid','flexible').
- `experience_years` integer 0–60; `experience` text ≤2000 chars; `education` text ≤1500 chars; `languages` ≤10 items.
- `expected_rate` non-negative < 100,000,000 with 3-letter currency and period ('hour','day','month','project').
- `professional_rate_complete`: `expected_rate is null OR (rate_currency is not null AND rate_period is not null)`.
- One pending review request per project (partial unique index).
- Submission is *either* project *or* assessment (check constraint).
- `before_review_insert`: blocks self-review, stamps `reviewer_name` and `reviewed_at`.
- `after_review_insert`: sets submission `status = 'reviewed'`.
- `handle_new_user`: creates `profiles` row; any requested role other than professional/employer becomes professional.
- `touch_updated_at` on profiles/projects/private details.

## Helper functions (SECURITY DEFINER, avoid RLS recursion)
`current_user_role()`, `is_reviewer()`, `profile_is_public(uid)`, `submission_owner(id)`, `project_owner(id)`, `submission_is_public(id)`, `evidence_is_public(path)`.

## Storage
- Bucket `evidence`, **private**, 5 MB limit, MIME allow-list (pdf, png, jpeg, webp, txt, zip). Path convention `<user_id>/<random>-<filename>`.
- Bucket `avatars`, **public**, 5 MB limit, MIME allow-list (png, jpeg, webp, gif). Path convention `<user_id>/avatar-<timestamp>.<ext>`.

## Seed data
Four assessment briefs (no users, no scores): Responsive landing page (Web development), UI design: onboarding flow (UI/UX design), Data cleaning and summary (Data analysis), Professional client email and plan (Remote work readiness).

## RLS summary
| Table | Owner | Reviewer | Authenticated / Others | Anon (Guest) |
|---|---|---|---|---|
| profiles | read/update own name (not role) | read submitters | read public | none |
| professional_profiles | CRUD own (professionals) | — | read if `is_public` | read if `is_public` (browse) |
| profile_private | CRUD own | none | none | none |
| projects | CRUD own | read if submitted | read if profile+project public | none (auth required) |
| assessments | — | — | read active | read active |
| submissions | insert/withdraw own, toggle share | read all | read if reviewed + public | none (auth required) |
| evidence_files | CRUD own | read for submissions | read if public | none (auth required) |
| reviews | read own | insert as self, **no update/delete** | read if submission public | none (auth required) |

> *Note (Migration 006):* While `professional_profiles` cards remain visible in directory search on `browse.html`, full profile details (projects, submissions, evidence files, rubrics/reviews) require authentication (`to authenticated`) to view. Guests are redirected to login.
