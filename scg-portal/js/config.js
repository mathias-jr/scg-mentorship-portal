// Portal settings.
// Leave apiUrl empty to run in DEMO MODE (everything is saved in this browser only, nothing is shared).
// To go live, paste the address of the portal API (the Cloudflare Worker in scg-api/, see scg-api/SETUP.md),
// for example "https://scg-portal-api.your-account.workers.dev". No passwords or keys go in this file.
window.SCG_CONFIG = {
  apiUrl: "https://scg-portal-api.scg-mentorship.workers.dev",

  orgName: "Safety Campaign Ghana",
  schoolName: "SCG Mentorship School",

  // ---- Cohorts. One platform for every cohort.
  // Each cohort keeps its own sessions, courses, library items, announcements, members and scores.
  // Mentees only ever see their own cohort. Admins switch cohorts at the top of the Admin page.
  // To start a new cohort: add it to the list, set currentCohort to it, then add its sessions and
  // courses in Admin (see "Starting a new cohort" in README.md).
  currentCohort: "Cohort 4", // the cohort taking sign-ups now
  cohorts: [
    {
      name: "Cohort 4",
      dates: "Jan – Mar 2027",
      monthThemes: {
        January: "Foundations & Professional Development",
        February: "Core HSE Practice & Safety Culture",
        March: "Environmental, Sustainability and Professional Readiness",
      },
      // rules: { ... }  // only if this cohort's handbook differs from the defaults below
    },
    // { name: "Cohort 5", dates: "Jan – Mar 2028", monthThemes: { January: "…" } },
  ],

  // Programme rules, used by every cohort unless the cohort above sets its own "rules".
  rules: {
    minSessions: 10,        // live sessions a mentee must attend
    attendancePoints: 20,   // points for attending every session
    coursePoints: 30,       // points for verifying every self-paced course (shared equally between the courses)
    aptitudePoints: 50,     // points for the aptitude test (the score % is scaled to this)
    interviewPlaces: 50,    // how many top scores are invited to interview
    finalistPlaces: 10,     // how many finalists join the one-on-one mentorship (the "Top 10" tab)
    // shown under "Certificate of completion" on the Final assessment page; leave empty to hide
    certificateDonation: "Every participant can request the SCG certificate with a donation to Safety Campaign Ghana: GH₵ 25 for the certificate, or GH₵ 50 with the full learning package (recordings and slides).",
  },

  supportEmail: "", // e.g. mentorship@hsecampaignghana.com, shown on the sign-up page and Home
  sessionStartTime: "", // usual start time in Ghana time (GMT), e.g. "10:00". A session's own start time (Admin > Sessions) wins.
  supportWhatsApp: "", // the SCG team's WhatsApp number, e.g. 024 123 4567, for the "Need help?" card on Home
};

// Derived values. Don't edit below this line.
(function (c) {
  if (!c.cohorts || !c.cohorts.length) c.cohorts = [{ name: c.currentCohort || "Cohort 1", dates: "" }];
  const cur = c.cohorts.find((x) => x.name === c.currentCohort) || c.cohorts[c.cohorts.length - 1];
  c.cohort = cur.name;          // the cohort new sign-ups join
  c.cohortDates = cur.dates || "";
})(window.SCG_CONFIG);
