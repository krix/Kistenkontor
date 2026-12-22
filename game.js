// Spiellogik, Bedienung, Fortschritt. Darstellung: scene.js, Tipps: solver.js, Level: levels.js
{
const $ = id => document.getElementById(id), PER = 20, CH = "lrud";
const STAR = c => `<svg viewBox="0 0 24 24" class="${c}"><path d="M12 1.800l3.100 6.500 7.100.9-5.200 4.900 1.300 7.100L12 17.700l-6.300 3.500L7 14.100 1.800 9.200l7.100-.9z"/></svg>`;

/* ---------- Fortschritt: bleibt lokal im Browser bzw. in der installierten App ---------- */
const KEY = "kistenkontor.v1";
let store = { done: {}, last: 0, run: null, set: { snd: true, hap: true, pad: false, warn: true, view: 0 } };
const adopt = o => { if (!o || typeof o !== "object") return; for (const k in o.done || {}) { const a = store.done[k], b = o.done[k]; if (b && +b.m > 0 && LEVELS[k]) store.done[k] = a ? { m: Math.min(a.m, +b.m), s: Math.max(a.s, +b.s) } : { m: +b.m, s: +b.s }; } };
try { const o = JSON.parse(localStorage.getItem(KEY) || "null"); if (o) { adopt(o); store.last = LEVELS[o.last] ? o.last : 0; store.run = o.run || null; Object.assign(store.set, o.set); } } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };

/* ---------- Ton ---------- */
let ac = null, noise = null;
const wake = () => { if (!store.set.snd) return; try { ac ||= new (window.AudioContext || webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch {} };
addEventListener("pointerdown", wake, true); addEventListener("keydown", wake, true);
const tone = (f, at, len, vol, type = "triangle") => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0) => { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(ac.destination); s.start(t, Math.random() * .7); s.stop(t + len); };
const SND = {
  step: () => hiss(420 + Math.random() * 160, 1.4, .06, .16), push: () => { hiss(230, .9, .2, .5); hiss(1300, 2, .14, .06); }, bump: () => tone(95, 0, .1, .2, "sine"),
  goal: () => { tone(659, 0, .3, .16); tone(988, .08, .45, .15); }, undo: () => tone(330, 0, .07, .07), hint: () => { tone(784, 0, .2, .1); tone(1175, .09, .3, .09); },
  stuck: () => { tone(220, 0, .16, .13, "square"); tone(165, .13, .22, .11, "square"); }, win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * .1, .5, .17); tone(f / 2, i * .1, .4, .08, "sine"); }),
};
const play = n => { if (store.set.snd && ac?.state === "running" && !S?.demo) try { SND[n](); } catch {} };
const buzz = n => { if (store.set.hap && !S?.demo) try { navigator.vibrate?.(n); } catch {} };

/* ---------- Regeln ---------- */
function parse(i) {
  const rows = LEVELS[i][0].split("|"), w = Math.max(...rows.map(r => r.length)), h = rows.length, L = { w, h, floor: new Uint8Array(w * h), wall: new Uint8Array(w * h), isGoal: new Uint8Array(w * h), goals: [], boxes: [], player: 0 };
  rows.forEach((r, y) => [...r].forEach((c, x) => { const k = y * w + x; if (c === "#") L.wall[k] = 1; else if (c !== "_") { L.floor[k] = 1; if (".*+".includes(c)) { L.goals.push(k); L.isGoal[k] = 1; } if ("$*".includes(c)) L.boxes.push(k); if ("@+".includes(c)) L.player = k; } }));
  L.D = [-1, 1, -w, w]; L.par = LEVELS[i][1].length; return L;
}
let S = null, gen = 0, queue = [], held = null, pumping = false, demoT = 0;
const solved = () => S.boxes.every(b => S.L.isGoal[b]);
const pushes = () => S.hist.reduce((n, m) => n + (m.box >= 0), 0);
function plan(d) { // möglicher Zug oder null
  const { L } = S, to = S.player + L.D[d]; if (!L.floor[to]) return null;
  const box = S.boxes.indexOf(to); if (box < 0) return { from: S.player, to, dir: d, box };
  const t = to + L.D[d]; return L.floor[t] && !S.boxes.includes(t) ? { from: S.player, to, dir: d, box, boxFrom: to, boxTo: t } : null;
}
const apply = m => { S.player = m.to; if (m.box >= 0) S.boxes[m.box] = m.boxTo; S.hist.push(m); };

