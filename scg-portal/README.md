# SCG Mentorship School Portal

An invite-only learning portal for Safety Campaign Ghana's Mentorship School (Cohort 4).
Only people who passed application screening can create an account.

## What's inside

**For mentees** (three tabs: Home, Modules, Library; on phones they sit in a bottom bar with Profile)
- **Create account / Sign in**: sign-up only works for emails on the qualified list, and the account only works once the 6-digit code from the email is entered. **Forgot password** also uses an emailed code.
- **Home**: the next live session first (date, Ghana time, topic, session number, **Join on Zoom**, **View all sessions**), then one next task, **Your record** in plain words (required sessions attended, courses verified, score breakdown, a session register with a legend), announcements and **Need help?**. Set `sessionStartTime` (or each session's start time in Admin > Sessions), `supportWhatsApp` and `supportEmail` in `js/config.js`. Design rules are in `DESIGN.md`.
- **Modules**: the journey from Start here to Final assessment (a sidebar on desktop, a compact selector on phones). Month pages list each session with date, Ghana time and status; the next one is highlighted, and finished ones show **Watch recording** and **Download slides**. The portal reopens the last module you viewed.
  - **Start here**: handbook, info-session slides, how scoring works, check your profile.
  - **Self-paced learning**: the 6 iCompetent courses as expandable steps. Open course → finish → upload certificate → SCG verifies → 5 points.
  - **Month 1 · January**, **Month 2 · February**, **Month 3 · March**: that month's live sessions as cards, with the joining link, recording, slides and the member's own attendance ("Attended · 1h 50m").
  - **Final assessment**: score breakdown, aptitude test link and format, Certificate of Completion donation tiers, rules.
- **Library**: searchable recordings, slides, reading materials and programme documents.
- **Profile**: name, phone, password.

**For admins** (Admin menu)
- **Qualified list**: paste or upload the screened list (`email, full name`). Shows who has registered.
- **Members & scores**: ranked table with the top 50 highlighted, CSV export, aptitude score import.
- **Certificates**: verify or reject uploaded iCompetent certificates.
- **Attendance**: import the Zoom participants report to record everyone's time in the session (see below), or tick names by hand.
- **Sessions**: joining, recording and slides links, plus the aptitude test link and dates.
- **Courses**: add or edit the self-paced courses, or copy another cohort's list.
- **Library**: upload files or add links (YouTube, Google Drive…).
- **Announcements** and **Settings** (attendance threshold).

## Try it now (demo mode)

Open `index.html` in Chrome or Edge. With no database connected, the portal runs in **demo mode**.
Everything is saved in that browser only. Use "Enter as a mentee" or "Enter as an admin" on the sign-in page.
To try sign-up, use `kwame.boateng@demo.scg` (qualified) or any other email (rejected). In demo mode the email code is always `123456`.

## Going live

The live portal uses a small API (a Cloudflare Worker in the `scg-api` folder next to this one) with a Turso database, Cloudflare R2 for files and Brevo for the email codes. All of them have free plans that cover a 500-person cohort.

Follow **`scg-api/SETUP.md`** step by step. In short:

1. Create the Turso database and run `scg-api/schema.sql` in it, with the coordinator's email filled in.
2. Set up Brevo (a verified sender and an API key) and an R2 bucket.
3. Deploy `scg-api/worker.js` as a Cloudflare Worker and add its settings and secrets.
4. Put the Worker's address in `apiUrl` in `js/config.js` and in `_headers`, then publish this folder with
   `npx wrangler deploy -c portal.wrangler.toml` (run from `scg-api`). Keep the `_headers` file: it sends the site's security headers.
5. Create an account with the coordinator's email. You'll get the Admin menu.

No passwords or keys ever go in this folder: it is all public.

## Tracking time in live sessions (Zoom)

The portal records how long each mentee stayed in every live session, using Zoom's participant report.

**Set up each Zoom meeting**
- Needs a paid Zoom plan (Pro or higher). Free accounts don't have participant reports.
- Turn on **Registration required** (or "Only authenticated users can join"), so the report lists each person's email.
  Tell mentees to register with the same email they use on the portal. If an email is missing, the portal falls back to matching the exact full name.

**After each session**
1. In Zoom on the web, go to **Reports → Usage**, find the meeting, and click the number in the **Participants** column.
2. Tick **Export with meeting data** and click **Export**. You get a CSV file.
3. In the portal, go to **Admin → Attendance**, pick the session, and click **Choose Zoom CSV**.
4. Check the summary: who gets credit, who left early, and who couldn't be matched. Then click **Save attendance**.

**How time is counted**
- If someone drops out and rejoins, their time is added up. If they're connected on two devices at once, the overlap is only counted once.
- They get attendance credit if they stayed at least **75%** of the session. For example, 90 minutes of a 120-minute session.
  Change the percentage in **Admin → Settings** and each session's length in **Admin → Sessions**. The length is read from the Zoom report when it's included.
- Mentees see "Attended · 1h 45m" or "Left early · 32m" on their Live sessions page.
- Admins see each person's minutes on the Attendance tab, and total time in **Members and scores** and the CSV export.
- You can still tick or untick people by hand, for example if someone joined by phone without registering.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `css/styles.css` | Look and layout |
| `js/config.js` | Names, cohorts, rules and the API address |
| `js/seed.js` | Cohort 4 courses, sessions and starting content (demo mode) |
| `js/store.js` | Data layer: demo (browser) or live (the API) |
| `js/app.js` | All screens |
| `_headers` | Security headers for Cloudflare Pages |
| `assets/` | Handbook, course list and info-session slides |
| `../scg-api/` | The API: `worker.js`, database `schema.sql`, `SETUP.md`, and a local test kit in `dev/` |

## Scoring rules used (Handbook §4.1)

- Attendance: sessions attended ÷ 13 × 20 (minimum 10 of 13 is flagged).
- Self-learning: 5 points per verified iCompetent course (max 30).
- Aptitude test: percentage score × 0.5 (max 50).

## Top 10: one-on-one mentorship
The gold **Top 10** tab (after Library on desktop, in place of Profile in the phone's bottom bar) is locked for everyone. It shows how to get there and what the finalists get. After the interviews, an admin opens **Admin > Top 10**, adds the finalists and their mentors, then selects **Publish to mentees**. The tab then unlocks for those finalists only, showing their mentor, the three-month plan and the scoring. How many places there are (`finalistPlaces`) and the plan itself (`oneOnOne`) are in `js/config.js`. Profile is now reached from the initials in the top-right corner.

## Starting a new cohort
One platform serves every cohort: Cohort 4 now, Cohort 5 in 2028, and so on. Each cohort keeps its own sessions, courses, library items, announcements, members and scores, and past cohorts stay in the portal. Mentees only ever see their own cohort.

1. In `js/config.js`, add the new cohort to `cohorts` (name, dates and month themes) and set `currentCohort` to it, so new sign-ups join it. Only add `rules` to the cohort if its handbook changes the scoring.
2. In Admin, pick the new cohort at the top of the page, then:
   - **Sessions:** add each live session (title, date, start time, length).
   - **Courses:** add the self-paced courses, or copy the previous cohort's list with one click and edit it.
   - **Qualified list:** paste the screened list. Those people join the cohort you have picked.
   - **Library** and **Announcements:** anything you add goes to the picked cohort, or choose "Every cohort" for shared documents.
3. Past cohorts stay available. Pick them in Admin to look back at their scores and export them.

The number of sessions and courses is always counted, so a cohort with 12 sessions or 8 courses works without code changes.