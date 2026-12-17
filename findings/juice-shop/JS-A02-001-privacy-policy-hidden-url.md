---
id: JS-A02-001
title: Hidden endpoint revealed by highlighted words in the privacy policy (security through obscurity)
source: juice-shop
target: "Juice Shop v20.2.0 / #/privacy-security/privacy-policy and GET /we/may/also/instruct/you/to/refuse/all/reasonably/necessary/responsibility"
owasp: A02
cwe: CWE-656
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Samed
tools: Browser
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A02-001-1.png
  - evidence/juice-shop/JS-A02-001-2.png
  - evidence/juice-shop/JS-A02-001-3.png
---

## Summary
The privacy policy page hides a "secret" URL in its text: some words are marked with a special CSS class and glow
when the mouse moves over them. Joined together, they form the path of a hidden endpoint on the server. The endpoint
is protected only by not being linked anywhere, and its error page also discloses the server framework version and
internal file paths.

## Attack concept
Security through obscurity means relying on an attacker not knowing where something is, instead of controlling who
may access it. Anything sent to the browser (HTML, CSS, JavaScript) can be read by the user, so a hidden path, key
or feature in the front end is effectively public. Once found, an unprotected endpoint is open to everyone.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`), open http://127.0.0.1:3000 and log in (here with the test
   account `samed@juice-sh.op`).
2. Open **Account** → **Privacy & Security** → **Privacy Policy**
   (http://127.0.0.1:3000/#/privacy-security/privacy-policy).
3. Move the mouse slowly over the text. Some words glow when hovered, for example "reasonably necessary" in section
   B "Transfer Of Data" (evidence 1). In the page source these words are wrapped in `<span class="hot">`.
4. Reading all glowing words in order gives: "We may also" – "instruct you" – "to refuse all" –
   "reasonably necessary" – "responsibility".
5. Turn the words into a path, one word per segment, and open
   http://127.0.0.1:3000/we/may/also/instruct/you/to/refuse/all/reasonably/necessary/responsibility.
   The server recognises the route. In this Docker build the image it should serve is missing, so it answers with an
   Express 404 page (evidence 2).
6. Back in the shop, the notification "You successfully solved a challenge: Privacy Policy Inspection" appears
   (evidence 3).

Request used:
```http
GET /we/may/also/instruct/you/to/refuse/all/reasonably/necessary/responsibility HTTP/1.1
Host: 127.0.0.1:3000
```

The same request without a session cookie gives the same response, so the endpoint does not check
authentication.

## Evidence
![Highlighted word in the privacy policy](../../evidence/juice-shop/JS-A02-001-1.png)

![Hidden endpoint opened, Express error page](../../evidence/juice-shop/JS-A02-001-2.png)

![Challenge solved notification](../../evidence/juice-shop/JS-A02-001-3.png)

## Impact
The hidden route is reachable by anyone who reads the page carefully, without login. In this case it only serves a
"thank you" image, so the direct data exposure is small. The 404 page adds information an attacker can use: the
framework and version ("Express ^4.22.1") and the absolute path `/juice-shop/frontend/dist/frontend/assets/private/`,
which reveals the server's folder layout and the existence of a `private` assets folder. Confidentiality is affected
at a low level and nothing can be changed (`C:L/I:N/A:N`). The real problem is the design pattern: anything protected
only by being hidden in the front end is not protected.

## Detection
Read front-end sources for unusual CSS classes, hidden elements, comments and hard-coded paths, and try any path
they suggest. Spidering tools and content discovery (OWASP ZAP, ffuf) find unlinked routes. Request a resource that
does not exist and check whether the error page shows versions or file paths.

## Mitigation
Do not hide resources in front-end code. Anything that must stay private needs server-side authentication and
authorisation. Configure the production error handler to return a generic message without stack details, framework
version or file system paths (in Express: a custom error handler and `NODE_ENV=production`), and remove the
`X-Powered-By` style version banners. See the OWASP Error Handling Cheat Sheet and WSTG-INFO-08 (Fingerprint Web
Application Framework).

**Root cause:** The route relies on being unlinked (its path only "hidden" in `<span class="hot">` words) instead of an
access check, and the default Express error handling sends the framework version and absolute file paths to the client.

**Fix:**
- Decide whether the route is needed: if not, remove it and the `hot` markers from the policy page; if it is, put it
  behind the same authentication and authorisation middleware as other private resources.
- Replace the default 404 and error handlers with custom ones that return a short generic page without paths, and run
  the server with `NODE_ENV=production`.
- Remove the version string (`Express ^4.22.1`) from error pages and disable the `X-Powered-By` header.

Example (illustrative, not a patch of Juice Shop's source):
```js
app.disable('x-powered-by')
app.use((req, res) => res.status(404).send('Not found'))   // after all routes
app.use((err, req, res, next) => {
  logger.error({ path: req.path, stack: err.stack })        // details stay in the server log
  res.status(500).send('Something went wrong')
})
```

**Defence in depth:**
- Add content discovery (a ZAP spider or an ffuf word list run) to release checks, so unlinked routes are found before
  an attacker finds them.

**Verify the fix:**
1. Repeat step 5 without a session: the response is 401/403 (or a plain 404 if the route was removed).
2. Check the body and headers of that response: no Express version, no `/juice-shop/...` path and no `X-Powered-By`.

## References
- OWASP Top 10:2025 – A02 Security Misconfiguration (Juice Shop category "Security through Obscurity", mapped in
  `data/juice-shop-challenges.json`)
- CWE-656: Reliance on Security Through Obscurity
- CWE-209: Generation of Error Message Containing Sensitive Information (version and path on the 404 page; the
  general error-handling weakness is covered in JS-A10-001)
- OWASP Error Handling Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html
- OWASP WSTG – WSTG-INFO-08 Fingerprint Web Application Framework
- OWASP ASVS 5.0 – V13 Configuration
