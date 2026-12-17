---
id: JS-A06-005
title: Feedback CAPTCHA can be reused, defeating anti-automation protection
source: juice-shop
target: "Juice Shop v20.2.0 / GET /rest/captcha + POST /api/Feedbacks"
owasp: A06
cwe: CWE-799
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:L/A:L"
cvss_score: 6.5
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A06-005-1.png
---

## Summary
The CAPTCHA that guards the feedback form can be solved once and then reused: a single valid `captchaId`/answer pair is
accepted for many consecutive submissions. This defeats the anti-automation control and lets a script submit feedback
in bulk. Submitting 10+ feedbacks within 20 seconds (trivial with reuse) is the "CAPTCHA Bypass" challenge.

## Attack concept
A CAPTCHA is meant to ensure each action is performed by a human, so each token must be single-use and short-lived.
If the server does not invalidate a CAPTCHA after its first successful use, an attacker solves it once and replays the
same token for unlimited automated requests — the control adds friction but no real protection. This is an
insecure-design flaw in the anti-automation mechanism.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. Fetch one CAPTCHA and keep its `captchaId` and `answer` (the endpoint returns the expected answer):
   ```
   curl -s http://127.0.0.1:3000/rest/captcha
   ```
3. Reuse that same `captchaId`/answer to submit feedback 12 times in a loop (Tool: curl):
   ```http
   POST /api/Feedbacks  {"captchaId":<id>,"captcha":"<answer>","comment":"captcha reuse test #N","rating":3}
   ```
   All 12 requests return `201` — the token is never invalidated.
4. Verify via `GET /api/Challenges`: the "CAPTCHA Bypass" challenge reports `solved: true`.

## Evidence
![Score Board: "CAPTCHA Bypass" challenge marked solved](../../evidence/juice-shop/JS-A06-005-1.png)

## Impact
The anti-automation control is ineffective: an attacker can mass-submit feedback (and, by the same weakness, automate
any CAPTCHA-"protected" action) to spam content, skew ratings, or exhaust resources (integrity: low from bulk bogus
data, availability: low from flooding). The attack is remote, unauthenticated and low-complexity, giving a medium
rating. (The exposure is compounded because this CAPTCHA also returns its own answer, but the reuse flaw alone suffices.)

## Detection
Solve a CAPTCHA once, then replay the same token on repeated requests and observe whether they still succeed. Also
check the submission rate: many successful protected actions in a short window from one token indicates no
single-use/rate control. In review, confirm the token is deleted/marked used on first verification.

## Mitigation
Make each CAPTCHA single-use: invalidate the `captchaId` immediately after the first successful verification and give
it a short expiry. Never return the expected answer to the client. Layer server-side rate limiting on the feedback
endpoint so automation is throttled even if a token check is bypassed.

**Root cause:** the feedback handler checks the `captchaId`/answer pair but never consumes it, so the same solved
CAPTCHA stays valid indefinitely; `GET /rest/captcha` also returns the expected answer to the client.

**Fix:**
- Verify and delete the CAPTCHA record in one atomic step, so a `captchaId` can pass exactly once.
- Give each CAPTCHA a short expiry (a few minutes) and bind it to the session that requested it.
- Stop returning the answer from `GET /rest/captcha`; serve only the challenge (e.g. as an image).

Example (illustrative, not a patch of Juice Shop's source):
```js
// verify and consume together: a second use finds nothing to delete
const deleted = await CaptchaModel.destroy({ where: {
  captchaId: req.body.captchaId,
  answer: req.body.captcha,
  createdAt: { [Op.gt]: new Date(Date.now() - 5 * 60 * 1000) }
} })
if (deleted !== 1) return res.status(401).json({ error: 'Wrong or expired CAPTCHA' })
```

**Defence in depth:**
- Rate-limit `POST /api/Feedbacks` per IP and per account, and alert on bursts of submissions.

**Verify the fix:**
1. Repeat the 12-request loop with one `captchaId`: only the first returns `201`, the rest return `401`.
2. `GET /rest/captcha` no longer contains an `answer` field.

## References
- OWASP Top 10:2025 – A06 Insecure Design
- CWE-799: Improper Control of Interaction Frequency
- OWASP Automated Threats to Web Applications (OAT) / anti-automation guidance: https://owasp.org/www-project-automated-threats-to-web-applications/
- OWASP ASVS 5.0 – V2 Validation and Business Logic