async function go(d, ms, keep) {
  const m = plan(d); if (!m) { Scene.bump(d); play("bump"); await new Promise(r => setTimeout(r, 90)); return false; }
  const g = gen; apply(m); if (!keep) S.redo = []; clearHint(); count(); const p = m.box >= 0;
  play(p ? "push" : "step"); if (p) buzz(8);
  await Scene.step(m, ms || (p ? 185 : 135)); if (g !== gen) return false;
  if (p && S.L.isGoal[m.boxTo]) { Scene.bounce(m.box); play("goal"); buzz(18); }
  if (!S.demo) { if (p && solved()) { finish(); return false; } if (p && !S.L.isGoal[m.boxTo]) warn(m.boxTo); remember(); }
  return true;
}
let soft = false; // true: weiterlaufen durch liegenden Finger statt Taste
const newBox = d => { const m = plan(d), l = S.hist.at(-1); return m && m.box >= 0 && !(l && l.box === m.box && l.dir === d); };
async function pump() {
  if (pumping) return; pumping = true; const g = gen;
  while (g === gen && S && !S.over) {
    let d, ms; const hold = !queue.length; if (!hold) [d, ms] = queue.shift(); else if (held != null) d = held; else break;
    if (hold && soft && newBox(d)) break; // Finger liegt nur auf: keine neue Kiste anschieben
    if (!await go(d, ms)) { queue.length = 0; if (hold) break; }
  }
  pumping = false; if (g !== gen && queue.length) pump();
}
const press = d => { if (!S || S.demo || S.over) return; hideToast(); if (queue.length < 3) queue.push([d]); pump(); };
async function back(n = 1, quick) {
  if (!S || S.demo || S.over || !S.hist.length || pumping) return; queue.length = 0; pumping = true; const g = gen; clearHint(); hideToast();
  while (n-- > 0 && S.hist.length) { const m = S.hist.pop(); S.redo.push(m); S.player = m.from; if (m.box >= 0) S.boxes[m.box] = m.boxFrom; count(); play("undo"); await Scene.step({ from: m.to, to: m.from, dir: m.dir, box: m.box, boxFrom: m.boxTo, boxTo: m.boxFrom, undo: true }, quick ? 45 : 100); if (g !== gen) break; }
  pumping = false; if (g === gen) { coach(); remember(); }
}
async function forth() { if (!S || S.demo || S.over || !S.redo.length || pumping) return; pumping = true; const m = S.redo.pop(); await go(m.dir, 0, true); pumping = false; }
function restart() { if (!S || S.demo || (!S.hist.length && !S.over)) return; open(S.i, false); }

function walkTo(c) { // kürzester Weg um Kisten herum
  const { L } = S, prev = new Map([[S.player, -1]]), q = [S.player];
  for (const x of q) { if (x === c) break; L.D.forEach((o, d) => { const n = x + o; if (L.floor[n] && !prev.has(n) && !S.boxes.includes(n)) { prev.set(n, d); q.push(n); } }); }
  if (!prev.has(c)) return false; const path = []; for (let x = c; x !== S.player;) { const d = prev.get(x); path.push([d, 90]); x -= L.D[d]; }
  queue = path.reverse(); pump(); return true;
}
function tap(x, y) {
  if (!S || S.demo || S.over || pumping && queue.length === 0 && Scene.busy && held != null) return; queue.length = 0; hideToast();
  const c = Scene.pick(x, y, c => S.boxes.includes(c)); if (c < 0 || !S.L.floor[c]) return;
  const d = S.L.D.indexOf(c - S.player); if (S.boxes.includes(c)) { if (d >= 0) press(d); else say("Lauf erst neben die Kiste, dann kannst du sie schieben."); return; }
  if (c !== S.player && !walkTo(c)) say("Dorthin führt gerade kein Weg.");
}

