// Pastki menyu — ekran ustida suzuvchi shisha «dok». Faol bo'lim ostidagi tabletka yangi joyga sirpanadi
// (faqat transform: translate — joylashuv qayta hisoblanmaydi, kuchsiz telefonda ham silliq).
import type { CSSProperties, ReactNode } from 'react';
import { haptic } from '../engine/haptic';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon: (on: boolean) => ReactNode;
}

export function TabBar<T extends string>({ tabs, active, onSelect }: { tabs: readonly TabItem<T>[]; active: T; onSelect: (id: T) => void }) {
  const index = tabs.findIndex((t) => t.id === active);
  return (
    <nav className="gt-dock" aria-label="Bo'limlar" style={{ '--tabs': tabs.length, '--i': Math.max(0, index) } as CSSProperties}>
      <span className={`gt-dock-pill ${index < 0 ? 'off' : ''}`} aria-hidden="true"><i /></span>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          type="button"
          className={`gt-tab ${i === index ? 'on' : ''}`}
          onClick={() => {
            haptic('light');
            onSelect(t.id);
          }}
          aria-current={i === index ? 'page' : undefined}
        >
          <span className="gt-tab-ico">{t.icon(i === index)}</span>
          <small>{t.label}</small>
        </button>
      ))}
    </nav>
  );
}
