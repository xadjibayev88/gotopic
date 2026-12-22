import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// 2026-12-22: seriya taqvimi va kutubxona kartalari bitta `.st-grid` nomini ishlatib, kartalar 7 ustunga siqilib qolgan edi.
const names = (f: string) => new Set(readFileSync(new URL(f, import.meta.url), 'utf8').match(/\.st-[\w-]+/g) ?? []);
it("seriya oynasi va kutubxona klass nomlari to'qnashmaydi", () => {
  const study = names('./study.css');
  expect([...names('./streak.css')].filter((c) => study.has(c))).toEqual([]);
});
