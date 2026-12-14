"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SECRET_RE } from "@/lib/crypto";
import { NoteEngine, mapCursor, type Status } from "@/lib/engine";
import { Logo } from "./Logo";

const STATUS_LABEL: Record<Status, string> = {
  empty: "New note",
  loading: "Decrypting",
  saving: "Saving",
  saved: "Saved",
  offline: "Offline, retrying",
  toolarge: "Too long to save",
  gone: "Gone",
};

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_#";

/** Text that scrambles briefly on hover, like the reference site's labels. */
function Scramble({ text, active }: { text: string; active: boolean }) {
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const total = 10;
    const id = setInterval(() => {
      frame++;
      const reveal = Math.floor((frame / total) * text.length);
      setShown(
        text
          .split("")
          .map((ch, i) => (i < reveal || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(""),
      );
      if (frame >= total) {
        clearInterval(id);
        setShown(null);
      }
    }, 28);
    return () => {
      clearInterval(id);
      setShown(null);
    };
  }, [text, active]);
  return <>{active && shown !== null ? shown : text}</>;
}

function Pill({
  label,
  onClick,
  primary,
  armed,
  disabled,
  className = "",
}: {
  label: string;
  onClick: () => void;
  primary?: boolean;
  armed?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const [hover, setHover] = useState(false);
  const lit = primary || armed;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
      className={[
        "group relative flex items-center justify-between gap-3 font-mono uppercase tracking-[0.02em] transition-colors duration-200",
        "h-11 min-w-0 flex-1 basis-0 px-3 text-[12px] md:h-[22px] md:w-[124px] md:flex-none md:px-[6px] md:text-[11px]",
        armed ? "bg-[#ff6a2b] text-ink" : primary ? "bg-lime text-ink" : "bg-lime/12 text-lime/80 hover:bg-lime hover:text-ink",
        "disabled:pointer-events-none disabled:opacity-35",
        className,
      ].join(" ")}
    >
      <span className="truncate">
        <Scramble text={label} active={hover} />
      </span>
      <span
        aria-hidden
        className={`h-[5px] w-[5px] shrink-0 ${lit ? "bg-ink" : "bg-lime/50 group-hover:bg-ink"}`}
      />
    </button>
  );
}

