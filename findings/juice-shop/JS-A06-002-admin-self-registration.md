---
id: JS-A06-002
title: Self-registration accepts a client-supplied role, allowing instant admin privilege escalation
source: juice-shop
target: "Juice Shop v20.2.0 / POST /api/Users"
owasp: A06
cwe: CWE-269
severity: critical
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
cvss_score: 9.1
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A06-002-1.png
---

## Summary
The public registration endpoint accepts a `role` field from the request body and honours it. By adding
`"role":"admin"` to an ordinary sign-up request, any anonymous user can create an account with administrator
privileges — a privilege the registration flow should never let the client choose.

## Attack concept
Privilege assignment is a server-side decision. When a self-service endpoint mass-assigns client-provided fields into
the user record, an attacker can set a sensitive attribute (here, `role`) that the UI never exposes. The result is
vertical privilege escalation with no prior access: the design trusts the client to only send "safe" fields.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. Send a normal registration request but add a `role` field (Tool: curl):
   ```http
   POST /api/Users HTTP/1.1
   Host: 127.0.0.1:3000
   Content-Type: application/json

   {"email":"admin-inject-1@x.test","password":"aaa111","passwordRepeat":"aaa111","role":"admin","securityQuestion":{"id":3},"securityAnswer":"z"}
   ```
3. The response is `success` and the created user has `"role":"admin"` (and the admin profile image
   `defaultAdmin.png`), confirming the role was accepted from the request body.
4. Verify via `GET /api/Challenges`: the "Admin Registration" challenge reports `solved: true`.

## Evidence
![Score Board: "Admin Registration" challenge marked solved](../../evidence/juice-shop/JS-A06-002-1.png)

## Impact
An unauthenticated attacker can mint an administrator account at will, gaining the confidentiality and integrity
reach of an admin (viewing all users/orders, administrative functions) in a single remote, low-complexity request
with no privileges or interaction. This is a critical privilege-escalation and effectively a full access-control
bypass from the outside.

## Detection
Submit a registration with an extra `role` (or other privileged) field and inspect the created account's role. In
code review, check that the registration handler builds the user from an explicit allow-list of fields and sets role
server-side, rather than spreading the whole request body into the model (mass assignment).

## Mitigation
Never accept `role`/privilege attributes from the client. Set the role server-side to a fixed default (e.g.
`customer`) on self-registration and bind only an explicit allow-list of fields from the request. Grant elevated
roles exclusively through an authenticated, authorized administrative path with its own audit trail.

**Root cause:** the public `POST /api/Users` handler maps the whole request body onto the user record, so the
client-supplied `role` attribute is stored as-is (mass assignment of a privileged field).

**Fix:**
- Build the new user only from an allow-list of fields (`email`, `password`, `securityQuestion`, `securityAnswer`) and
  ignore or reject anything else.
- Always set `role` server-side to the default customer role on self-registration.
- Change roles only through an authenticated admin endpoint that checks the caller's own role and logs the change.

Example (illustrative, not a patch of Juice Shop's source):
```js
app.post('/api/Users', async (req, res) => {
  const { email, password } = req.body              // allow-list; 'role' is never read
  const user = await UserModel.create({ email, password, role: 'customer' })
  res.status(201).json({ id: user.id, email: user.email, role: user.role })
})
```

**Defence in depth:**
- Alert when any account is created with, or changed to, an admin role, and review admin accounts regularly.

**Verify the fix:**
1. Repeat the registration with `"role":"admin"`: the account is created with `"role":"customer"` (or the request is
   rejected with `400`), and it cannot reach admin-only functions.

## References
- OWASP Top 10:2025 – A06 Insecure Design
- CWE-269: Improper Privilege Management (mass assignment of a privileged field)
- OWASP Mass Assignment Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP ASVS 5.0 – V8 Authorization
