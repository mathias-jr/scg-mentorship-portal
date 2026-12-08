// Demo content: Cohort 4's sessions, courses, starting library items and welcome note.
// Every row is tagged with its cohort (see the end of the file). Later cohorts add their own sessions
// and courses in Admin; the code counts them, it never assumes 13 sessions or 6 courses.
// In live mode the same content is loaded by scg-api/schema.sql.
window.SCG_SEED = {
  courses: [
    { id: "c1", sn: 1, title: "Introduction to HSEQ Management Systems", duration: "3h 55m", points: 5, url: "https://icompetent.com/courses/online/introduction-to-hseq-management-systems" },
    { id: "c2", sn: 2, title: "Hazard Identification Fundamentals", duration: "3h 50m", points: 5, url: "https://icompetent.com/courses/online/hazard-identification-fundamentals" },
    { id: "c3", sn: 3, title: "Risk Assessment Essentials", duration: "3h 36m", points: 5, url: "https://icompetent.com/courses/online/risk-assessment-essentials" },
    { id: "c4", sn: 4, title: "Incident Investigation Fundamentals", duration: "5h 54m", points: 5, url: "https://icompetent.com/courses/online/incident-investigation-fundamentals" },
    { id: "c5", sn: 5, title: "Learning From Incidents", duration: "5h 54m", points: 5, url: "https://icompetent.com/courses/online/learning-from-incidents" },
    { id: "c6", sn: 6, title: "Toolbox Talks and Safety Briefings", duration: "3h 44m", points: 5, url: "https://icompetent.com/courses/online/toolbox-talks-and-safety-briefings" },
  ],

  sessions: [
    { id: "s01", no: 1, date: "2027-01-04", month: "January", title: "Program Orientation and Introduction to the HSE Professional Mentorship Framework" },
    { id: "s02", no: 2, date: "2027-01-09", month: "January", title: "Strategic Career Mapping: Competencies and Pathways for the Modern HSE Professional" },
    { id: "s03", no: 3, date: "2027-01-16", month: "January", title: "Professional CV Development and Interview Mastery for HSE Roles" },
    { id: "s04", no: 4, date: "2027-01-23", month: "January", title: "High-Impact Communication and Presentation Techniques for HSE Practitioners" },
    { id: "s05", no: 5, date: "2027-01-30", month: "January", title: "Emotional Intelligence and Behavioural Competence for Effective Safety Leadership" },
    { id: "s06", no: 6, date: "2027-02-06", month: "February", title: "Risk Management Fundamentals: Hazard Identification, Assessment, and Control Measures" },
    { id: "s07", no: 7, date: "2027-02-13", month: "February", title: "Incident Reporting, Root-Cause Analysis, and Investigation Techniques" },
    { id: "s08", no: 8, date: "2027-02-20", month: "February", title: "Leadership, Critical Thinking, and Decision-Making in HSE Management" },
    { id: "s09", no: 9, date: "2027-02-27", month: "February", title: "Regulatory Compliance, Safety Legislation, and Legal Obligations in HSE Practice" },
    { id: "s10", no: 10, date: "2027-03-06", month: "March", title: "Environmental Monitoring and Compliance" },
    { id: "s11", no: 11, date: "2027-03-13", month: "March", title: "ESG in HSE" },
    { id: "s12", no: 12, date: "2027-03-20", month: "March", title: "Financial Literacy as a Young Professional" },
    { id: "s13", no: 13, date: "2027-03-27", month: "March", title: "Engagement with the SCG Mentorship Committee: Open Forum, Feedback, and Programme Closing" },
  ],

  library_items: [
    { title: "Cohort 4 School Handbook", category: "Programme Documents", kind: "pdf", url: "assets/cohort4-handbook.pdf", description: "Programme structure, session schedule, assessment weighting and rules for Cohort 4." },
    { title: "Self-Learning Courses (iCompetent) list", category: "Programme Documents", kind: "pdf", url: "assets/cohort4-icompetent-courses.pdf", description: "The six free iCompetent courses selected for Cohort 4, with durations and links." },
    { title: "Cohort 4 Information Session slides", category: "Lecture Slides", kind: "slides", url: "assets/cohort4-info-session.pptx", description: "Slides from the 12 November 2026 information session: how the programme runs and what you gain." },
  ],

  announcements: [
    { title: "Welcome to the SCG Mentorship School portal", body: "This is your home for Cohort 4. Start the iCompetent self-paced courses now. Live sessions begin on Monday 4 January 2027, and the joining link will appear on your Home page and in Modules." },
  ],

  settings: [
    { key: "aptitude_link", value: "" },
    { key: "attendance_threshold", value: "75" },
  ],
};

// Tag every row with the cohort it belongs to.
["courses", "sessions", "library_items", "announcements"].forEach((k) => window.SCG_SEED[k].forEach((r) => { r.cohort = r.cohort || "Cohort 4"; }));
