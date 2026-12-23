"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import type { Layer } from "@/components/brand/layers";

/**
 * From the bottom up, the order the work goes in. Where a step has its own band
 * further down the page, it has that band's colour here.
 */
const STEPS: readonly { layer: Layer; title: string; text: string }[] = [
  { layer: "gula", title: "What you have", text: "A PDF, a Word file or a blank page." },
  { layer: "rose", title: "Your field", text: "Sections fall into its usual order." },
  { layer: "pandan", title: "The job post", text: "What it asks for that you leave out." },
  { layer: "corn", title: "Your points", text: "Weak lines pointed out, with advice." },
  { layer: "telang", title: "The look", text: "Twelve templates, yours to change." },
  { layer: "ubi", title: "The file", text: "Save as PDF or Word. No watermark." },
];

/**
 * A block of kek lapis that is laid layer on layer as the page scrolls. The
 * finished cake is what is drawn; styles/landing.css only delays it, so without
 * scripts, scroll timelines or motion it is simply there.
 */
export function KekLapis() {
  const cake = useRef<HTMLOListElement>(null);

  // A browser that cannot tie the layers to the scroll lays them once instead.
  useEffect(() => {
    const el = cake.current;
    if (!el || CSS.supports("animation-timeline: view()")) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.lay = "";
        seen.disconnect();
      },
      { threshold: 0.15 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  return (
    <section id="how" className="lp-kek" aria-labelledby="kek-title">
      <div className="lp-kek-stage">
        <div className="lp-kek-copy">
          <h2 id="kek-title">Built like kek lapis.</h2>
          <p>
            Each layer of the cake is baked on top of the last. Your resume goes together the same
            way, and you can stop at any layer.
          </p>
        </div>
        <ol ref={cake} className="lp-kek-cake">
          {STEPS.map(({ layer, title, text }, index) => (
            <li key={title} data-layer={layer} style={{ "--i": index } as CSSProperties}>
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
