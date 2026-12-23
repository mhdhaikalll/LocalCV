const CLOSE_AFTER_PX = 90;
const FLICK_PX_PER_MS = 0.6;

/**
 * Pull a bottom sheet down by its header to close it. Goes on the drawer; the
 * close button, the backdrop and Escape do the same without a drag.
 */
export function startSheetDrag(event: React.PointerEvent<HTMLElement>, close: () => void): void {
  const from = event.target as Element;
  const header = from.closest?.(".rl-drawer-header");
  if (!header || from.closest("button")) return;
  const sheet = header.closest<HTMLElement>(".rl-sheet");
  if (!sheet) return;
  const { pointerId, clientY: startY, timeStamp: startTime } = event;
  let by = 0;
  sheet.style.transition = "none";

  const onMove = (move: PointerEvent) => {
    if (move.pointerId !== pointerId) return;
    by = Math.max(0, move.clientY - startY);
    sheet.style.translate = `0 ${by}px`;
  };
  const onEnd = (end: PointerEvent) => {
    if (end.pointerId !== pointerId) return;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onEnd);
    const fast = by > 24 && by / Math.max(1, end.timeStamp - startTime) > FLICK_PX_PER_MS;
    sheet.style.transition = "";
    if (end.type === "pointerup" && (by > CLOSE_AFTER_PX || fast)) close();
    else sheet.style.translate = "";
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onEnd);
  window.addEventListener("pointercancel", onEnd);
}
