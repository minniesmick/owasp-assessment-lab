---
id: JS-A04-001
title: Confidential document readable through public /ftp directory listing
source: juice-shop
target: "Juice Shop v20.2.0 / GET /ftp/acquisitions.md"
owasp: A04
cwe: CWE-548
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Samed
tools: Browser
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A04-001-1.png
  - evidence/juice-shop/JS-A04-001-2.webp
  - evidence/juice-shop/JS-A04-001-3.png
---

## Summary
The `/ftp` folder on the web server can be browsed by anyone without logging in. It lists internal files, and one
of them, `acquisitions.md`, is a company document marked as confidential that any visitor can open.

## Attack concept
Web servers sometimes serve a whole folder instead of single files, and show an automatic list of everything inside
it (directory listing). If internal documents are stored in such a folder without encryption or access control,
an attacker only has to find the folder name. Public pages often reveal it, because they link to another file in
the same folder.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000 in a browser.
2. Open the side menu → **About Us**. The text links to the terms of use, and the link points to
   `http://127.0.0.1:3000/ftp/legal.md`.
3. Remove the file name from the address and open http://127.0.0.1:3000/ftp/. The server shows a listing of the
   folder: `acquisitions.md`, `legal.md`, `coupons_2013.md.bak`, `package.json.bak`, `incident-support.kdbx`,
   `encrypt.pyc`, a `quarantine` folder and others (evidence 1).
4. Click `acquisitions.md`. It opens without any login. The first lines read "Planned Acquisitions" and
   "This document is confidential! Do not distribute!", followed by a plan to acquire competitors
   (evidence 3).
5. Back in the shop, the notification "You successfully solved a challenge: Confidential Document" appears
   (evidence 2).

Requests used:
```http
GET /ftp/ HTTP/1.1
Host: 127.0.0.1:3000

GET /ftp/acquisitions.md HTTP/1.1
Host: 127.0.0.1:3000
```

## Evidence
![Directory listing of /ftp](../../evidence/juice-shop/JS-A04-001-1.png)

![Challenge solved notification](../../evidence/juice-shop/JS-A04-001-2.webp)

![acquisitions.md opened without login](../../evidence/juice-shop/JS-A04-001-3.png)

## Impact
Any visitor can read internal business plans. Acquisition plans are market-sensitive, so a leak could harm the
company or be used for insider trading. The listing also tells an attacker which other files (backups, a password
database, compiled code) are worth targeting next. Only reading is possible and only the files in this folder are
affected, so confidentiality is rated low and integrity and availability are not affected (`C:L/I:N/A:N`). The
attack needs no account and no special tools.

## Detection
During testing, follow links to static files and try the parent folder for a listing. Scanners such as OWASP ZAP
report enabled directory listings. In production, look for requests to `/ftp/` in the access logs from users who
should not know the folder.

## Mitigation
Turn off directory listing on the web server. Do not keep internal documents in a folder the web server serves at
all. If a document has to be shared online, put it behind authentication and access control, and store sensitive
documents encrypted. See the OWASP Cryptographic Storage Cheat Sheet and the OWASP Web Security Testing Guide test
for file and directory enumeration.

**Root cause:** Internal documents are kept in a folder (`/ftp`) that the web server publishes with directory listing
enabled and no authentication, so a confidential file is one guessable URL away.

**Fix:**
- Move `acquisitions.md` and the other internal files in the listing (`*.bak` files, `incident-support.kdbx`,
  `encrypt.pyc`, `quarantine/`) to storage the web process does not serve.
- Turn off the listing for `/ftp/` and serve only an explicit allowlist of public files, such as `legal.md`.
- If internal documents must be downloadable, serve them through a route that checks the user's session and role,
  and keep confidential ones encrypted at rest.

Example (illustrative, not a patch of Juice Shop's source):
```js
const PUBLIC_FILES = new Set(['legal.md'])
app.get('/ftp/:file', (req, res) => {
  if (!PUBLIC_FILES.has(req.params.file)) return res.status(404).end()
  res.sendFile(req.params.file, { root: path.resolve('ftp') })
})
```

**Defence in depth:**
- Label confidential documents and add a release check that fails if a labelled file appears under a public path.
- Alert on requests for `/ftp/` itself and for files outside the allowlist.

**Verify the fix:**
1. Repeat step 3: `/ftp/` returns 403/404 and no file listing.
2. Repeat step 4: `/ftp/acquisitions.md` returns 404 without login, while the `legal.md` link from About Us still
   works.

## References
- OWASP Top 10:2025 – A04 Cryptographic Failures (Juice Shop category "Sensitive Data Exposure", mapped in
  `docs/owasp-mapping.md`)
- CWE-548: Exposure of Information Through Directory Listing
- OWASP Cryptographic Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html
- OWASP WSTG – Review Old Backup and Unreferenced Files for Sensitive Information (WSTG-CONF-04)
- OWASP ASVS 5.0 – V14 Data Protection
