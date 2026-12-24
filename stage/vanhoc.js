/* Kiểu "Tóm tắt tác phẩm": mỗi hình (shot) được ghép từ phông nền, vật, người theo chiều sâu, ánh sáng và thời tiết.
   Stage.scene và Stage.film chuyển sang đây khi project.style là "van_hoc". Mỗi khung hình chỉ phụ thuộc vào thời gian.
   Lớp nào đứng yên thì vẽ một lần rồi giữ lại, từng khung hình chỉ xếp lớp, đẩy máy quay, vẽ lửa, mưa và ánh sáng. */
(() => {
  const V = window.VH, { TAU, INK, area, line, box, mix, clamp, ease, hash, rnd, pick, blend, dim, lit, fade, wash, dab, glow, on } = V;
  const SIZES = { ngang: { W: 1920, H: 1080, caption: 1004, rows: 1, safe: 1560, text: 50 }, doc: { W: 1080, H: 1920, caption: 1500, rows: 2, safe: 900, text: 54 } };
  const own = (map, name) => Object.hasOwn(map, name) ? map[name] : null;
  // s: người to bao nhiêu, feet: chân ở đâu theo chiều cao khung, eye: máy quay cao bao nhiêu, xa giua gan: vật ở chiều sâu đó to bao nhiêu so với người, wall: tường sau
  const VIEWS = {
    rong: { s: .88, feet: .91, eye: 445, xa: .46, giua: .84, gan: 1.4, wall: .8 }, dam_dong: { s: .8, feet: .92, eye: 560, xa: .5, giua: .74, gan: 1.4, wall: .7 },
    trong_nha: { s: 1.02, feet: .95, eye: 470, xa: .5, giua: .86, gan: 1.4, wall: .72 },
    hai_nguoi: { s: 1.62, feet: 1.05, eye: 440, xa: .38, giua: .6, gan: 1.25, wall: .6 }, can: { s: 3.05, feet: 2, eye: 500, xa: .22, giua: .4, gan: 1.1, wall: .5 },
  };
  const LIGHTS = {
    sang: { sky: ["#8DA9A8", "#D9CFA8", "#EFC58C"], sun: ["#F9E2A6", .2, .4], all: "#FFEFD6", room: "#E9D6B8" }, ngay: { sky: ["#7F9FA6", "#B9C6B4", "#E0D4AF"], sun: null, all: "#FFFAF0", room: "#F1E5CF" }, chieu: { sky: ["#6C5B6B", "#B5765A", "#E6B377"], sun: ["#F7D08A", .74, .43], all: "#F3D3B0", room: "#D9AE86" },
    dem: { sky: ["#2A3860", "#465A86", "#7388A8"], sun: ["#F3EBCB", .77, .17], all: "#7282AE", room: "#6E6272" }, u_am: { sky: ["#6D7479", "#98998F", "#BFB6A2"], sun: null, all: "#D3D5CE", room: "#B9AFA0" },
  };
  let S, G, c;                                                      // khổ hình, thông số cảnh đang dựng, giấy đang vẽ

  /* ---------- phông nền ---------- */
  const cloud = (x, y, z, k) => { for (let i = 0; i < 16; i++) { const u = rnd(-1, 1); dab(x + u * 170 * z, y + rnd(-26, 20) * z - (1 - u * u) * 34 * z, rnd(90, 220) * z, rnd(20, 50) * z, rnd(-.08, .08), rnd() < .7 ? k : dim(k, .12), rnd(.35, .75)); } };
  function sky() {
    const L = LIGHTS[G.light], { W, H, M } = G; let k = L.sky; if (["mua", "giong", "suong", "tuyet"].includes(G.weather)) k = k.map(x => blend(x, G.light === "dem" ? "#3A4560" : "#9C9F9C", .6));
    wash(-M, -M, W + 2 * M, G.hor + M + 60, k, { vary: .13 });
    if (L.sun && k === L.sky) { const [q, x, y] = L.sun, px = W * x, py = G.hor * (G.light === "dem" ? .3 : y * 1.5), r = Math.min(W, H) * (G.light === "dem" ? .05 : .062); glow(c, px, py, r * 7, q, G.light === "dem" ? .35 : .55); V.oval(px, py, r, r, q, { line: 0, tex: .5 }); if (G.light === "dem") for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(245,236,205,${rnd(.2, .7)})`; const z = rnd(1.6, 4.2); c.fillRect(rnd(-M, W + M), rnd(-M, G.hor * .75), z, z); } }
    if (k === L.sky && G.light !== "dem") for (const [x, y, z] of [[.18, .3, 1.2], [.6, .18, .9], [.92, .42, 1.3]]) cloud(W * x + rnd(-60, 60), G.hor * y, z * W / 1920, lit(blend(k[1], k[2], .5), .42)); else for (let i = 0; i < 7; i++) cloud(rnd(0, W), rnd(0, G.hor * .6), rnd(1.4, 2.4), blend(k[0], k[1], rnd()));
  }
  const ground = (colors, y = G.hor, o) => wash(-G.M, y, G.W + 2 * G.M, G.H + G.M - y, G.snow ? colors.map((k, i) => blend(k, i ? "#E4E4DD" : "#CDD3D4", .82)) : colors, o);
  function ridge(y, h, color, step = 90) { const { W, M } = G, p = [[-M - 20, y + 300, 1], [-M - 20, y - h * rnd(.3, 1), 1]]; for (let x = -M; x < W + M + step; x += step) p.push([x, y - h * rnd(.25, 1)]); p.push([W + M + 60, y + 300, 1]); area(p, color, { line: 0, tex: 1, grain: 1 }); }
  /* Lùm cây, luỹ tre ở xa: nhiều tán to nhỏ chồng nhau, chổi quét dựng đứng. */
  function grove(y, h, color, n = 34) { const { W, M } = G; for (const [q, z] of [[.75, 1], [1, .62]]) { const k = q < 1 ? blend(color, LIGHTS[G.light].sky[2], .3) : color; for (let i = 0; i < n; i++) { const x = rnd(-M, W + M), r = h * z * rnd(.35, .8), v = y - r * rnd(.25, .7); area(Array.from({ length: 9 }, (_, j) => { const a = j / 9 * TAU, m = rnd(.8, 1.2); return [x + Math.cos(a) * r * 1.25 * m, v + Math.sin(a) * r * m]; }), rnd() < .5 ? k : dim(k, .08), { line: 0, tex: 1, turn: 80 }); if (rnd() < .5) dab(x, v - r * .5, r * 1.6, r * .5, 1.35 + rnd(-.25, .4), lit(k, .16), .6); } } c.fillStyle = color; c.fillRect(-M, y - h * .16, W + 2 * M, h * .3); }
  const far = (what, x, z, y = G.hor + 12) => { scale(x, y, z * clamp(G.s, .7, 1.1), () => V.ITEMS[what].draw()); dab(x, y - 60 * z, 900 * z, 260 * z, 0, LIGHTS[G.light].sky[2], .3); };
  const haze = k => blend(k, LIGHTS[G.light].sky[2], .5);
  function tufts(n, y0, y1, k) { for (let i = 0; i < n; i++) { const v = rnd() ** 1.4, y = mix(y0, y1, v), z = mix(.35, 1.7, v), x = rnd(-G.M, G.W + G.M); for (let j = 0; j < 4; j++) line([[x + j * 6 * z, y], [x + j * 9 * z - 8, y - rnd(14, 34) * z]], 4 * z, pick([k, dim(k, .25), lit(k, .2)]), .3); } }
  /* Các đường trên mặt đất chụm về chân trời. */
  function tracks(n, color, w, a, y = G.hor) { const { W, H, M } = G; c.globalAlpha = a; for (let i = 0; i <= n; i++) { const u = i / n - .5; line([[W / 2 + u * W * .7 * (y > G.hor ? 1.35 : .5), y], [W / 2 + u * W * 4.2, H + M]], w, color, 1.4); } c.globalAlpha = 1; }
  function rows(color, w, a, y0 = G.hor, first = 14) { const { W, H, M } = G; c.globalAlpha = a; for (let y = y0 + first, g = first; y < H + M; y += g) { g *= 1.36; line([[-M, y], [W / 2, y + rnd(-2, 2)], [W + M, y]], w, color, 1.6); } c.globalAlpha = 1; }
  /* Đường lát đá: từng hàng đá tròn cạnh, càng gần càng to. */
  function cobbles(y0) { const { W, H, M } = G; for (let y = y0, h = 9; y < H + M; y += h, h *= 1.17) for (let x = -M - rnd(0, h * 2); x < W + M;) { const w = h * rnd(1.7, 2.6), t = rnd(-.16, .16), k = G.snow ? "#D3D7D6" : "#91877A"; if (h < 13) { c.fillStyle = fade(t > 0 ? lit(k, t) : dim(k, -t), .6); c.fillRect(x, y, w - 2, h - 2); } else area([[x + 2, y + h * .5], [x + w * .16, y + 2], [x + w * .84, y + 2], [x + w - 2, y + h * .5], [x + w * .84, y + h - 2], [x + w * .16, y + h - 2]], t > 0 ? lit(k, t) : dim(k, -t), { line: Math.min(h * .09, 3.4), ink: "#574E46", tex: h > 30 ? .6 : 0, shake: .6 }); x += w; } }
  function wallpaper(color, more) { const { W, M, wall } = G; wash(-M, -M, W + 2 * M, wall + M, [dim(color, .3), color, color, dim(color, .12)], { vary: .1, size: .9 }); more?.(); line([[-M, wall], [W / 2, wall], [W + M, wall]], 6, INK); }
  const scale = (x, y, s, draw) => { c.save(); c.translate(x, y); c.scale(s, s); draw(); c.restore(); };
  const each = (step, draw) => { for (let x = -Math.ceil((G.W / 2 + G.M) / step) * step; x < G.W / 2 + G.M + step; x += step) draw(G.W / 2 + x); };
  const water = (y0, y1, k) => { const { W, M } = G; wash(-M, y0, W + 2 * M, y1 - y0, k, { vary: .16, size: .8 }); for (let i = 0; i < 90; i++) { const v = rnd() ** 1.5, y = mix(y0 + 4, y1, v); dab(rnd(-M, W + M), y, mix(60, 380, v), mix(4, 14, v), 0, rnd() < .45 ? lit(k[0], .24) : dim(k[1], .25), rnd(.2, .5)); } G.water = [y0, y1]; };
  // Ngoài trời: vẽ trời rồi tới đất. Trong nhà: vẽ tường rồi tới sàn.
  const OUT = {
    dong() { ridge(G.hor - 14, 96, haze("#7C8C84"), 330); grove(G.hor + 8, 56, haze("#5E6E48"), 40); ground(["#8C9654", "#9AA05A", "#7E8A45"]); for (let i = 0, y = G.hor + 12, g = 22; y < G.H + G.M; i++, y += g, g *= 1.5) { const k = pick(["#A9A75C", "#8E9A50", "#75854A", "#B3A35E"]); area([[-G.M, y, 1], [G.W * .5, y + rnd(-4, 4)], [G.W + G.M, y, 1], [G.W + G.M, y + g * .82, 1], [G.W * .5, y + g * .8 + rnd(-6, 6)], [-G.M, y + g * .82, 1]], G.snow ? "#DADCD6" : k, { line: 0, tex: 1, turn: 0 }); } tufts(150, G.hor + 14, G.H + 30, G.snow ? "#B9B7A5" : "#7D8747"); },
    lang() { grove(G.hor + 8, 130, haze("#5F6D48"), 30); for (const [x, z] of [[.1, .26], [.33, .2], [.87, .24]]) far("nha_tranh", G.W * x + rnd(-50, 50), z); ground(["#A9905F", "#B89A69", "#A08050"]); const { W, H, M, hor } = G; area([[W * .46, hor + 6, 1], [W * .54, hor + 6, 1], [W * .72, H * .8], [W * 1.02, H + M, 1], [W * -.04, H + M, 1], [W * .3, H * .8]], G.snow ? "#EDEBE2" : "#C9AE7E", { line: 0, tex: 1, turn: 0, grain: 1.2 }); tufts(110, hor + 10, H + 20, G.snow ? "#B9B7A5" : "#7A7D45"); },
    san() { const w = G.hor + 40 * G.s; grove(G.hor - 60 * G.s, 200, haze("#5D6B45"), 26); wash(-G.M, G.hor - 150 * G.s, G.W + 2 * G.M, 150 * G.s + w - G.hor, ["#B09A7A", "#9A8266"], { size: .6 }); line([[-G.M, G.hor - 152 * G.s], [G.W + G.M, G.hor - 150 * G.s]], 16 * G.s + 4, "#8B4B38"); ground(["#A98F70", "#B79A78", "#94785A"], w); rows("#5E4836", 3, .4, w, 12); tracks(15, "#5E4836", 3, .3, w); },
    pho() { const { W, M, hor } = G, k = haze("#7C7F88"); for (let x = -M; x < W + M;) { const w = rnd(60, 130), h = rnd(90, 220) * (G.s < 1 ? 1 : 1.5); area([[x, hor + 20, 1], [x, hor - h, 1], [x + w * .2, hor - h - 40, 1], [x + w * .8, hor - h - 40, 1], [x + w, hor - h, 1], [x + w, hor + 20, 1]], blend(k, pick(["#5F6470", "#8E8478"]), rnd(0, .4)), { line: 0, tex: 1 }); if (G.light === "dem") for (let i = 0; i < 3; i++) if (rnd() < .5) { c.fillStyle = "#E3AE5C"; c.fillRect(x + rnd(8, w - 18), hor - rnd(30, h), 9, 13); } x += w * .94; } ground(["#857C70", "#978C7E", "#766D63"]); cobbles(hor + 8); },
    song() { const y = G.hor + (G.H - G.hor) * .34; grove(G.hor + 8, 70, haze("#5D6B45"), 34); water(G.hor, y + 20, [blend("#7F9A94", LIGHTS[G.light].sky[1], .4), "#5E7C78"]); ground(["#A28B5C", "#B1945F", "#94774A"], y); area([[-G.M, y - 6, 1], [G.W * .3, y + 10], [G.W * .7, y - 8], [G.W + G.M, y + 6, 1], [G.W + G.M, y + 40, 1], [-G.M, y + 40, 1]], G.snow ? "#E6E4DB" : "#8D7A4C", { line: 0, tex: 1 }); tufts(110, y + 6, G.H + 20, "#7A7D45"); },
    bien() { const y = Math.min(G.hor + (G.H - G.hor) * .5, G.feet - 40); water(G.hor, y + 20, [blend("#7C98A0", LIGHTS[G.light].sky[1], .4), "#45636E"]); ground(["#8E8679", "#9E9486", "#7A7166"], y); cobbles(y + 24); box(-G.M, y - 6, G.W + 2 * G.M, 26 * Math.max(G.s, .8), "#B0A694", { line: 5, turn: 0 }); },
    rung() { for (const [n, k, w] of [[26, haze("#6C7564"), 26], [15, "#5C5A48", 46]]) for (let i = 0; i < n; i++) { const x = rnd(-G.M, G.W + G.M); area([[x - w * .5, -G.M, 1], [x + w * .4, -G.M, 1], [x + w * .6, G.hor + 30, 1], [x - w * .6, G.hor + 30, 1]], blend(k, "#3E3A30", rnd(0, .3)), { line: 0, tex: 1, turn: 86 }); } for (let i = 0; i < 70; i++) dab(rnd(-G.M, G.W + G.M), rnd(-G.M, G.hor * .5), rnd(90, 240), rnd(30, 80), rnd(-.5, .5), pick(["#5E6B45", "#48553A", "#7A8250"]), .7); ground(["#6E6B47", "#7D734B", "#5E5638"]); tufts(200, G.hor + 6, G.H + 30, G.snow ? "#B9B7A5" : "#66703C"); },
    doi() { ridge(G.hor - 20, 210, haze("#75838A"), 260); ridge(G.hor + 4, 120, haze("#6C7A60"), 200); ground(["#87904F", "#959652", "#767F42"]); tufts(170, G.hor + 10, G.H + 30, G.snow ? "#B9B7A5" : "#6D7A40"); },
  };
  const IN = {
    nha_dat() { wallpaper("#A98459", () => { each(330 * G.sw, x => { V.box(x - 9 * G.sw, -G.M, 18 * G.sw, G.wall + G.M, "#7A5C38", { line: 3, turn: 86 }); }); for (const v of [.36, .72]) line([[-G.M, G.wall * v], [G.W + G.M, G.wall * v + 4]], 13 * G.sw, "#8A6B42"); for (let i = 0; i < 40; i++) dab(rnd(-G.M, G.W + G.M), rnd(0, G.wall), rnd(60, 170), rnd(14, 40), rnd(-.4, .4), pick(["#8D6A43", "#C6A374", "#7A5A3A"]), .4); }); for (let x = -G.M; x < G.W + G.M; x += 15) line([[x, -G.M], [x + rnd(-10, 10), G.wall * rnd(.05, .13)]], rnd(5, 11), pick(["#8E7440", "#A98B55", "#6E5832"]), .5); ground(["#7E6344", "#8E7250", "#6B5238"], G.wall); },
    nha_go() { wallpaper("#8A5A3C", () => { each(96 * G.sw, x => line([[x, 0], [x, G.wall]], 4 * G.sw + 1, "#4A2A1E")); line([[-G.M, G.wall * .3], [G.W + G.M, G.wall * .3]], 22 * G.sw, "#6B3A28"); each(720 * G.sw, x => { V.box(x - 34 * G.sw, -G.M, 68 * G.sw, G.wall + G.M, "#6B3226", { line: 5, turn: 86, dark: [x - 34 * G.sw, 0, x + 34 * G.sw, 0, .4] }); }); }); ground(["#8A5A44", "#9C6A50", "#7A4C3A"], G.wall); rows("#4A2A1E", 3, .45, G.wall, 16); tracks(16, "#4A2A1E", 3, .35, G.wall); },
    nha_voi() { wallpaper("#C3B391", () => { wash(-G.M, G.wall - 210 * G.sw, G.W + 2 * G.M, 210 * G.sw, ["#8A7458", "#7A664C"], { size: .6 }); line([[-G.M, G.wall - 212 * G.sw], [G.W + G.M, G.wall - 210 * G.sw]], 12 * G.sw + 2, "#5B4532"); }); ground(["#8A6B4C", "#9A7856", "#74573C"], G.wall); tracks(18, "#4A3325", 4, .5, G.wall); },
    nha_giam() { wallpaper("#77726A", () => { for (let y = -G.M, r = 0; y < G.wall; r++) { const h = 74 * G.sw + rnd(-6, 6); for (let x = -G.M - rnd(0, 90); x < G.W + G.M;) { const w = rnd(100, 190) * G.sw, t = rnd(-.22, .16); box(x + 2, y + 2, w - 4, h - 4, t > 0 ? lit("#77726A", t) : dim("#77726A", -t), { line: 2.6, ink: "#34302F", grain: .8 }); x += w; } y += h; } }); ground(["#5C5650", "#6B645C", "#4B4641"], G.wall); rows("#2E2A29", 3, .5, G.wall, 20); tracks(9, "#2E2A29", 3, .4, G.wall); },
    nha_tho() { wallpaper("#A89B86", () => { const step = 560 * G.sw; each(step, x => { const w = 250 * G.sw, y = G.wall - 250 * G.sw, h = 760 * G.sw; area([[x - w / 2, y, 1], [x - w / 2, y - h + w * .7], [x, y - h, 1], [x + w / 2, y - h + w * .7], [x + w / 2, y, 1]], "#55687A", { line: 7, tex: .6, in() { for (let i = 0; i < 46; i++) { c.fillStyle = fade(pick(["#9A4438", "#C2954B", "#4C6A7C", "#66704A", "#7E5A7A"]), .75); c.fillRect(x + rnd(-w / 2, w / 2), y - rnd(0, h), rnd(16, 44) * G.sw * 1.4, rnd(20, 60) * G.sw * 1.4); } line([[x, y], [x, y - h]], 7, "#3A332E"); for (let v = .2; v < 1; v += .2) line([[x - w / 2, y - h * v], [x + w / 2, y - h * v]], 5, "#3A332E"); } }); V.lamps.push({ kind: "troi", x, y: y - h * .5, s: w }); }); each(step, x => { const u = x + step / 2; V.box(u - 46 * G.sw, -G.M, 92 * G.sw, G.wall + G.M, "#B9AD97", { line: 6, turn: 86, dark: [u - 46 * G.sw, 0, u + 46 * G.sw, 0, .4] }); }); }); ground(["#857A6B", "#978B7A", "#6E6458"], G.wall); rows("#4A4038", 3, .4, G.wall, 18); tracks(14, "#4A4038", 3, .35, G.wall); },
    phong_sang() { wallpaper("#7E4C44", () => { each(66 * G.sw, x => line([[x, 0], [x, G.wall]], 7 * G.sw, "#94625A")); wash(-G.M, G.wall - 230 * G.sw, G.W + 2 * G.M, 230 * G.sw, ["#D2C19A", "#BFAB82"], { size: .5 }); each(300 * G.sw, x => box(x - 120 * G.sw, G.wall - 190 * G.sw, 240 * G.sw, 140 * G.sw, "#CBB88F", { line: 3.4 })); line([[-G.M, G.wall - 234 * G.sw], [G.W + G.M, G.wall - 232 * G.sw]], 15 * G.sw + 2, "#C2954B"); }); ground(["#7A4E34", "#8C5C3E", "#65402B"], G.wall); tracks(20, "#3E2418", 4, .5, G.wall); rows("#3E2418", 3, .25, G.wall, 22); const { W, H, wall, M } = G, y = mix(wall, H, .35); area([[W * .2, y, 1], [W * .8, y, 1], [W * 1.02, H + M, 1], [W * -.02, H + M, 1]], "#6E2F32", { line: 5, tex: 1, turn: 0 }); },
    quan() { wallpaper("#6E4F36", () => { each(120 * G.sw, x => line([[x, 0], [x + rnd(-3, 3), G.wall]], 5 * G.sw + 1, "#3A261B")); for (const v of [.1, .52]) V.box(-G.M, G.wall * v, G.W + 2 * G.M, 40 * G.sw, "#54392A", { line: 5, turn: 0 }); each(860 * G.sw, x => V.box(x - 30 * G.sw, -G.M, 60 * G.sw, G.wall + G.M, "#54392A", { line: 5, turn: 86 })); }); ground(["#6B4D35", "#7C5A3E", "#553B29"], G.wall); tracks(16, "#2E1E15", 4, .5, G.wall); },
  };
  /* Nền loang không rõ nơi chốn, dùng cho vật quay cận và lúc nhân vật ngẫm nghĩ. */
  function blank() { const k = { dem: ["#39425E", "#4E5570", "#3A3A4C"], chieu: ["#8E5E4A", "#B98058", "#7E5040"], u_am: ["#757468", "#8E8B7A", "#66645A"] }[G.light] || ["#8D7F5F", "#B4A078", "#8A7654"]; wash(-G.M, -G.M, G.W + 2 * G.M, G.H + 2 * G.M, k, { vary: .2, size: 1.3, turn: -.35 }); }

  /* ---------- dựng một hình ---------- */
  const sheetOf = () => { const e = V.paper(G.W + 2 * G.M, G.H + 2 * G.M), g = e.getContext("2d"); g.translate(G.M, G.M); return g; };
  const shade = (x, y, w, a = .3) => { c.save(); c.translate(x, y); c.scale(1, .16); const g = c.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, `rgba(20,12,14,${a})`); g.addColorStop(.6, `rgba(20,12,14,${a * .6})`); g.addColorStop(1, "rgba(20,12,14,0)"); c.fillStyle = g; c.fillRect(-w, -w, 2 * w, 2 * w); c.restore(); };
  /* Vẽ một lớp lên giấy riêng. Đèn lửa trong lớp được nhớ theo chỗ trên khung hình. */
  function layer(depth, draw, blur = 0) {
    const g = sheetOf(), lamps = V.lamps; V.lamps = []; const old = c; c = g; on(g, draw); c = old;
    const out = { depth, at: V.lamps.map(l => ({ ...l, x: l.x - G.M, y: l.y - G.M })), e: g.canvas }; V.lamps = lamps;
    if (blur) { const f = sheetOf(); f.setTransform(1, 0, 0, 1, 0, 0); f.filter = `blur(${blur}px)`; f.drawImage(g.canvas, 0, 0); out.e = f.canvas; } return trim(out);
  }
  /* Cắt bỏ phần giấy trống quanh lớp để ghép từng khung nhanh hơn. seen: chỗ (x, y) trên khung có bị lớp này che không. */
  function trim(l) {
    const { width: w, height: h } = l.e, k = 8, small = new OffscreenCanvas(Math.ceil(w / k), Math.ceil(h / k)), n = small.width, m = small.height, s = small.getContext("2d", { willReadFrequently: true }); s.drawImage(l.e, 0, 0, w / k, h / k);
    const a = s.getImageData(0, 0, n, m).data; let x0 = n, x1 = 0, y0 = m, y1 = 0; for (let i = 0; i < n * m; i++) if (a[i * 4 + 3]) { const x = i % n, y = (i - x) / n; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    l.covers = (x, y) => a[(Math.floor((y + G.M) / k) * n + Math.floor((x + G.M) / k)) * 4 + 3] > 128; l.x = Math.max(x0 - 2, 0) * k; l.y = Math.max(y0 - 2, 0) * k;
    const e = V.paper(Math.max(Math.min((x1 + 3) * k, w) - l.x, 1), Math.max(Math.min((y1 + 3) * k, h) - l.y, 1)); e.getContext("2d").drawImage(l.e, -l.x, -l.y); l.e = e; return l;
  }
  const CROWDS = {
    viet: [["ao_nau", "nam", ["khan_ran", "khong", "non_la"], ["nau", "nau_nhat", "xam"]], ["tu_than", "nu", ["mo_qua", "khan_van", "non_la"], ["nau", "den", "cham"]], ["ao_ba_ba", "nu", ["mo_qua", "khan_van"], ["nau", "den", "tim"]], ["ao_dai_the", "nam", ["khan_dong"], ["den", "cham"]], ["ao_nau", "nam", ["khong", "khan_ran"], ["cham", "nau"]]],
    au: [["tho", "nam", ["mu_luoi_trai", "khong", "mu_rong"], ["xam", "nau_nhat", "reu", "cham"]], ["vay_dam", "nu", ["mu_vay", "khong", "khan_choang"], ["xanh_xam", "do_gach", "tim", "reu"]], ["tap_de", "nu", ["mu_vay", "khan_choang"], ["nau", "xanh_xam"]], ["ao_khoac", "nam", ["mu_cao", "mu_rong"], ["cham", "den", "nau"]]],
    linh: [["quan_phuc", "nam", ["mu_kepi"], ["cham", "do_gach"]]], linh_le: [["linh_le", "nam", ["non_dau"], ["kem"]]], tu: [["tu_nhan", "nam", ["khong"], ["do_gach"]]],
  };
  function stranger(kind, i, mood) { const [outfit, sex, hats, mains] = pick(own(CROWDS, kind) || CROWDS.viet), old = rnd() < .2, hat = pick(hats), au = ["au", "linh", "tu"].includes(kind); return { id: "dam" + kind + i, sex, age: old ? "gia" : "lon", outfit, main: pick(mains), hat, hatc: pick(["nau", "den", "reu", "kem", "cham"]), skin: au ? "au" : "", hair: sex === "nu" ? "van" : kind === "tu" ? "troc" : pick(["ngan", "ngan", "trai_dao", "roi"]), haircolor: au ? pick(["nau", "den", "vang", "hung"]) : "den", beard: sex === "nam" && rnd() < .4 ? pick(["ria", "lom_chom", ...(au ? ["quai_non"] : old ? ["rau_dai"] : [])]) : "khong", marks: [], mood, pose: kind.startsWith("linh") ? pick(["dung", "dung", mood === "gian" ? "chi" : "dung"]) : pick(["dung", "dung", "noi", "khoanh_tay", ...({ gian: ["gio_tay", "chi", "chi"], het: ["gio_tay", "gio_tay", "chi"], so: ["nghi", "chap_tay"], vui: ["gio_tay", "noi"], buon: ["chap_tay", "nghi"], lo: ["nghi", "noi"], khinh: ["chi", "noi"] }[mood] || ["dung", "nghi"])]), p: rnd() }; }
  const headAt = o => { const q = { ngoi: [4, -398], ngoi_dat: [4, -292], quy: [4, -366], guc: [66, -250], nam: [-270, -46], cui: [170, -470] }[o.pose] || [4, -552], k = o.age === "tre_em" ? .62 * 1.04 : o.age === "thieu_nien" ? .88 : o.sex === "nu" ? .95 : 1; return [q[0] * k, q[1] * k]; };

  /* ---------- con vật trong hình ---------- */
  const beastOf = (project, a) => { const b = { ...(a.who && looks(project, a) || {}), ...a }; return { ...b, kind: b.beast || b.kind }; };
  /* Mặt người so với chân, kể cả lúc nghiêng, ngồi, nằm. act là dáng tay chân khi ở cạnh con vật. */
  function faceAt(o, act) {
    const k = o.age === "tre_em" ? .62 : o.age === "thieu_nien" ? .87 : o.sex === "nu" ? .95 : 1, P = { ...(own(V.POSES, o.pose) || V.POSES.dung)(o.p || 0), ...act }, z = o.age === "tre_em" ? 1.42 : 1.08, hip = { 1: -150, 2: -44, 3: -118, 5: -104 }[P.sit] ?? -302, a = (P.lean || 0) + (o.age === "gia" ? .05 : 0), x = 4 + (P.lean || 0) * 20 + 56 * z * Math.sin(P.tilt || 0), y = -202 - 56 * z * Math.cos(P.tilt || 0), at = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a) + hip];
    const hat = o.hat || "khong", side = { non_la: 118, mu_rong: 104, mu_cao: 80, mu_vay: 76, mu_luoi_trai: 78 }[hat] || 70, up = { non_la: 116, mu_cao: 144, mu_rong: 102, mu_kepi: 98 }[hat] || 90; return { at: P.lie ? [(300 + at[1]) * k, (-46 - at[0]) * k] : at.map(v => v * k), side: (P.lie ? 110 : side) * z * k, up: up * z * k, down: (o.beard === "rau_dai" ? 104 : 72) * z * k };
  }
  /* Các khuôn mặt trong hình, tính theo điểm ảnh: [trái, trên, phải, dưới]. */
  function facesOf(a) {
    const out = [], add = (x, y, f) => out.push([a.x + (x - f.side) * a.s, a.y + (y - f.up) * a.s, a.x + (x + f.side) * a.s, a.y + (y + f.down) * a.s]), m = a.meet, pet = a.duo ? m.b : a.pet;
    if (a.p && !a.pet) { const f = faceAt({ ...a.p, pose: m?.pose || a.p.pose }, m?.act); add((f.at[0] + (m?.px || 0)) * a.flip, f.at[1] + (m?.py || 0), f); }
    if (pet) { const [x, y, r] = V.muzzle(pet), [dx, dy, z] = m?.held || [m?.x || 0, 0, 1]; add((x * z * (m?.flip || 1) + dx) * a.flip, y * z + dy, { side: r * z, up: r * z, down: r * z }); } return out;
  }
  /* Xếp chỗ khi trong hình có con vật: ai đi với con nào, mỗi bên chiếm bao nhiêu chỗ, phóng to tới đâu để vẫn thấy cả con vật. */
  function herd(project, shot, fmt) {
    const pets = V.BEASTS ? (shot.animals || []).map(a => beastOf(project, a)).filter(a => own(V.BEASTS, a.kind)) : []; if (!pets.length) return null;
    const { W, H } = SIZES[fmt], tall = H > W, people = (shot.people || []).map(p => ({ ...(looks(project, p) || {}), ...p })).filter(p => p.outfit), sight = shot.view === "vat" || shot.view === "can" && people.length ? "hai_nguoi" : shot.view === "dam_dong" ? "rong" : own(VIEWS, shot.view) ? shot.view : "rong", close = ["can", "hai_nguoi"].includes(sight), acts = [], busy = new Set();
    pets.forEach((b, j) => {
      const free = p => !busy.has(p) && !["nam", "bi_troi", "quay_lung"].includes(p.pose), who = b.with && b.with !== "rieng" && !(b.many > 1) && (people.find(p => p.who === b.whom && free(p)) || people.find(free));
      if (who) { busy.add(who); const m = V.meet(who, b, b.with); acts.push({ p: who, i: people.indexOf(who), duo: b, meet: m, at: who.x }); }
      else for (let n = 0; n < (b.many || 1); n++) acts.push({ p: { pose: b.pose, face: n % 4 === 3 ? (b.face === "trai" ? "phai" : "trai") : b.face, z: b.z }, i: 100 + j * 10 + n, pet: { ...b, id: (b.id || b.kind + j) + (n || "") }, at: b.x + (n ? [0, 9, -10, 17, -18, 5, -5, 25, -26][n] * (tall ? 1.5 : 1) * (close ? 1.4 : 1) : 0), n, up: b.pose === "bay" ? (close ? 60 : 170 + (n * 67) % 150) : 0 });
    });
    people.filter(p => !busy.has(p)).forEach(p => acts.push({ p, i: people.indexOf(p), at: p.x }));
    const edge = tall ? .06 : .015;                      // khổ dọc hẹp, máy quay đẩy gần là con vật dài bị cắt mất đầu
    for (const a of acts) {
      const m = a.meet, b = a.duo ? m.b : a.pet, z = b ? V.sizeOf(b) * .88 : 0, s = b && V.SPAN[b.kind], q = m?.rel === "be" ? null : b && [(m?.x || 0) - (m?.flip === -1 ? s[1] : s[0]) * z, (m?.x || 0) + (m?.flip === -1 ? s[0] : s[1]) * z], f = a.pet ? null : faceAt({ ...a.p, pose: m?.pose || a.p.pose }, m?.act), px = m?.px || 0, box = f && (a.p.pose === "nam" ? [-330, 330] : [px - 120, px + 120]);
      a.flip = a.p.face === "trai" ? -1 : 1; const e = q && box ? [Math.min(q[0], box[0]), Math.max(q[1], box[1])] : q || box; a.ext = a.flip < 0 ? [-e[1], -e[0]] : e; a.top = Math.max(f ? -f.at[1] - (m?.py || 0) + f.up : 0, b && m?.rel !== "be" ? s[2] * z + (a.up || 0) : 0); a.r = sight === "rong" ? ({ xa: .66, gan: 1.18 }[a.p.z] || 1) * (a.n ? [1, .84, .92, .76, .8, 1.06, .7, .88, .74][a.n] : 1) : a.n ? [1, .9, .94, .84, .88, 1.02, .8, .92, .82][a.n] : 1;
    }
    const line = acts.filter(a => !a.n), total = line.reduce((n, a) => n + (a.ext[1] - a.ext[0]) * a.r, 0), top = Math.max(...acts.map(a => a.top)), base = own(IN, shot.back) && sight === "rong" ? VIEWS.trong_nha : VIEWS[sight], view = { ...base }; let feet;
    if (sight === "can") { const [, y, r] = V.muzzle(acts[0].pet); view.s = Math.min(265 * (tall ? .9 : 1) / r, 4.6); feet = H * .5 - (y - (acts[0].up || 0)) * view.s; }
    else if (sight === "hai_nguoi" && acts.every(a => a.meet?.rel === "be" || !a.duo && !a.pet)) { view.s = Math.min(base.s, W * (tall ? .88 : .96) / total); feet = Math.max(H * .3 + (top - 90) * view.s, H * (tall ? .76 : .9)); }
    else { view.s = Math.min(close ? people.length ? base.s : 2.7 : base.s, W * (tall ? .88 : .96) / total, H * (tall ? .6 : close ? .78 : .84) / top); feet = H * (close ? tall ? .75 : .9 : base.feet * (tall ? .8 : 1)); view.eye = close ? Math.min(base.eye, top * 1.1) : base.eye; }
    for (const a of acts) { a.s = view.s * a.r; a.x = W * clamp(a.at, 6, 94) / 100; } if (sight === "can") { const a = acts[0]; a.x = W * clamp(a.at, 40, 60) / 100 - V.muzzle(a.pet)[0] * a.s * a.flip; }
    else {
      line.sort((a, b) => a.x + (a.ext[0] + a.ext[1]) / 2 * a.s - b.x - (b.ext[0] + b.ext[1]) / 2 * b.s); for (let n = 0; n < 8; n++) for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], lack = a.x + a.ext[1] * a.s - b.x - b.ext[0] * b.s; if (lack > 0) { a.x -= lack / 2; b.x += lack / 2; } }
      const l = Math.min(...line.map(a => a.x + a.ext[0] * a.s)), r = Math.max(...line.map(a => a.x + a.ext[1] * a.s)), push = r - l > W * .97 ? W / 2 - (l + r) / 2 : l < W * edge ? W * edge - l : r > W * (1 - edge) ? W * (1 - edge) - r : 0; for (const a of acts) a.x += push;
    }
    return { shot: { ...shot, view: sight }, view, feet, acts };
  }
  /* Vẽ con vật, hoặc người đang ở sát con vật, theo từng khung. */
  /* Môi của một người trong hình có lời thoại: ai có nói thì vẽ người không miệng rồi thêm khẩu hình từng khung, người khác ngậm miệng nghe. Hình không có lời thoại thì như cũ. */
  const lipsOf = (say, p) => !say || !p.who ? {} : { lips: say.speakers.has(p.who) ? "trong" : 0 };
  const speak = (e, say, p, x, y) => { if (!e.mouth) return; c.save(); c.translate(x, y); on(c, () => V.speak(e.mouth, say.who === p.who ? say.lip : 0)); c.restore(); };
  function creature(k, a, t, len, say) {
    const b = a.duo ? a.meet.b : a.pet, go = ["di", "chay", "bay", "boi"].includes(b.pose) || a.meet?.pose === "di", run = b.pose === "chay", n = b.pose === "bay" ? 12 : go ? 24 : 16, at = Math.floor(t * (run || b.pose === "bay" ? 24 : go ? 14 : 8) + (a.meet ? 0 : a.i * 5)) % n, blink = (t + a.i * 1.7 + .9) % 3.9 < .14 ? 1 : 0, id = at * 2 + blink, { W, H, M } = k.G;
    const z = V.sizeOf(b), s = V.SPAN[b.kind], m = a.meet, far = m ? Math.max(Math.abs(m.x) + Math.max(s[0], s[1]) * z, Math.abs(m.px || 0) + 330) + 40 : Math.max(s[0], s[1]) * z + 40, high = m ? Math.max(860 - (m.py || 0), s[2] + 40) : s[2] * z + (b.pose === "bay" ? 330 : 40), x0 = Math.max(a.x - far * a.s, -M), x1 = Math.min(a.x + far * a.s, W + M), y0 = Math.max(a.y - high * a.s, -M), y1 = Math.min(a.y + 60 * a.s, H + M);
    if (!a.frames.has(id) && x1 > x0 && y1 > y0) { const e = V.paper(x1 - x0, y1 - y0), g = e.getContext("2d"), was = V.lamps; V.lamps = []; g.translate(a.x - x0, a.y - y0); g.scale(a.s * a.flip, a.s); V.fine = a.s > 3 ? .62 : a.s > 1 ? .82 : 1; V.mouth = null; on(g, () => m ? V.pair({ who: { ...a.p, ...lipsOf(say, a.p), flip: a.flip }, beast: a.duo, rel: a.duo.with, p: at / n, blink }) : V.beast({ ...b, p: at / n, blink })); e.mouth = V.mouth; V.lamps = was; a.frames.set(id, e); }
    const e = a.frames.get(id); if (!e) return; const step = V.stride(b), still = a.duo && m.pose !== "di" && !go, path = go && !still && !k.shot.clear ? (t / len - .5) * Math.min((m ? 150 : step) * Math.min(a.s, .9) * (k.shot.view === "rong" ? 1 : .3) * len, W * (W > H ? .5 : .24)) * a.flip : 0, breath = 1 + (b.pose === "ngu" ? .012 : .0035) * Math.sin(t * 1.9 + a.i * 2), wave = b.pose === "bay" ? Math.sin(t * 1.6 + a.i) * 14 * a.s : b.pose === "boi" ? Math.sin(t * 1.3 + a.i) * 3 * a.s : 0;
    if (b.pose !== "boi" && !a.up && k.shot.view !== "can") { if (!m || m.rel !== "be") shade(a.x + ((m?.x || 0) + (s[1] - s[0]) * .2 * (m?.flip || 1)) * a.flip * a.s + path, a.y, (s[0] + s[1]) * .42 * z * a.s, .36); if (m && m.rel !== "cuoi") shade(a.x + path, a.y, 120 * a.s, .36); }
    c.save(); c.translate(path, a.y + wave); c.scale(1, breath); c.drawImage(e, x0, y0 - a.y); speak(e, say, a.p, x0, y0 - a.y); c.restore(); a.go = path;
  }

  function build(project, shot, fmt, key) {
    const zoo = herd(project, shot, fmt); if (zoo) shot = zoo.shot;
    S = SIZES[fmt]; const { W, H } = S, M = Math.round(W * .07), light = own(LIGHTS, shot.light) ? shot.light : "ngay", room = own(IN, shot.back), view = zoo ? zoo.view : room && shot.view === "rong" ? VIEWS.trong_nha : own(VIEWS, shot.view) || VIEWS.rong, open = own(OUT, shot.back), still = shot.view === "vat";
    G = { W, H, M, light, weather: shot.weather, snow: shot.weather === "tuyet", s: view.s }; V.light = light; V.snow = G.snow; V.fine = still ? .6 : view.s > 3 ? .62 : view.s > 1 ? .82 : 1;
    const seed = V.key(key), people = (still ? [] : shot.people || []).map(p => ({ ...(looks(project, p) || {}), ...p })).filter(p => p.outfit), near = shot.view === "can" ? people.slice(0, 1) : people, lead = near[0];
    const head = lead && headAt(lead); let feet = H * view.feet * (H > W && view.s < 1.2 ? .8 : 1); if (shot.view === "can" && lead) feet = H * .45 - head[1] * view.s; else if (shot.view === "hai_nguoi" && near.length) { const top = Math.min(...near.map(p => headAt(p)[1])); feet = Math.max(H * .3 - top * view.s, H * .9); } if (zoo) feet = zoo.feet;
    G.hor = shot.view === "can" ? H * .6 : feet - view.eye * view.s; if (shot.view === "hai_nguoi") G.hor = clamp(G.hor, H * .34, H * .56); if (fmt === "doc" && shot.view !== "can") G.hor = Math.min(G.hor, H * .6);
    G.feet = Math.min(feet, H); const depth = r => ({ s: view.s * r, y: G.hor + (feet - G.hor) * r }); G.sw = view.s * view.wall; G.wall = Math.min(depth(view.wall).y, H * (shot.view === "can" ? .97 : .9));
    const layers = [], crowd = [], blur = shot.view === "can" ? 5 : shot.view === "hai_nguoi" ? 1.6 : 0;
    if (still) return stillLife(shot, seed);
    V.seed(seed); layers.push(layer(.3, () => { if (room) room(); else if (open) sky(); else blank(); }, blur)); if (open) layers.push(layer(.5, () => open(), blur));
    const put = z => shot.items.map((it, i) => ({ ...it, i })).filter(it => own(V.ITEMS, it.what) && (V.ITEMS[it.what].front ? "gan" : it.z) === z).sort((a, b) => V.ITEMS[a.what].wall === undefined ? 1 : -1);
    for (const z of ["xa", "giua"]) { const list = put(z); if (list.length) layers.push(layer(z === "xa" ? .55 : .8, () => { for (const it of list) { const kind = V.ITEMS[it.what], hung = kind.wall !== undefined && room, d = hung ? { s: G.sw, y: G.wall } : depth(room ? Math.max(view[z], view.wall * (z === "xa" ? 1.02 : 1.2)) : view[z]), size = d.s * ({ nho: .75, lon: 1.3 }[it.size] || 1), x = W * it.x / 100; V.seed(seed + 31 + it.i * 17); V.label = it.text || ""; if (!hung) shade(x, d.y, kind.w * size * .56, .34); scale(x, d.y - (hung ? kind.wall * d.s : 0), size, () => kind.draw()); } }, blur * (z === "xa" ? 1 : .7))); }
    if (shot.crowd) for (const half of [0, 1]) layers.push({ ...layer(.9, () => { V.seed(seed + 77); const n = shot.crowd.many || 8, folk = []; for (let i = 0; i < n; i++) folk.push({ who: stranger(shot.crowd.kind, i + seed % 50, shot.crowd.mood), r: mix(view.giua * .92, .98, [.1, .75, .4, .95, 0, .6][i % 6] + rnd(-.05, .05)), x: ((i + .5) / n + rnd(-.32, .32) / n) * W * 1.06 - W * .03, flip: 0 }); for (const f of folk) for (const p of near) { const at = W * clamp(p.x, 8, 92) / 100, gap = 190 * view.s; if (Math.abs(f.x - at) < gap) f.x = at + (f.x < at ? -gap : gap); } if (shot.clear) for (const f of folk) f.x = W * (shot.clear + .07) + f.x * (.93 - shot.clear); folk.sort((a, b) => a.r - b.r).forEach((f, i) => { if (i % 2 !== half) return; const d = depth(f.r), flip = f.x > (lead ? W * lead.x / 100 : W / 2) ? -1 : 1; shade(f.x, d.y, 110 * d.s, .3); crowd.push(...facesOf({ p: f.who, x: f.x, y: d.y, s: d.s, flip })); c.save(); c.translate(f.x, d.y); c.scale(d.s * flip, d.s); V.person({ ...f.who, flip }); c.restore(); }); }), bob: half + 1 });
    // người chính: đứng cách nhau, không ai ra ngoài khung
    const wide = Math.min(210 * view.s, W / (near.length + .4)), acts = (zoo ? [] : near).map((p, i) => ({ p, i, x: shot.view === "can" ? W * clamp(p.x, 38, 62) / 100 : W * clamp(p.x, 8, 92) / 100, r: shot.view === "rong" ? { xa: .66, gan: 1.18 }[p.z] || 1 : 1 })).sort((a, b) => a.x - b.x);
    for (let n = 0; n < 6; n++) for (let i = 1; i < acts.length; i++) { const lack = wide - (acts[i].x - acts[i - 1].x); if (lack > 0) { acts[i].x += lack / 2; acts[i - 1].x -= lack / 2; } }
    const bed = shot.items.map(it => ({ it, kind: own(V.ITEMS, it.what) })).find(q => q.kind?.top && ["giuong", "chong_tre"].includes(q.it.what));
    if (zoo) for (const a of zoo.acts) { const d = depth(a.r), water = a.pet?.pose === "boi" && G.water; Object.assign(a, { y: d.y - (a.up || 0) * d.s, frames: new Map() }); if (water) a.y = mix(water[0], water[1], .62 + .12 * (a.n || 0) % .3); }
    acts.forEach(a => { const d = depth(a.r), flip = a.p.face === "trai" ? -1 : 1; Object.assign(a, { s: d.s, y: d.y, flip, frames: new Map() }); if (shot.view === "can") a.x -= head[0] * d.s * flip; if (a.p.pose === "nam" && bed && shot.view !== "can") { const q = depth(room ? Math.max(view[bed.it.z] || 1, view.wall * 1.2) : view[bed.it.z] || 1); a.x = W * bed.it.x / 100; a.s = q.s; a.y = q.y + (bed.kind.top + 26) * q.s; } });
    if (zoo) acts.push(...zoo.acts); if (shot.clear && acts.length) { const f = acts.flatMap(facesOf), l = Math.min(...f.map(q => q[0])), r = Math.max(...f.map(q => q[2])), lack = Math.min(W * shot.clear - l, Math.max(W * .985 - r, 0)); if (lack > 0) for (const a of acts) a.x += lack; }
    acts.sort((a, b) => a.y - b.y);
    const front = put("gan"); let fore = null; if (front.length || shot.view === "dam_dong" && shot.crowd) fore = layer(1.3, () => { for (const it of front) { const kind = V.ITEMS[it.what], d = depth(kind.front ? 1.12 : view.gan), size = d.s * ({ nho: .75, lon: 1.25 }[it.size] || 1); V.seed(seed + 31 + it.i * 17); V.label = it.text || ""; scale(W * it.x / 100, kind.front ? H * 1.04 : Math.min(d.y, H * 1.05), kind.front ? Math.max(size, H / 1000) : size, () => kind.draw()); }
      if (shot.view === "dam_dong" && shot.crowd) { V.seed(seed + 99); const n = W > 1200 ? 6 : 4; for (let i = 0; i < n; i++) { const x = W * ((i + .5) / n + rnd(-.04, .04)); if (lead && Math.abs(x - W * lead.x / 100) < W * .1 || shot.clear && x < W * shot.clear) continue; c.save(); c.translate(x, H * 1.52 + rnd(-20, 40)); c.scale(1.35, 1.35); V.person({ ...stranger(shot.crowd.kind, i + 40, "thuong"), pose: "quay_lung" }); c.restore(); } } }, shot.view === "dam_dong" ? 2 : 1.2);
    // cành lá mờ ở góc trên làm khung cho cảnh rộng ngoài trời
    if (!fore && open && ["rong", "dam_dong"].includes(shot.view) && ["lang", "dong", "san", "song", "rung", "doi"].includes(shot.back) && !G.snow) fore = layer(1.35, () => { V.seed(seed + 123); const e = lead ? (lead.x > 50 ? 1 : -1) * (lead.face === "trai" ? -1 : 1) > 0 ? 0 : 1 : seed % 2, x0 = e ? W + M : -M, k = "#3F4A2C"; for (let i = 0; i < 8; i++) { const a = rnd(.05, .85), l = rnd(170, 430), d = e ? -1 : 1, q = [x0 + d * rnd(0, 60), -M + rnd(0, 130)], z = [q[0] + d * Math.cos(a) * l, q[1] + Math.sin(a) * l * .7]; line([q, [(q[0] + z[0]) / 2, (q[1] + z[1]) / 2 - 24], z], 6, dim(k, .3)); for (let j = 0; j < 11; j++) { const u = rnd(.25, 1), m = [mix(q[0], z[0], u), mix(q[1], z[1], u)], b = a + rnd(-.3, 1), r = rnd(50, 104); area([[m[0], m[1], 1], [m[0] + d * Math.cos(b) * r * .5 - 9, m[1] + Math.sin(b) * r * .5 + 7], [m[0] + d * Math.cos(b) * r, m[1] + Math.sin(b) * r, 1], [m[0] + d * Math.cos(b) * r * .5 + 9, m[1] + Math.sin(b) * r * .5 - 7]], pick([k, dim(k, .2), "#56633A"]), { line: 0, tex: .5 }); } } }, 2.2);
    // đèn ở lớp xa bị nhà cửa lớp gần che khuất thì không hắt sáng
    layers.forEach((l, i) => { l.at = l.at.filter(p => !layers.slice(i + 1).some(q => q.covers(p.x, p.y))); });
    return { shot, G: { ...G }, layers, acts, fore, room: !!room, open: !!open, faces: [...acts.flatMap(facesOf), ...crowd], focus: zoo ? [clamp(acts.reduce((n, a) => n + a.x, 0) / acts.length, W * .3, W * .7), H * (shot.view === "can" ? .5 : .55)] : lead ? [acts.find(a => a.i === 0).x, shot.view === "can" ? H * .45 : clamp(feet + head[1] * view.s * .6, H * .3, H * .7)] : [W / 2, H * .55] };
  }
  /* Hình dáng của người: gộp lần lượt từ dáng đầu tiên tới dáng đang cần. */
  function looks(project, p) { const who = (project.cast || []).find(x => x.name === p.who); if (!who) return null; return Object.assign({}, ...(who.looks || []).slice(0, (p.look || 0) + 1), { id: who.name }); }

  /* Vật quay cận: đặt trên mặt bàn, mặt đất hoặc tấm vải, sáng ở giữa. */
  function stillLife(shot, seed) {
    const { W, H, light } = G, list = (shot.items || []).filter(it => own(V.OBJECTS, it.what)).slice(0, 3), inside = !!own(IN, shot.back), y = H * .47, stone = shot.back === "nha_giam", k = stone ? ["#6B655E", "#7E776E", "#57514B"] : inside ? ["#7A5236", "#94694A", "#6B4630"] : own(OUT, shot.back) ? ["#96794F", "#AE9062", "#7E6340"] : null;
    V.seed(seed); const back = layer(.3, () => { blank(); if (k) { wash(-G.M, y, W + 2 * G.M, H + G.M - y, k, { vary: .16 }); if (inside && !stone) for (const v of [.16, .42, .8]) line([[-G.M, mix(y, H, v)], [W / 2, mix(y, H, v) + rnd(-6, 6)], [W + G.M, mix(y, H, v)]], 7, dim(k[2], .5), 2); if (!inside) tufts(26, y + 10, H * .66, "#7A7D45"); line([[-G.M, y], [W / 2, y + 2], [W + G.M, y]], 9, dim(k[2], .5)); } }, 2.4);
    V.bed = (k || ["#8A7654"])[0]; const n = list.length, size = Math.min(W, H * 1.5) * [.3, .22, .165][n - 1 || 0];
    const things = layer(1, () => list.forEach((it, i) => { const o = V.OBJECTS[it.what], x = W * (n === 1 ? .5 : n === 2 ? [.33, .67][i] : [.22, .5, .78][i]), low = H * (n === 3 && i === 1 ? .8 : .75), z = Math.min(size / o.r * ({ nho: .8, lon: 1.18 }[it.size] || 1), (low - H * .08) / (o.r + o.low)); V.seed(seed + i * 13 + 5); V.label = it.text || ""; shade(x + 14, low - 4, o.r * z * 1.08, .6); scale(x, low - o.low * z, z, () => o.draw()); }));
    return { shot, G: { ...G }, layers: [back, things], acts: [], faces: [], fore: null, room: true, still: true, focus: [W / 2, H * .6] };
  }

  /* ---------- từng khung hình ---------- */
  const MOVES = { vao: [1.01, 1.085, 0, 0], ra: [1.085, 1.01, 0, 0], trai: [1.05, 1.06, 46, 0], phai: [1.05, 1.06, -46, 0], len: [1.055, 1.045, 0, 34], dung: [1.02, 1.045, 0, 0] };
  function figure(k, a, t, len, say) {
    const n = V.frames(a.p.pose), walk = ["di", "chay"].includes(a.p.pose), at = walk ? Math.floor(t * 14) % n : n > 1 ? Math.floor(t * 8 + a.i * 5) % n : 0, blink = n === 1 && a.p.pose !== "quay_lung" && (t + a.i * 1.7 + .9) % 3.9 < .14 ? 1 : 0, beat = (t + a.i * 1.1) % 2.7;
    const nod = !say || n > 1 ? 0 : say.who === a.p.who ? Math.round(1 + Math.sin(t * 2.6 + a.i)) : beat < .12 || beat > .3 && beat < .45 ? 1 : beat <= .3 ? 2 : 0, id = at * 2 + blink + nod * 100;   // người nói đưa đầu theo lời, người nghe thỉnh thoảng gật nhẹ
    const { W, H, M } = k.G, r = a.p.pose === "nam" ? 420 : 340, up = a.p.pose === "gio_tay" || a.p.hold ? 860 : 790, x0 = Math.max(a.x - r * a.s, -M), x1 = Math.min(a.x + r * a.s, W + M), y0 = Math.max(a.y - up * a.s, -M), y1 = Math.min(a.y + 60 * a.s, H + M);
    if (!a.frames.has(id) && x1 > x0 && y1 > y0) { const e = V.paper(x1 - x0, y1 - y0), g = e.getContext("2d"), was = V.lamps; V.lamps = []; g.translate(a.x - x0, a.y - y0); g.scale(a.s * a.flip, a.s); V.fine = a.s > 3 ? .62 : a.s > 1 ? .82 : 1; V.mouth = null; on(g, () => V.person({ ...a.p, ...lipsOf(say, a.p), p: at / n, blink, nod, flip: a.flip, id: a.p.id })); e.mouth = V.mouth; a.lamps = V.lamps.map(l => ({ ...l, x: l.x + x0, y: l.y + y0 })); V.lamps = was; a.frames.set(id, e); }
    const e = a.frames.get(id); if (!e) return; const go = walk && !k.shot.clear ? (t - len / 2) * (a.p.pose === "chay" ? 300 : 165) * Math.min(a.s, .7) * a.flip * (k.shot.view === "rong" || k.shot.view === "dam_dong" ? 1 : .25) : 0, breath = 1 + .0035 * Math.sin(t * 1.9 + a.i * 2);
    if (a.p.pose !== "nam" || a.s < 1) shade(a.x + go, a.y, 120 * a.s, .36); c.save(); c.translate(go, a.y); c.scale(1, breath); c.drawImage(e, x0, y0 - a.y); speak(e, say, a.p, x0, y0 - a.y); c.restore(); a.go = go;
  }
  function flame(x, y, s, t, i) {                                     // ngọn lửa phẳng ba màu, lay theo thời gian
    for (const [k, w, h] of [["#C9512A", 1, 1], ["#EC9A3A", .7, .74], ["#FADF92", .4, .46]]) { const f = n => Math.sin(t * (5.3 + n) + n * 2.1 + i) * w * s * .08, u = s * w * .42, v = s * h; c.beginPath(); c.moveTo(x - u, y); c.bezierCurveTo(x - u * 1.5, y - v * .4, x - u * .5 + f(1), y - v * .5, x - u * .45 + f(2), y - v * .82); c.quadraticCurveTo(x - u * .1, y - v * .62, x + f(3), y - v * 1.12); c.quadraticCurveTo(x + u * .3, y - v * .6, x + u * .55 + f(4), y - v * .76); c.bezierCurveTo(x + u * .6, y - v * .5, x + u * 1.5, y - v * .36, x + u, y); c.quadraticCurveTo(x, y + s * .07, x - u, y); c.fillStyle = k; c.fill(); }
  }
  const taper = (x, y, s, t, i) => { const w = s * .13, h = s * .42, f = Math.sin(t * 6 + i) * w * .25; for (const [k, z] of [["#E88B2E", 1], ["#FBE3A0", .6]]) { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - w * z * 1.3, y - h * .3 * z, x - w * z * .4 + f, y - h * .7 * z, x + f, y - h * z); c.bezierCurveTo(x + w * z * .5 + f, y - h * .6 * z, x + w * z * 1.3, y - h * .3 * z, x, y); c.fillStyle = k; c.fill(); } };
  const puff = (x, y, r, k, a) => glow(c, x, y, r, k, a);
  const GLOW = { cua: [1.5, "#E9A548", .75], nha: [1.4, "#D98A3C", .8], den: [1.9, "#F2BC66", 1], nen: [5, "#F0B45E", 1], lua: [3.2, "#F0953E", 1] };
  let dimmer, buffer;
  const frames = new Map();
  /* Hai mép tối dần và hạt giấy, vẽ một lần cho mỗi khổ. */
  function frame(W, H, still) {
    const id = W + "x" + H + still; if (frames.has(id)) return frames.get(id);
    const out = V.paper(W, H), g = out.getContext("2d"), e = g.createRadialGradient(W / 2, H * .48, Math.min(W, H) * .42, W / 2, H * .5, Math.max(W, H) * .66), grain = V.paper(1024); e.addColorStop(0, "rgba(22,12,10,0)"); e.addColorStop(1, `rgba(22,12,10,${still ? .62 : .5})`); g.fillStyle = e; g.fillRect(0, 0, W, H);
    on(grain.getContext("2d"), () => { V.c.fillStyle = V.weave("giay", 1); V.c.fillRect(0, 0, 1024, 1024); }); g.globalAlpha = .42; g.fillStyle = g.createPattern(grain, "repeat"); g.fillRect(0, 0, W, H); frames.set(id, out); return out;
  }
  function paint(k, t, len, say) {
    const { W, H, M, light, weather } = k.G, L = LIGHTS[light], [z0, z1, px, py] = own(MOVES, k.shot.move) || MOVES.dung, u = clamp(t / len), q = u * .7 + u * u * (3 - 2 * u) * .3, z = mix(z0, z1, q), [fx, fy] = k.focus, sparks = [];
    const place = d => { const y = 1 + (z - 1) * (.35 + .65 * d), a = (q - .5) * d; return [y, fx * (1 - y) + px * a, fy * (1 - y) + py * a]; };
    const lay = (l, dy = 0) => { const [y, x0, y0] = place(l.depth); c.drawImage(l.e, x0 + (l.x - M) * y, y0 + (l.y - M) * y + dy, l.e.width * y, l.e.height * y); for (const p of l.at) sparks.push({ ...p, x: x0 + p.x * y, y: y0 + p.y * y, s: p.s * y }); };
    const live = list => { for (const [i, p] of list.entries()) { const n = i + p.x; if (p.kind === "lua") flame(p.x, p.y, p.s, t, n); if (p.kind === "nen") taper(p.x, p.y, p.s, t, n); if (p.kind === "khoi") for (let j = 0; j < 7; j++) { const v = (t * .13 + j / 7) % 1; puff(p.x + Math.sin(v * 5 + n) * p.s * .4 + v * v * p.s * 2.4, p.y - v * p.s * 5.4, p.s * (.4 + v * 1.7), light === "dem" ? "#8089A0" : "#D8D2C4", .3 * Math.sin(v * Math.PI)); } if (p.kind === "khoi_huong") for (let j = 0; j < 2; j++) { c.globalAlpha = .4; c.strokeStyle = "#E5DDCB"; c.lineWidth = 3; c.beginPath(); for (let v = 0; v <= 1; v += .05) c.lineTo(p.x + Math.sin(v * 7 - t * 1.3 + j * 2) * p.s * (.2 + v), p.y - v * p.s * 8); c.stroke(); c.globalAlpha = 1; } } };
    k.layers.forEach(l => { const from = sparks.length; lay(l, l.bob ? Math.sin(t * 1.5 + l.bob * 2.4) * 2 : 0); live(sparks.slice(from)); });
    if (k.G.water) { const [a, b] = k.G.water; for (let i = 0; i < 26; i++) { const v = hash(i * 3) ** 1.4, w = mix(30, 170, v), s = Math.sin(t * .9 + i * 1.7); c.fillStyle = `rgba(245,236,210,${.1 + .12 * s})`; c.beginPath(); c.ellipse(hash(i * 7) * W + s * 14, mix(a + 8, b - 20, v), w * (.7 + .3 * s), mix(1, 4, v), 0, 0, TAU); c.fill(); } }
    const [y1, x1, y2] = place(1); c.save(); c.translate(x1, y2); c.scale(y1, y1); k.acts.forEach(a => (a.duo || a.pet ? creature : figure)(k, a, t, len, say)); c.restore(); const held = k.acts.flatMap(a => (a.lamps || []).map(p => ({ ...p, x: x1 + (p.x + (a.go || 0)) * y1, y: y2 + p.y * y1, s: p.s * y1 }))); live(held); sparks.push(...held);
    if (k.fore) { const from = sparks.length; lay(k.fore); live(sparks.slice(from)); }
    const wet = k.open && weather; if (wet === "suong") for (let i = 0; i < 9; i++) { const v = i / 8, x = ((hash(i * 9) * 1.7 + t * .01 * (1 + v)) % 1.7 - .35) * W; c.save(); c.translate(x, k.G.hor + (H - k.G.hor) * (v * .8 - .12)); c.scale(1, .2); glow(c, 0, 0, W * .42, light === "dem" ? "#93A0BC" : "#E9E4D6", .5); c.restore(); }
    // ánh sáng: một tờ nhỏ, tối đều rồi thêm từng quầng đèn, nhân lên cả khung
    dimmer ||= V.paper(320, 320); const g = dimmer.getContext("2d"), dark = light === "dem", f = 320 / W, fh = 320 / H; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.fillStyle = k.still && dark ? "#4E4A5C" : k.room ? L.room : L.all; g.fillRect(0, 0, 320, 320); g.setTransform(f, 0, 0, fh, 0, 0); g.globalCompositeOperation = "lighter";
    glow(g, fx, fy, W * .42, k.still ? "#7A6A50" : dark ? "#4A5270" : "#3A3222", dark ? .6 : .6);
    for (const [i, p] of sparks.entries()) { const w = own(GLOW, p.kind), flick = ["nen", "lua"].includes(p.kind) ? 1 + .05 * Math.sin(t * 9 + i * 3) + .035 * Math.sin(t * 14.3 + i) : 1; if (w && (dark || k.room || p.kind === "lua" || light !== "ngay")) glow(g, p.x, p.y, p.s * w[0] * flick + 50, w[1], w[2] * (dark || k.room ? .8 : .35) / (p.kind === "nen" ? Math.sqrt(sparks.filter(q => q.kind === "nen").length) * 1.15 : 1)); else if (p.kind === "troi" && k.room) glow(g, p.x, p.y + p.s * .6, p.s * 3, dark ? "#5A6E9C" : L.sky[2], .55); }
    c.globalCompositeOperation = "multiply"; c.drawImage(dimmer, 0, 0, W, H); c.globalCompositeOperation = "screen";
    for (const [i, p] of sparks.entries()) { if (["den", "nen", "lua"].includes(p.kind) && (dark || k.room)) glow(c, p.x, p.y - p.s * .1, p.s * (p.kind === "nen" ? 1.5 : .8) * (1 + .04 * Math.sin(t * 9 + i)), "#F3B45C", .42); if (p.kind === "troi" && k.room) { const w = p.s * .5, d = k.G.wall - p.y + 200, s = c.createLinearGradient(0, p.y, 0, p.y + d); s.addColorStop(0, fade(dark ? "#8FA4D0" : "#FFE9BE", .2)); s.addColorStop(1, fade("#FFE9BE", 0)); c.fillStyle = s; c.beginPath(); c.moveTo(p.x - w, p.y - w); c.lineTo(p.x + w, p.y - w); c.lineTo(p.x + w + d * .7, p.y + d); c.lineTo(p.x - w * 1.3 + d * .5, p.y + d); c.fill(); } }
    c.globalCompositeOperation = "source-over";
    if (wet === "mua" || wet === "giong") { c.lineCap = "round"; for (const [n, w, l, a, v] of [[90, 1.6, 40, .3, 1.5], [70, 2.6, 74, .36, 2]]) { c.strokeStyle = `rgba(222,230,232,${a})`; c.lineWidth = w; c.beginPath(); for (let i = 0; i < n; i++) { const m = (t * v * (.9 + .2 * hash(i)) + hash(i * 7 + n)) % 1, x = hash(i * 5 + n) * (W + 200) - m * 130, y = -l + m * (H + 2 * l); c.moveTo(x, y); c.lineTo(x - l * .13, y + l); } c.stroke(); } if (wet === "giong") for (const s of [1.7, 1.95]) { const a = t < s ? 0 : .3 * (1 - ease(t, s, .3)); if (a) { c.fillStyle = `rgba(226,232,250,${a})`; c.fillRect(0, 0, W, H); } } }
    if (wet === "tuyet") for (let i = 0; i < 170; i++) { const d = hash(i * 3), v = mix(.05, .16, d), m = (t * v + hash(i * 7)) % 1; c.fillStyle = `rgba(250,250,246,${mix(.45, .95, d)})`; c.beginPath(); c.arc((hash(i * 5) + Math.sin(t * .6 + i) * .014) * W, m * (H + 40) - 20, mix(2, 7.5, d * d), 0, TAU); c.fill(); }
    if (wet === "la_rung") for (let i = 0; i < 16; i++) { const v = mix(.07, .13, hash(i)), m = (t * v + hash(i * 7)) % 1, x = (hash(i * 5) + m * .22 - .1) * W + Math.sin(t * 1.4 + i) * 40, y = m * (H + 60) - 30; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.7 + i * 2) * 1.2 + i); c.fillStyle = ["#A8763A", "#8E5A34", "#B79A4E"][i % 3]; c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(0, -9, 14, 0); c.quadraticCurveTo(0, 9, -13, 0); c.fill(); c.restore(); }
    if (k.room && !k.still || light === "sang" || light === "chieu") for (let i = 0; i < 22; i++) { const x = (hash(i * 5) + t * .004 * (hash(i) - .5)) * W, y = (hash(i * 9) + Math.sin(t * .3 + i) * .02) * H * .9; c.fillStyle = `rgba(255,240,208,${.13 + .12 * Math.sin(t * .8 + i * 2)})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i * 3) * 2, 0, TAU); c.fill(); }   // bụi trong nắng
    c.drawImage(frame(W, H, !!k.still), 0, 0);
  }

  /* ---------- chữ ---------- */
  const font = (size, weight) => c.font = `${weight} ${size}px BVP`;
  function wrap(s, max) { const out = []; for (const w of s.split(" ").filter(Boolean)) { const next = out.length ? out[out.length - 1] + " " + w : w; if (out.length && c.measureText(next).width <= max) out[out.length - 1] = next; else out.push(w); } return out; }
  function caption(lines, tm, t) {
    let i = 0; while (i + 1 < tm.starts.length && t >= tm.starts[i + 1] - .05) i++; if (!tm.still && (t < tm.starts[i] - .05 || t > tm.ends[i] + .3) || !lines[i]) return;
    const { W, H, rows } = S; font(S.text, 700); let all = wrap(lines[i], S.safe); const pages = Math.ceil(all.length / rows);
    if (all.length > 1) for (let w = S.safe - 30; w > 200; w -= 30) { const next = wrap(lines[i], w); if (next.length > pages * rows) break; all = next; }      // chia đều chữ cho các trang
    const page = Array.from({ length: pages }, (_, k) => all.slice(k * rows, (k + 1) * rows)), total = all.join(" ").length, done = tm.still ? 0 : (t - tm.starts[i]) / (tm.ends[i] - tm.starts[i] || 1); let k = 0, past = 0; while (k + 1 < pages && done >= (past + page[k].join(" ").length) / total) past += page[k++].join(" ").length;
    const g = c.createLinearGradient(0, H * (rows > 1 ? .7 : .83), 0, S.caption + 40); g.addColorStop(0, "rgba(18,10,8,0)"); g.addColorStop(1, "rgba(18,10,8,.5)"); c.fillStyle = g; c.fillRect(0, H * (rows > 1 ? .7 : .83), W, H);
    c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 10; c.strokeStyle = "#1A100D"; c.fillStyle = "#FFF5DF"; page[k].forEach((l, n) => { const y = S.caption - (page[k].length - 1 - n) * S.text * 1.28; c.strokeText(l, W / 2, y); c.fillText(l, W / 2, y); });
  }
  /* Tên chương hoặc tên tác phẩm trên một vệt cọ, hiện vài giây đầu cảnh. */
  function heading(s, t, still) {
    if (!s.heading) return; const a = still ? 1 : ease(t, .4, .7) * (1 - ease(t, 4.6, .7)); if (!a) return; const { W, H } = S, x = W * .055, y = H * (W > H ? .1 : .13); c.save(); c.globalAlpha = a; font(60, 800); const big = wrap(s.heading, W * .8).slice(0, 2), w = Math.max(...big.map(l => c.measureText(l).width)), h = big.length * 72 + (s.sub ? 50 : 0);
    heading.pad ||= new Map(); const id = s.heading + (s.sub || "") + W; if (!heading.pad.has(id)) { const e = V.paper(w + 280, h + 140), was = V.n; V.seed(V.key(id)); on(e.getContext("2d"), () => { for (let i = 0; i < 26; i++) dab(e.width / 2 + rnd(-20, 20), e.height / 2 + rnd(-.5, .5) * (h + 30), e.width * rnd(.72, .95), rnd(26, 56), rnd(-.02, .02), pick(["#2A1B18", "#33211C", "#241614"]), .8); }); V.n = was; heading.pad.set(id, e); }
    c.drawImage(heading.pad.get(id), x - 110, y - 74); c.textAlign = "left"; c.fillStyle = "#F6E6C2"; big.forEach((l, i) => c.fillText(l, x, y + 48 + i * 72)); if (s.sub) { font(34, 500); c.fillStyle = "#D9BE8C"; c.fillText(s.sub, x + 2, y + big.length * 72 + 24); } c.restore();
  }

  /* ---------- phim ---------- */
  const TURN = .4;                                                  // giây hình cũ mờ sang hình mới
  /* Mỗi hình bắt đầu đúng lúc câu của nó được đọc. Nhiều hình cùng một câu thì chia đều câu đó. */
  function cuts(scene, tm, len) {
    const list = scene.shots || [], start = n => n <= 1 ? 0 : tm.still ? 0 : Math.max((tm.starts[n - 1] ?? len) - .18, 0);
    const out = list.map((shot, i) => { const same = list.filter(x => x.line === shot.line), from = start(shot.line), next = list.find(x => x.line > shot.line), to = next ? start(next.line) : len; return { shot, i, from: from + (to - from) * same.indexOf(shot) / same.length }; });
    if (out.length) out[0].from = 0; out.forEach((x, i) => x.to = out[i + 1]?.from ?? len); return out;
  }
  /* Ai nói trong một hình và khẩu hình lúc T. Không có thì hình vẽ như chưa từng có lời thoại. */
  function talk(scene, tm, at, x) {
    const lines = (scene.says || []).map(q => ({ who: q.who, from: tm.starts[q.line - 1], to: tm.ends[q.line - 1] })).filter(q => q.from < x.to + TURN && q.to > x.from); if (!tm.lips || !lines.length) return () => undefined;
    const speakers = new Set(lines.map(q => q.who)); return T => { const t = T - at, now = lines.find(q => t >= q.from - .05 && t <= q.to + .05); return { speakers, who: now?.who, lip: now ? Lips.at(tm, t) : 0 }; };
  }
  function reel(project, timings, fmt, first = 0) {
    let at = 0; const parts = []; timings.forEach((tm, i) => { const len = tm.frames ? tm.frames / 30 : 4, s = project.scenes[first + i]; for (const x of cuts(s, tm, len)) parts.push({ ...x, scene: s, n: first + i, from: at + x.from, to: at + x.to, talk: talk(s, tm, at, x) }); at += len; });
    const ready = new Map(), get = p => { if (!ready.has(p)) { if (ready.size > 2) ready.delete(ready.keys().next().value); ready.set(p, build(project, p.shot, fmt, `${p.n}-${p.i}`)); } return ready.get(p); };
    let starts = 0; const scenes = timings.map((tm, i) => { const from = starts; starts += tm.frames ? tm.frames / 30 : 4; return { tm, s: project.scenes[first + i], from }; });
    return { duration: at, faces: () => parts.length ? get(parts[0]).faces : [], draw(g, T) {
      S = SIZES[fmt]; const { W, H } = S; c = g; if (!parts.length) { c.fillStyle = "#2A1B18"; c.fillRect(0, 0, W, H); return; }
      let i = parts.length - 1; while (i && T < parts[i].from) i--; const p = parts[i], show = q => { const k = get(q); c = g; S = SIZES[fmt]; paint(k, T - q.from, q.to - q.from + TURN, q.talk(T)); }, k = T - p.from, old = parts[i - 1], close = old && p.scene.heading && p.scene !== old.scene;
      if (old && k < TURN && !close) { show(old); buffer ||= V.paper(W, H); if (buffer.width !== W) { buffer.width = W; buffer.height = H; } const b = buffer.getContext("2d"); const kk = get(p); c = b; S = SIZES[fmt]; paint(kk, k, p.to - p.from + TURN, p.talk(T)); c = g; c.globalAlpha = ease(k, 0, TURN); c.save(); c.drawImage(buffer, 0, 0); c.restore(); c.globalAlpha = 1; } else show(p);
      const next = parts[i + 1], dark = Math.max(close ? 1 - ease(k, 0, .5) : i ? 0 : 1 - ease(T, 0, .5), next && next.scene.heading && next.scene !== p.scene ? ease(T, p.to - .5, .5) : !next ? ease(T, p.to - .7, .7) : 0); if (dark && !timings[0].still) { c.fillStyle = `rgba(18,10,8,${dark})`; c.fillRect(0, 0, W, H); }
      const now = scenes.findLast(x => T >= x.from) || scenes[0]; heading(now.s, T - now.from, now.tm.still); caption(now.s.lines, now.tm, T - now.from);
    } };
  }
  function canvas(fmt, scale) { const { W, H } = SIZES[fmt], e = document.createElement("canvas"); e.width = W * scale; e.height = H * scale; e.style.display = "block"; return e; }
  window.VanHoc = {
    cuts, build,
    /* Một cảnh cho trang sửa, nửa cỡ. Không có timing thì hiện hình đầu tiên. */
    scene(project, index, fmt, timing) {
      const n = project.scenes[index].lines.length, svg = canvas(fmt, .5), x = svg.getContext("2d"), full = canvas(fmt, 1), film = reel(project, [timing || { starts: Array(n).fill(0), ends: Array(n).fill(0), still: true }], fmt, index);
      const draw = t => { film.draw(full.getContext("2d"), timing ? t : 1); x.drawImage(full, 0, 0, svg.width, svg.height); }; draw(1); return { svg, draw };
    },
    film(project, timings, fmt) { const svg = canvas(fmt, 1), x = svg.getContext("2d", { alpha: false }), film = reel(project, timings, fmt); return { svg, duration: film.duration, faces: film.faces, draw: T => film.draw(x, T) }; },
  };
})();
