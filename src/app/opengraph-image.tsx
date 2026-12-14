import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Flick — drop text, share a link";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const font = await readFile(join(process.cwd(), "assets/InterTight-ExtraBold.woff"));
  const lime = "#CEE49F";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 48,
          color: lime,
          fontFamily: "Inter Tight",
          background: "radial-gradient(130% 80% at 50% -15%, #5a1f08 0%, #2a0f06 40%, #0b0b0b 75%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32 }}>
          <svg width="40" height="40" viewBox="0 0 64 64">
            <rect width="64" height="64" fill={lime} />
            <path d="M14 12h38l-8 11H26v7h16v10H26v12H14z" fill="#0B0B0B" />
            <rect x="44" y="42" width="8" height="8" fill="#0B0B0B" />
          </svg>
          FLICK
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 190, lineHeight: 0.84, letterSpacing: -8 }}>
          <span>DROP TEXT.</span>
          <span>SHARE LINK.</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, opacity: 0.8 }}>
          <span>ENCRYPTED IN YOUR BROWSER</span>
          <span>EDIT TOGETHER, LIVE</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Inter Tight", data: font, style: "normal", weight: 800 }] },
  );
}
