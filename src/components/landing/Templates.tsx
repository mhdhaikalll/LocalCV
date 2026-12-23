"use client";

import { useMemo, useState } from "react";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import type { DisciplineId } from "@/lib/model";
import { TEMPLATE_LIST, TEMPLATE_SPECS } from "@/lib/render";
import type { TemplateId } from "@/lib/schema/settings";
import { examplePage, PALETTES } from "./example-page";
import { ResumeFrame } from "./ResumeFrame";

export function Templates({ field }: { field: DisciplineId }) {
  const [template, setTemplate] = useState<TemplateId>("modern");
  const [palette, setPalette] = useState(0);
  const page = useMemo(() => examplePage(field, template, palette), [field, template, palette]);
  const spec = TEMPLATE_SPECS[template];

  return (
    <section id="templates" className="lp-band lp-templates" data-layer="telang">
      <div className="lp-wrap">
        <div className="lp-templates-copy">
          <h2>
            <span>Twelve templates.</span> <span>None of them locked.</span>
          </h2>
          <p>
            Change the font, colours and spacing for everything, for one section, or for a single
            line. This is a real page: what you see is what prints.
          </p>
          <ul className="lp-template-list" aria-label="Templates">
            {TEMPLATE_LIST.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={template === item.id}
                  onClick={() => setTemplate(item.id)}
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="lp-page">
          <div className="lp-page-sheet" key={template}>
            <ResumeFrame
              page={page}
              ariaLabel={`${DISCIPLINE_PACKS[field].label} example in the ${spec.name} template`}
            />
          </div>
          <div className="lp-page-notes">
            <p aria-live="polite">
              <strong>{spec.name}.</strong> {spec.description}{" "}
              {spec.side
                ? "Two columns: some older application systems read these out of order."
                : "One column, the safest for software to read."}
            </p>
            <div className="lp-palettes" role="group" aria-label="Colour">
              {PALETTES.map(({ name, primary }, index) => (
                <button
                  key={name}
                  type="button"
                  aria-label={`${name} colour`}
                  aria-pressed={palette === index}
                  onClick={() => setPalette(index)}
                >
                  <span style={{ background: primary }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
