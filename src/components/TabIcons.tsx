// Pastki menyu ikonkalari: bitta 24×24 to'r, 1.9 chiziq. Faol holatda — to'ldirilgan shakl.
// Shakllar Hangul geometriyasidan: doira (ㅇ), kvadrat (ㅁ) va burchak (ㅅ).
import type { ReactNode } from 'react';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const fill = (on: boolean) => (on ? { fill: 'currentColor', fillOpacity: 0.26 } : { fill: 'none' });

const ICONS: Record<string, (on: boolean) => ReactNode> = {
  // Yo'l: bekatdan bekatga
  learn: (on) => (
    <>
      <circle cx="6.4" cy="18" r="2.9" {...S} {...fill(on)} />
      <rect x="14.6" y="3.2" width="6" height="6" rx="1.9" {...S} {...fill(on)} />
      <path d="M9.4 18h5.4a3.2 3.2 0 0 0 0-6.4H8.6a3.2 3.2 0 0 1 0-6.4h3" {...S} />
    </>
  ),
  // Hori — oq yo'lbars boshi
  tutor: (on) => (
    <>
      <path d="M4.6 10.2V5.6c0-1 1.1-1.5 1.9-.9l2.4 1.9a9.6 9.6 0 0 1 6.2 0l2.4-1.9c.8-.6 1.9-.1 1.9.9v4.6c.6 1 .9 2 .9 3.1 0 4-3.7 6.9-8.3 6.9s-8.3-2.9-8.3-6.9c0-1.1.3-2.1.9-3.1z" {...S} {...fill(on)} />
      <circle cx="9" cy="13" r="1.15" fill="currentColor" />
      <circle cx="15" cy="13" r="1.15" fill="currentColor" />
      <path d="M10.4 16.2c.5.5 1 .7 1.6.7s1.1-.2 1.6-.7M10.6 9.200h2.8" {...S} strokeWidth={1.5} />
    </>
  ),
  // So'z kartalari
  practice: (on) => (
    <>
      <path d="M8.2 6.2 15.8 4a2 2 0 0 1 2.5 1.400l2.3 8.200a2 2 0 0 1-1.4 2.500l-1.6.4" {...S} />
      <rect x="3.4" y="7.4" width="12" height="13" rx="2.8" {...S} {...fill(on)} />
      <path d="M7 14.200l2 2 3.2-3.9" {...S} />
    </>
  ),
  leagues: (on) => (
    <>
      <path d="M7.2 3.800h9.600v5.800a4.8 4.8 0 0 1-9.6 0z" {...S} {...fill(on)} />
      <path d="M7.2 5.600H4.400c0 3 1.2 4.7 3.2 5M16.8 5.600h2.800c0 3-1.2 4.7-3.2 5M12 14.400v3.200M8.4 20.400c.3-1.8 1.6-2.8 3.6-2.800s3.3 1 3.6 2.800z" {...S} />
    </>
  ),
  shop: (on) => (
    <>
      <path d="M5.8 8.200h12.400l1 10a2.2 2.2 0 0 1-2.2 2.400H7a2.2 2.2 0 0 1-2.2-2.400z" {...S} {...fill(on)} />
      <path d="M8.8 10.600V7.200a3.2 3.2 0 0 1 6.4 0v3.4" {...S} />
    </>
  ),
  profile: (on) => (
    <>
      <circle cx="12" cy="8.2" r="4.2" {...S} {...fill(on)} />
      <path d="M4.6 20.200c.7-3.6 3.5-5.6 7.4-5.600s6.7 2 7.4 5.6" {...S} />
    </>
  ),
};

export function TabIcon({ id, on }: { id: string; on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      {ICONS[id]?.(on)}
    </svg>
  );
}
