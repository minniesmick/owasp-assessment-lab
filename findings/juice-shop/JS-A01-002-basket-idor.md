---
id: JS-A01-002
title: Insecure direct object reference lets any authenticated session read another user's shopping basket
source: juice-shop
target: "Juice Shop v20.2.0 / GET /rest/basket/:id"
owasp: A01
cwe: CWE-639
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N"
cvss_score: 6.5
tester: Elif
tools: Browser, DevTools (Console)
date: 2026-12-02
status: confirmed
evidence:
  - evidence/juice-shop/JS-A01-002-1.png
---

## Summary
The basket API (`GET /rest/basket/:id`) returns whatever basket matches the id in the URL, without checking that the
id belongs to the caller. An authenticated session can read any other user's shopping basket just by changing the
number in the request.

## Attack concept
An insecure direct object reference (IDOR) happens when an application exposes an internal identifier (here, a
basket's numeric id) and lets the client choose which object to fetch, without separately confirming that the
requesting user is allowed to see that specific object. Being logged in is checked, but ownership of the particular
resource is not.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000. Log in with any account (this
   test used a session already authenticated as `admin@juice-sh.op`, whose own basket id is `1`).
2. Open DevTools (`F12`) → **Console**. Read the session's own token:
   ```js
   const t = localStorage.getItem('token')
   ```
3. Request a basket id that is not the caller's own:
   ```js
   fetch('/rest/basket/2', {headers: {Authorization: 'Bearer ' + t}}).then(r=>r.json()).then(d => console.log(JSON.stringify(d, null, 2)))
   ```
4. The response is `{"status":"success","data":{...}}` with `id: 2` and `UserId: 2` — a different user's basket —
   and its `Products` array (e.g. "Raspberry Juice (1000ml)") is fully readable, even though the caller's own user id
   is `1`.
5. The Score Board reports the "View Basket" challenge as solved.

Only basket id `2` was tried against an admin-authenticated session. Whether the same holds for a non-admin account
was not independently re-tested, but the endpoint's check (presence of a valid token) does not reference the caller's
role, so it is expected to affect any authenticated user.

## Evidence
![Console output: basket id 2 returned with UserId 2 and its products, while the caller's own user id is 1](../../evidence/juice-shop/JS-A01-002-1.png)

## Impact
Any authenticated user can read the contents of every other user's shopping basket by iterating basket ids, which
discloses what products another customer has selected (confidentiality: high, no integrity or availability effect
from a read-only request). Low privileges are required (a valid account, not an admin one) and no user interaction
is needed.

## Detection
Log in with two different low-privilege accounts, note each one's own basket id, then request the other account's id
from each session. A response other than a 401/403 indicates the check is missing. A code review checks that every
resource-fetching handler compares the resource's owner to the authenticated user before returning data.

## Mitigation
On the server, before returning a basket, verify that `basket.UserId` equals the id of the user making the request
(from the verified token), and return `403 Forbidden` otherwise. Avoid using sequential, guessable numeric ids for
resources that must stay private, or at minimum never skip the ownership check even when ids are sequential.

**Root cause:** The `GET /rest/basket/:id` handler loads the basket by the id taken from the URL and only checks that
the token is valid, never that the basket's `UserId` belongs to the authenticated user.

**Fix:**
- Look the basket up by id *and* `UserId` from the verified token; return 403 (or 404, so a foreign id looks like a
  missing one) when nothing matches.
- For the normal "my basket" case, resolve the basket from the token instead of a client-chosen id.
- Apply the same owner-scoped lookup to every basket operation (adding items, checkout), not only reads.

Example (illustrative, not a patch of Juice Shop's source):
```js
app.get('/rest/basket/:id', authenticated, async (req, res) => {
  const basket = await BasketModel.findOne({
    where: { id: req.params.id, UserId: req.user.id },   // owner comes from the verified token
    include: [{ model: ProductModel, as: 'Products' }]
  })
  if (!basket) return res.status(404).json({ status: 'error' })
  res.json({ status: 'success', data: basket })
})
```

**Defence in depth:**
- Alert when one session requests many different basket ids in a short time (enumeration).
- Use random identifiers (UUIDs) so ids cannot be counted through if a check is missed later.

**Verify the fix:**
1. Repeat step 3 (`fetch('/rest/basket/2')` from the session of user `1`): the response is 403/404 and contains no
   `Products` array.
2. Repeat with two ordinary accounts, each requesting the other's basket id: same result; own baskets still load.

## References
- OWASP Top 10:2025 – A01 Broken Access Control
- CWE-639: Authorization Bypass Through User-Controlled Key
- OWASP Insecure Direct Object Reference Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP ASVS 5.0 – V8 Authorization
