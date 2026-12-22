// Hori'ning liboslari (Profil): haqiqiy natija bilan ochiladi, tanlangani ilovadagi hamma Hori'da ko'rinadi.
import { useState } from 'react';
import { HoriMascot, wearUrl } from '../hori/HoriMascot';
import { OUTFIT_RULES, outfitOpen, wornOutfit } from '../hori/unlock';
import type { OutfitName } from '../hori/outfits';
import { haptic } from '../engine/haptic';
import { useStore } from '../state/store';
import { cbSound } from './Celebrate';
import { Bar } from './gt';
import { Ic } from './Icons';

const TRY_MS = 1800;

export function Wardrobe() {
  const { state, update } = useStore();
  const worn = wornOutfit(state);
  const [view, setView] = useState<OutfitName | null>(null);
  const [turn, setTurn] = useState(0);
  const shown = view ?? worn;
  const rule = OUTFIT_RULES.find((r) => r.id === shown)!;
  const open = outfitOpen(state, shown);
  const done = OUTFIT_RULES.filter((r) => outfitOpen(state, r.id)).length;
  const choose = (id: OutfitName) => {
    setView(id);
    setTurn((n) => n + 1);
    if (!outfitOpen(state, id)) return haptic('light');
    haptic('success');
    cbSound('pop', 0.4, 1.2);
    update((s) => ({ ...s, outfit: id }));
  };
  const value = Math.min(rule.goal, rule.progress(state));
  return (
    <section className="gt-card wd-card">
      <div className="wd-stage">
        <HoriMascot emotion="smiling" outfit={shown} size={176} interactive react={turn ? { emotion: open ? 'excited' : 'curious', ms: TRY_MS, key: turn } : undefined} />
        <div className="wd-info" aria-live="polite">
          <b>{rule.title}</b>
          {open ? <small>{shown === worn ? 'Hozir kiygan' : 'Ochilgan'}</small> : (
            <>
              <small>{rule.how}</small>
              <Bar value={value / rule.goal} tone="gold" label={rule.title} />
              <em data-no-i18n>{`${value} / ${rule.goal}`}</em>
            </>
          )}
          <span className="wd-count">{`${done} / ${OUTFIT_RULES.length} ochilgan`}</span>
        </div>
      </div>
      <div className="wd-rail" role="radiogroup" aria-label="Hori liboslari">
        {OUTFIT_RULES.map((r) => {
          const free = outfitOpen(state, r.id);
          return (
            <button key={r.id} type="button" role="radio" aria-checked={worn === r.id} aria-label={r.title} className={`${worn === r.id ? 'on' : ''} ${shown === r.id ? 'sel' : ''} ${free ? '' : 'shut'}`} onClick={() => choose(r.id)}>
              <img src={wearUrl(r.id)} alt="" loading="lazy" decoding="async" />
              {!free && <i><Ic name="lock" size={13} /></i>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
