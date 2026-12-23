import { useEffect, useLayoutEffect, useReducer, useState, type RefObject } from "react";

export type Heights = ReadonlyMap<string, number>;

function sameHeights(a: Heights, b: Heights): boolean {
  if (a.size !== b.size) return false;
  for (const [id, height] of b) {
    const known = a.get(id);
    if (known === undefined || Math.abs(known - height) > 0.25) return false;
  }
  return true;
}

/**
 * Unscaled height in px of every `[data-piece]` inside, measured before the
 * browser paints. `content` is whatever decides what is drawn: a new value
 * measures again.
 */
export function usePieceHeights(rootRef: RefObject<HTMLElement | null>, content: unknown): Heights {
  const [heights, setHeights] = useState<Heights>(() => new Map());
  const [fontLoads, fontLoaded] = useReducer((count: number) => count + 1, 0);

  // Only a real change in height causes another render.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || root.offsetWidth === 0) return;
    // The preview is scaled with a transform, which rects include.
    const scale = root.getBoundingClientRect().width / root.offsetWidth || 1;
    const measured = new Map<string, number>();
    for (const element of root.querySelectorAll<HTMLElement>("[data-piece]")) {
      measured.set(element.dataset.piece!, element.getBoundingClientRect().height / scale);
    }
    // Heights exist only once the browser has laid the text out, so this cannot
    // be worked out while rendering. It settles after one correction.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!sameHeights(heights, measured)) setHeights(measured);
  }, [rootRef, content, heights, fontLoads]);

  // Text is laid out in a fallback font until the chosen one has loaded.
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    fonts.addEventListener("loadingdone", fontLoaded);
    return () => fonts.removeEventListener("loadingdone", fontLoaded);
  }, []);

  return heights;
}
