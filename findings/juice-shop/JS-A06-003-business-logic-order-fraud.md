---
id: JS-A06-003
title: Business-logic flaws allow negative-total orders and free Deluxe membership
source: juice-shop
target: "Juice Shop v20.2.0 / PUT /api/BasketItems/:id + POST /rest/basket/:id/checkout, POST /rest/deluxe-membership"
owasp: A06
cwe: CWE-840
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:H/A:N"
cvss_score: 6.5
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A06-003-1.png
  - evidence/juice-shop/JS-A06-003-2.png
---

## Summary
Two purchasing flows trust client-supplied values the business rules should forbid. A basket item quantity can be set
to a negative number, so checkout produces a negative order total ("Payback Time"). Separately, the Deluxe-membership
upgrade can be obtained without a valid payment by sending an empty request body ("Deluxe Fraud").

## Attack concept
Business-logic flaws occur when each request is individually valid but the sequence/values violate the rules the
business depends on (prices are positive, upgrades are paid for). The server does not constrain quantity to a positive
value, and the membership endpoint grants the upgrade when its payment branches are simply not triggered. The design
assumes a well-behaved client and never re-checks the economic invariants.

## Steps to reproduce
Authenticate first (any account) to obtain a token and basket id (`bid`) from `POST /rest/user/login`.

**Payback Time (negative total):**
1. Add a product to the basket: `POST /api/BasketItems {"ProductId":1,"BasketId":"<bid>","quantity":1}` (→ item id).
2. Update the item to a negative quantity (the update route does not validate it):
   `PUT /api/BasketItems/<itemId> {"quantity":-200}` → `success`, `"quantity":-200`.
3. Check out: `POST /rest/basket/<bid>/checkout` → returns an `orderConfirmation`; the order total is negative.

**Deluxe Fraud (free upgrade):**
4. As a non-deluxe customer, send an empty body to the membership endpoint:
   `POST /rest/deluxe-membership {}` → `"Congratulations! You are now a deluxe member!"` with a new deluxe token, and
   no payment was taken. (A `paymentMode` of `wallet`/`free` is rejected; the empty body skips the payment check.)

5. Verify via `GET /api/Challenges`: "Payback Time" and "Deluxe Fraud" both report `solved: true`. (Tool: curl.)

## Evidence
![Score Board: "Payback Time" solved](../../evidence/juice-shop/JS-A06-003-1.png)
![Score Board: "Deluxe Fraud" solved](../../evidence/juice-shop/JS-A06-003-2.png)

## Impact
An authenticated customer can create orders with a negative total (crediting themselves) and obtain a paid membership
tier for free, directly harming the shop's financial integrity (integrity: high; no confidentiality or availability
impact). Only a low-privilege account is required, the attack is remote and low-complexity, giving a medium rating
with real monetary consequences.

## Detection
Exercise each economic flow with boundary and illegal values (negative/zero quantities, empty or mismatched payment
data) directly against the API and check whether the resulting order total or account state is still consistent. In
review, confirm server-side invariants: quantity > 0, order total >= 0, and that a membership upgrade always requires a
verified, completed payment.

## Mitigation
Validate quantity as a positive integer on both add and update routes, and reject (or clamp) any checkout whose total
is not positive. Make the membership upgrade depend on a server-verified successful payment, defaulting to "not
upgraded" whenever no valid payment path was completed. Enforce these invariants server-side, independent of the client.

**Root cause:** the server never enforces the shop's economic invariants: `PUT /api/BasketItems/:id` accepts any
quantity, checkout trusts the stored total, and `POST /rest/deluxe-membership` grants the upgrade when no payment
branch runs (fail-open).

**Fix:**
- Accept `quantity` only as an integer from 1 to a sane maximum on both the add and the update route.
- At checkout, recompute the total from database prices and reject the order if the total is not positive.
- Make the membership upgrade fail-closed: require a known `paymentMode`, complete the payment server-side, and upgrade
  only after it succeeds.

Example (illustrative, not a patch of Juice Shop's source):
```js
// deluxe upgrade: deny unless a payment was actually completed
const paid = await chargeForMembership(user, req.body.paymentMode)   // returns false for missing/unknown mode
if (!paid) return res.status(402).json({ status: 'error', error: 'Payment required' })
await user.update({ role: 'deluxe' })
```

**Defence in depth:**
- Alert on orders with a zero or negative total and reconcile membership upgrades against recorded payments.

**Verify the fix:**
1. Repeat `PUT /api/BasketItems/<itemId> {"quantity":-200}`: the response is `400` and the quantity is unchanged.
2. Repeat `POST /rest/deluxe-membership {}`: the response is an error, no deluxe token is issued and the role stays.

## References
- OWASP Top 10:2025 – A06 Insecure Design
- CWE-840: Business Logic Errors
- OWASP Testing Guide: Business Logic Testing: https://owasp.org/www-project-web-security-testing-guide/
- OWASP Abuse Case Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Abuse_Case_Cheat_Sheet.html
- OWASP ASVS 5.0 – V2 Validation and Business Logic
