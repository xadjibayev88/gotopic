// VAQTINCHA (2026-12-27): qaysi bepul model ovozli savolga tez va barqaror javob beradi. O'lchovdan keyin olib tashlanadi.
import type { AiProvider, TalkRequest } from './ai-provider.ts';
import type { AiRouteOperation, AiRoutePrepared } from './ai-routes.ts';
import { createGeminiApiProvider, GEMINI_API_TEXT_MODELS } from './gemini-api-provider.ts';
import { createTalkStream } from './talk-stream.ts';

const ASKS = ['Rahmat degan so\'z koreyscha qanday aytiladi?', 'Kecha do\'stim bilan bozorga bordim. Shuni koreyschada qanday aytaman?'];

export async function measureTalk(main: AiProvider, ops: Readonly<Record<string, AiRouteOperation>>, key: string): Promise<void> {
  const payload = (route: string, body: unknown): unknown => { const x = ops[route].prepare(body); if (typeof x === 'string') throw new Error(x); return ops[route].minimize((x as AiRoutePrepared).input); };
  const clips: string[] = [];
  for (const text of ASKS) { try { clips.push(Buffer.from((await main.synthesize({ text }, AbortSignal.timeout(25_000))).audio).toString('base64')); } catch (e) { console.log(`OLCHOV ovoz: ${(e as Error).message}`); } }
  if (!clips.length) return;
  const base = { scenario: 'free', mode: 'voice', character: 'classic', lang: 'uz', context: { name: 'Ali' }, history: [{ role: 'user', text: 'Salom' }, { role: 'tutor', text: 'Salom, Ali! Bugun nima haqida gaplashamiz?' }] };
  const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];
  for (let round = 0; round < 4; round++) {
    for (const model of MODELS) {
      if (round > 0 && model === 'gemini-3.6-flash') continue;
      GEMINI_API_TEXT_MODELS.add(model);
      const t0 = Date.now(); let note = '', first = 0, gap = 0, heard = '', text = '';
      const p = createGeminiApiProvider({ apiKey: key, textModels: [model], ttsModels: [], voice: 'Leda', hedgeMs: 0, retryDelayMs: 0, textAttemptMs: 9_000 }, (async (url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body)) as { generationConfig: Record<string, unknown> };
        if (model.includes('2.5')) body.generationConfig.thinkingConfig = { thinkingBudget: 0 };
        const res = await fetch(url, { ...init, body: JSON.stringify(body) });
        note += ` [${res.status} ${Date.now() - t0}]`;
        if (!res.ok) { const why = await res.text(); note += ` ${why.replace(/\s+/g, ' ').slice(0, round ? 0 : 260)}`; return new Response(why, { status: res.status }); }
        return res;
      }) as unknown as typeof fetch);
      const s = createTalkStream((f) => { const v = JSON.parse(f.slice(6)) as { heard?: string; t?: string }; heard = v.heard ?? heard; if (v.t) { gap ||= Date.now() - t0; text += v.t; } });
      let out: string;
      try {
        await p.talk!(payload('POST /api/talk', { ...base, audio: clips[round % clips.length], mime: 'audio/wav', hint: 'auto' }) as TalkRequest, (d) => { first ||= Date.now() - t0; s.push(d); }, AbortSignal.timeout(20_000));
        s.finish(); out = `belgi ${first} gap ${gap || Date.now() - t0} jami ${Date.now() - t0}`;
      } catch (e) { out = `XATO ${(e as Error).message} ${Date.now() - t0}`; }
      console.log(`OLCHOV3 ${round + 1} ${model}: ${out}${note} «${heard}» → «${text.slice(0, 110)}»`);
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
}
