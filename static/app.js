const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Dark mode only
document.documentElement.classList.add("dark");

const state = {
  boards: [], boardId: Number(localStorage.getItem("boardId")) || null, board: null,
  role: "viewer", token: localStorage.getItem("token") || null, perms: {},
  openCard: null, composer: null, q: "", priority: "medium", filter: "all", entered: false,
};
const can = (a) => (state.perms[state.role] || []).includes(a);
const todayIso = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

/* ---------- API ---------- */
async function api(path, { method = "GET", body } = {}) {
  const res = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json", ...(state.token ? { Authorization: "Bearer " + state.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let msg = "Request failed";
    try { const j = await res.json(); msg = typeof j.detail === "string" ? j.detail : msg; } catch {}
    if (res.status === 401 && state.token) logout();   // expired or invalid token
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("hidden"), 2800);
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

/* ---------- Name prompt modal ---------- */
function ask(title, value = "") {
  return new Promise((resolve) => {
    $("#promptTitle").textContent = title; $("#promptInput").value = value;
    $("#promptModal").classList.remove("hidden");
    setTimeout(() => { $("#promptInput").focus(); $("#promptInput").select(); }, 30);
    const done = (v) => { $("#promptModal").classList.add("hidden"); $("#promptForm").onsubmit = null; $("#promptCancel").onclick = null; resolve(v); };
    $("#promptForm").onsubmit = (e) => { e.preventDefault(); done($("#promptInput").value.trim()); };
    $("#promptCancel").onclick = () => done(null);
  });
}

/* ---------- Loading ---------- */
async function loadBoards() {
  state.boards = await api("/boards");
  if (!state.boards.some((b) => b.id === state.boardId)) state.boardId = state.boards[0]?.id ?? null;
  $("#boardSelect").innerHTML = state.boards.map((b) => `<option value="${b.id}" ${b.id === state.boardId ? "selected" : ""}>${esc(b.name)}</option>`).join("");
  await loadBoard();
}
async function loadBoard() {
  state.board = state.boardId ? await api(`/boards/${state.boardId}`) : null;
  if (state.boardId) localStorage.setItem("boardId", state.boardId);
  render();
}

