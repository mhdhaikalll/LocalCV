import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import type { Layer } from "@/components/brand/layers";

const LAYERS: Layer[] = ["rose", "santan", "pandan", "corn", "telang"];

/** A whole page that says what happened and what to do about it. */
export function MessagePage({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="rl-message">
      <main>
        <Link href="/" className="rl-brand" aria-label="ResumeLah home">
          <LogoMark size={36} />
          <span className="rl-wordmark">ResumeLah</span>
        </Link>
        <h1>{title}</h1>
        {children}
        <div className="rl-message-actions">{actions}</div>
      </main>
      <div className="rl-message-layers" aria-hidden>
        {LAYERS.map((layer) => (
          <span key={layer} data-layer={layer} />
        ))}
      </div>
    </div>
  );
}
