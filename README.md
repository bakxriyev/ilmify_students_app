# Ilmify mobil ilovalari

Bitta kod bazasidan uchta ilova chiqadi: **O‘quvchi**, **Ustoz** va **Ota-ona**. Ular iOS va Android uchun.
Ilovalar ilmify backend’i (`api.ilmify-edu.uz`) bilan ishlaydi, veb paneldagi login va parollar bilan kiriladi.

| Ilova | `APP_VARIANT` | Bundle ID | Rang |
|---|---|---|---|
| Ilmify O‘quvchi | `student` | `uz.ilmify.student` | ko‘k |
| Ilmify Ustoz | `teacher` | `uz.ilmify.teacher` | binafsha |
| Ilmify Ota-ona | `parent` | `uz.ilmify.parent` | firuza |
| Ilmify (sinov uchun, rol tanlanadi) | bo‘sh | `uz.ilmify.app` | — |

iOS 26 da pastki menyu va kartalar tizimning **Liquid Glass** effektidan foydalanadi.
Android’da Material 3 menyu va xira shisha kartalar chiqadi.

## Nimalar bor

**O‘quvchi**
- Bosh sahifa: keyingi dars, oylik davomat, qarzdorlik, ustozlar (qo‘ng‘iroq qilish), yangiliklar.
- Davomat: oyma-oy ko‘rish, kelgan va kelmagan darslar, sababi bilan.
- To‘lovlar: qarzlar va to‘lovlar tarixi.
- Reyting: tangalar, ball, o‘rin.
- Profil va bildirishnomalar.

**Ustoz**
- Bugun: bugungi darslar va davomat holati, kelganini belgilash.
- Davomat belgilash: “Hammasi keldi” tugmasi, kelmaganlarga sabab yozish, saqlash.
- Guruhlar: darslar oyma-oy, o‘quvchilar ro‘yxati, to‘lov holati, qo‘ng‘iroq.
- Keldim / Ketdim: GPS bilan markaz radiusida belgilash, ixtiyoriy selfi.
- Oylik: markaz ruxsat bergan bo‘lsa, oyma-oy hisob-kitob.
- Parolni o‘zgartirish.

**Ota-ona**
- Bir nechta farzand o‘rtasida almashish (tanlov eslab qolinadi).
- Har bir farzandning darsi, davomati, to‘lovlari va ustozlari.
- Guruhdan chiqqan farzandning eski davomati ham ko‘rinadi.
- Parolni o‘zgartirish.

## Telefonda tez sinash (Expo Go)

```bash
npm install
```

```bash
npm run start:student
```

`start:teacher` yoki `start:parent` ham bor. Rol tanlanadigan umumiy ilova uchun `npm start` ishlating.
Terminaldagi QR kodni telefondagi **Expo Go** ilovasi bilan skaner qiling.

Lokal backend bilan sinash uchun manzilni o‘zgartiring.
Telefon kompyuter bilan bitta Wi-Fi’da bo‘lishi kerak, `localhost` o‘rniga kompyuterning IP manzilini yozing:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.10:4000 npm run start:teacher
```

## Do‘konga chiqarish (EAS Build)

Bir marta sozlash:

```bash
npm install -g eas-cli
```

```bash
eas login
```

```bash
eas init
```

Sinov uchun APK yoki internal build (`preview-student`, `preview-teacher`, `preview-parent`):

```bash
eas build --profile preview-teacher --platform android
```

App Store va Google Play uchun:

```bash
eas build --profile student --platform all
```

```bash
eas submit --profile student --platform ios
```

Profil nomlari: `student`, `teacher`, `parent`. Har biri o‘z bundle ID’si, nomi, ikonkasi va splash rangi bilan alohida ilova bo‘lib chiqadi.
iOS uchun Apple Developer hisobi (yiliga $99), Android uchun Google Play Console (bir martalik $25) kerak.

## Server manzili

Standart manzil `https://api.ilmify-edu.uz`. Uni `EXPO_PUBLIC_API_URL` muhit o‘zgaruvchisi bilan almashtirasiz.
Ilovada hech qanday maxfiy kalit saqlanmaydi. Tokenlar telefonning Keychain / Keystore xotirasida turadi.

## Tekshiruv

```bash
npm run typecheck
```

```bash
npm run lint
```

## Bilib qo‘yish kerak bo‘lgan cheklovlar (backend tomonida)

- O‘quvchi parolini faqat administrator o‘zgartiradi: backend o‘quvchiga bu so‘rovni yopgan. Ilova buni tushuntirib qo‘yadi.
- O‘quvchi ilovaga kirganda backend yangi qurilma sessiyasini ochadi. Bir vaqtda veb panelda ham o‘tirgan bo‘lsa, eski sessiya yopilishi mumkin.
- O‘quvchi panelidagi vazifalar, chat va do‘kon bu versiyaga kirmagan.
