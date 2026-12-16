import { App } from "@modelcontextprotocol/ext-apps";

type NoteData = { link?: string; text?: string; version?: number; chars?: number; expires?: string; error?: string };

const $ = (id: string) => document.getElementById(id)!;
const app = new App({ name: "Flick note", version: "1.0.0" });

function show(d: NoteData) {
  const card = $("card");
  if (d.error) {
    $("err").textContent = d.error;
    card.className = "failed";
    return;
  }
  card.className = "ready";
  $("link").textContent = d.link ?? "";
  ($("open") as HTMLAnchorElement).href = d.link ?? "#";
  $("text").textContent = d.text ?? "";
  $("meta").textContent = `${d.chars ?? (d.text ?? "").length} characters · gone 7 days after last use`;
  ($("copy") as HTMLButtonElement).onclick = async () => {
    try {
      await navigator.clipboard.writeText(d.link ?? "");
      $("copy").textContent = "Copied!";
    } catch {
      $("copy").textContent = "Select the link";
    }
    setTimeout(() => ($("copy").textContent = "Copy link"), 1600);
  };
}

app.ontoolresult = (result) => {
  const data = result.structuredContent as NoteData | undefined;
  if (data) return show(data);
  const t = result.content?.find((c) => c.type === "text");
  if (t && "text" in t) show({ error: String(t.text) });
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) document.documentElement.dataset.theme = ctx.theme;
};

app.connect().then(() => {
  const theme = app.getHostContext()?.theme;
  if (theme) document.documentElement.dataset.theme = theme;
});
