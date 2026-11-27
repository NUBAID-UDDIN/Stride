/* Extra features: focus filters, confetti, undo delete, export, command palette, board summary.
   Loaded AFTER app.js (uses its globals: state, api, render, toast, guard, esc, $, ...). */

state.filter = "all";

/* ---------- Filter logic (used by render() in app.js via matchCard) ---------- */
function matchCard(c, q) {
  if (q && !`${c.title} ${c.description}`.toLowerCase().includes(q)) return false;
  const today = todayIso();
  if (state.filter === "high") return c.priority === "high";
  if (state.filter === "overdue") return !!c.due_date && c.due_date < today;
  if (state.filter === "week") {
    const end = new Date(); end.setDate(end.getDate() + 7);
    return !!c.due_date && c.due_date >= today && c.due_date <= end.toISOString().slice(0, 10);
  }
  return true;
}

/* ---------- Focus chips ---------- */
const FILTERS = [["all", "All"], ["high", "High priority"], ["overdue", "Overdue"], ["week", "Due this week"]];
const filterBar = document.createElement("div");
filterBar.className = "filters";
filterBar.innerHTML = `<span class="filters-label">Focus</span>` +
  FILTERS.map(([k, l]) => `<button data-f="${k}">${l}</button>`).join("");
$(".hero-actions").after(filterBar);
filterBar.querySelector('[data-f="all"]').classList.add("active");

function setFilter(f) {
  state.filter = f;
  filterBar.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.f === f));
  render();
}
filterBar.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setFilter(b.dataset.f); });

/* ---------- Confetti when a card lands in the last list ---------- */
function confetti() {
  if (reduceMotion) return;
  const c = document.createElement("canvas");
  c.className = "confetti"; c.width = innerWidth; c.height = innerHeight;
  document.body.appendChild(c);
  const g = c.getContext("2d"), colors = ["#ff5b2e", "#2f9e68", "#d99a11", "#6c7bff", "#e5484d"];
  const ps = Array.from({ length: 110 }, () => ({
    x: innerWidth / 2, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 14, vy: Math.random() * -12 - 3,
    s: Math.random() * 7 + 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
    c: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  (function frame(t) {
    const age = t - t0;
    g.clearRect(0, 0, c.width, c.height);
    ps.forEach((p) => {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      g.globalAlpha = Math.max(0, 1 - age / 1800); g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); g.restore();
    });
    age < 1800 ? requestAnimationFrame(frame) : c.remove();
  })(t0);
}

const _render = render;
let _lastBoard = null, _lastListId = null, _lastDone = null;
render = function () {
  const b = state.board;
  if (b && b.lists.length > 1) {
    const last = b.lists[b.lists.length - 1];
    const done = new Set(last.cards.map((c) => c.id));
    if (_lastBoard === b.id && _lastListId === last.id && _lastDone && [...done].some((id) => !_lastDone.has(id))) confetti();
    _lastBoard = b.id; _lastListId = last.id; _lastDone = done;
  } else { _lastBoard = _lastListId = _lastDone = null; }
  _render();
};

/* ---------- Undo delete ---------- */
function toastUndo(msg, onUndo) {
  const t = $("#toast");
  t.innerHTML = `${esc(msg)} <button class="toast-btn">Undo</button>`;
  t.classList.remove("hidden");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("hidden"), 6000);
  t.querySelector("button").onclick = guard(async () => { t.classList.add("hidden"); await onUndo(); });
}
$("#cDelete").onclick = guard(async () => {
  const card = state.openCard; if (!card) return;
  await api(`/cards/${card.id}`, { method: "DELETE" });
  closeDrawer(); await loadBoard();
  toastUndo("Card deleted", async () => {
    await api(`/lists/${card.list_id}/cards`, { method: "POST", body: {
      title: card.title, description: card.description, priority: card.priority, due_date: card.due_date } });
    await loadBoard();
  });
});

/* ---------- Export ---------- */
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportCsv() {
  const b = state.board; if (!b) return;
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["list", "title", "description", "priority", "due_date"]];
  b.lists.forEach((l) => l.cards.forEach((c) => rows.push([l.name, c.title, c.description, c.priority, c.due_date || ""])));
  download(`${b.name}.csv`, rows.map((r) => r.map(q).join(",")).join("\n"), "text/csv");
  toast("Exported CSV");
}
function exportJson() {
  const b = state.board; if (!b) return;
  download(`${b.name}.json`, JSON.stringify(b, null, 2), "application/json");
  toast("Exported JSON");
}

/* ---------- Command palette ---------- */
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const pal = document.createElement("div");
pal.id = "palette"; pal.className = "overlay top hidden";
pal.innerHTML = `<div class="palette"><input id="palInput" placeholder="Type a command…" autocomplete="off" />
  <ul id="palList"></ul><div class="pal-foot"><span>↑↓ navigate</span><span>↵ run</span><span>esc close</span></div></div>`;
document.body.appendChild(pal);
let palItems = [], palIdx = 0;

