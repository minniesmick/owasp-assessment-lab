---
id: JS-A09-001
title: Metrics endpoint exposed without authentication
source: juice-shop
target: "Juice Shop v20.2.0 / GET /metrics"
owasp: A09
cwe: CWE-497
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Alper
tools: Browser, curl
date: 2026-12-01
status: confirmed
evidence:
  - evidence/juice-shop/JS-A09-001-1.png
---

## Summary
The Prometheus metrics endpoint `/metrics` is readable by anyone without logging in. It discloses internal
information about the application and its business activity.

## Attack concept
Monitoring systems collect statistics from an application through a metrics endpoint. The endpoint is meant for
internal use. When it is reachable by any visitor, an attacker can use it for reconnaissance without sending any
malicious input.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`).
2. Without logging in, open http://127.0.0.1:3000/metrics in a browser.
3. The server answers with the metrics in plain text.

Request used:
```http
GET /metrics HTTP/1.1
Host: 127.0.0.1:3000
```

The response is `200 OK` with content type `text/plain; version=0.0.4`. It includes, among others:

- `juiceshop_version_info` (application version 20.2.0)
- `nodejs_version_info` (Node.js v24.19.0)
- `juiceshop_users_registered_total` and registered users by type
- `juiceshop_orders_placed_total`
- `juiceshop_wallet_balance_total`

## Evidence
![Metrics page opened without login](../../evidence/juice-shop/JS-A09-001-1.png)

## Impact
An unauthenticated visitor learns the exact software versions, which helps to look up known vulnerabilities. The
visitor also sees user, order and wallet totals, which are business data. No individual user records were seen and
nothing can be changed, so only confidentiality is affected, at a low level (`C:L/I:N/A:N`).

## Detection
Request `/metrics` without a session during testing. In production, review access logs for requests to `/metrics`
from addresses other than the monitoring server, and alert on them.

## Mitigation
Require authentication for the endpoint, or serve it only on an internal interface that the monitoring system can
reach. See the OWASP Logging Cheat Sheet and the Prometheus security documentation.

**Root cause:** The Prometheus exporter is mounted on the public application listener at `/metrics` with no access
control, so internal monitoring data is served to the same audience as the shop itself.

**Fix:**
- Move the metrics route to a separate listener bound to `127.0.0.1` or an internal network interface, and remove
  `/metrics` from the public app.
- If it must stay on the public port, require a bearer token or mutual TLS that only Prometheus holds (scrape
  configs support `authorization` and `tls_config`).
- Keep business totals (users, orders, wallet balance) on an internal dashboard rather than in scraped series.

Example (illustrative, not a patch of Juice Shop's source):
```js
const metricsApp = express()
metricsApp.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})
metricsApp.listen(9464, '127.0.0.1')   // not reachable from outside the host
```

**Defence in depth:**
- Deny `/metrics` at the reverse proxy for external traffic, and alert on requests from other than the monitoring
  server.

**Verify the fix:**
1. Without logging in, open http://127.0.0.1:3000/metrics. Expected: `401` or `404`, no `juiceshop_version_info`.
2. Scrape from the Prometheus server with its credentials. Expected: the target is up.

## References
- OWASP Top 10:2025 – A09 Security Logging & Alerting Failures
- CWE-497: Exposure of Sensitive System Information to an Unauthorized Control Sphere
- MITRE ATT&CK T1592.002 Gather Victim Host Information: Software (tactic: Reconnaissance), covers the disclosed software versions: https://attack.mitre.org/techniques/T1592/002/
- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- Prometheus security model: https://prometheus.io/docs/operating/security/
- OWASP ASVS 5.0 – V13 Configuration
