// VAQTINCHA (2026-12-27): ovozli savolga javob nega ba'zan kechikadi — usullarni yonma-yon o'lchaydi. O'lchovdan keyin olib tashlanadi.
import type { AiProvider, AiPrompt, TalkRequest, TranscriptionRequest } from './ai-provider.ts';
import type { AiRouteOperation, AiRoutePrepared } from './ai-routes.ts';
import { createGeminiApiProvider } from './gemini-api-provider.ts';

const ASKS = ['Rahmat degan so\'z koreyscha qanday aytiladi?', 'Kecha do\'stim bilan bozorga bordim. Shuni koreyschada qanday aytaman?'];

export async function measureTalk(main: AiProvider, ops: Readonly<Record<string, AiRouteOperation>>, key: string): Promise<void> {
  const payload = (route: string, body: unknown): unknown => { const x = ops[route].prepare(body); if (typeof x === 'string') throw new Error(x); return ops[route].minimize((x as AiRoutePrepared).input); };
  const clips: string[] = [];
  for (const text of ASKS) { try { clips.push(Buffer.from((await main.synthesize({ text }, AbortSignal.timeout(25_000))).audio).toString('base64')); } catch (e) { console.log(`OLCHOV ovoz: ${(e as Error).message}`); } }
  if (!clips.length) return;
  const base = { scenario: 'free', mode: 'voice', character: 'classic', lang: 'uz', context: { name: 'Ali' }, history: [{ role: 'user', text: 'Salom' }, { role: 'tutor', text: 'Salom, Ali! Bugun nima haqida gaplashamiz?' }] };
  let t0 = 0, note = '';
  /** Bitta model, zaxirasiz: har urinishning o'z vaqti ko'rinadi. */
  const only = (model: string, change: (body: Record<string, unknown>) => void = () => {}, unary = false): AiProvider => createGeminiApiProvider({ apiKey: key, textModels: [model], ttsModels: [], voice: 'Leda', hedgeMs: 0, retryDelayMs: 0, textAttemptMs: 9_000 }, (async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    change(body);
    const res = await fetch(unary ? url.replace(/streamGenerateContent.*/, 'generateContent') : url, { ...init, body: JSON.stringify(body) });
    note += ` [${res.status} sarlavha ${Date.now() - t0}]`;
    return unary ? new Response(`data: ${JSON.stringify(await res.json())}\n\n`, { status: res.status }) : res;
  }) as unknown as typeof fetch);
  const LITE = 'gemini-3.5-flash-lite';
  const noSchema = (b: Record<string, unknown>) => { delete (b.generationConfig as Record<string, unknown>).responseSchema; };
  const talk = (p: AiProvider) => async (voice: unknown) => { let first = 0; await p.talk!(payload('POST /api/talk', voice) as TalkRequest, () => { first ||= Date.now() - t0; }, AbortSignal.timeout(20_000)); return `1-matn ${first}`; };
  const kinds: [string, (voice: unknown) => Promise<string>][] = [
    ['oqim', talk(only(LITE))],
    ['oqimsiz', talk(only(LITE, undefined, true))],
    ['oqim-sxemasiz', talk(only(LITE, noSchema))],
    ['zaxira-oqim', talk(only('gemini-3.6-flash'))],
    ['faqat-eshitish', async (v) => { await only(LITE).transcribe(payload('POST /api/stt', v) as TranscriptionRequest, AbortSignal.timeout(20_000)); return ''; }],
    ['faqat-javob', async () => { await only(LITE).generateJson(payload('POST /api/tutor', { ...base, message: ASKS[1] }) as AiPrompt, AbortSignal.timeout(20_000)); return ''; }],
  ];
  for (let round = 0; round < 4; round++) {
    for (const [name, run] of kinds) {
      t0 = Date.now(); note = '';
      let out: string;
      try { out = await run({ ...base, audio: clips[round % clips.length], mime: 'audio/wav', hint: 'auto' }); } catch (e) { out = `XATO ${(e as Error).message}`; }
      console.log(`OLCHOV2 ${round + 1} ${name}: ${out} jami ${Date.now() - t0}${note}`);
      await new Promise((r) => setTimeout(r, 5_000));
    }
  }
}
