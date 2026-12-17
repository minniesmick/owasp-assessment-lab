---
id: JS-A09-002
title: Server access logs downloadable without authentication
source: juice-shop
target: "Juice Shop v20.2.0 / GET /support/logs"
owasp: A09
cwe: CWE-538
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Alper
tools: Browser, curl
date: 2026-12-01
status: confirmed
evidence:
  - evidence/juice-shop/JS-A09-002-1.png
  - evidence/juice-shop/JS-A09-002-2.png
  - evidence/juice-shop/JS-A09-002-3.png
---

## Summary
The directory `/support/logs` lists the server's log files, and anyone can open them without logging in. The logs
show which requests other clients sent to the application.

## Attack concept
Servers write logs so that operators can investigate problems and attacks. The log files are meant for operators
only. If they are placed in a location that the web server publishes, an attacker can read them and learn how the
application is used, which endpoints exist and what data appears in request addresses.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`).
2. Without logging in, open http://127.0.0.1:3000/support/logs in a browser. A directory listing appears with
   `access.log.<date>` files and `audit.json`.
3. Open one of the `access.log.<date>` files.
4. Open http://127.0.0.1:3000/support/logs/audit.json.

Request used:
```http
GET /support/logs HTTP/1.1
Host: 127.0.0.1:3000
```

Each log line contains the client IP address, time, method, request path, status code, response size, referrer
and user agent. Some paths include query strings, for example `/rest/products/search?q=`. `audit.json` lists the
log files with their server paths (`/juice-shop/logs/...`) and hashes. Juice Shop reports the "Access Log"
challenge as solved.

## Evidence
![Directory listing of the log folder](../../evidence/juice-shop/JS-A09-002-1.png)

![Lines of an access log](../../evidence/juice-shop/JS-A09-002-2.png)

![audit.json with server paths](../../evidence/juice-shop/JS-A09-002-3.png)

## Impact
An unauthenticated visitor can follow the activity of other clients: their IP addresses, the endpoints they use
and the values placed in request addresses. This supports reconnaissance for further attacks. No passwords or
session tokens were seen in the log files that were checked, and nothing could be changed, so the rating is
`C:L/I:N/A:N`.

## Detection
Request common log locations during testing and check for directory listings. In production, alert on requests to
log paths from clients that are not operators.

## Mitigation
Store log files outside every directory that the web server publishes, disable directory listing, and give access
only through an authenticated operator tool. Keep sensitive values out of request addresses and logs.

**Root cause:** The folder that holds the access logs is published by the web server with directory listing on
and no authentication, so operator-only files are served as public static content.

**Fix:**
- Remove the public `/support/logs` route and its directory listing, including `audit.json`.
- Write logs outside every served directory (e.g. `/var/log/juice-shop/`), readable only by the service account and
  operators.
- Give operators access through a central log platform with authentication, and mask sensitive query strings.

Example (illustrative, not a patch of Juice Shop's source):
```js
// access logs go to a non-served path; no static or listing handler is mounted for it
const accessLog = fs.createWriteStream('/var/log/juice-shop/access.log', { flags: 'a', mode: 0o640 })
app.use(morgan('combined', { stream: accessLog }))
```

**Defence in depth:**
- Alert on requests to `/support/logs` or other log paths from clients that are not operators.

**Verify the fix:**
1. Without logging in, open http://127.0.0.1:3000/support/logs. Expected: `404` (or `401`) and no directory listing.
2. Request a known `access.log.<date>` and `/support/logs/audit.json` directly. Expected: `404`, no log lines.
3. On the server, confirm that new requests are still logged at the new location.

## References
- OWASP Top 10:2025 – A09 Security Logging & Alerting Failures
- CWE-538: Insertion of Sensitive Information into Externally-Accessible File or Directory
- MITRE ATT&CK T1654 Log Enumeration (tactic: Discovery); an approximate mapping, because ATT&CK describes this
  technique for an attacker who already has access to a system: https://attack.mitre.org/techniques/T1654/
- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP ASVS 5.0 – V16 Security Logging and Error Handling
