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

## References
- OWASP Top 10:2025 – A03 Software Supply Chain Failures
- CWE-1357: Reliance on Insufficiently Trustworthy Component
- npm advisory: eslint-scope compromised package (2018-07-12)
