/* Kiểu kể chuyện: người que vẽ tay đi lại trong các bối cảnh. Mỗi khung hình chỉ phụ thuộc vào thời gian.
   Stage.scene và Stage.film chuyển sang đây khi project.style là "nguoi_que". */
(() => {
  const INK = "#17120E", SKIN = "#EFE2C8", CHALK = "#EBE6D2", TAU = Math.PI * 2, STILL = 101;
  // floor: chân tường, feet: chỗ nhân vật đứng, panel: khung chữ và hình, caption: dòng phụ đề cuối.
  const VIEWS = {
    ngang: { W: 1920, H: 1080, floor: 815, feet: 948, size: 1.36, panel: [440, 56, 1040, 415], caption: 1022, rows: 1, safe: 1700 },
    doc: { W: 1080, H: 1920, floor: 1130, feet: 1275, size: 1.42, panel: [90, 190, 900, 540], caption: 1452, rows: 2, safe: 860 },
  };
  const SLOTS = [.13, .31, .5, .69, .87];
  const LOOKS = {
    nam: { size: 1, hair: "#17130F" }, nu: { size: .96, hair: "#2A1C14", long: true }, be_trai: { size: .72, hair: "#17130F" }, be_gai: { size: .7, hair: "#2A1C14", tails: true },
    ong: { size: .96, hair: "#B9B2A4", bald: true, old: true }, ba: { size: .9, hair: "#C4BDAF", bun: true, old: true },
    ma: { size: 1, hair: "#1B1A1F", long: true, ghost: true, skin: "#DDE3E0" },
  };
  const SHIRTS = { xanh: "#3F6A94", do: "#A9503F", la: "#5E7B4C", vang: "#B8863B", tim: "#6A5785", ngoc: "#3E7C80", trang: "#E6E2D4", den: "#2C2A2E" }, CROWD = Object.values(SHIRTS);
  const SKY = { ngay: ["#86AFC0", "#DCD9BE"], chieu: ["#8A5A5E", "#E9A564"], dem: ["#161B2C", "#4A4247"] };
  const SHADE = { ngay: null, chieu: "#F0BE92", dem: "#9BA0BE" };   // nhân màu lên bối cảnh
  const OUTDOOR = ["pho", "lang_que", "cho"], OPEN = [...OUTDOOR, "biet_thu"];   // nơi đi bộ được, nơi thấy trời

  let c, V, boil = 0, seed = 0, rain = 0, now = 0;
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const jit = a => (hash(++seed + boil * 977) - .5) * 2 * a;          // nét rung nhẹ, đổi 8 lần mỗi giây
  const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
  const ease = (t, a, d) => { const x = clamp((t - a) / d); return x * x * (3 - 2 * x); };
  const mix = (a, b, x) => a + (b - a) * x;
  const mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];

  /* ---------- nét vẽ ---------- */
  function paint(fill, width = 6, stroke = INK) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.lineJoin = c.lineCap = "round"; c.stroke(); }
  }
  function curve(pts, closed, a = 1.6) {
    const p = pts.map(([x, y]) => [x + jit(a), y + jit(a)]), n = p.length;
    c.beginPath();
    if (closed) { c.moveTo(...mid(p[n - 1], p[0])); for (let i = 0; i < n; i++) c.quadraticCurveTo(...p[i], ...mid(p[i], p[(i + 1) % n])); c.closePath(); }
    else { c.moveTo(...p[0]); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(...p[i], ...(i === n - 2 ? p[n - 1] : mid(p[i], p[i + 1]))); if (n === 2) c.lineTo(...p[1]); }
  }
  const line = (pts, width, color, a) => { curve(pts, false, a); paint(null, width, color); };
  const oval = (x, y, rx, ry, a) => curve(Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * TAU) * rx * 1.035, y + Math.sin(i / 12 * TAU) * ry * 1.035]), true, a);
  function shape(pts, fill, width = 6, a = 2) {                      // đa giác có cạnh gợn như vẽ tay
    c.beginPath();
    pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 80)); for (let i = 0; i < n; i++) { const at = [mix(p[0], q[0], i / n) + jit(a), mix(p[1], q[1], i / n) + jit(a)]; k || i ? c.lineTo(...at) : c.moveTo(...at); } });
    c.closePath(); paint(fill, width);
  }
  const box = (x, y, w, h, fill, width, a) => shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, width, a);
  function glow(x, y, r, color, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, color + "00"); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; }
  function beam(pts, a) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.fillStyle = `rgba(255,232,175,${a})`; c.fill(); }

  /* ---------- chữ ---------- */
  const font = (size, weight = 700) => c.font = `${weight} ${size}px BVP`;
  function wrap(s, maxw) {
    const out = [];
    for (const w of s.split(" ").filter(Boolean)) { const next = out.length ? out[out.length - 1] + " " + w : w; if (out.length && c.measureText(next).width <= maxw) out[out.length - 1] = next; else out.push(w); }
    return out;
  }
  function fit(s, maxw, maxh, size, weight, low = 20) {
    for (;; size -= 2) { font(size, weight); const lines = wrap(s, maxw); if (size <= low || lines.length * size * 1.22 <= maxh && lines.every(l => c.measureText(l).width <= maxw)) return { lines, size, weight, h: lines.length * size * 1.22 }; }
  }
  function put(f, x, y, fill, align = "center") { font(f.size, f.weight); c.textAlign = align; c.fillStyle = fill; f.lines.forEach((l, i) => c.fillText(l, x, y + f.size * (.96 + i * 1.22))); }

  /* ---------- hình minh hoạ ---------- */
  const images = new Map();
  function load(art) {
    return Promise.all(Object.entries(art || {}).filter(([k]) => !images.has(k)).map(([k, body]) => {
      const img = new Image(); images.set(k, img);
      img.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="256" height="256">${body}</svg>`);
      return img.decode().catch(() => images.delete(k));
    }));
  }
  const picture = (icon, x, y, size) => { const img = images.get(icon); if (img?.complete && img.naturalWidth) c.drawImage(img, x - size / 2, y - size / 2, size, size); };

  /* ---------- nhân vật ---------- */
  /* Khớp gối, khuỷu: biết hai đầu và độ dài từng đốt thì tính ra điểm giữa. */
  function joint([x0, y0], [x1, y1], l, bend) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.min(Math.hypot(dx, dy), 2 * l - .5) || 1, h = Math.sqrt(l * l - d * d / 4);
    return [(x0 + x1) / 2 - dy / d * h * bend, (y0 + y1) / 2 + dx / d * h * bend];
  }
  const STRIDE = 92;
  /* o: x, y, size, face (1 phải, -1 trái), walked (quãng đường đã đi), moving 0-1, pose, k (0-1 mức vào tư thế), aim, mood, talk, icon, look, shirt, id, T, back */
  function person(o) {
    const L = LOOKS[o.look] || LOOKS.nam, s = o.size * L.size, m = o.moving || 0, T = o.T, id = o.id || 0, k = o.k || 0, is = p => o.pose === p ? k : 0;
    const phase = (o.walked || 0) / s / (2 * STRIDE), sit = is("ngoi") * (1 - m), joy = is("nhay") * Math.abs(Math.sin(T * 6.5)) * 46, hop = (o.hop || 0) + joy + (L.ghost ? 34 + Math.sin(T * 1.8 + id) * 9 : 0), skin = L.skin || SKIN, down = is("nga");
    const bob = Math.abs(Math.sin(phase * TAU)) * 6 * m + Math.sin(T * 2.4 + id) * 1.4 * (1 - m);
    c.save(); c.translate(o.x, o.y);
    c.globalAlpha = .28; c.fillStyle = "#000"; c.beginPath(); c.ellipse(0, 4, 74 * s, 11 * s, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.scale(s * o.face, s); if (down) { c.translate(120 * down, -62 * down); c.rotate(-1.5 * down); }
    if (sit) { c.globalAlpha = sit; box(-40, -58, 72, 14, "#6B4A30", 5, 1); line([[-32, -44], [-34, 0]], 7); line([[24, -44], [26, 0]], 7); c.globalAlpha = 1; }
    const hip = mix(-mix(115, 107, m) - bob - hop, -72 - bob * .5, sit), up = hip - 78;
    const leg = i => {                                               // chân trụ đứng yên trên đất, chân kia nhấc lên bước tới
      const p = ((phase + i * .5) % 1 + 1) % 1, on = p < .5, x = on ? STRIDE * (.5 - p * 2) : STRIDE * ((p - .5) * 2 - .5);
      const foot = [mix(mix(i ? -17 : 17, x, m), i ? 40 : 58, sit), -(on ? 0 : Math.sin((p - .5) * TAU) * 30) * m - hop], a = [i ? -13 : 13, hip + 6], j = joint(a, foot, 56, -1);
      line([a, j, j, foot], 9, INK, 1); line([foot, [foot[0] + 20, foot[1] - 1]], 11, INK, .8);
    };
    const swing = Math.sin(phase * TAU) * m, shake = Math.sin(T * 7 + id);
    const arm = i => {
      const at = [i ? -26 : 26, up + 12], rest = [(i ? -1 : 1) * swing * 44 + (i ? -30 : 30) * (1 - m) + 6 * m, up + 102 - Math.abs(swing) * 16];
      let to = null, bend = 1;
      if (!i && is("chi") && o.aim) { const dx = (o.aim[0] - o.x) / s * o.face - at[0], dy = (o.aim[1] - o.y) / s - at[1], d = Math.hypot(dx, dy) || 1; to = [at[0] + dx / d * 91, at[1] + dy / d * 91 + Math.sin(T * 6) * 3]; }
      if (!i && is("vay")) to = [64 + shake * 10, up - 62];
      if (!i && is("nghi")) { to = [30, up - 26]; bend = -1; }
      if (is("om_dau")) { to = [i ? -56 : 60, up - 62]; bend = i ? -1 : 1; }
      if (is("nhay")) { to = [i ? -62 : 62, up - 66 + shake * 6]; bend = i ? -1 : 1; }
      if (sit && !to) to = [i ? 14 : 44, up + 66];
      if (o.icon && !i && !to) to = [56, up + 56];
      const x = to ? (sit || o.icon) && !k ? 1 : k || 1 : 0, hand = to ? [mix(rest[0], to[0], x), mix(rest[1], to[1], x)] : rest, j = joint(at, hand, 47, x > .5 ? bend : 1);
      line([at, j, j, hand], 9, INK, 1);
      if (o.icon && !i && !is("om_dau") && !is("nghi")) { c.save(); c.translate(hand[0] + 6, hand[1] - 14); c.scale(o.face, 1); picture(o.icon, 0, 0, 66); c.restore(); }
      oval(hand[0], hand[1], 8, 8, .5); paint(skin, 4);
    };
    if (!L.ghost) leg(1); if (!o.back) arm(1); if (!L.ghost) leg(0);
    c.save(); c.translate(0, hip); c.rotate(m * .05 + (L.old ? .05 : 0));
    if (L.ghost) { const f = i => Math.sin(T * 2.2 + i * 1.4) * 9; curve([[-34, -88], [0, -98], [34, -88], [44, -20], [60, 70], [50 + f(1), 112], [22 + f(2), 88], [f(3), 116], [-24 + f(4), 90], [-54 + f(5), 110], [-58, 66], [-44, -20]], true, 1.2); paint(o.shirt, 6); }
    else curve([[-34, 8], [-42, -30], [-32, -88], [0, -98], [32, -88], [42, -30], [34, 8], [0, 14]], true, 1.2); if (!L.ghost) paint(o.shirt, 7);
    c.restore();
    if (o.back) arm(1);
    // Đầu to, hơi trễ nhịp so với thân.
    const sad = o.mood === "buon" ? 1 : 0;
    c.save(); c.translate(4 * m + (L.old ? 6 : 0), hip - 150 + Math.sin(phase * TAU * 2 - .8) * 3 * m + sad * 5); c.rotate(Math.sin(T * 1.7 + id) * .02 + is("nghi") * .08 + sad * .07);
    if (L.long || L.tails) { curve([[-60, -20], [-66, 40], [-56, L.tails ? 30 : 74], [0, 60], [56, L.tails ? 30 : 74], [66, 40], [60, -20], [0, -50]], true); paint(L.hair, 6); }
    if (L.tails) for (const e of [-1, 1]) { oval(e * 74, 14, 15, 27, 1); paint(L.hair, 5); }
    if (L.bun) { oval(-10, -72, 24, 20, 1); paint(L.hair, 6); }
    oval(0, 0, 60, 56, 1.2); paint(o.back ? L.hair : skin, 7);
    if (!o.back) {
      if (L.bald) { for (const e of [-1, 1]) { oval(e * 57, -6, 11, 22, 1); paint(L.hair, 4); } }
      else { curve([[-62, 4], [-64, -34], [-36, -66], [6, -70], [44, -60], [64, -28], [61, 0], [44, -20], [22, -26], [4, -18], [-16, -27], [-40, -18]], true, 1.4); paint(L.hair, 5); }
      face(o, L, T, id);
      if (L.ghost) { curve([[-60, -10], [-58, 62], [-34, 92], [-16, 40], [-10, -18], [-24, -46]], true, 1.4); paint(L.hair, 5); }
    }
    c.restore();
    if (!o.back) arm(0);                                             // tay trước vẽ sau cùng để thấy khi ôm đầu, chống cằm
    c.restore();
  }
  // [đuôi mày trong, đuôi mày ngoài, nâng mày, khoé miệng]
  const FACES = { thuong: [0, 0, 0, 1], vui: [0, 2, -3, 8], lo: [-5, 5, -1, -4], buon: [-6, 5, 2, -7], gian: [6, -6, 4, -3], bat_ngo: [0, 0, -7, 0] };
  function face(o, L, T, id) {
    const f = FACES[o.mood] || FACES.thuong, blink = o.pose === "nga" && o.k > .6 || (T + id * 1.3) % 3.4 < .12, wide = o.mood === "bat_ngo" ? 1.25 : 1;
    for (const e of [-1, 1]) {
      const x = 12 + e * 19;
      if (blink) line([[x - 11, 8], [x, 11], [x + 11, 8]], 5, INK, .6);
      else { oval(x, 6, 13 * wide, 15 * wide, .6); paint("#FFF", 4); c.beginPath(); c.arc(x + 3 + (o.gaze || 0) * 4, 7 + (o.mood === "buon" ? 5 : o.gaze ? -3 : 0), 6, 0, TAU); c.fillStyle = INK; c.fill(); }
      line([[x - e * 11, -14 + f[2] + f[0]], [x + e * 11, -14 + f[2] + f[1]]], 5, L.old ? L.hair : INK, .6);
      if (L.old) { oval(x, 6, 18, 19, .5); paint(null, 3); }
    }
    if (o.look === "ong") { curve([[-6, 26], [12, 20], [32, 26], [12, 30]], true, .6); paint(L.hair, 3); }
    const y = o.look === "ong" ? 37 : 33, talk = o.talk || 0;
    if (talk > .08) { oval(13, y, 11, 3 + talk * 11, .5); paint("#5B1E1A", 4); }
    else if (o.mood === "bat_ngo") { oval(14, y + 1, 7, 10, .5); paint("#5B1E1A", 4); }
    else line([[1, y], [13, y + f[3]], [25, y]], 5, INK, .6);
    if (o.mood === "buon") { const d = T * .8 % 1; c.globalAlpha = 1 - d; oval(-10, 22 + d * 26, 4, 6, .3); paint("#8CC3E0", 2); c.globalAlpha = 1; }
  }

  /* ---------- đồ vật dùng chung ---------- */
  function wall(color, stripe, floor, gap = 120) {
    c.fillStyle = color; c.fillRect(-60, -60, V.W + 120, V.floor + 60);
    if (stripe) for (let x = 0; x <= V.W; x += gap) line([[x, -10], [x, V.floor]], 4, stripe);
    c.fillStyle = floor; c.fillRect(-60, V.floor, V.W + 120, V.H - V.floor + 60);
    line([[-40, V.floor], [V.W / 2, V.floor], [V.W + 40, V.floor]], 7);
  }
  function sky(light, h = V.floor) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, SKY[light][0]); g.addColorStop(1, SKY[light][1]); c.fillStyle = g; c.fillRect(-60, -60, V.W + 120, h + 60);
    if (rain) { c.fillStyle = "rgba(40,46,60,.45)"; c.fillRect(-60, -60, V.W + 120, h + 60); for (const [a, b, z] of [[.1, .08, 1.7], [.42, .05, 2], [.8, .1, 1.8]]) { curve([[V.W * a - 90 * z, V.H * b + 20 * z], [V.W * a - 80 * z, V.H * b - 18 * z], [V.W * a - 20 * z, V.H * b - 44 * z], [V.W * a + 60 * z, V.H * b - 34 * z], [V.W * a + 96 * z, V.H * b + 22 * z]], true); paint(light === "dem" ? "#2C303E" : "#767C86", 5); } return; }
    const x = V.W * .84, y = V.H * .15;
    if (light === "dem") { for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(240,230,205,${.25 + .35 * hash(i + Math.floor(boil / 4 + i) * 7)})`; c.fillRect(hash(i * 3) * V.W, hash(i * 5 + 1) * h * .5, 4, 4); } glow(x, y, 300, "#F3E3B2", .35); oval(x, y, 66, 66); paint("#EFE0B4"); }
    else { glow(x, y, 340, light === "chieu" ? "#FFD08A" : "#FFF3C4", .7); oval(x, y, 60, 60); paint(light === "chieu" ? "#F2A65A" : "#F6E3A0"); for (const [a, b, z] of [[.12, .13, 1], [.52, .08, .8]]) cloud(V.W * a, V.H * b, z, light); }
  }
  function cloud(x, y, z, light) { curve([[x - 90 * z, y + 20 * z], [x - 80 * z, y - 18 * z], [x - 30 * z, y - 44 * z], [x + 30 * z, y - 38 * z], [x + 84 * z, y - 12 * z], [x + 96 * z, y + 22 * z]], true); paint(light === "chieu" ? "#E8B08A" : "#EDE8D6", 5); }
  function windowPane(x, y, w, h, light) {
    box(x, y, w, h, light === "dem" ? "#232A3D" : light === "chieu" ? "#E2A36C" : "#D9DCC4", 8);
    if (rain) { drops(x, y, w, h, 26); if (flash(now)) { c.fillStyle = `rgba(225,232,255,${flash(now)})`; c.fillRect(x, y, w, h); } }
    line([[x + w / 2, y], [x + w / 2, y + h]], 6); line([[x, y + h / 2], [x + w, y + h / 2]], 6);
    if (light !== "dem") beam([[x, y + h], [x + w, y + h], [x + w + 190, V.H], [x - 40, V.H]], .09);
  }
  function drops(x, y, w, h, n) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.strokeStyle = "rgba(205,220,232,.5)"; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < n; i++) { const l = 34 + hash(i) * 30, k = (now * (1.5 + hash(i * 3) * .5) + hash(i * 7)) % 1, px = x + hash(i * 5) * (w + 80) - k * 60, py = y - l + k * (h + l); c.moveTo(px, py); c.lineTo(px - l * .12, py + l); }
    c.stroke(); c.restore();
  }
  function tree(x, y, z, leaf = "#5C7348") { shape([[x - 11 * z, y], [x - 7 * z, y - 130 * z], [x + 7 * z, y - 130 * z], [x + 11 * z, y]], "#5A4230", 5); curve([[x - 82 * z, y - 140 * z], [x - 72 * z, y - 215 * z], [x, y - 262 * z], [x + 74 * z, y - 212 * z], [x + 84 * z, y - 138 * z], [x, y - 108 * z]], true, 3); paint(leaf); }
  function lampHang(x, y, on) { line([[x, -10], [x, y]], 5); shape([[x - 20, y], [x + 20, y], [x + 46, y + 40], [x - 46, y + 40]], "#7A4B32", 5); if (on) lights.push([x, y + 60, 260, "#FFDf9A", .4]); }
  function table(x, w, h, color = "#7A5638") { box(x + 14, V.floor - h, 16, h + 26, color, 5); box(x + w - 30, V.floor - h, 16, h + 26, color, 5); box(x, V.floor - h - 18, w, 24, color); }
  function repeat(cam, step, draw) { for (let i = Math.floor(cam / step) - 1; i <= (cam + V.W) / step + 1; i++) { seed = 1000 + i * 137 + step; draw(i * step - cam, i); } }
  const FLASHES = [1.6, 8.6, 15.6, 22.6];                             // giây có chớp trong cảnh mưa giông
  const flash = t => rain < 2 ? 0 : FLASHES.reduce((m, a) => Math.max(m, t < a ? 0 : .38 * (1 - ease(t, a, .55))), 0);
  let lights = [];                                                   // đèn của bối cảnh, vẽ sau khi phủ màu trời tối

  /* ---------- bối cảnh ---------- */
  const PLACES = {
    pho({ cam, light }) {
      const F = V.floor, dark = light === "dem"; sky(light);
      const row = (depth, base, tone, width, lit) => repeat(cam * depth, 330, (x, i) => {
        const h = 210 + hash(i * 7 + depth * 50) * 210, w = 270 + hash(i * 3) * 40;
        box(x, base - h, w, h + 30, tone[Math.abs(i) % tone.length], width); shape([[x - 22, base - h], [x + w / 2, base - h - 82], [x + w + 22, base - h]], dark ? tone[0] : "#8A5444", width);
        for (let k = 0; k < 2; k++) { const on = dark && hash(i * 11 + k) < lit; box(x + 46 + k * 116, base - h + 48, 66, 70, on ? "#E3B15A" : dark ? "#241F22" : "#6F7F80", width - 1); if (on) lights.push([x + 79 + k * 116, base - h + 84, 110, "#E3B15A", .3]); }
        if (depth > .5) box(x + w / 2 - 34, base - 118, 68, 148, "#4A3527", width - 1);
      });
      row(.3, F - 80, dark ? ["#302C35"] : ["#A9A48F", "#B3A690"], 4, .12); row(.75, F + 10, dark ? ["#43373A"] : ["#C9AE84", "#B98F6B", "#9FA585"], 6, .25);
      c.fillStyle = dark ? "#2E2725" : "#8B8271"; c.fillRect(-60, F + 12, V.W + 120, V.H); box(-40, F + 12, V.W + 80, 24, dark ? "#5A4C44" : "#B5A98F", 5);
      repeat(cam, 260, x => line([[x, V.feet + 46], [x + 120, V.feet + 46]], 7, dark ? "#6B5C50" : "#D8CDB0"));
      repeat(cam, 900, x => { x += 200; line([[x, F + 40], [x, F - 430], [x + 20, F - 460], [x + 88, F - 448]], 12); oval(x + 90, F - 432, 27, 15); paint(dark ? "#FFE3A0" : "#D6D0BC", 5); if (dark) { beam([[x + 84, F - 415], [x + 330, V.feet + 20], [x - 150, V.feet + 20]], .12); lights.push([x + 90, F - 430, 150, "#FFE3A0", .5]); } });
    },
    lang_que({ cam, light }) {
      const F = V.floor; sky(light);
      repeat(cam * .15, 620, (x, i) => { curve([[x - 380, F], [x - 120, F - 190 - hash(i) * 90], [x + 120, F - 240 - hash(i) * 90], [x + 420, F]], true, 3); paint(light === "dem" ? "#333B3A" : "#7F9178", 5); });
      c.fillStyle = light === "dem" ? "#3C4631" : "#8D9A55"; c.fillRect(-60, F - 90, V.W + 120, V.H);
      repeat(cam * .5, 210, (x, i) => { for (let k = 0; k < 3; k++) line([[x + k * 70, F - 60 + k * 14], [x + k * 70 + 6, F - 92 + k * 14]], 5, light === "dem" ? "#56633F" : "#BFC26A"); });
      repeat(cam * .6, 1150, x => { x += 260; box(x, F - 170, 250, 160, "#B98F5E"); shape([[x - 46, F - 160], [x + 125, F - 300], [x + 296, F - 160]], "#A67E3F"); box(x + 92, F - 118, 66, 108, "#4A3527", 5); if (light === "dem") lights.push([x + 125, F - 70, 150, "#E3B15A", .4]); });
      repeat(cam * .85, 760, (x, i) => tree(x + 80, F + 10, .95 + hash(i) * .35, light === "dem" ? "#33442F" : "#5C7348"));
      c.fillStyle = light === "dem" ? "#473B2D" : "#B79A69"; c.fillRect(-60, F + 20, V.W + 120, V.H); line([[-40, F + 20], [V.W / 2, F + 24], [V.W + 40, F + 20]], 6);
      repeat(cam, 330, (x, i) => { line([[x, V.feet + 40], [x + 46, V.feet + 42]], 6, "#8F764E"); for (const d of [-10, 0, 10]) line([[x + 180 + d, F + 26], [x + 180 + d * 2, F + 2]], 5, "#4F6338"); });
    },
    nha({ light }) {
      const F = V.floor, W = V.W; wall("#A98B66", "#9A7D5A", "#6B4A33", 160); windowPane(W * .06, F - 500, 230, 250, light);
      box(W * .8, F - 480, 170, 130, "#D8C9A2"); tree(W * .8 + 85, F - 366, .32);
      const w = Math.min(W * .42, 640), x = W / 2 - w / 2; box(x, F - 190, w, 150, "#7B4A3C"); box(x - 40, F - 130, 62, 140, "#8C5747"); box(x + w - 22, F - 130, 62, 140, "#8C5747"); box(x + 20, F - 84, w - 40, 74, "#94604F");
      const l = W * .92; line([[l, F + 6], [l, F - 300]], 9); shape([[l - 38, F - 380], [l + 38, F - 380], [l + 66, F - 296], [l - 66, F - 296]], "#E0B96E"); if (light !== "ngay") lights.push([l, F - 320, 320, "#FFD98C", .45]);
    },
    phong_ngu({ light }) {
      const F = V.floor, W = V.W; wall("#6F7488", "#666B7E", "#4C4038", 200); windowPane(W * .07, F - 520, 240, 270, light);
      const w = Math.min(W * .5, 720), x = W * .97 - w; box(x + w - 30, F - 290, 40, 330, "#5F4330"); box(x, F - 110, w, 130, "#7A5638"); curve([[x + 6, F - 96], [x + 20, F - 172], [x + w * .5, F - 184], [x + w - 40, F - 168], [x + w - 36, F - 92], [x + w * .5, F - 84]], true, 3); paint("#A9B4C4"); curve([[x + w - 190, F - 170], [x + w - 176, F - 222], [x + w - 60, F - 224], [x + w - 44, F - 168]], true, 2); paint("#E9E2CD", 5);
      const n = x - 150; box(n, F - 120, 116, 130, "#6B4A33"); line([[n + 58, F - 120], [n + 58, F - 170]], 7); shape([[n + 34, F - 218], [n + 82, F - 218], [n + 102, F - 166], [n + 14, F - 166]], "#E0B96E", 5); if (light === "dem") lights.push([n + 58, F - 180, 300, "#FFD98C", .5]);
    },
    lop_hoc({ light }) {
      const F = V.floor, W = V.W; wall("#5B4332", "#4A3527", "#38281D"); if (W > 1200) { windowPane(-60, 190, 330, 310, light); windowPane(W - 270, 190, 330, 310, light); }
      table(W * .06, Math.min(300, W * .24), 120); box(W * .06 + 30, F - 176, 90, 22, "#A9503F", 4); box(W * .06 + 38, F - 160, 84, 22, "#5E7B4C", 4);
    },
    van_phong({ light }) {
      const F = V.floor, W = V.W; wall("#9AA39B", "#8E978F", "#5C5A55", 240);
      windowPane(W * .03, F - 540, W * .2, 270, light); windowPane(W * .77, F - 540, W * .2, 270, light);
      for (const [x, i] of W > 1200 ? [[W * .05, 1], [W * .38, 2], [W * .71, 3]] : [[W * .04, 1], [W * .55, 2]]) { const w = W > 1200 ? 440 : 420; table(x, w, 130, "#8A6A48"); box(x + 50, F - 290, 180, 118, "#23282B"); box(x + 62, F - 278, 156, 94, light === "dem" ? "#7FA7B0" : "#5E8088", 3, 1); for (let k = 0; k < 4; k++) line([[x + 76, F - 258 + k * 20], [x + 110 + hash(i * 9 + k) * 90, F - 258 + k * 20]], 4, "#CFE0DD", .8); line([[x + 140, F - 172], [x + 140, F - 150]], 12); box(x + 290, F - 186, 90, 36, "#D8CFB4", 4); if (light === "dem") lights.push([x + 140, F - 230, 220, "#9FD0DA", .3]); }
    },
    phong_may({ t, alarm }) {
      const F = V.floor, W = V.W; wall("#3B444A", "#2F373C", "#292E31", 240); const n = W > 1200 ? 7 : 4, w = W / n, red = t > alarm && Math.sin((t - alarm) * 9) > -.2, sick = Math.floor(n * .72);
      for (let r = 0; r < n; r++) { seed = 1000 + r * 400; box(r * w + 14, F - 590, w - 28, 596, "#1E2427", 7);
        for (let k = 0; k < 8; k++) { const bad = r === sick && k === 5 && t > alarm; box(r * w + 30, F - 566 + k * 70, w - 60, 50, bad && red ? "#5B2320" : "#323B40", 4, 1.2);
          for (let q = 0; q < 3; q++) { const on = hash(r * 50 + k * 7 + q + Math.floor(t * 5 + q) * 3) > .35; c.beginPath(); c.arc((r + 1) * w - 92 + q * 19, F - 541 + k * 70, 5.5, 0, TAU); c.fillStyle = bad ? red ? "#FF4A38" : "#4A1B17" : on ? "#7BD88A" : "#2A4A32"; c.fill(); } } }
      if (red) lights.push([(sick + .5) * w, F - 191, 420, "#FF3B2A", .45]);
    },
    quan_ca_phe({ light }) {
      const F = V.floor, W = V.W; wall("#7C5A44", "#6D4D39", "#43322A", 140); windowPane(W * .04, F - 520, W * .22, 300, light);
      const x = W * .56, w = W * .4; for (let k = 0; k < 2; k++) { box(x, F - 470 + k * 120, w, 16, "#4F3626", 5); for (let i = 0; i * 74 < w - 60; i++) { const h = 34 + hash(i + k * 9) * 34; box(x + 20 + i * 74, F - 472 + k * 120 - h, 40, h, ["#C9A46A", "#8FA07A", "#B06A50", "#D8CDB0"][(i + k) % 4], 4, 1.2); } }
      box(x - 30, F - 190, w + 60, 210, "#5B3F2D"); box(x - 46, F - 208, w + 92, 26, "#8A6242"); box(x + 40, F - 290, 130, 84, "#A7A59B"); oval(x + 105, F - 250, 18, 18, .8); paint("#3A3A38", 4);
      for (const p of W > 1200 ? [.2, .5, .8] : [.25, .75]) lampHang(W * p, 90, true);
    },
    cho({ cam, light }) {
      const F = V.floor; sky(light);
      repeat(cam * .8, 520, (x, i) => { const tone = ["#A9503F", "#5E7B4C", "#B8863B", "#3E7C80"][Math.abs(i) % 4]; line([[x + 30, F + 20], [x + 30, F - 330]], 10); line([[x + 430, F + 20], [x + 430, F - 330]], 10);
        for (let k = 0; k < 6; k++) shape([[x + k * 77, F - 400], [x + (k + 1) * 77, F - 400], [x - 14 + (k + 1) * 82, F - 300], [x - 14 + k * 82, F - 300]], k % 2 ? "#E6DBBF" : tone, 5);
        box(x + 10, F - 130, 440, 150, "#8A6242"); for (let k = 0; k < 9; k++) { oval(x + 46 + k * 46, F - 148 - (k % 2) * 16, 22, 20, 1); paint(["#C8553D", "#D9A441", "#7C9A4E"][(k + Math.abs(i)) % 3], 4); } if (light === "dem") lights.push([x + 230, F - 260, 260, "#FFD98C", .45]); });
      c.fillStyle = "#96805F"; c.fillRect(-60, F + 18, V.W + 120, V.H); line([[-40, F + 18], [V.W / 2, F + 20], [V.W + 40, F + 18]], 6);
    },
    benh_vien({ t, light }) {
      const F = V.floor, W = V.W; wall("#B9C6BE", "#ACB9B1", "#7E8A85", 220); windowPane(W * .05, F - 520, 220, 260, light);
      const w = Math.min(W * .46, 620), x = W * .95 - w; box(x + w - 24, F - 260, 30, 280, "#8C9894"); box(x, F - 120, w, 34, "#8C9894"); box(x + 10, F - 176, w - 40, 60, "#E8E6DA"); curve([[x + w - 200, F - 176], [x + w - 188, F - 224], [x + w - 60, F - 226], [x + w - 44, F - 174]], true); paint("#F2EFE4", 5); for (const p of [x + 30, x + w - 40]) { line([[p, F - 86], [p, F + 8]], 9); }
      const m = x - 150; line([[m + 65, F + 8], [m + 65, F - 200]], 8); box(m, F - 320, 130, 122, "#2A3134"); c.beginPath(); for (let i = 0; i <= 22; i++) { const p = (i / 22 * 2 + t) % 1, y = F - 258 - (p > .45 && p < .5 ? 34 : p >= .5 && p < .56 ? -20 : 0); i ? c.lineTo(m + 12 + i * 4.8, y) : c.moveTo(m + 12, y); } paint(null, 4, "#7BD88A");
      box(W * .5 - 34, F - 560, 68, 68, "#E8E6DA", 5); line([[W * .5, F - 548], [W * .5, F - 504]], 13, "#B4463A"); line([[W * .5 - 22, F - 526], [W * .5 + 22, F - 526]], 13, "#B4463A");
    },
    nha_may({ t }) {
      const F = V.floor, W = V.W; wall("#66655F", "#5B5A55", "#403D39", 260);
      for (const [y, tone] of [[F - 560, "#8C6A4A"], [F - 500, "#6F7F80"]]) { box(-40, y, W + 80, 34, tone); for (let x = 120; x < W; x += 330) box(x, y - 6, 22, 46, "#4B4A46", 5); }
      for (const [p, r, d] of [[.16, 92, 1], [.16 + 150 / W, 58, -1.6]]) { const x = W * p, y = F - 300 + (d < 0 ? 84 : 0); c.save(); c.translate(x, y); c.rotate(t * d * .8); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); box(-13, -r - 17, 26, 26, "#A08A5C", 5, 1); } oval(0, 0, r, r, 1.4); paint("#A08A5C"); oval(0, 0, r * .3, r * .3, .8); paint("#4B4A46", 5); c.restore(); }
      const y = F - 110; for (let i = -1; i * 250 < W * .72; i++) { const x = W * .36 + i * 250 + t * 90 % 250; if (x > W * .36 - 10) { c.save(); c.beginPath(); c.rect(W * .36, 0, W, F); c.clip(); seed = 500; box(x, y - 88, 110, 88, "#B98F5E"); line([[x + 55, y - 88], [x + 55, y - 50]], 8, "#8A6242"); c.restore(); } }
      box(W * .36, y, W * .7, 30, "#2F2E2C"); for (let x = W * .39; x < W; x += 150) { oval(x, y + 48, 18, 18, .8); paint("#8B8982", 5); }
    },
    biet_thu({ light }) {
      const F = V.floor, W = V.W, dark = light !== "ngay"; sky(light);
      curve([[-80, F], [W * .2, F - 120], [W * .6, F - 90], [W + 80, F - 150], [W + 80, F + 60], [-80, F + 60]], true, 3); paint(dark ? "#2A2C33" : "#7E8566", 5);
      const w = Math.min(W * .5, 700), x = W * .5 - w / 2, y = F - 330, tone = dark ? "#4A434A" : "#9A8B78", roof = dark ? "#2E2A33" : "#5E4B4B";
      box(x + w * .7, y - 170, w * .22, 180, tone); shape([[x + w * .66, y - 165], [x + w * .81, y - 300], [x + w * .96, y - 165]], roof);
      box(x, y, w, 350, tone, 7); shape([[x - 34, y + 4], [x + w * .2, y - 130], [x + w * .8, y - 130], [x + w + 34, y + 4]], roof, 7);
      for (const [i, p] of [.1, .36, .62, .84].entries()) for (const [j, q] of [36, 186].entries()) { if (j && i === 1) continue; const on = dark && i === 2 && !j, px = x + w * p - w * .02, ww = w * .1; box(px, y + q, ww, 92, on ? "#E3B15A" : "#1C1B22", 5); line([[px + ww / 2, y + q], [px + ww / 2, y + q + 92]], 4); if (on) lights.push([px + ww / 2, y + q + 46, 190, "#E3B15A", .5]); else line([[px + 5, y + q + 66], [px + ww * .6, y + q + 40]], 3, "#55505C"); }
      box(x + w * .36, y + 190, w * .13, 160, "#2B1E19"); line([[x + w * .5, y + 60], [x + w * .53, y + 130], [x + w * .51, y + 175]], 4);
      for (const [px, z] of [[W * .1, 1.25], [W * .91, 1.05]]) for (const [a, b, d] of [[0, 0, 0], [-70, -120, -96], [60, -150, -84], [-34, -210, -140], [44, -236, -170]]) line(a ? [[px, F + d * z], [px + a * .5 * z, F + (b + d) / 2 * z - 14], [px + a * z, F + b * z - 60 * z]] : [[px + 6, F + 20], [px, F - 120 * z], [px + 8, F - 250 * z]], a ? 9 * z : 20 * z, dark ? "#17151B" : "#4C4038");
      c.fillStyle = dark ? "#2C2A29" : "#8C8468"; c.fillRect(-60, F + 14, W + 120, V.H); shape([[x + w * .35, F + 14], [x + w * .5, F + 14], [W * .72, V.H + 40], [W * .2, V.H + 40]], dark ? "#403B37" : "#A99C7E", 5);
      for (let i = 0; i * 56 < W + 60; i++) { const px = i * 56 - 10; if (px > x + w * .24 && px < x + w * .62) continue; line([[px, F + 26], [px, F - 74]], 6, dark ? "#15141A" : "#3E3834"); } for (const [a, b] of [[-20, x + w * .24], [x + w * .62, W + 20]]) line([[a, F - 52], [(a + b) / 2, F - 50], [b, F - 52]], 6, dark ? "#15141A" : "#3E3834");
    },
    trong() { wall("#D9CBA6", null, "#CDBD94"); },
  };

  /* ---------- khung chữ và hình ---------- */
  function panel(s, place, at, t) {
    if (!s.heading && !s.items.length) return;
    const [x, y, w, h] = V.panel, board = place === "lop_hoc", ink = board ? CHALK : INK, items = s.items.slice(0, 4), k = board ? 1 : ease(t, .15, .35);
    c.save(); c.translate(x + w / 2, y + h / 2 - (1 - k) * 60); c.globalAlpha = k; c.rotate(board ? 0 : -.006); c.translate(-x - w / 2, -y - h / 2); seed = 9000;
    box(x, y, w, h, board ? "#1F3029" : "#EFE5C8", board ? 11 : 7);
    if (!board) for (const e of [[x + 60, -.3], [x + w - 60, .3]]) { c.save(); c.translate(e[0], y + 4); c.rotate(e[1]); box(-44, -14, 88, 28, "#D2B877", 3, 1); c.restore(); }
    const head = s.heading ? fit(s.heading, w - 80, items.length ? h * .28 : h * .7, items.length ? 58 : 92, 800, 26) : { h: 0 }, foot = s.source ? 34 : 0;
    if (s.heading) put(head, x + w / 2, items.length ? y + 24 : y + (h - foot - head.h) / 2, ink);
    if (s.source) put(fit((lang === "en" ? "Source: " : "Nguồn: ") + s.source, w - 60, 30, 24, 500, 14), x + w / 2, y + h - 40, ink);
    c.restore();
    if (!items.length) return;
    const top = y + 30 + head.h, room = y + h - foot - 14 - top, cw = (w - 60) / items.length, art = items.some(i => i.icon) ? Math.min(room * .46, cw * .6) : 0;
    const names = items.map(i => i.label || i.note), sums = items.map(i => i.value === null ? "" : i.value.toLocaleString(lang === "en" ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }) + (i.suffix ? (/^[%°]/.test(i.suffix) ? "" : " ") + i.suffix : ""));
    const left = room - art, big = sums.some(Boolean) ? Math.min(...sums.filter(Boolean).map(v => fit(v, cw - 24, left * .48, 84, 800, 18).size)) : 0, low = left - big * 1.25, small = Math.min(46, ...names.filter(Boolean).map(v => fit(v, cw - 24, low, 46, 700, 16).size));
    items.forEach((i, n) => {
      const start = at(i.line), q = ease(t, start, .3); if (!q) return;
      const label = fit(names[n], cw - 24, low, small, 700, 16), tall = art + (big ? big * 1.25 : 0) + (names[n] ? label.h : 0), cx = x + 30 + cw * (n + .5);
      let cy = top + (room - tall) / 2; c.save(); c.globalAlpha = q; c.translate(cx, cy + tall / 2); c.scale(.75 + .25 * q, .75 + .25 * q); c.translate(-cx, -cy - tall / 2);
      if (art) { picture(i.icon, cx, cy + art / 2, art * .92); cy += art; }
      if (big) { if (sums[n]) put({ lines: [sums[n]], size: big, weight: 800 }, cx, cy, board ? "#F2C75C" : "#A9402F"); cy += big * 1.25; }
      if (names[n]) put(label, cx, cy, ink);
      c.restore();
    });
  }

  /* ---------- dàn cảnh ---------- */
  let lang = "vi";
  // Giữa giường và mặt giường, khớp với hình trong PLACES.
  const BEDS = { phong_ngu: () => [V.W * .97 - Math.min(V.W * .5, 720) / 2, V.floor - 168], benh_vien: () => [V.W * .95 - Math.min(V.W * .46, 620) / 2, V.floor - 160] };
  function cue(project, s, tm, len) {
    const xs = SLOTS.map(p => p * V.W), at = n => tm.starts[Math.min(n, tm.starts.length) - 1], end = n => tm.ends[Math.min(n, tm.ends.length) - 1], out = OUTDOOR.includes(s.place), bed = BEDS[s.place]?.();
    const strolls = [], people = [];
    project.cast.forEach((who, id) => {
      const mine = s.beats.filter(b => b.who === who.name); if (!mine.length) return;
      const size = V.size * LOOKS[who.look].size, ghost = LOOKS[who.look].ghost, keys = [];
      const where = (k, t) => { const d = Math.sign(k.to - k.from), gone = clamp(t - k.start, 0, k.go); return { x: k.from + d * gone * k.speed, d, moving: k.go ? ease(t, k.start, .2) * (1 - ease(t, k.start + k.go - .2, .2)) : 0 }; };
      mine.forEach((b, n) => {
        const same = mine.slice(0, n).filter(q => q.line === b.line).length, start = tm.still ? 0 : (b.line === 1 ? .1 : at(b.line) - .1) + same * 1.1, last = keys[n - 1], side = x => x < V.W / 2 ? -170 : V.W + 170;
        const from = last ? where(last, start).x : b.do === "vao" && !ghost ? side(xs[b.pos - 1]) : xs[b.pos - 1], to = b.do === "ra" ? ghost ? from : side(from) : b.do === "nam" && bed ? bed[0] - 45 * size : xs[b.pos - 1];
        const speed = (Math.abs(to - from) > V.W * .55 ? 520 : 400) * Math.sqrt(LOOKS[who.look].size), go = Math.abs(to - from) / speed;
        keys.push({ b, start, from, to, speed, go, walk: b.do === "di_bo" && out && !ghost });
      });
      keys.forEach((k, n) => { k.end = n + 1 < keys.length ? keys[n + 1].start : len; if (k.walk) strolls.push([k.start, k.end]); });
      people.push({ who, id, size, ghost, keys, where });
    });
    // Máy quay đi theo người đi bộ. Các đoạn chồng nhau chỉ tính một lần.
    const spans = strolls.sort((a, b) => a[0] - b[0]).reduce((r, [a, b]) => { const p = r[r.length - 1]; if (p && a <= p[1]) p[1] = Math.max(p[1], b); else r.push([a, b]); return r; }, []);
    const cam = t => spans.reduce((sum, [a, b]) => sum + clamp(t - a, 0, b - a) * 205, 0);
    const scare = s.beats.find(b => b.do === "giat_minh" || b.mood === "lo" || b.mood === "bat_ngo");
    return { people, cam, at, end, bed, alarm: scare ? (tm.still ? 0 : Math.max(at(scare.line) - .8, 0)) : 1e9 };
  }
  function perform(s, plan, tm, t) {
    const aim = [V.panel[0] + V.panel[2] / 2, V.panel[1] + V.panel[3] * .8], shown = s.heading || s.items.length, cam = plan.cam(t);
    const cast = plan.people.map(p => {
      let n = 0; while (n + 1 < p.keys.length && t >= p.keys[n + 1].start) n++;
      const key = p.keys[n], w = p.where(key, t), stroll = p.keys.reduce((sum, q) => sum + (q.walk ? plan.cam(Math.min(t, q.end)) - plan.cam(Math.min(t, q.start)) : 0), 0);
      const walked = p.keys.slice(0, n + 1).reduce((sum, q, i) => sum + Math.abs(p.where(q, i < n ? p.keys[i + 1].start : t).x - q.from), 0) + stroll;
      return { p, key, w, x: w.x - (cam - stroll), walked, on: t >= key.start, there: !n && key.b.line === 1 && !key.go && ["ngoi", "nam"].includes(key.b.do) ? 1 : ease(t, key.start + key.go, .35), strolling: key.walk ? ease(t, key.start, .25) : 0 };
    });
    // Người đứng thấp hơn vẽ sau. Trẻ con đứng gần máy quay hơn một chút.
    cast.map(a => {
      const { p, key, w } = a, b = key.b, before = p.keys[p.keys.indexOf(key) - 1]?.b, live = a.on ? b : before || { mood: "thuong" }, moving = Math.max(w.moving, a.strolling);
      const others = cast.filter(q => q !== a && q.x > 0 && q.x < V.W), near = others.sort((u, v) => Math.abs(u.x - a.x) - Math.abs(v.x - a.x))[0];
      const target = near ? Math.sign(near.x - a.x) : a.x < V.W * .6 ? 1 : -1, face = live.do === "nam" && !w.moving ? -1 : a.strolling ? 1 : w.moving ? w.d : live.do === "chi" && shown ? Math.sign(aim[0] - a.x) || 1 : target || 1;
      const shock = live.do === "giat_minh" ? t - key.start - key.go : -1, talking = a.on && b.talk && t < plan.end(b.line) + .05 && !tm.still;
      const pose = { chi: "chi", vay: "vay", ngoi: "ngoi", nghi: "nghi", om_dau: "om_dau", nhay: "nhay", nga: "nga", nam: "nga" }[live.do];
      const seen = p.ghost ? .9 * (!a.on ? live !== b && !before && b.do === "vao" ? 0 : 1 : b.do === "vao" && !before ? ease(t, key.start, 1.4) : b.do === "ra" ? 1 - ease(t, key.start, 1.2) : 1) : 1;
      const point = shown ? aim : [near ? near.x : a.x + face * 400, V.feet - 330];
      const ground = V.feet + (p.size < V.size * .8 ? 16 : 0) + p.id * 3;
      return { y: live.do === "nam" && plan.bed ? mix(ground, plan.bed[1] + 52 * p.size, a.there) : ground, shock, draw() {
        seed = 20000 + p.id * 900; if (!seen) return;
        const top = c; if (p.ghost) { glow(a.x, this.y - 230, 330, "#CFE3F2", .35 * seen); c = layer(top); }
        person({ x: a.x, y: this.y, size: V.size, face, walked: a.walked, moving, pose, k: a.on ? a.there : 0, aim: point, mood: shock > -.01 && shock < 9e9 && live.do === "giat_minh" ? "bat_ngo" : live.mood, talk: talking ? tm.mouth?.[Math.floor(t * 15)] || 0 : 0,
          hop: shock > 0 ? Math.sin(clamp(shock / .4) * Math.PI) * 34 : 0, gaze: live.do === "chi" && shown ? 1 : 0, icon: live.icon, look: p.who.look, shirt: SHIRTS[p.who.shirt] || SHIRTS.xanh, id: p.id, T: t });
        if (p.ghost) { top.save(); top.setTransform(1, 0, 0, 1, 0, 0); top.globalAlpha = seen; top.drawImage(c.canvas, 0, 0); top.restore(); c = top; }
        if (shock > .05 && shock < 1.4) { const f = { lines: ["!"], size: 150, weight: 800 }; c.save(); c.translate(a.x + face * 110, this.y - p.size * 330 - 130); c.rotate(face * .12); const z = 1 + .5 * (1 - ease(shock, .05, .16)); c.scale(z, z); font(150, 800); c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 14; c.strokeStyle = INK; c.strokeText("!", 0, 144); put(f, 0, 0, "#FFD35A"); c.restore(); }
      } };
    }).sort((a, b) => a.y - b.y).forEach(a => a.draw());
  }

  /* ---------- giật mình ---------- */
  /* Phim tối dần lúc lặng, hồn ma lao tới, tối hẳn rồi cảnh cũ trở lại: chỉ hai lần sáng tối trong hơn hai giây. */
  function jump(cast, [still, hit, back], t) {
    if (t < still || t > back + .4) return;
    const { W, H } = V, dark = a => { c.fillStyle = `rgba(4,4,7,${a})`; c.fillRect(0, 0, W, H); };
    if (t < hit || t >= back) return dark(t < hit ? .8 * ease(t, still, .5) : 1 - ease(t, back, .4));
    const u = t - hit, calm = Math.exp(-2.6 * u), z = Math.min(W * .4, H * .44) / 100 * (.6 + .4 * ease(u, 0, .13)) * (1 + .08 * u), pale = LOOKS.ma.skin, hair = "#121015";
    dark(.92); seed = 60000; c.save(); c.translate(W / 2 + Math.sin(u * 61) * W * .02 * calm, H * .5 + Math.sin(u * 53 + 1) * W * .016 * calm); c.rotate(Math.sin(u * 43) * .04 * calm); c.scale(z, z);
    glow(0, 0, 190, "#CFE3F2", .5);
    curve([[-94, -40], [-70, -110], [0, -126], [70, -110], [94, -40], [110, 90], [98, 220], [-98, 220], [-110, 90]], true); paint(hair, 3);
    curve([[-170, 420], [-150, 250], [-118, 150], [-40, 116], [40, 116], [118, 150], [150, 250], [170, 420]], true); paint(SHIRTS[(cast.find(x => LOOKS[x.look].ghost) || {}).shirt] || SHIRTS.trang, 4);
    oval(0, 0, 78, 99, 1); paint(pale, 4);
    for (const e of [-1, 1]) {
      oval(e * 31, -8, 25, 30, .8); paint("#8D8C96", 0); oval(e * 31, -6, 20, 25, .8); paint("#0B090C", 2); c.beginPath(); c.arc(e * 28, -4, 4, 0, TAU); c.fillStyle = "#F6F3E8"; c.fill();
      line([[e * 56, -50], [e * 34, -48], [e * 14, -34]], 4, INK, .8); line([[e * 33, 20], [e * 36, 44], [e * 33, 66]], 3, "#3A3640", .8);
    }
    oval(0, 56, 23, 12 + 22 * ease(u, 0, .18), .8); paint("#0B090C", 3);
    curve([[-80, -56], [-34, -108], [-6, -98], [-40, -50], [-56, 40], [-66, 150], [-96, 150], [-92, 20]], true); paint(hair, 2); curve([[80, -56], [40, -106], [10, -100], [48, -52], [62, 30], [74, 150], [98, 150], [92, 20]], true); paint(hair, 2);
    for (const e of [-1, 1]) {                                       // hai bàn tay áp lên màn hình
      for (let i = -2; i < 3; i++) { const f = [[e * 104 + i * 8, 126], [e * 104 + i * 13, 100], [e * 104 + i * 15, 76 + Math.abs(i) * 7]]; line(f, 12, INK, .6); line(f, 8, pale, .6); }
      oval(e * 104, 134, 23, 21, .8); paint(pale, 3);
    }
    c.restore(); dark(ease(t, back - .15, .15));
  }

  let sheet;                                                         // lớp riêng để hồn ma mờ đều, không lộ nét chồng nhau
  function layer(top) { const { width, height } = top.canvas; sheet ||= document.createElement("canvas"); sheet.width = width; sheet.height = height; const x = sheet.getContext("2d"); x.setTransform(top.getTransform()); return x; }
  let grain;
  function finish(light) {
    const { W, H } = V, r = Math.max(W, H), v = c.createRadialGradient(W / 2, H / 2, r * .24, W / 2, H / 2, r * .62); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(8,5,3,${light === "ngay" ? .5 : .7})`); c.fillStyle = v; c.fillRect(0, 0, W, H);
    if (!grain) { grain = document.createElement("canvas"); grain.width = grain.height = 256; const g = grain.getContext("2d"), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const n = hash(i) * 255; d.data.set([n, n, n, 15], i * 4); } g.putImageData(d, 0, 0); }
    c.fillStyle = c.createPattern(grain, "repeat"); c.fillRect(0, 0, W, H);
  }
  function caption(lines, tm, t) {
    let i = 0; while (i + 1 < tm.starts.length && t >= tm.starts[i + 1] - .05) i++;
    if (!tm.still && (t < tm.starts[i] - .05 || t > tm.ends[i] + .35)) return;
    font(54, 800); let rows = wrap(lines[i], V.safe); if (!rows.length) return; const pages = Math.ceil(rows.length / V.rows);
    // Thu hẹp dần khi số trang chưa đổi, để không trang nào chỉ còn một chữ.
    if (rows.length > 1) for (let w = V.safe - 30; w > 200; w -= 30) { const next = wrap(lines[i], w); if (next.length > pages * V.rows) break; rows = next; }
    // Chia thời gian theo số chữ của từng trang phụ đề.
    const text = Array.from({ length: pages }, (_, k) => rows.slice(k * V.rows, (k + 1) * V.rows)), total = lines[i].length; let k = 0, past = 0; const done = tm.still ? 0 : (t - tm.starts[i]) / (tm.ends[i] - tm.starts[i] || 1);
    while (k + 1 < pages && done >= (past + text[k].join(" ").length) / total) past += text[k++].join(" ").length;
    c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 13; c.strokeStyle = "#000"; c.fillStyle = "#FFF";
    text[k].forEach((l, n) => { const y = V.caption - (V.rows > 1 ? (text[k].length - 1 - n) * 68 : 0); c.strokeText(l, V.W / 2, y); c.fillText(l, V.W / 2, y); });
  }

  function director(project, index, fmt, tm) {
    const s = project.scenes[index], view = VIEWS[fmt], len = tm.frames ? tm.frames / 30 : STILL + 1; V = view; const plan = cue(project, s, tm, len);
    return { len, draw(ctx, t) {
      c = ctx; V = view; lang = project.lang; now = t; rain = { mua: 1, giong: 2 }[s.weather] || 0; boil = Math.floor(t * 8); seed = 0; lights = []; const { W, H } = V;
      const z = tm.still ? 1 : 1 + .03 * t / len, light = SKY[s.light] ? s.light : "ngay";
      c.save(); c.translate(W / 2, V.feet * .75); c.scale(z, z); c.translate(-W / 2, -V.feet * .75);
      (PLACES[s.place] || PLACES.trong)({ t, cam: plan.cam(t), light, alarm: plan.alarm });
      if (SHADE[light] && !(OPEN.includes(s.place) && light === "dem")) { c.globalCompositeOperation = "multiply"; c.fillStyle = SHADE[light]; c.fillRect(-60, -60, W + 120, H + 120); c.globalCompositeOperation = "source-over"; }
      lights.forEach(l => glow(...l));
      panel(s, s.place, n => tm.still ? 0 : plan.at(n), t);
      perform(s, plan, tm, t);
      if (s.place === "lop_hoc") for (let i = 0, n = W > 1200 ? 8 : 5; i < n; i++) { seed = 40000 + i * 500; person({ x: W * (i + .5) / n, y: H + (W > 1200 ? 165 : 30) + i % 2 * 22, size: W > 1200 ? 1.05 : 1.5, face: i % 3 ? 1 : -1, look: ["nam", "nu", "be_trai", "nu"][i % 4], shirt: CROWD[(i + 1) % 6], back: true, id: i + 1, T: t }); }
      c.restore();
      if (rain && OPEN.includes(s.place)) { drops(0, 0, W, H, 150); if (flash(t)) { c.fillStyle = `rgba(225,232,255,${flash(t)})`; c.fillRect(0, 0, W, H); } }
      if (tm.scare) jump(project.cast, tm.scare, t);
      finish(light); caption(s.lines, tm, t);
    } };
  }
  function canvas(fmt, scale) { const { W, H } = VIEWS[fmt], e = document.createElement("canvas"); e.width = W * scale; e.height = H * scale; e.style.display = "block"; const x = e.getContext("2d"); x.scale(scale, scale); return [e, x]; }

  window.Story = {
    load,
    /* Một cảnh cho trang sửa, vẽ nửa cỡ. Không có timing thì hiện lúc mọi việc trong cảnh đã xong. */
    scene(project, index, fmt, timing) {
      const n = project.scenes[index].lines.length, [svg, x] = canvas(fmt, .5), d = director(project, index, fmt, timing || { starts: Array(n).fill(0), ends: Array(n).fill(0), still: true });
      let now = STILL; const draw = t => { now = t; d.draw(x, t); };
      draw(STILL); load(project.art).then(() => draw(now));
      return { svg, draw };
    },
    /* Tiếng động khớp với hình: { at, kind } kêu một lần, thêm len là tiếng nền. */
    sounds(project, timings, fmt) {
      V = VIEWS[fmt]; const out = []; let at = 0;
      project.scenes.forEach((s, i) => {
        const tm = timings[i], len = tm.frames / 30, plan = cue(project, s, tm, len), add = (t, kind) => { if (t >= 0 && t < len) out.push({ at: at + t, kind }); };
        if (s.weather === "mua" || s.weather === "giong") out.push({ at, kind: "mua", len }); else if (s.light === "dem" && OPEN.includes(s.place)) out.push({ at, kind: "de", len });
        if (s.weather === "giong") FLASHES.forEach(t => add(t + .5, "sam"));
        if (s.place === "phong_may") { out.push({ at, kind: "may", len }); for (let t = plan.alarm; t < Math.min(len, plan.alarm + 4); t += .7) add(t, "bip"); }
        plan.people.forEach(p => p.keys.forEach(k => {
          const pace = STRIDE * p.size, walk = (a, b, speed) => { if (!p.ghost) for (let t = a + pace / speed / 2; t < b; t += pace / speed) add(t, "buoc"); };
          if (k.walk) walk(k.start + k.go, k.end, 205); walk(k.start, Math.min(k.start + k.go, k.end), k.speed);
          if (k.b.do === "giat_minh") add(k.start + k.go, "giat"); if (k.b.do === "nga") add(k.start + k.go + .25, "nga"); if (p.ghost && k.b.do === "vao") add(k.start, "hien");
        }));
        at += len;
      });
      return out;
    },
    film(project, timings, fmt) {
      const [svg, x] = canvas(fmt, 1), { W, H } = VIEWS[fmt]; let at = 0;
      const parts = timings.map((tm, i) => { const d = director(project, i, fmt, tm), start = at; at += d.len; return { d, start }; });
      return { svg, duration: at, draw(T) {
        let i = parts.length - 1; while (i && T < parts[i].start) i--;
        const { d, start } = parts[i], t = T - start; d.draw(x, t);
        const dark = Math.max(i ? 1 - ease(t, 0, .25) : 0, i < parts.length - 1 ? ease(t, d.len - .25, .25) : 0); if (dark) { x.fillStyle = `rgba(0,0,0,${dark})`; x.fillRect(0, 0, W, H); }
      } };
    },
  };
})();
