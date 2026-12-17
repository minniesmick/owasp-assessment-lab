---
id: JS-A05-004
title: UNION SQL injection in product search discloses the database schema
source: juice-shop
target: "Juice Shop v20.2.0 / GET /rest/products/search?q="
owasp: A05
cwe: CWE-89
severity: high
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N"
cvss_score: 7.5
tester: Alper
tools: Browser, DevTools, curl
date: 2026-12-01
status: confirmed
evidence:
  - evidence/juice-shop/JS-A05-004-1.png
  - evidence/juice-shop/JS-A05-004-2.png
---

## Summary
The product search parameter `q` is vulnerable to SQL injection. Without logging in, a visitor can add their own
query with `UNION SELECT` and read the structure of the whole database.

## Attack concept
In a UNION-based SQL injection the attacker closes the original query and appends a second `SELECT`. Its rows are
returned together with the normal results. The second query must return the same number of columns. In SQLite, the
table definitions are stored in `sqlite_master`.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`). No login is needed.
2. Open http://127.0.0.1:3000/rest/products/search?q='))  The server answers with `500` and
   `SQLITE_ERROR: near ")": syntax error`, which shows that the input becomes part of the query.
3. Send the request below. The response is `200` and its rows contain the `CREATE TABLE` statements.
4. To read the result, run the request from DevTools → Console with `fetch` and print the `id` field of each row.

Request used:
```http
GET /rest/products/search?q=qwert'))%20UNION%20SELECT%20sql,'2','3','4','5','6','7','8','9'%20FROM%20sqlite_master-- HTTP/1.1
Host: 127.0.0.1:3000
```

`qwert` matches no product, `'))` closes the string and both parentheses, the nine columns match the product query,
and `--` comments out the rest. The response lists 22 tables. The `Users` table has columns such as `email`,
`password`, `role` and `totpSecret`. Juice Shop reports the "Database Schema" challenge as solved.

## Evidence
![Database error caused by the closing characters](../../evidence/juice-shop/JS-A05-004-1.png)

![Table definitions printed in the console](../../evidence/juice-shop/JS-A05-004-2.png)

## Impact
The attacker learns every table and column name, which makes further queries precise. The same injection point
accepts an arbitrary `SELECT`, so confidentiality is rated high (`C:H`). User records were not extracted in this
test. No write access or effect on availability was tested (`I:N/A:N`).

## Detection
Send quote and parenthesis characters in search parameters and watch for database errors. In production, alert on
SQL keywords such as `UNION SELECT` and `sqlite_master` in request parameters.

## Mitigation
Use parameterized queries for the search term. Return a generic error message without database details, and give
the application's database account only the access it needs.

**Root cause:** The search handler inserts the `q` value into the SQL `LIKE` pattern by string concatenation, so
`'))` closes the string and both parentheses and the appended `UNION SELECT ... FROM sqlite_master` runs.

**Fix:**
- Bind the search term as a parameter and build the `%...%` wildcard in code, not in the SQL text (Sequelize
  `replacements`, or `Op.like` through the model API).
- Accept `q` only as a string of limited length (e.g. 100 characters).
- Return a generic error without `SQLITE_ERROR` text when the query fails.

Example (illustrative, not a patch of Juice Shop's source):
```js
const q = String(req.query.q ?? '').slice(0, 100)
const products = await sequelize.query(
  'SELECT * FROM Products WHERE (name LIKE :pattern OR description LIKE :pattern) AND deletedAt IS NULL',
  { replacements: { pattern: `%${q}%` }, model: Product, mapToModel: true }
)
```

**Defence in depth:**
- Return only known product fields with their expected types; the schema text came back in the numeric `id` field.
- Alert on `UNION SELECT` and `sqlite_master` in request parameters.

**Verify the fix:**
1. Open `/rest/products/search?q='))`. Expected: an empty result or generic error, no `SQLITE_ERROR`.
2. Repeat the `UNION SELECT` request. Expected: no row contains `CREATE TABLE`; a search for `apple` still works.

## References
- OWASP Top 10:2025 – A05 Injection
- CWE-89: Improper Neutralization of Special Elements used in an SQL Command
- MITRE ATT&CK T1190 Exploit Public-Facing Application (tactic: Initial Access): https://attack.mitre.org/techniques/T1190/
- MITRE ATT&CK T1213.006 Data from Information Repositories: Databases (tactic: Collection): https://attack.mitre.org/techniques/T1213/006/
- OWASP SQL Injection Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- OWASP ASVS 5.0 – V1 Encoding and Sanitization
