# 05 · UI Wireframes (text)

## Landing — `index.html`
```
[Logo TalentBridge]                     [Browse] [Log in] [Register]
HERO  Show your skills. / Build trust. / Unlock opportunities.
      value-prop paragraph         [Create my profile] [Browse professionals]
HOW IT WORKS (3 numbered cards)  Professionals build evidence · Reviewers give feedback · Employers see the proof
HONEST BY DESIGN card: "Reviewed" only after a real review; nothing is an official certification
FOOTER
```

## Register / Login
```
Card: (•) I'm a professional   ( ) I'm an employer / client
      [Full name]  [Organisation (optional, shown only when employer is selected)]
      [Email] [Password]
      [Create account]            Already registered? Log in
```
No reviewer option.

## Dashboard (professional)
```
Welcome, Amina
[Projects n] [Awaiting review n] [Reviewed n]
GETTING STARTED  ✅/⬜ profile · public · project · review request
RECENT FEEDBACK  (up to 3, outcome badge, link)
```

## My profile
```
[Public page link / Copy link]  or  [Private badge]
CARD Public profile (Self-reported): name, address, headline, about, location, skills, portfolio, contact, [x] public
CARD Private details (Private): phone, notes
[Save profile]
```

## Projects
```
Projects                                        [Add project]
CARD title [Reviewed|Awaiting|Self-reported][Public|Private]
     description · link · skill chips
     files: name (size) [Open] [Remove]
     review box (if any)
     [Edit / add files] [Request review | Request new review (if reviewed)] [Delete]
DIALOG Add/Edit: title, description, link, skills, files, [x] show publicly
```

## Assessments
```
Practical assessments
GRID of cards: area badge, title, est. hours, summary, ▸ Instructions, [Start submission]
My submissions: card per submission with status, response, files, review, [Show/Hide public] [Withdraw]
DIALOG: instructions, response text, link, files, [x] share after review, [Submit for review]
```

## Reviewer queue → detail
```
Review queue   [Pending] [Reviewed]
CARD title · submitter · type · date   [Awaiting] [Review]
---
← Back   Title                                  [Awaiting review]
By X · area · date
CARD brief ▸ · response/description · link · [Open evidence] per file
YOUR REVIEW: 4 rubric selects · overall · feedback ≥20 · [Save review]
(after saving: read-only review box)
```

## Browse
```
Browse talent
[Search name/skill/headline/location][Search]
GRID of profile cards: name, headline, location, up to 5 skill chips, [View profile]
```

## Public profile
```
CARD avatar initial, name, headline, location
     About & skills [Self-reported] · chips
     [Contact] [External portfolio] [Copy profile link]
INFO BOX how to read Self-reported vs Reviewed
REVIEWED EVIDENCE  project/assessment cards with [Reviewed] badge, files [View evidence], review box
OTHER PROJECTS [Self-reported]
```

## Mobile
Single column, header collapses to **Menu**, dialogs full-width, tables in review box wrap.
