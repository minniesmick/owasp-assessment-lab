---
id: JS-A06-001
title: Input validation enforced only on the client, bypassed via direct API calls
source: juice-shop
target: "Juice Shop v20.2.0 / POST /api/Users and POST /api/Feedbacks"
owasp: A06
cwe: CWE-602
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:N"
cvss_score: 5.3
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A06-001-1.png
  - evidence/juice-shop/JS-A06-001-2.png
  - evidence/juice-shop/JS-A06-001-3.png
---

## Summary
Several constraints the user interface enforces are not re-checked on the server, so a client talking directly to the
API can submit data the UI forbids: a zero-star feedback, a registration where the password and its confirmation do
not match, and a registration with an empty email and password. The design relies on the client to enforce rules.

## Attack concept
Client-side validation improves usability but is not a security control: an attacker does not use the UI, they call
the API directly. When the server trusts that the client already validated the input, any rule only present in the
browser (required fields, matching confirmation, allowed ranges) can be skipped, letting invalid or inconsistent data
into the system. This is an insecure-design problem — the trust boundary is drawn in the wrong place.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. **Zero stars** — the feedback UI does not allow a 0 rating; the API accepts it (fresh captcha from
   `GET /rest/captcha`):
   ```http
   POST /api/Feedbacks  {"captchaId":<id>,"captcha":"<answer>","comment":"...","rating":0}
   ```
   Response `201` with `"rating":0`.
3. **Mismatched password confirmation** — the UI blocks it; the API ignores `passwordRepeat`:
   ```http
   POST /api/Users  {"email":"dry-test-1@x.test","password":"aaa111","passwordRepeat":"different999","securityQuestion":{"id":2},"securityAnswer":"y"}
   ```
   Response `success` and a new account is created despite the mismatch.
4. **Empty email and password** — the UI marks these required; sending them empty still registers an account (proven
   afterwards by a `email must be unique` error when the empty email is reused):
   ```http
   POST /api/Users  {"email":"","password":"","passwordRepeat":"","securityQuestion":{"id":1},"securityAnswer":"x"}
   ```
5. Verify via `GET /api/Challenges`: "Zero Stars", "Repetitive Registration" and "Empty User Registration" all report
   `solved: true`. (Tool: curl for all three.)

## Evidence
![Score Board: "Zero Stars" solved](../../evidence/juice-shop/JS-A06-001-1.png)
![Score Board: "Repetitive Registration" solved](../../evidence/juice-shop/JS-A06-001-2.png)
![Score Board: "Empty User Registration" solved](../../evidence/juice-shop/JS-A06-001-3.png)

## Impact
Invalid and inconsistent records enter the data store: accounts with no usable credentials, registrations whose
confirmation never matched, and out-of-range ratings that distort aggregate scores. No confidentiality is lost, but
data integrity is degraded (integrity: low) by a remote, unauthenticated, low-complexity request — a medium issue and
a foothold for further abuse (e.g. junk/placeholder accounts).

## Detection
For every client-side rule, send the disallowed value directly to the API (curl/Burp Repeater) and check whether the
server rejects it. A code review should confirm the server independently validates required fields, value ranges and
cross-field constraints (password == passwordRepeat) rather than assuming the client did.

## Mitigation
Enforce every validation rule on the server as the authoritative check: reject empty required fields, revalidate the
password-confirmation match server-side, and constrain the rating to its allowed range (e.g. 1–5). Treat client-side
validation purely as a UX convenience layered on top of server-side enforcement.

## References
- OWASP Top 10:2025 – A06 Insecure Design
- CWE-602: Client-Side Enforcement of Server-Side Security
- OWASP Input Validation Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
