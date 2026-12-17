---
id: JS-A02-003
title: Image hidden by steganography in a public About Us carousel picture
source: juice-shop
target: "Juice Shop v20.2.0 / GET /assets/public/images/carousel/5.png"
owasp: A02
cwe: CWE-656
severity: low
cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 3.7
tester: Samed
tools: Browser, OpenStego 0.8.6
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A02-003-2.png
  - evidence/juice-shop/JS-A02-003-3.png
  - evidence/juice-shop/JS-A02-003-4.webp
---

## Summary
One of the public images in the About Us slideshow, `carousel/5.png`, carries a second image hidden inside it with
steganography. The hidden picture can be extracted with a free tool and no password. Steganography hides data but
does not protect it, so anyone who notices the odd file can recover the content.

## Attack concept
Steganography hides a message inside an ordinary-looking file, usually by changing the least significant bits of
the pixels, so the carrier image looks unchanged to a human. It is not encryption: if the tool is known and no
password is used, anyone can run the extraction. Carrier files often stand out because they are larger than
similar files or use a lossless format such as PNG.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000 in a browser.
2. Open ☰ → **About Us** and look at the image slideshow under "Customer Feedback". It uses seven images
   `/assets/public/images/carousel/1.jpg` to `7.jpg`, except number 5, which is `5.png`.
3. Compare the files: the six JPG images are 21–25 KB each, while `5.png` (400×300) is 112 KB, about five times
   larger. This makes it the likely carrier.
4. Download http://127.0.0.1:3000/assets/public/images/carousel/5.png.
5. Open **OpenStego** → **Extract data**, select `5.png` as the input stego file, choose an output folder, leave the
   password empty and press **Extract data** (evidence 1).
6. OpenStego writes a hidden 100×100 PNG to the output folder. It shows the cartoon character Pickle Rick
   (evidence 2).
7. Open ☰ → **Customer Feedback** and submit a comment naming "Pickle Rick". The notification
   "You successfully solved a challenge: Steganography" appears (evidence 3).

Request used:
```http
GET /assets/public/images/carousel/5.png HTTP/1.1
Host: 127.0.0.1:3000
```

## Evidence
![OpenStego extract data settings](../../evidence/juice-shop/JS-A02-003-2.png)

![Image extracted from carousel/5.png](../../evidence/juice-shop/JS-A02-003-3.png)

![Challenge solved notification](../../evidence/juice-shop/JS-A02-003-4.webp)

## Impact
Anyone can recover the hidden content without an account or password. Here it is only a joke image, so the real
damage is small. The same pattern becomes serious when steganography is used to "hide" real data (internal notes,
keys, a covert channel for exfiltration or malware configuration) in public files: the data is exposed to everyone
who looks. Finding the right file and tool takes some effort (`AC:H`), and only a small amount of information is
disclosed (`C:L/I:N/A:N`), so the score is low.

## Detection
Compare file sizes and formats of similar assets and look for outliers. Run steganalysis tools (for example
`zsteg`, `stegseek`, `binwalk`, or OpenStego's extract function without a password) on suspicious images. In a
release pipeline, check that public assets match the approved design files byte for byte.

## Mitigation
Never use steganography or other hiding techniques as a security control; anything confidential must be removed
from public assets or protected with access control and real encryption. Re-encode or strip images from untrusted
sources before publishing them (re-encoding destroys most hidden payloads), and keep a review step for assets
added to the web root.

**Root cause:** Data was "hidden" in a public asset with password-less steganography, treating concealment as a
protection, and assets reach the web root without a review or re-encoding step.

**Fix:**
- Replace `carousel/5.png` with a clean, re-encoded copy of the intended picture (for example JPEG, like the other six
  carousel images).
- Add a build step that re-encodes every public image and strips its metadata (for example ImageMagick `-strip` or the
  `sharp` library) before it is copied into `assets/public`.
- Keep confidential content out of public assets entirely; if it must be distributed, encrypt it and control access
  on the server.

**Defence in depth:**
- Compare public assets against the approved design files by hash in the release pipeline, and flag size outliers such
  as a 112 KB PNG among 21–25 KB JPEGs.

**Verify the fix:**
1. Repeat steps 3–5: the carousel no longer contains the 112 KB PNG outlier, and OpenStego extraction with an empty
   password on the served image finds no embedded data.
2. Check that the About Us slideshow still shows all seven images correctly.

## References
- OWASP Top 10:2025 – A02 Security Misconfiguration (Juice Shop category "Security through Obscurity", mapped in
  `data/juice-shop-challenges.json`)
- CWE-656: Reliance on Security Through Obscurity
- MITRE ATT&CK T1027.003 Obfuscated Files or Information: Steganography: https://attack.mitre.org/techniques/T1027/003/
- OpenStego: https://www.openstego.com/
- OWASP ASVS 5.0 – V14 Data Protection
