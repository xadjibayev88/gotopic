# Hori 3D

Hori — GoTopic'ning oq yo'lbarsi. Ilovada haqiqiy 3D model: skelet, mo'yna, 79 hissiyot, 10 libos. Ko'rish: Profil → Hori Animation Studio (`#/hori`).

## Kodda ishlatish

```tsx
<HoriMascot emotion="celebrating" outfit="default" size="large" interactive animation="auto" />
```

`react={{ emotion, ms, priority, key }}` bir martalik reaksiya beradi, tugagach `emotion` ga qaytadi (`onReactEnd`). `level` (0..1) og'izni ovozga moslaydi. `animation="still"` faqat rasm ko'rsatadi.

| Fayl | Vazifasi |
|---|---|
| `src/hori/hori.glb` | Model va skelet (1,0 MB, siqilganda ~0,5 MB) |
| `material.ts` | Mo'yna qatlamlari, ko'z, og'iz va chiziqlar shaderi |
| `rig.ts` | Suyaklar, prujina kanallari, qo'l-oyoq IK |
| `emotions.ts` | Hissiyotlar: poza, yuz, quloq, dum, harakat |
| `outfits.ts`, `props.ts` | Liboslar va buyumlar |
| `actor.ts` | Harakat boshqaruvi: ustuvorlik, o'tish, ko'z yumish, nafas |
| `stage.ts` | Bitta WebGL sahna, sifat pog'onalari |
| `stills/` | Zaxira rasmlar (WebP) |
| `tools/hori3d/` | Modelni yig'ish (`build.py`), rasm (`stills.cjs`), rolik (`reel.cjs`) |

## Yetishmayotgan professional assetlar

Hozirgi model kod bilan yig'ilgan (SDF → to'r). U haqiqiy 3D, lekin 3D rassom qo'li bilan ishlangan model darajasida emas. Studiya sifati uchun kerak:

1. Rassom chizgan (sculpt) va qayta topologiya qilingan tana: old, yon, orqa va 3/4 ko'rinish varag'i bilan.
2. Taralgan mo'yna teksturasi (yo'nalish va uzunlik xaritasi), 1024 px, KTX2.
3. Yuz blendshape'lari: qovoq, qosh, og'iz (A, E, I, O, U, M), lunj. Hozir yuz shaderda chiziladi.
4. Barmoqli panja rigi. Hozir 4 ta tayyor panja shakli almashadi.
5. Har libosning alohida to'qilgan modeli va mato teksturasi.
6. Animator qilgan kliplar (kamida: greeting, celebrating, dancing, streakFire, levelUp, goodbye).

**Ishlab chiqarish tartibi:** varaq tasdiqlanadi → bitta asosiy model → rig → blendshape → liboslar → kliplar → GLB. Har hissiyot uchun alohida yo'lbars yaratilmaydi: hammasi bitta model va bitta rig'dan chiqadi.

**Texnik chegara:** ≤ 45 000 uchburchak, ≤ 40 suyak, fayl ≤ 1,5 MB; masshtab hozirgi fayldagidek.

## Yakuniy modelni qo'yish

1. Blender'dan glTF Binary (`.glb`) eksport qiling: +Y yuqori, T-poza, animatsiyasiz.
2. Suyak nomlari aynan shunday bo'lsin: `hips, chest, head, earL, earR, armL, foreL, handL, legL, footL, armR, foreR, handR, legR, footR, tail0 … tail5`.
3. Qismlar (mesh) nomlari: `g_head, g_ear, g_legs, g_tail, g_hoodie, g_shirt, g_strings, g_pack, g_handOpen, g_handFist, g_handThumb, g_handPoint`. Har birida `POSITION`, `NORMAL`, `COLOR_0` bo'lishi shart: shader rang va mo'yna uzunligini shundan o'qiydi. `COLOR_0` kanallari `tools/hori3d/build.py` da yozilgan.
4. Faylni `src/hori/hori.glb` o'rniga qo'ying.
5. `npx vite --port 5199`, so'ng `node tools/hori3d/stills.cjs` — zaxira rasmlar yangi modeldan qayta olinadi.
6. `npx vitest run src/hori` va Studio'da ko'zdan kechirish.

Yuz blendshape bilan kelsa, `rig.ts` dagi yuz kanallarini (`material.ts` uniform'lari) morph target'larga ulash kerak: bu alohida kod ishi.

## Tezlik

O'lchov (2026-12-22, Chromium 390×800):

| Ko'rsatkich | Natija |
|---|---|
| 1,6 Mbit/s internetda matn ko'rinishi | 2,6 s |
| Hori rasmi ko'rinishi | 3,4 s |
| Hori jonlanishi | 7,1 s |
| 3D kod (alohida, keyin yuklanadi) | 160 KB (siqilgan) |
| Eng kuchsiz muhit (videokartasiz) | 3D o'zi o'chadi, ilova 60 kadr/s |

Haqiqiy telefonda 3D kadr tezligi bu muhitda o'lchanmagan (videokarta yo'q). Studio pastidagi qatorda telefonning o'z ko'rsatkichi chiqadi.

Himoyalar: 5 sifat pog'onasi; ekrandan chiqqan Hori chizilmaydi; juda sekin bo'lsa 3D 3 kunga o'chib rasm qoladi; WebGL yo'q, 2G yoki trafik tejash yoqilgan bo'lsa faqat rasm.
