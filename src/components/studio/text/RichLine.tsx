"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Editor } from "@tiptap/core";
import { isBlank, sameRichText, type RichText } from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { RichTextView } from "@/components/resume/RichTextView";
import { registerFocus, type Caret } from "../studio-ui";
import { keepsLine, useActiveLine } from "./active-line";
import { createLineEditor, placeCaret, type LineKeys } from "./line-editor";
import { docToRuns, runsToDoc } from "./runs-doc";

export interface RichLineProps extends Omit<LineKeys, "onUndo" | "onRedo" | "onLink"> {
  value: RichText;
  label: string;
  placeholder?: string;
  /** Lets `focusOn` find this line. */
  focusKey: string;
  describedBy?: string;
}

/** Undo can remove the line being edited; carry on in the one before it. */
function keepingPlace(change: () => void): void {
  const lines = [...document.querySelectorAll<HTMLElement>(".rl-edit-pane .rl-line-text")];
  const before = lines.slice(0, lines.findIndex((line) => line === document.activeElement));
  flushSync(change);
  if (document.activeElement === document.body) {
    before.findLast((line) => line.isConnected)?.focus();
  }
}

/**
 * One line of formatted text. It is plain text until it gets focus; only then
 * is an editor created, so a long resume costs no more than a short one.
 */
export const RichLine = memo(function RichLine(props: RichLineProps) {
  const { value, label, placeholder, focusKey, describedBy } = props;
  const [editing, setEditing] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const restRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const caretRef = useRef<Caret | { left: number; top: number }>("end");
  const latest = useRef(props);

  useLayoutEffect(() => {
    latest.current = props;
  });

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!editing || !host) return;
    const editor = createLineEditor({
      element: host,
      text: latest.current.value,
      label: latest.current.label,
      keys: () => ({
        ...latest.current,
        onUndo: () => keepingPlace(useWorkspaceStore.getState().undo),
        onRedo: () => keepingPlace(useWorkspaceStore.getState().redo),
        onLink: () => useActiveLine.setState({ linking: true }),
      }),
      onBlur: (event) => {
        if (!keepsLine(event.relatedTarget)) setEditing(false);
      },
    });
    editorRef.current = editor;
    useActiveLine.setState({ editor, linking: false });
    if (latest.current.describedBy) {
      editor.view.dom.setAttribute("aria-describedby", latest.current.describedBy);
    }

    const caret = caretRef.current;
    if (typeof caret === "object") {
      const hit = editor.view.posAtCoords(caret);
      if (hit) editor.commands.setTextSelection(hit.pos);
      else placeCaret(editor, "end");
    } else placeCaret(editor, caret);
    caretRef.current = "end";
    editor.view.focus();

    return () => {
      editorRef.current = null;
      if (useActiveLine.getState().editor === editor) {
        useActiveLine.setState({ editor: null, linking: false });
      }
      editor.destroy();
    };
  }, [editing]);

  // Undo, or a reset, changes the text from outside.
  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor || sameRichText(docToRuns(editor.getJSON()), value)) return;
    const at = editor.state.selection.head - 1;
    editor.commands.setContent(runsToDoc(value), { emitUpdate: false });
    placeCaret(editor, at);
  }, [value]);

  // A moved line keeps its editor but gets a new position in its name.
  useLayoutEffect(() => {
    editorRef.current?.view.dom.setAttribute("aria-label", label);
  }, [label]);

  useEffect(
    () =>
      registerFocus(focusKey, (at) => {
        const editor = editorRef.current;
        if (editor) {
          placeCaret(editor, at);
          editor.view.focus();
        } else {
          caretRef.current = at;
          restRef.current?.focus();
        }
      }),
    [focusKey],
  );

  if (editing) return <div ref={hostRef} className="rl-line" data-editing="" />;
  return (
    <div
      ref={restRef}
      className="rl-line rl-line-text"
      role="textbox"
      tabIndex={0}
      aria-label={label}
      aria-describedby={describedBy}
      aria-placeholder={placeholder}
      onPointerDown={(event) => {
        caretRef.current = { left: event.clientX, top: event.clientY };
      }}
      onFocus={() => flushSync(() => setEditing(true))}
    >
      {isBlank(value) ? (
        <span className="rl-line-placeholder">{placeholder || "\u200b"}</span>
      ) : (
        <RichTextView text={value} inert />
      )}
    </div>
  );
});
