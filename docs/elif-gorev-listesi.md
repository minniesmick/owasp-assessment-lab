# Elif — görev listesi (A01, A07, A10)

Kaynak: `data/juice-shop-challenges.json` ve `docs/owasp-mapping.md`. Sayılar katalogdan alındı:
A01 = 14 challenge, A07 = 9 challenge, A10 = 1 challenge. Zorluk 1 (kolay) – 6 (zor).

## Nasıl çalışılır
1. Juice Shop'u yerelde aç (`docker compose up -d`), sadece `http://127.0.0.1:3000` üzerinde çalış.
2. Challenge'ı çöz. Önce tarayıcı DevTools, gerekirse Burp / ZAP (`docs/methodology.md`).
3. Çözdüğün her challenge için `findings/_TEMPLATE.md` dosyasını kopyala ve doldur. Bulgu dosya adı: `JS-A01-001-kisa-ad.md`.
4. Ekran görüntüsünü `evidence/juice-shop/JS-A01-001-1.png` olarak kaydet.
5. CVSS için `scripts/cvss.py` kullan. `python3 scripts/validate.py` hatasız geçmeli.
6. Başka bir ekip üyesi bulguyu yeniden üretince `status: reviewed` yapılır.
7. Çözdükten sonra `python3 scripts/progress.py` ile ilerlemeni kaydet (`progress/elif.json`).

Her challenge ayrı bulgu olmak zorunda değil. Aynı zayıflığı gösteren challenge'ları tek bulguda birleştirebilirsin.

## A01 — Broken Access Control (14)
Hedef: en az 4 bulgu. Önce kolaylardan başla.

| Zorluk | Challenge | Not |
|---|---|---|
| 1 | Web3 Sandbox | |
| 1 | Outdated Allowlist | Yönlendirme (Unvalidated Redirects) |
| 2 | Admin Section | |
| 2 | View Basket | IDOR örneği |
| 2 | Five-Star Feedback | |
| 2 | AI Debugging | |
| 3 | Manipulate Basket | |
| 3 | Forged Feedback | |
| 3 | Forged Review | |
| 3 | Product Tampering | |
| 3 | CSRF | PortSwigger CSRF lab'ı ile eşle |
| 4 | Allowlist Bypass | Outdated Allowlist ile tek bulgu olabilir |
| 4 | Easter Egg | |
| 6 | SSRF | PortSwigger SSRF lab'ı ile eşle |

PortSwigger (kategori için en az 2 lab): access control / IDOR, path traversal, CSRF, SSRF.

## A07 — Authentication Failures (9)
Hedef: en az 3 bulgu.

| Zorluk | Challenge |
|---|---|
| 2 | Password Strength |
| 3 | Bjoern's Favorite Pet |
| 3 | GDPR Data Erasure |
| 3 | Reset Jim's Password |
| 4 | Login Bjoern |
| 4 | Reset Bender's Password |
| 5 | Change Bender's Password |
| 5 | Reset Bjoern's Password |
| 5 | Two Factor Authentication |

Parola sıfırlama challenge'ları aynı zayıflığa dayanıyor (zayıf güvenlik sorusu / sıfırlama akışı). Bunları tek bulguda toplamak mantıklı.
PortSwigger (en az 2 lab): authentication, OAuth. JWT konusu A04 ile ortak. Hangisine yazıldığını makalede gerekçelendirin.

## A10 — Mishandling of Exceptional Conditions (1)
Katalogda sadece **Error Handling** (zorluk 1) var. Tek challenge ile kategori "weak" kalır.
- Juice Shop: Error Handling challenge'ı için bir bulgu.
- PortSwigger: hata mesajlarıyla bilgi sızması (information disclosure) lab'larından en az 1–2 tane.
- Alper'in `JS-A05-002` bulgusunda gördüğü veritabanı hata mesajı (tek tırnak) A10 ile ilgili. Aynı olayı iki kategoriye yazmayın, birine atıfla yetinin.

## Teslim ölçütü (öneri)
- A01: ≥ 4, A07: ≥ 3, A10: ≥ 1 Juice Shop bulgusu + her kategoride ≥ 1 PortSwigger write-up.
- Her bulgu `status: confirmed`, kanıt görüntüsü var, `validate.py` temiz.
- Bitince `docs/owasp-mapping.md` kapsam sütununu gerçek sayılara göre güncelle.
