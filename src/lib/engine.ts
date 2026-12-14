import DiffMatchPatch from "diff-match-patch";
import { decryptText, deriveNote, encryptText, newSecret, toB64u, type NoteKeys } from "./crypto";

export type Status = "empty" | "loading" | "saving" | "saved" | "offline" | "toolarge" | "gone";

export type EngineCallbacks = {
  text: (next: string) => void;
  status: (s: Status) => void;
  here: (n: number) => void;
  link: (secret: string | null) => void;
};

const dmp = new DiffMatchPatch();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Three-way merge: apply my edits (base → local) on top of theirs (remote). */
export function merge(base: string, local: string, remote: string) {
  if (local === base) return remote;
  if (remote === base) return local;
  const patches = dmp.patch_make(base, local);
  return dmp.patch_apply(patches, remote)[0] as string;
}

/** Where does a cursor at `pos` in `before` land in `after`? */
export function mapCursor(before: string, after: string, pos: number) {
  return dmp.diff_xIndex(dmp.diff_main(before, after), pos);
}

/**
 * Keeps one note in sync with the server.
 * - Saves are debounced and use a version number (compare-and-set).
 * - On conflict, or when polling finds a newer version, edits are merged.
 */
export class NoteEngine {
  private note: NoteKeys | null = null;
  private creating: Promise<void> | null = null;
  private text = "";
  private baseText = "";
  private baseV = 0; // -1 = still loading from the server
  private inFlight = false;
  private pollBusy = false;
  private saveQueued = false;
  private force = false;
  private opSeq = 0;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private pollTimer: ReturnType<typeof setTimeout> | undefined;
  private lastActivity = Date.now();
  private here = 1;
  private status: Status = "loading";
  private dead = false;
  private disposed = false;
  private readonly client = toB64u(crypto.getRandomValues(new Uint8Array(12)));

  constructor(private cb: EngineCallbacks) {}

  get hasNote() {
    return this.note !== null;
  }

  private setStatus(s: Status) {
    if (this.status === s) return;
    this.status = s;
    this.cb.status(s);
  }

  private setText(next: string) {
    this.text = next;
    this.cb.text(next);
  }

  dispose() {
    this.disposed = true;
    clearTimeout(this.saveTimer);
    clearTimeout(this.pollTimer);
  }

  startEmpty() {
    this.reset();
    this.setText("");
    this.setStatus("empty");
    this.cb.link(null);
  }

  private reset() {
    clearTimeout(this.saveTimer);
    clearTimeout(this.pollTimer);
    this.note = null;
    this.creating = null;
    this.baseText = "";
    this.baseV = 0;
    this.dead = false;
    this.force = false;
    this.saveQueued = false;
    this.here = 1;
    this.cb.here(1);
  }

  async open(secret: string) {
    this.reset();
    this.setStatus("loading");
    try {
      this.note = await deriveNote(secret);
    } catch {
      this.markGone();
      return;
    }
    this.baseV = -1;
    this.cb.link(secret);
    void this.poll();
  }

  private async create() {
    const secret = newSecret();
    const note = await deriveNote(secret);
    this.note = note;
    this.baseV = 0;
    this.baseText = "";
    this.cb.link(secret);
  }

  /** Called on every keystroke. */
  input(next: string) {
    if (this.dead || this.baseV === -1) return;
    this.text = next;
    this.lastActivity = Date.now();
    if (!this.note && !this.creating) this.creating = this.create().finally(() => (this.creating = null));
    this.setStatus("saving");
    this.scheduleSave(350);
  }

