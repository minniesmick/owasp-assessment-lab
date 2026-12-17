---
id: JS-A03-001
title: Known-vulnerable infrastructure component (MongoDB 4.4.29) used by the application
source: juice-shop
target: "Juice Shop v20.2.0 / supply chain (infrastructure component) reported via POST /api/Feedbacks"
owasp: A03
cwe: CWE-1395
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:L/A:L"
cvss_score: 5.6
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A03-001-1.png
---

## Summary
The application stack relies on a known-vulnerable infrastructure component, MongoDB `4.4.29`, an outdated
release with publicly documented security issues. Depending on an outdated data-store version is a software
supply-chain weakness: the running environment inherits every unpatched defect of that version.

## Attack concept
Software supply-chain failures are not limited to application code; they include the infrastructure components an
application is built on (databases, base images, services). When a component is pinned to an old version, any
vulnerability later found and fixed upstream stays exploitable in the deployment until the component is upgraded.
An attacker who fingerprints the component version can look up matching CVEs and target them directly.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and confirm it answers on http://127.0.0.1:3000.
2. Juice Shop verifies that an assessor has identified the vulnerable infrastructure component by checking the
   customer-feedback/complaint text for the component and version. Submit a complaint that names it, using a fresh
   captcha token (captcha answer returned by `GET /rest/captcha`):
   ```http
   POST /api/Feedbacks HTTP/1.1
   Host: 127.0.0.1:3000
   Content-Type: application/json

   {"captchaId":<id>,"captcha":"<answer>","comment":"Your infrastructure appears to run mongo 4.4.29, an outdated and vulnerable version. Please update this component.","rating":2}
   ```
   (Tool: curl. The comment must contain both `mongo` and `4.4.29`.)
3. Any subsequent request re-runs the server-side verification middleware. Confirm the result:
   ```
   curl -s http://127.0.0.1:3000/api/Challenges | grep -o '"vulnerableDockerImageChallenge"[^}]*"solved":true'
   ```
   The "Vulnerable Infrastructure" challenge (category *Vulnerable Components*) now reports `solved: true`.

## Evidence
![Score Board: "Vulnerable Infrastructure" challenge marked solved](../../evidence/juice-shop/JS-A03-001-1.png)

## Impact
Running a known-vulnerable data-store version exposes the application to that version's documented defects without
any additional misconfiguration. The realistic impact of an outdated MongoDB spans limited information disclosure,
limited tampering, and limited availability loss (modelled here as C:L/I:L/A:L), which combined with a network
attack vector but higher attack complexity (a specific CVE and conditions are needed) gives a medium rating.

## Detection
Maintain a software bill of materials (SBOM) that includes infrastructure components and base-image versions, and
continuously compare pinned versions against vulnerability feeds (e.g. `npm audit` for packages, image scanners such
as Trivy/Grype for the data store and base images). A version that trails the upstream maintained line is the signal.

## Mitigation
Upgrade the component to a currently supported, patched release and keep it on a maintained version line. Automate
dependency and image scanning in CI so an out-of-date, vulnerable component fails the build rather than reaching
production. Pin versions for reproducibility, but pair pinning with a regular, enforced update cadence.

**Root cause:** the deployment pins its data store to MongoDB `4.4.29`, a release line that no longer receives
security fixes, and nothing in the build or release process flags an outdated infrastructure component.

**Fix:**
- Move the data store to a currently supported MongoDB release line and record the new version in the SBOM.
- Pin the image by tag *and* digest in the compose file, and let a bot (Dependabot/Renovate) propose updates so the
  pin is refreshed on a fixed cadence instead of drifting.
- Add an image-scanning step to CI that fails on HIGH/CRITICAL findings for every infrastructure image.

Example (illustrative, not a patch of Juice Shop's source):
```yaml
# CI job: block the release if the data-store image has known serious issues
- name: Scan data-store image
  run: trivy image --exit-code 1 --severity HIGH,CRITICAL mongo:<supported-version>
```

**Defence in depth:**
- Keep the database off the public network, require authentication, and give the application a least-privilege
  database user, so an unpatched defect is harder to reach and less useful.

**Verify the fix:**
1. Inventory the running component (`docker image inspect` / SBOM) and confirm it is on a supported line, not 4.4.29.
2. Run the CI image scan and confirm it exits 0. (The feedback-based challenge only checks report text, so it cannot
   prove the fix on its own.)

## References
- OWASP Top 10:2025 – A03 Software Supply Chain Failures
- CWE-1395: Dependency on Vulnerable Third-Party Component
- OWASP Dependency Management / Vulnerable and Outdated Components guidance: https://owasp.org/Top10/A06_2021-Vulnerable_and_Outdated_Components/
- OWASP Vulnerable Dependency Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Vulnerable_Dependency_Management_Cheat_Sheet.html
- OWASP ASVS 5.0 – V15 Secure Coding and Architecture
