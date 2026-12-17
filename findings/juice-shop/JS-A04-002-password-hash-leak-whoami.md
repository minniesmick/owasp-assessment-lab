---
id: JS-A04-002
title: Password hash returned by /rest/user/whoami through the fields parameter
source: juice-shop
target: "Juice Shop v20.2.0 / GET /rest/user/whoami?fields=id,email,password"
owasp: A04
cwe: CWE-200
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 4.3
tester: Samed
tools: Browser, Firefox DevTools (Network)
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A04-002-1.png
  - evidence/juice-shop/JS-A04-002-2.png
  - evidence/juice-shop/JS-A04-002-3.webp
---

## Summary
The `/rest/user/whoami` endpoint accepts a `fields` parameter that chooses which user attributes are returned.
It does not block the `password` attribute, so a logged-in user can get the stored password hash. The hash is an
unsalted MD5 value, which can be reversed quickly for weak passwords.

## Attack concept
APIs sometimes let the client pick the fields it wants in the response. If the server copies any requested field
from the database object without an allowlist, internal attributes such as password hashes are exposed. A leaked
hash is only as safe as the hashing algorithm: fast, unsalted hashes like MD5 can be matched against precomputed
tables or brute-forced in seconds.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000 in a browser.
2. Register a test account (Account → Login → "Not yet a customer?") with the e-mail `samed@juice-sh.op` and log in.
   The account received the id 25.
3. Open DevTools (F12) → **Network**, reload the page and filter for `whoami`. The front end's own request
   `GET /rest/user/whoami` returns only `id`, `email`, `lastLoginIp` and `profileImage` (evidence 1).
4. In the same browser (so the session cookie `token` is sent), open
   http://127.0.0.1:3000/rest/user/whoami?fields=id,email,password. The server answers `200 OK` and the JSON now
   contains a `password` field with the 32-character hex value `ab56b4d92b40713acc5af89985d4b786` (evidence 2).
5. Back in the shop, the notification "You successfully solved a challenge: Password Hash Leak" appears (evidence 3).
6. The value has the length and format of an MD5 hash. Computing MD5 of the test account's password gives exactly
   the same value, so the password is stored as plain MD5 without a salt.

Request used:
```http
GET /rest/user/whoami?fields=id,email,password HTTP/1.1
Host: 127.0.0.1:3000
Cookie: token=<session JWT of the logged-in user>
```

Response (shortened):
```json
{"user":{"id":25,"email":"samed@juice-sh.op","password":"ab56b4d92b40713acc5af89985d4b786"}}
```

## Evidence
![Normal whoami response without password](../../evidence/juice-shop/JS-A04-002-1.png)

![whoami with fields=password returns the hash](../../evidence/juice-shop/JS-A04-002-2.png)

![Challenge solved notification](../../evidence/juice-shop/JS-A04-002-3.webp)

## Impact
The hash should never leave the server. Here any logged-in session can read it, and an attacker who steals a
session token (for example through the XSS in JS-A05-001) can read the victim's hash and crack it offline. Because
the hash is unsalted MD5, weak passwords are recovered almost instantly, and users who reuse the password elsewhere
are exposed too. The request needs a valid session (`PR:L`) and only returns the current user's own record, so
confidentiality is rated low (`C:L/I:N/A:N`).

## Detection
Test API parameters that select fields (`fields`, `select`, `include`, `expand`) with names of sensitive attributes
such as `password`. Code review: look for responses built by copying arbitrary keys from a database object. In
production, alert on `whoami` requests whose `fields` value contains `password`.

## Mitigation
Only return attributes from a fixed allowlist and never include the password column in any API response (for
example, exclude it in the data model's default serialisation). Store passwords with a slow, salted algorithm
such as Argon2id, scrypt or bcrypt instead of MD5. See the OWASP Password Storage Cheat Sheet and OWASP API Security
Top 10 API3:2023 Broken Object Property Level Authorization.

**Root cause:** `/rest/user/whoami` builds its response from whatever attribute names the `fields` parameter lists,
with no allowlist, and the attribute it can expose is a fast, unsalted MD5 hash.

**Fix:**
- Check `fields` against a fixed allowlist (`id`, `email`, `lastLoginIp`, `profileImage`) and drop or reject
  (`400`) anything else.
- Exclude `password` and other secret columns from the user model's default serialisation (for example a Sequelize
  default scope with `attributes: { exclude: ['password'] }`), so no endpoint can return it by accident.
- Replace MD5 with Argon2id or bcrypt (see `JS-A04-003`), so any future leak is far less useful.

Example (illustrative, not a patch of Juice Shop's source):
```js
const WHOAMI_FIELDS = ['id', 'email', 'lastLoginIp', 'profileImage']
const asked = String(req.query.fields || '').split(',').filter(Boolean)
const fields = asked.length ? asked.filter(f => WHOAMI_FIELDS.includes(f)) : WHOAMI_FIELDS
res.json({ user: _.pick(user, fields) })   // 'password' can never be selected
```

**Defence in depth:**
- Alert on `whoami` requests whose `fields` value contains `password` (see Detection).
- Fix the XSS in `JS-A05-001`, the realistic way to call this endpoint with someone else's session.

**Verify the fix:**
1. Repeat step 4 (`?fields=id,email,password`): the response has no `password` key (or is `400`).
2. Repeat step 3: the front end's normal `whoami` call still returns `id`, `email`, `lastLoginIp` and `profileImage`.

## References
- OWASP Top 10:2025 – A04 Cryptographic Failures (Juice Shop category "Sensitive Data Exposure", mapped in
  `docs/owasp-mapping.md`)
- CWE-200: Exposure of Sensitive Information to an Unauthorized Actor
- CWE-916: Use of Password Hash With Insufficient Computational Effort
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP API Security Top 10 – API3:2023 Broken Object Property Level Authorization: https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/
- OWASP ASVS 5.0 – V8 Authorization
