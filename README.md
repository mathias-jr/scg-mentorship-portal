# SCG Mentorship School portal

The invite-only portal for Safety Campaign Ghana's Mentorship School. One platform serves every cohort.

| Folder | What it is |
|---|---|
| [`scg-portal/`](scg-portal/) | The website mentees and admins use (plain HTML, CSS and JavaScript, no build step). See its [README](scg-portal/README.md). |
| [`scg-api/`](scg-api/) | The API: a Cloudflare Worker with a Turso database, R2 file storage and Brevo email codes. See [SETUP.md](scg-api/SETUP.md). |
| [`dev-tools/`](dev-tools/) | A small local web server for previewing the site. |

**No keys, passwords or mentee data are kept in this repository.** The API's keys are stored as Cloudflare Worker secrets, and the database lives in Turso.

## Try it locally

Open `scg-portal/index.html`, or serve the folder. With `apiUrl` empty in `scg-portal/js/config.js`, the portal runs in demo mode in the browser.

To run the API locally (Node.js 22.5 or newer), see "Testing on your own computer" in `scg-api/SETUP.md`.

## Reporting a security problem

Please don't open a public issue. Use **Security → Report a vulnerability** on this repository, which reaches the maintainers privately.
