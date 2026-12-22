import { flushSync } from "react-dom";
import { applySuggestion, dismissSuggestion, type Suggestion, type SuggestionTarget } from "@/lib/suggestions";
import { announce, changeAndFocus, focusOn, setOpen, setUi, showPane } from "../studio-ui";
import { act, currentWorkspace } from "../workspace";
import { analyse } from "./analysis";

/** The button just pressed disappears with its suggestion, so focus needs a new home. */
function changeAndKeepFocus(change: () => void, fallback: string): void {
  flushSync(() => {
    change();
    analyse();
  });
  if (document.activeElement === document.body) focusOn(fallback);
  // The whole list may have gone with its last suggestion.
  if (document.activeElement === document.body) focusOn("pane");
}

export function accept(suggestion: Suggestion, fallback: string, option = 0): void {
  let done = false;
  changeAndKeepFocus(
    () =>
      act((ws, resumeId) => {
        done = applySuggestion(ws, resumeId, suggestion, option);
      }),
    fallback,
  );
  announce(done ? `Done: ${suggestion.title}` : "That text has changed, so nothing was done");
}

/** One undo step for the whole list. */
export function acceptAll(suggestions: readonly Suggestion[], fallback: string): void {
  let done = 0;
  changeAndKeepFocus(
    () =>
      act((ws, resumeId) => {
        for (const suggestion of suggestions) if (applySuggestion(ws, resumeId, suggestion)) done++;
      }),
    fallback,
  );
  announce(`${done} ${done === 1 ? "change" : "changes"} made. Undo takes them back together.`);
}

export function dismiss(suggestion: Suggestion, fallback: string): void {
  changeAndKeepFocus(
    () => act((ws, resumeId) => dismissSuggestion(ws, resumeId, suggestion.id)),
    fallback,
  );
  announce("Suggestion removed");
}

/** Open what a suggestion, a check or a requirement is about. */
export function goTo({ sectionId, itemId, childId }: SuggestionTarget): void {
  const section = currentWorkspace().profile.sections.find(({ id }) => id === sectionId);
  let key = sectionId === "contact" ? "contact" : `section:${sectionId}`;
  if (itemId) key = `item:${itemId}`;
  if (section?.kind === "text" && itemId) key = `text:${itemId}`;
  if (section?.kind === "entries" && childId) key = `text:${childId}`;
  changeAndFocus(() => {
    if (itemId) setOpen(itemId, true);
    setUi({ target: { sectionId, itemId, ...(childId ? { pointId: childId } : {}) } });
    showPane("write");
  }, key);
}
