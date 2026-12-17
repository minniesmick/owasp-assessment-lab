---
id: PS-A07-001
title: Two-factor authentication can be skipped by navigating directly past the code prompt
source: portswigger
target: "PortSwigger lab: 2FA simple bypass — https://portswigger.net/web-security/authentication/multi-factor/lab-2fa-simple-bypass"
owasp: A07
cwe: CWE-287
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N"
cvss_score: 6.5
tester: Elif
tools: Browser
date: 2026-12-02
status: confirmed
evidence:
  - evidence/portswigger/PS-A07-001-1.png
---

## Summary
After submitting correct credentials, the application shows a second page asking for a 2FA verification code before
granting access to the account. However, the account page behind that prompt is reachable directly, by its URL, even
without ever submitting a code. The 2FA step only controls what page is *shown* next, not what the server will
actually serve if asked for directly.

## Attack concept
A second authentication factor only adds security if the server refuses access to protected resources until that
factor is verified, for every request, not just the one that renders the "enter your code" page. If the application
instead relies on the flow reaching a certain page in the expected order (login → 2FA page → account page) without
checking server-side that step 2 was actually completed, an attacker who has only the first factor (a valid
username/password) can simply skip ahead to the protected page.

## Steps to reproduce
1. Access the lab and open **My account**.
2. Log in with the tester's own credentials (`wiener:peter`). The app sends a verification code to the tester's own
   inbox, viewable through the lab's **Email client** button; entering it completes the login and loads
   `/my-account`, confirming its URL for later use.
3. Log out, then log in again with the victim's credentials (`carlos:montoya`) — credentials the lab already
   supplies, representing an attacker who has obtained another user's password through any means (e.g. one of the
   weak-password findings in this report) but has no access to that user's 2FA code.
4. At the "Please enter your 4-digit security code" prompt, **do not enter a code**. Instead, edit the address bar to
   navigate directly to `/my-account`.
5. The account page loads immediately, showing `carlos`'s account — the lab reports "Congratulations, you solved the
   lab!"

## Evidence
![Lab marked Solved (APPRENTICE) for "2FA simple bypass", with the tester's and victim's credentials shown](../../evidence/portswigger/PS-A07-001-1.png)

## Impact
Anyone who has obtained a valid username and password — through credential stuffing, a leaked password, a weak or
reset password (as in `JS-A07-001`–`JS-A07-003`), or any other means — gains full account access without ever
possessing the second factor, which defeats the purpose of having 2FA at all (confidentiality: high; no integrity or
availability impact from this step alone; low privileges — just a valid password — are needed, no user interaction).

## Detection
After supplying valid first-factor credentials but before submitting the second factor, attempt to request protected
pages directly by URL. If they load, the second factor is enforced only by the client-side flow, not the server.

## Mitigation
Server-side session state must mark a login as incomplete until the second factor is verified, and every protected
route/endpoint must check that flag — not just the route that happens to render the "enter your code" page. Treat the
post-first-factor session as unauthenticated for all other purposes until 2FA succeeds.

**Root cause:** The server treats the session as logged in as soon as the password is correct; the 2FA prompt is
only a page in the flow, and `/my-account` checks for a logged-in user but not that the second factor was verified.

**Fix:**
- After the password step, store only a pending state in the session (e.g. `pendingUserId`), not a logged-in
  `userId`.
- Mark the session as fully authenticated, and issue a new session id, only after a correct code.
- Make the authentication check on `/my-account` and every other protected route require the verified flag, and send
  incomplete logins back to the code prompt.
- Give the pending state a short expiry and allow only a few code attempts per login.

Example (PortSwigger lab, illustrative):
```js
function requireFullLogin (req, res, next) {
  if (req.session.userId && req.session.mfaVerified) return next()
  if (req.session.pendingUserId) return res.redirect('/verify-code')   // finish 2FA first
  res.redirect('/login')
}
app.get('/my-account', requireFullLogin, showAccount)
```

**Defence in depth:**
- Alert on sessions that request protected pages while still in the pending-2FA state.

**Verify the fix:**
1. Repeat steps 3–4 (log in as `carlos`, skip the code, open `/my-account`): the request is redirected to the code
   prompt and `carlos`'s account page is not shown.
2. Log in as `wiener` and enter the correct code: `/my-account` loads as before.

## References
- OWASP Top 10:2025 – A07 Authentication Failures
- CWE-287: Improper Authentication
- Related findings: `JS-A07-001`, `JS-A07-002`, `JS-A07-003` (ways an attacker could obtain the first factor this bypass then defeats)
- OWASP Multi-Factor Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html
- OWASP ASVS 5.0 – V6 Authentication
