/** Flick mark: a blocky "F" whose top arm is cut like a flick, plus the signature dot. */
export function LogoMark({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" fill="#CEE49F" />
      <path d="M14 12h38l-8 11H26v7h16v10H26v12H14z" fill="#0B0B0B" />
      <rect x="44" y="42" width="8" height="8" fill="#0B0B0B" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={18} />
      <span className="text-[15px] leading-none font-extrabold tracking-[-0.01em] uppercase">Flick</span>
    </span>
  );
}
