// 2.5D-Darstellung: echte 3D-Körper, fest geneigte Kamera. Alles wird im Code modelliert, keine Bilddateien.
const WORLDS = [
  { name: "Backsteinspeicher", hint: "Zum Warmwerden", back: "#1f7a78", deep: "#0d4547", ink: "#fff6e3", pop: "#ffd166", popInk: "#3b2408",
    wall: "#b14a33", wallKind: "brick", cap: "#d9c29a", floor: "#c99b66", floorKind: "planks", ground: "cobble", mark: "#fff9ea",
    crate: "wood", c1: "#e3a34d", c2: "#b9742c", done1: "#4fc3b0", done2: "#1f8d80", sym: "anchor", props: ["barrel", "bollard"], light: "#fff1d8", sky: "#dff4ff" },
  { name: "Teekontor", hint: "Drei bis vier Kisten", back: "#e2a92f", deep: "#8a5a08", ink: "#2c1c05", bt: "#ffe2a0", pop: "#b5322b", popInk: "#fff4e0",
    wall: "#1f6a55", wallKind: "panel", cap: "#d8c79c", floor: "#a9bf9c", floorKind: "tile", ground: "tiles", mark: "#b5322b",
    crate: "tea", c1: "#d59c5c", c2: "#e8ecea", done1: "#d4473c", done2: "#ffe2a8", sym: "leaf", props: ["sack", "plant"], light: "#fff3da", sky: "#fff7e0" },
  { name: "Eishaus", hint: "Umwege einplanen", back: "#2b6cb8", deep: "#123c70", ink: "#f4fbff", pop: "#ff7d5c", popInk: "#36110a",
    wall: "#a9dcf0", wallKind: "ice", cap: "#eef8fd", floor: "#86bfe0", floorKind: "frost", ground: "snow", mark: "#0f3a6b",
    crate: "fish", c1: "#ff8a66", c2: "#e35f3c", done1: "#ffe066", done2: "#e8b522", sym: "", props: ["snow", "ice"], light: "#ffffff", sky: "#cfeaff" },
  { name: "Gewürzboden", hint: "Reihenfolge zählt", back: "#8f1f3c", deep: "#4f0c1f", ink: "#fff0d6", pop: "#f4b63c", popInk: "#3a1a04",
    wall: "#e0a030", wallKind: "plaster", cap: "#ecc98a", floor: "#c8683f", floorKind: "tile", ground: "rug", mark: "#fff3cf",
    crate: "chest", c1: "#6e3d28", c2: "#e2b04a", done1: "#4d9a53", done2: "#f6e27a", sym: "star", props: ["spice", "spice"], light: "#ffe9c4", sky: "#ffe0d0" },
  { name: "Containerhafen", hint: "Fünf bis sechs Kisten", back: "#e4572e", deep: "#8d2a0f", ink: "#fff6ef", pop: "#1f3f8f", popInk: "#ffffff",
    wall: "#a5adad", wallKind: "concrete", cap: "#bcc4c4", floor: "#4d565b", floorKind: "asphalt", ground: "lanes", mark: "#ffd92e",
    crate: "container", c1: "#2f6fe0", c2: "#1d4aa6", done1: "#27b37a", done2: "#148257", sym: "arrows", props: ["cone", "tank"], light: "#fffaf0", sky: "#eaf2ff" },
  { name: "Nachtschicht", hint: "Nur für Ausgeschlafene", back: "#3a2a6b", deep: "#1b1140", ink: "#f3ecff", pop: "#7ef0d4", popInk: "#0d2f2b",
    wall: "#6b54a8", wallKind: "brick", cap: "#8f79c9", floor: "#4a3f7c", floorKind: "tile", ground: "cobble", mark: "#7ef0d4",
    crate: "wood", c1: "#e08a5c", c2: "#a9532f", done1: "#7ef0d4", done2: "#2fb79b", sym: "moon", props: ["lantern", "barrel"], light: "#c9c2ff", sky: "#8f83d8", night: true },
];