/* ---------- Meldungen, Tipps ---------- */
let toastT = 0;
const hideToast = () => { $("toast").classList.add("off"); clearTimeout(toastT); };
function say(text, btn, fn, ms = 3800) { const t = $("toast"), [s, b] = t.children; s.textContent = text; b.hidden = !btn; b.textContent = btn || ""; b.onclick = () => { hideToast(); fn(); }; t.classList.remove("off"); clearTimeout(toastT); if (ms) toastT = setTimeout(hideToast, ms); }
const touch = matchMedia("(pointer:coarse)").matches;
function coach() { if (S.i === 0 && !store.done[0]) say(touch ? "Wische in eine Richtung und schieb die Kiste auf die Zielmarke." : "Mit den Pfeiltasten laufen und die Kiste auf die Zielmarke schieben.", 0, 0, 0); else if (S.i === 1 && !store.done[1]) say("Kisten kannst du nur schieben, nie ziehen. Verfahren? „Zurück“ nimmt Züge zurück.", 0, 0, 7000); }
function warn(c) { if (!store.set.warn) return; const occ = new Uint8Array(S.T.n); S.boxes.forEach(b => occ[S.T.id[b]] = 1); if (Solver.stuck(S.T, occ, S.T.id[c])) { play("stuck"); buzz([20, 40, 20]); say("Diese Kiste sitzt fest.", "Zurück", () => back(1), 6000); } }
let worker = null, ask = 0; const clearHint = () => { ask++; Scene.hint(null); $("hint").disabled = false; };
function hint() {
  if (!S || S.demo || S.over || pumping) return; clearHint(); const id = ++ask, g = gen;
  try { worker ||= new Worker("solver.js"); } catch { return say("Tipps funktionieren in diesem Browser leider nicht."); }
  const states = [], at = [], b = [...S.boxes]; let p = S.player; states.unshift({ b: [...b], p }); at.unshift(S.hist.length);
  for (let i = S.hist.length; i--;) { const m = S.hist[i]; p = m.from; if (m.box >= 0) { b[m.box] = m.boxFrom; states.unshift({ b: [...b], p }); at.unshift(i); } }
  $("hint").disabled = true; const slow = setTimeout(() => id === ask && say("Einen Moment, ich rechne die Stellung durch …", 0, 0, 0), 350);
  worker.onerror = () => { clearTimeout(slow); worker = null; if (id === ask) { $("hint").disabled = false; say("Der Tipp konnte nicht berechnet werden."); } };
  worker.onmessage = ({ data: r }) => {
    if (r.id !== ask || g !== gen) return; clearTimeout(slow); $("hint").disabled = false;
    if (r.ok) { S.hint = true; play("hint"); Scene.hint({ from: r.from, dir: r.dir }); say(`Schieb diese Kiste ${["nach links", "nach rechts", "nach oben", "nach unten"][r.dir]}. ${r.left > 1 ? `Von hier reichen ${r.left} Schübe.` : "Das ist der letzte Schub."}`, 0, 0, 7000); }
    else if (r.ok === false) { const n = S.hist.length - at[r.back]; play("stuck"); say("Von hier ist das Level nicht mehr lösbar.", `${n} ${n === 1 ? "Zug" : "Züge"} zurück`, () => back(n, true), 0); }
    else say("Diese Stellung ist zu verzweigt für einen schnellen Tipp. Nimm ein paar Züge zurück.");
  };
  worker.postMessage({ id, level: { w: S.L.w, h: S.L.h, floor: S.L.floor, goals: S.L.goals }, states });
}

