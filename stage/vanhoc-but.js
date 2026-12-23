/* Bút và màu của kiểu "Tóm tắt tác phẩm": mảng màu phẳng có thớ cọ, viền mực chỗ đậm chỗ nhạt, nền quét cọ.
   Phần này không biết gì về người, nhà cửa. Mọi số ngẫu nhiên đi từ VH.seed nên vẽ lại lúc nào cũng ra đúng hình cũ. */
window.VH = (() => {
  const TAU = Math.PI * 2, INK = "#2A1E19";
  const V = { c: null, INK, TAU, n: 1, fine: 1 };                    // fine: cỡ nét và thớ cọ, nhỏ hơn 1 khi quay gần để nét không thô
  const clamp = V.clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
  const mix = V.mix = (a, b, x) => a + (b - a) * x;
  V.ease = (t, a, d) => { const x = clamp((t - a) / d); return x * x * (3 - 2 * x); };
  const hash = V.hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  V.key = s => { let h = 7; for (const x of String(s)) h = (h * 31 + x.charCodeAt(0)) % 99991; return h; };
  V.seed = n => { V.n = (Math.imul(Math.floor(n * 7) + 1, 2654435761) >>> 0) || 1; };
  const rnd = V.rnd = (a = 0, b = 1) => { V.n = V.n + 0x6D2B79F5 >>> 0; let t = V.n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return a + (b - a) * (((t ^ t >>> 14) >>> 0) / 4294967296); };
  V.pick = list => list[Math.floor(rnd(0, list.length * .9999))];
  const wave = (x, k) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash(i + k * 57), hash(i + 1 + k * 57), u) * 2 - 1; };   // nhiễu trơn, -1 tới 1

  /* ---------- màu ---------- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => "#" + a.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0")).join("");
  V.blend = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => mix(v, y[i], k))); };
  V.dim = (a, k = .3) => V.blend(a, "#1D1418", k);
  V.lit = (a, k = .3) => V.blend(a, "#FFF3DA", k);
  V.fade = (h, a) => `rgba(${rgb(h).join(",")},${a})`;

  /* ---------- giấy và thớ cọ ---------- */
  const paper = (w, h = w) => { const e = document.createElement("canvas"); e.width = Math.ceil(w); e.height = Math.ceil(h); return e; };
  V.paper = paper;
  const tiles = {};
  function tile(name) {
    if (tiles[name]) return tiles[name];
    const S = 1024, e = paper(S), g = e.getContext("2d"), old = V.n; V.seed(V.key(name));
    const around = draw => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { g.save(); g.translate(x, y); draw(); g.restore(); } };
    if (name === "co") for (let i = 0; i < 520; i++) {                 // vệt cọ khô, mỗi vệt là một bó sợi lông
      const x = rnd(0, S), y = rnd(0, S), l = rnd(120, 420), h = rnd(10, 46), a = rnd(-.16, .16), dark = rnd() < .52, bend = rnd(-18, 18), hairs = [];
      for (let k = 0; k < h / 3; k++) hairs.push([rnd(-.12, .1) * l, k * 3 + rnd(-1, 1), l * rnd(.75, 1.05), rnd(.8, 3), rnd(.02, .1)]);
      if (x > 440 && x < S - 440 && y > 80 && y < S - 80) { g.save(); one(); g.restore(); } else around(one);
      function one() { g.translate(x, y); g.rotate(a); for (const [u, v, m, w, t] of hairs) { g.strokeStyle = dark ? `rgba(24,14,10,${t})` : `rgba(255,246,226,${t * 1.15})`; g.lineWidth = w; g.beginPath(); g.moveTo(u, v); g.quadraticCurveTo(m / 2, v + bend, m, v); g.stroke(); } }
    }
    else if (name === "loang") for (let i = 0; i < 70; i++) {          // mảng loang lớn, để nền không phẳng lì
      const x = rnd(0, S), y = rnd(0, S), r = rnd(70, 250), t = rnd(.03, .1), k = rnd() < .5 ? "20,12,12" : "255,244,220";
      around(() => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${k},${t})`); q.addColorStop(.6, `rgba(${k},${t * .6})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); });
    }
    else { const d = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const v = rnd(); d.data.set(v < .5 ? [30, 20, 14, v * 46] : [255, 246, 228, (v - .5) * 40], i * 4); } g.putImageData(d, 0, 0); }
    V.n = old; return tiles[name] = e;
  }
  function weave(name, scale, turn = 0, dx = 0, dy = 0) { const p = V.c.createPattern(tile(name), "repeat"); p.setTransform(new DOMMatrix().translate(dx, dy).rotate(turn).scale(scale)); return p; }
  V.weave = weave;

  /* ---------- nét ---------- */
  /* Các điểm [x, y] nối thành đường cong trơn, điểm [x, y, 1] là góc nhọn. Trả về đường gấp khúc dày điểm, hơi run tay. */
  function flat(pts, closed = true, shake = 1) {
    const out = [], n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const line = (a, b) => { const k = Math.max(1, Math.min(60, Math.round(far(a, b) / 12))); for (let i = 1; i <= k; i++) out.push([mix(a[0], b[0], i / k), mix(a[1], b[1], i / k)]); };
    const bend = (a, p, b) => { const k = clamp(Math.ceil((far(a, p) + far(p, b)) / 7), 3, 40); for (let i = 1; i <= k; i++) { const t = i / k, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * p[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p[1] + t * t * b[1]]); } };
    const at = i => pts[(i + n) % n];
    let from = closed ? mid(at(-1), at(0)) : at(0); out.push(from.slice(0, 2));
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) { const p = at(i), to = mid(p, at(i + 1)); if (p[2]) { line(from, p); line(p, to); } else bend(from, p, to); from = to; }
    if (!closed) line(from, at(n - 1));
    if (shake) { const k = Math.floor(rnd(0, 900)), m = out.length; let run = 0; for (let i = 0; i < m; i++) { if (i) run += far(out[i - 1], out[i]); const e = closed ? Math.min(1, i / 4, (m - 1 - i) / 4) : 1, a = shake * e; out[i] = [out[i][0] + wave(run / 34, k) * a, out[i][1] + wave(run / 34, k + 9) * a]; } }
    return out;
  }
  V.flat = flat;
  const trace = p => { const w = new Path2D(); p.forEach((q, i) => i ? w.lineTo(q[0], q[1]) : w.moveTo(q[0], q[1])); w.closePath(); return w; };
  V.trace = trace;
  /* Nét mực: dày ở giữa, thon hai đầu, mặt khuất sáng thì đậm hơn. */
  function ink(p, w = 4, color = INK, closed = false) {
    const c = V.c, n = p.length; if (n < 2 || !w) return; w *= V.fine;
    const L = [], R = [], k = Math.floor(rnd(0, 900)); let run = 0;
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, n - 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; if (i) run += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const tip = closed ? 1 : Math.min(1, .25 + 1.6 * Math.min(i, n - 1 - i) / n * 1.6), slant = closed ? .28 * (dx - dy) / d * (closed === 2 ? -1 : 1) : 0;
      const h = w / 2 * Math.max(.3, tip * (.92 + .32 * wave(run / 46, k) + slant)); L.push([p[i][0] - dy / d * h, p[i][1] + dx / d * h]); R.push([p[i][0] + dy / d * h, p[i][1] - dx / d * h]);
    }
    c.fillStyle = color; c.fill(trace([...L, ...R.reverse()]), "nonzero");
  }
  V.ink = ink;
  V.line = (pts, w, color, shake = .8) => ink(flat(pts, false, shake), w, color);

  /* Một mảng màu: tô phẳng, thớ cọ, bóng, viền mực.
     o.tex độ rõ của thớ cọ, o.turn hướng cọ, o.dark bóng dần về cuối [x0, y0, x1, y1, độ đậm], o.cut các mảng bóng nằm gọn trong hình, o.line bề dày viền, o.ink màu viền */
  function area(pts, color, o = {}) {
    const c = V.c, p = o.flat ? pts : flat(pts, true, o.shake ?? 1), path = trace(p), tex = o.tex ?? .8;
    c.fillStyle = color; c.fill(path);
    if (tex) { c.globalAlpha *= tex; c.fillStyle = weave("co", (o.grain ?? .5) * V.fine, o.turn ?? -24, rnd(0, 900), rnd(0, 900)); c.fill(path); c.globalAlpha = Math.min(1, c.globalAlpha / (tex)); }
    if (o.cut) { c.save(); c.clip(path); for (const [q, a = .2, k = "#1D1220"] of o.cut) { c.fillStyle = V.fade(k, a); c.fill(trace(flat(q, true, .6))); } c.restore(); }
    if (o.dark) { const [x0, y0, x1, y1, a, k = "#1D1220"] = o.dark, g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, V.fade(k, 0)); g.addColorStop(1, V.fade(k, a)); c.fillStyle = g; c.fill(path); }
    if (o.in) { c.save(); c.clip(path); o.in(); c.restore(); }
    if (o.line !== 0) ink(p, o.line ?? 4, o.ink || INK, true);
    return p;
  }
  V.area = area;
  V.box = (x, y, w, h, color, o) => area([[x, y, 1], [x + w, y, 1], [x + w, y + h, 1], [x, y + h, 1]], color, o);
  V.oval = (x, y, rx, ry, color, o) => area(Array.from({ length: 10 }, (_, i) => [x + Math.cos(i / 10 * TAU) * rx * 1.05, y + Math.sin(i / 10 * TAU) * ry * 1.05]), color, o);
  /* Ống thon theo ba điểm: tay áo, ống quần, thân cây. */
  V.tube = (pts, w, cap) => {
    const n = pts.length, L = [], R = [];
    pts.forEach((p, i) => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = w[i] / 2, end = i === 0 || i === n - 1 ? 1 : 0; L.push([p[0] - dy / d * h, p[1] + dx / d * h, end]); R.push([p[0] + dy / d * h, p[1] - dx / d * h, end]); });
    if (cap) { const [a, b] = pts, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(a[0] - b[0]) / d * w[0] * .3, (a[1] - b[1]) / d * w[0] * .3]; L[0][2] = R[0][2] = 0; L.unshift([(L[0][0] + a[0]) / 2 + u[0], (L[0][1] + a[1]) / 2 + u[1]]); R.unshift([(R[0][0] + a[0]) / 2 + u[0], (R[0][1] + a[1]) / 2 + u[1]]); }   // vai tròn
    return [...L, ...R.reverse()];
  };

  /* ---------- nền quét cọ ---------- */
  /* Một nhát cọ khô: bó sợi song song, đầu vào gọn, đầu ra tơi. */
  function dab(x, y, l, h, turn, color, alpha) {
    const c = V.c, n = Math.max(3, Math.round(h / 4.5)), bend = rnd(-.12, .12) * Math.min(l, h * 5); c.save(); c.translate(x, y); c.rotate(turn); c.strokeStyle = color; c.lineCap = "round";
    for (let i = 0; i < n; i++) { const v = (i - n / 2) * h / n; c.globalAlpha = alpha * rnd(.35, 1); c.lineWidth = h / n * rnd(.8, 1.9); c.beginPath(); c.moveTo(-l / 2 + rnd(0, .08) * l, v); c.quadraticCurveTo(0, v + bend, l / 2 - rnd(0, .3) * l, v + rnd(-3, 3)); c.stroke(); }
    c.restore();
  }
  V.dab = dab;
  /* Quét kín một khung theo các màu từ trên xuống, nhát cọ chồng lên nhau. */
  V.wash = (x, y, w, h, colors, o = {}) => {
    const c = V.c, g = c.createLinearGradient(0, y, 0, y + h), last = colors.length - 1 || 1, tone = v => { const p = clamp(v) * last, i = Math.min(Math.floor(p), colors.length - 2); return i < 0 ? colors[0] : V.blend(colors[i], colors[i + 1], p - i); };
    colors.forEach((k, i) => g.addColorStop(i / last, k)); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = g; c.fillRect(x, y, w, h);
    const size = o.size || 1, many = o.many ?? Math.round(w * h / (15000 * size * size));
    for (let i = 0; i < many; i++) { const py = y + rnd(0, h), k = rnd(-1, 1) * (o.vary ?? .1), base = tone((py - y) / h + rnd(-.09, .09)); dab(x + rnd(0, w), py, rnd(160, 520) * size, rnd(22, 74) * size, (o.turn || 0) + rnd(-.13, .13), k > 0 ? V.lit(base, k) : V.dim(base, -k), rnd(.22, .6)); }
    c.fillStyle = weave("loang", 1.7, 0, rnd(0, 900), rnd(0, 900)); c.fillRect(x, y, w, h); c.restore();
  };
  V.glow = (g, x, y, r, color, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, V.fade(color, a)); q.addColorStop(.35, V.fade(color, a * .55)); q.addColorStop(1, V.fade(color, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  /* Vẽ sang giấy khác rồi quay lại giấy cũ. */
  V.on = (g, draw) => { const old = V.c; V.c = g; try { return draw(); } finally { V.c = old; } };
  return V;
})();
