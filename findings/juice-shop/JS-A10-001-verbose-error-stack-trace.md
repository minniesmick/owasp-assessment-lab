---
id: JS-A10-001
title: Unhandled request path returns a detailed error with stack trace
source: juice-shop
target: "Juice Shop v20.2.0 / GET /rest/1234"
owasp: A10
cwe: CWE-209
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Elif
tools: Browser, DevTools
date: 2026-12-02
status: confirmed
evidence:
  - evidence/juice-shop/JS-A10-001-1.png
  - evidence/juice-shop/JS-A10-001-2.png
---

## Summary
Requesting a path under `/rest/` that the application does not handle (here `/rest/1234`) makes the server answer with
`500` and a full error page. The page names the framework version and prints a stack trace with internal file paths. An
unauthenticated visitor can see this information.

## Attack concept
A well-designed application catches unexpected conditions and shows the user a short, generic message while the details
go to a server log. When error handling is missing or inconsistent, the default error page of the framework is sent to the
client instead. Such a page can reveal software versions, file names and the code structure, which helps an attacker
plan further attacks.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. In the browser address bar, open `http://127.0.0.1:3000/rest/1234` (a path that does not exist).
3. The browser shows an error page with status `500`. The Score Board reports that the "Error Handling" challenge is solved.

Request used:
```http
GET /rest/1234 HTTP/1.1
Host: 127.0.0.1:3000
```

The page title reads "OWASP Juice Shop (Express ^4.22.1)". The message is `Error: Unexpected path: /rest/1234`,
followed by a stack trace that lists internal files such as `/juice-shop/build/routes/angular.js`,
`/juice-shop/build/lib/utils.js`, `/juice-shop/build/routes/verify.js` and `/juice-shop/build/lib/insecurity.js`
and files under `/juice-shop/node_modules/express/lib/router/`.

Only this one path was tested. Other paths may behave differently.

## Evidence
![Error page for /rest/1234 with stack trace](../../evidence/juice-shop/JS-A10-001-1.png)

![Score Board banner: Error Handling challenge solved](../../evidence/juice-shop/JS-A10-001-2.png)

## Impact
The error page discloses the framework name and version, the installation directory and the names of internal source
files. This gives limited help to an attacker (for example to look up known issues for the named version) but does not
by itself give access to data. Confidentiality is therefore rated low (`C:L`). No integrity or availability impact was
observed. No privileges or user interaction are needed (`PR:N/UI:N`).

## Detection
Request unknown paths and invalid input and look for `500` responses with stack traces or framework names in the body. A
code review checks that errors are caught and mapped to generic messages. In production, send detailed errors to a log
and alert on repeated `500` responses from one client.

## Mitigation
Add a central error handler that returns a short, generic message to the client and writes the details to a server log.
Run the application in production mode so the framework does not print stack traces. Remove version information from
responses where possible.

## References
- OWASP Top 10:2025 – A10 Mishandling of Exceptional Conditions
- CWE-209: Generation of Error Message Containing Sensitive Information
- OWASP Error Handling Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html