function commands() {
  const c = [], b = state.board;
  state.boards.forEach((x) => c.push({ g: "Go to", label: `Board: ${x.name}`, run: async () => {
    state.boardId = x.id; state.composer = null; $("#boardSelect").value = x.id; await loadBoard(); } }));
  if (b && can("card:write")) b.lists.forEach((l) => c.push({ g: "Create", label: `New card in ${l.name}`, run: () => { state.composer = l.id; render(); } }));
  if (b && can("list:manage")) c.push({ g: "Create", label: "New list", run: () => document.querySelector('[data-action="add-list"]')?.click() });
  if (can("board:manage")) c.push({ g: "Create", label: "New board", run: () => $("#newBoard").click() });
  FILTERS.forEach(([k, l]) => c.push({ g: "Focus", label: k === "all" ? "Clear filters" : `Show: ${l}`, run: () => setFilter(k) }));
  ["owner", "member", "viewer"].forEach((r) => c.push({ g: "Role", label: `Act as ${r}`, run: () => document.querySelector(`.seg-btn[data-role="${r}"]`).click() }));
  if (b) { c.push({ g: "Export", label: "Download board as CSV", run: exportCsv }); c.push({ g: "Export", label: "Download board as JSON", run: exportJson }); }
  return c;
}
function palRender() {
  const q = $("#palInput").value.toLowerCase().split(/\s+/).filter(Boolean);
  palItems = commands().filter((c) => q.every((t) => `${c.g} ${c.label}`.toLowerCase().includes(t)));
  palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
  $("#palList").innerHTML = palItems.length
    ? palItems.map((c, i) => `<li data-i="${i}" class="${i === palIdx ? "active" : ""}"><span>${esc(c.label)}</span><em>${c.g}</em></li>`).join("")
    : `<li class="none">No matching command</li>`;
  $("#palList .active")?.scrollIntoView({ block: "nearest" });
}
function openPalette() { pal.classList.remove("hidden"); $("#palInput").value = ""; palIdx = 0; palRender(); setTimeout(() => $("#palInput").focus(), 20); }
function closePalette() { pal.classList.add("hidden"); }
function runPalette(i) { const item = palItems[i]; if (!item) return; closePalette(); guard(item.run)(); }

$("#palInput").addEventListener("input", () => { palIdx = 0; palRender(); });
$("#palInput").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); palIdx = Math.min(palIdx + 1, palItems.length - 1); palRender(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); palIdx = Math.max(palIdx - 1, 0); palRender(); }
  else if (e.key === "Enter") { e.preventDefault(); runPalette(palIdx); }
  else if (e.key === "Escape") closePalette();
});
$("#palList").addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) runPalette(Number(li.dataset.i)); });
pal.addEventListener("mousedown", (e) => { if (e.target === pal) closePalette(); });
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.classList.contains("hidden") ? openPalette() : closePalette(); }
});

const cmdBtn = document.createElement("button");
cmdBtn.className = "cmd-btn"; cmdBtn.innerHTML = `Command <kbd>${isMac ? "⌘" : "Ctrl"} K</kbd>`; cmdBtn.onclick = openPalette;
$("#roleSwitch").before(cmdBtn);

/* ---------- Board summary ---------- */
const sumBtn = document.createElement("button");
sumBtn.className = "pill"; sumBtn.textContent = "✦ Summary";
$(".hero-actions").appendChild(sumBtn);

const sumModal = document.createElement("div");
sumModal.className = "overlay hidden";
sumModal.innerHTML = `<div class="modal sum">
  <div class="drawer-head"><p class="eyebrow"><span class="eyebrow-dot"></span> Board summary</p>
  <button type="button" class="icon-btn" id="sumClose" aria-label="Close">✕</button></div>
  <div id="sumBody"></div></div>`;
document.body.appendChild(sumModal);
const sumBody = sumModal.querySelector("#sumBody");

const sumList = (t, a) => (a && a.length)
  ? `<h4 class="lbl">${t}</h4><ul class="sum-list">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";

async function openSummary() {
  if (!state.board) return;
  sumModal.classList.remove("hidden");
  sumBody.innerHTML = `<p class="note">Analysing board…</p>`;
  try {
    const s = await api(`/boards/${state.boardId}/summary`);
    const badge = s.source === "ai" ? "✦ AI-written" : "Smart rules" + (s.reason ? " · " + esc(s.reason) : "");
    sumBody.innerHTML = `<h3 class="modal-title">${esc(s.headline)}</h3>` +
      sumList("Highlights", s.highlights) + sumList("Risks", s.risks) + sumList("Next steps", s.next_steps) +
      `<p class="note">${badge}</p>`;
  } catch (e) {
    console.error(e);
    sumBody.innerHTML = `<p class="note">Could not load summary: ${esc(e.message)}</p>`;
  }
}
sumBtn.onclick = openSummary;
sumModal.querySelector("#sumClose").onclick = () => sumModal.classList.add("hidden");
sumModal.addEventListener("mousedown", (e) => { if (e.target === sumModal) sumModal.classList.add("hidden"); });

const _commands = commands;
commands = function () {
  const c = _commands();
  if (state.board) c.push({ g: "Insight", label: "Board summary", run: openSummary });
  return c;
};