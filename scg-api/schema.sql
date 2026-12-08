-- =====================================================================
-- SCG Mentorship School portal: database for Turso (SQLite)
-- Run this once in the Turso dashboard: your database -> Edit Data / SQL console -> paste -> Run.
-- Or with the Turso CLI:  turso db shell scg-portal < schema.sql
-- BEFORE RUNNING: change the admin email in the last section.
-- Running it again is safe: it only adds what is missing.
-- =====================================================================

-- Who may create an account: people who passed screening, imported in Admin > Qualified list.
CREATE TABLE IF NOT EXISTS allowlist (
  email     TEXT PRIMARY KEY CHECK (email = lower(email)),
  full_name TEXT,
  role      TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  cohort    TEXT NOT NULL,
  added_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One row per account. Created only after the email code is confirmed.
CREATE TABLE IF NOT EXISTS profiles (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  full_name  TEXT,
  phone      TEXT,
  role       TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  cohort     TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Passwords live apart from profiles so they are never sent to the page.
-- pw_hash is PBKDF2-SHA256 with a random salt; failed and locked_until slow down password guessing.
CREATE TABLE IF NOT EXISTS credentials (
  user_id      TEXT PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
  pw_hash      TEXT NOT NULL,
  failed       INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);

-- Signed-in browsers. Only a hash of each token is stored.
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS auth_sessions_user ON auth_sessions (user_id);

-- 6-digit email codes, for confirming a new account ('signup') and for a new password ('reset').
-- Only a hash of the code is stored. payload holds the new account's details until the code is confirmed.
CREATE TABLE IF NOT EXISTS email_codes (
  email        TEXT NOT NULL,
  purpose      TEXT NOT NULL CHECK (purpose IN ('signup', 'reset')),
  code_hash    TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  attempts     INTEGER NOT NULL DEFAULT 0,
  sent_at      TEXT NOT NULL,
  window_start TEXT NOT NULL,
  sends        INTEGER NOT NULL DEFAULT 1,
  payload      TEXT,
  PRIMARY KEY (email, purpose)
);

CREATE TABLE IF NOT EXISTS courses (
  id       TEXT PRIMARY KEY,
  sn       INTEGER NOT NULL,
  title    TEXT NOT NULL,
  duration TEXT,
  url      TEXT,
  points   INTEGER NOT NULL DEFAULT 5,
  cohort   TEXT
);

CREATE TABLE IF NOT EXISTS course_progress (
  user_id          TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  course_id        TEXT NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  status           TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'verified', 'rejected')),
  certificate_path TEXT,
  note             TEXT DEFAULT '',
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,
  no            INTEGER NOT NULL,
  date          TEXT NOT NULL,          -- YYYY-MM-DD
  month         TEXT,
  title         TEXT NOT NULL,
  duration_min  INTEGER DEFAULT 120,
  start_time    TEXT DEFAULT '',        -- HH:MM, Ghana time (GMT)
  join_url      TEXT DEFAULT '',
  recording_url TEXT DEFAULT '',
  slides_url    TEXT DEFAULT '',
  cohort        TEXT
);

CREATE TABLE IF NOT EXISTS attendance (
  session_id TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  minutes    INTEGER,                   -- time in the session, from the Zoom report
  present    INTEGER NOT NULL DEFAULT 1, -- 0 = in the report but left too early
  PRIMARY KEY (session_id, user_id)
);

