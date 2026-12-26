import { Art3D } from '../nx/Art3D';
import { Item3D } from '../components/Item3D';
import { useState } from 'react';
import { CoinIcon } from '../components/TopBarIcons';
import { FishIcon } from '../components/TopBarIcons';
import { buyXpBoost, XP_BOOST_COST, XP_BOOST_MINUTES, buyFreeze, buyHeartRefill, FREEZE_COST, HEART_REFILL_COST, freezeSlots, MAX_HEARTS, msToNextHeart } from '../engine/game';
import { playSfx } from '../engine/audio';
import { useStore } from '../state/store';
import { useAccount } from '../state/account';
import { SuperPage } from './Super';
import { RewardedButton } from '../components/RewardedButton';
import { ShopGrid } from '../components/ShopRail';
import { Head } from '../components/gt';

export function Shop() {
  const { state, update } = useStore();
  const { premium } = useAccount();
  const [toast, setToast] = useState<string | null>(null);
  const next = msToNextHeart(state);

  const boostLeft = Math.max(0, state.xpBoostUntil - Date.now());
  const buy = (fn: typeof buyFreeze, msg: string): boolean => {
    const r = fn(state);
    if (!r) return false;
    update(() => r);
    playSfx('chest', state.settings.sound);
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
    return true;
  };

  return (
    <div className="page gt-page gt-stagger">
      <Head
        title="Do'kon"
        sub="Horilarni darslar, sovg'alar va turnir g'alabalari orqali ishlang."
        side={<span className="gt-balance" aria-label={`${state.gems} Hori`}><CoinIcon /> <b>{state.gems}</b></span>}
      />
      <SuperPage />
      <h2 className="gt-h2 with-art">Yordamchi buyumlar <Art3D kind="gem" size={76} /></h2>
      <ShopGrid
        items={[
          {
            id: 'coffee',
            icon: <FishIcon />,
            name: 'Hori akvariumi',
            desc: "Xato qilganda baliqcha kamayadi. Akvariumni to'ldirsangiz, Hori to'q — darslar to'xtovsiz davom etadi.",
            price: HEART_REFILL_COST,
            level: (premium || state.unlimitedHearts ? MAX_HEARTS : state.hearts) / MAX_HEARTS,
            levelLabel: premium || state.unlimitedHearts ? 'Cheksiz baliqcha ∞' : next !== null ? `${state.hearts}/${MAX_HEARTS} baliqcha · keyingisi ${Math.ceil(next / 60000)} daqiqada` : `${state.hearts}/${MAX_HEARTS} baliqcha`,
            color: '#5A46E6',
            color2: '#B9AEFF',
            canBuy: !premium && !state.unlimitedHearts && state.hearts < MAX_HEARTS && state.gems >= HEART_REFILL_COST,
            whyNot: premium || state.unlimitedHearts || state.hearts >= MAX_HEARTS ? "Akvarium to'la" : 'Hori yetmaydi',
            buy: () => buy(buyHeartRefill, "Akvarium to'ldi! Hori xursand"),
          },
          {
            id: 'xp',
            icon: <Item3D name="bolt" size={46} />,
            name: 'Ikki barobar XP',
            desc: `${XP_BOOST_MINUTES} daqiqa davomida har bir dars va suhbat uchun 2x XP. Turnirda tez ko'tarilish uchun.`,
            price: XP_BOOST_COST,
            level: boostLeft / (XP_BOOST_MINUTES * 60_000),
            levelLabel: boostLeft > 0 ? `Faol — ${Math.ceil(boostLeft / 60000)} daqiqa qoldi` : 'Hozir faol emas',
            color: '#E0A100',
            color2: '#FFD23F',
            canBuy: state.gems >= XP_BOOST_COST,
            whyNot: 'Hori yetmaydi',
            buy: () => buy((s) => buyXpBoost(s), '2x XP yoqildi!'),
          },
          {
            id: 'freeze',
            icon: <Item3D name="umbrella" size={46} />,
            name: 'Seriya soyaboni',
            desc: 'Bir kun dars qilmasangiz ham kunlik seriyangiz saqlanib qoladi.',
            price: FREEZE_COST,
            level: state.streakFreezes / freezeSlots(state),
            levelLabel: `${state.streakFreezes}/${freezeSlots(state)} jihozlangan`,
            color: '#2F7BF0',
            color2: '#7CDBFF',
            canBuy: state.streakFreezes < freezeSlots(state) && state.gems >= FREEZE_COST,
            whyNot: state.streakFreezes >= freezeSlots(state) ? "Soyabonlar to'liq" : 'Hori yetmaydi',
            buy: () => buy(buyFreeze, 'Soyabon tayyor!'),
          },
        ]}
      />
      {!premium && <RewardedButton />}
      {!premium && <RewardedButton kind="xp" />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
