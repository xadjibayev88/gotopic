// Do'kon mahsulotlari: keng kartalar, har birida suyuqlik darajasi (masalan, akvariumdagi baliqchalar);
// bosilsa mahsulot pastdan ochiladigan oynada ko'rinadi. Sotib olinganda suyuqlik yangi darajaga ko'tariladi.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CoinIcon } from './TopBarIcons';
import { createPortal } from 'react-dom';
import { Ic } from './Icons';

export interface RailItem {
  id: string;
  icon: ReactNode;
  name: string;
  desc: string;
  price: number;
  /** 0..1 — suyuqlik darajasi */
  level: number;
  levelLabel: string;
  color: string;
  color2: string;
  canBuy: boolean;
  whyNot?: string;
  buy: () => boolean;
}

function Liquid({ level, color, color2 }: { level: number; color: string; color2: string }) {
  const l = Math.max(0, Math.min(1, level));
  return (
    <span className="liq" aria-hidden="true" style={{ '--lc': color, '--lc2': color2 } as CSSProperties}>
      <span className="liq-body" style={{ transform: `translateY(${(1 - l) * 100}%)` }}>
        <svg className="liq-wave" viewBox="0 0 120 12" preserveAspectRatio="none">
          <path d="M0 6 Q15 0 30 6 T60 6 T90 6 T120 6 V12 H0 Z" />
        </svg>
        <svg className="liq-wave w2" viewBox="0 0 120 12" preserveAspectRatio="none">
          <path d="M0 6 Q15 12 30 6 T60 6 T90 6 T120 6 V12 H0 Z" />
        </svg>
      </span>
    </span>
  );
}

export function ShopGrid({ items }: { items: RailItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <div className="gt-shop">
        {items.map((it, i) => (
          <button key={it.id} type="button" className={`gt-card gt-item ${it.canBuy ? '' : 'dim'}`} style={{ '--lc': it.color, '--lc2': it.color2 } as CSSProperties} onClick={() => setOpen(i)} aria-label={`${it.name} — ${it.price} Hori`}>
            <span className="gt-item-tank">
              <Liquid level={it.level} color={it.color} color2={it.color2} />
              <span>{it.icon}</span>
            </span>
            <span className="gt-grow">
              <b>{it.name}</b>
              <small>{it.levelLabel}</small>
            </span>
            <span className="gt-price"><CoinIcon /> {it.price}</span>
          </button>
        ))}
      </div>
      {open !== null && <ItemSheet items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

function ItemSheet({ items, index, onIndex, onClose }: { items: RailItem[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const it = items[index];
  const [stage, setStage] = useState<'idle' | 'busy' | 'done'>('idle');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => setStage('idle'), [index]);
  const buy = () => {
    if (!it.canBuy || stage !== 'idle') return;
    setStage('busy');
    timers.current.push(
      window.setTimeout(() => {
        if (it.buy()) {
          setStage('done');
          timers.current.push(window.setTimeout(() => setStage('idle'), 1700));
        } else setStage('idle');
      }, 650),
    );
  };
  return createPortal(
    <div className="modal-back item-back" onClick={onClose}>
      <div className="sheet item-sheet" onClick={(e) => e.stopPropagation()} style={{ '--lc': it.color, '--lc2': it.color2 } as CSSProperties}>
        <button type="button" className="item-close" onClick={onClose} aria-label="Yopish">
          <Ic name="close" size={18} />
        </button>
        <div className="item-stage">
          <span className="gt-item-tank big" key={it.id}>
            <Liquid level={it.level} color={it.color} color2={it.color2} />
            <span>{it.icon}</span>
          </span>
        </div>
        <small className="item-index">
          {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
        </small>
        <h3 className="item-name">{it.name}</h3>
        <b className="item-price"><CoinIcon /> {it.price}</b>
        <p className="item-desc muted">{it.desc}</p>
        <div className="item-dots" role="tablist" aria-label="Mahsulotlar">
          {items.map((x, i) => (
            <button key={x.id} type="button" role="tab" aria-selected={i === index} className={i === index ? 'on' : ''} onClick={() => onIndex(i)} aria-label={x.name}>
              {x.icon}
            </button>
          ))}
        </div>
        <span className="item-level">{it.levelLabel}</span>
        <button type="button" className={`item-buy ib-${stage}`} disabled={(!it.canBuy && stage === 'idle') || stage === 'busy'} onClick={buy}>
          {stage === 'busy' ? (
            <>
              <span className="ib-spin" aria-hidden="true" /> Olinmoqda…
            </>
          ) : stage === 'done' ? (
            '✓ Olindi'
          ) : it.canBuy ? (
            <>Sotib olish · <CoinIcon /> {it.price}</>
          ) : (
            it.whyNot ?? 'Hozir olib bo‘lmaydi'
          )}
        </button>
      </div>
    </div>,
    document.body,
  );
}
