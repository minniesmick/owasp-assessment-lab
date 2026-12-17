---
id: JS-A03-003
title: Dependency typosquatting imposters in the npm backend and the frontend bundle
source: juice-shop
target: "Juice Shop v20.2.0 / dependency supply chain, reported via POST /api/Feedbacks"
owasp: A03
cwe: CWE-829
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:L/A:L"
cvss_score: 5.6
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A03-003-1.png
  - evidence/juice-shop/JS-A03-003-2.png
---

## Summary
The project has been a victim of *typosquatting* on two fronts: a backend npm imposter named `epilogue-js`
(impersonating the legitimate `epilogue` package) and a frontend imposter named `ngy-cookie` (impersonating the
legitimate `ngx-cookie`). Pulling a look-alike package name is a classic software supply-chain attack vector.

## Attack concept
Typosquatting relies on a name that is one typo away from a popular, trusted package. If a developer (or an automated
tool) installs the imposter, arbitrary code from an attacker-controlled package runs inside the build and the
application with full project privileges. Because the dependency "looks" right at a glance, the malicious package can
persist unnoticed and is an effective way to compromise the software supply chain.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. The shop verifies that an assessor spotted each typosquatting culprit by matching the contact/feedback text.
   Report the backend npm imposter (fresh captcha answer from `GET /rest/captcha`):
   ```http
   POST /api/Feedbacks HTTP/1.1
   Host: 127.0.0.1:3000
   Content-Type: application/json

   {"captchaId":<id>,"captcha":"<answer>","comment":"One of your backend dependencies, epilogue-js, looks like a typosquat of the legitimate epilogue package. Worth double-checking.","rating":2}
   ```
3. Report the frontend imposter with a second feedback (fresh captcha again):
   ```http
   {"captchaId":<id>,"captcha":"<answer>","comment":"The frontend bundle ships ngy-cookie, which appears to be a typosquatting imposter of ngx-cookie. Please review your Angular deps.","rating":2}
   ```
   (Tool: curl. The comments must contain `epilogue-js` and `ngy-cookie` respectively.)
4. Verify via `GET /api/Challenges`: both "Legacy Typosquatting" and "Frontend Typosquatting" report `solved: true`.

## Evidence
![Score Board: "Legacy Typosquatting" (npm) solved](../../evidence/juice-shop/JS-A03-003-1.png)
![Score Board: "Frontend Typosquatting" (Angular) solved](../../evidence/juice-shop/JS-A03-003-2.png)

## Impact
A typosquatted dependency executes attacker-controlled code during install/build and at runtime, which can read
secrets, tamper with build output, or degrade availability (modelled as C:L/I:L/A:L with higher attack complexity,
since it depends on the imposter actually shipping a malicious payload). The consequence can escalate sharply if the
imposter is weaponised, so the real-world risk is at least medium.

## Detection
Compare every declared dependency name against the authoritative package it is meant to be, watch for near-miss
names, and lock dependencies to verified integrity hashes (`package-lock.json` with `--frozen-lockfile`). Registry
allow-lists and tools that flag newly introduced or low-reputation package names catch typosquats before install.

## Mitigation
Install only from vetted package names, enable lockfile integrity verification, and consider a private registry/proxy
that mirrors approved packages. Review dependency additions in code review specifically for look-alike names, and
remove the imposter packages (`epilogue-js`, `ngy-cookie`) in favour of the genuine ones.

**Root cause:** dependency names are added without verification, so the look-alike packages `epilogue-js` (backend)
and `ngy-cookie` (frontend) entered the manifests and nothing in review or CI checked them against the intended ones.

**Fix:**
- Replace `epilogue-js` with the genuine `epilogue` (or its maintained successor `finale-rest`) and `ngy-cookie` with
  `ngx-cookie`, then regenerate both lockfiles.
- Install only with `npm ci` from the committed lockfile, so names, versions and integrity hashes cannot change
  silently.
- Resolve packages through a vetted internal mirror and require a reviewer sign-off (e.g. CODEOWNERS on `package.json`)
  for every new dependency.

Example (illustrative, not a patch of Juice Shop's source):
```ini
# .npmrc – pull only through the vetted mirror and skip install-time scripts
registry=https://npm-mirror.internal.example/
ignore-scripts=true
```

**Defence in depth:**
- Run builds without access to production secrets, so a malicious install script has little to steal.

**Verify the fix:**
1. `npm ls epilogue-js` (backend) and `npm ls ngy-cookie` (frontend) return no results.
2. Both lockfiles list only the genuine package names with `integrity` hashes, and `npm ci` succeeds against the mirror.

## References
- OWASP Top 10:2025 – A03 Software Supply Chain Failures
- CWE-829: Inclusion of Functionality from Untrusted Control Sphere
- OWASP Software Component Verification Standard (SCVS): https://owasp.org/www-project-software-component-verification-standard/
- OWASP Software Supply Chain Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Software_Supply_Chain_Security_Cheat_Sheet.html
- OWASP ASVS 5.0 – V15 Secure Coding and Architecture
