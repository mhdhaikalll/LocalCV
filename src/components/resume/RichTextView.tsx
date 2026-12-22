import { Fragment } from "react";
import { isSafeHref, type RichText } from "@/lib/model";

/** Formatted text as real elements. Used in the resume and in the editor. */
export function RichTextView({
  text,
  linkColor,
  inert = false,
}: {
  text: RichText;
  linkColor?: string;
  /** Draw links without making them clickable, for text that opens an editor. */
  inert?: boolean;
}) {
  return text.map((run, i) => {
    let node: React.ReactNode = run.text;
    if (run.underline) node = <u>{node}</u>;
    if (run.italic) node = <em>{node}</em>;
    if (run.bold) node = <strong>{node}</strong>;
    if (run.href && isSafeHref(run.href)) {
      const style = { color: linkColor, textDecoration: run.underline ? undefined : "none" };
      node = inert ? (
        <span className="rl-inert-link">{node}</span>
      ) : (
        <a href={run.href} style={style}>
          {node}
        </a>
      );
    }
    return <Fragment key={i}>{node}</Fragment>;
  });
}