/* ---------- Level öffnen und abschließen ---------- */
const skin = w => { const s = document.documentElement.style, o = WORLDS[w]; s.setProperty("--back", o.back); s.setProperty("--deep", o.deep); s.setProperty("--ink", o.ink); s.setProperty("--bt", o.bt || o.deep); s.setProperty("--pop", o.pop); s.setProperty("--popink", o.popInk); document.querySelector("meta[name=theme-color]").content = o.back; };
function setup(i, demo) { gen++; queue = []; held = null; pumping = false; clearTimeout(demoT); Scene.stop(); const L = parse(i), w = i / PER | 0; S = { i, L, T: Solver.topo(L), player: L.player, boxes: [...L.boxes], hist: [], redo: [], demo, hint: false, over: false }; skin(w); Scene.load(L, w, S); }
function open(i, resume) {
  setup(i, false); hideToast(); clearHint(); store.last = i;
  if (resume && store.run?.i === i) { for (const c of store.run.h) { const m = plan(CH.indexOf(c)); if (!m) break; apply(m); } S.hint = !!store.run.t; if (solved()) { setup(i, false); } Scene.place(S); if (S.hist.length) Scene.face(S.hist.at(-1).dir, true); }
  show("game"); $("wname").textContent = WORLDS[i / PER | 0].name; $("name").textContent = `Level ${i % PER + 1}`; $("prev").style.visibility = i ? "" : "hidden"; $("next").style.visibility = i < LEVELS.length - 1 ? "" : "hidden"; count(); coach(); remember();
}
const remember = () => { if (S.demo) return; store.run = { i: S.i, h: S.hist.map(m => CH[m.dir]).join(""), t: S.hint }; save(); };
function count() { if (S.demo) return; const b = store.done[S.i]; $("cnt").textContent = `Züge ${S.hist.length} · Schübe ${pushes()}${b ? ` · Rekord ${b.m}` : ""}`; $("undo").disabled = $("reset").disabled = !S.hist.length; $("redo").disabled = !S.redo.length; }
const limit = (par, s) => s === 3 ? Math.floor(par * 1.12) + 2 : Math.floor(par * 1.5) + 6;
function finish() {
  S.over = true; const n = S.hist.length, par = S.L.par, old = store.done[S.i]; let s = n <= limit(par, 3) ? 3 : n <= limit(par, 2) ? 2 : 1; const cap = S.hint && s === 3; if (cap) s = 2;
  store.done[S.i] = { m: Math.min(n, old?.m || n), s: Math.max(s, old?.s || 0) }; store.run = null; const nx = S.i + 1; if (nx < LEVELS.length) store.last = nx; save(); navigator.storage?.persist?.().catch(() => {});
  play("win"); buzz([30, 50, 30, 50, 80]); Scene.win(); const g = gen;
  setTimeout(() => { if (g !== gen) return; $("stars").innerHTML = [1, 2, 3].map(k => STAR(k <= s ? "y" : "")).join(""); $("wh").textContent = n <= par ? "Perfekt gelöst" : s === 3 ? "Meisterhaft" : "Geschafft";
    $("wn").textContent = `${n} Züge, ${pushes()} Schübe${old && n < old.m ? ". Neuer Rekord!" : ""}`;
    $("wt").textContent = n <= par ? "Kürzer geht es nicht." : cap ? "Mit Tipp gibt es höchstens zwei Sterne." : s < 3 ? `Drei Sterne ab ${limit(par, 3)} Zügen, kürzester Weg: ${par}.` : `Der kürzeste Weg hat ${par} Züge.`;
    $("wnext").textContent = nx % PER === 0 && nx < LEVELS.length ? `Weiter: ${WORLDS[nx / PER].name}` : nx < LEVELS.length ? "Nächstes Level" : "Zur Übersicht"; $("win").showModal(); }, 1250);
}
async function replay(i, demo) { // gespeicherte Lösung vorspielen
  if (demo) setup(i, true); else { open(i, false); S.demo = true; $("cnt").textContent = "Lösung läuft. Tippen zum Beenden."; ["undo", "redo", "reset", "hint"].forEach(b => $(b).disabled = true); hideToast(); }
  const g = gen; await new Promise(r => setTimeout(r, demo ? 900 : 500));
  for (const c of LEVELS[i][1]) { if (g !== gen) return; while (document.hidden || !$("levels").hidden) { await new Promise(r => setTimeout(r, 400)); if (g !== gen) return; } if (!await go(CH.indexOf(c.toLowerCase()), demo ? 0 : 150)) return; }
  Scene.win(); demoT = setTimeout(() => { if (g === gen) demo ? replay(i, true) : open(i, false); }, demo ? 3200 : 2400);
}

