# Hori — GoTopic maskoti

Oq yo'lbars, ko'k ko'z, pushti burun va panjalar, binafsha GoTopic koftasi. Model 3D: skelet, taralgan mo'yna, Blender Cycles'da chizilgan. Ilovaga tayyor harakat kliplari ko'rinishida keladi (telefonda mo'yna hisoblanmaydi).

## Kodda ishlatish

```tsx
import { GotopicMascot, MascotEmotion, mascot } from '../mascot';

<GotopicMascot emotion={MascotEmotion.Greeting} size={120} animated showShadow onTap={…} />
<GotopicMascot emotion="auto" talks="left" />   // umumiy holatga ulangan, gap pufagi bilan
mascot.emit('correct');                         // ilova voqeasi → emotsiya + gap
```

| Fayl (`src/mascot/`) | Vazifasi |
|---|---|
| `emotions.ts` | 15 emotsiya: klip, davomiylik, ustuvorlik |
| `events.ts` | Voqea → emotsiya → gap. **Yagona xarita, tasodifiy tanlov yo'q** |
| `controller.ts` | `MascotController`: holat, reaksiya, ustuvorlik, navbat, pufak vaqti |
| `player.ts` | Kliplarni o'ynatish: bitta WebGL, umumiy videolar, zaxira rasm |
| `GotopicMascot.tsx`, `MascotBubble.tsx`, `mascot.css` | Komponent va pufak |
| `bindings.ts` | Ovoz o'qilishi, ilovaga qaytish, internet uzilishi |
| `alias.ts` | Eski 79 nom → 15 emotsiya (`HoriMascot`, `palMood` shu orqali) |
| `clips/` | `<nom>.mp4` (iPhone, Android), `<nom>.webm` (VP9), `<nom>.webp` (zaxira rasm), `meta.json` |

## Voqealar

| Voqea | Emotsiya |
|---|---|
| Ilova ochildi, foydalanuvchi qaytdi | greeting |
| To'g'ri javob | happy (1,5 s) |
| 5 ta ketma-ket to'g'ri | excited |
| Xato | sad → motivation |
| Ketma-ket ikkinchi xato | motivation |
| Tinglash mashqi / o'qish / yozish va gap tuzish | listening / reading / thinking |
| Ovoz o'qilyapti | speaking |
| Dars tugadi, test o'tdi | victory |
| Test o'tmadi | motivation |
| Yangi daraja | levelUp |
| Yutuq | excited |
| 40 s harakatsiz | sleeping |
| Internet uzildi | sad → motivation |

Ustuvorlik: levelUp > victory > excited > happy/sad/motivation > greeting/surprised > qolganlari.

## Ovozli suhbatdagi tuyg'ular

Har javobning tuyg'usi serverdan keladi (`ViviCue.face`, 16 ta) va gap boshlanishidan oldin almashadi; Hori gapirganda ham, o'quvchini tinglaganda ham shu yuzda qoladi, keyingi javobda o'zgaradi.

| Tuyg'u | Klip | Qachon |
|---|---|---|
| happy, amused | talkHappy, talkFun | salom, quvnoq gap, hazil |
| proud, excited | talkProud, talkExcited | to'g'ri aytdi, katta yutuq |
| curious, confused | talkCurious | savol, tushunmay qoldi |
| surprised | talkSurprised | kutilmagan gap |
| supportive, calm | talkSoft, talkCalm | xatodan keyin dalda, xotirjam tushuntirish |
| skeptical, unimpressed, fired_up, sly | talkSkeptical, talkUnimpressed, talkFired, talkCool | rol o'yini, hazil bahs |
| nervous, sad | talkNervous, talkSad | xavotirli yoki g'amgin gap |

Xarita: `events.ts` → `TALK_MOOD`. Shakl va turish: `components/MoodAura.tsx`. Kiyim: `dress/<libos>.mood.*` (faqat suhbat ekranida yuklanadi).

## Klip formati

Bitta video 960×540: chapda rang (shaffoflikka ko'paytirilgan), o'ngda shaffoflik. Ilova ikkalasini birlashtiradi. Libosda kofta rangi (`hori/outfits.ts`) va alohida qatlam almashadi: bosh kiyim, sharf, medal — `src/mascot/dress/<libos>.webp` (atlas) + `.json` (har kadr uchun joylashuv va oldinda turgan panja silueti). Shuning uchun kiyim barcha 15 emotsiya va yurishda bir xil. `<libos>_<klip>.webp` — video yuklanguncha ko'rinadigan kiyingan rasm. Yasash: `H/hat.py` → `H/hands.py` → `dress.py`. Eski `w_` kliplari `tools/hori3d-v2/eski-libos/` da.

Tinch holat bir marta o'ynab, 5 soniya dam oladi (`player.ts`, `REST_MS`); imo-ishora bir marta o'ynab tinch holatga qaytadi.
Zaxira rasm chiqadigan holatlar: harakatni kamaytirish sozlamasi, `html.weak`, WebGL yo'q, trafikni tejash, videoni telefon to'xtatganda.

## Qayta chizish

`tools/hori3d-v2/README.md`. Yangi emotsiya: `H/anim.py` ga harakat → `ren.py` → `pack.py` → `emotions.ts` va `events.ts`.

## Yetishmayotgan assetlar

1. Barmoqlari bukiladigan panja rigi (hozir panja butun; «bosh barmoq» ishorasi yo'q).
2. Rassom ishlagan yuz blendshape'lari: A, E, I, O, U tovushlariga aniq mos og'iz.
3. Jonli ko'z kuzatuvi va real vaqtda aylantirish uchun yengil GLB (mo'yna kartalari bilan).
