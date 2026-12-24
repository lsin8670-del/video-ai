/* Con vật của kiểu "Tóm tắt tác phẩm". Gốc ở mặt đất giữa thân, quay sang phải, cùng thước với người: người lớn cao 625.
   Tên trong BEASTS, COATS, GAITS, TEMPERS phải khớp với vanhoc.py. */
(() => {
  const V = window.VH, { area, line, oval, tube, joint, dim, lit, blend, mix, clamp, TAU, INK } = V, s1 = p => Math.sin(p * TAU), c1 = p => Math.cos(p * TAU);
  V.COATS = { vang: "#BD8947", den: "#4A413D", trang: "#E3D9C3", nau: "#7F5438", xam: "#8D8880", khoang: "#E3D9C3", van: "#A98A60", tia: "#A4472C", hong: "#D8A590", xanh: "#6F7A48" };
  V.GAITS = ["dung", "di", "chay", "ngoi", "nam", "an", "keu", "ngu", "bay", "boi"];
  V.TEMPERS = ["thuong", "vui", "buon", "so", "du"];
  const thin = (pts, w = 2.6, k = INK, a = .7) => { V.c.globalAlpha *= a; line(pts, w, k, .5); V.c.globalAlpha = Math.min(1, V.c.globalAlpha / a); };
  const put = (x, y, turn, size, draw) => { const c = V.c; c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); draw(); c.restore(); };
  /* Chân, cánh: để hở nét ở đầu nối vào thân cho liền da. */
  const limb = (pts, k, o = {}) => { const p = area(pts, k, { tex: .8, turn: 74, ...o, line: 0 }), n = p.length, a = Math.round(n * (o.open ?? .14)); V.ink(p.slice(a, n - a), o.line ?? 3.8, o.ink); };
  /* Màu lông: base thân, under bụng và mõm, dark lưng và chóp tai. */
  function skin(o) {
    let base = { trau_xam: "#676059", ga_con_vang: "#D8AC47", ca_vang: "#C9803C" }[o.kind + "_" + o.coat] || V.COATS[o.coat] || V.COATS.nau; if (o.grown === "gia") base = blend(base, "#A59D90", .22);
    return { base, coat: o.coat, under: o.coat === "den" ? blend(base, "#8A7868", .3) : lit(base, o.coat === "trang" || o.coat === "khoang" ? .3 : .42), dark: dim(base, .42), spot: "#4C3B32" };
  }
  const gloom = (pts, a = .2, k = "#1D1220") => { const c = V.c; c.fillStyle = V.fade(k, a); c.fill(V.trace(V.flat(pts, true, .4))); };
  /* Chân nhiều khớp: thêm điểm gần khớp để ống chân thẳng, chỉ gập ở khớp. */
  const bony = (p, w) => { const q = [], r = []; p.forEach((a, i) => { q.push(a); r.push(w[i]); const b = p[i + 1]; if (b) for (const t of [.36, .7]) { q.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); r.push(mix(w[i], w[i + 1], t < .5 ? .42 : .8)); } }); return [q, r]; };
  /* Mắt: con ngươi sẫm có đốm sáng, mi trên đậm, đuôi mày theo tính khí. inner: phía sống mũi, 1 là bên phải. */
  function eye(o, x, y, r, inner = 1, iris) {
    const c = V.c, m = o.mood; if (o.shut) return line([[x - r * 1.3, y - 1], [x, y + r * .8], [x + r * 1.3, y - 1]], 3.4, INK, .2);
    const R = r * ({ so: 1.2, buon: .95 }[m] || 1), dot = (k, a, b, dx = 0, dy = 0) => { c.fillStyle = k; c.beginPath(); c.ellipse(x + dx, y + dy, a, b, 0, 0, TAU); c.fill(); };
    if (o.coat === "den" && !iris && m !== "so") dot("#A08C78", R * 1.42, R * 1.36);
    if (m === "so" || iris) dot(m === "so" && !iris ? "#F0E6D2" : iris, R * 1.18, R * 1.12); dot("#21150F", iris ? R * .56 : m === "so" ? R * .72 : R, iris ? R * .92 : m === "so" ? R * .76 : R, r * .12); dot("#FFF6E6", r * .28, r * .28, r * .42, -r * .42);
    const lift = { buon: -.5, so: -.45, du: .55, vui: -.1 }[m] || 0; line([[x - R * 1.4, y + R * (.25 - lift * inner * .7)], [x - R * .7, y - R * (1.15 + lift * inner * .4)], [x + R * .7, y - R * (1.15 - lift * inner * .4)], [x + R * 1.4, y + R * (.25 + lift * inner * .7)]], 3.4, INK, .2);
    if (m === "buon" || m === "so") thin([[x - r * 1.2, y - r * (1.9 - inner * .55)], [x + r * 1.2, y - r * (1.9 + inner * .55)]], 3.2, INK, .75); if (m === "du") line([[x - r * 1.5, y - r * (1.35 + inner * .55)], [x + r * 1.5, y - r * (1.35 - inner * .55)]], 4.4, INK, .2);
    if (m === "buon") thin([[x - r, y + r * 1.5], [x + r * .6, y + r * 1.7]], 2, INK, .45);
  }

  /* ---------- bộ xương bốn chân ---------- */
  // len: vai tới hông, sh hp: khớp vai, khớp hông cao bao nhiêu, neck: đầu so với vai, back belly: sống lưng và bụng [dọc thân 0 hông tới 1 vai, cao so với trục]
  // fore hind: bề ngang chân, f h: hai đoạn chân trước, sau, hock: khuỷu chân sau so với bàn chân, low: nằm thì khớp cao bao nhiêu
  const CAT = { fore: [30, 21, 15, 14], hind: [44, 28, 15, 14] };
  const Q = {
    cho: { len: 138, sh: 146, hp: 144, neck: [54, -70], nw: 62, head: 1, top: 40, back: [[-.2, 24], [.08, 38], [.5, 31], [.88, 41]], chest: [[1.3, 6], [1.24, -24], [1, -44]], belly: [[.62, -43], [.32, -30], [.06, -20]], butt: [[-.25, -20], [-.34, 4]], fore: [44, 29, 19, 19], hind: [68, 40, 20, 19], f: [65, 70.5], h: [55, 54], hock: [-18, -44], low: 46, stride: [34, 66] },
    meo: { len: 98, sh: 76, hp: 80, neck: [34, -40], nw: 42, head: .8, top: 34, back: [[-.2, 16], [.1, 28], [.5, 20], [.9, 25]], chest: [[1.24, 2], [1.18, -16], [.98, -26]], belly: [[.6, -26], [.3, -22], [.06, -16]], butt: [[-.22, -14], [-.3, 4]], ...CAT, calm: .1, f: [34, 37], h: [30, 30], hock: [-12, -26], low: 29, stride: [20, 44] },
    ngua: { hoof: 1, shoe: .74, len: 236, sh: 368, hp: 380, neck: [134, -172], nw: 92, head: 1.34, tilt: .72, top: 46, back: [[-.2, 44], [.02, 76], [.5, 58], [.86, 82]], chest: [[1.32, 10], [1.28, -40], [1.02, -76]], belly: [[.62, -104], [.3, -94], [.04, -62]], butt: [[-.3, -40], [-.36, 10]], fore: [84, 46, 26, 26], hind: [122, 66, 28, 27], f: [174, 167], h: [116, 114], hock: [-26, -146], low: 88, stride: [70, 150] },
    trau: { hoof: 1, split: 1, shoe: .92, len: 300, sh: 318, hp: 330, neck: [146, -14], nw: 132, head: 1.4, tilt: .4, top: 46, back: [[-.18, 58], [.02, 84], [.5, 76], [.85, 92], [1.04, 82]], chest: [[1.3, -46], [1.2, -92], [1, -110]], belly: [[.62, -124], [.3, -130], [.04, -84]], butt: [[-.26, -50], [-.32, 10]], fore: [94, 60, 42, 40], hind: [130, 76, 44, 40], f: [152, 142], h: [114, 112], hock: [-26, -104], low: 112, stride: [58, 120] },
    bo: { hoof: 1, split: 1, shoe: .8, len: 250, sh: 296, hp: 310, neck: [122, -60], nw: 96, head: 1.2, tilt: .5, top: 46, back: [[-.18, 48], [.02, 68], [.5, 56], [.8, 70], [.98, 88]], chest: [[1.36, -24], [1.28, -72], [1.02, -88]], belly: [[.62, -92], [.3, -98], [.04, -64]], butt: [[-.26, -40], [-.32, 10]], fore: [76, 44, 30, 28], hind: [108, 60, 32, 28], f: [142, 131], h: [102, 99], hock: [-24, -110], low: 88, stride: [54, 116] },
    de: { hoof: 1, split: 1, shoe: .86, len: 140, sh: 160, hp: 166, neck: [54, -76], nw: 48, head: .8, tilt: .42, top: 46, back: [[-.18, 28], [.04, 42], [.5, 34], [.86, 44]], chest: [[1.3, 0], [1.22, -30], [1, -46]], belly: [[.62, -52], [.3, -54], [.04, -36]], butt: [[-.26, -22], [-.32, 6]], fore: [38, 25, 16, 15], hind: [58, 34, 17, 15], f: [77, 71], h: [54, 53], hock: [-16, -60], low: 50, stride: [32, 64] },
    lon: { hoof: 1, split: 1, shoe: 1.24, len: 196, sh: 98, hp: 102, neck: [92, 0], nw: 108, head: 1.16, tilt: .12, top: 44, back: [[-.16, 54], [.1, 76], [.5, 64], [.85, 74], [1.06, 66]], chest: [[1.24, -30], [1.06, -56]], belly: [[.7, -70], [.35, -74], [.05, -56]], butt: [[-.2, -24], [-.27, 18]], fore: [46, 33, 23, 21], hind: [66, 42, 23, 21], f: [47, 45], h: [38, 37], hock: [-12, -30], low: 68, stride: [24, 48] },
    soi: { len: 176, sh: 186, hp: 186, neck: [72, -58], nw: 104, head: 1.16, top: 40, back: [[-.2, 30], [.05, 46], [.5, 42], [.86, 62]], chest: [[1.36, 0], [1.3, -40], [1, -64]], belly: [[.62, -56], [.3, -42], [.06, -28]], butt: [[-.25, -24], [-.33, 6]], fore: [58, 37, 25, 23], hind: [86, 50, 26, 23], f: [84, 89], h: [72, 70], hock: [-22, -54], low: 60, stride: [46, 92] },
    ho: { len: 300, sh: 232, hp: 230, neck: [94, -40], nw: 146, head: 1.8, calm: .08, top: 40, back: [[-.16, 46], [.06, 66], [.5, 52], [.86, 72]], chest: [[1.24, -6], [1.18, -50], [1, -72]], belly: [[.62, -84], [.3, -72], [.05, -50]], butt: [[-.2, -36], [-.26, 8]], fore: [88, 62, 42, 40], hind: [118, 74, 42, 40], f: [104, 111], h: [89, 87], hock: [-28, -66], low: 80, stride: [58, 120] },
  };
  const walk = (ph, r, lift) => { ph = (ph % 1 + 1) % 1; return ph < .5 ? [mix(r, -r, ph * 2), 0, 0] : [mix(-r, r, (ph - .5) * 2), -Math.sin((ph - .5) * TAU) * lift, .5 * Math.sin((ph - .5) * TAU)]; };
  /* Khớp của một con đang làm gì: S vai, R hông, N đầu, tilt đầu cúi bao nhiêu, legs: sau gần, trước gần, sau xa, trước xa. */
  function bones(o) {
    const K = Q[o.kind], P = o.pose, m = o.mood, p = o.p || 0, u = K.sh / 146, down = P === "nam" || P === "ngu", sit = P === "ngoi" && !K.hoof, go = P === "di" || P === "chay", run = P === "chay", feet = go ? (run ? [0, .5, .12, .62] : [0, .25, .5, .75]).map(d => walk(p + d, K.stride[run ? 1 : 0], (run ? 44 : 18) * u)) : null;
    let S = [K.len / 2, -K.sh], R = [-K.len / 2, -K.hp], tilt = K.tilt || 0, n = [...K.neck], jaw = 0;
    if (down) { S = [K.len * .5, -K.low * 1.12]; R = [-K.len * .5, -K.low]; } if (sit) { R = [-K.len * .38, -K.low * 1.02]; S = [K.len * .24, -K.sh * .98]; n = [K.neck[0] * .62, K.neck[1] * 1.12]; }
    if (run) { const q = s1(p + .1) * 8 * u; S[1] += q; R[1] -= q; n[0] *= 1.12; n[1] *= .84; } if (P === "di") S[1] += s1(p * 2) * 1.6 * u;
    if (m === "so" && !down) { S[1] += 14 * u; R[1] += (sit ? 0 : 20) * u; n[1] *= .7; tilt -= .04; } if (m === "buon") { n[1] *= down ? .55 : .62; n[0] *= 1.1; tilt += K.calm ?? .3; } if (m === "vui") { n[1] *= 1.06; tilt -= .1; } if (m === "du") { n[0] *= 1.18; n[1] *= .74; tilt += .04; }
    if (P === "an") { if (!K.hoof) S[1] += 20 * u; n = [K.neck[0] * (K.hoof ? .9 : 1.36), -S[1] - (K.hoof ? 126 : 66) * K.head]; tilt = K.hoof ? 1.22 : .42; n[1] += 5 * u * s1(p * 2); jaw = .12 + .12 * s1(p * 2); } if (P === "keu") { n[1] *= 1.05; tilt -= .3 + .05 * s1(p * 2); jaw = .72 + .28 * s1(p * 2); }
    if (P === "ngu") { n = [K.neck[0] * 1.12, -S[1] - (K.hoof ? 62 : K.top * .84) * K.head]; tilt = K.hoof ? .3 : .06; } else if (down && !K.hoof) n[1] *= .86;
    if (!go && P !== "an" && P !== "keu") n[1] += 1.6 * u * s1(p); const N = [S[0] + n[0], S[1] + n[1]], legs = [0, 1, 2, 3].map(i => {
      const front = i % 2, off = i > 1 ? 1 : 0, dx = off * (front ? 20 : 24) * u, up = off * -5 * u, J = front ? S : R, a = [J[0] + (front ? 2 : 4) * u + dx * .5, J[1] + 4 * u];
      if (down) return (K.hoof ? front ? [[0, 0], [30, -K.low * .56 / u], [44, -13], [-4, -8]] : [[0, 0], [62, -K.low * .86 / u], [16, -16], [74, -8]] : front ? [[0, 0], [-10, -17], [30, -11], [66, -7]] : [[0, 0], [50, -K.low * .9 / u], [4, -13], [50, -7]]).map(([x, y], j) => j ? [J[0] + x * u + dx * .7, y * u + up] : a);
      if (sit && !front) return [a, [R[0] + 58 * u + dx, -66 * u], [R[0] - 4 * u + dx, -13 * u], [R[0] + 46 * u + dx, -7 * u + up]];
      const [mx, my, turn] = feet ? feet[i] : [0, 0, 0], foot = [J[0] + (front ? sit ? 14 : 2 : -12) * u + dx + mx, -8 * u + up + my];
      if (front) { const [j, e] = joint(a, foot, K.f[0], K.f[1], K.hoof ? -1 : 1); return [a, j, [mix(j[0], e[0], .84), mix(j[1], e[1], .84)], e, turn]; }
      const t = turn * 1.3, h = [foot[0] + K.hock[0] * Math.cos(t) + K.hock[1] * Math.sin(t) * .5, foot[1] + K.hock[1] * Math.cos(t * .6)], [j, e] = joint(a, h, K.h[0], K.h[1], -1); return [a, j, e, foot, turn]; });
    const d = [S[0] - R[0], S[1] - R[1]], l = Math.hypot(...d), at = (x, y) => [R[0] + d[0] * x + d[1] / l * y, R[1] + d[1] * x - d[0] / l * y];
    return { K, u, S, R, N, tilt, jaw, legs, at, down, sit, go };
  }
  const paw = (K, u, x, y, turn, k, far) => put(x, y, turn, u, () => {
    if (K.hoof) { area([[-12, -15, 1], [10, -15, 1], [17, 8, 1], [-14, 8, 1]], far ? "#211917" : "#332823", { line: 3.2, tex: .5 }); if (K.split) line([[4, -10], [6, 8]], 2.6, "#120C0A", .2); return; }
    limb([[-3, -14], [-12, -9], [-13, 4], [-4, 8], [15, 8], [24, 2], [18, -8], [9, -13]], k, { tex: .5, line: 3.4, open: .12 }); for (const q of [8, 16]) thin([[q, 0], [q + 1, 7]], 2, INK, .6);
  });
  function leg(b, i, k, far) {
    const K = b.K, q = b.legs[i], w = i % 2 ? K.fore : K.hind, u = b.u, L = K.low; if ((b.down || b.sit) && !(i % 2)) {   // đùi gập: một mảng tròn, bàn chân thò ra trước
      const x = b.R[0] + (far ? 20 : 0) * u, z = K.hoof ? .8 : 1; paw(K, K.hoof ? u * K.shoe : u, x + 66 * u * z, -7 * u, 0, k, far); limb([[x - 34 * u * z, -L * .9], [x - 8 * u * z, -L * 1.36], [x + 32 * u * z, -L * 1.24], [x + 56 * u * z, -L * .62], [x + 62 * u * z, -2 * u], [x + 10 * u, 0], [x - 34 * u * z, -L * .2]], k, { open: .16, dark: [x, -L, x - 10 * u, 0, .22] }); return; }
    const foot = () => paw(K, K.hoof ? b.u * K.shoe : b.u, q[3][0], q[3][1], q[4] || 0, k, far); if (K.hoof) foot(); const [p, r] = bony(q.slice(0, 4), w), t = tube(p, r, 1), e = area(t, k, { tex: .8, turn: 74, line: 0, dark: [q[0][0] + w[0] * .5, 0, q[0][0] - w[0] * .5, 0, far ? .1 : .2] });
    const n = e.length, m = Math.round(n / 2), a = Math.round(n * (far ? .02 : b.down && i % 2 ? .22 : .15)); V.ink(e.slice(a, m - 1), 3.8); V.ink(e.slice(m + 1, n - a), 3.8); if (!K.hoof) foot();
  }
  /* Thân liền cổ. more vẽ khoang, vằn trong lòng thân. */
  function trunk(b, sk, more) {
    const { K, S, N, at } = b, d = [N[0] - S[0], N[1] - S[1]], l = Math.hypot(...d) || 1, w = K.nw / 2, off = [d[1] / l * w, -d[0] / l * w], low = d[1] > -K.nw * .6, chest = low ? K.chest.slice(1) : K.chest, pts = [...K.back.map(q => at(...q)), [N[0] + off[0], N[1] + off[1]], [N[0] - off[0], N[1] - off[1]], ...chest.map(q => at(...q)), ...K.belly.map(q => at(...q)), ...K.butt.map(q => at(...q))];
    area(pts, sk.base, { tex: 1, turn: 10, line: 4.4, in: () => { more?.(); const v = K.belly[0][1]; gloom([at(-.5, v * .3), at(.2, v * .35), at(.7, v * .5), at(1.2, v * .2), at(1.5, v * 2.4), at(-.5, v * 2.4)]); } });
  }

  /* ---------- chó, sói ---------- */
  function houndHead(o, sk, wolf) {
    const m = o.mood, J = o.jaw || 0, flat = m === "buon" || m === "so" || o.pose === "ngu", tip = wolf || o.coat !== "den" ? sk.dark : dim(sk.base, .3);
    const ear = (x, y, e) => flat ? area(m === "so" ? [[x - 6, y + 4], [x - 34, y - 10], [x - 48, y + 10, 1], [x - 22, y + 18], [x + 8, y + 16]] : [[x - 4, y], [x - 26, y + 2], [x - 32, y + 34], [x - 18, y + 46, 1], [x - 2, y + 30], [x + 14, y + 8]], e ? tip : dim(tip, .2), { tex: 1, turn: 70, line: 3.6 }) : (area([[x - 15, y + 12], [x - 13, y - 14], [x - 2, y - 36, 1], [x + 14, y - 18], [x + 22, y + 6]], e ? tip : dim(tip, .2), { tex: 1, turn: 80, line: 3.6 }), e && area([[x - 5, y + 4], [x - 5, y - 10], [x, y - 24, 1], [x + 9, y - 10], [x + 12, y + 4]], blend(sk.base, "#8E4A3E", .45), { line: 0, tex: .5 }));
    ear(20, -30, 0);
    if (J) { area([[16, 18], [52, 16], [62, 20 + 14 * J], [52, 32 + 20 * J], [26, 36 + 12 * J]], sk.under, { line: 3.4, tex: .4 }); area([[22, 16], [58, 12], [58, 20 + 12 * J], [46, 24 + 16 * J], [28, 26 + 8 * J]], "#4E1A19", { line: 0, tex: 0 }); area([[32, 24 + 4 * J], [48, 20 + 6 * J], [54, 24 + 12 * J], [42, 28 + 14 * J]], "#B4574E", { line: 0, tex: .3 }); }
    area([[-38, 0], [-34, -26], [-8, -42], [22, -38], [36, -22], [50, -12], [70, -6], [78, 6], [70, J ? 18 : 22], [48, J ? 20 : 30], [20, 36], [-10, 38], [-32, 24]], sk.base, { tex: .8, turn: 20, line: 4.2, in() {
      area([[30, -2], [52, -8], [84, -4], [84, 40], [18, 44], [14, 22]], sk.under, { line: 0, tex: .5 }); if (o.coat === "khoang") area([[-44, -50], [14, -48], [22, -20], [6, 4], [-44, 10]], sk.spot, { line: 0, tex: .8 }); if (wolf) area([[-44, 40], [-20, 8], [6, 14], [18, 40]], sk.under, { line: 0, tex: 1 });
      gloom([[-46, 6], [-26, 14], [-4, 32], [24, 40], [-44, 50]], .26, "#3A2018"); } });
    ear(-20, -26, 1);
    eye(o, 6, -8, wolf ? 5.6 : 6.6, 1, wolf ? "#C99A3C" : null); eye(o, 36, -12, wolf ? 4.6 : 5.4, -1, wolf ? "#C99A3C" : null);
    area([[63, -8], [74, -9], [82, -1], [77, 7], [68, 6], [62, 0]], "#231A19", { line: 2.4, tex: 0, shake: .3 }); V.c.fillStyle = "#8C7F78"; V.c.fillRect(70, -5, 5, 2.4);
    if (J) { line([[72, 18], [50, 20], [28, 17]], 3.2, INK, .3); if (m === "du") for (const x of [56, 66]) area([[x - 4, 17, 1], [x + 4, 17, 1], [x, 27, 1]], "#F2E9D4", { line: 1.6, tex: 0, shake: .1 }); }
    else { line([[74, 8], [72, 15], [58, 21], [42, m === "vui" ? 17 : m === "buon" ? 26 : 21]], 3.2, INK, .3); if (m === "du") { thin([[48, 4], [58, 8]], 2.4); for (const x of [54, 64]) area([[x - 4, 17, 1], [x + 4, 16, 1], [x, 26, 1]], "#F2E9D4", { line: 1.6, tex: 0, shake: .1 }); } if (m === "vui") area([[50, 20], [64, 17], [66, 32], [57, 40], [50, 32]], "#C0645A", { line: 2.6, tex: .3 }); }
    for (const [x, y] of [[56, 8], [62, 11], [54, 13]]) { V.c.fillStyle = "rgba(42,30,25,.55)"; V.c.fillRect(x, y, 2.4, 2.4); }
  }
  function houndTail(o, b, sk, wolf) {
    const [x, y] = b.at(-.26, 16), u = b.u, m = o.mood, w = s1((o.p || 0) * (m === "vui" ? 2 : 1)) * (m === "vui" ? 14 : 4), q = (...l) => l.map(([a, d]) => [x + a * u, y + d * u]);
    const pts = b.down || b.sit ? [[x + 8, y], [x - 26 * u, Math.min(y + 24 * u, -14 * u)], [x - 58 * u, -12 * u], [x - 92 * u, (-16 - Math.max(w, 0)) * u]] : m === "so" ? q([6, 0], [-12, 30], [4, 62], [34, 74]) : m === "buon" || wolf && m !== "vui" ? q([6, 0], [-22, 26], [-32, 66 + w * .3], [-24 + w, 104]) : m === "du" ? q([6, 0], [-22, -20], [-36, -56], [-34 + w * .3, -92]) : q([6, 2], [-30, -26], [-34 + w * .5, -72], [-8 + w, -92], [10 + w, -84]);
    limb(tube(pts, (wolf ? [26, 40, 36, 14, 2] : [24, 27, 22, 12, 2]).filter((_, i) => i < pts.length - 1 || i === 4).map(v => v * u)), sk.base, { open: .06, tex: 1, dark: [x, y - 60 * u, x, y + 40 * u, .2] });
  }
  /* ---------- mèo ---------- */
  function catHead(o, sk) {
    const m = o.mood, J = o.jaw > .3 ? o.jaw : 0, flat = m === "so" || m === "du", stripes = o.coat === "van" || o.coat === "vang", dark = o.coat === "van" ? "#5D4630" : dim(sk.base, .34);
    const ear = (x, e) => { const h = flat ? -36 : -62; area([[x - 16, -20], [x - (flat ? 22 : 12), h, 1], [x + 8, -36], [x + 17, -24]], sk.base, { tex: 1, turn: 80, line: 3.6 }); area([[x - 9, -24], [x - (flat ? 15 : 9), h + 12, 1], [x + 7, -28]], "#C08A7C", { line: 0, tex: .4 }); };
    ear(26, 0); ear(-18, 1);
    area([[-40, 2], [-36, -24], [-12, -38], [16, -38], [38, -24], [43, 0], [38, 20], [20, 34], [-10, 35], [-32, 22]], sk.base, { tex: .8, turn: 20, line: 4.2, in() {
      if (o.coat === "khoang") { area([[-50, -50], [-4, -50], [-4, -14], [-18, 6], [-50, 6]], "#B9793C", { line: 0, tex: .8 }); area([[16, -50], [50, -50], [50, -4], [30, -2], [18, -18]], sk.spot, { line: 0, tex: .8 }); }
      area([[4, 8], [16, 4], [30, 8], [40, 22], [26, 40], [-4, 40], [-6, 20]], sk.under, { line: 0, tex: .4 }); if (stripes) { for (const x of [-8, 6, 20]) line([[x, -42], [x + 2, -22]], 5, dark, .4); for (const y of [2, 12]) line([[-42, y], [-22, y + 1]], 4.6, dark, .4); line([[42, 4], [32, 6]], 4, dark, .3); }
      gloom([[-46, 6], [-26, 14], [-6, 32], [20, 40], [-44, 50]], .22, "#3A2018"); } });
    eye(o, -2, -4, 7.4, 1, "#B9B45C"); eye(o, 28, -4, 6.6, -1, "#B9B45C");
    if (J) area([[8, 18], [18, 15], [28, 18], [26, 25 + 9 * J], [18, 29 + 10 * J], [11, 25 + 8 * J]], "#4E1A19", { line: 2.8, tex: 0, shake: .3 }); area([[11, 8, 1], [23, 8, 1], [17, 15]], "#B4645A", { line: 2.2, tex: 0, shake: .2 }); if (!J) { line([[17, 14], [15, 20], [5, { vui: 14, buon: 25 }[m] || 18]], 2.8, INK, .2); line([[17, 14], [20, 21], [28, { vui: 13, buon: 24 }[m] || 17]], 2.8, INK, .2); }
    for (const [x, e] of [[2, -1], [32, 1]]) for (const d of [-3, 3, 9]) thin([[x, 14 + d * .5], [x + e * 36, 9 + d * 1.6]], 1.7, INK, .55);
  }
  function catTail(o, b, sk) {
    const [x, y] = b.at(-.24, 10), m = o.mood, w = s1(o.p || 0) * 7, dark = o.coat === "van" ? "#5D4630" : dim(sk.base, .34), pts = b.down || b.sit ? [[x + 6, y], [x - 22, -14], [x + 6, -7], [x + 56, -7], [x + 78 + w * .5, -14]] : m === "buon" ? [[x + 4, y], [x - 26, y + 22], [x - 42, y + 52], [x - 64 + w, y + 54]] : m === "so" || m === "du" ? [[x + 4, y], [x - 18, y - 34], [x - 26, y - 74], [x - 24, y - 112]] : [[x + 4, y], [x - 26, y - 10], [x - 38, y - 44], [x - 28 + w, y - 80], [x - 42 + w * 1.6, y - 102]];
    const W = m === "du" || m === "so" ? [18, 28, 30, 4] : [15, 14, 13, 13, 6].slice(-pts.length), t = tube(pts, W); limb(t, sk.base, { open: .04, tex: 1, line: 3.6, in: o.coat === "van" || o.coat === "vang" ? () => { for (let i = 1; i < 9; i++) { const q = i / 9 * (pts.length - 1), a = pts[Math.floor(q)], d = pts[Math.min(Math.floor(q) + 1, pts.length - 1)], f = q % 1, X = mix(a[0], d[0], f), Y = mix(a[1], d[1], f), l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1; line([[X - (d[1] - a[1]) / l * 10, Y + (d[0] - a[0]) / l * 10], [X + (d[1] - a[1]) / l * 10, Y - (d[0] - a[0]) / l * 10]], 4.6, dark, .3); } } : null });
  }
  /* ---------- ngựa ---------- */
  const HAIR = o => ({ den: "#231C1B", trang: "#C9BEA6", xam: "#55514E", vang: "#E2CFA2" }[o.coat] || "#2B1D18");
  function horseHead(o, sk) {
    const J = o.jaw || 0, m = o.mood, back = m === "du" || m === "so", h = HAIR(o), ear = (x, k) => area(back ? [[x - 6, -30], [x - 34, -50, 1], [x + 10, -38]] : [[x - 9, -28], [x - 6, -58], [x + 4, -72, 1], [x + 12, -50], [x + 11, -30]], k, { tex: .8, line: 3.6 });
    ear(4, dim(sk.base, .25)); if (J) area([[40, 14], [98, 8], [104, 18 + 12 * J], [84, 24 + 18 * J], [44, 30]], dim(sk.base, .15), { line: 3.4 });
    area([[-40, -6], [-30, -34], [0, -42], [34, -34], [76, -24], [106, -20], [121, -4], [116, 13], [94, 17], [62, 16], [40, 32], [10, 44], [-22, 36]], sk.base, { tex: .9, turn: 14, line: 4.4, in() {
      area([[88, -40], [140, -40], [140, 40], [80, 40], [92, 4]], o.coat === "trang" ? "#B9A79A" : dim(sk.base, .34), { line: 0, tex: .6 }); if (o.coat === "nau" || o.coat === "den") area([[14, -44], [40, -40], [84, -28], [80, -20], [40, -28], [14, -34]], "#DDD0B8", { line: 0, tex: .4 }); gloom([[-50, 10], [-10, 22], [30, 18], [60, 8], [70, 60], [-50, 60]], .26); } });
    ear(-12, sk.base); area([[-26, -34], [-10, -58], [10, -50], [28, -26], [22, -8], [12, -28], [2, -10], [-4, -32], [-16, -18]], h, { tex: 1, turn: 60, line: 3.2 });
    eye(o, 30, -12, 7.4, 1); oval(107, -6, 5, 3.6, "#241A18", { line: 0, tex: 0 }); line([[114, 9], [96, 10], [84, m === "buon" ? 15 : 7]], 3, INK, .3); thin([[8, 30], [30, 24], [44, 8]], 2.6, INK, .45);
    if (o.gear) { const g = "#5B2E24"; line([[60, -31], [58, -6], [64, 17]], 7, g); line([[62, -8], [20, -2], [-24, 8]], 6.4, g); line([[-20, -36], [-14, 0], [-10, 40]], 6.4, g); oval(61, -4, 7, 7, "#B58A3E", { line: 2.6 }); }
  }
  function mane(o, b) { const { S, N } = b, h = HAIR(o), [wx, wy] = b.at(.84, 84), d = [N[0] - wx, N[1] - wy], up = [d[1], -d[0]].map(v => v / Math.hypot(...d)), at = (t, v) => [wx + d[0] * t + up[0] * v, wy + d[1] * t + up[1] * v]; const pts = [at(d[1] > 0 ? .1 : -.08, -4)]; for (let i = 0; i <= 5; i++) pts.push(at(i / 5 * 1.02, 30 + (i % 2 ? 7 : 0))); for (let i = 5; i >= 0; i--) pts.push(at(i / 5 * .98 + .02, (i % 2 ? -26 : -4) + 6 * s1((o.p || 0) + i * .17)).concat(1)); area(pts, h, { tex: 1, turn: 50, line: 3.6 }); }
  function horseTail(o, b) { const [x, y] = b.at(-.3, 30), go = o.pose === "chay", w = s1(o.p || 0) * 12, low = b.down; area(low ? [[x + 12, y - 12], [x - 34, y + 10], [x - 80, -34], [x - 130, -8, 1], [x - 70, -4], [x - 14, y + 44]] : go ? [[x + 12, y - 12], [x - 40, y - 30], [x - 120, y - 10 + w], [x - 190, y + 40 + w, 1], [x - 130, y + 50 + w], [x - 60, y + 40], [x + 4, y + 30]] : [[x + 12, y - 14], [x - 28, y - 4], [x - 50 + w * .4, y + 80], [x - 56 + w, y + 190], [x - 40 + w * 1.4, y + 244, 1], [x - 18 + w, y + 180], [x - 8 + w * .4, y + 90], [x + 8, y + 26]], HAIR(o), { tex: 1, turn: 80, line: 3.8 }); }

  /* ---------- trâu, bò, dê ---------- */
  function cattleHead(o, sk) {
    const J = o.jaw || 0, m = o.mood, kind = o.kind, trau = kind === "trau", de = kind === "de", small = o.grown === "non", low = m === "buon" || m === "so" ? 16 : 0, nose = de ? dim(sk.base, .12) : trau ? "#4A4442" : blend(sk.base, "#D9B7A2", .6), bone = trau ? "#6A625A" : de ? "#7E7264" : "#C9BB9C";
    const horn = (dx, dy, k) => { if (small) return; const p = trau ? [[0, -22], [-38, -40], [-92, -48], [-132, -84], [-132, -138]] : de ? [[-4, -34], [-14, -70], [-42, -94], [-70, -90]] : [[2, -34], [-2, -60], [16, -82], [30, -100]], w = trau ? [32, 33, 28, 18, 2] : de ? [17, 15, 10, 2] : [18, 15, 10, 2], at = p.map(([x, y]) => [x + dx, y + dy]); limb(tube(at, w, 1), k, { open: .04, turn: 60, line: 3.6 }); for (let i = 1; i < (trau ? 6 : 5); i++) { const q = i / 7 * (at.length - 1), a = at[Math.floor(q)], b = at[Math.floor(q) + 1], f = q % 1, l = Math.hypot(b[0] - a[0], b[1] - a[1]), r = mix(w[0], w[2], i / 7) * .42, X = mix(a[0], b[0], f), Y = mix(a[1], b[1], f); thin([[X - (b[1] - a[1]) / l * r, Y + (b[0] - a[0]) / l * r], [X + (b[1] - a[1]) / l * r, Y - (b[0] - a[0]) / l * r]], 2.2, INK, .4); } };
    const ear = (dx, k) => area([[-18 + dx, -28], [-44 + dx, -34 + low], [-68 + dx, -22 + low * 1.8], [-50 + dx, -6 + low * 1.6], [-20 + dx, -10]], k, { tex: .8, line: 3.6 });
    horn(16, trau ? 0 : -2, dim(bone, .25)); if (trau) horn(0, 0, bone); if (J) area([[40, 16], [98, 12], [104, 20 + 12 * J], [84, 28 + 18 * J], [44, 34]], dim(sk.base, .15), { line: 3.4 });
    area([[-38, -10], [-26, -36], [4, -42], [42, -32], [82, -24], [110, -22], [122, -4], [116, 16], [90, 22], [56, 22], [30, 36], [2, 42], [-26, 30]], sk.base, { tex: .9, turn: 14, line: 4.4, in() {
      area(de ? [[96, -40], [140, -40], [140, 40], [92, 40]] : [[84, -44], [140, -44], [140, 44], [76, 44], [90, 0]], nose, { line: 0, tex: .5 }); if (o.coat === "khoang") area([[-50, -50], [40, -50], [30, -4], [10, 50], [-50, 50]], sk.spot, { line: 0, tex: 1 }); if (de && o.coat !== "trang") area([[20, -44], [90, -30], [86, -14], [24, -26]], sk.under, { line: 0, tex: .4 });
      gloom([[-50, 10], [-10, 22], [30, 18], [60, 10], [70, 60], [-50, 60]], .26); } });
    if (de) area([[34, 28], [58, 22], [60, 44], [44, 78, 1], [36, 52]], o.coat === "trang" ? "#CFC3AA" : sk.dark, { tex: 1, turn: 84, line: 3.2 });
    if (!trau) horn(0, 0, bone); ear(0, sk.base); eye(o, 26, -14, trau ? 7 : 7.6, 1); oval(108, -8, de ? 4 : 6.4, de ? 3 : 4.4, "#1F1513", { line: 0, tex: 0 }); line([[116, 10], [96, 13], [80, m === "buon" ? 18 : 10]], 3, INK, .3); thin([[4, 30], [28, 26], [44, 10]], 2.6, INK, .4);
    if (o.gear) { const g = "#8A6B42"; line([[-22, -34], [-16, 0], [-12, 38]], 6, g); line([[-14, 6], [40, 4], [104, -2]], 5, g); }
  }
  function tuftTail(o, b, sk) { const [x, y] = b.at(-.27, 36), u = b.u, w = s1(o.p || 0) * 10 * u, short = o.kind === "de"; if (short) return limb(tube([[x + 8, y + 4], [x - 14, y - 12], [x - 20 + w * .4, y - 40]], [22, 20, 3]), sk.base, { open: .06, tex: 1 }); const e = b.down ? [x - 46 * u, -10 * u] : [x - 20 * u + w, y + 100 * u], h = [mix(x, e[0], .6) - 8 * u, mix(y, e[1], .55)]; limb(tube([[x + 8, y], [x - 16 * u, y + 14 * u], h, e], [15, 12, 9, 8].map(v => v * Math.sqrt(u))), sk.base, { open: .05 }); area(tube([e, [e[0] - 3 * u + w * .2, e[1] + (b.down ? 2 : 14) * u], [e[0] - (b.down ? 34 * u : -w * .3), e[1] + (b.down ? 4 : 34) * u]], [12 * u, 17 * u, 2]), sk.dark, { tex: 1, line: 3.4, turn: 84 }); }
  /* ---------- lợn ---------- */
  function pigHead(o, sk) {
    const J = o.jaw || 0, m = o.mood, pink = blend(sk.base, "#E0A593", .7), down = m === "buon" || m === "so", ear = (dx, k) => area(down ? [[-14 + dx, -40], [8 + dx, -38], [14 + dx, -8], [-4 + dx, 6, 1], [-20 + dx, -16]] : [[-24 + dx, -36], [-18 + dx, -66], [10 + dx, -78, 1], [20 + dx, -50], [10 + dx, -30]], k, { tex: .8, line: 3.6 });
    ear(24, dim(sk.base, .2)); if (J) area([[34, 16], [74, 14], [76, 24 + 12 * J], [56, 34 + 14 * J], [30, 36]], pink, { line: 3.4 });
    area([[-46, -6], [-32, -40], [6, -48], [34, -34], [56, -20], [84, -25], [91, -4], [86, 16], [62, 20], [48, 36], [10, 48], [-28, 40]], sk.base, { tex: .9, turn: 14, line: 4.4, in() { if (o.coat === "khoang") area([[-60, -60], [30, -60], [22, -10], [-10, 10], [-60, 6]], sk.spot, { line: 0, tex: 1 }); gloom([[-60, 14], [-20, 26], [24, 26], [50, 16], [60, 70], [-60, 70]], .22); } });
    oval(86, -4, 9.5, 21, pink, { line: 3.6, tex: .4 }); for (const y of [-11, 4]) oval(87, y, 2.6, 4, "#5E2F29", { line: 0, tex: 0 }); ear(0, sk.base); eye(o, 32, -14, 5.6, 1); line([[74, 18], [58, 24], [44, m === "vui" ? 14 : m === "buon" ? 28 : 20]], 3, INK, .3); thin([[56, -16], [62, -4], [58, 6]], 2.4, INK, .5); thin([[20, -34], [30, -28]], 2.4, INK, .5);
  }
  function pigTail(o, b, sk) { const [x, y] = b.at(-.24, 30), w = s1(o.p || 0) * 4, a = o.mood === "buon" || o.mood === "so" ? 1 : 0; line(a ? [[x + 4, y], [x - 14, y + 14], [x - 12 + w, y + 44]] : [[x + 4, y], [x - 20, y - 6], [x - 26 + w, y - 28], [x - 8, y - 30], [x - 10, y - 10], [x - 30 + w, y - 8]], 9.5, INK, .3); line(a ? [[x + 4, y], [x - 14, y + 14], [x - 12 + w, y + 42]] : [[x + 4, y], [x - 20, y - 6], [x - 26 + w, y - 28], [x - 8, y - 30], [x - 10, y - 10], [x - 28 + w, y - 8]], 5, sk.base, .3); }
  /* ---------- hổ ---------- */
  function tigerHead(o, sk) {
    const m = o.mood, J = o.jaw || 0, k = "#33241E", white = "#EFE4CB", flat = m === "so" || m === "du", ear = (x, e) => { oval(x, flat ? -32 : -40, 14, 13, sk.base, { line: 3.6, tex: 1 }); oval(x + 1, flat ? -30 : -37, 7, 7, e ? "#8E6A58" : "#6E5046", { line: 0, tex: .4 }); };
    ear(26, 0); ear(-26, 1); if (J) { area([[-2, 20], [36, 20], [36, 34 + 18 * J], [18, 46 + 20 * J], [0, 36 + 18 * J]], white, { line: 3.6, tex: .4 }); area([[2, 18], [34, 18], [32, 30 + 14 * J], [18, 36 + 16 * J], [4, 30 + 14 * J]], "#4E1A19", { line: 0, tex: 0 }); area([[8, 28 + 6 * J], [18, 24 + 6 * J], [28, 28 + 6 * J], [18, 36 + 12 * J]], "#B4574E", { line: 0, tex: .3 }); }
    area([[-46, 2], [-42, -24], [-18, -44], [14, -46], [38, -28], [48, -4], [46, 18], [36, J ? 26 : 38], [18, J ? 26 : 42], [-4, J ? 28 : 40], [-32, 32]], sk.base, { tex: .9, turn: 20, line: 4.4, in() {
      area([[-60, 10], [-30, 6], [-8, 22], [-14, 50], [-60, 50]], white, { line: 0, tex: 1 }); area([[60, 6], [44, 8], [32, 22], [36, 50], [60, 50]], white, { line: 0, tex: 1 }); area([[0, 6], [16, 0], [34, 6], [42, 22], [28, 46], [2, 46], [-6, 22]], white, { line: 0, tex: .5 }); for (const x of [-6, 27]) oval(x, -21, 9, 5, white, { line: 0, tex: .4 });
      for (const [a, b, d] of [[[10, -48], [11, -36], [10, -26]], [[-2, -46], [2, -38], [4, -32]], [[24, -46], [19, -38], [16, -32]], [[-50, -10], [-36, -8], [-26, -4]], [[-50, 6], [-36, 8], [-24, 12]], [[-46, 24], [-32, 22], [-22, 24]], [[56, -8], [44, -6], [38, -2]], [[56, 12], [46, 12], [40, 14]]]) area(tube([a, b, d], [7, 6, 1]), k, { line: 0, tex: 0 }); gloom([[-60, 14], [-30, 24], [-6, 40], [20, 50], [-50, 56]], .18); } });
    eye(o, -5, -8, 6.6, 1, "#D2A548"); eye(o, 27, -8, 6, -1, "#D2A548"); thin([[4, -4], [6, 8]], 2.4, INK, .5); thin([[22, -4], [21, 8]], 2.4, INK, .4); area([[4, 7, 1], [24, 7, 1], [18, 16], [10, 16]], "#B4645A", { line: 2.6, tex: 0, shake: .3 });
    if (J) for (const x of [6, 28]) area([[x - 4, 21, 1], [x + 4, 21, 1], [x, 36, 1]], "#F2E9D4", { line: 1.8, tex: 0, shake: .1 }); line([[14, 16], [12, 23], [0, m === "buon" ? 30 : 24]], 3, INK, .2); line([[14, 16], [18, 23], [30, m === "buon" ? 29 : 23]], 3, INK, .2); for (const [x, e] of [[0, -1], [30, 1]]) for (const d of [0, 6]) thin([[x, 20 + d], [x + e * 30, 18 + d * 1.8]], 1.8, INK, .5);
  }
  function tigerTail(o, b, sk) { const [x, y] = b.at(-.2, 26), w = s1(o.p || 0) * 14, pts = b.down || b.sit ? [[x + 10, y], [x - 50, -30], [x - 116, -12], [x - 176, -18], [x - 206, -34 - Math.max(w, 0)]] : [[x + 10, y], [x - 44, y + 22], [x - 74, y + 92], [x - 118 + w * .4, y + 120], [x - 160 + w, y + 84]]; limb(tube(pts, [34, 30, 26, 25, 12]), sk.base, { open: .05, tex: 1, in() { for (let i = 1; i < 10; i++) { const q = i / 9.6 * 4, a = pts[Math.floor(q)], d = pts[Math.min(Math.floor(q) + 1, 4)], f = q % 1, X = mix(a[0], d[0], f), Y = mix(a[1], d[1], f), l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, N = [-(d[1] - a[1]) / l * 20, (d[0] - a[0]) / l * 20]; line([[X + N[0], Y + N[1]], [X - N[0], Y - N[1]]], i > 8 ? 22 : 8, "#33241E", .4); } } }); }

  /* ---------- gà, vịt, chim, quạ ---------- */
  // leg: chân cao, body: thân nhìn nghiêng kể cả đuôi, wing: cánh khép, root: gốc cổ, head: tâm đầu, nw: bề ngang cổ ở gốc và ở đầu, r: đầu to
  const F = {
    ga_mai: { leg: 40, body: [[50, -96], [56, -70], [34, -46], [-12, -40], [-50, -56], [-72, -92], [-96, -142, 1], [-74, -146], [-46, -116], [-6, -104], [26, -112]], wing: [[26, -92], [26, -70], [0, -54], [-38, -58], [-66, -76, 1], [-40, -90], [-6, -100]], root: [34, -88], head: [54, -150], nw: [58, 30], r: 17, feet: [-6, 16] },
    ga_trong: { leg: 58, body: [[60, -126], [68, -92], [42, -62], [-10, -56], [-44, -72], [-60, -104], [-62, -132], [-30, -132], [20, -138]], wing: [[34, -118], [34, -90], [6, -72], [-34, -76], [-66, -92, 1], [-38, -110], [0, -124]], root: [44, -112], head: [66, -194], nw: [70, 34], r: 19, feet: [-4, 20] },
    ga_con: { leg: 13, body: [[20, -30], [20, -16], [8, -9], [-10, -10], [-22, -20], [-26, -30, 1], [-10, -34], [8, -37]], wing: [[8, -28], [6, -18], [-10, -17], [-16, -24, 1], [-4, -30]], root: [8, -28], head: [15, -45], nw: [22, 20], r: 13, feet: [-3, 6] },
    vit: { leg: 20, web: 1, body: [[70, -66], [68, -42], [40, -22], [-14, -18], [-60, -32], [-92, -62], [-108, -84, 1], [-78, -80], [-30, -84], [26, -84]], wing: [[34, -70], [28, -46], [-10, -34], [-52, -46], [-84, -64, 1], [-40, -76], [0, -80]], root: [54, -62], head: [74, -130], nw: [48, 28], r: 20, feet: [-6, 18] },
    chim: { leg: 14, body: [[26, -42], [26, -26], [10, -14], [-12, -16], [-28, -28], [-62, -24, 1], [-60, -36, 1], [-26, -44], [6, -52]], wing: [[14, -40], [8, -26], [-16, -26], [-46, -30, 1], [-20, -42]], root: [14, -40], head: [26, -56], nw: [30, 22], r: 14, feet: [-4, 6] },
    qua: { leg: 28, body: [[50, -80], [48, -54], [22, -32], [-16, -32], [-48, -48], [-112, -42, 1], [-108, -62, 1], [-50, -78], [8, -94]], wing: [[28, -78], [20, -54], [-22, -46], [-92, -48, 1], [-40, -74], [0, -84]], root: [30, -76], head: [54, -110], nw: [52, 38], r: 23, feet: [-4, 14] },
  };
  function fowl(o, sk) {
    const c = V.c, K = F[o.kind], P = o.pose, m = o.mood, p = o.p || 0, kind = o.kind, hen = kind === "ga_mai", cock = kind === "ga_trong", chick = kind === "ga_con", duck = kind === "vit", crow = kind === "qua", bird = kind === "chim", big = K.head[1] / -150, go = P === "di" || P === "chay", down = ["nam", "ngu", "ngoi"].includes(P), fly = P === "bay", swim = P === "boi", shut = o.blink || P === "ngu", yell = P === "keu" ? .6 + .4 * s1(p * 2) : 0;
    const red = "#A83A2C", horn = duck || chick ? "#D08C34" : crow ? "#38322F" : "#C79A48", shank = duck || chick ? "#CC8034" : crow ? "#38322F" : "#BD924A", lift = down || swim ? K.leg - 6 : 0, bob = go ? Math.abs(s1(p)) * -4 * big : 0, rise = fly ? -K.leg - 150 : lift + bob, lean = go ? .06 : P === "an" ? .22 : m === "so" ? .1 : m === "buon" ? .06 : 0;
    const H = [...K.head]; if (P === "an") { H[0] = K.root[0] + (duck ? 62 : 42) * big + 8; H[1] = -K.r - 10 * big + 5 * big * s1(p * 2); } else if (P === "ngu") { H[0] = K.root[0] + 14 * big; H[1] = K.root[1] - K.r * .9; } else { if (P === "keu") { H[1] -= 12 * big; H[0] += 4; } if (m === "buon" || down) { H[1] += 18 * big; H[0] += 6 * big; } if (m === "so") H[1] += 12 * big; if (go) H[0] += 7 * big * s1(p * 2); else H[1] += 1.5 * s1(p); if (fly) { H[0] += 24 * big; H[1] = K.root[1] - 16 * big; } }
    if (!down && !swim) for (const i of [1, 0]) {
      const x = K.feet[i], [dx, dy] = go ? walk(p + i * .5, (P === "chay" ? 26 : 15) * big, 14 * big) : [0, 0], k = i ? dim(shank, .25) : shank, a = [x, -K.leg - 10 * big + bob], e = fly ? [x - 34 * big, a[1] + 26 * big + rise] : [x + dx, dy - 2]; if (fly) a[1] += rise; const w = (duck || chick ? 5.4 : 6.6) * Math.max(big, .5), j = [mix(a[0], e[0], .5) - 5 * big, mix(a[1], e[1], .46)];
      if (!duck && !chick) area(tube([[x + 3, a[1] - 12 * big], [j[0] + 2, j[1]]], [22 * big, 9 * big]), dim(sk.base, .15 + i * .12), { line: 3, tex: .6 }); line([a, j, e], w + 4, INK, .2); line([a, j, e], w, k, .2);
      if (duck) area([[e[0] - 7, e[1] - 3], [e[0] + 24, e[1] - 6, 1], [e[0] + 26, e[1] + 4, 1], [e[0] - 6, e[1] + 4]], k, { line: 2.8, tex: .3 }); else for (const [u, v] of [[22, -1], [17, 4], [-10, 1]]) { const t = [e[0] + u * big, e[1] + v * big]; line([e, t], w * .8 + 3, INK, .1); line([e, t], w * .7, k, .1); }
    }
    c.save(); c.translate(0, rise); const turn = (x, y) => { const X = K.root[0] * 0, Y = -K.leg - 40 * big, C = Math.cos(lean), Z = Math.sin(lean); return [X + (x - X) * C - (y - Y) * Z, Y + (x - X) * Z + (y - Y) * C]; }, set = q => q.map(([x, y, e]) => [...turn(x, y), e]), root = turn(...K.root), hy = P === "an" || down ? H[1] - rise : H[1];
    if (fly) flap(-1);
    if (cock) for (const [i, k] of ["#2E3F3C", "#3E5450", "#26302F", "#4A5E50", "#2E3F3C"].entries()) { const y = i * 11, w = 3 * s1(p + i * .1), a = [[-40, -122 + y], [-84, -196 + y * 1.3], [-126 - i * 4 + w, -204 + y * 1.8], [-150 + i * 5 + w, -148 + y * 1.6]].map(q => turn(...q)); area(tube(a, [20, 25, 21, 3]), k, { line: 3.2, tex: 1, turn: 40 }); }
    area(set(K.body), sk.base, { tex: 1, turn: 16, line: 4.2, dark: [0, -K.leg - 60 * big, 0, -K.leg + 6, .3], in() { if (o.coat === "khoang") for (const [x, y, r] of [[-30, -70, 24], [10, -52, 18], [-54, -90, 18]]) oval(x * Math.abs(big) * 1.1, y * Math.abs(big) * 1.1, r * big, r * big * .8, sk.spot, { line: 0, tex: 1 }); else if (!chick && !crow) area(set([[80, -110 * big], [80, 0], [-30, -K.leg + 4], [10, -K.leg - 16 * big], [44 * big, -K.leg - 34 * big]]), sk.under, { line: 0, tex: .8 }); if (hen || cock) for (let i = 0; i < 16; i++) { const x = V.rnd(-50, 46), y = V.rnd(-K.leg - 64, -K.leg - 8); thin([[x - 5, y], [x, y + 4], [x + 5, y]], 2, INK, .28); } } });
    if (cock || hen) thin(set([[-58, -K.leg - 56], [-76, -K.leg - 84]]), 2.6, INK, .5); if (duck) limb(set([[-84, -76], [-104, -90], [-98, -106], [-82, -102], [-90, -94], [-78, -86]]), sk.base, { line: 3.4, open: .04, tex: .6 });
    if (!fly) { const w = m === "so" || P === "keu" && cock ? 5 * Math.abs(s1(p * 2)) : 0; area(set(K.wing.map(([x, y, e]) => [x, y - w * (x < 0 ? 1 : 0), e])), cock ? "#5E3527" : crow ? "#3B3432" : dim(sk.base, .16), { tex: 1, turn: 8, line: 3.6, in() { for (const d of [.3, .56, .82]) { const a = K.wing[0], b = K.wing.find(q => q[2]) || K.wing[3]; line(set([[mix(a[0], b[0], .15), a[1] + 34 * big * d], [mix(a[0], b[0], .6), a[1] + 40 * big * d + 2], [b[0], b[1]]]), 2.4, "rgba(42,30,25,.5)", .3); } } }); }
    const h = [H[0], hy], d = [h[0] - root[0], h[1] - root[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l], [w0, w1] = K.nw.map(v => v / 2), neck = cock ? "#C98B3C" : o.coat === "xam" && duck ? "#4C6048" : sk.base, bow = duck && P !== "an" ? 9 : 0, mid = [mix(root[0], h[0], .5) + bow, mix(root[1], h[1], .5)];
    limb([[root[0] - n[0] * w0, root[1] - n[1] * w0], [mid[0] - n[0] * (w0 + w1) * .46, mid[1] - n[1] * (w0 + w1) * .46], [h[0] - n[0] * w1, h[1] - n[1] * w1], [h[0] + n[0] * w1, h[1] + n[1] * w1], [mid[0] + n[0] * (w0 + w1) * .46, mid[1] + n[1] * (w0 + w1) * .46], [root[0] + n[0] * w0, root[1] + n[1] * w0]], neck, { open: .1, tex: 1, turn: 80, line: 4 });
    if (cock) for (let i = -2; i < 3; i++) thin([[mid[0] + n[0] * i * 9, mid[1] + n[1] * i * 9], [root[0] + n[0] * i * 13, root[1] + n[1] * i * 13]], 2.6, "#7A3E22", .7); if (duck && o.coat !== "trang") thin([[mid[0] - n[0] * 16, mid[1] - n[1] * 16], [mid[0] + n[0] * 16, mid[1] + n[1] * 16]], 7, "#E3D9C3", .9);
    put(h[0], h[1], P === "an" ? .75 : P === "keu" ? -.3 : m === "buon" || P === "ngu" ? .22 : 0, K.r / 20, () => {
      if (cock) area([[-20, -10], [-24, -34], [-10, -28], [-8, -46], [4, -32], [12, -44], [16, -26], [26, -28], [20, -8]], red, { line: 3.4, tex: .5 }); if (hen) area([[-8, -14], [-10, -28], [0, -24], [6, -32], [12, -22], [18, -12]], red, { line: 3.2, tex: .5 });
      if (duck) { area([[12, -6], [30, -5], [50, 0], [54, 6], [40, 9 - yell * 4], [14, 10]], horn, { line: 3.4, tex: .4 }); if (yell) area([[14, 9], [40, 10], [50, 14 + 8 * yell], [34, 16 + 8 * yell], [14, 15]], dim(horn, .15), { line: 3, tex: .3 }); }
      else { const b = crow ? 1.5 : bird ? .8 : 1; area([[13, -8, 1], [28 * b + 4, -4], [36 * b, 2 - yell * 4, 1], [14, 5, 1]], horn, { line: 3, tex: .4 }); area([[14, 4, 1], [30 * b, 4 + yell * 9, 1], [14, 11, 1]], dim(horn, .2), { line: 2.6, tex: .3 }); }
      area([[-20, 2], [-16, -15], [2, -21], [17, -12], [20, 3], [12, 15], [-4, 18], [-17, 13]], duck && o.coat === "xam" ? "#4C6048" : cock ? "#B9572F" : neck, { tex: .8, line: 3.8, in() { if (hen || cock) area([[4, -12], [20, -12], [22, 12], [6, 12]], red, { line: 0, tex: .3 }); } }); limb([[-20, 0], [-16, 16], [0, 26], [14, 14], [14, 2], [-6, -4]], neck, { line: 0, tex: .8 });
      if (hen || cock) area([[8, 8], [18, 10], [19, 24 + (cock ? 6 : 0)], [11, 28 + (cock ? 8 : 0)], [6, 18]], red, { line: 2.8, tex: .4 }); eye({ ...o, shut }, 7, -4, duck || chick ? 4 : 3.8, 1, crow || hen || cock ? "#D9A545" : null);
    });
    if (fly) flap(1); c.restore(); if (swim) ripple(0, 0, 130 * big, p);
    /* Cánh dang: mép trước cong từ vai ra đầu cánh, mép sau so le lông. e: 1 cánh gần, -1 cánh xa. */
    function flap(e) {
      const W = K.body[0][0] - K.body.reduce((a, q) => Math.min(a, q[0]), 0), [x, y] = turn(K.root[0] - W * .06, K.root[1] + (e > 0 ? 8 : -4) * big), L = W * (bird || crow ? 1.05 : .82), a = mix(-.55, 1, (c1(p) + 1) / 2), tip = [x - W * (.3 + .16 * (1 - Math.abs(a))) + e * W * .07, y - L * a], back = [x - W * .46, y + 10 * big], k = e < 0 ? dim(sk.base, .3) : crow ? "#3B3432" : dim(sk.base, .08);
      const pts = [[x + W * .05, y + 4 * big], [mix(x, tip[0], .5) + W * .13, mix(y, tip[1], .55)], [tip[0] + W * .05, tip[1]]]; for (const [t, d] of [[0, 0], [.16, -.07], [.24, .02], [.42, -.09], [.5, .01], [.68, -.07], [.76, .01]]) pts.push([mix(tip[0], back[0], t) + W * d, mix(tip[1], back[1], t) + Math.abs(W * d) * .5, 1]); pts.push(back);
      area(pts, k, { tex: 1, turn: 80, line: 3.8, in() { for (const t of [.2, .45, .7]) thin([[x - W * .1, mix(y, tip[1], .25)], [mix(tip[0], back[0], t) + W * .04, mix(tip[1], back[1], t)]], 2.6, INK, .45); } });
    }
  }
  /* Gợn nước quanh con đang bơi. */
  function ripple(x, y, w, p) { for (const [r, a] of [[1, .55], [1.3, .35]]) { const q = r + .04 * s1(p); V.c.globalAlpha *= a; line([[x - w * q, y - 4], [x - w * .5, y + 7 * r], [x, y + 10 * r], [x + w * .5, y + 7 * r], [x + w * q, y - 4]], 6, "#E8E2CE", .6); V.c.globalAlpha = Math.min(1, V.c.globalAlpha / a); } }
  /* ---------- chuột ---------- */
  function rat(o, sk) {
    const P = o.pose, m = o.mood, p = o.p || 0, go = P === "di" || P === "chay", up = P === "ngoi" || P === "an", low = P === "nam" || P === "ngu", pink = "#C79283", w = s1(p) * 5, y = low ? 6 : m === "so" ? 4 : go ? Math.abs(s1(p)) * -3 : 0;
    const tail = [[-36, -12 + y], [-64, -4], [-92, -12 + w], [-122, -4 - w]]; line(tail, 9, INK, .3); line(tail, 5, pink, .3);
    if (!low) for (const [x, i] of [[-20, 0], [20, 1], [-10, 2], [28, 3]]) { if (up && i % 2) continue; const [dx, dy] = go ? walk(p + [0, .5, .5, 0][i], 11, 6) : [0, 0]; line([[x, -16], [x + dx, -2 + dy], [x + 9 + dx, -1 + dy]], 7.4, INK, .2); line([[x, -16], [x + dx, -2 + dy], [x + 9 + dx, -1 + dy]], 3.8, pink, .2); }
    area(up ? [[8, -76], [22, -52], [22, -22], [6, -4], [-26, -3], [-42, -18], [-38, -42], [-18, -66]] : [[36, -34 + y], [40, -14 + y], [18, -5 + y], [-20, -4 + y], [-44, -12 + y], [-44, -34 + y], [-18, -50 + y], [14, -46 + y]], sk.base, { tex: 1, turn: 14, line: 3.8, in() { area(up ? [[30, -60], [30, 0], [0, 0], [10, -30]] : [[60, -14 + y], [40, 6], [-40, 6], [-10, -12 + y]], sk.under, { line: 0, tex: .6 }); } });
    put(up ? 18 : 40, up ? -76 : P === "ngu" ? -16 : -32 + y, P === "an" ? .2 : P === "keu" ? -.25 : m === "buon" ? .3 : .08, 1, () => { oval(-4, -17, 9, 10, dim(sk.base, .2), { line: 3 }); area([[-20, 2], [-14, -16], [6, -18], [28, -6], [38, 2], [28, 9], [6, 14], [-14, 14]], sk.base, { tex: .9, line: 3.6 }); oval(-10, -14, 11, 12, sk.base, { line: 3.2 }); oval(-9, -13, 6.4, 7.4, pink, { line: 0, tex: .3 }); eye({ ...o, shut: o.blink || P === "ngu" }, 11, -4, 3.6, 1); oval(37, 1, 4, 3.6, "#8E4A42", { line: 2, tex: 0 }); for (const d of [-5, 1, 7]) thin([[28, 4], [46, 4 + d]], 1.5, INK, .55); if (P === "keu") area([[16, 9], [30, 7], [26, 16], [18, 16]], "#4E1A19", { line: 2, tex: 0 }); });
    if (up) { for (const x of [16, 24]) { line([[x - 4, -48], [x + 14, -52 + w * .4]], 7, INK, .2); line([[x - 4, -48], [x + 14, -52 + w * .4]], 3.6, pink, .2); } if (P === "an") oval(40, -58 + w * .4, 8, 6, "#D9B25C", { line: 2.6 }); }
  }
  /* ---------- rắn ---------- */
  function snake(o, sk) {
    const P = o.pose, m = o.mood, p = o.p || 0, go = P === "di" || P === "chay", sleep = P === "ngu", hiss = P === "keu" || m === "du", w = s1(p) * 6, k = sk.base, mark = o.coat === "den" ? "#B9A46A" : dim(k, .45);
    const pattern = (pts, r) => { for (let i = 1; i < pts.length * 4 - 4; i++) { const q = i / 4, a = pts[Math.floor(q)], b = pts[Math.min(Math.floor(q) + 1, pts.length - 1)], f = q % 1, x = mix(a[0], b[0], f), y = mix(a[1], b[1], f); oval(x, y, r, r * .5, mark, { line: 0, tex: .4 }); } };
    let H, turn = 0; if (go) { const pts = Array.from({ length: 9 }, (_, i) => [-190 + i * 43, -16 + Math.sin(i * 1.5 + p * TAU) * 13]); area(tube(pts, [3, 14, 22, 27, 29, 28, 26, 22, 18]), k, { tex: 1, line: 4, in: () => pattern(pts, 9), dark: [0, -34, 0, 4, .25] }); H = [168, pts[8][1] - 8]; }
    else { const coil = (y, rx, ry) => area(Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * rx, y + Math.sin(i / 12 * TAU) * ry]), k, { tex: 1, line: 4.2, dark: [0, y - ry, 0, y + ry, .3], in() { for (let i = 0; i < 9; i++) oval(-rx + (i + .5) * rx * 2 / 9, y + ry * .35, 7, 5, mark, { line: 0, tex: .4 }); } }); limb(tube([[-64, -12], [-104, -6], [-134, -14 + w * .4]], [18, 12, 2]), k, { open: .04 }); coil(-17, 86, 18); coil(-41, 64, 16); if (!sleep) coil(-61, 42, 13);
      if (sleep) H = [38, -64]; else { const y = hiss ? -186 : P === "nam" || m === "buon" ? -104 : -146, neck = [[8, -58], [-22 + w * .3, (y - 60) / 2 - 10], [-6 + w, y + 26], [30 + w, y]]; limb(tube(neck, [30, 27, hiss ? 40 : 25, 24]), k, { open: .06, tex: 1, dark: [30, 0, -30, 0, .2], in() { area(tube(neck.map(([a, b]) => [a + 9, b + 3]), [12, 12, 16, 12]), sk.under, { line: 0, tex: .4 }); } }); H = [42 + w, y - 2]; turn = hiss ? .1 : .16; } }
    put(...H, turn, 1, () => { if (!sleep) { line([[34, 6], [58, 8 + w * .5]], 4, "#A83A2C", .3); line([[56, 8 + w * .5], [70, 2 + w]], 3, "#A83A2C", .2); line([[56, 8 + w * .5], [70, 14 + w]], 3, "#A83A2C", .2); } if (hiss) area([[-6, 6], [32, 8], [28, 24], [4, 22]], "#7A2A26", { line: 3.2, tex: .3 }); area([[-22, 2], [-16, -14], [8, -18], [32, -8], [40, 2], [28, 10], [2, 13], [-16, 11]], k, { tex: .8, line: 4 }); eye({ ...o, shut: o.blink || sleep }, 14, -5, 4.4, 1, "#D2A548"); line([[38, 4], [20, 7], [6, hiss ? 5 : 3]], 2.6, INK, .2); if (hiss) for (const x of [26, 18]) area([[x - 2, 8, 1], [x + 3, 8, 1], [x, 18, 1]], "#F2E9D4", { line: 1.4, tex: 0, shake: .1 }); });
  }
  /* ---------- cá ---------- */
  function fish(o, sk) {
    const P = o.pose, p = o.p || 0, flat = ["nam", "ngu", "dung", "ngoi"].includes(P), w = s1(p * 2) * (flat ? 3 : 9), k = sk.base, fin = dim(k, .22), c = V.c; c.save(); if (flat) c.translate(0, -30); else { ripple(0, 0, 90, p); c.translate(0, -92 + s1(p) * 5); c.rotate(-.42); }
    area([[-56, 0], [-88, -30 + w], [-112, -40 + w, 1], [-100, w * .8], [-112, 38 + w, 1], [-86, 26 + w]], fin, { tex: 1, turn: 0, line: 3.8 }); area([[-22, -28], [-14, -54], [22, -50, 1], [34, -26]], fin, { tex: 1, turn: 70, line: 3.6 }); area([[-8, 26], [-20, 46, 1], [14, 30]], fin, { line: 3.2 });
    area([[70, 2], [54, -20], [18, -34], [-24, -28], [-60, -8], [-62, 8], [-24, 26], [18, 32], [52, 22]], k, { tex: 1, turn: 6, line: 4.4, in() { area([[90, 10], [40, 12], [-60, 6], [-60, 50], [90, 50]], sk.under, { line: 0, tex: .8 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) thin([[24 - i * 12 - r * 4, -18 + r * 13], [18 - i * 12 - r * 4, -11 + r * 13], [24 - i * 12 - r * 4, -4 + r * 13]], 2.2, INK, .4); } });
    line([[36, -26], [28, -4], [36, 24]], 3.2, INK, .3); area([[22, 4], [4, 10 + w * .4], [6, 22 + w * .4], [24, 14]], fin, { line: 3 }); eye({ ...o, mood: o.mood === "du" ? "thuong" : o.mood, shut: o.blink || P === "ngu" }, 50, -7, 5.4, 1, "#E6DCC2"); line([[70, 4], [60, 9], [54, 8]], 3, INK, .2); c.restore();
    if (!flat) for (const [x, y, r] of [[-70, -26, 5], [-46, -46, 4], [64, -34, 5], [84, -14, 4]]) oval(x, y - 6 * s1(p + x), r, r * 1.3, "#DDE3DA", { line: 1.8, tex: 0 });
  }

  /* ---------- mỗi loài ---------- */
  const spots = (b, sk, list) => { for (const [x, y, rx, ry] of list) { const [X, Y] = b.at(x, y); oval(X, Y, rx * b.u, ry * b.u, sk.spot, { line: 0, tex: 1, turn: 30, shake: 5 }); } };
  const stripes = (b, k, list, w) => { for (const [x, y0, y1, lean = .05] of list) area(tube([b.at(x, y0), b.at(x + lean, (y0 + y1) / 2), b.at(x + lean * .4, y1)], [w, w * .8, 1]), k, { line: 0, tex: .4 }); };
  const four = (o, sk, parts) => {
    const b = bones(o), far = { ...sk, base: dim(sk.base, .26) }, face = { ...o, jaw: b.jaw, shut: o.blink || o.pose === "ngu" }; leg(b, 2, far.base, 1); leg(b, 3, far.base, 1); parts.tail(o, b, sk); trunk(b, sk, () => parts.fur?.(b)); parts.over?.(b); leg(b, 0, sk.base); leg(b, 1, sk.base); put(b.N[0], b.N[1], b.tilt, b.K.head * (o.grown === "non" ? 1.3 : 1), () => parts.head(face, sk));
  };
  V.BEASTS = {
    ga_mai: fowl, ga_trong: fowl, ga_con: fowl, vit: fowl, chim: fowl, qua: fowl, chuot: rat, ran: snake, ca: fish,
    cho: (o, sk) => four(o, sk, { tail: houndTail, head: (f, k) => houndHead(f, k), fur(b) { area([b.at(1.5, 40), b.at(1.5, -60), b.at(.3, -70), b.at(.4, -34), b.at(1, -26), b.at(1.12, 10)], sk.under, { line: 0, tex: 1 }); if (o.coat === "khoang") spots(b, sk, [[.3, 26, 46, 30], [.86, 20, 26, 24]]); else area([b.at(-.4, 60), b.at(1, 60), b.at(.9, 26), b.at(.4, 16), b.at(-.2, 12)], sk.dark, { line: 0, tex: 1, turn: 10 }); } }),
    meo: (o, sk) => four(o, sk, { tail: catTail, head: catHead, fur(b) { if (o.coat === "khoang") { spots(b, { spot: "#B9793C" }, [[.1, 20, 40, 34]]); spots(b, sk, [[.7, 18, 34, 28]]); } else area([b.at(1.5, 20), b.at(1.4, -60), b.at(.2, -60), b.at(.4, -18), b.at(1.05, -12)], sk.under, { line: 0, tex: 1 }); if (o.coat === "van" || o.coat === "vang") stripes(b, o.coat === "van" ? "#5D4630" : dim(sk.base, .34), [[0, 40, -6], [.18, 40, -8], [.36, 40, -6], [.54, 40, -8], [.72, 40, -4]], 9); } }),
    soi: (o, sk) => four(o, sk, { tail: (f, b, k) => houndTail(f, b, k, 1), head: (f, k) => houndHead(f, k, 1), fur(b) { area([b.at(1.5, 20), b.at(1.5, -80), b.at(.1, -80), b.at(.35, -36), b.at(1, -30), b.at(1.14, 0)], sk.under, { line: 0, tex: 1 }); area([b.at(-.4, 80), b.at(1.2, 90), b.at(1.02, 30), b.at(.5, 20), b.at(-.2, 16)], sk.dark, { line: 0, tex: 1, turn: 14 }); }, over(b) { for (const [x, y] of [[.98, 50], [1.08, 34], [1.12, 4], [1.02, -16], [.86, 58]]) { const p = b.at(x, y); thin([p, [p[0] - 12, p[1] + 10], [p[0] - 14, p[1] + 26]], 3, INK, .4); } } }),
    ho: (o, sk) => four(o, sk, { tail: tigerTail, head: tigerHead, fur(b) { area([b.at(1.4, -10), b.at(1.4, -120), b.at(-.1, -120), b.at(.2, -44), b.at(1, -40)], "#EFE4CB", { line: 0, tex: 1 }); const k = "#33241E"; stripes(b, k, [[-.1, 70, 0], [.04, 80, 10], [.17, 78, -4], [.3, 78, 14], [.42, 74, -6], [.55, 74, 12], [.68, 78, -2], [.8, 84, 16], [.94, 90, 6], [1.08, 96, 24]], 15); stripes(b, k, [[.1, -70, -30], [.36, -80, -34], [.6, -84, -38], [.86, -80, -40]], 12); } }),
    trau: (o, sk) => four(o, sk, { tail: tuftTail, head: cattleHead, fur(b) { area([b.at(1.4, -30), b.at(1.3, -70), b.at(1.1, -130), b.at(1.02, -60), b.at(1.18, -20)], sk.under, { line: 0, tex: .8 }); }, over(b) { for (const [x, y, l] of [[.3, 30, 60], [.42, 0, 70], [.54, 30, 66], [.9, 60, 40]]) thin([b.at(x, y), b.at(x + .03, y - l * .5), b.at(x, y - l)], 3, INK, .28); } }),
    bo: (o, sk) => four(o, sk, { tail: tuftTail, head: cattleHead, fur(b) { if (o.coat === "khoang") spots(b, sk, [[.1, 40, 26, 22], [.55, 20, 30, 24], [.95, 30, 20, 26]]); else area([b.at(1.4, -60), b.at(1, -110), b.at(-.1, -110), b.at(.2, -60), b.at(.9, -50)], sk.under, { line: 0, tex: 1 }); }, over(b) { for (const y of [-20, -46]) thin([b.at(1.24, y), b.at(1.12, y - 14), b.at(1.04, y - 34)], 2.8, INK, .4); for (const [x, y, l] of [[.34, 20, 50], [.46, 0, 56]]) thin([b.at(x, y), b.at(x + .03, y - l * .5), b.at(x, y - l)], 3, INK, .24); } }),
    de: (o, sk) => four(o, sk, { tail: tuftTail, head: cattleHead, fur(b) { if (o.coat === "khoang") spots(b, sk, [[.15, 20, 34, 30], [.8, 14, 30, 34]]); else area([b.at(1.4, -20), b.at(1, -70), b.at(-.1, -70), b.at(.2, -30), b.at(.9, -26)], sk.under, { line: 0, tex: 1 }); } }),
    lon: (o, sk) => four(o, sk, { tail: pigTail, head: pigHead, fur(b) { if (o.coat === "khoang") spots(b, sk, [[.02, 30, 70, 60], [.92, 40, 50, 60]]); }, over(b) { thin([b.at(.98, 50), b.at(1.04, 20), b.at(1, -10)], 3, INK, .4); } }),
    ngua: (o, sk) => four(o, sk, { tail: horseTail, head: horseHead, over(b) { mane(o, b); if (o.gear === "yen") saddle(b); } }),
  };
  function saddle(b) { area([b.at(.2, 66), b.at(.42, 66), b.at(.74, 78), b.at(.76, 10), b.at(.7, -34).concat(1), b.at(.28, -32).concat(1), b.at(.22, 10)], "#7C2E2C", { tex: 1, turn: 80, line: 4.2 }); area([b.at(.3, 62), b.at(.34, 84), b.at(.5, 66), b.at(.68, 92), b.at(.72, 72), b.at(.66, 34), b.at(.38, 32)], "#6B4630", { tex: 1, line: 4.2 }); }
  const SIZE = { non: .56 }, FINE = { ga_con: .5, chim: .62, chuot: .72, qua: .85, meo: .85, ga_mai: .9, ran: .9 };
  /* o: kind, coat, grown, pose, mood, p, blink, id, gear: yen là có yên cương, day là chỉ có dây dắt */
  V.beast = o => { const c = V.c, z = SIZE[o.grown] || 1, fine = V.fine; V.seed(V.key(o.id ?? o.kind) + 11); V.fine = fine * (FINE[o.kind] || 1); c.save(); c.scale(z, z); V.BEASTS[o.kind](o, skin(o)); if (o.pose === "an") food(o); c.restore(); V.fine = fine; };
  /* Thứ đang ăn: bát cơm, máng cám, bụi cỏ hoặc thóc rơi trước miệng. */
  function food(o) {
    const k = o.kind, x = Q[k] ? V.anchor({ ...o, grown: "", p: 0 }).mouth[0] + { cho: 92, meo: 62, lon: 66, soi: 100, ho: 110 }[k] || 0 : F[k] ? F[k].root[0] + 40 * Math.min(-F[k].head[1] / 150, 1.2) : 0;
    if (k === "cho" || k === "meo") { const z = k === "cho" ? 1 : .72, q = l => l.map(([a, b, e]) => [x + a * z, b * z, e]); area(q([[-40, -24], [-16, -34], [18, -34], [42, -24], [0, -18]]), "#E9DFC8", { line: 3, tex: .5 }); area(q([[-46, -25, 1], [46, -25, 1], [32, 2], [-32, 2]]), "#7A5A44", { line: 4, tex: .8 }); thin(q([[-40, -16], [0, -13], [40, -16]]), 2.6, "#D8C49C", .7); }
    else if (k === "lon") area([[x - 74, -26, 1], [x + 74, -26, 1], [x + 60, 4, 1], [x - 60, 4, 1]], "#6B4A33", { line: 4, tex: 1, turn: 0 });
    else if (["trau", "bo", "ngua", "de"].includes(k)) for (let i = 0; i < 11; i++) { const u = x - 62 + i * 13; line([[u, 4], [u + V.rnd(-8, 8), -V.rnd(20, 48)]], 5, i % 2 ? "#7D8747" : "#66703C", .4); }
    else if (F[k]) for (let i = 0; i < 9; i++) oval(x + V.rnd(-26, 40), V.rnd(-4, 6), 3.4, 2.4, "#D9B25C", { line: 1.6, tex: 0 });
  }

  /* ---------- người với vật ---------- */
  /* Những chỗ người chạm vào con vật, cùng thước với V.beast: head chỗ vuốt, chest ức, mouth chỗ buộc dây, seat chỗ ngồi. */
  V.anchor = o => {
    const z = SIZE[o.grown] || 1, at = ([x, y]) => [x * z, y * z], F0 = F[o.kind]; if (!Q[o.kind]) { const [x, y] = F0 ? [F0.root[0] - 24, F0.root[1] - 10] : [0, -60]; return { head: at([x, y]), chest: at([x, y]), mouth: at([x, y]), seat: at([0, y]) }; }
    const b = bones(o), K = b.K, r = K.head * (o.grown === "non" ? 1.3 : 1), C = Math.cos(b.tilt), Z = Math.sin(b.tilt), q = (x, y) => at([b.N[0] + (x * C - y * Z) * r, b.N[1] + (x * Z + y * C) * r]);
    return { head: K.hoof ? q(o.kind === "lon" ? 0 : 70, o.kind === "lon" ? -44 : -24) : q(2, -40), chest: at(b.at(1.14, 6)), mouth: K.hoof ? q(o.kind === "lon" ? -30 : 92, o.kind === "lon" ? 40 : 12) : at([mix(b.S[0], b.N[0], .62), mix(b.S[1], b.N[1], .5)]), seat: at(b.at(.52, K.back[2][1] + (o.gear === "yen" ? 12 : -4))) };
  };
  const RIDE = ["ngua", "trau", "bo"], LEAD = ["ngua", "trau", "bo", "de", "cho", "lon"], HOLD = ["meo", "ga_mai", "ga_trong", "ga_con", "vit", "chim"], HOLD_YOUNG = ["cho", "lon", "de"], TALL = ["ngua", "trau", "bo", "ho"], PET = [...LEAD, "meo"];
  V.canDo = (b, rel) => rel === "cuoi" ? RIDE.includes(b.kind) && b.grown !== "non" : rel === "dat" ? LEAD.includes(b.kind) : rel === "be" ? HOLD.includes(b.kind) || HOLD_YOUNG.includes(b.kind) && b.grown === "non" : rel === "vuot" ? PET.includes(b.kind) : true;
  const tall = o => o.age === "tre_em" ? .62 : o.age === "thieu_nien" ? .87 : o.sex === "nu" ? .95 : 1, HIP = { 1: -150, 2: -44, 3: -118, 5: -104 }, SITS = { ngoi: 1, ngoi_dat: 2, quy: 3 };
  /* Hai bên đứng, ngồi thế nào thì tay vừa chạm: trả về chỗ của con vật so với chân người và dáng người. Người quay sang phải. */
  V.meet = (who, beast, rel) => {
    const k = tall(who), b = { ...beast }, A = () => V.anchor({ ...b, p: 0 }), sits = SITS[who.pose]; if (rel === "be" && !V.canDo(b, rel)) rel = "vuot"; if (!V.canDo(b, rel)) rel = "canh";
    if (rel === "be") { const small = ["ga_con", "chim"].includes(b.kind); b.pose = b.pose === "ngu" ? "ngu" : "nam"; return { rel, b, small, held: [(small ? 72 : 20) * k, ((HIP[sits] ?? -302) - (small ? 78 : 38)) * k, age(who)], act: { hug: 1, tilt: .12, ...(sits ? { sit: sits } : {}) }, x: 0, y: 0 }; }
    if (rel === "cuoi") { if (!["di", "chay", "an"].includes(b.pose)) b.pose = "dung"; b.gear = b.kind === "ngua" ? "yen" : "day"; const s = A().seat; return { rel, b, act: { sit: 4, lean: b.pose === "chay" ? .16 : .02 }, x: 0, y: 0, px: s[0], py: s[1] + 282 * k }; }
    if (rel === "dat") { const go = [who.pose, b.pose].some(q => ["di", "chay"].includes(q)); b.pose = go ? "di" : ["ngoi", "nam", "ngu"].includes(b.pose) ? "dung" : b.pose; b.gear = "day"; const s = V.SPAN[b.kind], z = SIZE[b.grown] || 1; return { rel, b, pose: go ? "di" : "dung", act: {}, x: -(s[1] * z * .92 + 112 * k), y: 0 }; }
    if (rel === "vuot") {
      if (["di", "chay", "an", "keu"].includes(b.pose)) b.pose = "dung"; const spots = A(), tries = sits ? [[sits, .06], [sits, .2], [sits, .34], [sits, .48]] : [[0, 0], [0, .2], [5, .06], [5, .24], [5, .36]], R = 192 * k * .95; let best;
      for (const name of ["head", "chest"]) for (const [sit, lean] of tries) {
        const hip = HIP[sit] ?? -302, a = lean + (who.age === "gia" ? .05 : 0), sx = (36 * Math.cos(a) + 175 * Math.sin(a)) * k, sy = (hip - 175 * Math.cos(a) + 36 * Math.sin(a)) * k, [tx, ty] = spots[name], goal = ty - 14, dy = goal - sy; if (Math.abs(dy) > R * .96) continue;
        const x = sx + Math.sqrt(R * R - dy * dy) * .97, room = (sit ? ["vay", "dam"].includes(V.OUTFITS[who.outfit]?.legs) ? 194 : 168 : 112) * k; if (x < room && !(best === undefined && name === "chest" && lean > .1)) continue; best ||= { rel, b, name, act: { lean, ...(sit ? { sit } : {}) }, hand: [x, goal], x: x + 12 + tx, y: 0, flip: -1 };
      }
      if (best) return best; if (sits && V.canDo(b, "be")) return V.meet(who, beast, "be"); rel = "canh";
    }
    const s = V.SPAN[b.kind], z = SIZE[b.grown] || 1; if (rel === "chan" && ["dung", "keu"].includes(b.pose) && !TALL.includes(b.kind)) b.pose = "nam";
    if (TALL.includes(b.kind)) return { rel, b, act: {}, x: -Q[b.kind].len * .24 * z, y: 0, behind: 1 };
    const along = [who.pose, b.pose].some(q => ["di", "chay"].includes(q));      // cùng đi thì nhìn một hướng, đứng yên thì con vật nhìn người
    return rel === "chan" || !along ? { rel, b, act: {}, x: ((sits ? 150 : 96) * k + s[1] * z * .86), y: 0, flip: -1 } : { rel, b, act: {}, x: (sits ? 150 : 74) * k + s[0] * z * .62, y: 0 };
  };
  const rope = (a, b, sag, k = "#A98A58") => { const m = [mix(a[0], b[0], .5), mix(a[1], b[1], .5) + sag]; line([a, m, b], 7.5, INK, .3); line([a, m, b], 4.4, k, .3); };
  /* Vẽ người và vật dính vào nhau. o: who là người, beast là con vật, rel, p và q là nhịp của người và của vật. Trả về độ lệch của tay so với chỗ phải chạm. */
  V.pair = o => {
    const c = V.c, { who, rel } = o, k = tall(who), m = V.meet(who, o.beast, rel), b = { ...m.b, p: o.q ?? o.p ?? 0, blink: o.blink }, A = V.anchor(b), flip = m.flip || 1, spot = ([x, y]) => [m.x + x * flip, m.y + y], me = { ...who, pose: m.pose || who.pose, p: o.p || 0, blink: o.blink, act: m.act, hold: ["canh", "chan"].includes(m.rel) ? who.hold : "" };
    const beast = () => { c.save(); c.translate(m.x, m.y); c.scale(flip, 1); V.beast({ ...b, flip }); c.restore(); }; let off = 0, goals = {};
    if (m.rel === "be") {
      const { small, held } = m, z = held[2], s = V.SPAN[b.kind], y = small ? 118 : 158; me.act = { ...m.act, reach: {}, between() { c.save(); c.translate(held[0], held[1]); c.scale(z, z); V.beast(b); c.restore(); } };
      const inner = (dx, dy) => [dx * k, ((HIP[m.act.sit] ?? -302) - 196 + dy) * k]; me.act.reach = small ? { n: inner(54, y - 4), f: inner(74, y + 2) } : { n: inner(64, y - 14), f: inner(20 + s[1] * .5 * z / k, y - 26) }; V.person(me); goals = me.act.reach;
    } else if (m.rel === "cuoi") {
      const s = A.seat, y = s[1] + 282 * k, hand = (dx, dy) => [dx * k, (-302 + dy) * k], reach = { n: hand(78, -62), f: hand(98, -72) }; beast(); c.save(); c.translate(s[0], y); rope([reach.f[0], reach.f[1]], [A.mouth[0] - s[0], A.mouth[1] - y], 26, b.kind === "ngua" ? "#5B2E24" : undefined); V.person({ ...me, pose: "dung", grip: 1, act: { ...m.act, reach } }); c.restore(); goals = reach;
    } else if (m.rel === "dat") { const reach = { n: [-58 * k, -352 * k + 6 * s1((o.p || 0) * 2)] }; beast(); rope(reach.n, spot(A.mouth), 34); V.person({ ...me, grip: 1, act: { ...m.act, reach } }); goals = reach;
    } else if (m.rel === "vuot") { const [x, y] = spot(A[m.name]), stroke = 5 * s1(o.p || 0), reach = { f: [x - 12 + stroke, y - 14 + stroke * .3] }; beast(); V.person({ ...me, act: { ...m.act, reach } }); goals = reach;
    } else { const first = m.behind || m.x < 0; if (first) beast(); V.person(me); if (!first) beast(); }
    for (const [i, g] of Object.entries(goals)) if (g && V.hands[i]) off = Math.max(off, Math.hypot(V.hands[i][0] - g[0], V.hands[i][1] - g[1])); return { ...m, off, goals };
  };
  /* Mặt con vật ở đâu, to bao nhiêu, cùng thước với V.beast. */
  V.muzzle = o => { const z = SIZE[o.grown] || 1, f = F[o.kind]; if (Q[o.kind]) { const b = bones({ ...o, p: 0 }), r = b.K.head * (o.grown === "non" ? 1.3 : 1); return [(b.N[0] + 26 * r) * z, b.N[1] * z, 72 * r * z]; } return f ? [f.head[0] * z, (f.head[1] - (o.pose === "bay" ? f.leg + 130 : 0)) * z, f.r * 2 * z] : [{ ran: 60, ca: 40, chuot: 45 }[o.kind] * z, { ran: -130, ca: -50, chuot: -34 }[o.kind] * z, 46 * z]; };
  V.sizeOf = o => SIZE[o.grown] || 1;
  /* Đi, chạy được bao xa trong một giây. */
  V.stride = o => o.pose === "bay" ? 170 : o.pose === "boi" ? 40 : Math.min((Q[o.kind]?.stride[o.pose === "chay" ? 1 : 0] || (o.kind === "ran" ? 26 : 13)) * (o.pose === "chay" ? 4 : 2.4) * V.sizeOf(o), 340);
  const age = o => o.age === "tre_em" ? .82 : 1;
  /* Mỗi loài chiếm bao nhiêu chỗ: trái, phải, cao, tính cho mọi dáng. */
  V.SPAN = { cho: [150, 215, 330], meo: [130, 135, 250], ngua: [260, 420, 700], trau: [330, 470, 560], bo: [270, 400, 560], de: [120, 200, 390], lon: [170, 280, 240], soi: [190, 260, 400], ho: [390, 330, 440], ga_mai: [100, 100, 190], ga_trong: [165, 110, 250], ga_con: [30, 50, 70], vit: [115, 135, 170], chim: [70, 60, 90], qua: [120, 110, 150], chuot: [130, 90, 110], ran: [200, 215, 220], ca: [120, 80, 150] };
})();