const Scene = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let R, scene, cam, sun, hemi, fill, root, world, L, hero, boxes = [], halo = null, bits, hintMesh, ro, region = null, dpr = 1, cut = 1, save = false, wake = null, quiet = 0, seen = 0, shadows = true, turnErr = 0;
  const touch = () => { quiet = performance.now(); shadows = true; wake?.(); }; // etwas hat sich geändert: neu zeichnen, falls die Schleife schläft
  let view = { yaw: 0, el: 57 }, goalView = { yaw: 0, el: 57 }, sway = 0, now = 0, props = [];
  const INSET = .46, VIEWS = [{ yaw: 0, el: 60 }, { yaw: 32, el: 50 }, { yaw: 0, el: 86 }];
  const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const rnd = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 1 | seed), seed ^= seed + Math.imul(seed ^ seed >>> 7, 61 | seed), ((seed ^ seed >>> 14) >>> 0) / 4294967296);
  const shade = (c, k) => { const a = new T.Color(c); k < 0 ? a.lerp(new T.Color("#000"), -k) : a.lerp(new T.Color("#fff"), k); return "#" + a.getHexString(); };

  /* ---------- Texturen ---------- */
  const texCache = {};
  function paint(key, size, draw, repeat = true) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement("canvas"); c.width = c.height = size;
    draw(c.getContext("2d"), size, rnd(key.length * 977 + key.charCodeAt(0) * 31));
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    return texCache[key] = t;
  }
  const speck = (g, s, r, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`; const q = 1 + r() * s / 130; g.fillRect(r() * s, r() * s, q, q); } };
  const rr = (g, x, y, w, h, q) => { g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
  const planks = (base, n) => (g, s, r) => {
    const h = s / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = shade(base, (r() - .5) * .22); g.fillRect(0, i * h, s, h);
      for (let k = 0; k < 16; k++) {
        const y = i * h + r() * h, a = 1 + r() * 4, p = r() * TAU;
        g.strokeStyle = r() < .7 ? `rgba(60,25,0,${.05 + r() * .14})` : `rgba(255,240,200,${.05 + r() * .12})`; g.lineWidth = .6 + r() * 2.4;
        g.beginPath(); for (let x = 0; x <= s; x += s / 24) g.lineTo(x, Math.min(i * h + h - 3, Math.max(i * h + 3, y + Math.sin(x / s * TAU + p) * a))); g.stroke();
      }
      if (r() < .6) { const x = r() * s, y = i * h + h * (.3 + r() * .4); for (let k = 5; k > 0; k--) { g.strokeStyle = "rgba(60,25,0,.22)"; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, k * s / 90, k * s / 200, 0, 0, TAU); g.stroke(); } }
      g.fillStyle = "rgba(30,10,0,.6)"; g.fillRect(0, i * h, s, s / 130); g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(0, i * h + s / 130, s, s / 200);
    }
  };
  const brick = (base, joint) => (g, s, r) => {
    g.fillStyle = joint; g.fillRect(0, 0, s, s); const rows = 8, h = s / rows, w = s / 3;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 3; x++) {
      const o = y % 2 ? w / 2 : 0, col = shade(base, (r() - .55) * .36), d = s / 90;
      for (const dx of x < 0 ? [0, s] : [0]) { g.fillStyle = col; rr(g, x * w + o + d + dx, y * h + d, w - 2 * d, h - 2 * d, s / 110); g.fillStyle = "rgba(255,255,255,.13)"; g.fillRect(x * w + o + 2 * d + dx, y * h + d, w - 4 * d, s / 150); }
    }
    speck(g, s, r, 1500, .12);
  };
  const flat = (base, a = .1, n = 2600) => (g, s, r) => { g.fillStyle = base; g.fillRect(0, 0, s, s); speck(g, s, r, n, a); };
  const blotch = (base, k) => (g, s, r) => {
    flat(base, .06)(g, s, r);
    for (let i = 0; i < 26; i++) { const x = r() * s, y = r() * s, q = s * (.05 + r() * .16); for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { const m = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q), c = i % 2 ? "255,255,255" : "0,30,60"; m.addColorStop(0, `rgba(${c},${k})`); m.addColorStop(1, `rgba(${c},0)`); g.fillStyle = m; g.fillRect(x + dx - q, y + dy - q, 2 * q, 2 * q); } }
  };
  const KIND = {
    brick: w => brick(w.wall, shade(w.wall, .45)),
    panel: w => (g, s, r) => { flat(w.wall, .06)(g, s, r); for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(i * s / 4, 0, s / 60, s); g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(i * s / 4 + s / 60, 0, s / 90, s); } },
    ice: w => (g, s, r) => { blotch(w.wall, .3)(g, s, r); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = s / 70; for (let y = 0; y < 4; y++) { g.beginPath(); g.moveTo(0, y * s / 4); g.lineTo(s, y * s / 4); g.stroke(); for (let x = 0; x < 2; x++) { const q = (x + (y % 2) / 2) * s / 2 + s / 9; g.beginPath(); g.moveTo(q, y * s / 4); g.lineTo(q, (y + 1) * s / 4); g.stroke(); } } },
    plaster: w => blotch(w.wall, .16),
    concrete: w => (g, s, r) => { blotch(w.wall, .14)(g, s, r); g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 0, s / 80, s); for (const x of [.25, .75]) for (const y of [.18, .68]) { g.beginPath(); g.arc(x * s, y * s, s / 50, 0, TAU); g.fill(); } },
    coping: w => (g, s, r) => {
      if (w.wallKind === "ice") return blotch(w.cap, .1)(g, s, r);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = shade(w.cap, (r() - .6) * .16); g.fillRect(x * s / 2, y * s / 2, s / 2, s / 2); }
      speck(g, s, r, 2600, .1);
      for (const k of [0, .5]) { g.fillStyle = shade(w.cap, -.42); g.fillRect(k * s, 0, s / 64, s); g.fillRect(0, k * s, s, s / 64); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(k * s + s / 64, 0, s / 128, s); g.fillRect(0, k * s + s / 64, s, s / 128); }
    },
    planks: w => planks(w.floor, 4), tile: w => blotch(w.floor, .1), frost: w => blotch(w.floor, .3), asphalt: w => flat(w.floor, .22, 6000),
    cobble: w => (g, s, r) => { g.fillStyle = shade(w.back, -.22); g.fillRect(0, 0, s, s); const n = 6, q = s / n; for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) { const o = y % 2 ? q / 2 : 0, c = shade(w.back, (r() - .55) * .15); for (const dx of x < 0 ? [0, s] : [0]) { g.fillStyle = c; rr(g, x * q + o + 5 + dx, y * q + 5, q - 10, q - 10, q * .28); } } },
    tiles: w => (g, s) => { g.fillStyle = w.back; g.fillRect(0, 0, s, s); const q = s / 2; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = shade(w.back, (x + y) % 2 ? .1 : -.07); g.save(); g.translate(x * q + q / 2, y * q + q / 2); g.rotate(Math.PI / 4); g.fillRect(-q * .33, -q * .33, q * .66, q * .66); g.fillStyle = shade(w.back, (x + y) % 2 ? -.07 : .1); g.fillRect(-q * .12, -q * .12, q * .24, q * .24); g.restore(); } },
    snow: w => blotch(w.back, .12),
    rug: w => (g, s) => { g.fillStyle = w.back; g.fillRect(0, 0, s, s); for (let k = 0; k < 4; k++) { const x = (k % 2 + .5) * s / 2, y = ((k >> 1) + .5) * s / 2; for (let i = 0; i < 8; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 4); g.fillStyle = i % 2 ? shade(w.back, .13) : shade(w.back, -.2); g.beginPath(); g.ellipse(0, -s * .12, s * .035, s * .085, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = shade(w.back, .2); g.beginPath(); g.arc(x, y, s * .03, 0, TAU); g.fill(); } },
    lanes: w => (g, s, r) => { flat(w.back, .06)(g, s, r); g.save(); g.translate(s / 2, s / 2); g.fillStyle = shade(w.back, .16); g.fillRect(-s / 2, -s / 90, s, s / 45); g.fillRect(-s / 90, -s / 2, s / 45, s); g.fillStyle = shade(w.back, -.1); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillRect(s * .12, s * .12, s * .2, s * .03); g.fillRect(s * .12, s * .12, s * .03, s * .2); } g.restore(); },
  };
  const wtex = (w, part, kind) => paint(WORLDS.indexOf(w) + part + kind, 512, KIND[kind](w));

  function symbol(sym, ink) {
    return paint("sym" + sym + ink, 256, (g, s) => {
      g.translate(s / 2, s / 2); g.scale(s / 100, s / 100); g.strokeStyle = g.fillStyle = ink; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round";
      const p = (...a) => { g.beginPath(); for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.stroke(); };
      if (sym === "check") { g.lineWidth = 14; p(-26, 2, -8, 20, 27, -20); }
      if (sym === "anchor") { g.beginPath(); g.arc(0, -25, 7, 0, TAU); g.stroke(); p(0, -17, 0, 30); p(-13, -6, 13, -6); g.beginPath(); g.arc(0, 4, 26, .25, Math.PI - .25); g.stroke(); }
      if (sym === "leaf") { g.rotate(.6); g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(30, -12, 24, 22, 0, 30); g.bezierCurveTo(-24, 22, -30, -12, 0, -32); g.fill(); g.globalCompositeOperation = "destination-out"; g.lineWidth = 5; p(0, -16, 0, 30); p(0, 4, 11, -7); p(0, 14, -11, 2); }
      if (sym === "star") { for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.ellipse(0, -19, 5.5, 14, 0, 0, TAU); g.fill(); } }
      if (sym === "arrows") { p(-16, 26, -16, -24); p(-27, -12, -16, -25, -5, -12); p(16, 26, 16, -24); p(5, -12, 16, -25, 27, -12); }
      if (sym === "moon") { g.beginPath(); g.arc(0, 0, 27, 0, TAU); g.fill(); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(13, -8, 23, 0, TAU); g.fill(); }
    }, false);
  }

  /* ---------- Geometrie ---------- */
  const rboxK = (...a) => rbox(...a);
  function rbox(w, h, d, r = .04, k = 2) { // Quader mit echten runden Kanten
    const g = new T.BoxGeometry(1, 1, 1, 2 * k + 1, 2 * k + 1, 2 * k + 1), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, H = [w / 2, h / 2, d / 2], n = 2 * k + 1;
    const v = V(), q = V();
    for (let i = 0; i < P.count; i++) {
      const fx = N.getX(i), fy = N.getY(i), a = [P.getX(i), P.getY(i), P.getZ(i)].map((c, j) => { const m = Math.round((c + .5) * n), o = H[j]; return m <= k ? -o + r * m / k : o - r * (n - m) / k; });
      v.set(...a); q.set(...a.map((c, j) => Math.max(-H[j] + r, Math.min(H[j] - r, c))));
      v.sub(q); if (v.lengthSq() < 1e-9) v.set(fx, fy, N.getZ(i)); v.normalize();
      P.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); N.setXYZ(i, v.x, v.y, v.z);
      Math.abs(fx) > .5 ? U.setXY(i, a[2] / d + .5, a[1] / h + .5) : Math.abs(fy) > .5 ? U.setXY(i, a[0] / w + .5, a[2] / d + .5) : U.setXY(i, a[0] / w + .5, a[1] / h + .5);
    }
    return g;
  }
  function merge(parts) { // [[Geometrie, x,y,z, rx,ry,rz], …] -> eine Geometrie
    const pos = [], nor = [], uv = [], idx = [], m = new T.Matrix4(), nm = new T.Matrix3(), v = V(), e = new T.Euler();
    for (const [g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
      const o = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z); nm.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm); nor.push(v.x, v.y, v.z); uv.push(U.getX(i), U.getY(i)); }
      if (g.index) for (const i of g.index.array) idx.push(o + i); else for (let i = 0; i < P.count; i++) idx.push(o + i);
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  function outline(on, w, h) { // Umriss verbundener Felder als Pfade mit runden Ecken
    const E = new Map(), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on(x, y), add = (a, b, c, d) => { const k = a + "," + b; E.has(k) ? E.get(k).push([c, d]) : E.set(k, [[c, d]]); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) {
      if (!at(x, y - 1)) add(x, y, x + 1, y); if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
    const loops = [];
    while (E.size) {
      const [k0] = E.keys(); let [x, y] = k0.split(",").map(Number), dx = 0, dy = 0; const pts = [];
      for (;;) {
        const k = x + "," + y, o = E.get(k); if (!o) break;
        let i = o.findIndex(([a, b]) => a - x === -dy && b - y === dx); if (i < 0) i = 0;
        const [a, b] = o.splice(i, 1)[0]; if (!o.length) E.delete(k);
        if (a - x !== dx || b - y !== dy) pts.push([x, y]);
        dx = a - x; dy = b - y; x = a; y = b;
      }
      if (pts.length > 1) { const [p, q, z] = [pts[0], pts[1], pts.at(-1)]; if ((p[0] === q[0] && p[0] === z[0]) || (p[1] === q[1] && p[1] === z[1])) pts.shift(); }
      loops.push({ pts, area: pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) });
    }
    return loops;
  }
  function shapes(on, w, h, r, inset = 0, isVoid = null) {
    const loops = outline(on, w, h), X = x => x - w / 2, Y = y => h / 2 - y;
    if (inset) for (const l of loops) { // Kanten nach außen hin einrücken, zum Boden hin exakt lassen
      const off = l.pts.map((p, i) => { const q = l.pts[(i + 1) % l.pts.length], dx = Math.sign(q[0] - p[0]), dy = Math.sign(q[1] - p[1]), cx = Math.floor(p[0] + dx * .5 + dy * .5), cy = Math.floor(p[1] + dy * .5 - dx * .5); return isVoid(cx, cy) ? [-dy * inset, dx * inset] : [0, 0]; });
      l.pts = l.pts.map((p, i) => { const a = off.at(i - 1), b = off[i]; return [p[0] + a[0] + b[0], p[1] + a[1] + b[1]]; });
    }
    const trace = (S, pts) => {
      pts.forEach((p, i) => {
        const a = pts.at(i - 1), b = pts[(i + 1) % pts.length], u = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])], v = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])];
        S[i ? "lineTo" : "moveTo"](X(p[0] - u[0] * r), Y(p[1] - u[1] * r)); S.quadraticCurveTo(X(p[0]), Y(p[1]), X(p[0] + v[0] * r), Y(p[1] + v[1] * r));
      }); S.closePath(); return S;
    };
    const outs = loops.filter(l => l.area > 0).map(l => ({ l, s: trace(new T.Shape(), l.pts) }));
    for (const o of loops.filter(l => l.area < 0)) {
      const [px, py] = o.pts[0], inside = P => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > py + .01 !== e > py + .01 && px + .01 < (d - a) * (py + .01 - b) / (e - b) + a) c = !c; } return c; };
      const host = outs.filter(q => inside(q.l.pts)).sort((a, b) => a.l.area - b.l.area)[0]; host?.s.holes.push(trace(new T.Path(), o.pts));
    }
    return outs.map(o => o.s);
  }
  const slab = (S, h, bevel, grow = 0) => { const g = new T.ExtrudeGeometry(S, { depth: h - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: grow - bevel, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, bevel); g.rotateX(-Math.PI / 2); return g; };

  // Jedes Material gibt es nur einmal. Teures PBR nur, wo es glänzt; alles Matte rechnet mit Lambert.
  const pool = new Map(), key = o => JSON.stringify(o, (k, v) => v?.isTexture ? v.uuid : v);
  const pooled = (kind, o) => { const k = kind.name + key(o); if (!pool.has(k)) pool.set(k, new kind(o)); return pool.get(k); };
  const std = (o, fresh) => {
    const metal = (o.metalness || 0) > .4, gloss = metal || (o.roughness ?? .75) < .35, kind = gloss ? T.MeshStandardMaterial : T.MeshLambertMaterial, q = { ...o };
    if (gloss) q.envMapIntensity = metal ? .9 : .32; else { delete q.roughness; delete q.metalness; delete q.envMapIntensity; }
    return fresh ? new kind(q) : pooled(kind, q);
  };
  const basic = o => pooled(T.MeshBasicMaterial, o);
  const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = cast; q.receiveShadow = true; return q; };
  // Starre Teile einer Gruppe zusammenlegen: einfarbige in ein Netz mit Eckpunktfarben, der Rest je Material
  function bake(group, keep = []) {
    group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), sets = new Map(), old = [], v = V(), m = new T.Matrix4(), nm = new T.Matrix3();
    (function walk(o) { if (keep.includes(o)) return; if (o.isMesh && !o.isInstancedMesh) { const a = o.material, plain = a.isMeshLambertMaterial && !a.map && !a.transparent && a.side === T.FrontSide && !a.emissive.getHex(), k = (plain ? "farbe" : a.uuid) + o.castShadow; if (!sets.has(k)) sets.set(k, { plain, mat: a, cast: o.castShadow, list: [] }); sets.get(k).list.push(o); old.push(o); } o.children.forEach(walk); })(group);
    for (const { plain, mat, cast, list } of sets.values()) {
      const pos = [], nor = [], uv = [], col = [], idx = [];
      for (const o of list) {
        const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, b = pos.length / 3, c = o.material.color; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m);
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); if (plain) col.push(c.r, c.g, c.b); else uv.push(U.getX(i), U.getY(i)); }
        if (g.index) for (const i of g.index.array) idx.push(b + i); else for (let i = 0; i < P.count; i++) idx.push(b + i);
      }
      const g = new T.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); A("position", pos, 3); A("normal", nor, 3); plain ? A("color", col, 3) : A("uv", uv, 2); g.setIndex(idx);
      group.add(mesh(g, plain ? pooled(T.MeshLambertMaterial, { vertexColors: true }) : mat, 0, 0, 0, cast));
    }
    old.forEach(o => o.removeFromParent()); return group;
  }

  /* ---------- Kisten ---------- */
  const G = {};
  function geo() { const rbox = (w, h, d, r) => rboxK(w, h, d, r, 1);
    const b = .07, e = .355, beam = rbox(.81, .12, .12, .028), bars = [];
    for (const y of [e + .41, .41 - e]) { bars.push([beam, 0, y, e], [beam, 0, y, -e], [beam, e, y, 0, 0, Math.PI / 2], [beam, -e, y, 0, 0, Math.PI / 2]); }
    const post = rbox(.13, .7, .13, .028); for (const x of [e, -e]) for (const z of [e, -e]) bars.push([post, x, .41, z]);
    const dia = rbox(.78, .1, .05, .018);
    G.core = rbox(.74, .74, .74, .02); G.full = rbox(.82, .78, .82, .045);
    G.frame = merge(bars);
    G.frameX = merge([...bars, [dia, 0, .41, .375, 0, 0, .74], [dia, 0, .41, -.375, 0, 0, .74], [dia, .375, .41, 0, 0, Math.PI / 2, .74], [dia, -.375, .41, 0, 0, Math.PI / 2, .74]]);
    const k = rbox(.2, .2, .2, .03, 2), strip = rbox(.84, .035, .07, .012, 2), cs = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cs.push([k, x * .322, .41 + y * .302, z * .322]);
    for (const y of [.035, .785]) for (const s of [-1, 1]) cs.push([strip, 0, y, s * .39], [strip, s * .39, y, 0, 0, Math.PI / 2]);
    G.corners = merge(cs);
    const band = [], bv = rbox(.09, .8, .86, .015, 2);
    for (const x of [-.24, .24]) band.push([bv, x, .41, 0]);
    band.push([rbox(.2, .2, .05, .02, 2), 0, .52, .42], [rbox(.86, .05, .86, .015, 2), 0, .6, 0]);
    G.bands = merge(band);
    const ribs = [], rv = rbox(.045, .6, .05, .015, 2); for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) ribs.push([rv, i * .095, .41, s * .395], [rv, s * .395, .41, i * .095, 0, Math.PI / 2]);
    for (let i = -3; i <= 3; i++) ribs.push([rbox(.045, .04, .62, .012, 2), i * .095, .8, 0]);
    G.ribs = merge(ribs);
    const sl = [], s1 = rbox(.8, .17, .05, .02); for (const y of [.14, .37, .6]) sl.push([s1, 0, y, .375], [s1, 0, y, -.375], [s1, .375, y, 0, 0, Math.PI / 2], [s1, -.375, y, 0, 0, Math.PI / 2]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) sl.push([rbox(.1, .74, .1, .025), x * .34, .38, z * .34]);
    G.slats = merge(sl);
    const body = new T.SphereGeometry(.1, 16, 10); body.scale(2.1, .75, 1); const tail = new T.ConeGeometry(.085, .14, 4); tail.rotateZ(-Math.PI / 2); tail.scale(1, 1.2, .35);
    G.fish = merge([[body, .02, .66, -.17, 0, .3], [tail, -.2, .66, -.1, 0, .3], [body, -.02, .68, .03, 0, Math.PI - .15], [tail, .21, .68, .06, 0, Math.PI - .15], [body, .03, .66, .22, 0, -.2], [tail, -.2, .66, .17, 0, -.2]]);
    const ic = [], rr = rnd(5); for (let i = 0; i < 26; i++) ic.push([rbox(.1, .1, .1, .02, 1), (rr() - .5) * .58, .57 + rr() * .04, (rr() - .5) * .58, rr() * 3, rr() * 3, 0]);
    G.crumbs = merge(ic);
    G.blob = new T.PlaneGeometry(1.3, 1.3); G.blob.rotateX(-Math.PI / 2);
    G.sym = new T.PlaneGeometry(.5, .5); G.sym.rotateX(-Math.PI / 2);
  }
  const blobTex = () => paint("blob", 128, (g, s) => { const m = g.createRadialGradient(s / 2, s / 2, s * .2, s / 2, s / 2, s / 2); m.addColorStop(0, "rgba(0,0,0,.55)"); m.addColorStop(.55, "rgba(0,0,0,.28)"); m.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = m; g.fillRect(0, 0, s, s); }, false);
  const blob = () => { const m = new T.Mesh(G.blob, basic({ map: blobTex(), transparent: true, depthWrite: false })); m.position.y = .008; m.renderOrder = 2; return m; };

  const crateCache = {}, crateMats = w => crateCache[w.name] ||= makeCrateMats(w);
  function makeCrateMats(w) {
    const i = WORLDS.indexOf(w), set = (a, b, d) => {
      const wood = (c, n) => { const t = paint(i + "wood" + c + n, 512, planks(c, n)); return std({ map: t, bumpMap: t, bumpScale: 1.2 }, true); };
      const glow = d && w.night ? { emissive: a, emissiveIntensity: .55 } : {};
      switch (w.crate) {
        case "tea": return { core: wood(a, 4), frame: std({ color: b, metalness: .75, roughness: .32 }), ink: d ? "#fff3d8" : "#6b3d14" };
        case "fish": { const m = wood(b, 1); m.map = null; m.color.set(a); return { core: std({ color: shade(b, -.45) }), frame: m }; }
        case "chest": return { core: wood(a, 3), frame: std({ color: b, metalness: .8, roughness: .3 }), ink: b };
        case "container": return { core: std({ color: a, roughness: .5, metalness: .15 }), frame: std({ color: a, roughness: .45, metalness: .15 }), post: std({ color: b, roughness: .5, metalness: .2 }), ink: "#ffffff" };
        default: { const m = wood(b, 1); if (d) Object.assign(m, { emissive: new T.Color(b), emissiveIntensity: w.night ? .6 : 0 }); const c = wood(a, 4); if (d && w.night) { c.emissive.set(a); c.emissiveIntensity = .35; } return { core: c, frame: m, ink: d ? "#ffffff" : "#5a2c08" }; }
      }
    };
    return [set(w.c1, w.c2, false), set(w.done1, w.done2, true)];
  }
  function makeCrate(w, M) {
    const g = new T.Group(), parts = [], add = (geo, slot, y = 0) => { const m = mesh(geo, M[0][slot], 0, y, 0); parts.push([m, slot]); g.add(m); return m; };
    let top = .79;
    if (w.crate === "wood") { add(G.core, "core", .41); add(G.frameX, "frame"); top = .785; }
    if (w.crate === "tea") { add(G.full, "core", .41); add(G.corners, "frame"); top = .807; }
    if (w.crate === "chest") { add(G.full, "core", .41); add(G.bands, "frame"); top = .815; }
    if (w.crate === "container") { add(G.core, "core", .41); add(G.ribs, "frame"); add(G.frame, "post"); top = .827; }
    if (w.crate === "fish") { const c = add(G.core, "core", .19); c.scale.set(.98, 1, .98); add(G.slats, "frame"); g.add(mesh(G.crumbs, std({ color: "#eefaff", roughness: .25 })), mesh(G.fish, std({ color: "#8fb0c4", metalness: .55, roughness: .28 }))); top = .79; }
    const s = new T.Mesh(G.sym); s.position.y = top; s.renderOrder = 3; g.add(s, blob());
    let was = null;
    g.userData.done = d => {
      if (d === was) return; was = d; const m = M[d ? 1 : 0]; parts.forEach(([q, k]) => q.material = m[k]);
      const sy = d ? "check" : w.sym; s.visible = !!sy && !(w.crate === "fish" && !d); if (sy) s.material = basic({ map: symbol(sy, m.ink || shade(w.done2, -.55)), transparent: true, depthWrite: false, opacity: .9, polygonOffset: true, polygonOffsetFactor: -2 });
      if (w.crate === "fish") s.position.y = .84;
    };
    g.userData.done(false); return g;
  }

  /* ---------- Figur: Quartiersmann mit Mütze, Bart und Fischerhemd ---------- */
  function makeHero() {
    const g = new T.Group(), body = new T.Group(), skin = std({ color: "#f0b48c", roughness: .6 }), navy = std({ color: "#1d3a6e" }), denim = std({ color: "#33599b" }), white = std({ color: "#fbfaf5", roughness: .9 }), boot = std({ color: "#4a2a1a", roughness: .5 }), dark = std({ color: "#1c1410" }), brass = std({ color: "#f0bf4c" });
    const shirt = std({ map: paint("shirt", 256, (c, s) => { c.fillStyle = "#fbfaf5"; c.fillRect(0, 0, s, s); c.fillStyle = "#2a4f94"; for (let i = 0; i < 6; i++) c.fillRect(0, i * s / 6, s, s / 13); }) });
    const limb = (geoU, mat, x, y, endGeo, endMat, len) => { const p = new T.Group(); p.position.set(x, y, 0); p.add(mesh(geoU, mat, 0, -len / 2, 0), mesh(endGeo, endMat, 0, -len, 0)); return p; };
    const leg = new T.CapsuleGeometry(.075, .1, 4, 12), arm = new T.CapsuleGeometry(.055, .13, 4, 12), foot = rbox(.15, .1, .22, .045), hand = new T.SphereGeometry(.062, 14, 10);
    foot.translate(0, 0, .03);
    const lL = limb(leg, denim, -.095, .26, foot, boot, .2), lR = limb(leg, denim, .095, .26, foot, boot, .2);
    const torso = new T.SphereGeometry(.2, 24, 18); torso.scale(1.02, 1.08, .88);
    body.add(mesh(torso, shirt, 0, .44, 0));
    const bib = new T.SphereGeometry(.206, 24, 12, 0, TAU, Math.PI * .5, Math.PI * .5); bib.scale(1.03, 1.05, .91); body.add(mesh(bib, denim, 0, .44, 0));
    const front = rbox(.2, .17, .05, .02); body.add(mesh(front, denim, 0, .47, .16)); for (const x of [-.075, .075]) { body.add(mesh(new T.SphereGeometry(.016, 8, 8), brass, x, .535, .188)); const st = mesh(new T.TorusGeometry(.175, .02, 8, 24, Math.PI), denim, x, .47, 0); st.rotation.y = Math.PI / 2; st.scale.set(1, .98, 1); body.add(st); }
    const aL = limb(arm, shirt, -.215, .54, hand, skin, .2), aR = limb(arm, shirt, .215, .54, hand, skin, .2); body.add(aL, aR);
    const head = new T.Group(); head.position.y = .74;
    head.add(mesh(new T.SphereGeometry(.172, 26, 20), skin));
    const beard = new T.SphereGeometry(.18, 24, 14, 0, TAU, Math.PI * .56, Math.PI * .44); head.add(mesh(beard, white, 0, .005, .012));
    const st = mesh(new T.CapsuleGeometry(.034, .1, 4, 10), white, 0, -.035, .17); st.rotation.z = Math.PI / 2; head.add(st);
    head.add(mesh(new T.SphereGeometry(.036, 12, 10), std({ color: "#e8926e" }), 0, .005, .182));
    const lids = new T.Group(); lids.position.y = .042; for (const x of [-.062, .062]) lids.add(mesh(new T.SphereGeometry(.021, 10, 10), dark, x, 0, .158)); head.add(lids);
    for (const x of [-.17, .17]) head.add(mesh(new T.SphereGeometry(.036, 10, 8), skin, x, 0, 0));
    const cap = new T.Group(); cap.position.set(0, .1, -.03); cap.rotation.x = -.3; cap.scale.setScalar(.94);
    const top = new T.SphereGeometry(.205, 26, 12); top.scale(1, .42, 1); cap.add(mesh(top, navy, 0, .085, 0), mesh(new T.CylinderGeometry(.172, .176, .075, 26), navy, 0, .03, 0));
    const band = mesh(new T.TorusGeometry(.174, .011, 8, 30), brass, 0, .016, 0); band.rotation.x = Math.PI / 2; cap.add(band);
    const brim = new T.SphereGeometry(.15, 20, 8); brim.scale(1.02, .16, .62); cap.add(mesh(brim, dark, 0, -.004, .16), mesh(new T.SphereGeometry(.022, 10, 8), brass, 0, .045, .176));
    head.add(cap); body.add(head); g.add(lL, lR, body, blob()); [lL, lR, aL, aR, lids].forEach(o => bake(o)); bake(head, [lids]); bake(body, [aL, aR, head]);
    g.userData = { lL, lR, aL, aR, body, head, lids, rot: 0, phase: 0, push: 0, walk: 0 }; g.scale.setScalar(1.14); return g;
  }

  /* ---------- Requisiten rund ums Brett ---------- */
  const PROP = {
    barrel(w) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new T.Vector2(.25 + Math.sin(t * Math.PI) * .07, t * .72)); } const g = new T.Group(), wood = paint(w.name + "bw", 512, planks(shade(w.c2, -.1), 8)), m = mesh(new T.LatheGeometry(pts, 28), std({ map: wood })); wood.center.set(.5, .5); wood.rotation = Math.PI / 2; g.add(m, mesh(new T.CylinderGeometry(.24, .24, .02, 28), std({ color: shade(w.c2, -.3) }), 0, .69, 0)); for (const y of [.1, .28, .46, .62]) { const h = mesh(new T.TorusGeometry(.255 + Math.sin(y / .72 * Math.PI) * .07, .018, 6, 22), std({ color: "#5d6468", metalness: .7, roughness: .4 }), 0, y, 0); h.rotation.x = Math.PI / 2; g.add(h); } return g; },
    bollard() { const g = new T.Group(), m = std({ color: "#2b2f33", metalness: .5, roughness: .4 }); g.add(mesh(new T.CylinderGeometry(.13, .19, .5, 24), m, 0, .25, 0)); const h = new T.SphereGeometry(.2, 24, 14); h.scale(1, .55, 1); g.add(mesh(h, m, 0, .52, 0)); const rope = std({ color: "#dcc79a", roughness: 1 }); for (let i = 0; i < 4; i++) { const r = mesh(new T.TorusGeometry(.19 - i * .008, .032, 6, 20), rope, 0, .12 + i * .062, 0); r.rotation.x = Math.PI / 2 + .05 * (i % 2 ? 1 : -1); g.add(r); } for (let i = 0; i < 4; i++) { const r = mesh(new T.TorusGeometry(.14 + i * .06, .032, 6, 22), rope, .52, .035, .18); r.rotation.x = Math.PI / 2; g.add(r); } return g; },
    sack(w, col = "#c9a872", heap = "#5c7a3a") { const g = new T.Group(), pts = [[0, 0], [.26, .01], [.33, .12], [.33, .3], [.27, .44], [.25, .47], [.29, .5], [.28, .54], [.23, .53]].map(p => new T.Vector2(...p)); g.add(mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(28), 30), std({ color: col, roughness: 1, side: T.DoubleSide }))); const h = new T.SphereGeometry(.25  , 18, 8, 0, TAU, 0, Math.PI / 2); h.scale(1, .62, 1); g.add(mesh(h, std({ map: paint("heap" + heap, 256, flat(heap, .35, 5000)), roughness: 1 }), 0, .47, 0)); return g; },
    spice(w, r) { return PROP.sack(w, "#cfae78", ["#f2a81d", "#d8431f", "#6f9a35", "#7a3b1e", "#e8c93b"][r() * 5 | 0]); },
    plant() { const g = new T.Group(); g.add(mesh(new T.CylinderGeometry(.24, .17, .36, 26), std({ color: "#b5322b", roughness: .5 }), 0, .18, 0), mesh(new T.CylinderGeometry(.21, .21, .02, 24), std({ color: "#3a2415" }), 0, .35, 0)); const leaf = new T.SphereGeometry(.1, 12, 8); leaf.scale(.75, .18, 2); leaf.translate(0, 0, .2); const ls = []; for (let i = 0; i < 16; i++) ls.push([leaf, 0, .38 + (i % 3) * .1, 0, -.5 - (i % 3) * .28, i * 2.4, 0]); const m = mesh(merge(ls.map(([a, x, y, z, rx, ry]) => { const c = a.clone(); c.rotateX(rx); c.rotateY(ry); return [c, x, y, z]; })), std({ color: "#3f8a4a", roughness: .6 })); g.add(m); return g; },
    snow(w, r) { const g = new T.Group(), m = std({ color: "#ffffff", roughness: .95 }); for (let i = 0; i < 4; i++) { const s = new T.SphereGeometry(.24 + r() * .22, 20, 10, 0, TAU, 0, Math.PI / 2); s.scale(1.25, .62, 1); g.add(mesh(s, m, (r() - .5) * .7, -.02, (r() - .5) * .5)); } return g; },
    ice(w) { const g = new T.Group(), m = std({ color: "#bfeaff", roughness: .12, metalness: .1, transparent: true, opacity: .86 }); g.add(mesh(rbox(.6, .36, .44, .05), m, 0, .18, 0)); const b = mesh(rbox(.44, .32, .4, .05), m, .06, .52, .02); b.rotation.y = .4; g.add(b); return g; },
    cone() { const g = new T.Group(), o = std({ color: "#ffd92e", roughness: .5 }), wh = std({ color: "#fff", roughness: .6 }); g.add(mesh(rbox(.46, .06, .46, .025), std({ color: "#24282b" }), 0, .03, 0), mesh(new T.CylinderGeometry(.04, .18, .56, 26), o, 0, .34, 0), mesh(new T.CylinderGeometry(.088, .125, .14, 26), wh, 0, .39, 0)); return g; },
    tank(w) { const g = new T.Group(), m = std({ color: "#f4f1ea", roughness: .4, metalness: .1 }); const c = mesh(new T.CapsuleGeometry(.27, .5, 8, 26), m, 0, .33, 0); c.rotation.z = Math.PI / 2; g.add(c); for (const x of [-.2, .2]) { const h = mesh(new T.TorusGeometry(.275, .022, 6, 22), std({ color: "#1f3f8f" }), x, .33, 0); h.rotation.y = Math.PI / 2; g.add(h, mesh(rbox(.1, .12, .5, .03), std({ color: "#1f3f8f" }), x, .06, 0)); } return g; },
    lantern() { const g = new T.Group(), m = std({ color: "#2a1f4a", metalness: .4, roughness: .5 }); g.add(mesh(new T.CylinderGeometry(.14, .2, .12, 20), m, 0, .06, 0), mesh(new T.CylinderGeometry(.035, .05, 1, 14), m, 0, .6, 0), mesh(new T.ConeGeometry(.15, .12, 20), m, 0, 1.4, 0)); const l = mesh(new T.SphereGeometry(.17, 20, 16), basic({ color: "#ffe9b8" }), 0, 1.2, 0, false); g.add(l); const p = new T.PointLight("#ffd9a0", 7, 6, 1.6); p.position.y = 1.25; g.add(p); return g; },
  };

  /* ---------- Aufbau ---------- */
  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(24, 1, 1, 200);
    // kleine Studio-Umgebung für Glanz auf Metall, Eis und Lack
    const env = new T.Scene(), dome = new T.Mesh(new T.SphereGeometry(10, 24, 12), new T.MeshBasicMaterial({ side: T.BackSide, color: "#9aa3ad" })); env.add(dome);
    for (const [x, y, z, s, c] of [[-5, 7, 3, 4, 9], [6, 5, -3, 2.4, 5], [0, 3, 8, 3, 2]]) { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ color: new T.Color(c, c, c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
    const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(env, .04).texture; pm.dispose();
    sun = new T.DirectionalLight("#fff", 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(1536); sun.shadow.autoUpdate = false; sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 4;
    hemi = new T.HemisphereLight("#fff", "#886", 1); fill = new T.AmbientLight("#e6ebf2", .5); scene.add(sun, sun.target, hemi, fill);
    geo();
    bits = new T.InstancedMesh(new T.BoxGeometry(.09, .09, .03), new T.MeshLambertMaterial(), 170); bits.count = 0; bits.frustumCulled = false; bits.userData.list = []; bits.setColorAt(0, new T.Color("#fff")); scene.add(bits);
    ro = new ResizeObserver(size); ro.observe(canvas); size();
  }
  function size() { const c = R.domElement, w = c.clientWidth, h = c.clientHeight; if (w && h) { // Schärfe nach Bildschirm, aber mit Obergrenze für die Pixelzahl
    dpr = Math.max(.75, Math.min(devicePixelRatio || 1, 2, Math.sqrt((save ? 1.1e6 : 2.6e6) / (w * h))) * cut); R.setPixelRatio(dpr); R.setSize(w, h, false); fit(); touch(); if (L) R.render(scene, cam); } // sofort neu zeichnen, sonst blitzt eine leere Fläche auf
  }

  function quality(on) { save = on; cut = 1; if (!R) return; sun.shadow.mapSize.setScalar(on ? 1024 : 1536); sun.shadow.map?.dispose(); sun.shadow.map = null; size(); }

  const X = c => c % L.w - L.w / 2 + .5, Z = c => (c / L.w | 0) - L.h / 2 + .5;

  function load(level, wi, state) {
    L = level; world = WORLDS[wi]; const w = world;
    if (root) { scene.remove(root); const own = new Set(Object.values(G)); root.traverse(o => { if (o.geometry && !own.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.once) { o.material.map.dispose(); o.material.dispose(); } }); }
    root = new T.Group(); scene.add(root); boxes = []; R.setClearColor(w.back); const stat = new T.Group(); props = []; hintMesh = null; bits.userData.list.length = 0;
    const F = (x, y) => L.floor[y * L.w + x], W = (x, y) => L.wall[y * L.w + x], all = (x, y) => F(x, y) || W(x, y), out = (x, y) => x < 0 || y < 0 || x >= L.w || y >= L.h || !all(x, y), rand = rnd(L.w * 31 + L.h * 7 + L.goals[0] * 13 + wi);
    // Boden, Sockel, Mauern
    if (!G.ground) { G.ground = new T.PlaneGeometry(72, 72); const u = G.ground.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 16, u.getY(i) * 16); }
    const ground = mesh(G.ground, std({ map: wtex(w, "g", w.ground) }), 0, -.34, 0, false); ground.rotation.x = -Math.PI / 2; root.add(ground);
    stat.add(mesh(slab(shapes(all, L.w, L.h, .3, INSET, out), .335, .05, .12), std({ color: shade(w.cap, -.18), roughness: .8 }), 0, -.36, 0));
    const ft = wtex(w, "f", w.floorKind), tiles = new T.InstancedMesh(rbox(.975, .12, .975, .022, 1), std({ map: ft, bumpMap: ft, bumpScale: .8, roughness: w.floorKind === "frost" ? .3 : .78 }), L.floor.reduce((a, b) => a + b, 0));
    tiles.receiveShadow = true; const m4 = new T.Matrix4(), col = new T.Color(); let n = 0;
    for (let i = 0; i < L.floor.length; i++) if (L.floor[i]) {
      const turn = w.floorKind === "planks" ? ((i % L.w + (i / L.w | 0)) % 2 ? Math.PI / 2 : 0) : (rand() * 4 | 0) * Math.PI / 2;
      m4.makeRotationY(turn).setPosition(X(i), -.06, Z(i)); tiles.setMatrixAt(n, m4); const k = (w.floorKind === "tile" && (i % L.w + (i / L.w | 0)) % 2 ? .86 : .97) + rand() * .06; tiles.setColorAt(n++, col.setRGB(k, k, k));
    }
    root.add(tiles);
    const wt = wtex(w, "w", w.wallKind), S = shapes(W, L.w, L.h, .15, INSET, out), HW = .34, side = std({ map: wt, bumpMap: wt, bumpScale: 2, roughness: w.wallKind === "ice" ? .22 : .85 });
    stat.add(mesh(slab(S, HW + .04, .02, -.03), side, 0, -.02, 0));
    stat.add(mesh(slab(S, .12, .035, .015), std({ map: wtex(w, "c", "coping"), bumpMap: wtex(w, "c", "coping"), bumpScale: 1.5, roughness: w.wallKind === "ice" ? .95 : .7 }), 0, HW, 0));
    if (w.wallKind === "ice") { const s = [], a = new T.SphereGeometry(.3, 18, 8, 0, TAU, 0, Math.PI / 2); a.scale(.8, .3, .62); L.wall.forEach((v, i) => { let nx = 0, nz = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (L.floor[i + a + b * L.w]) { nx += a; nz += b; } nx = Math.sign(nx); nz = Math.sign(nz); if (v && rand() < .5) s.push([a, X(i) + nx * .2, HW + .1, Z(i) + nz * .2, 0, rand() * 6]); }); if (s.length) stat.add(mesh(merge(s), std({ color: "#fff", roughness: .95 }))); }
    // weiche Eckenverschattung am Mauerfuß
    const q = 48, ao = document.createElement("canvas"); ao.width = L.w * q; ao.height = L.h * q; const c = ao.getContext("2d"); c.shadowColor = "rgba(0,0,0,.95)"; c.shadowBlur = q * .42; c.shadowOffsetX = 9999; c.fillStyle = "#000"; L.wall.forEach((v, i) => { if (v) c.fillRect((i % L.w) * q - 9999, (i / L.w | 0) * q, q, q); });
    c.shadowColor = "transparent"; c.globalCompositeOperation = "destination-in"; c.beginPath(); L.floor.forEach((v, i) => { if (v) c.rect((i % L.w) * q - 3, (i / L.w | 0) * q - 3, q + 6, q + 6); }); c.fill();
    const at = new T.CanvasTexture(ao), ap = new T.Mesh(new T.PlaneGeometry(L.w, L.h), new T.MeshBasicMaterial({ map: at, transparent: true, opacity: .5, depthWrite: false })); ap.rotation.x = -Math.PI / 2; ap.position.y = .003; ap.renderOrder = 1; ap.userData.once = true; root.add(ap);
    // Zielmarken
    const gm = paint("goal" + w.mark, 256, (g, s) => { g.strokeStyle = g.fillStyle = w.mark; g.lineWidth = s * .065; g.lineCap = "round"; g.lineJoin = "round"; const a = s * .1, b = s * .9, e = s * .2; for (const [x, y, u, v] of [[a, a, 1, 1], [b, a, -1, 1], [a, b, 1, -1], [b, b, -1, -1]]) { g.beginPath(); g.moveTo(x + u * e, y); g.lineTo(x, y); g.lineTo(x, y + v * e); g.stroke(); } g.lineWidth = s * .055; g.beginPath(); g.arc(s / 2, s / 2, s * .2, 0, TAU); g.stroke(); g.beginPath(); g.arc(s / 2, s / 2, s * .07, 0, TAU); g.fill(); }, false);
    const hg = paint("halo" + w.mark, 128, (g, s) => { const m = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2), k = new T.Color(w.mark), [r, gg, b] = [k.getStyle()].join().match(/[\d.]+/g); m.addColorStop(0, `rgba(${r},${gg},${b},.75)`); m.addColorStop(1, `rgba(${r},${gg},${b},0)`); g.fillStyle = m; g.fillRect(0, 0, s, s); }, false);
    const spot = (size, y) => { const g = new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2); return merge(L.goals.map(i => [g, X(i), y, Z(i)])); };
    halo = new T.Mesh(spot(1.1, .005), basic({ map: hg, transparent: true, depthWrite: false, opacity: .4 })); const ring = new T.Mesh(spot(.86, .006), basic({ map: gm, transparent: true, depthWrite: false })); halo.renderOrder = ring.renderOrder = 1; root.add(halo, ring);
    // Kisten und Figur
    const M = crateMats(w); state.boxes.forEach(() => { const b = makeCrate(w, M); boxes.push(b); root.add(b); });
    hero = makeHero(); root.add(hero);
    // Requisiten: feste Plätze außerhalb des Bretts
    const spots = [[-L.w / 2 - .75, -L.h / 2 + .4], [L.w / 2 + .8, L.h / 2 - .7], [-L.w / 2 + .5, L.h / 2 + .85], [L.w / 2 - .9, -L.h / 2 - .85], [-L.w / 2 - .9, L.h / 2 - 1.2], [L.w / 2 + .85, -L.h / 2 + 1.3], [L.w / 2 - 1.6, L.h / 2 + 1], [-L.w / 2 + 1.7, -L.h / 2 - 1]];
    spots.forEach(([x, z], i) => { const p = PROP[w.props[i % 2]](w, rand); p.position.set(x - Math.sign(x) * .22 + (rand() - .5) * .25, -.34, z + (rand() - .5) * .2); p.rotation.y = rand() * 6; const s = .95 + rand() * .3; p.scale.setScalar(s); stat.add(p); p.updateMatrixWorld(true); const lamps = []; p.traverse(o => { if (o.isPointLight) lamps.push(o); }); lamps.forEach(o => { const at = o.getWorldPosition(V()); o.removeFromParent(); if (i < 4) { o.position.copy(at); root.add(o); } }); });
    root.add(bake(stat));
    // Licht
    sun.color.set(w.light); sun.intensity = w.night ? 1.5 : 2.35; hemi.color.set(w.sky); hemi.groundColor.set(shade(w.back, -.1)); hemi.intensity = w.night ? 1.05 : .9; fill.intensity = w.night ? .8 : .62;
    const r = Math.hypot(L.w, L.h) / 2 + 1.6; sun.position.set(-5.5, 11, 5); sun.target.position.set(0, 0, 0); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 30 }); sun.shadow.camera.updateProjectionMatrix();
    place(state); face(3, true); fit(); touch();
  }

  const ROT = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
  let dirIdx = 3;
  function face(d, snap) { dirIdx = d; if (snap) { hero.userData.rot = ROT[d]; hero.rotation.y = ROT[d]; } }
  function place(s) {
    s.boxes.forEach((c, i) => { boxes[i].position.set(X(c), 0, Z(c)); boxes[i].userData.done(!!L.isGoal[c]); });
    hero.position.set(X(s.player), 0, Z(s.player)); touch();
  }

  /* ---------- Bewegung ---------- */
  let move = null, party = 0, idle = 0;
  function step(m, ms) { // m: {from,to,dir,box,boxFrom,boxTo,undo}
    return new Promise(res => { move = { ...m, t: 0, ms: reduce ? Math.min(ms, 60) : ms, res }; face(m.dir); idle = 0; touch(); if (m.box >= 0 && m.undo) boxes[m.box].userData.done(!!L.isGoal[m.boxTo]); if (m.box >= 0) { if (!m.undo) dust(X(m.boxFrom), Z(m.boxFrom), m.dir); } });
  }
  function dust(x, z, d) { if (reduce) return; const D = [[-1, 0], [1, 0], [0, -1], [0, 1]][d]; for (let i = 0; i < 7; i++) puff(x - D[0] * .3 + (Math.random() - .5) * .7 * Math.abs(D[1]), .05, z - D[1] * .3 + (Math.random() - .5) * .7 * Math.abs(D[0]), -D[0] * .6 + (Math.random() - .5), .5 + Math.random() * .7, -D[1] * .6 + (Math.random() - .5), .45, shade(world.floor, .35), .6); }
  function puff(x, y, z, vx, vy, vz, life, c, s = 1, g = 2.5) { const l = bits.userData.list; if (l.length < 170) l.push({ x, y, z, vx, vy, vz, life, max: life, c: new T.Color(c), s, g, a: Math.random() * 6, b: Math.random() * 6 }); }
  function win() { party = reduce ? 0 : 1.6; touch(); if (reduce) return; const cs = [world.pop, world.done1, "#ffffff", world.c1, world.mark]; for (let i = 0; i < 150; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 2.6; puff(hero.position.x, .9, hero.position.z, Math.cos(a) * v, 3.5 + Math.random() * 3.5, Math.sin(a) * v, 1.5 + Math.random() * 1.2, cs[i % 5], 1.25, 6.5); } }
  function bounce(i) { if (boxes[i]) boxes[i].userData.pop = 1; touch(); }
  function bump(d) { face(d); hero.userData.push = .8; touch(); }

  function hint(h) {
    if (hintMesh) { root.remove(hintMesh); hintMesh.geometry.dispose(); hintMesh = null; } touch(); if (!h) return;
    const s = new T.Shape(); [[-.1, -.32], [.1, -.32], [.1, .02], [.27, .02], [0, .36], [-.27, .02], [-.1, .02]].forEach((p, i) => s[i ? "lineTo" : "moveTo"](...p));
    const g = new T.ExtrudeGeometry(s, { depth: .05, bevelSize: .025, bevelThickness: .02, bevelSegments: 2 }); g.rotateX(-Math.PI / 2);
    hintMesh = mesh(g, std({ color: world.pop, emissive: world.pop, emissiveIntensity: .45 })); hintMesh.rotation.y = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][h.dir];
    hintMesh.userData = { x: X(h.from), z: Z(h.from), d: h.dir }; root.add(hintMesh);
  }

  /* ---------- Kamera ---------- */
  const v = typeof THREE === "undefined" ? null : V();
  function fit() { // Brett exakt in die freie Fläche einpassen (Verschiebung über den Objektivversatz, kein Verzerren)
    if (!L) return; const c = R.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    const r = region?.() || { x: 0, y: 0, w, h }, ya = (view.yaw + sway) * Math.PI / 180, el = view.el * Math.PI / 180, a = L.w / 2 - .3, b = L.h / 2 - .3;
    cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
    const dir = V(Math.sin(ya) * Math.cos(el), Math.sin(el), Math.cos(ya) * Math.cos(el)); let lo = 5, hi = 90, box;
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2; cam.position.copy(dir).multiplyScalar(d); cam.up.set(0, 1, 0); if (view.el > 85) cam.up.set(-Math.sin(ya), 0, -Math.cos(ya)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const x of [-a, a]) for (const z of [-b, b]) for (const y of [-.34, .75]) { v.set(x, y, z).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      box = { x0, x1, y0, y1 }; if ((x1 - x0) * w / 2 > r.w || (y1 - y0) * h / 2 > r.h) lo = d; else hi = d;
    }
    const cx = ((box.x0 + box.x1) / 2 + 1) * w / 2, cy = (1 - (box.y0 + box.y1) / 2) * h / 2;
    cam.setViewOffset(w, h, cx - (r.x + r.w / 2), cy - (r.y + r.h / 2), w, h);
  }
  function setView(i, snap) { goalView = VIEWS[i]; if (snap || reduce) { view = { ...goalView }; fit(); } touch(); }
  const ray = typeof THREE === "undefined" ? null : new T.Raycaster();
  function pick(px, py, occupied) { // Bildschirmpunkt -> Feld
    const c = R.domElement; ray.setFromCamera(new T.Vector2(px / c.clientWidth * 2 - 1, 1 - py / c.clientHeight * 2), cam);
    const at = y => { const p = ray.ray.intersectPlane(new T.Plane(V(0, 1, 0), -y), V()); if (!p) return -1; const x = Math.floor(p.x + L.w / 2), z = Math.floor(p.z + L.h / 2); return x < 0 || z < 0 || x >= L.w || z >= L.h ? -1 : z * L.w + x; };
    for (const y of [.75, .4]) { const c = at(y); if (c >= 0 && occupied(c)) return c; } return at(0);
  }
  function screenDir(dx, dy) { // Wischrichtung -> Brettrichtung, passend zur Kameradrehung
    const y = view.yaw * Math.PI / 180, cs = Math.cos(y), sn = Math.sin(y), k = Math.sin(view.el * Math.PI / 180), wx = dx * cs + dy / k * sn, wz = -dx * sn + dy / k * cs;
    return Math.abs(wx) > Math.abs(wz) ? (wx < 0 ? 0 : 1) : (wz < 0 ? 2 : 3);
  }

  /* ---------- Bildschleife ---------- */
  let slow = 0, frames = 0, swaying = false;
  // Wie viele Bilder pro Sekunde sind gerade nötig? 0 = nichts zu tun, Schleife darf schlafen
  const acting = () => { const u = hero.userData; return !!move || party > 0 || boxes.some(b => b.userData.pop > 0) || Math.abs(u.walk) > .02 || u.push > .02 || Math.abs(turnErr) > .02; };
  const turning = () => Math.abs(view.yaw - goalView.yaw) + Math.abs(view.el - goalView.el) > .02 || (!swaying && sway !== 0);
  function pace() { if (!L) return 0; const calm = performance.now() - seen; if (swaying && !reduce) return calm > 60000 ? 0 : 30; if (acting() || turning() || bits.userData.list.length) return save ? 30 : 60; return performance.now() - quiet < (hintMesh ? 12000 : 8000) ? (save ? 15 : 30) : 0; }
  const M4 = typeof THREE === "undefined" ? null : new T.Matrix4(), Q = M4 && new T.Quaternion(), EU = M4 && new T.Euler();
  function frame(dt) {
    if (!L) return; now += dt; idle += dt; const u = hero.userData, step = k => 1 - (1 - k) ** (dt * 60), was = acting(); let done = null;
    if (move) {
      const m = move; m.t = Math.min(1, m.t + dt * 1000 / m.ms); const k = m.box >= 0 ? ease(m.t) * .5 + m.t * .5 : m.t;
      hero.position.x = lerp(X(m.from), X(m.to), k); hero.position.z = lerp(Z(m.from), Z(m.to), k);
      if (m.box >= 0) { const b = boxes[m.box]; b.position.x = lerp(X(m.boxFrom), X(m.boxTo), k); b.position.z = lerp(Z(m.boxFrom), Z(m.boxTo), k); if (m.undo) b.position.y = Math.sin(m.t * Math.PI) * .06; }
      u.phase += dt * 1000 / m.ms * Math.PI * (m.undo ? -1 : 1); u.walk = lerp(u.walk, 1, step(.4)); u.push = lerp(u.push, m.box >= 0 && !m.undo ? 1 : 0, step(.35));
      if (m.t >= 1) { move = null; if (m.box >= 0) boxes[m.box].userData.done(!!L.isGoal[m.boxTo]); if (m.box >= 0) boxes[m.box].position.y = 0; done = m.res; }
    } else { u.walk = lerp(u.walk, 0, step(.25)); u.push = lerp(u.push, 0, step(.2)); }
    let da = (ROT[dirIdx] - u.rot) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; u.rot += da * Math.min(1, dt * 18); turnErr = da * (1 - Math.min(1, dt * 18)); hero.rotation.y = u.rot;
    const s = Math.sin(u.phase) * u.walk, br = Math.sin(now * 2.2) * .008; u.lL.rotation.x = s * .85; u.lR.rotation.x = -s * .85;
    u.aL.rotation.x = lerp(-s * .8, -1.45, u.push); u.aR.rotation.x = lerp(s * .8, -1.45, u.push); u.aL.rotation.z = -.18 * (1 - u.push); u.aR.rotation.z = .18 * (1 - u.push);
    u.body.rotation.x = u.push * .2; u.body.position.y = br + Math.abs(s) * .025; u.head.rotation.x = -.22 - u.push * .1; u.head.rotation.y = idle > 4 ? Math.sin(now * .7) * .45 : 0;
    const bl = now % 3.4 < .12 ? .1 : 1; u.lids.scale.y = bl; let hy = 0;
    if (party > 0) { party -= dt; const j = Math.abs(Math.sin(party * 6)); hy = j * .32; u.aL.rotation.z = -2.6; u.aR.rotation.z = 2.6; u.aL.rotation.x = u.aR.rotation.x = 0; dirIdx = 3; }
    hero.position.y = hy;
    boxes.forEach((b, i) => { if (b.userData.pop > 0) { b.userData.pop = Math.max(0, b.userData.pop - dt * 3.2); const p = b.userData.pop, k = Math.sin(p * Math.PI * 2) * p * .1; b.scale.set(1 + k, 1 - k, 1 + k); } });
    halo.material.opacity = (world.night ? .55 : .26) + Math.sin(now * 2.4) * .16;
    if (hintMesh) { const o = hintMesh.userData, k = .06 + .06 * Math.sin(now * 6), D = [[-1, 0], [1, 0], [0, -1], [0, 1]][o.d]; hintMesh.position.set(o.x + D[0] * k, .98 + k * .4, o.z + D[1] * k); }
    const l = bits.userData.list; for (let i = l.length; i--;) { const p = l[i]; p.life -= dt; if (p.life <= 0) { l.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .03) { p.y = .03; p.vx *= .8; p.vz *= .8; p.vy *= -.2; } }
    l.forEach((p, i) => { const k = p.s * Math.min(1, p.life / p.max * 2); EU.set(p.a + now * 5, p.b + now * 4, 0); M4.compose(v.set(p.x, p.y, p.z), Q.setFromEuler(EU), V(k, k, k)); bits.setMatrixAt(i, M4); bits.setColorAt(i, p.c); }); bits.count = l.length; if (l.length) { bits.instanceMatrix.needsUpdate = true; bits.instanceColor.needsUpdate = true; }
    const e = Math.min(1, dt * 7), mv = Math.abs(view.yaw - goalView.yaw) + Math.abs(view.el - goalView.el) > .02; if (mv) { view.yaw = lerp(view.yaw, goalView.yaw, e); view.el = lerp(view.el, goalView.el, e); }
    if (swaying && !reduce) sway = Math.sin(now * .25) * 14; else if (Math.abs(sway) > .01) sway *= .85; else if (sway) { sway = 0; fit(); }
    if (mv || swaying || sway) fit();
    if (was || shadows) { sun.shadow.needsUpdate = true; shadows = false; } // Schatten nur neu rechnen, wenn sich etwas bewegt
    R.render(scene, cam);
    // Auflösung nur senken, wenn das Gerät sichtbar nicht mitkommt
    if (move) { frames++; if (dt > (save ? .045 : .028)) slow++; if (frames > 50) { if (slow > 30 && cut > .5) { cut *= .8; size(); } frames = slow = 0; } }
    if (done) done();
  }
  return { init, load, place, step, win, bounce, bump, hint, setView, pick, screenDir, fit, frame, face, size, pace, quality, alive() { seen = performance.now(); touch(); }, set wake(f) { wake = f; },
    set region(f) { region = f; if (R) { fit(); touch(); } }, set sway(x) { swaying = x; }, get busy() { return !!move; }, get dpr() { return dpr; }, stop() { if (move) { const r = move.res; move = null; r(); } }, get canvas() { return R.domElement; } };
})();
