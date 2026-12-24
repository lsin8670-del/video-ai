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
  const OUTDOOR = ["pho", "lang_que", "cho", "nghia_dia", "ben_do", "duong_tre"], OPEN = [...OUTDOOR, "biet_thu", "dinh_lang", "gieng"];   // nơi đi bộ được, nơi thấy trời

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
  /* ---------- các loại ma ---------- */
  const dye = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, "0")).join("");
  function flame(x, y, w, h, T, fill, width) {                         // ngọn lửa đáy ở (x, y), ngọn lay theo thời gian
    const f = i => Math.sin(T * (5 + i) + i * 2.3 + x) * w * .07;
    curve([[x, y], [x - w * .38, y - h * .06], [x - w * .52, y - h * .3], [x - w * .36 + f(1), y - h * .56], [x - w * .3 + f(2), y - h * .8], [x - w * .1, y - h * .7], [x + f(3), y - h], [x + f(3) + 2, y - h * 1.1], [x + w * .1 + f(3), y - h * .9], [x + w * .2, y - h * .66], [x + w * .36 + f(4), y - h * .78], [x + w * .4, y - h * .5], [x + w * .52, y - h * .28], [x + w * .36, y - h * .05]], true, 1.4); paint(fill, width, "#0D4A50");
  }
  const blaze = (x, y, w, h, T) => { flame(x, y, w, h, T, "#1F9C95", Math.min(6, w * .1)); flame(x, y - h * .04, w * .72, h * .74, T + 1, "#5FE0BE", 0); flame(x, y - h * .07, w * .44, h * .46, T + 2, "#D9FFE9", 0); };
  function weed(x, y, l, T, k, fill = "#3F6B3A") {                     // một dải rong nước mềm, vài lá dài rủ xuống
    const p = i => [x + Math.sin(T * 1.3 + k + i * 1.2) * i * 3, y + l * i / 4]; line([p(0), p(1), p(2), p(3), p(4)], 7, "#1D2F22", .8); line([p(0), p(1), p(2), p(3), p(4)], 4, fill, .8);
    for (let i = 1; i < 4; i++) { const e = i % 2 ? 1 : -1, [a, b] = p(i); c.beginPath(); c.moveTo(a, b - 6); c.quadraticCurveTo(a + e * 13, b, a + e * 10, b + 24); c.quadraticCurveTo(a + e * 4, b + 10, a, b - 6); paint(fill, 2); }
  }
  // body vẽ thân, gốc ở hông, ground là khoảng cách tới đất. crown vẽ phần đè lên mặt, gốc ở tâm đầu.
  const GHOSTS = {
    ma_da: { skin: "#A3C4B6", hair: "#13211F", halo: "#7FD0BC", dress: "#2C6A66",
      body(o, T, ground) {
        const up = o.pose === "nga" ? 1 - o.k : 1; c.globalAlpha = .55 * up; c.beginPath(); c.ellipse(0, ground + 2, 96, 15, 0, 0, TAU); c.fillStyle = "#6FA8A0"; c.fill(); c.globalAlpha = 1; gown(o, T);
        for (const [x, y, l, k] of [[-31, -82, 128, 1], [36, -40, 118, 3]]) weed(x, y, l, T, k);
        if (up === 1) for (let i = 0; i < 7; i++) { const q = (T * .8 + hash(i * 5)) % 1; c.globalAlpha = 1 - q * .6; oval(-48 + i * 16, mix(98, ground, q * q), 4, 7, .3); paint("#A9E2DA", 2); } c.globalAlpha = 1;
      },
      crown(T) { for (const [x, l] of [[-56, 150], [-45, 176], [-33, 128], [55, 152], [64, 120]]) line([[x * .7, -44], [x, 10], [x + Math.sin(T * 1.5 + x) * 3, l - 40]], 7, "#13211F"); weed(-46, -46, 130, T, 5, "#5B8A45"); weed(50, -42, 84, T, 6, "#5B8A45"); line([[-46, -44], [-10, -60], [30, -58], [52, -40]], 8, "#1D2F22"); line([[-46, -44], [-10, -60], [30, -58], [52, -40]], 5, "#5B8A45"); for (const [x, k] of [[-30, .2], [44, .7]]) { const q = (T * .7 + k) % 1; oval(x, 30 + q * 70, 4, 7, .3); paint("#A9E2DA", 2); } } },
    ma_troi: { bare: true, flame: true, halo: "#3FE0C4", glare: .75, high: 400, sclera: "#0B3038", pupil: "#E4FFF4",
      body(o, T) {
        for (const [i, r, high, size] of [[0, 150, -196, 46], [1, 118, -8, 36], [2, 172, -84, 32], [3, 90, 62, 28]]) { const a = T * (.5 + i * .13) + i * 2.4, x = Math.cos(a) * r, y = high + Math.sin(a * 1.7) * 26; glow(x, y - 14, 60, "#3FE0C4", .5); blaze(x, y, size, size * 1.6, T + i * 3); }
        blaze(0, -64, 176, 208, T);
      } },
    ma_xo: { thin: true, reach: 1.32, skin: "#A9A294", hair: "#2B2521", halo: "#A79C86", dress: "#453D35", deep: .82, sclera: "#191513", pupil: "#F4EACF",
      body(o, T, ground) {
        const f = i => Math.sin(T * 1.3 + i * 1.7) * 4, g = ground - 6; curve([[-17, -90], [0, -100], [17, -90], [21, -20], [25, 50], [31 + f(1), g], [17, g - 26], [7 + f(2), g - 2], [-5, g - 30], [-15 + f(3), g - 6], [-29 + f(4), g - 16], [-25, 50], [-21, -20]], true, 1.2); paint(o.shirt, 6);
        for (const [a, b] of [[-14, 14], [8, 40], [-6, 74]]) line([[a - 5, b], [a + 3, b + 9], [a + 13, b + 3]], 3, "#40382F");
      },
      crown(T) { curve([[-63, 10], [-68, -34], [-38, -68], [4, -76], [44, -64], [68, -30], [62, 8], [52, -22], [34, -34], [18, -22], [-4, -36], [-22, -20], [-44, -30]], true, 1.6); paint("#2B2521", 5); for (const [x, l] of [[-60, 74], [-50, 40], [-24, 4], [50, 34], [60, 66]]) line([[x * .9, -30], [x * 1.05, l * .4], [x * 1.1 + Math.sin(T * 1.2 + x) * 3, l]], 5, "#2B2521"); } },
    ma_lai: { bare: true, skin: "#DDCFC6", hair: "#130D11", halo: "#C8402F", high: 370, sclera: "#FFF0C4", pupil: "#C3261A", fangs: true,
      body(o, T) {
        const f = (i, a) => Math.sin(T * 2 + i * 1.3) * a; glow(0, -30, 170, "#C8402F", .5);
        curve([[-52, -190], [-88, -150], [-84, -96], [-100 + f(1, 8), -40], [-138 + f(2, 14), -8], [-134 + f(2, 14), -4], [-78 + f(3, 8), -22], [-66 + f(4, 10), 14], [-88 + f(4, 16), 58], [-84 + f(4, 16), 61], [-40 + f(5, 8), 20], [-20 + f(6, 12), 52], [-22 + f(6, 20), 104], [-18 + f(6, 20), 105], [10 + f(7, 9), 34], [36 + f(8, 10), 40], [54 + f(8, 18), 76], [58 + f(8, 18), 74], [52 + f(9, 9), 8], [78 + f(10, 8), -10], [128 + f(10, 14), 6], [130 + f(10, 14), 1], [96 + f(11, 8), -50], [84, -96], [88, -150], [52, -190]], true, 1.4); paint("#130D11", 6);
        curve([[-40, -108], [0, -92], [42, -108], [48, -84], [2, -66], [-46, -84]], true); paint(o.shirt, 5);   // khăn quàng
      } },
  };
  function gown(o, T) { const f = i => Math.sin(T * 2.2 + i * 1.4) * 9; curve([[-34, -88], [0, -98], [34, -88], [44, -20], [60, 70], [50 + f(1), 112], [22 + f(2), 88], [f(3), 116], [-24 + f(4), 90], [-54 + f(5), 110], [-58, 66], [-44, -20]], true, 1.2); paint(o.shirt, 6); }
  const KIT = { pen: () => c, paint, curve, line, oval, shape, dye, face, INK };   // cho nguoi.js
  /* o: x, y, size, face (1 phải, -1 trái), walked (quãng đường đã đi), moving 0-1, pose, k (0-1 mức vào tư thế), aim, mood, talk, lip (khẩu hình theo lời, xem Lips), icon, look, ghost, shirt, id, T, back */
  function person(o) {
    const kind = LOOKS[o.look]?.ghost && GHOSTS[o.ghost], L = kind ? { ...LOOKS.ma, ...kind } : LOOKS[o.look] || LOOKS.nam, s = o.size * L.size, m = o.moving || 0, T = o.T, id = o.id || 0, k = o.k || 0, is = p => o.pose === p ? k : 0;
    const phase = (o.walked || 0) / s / (2 * STRIDE), sit = is("ngoi") * (1 - m), joy = is("nhay") * Math.abs(Math.sin(T * 6.5)) * 46, hop = (o.hop || 0) + joy + (L.ghost ? 34 + Math.sin(T * 1.8 + id) * 9 : 0), F = o.figure && !L.ghost && window.Nguoi?.(KIT, o, T), skin = F ? F.skin : L.skin || SKIN, down = is("nga");
    const bob = Math.abs(Math.sin(phase * TAU)) * 6 * m + Math.sin(T * 2.4 + id) * 1.4 * (1 - m);
    c.save(); c.translate(o.x, o.y);
    c.globalAlpha = .28; c.fillStyle = "#000"; c.beginPath(); c.ellipse(0, 4, 74 * s, 11 * s, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.scale(s * o.face, s); if (down && L.bare) c.translate(0, 120 * down); else if (down) { c.translate(120 * down, -62 * down); c.rotate(-1.5 * down); }
    if (sit && !L.bare) { c.globalAlpha = sit; box(-40, -58, 72, 14, "#6B4A30", 5, 1); line([[-32, -44], [-34, 0]], 7); line([[24, -44], [26, 0]], 7); c.globalAlpha = 1; }
    const hip = mix(-mix(115, 107, m) - bob - hop, -72 - bob * .5, sit), up = hip - 78;
    const leg = i => {                                               // chân trụ đứng yên trên đất, chân kia nhấc lên bước tới
      const p = ((phase + i * .5) % 1 + 1) % 1, on = p < .5, x = on ? STRIDE * (.5 - p * 2) : STRIDE * ((p - .5) * 2 - .5);
      const foot = [mix(mix(i ? -17 : 17, x, m), i ? 40 : 58, sit), -(on ? 0 : Math.sin((p - .5) * TAU) * 30) * m - hop], a = [i ? -13 : 13, hip + 6], j = joint(a, foot, 56, -1);
      if (F) return F.leg(a, j, foot);
      line([a, j, j, foot], 9, INK, 1); line([foot, [foot[0] + 20, foot[1] - 1]], 11, INK, .8);
    };
    const swing = Math.sin(phase * TAU) * m, shake = Math.sin(T * 7 + id), reach = L.reach || 1;
    const arm = i => {
      if (L.bare) { if (o.icon && !i) { c.save(); c.translate(104, hip - 96 + Math.sin(T * 2.6) * 5); c.scale(o.face, 1); picture(o.icon, 0, 0, 66); c.restore(); } return; }
      const at = [(i ? -26 : 26) * (F ? F.wide : 1), up + 12], rest = [(i ? -1 : 1) * swing * 44 + (i ? -30 : 30) * (1 - m) + 6 * m, up + 102 * reach - Math.abs(swing) * 16];
      let to = null, bend = 1;
      if (!i && is("chi") && o.aim) { const dx = (o.aim[0] - o.x) / s * o.face - at[0], dy = (o.aim[1] - o.y) / s - at[1], d = Math.hypot(dx, dy) || 1; to = [at[0] + dx / d * 91, at[1] + dy / d * 91 + Math.sin(T * 6) * 3]; }
      if (!i && is("vay")) to = [64 + shake * 10, up - 62];
      if (!i && is("nghi")) { to = [30, up - 26]; bend = -1; }
      if (is("om_dau")) { to = [i ? -56 : 60, up - 62]; bend = i ? -1 : 1; }
      if (is("nhay")) { to = [i ? -62 : 62, up - 66 + shake * 6]; bend = i ? -1 : 1; }
      if (sit && !to) to = [i ? 14 : 44, up + 66];
      if (o.icon && !i && !to) to = [56, up + 56];
      const x = to ? (sit || o.icon) && !k ? 1 : k || 1 : 0, hand = to ? [mix(rest[0], to[0], x), mix(rest[1], to[1], x)] : rest, j = joint(at, hand, 47 * reach, x > .5 ? bend : 1);
      if (F) F.arm(at, j, hand); else line([at, j, j, hand], 9, INK, 1);
      if (o.icon && !i && !is("om_dau") && !is("nghi")) { c.save(); c.translate(hand[0] + 6, hand[1] - 14); c.scale(o.face, 1); picture(o.icon, 0, 0, 66); c.restore(); }
      oval(hand[0], hand[1], F ? F.fist : 8, F ? F.fist : 8, .5); paint(skin, 4);
    };
    if (!L.ghost) leg(1); if (!o.back) arm(1); if (!L.ghost) leg(0); F?.drape(hip);
    c.save(); c.translate(0, hip); c.rotate(m * .05 + (L.old ? .05 : 0));
    if (L.ghost) { const worn = L.dress ? { ...o, shirt: dye(o.shirt, L.dress, L.deep || .6) } : o; L.body ? L.body(worn, T, -hip) : gown(worn, T); }
    else if (F) F.body();
    else curve([[-34, 8], [-42, -30], [-32, -88], [0, -98], [32, -88], [42, -30], [34, 8], [0, 14]], true, 1.2); if (!L.ghost && !F) paint(o.shirt, 7);
    c.restore();
    if (o.back) arm(1);
    // Đầu to, hơi trễ nhịp so với thân.
    const sad = o.mood === "buon" ? 1 : 0;
    c.save(); c.translate(4 * m + (L.old ? 6 : 0), hip - 150 + Math.sin(phase * TAU * 2 - .8) * 3 * m + sad * 5); c.rotate(Math.sin(T * 1.7 + id) * .02 + is("nghi") * .08 + sad * .07); if (L.thin) c.scale(.8, 1.12);
    if (F) F.head(); else {
    if (!L.bare && !L.thin && (L.long || L.tails)) { curve([[-60, -20], [-66, 40], [-56, L.tails ? 30 : 74], [0, 60], [56, L.tails ? 30 : 74], [66, 40], [60, -20], [0, -50]], true); paint(L.hair, 6); }
    if (L.tails) for (const e of [-1, 1]) { oval(e * 74, 14, 15, 27, 1); paint(L.hair, 5); }
    if (L.bun) { oval(-10, -72, 24, 20, 1); paint(L.hair, 6); }
    if (!L.flame) { oval(0, 0, 60, 56, 1.2); paint(o.back ? L.hair : skin, 7); }
    if (!o.back) {
      if (L.bald) { for (const e of [-1, 1]) { oval(e * 57, -6, 11, 22, 1); paint(L.hair, 4); } }
      else if (!L.flame && !L.thin) { curve([[-62, 4], [-64, -34], [-36, -66], [6, -70], [44, -60], [64, -28], [61, 0], [44, -20], [22, -26], [4, -18], [-16, -27], [-40, -18]], true, 1.4); paint(L.hair, 5); }
      face(o, L, T, id);
      if (kind) L.crown?.(T); else if (L.ghost) { curve([[-60, -10], [-58, 62], [-34, 92], [-16, 40], [-10, -18], [-24, -46]], true, 1.4); paint(L.hair, 5); }
    } }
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
      else { oval(x, 6, 13 * wide, 15 * wide, .6); paint(L.sclera || "#FFF", 4); c.beginPath(); c.arc(x + 3 + (o.gaze || 0) * 4, 7 + (o.mood === "buon" ? 5 : o.gaze ? -3 : 0), 6, 0, TAU); c.fillStyle = L.pupil || INK; c.fill(); }
      line([[x - e * 11, -14 + f[2] + f[0]], [x + e * 11, -14 + f[2] + f[1]]], 5, L.brow || (L.old ? L.hair : INK), .6);
      if (L.old) { oval(x, 6, 18, 19, .5); paint(null, 3); }
    }
    if (o.look === "ong") { curve([[-6, 26], [12, 20], [32, 26], [12, 30]], true, .6); paint(L.hair, 3); }
    const y = o.look === "ong" ? 37 : 33, talk = o.talk || 0;
    if (o.lip) { c.save(); c.translate(13, y); Lips.paint(c, Lips.shape(o.lip, 13, 21, -f[3] * .3), { ink: INK, line: 4, shut: 5, hole: "#5B1E1A", teeth: "#FFF8E6", tongue: "#C4574D" }); c.restore(); }
    else if (talk > .08) { oval(13, y, 11, 3 + talk * 11, .5); paint("#5B1E1A", 4); }
    else if (o.mood === "bat_ngo" && o.lip === undefined) { oval(14, y + 1, 7, 10, .5); paint("#5B1E1A", 4); }
    else line([[1, y], [13, y + f[3]], [25, y]], 5, INK, .6);
    if (L.fangs) for (const e of [-1, 1]) shape([[13 + e * 6, y - 1], [13 + e * 13, y - 1], [13 + e * 10, y + 13]], "#FFF8E6", 2.5, .4);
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
  function roof(x0, x1, top, eave, inset, up, fill, rib) {              // mái ngói, bốn góc đao cong lên
    const j = (x, y) => [x + jit(2), y + jit(2)], n = Math.round((x1 - x0) / 74);
    c.beginPath(); c.moveTo(...j(x0 + inset, top)); c.quadraticCurveTo(...j(x0 + inset * .8, eave - up * .5), ...j(x0, eave - up)); c.quadraticCurveTo(...j(x0 + inset * .3, eave + 6), ...j(x0 + inset, eave)); c.lineTo(...j(x1 - inset, eave)); c.quadraticCurveTo(...j(x1 - inset * .3, eave + 6), ...j(x1, eave - up)); c.quadraticCurveTo(...j(x1 - inset * .8, eave - up * .5), ...j(x1 - inset, top)); c.closePath(); paint(fill, 7);
    for (let i = 1; i < n; i++) { const u = i / n; line([[mix(x0 + inset, x1 - inset, u), top + 6], [mix(x0 + inset * .72, x1 - inset * .72, u), eave - 8]], 4, rib); }
  }
  function leaves(x, y, n, rx, ry, key, fill, width = 2.5) {                          // một chùm lá nhọn, vẽ chung một nét cho nhanh
    c.beginPath();
    for (let i = 0; i < n; i++) { const h = k => hash(key * 31 + i * 7 + k), px = x + (h(1) - .5) * 2 * rx, py = y + (h(2) - .5) * 2 * ry, a = Math.PI * (.12 + .76 * h(3)) + Math.sin(now * 1.1 + key + i) * .05, l = 42 + h(4) * 34, dx = Math.cos(a) * l, dy = Math.sin(a) * l; c.moveTo(px, py); c.quadraticCurveTo(px + dx * .5 - dy * .17, py + dy * .5 + dx * .17, px + dx, py + dy); c.quadraticCurveTo(px + dx * .5 + dy * .17, py + dy * .5 - dx * .17, px, py); }
    paint(fill, width);
  }
  function mist(y, a, speed) { for (let i = 0; i < 4; i++) { const x = ((hash(i * 9) * 1.6 + now * .012 * speed + 9) % 1.6 - .3) * V.W; c.save(); c.translate(x, y + hash(i) * 30); c.scale(1, .13); glow(0, 0, 420, "#DCE4E6", a); c.restore(); } }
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
    dinh_lang({ light }) {
      const F = V.floor, W = V.W, g = (a, b) => light === "dem" ? b : a, wide = W > 1200, w = wide ? 1180 : 900, x = W / 2 - w / 2, eave = F - 184, top = eave - 200, wood = g("#7A3B28", "#33201F"); sky(light);
      for (let i = 0; i * 150 < W + 200; i++) { oval(i * 150 - 30, F - 110 - hash(i * 3) * 50, 125, 130 + hash(i) * 60, 3); paint(g("#6F8556", "#232F2A"), 5); }
      c.fillStyle = g("#B98F6E", "#3B3130"); c.fillRect(-60, F - 10, W + 120, V.H); line([[-40, F - 10], [W / 2, F - 8], [W + 40, F - 10]], 6);
      for (const y of [F + 48, F + 104, F + 178, F + 280, F + 420, F + 610]) if (y < V.H) line([[-40, y], [W / 2, y], [W + 40, y]], 3, g("#99714F", "#2A2222"));   // gạch sân đình
      for (let i = -9; i < 10; i++) line([[W / 2 + i * 118, F + 30], [W / 2 + i * 270, V.H + 30]], 3, g("#99714F", "#2A2222"));
      box(x + w * .1, eave - 10, w * .8, F - eave, g("#A65A3C", "#40292A"));
      const bay = w * .8 / 5; for (let i = 0; i < 5; i++) {              // năm gian, gian giữa mở cửa
        const a = x + w * .1 + i * bay; if (i === 2) { box(a + 24, eave + 20, bay - 48, F - eave - 30, g("#3A211A", "#7A4A25"), 5); if (light !== "ngay") lights.push([a + bay / 2, F - 80, 210, "#FFC66B", .5]); }
        else for (let k = 0; k < 4; k++) box(a + 26 + k * (bay - 50) / 4, eave + 22, (bay - 50) / 4, F - eave - 34, wood, 4, 1.2);
      }
      for (let i = 0; i < 6; i++) { const a = x + w * .1 + i * bay; box(a - 13, eave - 6, 26, F - eave, g("#8C4630", "#2B1C1C"), 5); box(a - 21, F - 22, 42, 20, g("#CFC3A6", "#5B5553"), 4); }
      box(x + w * .05, F - 6, w * .9, 24, g("#CFC3A6", "#5B5553"), 5); box(W / 2 - 130, F + 16, 260, 22, g("#D9CEB2", "#68615E"), 5);
      roof(x - 34, x + w + 34, top, eave, w * .2, 78, g("#8B4A34", "#2C2428"), g("#6E3627", "#1E191D"));
      const gold = g("#E0B45C", "#8C7347"), l = x + w * .2 - 34, r = x + w * .8 + 34; box(l, top - 22, r - l, 26, g("#B9805A", "#443A3D"), 5);
      oval(W / 2, top - 58, 30, 30, 1); paint(gold, 5); for (const e of [-1, 1]) { line([[W / 2 + e * 60, top - 30], [W / 2 + e * 105, top - 74], [W / 2 + e * 150, top - 34], [W / 2 + e * 205, top - 62], [W / 2 + e * 250, top - 24]], 17); line([[W / 2 + e * 60, top - 30], [W / 2 + e * 105, top - 74], [W / 2 + e * 150, top - 34], [W / 2 + e * 205, top - 62], [W / 2 + e * 250, top - 24]], 8, gold); }
      for (const e of [-1, 1]) {                                       // trụ biểu và đèn lồng
        const p = W / 2 + e * (wide ? 770 : 468); box(p - 34, F + 14, 68, 26, g("#CFC3A6", "#5B5553"), 5); box(p - 24, F - 270, 48, 286, g("#E3D8BC", "#736B68")); box(p - 34, F - 286, 68, 20, g("#CFC3A6", "#5B5553"), 5); curve([[p - 26, F - 288], [p - 30, F - 326], [p, F - 366], [p + 30, F - 326], [p + 26, F - 288]], true); paint(g("#D9CEB2", "#68615E"), 5);
        const q = W / 2 + e * bay; line([[q, eave - 4], [q, eave + 20]], 4); oval(q, eave + 48, 25, 29, 1); paint(g("#C2452F", "#C8472F"), 5); if (light !== "ngay") lights.push([q, eave + 48, 150, "#FF9A5A", .55]);
      }
    },
    gieng({ light }) {
      const F = V.floor, W = V.W, g = (a, b) => light === "dem" ? b : a, wide = W > 1200, z = wide ? 1 : .92, tx = W * (wide ? .76 : .78); sky(light);
      for (let i = 0; i * 130 < W + 200; i++) { oval(i * 130 - 40, F - 60 - hash(i * 5) * 40, 110, 80 + hash(i) * 50, 3); paint(g("#8CA06A", "#2B3630"), 4); }
      c.fillStyle = g("#A9935F", "#3B362B"); c.fillRect(-60, F - 14, W + 120, V.H); line([[-40, F - 14], [W * .5, F - 10], [W + 40, F - 14]], 6);
      const leaf = g("#55703F", "#22302A"), low = g("#466036", "#1A2622"), bark = g("#7D644A", "#3A302D"), at = (dx, dy) => [tx + dx * z, F + dy * z];
      for (const [dx, dy, rx, ry] of [[-330, -430, 190, 120], [250, -440, 230, 130], [-40, -520, 330, 150]]) { oval(...at(dx, dy), rx * z, ry * z, 4); paint(low); }
      curve([at(-190, 40), at(-104, -30), at(-86, -190), at(-170, -360), at(-96, -400), at(-26, -290), at(24, -400), at(100, -390), at(84, -200), at(112, -40), at(210, 44), at(84, 16), at(20, 44), at(-70, 16)], true, 3); paint(bark, 7);
      for (const [a, b] of [[-54, -20], [-20, 6], [22, 30], [56, 62]]) line([at(a - 10, 14), at(a, -120), at(b, -300)], 4, g("#57432F", "#241D1C"));
      for (let i = 0; i < 11; i++) { const dx = -430 + i * 78, l = 120 + hash(i * 7) * 190; if (Math.abs(dx) > 90) line([at(dx, -400), at(dx + Math.sin(now * .9 + i) * 5, -400 + l * .6), at(dx + Math.sin(now * .9 + i) * 11, -400 + l)], 5, bark); }   // rễ phụ
      for (const [dx, dy, rx, ry] of [[-400, -400, 130, 76], [-210, -430, 170, 96], [30, -440, 190, 92], [240, -400, 170, 88], [-110, -540, 210, 96], [150, -550, 200, 96]]) { oval(...at(dx, dy), rx * z, ry * z, 4); paint(leaf, 5); }
      for (let i = 0; i < 16; i++) { const [px, py] = at(-440 + hash(i * 3) * 780, -590 + hash(i * 9) * 230); line([[px - 26, py], [px, py - 12], [px + 26, py]], 4, low); }
      const wx = W * (wide ? .405 : .43), r = 122, rim = F - 62, stone = g("#B7AE9A", "#625E5E"), post = g("#6B4A33", "#2F2422"), swing = Math.sin(now * 1.1) * 4;
      for (const e of [-1, 1]) box(wx + e * 104 - 9, F - 262, 18, 230, post, 5);
      c.beginPath(); c.moveTo(wx - r, rim); c.quadraticCurveTo(wx - r - 6, F, wx - r + 4, F + 44); c.quadraticCurveTo(wx, F + 84, wx + r - 4, F + 44); c.quadraticCurveTo(wx + r + 6, F, wx + r, rim); c.closePath(); paint(stone, 7);
      for (const [k, y] of [[0, F - 12], [1, F + 26]]) { line([[wx - r + 2, y - 6], [wx, y + 24], [wx + r - 2, y - 6]], 4, g("#8C8370", "#454143")); for (let i = -2; i < 3; i++) line([[wx + (i + k * .5) * 50, y + 14 - Math.abs(i) * 5], [wx + (i + k * .5) * 50, y - 16 - Math.abs(i) * 5]], 4, g("#8C8370", "#454143")); }
      oval(wx, rim, r + 6, 32, 1.4); paint(g("#CFC6B0", "#7A7573"), 6); oval(wx, rim + 2, r - 20, 20, 1); paint("#14171C", 5); if (light === "dem") { oval(wx + 24, rim + 7, 26, 6, .8); paint("#8FA0B0", 0); }
      for (const [dx, y] of [[-r + 6, F + 40], [r - 30, F + 44], [-20, F + 66]]) { oval(wx + dx, y, 34, 9, 1); paint(g("#7C9A4E", "#38482F"), 0); }                  // rêu
      box(wx - 128, F - 276, 256, 18, post, 5); oval(wx, F - 250, 17, 17, .8); paint(g("#8A6242", "#40302B"), 5); line([[wx, F - 246], [wx + swing, F - 150]], 4, g("#D8C9A2", "#8A7F6B")); shape([[wx + swing - 26, F - 152], [wx + swing + 26, F - 152], [wx + swing + 19, F - 104], [wx + swing - 19, F - 104]], g("#9A6B42", "#4A3730"), 5);
      for (let i = 0; i < 13; i++) { const px = hash(i * 13) * W, py = F + 40 + hash(i * 17) * (V.H - F - 60); oval(px, py, 13, 5, .8); paint(i % 2 ? g("#C98F3C", "#4E4028") : g("#7C8F45", "#2F3A29"), 0); }
    },
    nghia_dia({ cam, light }) {
      const F = V.floor, W = V.W, g = (a, b) => light === "dem" ? b : a, stone = g("#C6C0AE", "#6C6B72"), edge = g("#A19A86", "#4D4C54"); sky(light);
      repeat(cam * .12, 700, (x, i) => { curve([[x - 420, F - 60], [x - 140, F - 190 - hash(i) * 70], [x + 160, F - 230 - hash(i * 3) * 70], [x + 460, F - 60]], true, 3); paint(g("#8FA08A", "#272F36"), 4); });
      c.fillStyle = g("#B9AE55", "#39422F"); c.fillRect(-60, F - 100, W + 120, V.H); line([[-40, F - 100], [W / 2, F - 102], [W + 40, F - 100]], 4);
      repeat(cam * .3, 120, (x, i) => { for (const [y, tone] of [[F - 84, g("#93A047", "#46573A")], [F - 58, g("#7F9440", "#53663F")]]) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = x + k * 20 + hash(i * 6 + k) * 8, s = Math.sin(now * 1.2 + (x + cam) / 160 + k * .2) * 4; c.moveTo(a, y + 14); c.quadraticCurveTo(a + 2, y - 10, a + 8 + s, y - 20); c.moveTo(a, y + 14); c.quadraticCurveTo(a - 2, y - 6, a - 7 + s, y - 14); } paint(null, 4, tone); } });   // lúa
      repeat(cam * .4, 1500, x => { x += W * .775; for (const l of [[[0, -40], [-8, -190], [10, -330]], [[0, -190], [-60, -250], [-120, -330]], [[4, -230], [60, -290], [96, -380]], [[-60, -250], [-120, -260], [-160, -300]], [[60, -290], [110, -300], [150, -340]], [[10, -330], [0, -380], [-20, -430]]]) line(l.map(([a, b]) => [x + a, F + b]), l[0][1] === -40 ? 19 : 8, g("#5E4C3C", "#17161C")); });
      const tomb = (x, y, z, kind) => {
        const at = (a, b) => [x + a * z, y + b * z], lines = 5 * Math.max(z, .7);
        const slab = (a, h, w, fill) => shape([at(a - w, 0), at(a - w, -h * .72), at(a - w * .62, -h * .95), at(a, -h), at(a + w * .62, -h * .95), at(a + w, -h * .72), at(a + w, 0)], fill, lines);
        if (kind === 1) { curve([at(-130, 6), at(-106, -50), at(-30, -92), at(56, -84), at(118, -34), at(134, 8)], true, 2); paint(g("#8E8450", "#343B2C"), lines); for (let k = -3; k < 4; k++) line([at(k * 32, -58 + Math.abs(k) * 12), at(k * 32 + 7, -86 + Math.abs(k) * 12)], 4 * z, g("#6F8446", "#55643F")); slab(-128, 96, 27, stone); oval(...at(-128, -66), 11 * z, 14 * z, .8); paint(edge, 3); }
        else { slab(-86, kind ? 156 : 138, 42, stone); if (kind) roof(x - 150 * z, x - 22 * z, y - 196 * z, y - 142 * z, 30 * z, 18 * z, g("#9A5A44", "#3B2E33"), edge); oval(...at(-86, -98), 17 * z, 21 * z, .8); paint(edge, 3); box(x - 60 * z, y - 50 * z, 204 * z, 50 * z, g("#D3CDBB", "#7A7980"), lines); box(x - 72 * z, y - 62 * z, 228 * z, 16 * z, stone, lines); }
        const h = kind === 1 ? 62 : 84, top = kind === 1 ? 6 : -62, bx = kind === 1 ? 62 : 30; box(x + (bx - 16) * z, y + (top - 18) * z, 32 * z, 20 * z, g("#8A5A44", "#44333A"), 3, 1);   // bát hương
        for (const d of [-7, 0, 7]) { line([at(bx + d, top - 18), at(bx + d * 1.5, top - h + 16)], 2.5, g("#A9503F", "#7A3F3A"), .5); c.beginPath(); c.arc(...at(bx + d * 1.5, top - h + 14), 3.4 * z, 0, TAU); c.fillStyle = "#FF7A3C"; c.fill(); }
        if (light === "dem") lights.push([x + bx * z, y + (top - h + 14) * z, 60 * z, "#FF8A4A", .5]);
      };
      repeat(cam * .5, 330, (x, i) => tomb(x + 60, F - 44, .55, (i % 3 + 3) % 3));
      c.fillStyle = g("#97924E", "#30372A"); c.fillRect(-60, F - 34, W + 120, V.H); line([[-40, F - 34], [W / 2, F - 30], [W + 40, F - 34]], 4, g("#7C7A3C", "#262C22"));
      mist(F - 64, .2, .3);
      repeat(cam * .85, 480, (x, i) => tomb(x + 210, F + 34, 1.08, (i * 2 % 3 + 3) % 3));
      c.fillStyle = g("#A98F5F", "#3C342B"); c.fillRect(-60, F + 60, W + 120, V.H); line([[-40, F + 60], [W / 2, F + 64], [W + 40, F + 60]], 6);
      repeat(cam, 200, (x, i) => { for (const d of [-14, -4, 6, 16]) line([[x + d, F + 66], [x + d * 2.1, F + 38 - hash(i + d) * 14]], 5, g("#6F8446", "#475637")); line([[x + 70, V.feet + 38 + hash(i) * 30], [x + 112, V.feet + 40 + hash(i) * 30]], 6, g("#87704A", "#2A2420")); });
      mist(F + 30, .2, -.45);
    },
    ben_do({ cam, light }) {
      const F = V.floor, W = V.W, g = (a, b) => light === "dem" ? b : a, far = F - 172, bank = F + 66, deep = g("#5F8C8A", "#1D2C38"), shine = g("#B9D3C4", "#54708A"); sky(light, far + 30);
      repeat(cam * .15, 260, (x, i) => { oval(x, far - 16, 180, 46 + hash(i) * 56, 3); paint(g("#7C9270", "#222D30"), 4); if (i % 3 === 0) { line([[x + 90, far], [x + 98, far - 120], [x + 112, far - 190]], 9, g("#5E4C3C", "#171B20")); for (const e of [-70, -34, 34, 70]) line([[x + 112, far - 190], [x + 112 + e * .7, far - 214], [x + 112 + e * 1.3, far - 176]], 8, g("#4F6B40", "#1C2A27")); } });   // cau, dừa bờ bên kia
      const w = c.createLinearGradient(0, far, 0, bank); w.addColorStop(0, light === "chieu" ? "#D09A6A" : g("#A9C4B8", "#33465A")); w.addColorStop(1, deep); c.fillStyle = w; c.fillRect(-60, far + 6, W + 120, V.H); line([[-40, far + 6], [W / 2, far + 4], [W + 40, far + 6]], 5);
      if (!rain && light !== "ngay") for (let i = 0; i < 9; i++) { const y = far + 24 + i * 23, a = 20 + i * 7 + Math.sin(now * 2 + i * 1.7) * 14; line([[W * .84 - a, y], [W * .84 + a, y]], 6, light === "dem" ? "#D9CFA6" : "#FFD9A0"); }
      repeat(cam * .5, 190, (x, i) => { for (let k = 0; k < 3; k++) { const y = far + 38 + k * 66 + hash(i * 5 + k) * 34, a = x + hash(i + k * 7) * 150 + Math.sin(now * .8 + i + k) * 14; line([[a, y], [a + 24 + k * 8, y - 5], [a + 52 + k * 16, y]], 4 + k * .6, shine); } });
      if (rain) for (let i = 0; i < 18; i++) { const q = (now * .9 + hash(i * 3)) % 1; c.globalAlpha = .7 * (1 - q); c.beginPath(); c.ellipse(hash(i * 7 + Math.floor(now * .9 + hash(i * 3))) * W, far + 40 + hash(i * 11) * 170, 8 + q * 40, 2 + q * 10, 0, 0, TAU); paint(null, 3, shine); c.globalAlpha = 1; }
      repeat(cam * .8, 1350, x => {
        x += W > 1200 ? 760 : 470; const hull = g("#7A5638", "#392B28"), mat = g("#C7A266", "#5B4A36"), pier = x + 300;
        for (const [a, h] of [[-26, 130], [40, 150], [112, 134], [176, 150]]) box(pier + a, F + 56 - h, 15, h + 20, g("#6B4A33", "#2B211F"), 5);        // cầu ván ra thuyền
        shape([[pier - 44, F - 22], [pier + 210, F - 22], [pier + 252, bank + 26], [pier - 78, bank + 26]], g("#A67E55", "#4C3B32"), 6); for (const k of [.22, .46, .72]) line([[pier - 44 - 34 * k, F - 22 + (bank + 48 - F) * k], [pier + 210 + 42 * k, F - 22 + (bank + 48 - F) * k]], 4, g("#7A5638", "#2B211F"));
        c.save(); c.translate(x, F + 6 + Math.sin(now * 1.3) * 5); c.rotate(Math.sin(now * 1.1) * .012);
        curve([[-96, -18], [-92, -84], [-30, -122], [44, -122], [104, -84], [108, -18]], true, 2); paint(mat); for (const a of [-50, 6, 62]) line([[a - 8, -20], [a - 6, -78], [a, -114]], 4, g("#8F7040", "#3B3026")); curve([[60, -20], [58, -80], [84, -98], [106, -74], [108, -20]], true, 1.4); paint("#1D1614", 4);   // mui thuyền
        c.beginPath(); c.moveTo(-270, -72); c.quadraticCurveTo(-170, 40, 0, 40); c.quadraticCurveTo(170, 40, 282, -78); c.quadraticCurveTo(160, -14, 0, -14); c.quadraticCurveTo(-150, -14, -270, -72); c.closePath(); paint(hull, 7); line([[-214, -22], [0, 14], [222, -28]], 4, g("#55391F", "#1E1616"));
        line([[-226, 30], [-196, -110], [-168, -252]], 9, g("#C7A266", "#6B5A40")); line([[250, -60], [250, -142]], 6); box(236, -142, 28, 36, light === "ngay" ? "#D8CDB0" : "#FFD27A", 4, 1); c.restore(); if (light !== "ngay") lights.push([x + 250, F - 118, 190, "#FFC66B", .6]);
      });
      const soil = g("#A98A5C", "#3D332A"); c.beginPath(); c.moveTo(-60, V.H + 60); for (let px = -60; px <= W + 90; px += 60) c.lineTo(px, bank + Math.sin((px + cam) / 130) * 8 + Math.sin((px + cam) / 47) * 4); c.lineTo(W + 90, V.H + 60); c.closePath(); paint(soil, 7);
      repeat(cam, 290, (x, i) => { for (const d of [-20, -8, 4, 16]) line([[x + d, bank + 14], [x + d * 1.9, bank - 34 - hash(i + d) * 22]], 5, g("#6F8446", "#3F5038")); oval(x + 150, V.feet + 46 + hash(i) * 26, 24, 8, 1.2); paint(g("#8C734C", "#2C2520"), 0); });
    },
    nha_co({ light }) {
      const F = V.floor, W = V.W, wide = W > 1200, cx = W / 2, w = wide ? 620 : 560, gold = "#D9A94A", lac = "#7E2219", wood = "#5B3423", dark = "#3B2218", beamY = F - 586; wall("#7A5234", "#633F28", "#93503A", 92);
      for (const y of [F + 50, F + 112, F + 196, F + 310, F + 460, F + 640]) if (y < V.H) line([[-40, y], [W / 2, y], [W + 40, y]], 3, "#6F3727"); for (let i = -8; i < 9; i++) line([[cx + i * 125, F + 8], [cx + i * 260, V.H + 30]], 3, "#6F3727");
      c.fillStyle = "#2E1B13"; c.fillRect(-60, -60, W + 120, beamY + 60); for (let i = -7; i < 8; i++) line([[cx + i * 90, beamY], [cx + i * 190, beamY - 560]], 12, "#4A2C1D"); box(-40, beamY - 6, W + 80, 38, wood);   // mái và xà ngang
      if (wide) for (const p of [W * .055, W * .855]) windowPane(p, F - 440, 174, 236, light); else for (const p of [-70, W - 112]) windowPane(p, F - 440, 182, 236, light);
      for (const e of [-1, 1]) { const p = cx + e * (wide ? 490 : 398); box(p - 22, beamY + 30, 44, F - beamY - 34, wood, 6); box(p - 32, F - 12, 64, 26, "#A79C86", 5); }
      if (wide) { for (const p of [66, W - 396]) { box(p, F - 232, 330, 16, dark, 5); for (let k = 0; k < 6; k++) box(p + 12 + k * 60, F - 218, 12, 116, dark, 3, 1); box(p, F - 104, 330, 24, wood); for (const q of [p + 10, p + 298]) box(q, F - 82, 22, 100, dark, 5); } }   // tràng kỷ
      const motif = (x, y, r) => shape([[x, y - r], [x + r * .72, y], [x, y + r], [x - r * .72, y]], gold, 3, 1), plank = (x, y, a, b) => { box(x, y, a, b, lac, 6); box(x + 9, y + 9, a - 18, b - 18, null, 0); paint(null, 3.5, gold); };
      plank(cx - 210, F - 536, 420, 78); for (const k of [-1.5, -.5, .5, 1.5]) motif(cx + k * 88, F - 497, 21);                                           // hoành phi
      for (const e of [-1, 1]) { const p = cx + e * (w / 2 + 34) - 27; plank(p, F - 512, 54, 336); for (let k = 0; k < 5; k++) motif(p + 27, F - 466 + k * 61, 15); }   // câu đối
      box(cx - w * .37, F - 318, w * .74, 26, wood); box(cx - w * .35, F - 292, w * .7, 100, lac); for (const k of [-1, 0, 1]) { oval(cx + k * w * .22, F - 242, 48, 24, 1); paint(null, 4, gold); }
      for (const e of [-1, 1]) { box(cx + e * 122 - 42, F - 432, 84, 112, dark, 6); box(cx + e * 122 - 31, F - 421, 62, 90, "#CFC0A0", 3, 1); c.save(); c.beginPath(); c.rect(cx + e * 122 - 31, F - 421, 62, 90); c.clip(); oval(cx + e * 122, F - 334, 30, 28, .8); paint("#5C5148", 3); oval(cx + e * 122, F - 384, 16, 19, .6); paint("#E3D3B4", 3); curve([[cx + e * 122 - 16, F - 386], [cx + e * 122, F - 412], [cx + e * 122 + 16, F - 386], [cx + e * 122, F - 396]], true, .6); paint(e > 0 ? "#8F877B" : "#4A443E", 2); c.restore(); }   // di ảnh ông bà
      for (const d of [-13, 0, 13]) { line([[cx + d * .5, F - 352], [cx + d, F - 402]], 3.5, "#A9402F", .6); c.beginPath(); c.arc(cx + d, F - 404, 3.6, 0, TAU); c.fillStyle = "#FF8A4A"; c.fill(); }
      for (const d of [-13, 13]) { const p = i => cx + d + Math.sin(now * .9 + i * 1.1 + d) * (3 + i * 4); c.globalAlpha = .32; line([[cx + d, F - 410], [p(1), F - 436], [p(2), F - 462], [p(3), F - 494]], 5, "#EDE6D6", .6); c.globalAlpha = 1; }
      curve([[cx - 40, F - 358], [cx - 34, F - 322], [cx + 34, F - 322], [cx + 40, F - 358]], true, .8); paint("#E9E6DA", 5); line([[cx - 30, F - 341], [cx, F - 337], [cx + 30, F - 341]], 4, "#3F6A94", .8);   // bát hương sứ
      box(cx - w / 2, F - 194, w, 28, wood, 7); box(cx - w / 2 + 26, F - 166, w - 52, 60, lac); for (let k = 0; k < 6; k++) motif(cx + (k - 2.5) * (w - 90) / 6, F - 136, 17); for (const e of [-1, 1]) curve([[cx + e * (w / 2 - 14), F - 166], [cx + e * (w / 2 + 2), F - 90], [cx + e * (w / 2 - 34), F + 14], [cx + e * (w / 2 - 64), F + 14], [cx + e * (w / 2 - 34), F - 90], [cx + e * (w / 2 - 50), F - 166]], true, 1.4), paint(wood);
      for (const e of [-1, 1]) { const p = cx + e * (w / 2 - 44), f = Math.sin(now * 9 + e) * 2; box(p - 9, F - 250, 18, 56, "#C2452F", 4, 1); curve([[p - 8, F - 254], [p - 5, F - 270], [p + f, F - 288], [p + 6, F - 268], [p + 7, F - 254]], true, .5); paint("#FFD35A", 3); lights.push([p, F - 268, light === "ngay" ? 90 : 230, "#FFC36B", light === "ngay" ? .35 : .55]); }
      const fx = cx - w * .27; for (const [a, b, r, col] of [[-24, -224, 18, "#D98A2F"], [22, -224, 18, "#C8553D"], [0, -230, 20, "#8FA24A"], [-10, -252, 16, "#E0B23F"], [14, -252, 15, "#D98A2F"]]) { oval(fx + a, F + b, r, r, .8); paint(col, 4); } shape([[fx - 50, F - 212], [fx + 50, F - 212], [fx + 28, F - 194], [fx - 28, F - 194]], "#E9E6DA", 4, 1);   // mâm quả
      const vx = cx + w * .27; for (const [a, b] of [[-26, -282], [2, -298], [28, -278]]) { line([[vx, F - 236], [vx + a * .7, F + b + 14]], 4, "#5E7B4C", .8); oval(vx + a, F + b, 14, 12, 1); paint("#E3A0A0", 4); } curve([[vx - 13, F - 242], [vx - 24, F - 214], [vx - 14, F - 194], [vx + 14, F - 194], [vx + 24, F - 214], [vx + 13, F - 242]], true, .8); paint("#5F8391", 4);
    },
    duong_tre({ cam, light }) {
      const F = V.floor, W = V.W, g = (a, b) => light === "dem" ? b : a; sky(light);
      const haze = c.createLinearGradient(0, F * .3, 0, F); haze.addColorStop(0, g("rgba(196,206,150,0)", "rgba(36,52,50,0)")); haze.addColorStop(1, g("rgba(196,206,150,.75)", "rgba(36,52,50,.8)")); c.fillStyle = haze; c.fillRect(-60, F * .3, W + 120, F * .7);
      repeat(cam * .3, 92, (x, i) => { const h = hash(i * 3), a = (hash(i) - .5) * 70; curve([[x, F], [x + a * .3, F * .5], [x + a, -40]], false, 2); paint(null, 10 + h * 8, g(h > .5 ? "#93AA62" : "#A7B873", h > .5 ? "#2B4038" : "#23342F")); });
      if (light === "dem" && !rain) for (const a of [.86, .62, .38]) beam([[W * a, -40], [W * a + 70, -40], [W * a - 200, F + 60], [W * a - 380, F + 60]], .05);
      c.fillStyle = g("#C2A877", "#40382E"); c.fillRect(-60, F - 4, W + 120, V.H); line([[-40, F - 4], [W / 2, F - 8], [W + 40, F - 4]], 5);
      repeat(cam * .72, 300, (x, i) => {                               // từng bụi tre, ngọn cong ra lối đi
        for (let k = 0; k < 4; k++) { const q = hash(i * 9 + k), px = x + 60 + k * 42 + q * 14, lean = (k - 1.5) * 58 + (q - .5) * 60, h = F * (.92 + q * .25), wide = 17 + q * 8, fill = g(["#6E9145", "#83A24E", "#5C7F3E"][k % 3], ["#3C5A41", "#48694A", "#314B39"][k % 3]);
          const at = u => [px + lean * u * u, F + 14 - h * u]; curve([at(0), at(.25), at(.5), at(.75), at(1)], false, 1.6); paint(null, wide + 9); paint(null, wide, fill);
          c.beginPath(); for (let u = .06 + q * .05; u < 1; u += .098) { const [a, b] = at(u); c.moveTo(a - wide * .62, b); c.lineTo(a + wide * .62, b); } paint(null, 5, g("#3E5A2A", "#1B2A22")); }
        curve([[x + 10, F + 30], [x + 40, F - 14], [x + 130, F - 34], [x + 220, F - 12], [x + 252, F + 30]], true, 3); paint(g("#8B7A4A", "#2E2F26"), 5); leaves(x + 130, F - 24, 9, 130, 34, i, g("#5F7F3C", "#2E4636"));
        leaves(x + 130, F * .3, 12, 190, F * .22, i + 50, g("#7E9F4B", "#3A5A40"));
      });
      repeat(cam * .85, 210, (x, i) => { leaves(x, 0, 18, 170, F * .13, i + 90, g("#46642F", "#1B2D25"), 0); });
      for (const [y, a] of [[V.feet + 22, 7], [V.feet - 74, 5]]) line([[-40, y], [W * .3, y + 6], [W * .7, y - 4], [W + 40, y + 4]], a, g("#A48A5C", "#2F2923"));   // vết bánh xe
      repeat(cam, 230, (x, i) => leaves(x + 60, F + 90 + hash(i) * (V.H - F - 120), 5, 70, 26, i + 7, g(i % 2 ? "#D9BE6A" : "#8E9B4C", i % 2 ? "#5E5337" : "#33412F")));
      if (light === "dem" && !rain) for (let i = 0; i < 9; i++) { const on = Math.max(0, Math.sin(now * 1.4 + i * 2.1)); if (on > .1) lights.push([hash(i * 3) * W + Math.sin(now * .5 + i) * 40, F - 60 - hash(i * 7) * 260 + Math.cos(now * .7 + i) * 24, 30, "#E9F07A", on]); }   // đom đóm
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
    const heard = tm.lips && !tm.still && s.beats.some(b => b.talk && t > tm.starts[b.line - 1] - .1 && t < tm.ends[b.line - 1] + .1);
    // Người đứng thấp hơn vẽ sau. Trẻ con đứng gần máy quay hơn một chút.
    cast.map(a => {
      const { p, key, w } = a, b = key.b, before = p.keys[p.keys.indexOf(key) - 1]?.b, live = a.on ? b : before || { mood: "thuong" }, moving = Math.max(w.moving, a.strolling);
      const others = cast.filter(q => q !== a && q.x > 0 && q.x < V.W), near = others.sort((u, v) => Math.abs(u.x - a.x) - Math.abs(v.x - a.x))[0];
      const target = near ? Math.sign(near.x - a.x) : a.x < V.W * .6 ? 1 : -1, face = live.do === "nam" && !w.moving ? -1 : a.strolling ? 1 : w.moving ? w.d : live.do === "chi" && shown ? Math.sign(aim[0] - a.x) || 1 : target || 1;
      const shock = live.do === "giat_minh" ? t - key.start - key.go : -1, talking = a.on && b.talk && t < plan.end(b.line) + .05 && !tm.still, quiet = heard || p.keys.some(q => q.b.talk) ? 0 : undefined;
      const pose = { chi: "chi", vay: "vay", ngoi: "ngoi", nghi: "nghi", om_dau: "om_dau", nhay: "nhay", nga: "nga", nam: "nga" }[live.do];
      const seen = p.ghost ? .9 * (!a.on ? live !== b && !before && b.do === "vao" ? 0 : 1 : b.do === "vao" && !before ? ease(t, key.start, 1.4) : b.do === "ra" ? 1 - ease(t, key.start, 1.2) : 1) : 1;
      const point = shown ? aim : [near ? near.x : a.x + face * 400, V.feet - 330];
      const ground = V.feet + (p.size < V.size * .8 ? 16 : 0) + p.id * 3;
      return { y: live.do === "nam" && plan.bed ? mix(ground, plan.bed[1] + 52 * p.size, a.there) : ground, shock, draw() {
        seed = 20000 + p.id * 900; if (!seen) return;
        const top = c; if (p.ghost) { const g = GHOSTS[p.who.ghost]; glow(a.x, this.y - (g?.high || 230), 330, g?.halo || "#CFE3F2", (g?.glare || .35) * seen); c = layer(top); }
        person({ x: a.x, y: this.y, size: V.size, face, walked: a.walked, moving, pose, k: a.on ? a.there : 0, aim: point, mood: shock > -.01 && shock < 9e9 && live.do === "giat_minh" ? "bat_ngo" : live.mood, talk: talking && !tm.lips ? tm.mouth?.[Math.floor(t * 15)] || 0 : 0, lip: tm.lips && (talking ? Lips.at(tm, t) : quiet),
          hop: shock > 0 ? Math.sin(clamp(shock / .4) * Math.PI) * 34 : 0, gaze: live.do === "chi" && shown ? 1 : 0, icon: live.icon, look: p.who.look, ghost: p.who.ghost, figure: p.who.figure, shirt: SHIRTS[p.who.shirt] || SHIRTS.xanh, id: p.id, T: t });
        if (p.ghost) { top.save(); top.setTransform(1, 0, 0, 1, 0, 0); top.globalAlpha = seen; top.drawImage(c.canvas, 0, 0); top.restore(); c = top; }
        if (shock > .05 && shock < 1.4) { const f = { lines: ["!"], size: 150, weight: 800 }; c.save(); c.translate(a.x + face * 110, this.y - p.size * 330 - 130); c.rotate(face * .12); const z = 1 + .5 * (1 - ease(shock, .05, .16)); c.scale(z, z); font(150, 800); c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 14; c.strokeStyle = INK; c.strokeText("!", 0, 144); put(f, 0, 0, "#FFD35A"); c.restore(); }
      } };
    }).sort((a, b) => a.y - b.y).forEach(a => a.draw());
  }

  /* ---------- giật mình ---------- */
  // Khuôn mặt áp sát màn hình của từng loại ma. Tâm mặt ở gốc, mặt cao khoảng 200, mép khung hình ở w và h.
  const palms = pale => {                                            // hai bàn tay áp lên màn hình
    for (const e of [-1, 1]) {
      for (let i = -2; i < 3; i++) { const f = [[e * 104 + i * 8, 126], [e * 104 + i * 13, 100], [e * 104 + i * 15, 76 + Math.abs(i) * 7]]; line(f, 12, INK, .6); line(f, 8, pale, .6); }
      oval(e * 104, 134, 23, 21, .8); paint(pale, 3);
    }
  };
  const SCARES = {
    ma_da(u, dress, w, h) {
      const { skin, hair } = GHOSTS.ma_da, big = ease(u, 0, .18); glow(0, 0, 200, "#7FD0BC", .55);
      curve([[-94, -40], [-70, -110], [0, -126], [70, -110], [94, -40], [106, 90], [92, 230], [-92, 230], [-106, 90]], true); paint(hair, 3); curve([[-170, 420], [-150, 250], [-118, 150], [-40, 116], [40, 116], [118, 150], [150, 250], [170, 420]], true); paint(dress, 4); oval(0, 0, 80, 97, 1); paint(skin, 4);
      for (const e of [-1, 1]) { oval(e * 32, -10, 27, 27, .8); paint("#4F7F78", 0); oval(e * 32, -9, 21, 21, .8); paint("#EAF4E6", 3); c.beginPath(); c.arc(e * 31, -7, 6, 0, TAU); c.fillStyle = "#0E1F1E"; c.fill(); line([[e * 58, -42], [e * 34, -52], [e * 12, -44]], 4, INK, .8); }
      oval(0, 52, 20, 10 + 20 * big, .8); paint("#0A1C1D", 3); for (let i = 0; i < 4; i++) { const q = (u * .9 + i * .27) % 1; oval(-10 + i * 7 + Math.sin(q * 9 + i) * 5, 46 - q * 40, 3 + i, 3 + i, .4); paint(null, 2, "#CFF3EA"); }
      for (const [x, l] of [[-82, 190], [-70, 150], [-60, 110], [-44, -44], [-8, -56], [16, -40], [50, -36], [64, 120], [76, 160], [86, 190]]) line([[x * .5, -112], [x, -50], [x + Math.sin(u * 5 + x) * 3, l]], 9, hair, 1);
      for (const [x, y, l, k] of [[-68, -92, 190, 1], [-92, -50, 200, 2], [66, -96, 150, 3], [92, -60, 200, 4]]) { c.save(); c.translate(x, y); c.scale(1.5, 1.5); weed(0, 0, l / 1.5, u * 2, k, k % 2 ? "#3F6B3A" : "#5B8A45"); c.restore(); }
      palms(skin); for (let i = 0; i < 18; i++) { const q = (hash(i * 3) + u * (.25 + hash(i) * .3)) % 1, x = (hash(i * 7) - .5) * 2 * w, y = (q - .5) * 2 * h, r = 2.5 + hash(i * 5) * 3.5; line([[x, y - r * 5], [x, y]], r * .6, "#9FD8CE", .4); oval(x, y, r, r * 1.5, .3); paint("#D2F6EE", 0); }   // nước chảy trên mặt kính
    },
    ma_troi(u, dress, w, h) {
      const big = ease(u, 0, .2); glow(0, 0, 230, "#3FE0C4", .7);
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .3, r = 70 + 90 * ease(u, 0, .5) + u * 22, x = Math.cos(a) * r * w / 125, y = Math.sin(a) * r * h / 150 + 20; glow(x, y - 10, 46, "#3FE0C4", .5); blaze(x, y, 32 + hash(i) * 14, 54 + hash(i * 3) * 20, u * 1.4 + i); }
      blaze(0, 116, 196, 220, u * 1.4);
      for (const e of [-1, 1]) { curve([[e * 14, 6], [e * 24, -18], [e * 58, -34], [e * 60, 0], [e * 38, 18]], true, 1); paint("#062329", 3, "#0D4A50"); c.beginPath(); c.arc(e * 36, -4, 5, 0, TAU); c.fillStyle = "#E4FFF4"; c.fill(); }
      const m = 10 + 26 * big; curve([[-44, 42], [-22, 50], [0, 44], [22, 50], [44, 42], [36, 50 + m], [12, 46 + m], [0, 56 + m], [-14, 46 + m], [-36, 50 + m]], true, 1); paint("#062329", 3, "#0D4A50");
    },
    ma_xo(u, dress, w, h) {
      const { skin, hair } = GHOSTS.ma_xo, big = ease(u, 0, .22), web = "#8F8878"; glow(0, 0, 170, "#A79C86", .45);
      for (const e of [-1, 1]) { const x = -e * w * 1.02, y = -h * 1.02, at = (a, r) => [x + e * Math.cos(a) * r, y + Math.sin(a) * r]; for (const a of [.12, .5, .88, 1.3]) line([[x, y], at(a, 96)], 1.8, web, .3); for (const r of [34, 60, 86]) line([at(.12, r), at(.3, r * .9), at(.5, r), at(.7, r * .9), at(.88, r), at(1.1, r * .9), at(1.3, r)], 1.6, web, .3); }   // góc nhà giăng mạng nhện
      curve([[-60, 420], [-52, 200], [-34, 116], [34, 116], [52, 200], [60, 420]], true); paint(dress, 4); curve([[0, -118], [-40, -100], [-54, -40], [-46, 30], [-26, 92], [0, 114], [26, 92], [46, 30], [54, -40], [40, -100]], true, 1); paint(skin, 4);
      for (const e of [-1, 1]) {
        oval(e * 24, -22, 18, 30, .8); paint("#7C7263", 0); oval(e * 24, -20, 14, 25, .8); paint("#0B090A", 2); c.beginPath(); c.arc(e * 22, -16, 4, 0, TAU); c.fillStyle = "#F4EACF"; c.fill(); line([[e * 40, 18], [e * 30, 40], [e * 26, 66]], 3, "#6F6557", .8); line([[e * 42, -60], [e * 24, -62], [e * 10, -54]], 3, INK, .8);
        const p = mix(w + 60, 112, big), fore = [[e * (p + 130), 190], [e * (p + 60), 120], [e * p, 88]]; line(fore, 22, INK, 1); line(fore, 17, skin, 1);
        for (let i = 0; i < 5; i++) { const y = 62 + i * 14, f = [[e * p, 74 + i * 7], [e * (p - 26), y - 12 + i * 2], [e * (p - 50 - (i === 2 ? 8 : 0)), y + 6 + i * 3]]; line(f, 11, INK, .8); line(f, 7, skin, .8); } oval(e * p, 88, 17, 22, 1); paint(skin, 4);   // bàn tay ngón dài thò vào từ hai bên
      }
      oval(0, 62, 11, 8 + 24 * big, .8); paint("#0B090A", 3); curve([[-56, -30], [-58, -84], [-34, -120], [0, -130], [34, -120], [58, -84], [56, -30], [42, -70], [26, -86], [10, -70], [-8, -88], [-24, -68], [-42, -80]], true, 1); paint(hair, 3); for (const [x, l] of [[-54, 96], [-47, 40], [-26, -42], [8, -46], [44, 30], [53, 80]]) line([[x * .9, -84], [x * 1.05, l * .4 - 20], [x * 1.12 + Math.sin(u * 4 + x) * 2, l]], 5, hair, .8);
    },
    ma_lai(u, dress) {
      const { skin, hair } = GHOSTS.ma_lai, big = ease(u, 0, .18); glow(0, 0, 235, "#C8402F", .7);
      const p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r * 1.05]; c.beginPath();                    // tóc dài bay tứ phía, mỗi lọn cong và nhọn dần
      for (let i = 0; i < 30; i++) { const a = -Math.PI * .5 + (i / 29 - .5) * TAU * .86, e = Math.sign(i - 14.5), l = 170 + hash(i * 3) * 80, b = e * (.22 + hash(i * 5) * .25) + Math.sin(u * 5 + i) * .05; c.moveTo(...p(a - .13, 80)); c.quadraticCurveTo(...p(a - .06 + b * .2, l * .72), ...p(a + b, l)); c.quadraticCurveTo(...p(a + .1 + b * .1, l * .6), ...p(a + .13, 80)); }
      paint(hair, 2); oval(0, -10, 96, 108, 1); paint(hair, 0);
      oval(0, 96, 62, 44, 1); paint(hair, 0); curve([[-60, 92], [0, 112], [62, 92], [70, 122], [0, 146], [-68, 122]], true); paint(dress, 4); oval(0, 0, 80, 96, 1); paint(skin, 4);
      for (const e of [-1, 1]) { oval(e * 32, -14, 25, 22, .8); paint("#5A2B2B", 0); oval(e * 32, -13, 20, 16, .8); paint("#FFF0C4", 3); c.beginPath(); c.arc(e * 30, -12, 9.5, 0, TAU); c.fillStyle = "#C3261A"; c.fill(); c.beginPath(); c.arc(e * 30, -12, 4, 0, TAU); c.fillStyle = INK; c.fill(); line([[e * 60, -52], [e * 34, -42], [e * 10, -26]], 8, INK, .8); }
      const m = 12 + 22 * big; curve([[-36, 36], [0, 30], [36, 36], [33, 40 + m], [0, 48 + m], [-33, 40 + m]], true, .8); paint("#260B0D", 4); for (const e of [-1, 1]) { shape([[e * 14, 34], [e * 27, 35], [e * 20, 34 + m * .8]], "#FFF8E6", 2.5, .5); shape([[e * 9, 45 + m], [e * 18, 44 + m], [e * 13, 45 + m * .6]], "#FFF8E6", 2, .5); }
      curve([[-82, -30], [-62, -96], [0, -114], [62, -96], [82, -30], [52, -66], [22, -58], [0, -78], [-24, -58], [-54, -66]], true); paint(hair, 3);
    },
  };
  /* Phim tối dần lúc lặng, hồn ma lao tới, tối hẳn rồi cảnh cũ trở lại: chỉ hai lần sáng tối trong hơn hai giây. */
  function jump(cast, beats, [still, hit, back], t) {
    if (t < still || t > back + .4) return;
    const { W, H } = V, dark = a => { c.fillStyle = `rgba(4,4,7,${a})`; c.fillRect(0, 0, W, H); };
    if (t < hit || t >= back) return dark(t < hit ? .8 * ease(t, still, .5) : 1 - ease(t, back, .4));
    const u = t - hit, calm = Math.exp(-2.6 * u), z = Math.min(W * .4, H * .44) / 100 * (.6 + .4 * ease(u, 0, .13)) * (1 + .08 * u), pale = LOOKS.ma.skin, hair = "#121015";
    const all = cast.filter(x => LOOKS[x.look].ghost), who = all.some(x => x.ghost) && all.find(x => beats.some(b => b.who === x.name)) || all[0] || {}, shirt = SHIRTS[who.shirt] || SHIRTS.trang, kind = GHOSTS[who.ghost];   // hồn ma có mặt trong cảnh được chọn trước
    dark(.92); seed = 60000; c.save(); c.translate(W / 2 + Math.sin(u * 61) * W * .02 * calm, H * .5 + Math.sin(u * 53 + 1) * W * .016 * calm); c.rotate(Math.sin(u * 43) * .04 * calm); c.scale(z, z);
    if (kind) { SCARES[who.ghost](u, kind.dress ? dye(shirt, kind.dress, kind.deep || .6) : shirt, W / 2 / z, H / 2 / z); c.restore(); return dark(ease(t, back - .15, .15)); }
    glow(0, 0, 190, "#CFE3F2", .5);
    curve([[-94, -40], [-70, -110], [0, -126], [70, -110], [94, -40], [110, 90], [98, 220], [-98, 220], [-110, 90]], true); paint(hair, 3);
    curve([[-170, 420], [-150, 250], [-118, 150], [-40, 116], [40, 116], [118, 150], [150, 250], [170, 420]], true); paint(shirt, 4);
    oval(0, 0, 78, 99, 1); paint(pale, 4);
    for (const e of [-1, 1]) {
      oval(e * 31, -8, 25, 30, .8); paint("#8D8C96", 0); oval(e * 31, -6, 20, 25, .8); paint("#0B090C", 2); c.beginPath(); c.arc(e * 28, -4, 4, 0, TAU); c.fillStyle = "#F6F3E8"; c.fill();
      line([[e * 56, -50], [e * 34, -48], [e * 14, -34]], 4, INK, .8); line([[e * 33, 20], [e * 36, 44], [e * 33, 66]], 3, "#3A3640", .8);
    }
    oval(0, 56, 23, 12 + 22 * ease(u, 0, .18), .8); paint("#0B090C", 3);
    curve([[-80, -56], [-34, -108], [-6, -98], [-40, -50], [-56, 40], [-66, 150], [-96, 150], [-92, 20]], true); paint(hair, 2); curve([[80, -56], [40, -106], [10, -100], [48, -52], [62, 30], [74, 150], [98, 150], [92, 20]], true); paint(hair, 2);
    palms(pale);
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
      if (tm.scare) jump(project.cast, s.beats, tm.scare, t);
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
