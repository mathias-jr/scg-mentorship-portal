// SCG Mentorship School portal: the back end, as one Cloudflare Worker.
//
// What it does
//   - Accounts: sign up with a 6-digit email code (sent by Brevo), sign in, sign out, new password by code.
//   - Data: reads and writes the Turso database for the portal, with the access rules below
//     (members see only their own records and their own cohort's content; admins manage everything).
//   - Files: certificates and library files in Cloudflare R2, opened through short-lived signed links.
//
// Settings (Cloudflare dashboard -> the Worker -> Settings -> Variables and Secrets; see SETUP.md)
//   TURSO_URL        libsql://<database>-<account>.turso.io  (or the https:// form)
//   TURSO_TOKEN      a database token from Turso                         (secret)
//   APP_SECRET       a long random string, used to sign file links        (secret)
//   BREVO_API_KEY    an API key from Brevo                                (secret)
//   MAIL_FROM        the sender address you verified in Brevo
//   MAIL_FROM_NAME   e.g. SCG Mentorship School
//   ALLOWED_ORIGINS  the portal's address, e.g. https://portal.example.org (several: separate with commas)
//   FILES            an R2 bucket binding
//
// It uses only what Workers already provide (fetch and Web Crypto), so there is nothing to install.

const MINUTE = 60 * 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const CODE_LIFETIME = 15 * MINUTE;    // how long an email code works
const CODE_TRIES = 5;                 // wrong guesses before a code stops working
const CODE_GAP = MINUTE;              // wait between two emails to the same address
const CODE_SENDS_PER_HOUR = 5;
const LOGIN_TRIES = 8;                // wrong passwords before a short lock
const LOGIN_LOCK = 15 * MINUTE;
const SESSION_SHORT = 12 * HOUR;      // "Keep me signed in" unticked
const SESSION_LONG = 30 * DAY;        // "Keep me signed in" ticked
const FILE_LINK_LIFETIME = 10 * MINUTE;
const PBKDF2_ROUNDS = 100000;         // the most Workers allow

// ------------------------------------------------------------------ tables and access rules
// cols: what may be written. read: which rows a member sees (admins see all).
const TABLES = {
  allowlist: { keys: ["email"], cols: ["email", "full_name", "role", "cohort", "added_at"], read: null },
  profiles: { keys: ["id"], cols: ["id", "email", "full_name", "phone", "role", "cohort", "created_at"], read: "own:id" },
  courses: { keys: ["id"], cols: ["id", "sn", "title", "duration", "url", "points", "cohort"], read: "cohort" },
  course_progress: { keys: ["user_id", "course_id"], cols: ["user_id", "course_id", "status", "certificate_path", "note", "updated_at"], read: "own:user_id" },
  sessions: { keys: ["id"], cols: ["id", "no", "date", "month", "title", "duration_min", "start_time", "join_url", "recording_url", "slides_url", "cohort"], read: "cohort" },
  attendance: { keys: ["session_id", "user_id"], cols: ["session_id", "user_id", "minutes", "present"], read: "own:user_id", bool: ["present"] },
  library_items: { keys: ["id"], cols: ["id", "title", "category", "kind", "description", "url", "file_path", "session_id", "cohort", "created_at"], read: "cohort-or-all", auto: ["id", "created_at"] },
  announcements: { keys: ["id"], cols: ["id", "title", "body", "cohort", "created_at"], read: "cohort-or-all", auto: ["id", "created_at"] },
  aptitude_scores: { keys: ["user_id"], cols: ["user_id", "score"], read: "own:user_id" },
  settings: { keys: ["key"], cols: ["key", "value"], read: "all" },
};
const MEMBER_PROFILE_COLS = ["full_name", "phone"];
const ADMIN_PROFILE_COLS = ["full_name", "phone", "role", "cohort"];

