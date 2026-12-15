// Dunyo xaritasi: SVG, barmoq bilan surish/kattalashtirish, bosib pin qo'yish.
// Xarita ma'lumoti (≈150 KB) faqat kerak bo'lganda yuklanadi: src/data/world-map.ts.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type MapData = typeof import('../data/world-map');
let cache: MapData | null = null;
const load = () => import('../data/world-map').then((m) => (cache = m));

export type LatLon = { lat: number; lon: number };
export type Pin = LatLon & { kind: 'me' | 'opp' | 'target'; label?: string };
const W = { VW: 1000, VH: 394, N: 84, S: -58 };
/** Siyosiy xarita ranglari: qo'shni davlatlar turli rangda bo'lishi uchun kod bo'yicha aralash. */
const PALETTE = ['#f6d36b', '#f4a58a', '#a8d88a', '#c9b3ec', '#f7c0d6', '#9fd9cf', '#ffd9a0', '#b9d3f2'];
const tint = (id: string) => PALETTE[(Number(id) * 7 + (Number(id) >> 3)) % PALETTE.length];
export const project = (p: LatLon) => ({ x: ((p.lon + 180) / 360) * W.VW, y: ((W.N - p.lat) / (W.N - W.S)) * W.VH });
const unproject = (x: number, y: number): LatLon => ({ lon: (x / W.VW) * 360 - 180, lat: W.N - (y / W.VH) * (W.N - W.S) });

type View = { x: number; y: number; w: number };
const MIN_W = 70;
/** Konteyner tor bo'lsa (telefon), xarita balandlikka moslanadi va yon tomonga suriladi — davlatlar kattaroq. */
let ASP = W.VW / W.VH;
const maxW = () => Math.min(W.VW, W.VH * ASP);
const fullView = (): View => { const w = maxW(); return { w, x: Math.max(0, Math.min(W.VW - w, W.VW * 0.58 - w / 2)), y: 0 }; };
const clampView = (v: View): View => {
  const w = Math.max(MIN_W, Math.min(maxW(), v.w));
  const h = w / ASP;
  return { w, x: Math.max(0, Math.min(W.VW - w, v.x)), y: Math.max(0, Math.min(W.VH - h, v.y)) };
};

interface Props {
  /** Ajratib ko'rsatiladigan davlat (ISO raqamli kod) — xarita unga yaqinlashadi. */
  highlight?: string;
  pins?: Pin[];
  /** Pin → nishon chiziqlari (javob ochilganda). */
  lines?: [LatLon, LatLon][];
  onPick?: (p: LatLon) => void;
  /** Davlatni bosish rejimi: bosilgan davlatning ISO raqamli kodi. */
  onCountry?: (id: string) => void;
  /** Davlatlarni bo'yash: to'g'ri / xato / ajratilgan. */
  marks?: Record<string, 'good' | 'bad' | 'hl'>;
  /** Javobdan keyin hamma pinlar ko'rinadigan qilib yaqinlashadi. */
  fitPins?: boolean;
  className?: string;
}

