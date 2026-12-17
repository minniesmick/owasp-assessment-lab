---
id: JS-A09-003
title: Detection rule file readable through a file-extension filter bypass
source: juice-shop
target: "Juice Shop v20.2.0 / GET /ftp/suspicious_errors.yml"
owasp: A09
cwe: CWE-552
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Alper
tools: Browser
date: 2026-12-01
status: confirmed
evidence:
  - evidence/juice-shop/JS-A09-003-1.png
  - evidence/juice-shop/JS-A09-003-2.png
  - evidence/juice-shop/JS-A09-003-3.png
---

## Summary
The `/ftp` file share lists a detection rule file, `suspicious_errors.yml`. The server blocks direct access to
`.yml` files, but a null byte in the URL bypasses that filter, so an unauthenticated visitor can still read it.

## Attack concept
The server checks the file name's extension before serving a file, but the check happens before a null byte
(`%00`) is applied. The underlying file system stops reading the name at the null byte and still opens the real
`.yml` file, so the extension check and the actual file served are not the same string. This is a classic
null-byte filter bypass.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000/ftp without logging in. The
   directory listing includes `suspicious_errors.yml`.
2. Open http://127.0.0.1:3000/ftp/suspicious_errors.yml directly. The server answers `403 Only .md and .pdf files
   are allowed!`.
3. Open the same file with a URL-encoded null byte and a `.md` suffix appended after it:

```
http://127.0.0.1:3000/ftp/suspicious_errors.yml%00.md
```

The server now returns `200` with the file's contents: a Sigma-style detection rule, `title: Suspicious error
messages specific to the application`, with the exact error strings (`Blocked illegal activity`, `Only * files are
allowed`, `Infinite loop detected`, and others) that the application's own defenses watch for. Juice Shop reports
the "Misplaced Signature File" challenge as solved.

## Evidence
![Directory listing of /ftp showing the .yml file](../../evidence/juice-shop/JS-A09-003-1.png)

![The rule file's content after the bypass](../../evidence/juice-shop/JS-A09-003-2.png)

![Direct access to the .yml file blocked with 403](../../evidence/juice-shop/JS-A09-003-3.png)

## Impact
An attacker who reads this file learns exactly which error strings and behaviours the application's monitoring
watches for, and can then craft an attack that avoids those strings while still exploiting the application. This
only exposes configuration, not user data, so the rating is `C:L/I:N/A:N`.

## Detection
Test the file-extension filter with a URL-encoded null byte and other special characters, not only with a
differently-named file. In production, alert on repeated `403` responses to `/ftp` followed by a request with
unusual encoding.

## Mitigation
Do not rely on filtering by file name for a shared folder; keep detection rules and other internal configuration
out of any directory the web server publishes. If the filter itself is still needed, apply it to the fully decoded
and normalised path only, and reject requests whose path contains a null byte or other control characters before
any extension check runs.

**Root cause:** The `/ftp` handler checks the extension on a different string from the one used to open the file
(the null byte only takes effect after the check), and an internal detection rule sat in a publicly served folder.

**Fix:**
- Move `suspicious_errors.yml` and other internal configuration out of `/ftp` into a private rule repository.
- Reject names containing a decoded null byte or other control character with `400` before any other check.
- Run the extension check (or an allow-list of shared files) on the same decoded, normalised name that is opened.

Example (illustrative, not a patch of Juice Shop's source):
```js
const name = path.basename(req.params.file)                // already URL-decoded by Express
if (!/^[\w.-]+$/.test(name)) return res.status(400).end()  // rejects \0 and control characters
if (!['.md', '.pdf'].includes(path.extname(name).toLowerCase())) return res.status(403).end()
res.sendFile(path.join(FTP_DIR, name))
```

**Defence in depth:**
- Alert on request paths containing `%00`, `%2500` or other encoded control characters.
- Combine error-string rules with behavioural signals (e.g. bursts of `403`), so a leaked rule helps an attacker
  less.

**Verify the fix:**
1. Open http://127.0.0.1:3000/ftp/suspicious_errors.yml%00.md. Expected: `400` or `404`, no YAML content.
2. Open http://127.0.0.1:3000/ftp. Expected: `suspicious_errors.yml` is no longer listed.
3. Open an allowed `.md` file from the listing. Expected: `200`.

## References
- OWASP Top 10:2025 – A09 Security Logging & Alerting Failures
- CWE-552: Files or Directories Accessible to External Parties
- MITRE ATT&CK T1036.005 Masquerading: Match Legitimate Resource Name or Location (tactic: Defense Evasion); an
  approximate mapping for the extension-bypass technique, not the information disclosure itself:
  https://attack.mitre.org/techniques/T1036/005/
- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP ASVS 5.0 – V13 Configuration
