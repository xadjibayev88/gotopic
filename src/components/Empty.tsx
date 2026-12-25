// Bo'sh va xato holatlar: Hori matn yonida turadi. Bo'lim kutilmaganda yiqilsa ham ilova oq ekran bo'lib qolmaydi.
import { Component, type ReactNode } from 'react';
import { reloadIfStale } from '../engine/chunk';
import { stillUrl } from '../hori/HoriMascot';
import type { EmotionName } from '../hori/emotions';
import { Mascot } from './Mascot';

export function Empty({ mood, children }: { mood: EmotionName; children: ReactNode }) {
  return <div className="gt-empty"><Mascot emotion={mood} size={150} interactive />{children}</div>;
}

export class PaneGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { if (!reloadIfStale(e)) console.warn('[sahifa] ochilmadi:', e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="gt-empty">
        {/* Bu yerda faqat rasm: 3D qismining o'zi ishdan chiqqan bo'lishi mumkin. */}
        <img src={stillUrl('confused')} alt="" width={170} height={170} style={{ objectFit: 'contain' }} />
        <p>Bu sahifa ochilmadi. Internetni tekshirib, qayta urinib ko'ring.</p>
        <button type="button" className="gt-btn" onClick={() => location.reload()}>Qayta urinish</button>
      </div>
    );
  }
}
