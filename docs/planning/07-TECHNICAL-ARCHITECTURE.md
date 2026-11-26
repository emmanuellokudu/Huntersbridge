# 07 · Technical Architecture

## Stack
HTML5, CSS3, vanilla JavaScript (ES modules), Supabase (Auth, Postgres, Storage), Vercel (static hosting), GitHub (source). No framework, no bundler.

## Runtime
```
Browser ──ES modules──► js/pages/<page>.js ─► js/api.js ─► supabase-js ──HTTPS──► Supabase
   │                         │                                   ├─ Auth (JWT)
   │                         └─ js/ui.js, js/auth.js              ├─ PostgREST + RLS
   └─ css/styles.css                                              └─ Storage (signed URLs)
```
Security boundary is Supabase RLS. The browser holds only the **anon** key.

## Modules
| File | Responsibility |
|---|---|
| `js/config.js` | `window.TALENTBRIDGE_CONFIG` (URL + anon key) |
| `js/supabase.js` | Pinned supabase-js import (dynamic, with load-failure state), limits and MIME list |
| `js/auth.js` | Session, `requireAuth(roles)` guard + redirects, sign up/in/out, public chrome |
| `js/api.js` | All queries/mutations; client-side file validation; signed-URL opening |
| `js/ui.js` | Escaping, toasts, badges, review box, dialogs, nav/footer, errors |
| `js/pages/*.js` | One module per page: dashboard, profile-edit, projects, assessments, review, browse, profile, login, register |

## Key decisions
1. **Authorization in the database.** UI hiding is cosmetic; every rule has an RLS policy and a test.
2. **Separate public/private tables** so private data can never leak through a public select.
3. **Immutable reviews** (no update/delete grants) so professionals can't alter feedback and reviewers can't quietly rewrite it.
4. **Server-stamped reviewer identity and time** via trigger.
5. **Signed URLs (5 min)** for files; bucket stays private.
6. **Escape everything** (`esc`) and allow-list URL protocols (`safeUrl`) before rendering user content.
7. **Honest degradation:** unconfigured or offline → explicit message, no mock data.

## Build & deploy
`scripts/build.js` copies `*.html`, `css/`, `js/` to `dist/` and writes `dist/js/config.js` from `SUPABASE_URL` / `SUPABASE_ANON_KEY`. `vercel.json` sets build command, output dir and security headers (nosniff, frame deny, referrer policy).

## Environment variables
`SUPABASE_URL`, `SUPABASE_ANON_KEY` (public). The service-role key must never be used; `generate-config.js` refuses it.

## Known technical limits
CDN dependency for supabase-js; browse shows up to 60 recent profiles for text search and client-side skill search over up to 200 profiles; best-effort storage cleanup on delete.
