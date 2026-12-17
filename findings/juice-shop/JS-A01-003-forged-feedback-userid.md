---
id: JS-A01-003
title: Hidden UserId field in the feedback form lets a logged-in user post feedback attributed to another account
source: juice-shop
target: "Juice Shop v20.2.0 / POST /rest/feedback (feedback form at #/contact)"
owasp: A01
cwe: CWE-639
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:H/A:N"
cvss_score: 6.5
tester: Elif
tools: Browser, DevTools (Elements, Console)
date: 2026-12-02
status: confirmed
evidence:
  - evidence/juice-shop/JS-A01-003-1.png
  - evidence/juice-shop/JS-A01-003-2.png
---

## Summary
The customer feedback form (`#/contact`) submits the current user's id in a hidden form field (`id="userId"`). The
value of that field is trusted by the server and stored as the feedback's `UserId`, with no check that it matches the
id of the account that is actually authenticated. Editing the hidden field before submitting links the feedback to an
arbitrary other user.

## Attack concept
Trusting a value because it came from a hidden or disabled form field is not access control: anything in the page the
browser renders can be inspected and changed before the request is sent, whether through the browser's developer
tools or by replaying the request with a different value. The server must independently verify, from the
authenticated session, who the actual author is, instead of accepting a client-supplied identifier.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`), open http://127.0.0.1:3000 and log in with any account (this
   test used the session authenticated as `admin@juice-sh.op`, user id `1`).
2. Open `http://127.0.0.1:3000/#/contact`. Open DevTools (`F12`) → **Elements** and find:
   ```html
   <input _ngcontent-ng-c... hidden type="text" id="userId" ...>
   ```
3. In the **Console**, set a different user id on that field and fire an input event so the Angular form picks it up:
   ```js
   const el = document.getElementById('userId'); el.value = '2'; el.dispatchEvent(new Event('input'));
   ```
4. Fill in **Comment** (e.g. "Great service, highly recommend"), set a **Rating**, solve the CAPTCHA, and click
   **Submit**.
5. The Score Board reports the "Forged Feedback" challenge ("Post some feedback in another user's name.") as solved.
6. Confirm the stored record directly:
   ```js
   fetch('/api/Feedbacks', {headers: {Authorization: 'Bearer ' + localStorage.getItem('token')}}).then(r=>r.json()).then(d=>console.log(JSON.stringify(d,null,2)))
   ```
   The new entry (`id: 9`) shows `"UserId": 2`, even though it was submitted by the session authenticated as user
   `1`. The application does append the real submitter's masked email as plain text inside the comment itself
   (`"Great service, highly recommend (***in@juice-sh.op)"`, where `in` is the end of `admin`), which is a partial,
   easily-missed trace of the true author — but the structured `UserId` field used elsewhere in the application
   (e.g. to associate feedback with an account) is the forged one.

## Evidence
![Console confirms the stored feedback record: UserId 2, submitted while authenticated as a different user, with the comment text still carrying a masked trace of the real submitter](../../evidence/juice-shop/JS-A01-003-1.png)

![Elements panel: the hidden input#userId field that carries the value trusted by the server](../../evidence/juice-shop/JS-A01-003-2.png)

## Impact
Any authenticated user can attribute arbitrary feedback content to any other user id in the database (integrity:
high), without needing elevated privileges beyond an ordinary account and without any user interaction from the
victim. This does not by itself disclose data (confidentiality: none) or affect availability, but it lets an attacker
plant misleading or damaging feedback under someone else's name, which could affect how that user's feedback is
reviewed, moderated or counted.

## Detection
Inspect form submissions for identifier fields that are disabled or hidden rather than absent, and check whether the
server re-derives the same value from the authenticated session instead of trusting the submitted one. Compare the
authenticated session's user id against the `UserId` stored on each new record created through the same request.

## Mitigation
Never accept an author or owner identifier from the request body for an authenticated write. Derive it server-side
from the verified session/token on every create, and reject or ignore a client-supplied `UserId` for this endpoint.

**Root cause:** The feedback create handler copies `UserId` from the request body (filled from the hidden
`input#userId` field) into the stored record instead of taking the author from the authenticated session.

**Fix:**
- Remove the hidden `userId` input from the `#/contact` form; the client should not send an author at all.
- On the server, overwrite (not just validate) `UserId` with the id from the verified token before saving, and store
  `null` for anonymous feedback.
- Build the new record from an explicit allowlist of fields (comment, rating, CAPTCHA answer) so no other
  client-supplied column can be set either (mass assignment).

Example (illustrative, not a patch of Juice Shop's source):
```js
feedbackRouter.post('/', optionalAuth, async (req, res, next) => {
  try {
    const { comment, rating } = req.body                  // allowlist: any UserId in the body is ignored
    const UserId = req.user ? req.user.id : null          // author always comes from the verified token
    const feedback = await FeedbackModel.create({ comment, rating, UserId })
    res.status(201).json({ status: 'success', data: feedback })
  } catch (err) { next(err) }
})
```

**Defence in depth:**
- Log a security event when a submitted `UserId` differs from the session's user id; that mismatch only happens through
  tampering.

**Verify the fix:**
1. Repeat steps 3–4 (set the hidden field to `2`, or replay the request with `"UserId": 2`) and submit.
2. Repeat step 6: the new entry is stored with `"UserId": 1`, the id of the submitting session, not `2`.

## References
- OWASP Top 10:2025 – A01 Broken Access Control
- CWE-639: Authorization Bypass Through User-Controlled Key
- OWASP Insecure Direct Object Reference Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
- OWASP Mass Assignment Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
- OWASP ASVS 5.0 – V8 Authorization
