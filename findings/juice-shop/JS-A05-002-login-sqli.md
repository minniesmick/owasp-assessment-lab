---
id: JS-A05-002
title: SQL injection in login form allows login as administrator
source: juice-shop
target: "Juice Shop v20.2.0 / POST /rest/user/login"
owasp: A05
cwe: CWE-89
severity: critical
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
cvss_score: 9.1
tester: Alper
tools: Browser, curl
date: 2026-12-01
status: confirmed
evidence:
  - evidence/juice-shop/JS-A05-002-1.png
---

## Summary
The email field of the login form is vulnerable to SQL injection. An unauthenticated visitor can log in as the
administrator without knowing the email address or the password.

## Attack concept
SQL injection happens when an application builds a database query by joining user input into the query text.
Input such as a quote character ends the intended string, and the rest of the input is executed as SQL. In a login
query this can change the condition so that the password check no longer applies.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000/#/login in a browser.
2. Enter `' OR 1=1--` as the email and any value (here `test`) as the password.
3. Click **Log in**. The application logs in and reports that the "Login Admin" challenge is solved.

Request used:
```http
POST /rest/user/login HTTP/1.1
Host: 127.0.0.1:3000
Content-Type: application/json

{"email":"' OR 1=1--","password":"test"}
```

The response is `200 OK`. It contains an authentication token (not reproduced here) and
`"umail":"admin@juice-sh.op"`.

The injection can also be detected with a single quote as the email. The server then answers with
`500` and discloses the database error `SequelizeDatabaseError` / `SQLITE_ERROR: unrecognized token`.

The condition `OR 1=1` is true for every row, and `--` comments out the rest of the query, including the password
check. The application takes the first returned user, which is the administrator.

## Evidence
![Payload in the login form and the solved challenge banner](../../evidence/juice-shop/JS-A05-002-1.png)

## Impact
The attacker gains an administrator session without any credentials. This gives access to data and actions that
are reserved for the administrator, so confidentiality and integrity are rated high (`C:H/I:H`). No effect on
availability was tested or observed (`A:N`).

## Detection
Enter a single quote in the email field and watch for a server error that mentions the database. A code review
finds queries built by string concatenation. In production, log failed and unusual login attempts and alert on
SQL syntax in the email field.

## Mitigation
Use parameterized queries or the ORM's replacement mechanism instead of building the SQL string from input.
Validate the email format on the server, and return a generic error message without database details.

**Root cause:** The login handler builds its SQL statement by inserting the `email` value directly into the query
text, so a quote ends the string literal and `--` comments out the password condition.

**Fix:**
- Pass `email` and the password hash as bound values (Sequelize `replacements` or `bind`) or use the model API.
- Reject an `email` that is not a string in email format with `400` before any query.
- Answer every failure with a generic `401 Invalid email or password`, never with `SequelizeDatabaseError` text.
- Log in only when exactly one user matches, never "the first returned row".

Example (illustrative, not a patch of Juice Shop's source):
```js
const user = await sequelize.query(
  'SELECT * FROM Users WHERE email = :email AND password = :hash AND deletedAt IS NULL',
  { replacements: { email, hash: hashPassword(password) }, model: User, plain: true }
)
if (!user) return res.status(401).send('Invalid email or password')
```

**Defence in depth:**
- Alert on SQL syntax (`'`, `--`, `OR 1=1`) in `email` and rate-limit `/rest/user/login`.
- Require TOTP for administrator accounts, so a bypassed password check alone gives no admin session.

**Verify the fix:**
1. Repeat the request with `{"email":"' OR 1=1--","password":"test"}`. Expected: `401`, no token, no `umail`.
2. Send a single quote as the email. Expected: a generic `400`/`401`, no `SQLITE_ERROR`; valid logins still work.

## References
- OWASP Top 10:2025 – A05 Injection
- CWE-89: Improper Neutralization of Special Elements used in an SQL Command
- MITRE ATT&CK T1190 Exploit Public-Facing Application (tactic: Initial Access): https://attack.mitre.org/techniques/T1190/
- OWASP SQL Injection Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- OWASP ASVS 5.0 – V1 Encoding and Sanitization
