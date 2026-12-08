// Data layer. The UI talks only to this API; it works the same way in
// demo mode (browser localStorage) and live mode (the portal API in scg-api/: Turso, R2 and Brevo).
window.Store = (function () {
  "use strict";
  const cfg = window.SCG_CONFIG || {};
  const LIVE = !!cfg.apiUrl;
  const NOT_QUALIFIED = "This email is not on the qualified list for " + (cfg.cohort || "this cohort") +
    ". Use the same email you applied with. If you think this is a mistake, contact the SCG team.";

  // Primary key columns for each table (used by upsert).
  const KEYS = {
    allowlist: ["email"], profiles: ["id"], courses: ["id"], course_progress: ["user_id", "course_id"],
    sessions: ["id"], attendance: ["session_id", "user_id"], library_items: ["id"],
    announcements: ["id"], aptitude_scores: ["user_id"], settings: ["key"],
  };

  // What each file store accepts. The portal API (scg-api/worker.js) checks the same limits again.
  const MB = 1024 * 1024;
  const OFFICE = {
    doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  const FILE_RULES = {
    certificates: { max: 5 * MB, types: { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" },
      say: "Upload a PDF, PNG or JPG file up to 5 MB." },
    library: { max: 50 * MB, types: { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", ...OFFICE },
      say: "Upload a PDF, Word, PowerPoint, Excel, PNG or JPG file up to 50 MB." },
  };
  // Checks a file before upload and returns its content type.
  function checkFile(bucket, file) {
    const rule = FILE_RULES[bucket];
    if (!rule) throw new Error("Uploads aren't allowed here.");
    const ext = String(file.name || "").split(".").pop().toLowerCase();
    const type = rule.types[ext];
    if (!type || file.size > rule.max) throw new Error(rule.say);
    return type;
  }

  const norm = (e) => String(e || "").trim().toLowerCase();
  const newId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID()
    : "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const nowIso = () => new Date().toISOString();
  const matches = (row, m) => Object.keys(m || {}).every((k) => row[k] === m[k]);
  function sortRows(rows, opts) {
    if (!opts || !opts.order) return rows;
    const k = opts.order, dir = opts.asc === false ? -1 : 1;
    return rows.sort((a, b) => (a[k] > b[k] ? dir : a[k] < b[k] ? -dir : 0));
  }

  // ------------------------------------------------------------------ demo
  function createDemo() {
    const DB_KEY = "scg_portal_demo_v2", SESSION_KEY = "scg_portal_demo_user";
    let mem = null;
    const DEMO_CODE = "123456", pending = {}; // accounts waiting for their email code (demo only, until the page reloads)
    const weakHash = (s) => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return "h" + h; };
    const ls = {
      get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
      del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
    };

    function seed() {
      const S = window.SCG_SEED, t = nowIso(), cohort = cfg.cohort;
      const adminId = newId(), amaId = newId(), yaw = newId();
      const people = [
        ["admin@demo.scg", "Programme Coordinator", "admin"],
        ["ama.mensah@demo.scg", "Ama Mensah", "member"],
        ["yaw.asante@demo.scg", "Yaw Asante", "member"],
        ["kwame.boateng@demo.scg", "Kwame Boateng", "member"],
        ["efua.owusu@demo.scg", "Efua Owusu", "member"],
      ];
      return {
        courses: S.courses.map((c) => ({ ...c })),
        sessions: S.sessions.map((s) => ({ join_url: "", recording_url: "", slides_url: "", duration_min: 120, start_time: "", ...s })),
        library_items: S.library_items.map((i) => ({ id: newId(), created_at: t, file_path: null, session_id: null, cohort: null, ...i })),
        announcements: S.announcements.map((a) => ({ id: newId(), created_at: t, ...a })),
        settings: S.settings.map((s) => ({ ...s })),
        allowlist: people.map(([email, full_name, role]) => ({ email, full_name, role, cohort, added_at: t })),
        profiles: [
          { id: adminId, email: "admin@demo.scg", full_name: "Programme Coordinator", phone: "", role: "admin", cohort, created_at: t },
          { id: amaId, email: "ama.mensah@demo.scg", full_name: "Ama Mensah", phone: "", role: "member", cohort, created_at: t },
          { id: yaw, email: "yaw.asante@demo.scg", full_name: "Yaw Asante", phone: "", role: "member", cohort, created_at: t },
        ],
        course_progress: [
          { user_id: amaId, course_id: "c1", status: "verified", certificate_path: null, note: "", updated_at: t },
          { user_id: amaId, course_id: "c2", status: "in_progress", certificate_path: null, note: "", updated_at: t },
          { user_id: yaw, course_id: "c1", status: "verified", certificate_path: null, note: "", updated_at: t },
          { user_id: yaw, course_id: "c2", status: "verified", certificate_path: null, note: "", updated_at: t },
        ],
        attendance: [],
        aptitude_scores: [],
        files: {},
        passwords: {},
      };
    }
    function db() {
      if (!mem) {
        try { mem = JSON.parse(ls.get(DB_KEY)); } catch (e) { mem = null; }
        if (!mem || !mem.courses) { mem = seed(); save(); }
      }
      return mem;
    }
    function save() {
      if (!ls.set(DB_KEY, JSON.stringify(mem))) throw new Error("Demo storage in this browser is full. Use smaller files or reset the demo.");
    }
    const defaults = (table) => {
      if (table === "library_items" || table === "announcements") return { id: newId(), created_at: nowIso(), cohort: null };
      if (table === "allowlist") return { role: "member", cohort: cfg.cohort, added_at: nowIso() };
      if (table === "course_progress") return { note: "", certificate_path: null, updated_at: nowIso() };
      return {};
    };
    const readDataUrl = (file) => new Promise((res, rej) => {
      const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file);
    });

    return {
      mode: "demo",
      async currentUser() {
        let id = ls.get(SESSION_KEY);
        try { id = id || sessionStorage.getItem(SESSION_KEY); } catch (e) { /* ignore */ }
        return id ? db().profiles.find((p) => p.id === id) || null : null;
      },
      async isQualified(email) { return db().allowlist.some((a) => a.email === norm(email)); },
      // Demo mode sends no email: the code is always DEMO_CODE (shown on the page).
      DEMO_CODE,
      async signUp({ email, password, full_name, phone }) {
        email = norm(email);
        if (!db().allowlist.some((x) => x.email === email)) throw new Error(NOT_QUALIFIED);
        if (db().profiles.some((p) => p.email === email)) throw new Error("An account already exists for this email. Sign in instead.");
        pending[email] = { full_name, phone, pw: weakHash(password) };
        return { needsCode: true };
      },
      async verifyEmail(email, code, remember) {
        email = norm(email);
        const w = pending[email], a = db().allowlist.find((x) => x.email === email);
        if (!w || !a) throw new Error("Start again from Create your account.");
        if (String(code).trim() !== DEMO_CODE) throw new Error("That code isn't right. Check the email and try again.");
        const p = { id: newId(), email, full_name: w.full_name || a.full_name || "", phone: w.phone || "", role: a.role, cohort: a.cohort, created_at: nowIso() };
        db().profiles.push(p); db().passwords[p.id] = w.pw; save();
        delete pending[email];
        return this.signInAs(p, remember);
      },
      async resendCode() { /* nothing to send in demo mode */ },
      signInAs(p, remember) {
        if (remember) ls.set(SESSION_KEY, p.id);
        else { ls.del(SESSION_KEY); try { sessionStorage.setItem(SESSION_KEY, p.id); } catch (e) { ls.set(SESSION_KEY, p.id); } }
        return p;
      },
      // remember = "Keep me signed in": stay signed in after the browser closes.
      async signIn(email, password, remember) {
        email = norm(email);
        const p = db().profiles.find((x) => x.email === email);
        if (!p && pending[email] && pending[email].pw === weakHash(password)) {
          const err = new Error("Confirm your email first. Enter the code we sent to " + email + "."); err.code = "not_verified"; throw err;
        }
        if (!p || !db().passwords[p.id] || db().passwords[p.id] !== weakHash(password)) throw new Error("Incorrect email or password.");
        return this.signInAs(p, remember);
      },
      async demoSignIn(role) {
        const email = role === "admin" ? "admin@demo.scg" : "ama.mensah@demo.scg";
        const p = db().profiles.find((x) => x.email === email);
        ls.set(SESSION_KEY, p.id);
        return p;
      },
      async signOut() { ls.del(SESSION_KEY); try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } },
      async resetPassword() { /* the live portal emails a code */ },
      async confirmReset(email, code, password, remember) {
        const p = db().profiles.find((x) => x.email === norm(email));
        if (String(code).trim() !== DEMO_CODE || !p) throw new Error("That code isn't right. Check the email and try again.");
        db().passwords[p.id] = weakHash(password); save();
        return this.signInAs(p, remember);
      },
      async updatePassword(pw) { const u = await this.currentUser(); db().passwords[u.id] = weakHash(pw); save(); },
      async select(table, match, opts) {
        return sortRows(db()[table].filter((r) => matches(r, match)).map((r) => ({ ...r })), opts);
      },
      async insert(table, rows) {
        rows = [].concat(rows).map((r) => ({ ...defaults(table), ...r }));
        db()[table].push(...rows); save();
        return rows;
      },
      async upsert(table, rows) {
        const keys = KEYS[table], t = db()[table];
        for (const r of [].concat(rows)) {
          const i = t.findIndex((x) => keys.every((k) => x[k] === r[k]));
          if (i >= 0) t[i] = { ...t[i], ...r }; else t.push({ ...defaults(table), ...r });
        }
        save();
      },
      async update(table, match, patch) {
        const t = db()[table];
        t.forEach((r, i) => { if (matches(r, match)) t[i] = { ...r, ...patch }; });
        save();
      },
      async remove(table, match) {
        if (!Object.keys(match || {}).length) throw new Error("Refusing to delete without a filter.");
        db()[table] = db()[table].filter((r) => !matches(r, match)); save();
      },
      async upload(bucket, path, file) {
        checkFile(bucket, file);
        if (file.size > 1.5 * 1024 * 1024) throw new Error("In demo mode files must be under 1.5 MB. The live portal accepts larger files.");
        db().files[bucket + "/" + path] = await readDataUrl(file); save();
        return path;
      },
      async removeFile(bucket, path) { delete db().files[bucket + "/" + path]; save(); },
      async fileUrl(bucket, path) { return db().files[bucket + "/" + path] || null; },
      onAuthChange() { /* not needed in demo */ },
      resetDemo() { ls.del(DB_KEY); ls.del(SESSION_KEY); mem = null; },
    };
  }

  // ------------------------------------------------------------------ live
  // Talks to the portal API (a Cloudflare Worker, see scg-api/), which keeps the data in Turso and files in R2.
  function createLive() {
    const API = String(cfg.apiUrl).replace(/\/+$/, "");
    const TOKEN_KEY = "scg_portal_token";
    const stores = [() => localStorage, () => sessionStorage];
    const getToken = () => { for (const s of stores) { try { const t = s().getItem(TOKEN_KEY); if (t) return t; } catch (e) { /* ignore */ } } return ""; };
    const clearToken = () => { for (const s of stores) { try { s().removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } } };
    // remember = "Keep me signed in": keep the sign-in after the browser closes.
    const setToken = (t, remember) => { clearToken(); try { (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t); } catch (e) { /* private mode */ } };
    let onSignedOut = null;

    async function call(path, body, opts) {
      opts = opts || {};
      const headers = {};
      const token = getToken();
      if (token) headers.Authorization = "Bearer " + token;
      let res;
      try {
        res = await fetch(API + path, opts.raw
          ? { method: "PUT", headers: { ...headers, "Content-Type": opts.type || "application/octet-stream" }, body: opts.raw }
          : { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
      } catch (e) { throw new Error("Can't reach the portal. Check your internet connection and try again."); }
      let data = {};
      try { data = await res.json(); } catch (e) { /* not JSON */ }
      if (!res.ok) {
        const err = new Error(data.error || "Something went wrong (" + res.status + "). Try again in a moment.");
        err.code = data.code || null; err.status = res.status;
        if (res.status === 401 && token && data.code === "signed_out") { clearToken(); if (onSignedOut) onSignedOut(); }
        throw err;
      }
      return data;
    }
    // Recent reads are kept in memory for a short while, so moving between tabs is instant.
    // Any change, upload, sign-in or sign-out empties it, so nobody sees data older than a change they made.
    // Nothing is stored in the browser: it lives only as long as the page is open.
    const CACHE_MS = 60000;
    const cache = new Map();
    const forget = () => cache.clear();
    const copy = (v) => JSON.parse(JSON.stringify(v));
    const signedIn = (r, remember) => { forget(); setToken(r.token, remember); return r.user; };
    async function db(op, table, rest) {
      if (op !== "select") { forget(); try { return await call("/db", { op, table, ...rest }); } finally { forget(); } }
      const key = JSON.stringify([table, rest]);
      const hit = cache.get(key);
      if (hit && Date.now() - hit.at < CACHE_MS) return copy(await hit.p);
      const entry = { at: Date.now(), p: call("/db", { op, table, ...rest }) };
      cache.set(key, entry);
      try { return copy(await entry.p); } catch (e) { if (cache.get(key) === entry) cache.delete(key); throw e; }
    }

    return {
      mode: "live",
      async currentUser() {
        if (!getToken()) return null;
        try { return (await call("/auth/me")).user; }
        catch (e) { if (e.status === 401) return null; throw e; }
      },
      async isQualified(email) { return (await call("/auth/qualified", { email: norm(email) })).qualified; },
      // Step 1 of joining: emails a 6-digit code.
      async signUp({ email, password, full_name, phone }) {
        await call("/auth/register", { email: norm(email), password, full_name, phone });
        return { needsCode: true };
      },
      // Step 2 of joining: the code creates the account and signs in.
      async verifyEmail(email, code, remember) { return signedIn(await call("/auth/verify", { email: norm(email), code, remember: !!remember }), remember); },
      async resendCode(email, purpose) { await call("/auth/resend", { email: norm(email), purpose }); },
      async signIn(email, password, remember) { return signedIn(await call("/auth/login", { email: norm(email), password, remember: !!remember }), remember); },
      async signOut() { forget(); try { await call("/auth/logout"); } catch (e) { /* already signed out */ } clearToken(); },
      // Forgotten password: emails a code, then the code and a new password sign in.
      async resetPassword(email) { await call("/auth/forgot", { email: norm(email) }); },
      async confirmReset(email, code, password, remember) { return signedIn(await call("/auth/reset", { email: norm(email), code, password, remember: !!remember }), remember); },
      async updatePassword(pw) { await call("/auth/password", { password: pw }); },
      async select(table, match, opts) { return (await db("select", table, { match: match || {}, order: opts && opts.order, asc: opts ? opts.asc !== false : true })).rows; },
      async insert(table, rows) { return (await db("insert", table, { rows: [].concat(rows) })).rows; },
      async upsert(table, rows) {
        rows = [].concat(rows);
        for (let i = 0; i < rows.length; i += 1000) await db("upsert", table, { rows: rows.slice(i, i + 1000) });
      },
      async update(table, match, patch) { await db("update", table, { match, patch }); },
      async remove(table, match) {
        if (!Object.keys(match || {}).length) throw new Error("Refusing to delete without a filter.");
        await db("delete", table, { match });
      },
      async upload(bucket, path, file) {
        const type = checkFile(bucket, file);
        forget();
        await call("/files/" + bucket + "/" + path.split("/").map(encodeURIComponent).join("/"), null, { raw: file, type });
        return path;
      },
      async removeFile(bucket, path) { forget(); await call("/files/delete", { bucket, path }); },
      async fileUrl(bucket, path) {
        try { return (await call("/files/link", { bucket, path })).url; } catch (e) { return null; }
      },
      onAuthChange(cb) { onSignedOut = () => { forget(); cb("SIGNED_OUT"); }; },
    };
  }

  return {
    LIVE, NOT_QUALIFIED, norm,
    async init() { return LIVE ? createLive() : createDemo(); },
  };
})();
