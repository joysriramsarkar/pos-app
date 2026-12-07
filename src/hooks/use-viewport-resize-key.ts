'use client';

import { useEffect, useState } from 'react';

/**
 * Increments after the visual viewport height changes significantly, e.g. when
 * the mobile keyboard opens or closes. Virtualized lists (react-virtuoso) can
 * render an empty body when their container is resized mid-animation; using
 * this value as a `key` forces a clean re-measure.
 */
export function useViewportResizeKey(threshold = 120): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    let lastHeight = vv.height;
    let lastWidth = vv.width;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onChange = () => {
      // Ignore small URL-bar jitter; reset the baseline on rotation.
      if (Math.abs(vv.width - lastWidth) > 80) {
        lastWidth = vv.width;
        lastHeight = vv.height;
        return;
      }
      if (Math.abs(vv.height - lastHeight) < threshold) return;
      lastHeight = vv.height;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setVersion((v) => v + 1), 150);
    };

    vv.addEventListener('resize', onChange);
    return () => {
      vv.removeEventListener('resize', onChange);
      if (timer) clearTimeout(timer);
    };
  }, [threshold]);

  return version;
}
