import { LogoMark } from "@/components/brand/Logo";
import type { Layer } from "@/components/brand/layers";

const ROWS: Layer[] = ["santan", "corn", "pandan", "telang", "ubi", "selasih"];

/** The shape of the editor while the saved resume is read, so nothing jumps. */
export function StudioSkeleton() {
  return (
    <div className="rl-studio rl-skeleton" role="status" aria-label="Opening your resume" aria-busy>
      <div className="rl-studio-header" aria-hidden>
        <LogoMark />
        <span className="rl-bone" style={{ width: 150, height: 18, marginRight: "auto" }} />
        <span className="rl-bone" style={{ width: 96, height: 34 }} />
      </div>
      <div className="rl-studio-panes" aria-hidden>
        <div className="rl-outline-pane">
          {ROWS.map((layer, index) => (
            <div key={layer} className="rl-bone-row">
              <span className="rl-swatch" data-layer={layer} />
              <span className="rl-bone" style={{ width: `${68 - index * 6}%`, height: 14 }} />
            </div>
          ))}
        </div>
        <div className="rl-edit-pane">
          <div className="rl-section-body">
            <span className="rl-bone" style={{ width: "42%", height: 24 }} />
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="rl-bone-field">
                <span className="rl-bone" style={{ width: 90, height: 12 }} />
                <span className="rl-bone" style={{ width: "100%", height: 42 }} />
              </div>
            ))}
          </div>
        </div>
        <div className="rl-preview-pane">
          <div className="rl-bone-page">
            <span className="rl-bone" style={{ width: "46%", height: 22 }} />
            {[92, 78, 96, 60, 88, 94, 70, 84].map((width, index) => (
              <span key={index} className="rl-bone" style={{ width: `${width}%`, height: 9 }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