/* ---------- Helpers ---------- */
function countUp(el, to) {
  if (reduceMotion || to === 0) { el.firstChild.textContent = to; return; }
  const from = Number(el.dataset.v || 0), t0 = performance.now(), dur = 650;
  el.dataset.v = to;
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.firstChild.textContent = Math.round(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function renderTitle(name) {
  const words = esc(name).split(" ");
  const last = words.pop();
  $("#boardTitle").innerHTML = (words.length ? words.join(" ") + " " : "") + `<em>${last}</em>`;
}

function renderStats(b) {
  const cards = b.lists.flatMap((l) => l.cards);
  const doneList = b.lists.length > 1 ? b.lists[b.lists.length - 1] : null;
  const doneIds = new Set(doneList ? doneList.cards.map((c) => c.id) : []);
  const overdue = cards.filter((c) => c.due_date && c.due_date < todayIso() && !doneIds.has(c.id)).length;
  const pct = cards.length ? Math.round((doneIds.size / cards.length) * 100) : 0;
  const items = [
    ["Lists", b.lists.length, ""], ["Cards", cards.length, ""],
    ["Overdue", overdue, ""], ["Done", pct, "%"],
  ];
  $("#stats").innerHTML = items.map(([k, v, s], i) =>
    `<div class="stat"><dt>${k}</dt><dd data-i="${i}"><span>0</span><small>${s}</small></dd>${k === "Done" ? '<div class="bar"><i></i></div>' : ""}</div>`).join("");
  items.forEach(([, v], i) => countUp($(`#stats dd[data-i="${i}"]`), v));
  requestAnimationFrame(() => { const bar = $("#stats .bar i"); if (bar) bar.style.width = pct + "%"; });
}

function cardHtml(c) {
  const late = c.due_date && c.due_date < todayIso();
  return `<article class="card" data-card-id="${c.id}" tabindex="0">
    <div class="card-top"><i class="dot p-${c.priority}"></i><span class="plabel">${c.priority}</span></div>
    <h4 class="card-title">${esc(c.title)}</h4>
    ${c.description ? `<p class="card-desc">${esc(c.description)}</p>` : ""}
    ${c.due_date ? `<div class="card-foot"><span class="chip ${late ? "late" : ""}">${late ? "Overdue · " : ""}${fmtDate(c.due_date)}</span></div>` : ""}
  </article>`;
}

/* ---------- Render ---------- */
function render() {
  const b = state.board, root = $("#board");
  $("#roleSwitch").dataset.role = state.role;
  document.querySelectorAll(".seg-btn").forEach((el) => el.classList.toggle("active", el.dataset.role === state.role));
  document.querySelectorAll(".owner-only").forEach((el) => el.classList.toggle("is-hidden", !can("board:manage")));
  root.classList.toggle("readonly", !can("card:write"));

  if (!b) {
    $("#boardTitle").innerHTML = "No boards <em>yet</em>";
    $("#stats").innerHTML = "";
    root.innerHTML = `<p class="empty-state">${can("board:manage") ? "Create your first board with “New board”." : "Switch to Owner to create a board."}</p>`;
    return;
  }

  renderTitle(b.name);
  renderStats(b);

  const q = state.q.trim().toLowerCase();
  // matchCard comes from features.js; fall back to plain search if that file didn't load
  const match = (c) => (typeof matchCard === "function"
    ? matchCard(c, q)
    : !q || `${c.title} ${c.description}`.toLowerCase().includes(q));
  const filtering = !!q || state.filter !== "all";

  root.innerHTML = b.lists.map((l, idx) => {
    const shown = l.cards.filter(match);
    return `<section class="col" data-list-id="${l.id}" style="--i:${idx}">
      <header class="col-head">
        <span class="grip list-handle ${can("list:manage") ? "" : "off"}" title="Drag to reorder">⋮⋮</span>
        <span class="num">${String(idx + 1).padStart(2, "0")}</span>
        <h3>${esc(l.name)}</h3>
        <span class="count">${filtering ? `${shown.length}/${l.cards.length}` : l.cards.length}</span>
        ${can("list:manage") ? `<span class="col-actions">
          <button class="mini" data-action="rename-list" title="Rename">✎</button>
          <button class="mini" data-action="delete-list" title="Delete">✕</button></span>` : ""}
      </header>
      <div class="cards" data-list-id="${l.id}">${shown.map(cardHtml).join("")}</div>
      ${state.composer === l.id
        ? `<form class="composer" data-composer="${l.id}">
             <textarea placeholder="What needs doing?" maxlength="200" required></textarea>
             <div class="row"><button class="pill-primary">Add card</button>
             <button type="button" class="pill" data-action="cancel-composer">Cancel</button><small>Enter to add</small></div></form>`
        : can("card:write") ? `<button class="add-btn" data-action="add-card">+ Add card</button>` : '<div style="height:10px"></div>'}
    </section>`;
  }).join("") + (can("list:manage") ? `<button class="add-list" data-action="add-list">+ Add list</button>` : "");

  if (!state.entered) { root.classList.add("enter"); state.entered = true; }
  initSortable();
  const ta = root.querySelector(".composer textarea");
  if (ta) ta.focus();
}

function initSortable() {
  const cardsDisabled = !can("card:write") || !!state.q.trim() || state.filter !== "all";
  document.querySelectorAll(".cards").forEach((el) => new Sortable(el, {
    group: "cards", animation: 200, easing: "cubic-bezier(.2,.8,.2,1)",
    ghostClass: "ghost", dragClass: "sortable-drag", forceFallback: false, disabled: cardsDisabled,
    onEnd: async (e) => {
      if (e.from === e.to && e.oldIndex === e.newIndex) return;
      try {
        await api(`/cards/${e.item.dataset.cardId}/move`, { method: "PATCH", body: { list_id: Number(e.to.dataset.listId), position: e.newIndex } });
        await loadBoard();
      } catch (err) { toast(err.message); await loadBoard(); }
    },
  }));
  if (can("list:manage")) new Sortable($("#board"), {
    animation: 220, handle: ".list-handle", draggable: ".col", ghostClass: "ghost",
    onEnd: async () => {
      const ids = [...document.querySelectorAll(".col")].map((el) => Number(el.dataset.listId));
      try { await api(`/boards/${state.boardId}/lists/order`, { method: "PUT", body: { ids } }); await loadBoard(); }
      catch (err) { toast(err.message); await loadBoard(); }
    },
  });
}

/* ---------- Card drawer ---------- */
function setPriority(p) {
  state.priority = p;
  document.querySelectorAll("#pSeg button").forEach((b) => b.classList.toggle("active", b.dataset.p === p));
}
function openDrawer(card) {
  state.openCard = card;
  $("#cTitle").value = card.title; $("#cDesc").value = card.description; $("#cDue").value = card.due_date || "";
  setPriority(card.priority);
  const editable = can("card:write");
  ["#cTitle", "#cDesc", "#cDue"].forEach((s) => ($(s).disabled = !editable));
  document.querySelectorAll("#pSeg button").forEach((b) => (b.disabled = !editable));
  $("#cSave").classList.toggle("hidden", !editable);
  $("#cDelete").classList.toggle("hidden", !can("card:delete"));
  $("#drawerNote").classList.toggle("hidden", editable);
  $("#drawerWrap").classList.remove("hidden");
}
const closeDrawer = () => { $("#drawerWrap").classList.add("hidden"); state.openCard = null; };

/* ---------- Events ---------- */
async function submitComposer(form) {
  const title = form.querySelector("textarea").value.trim();
  if (!title) return;
  await api(`/lists/${form.dataset.composer}/cards`, { method: "POST", body: { title } });
  state.composer = Number(form.dataset.composer); // keep composer open for rapid entry
  await loadBoard();
}

$("#board").addEventListener("submit", guard(async (e) => {
  const form = e.target.closest(".composer");
  if (!form) return;
  e.preventDefault(); await submitComposer(form);
}));
$("#board").addEventListener("keydown", (e) => {
  if (e.target.matches(".composer textarea")) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); }
    if (e.key === "Escape") { state.composer = null; render(); }
  } else if (e.key === "Enter" && e.target.classList.contains("card")) e.target.click();
});

