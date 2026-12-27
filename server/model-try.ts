// VAQTINCHA SINOV: MODEL_TRY=1 bo'lsagina ishlaydi. Zaxira modellarning o'zbekchasi va tezligini haqiqiy kalitda tekshiradi.
// Logga faqat sinov gaplari va javoblar yoziladi — kalit yoki foydalanuvchi matni emas.
import { buildContents, parseTutorRequest, SAFETY, systemInstruction } from './tutor.ts';
import { TUTOR_RESPONSE_SCHEMA } from './tutor.ts';
import { uzSpeakable, uzVoice } from './uz-voice.ts';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const ASK = [
  "Salom! Koreyschada «rahmat» qanday aytiladi va qachon qaysi birini ishlataman?",
  "Menga 은 bilan 는 farqini sodda qilib tushuntirib ber, ikkita misol bilan.",
  "Bugun juda charchadim, dars qilgim kelmayapti.",
];
const SAY = ["Menga sekinroq tushuntirib bering.", "Koreyada ishlash uchun qaysi imtihonni topshirishim kerak?", "Bugun ob-havo qanday, tashqariga chiqsam bo'ladimi?", "Yaxshi, endi keyingi savolga o'taylik."];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function tryModels(key: string, log: (s: string) => void = console.log): Promise<void> {
  const call = async (model: string, body: unknown) => {
    const t0 = Date.now();
    try {
      const r = await fetch(`${BASE}/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: AbortSignal.timeout(45_000) });
      const j = await r.json() as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[]; usageMetadata?: Record<string, unknown>; error?: { message?: string; details?: unknown } };
      const parts = j.candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
      const u = j.usageMetadata ?? {};
      return `${((Date.now() - t0) / 1000).toFixed(1)}s ${r.status} ${j.candidates?.[0]?.finishReason ?? ''} [${u.promptTokenCount ?? '-'}+${u.thoughtsTokenCount ?? 0}+${u.candidatesTokenCount ?? '-'}] ${r.ok ? text : `${j.error?.message ?? ''} ${/"quotaValue":"?\d+/.exec(JSON.stringify(j.error?.details ?? ''))?.[0] ?? ''}`}`.replace(/\s+/g, ' ').slice(0, 900);
    } catch (e) { return `${((Date.now() - t0) / 1000).toFixed(1)}s xato ${(e as Error).name}`; }
  };
  const list = await (await fetch(`${BASE}?pageSize=1000`, { headers: { 'x-goog-api-key': key } })).json() as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const names = (list.models ?? []).map((m) => m.name.replace('models/', ''));
  log(`SINOV royxat: ${names.filter((n) => /gemma|transcribe|flash/.test(n)).join(', ')}`);

  const wavs: (Buffer | null)[] = [];
  for (const s of SAY) wavs.push(await uzVoice.make(uzSpeakable(s), { voice: 'm1', manner: 'warm' }));
  const audio = (b: Buffer) => ({ inlineData: { mimeType: 'audio/wav', data: b.toString('base64') } });
  for (const [i, w] of wavs.entries()) {
    if (!w) { log(`SINOV tr ${i}: ovoz yo'q`); continue; }
    log(`SINOV tr ${i} til: «${SAY[i]}» → ${await call('gemini-transcribe-1', { contents: [{ role: 'user', parts: [audio(w)] }], generationConfig: { audioTranscriptionConfig: { languageCodes: ['uz-UZ', 'ko-KR'] } } })}`);
    if (i < 2) log(`SINOV tr ${i} tilsiz: → ${await call('gemini-transcribe-1', { contents: [{ role: 'user', parts: [audio(w)] }] })}`);
  }
  const body = (message: string, thinking: unknown, mode = 'chat') => {
    const req = parseTutorRequest({ scenario: 'free', message, mode, character: 'classic', lang: 'uz', history: [], context: { name: 'Ali' } });
    if (typeof req === 'string') throw new Error(req);
    return { systemInstruction: { parts: [{ text: systemInstruction(req) }] }, contents: buildContents(req), safetySettings: SAFETY, generationConfig: { temperature: 0.7, maxOutputTokens: 1200, responseMimeType: 'application/json', responseSchema: TUTOR_RESPONSE_SCHEMA, ...(thinking ? { thinkingConfig: thinking } : {}) } };
  };
  const gemma = names.filter((n) => /^gemma-4/.test(n)).slice(0, 4);
  for (const model of [...gemma, 'gemini-3.8-flash']) {
    let think: unknown = null;
    for (const t of [{ thinkingLevel: 'minimal' }, { thinkingLevel: 'low' }, null]) {
      const r = await call(model, body(ASK[0], t));
      log(`SINOV ${model} ${JSON.stringify(t)} 0: ${r}`);
      if (/s 200 /.test(r)) { think = t; break; }
      await wait(500);
    }
    for (let i = 1; i < ASK.length; i++) log(`SINOV ${model} ${i}: ${await call(model, body(ASK[i], think))}`);
    log(`SINOV ${model} ovozli: ${await call(model, body('Koreyada ishlash uchun qaysi imtihonni topshirishim kerak?', think, 'voice'))}`);
    if (wavs[1]) log(`SINOV ${model} audio: ${await call(model, { contents: [{ role: 'user', parts: [audio(wavs[1]), { text: "Audioda aytilgan o'zbekcha gapni aynan yoz." }] }] })}`);
  }
  log(`SINOV solishtirish 3.1-flash-lite 1: ${await call('gemini-3.1-flash-lite', body(ASK[1], { thinkingLevel: 'minimal' }))}`);
  log('SINOV tugadi');
}
