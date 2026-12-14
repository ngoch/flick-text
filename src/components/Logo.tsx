/** Flick mark: a blocky "F" whose top arm is cut like a flick, plus the signature dot — drawn as a sticker. */
export const MARK_PATH = "M14 12h38l-8 11H26v7h16v10H26v12H14z";

export function LogoMark({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className} style={{ filter: "url(#hand)" }}>
      <rect x="3" y="5" width="58" height="56" rx="12" fill="#141414" />
      <rect x="2" y="2" width="56" height="56" rx="12" fill="#ffd75e" stroke="#141414" strokeWidth="3.5" />
      <path d={MARK_PATH} fill="#141414" transform="translate(-2 -2)" />
      <rect x="42" y="40" width="8" height="8" rx="2" fill="#141414" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={36} className="-rotate-6" />
      <span className="relative font-marker text-[28px] leading-none text-[var(--on-sky)]">
        Flick
        <svg
          viewBox="0 0 100 10"
          preserveAspectRatio="none"
          className="absolute -bottom-2 left-1 h-[8px] w-[92%]"
          aria-hidden
        >
          <path d="M2 7 C30 2 60 2 98 5" fill="none" stroke="var(--color-ember)" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </span>
    </span>
  );
}
