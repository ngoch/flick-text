import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#CEE49F" }}>
        <svg width="180" height="180" viewBox="0 0 64 64">
          <path d="M14 12h38l-8 11H26v7h16v10H26v12H14z" fill="#0B0B0B" />
          <rect x="44" y="42" width="8" height="8" fill="#0B0B0B" />
        </svg>
      </div>
    ),
    size,
  );
}