  private scheduleSave(ms: number) {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.save(), ms);
  }

  private schedulePoll(ms?: number) {
    clearTimeout(this.pollTimer);
    if (this.disposed || this.dead || !this.note) return;
    const busy = this.here > 1 || Date.now() - this.lastActivity < 30_000;
    this.pollTimer = setTimeout(() => void this.poll(), ms ?? (busy ? 1200 : 4000));
  }

  private async save() {
    clearTimeout(this.saveTimer);
    if (this.creating) await this.creating;
    const note = this.note;
    if (!note || this.dead || this.disposed) return;
    if (this.inFlight) {
      this.saveQueued = true;
      return;
    }
    if (this.text === this.baseText && this.baseV > 0 && !this.force) {
      this.setStatus("saved");
      return;
    }
    this.inFlight = true;
    this.opSeq++;
    const sending = this.text;
    const force = this.force;
    this.force = false;
    let retryIn = 0;
    try {
      const c = await encryptText(note.key, sending);
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json", "x-flick-auth": note.auth, "x-flick-secret": note.secret },
        body: JSON.stringify({ c, baseV: this.baseV, force, reason: force && sending === "" ? "clear" : "edit" }),
      });
      if (note !== this.note) return;
      if (res.status === 200) {
        const j = await res.json();
        this.baseV = j.v;
        this.baseText = sending;
      } else if (res.status === 409) {
        const j = await res.json();
        const remote = await decryptText(note.key, j.c);
        const merged = merge(this.baseText, this.text, remote);
        this.baseText = remote;
        this.baseV = j.v;
        if (merged !== this.text) this.setText(merged);
        this.saveQueued = true;
      } else if (res.status === 404) {
        this.markGone();
        return;
      } else if (res.status === 413) {
        this.setStatus("toolarge");
        return;
      } else {
        throw new Error(`save failed ${res.status}`);
      }
    } catch {
      if (force) this.force = true;
      this.setStatus("offline");
      retryIn = 2500;
    } finally {
      this.inFlight = false;
    }
    if (this.saveQueued || this.text !== this.baseText || this.force) {
      this.saveQueued = false;
      this.scheduleSave(retryIn);
    } else {
      this.setStatus("saved");
    }
    this.schedulePoll();
  }

  async poll() {
    clearTimeout(this.pollTimer);
    const note = this.note;
    if (!note || this.dead || this.disposed) return;
    if (typeof document !== "undefined" && document.hidden && this.baseV !== -1) return; // resumes on focus
    if (this.inFlight || this.pollBusy) {
      this.schedulePoll(400);
      return;
    }
    const seq = this.opSeq;
    this.pollBusy = true;
    try {
      const res = await fetch(`/api/notes/${note.id}?v=${this.baseV}&client=${this.client}`, {
        headers: { "x-flick-auth": note.auth },
        cache: "no-store",
      });
      if (note !== this.note) return;
      if (res.status === 404 || res.status === 403) {
        this.markGone();
        return;
      }
      if (!res.ok) throw new Error(`poll failed ${res.status}`);
      const j = await res.json();
      if (j.here !== this.here) {
        this.here = j.here;
        this.cb.here(j.here);
      }
      if (j.changed) {
        const remote = await decryptText(note.key, j.c);
        // Skip if I started saving meanwhile; the next poll will catch up.
        if (seq === this.opSeq && !this.inFlight && note === this.note) {
          const first = this.baseV === -1;
          const local = this.text;
          const merged = first ? remote : merge(this.baseText, local, remote);
          this.baseText = remote;
          this.baseV = j.v;
          if (merged !== local || first) this.setText(merged);
          if (!first) this.lastActivity = Date.now();
          if (merged !== remote) this.scheduleSave(0);
        }
      }
      if (this.status === "loading" || this.status === "offline") {
        this.setStatus(this.text === this.baseText ? "saved" : "saving");
        if (this.text !== this.baseText) this.scheduleSave(0);
      }
    } catch {
      this.setStatus("offline");
    } finally {
      this.pollBusy = false;
    }
    this.schedulePoll(this.status === "offline" ? 2500 : undefined);
  }

  markGone() {
    this.dead = true;
    clearTimeout(this.saveTimer);
    clearTimeout(this.pollTimer);
    this.setStatus("gone");
  }

  private async waitIdle() {
    for (let i = 0; i < 100 && (this.inFlight || this.creating); i++) await sleep(50);
  }

  /** Make sure the note exists on the server (so a copied link works). */
  async ensureSaved() {
    if (this.dead) return false;
    if (!this.note && !this.creating) this.creating = this.create().finally(() => (this.creating = null));
    await this.waitIdle();
    if (this.baseV === 0 || this.text !== this.baseText) await this.save();
    await this.waitIdle();
    return this.baseV > 0;
  }

  clear() {
    if (this.dead) return;
    this.setText("");
    if (!this.note) return;
    this.force = true;
    this.lastActivity = Date.now();
    this.setStatus("saving");
    this.scheduleSave(0);
  }

  /** Move the text to a fresh secret link and destroy the old one. */
  async newLink(): Promise<boolean> {
    if (this.dead) return false;
    if (!this.note) return this.ensureSaved();
    await this.waitIdle();
    clearTimeout(this.saveTimer);
    this.inFlight = true;
    this.opSeq++;
    const old = this.note;
    try {
      const secret = newSecret();
      const note = await deriveNote(secret);
      const sending = this.text;
      const c = await encryptText(note.key, sending);
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json", "x-flick-auth": note.auth, "x-flick-secret": note.secret },
        body: JSON.stringify({ c, baseV: 0, force: false, reason: "relink", from: old.id, fromSecret: old.secret }),
      });
      if (!res.ok) throw new Error("create failed");
      const j = await res.json();
      this.note = note;
      this.baseV = j.v;
      this.baseText = sending;
      this.here = 1;
      this.cb.here(1);
      this.cb.link(secret);
      for (let attempt = 0; attempt < 3; attempt++) {
        const del = await fetch(`/api/notes/${old.id}`, {
          method: "DELETE",
          headers: { "x-flick-auth": old.auth, "x-flick-secret": old.secret },
        }).catch(() => null);
        if (del && (del.ok || del.status === 404)) break;
        await sleep(500);
      }
      return true;
    } catch {
      this.setStatus("offline");
      return false;
    } finally {
      this.inFlight = false;
      if (this.text !== this.baseText) this.scheduleSave(0);
      else if (this.status !== "offline") this.setStatus("saved");
      this.schedulePoll();
    }
  }

  onVisible() {
    if (this.note && !this.dead) void this.poll();
  }
}