function useClock() {
  const [now, setNow] = useState<{ city: string; time: string; year: number } | null>(null);
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const city = (tz.split("/").pop() || "Earth").replace(/_/g, " ").toUpperCase();
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    const tick = () => {
      const d = new Date();
      setNow({ city, time: fmt.format(d), year: d.getFullYear() });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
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
  const taRef = useRef<HTMLTextAreaElement>(null);
  const engineRef = useRef<NoteEngine | null>(null);
  const shownText = useRef("");
  const pendingSel = useRef<[number, number] | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const armTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clock = useClock();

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
        await navigator.share({ title: "Flick note", url });
        return;
      }
      await navigator.clipboard.writeText(url);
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
  const dot = status === "saved" ? "bg-lime" : status === "offline" || status === "toolarge" ? "bg-[#ff6a2b]" : "bg-lime/40";

  const actions = (
    <>
      <Pill
        primary
        label={copied ? "Copied" : busy ? "Wait" : "Copy link"}
        onClick={copyLink}
        disabled={gone || loading}
      />
      <Pill
        label={armed === "newlink" ? "Confirm?" : "New link"}
        armed={armed === "newlink"}
        onClick={onNewLink}
        disabled={gone || loading || !secret || busy}
      />
      <Pill
        label={armed === "clear" ? "Confirm?" : "Clear"}
        armed={armed === "clear"}
        onClick={onClear}
        disabled={gone || loading || empty}
      />
    </>
  );

  return (
    <div className="relative flex h-dvh flex-col">
      {/* Top bar */}
      <header className="relative z-10 grid grid-cols-2 items-start px-4 pt-4 md:grid-cols-3">
        <a
          href="/"
          target="_blank"
          rel="noopener"
          className="w-fit"
          title="Open a new blank note"
          aria-label="Flick, open a new blank note"
        >
          <Logo />
        </a>
        <nav className="hidden justify-center gap-1 md:flex" aria-label="Note actions">
          {actions}
        </nav>
        <div className="flex items-center justify-end gap-2 text-[15px] leading-none font-extrabold uppercase">
          <span className={`inline-block h-[7px] w-[7px] ${dot} ${status === "saving" ? "blink" : ""}`} />
          <span className="border-b-2 border-lime pb-[2px]" aria-live="polite">
            {STATUS_LABEL[status]}
          </span>
          {secret && !gone && (
            <>
              <span className="text-lime/70">||</span>
              <span title="People with this note open">{here} here</span>
            </>
          )}
        </div>
      </header>

      {/* Editor */}
      <main className="relative min-h-0 flex-1">
        {gone ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <h1 className="rise font-display text-[clamp(64px,16vw,220px)] leading-[0.82] font-extrabold tracking-[-0.045em] uppercase">
              Note
              <br />
              gone
            </h1>
            <p className="mt-6 max-w-md font-mono text-[12px] tracking-wide text-lime/80 uppercase">
              This link was replaced, or the note expired after 7 days without use.
            </p>
            <div className="mt-8 flex w-full max-w-xs">
              <Pill primary label="Start a new note" onClick={startFresh} className="md:w-full" />
            </div>
          </div>
        ) : (
          <>
            {empty && !loading && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center select-none"
              >
                <div className="rise text-[clamp(64px,15vw,230px)] leading-[0.82] font-extrabold tracking-[-0.045em] uppercase">
                  Drop
                  <br />
                  text
                </div>
                <p className="rise mt-6 font-mono text-[11px] tracking-wide text-lime/85 uppercase md:text-[12px]" style={{ animationDelay: "120ms" }}>
                  Type anything / share the link / edit together
                </p>
                <p className="rise mt-2 font-mono text-[11px] tracking-wide text-lime/50 uppercase" style={{ animationDelay: "200ms" }}>
                  Encrypted · gone after 7 days idle
                </p>
              </div>
            )}
            {loading && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[12px] tracking-wide uppercase">
                Decrypting<span className="blink">_</span>
              </div>
            )}
            <textarea
              ref={taRef}
              value={text}
              onChange={(e) => onType(e.target.value)}
              readOnly={loading}
              spellCheck={false}
              aria-label="Note text"
              className="relative mx-auto block h-full w-full max-w-[980px] resize-none bg-transparent px-4 pt-10 pb-6 text-[18px] leading-[1.5] font-medium text-lime caret-lime outline-none md:px-8 md:pt-16 md:text-[22px]"
            />
          </>
        )}
      </main>

      {/* Footer (desktop) */}
      <footer className="hidden grid-cols-3 items-end px-4 pb-4 text-[15px] leading-none font-extrabold uppercase md:grid">
        <span>{clock ? `${clock.city}_${clock.time}` : " "}</span>
        <span className="justify-self-center font-mono text-[11px] font-normal text-lime/70">
          {String(text.length).padStart(4, "0")} chars &nbsp;| | |
        </span>
        <span className="justify-self-end">©{clock?.year ?? ""}</span>
      </footer>

      {/* Bottom bar (phone) */}
      <nav className="flex gap-1 px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] md:hidden" aria-label="Note actions">
        {actions}
      </nav>

      {/* Toast */}
      <div
        role="status"
        className={`pointer-events-none fixed left-1/2 z-40 -translate-x-1/2 bg-lime px-3 py-2 font-mono text-[11px] tracking-wide text-ink uppercase transition-all duration-300 bottom-20 md:bottom-12 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        {toast}
      </div>

      {/* Hidden link for screen readers / manual copy */}
      {link && <span className="sr-only">Share link: {link}</span>}
    </div>
  );
}
