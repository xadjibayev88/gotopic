import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { makeBackup } from './backup.ts';
import { register } from './accounts.ts';
import { backupDoc, restoreInto } from './first-run.ts';

const PASS = 'sinov-paroli-1234567890';
const dir = mkdtempSync(join(tmpdir(), 'first-run-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('yangi serverda birinchi ishga tushish', () => {
  it("zaxirani tiklaydi, noto'g'ri parolda iz qoldirmaydi, mavjud bazaga tegmaydi", async () => {
    register('aziza@t.uz', '12345678', 'aziza');
    const { data } = await makeBackup(PASS);
    const file = join(dir, 'salut.db');
    await expect(restoreInto(file, data, 'boshqa-parol-1234567890')).rejects.toThrow();
    expect(existsSync(file)).toBe(false);
    expect((await restoreInto(file, data, PASS)).users).toBe(1);
    expect(existsSync(`${file}.tiklash`)).toBe(false);
    writeFileSync(file, 'mavjud');
    await expect(restoreInto(file, data, PASS)).rejects.toThrow();
    expect(readFileSync(file, 'utf8')).toBe('mavjud');
  });

  it('faqat adminning .gtbk faylini oladi', () => {
    const u = (chat: number, from: number, file_name: string) => ({ update_id: 1, message: { chat: { id: chat }, from: { id: from }, document: { file_id: 'f', file_name } } });
    expect(backupDoc(u(900, 900, 'gotopic-2026-12-23.gtbk'), '900')?.file_id).toBe('f');
    expect(backupDoc(u(901, 901, 'gotopic-2026-12-23.gtbk'), '900')).toBeNull();
    expect(backupDoc(u(900, 901, 'a.gtbk'), '900')).toBeNull();
    expect(backupDoc(u(900, 900, 'rasm.png'), '900')).toBeNull();
  });
});
