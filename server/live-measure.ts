// VAQTINCHA (2026-12-27): jonli suhbat necha token yeyishini va xotira siqilishini o'lchaydi. O'lchovdan keyin olib tashlanadi.
import { mintGeminiLiveToken } from './live-route.ts';
import { liveWsUrl } from './live-probe.ts';

const long = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1}-gap: kecha bozorga borib olma, non va sut oldim, keyin avtobusda uyga qaytdim.`).join(' ');

export async function measureLive(name: string, apiKey: string, model: string, setup: unknown, asks: readonly string[]): Promise<void> {
  const token = await mintGeminiLiveToken(apiKey, 4, AbortSignal.timeout(12_000)).catch(() => null);
  if (!token) return console.log(`OLCHOV ${name}: token yo'q`);
  await new Promise<void>((resolve) => {
    const ws = new WebSocket(`${liveWsUrl('v1alpha')}?access_token=${encodeURIComponent(token)}`);
    let i = 0, text = '', use = '', audio = 0;
    const stop = setTimeout(() => { console.log(`OLCHOV ${name}: vaqt tugadi (${i})`); ws.close(1000); resolve(); }, 80_000);
    const next = () => {
      if (i >= asks.length) { clearTimeout(stop); ws.close(1000); return resolve(); }
      ws.send(JSON.stringify({ realtimeInput: { text: asks[i++] } }));
    };
    ws.onopen = () => ws.send(JSON.stringify({ setup }));
    ws.onmessage = async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : await new Response(ev.data as Blob).text();
      const m = JSON.parse(raw) as { setupComplete?: unknown; usageMetadata?: unknown; serverContent?: { turnComplete?: boolean; outputTranscription?: { text?: string }; modelTurn?: { parts?: { inlineData?: { data: string } }[] } } };
      if (m.setupComplete) return next();
      if (m.usageMetadata) use += JSON.stringify(m.usageMetadata);
      text += m.serverContent?.outputTranscription?.text ?? '';
      for (const p of m.serverContent?.modelTurn?.parts ?? []) audio += (p.inlineData?.data.length ?? 0) * 0.75 / 48_000;
      if (!m.serverContent?.turnComplete) return;
      // Hisob ba'zan navbat tugagach keladi — bir oz kutiladi.
      setTimeout(() => { console.log(`OLCHOV ${name} ${i}/${asks.length} (${model}) ovoz ${audio.toFixed(1)} s | ${use} | ${text.slice(-160)}`); text = use = ''; audio = 0; next(); }, 400);
    };
    ws.onclose = (e) => { clearTimeout(stop); console.log(`OLCHOV ${name}: yopildi ${e.code} ${e.reason}`.slice(0, 200)); resolve(); };
  });
}

export const MEASURE_LONG = ['[SUHBAT BOSHLANDI]', "Mening ismim Anvar, Samarqanddanman. Bir gap bilan javob ber.", `Buni eshit va faqat «ha» de: ${long(45)}`, `Buni ham eshit va faqat «ha» de: ${long(45)}`, `Yana, faqat «ha» de: ${long(45)}`, "Ismim nima va qayerdanman? Bir gap bilan ayt."];
export const MEASURE_SHORT = ['[SUHBAT BOSHLANDI]', 'Salom! Bir gap bilan javob ber.'];
