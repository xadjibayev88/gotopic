// Hikoya filmlarini chizadi: node scripts/content/film/render.mjs [bob-id,…] → public/content/library/*.{mp4,jpg}
// Playwright (Chromium) va ffmpeg kerak. Sahnalar: scenes.js, chizmalar: art.js. Musiqa yo'q — ilovada matn ovozi o'qiladi.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const FPS = 30; const SEC = 10; const W = 960; const H = 540;
const out = new URL('../../../public/content/library/', import.meta.url).pathname;
/** Kitob muqovasi: qaysi sahnaning qaysi soniyasi (3:4). */
const COVERS = { 'hana-seoul': ['hana-seoul-3', 24], 'tiger-moon': ['tiger-moon-3', 25], 'lucky-day': ['lucky-day-1', 5], 'sowol-poems': ['sowol-poems-3', 5], 'cafe-job': ['cafe-job-1', 5], 'sun-moon': ['sun-moon-1', 15], heungbu: ['heungbu-2', 27], seosi: ['seosi-1', 5] };
mkdirSync(out, { recursive: true });
const srv = createServer((q, r) => {
  const f = basename(q.url.split('?')[0]);
  try { const d = readFileSync(new URL(f, import.meta.url)); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(d); } catch { r.writeHead(404); r.end(); }
}).listen(0);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${srv.address().port}/film.html`);
await page.waitForFunction('window.ready'); await page.evaluate('ready');
const img = async (...a) => Buffer.from((await page.evaluate((x) => window.shot(...x), a)).split(',')[1], 'base64');
const only = process.argv[2]?.split(',');
for (const n of (await page.evaluate('names')).filter((x) => !only || only.includes(x))) {
  const count = await page.evaluate((k) => window.count(k), n);
  writeFileSync(`${out}${n}.jpg`, await img(n, 5, W, H, true, 0.86));
  const cover = count === 1 ? [n, 5] : Object.values(COVERS).find((c) => c[0] === n);
  if (cover) writeFileSync(`${out}cover-${count === 1 ? n : n.replace(/-\d$/, '')}.jpg`, await img(...cover, 600, 800, true, 0.88));
  if (process.argv[3] === 'still') continue;
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-crf', '25', '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-force_key_frames', `expr:gte(t,n_forced*${SEC / 2})`, '-movflags', '+faststart', `${out}${n}.mp4`].map(String), { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  for (let i = 0; i < count * SEC * FPS; i++) { const b = await img(n, i / FPS, W, H, false, 0.95); if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  if (await done) throw new Error(`${n}: ffmpeg xatosi`);
  console.log(n);
}
await browser.close(); srv.close();
