import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Flick — drop text, share a link";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STARS = [
  [60, 60, 4], [180, 130, 3], [320, 40, 5], [1080, 70, 4], [1140, 190, 3], [980, 30, 3],
  [90, 300, 3], [1120, 360, 4], [40, 470, 3], [1160, 520, 3], [250, 560, 2], [960, 580, 3],
];

export default async function OgImage() {
  const marker = await readFile(join(process.cwd(), "assets/PermanentMarker.woff"));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          background: "linear-gradient(180deg, #070b2b 0%, #121a4a 60%, #24306a 100%)",
          fontFamily: "Marker",
        }}
      >
        {STARS.map(([x, y, s], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: s * 2, height: s * 2, borderRadius: 99, background: "#fff6d6" }} />
        ))}
        <div style={{ position: "absolute", left: 76, top: 112, display: "flex" }}>
          <svg width="90" height="90" viewBox="0 0 64 64">
            <path d="M40 6 C22 8 10 22 12 38 C14 52 30 60 44 56 C52 54 57 49 60 44 C48 48 34 42 30 30 C27 20 32 10 40 6Z" fill="#fff6d6" stroke="#141414" strokeWidth="3" />
          </svg>
        </div>
        {/* paper */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 860,
            height: 430,
            padding: "48px 64px",
            background: "#fffaf0",
            border: "6px solid #141414",
            borderRadius: 32,
            boxShadow: "12px 14px 0 #141414",
            transform: "rotate(-2deg)",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", top: -22, left: 70, width: 150, height: 42, background: "rgba(255,215,94,0.85)", transform: "rotate(-6deg)" }} />
          <div style={{ position: "absolute", top: -18, right: 80, width: 120, height: 40, background: "rgba(159,211,245,0.85)", transform: "rotate(5deg)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 44, color: "#141414" }}>
            <svg width="62" height="62" viewBox="0 0 64 64">
              <rect x="5" y="7" width="57" height="55" rx="13" fill="#141414" />
              <rect x="2" y="2" width="56" height="56" rx="13" fill="#ffd75e" stroke="#141414" strokeWidth="4" />
              <path d="M12 10h38l-8 11H24v7h16v10H24v12H12z" fill="#141414" />
              <rect x="40" y="38" width="8" height="8" rx="2" fill="#141414" />
            </svg>
            Flick
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 34, fontSize: 92, lineHeight: 1.02, color: "#141414" }}>
            <span>Drop text.</span>
            <span style={{ color: "#f08a3c" }}>Share the link.</span>
          </div>
          <div style={{ marginTop: 26, fontSize: 30, color: "#6b6b6b" }}>Edit together, live · built for people and AI agents</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 54, background: "#6d7092", borderTop: "5px solid #141414" }} />
      </div>
    ),
    { ...size, fonts: [{ name: "Marker", data: marker, style: "normal", weight: 400 }] },
  );
}
