---
id: PS-A01-001
title: Admin panel disclosed in robots.txt has no access control
source: portswigger
target: "PortSwigger lab: Unprotected admin functionality — https://portswigger.net/web-security/access-control/lab-unprotected-admin-functionality"
owasp: A01
cwe: CWE-284
severity: critical
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
cvss_score: 9.1
tester: Elif
tools: Browser
date: 2026-12-02
status: confirmed
evidence:
  - evidence/portswigger/PS-A01-001-1.png
  - evidence/portswigger/PS-A01-001-2.png
---

## Summary
The lab application has an admin panel at an unguessable-looking URL, but that URL is listed in `robots.txt`, and the
panel itself performs no authentication or authorization check at all. Anyone who requests the URL directly reaches
full administrative functionality, including deleting other users' accounts.

## Attack concept
"Security through obscurity" — relying on a URL being hard to guess instead of actually checking who is allowed to
use it — is not access control. Anything meant to keep a page private must be enforced server-side (e.g. requiring a
valid admin session), because an unguessable path can still be discovered: here, trivially, through `robots.txt`,
which exists specifically to tell web crawlers which paths to avoid, and therefore often lists exactly the paths an
operator wanted to keep unlisted.

## Steps to reproduce
1. Open the lab instance's `robots.txt`:
   ```text
   https://<lab-id>.web-security-academy.net/robots.txt
   ```
   It contains:
   ```text
   User-agent: *
   Disallow: /administrator-panel
   ```
2. Without logging in or holding any session, open:
   ```text
   https://<lab-id>.web-security-academy.net/administrator-panel
   ```
   The admin panel loads directly and lists the application's users (`wiener`, `carlos`), each with a **Delete**
   link.
3. Click **Delete** next to `carlos`. The response confirms "User deleted successfully!" and the lab's status
   changes from "Not solved" to "Solved".

## Evidence
![Admin panel, reached with no authentication, listing users with delete links](../../evidence/portswigger/PS-A01-001-1.png)

![Lab marked "Solved" after deleting the carlos account through the unprotected panel](../../evidence/portswigger/PS-A01-001-2.png)

## Impact
Anyone who finds the admin path — here, simply by reading `robots.txt` — gets full administrative control with no
credentials at all: full confidentiality and integrity impact, no privileges or user interaction required. In this
lab the demonstrated action is deleting a user account, but the same missing check would apply to any other admin
action exposed on the same panel.

## Detection
Check whether administrative paths require an authenticated, authorized session by requesting them directly, with no
session and with a low-privilege session. Review `robots.txt`, sitemap files, JavaScript bundles and other
client-visible sources for paths that look administrative, since they are a common first place an attacker looks,
not an effective way to hide something.

## Mitigation
Enforce authentication and role-based authorization on the server for every administrative route and the API calls
behind it, independent of whether the URL is "hidden". Never rely on a path being absent from `robots.txt`,
navigation menus, or client-side route guards as the actual access control.

## References
- OWASP Top 10:2025 – A01 Broken Access Control
- CWE-284: Improper Access Control
- Related finding: `JS-A01-001` (Juice Shop admin section reachable in a comparable way)
- OWASP Access Control Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
