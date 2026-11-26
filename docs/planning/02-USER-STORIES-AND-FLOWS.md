# 02 · User Stories and Flows

## Personas
- **Amina, professional** — front-end developer, portfolio on her phone, no formal certificate.
- **Rita, reviewer** — senior designer volunteering a few hours a week.
- **Eve, employer** — NGO hiring manager checking evidence before an interview.

## User stories & acceptance
| # | Story | Acceptance |
|---|---|---|
| P1 | As a professional I register and log in | Account created (redirects to My profile for professionals, Browse for employers); login redirects to dashboard; logout works |
| P2 | I create a profile and choose when it is public | Saved; public only when the switch is on and a headline exists |
| P3 | I add a project with files | Validation on title/description/link/file type/size; files private by default |
| P4 | I request a review | Status shows *Awaiting review*; cannot request twice |
| P5 | I complete an assessment | Needs text, link or file; appears in history as pending |
| P6 | I read feedback and decide what to show | Scores + feedback visible; "Show on public profile" toggle |
| R1 | As a reviewer I see pending work | Queue lists pending items; reviewed tab shows history |
| R2 | I open evidence and score it | All 4 scores, overall, ≥ 20 chars feedback required |
| R3 | I cannot edit or review my own work | Blocked in the database |
| E1 | As an employer/visitor I browse and search | Only public profiles listed |
| E2 | I inspect a profile | Self-reported vs reviewed clearly labelled; evidence opens in a new tab |
| E3 | I contact or visit external portfolio | Links shown only if the professional provided them |
| S1 | As anyone I cannot see private data | Private profile, private projects, notes, unreviewed assessments are unreachable |

## Flows
**Professional journey**
`Register → My profile (save, make public) → Dashboard (checklist) → Projects (add + upload) → Request review → Assessments (submit) → wait → read feedback → toggle sharing → copy public link`

**Reviewer journey**
`Admin grants role (SQL) → Log in → Review queue → open submission → open evidence → score rubric + feedback → Save (immutable) → appears under Reviewed`

**Employer journey**
`Browse talent (no login needed) → search → open profile → read labels → open evidence/feedback → Contact / External portfolio`

**Error/edge flows**
- Not logged in on a protected page → redirected to login.
- Wrong role on a page → redirected to that role's home.
- Upload fails after submission created → submission is withdrawn, user told nothing was submitted.
- Unknown or private slug → "Profile not found".
- Backend not configured → page says so; nothing is simulated.
