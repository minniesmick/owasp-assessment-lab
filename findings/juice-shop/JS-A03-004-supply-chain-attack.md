---
id: JS-A03-004
title: Exposure to the eslint-scope supply-chain compromise (leaked npm credentials)
source: juice-shop
target: "Juice Shop v20.2.0 / build dependency chain, reported via POST /api/Feedbacks"
owasp: A03
cwe: CWE-1357
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N"
cvss_score: 5.9
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A03-004-1.png
---

## Summary
The project is exposed to the well-documented **eslint-scope** supply-chain compromise (npm advisory
`npm:eslint-scope:20180712`, GitHub `eslint-scope/issues/39`). In that 2018 incident a malicious version of the
`eslint-scope` package was published that exfiltrated developers' npm credentials, putting any credentials present in
the affected build environment at risk.

## Attack concept
A supply-chain attack compromises a trusted, widely used dependency at its source, so every downstream project that
installs the affected version runs the attacker's code. The eslint-scope case stole `~/.npmrc` auth tokens, which an
attacker can then use to publish further malicious package versions — a self-propagating compromise. The danger is to
*credentials in the build environment*, not just the application's runtime.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. The shop verifies that an assessor can point the development team to the original report / identifier of the
   vulnerability. Report it through the contact/feedback form (fresh captcha answer from `GET /rest/captcha`):
   ```http
   POST /api/Feedbacks HTTP/1.1
   Host: 127.0.0.1:3000
   Content-Type: application/json

   {"captchaId":<id>,"captcha":"<answer>","comment":"Heads up: your build may be hit by the eslint-scope supply chain incident (npm:eslint-scope:20180712). Rotate any exposed npm tokens.","rating":2}
   ```
   (Tool: curl. The comment must contain the identifier `npm:eslint-scope:20180712` or `eslint-scope/issues/39`.)
3. Verify via `GET /api/Challenges`: the "Supply Chain Attack" challenge now reports `solved: true`.

## Evidence
![Score Board: "Supply Chain Attack" challenge marked solved](../../evidence/juice-shop/JS-A03-004-1.png)

## Impact
If the compromised dependency version is (or was) present in the build, npm authentication tokens and other secrets in
the build environment can be exfiltrated (confidentiality: high). Stolen publish tokens let an attacker poison further
releases. Exploitation depends on the specific version having been installed, so attack complexity is high, giving a
medium rating; the confidentiality consequence on a hit is severe.

## Detection
Audit the lockfile for the affected `eslint-scope` version range, monitor advisory feeds (GitHub Advisory Database,
npm security advisories) for compromised-package notices, and treat any build that installed a flagged version as a
credential-exposure incident. CI secret-scanning and short-lived, scoped build tokens limit the blast radius.

## Mitigation
Pin to known-good versions via an integrity-checked lockfile, rotate any npm/CI credentials that could have been
exposed, and run builds with least-privilege, short-lived tokens that cannot publish. Use a vetting proxy/registry so
a newly compromised upstream version is not pulled automatically.

**Root cause:** the build trusts whatever version the registry serves for a transitive dev dependency, and build
environments hold long-lived npm tokens that a compromised package such as `eslint-scope` 3.7.2 can read and exfiltrate.

**Fix:**
- Confirm the lockfile never resolves the malicious `eslint-scope` 3.7.2; if it does, force a clean version with an
  `overrides` entry and regenerate the lockfile.
- Treat any build that installed it as an incident: revoke and reissue every npm and CI token present on that machine.
- Give CI read-only, short-lived tokens; publish only from a separate, protected job with a granular token and 2FA.

**Defence in depth:**
- Keep no `~/.npmrc` publish token on developer or build machines, and enable secret scanning on the repository.
- Subscribe to advisory feeds so a newly compromised upstream version is blocked at the mirror before it is pulled.

**Verify the fix:**
1. `npm ls eslint-scope` lists no 3.7.2 instance.
2. `npm whoami` with each old token fails after rotation.
3. A `npm publish` attempt using the CI build token is refused by the registry.

## References
- OWASP Top 10:2025 – A03 Software Supply Chain Failures
- CWE-1357: Reliance on Insufficiently Trustworthy Component
- npm advisory: eslint-scope compromised package (2018-07-12)
- OWASP Software Supply Chain Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Software_Supply_Chain_Security_Cheat_Sheet.html
- OWASP Secrets Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- OWASP ASVS 5.0 – V15 Secure Coding and Architecture
