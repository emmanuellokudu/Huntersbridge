-- TalentBridge - 004 Assessment catalogue (task briefs only; no results or scores are seeded)

insert into public.assessments (title, skill_area, summary, instructions, est_hours) values
(
  'Responsive landing page',
  'Web development',
  'Build a small responsive landing page from a written brief.',
  E'Brief: a community training centre needs a one-page site with a hero, three programme cards, a contact section and a footer.\n\nDeliver:\n1. A link to the live page (GitHub Pages, Netlify, Vercel or similar) or a repository link.\n2. A short note (max 200 words) on the layout and accessibility choices you made.\n\nWe look for: semantic HTML, mobile-first CSS, keyboard and screen-reader basics, and readable code.',
  3
),
(
  'UI design: onboarding flow',
  'UI/UX design',
  'Design a three-screen mobile onboarding flow for a savings app.',
  E'Brief: design three mobile screens (welcome, create account, first goal) for a savings app aimed at first-time smartphone users.\n\nDeliver:\n1. A link to the Figma, Canva or image files (make sure reviewers can view them).\n2. A short rationale (max 250 words): who the users are, and two decisions you made for them.\n\nWe look for: clear hierarchy, consistent components, accessible contrast and a reasoned approach.',
  3
),
(
  'Data cleaning and summary',
  'Data analysis',
  'Clean a small messy dataset description and report three insights.',
  E'Brief: describe how you would clean a survey spreadsheet with duplicate rows, mixed date formats and missing values, then report three insights you would look for in a youth-skills survey.\n\nDeliver:\n1. Your written approach in the response box (steps, tools, checks).\n2. Optionally, a link to a notebook or sheet that demonstrates it.\n\nWe look for: sound method, awareness of data quality risks and clear communication.',
  2
),
(
  'Professional client email and plan',
  'Remote work readiness',
  'Show you can scope a small freelance task clearly in writing.',
  E'Brief: a client asks for "a simple website for my shop". Write your reply email and a short project plan.\n\nDeliver (in the response box):\n1. A reply email asking the right clarifying questions.\n2. A plan with milestones, timeline and what you need from the client.\n\nWe look for: professional tone, clear scope, realistic planning.',
  2
);
