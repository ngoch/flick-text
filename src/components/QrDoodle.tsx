import qrcode from "qrcode-generator";
import { useMemo } from "react";

/**
 * A QR code drawn like a marker doodle: rows are coloured in with wobbly marker strokes,
 * the three corner "eyes" are sketched squares, and a little Flick sticker sits in the middle.
 * Uses high error correction (Q) so the hand-drawn look still scans.
 */

const INK = "#141414";
const QUIET = 3; // blank border, in modules

function rng(seedText: string) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => Math.round(n * 1000) / 1000;

/** A rounded square with slightly wobbly corners. */
function sketchSquare(x: number, y: number, size: number, r: number, wob: () => number) {
  const j = () => (wob() - 0.5) * 0.12;
  const x0 = x + j(), y0 = y + j(), x1 = x + size + j(), y1 = y + size + j();
  return [
    `M${f(x0 + r)} ${f(y0)}`,
    `Q${f((x0 + x1) / 2)} ${f(y0 + j())} ${f(x1 - r)} ${f(y0 + j() * 0.5)}`,
    `Q${f(x1)} ${f(y0)} ${f(x1)} ${f(y0 + r)}`,
    `Q${f(x1 + j())} ${f((y0 + y1) / 2)} ${f(x1)} ${f(y1 - r)}`,
    `Q${f(x1)} ${f(y1)} ${f(x1 - r)} ${f(y1)}`,
    `Q${f((x0 + x1) / 2)} ${f(y1 + j())} ${f(x0 + r)} ${f(y1)}`,
    `Q${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - r)}`,
    `Q${f(x0 + j())} ${f((y0 + y1) / 2)} ${f(x0)} ${f(y0 + r)}`,
    `Q${f(x0)} ${f(y0)} ${f(x0 + r)} ${f(y0)}Z`,
  ].join(" ");
}

export function QrDoodle({ value, className }: { value: string; className?: string }) {
  const art = useMemo(() => {
    const qr = qrcode(0, "Q");
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const rand = rng(value);

    // corner eyes (7×7) are drawn separately
    const inEye = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

    // a cleared patch in the middle for the sticker (odd size, centred)
    const logo = n >= 25 ? (n >= 33 ? 7 : 5) : 0;
    const l0 = Math.floor((n - logo) / 2);
    const inLogo = (r: number, c: number) => logo > 0 && r >= l0 && r < l0 + logo && c >= l0 && c < l0 + logo;

    // horizontal marker strokes, one per run of dark modules
    const strokes: string[] = [];
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!qr.isDark(r, c) || inEye(r, c) || inLogo(r, c)) {
          c++;
          continue;
        }
        const start = c;
        while (c < n && qr.isDark(r, c) && !inEye(r, c) && !inLogo(r, c)) c++;
        const end = c - 1;
        const y = r + 0.5 + (rand() - 0.5) * 0.08;
        const x0 = start + 0.5 + (rand() - 0.5) * 0.06;
        const x1 = end + 0.5 + (rand() - 0.5) * 0.06;
        if (end === start) {
          strokes.push(`M${f(x0)} ${f(y)}h0.001`);
        } else {
          const bend = (rand() - 0.5) * 0.16;
          strokes.push(`M${f(x0)} ${f(y)}Q${f((x0 + x1) / 2)} ${f(y + bend)} ${f(x1)} ${f(y + (rand() - 0.5) * 0.06)}`);
        }
      }
    }

    const eyes = [
      [0, 0],
      [0, n - 7],
      [n - 7, 0],
    ].map(([r, c]) => ({
      ring: sketchSquare(c + 0.5, r + 0.5, 6, 1.4, rand),
      ring2: sketchSquare(c + 0.56, r + 0.44, 5.9, 1.5, rand),
      pupil: sketchSquare(c + 2, r + 2, 3, 0.9, rand),
      tilt: (rand() - 0.5) * 4,
      cx: c + 3.5,
      cy: r + 3.5,
    }));

    return { n, strokes: strokes.join(""), eyes, logo, l0 };
  }, [value]);

  const { n, strokes, eyes, logo, l0 } = art;
  const box = n + QUIET * 2;

  return (
    <svg
      viewBox={`${-QUIET} ${-QUIET} ${box} ${box}`}
      className={className}
      role="img"
      aria-label="QR code for this note's link"
      shapeRendering="geometricPrecision"
    >
      <rect x={-QUIET} y={-QUIET} width={box} height={box} fill="#fffaf0" />
      <path d={strokes} fill="none" stroke={INK} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />
      {eyes.map((e, i) => (
        <g key={i} transform={`rotate(${e.tilt.toFixed(2)} ${e.cx} ${e.cy})`}>
          <path d={e.ring} fill="none" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
          <path d={e.ring2} fill="none" stroke={INK} strokeWidth={0.35} strokeLinejoin="round" opacity={0.85} />
          <path d={e.pupil} fill={INK} />
        </g>
      ))}
      {logo > 0 && (
        <g transform={`translate(${l0} ${l0}) rotate(-6 ${logo / 2} ${logo / 2})`}>
          <rect x={0.55} y={0.75} width={logo - 1.1} height={logo - 1.1} rx={1.3} fill={INK} />
          <rect x={0.3} y={0.4} width={logo - 1.1} height={logo - 1.1} rx={1.3} fill="#ffd75e" stroke={INK} strokeWidth={0.35} />
          <text
            x={(logo - 0.5) / 2}
            y={(logo - 0.2) / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="var(--font-permanent-marker), cursive"
            fontSize={logo * 0.62}
            fill={INK}
          >
            F
          </text>
        </g>
      )}
    </svg>
  );
}
