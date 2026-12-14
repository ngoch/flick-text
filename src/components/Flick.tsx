"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { SECRET_RE } from "@/lib/crypto";
import { NoteEngine, mapCursor, type Status } from "@/lib/engine";
import { Logo } from "./Logo";
import { QrDoodle } from "./QrDoodle";
import { Backdrop, HandFilter } from "./Scene";

const STATUS_LABEL: Record<Status, string> = {
  empty: "new note",
  loading: "unlocking…",
  saving: "saving…",
  saved: "saved",
  offline: "offline, retrying",
  toolarge: "too long to save",
  gone: "gone",
};

type Theme = "night" | "day";
const THEME_KEY = "flick-theme";
const themeListeners = new Set<() => void>();
function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "day" ? "day" : "night";
  } catch {
    return "night";
  }
}
function writeTheme(t: Theme) {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {}
  themeListeners.forEach((l) => l());
}
function useTheme() {
  return useSyncExternalStore(
    (l) => {
      themeListeners.add(l);
      return () => themeListeners.delete(l);
    },
    readTheme,
    () => "night" as Theme,
  );
}

function PlaneIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M2 11 L22 3 L15 21 L11 13 Z" fill="#fffaf0" stroke="#141414" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11 13 L22 3" stroke="#141414" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function SwapIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="#141414" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9 C5 5 9 3 13 4 C16 5 18 7 19 9" />
      <path d="M19 4 L19 9 L14 9" />
      <path d="M20 15 C19 19 15 21 11 20 C8 19 6 17 5 15" />
      <path d="M5 20 L5 15 L10 15" />
    </svg>
  );
}
function EraserIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="#141414" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M14 4 L21 11 L12 20 L6 20 L3 17 Z" fill="#f7a8b8" />
      <path d="M9 9 L16 16" />
      <path d="M12 20 L21 20" />
    </svg>
  );
}

function QrIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="#141414" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 4 C3.4 3.6 3.7 3.3 4.2 3.4 L9.6 3.6 C10 3.6 10.2 3.9 10.2 4.3 L10 9.7 C10 10.1 9.7 10.3 9.3 10.3 L4 10.1 C3.6 10.1 3.4 9.8 3.4 9.4 Z" fill="#fffaf0" />
      <path d="M13.9 3.6 L19.6 3.4 C20.1 3.4 20.4 3.7 20.4 4.1 L20.5 9.5 C20.5 9.9 20.2 10.2 19.8 10.2 L14.3 10.3 C13.9 10.3 13.6 10 13.6 9.6 L13.5 4.2 C13.5 3.8 13.6 3.6 13.9 3.6 Z" fill="#fffaf0" />
      <path d="M3.6 14.2 L9.4 13.8 C9.8 13.8 10.1 14.1 10.1 14.5 L10.3 19.8 C10.3 20.2 10 20.5 9.6 20.5 L4.2 20.6 C3.8 20.6 3.5 20.3 3.5 19.9 Z" fill="#fffaf0" />
      <rect x="5.6" y="5.6" width="2.6" height="2.6" rx="0.6" fill="#141414" stroke="none" />
      <rect x="15.7" y="5.5" width="2.6" height="2.6" rx="0.6" fill="#141414" stroke="none" />
      <rect x="5.7" y="15.8" width="2.6" height="2.6" rx="0.6" fill="#141414" stroke="none" />
      <path d="M14 14 L15.5 14 M18.5 14 L20 14.2 M14.2 17 L17 17.2 M19.6 17.4 L19.8 20 M14 20.2 L16.4 20" />
    </svg>
  );
}