// What each file store accepts: extension -> [content type, how the file starts].
const OFFICE_OLD = [0xd0, 0xcf, 0x11, 0xe0], ZIP = [0x50, 0x4b, 0x03, 0x04];
const FILE_TYPES = {
  pdf: ["application/pdf", [0x25, 0x50, 0x44, 0x46]],
  png: ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  jpg: ["image/jpeg", [0xff, 0xd8, 0xff]],
  jpeg: ["image/jpeg", [0xff, 0xd8, 0xff]],
  doc: ["application/msword", OFFICE_OLD],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ZIP],
  ppt: ["application/vnd.ms-powerpoint", OFFICE_OLD],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", ZIP],
  xls: ["application/vnd.ms-excel", OFFICE_OLD],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ZIP],
};
const BUCKETS = {
  certificates: { max: 5 * 1024 * 1024, exts: ["pdf", "png", "jpg", "jpeg"], say: "Upload a PDF, PNG or JPG file up to 5 MB." },
  library: { max: 50 * 1024 * 1024, exts: Object.keys(FILE_TYPES), say: "Upload a PDF, Word, PowerPoint, Excel, PNG or JPG file up to 50 MB." },
};

// ------------------------------------------------------------------ small helpers
class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const fail = (status, message, code) => { throw new HttpError(status, message, code); };
const nowIso = () => new Date().toISOString();
const later = (ms) => new Date(Date.now() + ms).toISOString();
const normEmail = (e) => String(e || "").trim().toLowerCase();
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;
const enc = new TextEncoder();
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha256 = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(secret, s) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(s)));
}
// Compares two strings without leaking where they differ.
function same(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

async function hashPassword(pw, salt) {
  salt = salt || randomBytes(16);
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ROUNDS }, key, 256);
  return "pbkdf2$" + PBKDF2_ROUNDS + "$" + b64url(salt) + "$" + b64url(bits);
}
async function checkPassword(pw, stored) {
  const [kind, rounds, salt] = String(stored || "").split("$");
  if (kind !== "pbkdf2" || Number(rounds) !== PBKDF2_ROUNDS || !salt) return false;
  const bytes = Uint8Array.from(atob(salt.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  return same(await hashPassword(pw, bytes), stored);
}
function checkNewPassword(pw) {
  if (typeof pw !== "string" || pw.length < 8) fail(400, "Your password needs at least 8 characters.");
  if (pw.length > 200) fail(400, "That password is too long.");
}
const sixDigits = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");

// ------------------------------------------------------------------ Turso (over HTTP, no library needed)
function tursoArg(v) {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "boolean") return { type: "integer", value: v ? "1" : "0" };
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return { type: "null" };
    return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v };
  }
  return { type: "text", value: String(v) };
}
function tursoValue(c) {
  if (!c || c.type === "null") return null;
  if (c.type === "integer") return Number(c.value);
  if (c.type === "float") return Number(c.value);
  if (c.type === "blob") return c.base64;
  return c.value;
}
function tursoRows(result) {
  const names = result.cols.map((c) => c.name);
  return result.rows.map((r) => Object.fromEntries(r.map((cell, i) => [names[i], tursoValue(cell)])));
}
const stmt = (sql, args) => ({ sql, args: (args || []).map(tursoArg) });

function makeDb(env) {
  const base = String(env.TURSO_URL || "").replace(/^libsql:\/\//, "https://").replace(/\/+$/, "");
  async function pipeline(requests) {
    if (!base) fail(500, "The database address (TURSO_URL) isn't set.");
    const res = await fetch(base + "/v2/pipeline", {
      method: "POST",
      headers: { Authorization: "Bearer " + env.TURSO_TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ requests: requests.concat([{ type: "close" }]) }),
    });
    if (!res.ok) { console.error("Turso", res.status, await res.text()); fail(502, "The database didn't answer. Try again in a moment."); }
    const out = await res.json();
    return out.results;
  }
  const dbError = (e) => {
    const msg = (e && e.message) || "database error";
    console.error("SQL", msg);
    if (/UNIQUE|PRIMARY KEY/i.test(msg)) fail(409, "That already exists.");
    if (/FOREIGN KEY/i.test(msg)) fail(409, "That is still in use elsewhere, so it can't be changed or removed.");
    if (/CHECK constraint/i.test(msg)) fail(400, "One of the values isn't allowed.");
    fail(500, "The database couldn't save that.");
  };
  return {
    // One statement. Returns the rows.
    async all(sql, args) {
      const [fk, r] = await pipeline([{ type: "execute", stmt: stmt("PRAGMA foreign_keys = ON") }, { type: "execute", stmt: stmt(sql, args) }]);
      if (r.type !== "ok") dbError(r.error);
      return tursoRows(r.response.result);
    },
    async first(sql, args) { return (await this.all(sql, args))[0] || null; },
    async run(sql, args) {
      const [fk, r] = await pipeline([{ type: "execute", stmt: stmt("PRAGMA foreign_keys = ON") }, { type: "execute", stmt: stmt(sql, args) }]);
      if (r.type !== "ok") dbError(r.error);
      return r.response.result.affected_row_count;
    },
    // Several statements as one transaction: all of them happen, or none.
    async batch(list) {
      if (!list.length) return;
      const steps = [{ stmt: stmt("BEGIN") }];
      list.forEach(([sql, args]) => steps.push({ stmt: stmt(sql, args), condition: { type: "ok", step: steps.length - 1 } }));
      const commit = steps.length;
      steps.push({ stmt: stmt("COMMIT"), condition: { type: "ok", step: commit - 1 } });
      steps.push({ stmt: stmt("ROLLBACK"), condition: { type: "not", cond: { type: "ok", step: commit } } });
      const [fk, r] = await pipeline([{ type: "execute", stmt: stmt("PRAGMA foreign_keys = ON") }, { type: "batch", batch: { steps } }]);
      if (r.type !== "ok") dbError(r.error);
      const errs = r.response.result.step_errors || [];
      const bad = errs.find((e) => e);
      if (bad || !r.response.result.step_results[commit]) dbError(bad || { message: "transaction failed" });
    },
  };
}

