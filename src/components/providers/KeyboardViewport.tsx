'use client';

import { useEffect } from 'react';

/**
 * Tracks the on-screen keyboard without resizing the app layout.
 *
 * Pair this with `interactiveWidget: "overlays-content"`: the keyboard slides
 * over the page instead of shrinking it, while `--keyboard-inset` and the
 * `keyboard-open` class let individual pieces of bottom chrome hide or move.
 */
export function KeyboardViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const root = document.documentElement;
    let baselineHeight = vv.height;
    let baselineWidth = vv.width;
    let frame = 0;

    const update = () => {
      // Orientation change: the baseline itself changes.
      if (Math.abs(vv.width - baselineWidth) > 80) {
        baselineWidth = vv.width;
        baselineHeight = vv.height;
      }
      const inset = Math.max(0, Math.round(baselineHeight - vv.height));
      const open = inset > 120;
      root.style.setProperty('--keyboard-inset', `${open ? inset : 0}px`);
      root.classList.toggle('keyboard-open', open);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    // Keep the focused field visible when the keyboard is an overlay.
    const onFocusIn = (event: FocusEvent) => {
      const el = event.target as HTMLElement | null;
      if (
        !el ||
        !el.matches('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      window.setTimeout(() => {
        if (root.classList.contains('keyboard-open')) {
          el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
        }
      }, 250);
    };

    update();
    vv.addEventListener('resize', schedule);
    vv.addEventListener('scroll', schedule);
    document.addEventListener('focusin', onFocusIn);

    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener('resize', schedule);
      vv.removeEventListener('scroll', schedule);
      document.removeEventListener('focusin', onFocusIn);
      root.style.removeProperty('--keyboard-inset');
      root.classList.remove('keyboard-open');
    };
  }, []);

  return null;
}
