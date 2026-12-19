---
name: deploy
description: GoTopic'ni serverga (Railway) chiqarish tartibi. Kod o'zgarishi tayyor bo'lganda, «chiqar», «deploy» deyilganda ishlatiladi.
---
# GoTopic'ni chiqarish

1. Tekshiruv: `npm run typecheck && npm run build`. Sinov fayllari repoda qolmasin.
2. Commit, `git push origin main`.
3. **Avtomatik yangilanish (webhook) 2026-12-18 dan beri ishlamaydi.** Push'dan keyin Railway 2-akkauntida qo'lda ishga tushiring:
   `mcp__Railway_603e9939__connect-service-source` — project `0ad52469-82b8-46a5-9f55-4ce7ddb96f46`, service `e56fd09a-5a0c-4ca2-aed8-f13e07e6b8f1`, repo `xadjibayev88/gotopic`, branch `main`.
4. 2–3 daqiqadan keyin `mcp__Railway_603e9939__list-deployments` (limit 1) bilan holat `SUCCESS` va commit hash to'g'riligini tekshiring.
5. Egasiga: mini ilovani yopib, qayta ochishni ayting.
