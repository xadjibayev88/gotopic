// VAQTINCHA (2026-12-27): tayyor yo'lning haqiqiy tezligi. O'lchovdan keyin olib tashlanadi.
import type { AiProvider, TalkRequest } from './ai-provider.ts';
import type { AiRouteOperation, AiRoutePrepared } from './ai-routes.ts';
import { createTalkStream } from './talk-stream.ts';

const ASKS = ['Rahmat degan so\'z koreyscha qanday aytiladi?', 'Kecha do\'stim bilan bozorga bordim. Shuni koreyschada qanday aytaman?', 'Menga kafeda kofe buyurtma qilishni o\'rgating.'];

export async function measureTalk(p: AiProvider, ops: Readonly<Record<string, AiRouteOperation>>): Promise<void> {
  const clips: string[] = [];
  for (const text of ASKS) { try { clips.push(Buffer.from((await p.synthesize({ text }, AbortSignal.timeout(25_000))).audio).toString('base64')); } catch (e) { console.log(`OLCHOV ovoz: ${(e as Error).message}`); } }
  const base = { scenario: 'free', mode: 'voice', character: 'classic', lang: 'uz', context: { name: 'Ali' }, history: [{ role: 'user', text: 'Salom' }, { role: 'tutor', text: 'Salom, Ali! Bugun nima haqida gaplashamiz?' }] };
  for (let n = 0; clips.length && n < 15; n++) {
    const x = ops['POST /api/talk'].prepare({ ...base, audio: clips[n % clips.length], mime: 'audio/wav', hint: 'auto' }) as AiRoutePrepared;
    const t0 = Date.now(); let gap = 0, heard = '', text = '';
    const read = (f: string) => { const v = JSON.parse(f.slice(6)) as { heard?: string; t?: string }; heard = v.heard ?? heard; if (v.t) { gap ||= Date.now() - t0; text += v.t; } };
    const s = createTalkStream(read);
    try { await p.talk!(ops['POST /api/talk'].minimize(x.input) as TalkRequest, (d) => s.push(d), AbortSignal.timeout(20_000)); s.finish().forEach(read); console.log(`OLCHOV4 ${n + 1}: birinchi gap ${gap} jami ${Date.now() - t0} «${heard}» → «${text.slice(0, 120)}»`); } catch (e) { console.log(`OLCHOV4 ${n + 1}: XATO ${(e as Error).message} ${Date.now() - t0}`); }
    await new Promise((r) => setTimeout(r, 5_000));
  }
}
