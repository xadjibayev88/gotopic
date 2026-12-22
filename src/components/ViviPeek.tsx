// Hori «mo'ralovchi»: matn maydoni chetidan boshchasini chiqarib turgan Hori (asl yo'lbarscha rasmi).
// idle — xotirjam; typing — siz yozayotganda sekin bosh irg'ab «kuzatadi» (har harfda sakramaydi);
// thinking — javob tayyorlayotganda yengil chayqaladi, yonida «…» pufakchasi. Faqat transform/opacity.
import { Mascot } from './Mascot';

export type PeekMode = 'idle' | 'typing' | 'thinking' | 'happy';

export function ViviPeek({ mode, className = '' }: { mode: PeekMode; len?: number; className?: string }) {
  const emotion = mode === 'happy' ? 'happy' : mode === 'idle' ? 'smiling' : mode === 'typing' ? 'curious' : 'thinking';
  return (
    <span className={`vpeek vp-${mode} ${className}`} aria-hidden="true">
      <span className="vpeek-clip">
        <span className="vpeek-cat">
          <Mascot emotion={emotion} size={50} />
        </span>
      </span>
      <span className="vpeek-dots">
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