/* ---------- Ansichten ---------- */
const hole = () => { const e = document.querySelector(".view:not([hidden]) .hole"); if (!e) return null; const r = e.getBoundingClientRect(), b = $("game").hidden || r.x > 200 ? 0 : 50; return { x: r.x, y: r.y + 4, w: Math.max(80, r.width), h: Math.max(80, r.height - 4 - b) }; }; // unten Platz für Meldungen
function show(v) { for (const k of ["title", "game", "levels"]) $(k).hidden = k !== v; if (v !== "levels") { Scene.sway = v === "title"; Scene.setView(v === "title" ? 1 : store.set.view); Scene.region = hole; } }
const nDone = () => Object.keys(store.done).length;
function sums() { const n = nDone(), all = LEVELS.length; $("sum").textContent = n ? `${n} von ${all} Rätseln gelöst.` : `${all} Rätsel warten.`; $("play").textContent = n || store.last || store.run?.h ? `Weiter: ${WORLDS[store.last / PER | 0].name} ${store.last % PER + 1}` : "Spielen"; $("tot").textContent = `${n} / ${all}`; }
function home() { sums(); show("title"); replay((store.last / PER | 0) * PER + 4, true); }

function mini(c, i) { // Miniatur mit Mauerkante
  const L = parse(i), w = WORLDS[i / PER | 0], n = 150, g = c.getContext("2d"), q = Math.min(n / L.w, n / (L.h + .3)), ox = (n - q * L.w) / 2, oy = (n - q * (L.h + .3)) / 2; c.width = c.height = n;
  const at = (k, col, f) => { g.fillStyle = col; f(ox + k % L.w * q, oy + (k / L.w | 0) * q); };
  for (let k = 0; k < L.w * L.h; k++) { if (L.floor[k]) at(k, w.floor, (x, y) => g.fillRect(x - .4, y - .4 + q * .3, q + .8, q + .8)); }
  for (let k = 0; k < L.w * L.h; k++) { if (L.wall[k]) { at(k, w.wall, (x, y) => g.fillRect(x - .4, y + q * .5, q + .8, q * .8)); at(k, w.cap, (x, y) => g.fillRect(x - .4, y, q + .8, q * .8)); }
    if (L.isGoal[k]) at(k, w.mark, (x, y) => { g.beginPath(); g.arc(x + q / 2, y + q * .85, q * .2, 0, 7); g.fill(); });
    if (L.boxes.includes(k)) { at(k, "#0004", (x, y) => g.fillRect(x + q * .1, y + q * .4, q * .8, q * .84)); at(k, w.crate === "chest" ? w.c2 : w.c1, (x, y) => { g.beginPath(); g.roundRect(x + q * .1, y + q * .28, q * .8, q * .72, q * .12); g.fill(); }); }
    if (L.player === k) at(k, "#1d3a6e", (x, y) => { g.beginPath(); g.arc(x + q / 2, y + q * .72, q * .34, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + q / 2, y + q * .82, q * .16, 0, 7); g.fill(); }); }
}
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); e.target.querySelectorAll("canvas").forEach((c, k) => mini(c, +c.closest("button").dataset.i)); } }), { root: $("levels"), rootMargin: "300px" });
function marks() { sums(); document.querySelectorAll("#worlds button").forEach(b => { const i = +b.dataset.i, d = store.done[i]; b.classList.toggle("cur", i === store.last); b.querySelector(".st").innerHTML = [1, 2, 3].map(k => STAR(d && k <= d.s ? "y" : "")).join(""); b.setAttribute("aria-label", `Level ${i % PER + 1}, ${d ? `gelöst, ${d.s} von 3 Sternen` : "offen"}`); }); WORLDS.forEach((w, k) => { const l = Object.entries(store.done).filter(([i]) => (i / PER | 0) === k); $("wp" + k).textContent = `${l.length} von ${PER} gelöst, ${l.reduce((a, [, d]) => a + d.s, 0)} Sterne`; }); }
function levels() {
  if (S && !S.demo) store.last = S.i;
  if (!$("worlds").children.length) { $("worlds").innerHTML = WORLDS.map((w, k) => `<div class="w" id="w${k}" style="--back:${w.back};--deep:${w.deep};--ink:${w.ink};--pop:${w.pop}"><div class="wh"><h3>${w.name}</h3><p>${w.hint}. <span id="wp${k}"></span></p></div><div class="g">${Array.from({ length: PER }, (_, j) => `<button data-i="${k * PER + j}"><canvas></canvas><b>${j + 1}</b><span class="st"></span></button>`).join("")}</div></div>`).join(""); document.querySelectorAll(".w").forEach(e => seen.observe(e)); }
  marks(); show("levels"); $("w" + (store.last / PER | 0)).scrollIntoView(); $("levels").scrollTop -= 70;
}
const from = () => { if (!S || S.demo) home(); else { show("game"); } };

