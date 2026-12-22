// Jonli rejim o'zini tekshiradi: server ishga tushganda Gemini Live'ga bir marta qisqa ulanib, sozlama qabul
// qilinishini ko'radi. Logga faqat model, API versiyasi va yopilish kodi yoziladi — kalit yoki token emas.
import { mintGeminiLiveToken } from './live-route.ts';

export type LiveApiVersion = 'v1alpha' | 'v1beta';
export interface LiveCandidate { readonly model: string; readonly version: LiveApiVersion }
export interface LiveProbeResult extends LiveCandidate { readonly ok: boolean; readonly code: number; readonly reason: string }

export const liveWsUrl = (version: LiveApiVersion): string =>
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${version}.GenerativeService.BidiGenerateContentConstrained`;

/** Sinov tartibi: tanlangan model avval, keyin zaxira model. */
export function liveCandidates(model: string, fallbackModel = 'gemini-live-1'): readonly LiveCandidate[] {
  const models = [...new Set([model, fallbackModel])];
  return models.flatMap((m) => (['v1alpha', 'v1beta'] as const).map((version) => ({ model: m, version })));
}

type SocketFactory = (url: string) => WebSocket;

export async function probeLive(
  c: LiveCandidate,
  deps: { apiKey: string; setup: (model: string) => unknown; mint?: typeof mintGeminiLiveToken; socket?: SocketFactory; timeoutMs?: number },
): Promise<LiveProbeResult> {
  const timeoutMs = deps.timeoutMs ?? 12_000;
  const done = (ok: boolean, code: number, reason: string): LiveProbeResult => ({ ...c, ok, code, reason: reason.slice(0, 160) });
  let token: string | null = null;
  try {
    token = await (deps.mint ?? mintGeminiLiveToken)(deps.apiKey, 1, AbortSignal.timeout(timeoutMs), fetch, c.version);
  } catch {
    token = null;
  }
  if (!token) return done(false, 0, 'token olinmadi');
  const access = token;
  return new Promise((resolve) => {
    const ws = (deps.socket ?? ((u) => new WebSocket(u)))(`${liveWsUrl(c.version)}?access_token=${encodeURIComponent(access)}`);
    const finish = (r: LiveProbeResult) => {
      clearTimeout(timer);
      try { ws.close(1000); } catch { /* yopilgan */ }
      resolve(r);
    };
    const timer = setTimeout(() => finish(done(false, 0, 'javob kelmadi')), timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ setup: deps.setup(c.model) }));
    ws.onmessage = async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : await new Response(ev.data as Blob).text();
      if (raw.includes('setupComplete')) finish(done(true, 1000, 'ok'));
    };
    ws.onclose = (ev) => finish(done(false, ev.code, ev.reason));
    ws.onerror = () => undefined; // sabab onclose'da keladi
  });
}

/** Birinchi ishlagan nomzod; hech biri ishlamasa null. */
export async function pickLive(candidates: readonly LiveCandidate[], probe: (c: LiveCandidate) => Promise<LiveProbeResult>, log: (msg: string) => void): Promise<LiveCandidate | null> {
  for (const c of candidates) {
    const r = await probe(c);
    log(`Jonli rejim sinovi: ${r.model} (${r.version}) — ${r.ok ? 'ishlaydi' : `ishlamadi: ${r.code} ${r.reason}`}`);
    if (r.ok) return { model: r.model, version: r.version };
  }
  return null;
}
