import { useLayoutEffect, useRef } from 'react';

/** Ichki ko'rinish almashganda (o'yin, mashq, kitob, mavzu ochilganda yoki yopilganda) sahifa tepadan boshlanadi. */
export function useScrollTopOn(...deps: unknown[]): void {
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
