---
id: JS-A03-002
title: Direct dependency with a known high-severity vulnerability (express-jwt 0.1.3)
source: juice-shop
target: "Juice Shop v20.2.0 / package.json direct dependency, reported via POST /api/Feedbacks"
owasp: A03
cwe: CWE-1395
severity: high
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:L/A:N"
cvss_score: 8.2
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A03-002-1.png
---

## Summary
The application declares `express-jwt` version `0.1.3` as a direct dependency in `package.json`. This version has a
known high-severity authorization-bypass vulnerability (CVE-2020-15084): when `algorithms` is not enforced during
verification, the middleware can treat an unauthenticated request as authenticated, defeating access control.

## Attack concept
Using a dependency with a published, high-severity vulnerability means the application ships the flaw itself. For an
authentication/authorization library like `express-jwt`, the bug directly affects who is allowed in: the known issue
lets a request bypass the signature/algorithm check, so an attacker can reach protected routes without valid
credentials. No exploit needs to be written from scratch — the vulnerability and its conditions are public.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. Confirm the pinned version. In the shipped container, `package.json` lists:
   ```
   "express-jwt": "0.1.3",
   ```
   (Observed directly in the application's `package.json`; also one of the dependencies the shop expects to be
   reported for this challenge.)
3. Report the vulnerable direct dependency through the contact/feedback form, naming the exact library and version
   (fresh captcha answer from `GET /rest/captcha`):
   ```http
   POST /api/Feedbacks HTTP/1.1
   Host: 127.0.0.1:3000
   Content-Type: application/json

   {"captchaId":<id>,"captcha":"<answer>","comment":"Your package.json pins express-jwt 0.1.3, a direct dependency with a known high-severity authorization bypass. Please upgrade it.","rating":2}
   ```
   (Tool: curl. The comment must contain both `express-jwt` and `0.1.3`.)
4. Verify via `GET /api/Challenges`: the "Vulnerable Library" challenge now reports `solved: true`.

## Evidence
![Score Board: "Vulnerable Library" challenge marked solved](../../evidence/juice-shop/JS-A03-002-1.png)

## Impact
A high-severity flaw in the JWT authentication middleware can allow an unauthenticated network attacker to bypass
authorization and access protected functionality/data (confidentiality: high; some integrity impact where the
bypassed routes allow changes). The attack is remote, low-complexity, and needs no privileges or user interaction,
giving a high score.

## Detection
Run `npm audit` / `osv-scanner` against the lockfile in CI and fail on high-severity advisories. Track direct
dependencies in an SBOM and subscribe to advisories for security-sensitive libraries (authentication, crypto,
serialization) in particular.

## Mitigation
Upgrade `express-jwt` to a fixed, maintained release and always pass an explicit `algorithms` allow-list to the
verifier. More broadly, gate merges on an automated dependency-audit step so a dependency with a known high-severity
advisory cannot be introduced or left in place.

**Root cause:** `package.json` pins `express-jwt` `0.1.3`, a release affected by CVE-2020-15084 (no mandatory
algorithm allow-list), and no dependency-audit gate stops a known high-severity advisory from shipping.

**Fix:**
- Upgrade `express-jwt` to a current major release (6.0.0 and later make `algorithms` mandatory) and refresh the
  lockfile with `npm install` followed by `npm ci` in CI.
- Configure the middleware with the verification key and an explicit `algorithms` allow-list on every protected route.
- Add `npm audit --audit-level=high` (or `osv-scanner`) as a required CI check so the build fails on such advisories.

Example (illustrative, not a patch of Juice Shop's source):
```js
const { expressjwt } = require('express-jwt')
app.use('/api', expressjwt({
  secret: publicKey,          // RS256 verification key
  algorithms: ['RS256'],      // explicit allow-list, never 'none'
  credentialsRequired: true
}))
```

**Defence in depth:**
- Enable automated dependency-update PRs and track security-sensitive libraries (auth, crypto, parsers) in the SBOM.

**Verify the fix:**
1. `npm ls express-jwt` shows the upgraded version, not `0.1.3`.
2. `npm audit --audit-level=high` exits 0.
3. A request to a protected route with a token that has no valid signature returns `401`.

## References
- OWASP Top 10:2025 – A03 Software Supply Chain Failures
- CWE-1395: Dependency on Vulnerable Third-Party Component
- CVE-2020-15084 – express-jwt authorization bypass
- OWASP Vulnerable Dependency Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Vulnerable_Dependency_Management_Cheat_Sheet.html
- OWASP ASVS 5.0 – V15 Secure Coding and Architecture
