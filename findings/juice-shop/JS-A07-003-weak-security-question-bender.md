---
id: JS-A07-003
title: Second weak, fictional-lore-based security question also enables password reset takeover
source: juice-shop
target: "Juice Shop v20.2.0 / Forgot Password flow for bender@juice-sh.op"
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
  - evidence/juice-shop/JS-A07-003-1.png
---

## Summary
The password reset flow for `bender@juice-sh.op` uses the security question "Company you first work for as an
adult?", whose answer is a reference to the *Futurama* character Bender (the "Stop'n'Drop" suicide-booth company from
the show) and is publicly documented in fan sources. This is the same class of weakness as `JS-A07-002` (Jim's
account), affecting a second account.

## Attack concept
See `JS-A07-002` for the general weakness (security questions whose answers are public, researchable trivia rather
than secrets only the account owner would know). This finding shows the same flaw is not limited to one account: the
application consistently uses fictional-character trivia as security answers across multiple seeded users, so the
weakness is systemic rather than a one-off mistake.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`), open http://127.0.0.1:3000, and open **Forgot your password?**.
2. Enter `bender@juice-sh.op`. The security question shown is: "Company you first work for as an adult?"
3. Bender is a reference to the robot character from *Futurama*, whose backstory includes being scrapped from a job
   bending girders for a suicide-booth company called "Stop'n'Drop" — documented on fan wikis.
4. Enter `Stop'n'Drop` (apostrophes included) as the answer, set a new password, and submit. The app confirms "Your
   password was successfully changed."
5. The Score Board reports the "Reset Bender's Password" challenge ("Reset the password of Bender's internal account
   via the Forgot Password mechanism with the original answer to his security question.") as solved.

## Evidence
![Forgot Password form confirming the password change and the "Reset Bender's Password" challenge solved banner](../../evidence/juice-shop/JS-A07-003-1.png)

## Impact
Same as `JS-A07-002`: full account takeover through the password reset flow, requiring only public research and no
interaction from the real account owner, no prior credentials, and no elevated privileges (integrity: high;
confidentiality unaffected by the reset step itself). That this pattern repeats across at least two accounts
(`jim`, `bender`) indicates a systemic design choice rather than an isolated mistake.

## Detection
Same as `JS-A07-002`. Additionally, audit all seeded/default security questions and answers as a set, not just
per-account, since a shared weak pattern across accounts means a single research method (here: looking up a
*Futurama* fan wiki) compromises multiple accounts.

## Mitigation
Same as `JS-A07-002`: remove or restrict security questions to non-discoverable, user-chosen content; prefer
expiring reset links/codes with rate limiting; enable two-factor authentication on accounts that support it.

## References
- OWASP Top 10:2025 – A07 Authentication Failures
- CWE-640: Weak Password Recovery Mechanism for Forgotten Password
- Related finding: `JS-A07-002` (same weakness class, different account)
- OWASP Forgot Password Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
