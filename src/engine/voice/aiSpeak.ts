// Hori ovozi — matnli suhbat, so'z chiplari va tahlil uchun.
// Super: server TTS (Gemini). Bepul: telefon ovozi (yoki serverdagi bepul ovoz, telefonda shu til bo'lmasa).
// Gemini ovozi limiti tugasa — jim qolmaydi, telefon ovoziga o'tadi.
import { onSpeechProgress, speakQueue, stopSpeaking } from '../audio';
import { premiumVoiceNow } from './tier';
import { sayChunks, TtsQueue } from './tts';

let current: TtsQueue | null = null;

// Hori og'zi ovozga bog'lanadi: 0 — jim, >0 — gapiryapti. Telefon ovozida balandlik yo'q, shuning uchun faqat «gapiryapti» belgisi.
const watchers = new Set<(level: number) => void>();
const tell = (level: number) => watchers.forEach((f) => f(level));
let phone = false;
onSpeechProgress((p) => {
  if (!phone) return;
  if (!p) phone = false;
  tell(p ? 0.5 : 0);
});
export function onAiVoice(cb: (level: number) => void): () => void {
  watchers.add(cb);
  return () => watchers.delete(cb);
}

export function stopAiSpeak(): void {
  current?.dispose();
  current = null;
  phone = false;
  tell(0);
  stopSpeaking();
}

const phoneSpeak = (list: string[]) => {
  phone = true;
  speakQueue(list.flatMap((p) => sayChunks(p)));
};

/** Bir nechta bo'lakni bitta navbatda o'qiydi (oldingi ovozni to'xtatadi). */
export function aiSpeak(parts: string[], onQuota?: () => void): void {
  stopAiSpeak();
  const list = parts.map((p) => p.trim()).filter(Boolean);
  if (!list.length) return;
  if (!premiumVoiceNow()) return phoneSpeak(list);
  const q = new TtsQueue('elevenlabs');
  q.merge = true; // so'rovlar sonini tejaydi
  q.plainTarget = true;
  // Limit tugasa TtsQueue o'zi telefon ovoziga o'tadi — foydalanuvchiga xato ko'rsatilmaydi.
  void onQuota;
  current = q;
  q.onLevel = (l) => current === q && tell(l);
  q.unlock();
  for (const p of list) q.push(p);
  q.end();
}
