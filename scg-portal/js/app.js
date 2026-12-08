/* SCG Mentorship School portal: screens and navigation. */
(function () {
  "use strict";
  const CFG = window.SCG_CONFIG || {};
  // ---- Cohorts. One platform, many cohorts. COH is the cohort being shown: the mentee's own,
  // or the one an admin picked. RULES are that cohort's programme rules (config.js).
  const BASE_RULES = { minSessions: 10, attendancePoints: 20, coursePoints: 30, aptitudePoints: 50, interviewPlaces: 50, finalistPlaces: 10, certificateDonation: "" };
  const COHORTS = CFG.cohorts && CFG.cohorts.length ? CFG.cohorts : [{ name: CFG.cohort, dates: CFG.cohortDates }];
  const cohortInfo = (name) => COHORTS.find((c) => c.name === name) || { name: name || CFG.cohort, dates: "" };
  const RULES = {};
  let COH = null, MAX_POINTS = 100;
  function useCohort(name) {
    COH = cohortInfo(name);
    Object.keys(RULES).forEach((k) => delete RULES[k]);
    Object.assign(RULES, BASE_RULES, CFG.rules || {}, COH.rules || {});
    MAX_POINTS = RULES.attendancePoints + RULES.coursePoints + RULES.aptitudePoints;
  }
  useCohort(CFG.cohort);
  const mine = (r) => !r.cohort || r.cohort === COH.name; // rows for this cohort, plus ones shared by every cohort
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const round1 = (x) => Math.round(x * 10) / 10;
  const perCourse = (n) => round1(RULES.coursePoints / Math.max(1, n));
  const SEED = window.SCG_SEED || {};
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = $("#app");
  let store = null;
  let me = null;

  // ------------------------------------------------------------------ icons
  const ICONS = {
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    play: '<path d="M8 5.5l11 6.5-11 6.5z"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    book: '<path d="M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2zM5 20a2 2 0 0 0 2 2h12v-4"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    file: '<path d="M7 3h7l5 5v13H7zM14 3v5h5"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><path d="M12 15v2"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    helmet: '<path d="M2 18.5h20M4.5 18.5V17a7.5 7.5 0 0 1 15 0v1.5M10 9.8V7a2 2 0 0 1 4 0v2.8M7.6 12.4l1.2 2.2M16.4 12.4l-1.2 2.2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    megaphone: '<path d="M4 10v4h3l7 4V6l-7 4zM18 9a4 4 0 0 1 0 6"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    award: '<circle cx="12" cy="9" r="5"/><path d="M9 13.5L8 21l4-2 4 2-1-7.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.2 2.3 3.6 5"/>',
    slides: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    okc: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 9.5"/>',
    xc: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.2"/>',
    dash: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12h7"/>',
    half: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  };
  // A status label is always words plus an icon, never colour alone.
  const BADGE_IC = { ok: "okc", bad: "xc", warn: "alert", now: "clock", wait: "clock", on: "half", none: "dash" };
  const badge = (kind, text) => '<span class="badge b-' + kind + '">' + icon(BADGE_IC[kind] || "dash") + "<span>" + text + "</span></span>";
  const icon = (n, cls) => '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || "") + "</svg>";
  // Safety Campaign Ghana Mentorship School logo: the helmet icon for small spaces, the full logo on sign-in screens.
  const logo = () => '<img class="logo" src="assets/scg-icon.png" alt="" width="34" height="34">';
  const fullLogo = () => '<img class="logo-full" src="assets/scg-logo.jpg" alt="Safety Campaign Ghana Mentorship School: Raising the Next Generation of Industry Leaders" width="650" height="237">';

  // ------------------------------------------------------------------ helpers
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const parseDay = (s) => new Date(s + "T00:00:00");
  const fmtDay = (s) => parseDay(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const fmtStamp = (s) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
  const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "there";
  const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const go = (r) => { if (location.hash !== "#/" + r) location.hash = "#/" + r; else render(); };
  const isEmail = (s) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(s);
  const pct = (a, b) => Math.max(0, Math.min(100, b ? (a / b) * 100 : 0));
  const line = (p) => '<span class="line"><i style="width:' + p + '%"></i></span>';
  const pageHead = (title, sub, aside) =>
    '<header class="page-head"><div><h1>' + title + "</h1>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" + (aside || "") + "</header>";

  function safeUrl(u) {
    u = String(u || "").trim();
    if (/^(https?:\/\/|mailto:)/i.test(u) || /^data:(application\/pdf|image\/)/i.test(u) || /^assets\//.test(u)) return u;
    if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(u)) return "https://" + u;
    return "";
  }
  async function openUrl(url) {
    url = safeUrl(url);
    if (!url) return toast("This file isn't available yet.", "err");
    if (url.startsWith("data:")) url = URL.createObjectURL(await (await fetch(url)).blob());
    window.open(url, "_blank", "noopener");
  }
  function toast(msg, kind) {
    const t = document.createElement("div");
    t.className = "toast " + (kind || "ok");
    t.setAttribute("role", "status");
    t.textContent = msg;
    $("#toasts").appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }
  const guard = (fn) => async function (e) {
    try { await fn.call(this, e); } catch (err) { console.error(err); toast(err.message || "Something went wrong.", "err"); }
  };
  async function busy(btn, fn) {
    const label = btn.innerHTML; btn.disabled = true; btn.classList.add("busy");
    try { return await fn(); } finally { btn.disabled = false; btn.classList.remove("busy"); btn.innerHTML = label; }
  }
  // A dialog. On phones it opens as a bottom sheet (see the CSS). opts.sub: a line under the title; opts.cls: an extra class.
  function openModal(title, body, opts) {
    opts = opts || {};
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = '<div class="modal ' + (opts.cls || "") + '" role="dialog" aria-modal="true" aria-labelledby="mdl-h"><div class="modal-head"><div><h3 id="mdl-h">' + esc(title) + "</h3>" +
      (opts.sub ? '<p class="modal-sub">' + opts.sub + "</p>" : "") +
      '</div><button class="icon-btn" data-close aria-label="Close">' + icon("x") + '</button></div><div class="modal-body">' + body + "</div></div>";
    document.body.appendChild(bg);
    const back = document.activeElement;
    const m = { el: bg, onClose: null };
    const onKey = (e) => { if (e.key === "Escape") m.close(); };
    m.close = () => { if (!bg.isConnected) return; if (m.onClose) m.onClose(); bg.remove(); document.removeEventListener("keydown", onKey); if (back && back.focus) back.focus(); };
    // swap the content, for example to a "done" message
    m.setBody = (html, newTitle) => { $(".modal-body", bg).innerHTML = html; const sb = $(".modal-sub", bg); if (sb) sb.remove(); if (newTitle) { $(".modal-head", bg).hidden = true; const d = $(".modal", bg); d.removeAttribute("aria-labelledby"); d.setAttribute("aria-label", newTitle); } const f = $("button.primary", bg); if (f) f.focus(); };
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-close]")) m.close(); });
    document.addEventListener("keydown", onKey);
    const first = $("input:not(.sr),textarea,select,button.primary:not([disabled]),.drop", bg) || $("[data-close]", bg); if (first) first.focus();
    return m;
  }
  function downloadCsv(name, rows) {
    const csv = rows.map((r) => r.map((v) => { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  // Pull "email, name" pairs out of pasted text or a CSV file.
  function parsePeople(text) {
    const out = [], seen = new Set();
    for (const ln of String(text).split(/\r?\n/)) {
      const m = ln.match(/[^\s@,;"<>]+@[^\s@,;"<>]+\.[^\s@,;"<>]+/);
      if (!m) continue;
      const email = m[0].toLowerCase();
      if (seen.has(email)) continue; seen.add(email);
      const rest = ln.replace(m[0], "").split(/[,;\t]/).map((s) => s.replace(/^"|"$/g, "").trim()).filter((s) => s && !/^\d+(\.\d+)?$/.test(s));
      const num = (ln.replace(m[0], "").match(/(?:^|[,;\t\s])(\d+(?:\.\d+)?)(?=\s*(?:[,;\t]|$))/) || [])[1];
      out.push({ email, name: rest.join(" ").trim(), number: num != null ? Number(num) : null });
    }
    return out;
  }

  // ------------------------------------------------------------------ Zoom attendance reports
  const fmtMin = (m) => { m = Math.round(m || 0); const h = Math.floor(m / 60); return h ? h + "h " + String(m % 60).padStart(2, "0") + "m" : m + "m"; };
  const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  const isPresent = (a) => a && a.present !== false;

  function parseCsv(text) {
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.map((r) => r.map((s) => s.trim()));
  }

  // Reads a Zoom "Meeting participants" CSV (Reports > Usage > Participants > Export).
  // Works with or without the meeting-details block and with "Show unique users" on or off.
  function parseZoomReport(text) {
    const rows = parseCsv(String(text).replace(/^﻿/, ""));
    let meetingMinutes = null, topic = "";
    for (let i = 0; i < rows.length; i++) {
      const h = rows[i].map((s) => s.toLowerCase());
      const di = h.findIndex((s) => /^(total )?duration/.test(s));
      if (di < 0) continue;
      const ni = h.findIndex((s) => s.startsWith("name"));
      const ei = h.findIndex((s) => /email/.test(s));
      const ti = h.indexOf("topic");
      if (ti >= 0 && ni < 0) { // meeting details block
        const v = rows[i + 1] || [];
        meetingMinutes = Number(v[di]) || null; topic = v[ti] || ""; i++;
        continue;
      }
      if (ni < 0 && ei < 0) continue;
      const ji = h.findIndex((s) => s.startsWith("join time")), li = h.findIndex((s) => s.startsWith("leave time"));
      const entries = [];
      for (let j = i + 1; j < rows.length; j++) {
        const r = rows[j];
        if (r.every((x) => !x)) { if (entries.length) break; continue; }
        const rawName = ni >= 0 ? r[ni] || "" : "";
        const inner = (rawName.match(/\(([^)]*)\)\s*$/) || [])[1] || "";
        entries.push({
          names: [rawName.replace(/\s*\([^)]*\)\s*$/, ""), inner].filter(Boolean),
          email: ei >= 0 ? (r[ei] || "").toLowerCase() : "",
          minutes: Number(r[di]) || 0,
          join: ji >= 0 ? Date.parse(r[ji]) : NaN,
          leave: li >= 0 ? Date.parse(r[li]) : NaN,
        });
      }
      return { meetingMinutes, topic, entries };
    }
    throw new Error("This doesn't look like a Zoom participants report. Export it from Zoom: Reports > Usage > Participants > Export.");
  }

  // Total time for one person. Uses join/leave times when present so overlapping
  // connections (phone + laptop) aren't counted twice; otherwise adds the minutes.
  function totalMinutes(entries) {
    const iv = entries.filter((e) => !isNaN(e.join) && !isNaN(e.leave) && e.leave > e.join).map((e) => [e.join, e.leave]).sort((a, b) => a[0] - b[0]);
    if (iv.length && iv.length === entries.length) {
      let sum = 0, [s, e] = iv[0];
      for (const [a, b] of iv.slice(1)) { if (a <= e) e = Math.max(e, b); else { sum += e - s; [s, e] = [a, b]; } }
      sum += e - s;
      return Math.round(sum / 60000);
    }
    return entries.reduce((t, x) => t + x.minutes, 0);
  }

  // Match report rows to members by email first, then by exact full name.
  function matchZoom(report, members) {
    const byEmail = new Map(members.map((p) => [String(p.email).toLowerCase(), p]));
    const nameCount = new Map();
    members.forEach((p) => { const n = normName(p.full_name); nameCount.set(n, (nameCount.get(n) || 0) + 1); });
    const byName = new Map(members.filter((p) => nameCount.get(normName(p.full_name)) === 1).map((p) => [normName(p.full_name), p]));
    const groups = new Map(), unmatched = new Map();
    for (const e of report.entries) {
      const p = byEmail.get(e.email) || e.names.map((n) => byName.get(normName(n))).find(Boolean);
      if (p) { if (!groups.has(p.id)) groups.set(p.id, { p, entries: [] }); groups.get(p.id).entries.push(e); }
      else { const k = e.email || e.names[0] || "Unknown"; unmatched.set(k, (unmatched.get(k) || 0) + e.minutes); }
    }
    return { people: [...groups.values()].map((g) => ({ p: g.p, minutes: totalMinutes(g.entries) })), unmatched: [...unmatched.entries()] };
  }

  // ------------------------------------------------------------------ scoring (handbook section 4.1)
  function scoreFor(userId, ctx) {
    const total = ctx.sessions.length || 1;
    const nCourses = (ctx.courses || []).length || 1;
    const attended = ctx.attendance.filter((a) => a.user_id === userId && isPresent(a)).length;
    const verified = ctx.progress.filter((p) => p.user_id === userId && p.status === "verified").length;
    const apt = ctx.aptitude.find((a) => a.user_id === userId);
    const attendancePts = round1((attended / total) * RULES.attendancePoints);
    const learningPts = round1(Math.min(verified, nCourses) * (RULES.coursePoints / nCourses));
    const aptitudePts = apt && apt.score != null ? round1(Number(apt.score) * (RULES.aptitudePoints / 100)) : null;
    return {
      sessionsTotal: total, attended, verified, attendancePts, learningPts, aptitudePts,
      aptitudeRaw: apt ? apt.score : null, metAttendance: attended >= RULES.minSessions, coursesTotal: nCourses,
      totalPts: Math.round((attendancePts + learningPts + (aptitudePts || 0)) * 10) / 10,
    };
  }
  const STATUS = {
    not_started: ["Not started", "grey"], in_progress: ["In progress", "blue"], submitted: ["Awaiting check", "amber"],
    verified: ["Verified", "green"], rejected: ["Needs attention", "red"],
  };
  const PILL_KIND = { grey: "none", blue: "on", amber: "wait", green: "ok", red: "bad" };
  const pill = (status) => { const s = STATUS[status] || STATUS.not_started; return badge(PILL_KIND[s[1]], s[0]); };

  // ------------------------------------------------------------------ demo note
  function demoBar() {
    if (store.mode !== "demo") return "";
    return '<div class="demo-bar"><span><b>Demo mode</b><span class="dm-x"> · saved in this browser only</span></span><button id="resetDemo" class="linkish">Reset</button></div>';
  }
  function bindDemoBar() {
    const b = $("#resetDemo");
    if (b) b.onclick = () => { store.resetDemo(); me = null; toast("Demo reset"); go("login"); };
  }

  // ================================================================== AUTH SCREENS
  // Sign-in screens: the photo panel beside the form on desktop, a compact brand header above it on phones.
  function authLayout(inner) {
    app.className = "";
    app.innerHTML =
      '<div class="auth">' +
      // phones: a compact brand header so the form is on the first screen
      '<header class="auth-mhead"><a href="#/login" class="am-brand"><span class="am-icon"><img src="assets/scg-icon.png" alt="" width="36" height="36"></span><span><b>' + esc(CFG.schoolName) +
      "</b><small>SCG mentee portal</small></span></a></header>" +
      // desktop: the photo panel beside the form
      '<aside class="auth-side"><span class="as-glow" aria-hidden="true"></span><span class="as-ring" aria-hidden="true"></span><span class="as-ring lg" aria-hidden="true"></span>' +
      '<div class="as-in"><a class="as-logo" href="#/login">' + fullLogo() + "</a>" +
      '<p class="as-cap">' + esc(CFG.schoolName) + " mentee portal</p>" +
      "<h1>Raising the next generation of industry leaders</h1></div>" +
      '<span class="stripe" aria-hidden="true"></span></aside>' +
      '<main class="auth-main"><div class="auth-card">' + inner + "</div>" +
      '<footer class="auth-foot">' + esc(CFG.orgName) + "</footer></main></div>" + demoBar();
    bindDemoBar();
    bindEyes(app);
  }

  // A password input with a show/hide button inside it.
  const pwField = (id, name, label, auto, extra) =>
    '<div class="field">' + (extra && extra.top ? extra.top : '<label for="' + id + '">' + label + "</label>") +
    '<div class="pw"><input id="' + id + '" type="password" name="' + name + '" required autocomplete="' + auto + '"' + (extra && extra.min ? ' minlength="' + extra.min + '"' : "") + ">" +
    '<button type="button" class="pw-eye" data-eye="' + id + '" aria-label="Show password" aria-pressed="false">' + icon("eye") + "</button></div>" +
    (extra && extra.hint ? '<small class="hint">' + extra.hint + "</small>" : "") + "</div>";
  function bindEyes(root) {
    $$("[data-eye]", root).forEach((b) => (b.onclick = () => {
      const inp = document.getElementById(b.dataset.eye), show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.setAttribute("aria-pressed", String(show));
      b.setAttribute("aria-label", show ? "Hide password" : "Show password");
      b.innerHTML = icon(show ? "eyeoff" : "eye");
    }));
  }
  const emailField = (id, label) =>
    '<div class="field"><label for="' + id + '">' + (label || "Email address") + '</label><input id="' + id + '" type="email" name="email" required autocomplete="email" placeholder="you@example.com"></div>';
  const authHead = (title, lead) => '<div class="auth-head"><h1>' + title + "</h1><p>" + lead + "</p></div>";

  function renderLogin() {
    authLayout(
      authHead('Welcome<span class="ph-only"> back</span>', "Sign in with the email you applied with.") +
      '<form id="f" class="form auth-form" novalidate>' + emailField("li-email") +
      pwField("li-pw", "password", "Password", "current-password", { top: '<div class="label-row"><label for="li-pw">Password</label><a href="#/forgot">Forgot password?</a></div>' }) +
      '<label class="keep"><input type="checkbox" name="keep"> Keep me signed in</label>' +
      '<p class="form-err" role="alert" hidden></p><button class="btn primary block" type="submit">Sign in</button>' +
      '<p class="switch">New here? <a href="#/register">Create your account</a></p></form>' +
      (store.mode === "demo"
        ? '<div class="demo-box"><p>Look around without an account:</p><div class="row"><button class="btn sm" data-demo="member">Enter as a mentee</button><button class="btn sm" data-demo="admin">Enter as an admin</button></div></div>'
        : "")
    );
    const f = $("#f"), err = $(".form-err", f);
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      const email = f.email.value.trim(), pw = f.password.value;
      if (!isEmail(email) || !pw) { err.textContent = "Enter your email and password."; err.hidden = false; return; }
      try {
        me = await busy($("button[type=submit]", f), () => store.signIn(email, pw, f.keep.checked));
        if (!me) throw new Error("Your account profile wasn't found. Contact the SCG team.");
        go("home");
      } catch (ex) {
        if (ex.code === "not_verified") return renderVerify(email.toLowerCase(), true);
        err.textContent = ex.message; err.hidden = false;
      }
    };
    $$("[data-demo]").forEach((b) => (b.onclick = guard(async () => { me = await store.demoSignIn(b.dataset.demo); go(me.role === "admin" ? "admin" : "home"); })));
  }

  function renderRegister() {
    authLayout(
      authHead("Join " + esc(CFG.cohort), "Congratulations on passing the screening! Create your account with the email you applied with.") +
      miniSteps(1) +
      '<form id="f1" class="form auth-form" novalidate>' + emailField("rg-email", "Email you applied with") +
      '<p class="form-err" role="alert" hidden></p><button class="btn primary block" type="submit">Continue</button></form>' +
      '<form id="f2" class="form auth-form" novalidate hidden><div class="eligible">' + icon("check") + ' <span>You qualified with <b id="em"></b></span></div>' +
      '<div class="field"><label for="rg-name">Full name</label><input id="rg-name" name="full_name" required autocomplete="name"></div>' +
      '<div class="field"><label for="rg-phone">Phone or WhatsApp</label><input id="rg-phone" name="phone" type="tel" autocomplete="tel" placeholder="024 123 4567"></div>' +
      pwField("rg-pw", "password", "Password", "new-password", { min: 8, hint: "At least 8 characters" }) +
      pwField("rg-pw2", "password2", "Confirm password", "new-password") +
      '<label class="check"><input type="checkbox" name="agree" required> I agree to follow the programme rules in the ' + esc(CFG.cohort) + " handbook</label>" +
      '<p class="form-err" role="alert" hidden></p><button class="btn primary block" type="submit">Create account</button>' +
      '<button type="button" class="linkish small" id="back">Use a different email</button></form>' +
      '<p class="switch">Already have an account? <a href="#/login">Sign in</a></p>' +
      (store.mode === "demo" ? '<div class="demo-box"><p>Demo: try <code>kwame.boateng@demo.scg</code> (qualified) or any other email (not qualified).</p></div>' : "") +
      (CFG.supportEmail ? '<p class="muted small">Need help? Email <a href="mailto:' + esc(CFG.supportEmail) + '">' + esc(CFG.supportEmail) + "</a></p>" : "")
    );
    const f1 = $("#f1"), f2 = $("#f2");
    let email = "";
    f1.onsubmit = async (e) => {
      e.preventDefault();
      const err = $(".form-err", f1); err.hidden = true;
      email = f1.email.value.trim().toLowerCase();
      if (!isEmail(email)) { err.textContent = "Enter a valid email address."; err.hidden = false; return; }
      try {
        const okq = await busy($("button[type=submit]", f1), () => store.isQualified(email));
        if (!okq) { err.textContent = Store.NOT_QUALIFIED; err.hidden = false; return; }
        $("#em").textContent = email; f1.hidden = true; f2.hidden = false;
        $("#st1").className = "done"; $("#st2").className = "on";
        f2.full_name.focus();
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    };
    $("#back").onclick = () => { f2.hidden = true; f1.hidden = false; $("#st1").className = "on"; $("#st2").className = ""; };
    f2.onsubmit = async (e) => {
      e.preventDefault();
      const err = $(".form-err", f2); err.hidden = true;
      const v = { full_name: f2.full_name.value.trim(), phone: f2.phone.value.trim(), password: f2.password.value };
      const fail = (m) => { err.textContent = m; err.hidden = false; };
      if (!v.full_name) return fail("Enter your full name.");
      if (v.password.length < 8) return fail("Your password needs at least 8 characters.");
      if (v.password !== f2.password2.value) return fail("The two passwords don't match.");
      if (!f2.agree.checked) return fail("Confirm that you'll follow the programme rules.");
      try {
        await busy($("button[type=submit]", f2), () => store.signUp({ email, ...v }));
        renderVerify(email);
      } catch (ex) { fail(ex.message); }
    };
  }

  // The three steps of joining, with the current one marked.
  const miniSteps = (n) => '<ol class="mini-steps">' + ["Check eligibility", "Your details", "Confirm email"].map((s, i) =>
    '<li id="st' + (i + 1) + '" class="' + (i + 1 < n ? "done" : i + 1 === n ? "on" : "") + '">' + s + "</li>").join("") + "</ol>";

  // A box for the 6-digit code from the email.
  const codeField = (id) =>
    '<div class="field"><label for="' + id + '">Code from the email</label><input id="' + id + '" name="code" class="code-input" required inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6 digits"></div>';
  const demoCode = () => (store.mode === "demo" ? '<div class="demo-box"><p>Demo mode sends no email. The code is <code>' + store.DEMO_CODE + "</code>.</p></div>" : "");
  const sixDigitsIn = (v) => String(v || "").replace(/\D/g, "");
  function bindResend(email, purpose) {
    $("#resend").onclick = guard(async function () {
      await busy(this, () => store.resendCode(email, purpose));
      toast("A new code is on its way to " + email + ".");
    });
  }

  // Joining, step 3: the code from the email creates the account. Also reached from Sign in
  // when someone joined but never entered their code.
  function renderVerify(email, fromLogin) {
    authLayout(
      authHead("Check your email", "We sent a 6-digit code to <b>" + esc(email) + "</b>. Enter it to finish creating your account. It works for 15 minutes.") +
      (fromLogin ? "" : miniSteps(3)) +
      '<form id="f" class="form auth-form" novalidate>' + codeField("vf-code") +
      '<label class="keep"><input type="checkbox" name="keep"> Keep me signed in</label>' +
      '<p class="form-err" role="alert" hidden></p><button class="btn primary block" type="submit">Confirm email</button>' +
      '<p class="switch">No email? Check your spam folder, or <button type="button" class="linkish" id="resend">send a new code</button>.</p></form>' +
      '<p class="switch"><a href="#/register">Use a different email</a></p>' + demoCode()
    );
    const f = $("#f"), err = $(".form-err", f);
    f.code.oninput = () => (f.code.value = sixDigitsIn(f.code.value).slice(0, 6));
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      const code = sixDigitsIn(f.code.value);
      if (code.length !== 6) { err.textContent = "Enter the 6-digit code from the email."; err.hidden = false; return; }
      try {
        me = await busy($("button[type=submit]", f), () => store.verifyEmail(email, code, f.keep.checked));
        toast("Akwaaba! Welcome to " + (me.cohort || CFG.cohort) + "."); go("home");
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    };
    bindResend(email, "signup");
  }

  function renderForgot() {
    authLayout(
      authHead("Reset your password", "Enter your account email and we'll send you a 6-digit code to set a new password.") +
      '<form id="f" class="form auth-form" novalidate>' + emailField("fg-email") +
      '<p class="form-err" role="alert" hidden></p><button class="btn primary block" type="submit">Send code</button>' +
      '<p class="switch"><a href="#/login">Back to sign in</a></p></form>'
    );
    const f = $("#f");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const err = $(".form-err", f); err.hidden = true;
      const email = f.email.value.trim().toLowerCase();
      if (!isEmail(email)) { err.textContent = "Enter a valid email address."; err.hidden = false; return; }
      try {
        await busy($("button[type=submit]", f), () => store.resetPassword(email));
        renderNewPassword(email);
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    };
  }

  // Forgot password, step 2: the code from the email and a new password, then straight in.
  function renderNewPassword(email) {
    authLayout(
      authHead("Set a new password", "If <b>" + esc(email) + "</b> has an account, we've sent it a 6-digit code. It works for 15 minutes.") +
      '<form id="f" class="form auth-form" novalidate>' + codeField("rs-code") +
      pwField("rs-pw", "pw", "New password", "new-password", { min: 8, hint: "At least 8 characters" }) +
      pwField("rs-pw2", "pw2", "Confirm new password", "new-password") +
      '<label class="keep"><input type="checkbox" name="keep"> Keep me signed in</label>' +
      '<p class="form-err" role="alert" hidden></p><button class="btn primary block" type="submit">Save password and sign in</button>' +
      '<p class="switch">No email? Check your spam folder, or <button type="button" class="linkish" id="resend">send a new code</button>.</p></form>' +
      '<p class="switch"><a href="#/login">Back to sign in</a></p>' + demoCode()
    );
    const f = $("#f"), err = $(".form-err", f);
    f.code.oninput = () => (f.code.value = sixDigitsIn(f.code.value).slice(0, 6));
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      const fail = (m) => { err.textContent = m; err.hidden = false; };
      const code = sixDigitsIn(f.code.value);
      if (code.length !== 6) return fail("Enter the 6-digit code from the email.");
      if (f.pw.value.length < 8) return fail("Use at least 8 characters.");
      if (f.pw.value !== f.pw2.value) return fail("The passwords don't match.");
      try {
        me = await busy($("button[type=submit]", f), () => store.confirmReset(email, code, f.pw.value, f.keep.checked));
        toast("Password updated. You're signed in."); go("home");
      } catch (ex) { fail(ex.message); }
    };
    bindResend(email, "reset");
  }

  // ================================================================== APP SHELL
  // Home, Modules and Library, like Aspire's three-tab layout. Profile sits in the
  // account menu on desktop and in the bottom bar on phones.
  const NAV = [["home", "Home", "home"], ["modules", "Modules", "book"], ["library", "Library", "folder"]];

  // The header stays in place while moving between pages; it's only rebuilt when the signed-in person changes.
  const shellKey = () => [me.id, me.email, me.full_name, me.role, me.cohort].join("|");
  const hasShell = () => app.dataset.shell === shellKey() && !!$("#content", app);
  function shell(route) {
    app.className = route === "profile" ? "" : route === "home" ? "wide home" : "wide";
    if (hasShell()) {
      const menu = $("#meMenu", app); if (menu && !menu.hidden) { menu.hidden = true; $("#meBtn", app).setAttribute("aria-expanded", "false"); }
      $$(".nav a", app).forEach((a) => {
        const on = a.getAttribute("href") === "#/" + route;
        a.classList.toggle("active", on);
        if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      return $("#content", app);
    }
    // The gold Top 10 tab is locked for this release. What finalists get is decided before March 2027 (see LATER.md).
    const top = ["top10", "Top " + RULES.finalistPlaces, "lock", "gold"];
    const items = NAV.concat([top]).concat(me.role === "admin" ? [["admin", "Admin", "shield"]] : []);
    const links = items.map(([r, label, ic, cls]) =>
      '<a href="#/' + r + '" class="' + (route === r ? "active " : "") + (cls || "") + '"' + (route === r ? ' aria-current="page"' : "") +
      (r === "top10" ? ' aria-label="' + label + ', locked"' : "") + ">" + icon(ic) + "<span>" + label + "</span></a>").join("");
    app.dataset.shell = shellKey();
    app.innerHTML =
      '<header class="top"><div class="top-in"><a class="brand hpill" href="#/home">' + logo() + "<span>" + esc(CFG.schoolName) + "</span></a>" +
      '<nav class="nav" aria-label="Main">' + links + "</nav>" +
      '<div class="me"><button class="acct hpill" id="meBtn" aria-haspopup="true" aria-expanded="false" aria-label="Account menu"><span class="avatar">' + esc(initials(me.full_name)) + "</span>" +
      '<span class="acct-name"><b>' + esc(me.full_name || me.email) + "</b><small>" + (me.role === "admin" ? "Administrator" : esc(me.cohort || CFG.cohort) + " mentee") + "</small></span>" + icon("chev") + "</button>" +
      '<div class="me-menu" id="meMenu" hidden><div class="me-id"><b>' + esc(me.full_name || me.email) + "</b><small>" + esc(me.email) + "</small><small>" +
      (me.role === "admin" ? "Administrator" : "Mentee, " + esc(me.cohort || CFG.cohort)) + '</small></div><a href="#/profile">Your profile</a>' +
      '<button id="logout">Sign out</button></div></div></div></header>' +
      '<main class="content" id="content"></main>' + demoBar();
    bindDemoBar();
    $("#logout").onclick = guard(async () => { await store.signOut(); me = null; go("login"); });
    const btn = $("#meBtn"), menu = $("#meMenu");
    btn.onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); };
    return $("#content");
  }

  // Page outline shown only when a page takes a while to load (a slow connection).
  // Grey shapes roughly where the page's content will appear.
  function skeleton(route) {
    const line = (w) => '<i class="sk" style="width:' + w + '"></i>';
    const card = (n, cls) => '<div class="sk-card ' + (cls || "") + '">' + line("45%") + Array.from({ length: n }, (_, i) => line(["100%", "88%", "94%", "70%", "82%"][i % 5])).join("") + "</div>";
    const head = '<div class="sk-head">' + '<i class="sk sk-title"></i>' + line("min(520px, 80%)") + "</div>";
    const body = {
      home: '<i class="sk sk-hero"></i><div class="sk-grid">' + card(4) + card(3) + "</div>",
      modules: '<div class="sk-split"><div class="sk-card">' + Array.from({ length: 6 }, () => '<i class="sk sk-row"></i>').join("") + "</div>" + card(5) + "</div>",
      library: '<i class="sk sk-bar"></i><div class="sk-card">' + Array.from({ length: 6 }, () => '<i class="sk sk-row"></i>').join("") + "</div>",
      admin: '<i class="sk sk-bar"></i><div class="sk-card">' + Array.from({ length: 7 }, () => '<i class="sk sk-row"></i>').join("") + "</div>",
    }[route] || '<div class="sk-grid">' + card(4) + card(3) + "</div>";
    const el = document.createElement("div");
    el.className = "skel";
    el.setAttribute("aria-busy", "true");
    el.innerHTML = '<span class="sr" role="status">Loading</span>' + (route === "home" ? "" : head) + body;
    return el;
  }

  async function loadMine() {
    const [courses, sessions, progress, attendance, aptitude] = await Promise.all([
      store.select("courses", { cohort: COH.name }, { order: "sn" }),
      store.select("sessions", { cohort: COH.name }, { order: "no" }),
      store.select("course_progress", { user_id: me.id }),
      store.select("attendance", { user_id: me.id }),
      store.select("aptitude_scores", { user_id: me.id }),
    ]);
    return { courses, sessions, progress, attendance, aptitude };
  }

  const shortDay = (s) => parseDay(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const longDay = (s) => parseDay(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  // ------------------------------------------------------------------ helpers for the mentee pages
  const MIN_SESSIONS = RULES.minSessions;
  const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
  const daysUntil = (s) => Math.round((parseDay(s) - parseDay(todayStr())) / 86400000);
  const whenText = (s) => { const d = daysUntil(s); return d === 0 ? "Today" : d === 1 ? "Tomorrow" : d > 1 ? "In " + d + " days" : ""; };
  const fullDate = (s) => parseDay(s).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const wkShort = (s) => parseDay(s).toLocaleDateString("en-GB", { weekday: "short" });
  const monShort = (s) => parseDay(s).toLocaleDateString("en-GB", { month: "short" });
  const num = (v) => '<span class="num">' + v + "</span>";
  const remember = (k, v) => { try { if (v === undefined) return localStorage.getItem("scg_" + k); localStorage.setItem("scg_" + k, v); } catch (e) { return null; } };

  // Session times are Ghana time (GMT all year, no daylight saving).
  function sessTime(s) {
    const t = String(s.start_time || CFG.sessionStartTime || "").trim();
    const m = t.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return "Time to be confirmed";
    const start = Number(m[1]) * 60 + Number(m[2]), end = start + (Number(s.duration_min) || 120);
    const hm = (x) => String(Math.floor(x / 60) % 24).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0");
    return hm(start) + "–" + hm(end) + " GMT (Ghana time)";
  }

  // Where a mentee stands on the 10-session minimum.
  function standing(ctx) {
    const today = todayStr(), s = ctx.sessions;
    const got = new Set(ctx.attendance.filter(isPresent).map((a) => a.session_id));
    const attended = s.filter((x) => got.has(x.id)).length;
    const missed = s.filter((x) => x.date < today && !got.has(x.id)).length;
    return { attended, missed, total: s.length, canMiss: s.length - MIN_SESSIONS - missed };
  }
  const bar = (p, kind) => '<span class="bar ' + (kind || "") + '" role="presentation"><i style="width:' + Math.round(p) + '%"></i></span>';

  // The single most useful thing to do next.
  function nextTask(ctx, sc, before, after) {
    const prog = Object.fromEntries(ctx.progress.map((p) => [p.course_id, p]));
    const cs = (c) => (prog[c.id] || {}).status || "not_started";
    const rej = ctx.courses.find((c) => cs(c) === "rejected");
    const pc = perCourse(ctx.courses.length);
    // short: the one-line version shown on phones
    if (rej) return { kind: "bad", title: "Upload your certificate again", text: esc(rej.title) + ": the SCG team couldn't accept the first upload. See the reason and upload it again.", short: "See why, then upload it again", href: "modules/self", btn: "Fix certificate" };
    const busyC = ctx.courses.find((c) => cs(c) === "in_progress");
    if (busyC) return { kind: "on", title: "Finish " + esc(busyC.title), text: "When you finish, download the certificate from iCompetent and upload it here to earn " + pc + " points.", short: "Then upload the certificate for " + pc + " points", href: "modules/self", btn: "Continue course" };
    if (before) return { kind: "on", title: "Read the " + esc(COH.name) + " handbook", text: "It takes about 15 minutes and explains how sessions, scoring and certificates work.", short: "It takes about 15 minutes", href: "modules/start", btn: "Start here" };
    const newC = ctx.courses.find((c) => cs(c) === "not_started");
    if (newC) return { kind: "on", title: "Start " + esc(newC.title), text: "A free iCompetent course (" + esc(newC.duration) + "). A verified certificate earns " + pc + " points.", short: "A free course worth " + pc + " points", href: "modules/self", btn: "Start course" };
    if (!me.phone) return { kind: "on", title: "Add your phone or WhatsApp number", text: "So the SCG team can reach you about sessions.", short: "So the SCG team can reach you", href: "profile", btn: "Update profile" };
    if (after && sc.aptitudePts == null) return { kind: "now", title: "Take the aptitude test", text: "It's worth " + RULES.aptitudePoints + " of your " + MAX_POINTS + " points.", short: "Worth " + RULES.aptitudePoints + " of your " + MAX_POINTS + " points", href: "modules/final", btn: "Open final assessment" };
    return null;
  }

  // ------------------------------------------------------------------ home
  // The aptitude test for this cohort (set in Admin > Sessions): a link, an opening date and a closing date and time.
  function aptitudeInfo(settings) {
    const v = (k) => (settings.find((s) => s.key === k + ":" + COH.name) || settings.find((s) => s.key === k) || {}).value || "";
    const link = safeUrl(v("aptitude_link")), opens = v("aptitude_opens"), closes = v("aptitude_closes");
    const time = /^\d{1,2}:\d{2}$/.test(v("aptitude_time")) ? v("aptitude_time").padStart(5, "0") : "23:59";
    const closed = !!closes && Date.now() > Date.parse(closes + "T" + time + ":00Z"); // Ghana time is GMT
    const open = !!link && (!opens || todayStr() >= opens) && !closed;
    return { link, opens, closes, time, open, closed };
  }

  async function viewHome(el) {
    const [ctx, annAll, settings] = await Promise.all([loadMine(), store.select("announcements", {}, { order: "created_at", asc: false }), store.select("settings", {})]);
    const ann = annAll.filter(mine);
    const s = ctx.sessions, today = todayStr();
    const first = s[0], last = s[s.length - 1];
    const before = !first || today < first.date, after = !!last && today > last.date;
    const next = s.find((x) => x.date >= today);
    const st = standing(ctx), sc = scoreFor(me.id, ctx);
    const apt = aptitudeInfo(settings), testDone = sc.aptitudePts != null;
    const verified = ctx.progress.filter((p) => p.status === "verified").length;
    const waiting = ctx.progress.filter((p) => p.status === "submitted").length;
    const arrow = icon("arrow");

    const days = first ? daysUntil(first.date) : 0;
    const sub = before ? "Welcome to " + esc(COH.name) + ". The first live session is " + (days === 1 ? "tomorrow" : "in " + days + " days") + "."
      : after ? (testDone ? "All live sessions are done. Well done for reaching the end of " + esc(COH.name) + "." : "All " + s.length + " live sessions are done. One step left.")
      : "Week " + (Math.floor((parseDay(today) - parseDay(first.date)) / (7 * 86400000)) + 1) + " of " + esc(COH.name) + ".";
    const head = '<header class="page-head"><div><h1>' + greet() + ", " + esc(firstName(me.full_name)) + "</h1><p>" + sub + "</p></div></header>";

    // 1. the blue card: the next thing to do (the next live session, then the aptitude test)
    const dateBox = (d) => '<div class="nc-date" aria-hidden="true"><b>' + parseDay(d).getDate() + "</b><span>" + esc(monShort(d)) + "</span></div>";
    const fact = (ic, t) => "<li>" + icon(ic) + "<span>" + t + "</span></li>";
    let nextCard;
    if (next) {
      const join = safeUrl(next.join_url), w = whenText(next.date).toLowerCase();
      nextCard = '<section class="next-card" aria-labelledby="nc-title">' + dateBox(next.date) +
        '<div class="nc-body"><p class="nc-kicker"><span class="d-only">' + (before && next === first ? "Your first live session is " : "Your next live session is ") + w + "</span>" +
        '<span class="m-only">' + (before && next === first ? "First" : "Next") + " live session · " + w + "</span></p>" +
        '<h2 id="nc-title">' + esc(next.title) + "</h2>" +
        '<ul class="nc-facts d-only">' + fact("calendar", num(esc(fullDate(next.date)))) + fact("clock", num(esc(sessTime(next)))) + fact("video", "Session " + num(next.no + " of " + s.length) + " on Zoom") + "</ul>" +
        '<p class="nc-line m-only">' + num(esc(wkShort(next.date) + " " + shortDay(next.date))) + " · " + num(esc(sessTime(next).replace(" (Ghana time)", ""))) + "</p>" +
        '<div class="nc-actions">' + (join
          ? '<a class="btn join" target="_blank" rel="noopener" href="' + esc(join) + '">Join on Zoom</a>'
          : '<span class="btn join is-off" aria-disabled="true">Join on Zoom</span>') +
        '<a class="btn see d-only" href="#/modules/' + (next.month ? "m-" + next.month.toLowerCase() : "") + '">View all sessions</a>' +
        '<a class="nc-link m-only" href="#/modules/' + (next.month ? "m-" + next.month.toLowerCase() : "") + '">View all sessions' + arrow + "</a></div>" +
        '<p class="nc-note d-only">' + (join ? "Join with the email you use here so your attendance counts." : "The Zoom link will appear here before the session.") + "</p></div></section>";
    } else if (apt.open && !testDone) {
      const until = apt.closes ? "Open until " + num(esc(fullDate(apt.closes))) : "Open now";
      nextCard = '<section class="next-card' + (apt.closes ? "" : " no-date") + '" aria-labelledby="nc-title">' + (apt.closes ? dateBox(apt.closes) : "") +
        '<div class="nc-body"><p class="nc-kicker"><span class="d-only">Your aptitude test is open</span><span class="m-only">Aptitude test · open now</span></p>' +
        '<h2 id="nc-title">' + esc(COH.name) + " aptitude test</h2>" +
        '<ul class="nc-facts d-only">' + fact("calendar", until) + (apt.closes ? fact("clock", "Closes at " + num(apt.time) + " GMT (Ghana time)") : "") + fact("star", "Up to " + RULES.aptitudePoints + " points of your score") + "</ul>" +
        (apt.closes ? '<p class="nc-line m-only">Open until ' + num(esc(wkShort(apt.closes) + " " + shortDay(apt.closes))) + " · " + num(apt.time) + " GMT</p>" : "") +
        '<div class="nc-actions"><a class="btn join" target="_blank" rel="noopener" href="' + esc(apt.link) + '">Take the aptitude test</a>' +
        '<a class="btn see d-only" href="#/modules/final">About the aptitude test</a><a class="nc-link m-only" href="#/modules/final">About the test' + arrow + "</a></div>" +
        '<p class="nc-note d-only">Use the email you use here so your score is matched to you.</p></div></section>';
    } else {
      nextCard = '<section class="next-card no-date"><div class="nc-body"><p class="nc-kicker">All live sessions are done</p><h2>Final assessment</h2>' +
        '<p class="nc-note">' + (testDone ? "See your score so far." : "The aptitude test link will appear here when it opens.") + '</p><div class="nc-actions"><a class="btn join" href="#/modules/final">Open final assessment</a></div></div></section>';
    }

    // 2. one next task
    const t = nextTask(ctx, sc, before, after);
    const task = '<section class="card area-task" aria-labelledby="tk-h"><h2 class="card-h" id="tk-h">Your next task</h2>' + (t
      ? '<div class="task d-only"><h3>' + t.title + "</h3><p>" + t.text + '</p><a class="btn primary" href="#/' + t.href + '">' + t.btn + "</a></div>" +
        '<a class="task-m m-only" href="#/' + t.href + '"><span><b>' + t.title + "</b><small>" + t.short + "</small></span>" + arrow + "</a>"
      : '<div class="task"><h3>You\'re all caught up</h3><p>Your next step is the live session above.</p></div>') + "</section>";

    // 3. record, in plain words (desktop) and as three short rows (phones)
    const req = Math.min(st.attended, MIN_SESSIONS);
    const attBig = after ? [st.attended + " of " + s.length, "sessions attended"] : [req + " of " + MIN_SESSIONS, "required sessions attended"];
    const attPct = after ? pct(st.attended, s.length) : pct(req, MIN_SESSIONS);
    const attNote = after ? (st.attended >= MIN_SESSIONS ? "You met the " + MIN_SESSIONS + "-session minimum." : "You attended fewer than " + MIN_SESSIONS + " sessions. Please talk to the SCG team.")
      : before ? "You need to attend at least " + MIN_SESSIONS + " of the " + s.length + " sessions."
      : st.canMiss > 1 ? "You can miss " + st.canMiss + " more sessions." : st.canMiss === 1 ? "You can miss 1 more session."
      : st.canMiss === 0 ? "Attend every session that's left to reach " + MIN_SESSIONS + "." : "You can't reach " + MIN_SESSIONS + " sessions now. Please talk to the SCG team.";
    const attWarn = after ? st.attended < MIN_SESSIONS : !before && st.canMiss < 0;
    const scoreNote = testDone ? "Your aptitude test score is included."
      : after ? "The aptitude test adds up to " + RULES.aptitudePoints + " more points."
      : "The aptitude test adds up to " + RULES.aptitudePoints + " points after session " + s.length + ".";
    const rec = (h, big, small, p, note, warn) => '<div class="rec"><h3>' + h + '</h3><p class="rec-big">' + num(big) + " " + small + "</p>" + bar(p) +
      '<p class="rec-note' + (warn ? " warn" : "") + '">' + note + "</p></div>";
    const row = (label, val, p) => '<div class="rec-m"><p><span>' + label + "</span><b>" + num(val) + "</b></p>" + bar(p) + "</div>";
    const record = '<section class="card area-record" aria-labelledby="rc-h"><h2 class="card-h" id="rc-h">Your record</h2>' +
      '<div class="d-only">' +
      rec("Live sessions", attBig[0], attBig[1], attPct, attNote, attWarn) +
      rec("Self-paced courses", verified + " of " + ctx.courses.length, "courses verified", pct(verified, ctx.courses.length),
        waiting ? waiting + (waiting === 1 ? " certificate is" : " certificates are") + " waiting to be checked." : "Each verified course is worth " + perCourse(ctx.courses.length) + " points.") +
      rec("Score so far", sc.totalPts + " of " + MAX_POINTS, "points", pct(sc.totalPts, MAX_POINTS), scoreNote) +
      '</div><a class="rec-link d-only" href="#/modules/final">How scoring works</a>' +
      '<div class="rec-rows m-only">' + row("Live sessions", attBig[0], attPct) + row("Courses verified", verified + " of " + ctx.courses.length, pct(verified, ctx.courses.length)) +
      row("Score so far", sc.totalPts + " / " + MAX_POINTS, pct(sc.totalPts, MAX_POINTS)) + "</div>" +
      '<a class="more-link m-only" href="#/modules/final">See details' + arrow + "</a></section>";

    // 4. announcements: the latest three on desktop, the latest one on phones with "See all"
    const news = '<section class="card area-news" aria-labelledby="an-h"><h2 class="card-h" id="an-h">Announcements</h2>' + (ann.length
      ? '<ul class="news">' + ann.slice(0, 3).map((a) => "<li><h3>" + esc(a.title) + "</h3><p>" + esc(a.body) + '</p><p class="news-date">' + num(esc(fmtStamp(a.created_at))) + "</p></li>").join("") + "</ul>" +
        (ann.length > 1 ? '<button type="button" class="more-link m-only" id="newsAll" aria-expanded="false">See all' + arrow + "</button>" : "")
      : '<p class="muted">No announcements yet.</p>') + "</section>";

    el.innerHTML = head + nextCard + '<div class="home-grid">' + task + record + news + helpBlock() + "</div>";
    const all = $("#newsAll", el);
    if (all) all.onclick = () => { $(".area-news", el).classList.add("all"); all.remove(); };
  }

  const waLink = (n) => { let d = String(n || "").replace(/\D/g, ""); if (d.startsWith("0")) d = "233" + d.slice(1); return d ? "https://wa.me/" + d : ""; };
  function helpBlock() {
    const wa = waLink(CFG.supportWhatsApp), em = CFG.supportEmail;
    if (!wa && !em && store.mode !== "demo") return "";
    return '<section class="help area-help d-only"><h2>Need help?</h2><p>Questions about a session, a course or your account? Message the SCG team.</p>' +
      (wa || em ? '<div class="row wrap">' + (wa ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(wa) + '">WhatsApp the team</a>' : "") +
        (em ? '<a class="btn" href="mailto:' + esc(em) + '">Email the team</a>' : "") + "</div>"
        : '<p class="muted small">The team\'s WhatsApp number and email will be added here before launch.</p>') + "</section>";
  }

  // ------------------------------------------------------------------ modules
  // Start here -> Self-paced learning -> one module per month of live sessions -> Final assessment.
  function moduleList(ctx) {
    const months = [];
    ctx.sessions.forEach((s) => { if (s.month && !months.includes(s.month)) months.push(s.month); });
    return [["start", "Start here", "Start here"], ["self", "Self-paced learning", "Courses"]]
      .concat(months.map((m, i) => ["m-" + m.toLowerCase(), "Month " + (i + 1) + ": " + m, m]))
      .concat([["final", "Final assessment", "Final"]]);
  }
  function defaultModule(ctx) {
    const today = todayStr(), s = ctx.sessions;
    if (!s.length || today < s[0].date) return "start";
    const next = s.find((x) => x.date >= today);
    return next && next.month ? "m-" + next.month.toLowerCase() : "final";
  }
  const both = (desk, phone) => '<span class="d-only">' + desk + '</span><span class="m-only">' + phone + "</span>";

  // One expandable step (Start here).
  function step(o) {
    return '<details class="step ' + (o.cls || "") + '"' + (o.open ? " open" : "") + "><summary>" +
      '<span class="st-ic" aria-hidden="true">' + (o.lead != null ? o.lead : icon(o.ic || "file")) + "</span>" +
      '<span class="st-main"><b>' + o.title + "</b>" + (o.meta ? "<small>" + o.meta + "</small>" : "") + "</span>" +
      (o.badge || "<span></span>") + icon("chev", "st-chev") + "</summary>" +
      '<div class="st-body">' + (o.body || "") + (o.btns ? '<div class="row wrap">' + o.btns + "</div>" : "") + "</div></details>";
  }

  // A live session: date, title, time and status; materials sit right under finished sessions.
  function sessionCard(s, a, today, nextId) {
    const past = s.date < today, isToday = s.date === today, isNext = s.id === nextId;
    const t = a && a.minutes != null ? ", " + fmtMin(a.minutes) : "";
    const status = a ? (isPresent(a) ? badge("ok", both("Attended" + t, "Attended")) : badge("bad", both("Left early" + t, "Left early")))
      : isToday ? badge("now", "Today") : isNext ? badge("now", "Next session") : "";
    const rec = safeUrl(s.recording_url), sl = safeUrl(s.slides_url), join = safeUrl(s.join_url);
    const start = (String(s.start_time || CFG.sessionStartTime || "").match(/^\d{1,2}:\d{2}/) || [""])[0];
    let actions;
    if (!past) actions = join ? '<a class="btn primary" target="_blank" rel="noopener" href="' + esc(join) + '">' + icon("video") + " Join on Zoom</a>"
      : '<p class="sess-hint d-only">The Zoom link will appear here before the session.</p>';
    else actions = rec || sl ? (rec ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(rec) + '">' + icon("play") + " " + both("Watch recording", "Recording") + "</a>" : "") +
      (sl ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(sl) + '">' + icon("download") + " " + both("Download slides", "Slides") + "</a>" : "")
      : '<p class="sess-hint d-only">The recording and slides will be added here after the session.</p>';
    return '<article class="sess' + (isNext || isToday ? " is-next" : "") + '">' +
      '<div class="sess-date" aria-hidden="true"><b>' + parseDay(s.date).getDate() + "</b><span>" + esc(monShort(s.date)) + "</span></div>" +
      '<div class="sess-main">' + (status ? '<div class="sess-top">' + status + "</div>" : "") +
      "<h3>" + esc(s.title) + "</h3>" +
      '<p class="sess-when">' + both("Session " + s.no + " · " + num(esc(fullDate(s.date))) + " · " + num(esc(sessTime(s))),
        num(esc(wkShort(s.date) + " " + shortDay(s.date))) + (start ? " · " + num(esc(start)) : "")) + "</p>" +
      '<div class="row wrap sess-actions">' + actions + "</div></div></article>";
  }

  // Upload a course certificate: choose or drop a file, it uploads straight away, then "Send for checking".
  function uploadCertificate(c, onDone, points) {
    const m = openModal("Upload your certificate",
      '<form class="up-form" id="uf" novalidate>' +
      '<label class="drop" id="drop"><input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg" class="sr">' + icon("upload") +
      '<span class="drop-line"><span class="d-only">Drag your certificate here or </span><b>' + both("choose a file", "Choose a file") + "</b></span>" +
      "<small>PDF, JPG or PNG, up to 5 MB</small></label>" +
      '<div class="up-file" id="upFile" hidden>' + icon("file") + '<div class="up-info"><p><b id="upName"></b> <span id="upSize"></span></p>' +
      '<div class="up-prog"><span class="up-bar"><i id="upBar"></i></span><span id="upState"></span></div></div>' +
      '<button type="button" class="icon-btn" id="upRemove" aria-label="Remove this file">' + icon("x") + "</button></div>" +
      '<p class="form-err" role="alert" hidden></p>' +
      '<div class="up-actions"><button type="button" class="btn" id="upCancel">Cancel</button><button class="btn primary" type="submit" disabled>Send for checking</button></div></form>',
      { sub: esc(c.title), cls: "up-modal" });
    const f = $("#uf", m.el), err = $(".form-err", f), send = $("button[type=submit]", f), drop = $("#drop", f), row = $("#upFile", f);
    let path = null, sent = false, token = 0;
    const fail = (msg) => { err.textContent = msg; err.hidden = false; };
    const discard = () => { if (path && !sent) store.removeFile("certificates", path).catch(() => {}); path = null; };
    const reset = () => { discard(); row.hidden = true; drop.hidden = false; send.disabled = true; f.file.value = ""; };
    async function take(file) {
      err.hidden = true;
      if (!/\.(pdf|png|jpe?g)$/i.test(file.name) || file.size > 5 * 1024 * 1024) return fail("Upload a PDF, PNG or JPG file up to 5 MB.");
      discard();
      const mine = ++token;
      drop.hidden = true; row.hidden = false; send.disabled = true;
      $("#upName", f).textContent = file.name;
      $("#upSize", f).textContent = file.size >= 1048576 ? (file.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(file.size / 1024)) + " KB";
      $("#upBar", f).style.width = "35%"; $("#upState", f).textContent = "Uploading"; row.className = "up-file";
      try {
        const p = me.id + "/" + c.id + "-" + Date.now() + "." + file.name.split(".").pop().toLowerCase();
        await store.upload("certificates", p, file);
        if (mine !== token) { store.removeFile("certificates", p).catch(() => {}); return; }
        path = p; $("#upBar", f).style.width = "100%"; $("#upState", f).textContent = "Uploaded"; row.className = "up-file is-done"; send.disabled = false; send.focus();
      } catch (ex) { if (mine === token) { reset(); fail(ex.message); } }
    }
    f.file.onchange = () => { if (f.file.files[0]) take(f.file.files[0]); };
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => { const file = e.dataTransfer.files[0]; if (file) take(file); });
    $("#upRemove", f).onclick = () => { token++; reset(); drop.focus(); };
    $("#upCancel", f).onclick = () => { token++; discard(); m.close(); };
    m.onClose = () => { token++; discard(); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (!path) return;
      try {
        await busy(send, () => store.upsert("course_progress", { user_id: me.id, course_id: c.id, status: "submitted", certificate_path: path, note: "", updated_at: new Date().toISOString() }));
        sent = true;
        m.setBody('<div class="sent">' + '<span class="sent-ic" aria-hidden="true">' + icon("check") + '</span><h3>Certificate sent</h3><p>Thanks! The SCG team will check your ' + esc(c.title) +
          " certificate. When it's verified, the course shows Verified and your " + points + " points are added.</p>" +
          '<div class="up-actions"><button class="btn primary" data-close>Done</button></div></div>', "Certificate sent");
        onDone();
      } catch (ex) { fail(ex.message); }
    };
  }

  const MODULES = {
    async start(ctx) {
      const lib = (await store.select("library_items", {})).filter(mine);
      const find = (re) => lib.find((i) => re.test(i.title));
      const libBtn = (i, label, ic) => (i ? '<button class="btn" data-lib="' + esc(i.id) + '">' + icon(ic) + " " + label + "</button>" : "");
      const first = ctx.sessions[0];
      const started = !!first && todayStr() >= first.date;
      const lead = (n) => (started ? icon("check") : String(n));
      const html = '<section class="steps start-steps">' + [
        step({ lead: lead(1), cls: started ? "is-done" : "", title: "Read the " + esc(COH.name) + " handbook", meta: "About 15 minutes", open: true,
          body: "<p>How the programme runs, the session schedule, how you're scored and the rules you agree to follow.</p>", btns: libBtn(find(/handbook/i), "Open the handbook", "file") }),
        step({ lead: lead(2), cls: started ? "is-done" : "", title: "Look through the information session slides",
          body: "<p>A short overview of what you'll learn and what you gain from the programme.</p>", btns: libBtn(find(/information session/i), "Open the slides", "slides") }),
        step({ lead: lead(3), cls: started ? "is-done" : "", title: "Start your self-paced courses", meta: ctx.courses.length + " free iCompetent courses",
          body: "<p>Free iCompetent courses you can work on any time. Each verified certificate earns " + perCourse(ctx.courses.length) + " points.</p>", btns: '<a class="btn" href="#/modules/self">Go to self-paced learning</a>' }),
        step({ lead: lead(4), cls: started ? "is-done" : "", title: "Know how you're scored",
          body: '<ul class="plain"><li><b>Aptitude test:</b> ' + RULES.aptitudePoints + ' points, after the last session</li><li><b>Self-paced courses:</b> ' + RULES.coursePoints + ' points</li><li><b>Attendance:</b> ' + RULES.attendancePoints + ' points. Attend at least ' + RULES.minSessions + ' of the ' + ctx.sessions.length + ' sessions.</li></ul><p>The top ' + RULES.interviewPlaces + ' combined scores are invited to interview.</p>' }),
        step({ lead: lead(5), cls: started ? "is-done" : "", title: "Check your profile",
          body: "<p>Make sure your name is spelled as you want it on your certificate, and that your phone or WhatsApp number is right.</p>", btns: '<a class="btn" href="#/profile">Open my profile</a>' }),
      ].join("") + "</section>";
      return {
        progress: [started ? 5 : 0, 5, "steps done"],
        intro: "Get to know how " + esc(COH.name) + " works" + (first ? " before the first live session on " + esc(fullDate(first.date)) : "") + ".",
        html,
        bind(el) {
          $$("[data-lib]", el).forEach((b) => (b.onclick = guard(async () => {
            const i = lib.find((x) => x.id === b.dataset.lib);
            openUrl(i.file_path ? await store.fileUrl("library", i.file_path) : i.url);
          })));
        },
      };
    },

    async self(ctx) {
      const prog = Object.fromEntries(ctx.progress.map((p) => [p.course_id, p]));
      const verified = ctx.progress.filter((p) => p.status === "verified").length;
      const pc = perCourse(ctx.courses.length);
      const firstNew = ctx.courses.find((c) => !(prog[c.id] || {}).status || prog[c.id].status === "not_started");
      const how = "Open a course on iCompetent (a free account is needed), finish every lesson and the quiz, download your certificate, then upload it here for the SCG team to check.";
      const html = '<div class="how d-only">' + icon("info") + "<p>How it works: " + how.charAt(0).toLowerCase() + how.slice(1) + "</p></div>" +
        '<section class="courses">' + ctx.courses.map((c) => {
          const p = prog[c.id] || {}, st = p.status || "not_started";
          const open = (label, cls) => '<a class="btn ' + (cls || "") + '" href="' + esc(safeUrl(c.url)) + '" target="_blank" rel="noopener" data-open="' + esc(c.id) + '">' + icon("external") + " " + label + "</a>";
          const up = (label) => '<button class="btn primary" data-upload="' + esc(c.id) + '">' + icon("upload") + " " + label + "</button>";
          const body = st === "in_progress" ? ["When you've finished, download your certificate from iCompetent and upload it here.", up("Upload certificate") + open(both("Open on iCompetent", "Open"))]
            : st === "rejected" ? ["The SCG team couldn't accept your certificate." + (p.note ? ' <span class="note">Reason: ' + esc(p.note) + "</span>" : "") + " Please upload it again.", up("Upload again") + open(both("Open on iCompetent", "Open"))]
            : c === firstNew ? ["", open("Start on iCompetent")] : null;
          const cls = { verified: "is-done", submitted: "is-wait", rejected: "is-bad", in_progress: "is-on" }[st] || "";
          return '<article class="course ' + cls + '"><span class="c-no" aria-hidden="true">' + (st === "verified" ? icon("check") : c.sn) + "</span>" +
            '<div class="c-main"><div class="c-top"><h3>' + esc(c.title) + "</h3>" + pill(st) + "</div>" +
            '<p class="c-meta d-only">' + num(esc(c.duration)) + " · worth " + pc + " points · on iCompetent</p>" +
            (body ? (body[0] ? '<p class="c-text">' + body[0] + "</p>" : "") + '<div class="row wrap c-actions">' + body[1] + "</div>" : "") + "</div></article>";
        }).join("") + "</section>";
      return {
        progress: [verified, ctx.courses.length, "courses verified"],
        intro: both(ctx.courses.length + " free courses on iCompetent that you do at your own pace. Each verified certificate earns " + pc + " points.",
          "Free courses on iCompetent, " + pc + " points each when verified."),
        introLink: ["How it works", "<p>" + how + "</p>"],
        html,
        bind(el, reload) {
          $$("[data-open]", el).forEach((a) => a.addEventListener("click", () => {
            if (prog[a.dataset.open]) return;
            prog[a.dataset.open] = { status: "in_progress" };
            store.upsert("course_progress", { user_id: me.id, course_id: a.dataset.open, status: "in_progress", updated_at: new Date().toISOString() })
              .then(reload).catch((e) => console.warn(e));
          }));
          $$("[data-upload]", el).forEach((b) => (b.onclick = () => uploadCertificate(ctx.courses.find((x) => x.id === b.dataset.upload), reload, pc)));
        },
      };
    },

    month(ctx, name) {
      const items = ctx.sessions.filter((s) => s.month === name);
      const att = new Map(ctx.attendance.map((a) => [a.session_id, a]));
      const today = todayStr(), nextId = (ctx.sessions.find((s) => s.date >= today) || {}).id;
      const theme = (COH.monthThemes || {})[name];
      const rest = "Join each session on Zoom and stay for most of it to get attendance credit.";
      return {
        progress: [items.filter((s) => isPresent(att.get(s.id))).length, items.length, "sessions attended"],
        intro: theme ? both(esc(theme) + ". " + rest, esc(theme)) : rest,
        html: '<section class="sess-list">' + items.map((s) => sessionCard(s, att.get(s.id), today, nextId)).join("") + "</section>",
      };
    },

    async final(ctx) {
      const settings = await store.select("settings", {});
      const apt = aptitudeInfo(settings);
      const sc = scoreFor(me.id, ctx), done = sc.aptitudePts != null;
      const r = (label, note, short, val) => '<li class="list-row score-row"><div><h3>' + label + '</h3><p class="meta">' + both(note, short) + '</p></div><span class="pts">' + val + "</span></li>";
      const box = done ? ""
        : apt.open ? '<div class="apt-box">' + icon("external", "d-only") + "<div><h3>The aptitude test is open</h3><p>" +
          (apt.closes ? "Open until " + num(esc(fullDate(apt.closes))) + ", " + num(apt.time) + " GMT (Ghana time). " : "") + "Use the email you use here so your score is matched to you.</p></div>" +
          '<a class="btn primary" target="_blank" rel="noopener" href="' + esc(apt.link) + '">Take the aptitude test</a></div>'
        : '<p class="apt-note">' + (apt.closed ? "The aptitude test has closed." : "The aptitude test link appears here after the last session.") + "</p>";
      const about = '<ul class="plain"><li><b>Pictorial.</b> Workplace images where you spot hazards, assess risks or recommend controls.</li>' +
        "<li><b>Scenario passages.</b> Timed case studies. Passages move on automatically, so read carefully the first time.</li>" +
        "<li><b>Multiple choice.</b> Core HSE knowledge.</li></ul>";
      const cert = RULES.certificateDonation ? "<p>" + esc(RULES.certificateDonation) + '</p><p class="muted small">The donation is optional and has no effect on your enrolment, assessment or selection.</p>' : "";
      const rules = '<ul class="plain"><li>All work must be your own. Plagiarism, fabricated evidence, impersonation or undisclosed AI-generated content leads to disqualification.</li>' +
        "<li>You can appeal a programme decision in writing to the programme coordinator within 7 days.</li>" +
        "<li>You can ask for a marked score to be reviewed after results are released. A review never lowers your score.</li></ul>";
      const folds = '<details><summary>About the aptitude test</summary>' + about + "</details>" +
        (cert ? "<details><summary>Certificate of completion</summary>" + cert + "</details>" : "") + "<details><summary>Rules</summary>" + rules + "</details>";
      return {
        intro: "Your combined score decides who is invited to interview. The top " + RULES.interviewPlaces + " scores go through.",
        introLink: ["About the aptitude test", "<h4>The test</h4>" + about + (cert ? "<h4>Certificate of completion</h4>" + cert : "") + "<h4>Rules</h4>" + rules],
        html:
          '<section class="final"><ul class="list score-list">' +
          r("Aptitude test", "Up to " + RULES.aptitudePoints + " points. Taken after the last session.", "Up to " + RULES.aptitudePoints + " points", done ? num(sc.aptitudePts + " / " + RULES.aptitudePoints) : "Not taken yet") +
          r("Self-paced courses", "Up to " + RULES.coursePoints + " points, " + perCourse(ctx.courses.length) + " for each verified course.", "Up to " + RULES.coursePoints + " points, " + perCourse(ctx.courses.length) + " per verified course", num(sc.learningPts + " / " + RULES.coursePoints)) +
          r("Attendance", "Up to " + RULES.attendancePoints + " points. Attend at least " + RULES.minSessions + " of the " + ctx.sessions.length + " sessions.", "Up to " + RULES.attendancePoints + " points. At least " + RULES.minSessions + " of " + ctx.sessions.length + " sessions.", num(sc.attendancePts + " / " + RULES.attendancePoints)) +
          '<li class="list-row score-row total"><div><h3>Total</h3></div><span class="pts">' + num(sc.totalPts + " / " + MAX_POINTS) + "</span></li></ul>" +
          box + '<div class="folds d-only">' + folds + "</div></section>",
      };
    },
  };

  // The journey list: on the left on desktop, in a bottom sheet on phones.
  function journeyList(mods, info, id, cur) {
    return '<ol class="j-list">' + mods.map(([k, l], n) => {
      const f = info[k], st = f.done ? "done" : k === cur ? "now" : "";
      const said = f.done ? ", done" : k === cur ? ", you are here" : "";
      return '<li><a href="#/modules/' + k + '" class="j-row ' + (k === id ? "active " : "") + st + '"' + (k === id ? ' aria-current="page"' : "") + ">" +
        '<span class="j-dot" aria-hidden="true">' + (f.done ? icon("check") : n + 1) + "</span>" +
        '<span class="j-txt"><b>' + esc(l) + '<span class="sr">' + said + "</span></b><small>" + f.sub + "</small></span>" + icon("chev", "j-go") + "</a></li>";
    }).join("") + "</ol>";
  }

  async function viewModules(el, sub) {
    const ctx = await loadMine();
    const mods = moduleList(ctx);
    if (!sub) sub = remember("module"); // come back to the module you were on
    const id = mods.some((m) => m[0] === sub) ? sub : defaultModule(ctx);
    remember("module", id);
    if (location.hash !== "#/modules/" + id) history.replaceState(null, "", "#/modules/" + id);
    const i = mods.findIndex((m) => m[0] === id);
    const body = id.startsWith("m-")
      ? MODULES.month(ctx, ctx.sessions.find((s) => s.month && "m-" + s.month.toLowerCase() === id).month)
      : await MODULES[id](ctx);
    const prev = mods[i - 1], next = mods[i + 1];
    const pr = body.progress;
    const info = journeyInfo(ctx, mods, aptitudeInfo(await store.select("settings", {})));
    const cur = defaultModule(ctx);
    // programme progress: live sessions attended plus courses verified
    const got = new Set(ctx.attendance.filter(isPresent).map((a) => a.session_id));
    const attended = ctx.sessions.filter((s) => got.has(s.id)).length;
    const verified = ctx.progress.filter((p) => p.status === "verified").length;
    const overall = Math.round(pct(attended + verified, ctx.sessions.length + ctx.courses.length));
    const jHead = '<div class="j-head"><h2>Your journey</h2><p>Tap a part of the programme to open it.</p></div>';
    // desktop: the full journey, which stays in view while the page scrolls
    const journey = '<nav class="journey" aria-label="Programme journey">' + jHead + journeyList(mods, info, id, cur) +
      '<div class="j-overall"><p><span>Programme progress</span><b>' + num(overall + "%") + "</b></p>" + bar(overall) + "</div></nav>";
    // phones: a card that opens the journey in a bottom sheet
    const cardSub = (id === "self" || id === "final" || !pr) ? info[id].sub : pr[0] + " of " + pr[1] + " " + pr[2];
    const jCard = '<button type="button" class="j-card" id="jOpen" aria-haspopup="dialog"><span class="j-dot' + (id === cur ? " now" : "") + '" aria-hidden="true">' + (i + 1) + "</span>" +
      '<span class="j-card-txt"><small>Your journey</small><b>' + esc(mods[i][1]) + "</b><span>" + cardSub + "</span></span>" +
      '<span class="j-card-go" aria-hidden="true">' + icon("chev") + '</span><span class="sr">. Open the journey to choose another part.</span></button>';
    const pp = pr ? pct(pr[0], pr[1]) : 0;
    const short = (m) => (m[0] === "self" ? "Self-paced learning" : m[1].split(": ").pop());
    el.innerHTML =
      '<div class="mod-layout">' + journey + '<div class="mod-main">' + jCard +
      '<header class="mod-head"><h1 class="d-only">' + esc(mods[i][1]) + "</h1>" +
      '<p class="mod-intro">' + body.intro + "</p>" +
      (body.introLink ? '<button type="button" class="more-link m-only" id="introLink">' + body.introLink[0] + icon("chev", "go-r") + "</button>" : "") +
      (pr ? '<div class="mod-prog d-only"><p>' + num(pr[0] + " of " + pr[1]) + " " + pr[2] + "</p>" + bar(pp, "blue") + "</div>" : "") + "</header>" +
      body.html +
      '<nav class="mod-nav" aria-label="Previous and next module">' +
      (prev ? '<a class="btn d-only" href="#/modules/' + prev[0] + '">Previous: ' + esc(short(prev)) + "</a>" +
        '<a class="mod-step m-only" href="#/modules/' + prev[0] + '">' + icon("chev", "go-l") + esc(short(prev)) + "</a>" : "<span></span>") +
      (next ? '<a class="btn primary d-only" href="#/modules/' + next[0] + '">Next: ' + esc(short(next)) + "</a>" +
        '<a class="mod-step m-only" href="#/modules/' + next[0] + '">' + esc(short(next)) + icon("chev", "go-r") + "</a>" : "") + "</nav></div></div>";
    $("#jOpen", el).onclick = () => {
      const m = openModal("Your journey", journeyList(mods, info, id, cur), { sub: "Tap a part of the programme to open it.", cls: "j-sheet" });
      $$("a", m.el).forEach((a) => a.addEventListener("click", () => m.close()));
    };
    const il = $("#introLink", el);
    if (il) il.onclick = () => openModal(body.introLink[0], '<div class="sheet-text">' + body.introLink[1] + "</div>");
    if (body.bind) body.bind(el, () => viewModules(el, id));
  }

  // Titles and one-line status for each module in the journey list.
  function journeyInfo(ctx, mods, apt) {
    const today = todayStr(), s = ctx.sessions;
    const got = new Set(ctx.attendance.filter(isPresent).map((a) => a.session_id));
    const verified = ctx.progress.filter((p) => p.status === "verified").length;
    const sc = scoreFor(me.id, ctx);
    const cur = defaultModule(ctx);
    const out = {};
    const longDayMonth = (d) => parseDay(d).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    mods.forEach(([k, l]) => {
      if (k === "start") out[k] = { sub: "Get started", done: !!s[0] && today >= s[0].date };
      else if (k === "self") out[k] = { sub: "iCompetent · " + verified + " of " + ctx.courses.length + " done", done: !!ctx.courses.length && verified >= ctx.courses.length };
      else if (k === "final") out[k] = {
        sub: sc.aptitudePts != null ? "Your score: " + sc.totalPts + " of " + MAX_POINTS
          : apt.open ? (apt.closes ? "Test open until " + longDayMonth(apt.closes) : "The test is open") : "After the last session",
        done: sc.aptitudePts != null,
      };
      else {
        const name = l.split(": ")[1], items = s.filter((x) => x.month === name);
        const started = items.length && today >= items[0].date;
        out[k] = {
          sub: k === cur ? "Current month" : started ? items.filter((x) => got.has(x.id)).length + " of " + items.length + " attended" : "Starts " + longDayMonth(items[0].date),
          done: !!items.length && today > items[items.length - 1].date,
        };
      }
    });
    return out;
  }

  // ------------------------------------------------------------------ library
  // One list of everything: session recordings and slides (from the session links)
  // plus items the team adds. Filter by month, session and type.
  const KIND_LABEL = { pdf: "PDF", doc: "Document", slides: "Slides", video: "Recording", link: "Link" };
  const TYPE_OF = { video: "recording", slides: "slides" };
  const ACTION = { video: ["play", "Watch recording"], slides: ["download", "Download slides"], pdf: ["download", "Download PDF"], doc: ["download", "Open document"], link: ["external", "Open link"] };
  async function viewLibrary(el) {
    const [allItems, sessions] = await Promise.all([store.select("library_items", {}, { order: "created_at", asc: false }), store.select("sessions", { cohort: COH.name }, { order: "no" })]);
    const items = allItems.filter(mine);
    const byId = Object.fromEntries(sessions.map((s) => [s.id, s]));
    const res = [], seen = new Set();
    sessions.forEach((s) => {
      if (safeUrl(s.recording_url)) { res.push({ key: "r" + s.id, title: "Session " + s.no + " recording", kind: "video", session: s, url: s.recording_url }); seen.add(s.recording_url); }
      if (safeUrl(s.slides_url)) { res.push({ key: "s" + s.id, title: "Session " + s.no + " slides", kind: "slides", session: s, url: s.slides_url }); seen.add(s.slides_url); }
    });
    items.forEach((i) => {
      if (i.url && seen.has(i.url)) return;
      const m = String(i.title).match(/^session\s+(\d+)/i);
      const session = byId[i.session_id] || (m ? sessions.find((s) => s.no === Number(m[1])) : null) || null;
      res.push({ key: i.id, item: i, title: i.title, kind: i.kind || "pdf", session, url: i.url, description: i.description, category: i.category });
    });
    const months = [];
    sessions.forEach((s) => { if (s.month && !months.includes(s.month)) months.push(s.month); });
    let q = "", month = "", sid = "", type = "";
    el.innerHTML =
      pageHead("Library", "Recordings, slides and course materials from every session, plus the programme documents.") +
      '<section class="lib-tools card" aria-label="Find materials">' +
      '<label class="search">' + icon("search") + '<input type="search" id="q" placeholder="Search by title or topic" aria-label="Search the library"></label>' +
      '<div class="lib-selects"><label><span class="sr">Month</span><select id="fm"><option value="">All months</option>' + months.map((m) => '<option value="' + esc(m) + '">' + esc(m) + "</option>").join("") +
      '<option value="none">Programme documents</option></select></label>' +
      '<label><span class="sr">Session</span><select id="fs"><option value="">All sessions</option>' + sessions.map((s) => '<option value="' + esc(s.id) + '">Session ' + s.no + ": " + esc(s.title.length > 46 ? s.title.slice(0, 44) + "…" : s.title) + "</option>").join("") + "</select></label></div>" +
      '<div class="seg" role="group" aria-label="Type">' + [["", "All types"], ["recording", "Recordings"], ["slides", "Slides"], ["document", "Documents"]].map(([v, l]) =>
        '<button type="button" data-type="' + v + '" aria-pressed="' + (v === "" ? "true" : "false") + '">' + l + "</button>").join("") + "</div></section>" +
      '<p class="sr" id="cnt" aria-live="polite"></p><div id="grid"></div>';
    const grid = $("#grid", el);
    const typeOf = (r) => TYPE_OF[r.kind] || "document";
    const draw = () => {
      const t = q.toLowerCase();
      const list = res.filter((r) => (!type || typeOf(r) === type) && (!sid || (r.session && r.session.id === sid)) &&
        (!month || (month === "none" ? !r.session : r.session && r.session.month === month)) &&
        (!t || (r.title + " " + (r.description || "") + " " + (r.session ? r.session.title : "") + " " + (r.category || "")).toLowerCase().includes(t)));
      $("#cnt", el).textContent = list.length + (list.length === 1 ? " item" : " items");
      // newest month first, programme documents last
      const groups = months.slice().reverse().map((m) => [m, list.filter((r) => r.session && r.session.month === m).sort((a, b) => b.session.no - a.session.no || (a.kind === "video" ? -1 : 1))])
        .concat([["Programme documents", list.filter((r) => !r.session)]]).filter((g) => g[1].length);
      grid.innerHTML = groups.length ? groups.map(([g, rs]) => '<section class="lib-group"><h2 class="group-h">' + esc(g) + '</h2><ul class="res-list">' + rs.map((r) => {
        const [ai, al] = ACTION[r.kind] || ACTION.pdf;
        return '<li class="res"><span class="res-ic k-' + esc(r.kind) + '" aria-hidden="true">' + icon(r.kind === "video" ? "play" : r.kind === "slides" ? "slides" : r.kind === "link" ? "link" : "file") + "</span>" +
          '<div class="res-main"><h3>' + esc(r.title) + "</h3>" +
          '<p class="res-meta">' + (r.session ? esc(r.session.title) + ", " + num(esc(shortDay(r.session.date))) : esc(r.category || "Programme document")) + "</p>" +
          (r.description ? '<p class="res-desc">' + esc(r.description) + "</p>" : "") + "</div>" +
          '<button class="btn" data-res="' + esc(r.key) + '">' + icon(ai) + " " + al + "</button></li>";
      }).join("") + "</ul></section>").join("")
        : '<p class="empty">' + (res.length ? "Nothing matches. Try another month, session or type." : "Nothing here yet. Recordings and slides appear after each session.") + "</p>";
      $$("[data-res]", grid).forEach((b) => (b.onclick = guard(async () => {
        const r = res.find((x) => x.key === b.dataset.res);
        openUrl(r.item && r.item.file_path ? await store.fileUrl("library", r.item.file_path) : r.url);
      })));
    };
    $("#q", el).oninput = (e) => { q = e.target.value; draw(); };
    $("#fm", el).onchange = (e) => { month = e.target.value; if (month && sid && (!byId[sid] || (month === "none" || byId[sid].month !== month))) { sid = ""; $("#fs", el).value = ""; } draw(); };
    $("#fs", el).onchange = (e) => { sid = e.target.value; if (sid) { month = ""; $("#fm", el).value = ""; } draw(); };
    $$("[data-type]", el).forEach((b) => (b.onclick = () => { type = b.dataset.type; $$("[data-type]", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); draw(); }));
    draw();
  }

  // ------------------------------------------------------------------ Top 10 (one-on-one mentorship)
  // Locked for everyone for now. The unlocked page and Admin › Top 10 come back once
  // SCG decides what the finalists get (before the end of March 2027, see LATER.md).
  async function viewTop10(el) {
    const N = RULES.finalistPlaces;
    const ctx = await loadMine(); const sc = scoreFor(me.id, ctx);
    el.innerHTML =
      '<section class="t10-hero"><span class="t10-seal" aria-hidden="true">' + icon("lock") + '</span><div class="t10-copy">' +
      '<p class="t10-tag">' + icon("lock") + " Locked</p><h1>Top " + N + ": one-on-one mentorship</h1>" +
      "<p>After the Mentorship School, the " + N + " strongest mentees in " + esc(COH.name) + " are matched with a senior HSE mentor for three months of personal guidance. Only they can open this page.</p>" +
      "</div></section>" +
      '<div class="t10-grid"><section class="card"><h2 class="card-h">How to get there</h2><ol class="t10-steps">' +
      '<li class="on"><span>1</span><div><h3>Finish the school strong</h3><p>Attendance, your self-paced courses and the aptitude test add up to one score.' +
      (me.role === "admin" ? "" : " Yours so far: <b>" + num(sc.totalPts + " of " + MAX_POINTS) + "</b>.") + "</p></div></li>" +
      "<li><span>2</span><div><h3>Reach the top " + RULES.interviewPlaces + "</h3><p>The top " + RULES.interviewPlaces + " combined scores are invited to interview.</p></div></li>" +
      "<li><span>3</span><div><h3>Shine at the interview</h3><p>Two panels of SCG and industry interviewers score each candidate.</p></div></li>" +
      '<li class="gold"><span>' + icon("star") + "</span><div><h3>Join the Top " + N + "</h3><p>The " + N + " finalists are matched with their mentor and this page opens for them.</p></div></li></ol>" +
      (me.role === "admin" ? "" : '<a class="btn primary" href="#/modules/final">See how scoring works</a>') + "</section>" +
      '<div class="t10-col"><section class="card"><h2 class="card-h">What the Top ' + N + " get</h2><ul class=\"t10-perks\">" +
      ["A senior HSE mentor, one-on-one, for three months", "Saturday trainings and Sunday webinars", "Monthly progress presentations to the SCG community", "A legacy project with the other finalists", "A chance to be named a Programme Winner, with certification scholarships"]
        .map((p) => "<li>" + icon("star") + "<span>" + p + "</span></li>").join("") + "</ul></section>" +
      (me.role === "admin" ? "" :
        '<section class="t10-luck"><h2><span class="t10-luck-ic" aria-hidden="true">' + icon("star") + "</span>Good luck, " + esc(firstName(me.full_name)) + "!</h2>" +
        "<p>Every session you attend and every course you finish brings you closer to the Top " + N + ". We're rooting for you.</p>" +
        '<p class="t10-sign">The SCG Mentorship team</p></section>') +
      "</div></div>";
  }

  // ------------------------------------------------------------------ profile
  async function viewProfile(el) {
    el.innerHTML =
      pageHead(esc(me.full_name || "Your profile"), (me.role === "admin" ? "Administrator" : "Mentee in " + esc(me.cohort || CFG.cohort)) + " of the " + esc(CFG.schoolName) + ".") +
      '<section class="stack"><div class="card"><h2 class="card-h">Your details</h2><p class="muted small">Your name appears on your certificate exactly as written here.</p><form class="form" id="pf">' +
      '<label>Full name<input name="full_name" required value="' + esc(me.full_name) + '"></label>' +
      '<label>Email<input value="' + esc(me.email) + '" disabled><small>Linked to your application, so it can\'t be changed here.</small></label>' +
      '<label>Phone or WhatsApp<input name="phone" type="tel" value="' + esc(me.phone) + '"></label>' +
      '<label>Cohort<input value="' + esc(me.cohort || CFG.cohort) + '" disabled></label><div><button class="btn primary" type="submit">Save changes</button></div></form></div>' +
      '<div class="card"><h2 class="card-h">Change password</h2><form class="form" id="pw">' +
      '<label>New password<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>' +
      '<label>Confirm new password<input type="password" name="pw2" required autocomplete="new-password"></label>' +
      '<p class="form-err" role="alert" hidden></p><div><button class="btn" type="submit">Update password</button></div></form></div></section>';
    const pf = $("#pf", el);
    pf.onsubmit = guard(async (e) => {
      e.preventDefault();
      const patch = { full_name: pf.full_name.value.trim(), phone: pf.phone.value.trim() };
      if (!patch.full_name) return toast("Enter your name.", "err");
      await busy($("button", pf), () => store.update("profiles", { id: me.id }, patch));
      Object.assign(me, patch); toast("Profile saved"); render();
    });
    const pw = $("#pw", el);
    pw.onsubmit = async (e) => {
      e.preventDefault();
      const err = $(".form-err", pw); err.hidden = true;
      if (pw.pw.value.length < 8) { err.textContent = "Use at least 8 characters."; err.hidden = false; return; }
      if (pw.pw.value !== pw.pw2.value) { err.textContent = "The passwords don't match."; err.hidden = false; return; }
      try { await busy($("button", pw), () => store.updatePassword(pw.pw.value)); pw.reset(); toast("Password updated"); }
      catch (ex) { err.textContent = ex.message; err.hidden = false; }
    };
  }

  // ================================================================== ADMIN
  const ADMIN_TABS = [
    ["qualified", "Qualified list"], ["members", "Members and scores"], ["certificates", "Certificates"], ["attendance", "Attendance"],
    ["sessions", "Sessions"], ["courses", "Courses"], ["library", "Library"], ["announcements", "Announcements"], ["settings", "Settings"],
  ];
  async function viewAdmin(el, tab) {
    tab = ADMIN_TABS.some((t) => t[0] === tab) ? tab : "qualified";
    const picker = '<label class="cohort-pick"><span>Cohort</span><select id="cohortSel">' + COHORTS.map((c) => '<option' + (c.name === COH.name ? " selected" : "") + ">" + esc(c.name) + (c.name === CFG.cohort ? " (current)" : "") + "</option>").join("") + "</select></label>";
    // The section draws into a box that isn't on the page yet; the whole Admin page appears once the
    // section has its content (see render()), so switching sections doesn't flash a loader.
    const box = document.createElement("div");
    box.id = "atab";
    let placed = false;
    const place = () => {
      if (placed) return; placed = true; watch.disconnect();
      el.innerHTML = pageHead("Admin", "Manage who can join, check certificates, record attendance and keep content up to date for " + esc(COH.name) + ".", picker) +
        '<nav class="tabs" aria-label="Admin sections">' + ADMIN_TABS.map(([k, l]) => '<a href="#/admin/' + k + '" class="' + (k === tab ? "on" : "") + '">' + l + "</a>").join("") + "</nav>";
      el.appendChild(box);
      $("#cohortSel", el).onchange = (e) => { remember("admin_cohort", e.target.value); render(); };
    };
    const watch = new MutationObserver(place);
    watch.observe(box, { childList: true });
    const reload = () => ADMIN[tab](box, reload);
    try { await ADMIN[tab](box, reload); } finally { place(); }
  }

  async function loadAll() {
    // Everything for the cohort picked in Admin.
    const [profiles, sessions, progress, attendance, aptitude, courses] = await Promise.all([
      store.select("profiles", {}), store.select("sessions", { cohort: COH.name }, { order: "no" }), store.select("course_progress", {}),
      store.select("attendance", {}), store.select("aptitude_scores", {}), store.select("courses", { cohort: COH.name }, { order: "sn" }),
    ]);
    const members = profiles.filter((p) => p.role !== "admin" && (p.cohort || CFG.cohort) === COH.name);
    const ids = new Set(members.map((p) => p.id)), sIds = new Set(sessions.map((s) => s.id)), cIds = new Set(courses.map((c) => c.id));
    return { profiles, sessions, courses, members, progress: progress.filter((p) => ids.has(p.user_id) && cIds.has(p.course_id)),
      attendance: attendance.filter((a) => sIds.has(a.session_id)), aptitude: aptitude.filter((a) => ids.has(a.user_id)) };
  }

  const ADMIN = {
    async qualified(box, reload) {
      const [all, profiles] = await Promise.all([store.select("allowlist", {}, { order: "email" }), store.select("profiles", {})]);
      const list = all.filter((a) => (a.cohort || CFG.cohort) === COH.name);
      const reg = new Set(profiles.map((p) => p.email));
      const regCount = list.filter((a) => reg.has(a.email)).length;
      box.innerHTML =
        '<section class="stats"><div class="stat-card"><b>' + list.length + '</b><span>on the qualified list</span></div><div class="stat-card"><b>' + regCount +
        '</b><span>have created accounts</span></div><div class="stat-card"><b>' + (list.length - regCount) + "</b><span>haven't signed up yet</span></div></section>" +
        '<section class="card"><div class="card-head"><h3>Add people who passed screening for ' + esc(COH.name) + '</h3></div>' +
        '<p class="muted small">Only emails on this list can create an account. Paste one person per line as <code>email, full name</code>, straight from your screening spreadsheet, or upload a CSV file.</p>' +
        '<form class="form" id="af"><textarea name="txt" rows="6" placeholder="ama.mensah@gmail.com, Ama Mensah&#10;kofi.adjei@yahoo.com, Kofi Adjei"></textarea>' +
        '<div class="row wrap"><label class="btn">' + icon("upload") + ' Upload CSV<input type="file" accept=".csv,.txt" id="csv" hidden></label>' +
        '<label class="inline">Add as <select name="role"><option value="member">Mentee</option><option value="admin">Admin</option></select></label>' +
        '<span class="grow"></span><button class="btn primary" type="submit">Add to list</button></div></form></section>' +
        '<section class="card"><div class="card-head"><h3>Qualified list</h3><label class="search sm">' + icon("search") + '<input type="search" id="fq" placeholder="Search" aria-label="Search qualified list"></label></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Account</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></section>';
      const f = $("#af", box);
      $("#csv", box).onchange = async (e) => { const file = e.target.files[0]; if (file) f.txt.value = (f.txt.value ? f.txt.value + "\n" : "") + (await file.text()); };
      f.onsubmit = guard(async (e) => {
        e.preventDefault();
        const people = parsePeople(f.txt.value);
        if (!people.length) return toast("No email addresses found.", "err");
        await busy($("button[type=submit]", f), () => store.upsert("allowlist", people.map((p) => ({ email: p.email, full_name: p.name || null, role: f.role.value, cohort: COH.name }))));
        toast(people.length + " " + (people.length === 1 ? "person" : "people") + " added to the qualified list"); reload();
      });
      const draw = (t) => {
        t = (t || "").toLowerCase();
        const rows = list.filter((a) => !t || (a.email + " " + (a.full_name || "")).toLowerCase().includes(t));
        $("#rows", box).innerHTML = rows.slice(0, 500).map((a) => "<tr><td>" + esc(a.email) + "</td><td>" + esc(a.full_name || "") + "</td><td>" + (a.role === "admin" ? "Admin" : "Mentee") + "</td><td>" +
          (reg.has(a.email) ? '<span class="pill green">Registered</span>' : '<span class="pill grey">Not yet</span>') + '</td><td class="actions"><button class="icon-btn" data-del="' + esc(a.email) + '" aria-label="Remove ' + esc(a.email) + '">' + icon("trash") + "</button></td></tr>").join("") ||
          '<tr><td colspan="5" class="empty">No one on the list yet.</td></tr>';
        $$("[data-del]", box).forEach((b) => (b.onclick = guard(async () => {
          if (!confirm("Remove " + b.dataset.del + " from the qualified list? They won't be able to create an account. An existing account isn't deleted.")) return;
          await store.remove("allowlist", { email: b.dataset.del }); toast("Removed"); reload();
        })));
      };
      $("#fq", box).oninput = (e) => draw(e.target.value);
      draw("");
    },

    async members(box, reload) {
      const ctx = await loadAll();
      const minsBy = new Map();
      ctx.attendance.forEach((a) => { if (a.minutes != null) minsBy.set(a.user_id, (minsBy.get(a.user_id) || 0) + Number(a.minutes)); });
      const rows = ctx.members.map((p) => ({ p, s: scoreFor(p.id, ctx), mins: minsBy.get(p.id) })).sort((a, b) => b.s.totalPts - a.s.totalPts);
      // Flag only people who can no longer reach the 10-session minimum.
      const sessionsLeft = ctx.sessions.filter((s) => s.date >= todayStr()).length;
      box.innerHTML =
        '<section class="card"><div class="card-head"><h3>Members and scores (' + rows.length + ')</h3><div class="row wrap">' +
        '<button class="btn" id="imp">Import aptitude scores</button><button class="btn primary" id="exp">' + icon("download") + " Export CSV</button></div></div>" +
        '<p class="muted small">Ranked by combined score: attendance (' + RULES.attendancePoints + ') + self-learning (' + RULES.coursePoints + ') + aptitude test (' + RULES.aptitudePoints + '). The top ' + RULES.interviewPlaces + ' are marked.</p>' +
        '<label class="search sm mb">' + icon("search") + '<input type="search" id="fq" placeholder="Search members" aria-label="Search members"></label>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Attendance</th><th>Time in sessions</th><th>Courses</th><th>Aptitude</th><th>Total</th></tr></thead><tbody id="rows"></tbody></table></div></section>';
      const draw = (t) => {
        t = (t || "").toLowerCase();
        $("#rows", box).innerHTML = rows.map((r, i) => ({ ...r, rank: i + 1 })).filter((r) => !t || (r.p.email + " " + (r.p.full_name || "")).toLowerCase().includes(t))
          .map((r) => '<tr class="' + (r.rank <= RULES.interviewPlaces && r.s.totalPts > 0 ? "top" : "") + '"><td>' + r.rank + "</td><td>" + esc(r.p.full_name) + "</td><td>" + esc(r.p.email) + "</td><td>" + r.s.attended + "/" + r.s.sessionsTotal +
            (r.s.attended + sessionsLeft >= RULES.minSessions ? "" : ' <span class="note-inline">(can\'t reach ' + RULES.minSessions + ')</span>') + "</td><td>" + (r.mins == null ? "–" : fmtMin(r.mins)) + "</td><td>" + r.s.verified + "/" + r.s.coursesTotal + "</td><td>" + (r.s.aptitudeRaw == null ? "–" : r.s.aptitudeRaw + "%") + "</td><td><b>" + r.s.totalPts + "</b></td></tr>").join("") ||
          '<tr><td colspan="8" class="empty">No members have registered yet.</td></tr>';
      };
      $("#fq", box).oninput = (e) => draw(e.target.value);
      draw("");
      $("#exp", box).onclick = () => downloadCsv("scg-" + slug(COH.name) + "-scores.csv",
        [["Rank", "Name", "Email", "Phone", "Sessions attended", "Minutes in sessions (Zoom)", "Attendance pts (" + RULES.attendancePoints + ")", "Courses verified", "Self-learning pts (" + RULES.coursePoints + ")", "Aptitude %", "Aptitude pts (" + RULES.aptitudePoints + ")", "Total (" + MAX_POINTS + ")"]]
          .concat(rows.map((r, i) => [i + 1, r.p.full_name, r.p.email, r.p.phone, r.s.attended, r.mins == null ? "" : r.mins, r.s.attendancePts, r.s.verified, r.s.learningPts, r.s.aptitudeRaw == null ? "" : r.s.aptitudeRaw, r.s.aptitudePts == null ? "" : r.s.aptitudePts, r.s.totalPts])));
      $("#imp", box).onclick = () => {
        const m = openModal("Import aptitude test scores", '<form class="form" id="mf"><p class="muted small">Paste one line per candidate as <code>email, score</code>, where the score is a percentage from 0 to 100. It is worth ' + RULES.aptitudePoints + ' of the ' + MAX_POINTS + ' points.</p>' +
          '<textarea name="txt" rows="8" placeholder="ama.mensah@gmail.com, 78&#10;kofi.adjei@yahoo.com, 64.5"></textarea><p class="form-err" role="alert" hidden></p>' +
          '<div class="row-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" type="submit">Import scores</button></div></form>');
        const f = $("#mf", m.el);
        f.onsubmit = async (e) => {
          e.preventDefault();
          const err = $(".form-err", f); err.hidden = true;
          const byEmail = Object.fromEntries(ctx.profiles.map((p) => [p.email, p.id]));
          const parsed = parsePeople(f.txt.value);
          const good = parsed.filter((x) => byEmail[x.email] && x.number != null && x.number >= 0 && x.number <= 100);
          const unknown = parsed.filter((x) => !byEmail[x.email]).map((x) => x.email);
          if (!good.length) { err.textContent = "No valid lines found. Each line needs a registered member's email and a score from 0 to 100."; err.hidden = false; return; }
          try {
            await busy($("button[type=submit]", f), () => store.upsert("aptitude_scores", good.map((x) => ({ user_id: byEmail[x.email], score: x.number }))));
            m.close(); toast(good.length + " scores imported" + (unknown.length ? ". " + unknown.length + " emails had no account and were skipped." : "")); reload();
          } catch (ex) { err.textContent = ex.message; err.hidden = false; }
        };
      };
    },

    async certificates(box, reload, filter) {
      filter = filter || "submitted";
      const st = box._cert || (box._cert = { q: "", c: "" }); // search and course stay while switching tabs
      const ctx = await loadAll();
      const pById = Object.fromEntries(ctx.profiles.map((p) => [p.id, p]));
      const cById = Object.fromEntries(ctx.courses.map((c) => [c.id, c]));
      const count = (s) => ctx.progress.filter((p) => p.status === s).length;
      const list = ctx.progress.filter((p) => p.status === filter).sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)));
      box.innerHTML =
        '<section class="card"><div class="card-head"><h3>iCompetent certificates</h3><div class="chips">' +
        [["submitted", "Waiting"], ["verified", "Verified"], ["rejected", "Rejected"]].map(([k, l]) => '<button class="chip ' + (k === filter ? "on" : "") + '" data-f="' + k + '" aria-pressed="' + (k === filter) + '">' + l + " (" + count(k) + ")</button>").join("") + "</div></div>" +
        '<div class="tools-row"><label class="search sm">' + icon("search") + '<input type="search" id="fq" placeholder="Search by member or course" aria-label="Search certificates" value="' + esc(st.q) + '"></label>' +
        '<select id="fc" aria-label="Course"><option value="">All courses</option>' + ctx.courses.map((c) => '<option value="' + esc(c.id) + '"' + (c.id === st.c ? " selected" : "") + ">" + esc(c.title) + "</option>").join("") + "</select></div>" +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Member</th><th>Course</th><th>' + (filter === "submitted" ? "Uploaded" : "Checked") + '</th><th>Certificate</th><th><span class="sr">Actions</span></th></tr></thead><tbody id="rows"></tbody></table></div></section>';
      const rows = $("#rows", box);
      const draw = () => {
        const t = st.q.trim().toLowerCase();
        const shown = list.filter((p) => {
          const u = pById[p.user_id] || {}, c = cById[p.course_id] || {};
          return (!st.c || p.course_id === st.c) && (!t || (u.full_name + " " + u.email + " " + c.title).toLowerCase().includes(t));
        });
        rows.innerHTML = shown.map((p) => {
          const u = pById[p.user_id] || {}, c = cById[p.course_id] || {}, key = esc(p.user_id + "|" + p.course_id);
          return '<tr><td><b class="who">' + esc(u.full_name) + '</b><span class="muted small">' + esc(u.email) + "</span></td><td>" + esc(c.title) + "</td><td>" + esc(fmtStamp(p.updated_at)) + "</td><td>" +
            (p.certificate_path ? '<button class="linkish" data-view="' + esc(p.certificate_path) + '">View</button>' : '<span class="muted small">None</span>') + '</td><td class="actions">' +
            (filter !== "verified" ? '<button class="btn sm ok" data-ok="' + key + '">Verify</button>' : "") +
            (filter !== "rejected" ? '<button class="btn sm danger" data-no="' + key + '">Reject</button>' : "") + "</td></tr>";
        }).join("") || '<tr><td colspan="5" class="empty">' + (list.length ? "Nothing matches. Try another search or course." : "Nothing here.") + "</td></tr>";
      };
      draw();
      $$("[data-f]", box).forEach((b) => (b.onclick = () => ADMIN.certificates(box, reload, b.dataset.f)));
      $("#fq", box).oninput = (e) => { st.q = e.target.value; draw(); };
      $("#fc", box).onchange = (e) => { st.c = e.target.value; draw(); };
      const set = async (key, status, note) => {
        const [user_id, course_id] = key.split("|");
        await store.update("course_progress", { user_id, course_id }, { status, note: note || "", updated_at: new Date().toISOString() });
      };
      const reject = (key) => {
        const [uid, cid] = key.split("|");
        const u = pById[uid] || {}, c = cById[cid] || {};
        const first = String(u.full_name || "The mentee").split(" ")[0];
        const m = openModal("Reject this certificate?",
          '<form class="form" id="rf"><label>Reason<textarea name="note" rows="3" required placeholder="For example: the name on the certificate doesn\'t match the account, or the course isn\'t finished yet."></textarea>' +
          "<small>" + esc(first) + " will see this and can upload a new certificate.</small></label>" +
          '<div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn danger" type="submit">Reject certificate</button></div></form>',
          { sub: esc(u.full_name || u.email || "") + " · " + esc(c.title || "") });
        $("#rf", m.el).onsubmit = guard(async (e) => {
          e.preventDefault();
          const note = e.target.note.value.trim();
          if (!note) return;
          await busy($("button[type=submit]", e.target), () => set(key, "rejected", note));
          m.close(); toast("Certificate rejected. " + first + " can upload a new one."); ADMIN.certificates(box, reload, filter);
        });
      };
      rows.onclick = guard(async (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.view) return openUrl(await store.fileUrl("certificates", b.dataset.view));
        if (b.dataset.no) return reject(b.dataset.no);
        if (b.dataset.ok) { await busy(b, () => set(b.dataset.ok, "verified")); toast("Verified. Points added."); ADMIN.certificates(box, reload, filter); }
      });
    },

    async attendance(box, reload, sid) {
      const ctx = await loadAll();
      const today = todayStr();
      sid = sid || (ctx.sessions.filter((s) => s.date <= today).pop() || ctx.sessions[0] || {}).id;
      const session = ctx.sessions.find((s) => s.id === sid) || {};
      const rowsHere = ctx.attendance.filter((a) => a.session_id === sid);
      const byUser = new Map(rowsHere.map((a) => [a.user_id, a]));
      const present = new Set(rowsHere.filter(isPresent).map((a) => a.user_id));
      const members = ctx.members.slice().sort((a, b) => String(a.full_name).localeCompare(String(b.full_name)));
      const settings = await store.select("settings", {});
      const threshold = Number((settings.find((s) => s.key === "attendance_threshold") || {}).value) || 75;
      const timeTag = (a) => (a && a.minutes != null ? '<span class="mins' + (isPresent(a) ? "" : " short") + '">' + fmtMin(a.minutes) + "</span>" : '<span class="mins">–</span>');
      box.innerHTML =
        '<section class="card"><div class="card-head"><h3>Attendance</h3><select id="sid" aria-label="Session">' +
        ctx.sessions.map((s) => '<option value="' + esc(s.id) + '"' + (s.id === sid ? " selected" : "") + ">Session " + s.no + " · " + esc(fmtDay(s.date)) + "</option>").join("") + "</select></div>" +
        '<div class="imp-head"><b>Import the Zoom report</b><p class="muted small">Adds everyone\'s time in the session. People who stayed at least ' + threshold + "% of the session (" +
        Math.round(((session.duration_min || 120) * threshold) / 100) + " of " + (session.duration_min || 120) + " min) get attendance credit.</p></div>" +
        '<label class="drop" id="zdrop">' + icon("upload") + '<span class="drop-line">Drag the Zoom report here or <b>choose a file</b></span>' +
        '<small>CSV file from Zoom: Reports, then Usage, then Participants</small><input type="file" accept=".csv,text/csv" id="zoom" class="sr"></label>' +
        '<details class="fold-sm"><summary>Or paste emails instead</summary><form class="form" id="pf"><textarea name="txt" rows="4" placeholder="Paste emails, one per line" aria-label="Emails"></textarea><div class="row-end"><button class="btn" type="submit">Tick pasted emails</button></div></form></details></section>' +
        '<section class="card"><div class="card-head"><h3><span id="cnt">' + present.size + "</span> of " + members.length + ' present</h3><div class="row wrap"><label class="search sm">' + icon("search") +
        '<input type="search" id="fq" placeholder="Search" aria-label="Search members"></label><button class="btn" id="save">Save ticks</button></div></div>' +
        '<div class="checklist" id="cl">' + (members.map((p) => '<label class="ck" data-s="' + esc((p.full_name + " " + p.email).toLowerCase()) + '"><input type="checkbox" value="' + esc(p.id) + '"' + (present.has(p.id) ? " checked" : "") +
          "><span><b>" + esc(p.full_name) + "</b><small>" + esc(p.email) + "</small></span>" + timeTag(byUser.get(p.id)) + "</label>").join("") || '<p class="empty">No members have registered yet.</p>') + "</div></section>";
      $("#sid", box).onchange = (e) => ADMIN.attendance(box, reload, e.target.value);
      const importZoom = guard(async (file) => {
        if (!file) return;
        if (!/\.csv$/i.test(file.name)) return toast("Choose the CSV file from Zoom (Reports, then Usage, then Participants).", "err");
        const report = parseZoomReport(await file.text());
        const res = matchZoom(report, members);
        const m = openModal("Zoom report for session " + session.no,
          '<form class="form" id="zf"><label>Session length (minutes)<input type="number" name="len" min="1" max="600" value="' + (report.meetingMinutes || session.duration_min || 120) + '">' +
          "<small>" + (report.meetingMinutes ? "Taken from the Zoom report" + (report.topic ? " (" + esc(report.topic) + ")" : "") + "." : "Not in the report, so this uses the session length from the Sessions tab.") + "</small></label>" +
          '<div id="zsum"></div><div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Save attendance</button></div></form>',
          { sub: esc(file.name) });
        const f = $("#zf", m.el);
        const summary = () => {
          const need = Math.round(((Number(f.len.value) || 120) * threshold) / 100);
          const ok = res.people.filter((x) => x.minutes >= need), short = res.people.filter((x) => x.minutes < need);
          $("#zsum", m.el).innerHTML =
            '<ul class="zsum"><li><b>' + ok.length + "</b> stayed " + need + " min or more and get credit</li>" +
            "<li><b>" + short.length + "</b> left early and won't get credit" + (short.length ? '<span class="muted small"> · ' + short.slice(0, 6).map((x) => esc(x.p.full_name) + " " + fmtMin(x.minutes)).join(", ") + (short.length > 6 ? "…" : "") + "</span>" : "") + "</li>" +
            "<li><b>" + res.unmatched.length + "</b> in the report couldn't be matched to a member" + (res.unmatched.length ? '<span class="muted small"> · ' + res.unmatched.slice(0, 6).map(([k]) => esc(k)).join(", ") + (res.unmatched.length > 6 ? "…" : "") + "</span>" : "") + "</li></ul>";
          return need;
        };
        summary();
        f.len.oninput = summary;
        f.onsubmit = guard(async (ev) => {
          ev.preventDefault();
          const len = Number(f.len.value) || 120;
          const need = summary();
          await busy($("button[type=submit]", f), async () => {
            if (len !== session.duration_min) await store.update("sessions", { id: sid }, { duration_min: len });
            if (res.people.length) await store.upsert("attendance", res.people.map((x) => ({ session_id: sid, user_id: x.p.id, minutes: x.minutes, present: x.minutes >= need })));
          });
          m.close(); toast("Zoom attendance saved for session " + session.no); ADMIN.attendance(box, reload, sid);
        });
      });
      $("#zoom", box).onchange = (e) => { const file = e.target.files[0]; e.target.value = ""; importZoom(file); };
      const dz = $("#zdrop", box);
      dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); };
      dz.ondragleave = () => dz.classList.remove("over");
      dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("over"); importZoom(e.dataTransfer.files[0]); };
      const cl = $("#cl", box), cnt = $("#cnt", box);
      cl.onchange = () => (cnt.textContent = $$("input:checked", cl).length);
      $("#fq", box).oninput = (e) => { const t = e.target.value.toLowerCase(); $$(".ck", cl).forEach((l) => (l.hidden = t && !l.dataset.s.includes(t))); };
      $("#pf", box).onsubmit = (e) => {
        e.preventDefault();
        const byEmail = Object.fromEntries(members.map((p) => [p.email, p.id]));
        const emails = parsePeople(e.target.txt.value).map((x) => x.email);
        let n = 0;
        emails.forEach((em) => { const id = byEmail[em]; const cb = id && $('input[value="' + id + '"]', cl); if (cb && !cb.checked) { cb.checked = true; n++; } });
        cnt.textContent = $$("input:checked", cl).length;
        toast(n + " ticked. " + (emails.length - n > 0 ? (emails.length - n) + " were already ticked or have no account. " : "") + "Select Save ticks to keep the changes.");
      };
      $("#save", box).onclick = guard(async function () {
        const now = new Set($$("input:checked", cl).map((c) => c.value));
        const add = [...now].filter((id) => !present.has(id)), del = [...present].filter((id) => !now.has(id));
        await busy(this, async () => {
          if (add.length) await store.upsert("attendance", add.map((user_id) => ({ session_id: sid, user_id, present: true })));
          for (const user_id of del) {
            // Keep the Zoom minutes if there are any; just remove the credit.
            if ((byUser.get(user_id) || {}).minutes != null) await store.update("attendance", { session_id: sid, user_id }, { present: false });
            else await store.remove("attendance", { session_id: sid, user_id });
          }
        });
        toast("Attendance saved for session " + (ctx.sessions.find((s) => s.id === sid) || {}).no);
        ADMIN.attendance(box, reload, sid);
      });
    },

    async sessions(box, reload) {
      const [sessions, settings] = await Promise.all([store.select("sessions", { cohort: COH.name }, { order: "no" }), store.select("settings", {})]);
      const val = (k) => (settings.find((s) => s.key === k + ":" + COH.name) || settings.find((s) => s.key === k) || {}).value || "";
      box.innerHTML =
        '<section class="card"><div class="card-head"><h3>Add a session to ' + esc(COH.name) + '</h3></div><form class="form" id="nsf"><label>Title<input name="title" required placeholder="For example: Risk Management Fundamentals"></label><div class="grid3">' +
        '<label>Date<input type="date" name="date" required></label><label>Start time (Ghana time, GMT)<input type="time" name="start_time"></label>' +
        '<label>Length (minutes)<input type="number" name="duration_min" min="1" max="600" value="120"></label></div>' +
        '<div class="row-end"><button class="btn primary" type="submit">Add session ' + (sessions.reduce((m, s) => Math.max(m, s.no), 0) + 1) + "</button></div></form></section>" +
        '<section class="card"><div class="card-head"><div><h3>Aptitude test</h3><p class="muted small">Paste the test link here. From the opening date, mentees see it on Home and on Final assessment until it closes.</p></div></div>' +
        '<form class="form" id="atf"><label>Test link<input name="link" placeholder="Paste the link to the test" value="' + esc(val("aptitude_link")) + '"></label><div class="grid3">' +
        '<label>Opens<input type="date" name="opens" value="' + esc(val("aptitude_opens")) + '"></label>' +
        '<label>Closes<input type="date" name="closes" value="' + esc(val("aptitude_closes")) + '"></label>' +
        '<label>Closing time (Ghana time, GMT)<input type="time" name="time" value="' + esc(val("aptitude_time") || "23:59") + '"></label></div>' +
        '<div class="row-end"><button class="btn primary" type="submit">Save test link</button></div></form></section>' +
        '<section class="card"><div class="card-head"><div><h3>Sessions in ' + esc(COH.name) + " (" + sessions.length + ")</h3>" +
        (sessions.length ? '<p class="muted small">Add the joining link before each session, then the recording and slides afterwards. Members see them straight away.</p>' : "") + "</div></div>" +
        (sessions.length ? "" : '<p class="empty">No sessions yet. Add the first one above, in date order.</p>') +
        sessions.map((s) => '<form class="sess-edit" data-id="' + esc(s.id) + '"><div class="se-head"><b>Session ' + s.no + '</b><span class="muted small">' + esc(fmtDay(s.date)) + "</span></div>" +
          '<label>Title<input name="title" value="' + esc(s.title) + '"></label><div class="grid4">' +
          '<label>Date<input type="date" name="date" value="' + esc(s.date) + '"></label>' +
          '<label>Start time (Ghana time, GMT)<input type="time" name="start_time" value="' + esc(s.start_time || "") + '"></label>' +
          '<label>Length (minutes)<input type="number" name="duration_min" min="1" max="600" value="' + esc(s.duration_min || 120) + '"></label>' +
          '<label>Joining link<input name="join_url" placeholder="https://zoom.us/j/…" value="' + esc(s.join_url || "") + '"></label>' +
          '<label>Recording link<input name="recording_url" placeholder="https://youtu.be/…" value="' + esc(s.recording_url || "") + '"></label>' +
          '<label>Slides link<input name="slides_url" placeholder="https://drive.google.com/…" value="' + esc(s.slides_url || "") + '"></label></div>' +
          '<div class="row-end"><button type="button" class="btn sm danger" data-rm="' + esc(s.id) + '">Remove</button><button class="btn sm" type="submit">Save session ' + s.no + "</button></div></form>").join("") + "</section>";
      const nf = $("#nsf", box);
      nf.onsubmit = guard(async (e) => {
        e.preventDefault();
        if (!nf.title.value.trim() || !nf.date.value) return toast("Add a title and a date.", "err");
        const no = sessions.reduce((m, s) => Math.max(m, s.no), 0) + 1;
        const month = parseDay(nf.date.value).toLocaleDateString("en-GB", { month: "long" });
        await busy($("button[type=submit]", nf), () => store.insert("sessions", { id: slug(COH.name) + "-s" + String(no).padStart(2, "0"), no, date: nf.date.value, month, title: nf.title.value.trim(),
          start_time: nf.start_time.value, duration_min: Number(nf.duration_min.value) || 120, join_url: "", recording_url: "", slides_url: "", cohort: COH.name }));
        toast("Session " + no + " added"); reload();
      });
      const af = $("#atf", box);
      af.onsubmit = guard(async (e) => {
        e.preventDefault();
        const link = af.link.value.trim(), opens = af.opens.value, closes = af.closes.value, time = af.time.value || "23:59";
        if (link && !safeUrl(link)) throw new Error("That test link doesn't look like a web address.");
        if (opens && closes && closes < opens) throw new Error("The closing date is before the opening date.");
        await busy($("button[type=submit]", af), () => store.upsert("settings", [["aptitude_link", link], ["aptitude_opens", opens], ["aptitude_closes", closes], ["aptitude_time", time]].map(([k, v]) => ({ key: k + ":" + COH.name, value: v }))));
        toast(link ? "Aptitude test saved" : "Saved. Mentees won't see a test link until you add one.");
      });
      $$("[data-rm]", box).forEach((b) => (b.onclick = guard(async () => {
        const s = sessions.find((x) => x.id === b.dataset.rm);
        if ((await store.select("attendance", { session_id: s.id })).length) return toast("Session " + s.no + " already has attendance, so it can't be removed.", "err");
        if (!confirm("Remove session " + s.no + ' ("' + s.title + '")? Mentees will no longer see it.')) return;
        await store.remove("sessions", { id: s.id }); toast("Removed"); reload();
      })));
      $$(".sess-edit", box).forEach((f) => (f.onsubmit = guard(async (e) => {
        e.preventDefault();
        const patch = { title: f.title.value.trim(), date: f.date.value, start_time: f.start_time.value, duration_min: Number(f.duration_min.value) || 120, join_url: f.join_url.value.trim(), recording_url: f.recording_url.value.trim(), slides_url: f.slides_url.value.trim() };
        for (const k of ["join_url", "recording_url", "slides_url"]) if (patch[k] && !safeUrl(patch[k])) throw new Error("That " + k.replace("_url", "") + " link doesn't look like a web address.");
        await busy($("button[type=submit]", f), () => store.update("sessions", { id: f.dataset.id }, patch));
        toast("Session saved");
      })));
    },

    // The self-paced (iCompetent) courses for this cohort: a list, with a window to add or edit one.
    async courses(box, reload) {
      const [courses, all] = await Promise.all([store.select("courses", { cohort: COH.name }, { order: "sn" }), store.select("courses", {}, { order: "sn" })]);
      const others = COHORTS.map((c) => c.name).filter((n) => n !== COH.name && all.some((x) => x.cohort === n));
      const nextSn = () => courses.reduce((m, c) => Math.max(m, c.sn), 0) + 1;
      box.innerHTML =
        '<section class="card"><div class="card-head"><div><h3>Courses in ' + esc(COH.name) + '</h3><p class="muted small">The free self-paced courses mentees take on iCompetent. ' +
        (courses.length ? "Each verified course is worth " + perCourse(courses.length) + " points." : "The " + RULES.coursePoints + " course points are shared equally between them.") + "</p></div>" +
        '<div class="row wrap">' + (others.length ? '<button class="btn" id="cp">Copy from another cohort</button>' : "") + '<button class="btn primary" id="add">Add a course</button></div></div>' +
        (courses.length ? '<ol class="a-list">' + courses.map((c) => '<li><span class="a-no">' + c.sn + '</span><div class="a-main"><b>' + esc(c.title) + "</b><small>" + (safeUrl(c.url) ? "iCompetent link added" : "No link yet") + "</small></div>" +
          '<button class="btn sm" data-edit="' + esc(c.id) + '" aria-label="Edit ' + esc(c.title) + '">Edit</button></li>').join("") + "</ol>"
          : '<p class="empty">No courses yet. Add the first one' + (others.length ? " or copy them from another cohort" : "") + ".</p>") + "</section>";
      const edit = (c) => {
        const isNew = !c; c = c || {};
        const m = openModal(isNew ? "Add a course" : "Edit course",
          '<form class="form" id="cf"><label>Course name<input name="title" required value="' + esc(c.title || "") + '"></label>' +
          '<label>iCompetent link<input name="url" placeholder="https://icompetent.com/courses/online/…" value="' + esc(c.url || "") + '"></label>' +
          '<label>Length<input name="duration" placeholder="For example: 3h 55m" value="' + esc(c.duration || "") + '"><small>Mentees see the change straight away.</small></label>' +
          '<p class="form-err" role="alert" hidden></p><div class="m-actions">' + (isNew ? "" : '<button type="button" class="linkish danger" id="rm">Remove course</button>') +
          '<span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">' + (isNew ? "Add course" : "Save course") + "</button></div></form>",
          { sub: "Course " + (isNew ? nextSn() : c.sn) + " in " + esc(COH.name) });
        const f = $("#cf", m.el), err = $(".form-err", f);
        const fail = (msg) => { err.textContent = msg; err.hidden = false; };
        f.onsubmit = async (e) => {
          e.preventDefault(); err.hidden = true;
          const v = { title: f.title.value.trim(), url: f.url.value.trim(), duration: f.duration.value.trim() };
          if (!v.title) return fail("Add the course name.");
          if (v.url && !safeUrl(v.url)) return fail("That link doesn't look like a web address.");
          try {
            await busy($("button[type=submit]", f), () => isNew ? store.insert("courses", { id: slug(COH.name) + "-c" + nextSn(), sn: nextSn(), ...v, points: 0, cohort: COH.name }) : store.update("courses", { id: c.id }, v));
            m.close(); toast(isNew ? "Course added" : "Course saved"); reload();
          } catch (ex) { fail(ex.message); }
        };
        const rm = $("#rm", f);
        if (rm) rm.onclick = guard(async () => {
          if ((await store.select("course_progress", { course_id: c.id })).length) return fail("Mentees have already started this course, so it can't be removed.");
          if (!confirm('Remove "' + c.title + '"? Mentees will no longer see it.')) return;
          await store.remove("courses", { id: c.id }); m.close(); toast("Course removed"); reload();
        });
      };
      $("#add", box).onclick = () => edit(null);
      $$("[data-edit]", box).forEach((b) => (b.onclick = () => edit(courses.find((x) => x.id === b.dataset.edit))));
      const cp = $("#cp", box);
      if (cp) cp.onclick = () => {
        const m = openModal("Copy courses from another cohort",
          '<form class="form" id="cpf"><label>Copy from<select name="from">' + others.map((n) => "<option>" + esc(n) + "</option>").join("") + "</select>" +
          "<small>Courses already in " + esc(COH.name) + " are skipped. Nothing changes in the other cohort.</small></label>" +
          '<div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Copy courses</button></div></form>',
          { sub: "Into " + esc(COH.name) });
        $("#cpf", m.el).onsubmit = guard(async (e) => {
          e.preventDefault();
          const have = new Set(courses.map((c) => String(c.title).toLowerCase()));
          let sn = nextSn() - 1;
          const rows = all.filter((x) => x.cohort === e.target.from.value && !have.has(String(x.title).toLowerCase()))
            .map((x) => { sn++; return { id: slug(COH.name) + "-c" + sn, sn, title: x.title, duration: x.duration || "", url: x.url || "", points: 0, cohort: COH.name }; });
          if (!rows.length) { m.close(); return toast("Those courses are already in " + COH.name + "."); }
          await busy($("button[type=submit]", e.target), () => store.insert("courses", rows));
          m.close(); toast(rows.length + (rows.length === 1 ? " course" : " courses") + " copied"); reload();
        });
      };
    },

    // Handbooks, templates and other materials. Session recordings and slides come from the Sessions tab.
    async library(box, reload) {
      const [allItems, sessions] = await Promise.all([store.select("library_items", {}, { order: "created_at", asc: false }), store.select("sessions", { cohort: COH.name }, { order: "no" })]);
      const items = allItems.filter(mine).reverse(); // oldest first, so the numbers stay put
      const sById = Object.fromEntries(sessions.map((s) => [s.id, s]));
      const others = COHORTS.map((c) => c.name).filter((n) => n !== COH.name && allItems.some((x) => x.cohort === n));
      const ext = (s) => ((String(s || "").split("?")[0].match(/\.(\w+)$/) || [])[1] || "").toLowerCase();
      const typeLabel = (i) => {
        const e = ext(i.file_path || i.url);
        if (/^docx?$/.test(e)) return "Word document";
        if (/^xlsx?$/.test(e)) return "Spreadsheet";
        if (/^pptx?$/.test(e)) return "Slides";
        if (e === "pdf") return "PDF";
        if (/^(png|jpe?g)$/.test(e)) return "Image";
        return i.kind === "video" ? "Video" : KIND_LABEL[i.kind] || "Link";
      };
      const kindFor = (name, url) => {
        const e = ext(name || url);
        if (/^pptx?$/.test(e)) return "slides";
        if (e === "pdf") return "pdf";
        if (/^(docx?|xlsx?|png|jpe?g)$/.test(e)) return "doc";
        if (url && /youtu\.?be|vimeo\.com/i.test(url)) return "video";
        return url ? "link" : "pdf";
      };
      const fileName = (p) => String(p).split("/").pop().replace(/^\d+-/, "");
      // Copies share the stored file, so only delete it when nothing else uses it.
      const dropFile = async (i) => { if (i.file_path && !allItems.some((x) => x.id !== i.id && x.file_path === i.file_path)) await store.removeFile("library", i.file_path); };
      box.innerHTML =
        '<section class="card"><div class="card-head"><div><h3>Library for ' + esc(COH.name) + '</h3><p class="muted small">Handbooks, templates and other materials. Session recordings and slides come from the Sessions tab and appear in the Library on their own.</p></div>' +
        '<div class="row wrap">' + (others.length ? '<button class="btn" id="cp">Copy from another cohort</button>' : "") + '<button class="btn primary" id="add">Add material</button></div></div>' +
        (items.length ? '<ol class="a-list">' + items.map((i, n) => {
          const s = sById[i.session_id];
          return '<li><span class="a-no">' + (n + 1) + '</span><div class="a-main"><b>' + esc(i.title) + "</b><small>" + typeLabel(i) + " · " + (s ? "Session " + s.no : "Programme documents") + (i.cohort ? "" : " · Every cohort") + "</small></div>" +
            '<button class="btn sm" data-edit="' + esc(i.id) + '" aria-label="Edit ' + esc(i.title) + '">Edit</button></li>';
        }).join("") + "</ol>" : '<p class="empty">The library is empty. Add the handbook and other programme documents.</p>') + "</section>";
      const edit = (i) => {
        const isNew = !i; i = i || {};
        let file = null;
        const m = openModal(isNew ? "Add material" : "Edit material",
          '<form class="form" id="lf"><label>Title<input name="title" required placeholder="For example: Incident report template" value="' + esc(i.title || "") + '"></label>' +
          '<div class="fld"><span class="fld-l" id="fol">File or link</span><div class="file-or-link"><label class="btn">Upload a file<input type="file" name="file" class="sr" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg"></label>' +
          '<input name="url" aria-labelledby="fol" placeholder="Or paste a link" value="' + esc(i.url || "") + '"></div><small id="fname">' + (i.file_path ? "Current file: " + esc(fileName(i.file_path)) : "") + "</small></div>" +
          '<label>Session (optional)<select name="session_id"><option value="">None: show it under Programme documents</option>' +
          sessions.map((s) => '<option value="' + esc(s.id) + '"' + (s.id === i.session_id ? " selected" : "") + ">Session " + s.no + ": " + esc(s.title.length > 46 ? s.title.slice(0, 44) + "…" : s.title) + "</option>").join("") + "</select>" +
          "<small>Mentees see it in their Library straight away." + (!isNew && !i.cohort ? " Every cohort sees this one." : "") + "</small></label>" +
          '<p class="form-err" role="alert" hidden></p><div class="m-actions">' + (isNew ? "" : '<button type="button" class="linkish danger" id="rm">Remove material</button>') +
          '<span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">' + (isNew ? "Add material" : "Save material") + "</button></div></form>",
          { sub: "Library for " + esc(COH.name) });
        const f = $("#lf", m.el), err = $(".form-err", f), fname = $("#fname", f);
        const fail = (msg) => { err.textContent = msg; err.hidden = false; };
        f.file.onchange = () => {
          file = f.file.files[0] || null;
          if (file) { f.url.value = ""; fname.textContent = "Chosen: " + file.name + " (" + Math.max(1, Math.round(file.size / 1024)) + " KB)"; }
        };
        f.url.oninput = () => { if (f.url.value.trim() && file) { file = null; f.file.value = ""; fname.textContent = ""; } };
        f.onsubmit = async (e) => {
          e.preventDefault(); err.hidden = true;
          const title = f.title.value.trim(), url = f.url.value.trim(), sid = f.session_id.value || null;
          const keepFile = !isNew && !!i.file_path && !file && !url;
          if (!title) return fail("Add a title.");
          if (!file && !url && !keepFile) return fail("Upload a file or paste a link.");
          if (!file && url && !safeUrl(url)) return fail("That link doesn't look like a web address.");
          try {
            await busy($("button[type=submit]", f), async () => {
              let file_path = keepFile ? i.file_path : null;
              if (file) file_path = await store.upload("library", Date.now() + "-" + file.name.replace(/[^\w.-]+/g, "_"), file);
              const row = { title, session_id: sid, url: file_path ? null : url, file_path, kind: file ? kindFor(file.name) : keepFile ? i.kind : kindFor("", url),
                category: sid ? "Session materials" : i.category && !/^session/i.test(i.category) ? i.category : "Programme documents" };
              if (isNew) await store.insert("library_items", { ...row, description: "", cohort: COH.name });
              else { await store.update("library_items", { id: i.id }, row); if (i.file_path && i.file_path !== file_path) await dropFile(i); }
            });
            m.close(); toast(isNew ? "Added to the library" : "Saved"); reload();
          } catch (ex) { fail(ex.message); }
        };
        const rm = $("#rm", f);
        if (rm) rm.onclick = guard(async () => {
          if (!confirm('Remove "' + i.title + '" from the library?' + (i.cohort ? "" : " Every cohort shares it, so no cohort will see it any more."))) return;
          await store.remove("library_items", { id: i.id }); await dropFile(i);
          m.close(); toast("Removed from the library"); reload();
        });
      };
      $("#add", box).onclick = () => edit(null);
      $$("[data-edit]", box).forEach((b) => (b.onclick = () => edit(items.find((x) => x.id === b.dataset.edit))));
      const cp = $("#cp", box);
      if (cp) cp.onclick = () => {
        const m = openModal("Copy from another cohort",
          '<form class="form" id="cpf"><label>Copy the library of<select name="from">' + others.map((n) => "<option>" + esc(n) + "</option>").join("") + "</select>" +
          "<small>Items with the same title are skipped. Copies aren't linked to a session; you can set one with Edit.</small></label>" +
          '<div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Copy materials</button></div></form>',
          { sub: "Into " + esc(COH.name) });
        $("#cpf", m.el).onsubmit = guard(async (e) => {
          e.preventDefault();
          const have = new Set(items.map((x) => String(x.title).toLowerCase()));
          const t0 = Date.now();
          const rows = allItems.filter((x) => x.cohort === e.target.from.value && !have.has(String(x.title).toLowerCase())).reverse() // oldest first, each a moment apart, so the order carries over
            .map((x, n) => ({ created_at: new Date(t0 + n).toISOString(), title: x.title, category: /^session/i.test(x.category || "") ? "Programme documents" : x.category || "Programme documents", description: x.description || "", kind: x.kind, url: x.url || null, file_path: x.file_path || null, session_id: null, cohort: COH.name }));
          if (!rows.length) { m.close(); return toast("Those materials are already in " + COH.name + "."); }
          await busy($("button[type=submit]", e.target), () => store.insert("library_items", rows));
          m.close(); toast(rows.length + (rows.length === 1 ? " item" : " items") + " copied"); reload();
        });
      };
    },

    async announcements(box, reload) {
      const list = (await store.select("announcements", {}, { order: "created_at", asc: false })).filter(mine);
      box.innerHTML =
        '<section class="card"><div class="card-head"><h3>Post an announcement</h3></div><form class="form" id="nf"><label>Title<input name="title" required></label>' +
        '<label>Message<textarea name="body" rows="4" required></textarea></label><div class="row-end"><button class="btn primary" type="submit">Post to ' + esc(COH.name) + '</button></div></form></section>' +
        '<section class="card"><div class="card-head"><h3>Posted</h3></div><ul class="ann">' +
        (list.map((a) => "<li><div><b>" + esc(a.title) + '</b><span class="row"><span class="muted small">' + esc(fmtStamp(a.created_at)) + '</span><button class="icon-btn" data-del="' + esc(a.id) + '" aria-label="Delete announcement">' + icon("trash") + "</button></span></div><p>" + esc(a.body) + "</p></li>").join("") ||
          '<li class="empty">Nothing posted yet.</li>') + "</ul></section>";
      const f = $("#nf", box);
      f.onsubmit = guard(async (e) => {
        e.preventDefault();
        if (!f.title.value.trim() || !f.body.value.trim()) return toast("Add a title and message.", "err");
        await busy($("button", f), () => store.insert("announcements", { title: f.title.value.trim(), body: f.body.value.trim(), cohort: COH.name }));
        toast("Announcement posted"); reload();
      });
      $$("[data-del]", box).forEach((b) => (b.onclick = guard(async () => {
        if (!confirm("Delete this announcement?")) return;
        await store.remove("announcements", { id: b.dataset.del }); reload();
      })));
    },

    async settings(box) {
      const settings = await store.select("settings", {});
      const val = (k) => (settings.find((s) => s.key === k) || {}).value || "";
      // The aptitude test link and dates are on the Sessions tab.
      box.innerHTML =
        '<section class="card"><div class="card-head"><h3>Live session attendance</h3></div><form class="form" id="tf">' +
        '<label>Minimum time to count as attended (% of the session)<input type="number" name="pct" min="1" max="100" value="' + esc(val("attendance_threshold") || 75) + '">' +
        "<small>Used when you import a Zoom report. For a 120-minute session, 75% means at least 90 minutes. Already-imported sessions keep their result until you import them again.</small></label>" +
        '<div class="row-end"><button class="btn primary" type="submit">Save</button></div></form></section>';
      const tf = $("#tf", box);
      tf.onsubmit = guard(async (e) => {
        e.preventDefault();
        const v = Math.round(Number(tf.pct.value));
        if (!(v >= 1 && v <= 100)) throw new Error("Enter a percentage from 1 to 100.");
        await busy($("button", tf), () => store.upsert("settings", { key: "attendance_threshold", value: String(v) }));
        toast("Saved");
      });
    },
  };

  // ================================================================== ROUTER
  const VIEWS = { home: viewHome, modules: viewModules, library: viewLibrary, top10: viewTop10, profile: viewProfile, admin: viewAdmin };
  // Old addresses from earlier versions and bookmarks.
  const ALIAS = { dashboard: "home", learning: "modules/self", sessions: "modules", assessment: "modules/final" };
  let renderSeq = 0;
  async function render() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [route, sub] = raw.split("/");
    if (!me) {
      if (route === "register") return renderRegister();
      if (route === "forgot") return renderForgot();
      if (route !== "login") return go("login");
      return renderLogin();
    }
    if (ALIAS[route]) return go(ALIAS[route]);
    if (!VIEWS[route]) return go("home");
    if (route === "admin" && me.role !== "admin") return go("home");
    // Show the mentee's own cohort; admins see the cohort they picked in Admin.
    if (me.role === "admin") { const pick = remember("admin_cohort"); useCohort(COHORTS.some((c) => c.name === pick) ? pick : CFG.cohort); }
    else useCohort(me.cohort || CFG.cohort);
    // The next page is drawn off-screen and swapped in as soon as it has content, so the current page
    // stays visible meanwhile (no flash of a loader on every tab change). Only if it takes longer than
    // SLOW_MS does the page outline appear. On the very first load the SCG logo screen stays instead.
    const seq = ++renderSeq;
    const booting = !!$(".boot", app);
    const view = document.createElement("div");
    let shown = false, slow = 0;
    const reveal = () => {
      if (shown || seq !== renderSeq) return;
      shown = true; clearTimeout(slow); watch.disconnect();
      shell(route).replaceChildren(view);
      window.scrollTo(0, 0);
    };
    const watch = new MutationObserver(reveal);
    watch.observe(view, { childList: true });
    if (!booting) slow = setTimeout(() => { if (!shown && seq === renderSeq) shell(route).replaceChildren(skeleton(route)); }, SLOW_MS);
    try { await VIEWS[route](view, sub); }
    catch (err) {
      console.error(err);
      if (seq === renderSeq) {
        view.innerHTML = '<div><h2>Something went wrong</h2><p class="muted">' + esc(err.message) + '</p><button class="btn" type="button" data-reload>Try again</button></div>';
        $("[data-reload]", view).onclick = () => location.reload();
      }
    }
    finally { reveal(); }
    if (booting && seq === renderSeq) prefetch();
  }
  const SLOW_MS = 450;

  // After the first page, quietly load what the other tabs need, so opening them is instant.
  function prefetch() {
    if (!store || store.mode !== "live") return;
    setTimeout(() => Promise.all([
      loadMine(),
      store.select("settings", {}),
      store.select("library_items", {}, { order: "created_at", asc: false }),
      store.select("announcements", {}, { order: "created_at", asc: false }),
    ]).catch(() => { /* the tab will load it when opened */ }), 400);
  }

  async function start() {
    try {
      store = await window.Store.init();
      me = await store.currentUser();
    } catch (err) {
      app.innerHTML = '<div class="fatal"><h2>The portal couldn\'t start</h2><p>' + esc(err.message) + "</p></div>";
      return;
    }
    // When a sign-in ends (it expired, or the password was changed elsewhere), go back to Sign in.
    store.onAuthChange((event) => {
      if (event === "SIGNED_OUT" && me) { me = null; toast("You've been signed out. Please sign in again.", "err"); go("login"); }
    });
    // Close the account menu when clicking elsewhere or pressing Escape.
    const closeMenu = () => { const m = $("#meMenu"); if (m && !m.hidden) { m.hidden = true; $("#meBtn").setAttribute("aria-expanded", "false"); } };
    document.addEventListener("click", (e) => { if (!e.target.closest(".me-menu")) closeMenu(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
    window.addEventListener("hashchange", render);
    render();
  }
  start();
})();
