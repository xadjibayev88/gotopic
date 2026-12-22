// Zaxira rasmlar: har hissiyotning 3D modeldan olingan surati (src/hori/stills). Ishlatish: npx vite --port 5199, keyin node tools/hori3d/stills.cjs [bo'lak/jami] [bitta hissiyot]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const SEC = { peek: 1.7, reward: 2, jumping: 1.45, celebrating: 1.3, kiss: 1.2, yawning: 1.5, levelUp: 2.2, legendary: 1.2, eating: 1.5, hanbok: 3.2, trophy: 2, victory: 1.6, birthday: 1.4, excited: 1.5 };
(async () => {
  const [k, n] = (process.argv[2] || '0/1').split('/').map(Number); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  p.on('pageerror', (e) => console.log('XATO', e.message)); await p.goto('http://localhost:5199/tools/hori3d/still.html'); await p.waitForFunction(() => document.title === 'ok', null, { timeout: 40000 });
  const only = process.argv[3]; const names = (await p.evaluate(() => window.names)).filter((e, i) => (only ? e === only : i % n === k)), out = path.join(__dirname, '../../src/hori/stills');
  for (const e of names) for (const [f, px] of [['full', 230], ['bust', 130]]) { const d = await p.evaluate(([e, f, px, s]) => window.shot(e, f, px, s), [e, f, px, SEC[e] ?? 1.8]); fs.writeFileSync(path.join(out, e + (f === 'bust' ? '-b' : '') + '.webp'), Buffer.from(d.split(',')[1], 'base64')); }
  if (k === 0 && !only) for (const o of await p.evaluate(() => window.outfits)) for (const [f, px] of [['full', 230], ['bust', 130]]) { const d = await p.evaluate(([o, f, px]) => window.shot('smiling', f, px, 1.8, o), [o, f, px]); fs.writeFileSync(path.join(out, 'wear', o + (f === 'bust' ? '-b' : '') + '.webp'), Buffer.from(d.split(',')[1], 'base64')); }
  await b.close();
})();
