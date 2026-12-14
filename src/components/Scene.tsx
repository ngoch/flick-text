/* Hand-drawn night/day backdrop. All drawings are original, made for Flick. */

const INK = "#141414";

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r = rng(7);
const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: r() * 100,
  y: r() * 62,
  s: r() < 0.18 ? 10 + r() * 6 : 2 + r() * 2.5,
  sparkle: false as boolean,
  d: 2 + r() * 4,
  delay: r() * 4,
  i,
})).map((s) => ({ ...s, sparkle: s.s > 8 }));

const FIREFLIES = Array.from({ length: 14 }, () => ({
  x: 4 + r() * 92,
  y: 45 + r() * 45,
  d: 7 + r() * 8,
  delay: -r() * 10,
}));

/** SVG filter that makes clean shapes wobble like a marker drawing. */
export function HandFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <filter id="hand" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="hand-strong" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}

function Sparkle({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z" fill="#fff6d6" />
    </svg>
  );
}

function Moon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden style={{ filter: "url(#hand)" }}>
      <path
        d="M40 6 C22 8 10 22 12 38 C14 52 30 60 44 56 C52 54 57 49 60 44 C48 48 34 42 30 30 C27 20 32 10 40 6Z"
        fill="#fff6d6"
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="28" cy="40" r="3" fill="#e9dcae" />
      <circle cx="38" cy="48" r="2" fill="#e9dcae" />
    </svg>
  );
}

function Sun() {
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden style={{ filter: "url(#hand)" }}>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={38 + Math.cos(a) * 24}
            y1={38 + Math.sin(a) * 24}
            x2={38 + Math.cos(a) * 34}
            y2={38 + Math.sin(a) * 34}
            stroke={INK}
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx="38" cy="38" r="18" fill="#ffd75e" stroke={INK} strokeWidth="3" />
      <path d="M31 40 q7 6 14 0" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="32" cy="34" r="2" fill={INK} />
      <circle cx="44" cy="34" r="2" fill={INK} />
    </svg>
  );
}

