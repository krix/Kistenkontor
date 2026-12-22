// Sokoban-Löser: läuft als Worker (Tipps) und liefert der Seite die Prüfung auf festsitzende Kisten.
// Richtungen: 0 links, 1 rechts, 2 hoch, 3 runter. Gegenrichtung = d ^ 1.
const Solver = (() => {
  // Brett -> kompakte Topologie: nur Bodenfelder, durchnummeriert
  function topo(L) {
    const { w, h, floor, goals } = L, id = new Int16Array(w * h).fill(-1), cells = [];
    for (let i = 0; i < w * h; i++) if (floor[i]) { id[i] = cells.length; cells.push(i); }
    const n = cells.length, D = [-1, 1, -w, w];
    const nb = D.map(d => Int16Array.from(cells, c => id[c + d] ?? -1));
    const G = goals.map(g => id[g]), isGoal = new Uint8Array(n);
    G.forEach(g => isGoal[g] = 1);
    // Schubdistanz jedes Feldes zu jedem Ziel (rückwärts gezogen)
    const dist = G.map(g => {
      const a = new Int16Array(n).fill(999), q = [g];
      a[g] = 0;
      for (const x of q) for (let d = 0; d < 4; d++) {
        const b = nb[d ^ 1][x];
        if (b < 0 || nb[d ^ 1][b] < 0 || a[b] < 999) continue;
        a[b] = a[x] + 1; q.push(b);
      }
      return a;
    });
    const dead = new Uint8Array(n);
    for (let c = 0; c < n; c++) dead[c] = dist.every(a => a[c] === 999) ? 1 : 0;
    return { n, nb, G, isGoal, dist, dead, id, cells };
  }

  // Ist die Kiste auf c dauerhaft blockiert, und liegt dabei eine Kiste neben den Zielen?
  function stuck(T, occ, c) {
    if (T.dead[c]) return true;
    const wall = new Set(), hit = [];
    const f = c => {
      if (wall.has(c)) return true;
      const mark = hit.length;
      wall.add(c);
      let ok = true;
      for (let ax = 0; ax < 4 && ok; ax += 2) {
        const a = T.nb[ax][c], b = T.nb[ax + 1][c];
        ok = a < 0 || b < 0 || wall.has(a) || wall.has(b) || (T.dead[a] && T.dead[b]) || (occ[a] && f(a)) || (occ[b] && f(b));
      }
      wall.delete(c);
      if (ok) hit.push(c); else hit.length = mark;
      return !!ok;
    };
    return f(c) && hit.some(x => !T.isGoal[x]);
  }

  // Bestensuche über Schübe. ok: true gelöst, false bewiesen unlösbar, null Limit erreicht
  function solve(T, boxes, player, limit = 600000) {
    const { n, nb, G, isGoal, dist, dead } = T, k = boxes.length;
    const pos = new Uint8Array((limit + 64) * k), rep = new Uint8Array(limit + 64), par = new Int32Array(limit + 64),
      mv = new Uint16Array(limit + 64), cost = new Uint16Array(limit + 64), pl = new Uint8Array(limit + 64);
    const size = 1 << 21, table = new Int32Array(size).fill(-1);
    const occ = new Uint8Array(n), reach = new Int32Array(n), q = new Uint8Array(n), buckets = [];
    let stamp = 0, count = 0, low = 0;
    const flood = p => {
      stamp++; let a = 0, b = 1, m = p; q[0] = p; reach[p] = stamp;
      while (a < b) { const c = q[a++]; if (c < m) m = c;
        for (let d = 0; d < 4; d++) { const e = nb[d][c]; if (e >= 0 && !occ[e] && reach[e] !== stamp) { reach[e] = stamp; q[b++] = e; } } }
      return m;
    };
    const dp = new Int16Array(1 << k);
    const heur = B => { // günstigste Zuordnung Kiste -> Ziel
      dp.fill(9999); dp[0] = 0;
      for (let s = 0; s < (1 << k) - 1; s++) {
        if (dp[s] > 9000) continue;
        let i = 0; for (let x = s; x; x &= x - 1) i++;
        for (let g = 0; g < k; g++) if (!(s >> g & 1)) {
          const v = dist[g][B[i]]; if (v < 999 && dp[s] + v < dp[s | 1 << g]) dp[s | 1 << g] = dp[s] + v;
        }
      }
      return dp[(1 << k) - 1];
    };
    const add = (B, p, r, parent, move, g) => {
      let hsh = r * 2654435761 | 0;
      for (let i = 0; i < k; i++) hsh = Math.imul(hsh ^ B[i], 16777619) ^ hsh >>> 13;
      let s = (hsh ^ hsh >>> 15) & size - 1;
      for (; table[s] >= 0; s = s + 1 & size - 1) {
        const o = table[s]; if (rep[o] !== r) continue;
        let same = true; for (let i = 0; i < k; i++) if (pos[o * k + i] !== B[i]) { same = false; break; }
        if (same) return;
      }
      const v = heur(B); if (v > 9000) return;
      const id = count++; table[s] = id;
      for (let i = 0; i < k; i++) pos[id * k + i] = B[i];
      rep[id] = r; pl[id] = p; par[id] = parent; mv[id] = move; cost[id] = g;
      const f = g + 3 * v; (buckets[f] ||= []).push(id); if (f < low) low = f;
    };
    const start = [...boxes].sort((a, b) => a - b);
    start.forEach(b => occ[b] = 1);
    if (start.some(b => stuck(T, occ, b))) return { ok: false };
    add(start, player, flood(player), -1, 0, 0);
    start.forEach(b => occ[b] = 0);
    const B = new Array(k);
    let f = 0;
    while (f < buckets.length) {
        if (!buckets[f]?.length) { f++; continue; }
        low = f;
        const id = buckets[f].pop(), cur = Array.from(pos.subarray(id * k, id * k + k));
        if (cur.every(b => isGoal[b])) {
          const out = []; for (let x = id; par[x] >= 0; x = par[x]) out.push({ from: mv[x] >> 2, dir: mv[x] & 3 });
          return { ok: true, pushes: out.reverse(), nodes: count };
        }
        cur.forEach(b => occ[b] = 1);
        flood(pl[id]); const here = stamp, can = [];
        for (let i = 0; i < k; i++) for (let d = 0; d < 4; d++) {
          const from = nb[d ^ 1][cur[i]], to = nb[d][cur[i]];
          if (from >= 0 && to >= 0 && reach[from] === here && !occ[to] && !dead[to]) can.push(i, d, to);
        }
        for (let j = 0; j < can.length; j += 3) {
          const b = cur[can[j]], to = can[j + 2];
          occ[b] = 0; occ[to] = 1;
          if (!stuck(T, occ, to)) {
            let m = 0, put = false;
            for (let i = 0; i < k; i++) { if (i === can[j]) continue; if (!put && cur[i] > to) { B[m++] = to; put = true; } B[m++] = cur[i]; }
            if (!put) B[m] = to;
            add(B, b, flood(b), id, b << 2 | can[j + 1], cost[id] + 1);
          }
          occ[to] = 0; occ[b] = 1;
        }
        cur.forEach(b => occ[b] = 0);
        if (count > limit) return { ok: null };
        f = low; // Nachfolger können in kleineren Fächern liegen
    }
    return { ok: false, nodes: count };
  }
  return { topo, stuck, solve };
})();

// Worker-Teil: Tipp zur aktuellen Stellung; ist sie verloren, die letzte lösbare Stellung per Halbierung suchen
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  onmessage = e => {
    const { id, level, states } = e.data, T = Solver.topo(level);
    const run = s => Solver.solve(T, s.b.map(c => T.id[c]), T.id[s.p]);
    const last = states.length - 1, r = run(states[last]);
    if (r.ok) return postMessage({ id, ok: true, from: T.cells[r.pushes[0].from], dir: r.pushes[0].dir, left: r.pushes.length });
    if (r.ok === null) return postMessage({ id, ok: null });
    let lo = 0, hi = last; // states[0] (Anfang) ist immer lösbar
    while (hi - lo > 1) { const m = lo + hi >> 1; if (run(states[m]).ok) lo = m; else hi = m; }
    postMessage({ id, ok: false, back: lo });
  };
}
if (typeof module !== "undefined") module.exports = Solver;
