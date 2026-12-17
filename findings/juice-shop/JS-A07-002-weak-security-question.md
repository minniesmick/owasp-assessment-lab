---
id: JS-A07-002
title: Weak, publicly researchable security question allows password reset takeover
source: juice-shop
target: "Juice Shop v20.2.0 / Forgot Password flow for jim@juice-sh.op"
owasp: A07
cwe: CWE-640
severity: high
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:H/A:N"
cvss_score: 7.5
tester: Elif
tools: Browser, open-source research
date: 2026-12-02
status: confirmed
evidence:
  - evidence/juice-shop/JS-A07-002-1.png
---

## Summary
The password reset flow for the account `jim@juice-sh.op` uses the security question "your eldest sibling's middle
name". The account's username ("Jim") and this question together are enough to identify the account as a reference to
a well-known fictional character, whose family details are public knowledge, which lets an attacker answer the
question correctly without ever interacting with the real account owner.

## Attack concept
A security question is only as strong as how hard its answer is to discover. Questions whose answers are public
record, easily guessed, or researchable online (family details, pet names, schools) defeat the purpose of the second
factor: anyone who can search the internet can pass the check, not just the legitimate user. The same weakness also
makes the answer a good target for a dictionary/word-list attack, as the challenge's own hints point out.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`), open http://127.0.0.1:3000, and open the login page's **Forgot
   your password?** link.
2. Enter `jim@juice-sh.op` as the email. The flow shows the account's security question: "What is your eldest
   sibling's middle name?"
3. The account name "Jim" together with this question is a reference to Captain James T. Kirk from *Star Trek*
   (Juice Shop uses fictional-character references for several of its seeded accounts). Kirk's older brother is
   George Samuel Kirk, so the middle name is publicly documented as **Samuel**.
4. Enter `Samuel` as the answer, set a new password, and submit. The app confirms "Your password was successfully
   changed."
5. The Score Board reports the "Reset Jim's Password" challenge ("Reset Jim's password via the Forgot Password
   mechanism with the original answer to his security question.") as solved.
6. Log in with `jim@juice-sh.op` and the newly set password to confirm the takeover (not separately screenshotted
   here, but the password-change confirmation already demonstrates the account was reset).

## Evidence
![Forgot Password form confirming the password change and the "Reset Jim's Password" challenge solved banner](../../evidence/juice-shop/JS-A07-002-1.png)

## Impact
An attacker who only knows (or guesses) an account's email and can do a small amount of public research can take over
that account through the password reset flow, without any interaction from the real user and without needing any
credentials beforehand (integrity: high — the attacker sets a new password; no data is read directly, so
confidentiality is unaffected by this step alone, though it leads to full account access afterwards).

## Detection
Review which security questions are offered to users and whether their likely answers are discoverable from public
sources (social media, public records, in this app's case even fictional lore used as seed data). Monitor password
reset attempts for unusual patterns, such as many reset attempts against the same account from different sources.

## Mitigation
Remove security questions as a reset mechanism, or restrict them to questions whose answers are not realistically
discoverable and are unique per user (never a fixed, guessable list). Prefer email- or app-based reset links/codes
with expiry, combined with rate limiting on reset attempts, and offer two-factor authentication (already present
elsewhere in this app) as an additional safeguard on sensitive accounts.

**Root cause:** The reset flow accepts the answer to a fixed knowledge-based question as the only proof of identity,
and that answer is public trivia, so it works like a password anyone can look up.

**Fix:**
- Replace the question with a single-use random reset token sent to the account's email address, valid for a short
  time (e.g. 15–30 minutes), stored only as a hash and invalidated after use or a newer request.
- If questions must stay for a transition period, use them only as an extra check on top of the emailed token,
  never on their own.
- Rate-limit reset attempts per account and per source IP, and after a successful reset notify the user and end all
  existing sessions.

Example (illustrative, not a patch of Juice Shop's source):
```js
const token = crypto.randomBytes(32).toString('hex')
const tokenHash = crypto.createHash('sha256').update(token).digest('hex')   // only the hash is stored
await ResetTokenModel.create({ UserId: user.id, tokenHash, expiresAt: Date.now() + 15 * 60 * 1000 })
await sendResetMail(user.email, token)
```

**Defence in depth:**
- Ask for the 2FA code during the reset when the account has it enabled.

**Verify the fix:**
1. Repeat steps 1–4: answering `Samuel` no longer changes the password; the flow only sends a link to the account's
   email.
2. Use an expired or already-used reset link: it is rejected.

## References
- OWASP Top 10:2025 – A07 Authentication Failures
- CWE-640: Weak Password Recovery Mechanism for Forgotten Password
- OWASP Forgot Password Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
- OWASP ASVS 5.0 – V6 Authentication
