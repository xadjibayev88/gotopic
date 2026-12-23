// Yangi serverga ko'chish: diskda baza bo'lmasa, ilova bo'sh baza bilan OCHILMAYDI.
// Admin botga oxirgi `gotopic-….gtbk` zaxirasini yuboradi, u tiklanadi va shundan keyin main.ts ishga tushadi.
// Baza bor bo'lsa darhol chiqadi. Mavjud bazani hech qachon ustidan yozmaydi. Tartib: docs/ZAXIRA.md
import { existsSync, linkSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { backupPassword, inspect, unseal } from './backup.ts';

const MAX_FILE = 20 * 1024 * 1024; // Telegram bot yuklab ola oladigan chegara
const RETRY_MS = 5_000;
const PAGE = `<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GoTopic</title><body style="font:16px/1.5 system-ui;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box;text-align:center"><main><h1 style="font-size:24px">GoTopic yangi serverga ko'chmoqda</h1><p>Tez orada qaytamiz. Natijalaringiz saqlangan.</p></main></body></html>`;

interface Doc { file_id: string; file_name?: string; file_size?: number }
interface Update { update_id: number; message?: { chat: { id: number }; from?: { id: number }; document?: Doc } }

/** Zaxirani ochadi, tekshiradi va faqat `file` hali yo'q bo'lsa joyiga qo'yadi. */
export async function restoreInto(file: string, sealed: Buffer, password: string): Promise<{ users: number; progress: number }> {
  const tmp = `${file}.tiklash`;
  rmSync(tmp, { force: true });
  try {
    writeFileSync(tmp, await unseal(sealed, password), { mode: 0o600 });
    const info = inspect(tmp);
    linkSync(tmp, file); // fayl bor bo'lsa xato beradi — ustidan yozilmaydi
    return info;
  } finally {
    for (const s of ['', '-wal', '-shm']) rmSync(tmp + s, { force: true });
  }
}

/** Faqat admin o'zi yuborgan .gtbk fayl. */
export function backupDoc(u: Update, admin: string): Doc | null {
  const m = u.message;
  if (!m?.document || String(m.chat.id) !== admin || String(m.from?.id) !== admin) return null;
  return m.document.file_name?.endsWith('.gtbk') ? m.document : null;
}

async function waitForBackup(file: string): Promise<void> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  const admin = (process.env.ADMIN_TELEGRAM_CHAT_ID ?? '').split(',')[0].trim();
  const password = backupPassword();
  if (!token || !admin || !password) {
    console.warn("Baza yo'q. Tiklash uchun TELEGRAM_BOT_TOKEN, ADMIN_TELEGRAM_CHAT_ID va BACKUP_PASSWORD kerak — kutilyapti");
    return new Promise(() => {});
  }
  const api = async <T>(method: string, body: object): Promise<T> => {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
    const j = (await r.json()) as { ok: boolean; result: T; description?: string };
    if (!j.ok) throw new Error(`Telegram ${method}: ${j.description ?? r.status}`);
    return j.result;
  };
  const say = (text: string) => api('sendMessage', { chat_id: admin, text }).catch((e: Error) => console.warn(e.message));
  await say("🚚 GoTopic yangi serverga ko'chdi. Bazani tiklash uchun shu chatdagi eng oxirgi gotopic-….gtbk faylini shu yerga qayta yuboring (forward).");
  console.log('Baza yo\'q: admindan zaxira fayli kutilyapti');
  let offset = 0;
  for (;;) {
    try {
      const updates = await api<Update[]>('getUpdates', { offset, timeout: 40, allowed_updates: ['message'] });
      for (const u of updates) {
        offset = u.update_id + 1;
        const doc = backupDoc(u, admin);
        if (!doc) continue;
        try {
          if ((doc.file_size ?? 0) > MAX_FILE) throw new Error('Fayl 20 MB dan katta');
          const f = await api<{ file_path: string }>('getFile', { file_id: doc.file_id });
          const r = await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`, { signal: AbortSignal.timeout(60_000) });
          if (!r.ok) throw new Error(`Fayl yuklanmadi (${r.status})`);
          const info = await restoreInto(file, Buffer.from(await r.arrayBuffer()), password);
          await api('getUpdates', { offset, timeout: 0 }).catch(() => {}); // shu fayl botga qayta kelmasin
          console.log(`Baza tiklandi: ${info.users} foydalanuvchi, ${info.progress} progress`);
          await say(`✅ Baza tiklandi (${doc.file_name}): ${info.users} foydalanuvchi, ${info.progress} progress. Ilova ochilmoqda.`);
          return;
        } catch (e) {
          console.warn('Tiklanmadi:', (e as Error).message);
          await say(`⚠️ Tiklanmadi: ${(e as Error).message}`);
        }
      }
    } catch (e) {
      console.warn('Kutish xatosi:', (e as Error).message);
      await new Promise((ok) => setTimeout(ok, RETRY_MS));
    }
  }
}

if (process.argv[1]?.endsWith('first-run.ts')) {
  const dir = resolve(process.env.SALUT_DATA_DIR ?? 'data');
  const file = join(dir, 'salut.db');
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    createServer((_q, s) => s.writeHead(503, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '60' }).end(PAGE)).listen(Number(process.env.PORT) || 8787);
    await waitForBackup(file);
  }
  process.exit(0);
}
