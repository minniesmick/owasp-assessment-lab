---
id: JS-A01-001
title: Administration section exposes full user PII and lets any admin session delete other users' feedback
source: juice-shop
target: "Juice Shop v20.2.0 / GET #/administration (client route) and its backing REST calls"
owasp: A01
cwe: CWE-284
severity: high
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:L/A:N"
cvss_score: 8.2
tester: Elif
tools: Browser, DevTools
date: 2026-12-02
status: confirmed
evidence:
  - evidence/juice-shop/JS-A01-001-1.png
  - evidence/juice-shop/JS-A01-001-2.png
  - evidence/juice-shop/JS-A01-001-3.png
---

## Summary
The `/#/administration` page shows the full registered-user list (email addresses in clear text, not masked) and lets
the viewer delete any user's feedback, with no indication of who is allowed to do this beyond holding a session that
claims the admin role. Access control here relies on a single trust boundary (the role claim in the session's token)
with no further safeguard such as re-authentication or field-level masking of personal data.

## Attack concept
Broken access control happens when an application decides what a user may see or do based on one weak signal instead
of checking the request against the user's actual authorization at each sensitive point. Here the signal is a role
claim attached to the logged-in session. Once a session carries that claim — by any means — the admin page discloses
every user's email address and allows deleting other users' content, without a second check or any masking of the
data shown.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000.
2. Without logging in, open `http://127.0.0.1:3000/#/administration` directly: the app returns "403 You are not
   allowed to access this page!".
3. Register a normal account, log in with it, and open the same URL again: the app silently redirects to the home
   page. So far access control behaves as expected for these two cases.
4. Log out. On the login form, enter `' OR 1=1--` as the email and any value as the password (this is the
   pre-existing SQL injection login bypass documented in `JS-A05-002`), and log in. The account menu now shows
   `admin@juice-sh.op`.
5. Open `http://127.0.0.1:3000/#/administration` again. The page now loads and shows:
   - The **Registered Users** list with every account's full, unmasked email address (e.g. `jim@juice-sh.op`,
     `bender@juice-sh.op`, `bjoern.kimminich@gmail.com`).
   - The **Customer Feedback** list, each entry with a trash-can icon that deletes that feedback entry, including
     feedback left by other users.
6. The Score Board reports that the "Login Admin" and "Admin Section" challenges are both solved.
7. Using the trash-can icon on each 5-star entry in **Customer Feedback**, delete every 5-star feedback entry — other
   users' feedback, not the tester's own. The Score Board reports the "Five-Star Feedback" challenge ("Get rid of all
   5-star customer feedback.") as solved, and the feedback list afterwards shows no entry with 5 stars and a reduced
   total item count. This is the same delete control described above, used against a specific subset of entries; it
   is not a separate vulnerability.

## Evidence
![Administration page: full user list with unmasked emails, and delete icons on other users' feedback](../../evidence/juice-shop/JS-A01-001-1.png)

![Account menu confirming the session is logged in as admin@juice-sh.op](../../evidence/juice-shop/JS-A01-001-2.png)

![Customer Feedback list after deleting all 5-star entries: no entry shows 5 stars and the item count has dropped](../../evidence/juice-shop/JS-A01-001-3.png)

## Impact
Any session that ends up carrying the admin role — in this case obtained through the unrelated SQL injection login
bypass (`JS-A05-002`), but equally a stolen token or a misconfigured account would do — gets full read access to every
registered user's email address (confidentiality: high) and can permanently delete other users' feedback without a
second confirmation step or audit trail, as demonstrated above (integrity: low). No further credentials or user
interaction are required once that one condition is met.

## Detection
Attempt to reach administrative routes and their backing endpoints with sessions of different privilege levels
(no session, regular user, admin) and record what each is allowed to read or change. Watch for admin pages that
render personal data without masking, and for destructive actions (delete, edit) that are available to any session
passing a single role check. Server-side logs should flag repeated login attempts with SQL metacharacters in the
email field (see `JS-A05-002`), since that is one way an attacker can obtain the admin session used here.

## Mitigation
Enforce authorization on the server for every sensitive read and write (not only on the client-side route), re-verify
the caller's role on each admin API call, mask or minimize personal data shown in administrative views (e.g. show
partial emails as already done elsewhere in the app, see the masked emails in the Customer Feedback list), and log and
alert on administrative data exports and deletions. Most importantly, fix the root cause in `JS-A05-002` (SQL injection
in the login query), since that is what let this session obtain the admin role in the first place.

**Root cause:** The admin API calls trust one role claim in the session token as the only gate, then return
unmasked user records and unrestricted delete actions to whoever holds it.

**Fix:**
- Put a server-side role check in front of every admin API call behind `#/administration` (user list, feedback
  delete), not only the Angular route guard.
- Return only the fields the admin table needs, with emails masked as in the Customer Feedback list.
- Require step-up authentication (the app's 2FA) before deleting other users' feedback, and soft-delete entries.

Example (illustrative, not a patch of Juice Shop's source):
```js
const requireRole = role => (req, res, next) => {
  const user = req.user                       // set only after the JWT signature has been verified
  if (!user || user.role !== role) return res.status(403).json({ error: 'Forbidden' })
  next()
}
app.use('/api/admin', requireRole('admin'), adminRouter)
```

**Defence in depth:**
- Audit-log every admin listing and deletion (account, source IP, target id) and alert on bulk deletions.
- Keep admin accounts few and admin sessions short-lived.

**Verify the fix:**
1. Repeat steps 4–5: the `' OR 1=1--` login fails (once `JS-A05-002` is fixed), so the page is not reachable.
2. Call the admin API endpoints with a normal user's token: 403 and no user rows; with a real admin session, emails
   are masked and a feedback delete asks for re-authentication.

## References
- OWASP Top 10:2025 – A01 Broken Access Control
- CWE-284: Improper Access Control
- Related finding: `JS-A05-002` (SQL injection login bypass used to obtain the admin session)
- OWASP Access Control Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP ASVS 5.0 – V8 Authorization
