import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const LAYERS = [
  ["#f789ae", 0],
  ["#fdf3f7", 0],
  ["#79c76f", 22],
  ["#f8cf52", 0],
] as const;

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#2a0f24",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingLeft: 34,
        }}
      >
        {LAYERS.map(([background, marginLeft]) => (
          <div key={background} style={{ width: 96, height: 27, marginLeft, background }} />
        ))}
      </div>
    ),
    { ...size },
  );
}
