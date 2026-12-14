import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#121a4a" }}>
        <svg width="140" height="140" viewBox="0 0 64 64">
          <rect x="5" y="7" width="57" height="55" rx="13" fill="#070b2b" />
          <rect x="2" y="2" width="56" height="56" rx="13" fill="#ffd75e" stroke="#141414" strokeWidth="4" />
          <path d="M12 10h38l-8 11H24v7h16v10H24v12H12z" fill="#141414" />
          <rect x="40" y="38" width="8" height="8" rx="2" fill="#141414" />
        </svg>
      </div>
    ),
    size,
  );
}