/* ---------- Bedienung ---------- */
$("play").onclick = () => open(store.last, true); $("toLevels").onclick = levels; $("back").onclick = from;
$("worlds").onclick = e => { const b = e.target.closest("button"); if (b) open(+b.dataset.i, true); };
$("undo").onclick = () => back(); $("redo").onclick = forth; $("reset").onclick = restart; $("hint").onclick = hint;
const jump = n => { const i = S.i + n; if (LEVELS[i]) open(i, true); };
$("prev").onclick = () => jump(-1); $("next").onclick = () => jump(1);
const turn = () => { store.set.view = (store.set.view + 1) % 3; Scene.setView(store.set.view); save(); say(["Ansicht: schräg von vorn", "Ansicht: über Eck", "Ansicht: von oben"][store.set.view], 0, 0, 1400); }; $("cam").onclick = turn;
const menu = ig => { document.querySelectorAll(".ig").forEach(b => b.hidden = !ig); $("oh").textContent = ig ? "Pause" : "Einstellungen"; $("oclose").textContent = ig ? "Weiterspielen" : "Fertig"; $("opts").showModal(); };
$("menu").onclick = () => S.demo ? open(S.i, true) : menu(true); $("toMenu").onclick = () => menu(false); $("oclose").onclick = () => $("opts").close();
$("olev").onclick = () => { $("opts").close(); levels(); }; $("ohome").onclick = () => { $("opts").close(); home(); }; $("osol").onclick = () => { $("opts").close(); replay(S.i, false); };
const after = f => () => { $("win").close(); f(); };
$("wnext").onclick = after(() => S.i + 1 < LEVELS.length ? open(S.i + 1, true) : levels()); $("wagain").onclick = after(() => open(S.i, false)); $("wlev").onclick = after(levels);
$("win").addEventListener("cancel", e => { e.preventDefault(); $("win").close(); open(S.i, false); });
for (const d of ["win", "opts"]) $(d).addEventListener("click", e => { if (e.target === $(d) && d === "opts") $(d).close(); });
const pad = () => { $("pad").hidden = !store.set.pad; $("game").classList.toggle("pad", store.set.pad); if (!$("game").hidden) Scene.region = hole; };
for (const k of ["snd", "hap", "pad", "warn", "eco"]) { const c = $("s-" + k); c.checked = !!store.set[k]; c.onchange = () => { store.set[k] = c.checked; save(); pad(); if (k === "eco") Scene.quality(c.checked); if (k === "snd") { wake(); setTimeout(() => play("goal"), 80); } }; }
if (!navigator.vibrate) $("hapr").hidden = true;

