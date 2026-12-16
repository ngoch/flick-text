/** The note card an AI chat app shows inline. Hand-drawn paper look, no external files. */
export function viewHtml(script: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--paper:#fbf3dc;--ink:#2b2433;--line:#e4d6ad;--pop:#ffd23f;--bg:transparent}
:root[data-theme=dark]{--bg:transparent}
*{box-sizing:border-box}
body{margin:0;padding:6px;font-family:"Marker Felt","Segoe Print","Comic Sans MS",ui-rounded,system-ui,sans-serif;color:var(--ink);background:var(--bg)}
#card{background:var(--paper);border:3px solid var(--ink);border-radius:14px 10px 16px 9px;padding:14px 16px;box-shadow:4px 4px 0 var(--ink);transform:rotate(-.4deg)}
#card.loading #body,#card.failed #body{display:none}
#card.ready #wait,#card.ready #err,#card.loading #err,#card.failed #wait{display:none}
#wait,#err{margin:0;font-size:15px}
#err{color:#b3261e}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#link{flex:1;min-width:0;font:600 14px ui-monospace,Menlo,monospace;background:#fff8;border:2px dashed var(--ink);border-radius:8px;padding:8px 10px;word-break:break-all;user-select:all}
button,a.btn{font:inherit;font-size:15px;color:var(--ink);background:var(--pop);border:2.5px solid var(--ink);border-radius:10px;padding:6px 12px;box-shadow:2px 2px 0 var(--ink);cursor:pointer;text-decoration:none;white-space:nowrap}
button:active,a.btn:active{transform:translate(2px,2px);box-shadow:none}
a.btn{background:#fff}
#text{margin:12px 0 6px;padding:10px 12px;max-height:220px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:15px/1.5 "Marker Felt","Segoe Print",ui-rounded,system-ui,sans-serif;background:repeating-linear-gradient(transparent 0 22px,var(--line) 22px 23px);border-radius:6px}
#meta{font-size:12px;opacity:.7}
</style></head><body>
<div id="card" class="loading">
  <p id="wait">Opening note…</p>
  <p id="err"></p>
  <div id="body">
    <div class="row"><div id="link"></div><button id="copy">Copy link</button><a id="open" class="btn" target="_blank" rel="noopener">Open</a></div>
    <div id="text"></div>
    <div id="meta"></div>
  </div>
</div>
<script>${script}</script>
</body></html>`;
}
