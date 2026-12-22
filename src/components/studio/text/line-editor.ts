import { Editor, Extension } from "@tiptap/core";
import { Bold } from "@tiptap/extension-bold";
import { Document } from "@tiptap/extension-document";
import { Italic } from "@tiptap/extension-italic";
import { Link } from "@tiptap/extension-link";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import { Underline } from "@tiptap/extension-underline";
import { isSafeHref, type RichText } from "@/lib/model";
import type { Caret } from "../studio-ui";
import { docToRuns, runsToDoc } from "./runs-doc";

/** What a line does with the keys that leave or restructure it. */
export interface LineKeys {
  onChange: (text: RichText) => void;
  onEnter?: (before: RichText, after: RichText) => void;
  onBackspaceEmpty?: () => void;
  /** Returns whether the key was used. */
  onIndent?: (direction: 1 | -1) => boolean;
  onMove?: (direction: 1 | -1, caret: number) => void;
  /** Arrow past the first or last row. Returns whether focus moved. */
  onLeave?: (direction: 1 | -1) => boolean;
  onPasteLines?: (before: RichText, text: string, after: RichText) => boolean;
  onEscape?: () => void;
  onLink?: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const EXTENSIONS = [
  // Exactly one paragraph: a line cannot contain a line break.
  Document.extend({ content: "paragraph" }),
  Paragraph,
  Text,
  Bold,
  Italic,
  Underline,
  Link.configure({
    openOnClick: false,
    autolink: false,
    linkOnPaste: false,
    isAllowedUri: (url) => isSafeHref(url ?? ""),
  }),
];

export function caretOf(editor: Editor): number {
  return editor.state.selection.head - 1;
}

export function placeCaret(editor: Editor, at: Caret): void {
  const end = editor.state.doc.content.size - 1;
  const position = at === "start" ? 1 : at === "end" ? end : Math.min(end, Math.max(1, at + 1));
  editor.commands.setTextSelection(position);
}

/** The text on each side of the selection, which itself is dropped. */
function around(editor: Editor): [RichText, RichText] {
  const { doc, selection } = editor.state;
  const { from, to } = selection;
  const cut = (start: number, end: number) => docToRuns(doc.cut(start, end).toJSON());
  return [cut(1, from), cut(to, doc.content.size - 1)];
}

/**
 * An editor for one line. TipTap is mounted directly rather than through its
 * React wrapper so it exists, focused, before the tap that asked for it ends.
 */
export function createLineEditor(options: {
  element: HTMLElement;
  text: RichText;
  label: string;
  /** Read at the time of each key, so handlers are never stale. */
  keys: () => LineKeys;
  onBlur: (event: FocusEvent) => void;
}): Editor {
  const { keys } = options;
  const shortcuts = Extension.create({
    name: "lineKeys",
    // Ahead of the built-in keys, or Enter would never get here.
    priority: 1000,
    addKeyboardShortcuts: () => ({
      Enter: ({ editor }) => {
        keys().onEnter?.(...around(editor));
        return true;
      },
      "Shift-Enter": () => true,
      Backspace: ({ editor }) => {
        const remove = keys().onBackspaceEmpty;
        if (!remove || !editor.isEmpty) return false;
        remove();
        return true;
      },
      Tab: () => keys().onIndent?.(1) ?? false,
      "Shift-Tab": () => keys().onIndent?.(-1) ?? false,
      "Alt-ArrowUp": ({ editor }) => {
        keys().onMove?.(-1, caretOf(editor));
        return true;
      },
      "Alt-ArrowDown": ({ editor }) => {
        keys().onMove?.(1, caretOf(editor));
        return true;
      },
      ArrowUp: ({ editor }) =>
        editor.view.endOfTextblock("up") && (keys().onLeave?.(-1) ?? false),
      ArrowDown: ({ editor }) =>
        editor.view.endOfTextblock("down") && (keys().onLeave?.(1) ?? false),
      Escape: () => {
        keys().onEscape?.();
        return true;
      },
      "Mod-k": () => {
        keys().onLink?.();
        return true;
      },
      // One history for the whole resume, not one per line.
      "Mod-z": () => {
        keys().onUndo();
        return true;
      },
      "Mod-Shift-z": () => {
        keys().onRedo();
        return true;
      },
      "Mod-y": () => {
        keys().onRedo();
        return true;
      },
    }),
  });

  const editor: Editor = new Editor({
    element: options.element,
    content: runsToDoc(options.text),
    extensions: [...EXTENSIONS, shortcuts],
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": options.label,
        "aria-multiline": "false",
        class: "rl-line-text",
      },
      handlePaste: (_view, event) => {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (!/[\r\n]/.test(text.trim())) return false;
        const [before, after] = around(editor);
        if (keys().onPasteLines?.(before, text, after)) return true;
        // A title or summary is one line, so the breaks become spaces.
        editor.commands.insertContent({ type: "text", text: text.trim().replace(/\s+/g, " ") });
        return true;
      },
    },
    onUpdate: ({ editor: changed }) => keys().onChange(docToRuns(changed.getJSON())),
    onBlur: ({ event }) => options.onBlur(event),
  });

  return editor;
}
