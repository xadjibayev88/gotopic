import type { CSSProperties } from 'react';
import { NEUTRAL_VIVI_CUE, validateViviCue, type ViviCueState } from '../shared/vivi-cue';
import type { EmotionName } from '../hori/emotions';
import { Mascot } from './Mascot';

export type LiveState = ViviCueState;

export function KruaLive({
  cue = NEUTRAL_VIVI_CUE,
  level = 0,
  size = 240,
  pressed = false,
  className = '',
  emotion,
  interactive,
  react,
}: {
  /** Bir martalik munosabat: `key` o'zgarganda qayta o'ynaydi. */
  react?: { emotion: EmotionName; key: number | string };
  /** Bosilganda Hori javob beradi. */
  interactive?: boolean;
  emotion?: EmotionName;
  /** Untrusted input is revalidated here even when a caller already validated it. */
  cue?: unknown;
  level?: number;
  size?: number;
  pressed?: boolean;
  className?: string;
}) {
  const safeCue = validateViviCue(cue);
  const safeLevel = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  const style = {
    '--vivi-level': String(safeLevel),
    width: size,
    height: size,
  } as CSSProperties;

  return (
    <div
      className={`krua-live vivi-cue-motion vivi-cue-state-${safeCue.state} ${pressed ? 'pressed' : ''} ${className}`.trim()}
      style={style}
      data-vivi-state={safeCue.state}
    >
      <div className="krua-orb" aria-hidden="true"><i /><i /><i /></div>
      <div className="krua-glow" aria-hidden="true" />
      <Mascot cue={safeCue} emotion={emotion} interactive={interactive} react={react} level={safeLevel} size={size} className="krua-mascot" />
      {safeCue.state === 'thinking' && safeCue.ornament !== 'thought_dots' && (
        <div className="krua-thinking" aria-hidden="true"><i /><i /><i /></div>
      )}
    </div>
  );
}
