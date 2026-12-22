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
