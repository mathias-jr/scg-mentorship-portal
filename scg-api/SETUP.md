# Putting the portal live

The portal has two parts:

| Part | Where it runs | What it does |
|---|---|---|
| `scg-portal/` | Cloudflare Workers static site (free) | The pages mentees and admins see |
| `scg-api/worker.js` | Cloudflare Workers (free) | Sign-in, email codes, permission checks, file storage |

The Worker uses three services:

- **Turso**, the database. The free plan is plenty for 500 mentees.
- **Cloudflare R2**, for certificate and library files. Free up to 10 GB.
- **Brevo**, for the 6-digit email codes. Free up to 300 emails a day.

Plan for about an hour. Do the steps in order, because each one gives you a value the next step needs.

Keep a private note of these values as you go. **Never put them in `config.js` or any file in `scg-portal/`:**

- `TURSO_URL`
- `TURSO_TOKEN`
- `APP_SECRET`
- `BREVO_API_KEY`
- `MAIL_FROM`

---

## 1. Database (Turso)

1. Sign up at turso.tech and create a database called `scg-portal`. Pick the region closest to Ghana, for example Frankfurt or London.
2. Open `scg-api/schema.sql`. Near the bottom, change `change-me@example.com` to the coordinator's email.
3. In the Turso dashboard, open the database and go to its SQL console. Paste the whole file and click **Run**.
   - If you prefer the command line: `turso db shell scg-portal < schema.sql`
   - Running it again later is safe, because it only adds what is missing.
4. Copy the database URL. It starts with `libsql://`. This is your **TURSO_URL**.
5. Create a token for the database with read and write access. This is your **TURSO_TOKEN**.

## 2. Email (Brevo)

1. Sign up at brevo.com.
2. Go to **Senders, domains and dedicated IPs** and add the address the codes will come from, for example `mentorship@hsecampaignghana.com`. Then verify it. This is your **MAIL_FROM**.
   - Authenticating the whole domain (the DKIM and DMARC records Brevo shows you) stops the codes landing in spam. It is worth doing before sign-ups open.
3. Go to **SMTP & API → API keys** and create a key. This is your **BREVO_API_KEY**.
   - Choose **Restricted**, set **Transactional email** to **All**, and leave everything else on **None**.
   - Brevo keys expire after a year, or after 90 days without use. Make a new key before each cohort's sign-up week.
4. If **Security → Authorised IPs** blocks unknown IP addresses, the Worker can't send email, because Cloudflare doesn't use fixed addresses.

## 3. File storage (Cloudflare R2)

1. Sign up at cloudflare.com, if SCG doesn't already have an account.
2. Go to **R2** and create a bucket called `scg-portal-files`. Leave public access **off**: files are only handed out through short-lived signed links.

## 4. The API (Cloudflare Worker)

**Option A: in the dashboard (no tools needed)**

1. Go to **Workers & Pages → Create → Worker**, name it `scg-portal-api` and deploy the starter.
2. Click **Edit code**, replace everything with the contents of `scg-api/worker.js`, then click **Deploy**.
3. Open the Worker's **Settings → Bindings**, add an **R2 bucket** binding named `FILES`, and choose `scg-portal-files`.
4. Open **Settings → Variables and Secrets** and add the values below.

**Option B: from the command line (Node.js installed)**

Run these from the `scg-api` folder:

```powershell
npx wrangler login
```
```powershell
npx wrangler deploy
```

Then add the values below, either in the dashboard or with `npx wrangler secret put NAME`. When the command asks for the value, paste it and press Enter.

**Don't pipe values into `wrangler secret put` from Windows PowerShell 5.1.** It adds an invisible character (a BOM) to the start, and the Worker then can't read the address. Paste the value at the prompt instead.

Keep `TURSO_URL` and `MAIL_FROM` as secrets too, rather than in `wrangler.toml`. That file is public in the GitHub repo.

**Values to add**