function Cloud({ w = 150 }: { w?: number }) {
  return (
    <svg width={w} height={w * 0.5} viewBox="0 0 150 75" aria-hidden style={{ filter: "url(#hand)" }}>
      <path
        d="M20 62 C4 62 4 42 20 40 C18 24 40 18 50 30 C56 10 88 8 94 28 C108 18 130 26 126 44 C144 46 142 64 126 62 Z"
        fill="#fffaf0"
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LampPost({ night }: { night: boolean }) {
  return (
    <div className="pointer-events-none absolute bottom-[54px] left-[3vw] hidden lg:block" aria-hidden>
      {night && (
        <div
          className="absolute -top-10 left-1/2 h-[340px] w-[340px] -translate-x-1/2 rounded-full"
          style={{ background: "radial-gradient(circle at 50% 18%, rgba(255,215,94,0.45), rgba(255,215,94,0.08) 45%, transparent 65%)" }}
        />
      )}
      <svg width="96" height="300" viewBox="0 0 96 300" style={{ filter: "url(#hand)" }} className="relative">
        <path d="M18 30 L78 30 L70 12 L26 12 Z" fill="#2f6fb5" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <rect x="28" y="30" width="40" height="38" rx="4" fill={night ? "#ffe9a3" : "#fff6d6"} stroke={INK} strokeWidth="3.5" />
        <line x1="48" y1="30" x2="48" y2="68" stroke={INK} strokeWidth="2.5" />
        <path d="M30 68 L66 68 L60 80 L36 80 Z" fill="#2f6fb5" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <rect x="43" y="80" width="10" height="200" fill="#3b3f63" stroke={INK} strokeWidth="3.5" />
        <path d="M30 298 L66 298 L60 278 L36 278 Z" fill="#3b3f63" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="48" cy="8" r="4" fill="#2f6fb5" stroke={INK} strokeWidth="3" />
      </svg>
    </div>
  );
}

function SignPost() {
  return (
    <div className="pointer-events-none absolute right-[4vw] bottom-[50px] hidden lg:block" aria-hidden>
      <svg width="150" height="190" viewBox="0 0 150 190" style={{ filter: "url(#hand)" }}>
        <rect x="68" y="40" width="12" height="148" fill="#9a5b34" stroke={INK} strokeWidth="3.5" />
        <path d="M10 22 L118 22 L140 44 L118 66 L10 66 Z" fill="#d98a4e" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <text x="22" y="52" fontFamily="var(--font-permanent-marker)" fontSize="22" fill={INK}>
          flick it!
        </text>
        <path d="M20 30 L40 30" stroke="#f3c08f" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function Bush({ w = 170, flip = false }: { w?: number; flip?: boolean }) {
  return (
    <svg
      width={w}
      height={w * 0.5}
      viewBox="0 0 170 85"
      aria-hidden
      style={{ filter: "url(#hand)", transform: flip ? "scaleX(-1)" : undefined }}
    >
      <path
        d="M6 82 C0 60 14 46 30 52 C30 30 58 24 68 42 C76 20 110 18 116 42 C130 30 156 38 152 58 C168 62 168 82 150 82 Z"
        fill="#2f8a57"
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M40 66 q10 -8 20 0" fill="none" stroke="#1f6b41" strokeWidth="3" strokeLinecap="round" />
      <path d="M96 58 q10 -8 20 0" fill="none" stroke="#1f6b41" strokeWidth="3" strokeLinecap="round" />
      {[
        [36, 58],
        [58, 46],
        [90, 40],
        [120, 54],
        [138, 66],
        [74, 64],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4.5" fill="#ffd75e" stroke={INK} strokeWidth="2" />
      ))}
    </svg>
  );
}

export function Backdrop({ night }: { night: boolean }) {
  return (
    <div className="sky pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* stars */}
      <div className={`absolute inset-0 transition-opacity duration-700 ${night ? "opacity-100" : "opacity-0"}`}>
        {STARS.map((s) => (
          <span
            key={s.i}
            className="twinkle absolute"
            style={
              {
                left: `${s.x}%`,
                top: `${s.y}%`,
                "--d": `${s.d}s`,
                "--delay": `${s.delay}s`,
              } as React.CSSProperties
            }
          >
            {s.sparkle ? (
              <Sparkle size={s.s} />
            ) : (
              <span className="block rounded-full bg-cream" style={{ width: s.s, height: s.s }} />
            )}
          </span>
        ))}
      </div>

      {/* clouds (day) */}
      <div className={`absolute inset-0 transition-opacity duration-700 ${night ? "opacity-0" : "opacity-100"}`}>
        <div className="cloud absolute top-[10%] left-0" style={{ "--d": "90s", "--delay": "-20s" } as React.CSSProperties}>
          <Cloud w={170} />
        </div>
        <div className="cloud absolute top-[26%] left-0" style={{ "--d": "120s", "--delay": "-80s" } as React.CSSProperties}>
          <Cloud w={120} />
        </div>
        <div className="cloud absolute top-[5%] left-0" style={{ "--d": "150s", "--delay": "-40s" } as React.CSSProperties}>
          <Cloud w={90} />
        </div>
      </div>

      {/* moon / sun */}
      <div className="bob absolute top-[86px] left-[6vw] hidden md:block" style={{ "--r": "-8deg" } as React.CSSProperties}>
        {night ? <Moon /> : <Sun />}
      </div>

      {/* fireflies */}
      {night &&
        FIREFLIES.map((f, i) => (
          <span
            key={i}
            className="firefly absolute block h-[6px] w-[6px] rounded-full bg-sun"
            style={
              {
                left: `${f.x}%`,
                top: `${f.y}%`,
                boxShadow: "0 0 10px 4px rgba(255,215,94,0.55)",
                "--d": `${f.d}s`,
                "--delay": `${f.delay}s`,
              } as React.CSSProperties
            }
          />
        ))}

      <LampPost night={night} />
      <SignPost />

      {/* ground */}
      <div
        className="absolute inset-x-0 bottom-0 h-[64px] border-t-[3.5px] border-ink md:h-[58px]"
        style={{ background: "var(--ground)", filter: "url(#hand-strong)" }}
      >
        <div className="absolute inset-x-0 top-[10px] h-[3px] opacity-60" style={{ background: "var(--ground-edge)" }} />
      </div>
      <div className="absolute bottom-[34px] -left-6 hidden md:block">
        <Bush w={190} />
      </div>
      <div className="absolute -right-8 bottom-[30px] hidden md:block">
        <Bush w={210} flip />
      </div>
    </div>
  );
}
