# OWASP Top 10:2025 Coverage Map

Juice Shop = primary assessment target (all 10 categories).
PortSwigger Web Security Academy = deep-dive technical evidence.

| OWASP 2025 | PortSwigger topics | Juice Shop owner | Coverage |
|---|---|---|---|
| A01 Broken Access Control | Access control / IDOR, path traversal, CSRF, CORS, SSRF | Elif | strong — 4 JS, 1 PS |
| A02 Security Misconfiguration | Info disclosure, XXE, Host header, web cache poisoning, clickjacking | Samed | none yet |
| A03 Software Supply Chain Failures | — | Altay | strong — 5 JS, 0 PS |
| A04 Cryptographic Failures | JWT (partial) | Samed | none yet |
| A05 Injection | SQLi, NoSQLi, XSS, DOM-based, OS command injection, SSTI | Alper | strong — 5 JS, 1 PS (draft) |
| A06 Insecure Design | Business logic, race conditions, file upload | Altay | strong — 5 JS, 0 PS |
| A07 Authentication Failures | Authentication, OAuth, JWT | Elif | strong — 3 JS, 1 PS |
| A08 Software or Data Integrity Failures | Insecure deserialization, prototype pollution | Altay | weak — 1 JS, 0 PS (challenge disabled on Docker by default) |
| A09 Security Logging & Alerting Failures | — | Alper | medium — 3 JS, 0 PS |
| A10 Mishandling of Exceptional Conditions | Info disclosure via error messages | Elif | weak — 1 JS, 0 PS |

> Some mappings are judgement calls (e.g. XXE, JWT). Justify them in the paper's methodology section.
> Coverage counts as of 2026-12-02, computed from `findings/*.md` across `main` and the open finding pull requests
> (#12–#20). Will drift as soon as those PRs merge or new findings are added — recompute rather than hand-edit.