// ------------------------------------------------------------------ email (Brevo)
async function sendCode(env, email, purpose, code) {
  const school = env.MAIL_FROM_NAME || "SCG Mentorship School";
  const what = purpose === "signup" ? "confirm your email and finish creating your account" : "set a new password";
  const subject = purpose === "signup" ? "Your code to join " + school : "Your code to reset your password";
  const text = "Your code is " + code + ".\n\nEnter it on the portal to " + what + ". It works for 15 minutes.\n\n" +
    "If you didn't ask for this, you can ignore this email.\n\n" + school;
  const html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:24px;color:#121726;max-width:480px">' +
    "<p>Your code is</p><p style=\"font-size:32px;font-weight:bold;letter-spacing:6px;margin:8px 0 16px\">" + code + "</p>" +
    "<p>Enter it on the portal to " + what + ". It works for 15 minutes.</p>" +
    '<p style="color:#555b6b">If you didn\'t ask for this, you can ignore this email.</p><p>' + school + "</p></div>";
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY || "", "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { name: school, email: env.MAIL_FROM }, to: [{ email }], subject, textContent: text, htmlContent: html }),
  });
  if (!res.ok) { console.error("Brevo", res.status, await res.text()); fail(502, "We couldn't send the email just now. Try again in a few minutes."); }
}

// Makes a new code for this email and purpose, respecting the sending limits, and emails it.
async function issueCode(env, db, email, purpose, payload) {
  const row = await db.first("SELECT * FROM email_codes WHERE email = ? AND purpose = ?", [email, purpose]);
  const now = Date.now();
  let sends = 1, windowStart = nowIso();
  if (row) {
    if (now - Date.parse(row.sent_at) < CODE_GAP) fail(429, "We just sent a code. Wait a minute before asking for another.", "too_soon");
    if (now - Date.parse(row.window_start) < HOUR) {
      if (row.sends >= CODE_SENDS_PER_HOUR) fail(429, "Too many codes for this email. Try again in an hour.", "too_many");
      sends = row.sends + 1; windowStart = row.window_start;
    }
  }
  const code = sixDigits();
  await db.run("INSERT INTO email_codes (email, purpose, code_hash, expires_at, attempts, sent_at, window_start, sends, payload) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?) " +
    "ON CONFLICT (email, purpose) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = excluded.sent_at, " +
    "window_start = excluded.window_start, sends = excluded.sends, payload = COALESCE(excluded.payload, email_codes.payload)",
    [email, purpose, await sha256(env.APP_SECRET + "|" + email + "|" + purpose + "|" + code), later(CODE_LIFETIME), nowIso(), windowStart, sends, payload == null ? null : JSON.stringify(payload)]);
  await sendCode(env, email, purpose, code);
}

