---
id: JS-A04-003
title: Passwords stored as unsalted MD5 hashes (Weird Crypto)
source: juice-shop
target: "Juice Shop v20.2.0 / password storage (lib/insecurity.js hash function), reported via POST /api/Feedbacks"
owasp: A04
cwe: CWE-916
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N"
cvss_score: 5.9
tester: Samed
tools: Browser
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A04-003-1.png
---

## Summary
Juice Shop hashes user passwords with plain MD5 and no salt. MD5 is a fast general-purpose hash and is not
suitable for password storage, so any leaked password hash can be cracked quickly. The challenge is solved by
reporting this weak algorithm to the shop through the Customer Feedback form.

## Attack concept
Password storage needs a hash that is deliberately slow and uses a unique random salt per user. MD5 is the
opposite: it is designed to be fast (billions of guesses per second on a GPU) and, without a salt, the same password
always gives the same hash, so precomputed lookup tables work. An attacker who gets the hashes, for example from a
database dump or an API leak, can recover most real-world passwords offline.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000 in a browser.
2. In JS-A04-002 the `/rest/user/whoami?fields=password` response returned a 32-character hex value for the test
   account `samed@juice-sh.op`. Computing MD5 of that account's password gives exactly the same value, so the
   password is stored as unsalted MD5.
3. The application code confirms this: `lib/insecurity.js` (inside the container, `build/lib/insecurity.js`)
   defines the password hash as `crypto.createHash('md5').update(data).digest('hex')`.
4. Logged in as the test account, open the side menu → **Customer Feedback**.
5. Enter the comment "You hash passwords with MD5. MD5 is broken for password storage, please use bcrypt or Argon2",
   choose a rating, answer the CAPTCHA and press **Submit**.
6. The notification "You successfully solved a challenge: Weird Crypto" appears (evidence 1).

## Evidence
![Feedback naming MD5 and the solved notification](../../evidence/juice-shop/JS-A04-003-1.png)

## Impact
If the user table or a single hash leaks, the passwords behind it can be recovered offline without any further
contact with the server. Weak passwords fall within seconds, and because there is no salt, users who share a
password also share a hash, so one crack reveals all of them. Recovered passwords allow account takeover in the
shop and, through password reuse, on other sites. Exploitation first needs access to the hashes (for example via
JS-A04-002 or the SQL injection in JS-A05-004), which is why attack complexity is rated high; the result is full
disclosure of credentials (`C:H`), and the weakness itself changes nothing (`I:N/A:N`).

## Detection
Look at the format of stored or leaked hashes: 32 hex characters without a salt or algorithm prefix point to MD5.
Code review: search for `md5`, `sha1` or `createHash` near password handling. Tools such as `hashid` identify
hash types, and a quick dictionary attack with hashcat shows how weak the storage is.

## Mitigation
Hash passwords with a dedicated password hashing function: Argon2id, scrypt or bcrypt (or PBKDF2 with a high
iteration count where FIPS is required), each with a unique salt per user. Migrate existing MD5 hashes by
re-hashing each password at the user's next successful login, and force a reset for accounts that do not log in.
See the OWASP Password Storage Cheat Sheet.

**Root cause:** The password hash function in `lib/insecurity.js` uses `crypto.createHash('md5')`, a fast,
unsalted general-purpose hash, for storing passwords.

**Fix:**
- Replace it with a password hashing library, e.g. Argon2id with at least the cheat sheet's minimum parameters
  (19 MiB memory, 2 iterations, parallelism 1), storing the full encoded string with its salt and parameters.
- Change the login check to load the user by email and verify the password in code with the library's `verify`
  function; a salted hash can no longer be matched inside the SQL query.
- Protect existing records at once by wrapping them (`argon2id(md5_hash)`), then re-hash the plain password at each
  user's next successful login.

Example (illustrative, not a patch of Juice Shop's source):
```js
const argon2 = require('argon2')
const hashPassword = plain =>
  argon2.hash(plain, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 })
const checkPassword = (plain, stored) =>
  argon2.verify(stored, plain)   // salt and parameters are read from the stored string
```

**Defence in depth:**
- Close the paths that leak hashes (`JS-A04-002`, `JS-A05-004`).
- Reject new passwords that appear on common or breached password lists, so cracking stays expensive.

**Verify the fix:**
1. Register two test accounts with the same password and read their stored values: both start with `$argon2id$` and
   differ from each other.
2. Log in with the right and a wrong password: login succeeds and fails as before.

## References
- OWASP Top 10:2025 – A04 Cryptographic Failures
- CWE-916: Use of Password Hash With Insufficient Computational Effort
- CWE-328: Use of Weak Hash
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP ASVS 5.0 – V11 Cryptography
