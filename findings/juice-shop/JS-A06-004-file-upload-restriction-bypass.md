---
id: JS-A06-004
title: Complaint file upload does not enforce its size or file-type restrictions
source: juice-shop
target: "Juice Shop v20.2.0 / POST /file-upload"
owasp: A06
cwe: CWE-434
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:L/A:L"
cvss_score: 5.4
tester: altay-aydogan
tools: curl
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A06-004-1.png
  - evidence/juice-shop/JS-A06-004-2.png
---

## Summary
The complaint file-upload endpoint presents itself as accepting only small PDF/ZIP attachments, but the server does
not enforce those limits: a file larger than 100 kB is accepted, and a file whose extension is not PDF/ZIP is accepted.
The restrictions exist in the UI/intent but are not applied as a server-side control.

## Attack concept
Upload restrictions (maximum size, allowed types) are security controls that must be enforced where the file is
received. If the server accepts whatever is sent, an attacker can push oversized files (storage/availability abuse) or
unexpected content types that later handling may mishandle. Relying on the client to pre-filter uploads is an insecure
design.

## Steps to reproduce
Authenticate first to obtain a token (the complaint page requires login).
1. **Oversized file** — create a ~150 kB file with a `.pdf` extension and upload it:
   ```
   curl -s -X POST http://127.0.0.1:3000/file-upload -H "Authorization: Bearer <token>" -F "file=@big.pdf;type=application/pdf"
   ```
   The server responds `204` and the "Upload Size" challenge solves (the >100 kB limit is not enforced).
2. **Disallowed type** — upload a small `.txt` file (an extension that is not pdf/xml/zip/yml/yaml):
   ```
   curl -s -X POST http://127.0.0.1:3000/file-upload -H "Authorization: Bearer <token>" -F "file=@note.txt;type=text/plain"
   ```
   The server responds `204` and the "Upload Type" challenge solves.
3. Verify via `GET /api/Challenges`: "Upload Size" and "Upload Type" both report `solved: true`. (Tool: curl.)

## Evidence
![Score Board: "Upload Size" solved](../../evidence/juice-shop/JS-A06-004-1.png)
![Score Board: "Upload Type" solved](../../evidence/juice-shop/JS-A06-004-2.png)

## Impact
An authenticated user can store files that exceed the intended size limit and files of unintended types on the server.
This enables storage/availability abuse (large or many files) and increases the attack surface for any downstream
processing that assumes a constrained type (integrity: low, availability: low). The request is remote and
low-complexity with only low privileges, giving a medium rating.

## Detection
Send files just over the size limit and with disallowed extensions/content types directly to the endpoint and check
for acceptance. In review, confirm the upload middleware enforces a `limits.fileSize` and an allow-list check on both
extension and detected content type (magic bytes), rejecting anything outside policy.

## Mitigation
Enforce a maximum file size at the upload middleware (reject, do not just warn) and validate the file type against an
allow-list by both extension and sniffed content type. Store uploads outside the web root with generated names, and
cap per-user storage. Apply these checks server-side regardless of what the client claims.

**Root cause:** `POST /file-upload` does not apply the 100 kB limit or the PDF/ZIP allow-list as blocking checks,
so any file the client sends is accepted and answered with `204`.

**Fix:**
- Configure the upload middleware with a hard 100 kB `fileSize` limit and return `413` when it is exceeded.
- Allow only the types the complaint feature needs (PDF and ZIP), checking both the extension and the leading magic
  bytes (`%PDF`, `PK\x03\x04`); return `400` for anything else.
- Make an upload error stop the request; never fall through to the success response.

Example (illustrative, not a patch of Juice Shop's source):
```js
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 },                          // larger files fail with LIMIT_FILE_SIZE
  fileFilter: (req, file, cb) => {
    const ok = /\.(pdf|zip)$/i.test(file.originalname)
    cb(ok ? null : new Error('Unsupported file type'), ok)
  }
})
// after upload: compare the first bytes with %PDF or PK\x03\x04 before storing
```

**Defence in depth:**
- Rate-limit uploads per user and cap per-user storage.

**Verify the fix:**
1. Upload the ~150 kB `big.pdf` again: the response is `413` and nothing is stored.
2. Upload `note.txt` again: the response is `400` and nothing is stored.

## References
- OWASP Top 10:2025 – A06 Insecure Design
- CWE-434: Unrestricted Upload of File with Dangerous Type
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- OWASP ASVS 5.0 – V5 File Handling