document.querySelectorAll("#pad button").forEach(b => { let t; const d = +b.dataset.d, off = () => { clearTimeout(t); if (held === d) held = null; }; b.onpointerdown = e => { e.preventDefault(); press(d); t = setTimeout(() => { soft = true; held = d; pump(); }, 420); }; b.onpointerup = b.onpointercancel = b.onpointerleave = off; b.onclick = e => { if (!e.detail) press(d); }; });

// Wischen: genau ein Schritt je Wisch, egal wie weit. Erst wenn der Finger danach still liegen bleibt, geht es weiter.
const cv = $("cv"), SWIPE = 24, TURN = 36, HOLD = 450; let ptr = null;
// Weiterlaufen erst, wenn der Finger still liegt. Jede Bewegung startet die Wartezeit neu; die kurze Nachfrist
// lässt auf langsamen Geräten ein bereits erfolgtes Loslassen noch zuerst ankommen.
const rest = p => { clearTimeout(p.t); p.t = setTimeout(() => { p.t = setTimeout(() => { if (ptr !== p || !S || S.over) return; p.hold = true; p.x = p.lx; p.y = p.ly; soft = true; held = p.dir; pump(); }, 60); }, HOLD); };
const lift = () => { if (!ptr) return null; const p = ptr; ptr = null; clearTimeout(p.t); if (p.dir != null) held = null; return p; };
cv.onpointerdown = e => { if (!S || $("game").hidden || ptr) return; if (S.demo) return open(S.i, true); try { cv.setPointerCapture(e.pointerId); } catch {} ptr = { x: e.clientX, y: e.clientY, dir: null, hold: false, id: e.pointerId }; };
cv.onpointermove = e => {
  const p = ptr; if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, far = Math.hypot(dx, dy);
  if (p.dir == null) { // Wisch erkannt
    if (far < SWIPE) return; p.dir = Scene.screenDir(dx, dy); press(p.dir);
    p.lx = e.clientX; p.ly = e.clientY; rest(p); return;
  }
  if (!p.hold) { if (Math.hypot(e.clientX - p.lx, e.clientY - p.ly) > 6) { p.lx = e.clientX; p.ly = e.clientY; rest(p); } return; }
  if (far > TURN) { const d = Scene.screenDir(dx, dy); p.x = e.clientX; p.y = e.clientY; if (d !== p.dir) { p.dir = held = d; pump(); } }
};
cv.onpointerup = e => { if (ptr && e.pointerId !== ptr.id) return; const p = lift(); if (p && p.dir == null) tap(e.clientX, e.clientY); };
cv.onpointercancel = e => { if (ptr && e.pointerId === ptr.id) lift(); };

