
## Video va animatsiya

Before designing, generating or animating anything, read MOTION.md in full.

Every colour, font, timing and motion value comes from that file.

The file sets the look, not the ambition. When I say go all out, go all out.

If something I ask for is not covered there, ask me rather than choosing for yourself.

When you have finished, check your own frames against MOTION.md, fix what fails, and only then show me.
- **Dizayn — GoTopic premium (2026-12-22)**: ranglar, shriftlar va vaqtlar MOTION.md'dan. Tizim `src/design/` ichida: `tokens` → `base` → `shell` → `parts` → `learn`/`screens`/`tutor` → `motion` (styles.css dan keyin yuklanadi). Umumiy qismlar `src/components/gt.tsx`. Dars javobi va mukofot sahnalari `design/reward.css` (`RewardScene`, `Confetti`, `engine/fly.ts`), K-Drama va kutubxona `design/study.css`. Sahifa o'tishi, oyna va ketma-ket ochilish faqat `design/motion.css` da; kuchsiz telefon (`html.lite`, `html.weak`) darajalari `src/engine/perf.ts` da.
- **Hori (yangi 3D, 2026-12-22)**: `src/mascot/` — `GotopicMascot`, `MascotController`, 15 emotsiya. Libos — alohida qatlam (`dress.ts`, `dress/`), hamma sahifa va emotsiyada bir xil; qaysi libos kiyilishi faqat `currentLook` (`hori/unlock.ts`) dan. AI yordamchi oynasi: `components/assistant/`, ochish — `openAssistant()`. Voqea → emotsiya → gap faqat `events.ts` da; sahifadan `mascot.emit('correct')` chaqiriladi, tasodifiy tanlov yo'q. Batafsil: `docs/HORI-3D.md`. Mukofot faqat `applySession` va `grantOnce` dan (bir dars/bob/lavha — bir marta).
- **O'quv kontenti**: matn `scripts/content/*.txt` → `node scripts/content/build.mjs`; format va tekshiruv `src/shared/study.ts` (bob ichidagi `w` — shu bobning so'zi; mashqlar `makeQuiz` da). Faqat huquqi aniq matn va embed ochiq rasmiy video; admin qo'shgani `content_items` jadvalida.
- **Hikoya filmlari**: har bob uchun chizilgan animatsiya `scripts/content/film/` (`art.js` chizmalar, `scenes.js` sahnalar) → `node scripts/content/film/render.mjs [bob-id]` → `public/content/library/`, keyin `build.mjs`. Ko'rsatish: `src/components/film.tsx`, `design/film.css`. K-Drama foni — rasmiy videoning YouTube'dagi rasmi (nusxalanmaydi).
- **Segment va liga nishoni**: tablar faqat `<Seg at={…}>` (`components/gt.tsx`) orqali — ramka faol tugmani o'lchab oladi. Liga nishonlari `components/LeagueBadge.tsx` da.
- **Kunlik zaxira**: `server/backup.ts` — 03:00 (Toshkent) dan keyin shifrlangan baza Telegram'dagi birinchi admin chatiga boradi; parol faqat Railway'dagi `BACKUP_PASSWORD`. Tiklash: `docs/ZAXIRA.md`.
- **Kirish PIN va biometriya**: `pin-apex.css` + `LockOrb` (`components/PinLock.tsx`, `orb` rejimi); Telegram ichida `engine/tg-biometric.ts` (BiometricManager), boshqa joyda WebAuthn (`engine/biometric.ts`).
- **Seriya oynasi, maqsad va haftalik yakun**: `components/StreakSheet.tsx`, `design/streak.css`; hisob `engine/game.ts` (`STREAK_GOALS`, `claimStreakGoal`, `pendingRecap`).
- **Yuqori panel belgilari (3D)**: tanga, olov, baliqcha, chaqmoq — `tools/hud3d/` (scene.js → render.cjs → pack.py) → `public/hud/`. Ishlatish faqat `CoinIcon`/`FlameIcon`/`FishIcon`/`BoltIcon` (`components/TopBarIcons.tsx`); harakat faqat `play` qiymati o'zgarganda bir marta. Sahifa har doim tepadan ochiladi: `openAtTop` (`engine/scrollTop.ts`); ilova o'zi surmoqchi bo'lsa avval `freeScroll()`.
- **Yil yakuni va reytingda ko'tarilish (2026-12-23, naqsh: 21ar/open-ui)**: `components/YearStory.tsx` + `engine/year.ts` (10-dekabr – 15-yanvar, faqat foydalanuvchining o'z yozuvlari; 3 kundan kam bo'lsa chiqmaydi), `engine/climb.ts` (`useClimb`: o'z qatori ko'ringanda eski o'rindan yangisiga siljiydi). Ko'rinish: `design/year.css`.
- **3D buyumlar va sovg'a qutisi (2026-12-23)**: hammasi `tools/hud3d/scene.js` da chiziladi → `public/hud/`. Sahifada faqat `Item3D` (`components/Item3D.tsx`) va `GiftStill`/`GiftOpen` (`components/GiftBox.tsx`); ko'rinish `design/gift.css`. Quti bir marta ochiladi va tinch turadi.
- **Seriyani saqlash (2026-12-23)**: do'stlar va umumiy seriya — `server/friends.ts` + `friend-routes.ts`, `src/engine/friends.ts`, `components/Friends.tsx` (do'stga faqat ism, avatar va seriya ko'rinadi); soyabon, tiklash, klub va qaytish sahnalari — `components/StreakScenes.tsx`, hisob `engine/game.ts`. Kechki bot eslatmasi — `server/saver.ts` (matnlar almashib turadi); o'chirish Profilda (`ReminderSetting`).
- **Standart til — English (2026-12-23)**: yangi foydalanuvchiga ingliz tili (`src/i18n/choose.ts`), eski foydalanuvchi tili o'zgarmaydi. Yangi matndan keyin `node scripts/i18n-extract.mjs` va 11 tilga tarjima; AI ustozning birinchi gapi — `src/data/greet.ts`.
- **Ovozli suhbat (2026-12-24)**: `screens/voice/TalkScreen.tsx` + `engine/voice/` + `design/call.css`; maskot — `components/TalkMascot.tsx` (og'iz ovozdan: `engine/voice/level.ts`), xarakterlar ovozi va uslubi — `server/personas.ts`, tahlil — `FeedbackView.tsx`.
- **Ulashish (2026-12-24)**: faqat `engine/share.ts` (`openShare`, `shareText`) + `components/ShareSheet.tsx` + `server/share.ts`; Telegram ichida `navigator.share` ishlamaydi, shuning uchun rasm serverga vaqtincha qo'yilib, tayyor xabar/hikoya/yuklab olish ishlatiladi.
- **Profil sozlamalari**: hammasi bitta `Folder.set-all` ichida; yangi sozlama ham shu yerga.
- **O'yinlar (2026-12-24)**: `src/arcade/` — 5 o'yin (Yo'lak poygasi, So'z yomg'iri, Mavzu charxi, Uyqu buluti, Bahs ringi) va `Hub.tsx`; qoidalar `core.ts`, so'z ma'nolari 11 tilda `gloss.ts`, ilovaga xos hamma narsa faqat `host.tsx` da (qolgan fayllar uch ilovada bir xil). Ko'rinish `design/games.css`, 3D rasmlar `tools/arcade3d/` → `public/arcade/`. Ovoz saqlanmaydi, rekord faqat haqiqiy natijadan.
