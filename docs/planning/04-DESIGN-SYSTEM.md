# 04 · Design System

Source of truth: `css/styles.css` (tokens in `:root`). Mobile-first; breakpoints 640 px and 960 px.

## Colour
| Token | Value | Use |
|---|---|---|
| `--crimson-600` / `-700` / `-50` | #9b1b4b / #7d1238 / #fbeef3 | Primary actions, links, active nav |
| `--teal-600` / `-700` / `-50` | #0a9aa1 / #067a80 / #e6f6f7 | Focus ring, info, public badges |
| `--ink-900` / `-700` / `-500` | #1c1b22 / #3c3b47 / #6a6977 | Text, secondary text |
| `--bg` / `--surface` / `--line` | #faf8f9 / #fff / #e4e1e8 | Page, cards, borders |
| ok / warn / info / bad | green / amber / teal / red pairs | Status and alerts |

Contrast: body text and button labels meet WCAG AA on their backgrounds.

## Typography
Poppins (Google Fonts) with system fallback. Base 15 px / 1.6. h1 1.6 rem, h2 1.25 rem, h3 1.05 rem. Small text 0.85 rem.

## Spacing & shape
4/8 px rhythm via `.stack` (1 rem gap), `.row` (0.75 rem). Radius 12 px, soft two-layer shadow. Container max 1080 px with 1 rem gutters.

## Components
| Component | Class | Notes |
|---|---|---|
| Buttons | `.btn .btn-primary / -secondary / -danger / -sm` | min-height 44 px, busy state disables + shows text |
| Cards | `.card` | White, 1 px border, shadow |
| Forms | `.field` label + control + `.hint` | Labels always visible; errors in `.alert-error` with `role=alert` |
| Badges | `.badge-self / -pending / -reviewed / -public / -draft / -needs` | Colour **plus** text, never colour alone |
| Chips | `.chip` | Skills |
| Review box | `.review-box` + `.rubric` table | Scores shown as `n/4 · label` |
| Alerts | `.alert-info / -warn / -error` | |
| Toast | `#toast` | Success/error confirmations, `aria-live` |
| Dialog | native `<dialog>` | Project and assessment forms; Esc closes |
| Empty / loading | `.empty`, `.loading` | Every list has one |

## Rubric scale (shared)
1 Not yet · 2 Developing · 3 Proficient · 4 Strong. Overall: *Meets standard / Developing / Needs improvement*.

## Accessibility
Skip link; `aria-current` on nav; visible `:focus-visible` ring; labels tied to inputs; `prefers-reduced-motion` respected; tap targets ≥ 44 px; no horizontal scroll at 375 px.

## Voice
Plain, encouraging, honest ("Reviews are not official certifications"). Avoid jargon.