function QrCard({ link, onClose }: { link: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="QR code for this note"
    >
      <div
        className="pop-in relative w-full max-w-[min(420px,calc(100dvh-140px))] min-w-[240px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-0 translate-x-[6px] translate-y-[7px] rounded-[22px] bg-ink" style={{ filter: "url(#hand)" }} aria-hidden />
        <div className="absolute inset-0 rounded-[22px] border-[3.5px] border-ink bg-paper" style={{ filter: "url(#hand)" }} aria-hidden />
        <span aria-hidden className="absolute -top-3 left-1/2 z-20 h-7 w-24 -translate-x-1/2 -rotate-3 rounded-[3px] bg-sun/75 shadow-sm" />
        <div className="relative flex flex-col items-center px-5 pt-7 pb-5 md:px-7 md:pt-8 md:pb-6">
          <QrDoodle value={link} className="block aspect-square w-full rounded-[10px]" />
          <p className="mt-3 text-center font-hand text-[15px] font-semibold text-ink/75 md:text-[17px]">
            Scan to open this note
          </p>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          title="Close"
          className="absolute -top-4 -right-3 z-30 grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink bg-cream shadow-[3px_3px_0_#141414] transition-transform hover:rotate-12 active:translate-y-[2px] active:shadow-[1px_1px_0_#141414]"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="#141414" strokeWidth="2.6" strokeLinecap="round">
            <path d="M3 3.4 C6 6.2 9.6 9.8 13 12.8" />
            <path d="M12.8 3 C9.8 6 6.4 9.6 3.2 13" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function HandButton({
  label,
  icon,
  onClick,
  tone = "cream",
  disabled,
  className = "",
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  tone?: "sun" | "cream" | "ember";
  disabled?: boolean;
  className?: string;
}) {
  const bg = tone === "sun" ? "bg-sun" : tone === "ember" ? "bg-ember" : "bg-cream";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "group relative flex h-12 min-w-0 flex-1 basis-0 items-center justify-center gap-1.5 rounded-[16px] border-[3px] border-ink px-2 md:h-[50px] md:flex-none md:basis-auto md:gap-2 md:px-5",
        "font-hand text-[14px] font-bold whitespace-nowrap text-ink md:text-[18px]",
        "shadow-[4px_4px_0_#141414] transition-[transform,box-shadow] duration-150",
        "hover:-translate-y-[2px] hover:-rotate-[1.5deg] hover:shadow-[5px_6px_0_#141414]",
        "active:translate-x-[3px] active:translate-y-[3px] active:rotate-0 active:shadow-[1px_1px_0_#141414]",
        "disabled:pointer-events-none disabled:opacity-55 disabled:shadow-[2px_2px_0_#141414]",
        bg,
        className,
      ].join(" ")}
    >
      <span className="shrink-0 scale-90 transition-transform duration-200 group-hover:rotate-12 md:scale-100">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

export default function Flick() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [here, setHere] = useState(1);
  const [secret, setSecret] = useState<string | null>(null);
  const [armed, setArmed] = useState<null | "clear" | "newlink">(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const closeQr = useCallback(() => setQrOpen(false), []);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const engineRef = useRef<NoteEngine | null>(null);
  const shownText = useRef("");
  const pendingSel = useRef<[number, number] | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const armTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const theme = useTheme();
  const isTouch = useSyncExternalStore(
    () => () => {},
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
  const night = theme === "night";
  const [planes, setPlanes] = useState<number[]>([]);

  const flash = useCallback((msg: string) => {
    clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Text pushed by the engine (someone else's edits, merges, clear).
  const applyFromEngine = useCallback((next: string) => {
    if (next === shownText.current) return;
    const el = taRef.current;
    if (el && document.activeElement === el) {
      const before = shownText.current;
      pendingSel.current = [mapCursor(before, next, el.selectionStart), mapCursor(before, next, el.selectionEnd)];
    }
    shownText.current = next;
    setText(next);
  }, []);

  useLayoutEffect(() => {
    const sel = pendingSel.current;
    if (sel && taRef.current) {
      taRef.current.setSelectionRange(sel[0], sel[1]);
      pendingSel.current = null;
    }
  }, [text]);

  useEffect(() => {
    const engine = new NoteEngine({
      text: applyFromEngine,
      status: setStatus,
      here: setHere,
      link: (s) => {
        setSecret(s);
        history.replaceState(null, "", s ? `/#${s}` : "/");
      },
    });
    engineRef.current = engine;
    const hash = location.hash.slice(1);
    if (hash && SECRET_RE.test(hash)) void engine.open(hash);
    else if (hash) {
      engine.markGone();
    } else {
      engine.startEmpty();
      taRef.current?.focus();
    }
    const onHash = () => location.reload();
    const onVis = () => !document.hidden && engine.onVisible();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      engine.dispose();
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [applyFromEngine]);

  const onType = (value: string) => {
    pendingSel.current = null;
    shownText.current = value;
    setText(value);
    engineRef.current?.input(value);
  };

  const link = secret && typeof window !== "undefined" ? `${location.origin}/#${secret}` : "";

  const launchPlane = () => {
    const id = Date.now();
    setPlanes((p) => [...p, id]);
    setTimeout(() => setPlanes((p) => p.filter((x) => x !== id)), 1700);
  };

  const copyLink = async () => {
    const engine = engineRef.current;
    if (!engine || busy) return;
    setBusy(true);
    const ok = await engine.ensureSaved();
    setBusy(false);
    if (!ok) {
      flash("Couldn't save yet. Check your connection.");
      return;
    }
    const url = `${location.origin}${location.pathname}${location.hash}`;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    try {
      if (touch && navigator.share) {
        launchPlane();
        await navigator.share({ title: "Flick note", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      launchPlane();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      flash("Link copied. Anyone with it can read and edit.");
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      flash("Copy the link from the address bar.");
    }
  };

  const arm = (what: "clear" | "newlink") => {
    clearTimeout(armTimer.current);
    setArmed(what);
    armTimer.current = setTimeout(() => setArmed(null), 3000);
  };

  const onClear = () => {
    if (armed !== "clear") return arm("clear");
    setArmed(null);
    engineRef.current?.clear();
    taRef.current?.focus();
    flash("Cleared for everyone.");
  };

  const onNewLink = async () => {
    if (armed !== "newlink") return arm("newlink");
    setArmed(null);
    const engine = engineRef.current;
    if (!engine || busy) return;
    setBusy(true);
    const ok = await engine.newLink();
    setBusy(false);
    flash(ok ? "New link ready. The old link no longer works." : "Couldn't make a new link. Try again.");
  };

  const startFresh = () => {
    history.replaceState(null, "", "/");
    engineRef.current?.startEmpty();
    setTimeout(() => taRef.current?.focus(), 0);
  };


  const gone = status === "gone";
  const loading = status === "loading";
  const empty = text.length === 0;
  const dot =
    status === "saved"
      ? "bg-leaf"
      : status === "offline" || status === "toolarge"
        ? "bg-ember"
        : "bg-sun";

  const actions = (
    <>
      <HandButton
        tone="sun"
        icon={<PlaneIcon />}
        label={copied ? "Copied!" : busy ? "One sec…" : isTouch ? "Share" : "Copy link"}
        onClick={copyLink}
        disabled={gone || loading}
      />
      <HandButton
        tone={armed === "newlink" ? "ember" : "cream"}
        icon={<SwapIcon />}
        label={armed === "newlink" ? "Sure?" : "New link"}
        onClick={onNewLink}
        disabled={gone || loading || !secret || busy}
      />
      <HandButton
        tone={armed === "clear" ? "ember" : "cream"}
        icon={<EraserIcon />}
        label={armed === "clear" ? "Sure?" : "Clear"}
        onClick={onClear}
        disabled={gone || loading || empty}
      />
    </>
  );

  return (
    <div data-theme={theme} className="grain relative flex h-dvh flex-col overflow-hidden">
      <HandFilter />
      <Backdrop night={night} />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-3 pt-4 sm:px-4 md:px-8 md:pt-6">
        <a href="/" target="_blank" rel="noopener" title="Open a new blank note" aria-label="Flick, open a new blank note">
          <Logo />
        </a>
        <div className="flex items-center gap-2 font-hand text-[14px] font-semibold max-[370px]:gap-1.5 max-[370px]:text-[13px] text-[var(--on-sky)] sm:gap-3 sm:text-[15px] md:gap-5 md:text-[18px]">
          <span className="flex items-center gap-1.5 whitespace-nowrap sm:gap-2" aria-live="polite">
            <span className={`inline-block h-[10px] w-[10px] rounded-full border-2 border-ink ${dot} ${status === "saving" ? "blink" : ""}`} />
            {STATUS_LABEL[status]}
          </span>
          {secret && !gone && (
            <span className="hidden sm:inline" title="People with this note open">
              · {here} here
            </span>
          )}
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            disabled={!secret || gone || loading}
            aria-label="Show QR code"
            title="QR code"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] border-ink bg-cream shadow-[3px_3px_0_#141414] transition-transform hover:-rotate-12 max-[370px]:h-9 max-[370px]:w-9 active:translate-y-[2px] active:shadow-[1px_1px_0_#141414] disabled:pointer-events-none disabled:opacity-55"
          >
            <QrIcon />
          </button>
          <button
            type="button"
            onClick={() => writeTheme(night ? "day" : "night")}
            aria-label={night ? "Switch to day" : "Switch to night"}
            title={night ? "Day mode" : "Night mode"}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] border-ink bg-cream shadow-[3px_3px_0_#141414] transition-transform hover:-rotate-12 max-[370px]:h-9 max-[370px]:w-9 active:translate-y-[2px] active:shadow-[1px_1px_0_#141414]"
          >
            {night ? (
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                <path d="M15 3 C9 4 5 9 6 14 C7 19 13 22 18 20 C20 19 21 18 22 16 C17 17 12 14 11 10 C10 7 12 4 15 3Z" fill="#ffd75e" stroke="#141414" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
                {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                  <line key={a} x1="12" y1="1.5" x2="12" y2="4.5" stroke="#141414" strokeWidth="2" strokeLinecap="round" transform={`rotate(${a} 12 12)`} />
                ))}
                <circle cx="12" cy="12" r="5.5" fill="#ffd75e" stroke="#141414" strokeWidth="2" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Paper */}
      <main className="relative z-10 flex min-h-0 flex-1 justify-center px-3 pt-4 pb-3 md:px-8 md:pt-5 md:pb-4">
        <div className="relative h-full w-full max-w-[880px]">
          {/* hand-drawn sheet (wobbly border lives on its own layer so text stays crisp) */}
          <div className="absolute inset-0 translate-x-[6px] translate-y-[7px] rounded-[22px] bg-ink" style={{ filter: "url(#hand)" }} aria-hidden />
          <div className="absolute inset-0 rounded-[22px] border-[3.5px] border-ink bg-paper" style={{ filter: "url(#hand)" }} aria-hidden />
          {/* tape */}
          <span aria-hidden className="absolute -top-3 left-8 z-20 h-7 w-24 -rotate-6 rounded-[3px] bg-sun/75 shadow-sm md:left-14" />
          <span aria-hidden className="absolute -top-3 right-8 z-20 h-7 w-20 rotate-[5deg] rounded-[3px] bg-[#9fd3f5]/75 shadow-sm md:right-14" />
          {/* margin line */}
          <span aria-hidden className="absolute top-4 bottom-4 left-[38px] w-[2px] bg-[#f08a8a]/50 md:left-[62px]" />

          <div className="relative h-full overflow-hidden rounded-[22px]">
            {gone ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <div className="rise font-marker text-[clamp(38px,7vw,72px)] leading-[1.05] text-ink" style={{ "--r": "-2deg" } as React.CSSProperties}>
                  Oops! This note
                  <br />
                  flew away.
                </div>
                <p className="mt-5 max-w-md font-hand text-[16px] text-ink/70 md:text-[18px]">
                  The link was replaced with a new one, or nobody used the note for 7 days.
                </p>
                <div className="mt-7 flex">
                  <HandButton tone="sun" icon={<PlaneIcon />} label="Start a new note" onClick={startFresh} className="flex-none basis-auto px-6" />
                </div>
              </div>
            ) : (
              <>
                {empty && !loading && (
                  <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center select-none">
                    <div className="rise font-marker text-[clamp(44px,9vw,104px)] leading-[0.98] text-ink" style={{ "--r": "-3deg" } as React.CSSProperties}>
                      Drop your
                      <br />
                      text here
                    </div>
                    <svg width="120" height="46" viewBox="0 0 120 46" className="rise mt-2" style={{ animationDelay: "120ms" }} aria-hidden>
                      <path d="M6 10 C30 40 70 44 104 22" fill="none" stroke="#f08a3c" strokeWidth="4" strokeLinecap="round" />
                      <path d="M92 14 L106 21 L96 34" fill="none" stroke="#f08a3c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <p className="rise mt-3 font-hand text-[15px] font-semibold text-ink/75 md:text-[18px]" style={{ animationDelay: "160ms" }}>
                      Type anything, share the link, edit together.
                    </p>
                    <p className="rise mt-1 font-hand text-[13px] text-ink/50 md:text-[15px]" style={{ animationDelay: "220ms" }}>
                      Anyone with the link can edit<span className="hidden md:inline"> · </span><br className="md:hidden" />gone after 7 days idle
                    </p>
                  </div>
                )}
                {loading && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center font-hand text-[18px] font-semibold text-ink/70">
                    Unlocking your note<span className="blink">…</span>
                  </div>
                )}
                <textarea
                  ref={taRef}
                  value={text}
                  onChange={(e) => onType(e.target.value)}
                  readOnly={loading}
                  spellCheck={false}
                  aria-label="Note text"
                  className="lined relative block [--line-offset:15px] md:[--line-offset:-9px] h-full w-full resize-none bg-transparent pt-[22px] pr-5 pb-6 pl-[52px] font-hand text-[18px] font-medium text-ink caret-ember outline-none md:pt-[34px] md:pr-10 md:pl-[84px] md:text-[21px]"
                />
              </>
            )}
          </div>
        </div>
      </main>

      {/* Actions, standing on the ground */}
      <nav
        className="relative z-10 flex justify-center gap-1.5 px-2 pb-[max(14px,env(safe-area-inset-bottom))] md:gap-4 md:pb-[22px]"
        aria-label="Note actions"
      >
        {actions}
      </nav>

      {/* paper planes */}
      {planes.map((id) => (
        <div key={id} className="plane pointer-events-none fixed bottom-[80px] left-[42%] z-30" aria-hidden>
          <svg width="56" height="56" viewBox="0 0 24 24" style={{ filter: "url(#hand)" }}>
            <path d="M2 11 L22 3 L15 21 L11 13 Z" fill="#fffaf0" stroke="#141414" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M11 13 L22 3" stroke="#141414" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
      ))}

      {/* Toast: speech bubble */}
      {toast && (
        <div
          role="status"
          key={toast}
          className="pop pointer-events-none fixed bottom-[86px] left-1/2 z-40 max-w-[90vw] rounded-[16px] border-[3px] border-ink bg-cream px-4 py-2 text-center font-hand text-[15px] font-semibold text-ink shadow-[3px_3px_0_#141414] md:bottom-[96px]"
        >
          {toast}
          <span aria-hidden className="absolute -bottom-[10px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-r-[3px] border-b-[3px] border-ink bg-cream" />
        </div>
      )}

      {qrOpen && link && !gone && <QrCard link={link} onClose={closeQr} />}

      {link && <span className="sr-only">Share link: {link}</span>}
    </div>
  );
}
