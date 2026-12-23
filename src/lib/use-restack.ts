import { useRef, type RefObject } from "react";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

/**
 * Lets the children marked `data-restack="<id>"` slide to their new places when
 * `order` changes, instead of jumping. The page is already correct when it
 * starts; only the drawing catches up, so nothing waits for it.
 *
 * `pull` is how far a layer is drawn out sideways on its way past the others.
 */
export function useRestack(
  root: RefObject<HTMLElement | null>,
  order: string,
  { duration = 260, pull = 0, stagger = 0 }: { duration?: number; pull?: number; stagger?: number } = {},
): void {
  const places = useRef<Map<string, number>>(new Map());
  const last = useRef(order);

  // Every time: a layer that grew has moved the ones below it.
  useIsomorphicLayoutEffect(() => {
    const layers = [...(root.current?.querySelectorAll<HTMLElement>("[data-restack]") ?? [])];
    const before = places.current;
    places.current = new Map(layers.map((el) => [el.dataset.restack!, el.offsetTop]));
    if (last.current === order) return;
    last.current = order;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    layers.forEach((el, index) => {
      // It is already under the pointer that dropped it.
      if (el.dataset.dropped !== undefined) return;
      const from = before.get(el.dataset.restack!);
      const timing: KeyframeAnimationOptions = {
        duration,
        delay: index * stagger,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "backwards",
      };
      if (from === undefined) {
        el.animate([{ opacity: 0, transform: `translateX(${pull || 12}px)` }, { opacity: 1, transform: "none" }], timing);
        return;
      }
      const by = from - el.offsetTop;
      if (!by) return;
      el.animate(
        pull
          ? [
              { transform: `translate(0, ${by}px)` },
              { transform: `translate(${by > 0 ? -pull : pull / 2}px, ${by * 0.45}px)`, offset: 0.35 },
              { transform: "translate(0, 0)" },
            ]
          : [{ transform: `translateY(${by}px)` }, { transform: "none" }],
        timing,
      );
    });
  });
}
