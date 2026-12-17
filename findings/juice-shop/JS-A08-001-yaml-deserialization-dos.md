---
id: JS-A08-001
title: Insecure YAML deserialization in file upload enables a resource-exhaustion DoS (YAML bomb)
source: juice-shop
target: "Juice Shop v20.2.0 / POST /file-upload (.yml complaint attachment)"
owasp: A08
cwe: CWE-502
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H"
cvss_score: 6.5
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A08-001-1.png
---

## Summary
The complaint file-upload endpoint deserializes uploaded YAML (`.yml`/`.yaml`) by loading it and stringifying the
result, with no bound on the expanded size. A small "YAML bomb" that uses anchors and aliases to expand
exponentially forces the server to build an enormous string, exhausting resources and causing a denial of service.

> Note: Juice Shop disables this challenge on Docker by default (`disabledEnv: Docker`, gated by `safetyMode`), because
> it is resource-intensive. This finding was produced on the same pinned image started with the challenge enabled
> (`NODE_CONFIG={"challenges":{"safetyMode":"disabled"}}`); see the reproduction note below. All other settings are the
> standard build.

## Attack concept
Deserializing untrusted, structured input is dangerous when the parser can be driven to consume unbounded resources.
YAML supports anchors (`&a`) and aliases (`*a`); nesting aliases that each reference the previous level produces a
structure that is tiny on disk but expands exponentially when materialised (here, when the loaded object is converted
back to a JSON string). The server spends all available CPU/memory on one request — a classic data-integrity/
availability failure from trusting the shape and size of deserialized data.

## Steps to reproduce
1. Start Juice Shop locally on the pinned image with the challenge enabled (it is disabled on Docker by default):
   ```
   docker compose -f docker-compose.yml -f override.yml up -d --force-recreate
   # override.yml sets: environment: ['NODE_CONFIG={"challenges":{"safetyMode":"disabled"}}']
   ```
   Confirm it answers on http://127.0.0.1:3000.
2. Log in with any account (the complaint upload requires authentication) and keep the bearer token.
3. Create a YAML bomb — a value anchored and aliased through several nested levels so it expands exponentially:
   ```yaml
   a: &a ["lol","lol","lol","lol","lol","lol","lol","lol","lol"]
   b: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a]
   c: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b]
   # ... repeated down to k, each level referencing the previous one nine times
   ```
4. Upload it to the complaint endpoint as a `.yml` file (Tool: curl):
   ```
   curl -s -X POST http://127.0.0.1:3000/file-upload -H "Authorization: Bearer <token>" -F "file=@bomb.yml;type=application/x-yaml"
   ```
   The server responds `503` ("Sorry, we are temporarily not available!") because the expansion aborts with an
   "Invalid string length" / execution-timeout error while handling the request.
5. Verify via `GET /api/Challenges`: the "Memory Bomb" challenge (category *Insecure Deserialization*) reports
   `solved: true`.

## Evidence
![Score Board: "Memory Bomb" (Insecure Deserialization) challenge marked solved](../../evidence/juice-shop/JS-A08-001-1.png)

## Impact
An authenticated user can submit a few hundred bytes of YAML that force the server to attempt to build a multi-gigabyte
string, consuming CPU and memory and making the service unavailable to other users (availability: high; no direct
confidentiality or integrity impact). Only a low-privilege account is required and the request is remote and
low-complexity, giving a medium rating. On this build a per-request VM timeout contained the damage to a failed
request, but the underlying unbounded deserialization is the defect. (The same endpoint also exposes the related
RCE-DoS challenges in this category, likewise disabled on Docker by default.)

## Detection
Upload a small anchor/alias-expansion YAML and observe whether the request consumes disproportionate time/memory or
returns a 503/timeout. In code review, check that any YAML/structured-data parsing of user input uses a safe schema,
disables or bounds alias expansion, and caps input and output size, rather than loading and stringifying arbitrary
structures.

## Mitigation
Avoid deserializing untrusted YAML at all where possible. If it is required, parse with a safe schema that rejects or
limits anchors/aliases, enforce strict input-size and output-size/time limits, and run parsing with a hard resource
cap. Do not convert arbitrary deserialized structures to strings without a size bound. Keep the challenge's own
`safetyMode` gate in production-like deployments.

**Root cause:** `POST /file-upload` loads untrusted `.yml` uploads and stringifies the result with no limit on alias
expansion, input size, output size or processing time.

**Fix:**
- Stop accepting YAML for complaints: the feature only needs PDF and ZIP (see JS-A06-004).
- If YAML must be parsed, use a parser setting that caps alias expansion, limit the input size, and abort when the
  serialised output passes a size bound.
- Parse in a worker with a time limit and memory cap, so one upload cannot block the event loop.

Example (illustrative, not a patch of Juice Shop's source):
```js
const YAML = require('yaml')
if (buf.length > 10 * 1024) throw new Error('YAML file too large')          // input cap
const doc = YAML.parse(buf.toString('utf8'), { maxAliasCount: 50 })    // throws on alias bombs
const out = JSON.stringify(doc)
if (out.length > 100 * 1024) throw new Error('YAML expands too far')       // output cap
```

**Defence in depth:**
- Set container CPU/memory limits and rate-limit uploads; alert on spikes of `503` responses from `/file-upload`.

**Verify the fix:**
1. Upload `bomb.yml` again: the request is rejected quickly with a `400`/`415`, not a `503`.
2. While it is processed, another request (e.g. `GET /rest/products/search?q=`) still returns `200` promptly.

## References
- OWASP Top 10:2025 – A08 Software or Data Integrity Failures
- CWE-502: Deserialization of Untrusted Data
- OWASP Deserialization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html
- OWASP Denial of Service Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Denial_of_Service_Cheat_Sheet.html
- OWASP ASVS 5.0 – V1 Encoding and Sanitization
