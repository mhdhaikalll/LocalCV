import { flushSync } from "react-dom";
import { applySuggestion, dismissSuggestion, type Suggestion, type SuggestionTarget } from "@/lib/suggestions";
import { forgetSuggestion } from "../ai/ai-store";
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
    () => {
      act((ws, resumeId) => {
        done = applySuggestion(ws, resumeId, suggestion, option);
      });
      if (done && suggestion.source === "ai") forgetSuggestion(suggestion.id);
    },
    fallback,
  );
  if (done) announce(`Done: ${suggestion.title}`, "undo");
  else announce("That text has changed, so nothing was done", "show");
}

/** One undo step for the whole list. */
export function acceptAll(suggestions: readonly Suggestion[], fallback: string): void {
  let done = 0;
  changeAndKeepFocus(
    () => {
      const applied: Suggestion[] = [];
      act((ws, resumeId) => {
        for (const suggestion of suggestions) {
          if (applySuggestion(ws, resumeId, suggestion)) applied.push(suggestion);
        }
      });
      done = applied.length;
      for (const { id, source } of applied) if (source === "ai") forgetSuggestion(id);
    },
    fallback,
  );
  announce(
    `${done} ${done === 1 ? "change" : "changes"} made. Undo takes them back together.`,
    done ? "undo" : "show",
  );
}

export function dismiss(suggestion: Suggestion, fallback: string): void {
  changeAndKeepFocus(
    () => {
      act((ws, resumeId) => dismissSuggestion(ws, resumeId, suggestion.id));
      if (suggestion.source === "ai") forgetSuggestion(suggestion.id);
    },
    fallback,
  );
  announce("Suggestion removed", "undo");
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
