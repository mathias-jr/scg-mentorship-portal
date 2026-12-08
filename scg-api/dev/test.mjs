// Checks the portal API end to end against the test server (node dev/server.mjs must be running,
// started from a fresh dev/data folder). Run:  node dev/test.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const API = "http://localhost:8787", ORIGIN = "http://localhost:8765";
let passed = 0, failed = 0;
const ok = (cond, what) => { if (cond) { passed++; console.log("  ok   " + what); } else { failed++; console.log("  FAIL " + what); } };

async function call(p, body, token, extra) {
  const res = await fetch(API + p, {
    method: (extra && extra.method) || "POST",
    headers: { Origin: (extra && extra.origin) || ORIGIN, "Content-Type": (extra && extra.type) || "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: extra && extra.raw ? extra.raw : JSON.stringify(body || {}),
  });
  let data = {}; try { data = await res.json(); } catch (e) { /* not JSON */ }
  return { status: res.status, ...data };
}
const db = (token, op, table, rest) => call("/db", { op, table, ...rest }, token);
function lastCode(email) {
  const text = fs.readFileSync(path.join(here, "data", "outbox.txt"), "utf8");
  const blocks = text.split("=== EMAIL to ").filter((b) => b.startsWith(email));
  const m = /Your code is (\d{6})/.exec(blocks[blocks.length - 1] || "");
  return m && m[1];
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log("\nJoining");
ok((await call("/auth/qualified", { email: "AMA@test.local " })).qualified === true, "qualified email is recognised (any case)");
ok((await call("/auth/qualified", { email: "someone@else.com" })).qualified === false, "other email is not qualified");
let r = await call("/auth/register", { email: "someone@else.com", password: "longenough", full_name: "X" });
ok(r.status === 403 && r.code === "not_qualified", "can't join with an email that isn't on the list");
r = await call("/auth/register", { email: "ama@test.local", password: "short", full_name: "Ama" });
ok(r.status === 400, "password under 8 characters refused");
r = await call("/auth/register", { email: "ama@test.local", password: "ama-password-1", full_name: "Ama Mensah", phone: "024 000 0000" });
ok(r.sent === true, "join sends a code");
const amaCode = lastCode("ama@test.local");
ok(/^\d{6}$/.test(amaCode || ""), "the email contains a 6-digit code");
r = await call("/auth/register", { email: "ama@test.local", password: "ama-password-1", full_name: "Ama Mensah" });
ok(r.status === 429, "a second code within a minute is refused");
r = await call("/auth/login", { email: "ama@test.local", password: "ama-password-1" });
ok(r.status === 403 && r.code === "not_verified", "signing in before entering the code asks for the code");
r = await call("/auth/verify", { email: "ama@test.local", code: amaCode === "000000" ? "111111" : "000000" });
ok(r.status === 400 && r.code === "bad_code", "a wrong code is refused");
r = await call("/auth/verify", { email: "ama@test.local", code: amaCode, remember: true });
ok(r.token && r.user && r.user.email === "ama@test.local" && r.user.cohort === "Cohort 4" && r.user.role === "member", "the right code creates the account and signs in");
let ama = r.token;
ok(!("pw_hash" in r.user), "the password hash is never sent to the page");
r = await call("/auth/verify", { email: "ama@test.local", code: amaCode });
ok(r.status >= 400, "a code can't be used twice");
r = await call("/auth/register", { email: "ama@test.local", password: "another-pass", full_name: "Ama" });
ok(r.status === 409, "can't join twice with the same email");

console.log("\nSigning in");
r = await call("/auth/login", { email: "ama@test.local", password: "wrong-password" });
ok(r.status === 401 && r.error === "Incorrect email or password.", "wrong password refused");
r = await call("/auth/login", { email: "nobody@test.local", password: "whatever-pass" });
ok(r.status === 401 && r.error === "Incorrect email or password.", "unknown email gets the same answer");
r = await call("/auth/login", { email: "Ama@Test.local", password: "ama-password-1" });
ok(!!r.token, "right password signs in (email in any case)");
const ama2 = r.token;
r = await call("/auth/me", {}, ama2);
ok(r.user && r.user.full_name === "Ama Mensah", "/auth/me returns the profile");
r = await call("/auth/me", {}, "not-a-real-token-xxxxxxxxxxxxxxxx");
ok(r.status === 401 && r.code === "signed_out", "a made-up token is refused");
r = await call("/auth/qualified", { email: "ama@test.local" }, null, { origin: "https://evil.example" });
ok(r.status === 403, "requests from other websites are refused");

console.log("\nAdmin account");
await call("/auth/register", { email: "admin@test.local", password: "admin-password-1", full_name: "Coordinator" });
r = await call("/auth/verify", { email: "admin@test.local", code: lastCode("admin@test.local") });
ok(r.user && r.user.role === "admin", "the email marked admin in the schema becomes an admin");
const admin = r.token;

console.log("\nWhat a mentee can see and do");
r = await db(ama, "select", "sessions", { match: {}, order: "no" });
ok(r.rows && r.rows.length === 13 && r.rows[0].no === 1 && typeof r.rows[0].no === "number", "sees the 13 Cohort 4 sessions, numbers as numbers");
r = await db(ama, "select", "allowlist", { match: {} });
ok(r.status === 403, "can't read the qualified list");
r = await db(ama, "select", "profiles", { match: {} });
ok(r.rows && r.rows.length === 1 && r.rows[0].email === "ama@test.local", "sees only her own profile");
r = await db(ama, "update", "profiles", { match: { id: "x" }, patch: { role: "admin" } });
ok(r.status === 403, "can't make herself an admin");
const amaId = (await db(ama, "select", "profiles", { match: {} })).rows[0].id;
r = await db(ama, "update", "profiles", { match: { id: "someone-else" }, patch: { full_name: "Hacked" } });
r = await db(ama, "update", "profiles", { match: { id: amaId }, patch: { full_name: "Ama K. Mensah" } });
r = await db(admin, "select", "profiles", { match: {} });
ok(r.rows.find((p) => p.id === amaId).full_name === "Ama K. Mensah" && !r.rows.some((p) => p.full_name === "Hacked"), "can change her own name, and no one else's");
r = await db(ama, "insert", "announcements", { rows: [{ title: "hi", body: "x", cohort: "Cohort 4" }] });
ok(r.status === 403, "can't post announcements");
r = await db(ama, "upsert", "course_progress", { rows: [{ user_id: amaId, course_id: "c1", status: "verified" }] });
ok(r.status === 403, "can't verify her own course");
r = await db(ama, "upsert", "course_progress", { rows: [{ user_id: amaId, course_id: "c1", status: "in_progress" }] });
ok(r.rows && r.rows[0].status === "in_progress", "can start a course");

console.log("\nCertificate upload");
const pdf = Buffer.from("%PDF-1.4\n% test certificate\n");
r = await call("/files/certificates/" + amaId + "/c1-1.pdf", null, ama, { method: "PUT", raw: pdf, type: "application/pdf" });
ok(r.path === amaId + "/c1-1.pdf", "uploads a PDF certificate into her own folder");
r = await call("/files/certificates/someone-else/c1-1.pdf", null, ama, { method: "PUT", raw: pdf, type: "application/pdf" });
ok(r.status === 403, "can't upload into someone else's folder");
r = await call("/files/certificates/" + amaId + "/fake.pdf", null, ama, { method: "PUT", raw: Buffer.from("<html>not a pdf</html>"), type: "application/pdf" });
ok(r.status === 400, "a file that isn't really a PDF is refused");
r = await call("/files/certificates/" + amaId + "/page.html", null, ama, { method: "PUT", raw: Buffer.from("<html></html>"), type: "text/html" });
ok(r.status === 400, "other file types are refused");
r = await call("/files/library/handbook.pdf", null, ama, { method: "PUT", raw: pdf, type: "application/pdf" });
ok(r.status === 403, "a mentee can't add library files");
r = await db(ama, "upsert", "course_progress", { rows: [{ user_id: amaId, course_id: "c1", status: "submitted", certificate_path: amaId + "/c1-1.pdf", note: "" }] });
ok(r.rows && r.rows[0].status === "submitted", "can send the certificate for checking");
r = await call("/files/link", { bucket: "certificates", path: amaId + "/c1-1.pdf" }, ama);
ok(r.url && r.url.includes("/files/raw?"), "gets a signed link to her certificate");
let res = await fetch(r.url);
ok(res.status === 200 && res.headers.get("content-type") === "application/pdf" && (await res.text()).startsWith("%PDF"), "the signed link opens the file");
res = await fetch(r.url.replace(/s=[^&]+/, "s=forged"));
ok(res.status === 403, "a link with a changed signature is refused");

console.log("\nYaw can't see Ama's records");
await call("/auth/register", { email: "yaw@test.local", password: "yaw-password-1", full_name: "Yaw Asante" });
const yaw = (await call("/auth/verify", { email: "yaw@test.local", code: lastCode("yaw@test.local") })).token;
r = await db(yaw, "select", "course_progress", { match: {} });
ok(r.rows && r.rows.length === 0, "sees none of Ama's course progress");
r = await call("/files/link", { bucket: "certificates", path: amaId + "/c1-1.pdf" }, yaw);
ok(r.status === 403, "can't open Ama's certificate");

console.log("\nWhat an admin can do");
r = await db(admin, "select", "course_progress", { match: { status: "submitted" } });
ok(r.rows && r.rows.length === 1, "sees certificates waiting for a check");
r = await db(admin, "update", "course_progress", { match: { user_id: amaId, course_id: "c1" }, patch: { status: "verified", note: "" } });
ok(r.ok, "verifies the certificate");
r = await db(ama, "upsert", "course_progress", { rows: [{ user_id: amaId, course_id: "c1", status: "in_progress" }] });
ok(r.status === 403, "a verified course can't be changed back by the mentee");
r = await call("/files/link", { bucket: "certificates", path: amaId + "/c1-1.pdf" }, admin);
ok(!!r.url, "admin can open any certificate");
r = await db(admin, "upsert", "allowlist", { rows: [{ email: "New.Person@Test.local", full_name: "New Person", role: "member", cohort: "Cohort 4" }] });
r = await db(admin, "select", "allowlist", { match: { email: "new.person@test.local" } });
ok(r.rows && r.rows.length === 1, "adds people to the qualified list (emails saved in lower case)");
r = await db(admin, "insert", "announcements", { rows: [{ title: "Session 1 link", body: "See Home", cohort: "Cohort 4" }] });
ok(r.rows && r.rows[0].id && r.rows[0].created_at, "posts an announcement (id and time filled in)");
r = await db(ama, "select", "announcements", { match: {}, order: "created_at", asc: false });
ok(r.rows && r.rows[0].title === "Session 1 link", "the mentee sees it, newest first");
r = await db(admin, "upsert", "attendance", { rows: [{ session_id: "s01", user_id: amaId, minutes: 110, present: true }, { session_id: "s01", user_id: "no-such-user", minutes: 5, present: false }] });
ok(r.status === 409, "a batch with a bad row is refused as a whole");
r = await db(admin, "select", "attendance", { match: {} });
ok(r.rows && r.rows.length === 0, "and nothing from that batch was saved");
r = await db(admin, "upsert", "attendance", { rows: [{ session_id: "s01", user_id: amaId, minutes: 110, present: true }] });
r = await db(ama, "select", "attendance", { match: {} });
ok(r.rows && r.rows[0].present === true && r.rows[0].minutes === 110, "attendance saved; present comes back as true/false");
r = await db(admin, "upsert", "settings", { rows: [{ key: "aptitude_link:Cohort 4", value: "https://forms.example.com/x" }] });
r = await db(ama, "select", "settings", { match: {} });
ok(r.rows && r.rows.some((s) => s.key === "aptitude_link:Cohort 4"), "settings saved and readable by mentees");
r = await db(admin, "select", "sessions; DROP TABLE profiles", { match: {} });
ok(r.status === 400, "unknown table names are refused");
r = await db(admin, "select", "sessions", { match: { "1=1 OR id": "x" } });
ok(r.status === 400, "unknown column names are refused");
r = await call("/files/library/1-handbook.pdf", null, admin, { method: "PUT", raw: pdf, type: "application/pdf" });
ok(r.path === "1-handbook.pdf", "admin uploads a library file");
r = await call("/files/link", { bucket: "library", path: "1-handbook.pdf" }, yaw);
ok(!!r.url, "mentees can open library files");
r = await call("/files/delete", { bucket: "library", path: "1-handbook.pdf" }, yaw);
ok(r.status === 403, "mentees can't delete library files");
r = await call("/files/delete", { bucket: "library", path: "1-handbook.pdf" }, admin);
ok(r.ok, "admin deletes a library file");

console.log("\nPasswords");
r = await call("/auth/forgot", { email: "nobody@test.local" });
ok(r.sent === true, "forgot password gives the same answer for unknown emails");
r = await call("/auth/forgot", { email: "ama@test.local" });
const resetCode = lastCode("ama@test.local");
ok(resetCode && resetCode !== amaCode, "a reset code is emailed");
for (let i = 0; i < 5; i++) await call("/auth/reset", { email: "ama@test.local", code: "999999" === resetCode ? "888888" : "999999", password: "new-password-1" });
r = await call("/auth/reset", { email: "ama@test.local", code: resetCode, password: "new-password-1" });
ok(r.status === 400, "after 5 wrong tries even the right code stops working");
await sleep(61000);
await call("/auth/resend", { email: "ama@test.local", purpose: "reset" });
const resetCode2 = lastCode("ama@test.local");
r = await call("/auth/reset", { email: "ama@test.local", code: resetCode2, password: "new-password-1" });
ok(!!r.token, "a new code resets the password and signs in");
r = await call("/auth/me", {}, ama);
ok(r.status === 401, "the reset signed out the other browsers");
r = await call("/auth/login", { email: "ama@test.local", password: "ama-password-1" });
ok(r.status === 401, "the old password no longer works");
const ama3 = (await call("/auth/login", { email: "ama@test.local", password: "new-password-1" })).token;
ok(!!ama3, "the new password works");
r = await call("/auth/logout", {}, ama3);
r = await call("/auth/me", {}, ama3);
ok(r.status === 401, "sign out ends that sign-in");

console.log("\nLocking after wrong passwords");
for (let i = 0; i < 8; i++) await call("/auth/login", { email: "yaw@test.local", password: "wrong-" + i });
r = await call("/auth/login", { email: "yaw@test.local", password: "yaw-password-1" });
ok(r.status === 429 && r.code === "locked", "8 wrong passwords lock the account for 15 minutes");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
