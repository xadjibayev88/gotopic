// Super taklifi: Hori ustozga kirganda (bepul foydalanuvchilar) va bepul ovozli suhbat tugaganda.
import { createPortal } from 'react-dom';
import { Ic } from './Icons';
import { FishIcon } from './TopBarIcons';
import { Mascot } from './Mascot';
import { useAccount } from '../state/account';

const PERKS: [React.ReactNode, string, string][] = [
  [<Ic key="a" name="mic" size={20} />, 'Tabiiy AI ovoz', "Hori bilan bemalol, uzilishlarsiz va xatolarsiz gaplashasiz — 30 daqiqalik sessiyalar"],
  [<Ic key="b" name="chat" size={20} />, 'Cheksiz xabarlar', "Kuniga 30 ta emas — xohlagancha"],
  [<Ic key="c" name="shield" size={20} />, 'Reklamasiz', "Darslar va suhbat orasida reklama yo'q"],
  [<FishIcon key="d" />, 'Cheksiz baliqcha', "Xato qilsangiz ham darsdan chiqmaysiz"],
];

export function SuperBanner({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="super-banner" onClick={onOpen}>
      <span className="sb-badge">SUPER</span>
      <span className="sb-text">
        <b>Hori bilan cheksiz gaplashing</b>
        <small>Bepul: telefon ovozi, kuniga 5 daqiqa suhbat</small>
      </span>
      <span className="sb-go">›</span>
    </button>
  );
}

export function SuperOfferModal({ reason = 'enter', onClose }: { reason?: 'enter' | 'limit'; onClose: () => void }) {
  // Eng arzon tarif serverdan olinadi: qo'lda yozilgan narx tarif o'zgarganda eskirib, noto'g'ri va'da berardi.
  const { me } = useAccount();
  const from = Math.min(...me.billing.plans.map((p) => p.uzs));
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet super-offer" onClick={(e) => e.stopPropagation()}>
        <Mascot emotion={reason === 'limit' ? 'concerned' : 'crown'} size={120} />
        <div className="super-badge">SUPER</div>
        <h3>{reason === 'limit' ? "Bugungi 5 daqiqa tugadi, jonim 😿" : 'Hori bilan cheklovsiz gaplashing'}</h3>
        <p className="muted">
          {reason === 'limit' ? "Suhbatni hoziroq davom ettirmoqchimisiz? Super bilan Hori siz bilan istalgancha gaplashadi." : "Tezroq o'rganing: suhbatlar soni cheklanmagan, jonli rejim esa har soatda 10 daqiqa."}
        </p>
        <ul className="super-perks">
          {PERKS.map(([i, t, d]) => (
            <li key={t}>
              <span>{i}</span>
              <div>
                <b>{t}</b>
                <small>{d}</small>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            onClose();
            location.hash = '#/shop';
          }}
        >
          {Number.isFinite(from) ? `⭐ Super olish — ${from.toLocaleString('ru-RU')} so'mdan` : 'Super olish'}
        </button>
        <button type="button" className="btn btn-text" onClick={onClose}>
          {reason === 'limit' ? 'Ertaga davom etaman' : 'Keyinroq'}
        </button>
      </div>
    </div>,
    document.body,
  );
}
