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

## References
- OWASP Top 10:2025 – A04 Cryptographic Failures
- CWE-916: Use of Password Hash With Insufficient Computational Effort
- CWE-328: Use of Weak Hash
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