CREATE TABLE IF NOT EXISTS library_items (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT,
  kind        TEXT DEFAULT 'pdf',
  description TEXT,
  url         TEXT,
  file_path   TEXT,
  session_id  TEXT REFERENCES sessions (id) ON DELETE SET NULL,
  cohort      TEXT,                     -- empty = shown to every cohort
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  body       TEXT,
  cohort     TEXT,                      -- empty = shown to every cohort
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS aptitude_scores (
  user_id TEXT PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
  score   REAL CHECK (score BETWEEN 0 AND 100)
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- ---------- Starting content: Cohort 4 ----------
-- Later cohorts add their sessions and courses in Admin (pick the cohort at the top of the Admin page).
INSERT OR IGNORE INTO courses (id, sn, title, duration, url, cohort) VALUES
  ('c1', 1, 'Introduction to HSEQ Management Systems', '3h 55m', 'https://icompetent.com/courses/online/introduction-to-hseq-management-systems', 'Cohort 4'),
  ('c2', 2, 'Hazard Identification Fundamentals',      '3h 50m', 'https://icompetent.com/courses/online/hazard-identification-fundamentals', 'Cohort 4'),
  ('c3', 3, 'Risk Assessment Essentials',              '3h 36m', 'https://icompetent.com/courses/online/risk-assessment-essentials', 'Cohort 4'),
  ('c4', 4, 'Incident Investigation Fundamentals',     '5h 54m', 'https://icompetent.com/courses/online/incident-investigation-fundamentals', 'Cohort 4'),
  ('c5', 5, 'Learning From Incidents',                 '5h 54m', 'https://icompetent.com/courses/online/learning-from-incidents', 'Cohort 4'),
  ('c6', 6, 'Toolbox Talks and Safety Briefings',      '3h 44m', 'https://icompetent.com/courses/online/toolbox-talks-and-safety-briefings', 'Cohort 4');

INSERT OR IGNORE INTO sessions (id, no, date, month, title, cohort) VALUES
  ('s01',  1, '2027-01-04', 'January',  'Program Orientation and Introduction to the HSE Professional Mentorship Framework', 'Cohort 4'),
  ('s02',  2, '2027-01-09', 'January',  'Strategic Career Mapping: Competencies and Pathways for the Modern HSE Professional', 'Cohort 4'),
  ('s03',  3, '2027-01-16', 'January',  'Professional CV Development and Interview Mastery for HSE Roles', 'Cohort 4'),
  ('s04',  4, '2027-01-23', 'January',  'High-Impact Communication and Presentation Techniques for HSE Practitioners', 'Cohort 4'),
  ('s05',  5, '2027-01-30', 'January',  'Emotional Intelligence and Behavioural Competence for Effective Safety Leadership', 'Cohort 4'),
  ('s06',  6, '2027-02-06', 'February', 'Risk Management Fundamentals: Hazard Identification, Assessment, and Control Measures', 'Cohort 4'),
  ('s07',  7, '2027-02-13', 'February', 'Incident Reporting, Root-Cause Analysis, and Investigation Techniques', 'Cohort 4'),
  ('s08',  8, '2027-02-20', 'February', 'Leadership, Critical Thinking, and Decision-Making in HSE Management', 'Cohort 4'),
  ('s09',  9, '2027-02-27', 'February', 'Regulatory Compliance, Safety Legislation, and Legal Obligations in HSE Practice', 'Cohort 4'),
  ('s10', 10, '2027-03-06', 'March',    'Environmental Monitoring and Compliance', 'Cohort 4'),
  ('s11', 11, '2027-03-13', 'March',    'ESG in HSE', 'Cohort 4'),
  ('s12', 12, '2027-03-20', 'March',    'Financial Literacy as a Young Professional', 'Cohort 4'),
  ('s13', 13, '2027-03-27', 'March',    'Engagement with the SCG Mentorship Committee: Open Forum, Feedback, and Programme Closing', 'Cohort 4');

INSERT OR IGNORE INTO library_items (id, title, category, kind, url, description, cohort) VALUES
  ('lib-handbook', 'Cohort 4 School Handbook', 'Programme documents', 'pdf', 'assets/cohort4-handbook.pdf', 'Programme structure, session schedule, assessment weighting and rules for Cohort 4.', 'Cohort 4'),
  ('lib-courses', 'Self-Learning Courses (iCompetent) list', 'Programme documents', 'pdf', 'assets/cohort4-icompetent-courses.pdf', 'The six free iCompetent courses selected for Cohort 4, with durations and links.', 'Cohort 4'),
  ('lib-info-slides', 'Cohort 4 Information Session slides', 'Programme documents', 'slides', 'assets/cohort4-info-session.pptx', 'Slides from the 12 November 2026 information session.', 'Cohort 4');

INSERT OR IGNORE INTO announcements (id, title, body, cohort) VALUES
  ('ann-welcome', 'Welcome to the SCG Mentorship School portal', 'This is your home for Cohort 4. Start the iCompetent self-paced courses now. Live sessions begin on Monday 4 January 2027, and the joining link will appear on your Home page and in Modules.', 'Cohort 4');

INSERT OR IGNORE INTO settings (key, value) VALUES ('attendance_threshold', '75');

-- ---------- First admin ----------
-- CHANGE THIS to the email of the person who will run the portal, then create an account with it on the portal.
INSERT INTO allowlist (email, full_name, role, cohort) VALUES ('change-me@example.com', 'Programme Coordinator', 'admin', 'Cohort 4')
  ON CONFLICT (email) DO UPDATE SET role = 'admin';
