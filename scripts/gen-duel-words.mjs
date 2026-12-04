// src/shared/duel-words.json ni kurs so'zlaridan yaratadi (server duel savollari uchun).
// Ishga tushirish: node scripts/gen-duel-words.mjs  — kurs o'zgarsa qayta yarating (test tekshiradi).
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
const r = await build({ stdin: { contents: "import { wordPool } from './src/engine/minigames'; console.log(JSON.stringify(wordPool()));", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, platform: 'node', format: 'esm' });
const code = r.outputFiles[0].text;
const out = await import('data:text/javascript;base64,' + Buffer.from(code.replace('console.log(', 'globalThis.__w=(')).toString('base64'));
const words = JSON.parse(globalThis.__w).map((w) => [w.ko, w.uz, w.cat]);
writeFileSync('src/shared/duel-words.json', JSON.stringify(words) + '\n');
console.log('so\'zlar:', words.length);
