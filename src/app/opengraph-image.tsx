import { ImageResponse } from "next/og";
import { SITE } from "@/lib/seo/site";

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#2a0f24";
const LAYERS = [
  ["Your name", "#fdf3f7", 128],
  ["Summary", "#f8cf52", 78],
  ["Skills", "#8ea6f6", 88],
  ["Experience", "#79c76f", 140],
  ["Projects", "#f79f66", 88],
  ["Education", "#b195ec", 108],
] as const;

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f789ae",
          color: INK,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            width: 640,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "0 40px 0 64px",
          }}
        >
          <div style={{ fontSize: 34, fontWeight: 700 }}>{SITE.name}</div>
          <div
            style={{
              marginTop: 28,
              fontSize: 78,
              fontWeight: 800,
              lineHeight: 1.02,
            }}
          >
            One resume, restacked for every job.
          </div>
          <div style={{ marginTop: 28, fontSize: 29, lineHeight: 1.4 }}>
            Free, no account, and saved only in your browser.
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          {LAYERS.map(([label, background, height]) => (
            <div
              key={label}
              style={{
                height,
                display: "flex",
                alignItems: "center",
                paddingLeft: 36,
                background,
                fontSize: label === "Your name" ? 50 : 36,
                fontWeight: 700,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