/* ---------- Vollbild ---------- */
const doc = document.documentElement, fsNow = () => document.fullscreenElement || document.webkitFullscreenElement, fsCan = document.fullscreenEnabled || document.webkitFullscreenEnabled;
const fsApp = matchMedia("(display-mode:fullscreen)").matches && !fsNow(); // als App schon randlos gestartet
async function fsSet(on) { try { if (on && !fsNow()) await (doc.requestFullscreen ? doc.requestFullscreen({ navigationUI: "hide" }) : doc.webkitRequestFullscreen()); if (!on && fsNow()) await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); } catch {} fsShow(); }
function fsShow() { const on = !!fsNow(); doc.classList.toggle("full", on); $("s-fs").checked = on; for (const b of ["fs1", "fs2"]) { $(b).hidden = !fsCan || fsApp; $(b).setAttribute("aria-label", on ? "Vollbild beenden" : "Vollbild"); } $("fsr").hidden = !fsCan || fsApp; }
const fsPick = on => { store.set.full = on; save(); fsSet(on); };
$("fs1").onclick = $("fs2").onclick = () => fsPick(!fsNow()); $("s-fs").onchange = e => fsPick(e.target.checked);
for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, fsShow);
// Browser erlauben Vollbild nur nach einer Berührung: beim nächsten Start mit dem ersten Tippen wieder einschalten
if (store.set.full && fsCan && !fsApp) addEventListener("click", e => { if (!e.target.closest?.(".fs,#fsr")) fsSet(true); }, { once: true, capture: true });
fsShow();

const KEYS = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3, KeyA: 0, KeyD: 1, KeyW: 2, KeyS: 3 };
addEventListener("keydown", e => {
  if (document.querySelector("dialog[open]") || e.ctrlKey && e.code !== "KeyZ" && e.code !== "KeyY" || e.metaKey && e.code !== "KeyZ" || e.altKey) return;
  if (!$("levels").hidden) { if (e.key === "Escape") from(); return; } if ($("game").hidden) return;
  const d = KEYS[e.code]; if (S.demo) { if (d != null || e.key === "Escape") { e.preventDefault(); open(S.i, true); } return; }
  if (d != null) { e.preventDefault(); if (!e.repeat) { press(d); soft = false; held = d; } return; }
  const f = { z: back, y: forth, u: back, r: restart, t: hint, h: hint, v: turn, n: () => jump(1), p: () => jump(-1), backspace: back, escape: () => menu(true) }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); }
});
addEventListener("keyup", e => { if (KEYS[e.code] === held) held = null; }); addEventListener("blur", () => held = null);

/* ---------- Start ---------- */
sums(); pad();
const fail = t => { $("fail").hidden = false; $("fail").textContent = t; $("play").disabled = true; };
if (typeof THREE === "undefined") fail("Die Grafikbibliothek konnte nicht geladen werden. Bitte lade die Seite neu.");
else try {
  Scene.init(cv); Scene.quality(!!store.set.eco); Scene.region = hole; Scene.setView(1, true); if (location.hash === "#weiter") open(store.last, true); else { home(); if (location.hash === "#level") levels(); }
  // Zeichnet nur so oft wie nötig und hört ganz auf, wenn nichts passiert. Jede Eingabe weckt die Schleife.
  let last = 0, run = false;
  const covered = () => !$("levels").hidden || document.hidden || !!document.querySelector("dialog[open]") && !($("win").open && Scene.pace() === 60);
  const loop = t => {
    const f = window.__hold || covered() ? 0 : Scene.pace(); if (!f) { run = false; return; }
    requestAnimationFrame(loop); if (t - last < (f === 60 ? 10 : 1000 / f - 4)) return;
    const dt = Math.min(.1, Math.max(.001, (t - last) / 1000)); last = t; Scene.frame(dt);
  };
  const wake = () => { if (run) return; run = true; last = performance.now(); requestAnimationFrame(loop); };
  Scene.wake = wake; for (const n of ["pointerdown", "keydown", "focus"]) addEventListener(n, () => Scene.alive(), true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) Scene.alive(); }); for (const d of document.querySelectorAll("dialog")) d.addEventListener("close", () => Scene.alive()); Scene.alive();
  if (location.hash === "#debug") window.__game = { get S() { return S; }, open, go, finish, parse, Scene, hint, levels, home, back };
} catch (e) { console.error(e); fail("Dein Browser kann die 3D-Grafik (WebGL) gerade nicht anzeigen."); }
}
