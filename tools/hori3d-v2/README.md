# Hori 3D (v2) — rasm asosida qayta qurilgan model

- Shakl: `cut.png` (egasining rasmi, foni olingan) → Hunyuan3D-2 (`hy.py`, bepul Space) → `H/build.py`, `H/prep.py`, `H/pads.py`.
- Tayyor mesh va suyaklar: `H/geo2.npz`, `H/rig.npz`, `H/pads.npy` (skanning asl GLB fayli hajmi tufayli repoda yo'q, shuning uchun build/prep qayta ishlatilsa `hy.py` avval yurgiziladi).
- Render: Blender `bpy` 5.2 (Cycles, CPU), haqiqiy mo'yna tolalari.
  `python H/ren.py R 480 540 16 0 1 salom` → `R/salom/000.png …` (shaffof fon, 24 fps, halqa).
- Harakatlar: `H/anim.py` (`CL` ro'yxati). Tekshiruv: `python H/chk.py salom,xafa` — panja boshga kirmasligi va sakrash yo'qligi.
- Holat: egasi ko'rib tasdiqlamaguncha ilovaga ulanmagan.
