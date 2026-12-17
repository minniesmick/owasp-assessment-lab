---
id: JS-A07-001
title: Administrator account uses a weak, guessable default password
source: juice-shop
target: "Juice Shop v20.2.0 / POST /rest/user/login"
owasp: A07
cwe: CWE-521
severity: critical
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
cvss_score: 9.1
tester: Elif
tools: Browser
date: 2026-12-02
status: confirmed
evidence:
  - evidence/juice-shop/JS-A07-001-1.png
---

## Summary
The administrator account (`admin@juice-sh.op`) can be logged into with the password `admin123`, without using SQL
injection or any other bypass. The account's own password is simply weak and guessable.

## Attack concept
Weak or default credentials are one of the most common authentication failures: if an account that grants elevated
privileges keeps an easily guessed password, no other vulnerability is needed to compromise it. An attacker only has
to try a short list of common passwords against a known or guessable username.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. Log out of any existing session. Open the login form.
3. Enter `admin@juice-sh.op` as the email and `admin123` as the password. No SQL metacharacters or any other
   manipulation are used — this is a plain login attempt with guessed credentials.
4. Click **Log in**. The login succeeds immediately.
5. The Score Board reports the "Password Strength" challenge ("Log in with the administrator's user credentials
   without previously changing them or applying SQL Injection.") as solved.

## Evidence
![Banner confirming the "Password Strength" challenge was solved by logging in with admin@juice-sh.op / admin123](../../evidence/juice-shop/JS-A07-001-1.png)

## Impact
Anyone who guesses or looks up this common password gets full administrator access — the same access documented in
`JS-A01-001` (reading every user's email, deleting other users' feedback) — without needing any other vulnerability,
tool, or prior step. Confidentiality and integrity impact are both high; no user interaction or special access is
required.

## Detection
Attempt login with the account's known or guessable username against a short list of common passwords (as done here).
Monitor and rate-limit repeated failed logins against privileged accounts, and alert when a privileged account logs in
successfully after several recent failed attempts from the same source.

## Mitigation
Enforce a minimum password strength policy (length, complexity, and a check against common/breached password lists)
for every account, especially privileged ones. Require administrators to change any default or initial password on
first use. Add rate limiting and account lockout or step-up authentication (e.g. the app's own two-factor
authentication feature) for administrative accounts.

**Root cause:** The privileged account is seeded with a common default password (`admin123`), nothing forces it to
be changed, and `POST /rest/user/login` neither rejects common passwords nor limits guessing.

**Fix:**
- Remove the fixed admin password from the seed data: generate a random initial password (or a one-time setup link)
  at deployment and require a change on first login.
- On registration and password change, require a minimum length (longer for administrators) and reject passwords
  found on common or breached password lists.
- Rate-limit failed logins per account and per source IP, and require the app's 2FA for every admin account.

Example (illustrative, not a patch of Juice Shop's source):
```js
const rateLimit = require('express-rate-limit')
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true })
app.post('/rest/user/login', loginLimiter, loginHandler)
```

**Defence in depth:**
- Alert when a privileged account logs in after several failures or from a new source (see Detection).

**Verify the fix:**
1. Repeat step 3 on a fresh deployment: `admin@juice-sh.op` / `admin123` fails with the same generic error as any
   wrong password.
2. Try to set `admin123` as a new password: it is rejected as too common.
3. Send a burst of wrong passwords: later attempts receive `429 Too Many Requests`.

## References
- OWASP Top 10:2025 – A07 Authentication Failures
- CWE-521: Weak Password Requirements
- OWASP Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- OWASP Multi-Factor Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html
- OWASP ASVS 5.0 – V6 Authentication
