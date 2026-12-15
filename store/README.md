# Ilmify: App Store va Google Play uchun materiallar

Uchta alohida ilova (`app.config.ts` dagi variantlar):

| Ilova | Bundle / package | Rang |
|---|---|---|
| Ilmify O‘quvchi | `uz.ilmify.student` | #2F5BFF |
| Ilmify Ustoz | `uz.ilmify.teacher` | #7C4DFF |
| Ilmify Ota-ona | `uz.ilmify.parent` | #0EA597 |

Har bir ilova papkasida (`student/`, `teacher/`, `parent/`):

```
appstore/
  icon-1024x1024.png                 App Store ikonkasi (RGB, alfasiz, burchaklar to‘g‘ri; Apple o‘zi yumaloqlaydi)
  screenshots-6.9in-1320x2868/       iPhone 6.9" (majburiy to‘plam), PNG, RGB
  screenshots-6.5in-1284x2778/       iPhone 6.5" (ixtiyoriy, eski qurilmalar uchun)
googleplay/
  icon-512x512.png                   Play ikonka (32-bit PNG)
  feature-graphic-1024x500.png       Feature graphic (24-bit, alfasiz)
  screenshots-phone-1080x1920/       Telefon skrinshotlari, 9:16
listing.md                           Nom, subtitle, qisqa va to‘liq tavsif, kalit so‘zlar (uz / ru / en)
```

`brand/`: vektor logo (`emblem-white.svg`, `emblem-blue.svg`, `emblem-ink.svg`) va shaffof PNG nusxalari.
`_old-icons/`: ilovaning avvalgi ikonkalari (zaxira).

## Skrinshotlar

Hammasi ilovaning haqiqiy ekranlari (demo markaz ma’lumotlari bilan), iPhone 6.9" o‘lchamida 3x olingan. Tartib:

- **O‘quvchi (6):** bosh sahifa, darslar, IELTS mock natijasi, coin market, jurnal, yangiliklar
- **Ustoz (5):** bugun, davomat, guruh jurnali, uy vazifasi natijalari, writing/speaking tekshirish
- **Ota-ona (5):** farzandim, jurnal, mock natijasi, to‘lovlar, yangiliklar

Fayllar raqam bo‘yicha tartiblangan (`01-…`). Shu tartibda yuklang: birinchi 3 tasi qidiruv natijasida ko‘rinadi.

## Ikonkalar

Emblem (qalpoqcha + lupa) vektorda qayta chizildi: shakli, ranglari va proporsiyasi asl bilan bir xil. Eskisida tepada gorizontal chiziq va xira chetlar bor edi. Yangi ikonkalar `assets/brand/` ga ham qo‘yildi (`icon-*.png`, `adaptive-*.png`). Shuning uchun keyingi `eas build` dagi ikonka do‘kondagi bilan bir xil bo‘ladi (Apple ikonkani build ichidan oladi). Eskilari `_old-icons/` da.

## Tillar

- **Google Play:** o‘zbek tili bor. `uz`, `ru-RU`, `en-US` ga mos matnlarni qo‘ying.
- **App Store:** o‘zbek tili lokalizatsiyasi yo‘q. Tavsiya: asosiy til **English (U.S.)**, unga o‘zbekcha matn; **Russian** ga ruscha; **English (U.K.)** ga inglizcha. O‘zbek tilidagi iPhone asosiy tilni ko‘rsatadi.

## Yuklashdan oldin kerak bo‘ladi (materiallarda yo‘q)

1. **Maxfiylik siyosati URL** ikkala do‘konda majburiy. Hozir saytda bunday sahifa yo‘q (masalan `https://www.ilmify-edu.uz/privacy` kerak).
2. **Support URL** (App Store): sayt yoki aloqa sahifasi.
3. **Review uchun demo hisob.** Ilovaga faqat markaz bergan login bilan kiriladi, shuning uchun Apple va Google tekshiruvchisiga demo login berish shart. Demo markaz loginlari `backend/scripts/demo/bahriyev-logins.csv` da: o‘quvchi uchun Zilola, ustoz uchun Sherzod Karimov, ota-ona uchun Ravshan.
4. **iPad.** `app.config.ts` da `supportsTablet: true`. Bunda App Store iPad 13" skrinshotlarini (2064×2752) ham talab qiladi. Ilova telefon uchun qilingan; iPad kerak bo‘lmasa `supportsTablet: false` qiling, shunda iPad skrinshotlari so‘ralmaydi.
5. **Nom bandligi.** App Store'da nom noyob bo‘lishi kerak. «Ilmify O‘quvchi» band bo‘lib chiqsa, `Ilmify: O‘quvchi` kabi variantni sinab ko‘ring.
6. **Google Play «Data safety» va App Store «App Privacy»:** ism, telefon raqam, profil rasmi; ustoz ilovasida joylashuv va kamera (kelib-ketish selfisi); to‘lov ma’lumotlari ilovada saqlanmaydi (to‘lov provayderi orqali).
7. **Content rating:** ta’lim ilovasi, 4+ / Everyone. Ichida chat bor: so‘rovnomada «users can interact» ni belgilang.

## Qayta yaratish

Skriptlar sessiyaning vaqtinchalik papkasida qoldi (`cdp.mjs` ekranlarni oladi, `frames.py` ramkalarni yasaydi). Kerak bo‘lsa, ularni loyihaga ko‘chirib beraman.
