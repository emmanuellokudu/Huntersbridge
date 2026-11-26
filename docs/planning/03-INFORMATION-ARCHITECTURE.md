# 03 · Information Architecture

## Sitemap
```
Public
  index.html            Landing: value proposition, how it works, CTAs
  browse.html           Search/browse public profiles
  login.html · register.html
Authenticated (any role)
  profile.html?u=slug   Professional profile details (requires login)
Professional (auth, role=professional)
  dashboard.html        Counts, getting-started checklist, recent feedback
  profile-edit.html     Public profile + private details
  projects.html         Projects, evidence, review requests
  assessments.html      Catalogue + submission history
Reviewer (auth, role=reviewer)
  review.html           Queue (?tab=reviewed) and detail (?id=<submission>)
Employer (auth, role=employer)
  browse.html (same public pages; account only identifies them)
```

## Navigation by role
| Role | Header links |
|---|---|
| Guest | Browse talent · Log in · Register |
| Professional | Dashboard · My profile · Projects · Assessments · Browse talent · Log out |
| Reviewer | Review queue · Browse talent · Log out |
| Employer | Browse talent · Log out |

Mobile: links collapse behind a **Menu** button. Landing and public profile pages state reviews are not official certifications.

## Content model (what a viewer can see)
| Content | Owner | Reviewer | Public visitor |
|---|---|---|---|
| Account (name, role) | ✔ | names of submitters | ✘ |
| Public profile fields | ✔ | ✔ if public | ✔ if `is_public` |
| Private details | ✔ | ✘ | ✘ |
| Project | ✔ | ✔ once submitted | ✔ if profile + project public |
| Evidence file | ✔ | ✔ for submissions | ✔ if its project/submission is public |
| Assessment response | ✔ | ✔ | ✔ if reviewed + shared + profile public |
| Review | ✔ | ✔ | ✔ if its submission is public |

## Labelling rules
- **Self-reported** (amber): anything the professional wrote.
- **Reviewed** (green): a named reviewer scored this specific item; shows scores, outcome, date.
- **Awaiting review** (teal), **Public/Private** badges on every item the owner controls.
- Never use "verified" or "certified".

## URL scheme
`profile.html?u=<slug>`; slug = lowercase letters, digits, hyphens, 3–60 chars, unique.
