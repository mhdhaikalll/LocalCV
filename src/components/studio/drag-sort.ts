/**
 * Dragging rows between lists, without React state or a dependency.
 *
 * Lists are elements with `data-sort-list` (what may be mixed) and
 * `data-sort-container` (which list this is); rows are their children with
 * `data-sort-item`. The row follows the pointer, a line shows where it lands,
 * and one callback reports the result. Every drag also has a keyboard and a
 * menu alternative, so this is never the only way to move something.
 */
export interface DropResult {
  containerId: string;
  /** Position once the dragged row has been taken out. */
  index: number;
}

const THRESHOLD_PX = 6;
const EDGE_PX = 48;

function scrollParent(element: HTMLElement): HTMLElement | null {
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
    node = node.parentElement;
  }
  return null;
}

export function startDragSort(
  event: React.PointerEvent<HTMLElement>,
  onDrop: (result: DropResult) => void,
): void {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const row = event.currentTarget.closest<HTMLElement>("[data-sort-item]");
  const home = row?.parentElement?.closest<HTMLElement>("[data-sort-list]");
  if (!row || !home) return;

  const list = home.dataset.sortList!;
  const scroller = scrollParent(row);
  const startY = event.clientY;
  const startScroll = scroller?.scrollTop ?? 0;
  const pointerId = event.pointerId;
  let pointerY = startY;
  let active = false;
  let frame = 0;
  let target: DropResult | null = null;
  const line = document.createElement("div");
  line.className = "rl-drop-line";

  const update = () => {
    const box = scroller?.getBoundingClientRect();
    if (scroller && box) {
      if (pointerY < box.top + EDGE_PX) scroller.scrollTop -= 8;
      else if (pointerY > box.bottom - EDGE_PX) scroller.scrollTop += 8;
    }
    const scrolled = (scroller?.scrollTop ?? 0) - startScroll;
    row.style.transform = `translateY(${pointerY - startY + scrolled}px)`;

    const containers = [
      ...document.querySelectorAll<HTMLElement>(`[data-sort-list="${CSS.escape(list)}"]`),
    ];
    const distance = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      return Math.max(rect.top - pointerY, pointerY - rect.bottom, 0);
    };
    const container = containers.sort((a, b) => distance(a) - distance(b))[0];
    const rows = [...container.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.dataset.sortItem !== undefined && child !== row,
    );
    const rects = rows.map((element) => element.getBoundingClientRect());
    const index = rects.filter((rect) => pointerY > rect.top + rect.height / 2).length;
    const bounds = container.getBoundingClientRect();
    const y = rects[index]?.top ?? rects[rects.length - 1]?.bottom ?? bounds.top;
    line.style.cssText = `top:${y - 1}px;left:${bounds.left}px;width:${bounds.width}px`;
    target = { containerId: container.dataset.sortContainer!, index };
    frame = requestAnimationFrame(update);
  };

  const finish = (commit: boolean) => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("keydown", onKey, true);
    line.remove();
    row.style.transform = "";
    delete row.dataset.dragging;
    document.body.style.userSelect = "";
    if (commit && active && target) {
      // It is where the pointer let go, so it must not slide in from its old place.
      row.dataset.dropped = "";
      onDrop(target);
      requestAnimationFrame(() => delete row.dataset.dropped);
    }
  };
  const onMove = (move: PointerEvent) => {
    if (move.pointerId !== pointerId) return;
    pointerY = move.clientY;
    if (active || Math.abs(pointerY - startY) < THRESHOLD_PX) return;
    active = true;
    row.dataset.dragging = "";
    document.body.style.userSelect = "none";
    document.body.append(line);
    frame = requestAnimationFrame(update);
  };
  const onUp = (up: PointerEvent) => {
    if (up.pointerId === pointerId) finish(true);
  };
  const onCancel = () => finish(false);
  const onKey = (key: KeyboardEvent) => {
    if (key.key !== "Escape") return;
    key.stopPropagation();
    finish(false);
  };

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKey, true);
}
