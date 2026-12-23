// GoTopic yordamchi: o'ng pastdagi Hori bosilsa ochiladi. Bu fayl faqat eshik — suhbat oynasi birinchi ochilganda yuklanadi.
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';

const Panel = lazy(() => import('./assistant/AssistantPanel').then((m) => ({ default: m.AssistantPanel })));
const EVENT = 'gotopic:assistant';
export const openAssistant = () => window.dispatchEvent(new Event(EVENT));

export function GoTopicAssistant({ hidden }: { hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const close = useCallback(() => setOpen(false), []);
  return open ? <Suspense fallback={null}><Panel hidden={hidden} onClose={close} /></Suspense> : null;
}
