# Fatima Academy — loyiha qoidalari (Claude va dasturchilar uchun)

Telegram bot + Mini App + Admin Panel. Fatima Sadirkhanova qandolatchilik kurslari.

## Foydalanuvchi haqida
- Dasturchi emas: javoblar oddiy **o'zbek tilida**, kod haqida emas — nima o'zgargani va nima qilish kerakligi.
- Mijozlarga (o'quvchilarga) bot orqali biror xabar yuborishdan oldin **matnni avval foydalanuvchiga ko'rsating** va roziligini oling.
- Zapusk ketmoqda: katta o'zgarishlarni mijozlar kam vaqtda qiling, har o'zgarishdan keyin server ishlayotganini tekshiring.

## QAT'IY QOIDA: kursga kirish havolasi faqat BIR MARTALIK
Bu qoida buzilmasligi kerak. `npm test` (test/access.test.js) uni tekshiradi va Render build'ida
majburiy — test o'tmasa, yangi versiya ishga tushmaydi.

1. O'quvchiga **ochiq (umumiy) kanal havolasi hech qachon berilmaydi** — na botda, na Mini App'da.
   Kursdagi `accessLink` faqat kanalni topish uchun, o'quvchiga ko'rsatilmaydi.
2. Havola faqat kurs **kanalga ulangan** (`course.channelId`) bo'lsa beriladi: har o'quvchiga shaxsiy,
   «qo'shilish so'rovi» (`creates_join_request`) havolasi. Bot faqat havola egasini qabul qiladi,
   qabul qilgach havolani yopadi (`revokeChatInviteLink`). Begona rad etiladi.
3. Har safar yangi havola: ishlatilmagan eskisi yopilib, yangisi beriladi (eskirgan havola berilmaydi).
4. Kursni kanalga ulash — **kanal nomi muhim emas**:
   - kursdagi havola = kanalning asosiy havolasi → avtomatik;
   - kanalsiz faol kurs bitta va bo'sh kanal (bot admin) bitta → avtomatik juftlanadi;
   - boshqa holatda taxmin qilinmaydi — bot egasidan «Bu kanal qaysi kursniki?» tugmalari bilan so'raydi.
   - Nom bo'yicha taxmin qilish TAQIQLANGAN (oldin «Chococherry» «Chocobanana» kanaliga adashib ulangan).
5. Kurs kanalga ulanishi bilan to'lagan, lekin havola olmagan o'quvchilarga bir martalik havola avtomatik yuboriladi
   (`deliverPendingAccess`).

Kod: `src/services/access.js`, `src/controllers/botController.js` (askLinkChannel, ownerLinkChannel,
deliverPendingAccess), `miniapp/src/components/AccessButton.jsx` (faqat `protected` havola).

## Boshqa muhim qoidalar
- **render.yaml'da `plan: starter`** — `free` ga qaytarmang (Blueprint har deployda tarifni shu fayldan oladi;
  `free` bo'lsa server limitga tushib to'xtaydi).
- To'lov: faqat karta + chek, egasi Telegram'da «✅ To'landi» bosadi. Multicard olib tashlangan.
- Bot egalari: `OWNER_ID` (vergul bilan bir nechta).
- Mijoz imkoniyatlari (savol, izoh) va Onboarding — Admin Panel'dan boshqariladi (Setting jadvali).
- Maxfiy kalitlar (token, parol, baza) faqat `.env`/Render'da — gitga yozilmaydi.

## Baza (Neon) trafigi
- Neon bepul tarifida oyiga 5 GB trafik limiti bor; 2026-dekabrda limit tugab, baza to'xtadi → Launch tarifiga o'tkazildi.
- Trafikni kamaytirish: rasmlar server xotirasida keshlanadi, katta rasmlar 1600px gacha kichraytiriladi,
  Admin arizalar 30 soniyada va faqat ochiq sahifada yangilanadi. Bazaga ortiqcha so'rov qo'shmang.
