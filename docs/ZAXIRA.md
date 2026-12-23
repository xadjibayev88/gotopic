# Baza zaxirasi

Har kecha 03:00 (Toshkent) dan keyin server bazadan nusxa oladi, butunligini tekshiradi, shifrlaydi va Telegram'dagi birinchi admin chatiga `gotopic-YYYY-MM-DD.gtbk` nomi bilan yuboradi. Fayl 45 MB dan oshsa `.01`, `.02` … bo'laklarga bo'linadi. Yuborilmasa, chatga ogohlantirish keladi va server har soatda qayta urinadi.

**Parol:** Railway → gotopic → Variables → `BACKUP_PASSWORD`. Uni Railway'dan tashqarida ham saqlang: parolsiz zaxirani hech kim ocha olmaydi. Parol almashtirilsa, eski fayllar eski parol bilan ochiladi.

## Tiklash

1. Telegram'dan faylni (bo'lak bo'lsa, hammasini) yuklab oling.
2. Loyiha papkasida:
   ```
   BACKUP_PASSWORD='parol' node server/restore-backup.ts tiklangan.db gotopic-2026-12-22.gtbk
   ```
   Buyruq foydalanuvchilar sonini va baza butunligini ko'rsatadi, mavjud faylni ustidan yozmaydi.
3. Server to'xtatilgan holatda faylni diskka `/data/salut.db` qilib qo'ying, eski `salut.db-wal` va `salut.db-shm` ni olib tashlang (avval eskisidan nusxa saqlang), so'ng serverni ishga tushiring.

Ovoz keshi (`/data/say`) zaxiraga kirmaydi: u o'zi qayta yaratiladi.

## Yangi serverga ko'chish

Ishga tushirish buyrug'i `node server/first-run.ts && exec node server/main.ts`. Diskda `/data/salut.db` bo'lmasa, ilova o'rniga «ko'chmoqda» sahifasi turadi va bot adminga yozadi. Admin eng oxirgi `.gtbk` faylni botga qayta yuboradi — baza tiklanadi va ilova o'zi ochiladi. O'zgaruvchilar (`BACKUP_PASSWORD`, `TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_CHAT_ID`, `SESSION_SECRET` …) eski serverdan avval ko'chirilgan bo'lishi kerak.
