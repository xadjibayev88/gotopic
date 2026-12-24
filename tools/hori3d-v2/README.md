# Hori 3D (v2) — rasm asosida qayta qurilgan model

- Shakl: `cut.png` (egasining rasmi, foni olingan) → Hunyuan3D-2 (`hy.py`, bepul Space) → `H/build.py`, `H/prep.py`, `H/pads.py`.
- Tayyor mesh va suyaklar: `H/geo2.npz`, `H/rig.npz`, `H/pads.npy` (skanning asl GLB fayli hajmi tufayli repoda yo'q, shuning uchun build/prep qayta ishlatilsa `hy.py` avval yurgiziladi).
- Render: Blender `bpy` 5.2 (Cycles, CPU), haqiqiy mo'yna tolalari.
  `python H/ren.py R 640 720 12 0 1 salom` → `R/salom/000.png …` (shaffof fon, 24 fps, halqa).
- Harakatlar: `H/anim.py` (`CL` ro'yxati). Tekshiruv: `python H/chk.py salom,xafa` — panja boshga kirmasligi va sakrash yo'qligi.
- Liboslar: `H/wear.py` (bosh kiyim, medal, sharf); `python H/renw.py RW 480 540 12 0 1` → `RW/w_<libos>/`.
- Ilova fayllari: `python pack.py R ../../src/mascot/clips` va `python pack.py RW ../../src/mascot/clips` → mp4, webm, webp, `meta.json`.
- Ko'rgazma roligi: `python comp.py video out.mp4`.
- Holat: `src/mascot/` orqali ilovaga ulangan (`docs/HORI-3D.md`).

## Suhbat kliplari va og'iz (2026-12-24)

- Yangi kliplar: `suhbat`, `ustoz`, `mehr`, `hazil`, `bezori` (har xarakter o'z harakati bilan gapiradi), `diqqat` (tinglaydi), `zarba`, `zarba2`, `nokaut` (o'yin).
- Gapirish kliplarida og'iz yopiq chiziladi. Ochiq shakllar alohida: `python mouth.py M suhbat,ustoz,mehr,hazil,bezori 32` → 7 ta shakl (a1–a4, o1, o2, e1) va har kadr uchun affin yurish.
- Ilovaga: `python pack.py R ../../src/mascot/clips suhbat,...`, `python addfiles.py mouth M ../../src/mascot`, libos qatlami uchun `H/hat.py HT2 ...` + `H/hands.py HT2`, keyin `python addfiles.py dress ../../src/mascot`.
- Qaysi shakl chiqishi ovozdan: `src/engine/voice/level.ts` → `src/mascot/mouth.ts`.

## Suhbat tuyg'ulari (2026-12-24)

- 11 ta klip: `shod`, `qiziq`, `hayron`, `gurur`, `yulduz`, `shubha`, `befarq`, `jahl`, `xavotir`, `afsus`, `xotir` → ilovada `talkHappy` … `talkCalm`. Yuzi va qo'llari shu tuyg'uda, og'zi yopiq chiziladi va ovozdan ochiladi.
- Tartib: `./run.sh <python>` (4 ta jarayon, uzilsa qolgan joyidan davom etadi) → `python mouth.py M <kliplar> 32` → `python H/hat.py HT2 <kliplar> 16 2` → `python H/hands.py HT2`.
- Ilovaga: `python pack.py R ../../src/mascot/clips <kliplar>`, `python addfiles.py mouth M ../../src/mascot`, `python addfiles.py mood ../../src/mascot`.
- Kiyimi alohida varaqda (`dress/<libos>.mood.webp` + `.json`): faqat suhbat ekranida yuklanadi, boshqa sahifalar og'irlashmaydi.