| Name | Type | Value |
|---|---|---|
| `TURSO_URL` | **Secret** | from step 1 |
| `TURSO_TOKEN` | **Secret** | from step 1 |
| `APP_SECRET` | **Secret** | a long random string, at least 32 characters. Make one with the command below. |
| `BREVO_API_KEY` | **Secret** | from step 2 |
| `MAIL_FROM` | **Secret** | the verified sender from step 2 |
| `MAIL_FROM_NAME` | in `wrangler.toml` | `SCG Mentorship School` |
| `ALLOWED_ORIGINS` | in `wrangler.toml` | the portal's address from step 5, for example `https://scg-portal.scg-mentorship.workers.dev`. Separate several addresses with commas, with no slash at the end. |

To make an APP_SECRET, run this and paste what it prints at the `wrangler secret put APP_SECRET` prompt:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Changing APP_SECRET later signs everyone out and cancels any codes already sent. Nothing else is lost.

Open the Worker's address, for example `https://scg-portal-api.<your-account>.workers.dev`, in a browser. It should show `{"ok":true,"service":"SCG portal API"}`.

## 5. The portal (Cloudflare static site)

Cloudflare has merged Pages into Workers, so the site is published as a Worker that only serves files. The settings are in `scg-api/portal.wrangler.toml`.

1. In `scg-portal/js/config.js`, set `apiUrl` to the API's address from step 4, with no slash at the end.
2. Put the same address in `scg-portal/_headers`, in the `connect-src` part of the Content-Security-Policy line.
3. Publish the site from the `scg-api` folder:

```powershell
npx wrangler deploy -c portal.wrangler.toml
```

4. Put the site's address in `ALLOWED_ORIGINS` in `scg-api/wrangler.toml`, then deploy the API again with `npx wrangler deploy`. If you add a custom domain later, add that address too, separated by a comma.

The files listed in `scg-portal/.assetsignore` (README, DESIGN and the samples folder) are not published.

**Tip:** every workers.dev address includes your account's subdomain. Pick a neutral one, such as `scg-mentorship`, under **Workers & Pages → Subdomain → Edit**, so a personal name doesn't show.

## 6. First sign-in

1. Open the portal and click **Create account** with the coordinator's email from step 1.
2. Enter the 6-digit code from the email. You'll land on Home with the **Admin** menu.
3. Paste the screened list into **Admin → Qualified list**. Then tell mentees to create their accounts.

## 7. Extra protection (recommended, free)

The Worker already limits codes (one a minute, five an hour) and locks an account for 15 minutes after 8 wrong passwords.

For extra protection, go to Cloudflare **Security → WAF → Rate limiting rules** and add this rule:

- requests to the Worker's `/auth/` paths
- more than 20 a minute from one IP
- block for 10 minutes

---

## How it keeps data safe

- Passwords are stored as salted PBKDF2 hashes with 100,000 rounds. Sign-in tokens and email codes are stored only as hashes.
- Only emails on the qualified list can create an account, and the account only works after the email code is entered. Nobody can claim someone else's email.
- Mentees can only read their own records and their own cohort's content. They can only change their name, phone and password, and mark their own courses as started or submitted. Only admins can verify courses, record attendance or change content.
- Uploads are checked by type, size and file contents. Certificates must be PDF, PNG or JPG, up to 5 MB, and stored in the mentee's own folder.
- Files are private. The portal gets a link that works for 10 minutes.
- Only the portal's own address (`ALLOWED_ORIGINS`) can call the API from a browser.

## Testing on your own computer

`scg-api/dev/` runs the same Worker on your computer. It uses a local database file, a folder for files, and prints emails instead of sending them. It needs Node.js 22.5 or newer.

From the `scg-api` folder:

```powershell
node dev/server.mjs
```

This starts the API on http://localhost:8787. It accepts the portal from http://localhost:8765.

- Test logins: the admin is `admin@test.local`, and `ama@test.local` and `yaw@test.local` are on the qualified list.
- Codes appear in the window and in `dev/data/outbox.txt`.
- To start over, stop the server and delete `dev/data`.

To run all 65 checks, delete `dev/data` if it exists, start the server, then in a second window:

```powershell
node dev/test.mjs
```

To try the portal against it, set `apiUrl: "http://localhost:8787"` in `config.js`, and **set it back to `""`** before uploading the site.
