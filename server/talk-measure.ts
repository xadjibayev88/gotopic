// VAQTINCHA (2026-12-27): ovozli savolga javob tezligi — eski yo'l (matn + javob) va bitta so'rov. O'lchovdan keyin olib tashlanadi.
import type { AiProvider, AiPrompt, TalkRequest, TranscriptionRequest } from './ai-provider.ts';
import type { AiRouteOperation, AiRoutePrepared } from './ai-routes.ts';
import { createTalkStream } from './talk-stream.ts';

const ASKS = ['Salom! Men koreys tilini o\'rganmoqchiman. Nimadan boshlasam bo\'ladi?', 'Rahmat degan so\'z koreyscha qanday aytiladi?', 'Kecha do\'stim bilan bozorga bordim. Shuni koreyschada qanday aytaman?', '안녕하세요! 커피 한 잔 주세요. Shu gap to\'g\'rimi?'];

export async function measureTalk(p: AiProvider, ops: Readonly<Record<string, AiRouteOperation>>): Promise<void> {
  const payload = (route: string, body: unknown): unknown => { const x = ops[route].prepare(body); if (typeof x === 'string') throw new Error(x); return ops[route].minimize((x as AiRoutePrepared).input); };
  const clips: string[] = [];
  for (const text of ASKS) {
    try { clips.push(Buffer.from((await p.synthesize({ text }, AbortSignal.timeout(25_000))).audio).toString('base64')); } catch (e) { console.log(`OLCHOV ovoz: ${(e as Error).message}`); }
  }
  const base = { scenario: 'free', mode: 'voice', character: 'classic', lang: 'uz', context: { name: 'Ali' }, history: [{ role: 'user', text: 'Salom' }, { role: 'tutor', text: 'Salom, Ali! Bugun nima haqida gaplashamiz?' }] };
  for (let round = 0; round < 3; round++) {
    for (const [i, audio] of clips.entries()) {
      const voice = { ...base, audio, mime: 'audio/wav', hint: 'auto' };
      let old = '', fresh = '';
      const t0 = Date.now();
      try {
        const heard = await p.transcribe(payload('POST /api/stt', voice) as TranscriptionRequest, AbortSignal.timeout(20_000));
        const t1 = Date.now(), said = heard.segments.map((s) => s.alternatives[0]?.transcript ?? '').join(' ');
        const reply = await p.generateJson(payload('POST /api/tutor', { ...base, message: said }) as AiPrompt, AbortSignal.timeout(20_000)) as { text?: string };
        old = `eski ${t1 - t0}+${Date.now() - t1}=${Date.now() - t0} ms «${said}» → «${(reply.text ?? '').slice(0, 90)}»`;
      } catch (e) { old = `eski XATO ${Date.now() - t0} ms ${(e as Error).message}`; }
      const t2 = Date.now(), at: Record<string, number> = {};
      let heard = '', text = '';
      const s = createTalkStream((f) => { const v = JSON.parse(f.slice(6)) as { heard?: string; t?: string }; if (v.heard !== undefined) { heard = v.heard; at.heard ??= Date.now() - t2; } if (v.t) { text += v.t; at.gap ??= Date.now() - t2; } });
      try {
        await p.talk!(payload('POST /api/talk', voice) as TalkRequest, (d) => { at.bayt ??= Date.now() - t2; s.push(d); }, AbortSignal.timeout(20_000));
        for (const f of s.finish()) text += (JSON.parse(f.slice(6)) as { t?: string }).t ?? '';
        fresh = `yangi: birinchi belgi ${at.bayt}, eshitdi ${at.heard ?? '-'}, birinchi gap ${at.gap ?? Date.now() - t2}, tugadi ${Date.now() - t2} ms «${heard}» → «${text.slice(0, 160)}»`;
      } catch (e) { fresh = `yangi XATO ${Date.now() - t2} ms ${(e as Error).message}`; }
      console.log(`OLCHOV ${round + 1}.${i + 1} ${old} || ${fresh}`);
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
}
