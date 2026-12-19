import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ViviCue } from '../shared/vivi-cue.ts';
import { KruaLive } from './KruaLive.tsx';

// Maskot almashgan (egasi 2026-12-17/18): eski mushuk testlari docs/archive/ da. Bu yerda o'rab turuvchi qism tekshiriladi.
const render = (cue: unknown, level = 0, pressed = false) =>
  renderToStaticMarkup(createElement(KruaLive, { cue: cue as ViviCue, level, size: 200, pressed }));

describe('KruaLive wrapper', () => {
  it('passes a validated state through to the wrapper', () => {
    const html = render({ state: 'listening', face: 'curious', action: 'ear_perk' });
    expect(html).toContain('vivi-cue-state-listening');
    expect(html).toContain('data-vivi-state="listening"');
    expect(html).toContain('width:200px;height:200px');
  });

  it('maps malformed or unsafe cue data to the idle state', () => {
    for (const bad of [null, 42, { state: '<script>' }, { state: 'idle', face: 'x" onload="y' }]) {
      const html = render(bad);
      expect(html).toContain('vivi-cue-state-idle');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('onload');
    }
  });

  it('clamps the audio level to 0..1', () => {
    expect(render({ state: 'speaking' }, 7)).toContain('--vivi-level:1');
    expect(render({ state: 'speaking' }, -3)).toContain('--vivi-level:0');
    expect(render({ state: 'speaking' }, Number.NaN)).toContain('--vivi-level:0');
  });

  it('shows thinking dots and the pressed state', () => {
    expect(render({ state: 'thinking', face: 'neutral', action: 'blink', ornament: 'sparkle' })).toContain('krua-thinking');
    expect(render({ state: 'idle' }, 0, true)).toContain('pressed');
  });
});
