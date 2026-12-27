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
async function live(key: string, setup: unknown, pcm: Buffer, fix: string, early: boolean): Promise<string> {
  const token = await mintGeminiLiveToken(key, 1, AbortSignal.timeout(10_000), fetch, 'v1alpha');
  if (!token) return 'token yoq';
  return new Promise((resolve) => {
    const ws = new WebSocket(`${liveWsUrl('v1alpha')}?access_token=${encodeURIComponent(token)}`); let heard = '', said = '', turns = 0, fixed = false, cut = 0; const t0 = Date.now();
    const mend = () => { if (fixed) return; fixed = true; said += ` ⟦tuzatish ${Date.now() - t0}⟧ `; send({ realtimeInput: { activityStart: {} } }); send({ realtimeInput: { text: fix } }); send({ realtimeInput: { activityEnd: {} } }); };
    const end = (why: string) => { clearTimeout(timer); try { ws.close(1000); } catch { /* yopilgan */ } resolve(`${why} uzildi=${cut} «${heard}» → «${said.slice(0, 420)}»`); };
    const timer = setTimeout(() => end('vaqt tugadi'), 25_000);
    const send = (v: unknown) => ws.send(JSON.stringify(v));
    ws.onopen = () => send({ setup });
    ws.onmessage = async (ev) => {
      const v = JSON.parse(typeof ev.data === 'string' ? ev.data : await new Response(ev.data as Blob).text());
      if (v.setupComplete) { send({ realtimeInput: { activityStart: {} } }); for (let i = 0; i < pcm.length; i += 6400) send({ realtimeInput: { audio: { data: pcm.subarray(i, i + 6400).toString('base64'), mimeType: 'audio/pcm;rate=16000' } } }); send({ realtimeInput: { activityEnd: {} } }); }
      heard += v.serverContent?.inputTranscription?.text ?? ''; said += v.serverContent?.outputTranscription?.text ?? '';
      if (v.serverContent?.interrupted) cut++;
      if (early && v.serverContent?.modelTurn) mend();
      if (v.serverContent?.turnComplete) { turns++; if (!fixed) mend(); else if (!early || turns > 1 || said.split('⟧')[1]?.trim()) end('ok'); }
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
      live(key, setup, pcm16k(wav), correction("Kecha bozorga borib, qizil olma oldim. Shuni koreyscha ayting"), n++ % 2 === 0).catch((e: Error) => `XATO ${e.message}`),
    ]);
    console.log(`UZSINOV aytildi «${text}» | yozildi ${stt} | JONLI ${l}`);
    await new Promise((r) => setTimeout(r, 5_000));
  }
  console.log('UZSINOV tugadi');
}
