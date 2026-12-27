// VAQTINCHA (2026-12-27): o'zbekcha nutq o'zbekcha tushuniladimi. Sinovdan keyin olib tashlanadi.
import type { AiProvider, TranscriptionRequest } from './ai-provider.ts';
import type { AiRouteOperation, AiRoutePrepared } from './ai-routes.ts';
import { mintGeminiLiveToken } from './live-route.ts';
import { liveWsUrl } from './live-probe.ts';
const correction = (text: string) => `[TUZATISH] Gapim xato eshitildi. Aslida o'zbekcha shunday dedim: «${text}». Uzr so'ramasdan, to'g'ridan-to'g'ri shunga javob ber.`;
import { uzVoice } from './uz-voice.ts';

const ASKS = [["Salom, men bugun ishdan charchab keldim, nima qilay?", 'm1'], ["Rahmat degan so'zni koreyschada qanday aytamiz?", 'f1'], ["Kecha do'stim bilan bozorga borib, olma oldik.", 'm1'], ["Menga sekinroq tushuntirib bering, iltimos.", 'f1']] as const;
const pcm16k = (wav: Buffer): Buffer => {
  const at = wav.indexOf('data') + 8, n = (wav.length - at) >> 1, m = Math.floor(n * 2 / 3), out = Buffer.alloc(m * 2);
  for (let i = 0; i < m; i++) { const x = i * 1.5, a = Math.floor(x), f = x - a; const s = (k: number) => wav.readInt16LE(at + Math.min(k, n - 1) * 2); out.writeInt16LE(Math.round(s(a) * (1 - f) + s(a + 1) * f), i * 2); }
  return out;
};
async function live(key: string, setup: unknown, pcm: Buffer, fix: string, how: number): Promise<string> {
  const token = await mintGeminiLiveToken(key, 1, AbortSignal.timeout(10_000), fetch, 'v1alpha');
  if (!token) return 'token yoq';
  return new Promise((resolve) => {
    const ws = new WebSocket(`${liveWsUrl('v1alpha')}?access_token=${encodeURIComponent(token)}`); let heard = '', said = '', turns = 0, fixed = false, cut = 0; const t0 = Date.now();
    let at = 0, next = 0; const quietPcm = Buffer.alloc(6400).toString('base64');
    const act = (v: object) => send({ realtimeInput: v }), hush = () => act({ audio: { data: quietPcm, mimeType: 'audio/pcm;rate=16000' } });
    const mend = () => {
      if (fixed) return; fixed = true; at = Date.now(); said += ` ⟦tuzatish ${at - t0}⟧ `;
      if (how === 0) act({ text: fix });
      if (how === 1) { act({ activityStart: {} }); hush(); act({ activityEnd: {} }); act({ text: fix }); }
      if (how === 2) { act({ activityStart: {} }); hush(); act({ text: fix }); act({ activityEnd: {} }); }
      if (how === 3) send({ clientContent: { turns: [{ role: 'user', parts: [{ text: fix }] }], turnComplete: true } });
    };
    const end = (why: string) => { clearTimeout(timer); try { ws.close(1000); } catch { /* yopilgan */ } resolve(`usul ${how}: ${why} uzildi=${cut} keyingi navbat ${next} ms «${heard}» → «${said.slice(0, 420)}»`); };
    const timer = setTimeout(() => end('vaqt tugadi'), 25_000);
    const send = (v: unknown) => ws.send(JSON.stringify(v));
    ws.onopen = () => send({ setup });
    ws.onmessage = async (ev) => {
      const v = JSON.parse(typeof ev.data === 'string' ? ev.data : await new Response(ev.data as Blob).text());
      if (v.setupComplete) { send({ realtimeInput: { activityStart: {} } }); for (let i = 0; i < pcm.length; i += 6400) send({ realtimeInput: { audio: { data: pcm.subarray(i, i + 6400).toString('base64'), mimeType: 'audio/pcm;rate=16000' } } }); send({ realtimeInput: { activityEnd: {} } }); }
      heard += v.serverContent?.inputTranscription?.text ?? ''; said += v.serverContent?.outputTranscription?.text ?? '';
      const c = v.serverContent;
      if (c?.interrupted) { cut++; said += ' ⟦uzildi⟧ '; }
      if (c?.modelTurn && !fixed) mend(); else if (c?.modelTurn && !next && (cut || turns)) next = Date.now() - at;
      if (c?.turnComplete) { turns++; said += ` ⟦navbat tugadi ${Date.now() - t0}⟧ `; if (turns > 1 || (cut && next)) end('ok'); }
    };
    ws.onclose = (e) => end(`yopildi ${e.code} ${e.reason.slice(0, 80)}`);
  });
}
export async function measureUz(p: AiProvider, ops: Readonly<Record<string, AiRouteOperation>>, key: string, setup: unknown): Promise<void> {
  let n = 0;
  for (const [text, voice] of ASKS) {
    const wav = await uzVoice.speak(text, { voice, manner: 'warm' }); if (!wav) { console.log('UZSINOV ovoz yoq'); continue; }
    const op = ops['POST /api/stt'], x = op.prepare({ audio: wav.toString('base64'), mime: 'audio/wav', hint: 'auto' }) as AiRoutePrepared;
    const [stt, l]: string[] = await Promise.all([
      p.transcribe(op.minimize(x.input) as TranscriptionRequest, AbortSignal.timeout(20_000)).then((r) => JSON.stringify(r).slice(0, 300), (e: Error) => `XATO ${e.message}`),
      live(key, setup, pcm16k(wav), correction("Kecha bozorga borib, qizil olma oldim. Shuni koreyscha ayting"), n++).catch((e: Error) => `XATO ${e.message}`),
    ]);
    console.log(`UZSINOV aytildi «${text}» | yozildi ${stt} | JONLI ${l}`);
    await new Promise((r) => setTimeout(r, 5_000));
  }
  console.log('UZSINOV tugadi');
}