export function WorldMap({ highlight, pins = [], lines = [], onPick, onCountry, marks, fitPins, className = '' }: Props) {
  const [data, setData] = useState<MapData | null>(cache);
  const [view, setView] = useState<View>(fullView);
  const svg = useRef<SVGSVGElement>(null);
  const hl = useRef<SVGPathElement>(null);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; start: View; d0?: number; c0?: { x: number; y: number } } | null>(null);

  useEffect(() => { if (!data) void load().then(setData); }, [data]);
  const [asp, setAsp] = useState(ASP);
  const [pxW, setPxW] = useState(360);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => { const r = el.getBoundingClientRect(); if (r.width && r.height) { setAsp(r.width / r.height); setPxW(r.width); } };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hlBox, setHlBox] = useState<{ x: number; y: number; r: number } | null>(null);
  ASP = asp; // shu komponent chizilayotganda yordamchi funksiyalar shu nisbatni ishlatadi
  useLayoutEffect(() => { if (!highlight && !fitPins) setView(fullView()); }, [asp]); // eslint-disable-line react-hooks/exhaustive-deps

  // Davlatga yaqinlashish
  useLayoutEffect(() => {
    if (!highlight || !hl.current) { if (!fitPins) setView(fullView()); return; }
    const b = hl.current.getBBox();
    setHlBox({ x: b.x + b.width / 2, y: b.y + b.height / 2, r: Math.max(b.width, b.height) / 2 });
    const w = Math.max(130, b.width * 3, b.height * 3 * ASP);
    setView(clampView({ w, x: b.x + b.width / 2 - w / 2, y: b.y + b.height / 2 - w / ASP / 2 }));
  }, [highlight, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Javobdagi pinlarga moslash
  useEffect(() => {
    if (!fitPins || pins.length === 0) return;
    const pts = pins.map(project);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = Math.max(160, (x1 - x0) * 1.6, (y1 - y0) * 1.6 * ASP);
    setView(clampView({ w, x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - w / ASP / 2 }));
  }, [fitPins, pins.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const toMap = (cx: number, cy: number, v = view) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: v.x + ((cx - r.left) / r.width) * v.w, y: v.y + ((cy - r.top) / r.height) * (v.w / ASP) };
  };
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    ASP = asp;
    setView((v) => {
      const r = svg.current!.getBoundingClientRect();
      const c = cx === undefined ? { x: v.x + v.w / 2, y: v.y + v.w / ASP / 2 } : toMap(cx, cy!, v);
      const w = Math.max(MIN_W, Math.min(maxW(), v.w * factor));
      const fx = cx === undefined ? 0.5 : (cx - r.left) / r.width;
      const fy = cy === undefined ? 0.5 : (cy! - r.top) / r.height;
      return clampView({ w, x: c.x - fx * w, y: c.y - fy * (w / ASP) });
    });
  };

  const onDown = (e: React.PointerEvent) => {
    ASP = asp;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...ptrs.current.values()];
    gesture.current = { moved: gesture.current?.moved ?? 0, start: view };
    if (pts.length === 2) {
      gesture.current.d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      gesture.current.c0 = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      gesture.current.moved = 99;
    } else gesture.current.moved = 0;
  };
  const onMove = (e: React.PointerEvent) => {
    ASP = asp;
    const g = gesture.current;
    const prev = ptrs.current.get(e.pointerId);
    if (!g || !prev) return;
    const first = [...ptrs.current.values()][0];
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = svg.current!.getBoundingClientRect();
    const pts = [...ptrs.current.values()];
    if (pts.length >= 2 && g.d0 && g.c0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const c = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const w = Math.max(MIN_W, Math.min(maxW(), (g.start.w * g.d0) / Math.max(1, d)));
      const anchor = { x: g.start.x + ((g.c0.x - r.left) / r.width) * g.start.w, y: g.start.y + ((g.c0.y - r.top) / r.height) * (g.start.w / ASP) };
      setView(clampView({ w, x: anchor.x - ((c.x - r.left) / r.width) * w, y: anchor.y - ((c.y - r.top) / r.height) * (w / ASP) }));
      return;
    }
    g.moved += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);
    if (g.moved > 8 && first) {
      const k = view.w / r.width;
      setView((v) => clampView({ ...v, x: v.x - (e.clientX - prev.x) * k, y: v.y - (e.clientY - prev.y) * k }));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    ASP = asp;
    const g = gesture.current;
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size > 0) { if (g) { g.start = view; g.d0 = undefined; } return; }
    gesture.current = null;
    if (g && g.moved <= 8 && onCountry) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-c]');
      if (el) onCountry(el.getAttribute('data-c')!);
      return;
    }
    if (g && g.moved <= 8 && onPick) {
      const m = toMap(e.clientX, e.clientY);
      const p = unproject(m.x, m.y);
      onPick({ lat: Math.max(-58, Math.min(84, p.lat)), lon: Math.max(-180, Math.min(180, p.lon)) });
    }
  };

  const h = view.w / ASP;
  const k = (view.w / pxW) * 1.5; // pin ekranda doim ~36 px (xarita kattalashtirilganda ham)
  return (
    <div className={`wmap ${onPick || onCountry ? 'pick' : ''} ${highlight ? 'has-hl' : ''} ${className}`}>
      <svg
        ref={svg}
        viewBox={`${view.x} ${view.y} ${view.w} ${h}`}
        role="img"
        aria-label="Dunyo xaritasi"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={(e) => zoomAt(e.deltaY > 0 ? 1.25 : 0.8, e.clientX, e.clientY)}
      >
        <defs>
          <linearGradient id="wmap-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5fb4ea" /><stop offset="0.5" stopColor="#8fd0f5" /><stop offset="1" stopColor="#5fb4ea" />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={W.VW} height={W.VH} fill="url(#wmap-sea)" />
        {[-60, -30, 0, 30, 60].map((lat) => <line key={lat} x1={0} x2={W.VW} y1={project({ lat, lon: 0 }).y} y2={project({ lat, lon: 0 }).y} className="wmap-grid" vectorEffect="non-scaling-stroke" />)}
        {data ? (
          <g className="wmap-countries">
            <path d={data.LAND} className="wmap-other" vectorEffect="non-scaling-stroke" />
            {Object.entries(data.COUNTRY_PATHS).map(([id, d]) =>
              id === highlight ? null : (
                <path key={id} d={d} data-c={id} className={`wmap-c ${marks?.[id] ? `m-${marks[id]}` : ''}`} style={{ fill: marks?.[id] ? undefined : tint(id) }} vectorEffect="non-scaling-stroke" />
              ),
            )}
            {highlight && data.COUNTRY_PATHS[highlight] && <path ref={hl} d={data.COUNTRY_PATHS[highlight]} data-c={highlight} className="wmap-hl" vectorEffect="non-scaling-stroke" />}
          </g>
        ) : (
          <text x={W.VW / 2} y={W.VH / 2} textAnchor="middle" className="wmap-loading">Xarita yuklanmoqda…</text>
        )}
        {highlight && hlBox && hlBox.r < 6 * k && (
          <circle cx={hlBox.x} cy={hlBox.y} r={Math.max(hlBox.r + 4 * k, 9 * k)} className="wmap-ring" strokeWidth={2.5 * k} />
        )}
        {lines.map(([a, b], i) => {
          const p = project(a), q = project(b);
          return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="wmap-line" strokeWidth={2 * k} strokeDasharray={`${5 * k} ${4 * k}`} />;
        })}
        {pins.map((p, i) => {
          const c = project(p);
          return (
            <g key={i} transform={`translate(${c.x} ${c.y}) scale(${k})`} className={`wmap-pin ${p.kind}`}>
              {p.kind === 'target' ? (
                <><circle r={11} className="wmap-pulse" /><circle r={6.5} /><text y={3.5} textAnchor="middle" fontSize={8}>★</text></>
              ) : (
                <><path d="M0 0 C -9 -12 -9 -22 0 -24 C 9 -22 9 -12 0 0Z" /><text y={-12} textAnchor="middle" fontSize={11}>{p.label ?? ''}</text></>
              )}
            </g>
          );
        })}
      </svg>
      <div className="wmap-zoom">
        <button type="button" onClick={() => zoomAt(0.6)} aria-label="Yaqinlashtirish">＋</button>
        <button type="button" onClick={() => zoomAt(1.6)} aria-label="Uzoqlashtirish">－</button>
        <button type="button" onClick={() => setView(fullView())} aria-label="Butun dunyo">⟲</button>
      </div>
    </div>
  );
}

/** Bitta davlat konturi (xaritasiz) — «Kontur» o'yini uchun. */
export function CountryShape({ id }: { id: string }) {
  const [data, setData] = useState<MapData | null>(cache);
  const ref = useRef<SVGPathElement>(null);
  const [box, setBox] = useState<string | null>(null);
  useEffect(() => { if (!data) void load().then(setData); }, [data]);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const b = ref.current.getBBox();
    const pad = Math.max(b.width, b.height) * 0.08;
    setBox(`${b.x - pad} ${b.y - pad} ${b.width + pad * 2} ${b.height + pad * 2}`);
  }, [data, id]);
  const d = data?.COUNTRY_PATHS[id];
  return (
    <div className="geo-shape">
      <svg viewBox={box ?? `0 0 ${W.VW} ${W.VH}`} role="img" aria-label="Davlat konturi" style={{ visibility: box ? 'visible' : 'hidden' }}>
        {d && <path ref={ref} d={d} vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  );
}