// Checks a code. Returns the stored row when it is right; counts wrong guesses.
async function useCode(env, db, email, purpose, code) {
  const row = await db.first("SELECT * FROM email_codes WHERE email = ? AND purpose = ?", [email, purpose]);
  const wrong = "That code isn't right. Check the email and try again.";
  if (!row) fail(400, "There's no code for this email. Ask for a new one.", "no_code");
  if (Date.now() > Date.parse(row.expires_at)) fail(400, "That code has expired. Ask for a new one.", "expired");
  if (row.attempts >= CODE_TRIES) fail(400, "Too many wrong tries. Ask for a new code.", "expired");
  const good = /^\d{6}$/.test(String(code || "").trim()) && same(await sha256(env.APP_SECRET + "|" + email + "|" + purpose + "|" + String(code).trim()), row.code_hash);
  if (!good) {
    await db.run("UPDATE email_codes SET attempts = attempts + 1 WHERE email = ? AND purpose = ?", [email, purpose]);
    fail(400, wrong, "bad_code");
  }
  return row;
}

// ------------------------------------------------------------------ sessions
async function startSession(db, userId, remember) {
  const token = b64url(randomBytes(32));
  await db.run("DELETE FROM auth_sessions WHERE user_id = ? AND expires_at < ?", [userId, nowIso()]);
  await db.run("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [await sha256(token), userId, later(remember ? SESSION_LONG : SESSION_SHORT)]);
  return token;
}
async function whoIs(db, req) {
  const m = /^Bearer\s+([\w-]{20,})$/.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  const row = await db.first("SELECT p.*, s.token_hash FROM auth_sessions s JOIN profiles p ON p.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?", [await sha256(m[1]), nowIso()]);
  return row;
}
const publicUser = (u) => u && { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, role: u.role, cohort: u.cohort, created_at: u.created_at };

// ------------------------------------------------------------------ account routes
const NOT_QUALIFIED = "This email is not on the qualified list. Use the same email you applied with. If you think this is a mistake, contact the SCG team.";

const AUTH = {
  async qualified(env, db, body) {
    const email = normEmail(body.email);
    if (!isEmail(email)) fail(400, "Enter a valid email address.");
    const a = await db.first("SELECT 1 AS ok FROM allowlist WHERE email = ?", [email]);
    return { qualified: !!a };
  },

  // Step 1 of joining: checks the details, keeps them with a code, and emails the code.
  async register(env, db, body) {
    const email = normEmail(body.email);
    if (!isEmail(email)) fail(400, "Enter a valid email address.");
    const full_name = String(body.full_name || "").trim().slice(0, 120), phone = String(body.phone || "").trim().slice(0, 40);
    if (!full_name) fail(400, "Enter your full name.");
    checkNewPassword(body.password);
    if (!(await db.first("SELECT 1 AS ok FROM allowlist WHERE email = ?", [email]))) fail(403, NOT_QUALIFIED, "not_qualified");
    if (await db.first("SELECT 1 AS ok FROM profiles WHERE email = ?", [email])) fail(409, "An account already exists for this email. Sign in instead.", "exists");
    await issueCode(env, db, email, "signup", { full_name, phone, pw_hash: await hashPassword(body.password) });
    return { sent: true };
  },

  // Step 2 of joining: the code from the email creates the account and signs in.
  async verify(env, db, body) {
    const email = normEmail(body.email);
    const row = await useCode(env, db, email, "signup", body.code);
    const a = await db.first("SELECT * FROM allowlist WHERE email = ?", [email]);
    if (!a) fail(403, NOT_QUALIFIED, "not_qualified");
    if (await db.first("SELECT 1 AS ok FROM profiles WHERE email = ?", [email])) fail(409, "An account already exists for this email. Sign in instead.", "exists");
    const p = JSON.parse(row.payload || "{}");
    if (!p.pw_hash) fail(400, "Start again from Create your account.", "no_code");
    const id = crypto.randomUUID();
    await db.batch([
      ["INSERT INTO profiles (id, email, full_name, phone, role, cohort) VALUES (?, ?, ?, ?, ?, ?)", [id, email, p.full_name || a.full_name || "", p.phone || "", a.role, a.cohort]],
      ["INSERT INTO credentials (user_id, pw_hash) VALUES (?, ?)", [id, p.pw_hash]],
      ["DELETE FROM email_codes WHERE email = ? AND purpose = 'signup'", [email]],
    ]);
    const token = await startSession(db, id, !!body.remember);
    return { token, user: publicUser(await db.first("SELECT * FROM profiles WHERE id = ?", [id])) };
  },

  async resend(env, db, body) {
    const email = normEmail(body.email), purpose = body.purpose === "reset" ? "reset" : "signup";
    if (!isEmail(email)) fail(400, "Enter a valid email address.");
    if (purpose === "signup") {
      const row = await db.first("SELECT 1 AS ok FROM email_codes WHERE email = ? AND purpose = 'signup'", [email]);
      if (!row) fail(400, "Start again from Create your account.", "no_code");
      await issueCode(env, db, email, "signup", null);
    } else {
      // Same answer whether or not there is an account, so this can't be used to find accounts.
      if (await db.first("SELECT 1 AS ok FROM profiles WHERE email = ?", [email])) await issueCode(env, db, email, "reset", null);
    }
    return { sent: true };
  },

  async login(env, db, body) {
    const email = normEmail(body.email), pw = String(body.password || "");
    const wrong = "Incorrect email or password.";
    const u = await db.first("SELECT p.*, c.pw_hash, c.failed, c.locked_until FROM profiles p JOIN credentials c ON c.user_id = p.id WHERE p.email = ?", [email]);
    if (!u) {
      // Joined but never entered the code: say so, so they can finish.
      const pending = await db.first("SELECT payload FROM email_codes WHERE email = ? AND purpose = 'signup'", [email]);
      if (pending && pending.payload && (await checkPassword(pw, JSON.parse(pending.payload).pw_hash))) {
        fail(403, "Confirm your email first. Enter the code we sent to " + email + ".", "not_verified");
      }
      await hashPassword(pw); // takes the same time as a real check
      fail(401, wrong);
    }
    if (u.locked_until && Date.now() < Date.parse(u.locked_until)) fail(429, "Too many wrong passwords. Try again in 15 minutes, or reset your password.", "locked");
    if (!(await checkPassword(pw, u.pw_hash))) {
      const n = (u.failed || 0) + 1;
      await db.run("UPDATE credentials SET failed = ?, locked_until = ? WHERE user_id = ?", [n >= LOGIN_TRIES ? 0 : n, n >= LOGIN_TRIES ? later(LOGIN_LOCK) : null, u.id]);
      fail(401, wrong);
    }
    if (u.failed || u.locked_until) await db.run("UPDATE credentials SET failed = 0, locked_until = NULL WHERE user_id = ?", [u.id]);
    return { token: await startSession(db, u.id, !!body.remember), user: publicUser(u) };
  },

  async forgot(env, db, body) {
    const email = normEmail(body.email);
    if (!isEmail(email)) fail(400, "Enter a valid email address.");
    if (await db.first("SELECT 1 AS ok FROM profiles WHERE email = ?", [email])) {
      try { await issueCode(env, db, email, "reset", null); }
      catch (e) { if (!(e instanceof HttpError) || e.code !== "too_soon") throw e; } // a code is already on its way
    }
    return { sent: true };
  },

  async reset(env, db, body) {
    const email = normEmail(body.email);
    checkNewPassword(body.password);
    await useCode(env, db, email, "reset", body.code);
    const u = await db.first("SELECT * FROM profiles WHERE email = ?", [email]);
    if (!u) fail(400, "There's no account for this email.");
    await db.batch([
      ["UPDATE credentials SET pw_hash = ?, failed = 0, locked_until = NULL WHERE user_id = ?", [await hashPassword(body.password), u.id]],
      ["DELETE FROM auth_sessions WHERE user_id = ?", [u.id]], // sign out everywhere else
      ["DELETE FROM email_codes WHERE email = ? AND purpose = 'reset'", [email]],
    ]);
    return { token: await startSession(db, u.id, !!body.remember), user: publicUser(u) };
  },
};

// Routes that need a signed-in user.
const SIGNED_IN = {
  async me(env, db, body, me) { return { user: publicUser(me) }; },
  async logout(env, db, body, me) { await db.run("DELETE FROM auth_sessions WHERE token_hash = ?", [me.token_hash]); return { ok: true }; },
  async password(env, db, body, me) {
    checkNewPassword(body.password);
    await db.batch([
      ["UPDATE credentials SET pw_hash = ? WHERE user_id = ?", [await hashPassword(body.password), me.id]],
      ["DELETE FROM auth_sessions WHERE user_id = ? AND token_hash <> ?", [me.id, me.token_hash]], // sign out other browsers
    ]);
    return { ok: true };
  },
};

// ------------------------------------------------------------------ data routes
function tableOf(name) {
  const t = TABLES[name];
  if (!t) fail(400, "Unknown table.");
  return t;
}
// WHERE clause from {column: value}, only for known columns.
function where(t, match, extra) {
  const parts = [], args = [];
  for (const [k, v] of Object.entries(match || {})) {
    if (!t.cols.includes(k)) fail(400, "Unknown column " + k + ".");
    if (v === null) parts.push(k + " IS NULL"); else { parts.push(k + " = ?"); args.push(v); }
  }
  if (extra) { parts.push(extra[0]); args.push(...extra[1]); }
  return [parts.length ? " WHERE " + parts.join(" AND ") : "", args];
}
// Which rows a member may see.
function memberScope(t, me) {
  const r = t.read;
  if (r === "all") return null;
  if (r === "cohort") return ["cohort = ?", [me.cohort]];
  if (r === "cohort-or-all") return ["(cohort IS NULL OR cohort = ?)", [me.cohort]];
  if (r && r.startsWith("own:")) return [r.slice(4) + " = ?", [me.id]];
  fail(403, "Only admins can see this.");
}
function cleanRow(t, row) {
  const out = {};
  for (const [k, v] of Object.entries(row || {})) {
    if (!t.cols.includes(k)) fail(400, "Unknown column " + k + ".");
    if (v !== null && typeof v === "object") fail(400, "Values must be plain text or numbers.");
    out[k] = v;
  }
  return out;
}
function withDefaults(name, t, row) {
  row = { ...row };
  if (t.auto && t.auto.includes("id") && !row.id) row.id = crypto.randomUUID();
  if (t.auto && t.auto.includes("created_at") && !row.created_at) row.created_at = nowIso();
  if (name === "allowlist") { row.email = normEmail(row.email); if (!row.added_at) row.added_at = nowIso(); }
  if (name === "course_progress" && !row.updated_at) row.updated_at = nowIso();
  return row;
}
const fixTypes = (t, rows) => (t.bool ? rows.map((r) => { const o = { ...r }; t.bool.forEach((k) => { if (k in o) o[k] = o[k] === null ? null : !!o[k]; }); return o; }) : rows);

// A member may start a course and send a certificate, but can't verify, reject or change a verified course.
async function checkMemberProgress(db, me, row) {
  if (row.user_id !== me.id) fail(403, "You can only change your own courses.");
  if (!["in_progress", "submitted"].includes(row.status)) fail(403, "Only the SCG team can verify or reject a certificate.");
  for (const k of Object.keys(row)) if (!["user_id", "course_id", "status", "certificate_path", "note", "updated_at"].includes(k)) fail(403, "Not allowed.");
  if (row.note) row.note = "";
  if (row.certificate_path && !String(row.certificate_path).startsWith(me.id + "/")) fail(403, "That certificate isn't yours.");
  const course = await db.first("SELECT 1 AS ok FROM courses WHERE id = ? AND cohort = ?", [row.course_id, me.cohort]);
  if (!course) fail(403, "That course isn't in your cohort.");
  const cur = await db.first("SELECT status FROM course_progress WHERE user_id = ? AND course_id = ?", [me.id, row.course_id]);
  if (cur && cur.status === "verified") fail(403, "This course is already verified.");
  return row;
}

async function dataRoute(env, db, body, me) {
  const op = body.op, name = body.table, t = tableOf(name);
  const admin = me.role === "admin";

  if (op === "select") {
    const [w, args] = where(t, body.match, admin ? null : memberScope(t, me));
    let sql = "SELECT * FROM " + name + w;
    if (body.order) {
      if (!t.cols.includes(body.order)) fail(400, "Unknown column " + body.order + ".");
      sql += " ORDER BY " + body.order + (body.asc === false ? " DESC" : " ASC");
    }
    return { rows: fixTypes(t, await db.all(sql, args)) };
  }

  if (op === "insert" || op === "upsert") {
    let rows = [].concat(body.rows || []).map((r) => withDefaults(name, t, cleanRow(t, r)));
    if (!rows.length) return { rows: [] };
    if (rows.length > 2000) fail(400, "Send at most 2000 rows at a time.");
    if (!admin) {
      if (name !== "course_progress") fail(403, "Only admins can change this.");
      const checked = [];
      for (const r of rows) checked.push(await checkMemberProgress(db, me, r));
      rows = checked;
    }
    if (name === "profiles") fail(403, "Accounts are created by signing up.");
    const list = rows.map((r) => {
      const cols = Object.keys(r), vals = cols.map((c) => r[c]);
      let sql = "INSERT INTO " + name + " (" + cols.join(", ") + ") VALUES (" + cols.map(() => "?").join(", ") + ")";
      if (op === "upsert") {
        const upd = cols.filter((c) => !t.keys.includes(c));
        sql += " ON CONFLICT (" + t.keys.join(", ") + ") DO " + (upd.length ? "UPDATE SET " + upd.map((c) => c + " = excluded." + c).join(", ") : "NOTHING");
      }
      return [sql, vals];
    });
    for (let i = 0; i < list.length; i += 200) await db.batch(list.slice(i, i + 200));
    return { rows: fixTypes(t, rows) };
  }

  if (op === "update") {
    let patch = cleanRow(t, body.patch);
    const match = body.match || {};
    if (!Object.keys(match).length) fail(400, "Say which rows to change.");
    let scope = null;
    if (name === "profiles") {
      const allowed = admin ? ADMIN_PROFILE_COLS : MEMBER_PROFILE_COLS;
      for (const k of Object.keys(patch)) if (!allowed.includes(k)) fail(403, "That can't be changed here.");
      if (!admin) scope = ["id = ?", [me.id]];
    } else if (name === "course_progress" && !admin) {
      if (match.user_id !== me.id || !match.course_id) fail(403, "You can only change your own courses.");
      patch = await checkMemberProgress(db, me, { ...patch, user_id: me.id, course_id: match.course_id });
      delete patch.user_id; delete patch.course_id;
      scope = ["status <> 'verified'", []];
    } else if (!admin) fail(403, "Only admins can change this.");
    for (const k of t.keys) if (k in patch && name !== "allowlist") fail(400, "That can't be changed.");
    const cols = Object.keys(patch);
    if (!cols.length) return { ok: true };
    const [w, args] = where(t, match, scope);
    await db.run("UPDATE " + name + " SET " + cols.map((c) => c + " = ?").join(", ") + w, cols.map((c) => patch[c]).concat(args));
    return { ok: true };
  }

  if (op === "delete") {
    if (!admin) fail(403, "Only admins can remove this.");
    if (!Object.keys(body.match || {}).length) fail(400, "Say which rows to remove.");
    const [w, args] = where(t, body.match);
    if (name === "profiles") {
      // removing an account also signs it out (the rest goes with ON DELETE CASCADE)
      const ids = (await db.all("SELECT id FROM profiles" + w, args)).map((r) => r.id);
      if (ids.includes(me.id)) fail(400, "You can't remove your own account.");
    }
    await db.run("DELETE FROM " + name + w, args);
    return { ok: true };
  }

  fail(400, "Unknown operation.");
}

// ------------------------------------------------------------------ files (R2)
function checkPath(bucket, path, me) {
  if (!BUCKETS[bucket]) fail(400, "Unknown file store.");
  path = String(path || "");
  if (!/^[\w-]+(\/[\w.-]+)?$|^[\w.-]+$/.test(path) || path.includes("..") || path.length > 200) fail(400, "That file name isn't allowed.");
  if (bucket === "certificates" && me && me.role !== "admin" && !path.startsWith(me.id + "/")) fail(403, "That file isn't yours.");
  return path;
}
const extOf = (path) => (path.split(".").pop() || "").toLowerCase();

async function uploadFile(env, req, me, bucket, path) {
  path = checkPath(bucket, path, me);
  if (bucket === "library" && me.role !== "admin") fail(403, "Only admins can add library files.");
  const rule = BUCKETS[bucket], ext = extOf(path);
  if (!rule.exts.includes(ext)) fail(400, rule.say);
  const len = Number(req.headers.get("Content-Length") || 0);
  if (len > rule.max) fail(413, rule.say);
  const data = new Uint8Array(await req.arrayBuffer());
  if (!data.length || data.length > rule.max) fail(400, rule.say);
  const [type, magic] = FILE_TYPES[ext];
  if (!magic.every((b, i) => data[i] === b)) fail(400, "That file doesn't look like a real ." + ext + " file. " + rule.say);
  if (await env.FILES.head(bucket + "/" + path)) fail(409, "A file with that name already exists.");
  await env.FILES.put(bucket + "/" + path, data, { httpMetadata: { contentType: type }, customMetadata: { by: me.id } });
  return { path };
}

async function fileLink(env, req, me, body) {
  const bucket = body.bucket, path = checkPath(bucket, body.path, me);
  const exp = Date.now() + FILE_LINK_LIFETIME;
  const sig = await hmac(env.APP_SECRET, "file\n" + bucket + "\n" + path + "\n" + exp);
  const self = new URL(req.url);
  return { url: self.origin + "/files/raw?b=" + encodeURIComponent(bucket) + "&p=" + encodeURIComponent(path) + "&e=" + exp + "&s=" + sig };
}

async function rawFile(env, url) {
  const bucket = url.searchParams.get("b"), path = url.searchParams.get("p"), exp = Number(url.searchParams.get("e")), sig = url.searchParams.get("s") || "";
  checkPath(bucket, path, null);
  if (!(exp > Date.now()) || !same(sig, await hmac(env.APP_SECRET, "file\n" + bucket + "\n" + path + "\n" + exp))) fail(403, "This link has expired. Open the file again from the portal.");
  const obj = await env.FILES.get(bucket + "/" + path);
  if (!obj) fail(404, "That file isn't there any more.");
  const ext = extOf(path), type = (FILE_TYPES[ext] || ["application/octet-stream"])[0];
  const inline = ["pdf", "png", "jpg", "jpeg"].includes(ext);
  return new Response(obj.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": (inline ? "inline" : "attachment") + '; filename="' + path.split("/").pop().replace(/^\d+-/, "") + '"',
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function removeFile(env, me, body) {
  const bucket = body.bucket, path = checkPath(bucket, body.path, me);
  if (bucket === "library" && me.role !== "admin") fail(403, "Only admins can remove library files.");
  await env.FILES.delete(bucket + "/" + path);
  return { ok: true };
}

// ------------------------------------------------------------------ the front door
function corsHeaders(env, req) {
  const origin = req.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const h = { "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
  if (allowed.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
const json = (data, status, extra) => new Response(JSON.stringify(data), {
  status: status || 200,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(extra || {}) },
});

async function handle(req, env) {
  const url = new URL(req.url), path = url.pathname.replace(/\/+$/, "") || "/";
  const db = makeDb(env);
  if (req.method === "GET" && path === "/files/raw") return rawFile(env, url);
  if (req.method === "GET" && path === "/") return json({ ok: true, service: "SCG portal API" });

  // Every other request comes from the portal page.
  const origin = req.headers.get("Origin");
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (origin && !allowed.includes(origin)) fail(403, "This address isn't allowed to use the portal API.");

  if (req.method === "PUT" && path.startsWith("/files/")) {
    const me = await whoIs(db, req);
    if (!me) fail(401, "Please sign in again.", "signed_out");
    const [, , bucket, ...rest] = path.split("/");
    return json(await uploadFile(env, req, me, bucket, decodeURIComponent(rest.join("/"))));
  }
  if (req.method !== "POST") fail(405, "Not allowed.");
  if (Number(req.headers.get("Content-Length") || 0) > 2 * 1024 * 1024) fail(413, "That request is too large.");
  let body = {};
  try { body = await req.json(); } catch (e) { fail(400, "The request wasn't valid."); }

  const m = /^\/auth\/(\w+)$/.exec(path);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  if (m && own(AUTH, m[1])) return json(await AUTH[m[1]](env, db, body));

  const me = await whoIs(db, req);
  if (!me) fail(401, "Please sign in again.", "signed_out");
  if (m && own(SIGNED_IN, m[1])) return json(await SIGNED_IN[m[1]](env, db, body, me));
  if (path === "/db") return json(await dataRoute(env, db, body, me));
  if (path === "/files/link") return json(await fileLink(env, req, me, body));
  if (path === "/files/delete") return json(await removeFile(env, me, body));
  fail(404, "Not found.");
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(env, req) });
    let res;
    try { res = await handle(req, env); }
    catch (e) {
      if (e instanceof HttpError) res = json({ error: e.message, code: e.code || null }, e.status);
      else { console.error(e && e.stack || e); res = json({ error: "Something went wrong on our side. Try again in a moment." }, 500); }
    }
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(corsHeaders(env, req))) h.set(k, v);
    return new Response(res.body, { status: res.status, headers: h });
  },
};
