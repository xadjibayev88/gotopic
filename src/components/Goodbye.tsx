// Hisobdan chiqishda Hori xayrlashadi: qisqa sahna, tegilsa darhol yopiladi.
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HoriMascot } from '../hori/HoriMascot';
import { reducedMotion } from '../engine/reduce-motion';

const SHOW_MS = 2200;

export function Goodbye({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, reducedMotion() ? 900 : SHOW_MS);
    return () => clearTimeout(t);
  }, [onDone]);
  return createPortal(
    <div className="rw rw-bye" role="status" onClick={onDone}>
      <div className="rw-in">
        <HoriMascot emotion="goodbye" size={230} />
        <h2>Ko'rishguncha!</h2>
        <p>Progressingiz bulutda saqlangan. Qaytganingizda shu yerdan davom etamiz.</p>
      </div>
    </div>,
    document.body,
  );
}
