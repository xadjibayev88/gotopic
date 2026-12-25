// Shriftlar ilovaning o'zidan beriladi (GDPR: foydalanuvchi IP'si Google'ga ketmaydi).
import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '@fontsource/unbounded/800.css';
import { StrictMode } from 'react';
import { installVisitPing } from './engine/visit';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './state/store';
import { AccountProvider } from './state/account';
import { AppLockGate } from './components/AppLockGate';
import { IconDefs } from './components/Icons';
import { installSheetDrag } from './engine/sheetDrag';
import { installSheetExit } from './engine/sheetExit';
import { installKeyboardFlag } from './engine/keyboard';
import { installLiveTick } from './engine/liveTick';
// Bitta CSS tartibi: tokenlar → tozalangan asos (eski ekranlar) → yangi dizayn (gt-) → harakat → kamaytirilgan harakat.
import './styles.css';
import './design/tokens.css';
import './design/base.css';
import './design/shell.css';
import './design/parts.css';
import './design/learn.css';
import './design/screens.css';
import './design/tutor.css';
import './design/study.css';
import './design/film.css';
import './design/motion.css';
import './design/reward.css';
import './design/streak.css';
import './design/year.css';
import './design/share.css';
import './design/gift.css';
import './design/hori-app.css';
import './design/call.css';
import './design/games.css';
import './design/write.css';
import './reduce-motion.css';
import { initPerf } from './engine/perf';
import { initTelegramChrome } from './engine/telegram';
import { installPress } from './engine/press';
import { initTheme } from './engine/theme';
import { initI18n } from './i18n';
import { initMotionPref } from './engine/reduce-motion';
import { catchInvite } from './engine/friends';

installPress();

initMotionPref();

initTheme();
installSheetDrag();
installSheetExit();
installKeyboardFlag();
installLiveTick();
installVisitPing();
catchInvite();

initPerf();
initTelegramChrome();

// Interfeys tili: o'zbekchadan boshqa bo'lsa — lug'at yuklangach chiziladi (o'zbekcha matn «miltillamasin»).
void initI18n()
  .catch(() => undefined)
  .then(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <StoreProvider>
          <AccountProvider>
            <IconDefs />
            <AppLockGate>
              <App />
            </AppLockGate>
          </AccountProvider>
        </StoreProvider>
      </StrictMode>,
    ),
  );

declare const __BUILD__: string;

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Versiya sw.js manzilida — har build'da yangi service worker o'rnatiladi va eski kesh o'chadi.
    navigator.serviceWorker.register(`./sw.js?v=${__BUILD__}`).catch(() => undefined);
  });
  // Eslatma: yangi service worker boshqaruvni olganda sahifani QAYTA YUKLAMAYMIZ — sahifa (index.html) har doim
  // tarmoqdan yangi olinadi, ya'ni allaqachon yangi versiyada. Avval bu yerdagi reload birinchi kirishda va har
  // deploydan keyin ilovani ikki marta ochardi (PIN ekrani ikki marta chiqardi).
}

// Yangi versiya chiqdimi? Ochilganda, ekranga qaytganda va har 5 daqiqada tekshiriladi.
if (import.meta.env.PROD) {
  let checking = false;
  const check = async () => {
    if (checking || document.visibilityState !== 'visible') return;
    checking = true;
    try {
      const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      const v = (await r.json()) as { build?: string };
      if (v.build && v.build !== __BUILD__) {
        // Dars yoki suhbat o'rtasida bo'lmasa — darhol yangilaymiz.
        // PIN ekrani ochiq bo'lsa ham kutamiz — aks holda qulf ekrani ikki marta chiqadi.
        const busy = document.querySelector('.call, .session, .lock-screen');
        if (!busy) {
          const reg = await navigator.serviceWorker?.getRegistration();
          await reg?.update().catch(() => undefined);
          location.reload();
        }
      }
    } catch {
      /* internet yo'q — keyinroq */
    } finally {
      checking = false;
    }
  };
  window.addEventListener('load', () => setTimeout(check, 1500));
  document.addEventListener('visibilitychange', check);
  setInterval(check, 5 * 60_000);
}
