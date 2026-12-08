// Runs the Worker on this computer for testing, with nothing to sign up for:
//   - the database is a local SQLite file (dev/data/portal.db) that answers like Turso does,
//   - files are saved in dev/data/files instead of R2,
//   - emails are printed here (and saved in dev/data/outbox.txt) instead of being sent by Brevo.
//
// Start:  node dev/server.mjs        (from the scg-api folder; needs Node.js 22 or newer)
// Then set apiUrl: "http://localhost:8787" in scg-portal/js/config.js and open the portal on http://localhost:8765.
// Reset:  delete the dev/data folder.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "data");
const filesDir = path.join(dataDir, "files");
fs.mkdirSync(filesDir, { recursive: true });
const PORT = Number(process.env.PORT || 8787);
const PORTAL = process.env.PORTAL || "http://localhost:8765";

// ---------- database: SQLite with Turso's HTTP pipeline format
const dbFile = path.join(dataDir, "portal.db");
const fresh = !fs.existsSync(dbFile);
const sqlite = new DatabaseSync(dbFile);
if (fresh) {
  let schema = fs.readFileSync(path.join(here, "..", "schema.sql"), "utf8");
  schema = schema.replace("change-me@example.com", process.env.ADMIN_EMAIL || "admin@test.local");
  sqlite.exec(schema);
  // A few qualified test mentees.
  sqlite.exec("INSERT OR IGNORE INTO allowlist (email, full_name, role, cohort) VALUES ('ama@test.local', 'Ama Mensah', 'member', 'Cohort 4'), ('yaw@test.local', 'Yaw Asante', 'member', 'Cohort 4')");
  console.log("Created a fresh test database with admin " + (process.env.ADMIN_EMAIL || "admin@test.local") + " and mentees ama@test.local, yaw@test.local on the qualified list.");
}

function toValue(a) {
  if (!a || a.type === "null") return null;
  if (a.type === "integer") return BigInt(a.value);
  if (a.type === "float") return Number(a.value);
  if (a.type === "blob") return Buffer.from(a.base64, "base64");
  return String(a.value);
}
function toCell(v) {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "bigint") return { type: "integer", value: v.toString() };
  if (typeof v === "number") return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v };
  if (v instanceof Uint8Array) return { type: "blob", base64: Buffer.from(v).toString("base64") };
  return { type: "text", value: String(v) };
}
function execute(s) {
  const st = sqlite.prepare(s.sql);
  st.setReadBigInts(true);
  const args = (s.args || []).map(toValue);
  const cols = st.columns().map((c) => ({ name: c.name, decltype: c.type || null }));
  if (cols.length) {
    const rows = st.all(...args).map((r) => cols.map((c) => toCell(r[c.name])));
    return { cols, rows, affected_row_count: 0, last_insert_rowid: null };
  }
  const info = st.run(...args);
  return { cols: [], rows: [], affected_row_count: Number(info.changes), last_insert_rowid: String(info.lastInsertRowid) };
}
function evalCond(c, results, errors) {
  if (!c) return true;
  if (c.type === "ok") return results[c.step] != null;
  if (c.type === "error") return errors[c.step] != null;
  if (c.type === "not") return !evalCond(c.cond, results, errors);
  if (c.type === "and") return c.conds.every((x) => evalCond(x, results, errors));
  if (c.type === "or") return c.conds.some((x) => evalCond(x, results, errors));
  throw new Error("unknown condition " + c.type);
}
function pipeline(body) {
  const results = body.requests.map((r) => {
    try {
      if (r.type === "execute") return { type: "ok", response: { type: "execute", result: execute(r.stmt) } };
      if (r.type === "batch") {
        const step_results = [], step_errors = [];
        r.batch.steps.forEach((s, i) => {
          step_results[i] = null; step_errors[i] = null;
          if (!evalCond(s.condition, step_results, step_errors)) return;
          try { step_results[i] = execute(s.stmt); } catch (e) { step_errors[i] = { message: e.message, code: e.code || "SQLITE_ERROR" }; }
        });
        return { type: "ok", response: { type: "batch", result: { step_results, step_errors } } };
      }
      if (r.type === "close") return { type: "ok", response: { type: "close" } };
      throw new Error("unsupported request " + r.type);
    } catch (e) { return { type: "error", error: { message: e.message, code: e.code || "SQLITE_ERROR" } }; }
  });
  return { baton: null, base_url: null, results };
}

// ---------- files: a folder that behaves like an R2 bucket
const fileOf = (key) => path.join(filesDir, key.replace(/[\\/]/g, "__"));
const FILES = {
  async head(key) { return fs.existsSync(fileOf(key)) ? { key } : null; },
  async put(key, data, opts) { fs.writeFileSync(fileOf(key), Buffer.from(data)); fs.writeFileSync(fileOf(key) + ".meta.json", JSON.stringify(opts || {})); return { key }; },
  async get(key) {
    if (!fs.existsSync(fileOf(key))) return null;
    return { body: Readable.toWeb(fs.createReadStream(fileOf(key))), size: fs.statSync(fileOf(key)).size };
  },
  async delete(key) { for (const f of [fileOf(key), fileOf(key) + ".meta.json"]) if (fs.existsSync(f)) fs.unlinkSync(f); },
};

// ---------- the outside world the Worker talks to
const realFetch = globalThis.fetch;
const TURSO = "http://turso.local";
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (url === TURSO + "/v2/pipeline") {
    if ((init.headers || {}).Authorization !== "Bearer dev-token") return new Response("unauthorized", { status: 401 });
    return Response.json(pipeline(JSON.parse(init.body)));
  }
  if (url === "https://api.brevo.com/v3/smtp/email") {
    const m = JSON.parse(init.body);
    const line = "\n=== EMAIL to " + m.to.map((t) => t.email).join(", ") + " | " + m.subject + "\n" + m.textContent + "\n";
    console.log(line);
    fs.appendFileSync(path.join(dataDir, "outbox.txt"), new Date().toISOString() + line);
    return new Response(JSON.stringify({ messageId: "dev" }), { status: 201 });
  }
  return realFetch(input, init);
};

const env = {
  TURSO_URL: TURSO, TURSO_TOKEN: "dev-token", APP_SECRET: "dev-secret-not-for-production",
  BREVO_API_KEY: "dev", MAIL_FROM: "portal@test.local", MAIL_FROM_NAME: "SCG Mentorship School",
  ALLOWED_ORIGINS: PORTAL, FILES,
};
const worker = (await import(pathToFileURL(path.join(here, "..", "worker.js")).href)).default;

http.createServer(async (req, res) => {
  try {
    const url = "http://localhost:" + PORT + req.url;
    const hasBody = !["GET", "HEAD", "OPTIONS"].includes(req.method);
    const request = new Request(url, { method: req.method, headers: req.headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: "half" });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) for await (const chunk of response.body) res.write(chunk);
    res.end();
    console.log(req.method, req.url.split("?")[0], response.status);
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end("dev server error");
  }
}).listen(PORT, () => console.log("SCG portal API (test) on http://localhost:" + PORT + " for " + PORTAL));
