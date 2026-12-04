# Altay — görev listesi (A03, A06, A08)

Kaynak: `data/juice-shop-challenges.json` ve `docs/owasp-mapping.md`. Sayılar katalogdan alındı:
A03 = 9 challenge, A06 = 16 challenge, A08 = 3 challenge. Zorluk 1 (kolay) – 6 (zor).

## Nasıl çalışılır
1. Juice Shop'u yerelde aç (`docker compose up -d`), sadece `http://127.0.0.1:3000` üzerinde çalış.
2. Challenge'ı çöz. Önce tarayıcı DevTools / curl, gerekirse Burp / ZAP (`docs/methodology.md`).
3. Gerçekten çözüldüğünü `GET /api/Challenges`'tan (ilgili challenge'da `solved: true`) doğrula.
4. Çözdüğün önemli challenge'lar için `findings/_TEMPLATE.md` dosyasını kopyala ve doldur. Bulgu dosya adı: `JS-A06-001-kisa-ad.md`.
5. Ekran görüntüsünü `evidence/juice-shop/JS-A06-001-1.png` olarak kaydet.
6. CVSS için `scripts/cvss.py` kullan. `python3 scripts/validate.py` hatasız geçmeli.
7. Her bulguda `tester: altay-aydogan`, `status: confirmed` (reviewed'ı başka bir ekip üyesi yapar).
8. Çözdükten sonra `python3 scripts/progress.py save altay` ile ilerlemeni kaydet (`progress/altay.json`).

Her challenge ayrı bulgu olmak zorunda değil. Aynı zayıflığı gösteren challenge'ları tek bulguda birleştir.

## A03 — Software Supply Chain Failures (9)
Hedef: en az 3 bulgu. Önce kolaylardan başla. (Juice Shop kategorisi: Vulnerable Components.)

| Zorluk | Challenge | key | Not |
|---|---|---|---|
| 3 | Vulnerable Infrastructure | vulnerableDockerImageChallenge | Bilinen CVE'li altyapı/temel imaj — **Bulgu 1** |
| 4 | Vulnerable Library | knownVulnerableComponentChallenge | Bilinen zafiyetli npm paketi — **Bulgu 2** |
| 4 | Legacy Typosquatting | typosquattingNpmChallenge | Typosquat npm bağımlılığı — **Bulgu 3** ile birleşir |
| 5 | Frontend Typosquatting | typosquattingAngularChallenge | Typosquat frontend bağımlılığı — **Bulgu 3** ile birleşir |
| 5 | Unsigned JWT | jwtUnsignedChallenge | `alg:none` kabulü — **Bulgu 4** ile birleşir |
| 6 | Forged Signed JWT | jwtForgedChallenge | Zayıf/kamuya açık anahtarla imza — **Bulgu 4** ile birleşir |
| 5 | Supply Chain Attack | supplyChainAttackChallenge | Zorsa not al, geç |
| 5 | Local File Read | lfrChallenge | Deserialization zincirine bağlı, zorsa geç |
| 6 | Arbitrary File Write | fileWriteChallenge | Zorsa geç |

Birleştirme: Legacy + Frontend Typosquatting → tek bulgu (typosquatting). Unsigned + Forged JWT → tek bulgu (JWT doğrulama zafiyeti).
Planlanan bulgular: **JS-A03-001** Vulnerable Infrastructure, **JS-A03-002** Vulnerable Library, **JS-A03-003** Typosquatting (2 challenge), **JS-A03-004** JWT (2 challenge, stretch).
PortSwigger: `docs/owasp-mapping.md`'de A03 için konu listelenmemiş (—). JWT lab'ları A04/A07 ile ortak; A03'e PS write-up zorunlu değil.

## A06 — Insecure Design (16)
Hedef: en az 4 bulgu. Önce kolaylardan (zorluk 1–3). (Juice Shop kategorileri: Improper Input Validation, Broken Anti Automation.)

| Zorluk | Challenge | key | Not |
|---|---|---|---|
| 1 | Zero Stars | zeroStarsChallenge | 0 yıldızlı feedback — **Bulgu 1** (client-side validation) |
| 1 | Repetitive Registration | passwordRepeatChallenge | Eşleşmeyen parola tekrarı — **Bulgu 1** ile birleşir |
| 2 | Empty User Registration | emptyUserRegistration | Boş email/parola ile kayıt — **Bulgu 1** ile birleşir |
| 1 | Missing Encoding | missingEncodingChallenge | Dosya adında kodlama eksikliği |
| 3 | Admin Registration | registerAdminChallenge | Kayıtta `role: admin` enjekte — **Bulgu 2** (privilege escalation) |
| 3 | Payback Time | negativeOrderChallenge | Negatif adet → negatif tutar — **Bulgu 3** (business logic) ile birleşir |
| 3 | Deluxe Fraud | freeDeluxeChallenge | Ödemeden deluxe üyelik — **Bulgu 3** ile birleşir |
| 3 | Upload Size | uploadSizeChallenge | Boyut limiti bypass — **Bulgu 4** (file upload) ile birleşir |
| 3 | Upload Type | uploadTypeChallenge | Tip/uzantı limiti bypass — **Bulgu 4** ile birleşir |
| 3 | CAPTCHA Bypass | captchaBypassChallenge | Captcha tekrar kullanımı — **Bulgu 5** (anti-automation, stretch) |
| 3 | Mint the Honey Pot | nftMintChallenge | Zorsa geç |
| 4 | Expired Coupon | manipulateClockChallenge | Zorsa geç |
| 4 | Poison Null Byte | nullByteChallenge | Zorsa geç |
| 5 | Extra Language | extraLanguageChallenge | Zorsa geç |
| 5 | Reset Morty's Password | resetPasswordMortyChallenge | Zorsa geç |
| 6 | Multiple Likes | timingAttackChallenge | Race condition, zorsa geç |

Birleştirme: Zero Stars + Repetitive Registration + Empty Registration → tek bulgu (sunucu tarafı doğrulama eksikliği). Payback Time + Deluxe Fraud → tek bulgu (iş mantığı). Upload Size + Upload Type → tek bulgu (dosya yükleme kısıtı).
Planlanan bulgular: **JS-A06-001** Client-side-only validation (3 challenge), **JS-A06-002** Admin self-registration, **JS-A06-003** Business logic / ödeme (2 challenge), **JS-A06-004** File upload bypass (2 challenge), **JS-A06-005** CAPTCHA bypass (stretch).
PortSwigger (elle yapılacak): business logic vulnerabilities, race conditions, file upload vulnerabilities — en az 1–2 lab.

## A08 — Software or Data Integrity Failures (3)
Hedef: en az 1 bulgu. (Juice Shop kategorisi: Insecure Deserialization.)

| Zorluk | Challenge | key | Not |
|---|---|---|---|
| 5 | Memory Bomb | yamlBombChallenge | YAML bomb → kaynak tüketimi — **Bulgu 1** adayı (en güvenli hedef) |
| 5 | Blocked RCE DoS | rceChallenge | `/dev/urandom` gibi sonsuz payload, engellenen RCE |
| 6 | Successful RCE DoS | rceOccupyChallenge | Container'ı kilitler, dikkat |

Üçü de güvensiz deserialization (B2B sipariş endpoint'i). Tek bulgu yeterli (hedef ≥1); hepsini "insecure deserialization" başlığı altında topla.
⚠️ Bu challenge'lar container'ı çökertebilir. Denemeden önce `python3 scripts/progress.py save altay` çalıştır; gerekirse `docker compose restart` (ilerleme sıfırlanabilir).
PortSwigger (elle yapılacak): insecure deserialization, prototype pollution — en az 1–2 lab.

## Teslim ölçütü
- A03: ≥ 3, A06: ≥ 4, A08: ≥ 1 Juice Shop bulgusu.
- Her bulgu `tester: altay-aydogan`, `status: confirmed`, kanıt görüntüsü var, `validate.py` temiz.
- Bitince `docs/owasp-mapping.md`'de A03/A06/A08 Coverage sütununu gerçek sayılara göre güncelle.
- `progress/altay.json` kaydedilir.