$("#board").addEventListener("click", guard(async (e) => {
  const action = e.target.closest("[data-action]")?.dataset.action;
  const listEl = e.target.closest(".col");
  if (action === "add-list") {
    const name = await ask("New list name"); if (!name) return;
    await api(`/boards/${state.boardId}/lists`, { method: "POST", body: { name } }); return loadBoard();
  }
  if (action === "cancel-composer") { state.composer = null; return render(); }
  if (action && listEl) {
    const id = listEl.dataset.listId, list = state.board.lists.find((l) => l.id == id);
    if (action === "add-card") { state.composer = Number(id); return render(); }
    if (action === "rename-list") {
      const name = await ask("Rename list", list.name); if (!name) return;
      await api(`/lists/${id}`, { method: "PATCH", body: { name } });
    } else if (action === "delete-list") {
      if (!confirm(`Delete “${list.name}” and its ${list.cards.length} card(s)?`)) return;
      await api(`/lists/${id}`, { method: "DELETE" });
    }
    return loadBoard();
  }
  const cardEl = e.target.closest(".card");
  if (cardEl) {
    const id = Number(cardEl.dataset.cardId);
    openDrawer(state.board.lists.flatMap((l) => l.cards).find((c) => c.id === id));
  }
}));

$("#pSeg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) setPriority(b.dataset.p); });
$("#cardForm").addEventListener("submit", guard(async (e) => {
  e.preventDefault();
  await api(`/cards/${state.openCard.id}`, { method: "PATCH", body: {
    title: $("#cTitle").value, description: $("#cDesc").value, priority: state.priority, due_date: $("#cDue").value || null } });
  closeDrawer(); await loadBoard(); toast("Saved");
}));
$("#cDelete").onclick = guard(async () => {
  if (!confirm("Delete this card?")) return;
  await api(`/cards/${state.openCard.id}`, { method: "DELETE" }); closeDrawer(); await loadBoard();
});
$("#drawerClose").onclick = closeDrawer;
$("#drawerWrap").addEventListener("mousedown", (e) => { if (e.target.id === "drawerWrap") closeDrawer(); });

$("#boardSelect").onchange = guard(async (e) => { state.boardId = Number(e.target.value); state.composer = null; await loadBoard(); });
$("#newBoard").onclick = guard(async () => {
  const name = await ask("New board name"); if (!name) return;
  const b = await api("/boards", { method: "POST", body: { name } }); state.boardId = b.id; await loadBoards();
});
$("#renameBoard").onclick = guard(async () => {
  const cur = state.boards.find((b) => b.id === state.boardId); if (!cur) return;
  const name = await ask("Rename board", cur.name); if (!name) return;
  await api(`/boards/${cur.id}`, { method: "PATCH", body: { name } }); await loadBoards();
});
$("#deleteBoard").onclick = guard(async () => {
  const cur = state.boards.find((b) => b.id === state.boardId); if (!cur) return;
  if (!confirm(`Delete board “${cur.name}” and everything in it?`)) return;
  await api(`/boards/${cur.id}`, { method: "DELETE" }); await loadBoards();
});

$("#search").addEventListener("input", (e) => { state.q = e.target.value; render(); });
document.addEventListener("keydown", (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (e.key === "/" && !typing) { e.preventDefault(); $("#search").focus(); }
  if (e.key === "Escape") { closeDrawer(); if (document.activeElement === $("#search")) $("#search").blur(); }
});

/* ---------- Login / logout ---------- */
function showLogin() {
  $("#loginScreen").classList.remove("hidden"); document.body.classList.add("locked");
  setTimeout(() => $("#lUser").focus(), 50);
}
function logout() {
  localStorage.removeItem("token"); state.token = null; state.board = null; state.boards = [];
  $("#board").innerHTML = ""; $("#stats").innerHTML = ""; $("#boardTitle").innerHTML = "";
  $("#userBox").classList.add("hidden"); closeDrawer(); showLogin();
}
async function startApp() {
  const me = await api("/me");
  state.role = me.role;
  $("#userName").textContent = `${me.username} · ${me.role}`;
  $("#userBox").classList.remove("hidden");
  state.perms = await api("/roles");
  await loadBoards();
}
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#lError").classList.add("hidden");
  try {
    const r = await api("/login", { method: "POST", body: { username: $("#lUser").value, password: $("#lPass").value } });
    state.token = r.token; localStorage.setItem("token", r.token);
    $("#loginScreen").classList.add("hidden"); document.body.classList.remove("locked");
    $("#lPass").value = "";
    await startApp();
  } catch (err) { $("#lError").textContent = err.message; $("#lError").classList.remove("hidden"); }
});
document.querySelectorAll(".demo-accounts button").forEach((b) => (b.onclick = () => {
  $("#lUser").value = b.dataset.u; $("#lPass").value = "demo123"; $("#loginForm").requestSubmit();
}));
$("#logoutBtn").onclick = logout;

/* ---------- Boot ---------- */
(async () => {
  if (!state.token) return showLogin();
  try { await startApp(); } catch (e) { if (state.token) toast(e.message); }
})();