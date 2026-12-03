// Kunlik kirish sovg'asi: har kuni ilova ochilganda bir marta chiqadi (7 kunlik zinapoya).
// Maqsad — ertaga qaytish uchun sabab: ertangi sovg'a oldindan ko'rsatiladi, kun o'tkazib yuborilsa zinapoya 1-kunga tushadi.
import { useState } from 'react';
import { claimLoginGift, LOGIN_GIFTS, loginGiftStatus } from '../engine/game';
import { playSfx } from '../engine/audio';
import { useStore } from '../state/store';
import { accountApi, useAccount } from '../state/account';
import { notifyBridge } from '../engine/reminders';
import { CoinIcon } from './TopBarIcons';

const SEEN_KEY = 'gotopic.gift.seen';
const REM_KEY = 'gotopic.rem.on';
const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* e'tiborsiz */ } };

export function DailyGift({ hidden = false }: { hidden?: boolean }) {
  const { state, update } = useStore();
  const st = loginGiftStatus(state);
  const [closedDay, setClosedDay] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY);
    } catch {
      return null;
    }
  });
  const [got, setGot] = useState<string | null>(null);
  const { me } = useAccount();
  const native = notifyBridge();
  const [remOn, setRemOn] = useState(() => (native ? native.granted() : lsGet(REM_KEY) === '1'));
  if (hidden || (st.claimed && !got) || closedDay === st.today) return null;

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, st.today);
    } catch {
      /* e'tiborsiz */
    }
    setClosedDay(st.today);
  };
  const claim = () => {
    const r = claimLoginGift(state);
    if (!r.gift) return close();
    update(() => r.state);
    playSfx('chest', state.settings.sound);
    setGot(r.gift.label);
  };

  // Telegram'da eslatma: seriya xavfda yoki bir necha kun kirilmasa bot yozadi (server/retention.ts)
  const remind = async () => {
    if (native) {
      native.ask(); // Android: telefon bildirishnomalari (mahalliy, internetsiz ham ishlaydi)
      setRemOn(true);
      return;
    }
    const w = window.open('', '_blank');
    const r = await accountApi<{ url?: string; linked?: boolean }>('reminders/telegram', { method: 'POST', body: '{}' });
    lsSet(REM_KEY, '1');
    setRemOn(true);
    if (!r.ok || r.body.linked || !r.body.url) return void w?.close();
    if (w) w.location.href = r.body.url;
    else location.href = r.body.url;
  };

  return (
    <div className="modal-back" onClick={got ? close : undefined}>
      <div className="sheet gift-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="big-emoji" aria-hidden="true">{got ? st.gift.icon : '🎁'}</div>
        <h3>{got ? `+${got}!` : `Kunlik sovg'a · ${st.idx + 1}-kun`}</h3>
        {st.broken && !got && <p className="gift-warn">Kecha kirmadingiz — zinapoya 1-kunga tushdi. Bugundan qayta boshlang!</p>}
        <div className="gift-row" role="list">
          {LOGIN_GIFTS.map((g, i) => {
            const done = i < st.idx || (i === st.idx && (st.claimed || !!got));
            return (
              <div key={i} role="listitem" className={`gift-day ${i === st.idx ? 'now' : ''} ${done ? 'done' : ''} ${i === 6 ? 'big' : ''}`}>
                <small>{i + 1}-kun</small>
                <span className="gift-ic" aria-hidden="true">{done ? '✓' : g.icon}</span>
                <b>{g.gems ? <>{g.gems}<span className="gift-coin"><CoinIcon /></span></> : g.label.split(' ')[0]}</b>
              </div>
            );
          })}
        </div>
        <p className="muted gift-next">
          Ertaga: <b>{st.next.icon} {st.next.label}</b> — qaytib kelishni unutmang!
        </p>
        {got ? (
          <>
            {(native || me.user) && !remOn && (
              <button type="button" className="btn btn-ghost btn-lg gift-rem" onClick={() => void remind()}>
                {native ? '🔔 Ertaga eslatib qo\'ysin' : "🔔 Ertaga Telegram'da eslatsin"}
              </button>
            )}
            <button type="button" className="btn btn-primary btn-lg" onClick={close}>Darsni boshlash</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary btn-lg" onClick={claim}>{`Olish: ${st.gift.icon} ${st.gift.label}`}</button>
        )}
      </div>
    </div>
  );
}
