---
id: JS-A03-005
title: JWT verification accepts unsigned (alg=none) and algorithm-confused forged tokens
source: juice-shop
target: "Juice Shop v20.2.0 / JWT verification (Authorization: Bearer on authenticated endpoints)"
owasp: A03
cwe: CWE-347
severity: critical
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
cvss_score: 9.1
tester: altay-aydogan
tools: curl, Python (token crafting)
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A03-005-1.png
  - evidence/juice-shop/JS-A03-005-2.png
---

## Summary
The server's JWT verification accepts tokens an attacker can forge without the signing key. Two variants work: an
"unsigned" token using the `none` algorithm, and a token signed with `HS256` using the server's *public* RSA key as
the HMAC secret (an RS256→HS256 algorithm-confusion attack). Either lets an attacker mint a token for any identity.

## Attack concept
A JWT is only trustworthy if the server verifies its signature with the correct key *and* pins the expected
algorithm. Two classic failures break this: (1) honouring `alg: none`, which means "no signature", so any payload is
accepted; and (2) verifying an RS256 token without restricting the algorithm, so an attacker submits an `HS256` token
and the server uses the *public* key (which is not secret) as the HMAC secret — the signature then validates. Both
reduce to forging identities at will. These library/configuration weaknesses sit at the dependency boundary (A03).

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. **Unsigned (alg=none).** Build a token with header `{"alg":"none","typ":"JWT"}` and payload
   `{"status":"success","data":{"id":1,"email":"jwtn3d@juice-sh.op"},"iat":...}`, base64url-encoded, with an empty
   signature (trailing dot), and send it on any authenticated request:
   ```
   curl -s http://127.0.0.1:3000/rest/user/whoami -H "Authorization: Bearer <header>.<payload>."
   ```
3. **Forged signed (RS256→HS256).** Extract the server's public key (`encryptionkeys/jwt.pub`, which is not secret).
   Build a token with header `{"alg":"HS256","typ":"JWT"}` and payload data email `rsa_lord@juice-sh.op`, then HMAC-
   SHA256 the `header.payload` string using the public-key file contents as the secret; append that signature. Send it
   on an authenticated request the same way. (Tool: a short Python script using only `hmac`/`base64`.)
4. Verify via `GET /api/Challenges`: both "Unsigned JWT" and "Forged Signed JWT" report `solved: true`.

## Evidence
![Score Board: "Unsigned JWT" challenge marked solved](../../evidence/juice-shop/JS-A03-005-1.png)
![Score Board: "Forged Signed JWT" challenge marked solved](../../evidence/juice-shop/JS-A03-005-2.png)

## Impact
An unauthenticated network attacker can forge a valid-looking JWT for any user (including non-existent or privileged
identities) without the private key, fully bypassing authentication and authorization. This grants read and write
access to whatever the impersonated identity can reach (confidentiality: high, integrity: high), with low attack
complexity and no privileges or user interaction — a critical failure.

## Detection
Test the verifier with an `alg: none` token and with an HS256 token signed using the public key; a 200/authorized
response proves the flaw. In code review, confirm every `verify` call pins an explicit `algorithms` allow-list and
rejects `none`. Logs showing accepted tokens with unexpected `alg` header values are a signal.

## Mitigation
Upgrade the JWT library to a current version and always verify with an explicit `algorithms` allow-list that contains
only the intended asymmetric algorithm (e.g. `['RS256']`), never `none`. Keep public and secret keys type-segregated
so a public key can never be used as a symmetric secret. Reject tokens whose header algorithm does not match policy.

**Root cause:** token verification lets the token's own `alg` header choose how it is checked, so `none` is
accepted and an `HS256` token is validated with the public key from `encryptionkeys/jwt.pub` used as an HMAC secret.

**Fix:**
- Route all token checks through one verification function that passes `algorithms: ['RS256']` and rejects
  anything else.
- Load the key as a typed public-key object, so it can never act as a symmetric secret (current `jsonwebtoken`
  releases refuse an asymmetric key for `HS*` algorithms).
- Also validate `exp`, and `iss`/`aud` where set, before trusting the payload identity.

Example (illustrative, not a patch of Juice Shop's source):
```js
const crypto = require('crypto')
const fs = require('fs')
const jwt = require('jsonwebtoken')
const publicKey = crypto.createPublicKey(fs.readFileSync('encryptionkeys/jwt.pub'))

function verifyToken (token) {
  return jwt.verify(token, publicKey, { algorithms: ['RS256'] }) // throws on 'none' and HS256
}
```

**Defence in depth:**
- Log and alert on rejected tokens whose header `alg` is not `RS256`; keep token lifetimes short.

**Verify the fix:**
1. Replay the `alg: none` token on `GET /rest/user/whoami`: the response is `401` and contains no user data.
2. Replay the HS256 token signed with the public key: also `401`.
3. A token issued by a normal login still works.

## References
- OWASP Top 10:2025 – A03 Software Supply Chain Failures (JWT library/algorithm handling)
- CWE-347: Improper Verification of Cryptographic Signature
- OWASP JSON Web Token for Java Cheat Sheet (algorithm confusion / none): https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
- OWASP ASVS 5.0 – V9 Self-contained Tokens
