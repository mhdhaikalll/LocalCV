import { IconFileText } from "@tabler/icons-react";

/** The ResumeLah mark: a document glyph on a brand tile. Decorative. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span
      className="rl-logo"
      aria-hidden
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.27) }}
    >
      <IconFileText size={Math.round(size * 0.6)} stroke={2} />
    </span>
  );
}
