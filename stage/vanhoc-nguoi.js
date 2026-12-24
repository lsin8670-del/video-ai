/* Người trong kiểu "Tóm tắt tác phẩm". Gốc toạ độ ở chân, người lớn cao khoảng 625, mặt quay sang phải.
   Tên trong OUTFITS, HAIRS, HATS, BEARDS, MARKS, POSES, MOODS phải khớp với vanhoc.py. */
(() => {
  const V = window.VH, { area, line, oval, tube, dim, lit, blend, mix, clamp, TAU, INK } = V;
  const SKIN = { nam: "#D9A67C", nu: "#E8C09A", tre: "#E6B78F", au: "#E9C3A2" };
  V.COLORS = { nau: "#7A5238", nau_nhat: "#A9825A", den: "#35302F", trang: "#E9DFC8", xam: "#8B8A83", cham: "#3C4C63", xanh_xam: "#62798A", reu: "#66704A", do_gach: "#A4503A", do_tham: "#7C2E2C", vang_dat: "#C2954B", tim: "#6B5370", hong: "#C98B82", kem: "#D8C49C" };
  const C = V.COLORS;
  // top: kiểu áo, len: gấu áo cách hông bao xa, wide: gấu rộng, sleeve: ống tay, legs: quần hay váy, bare: chân trần, extra: chi tiết riêng
  V.OUTFITS = {
    ao_nau: { len: 46, wide: 62, sleeve: 40, legs: "rong", leg: "den", bare: 1, front: "cai" }, coi_tran: { tran: 1, legs: "rong", leg: "nau", bare: 1, front: "that_lung" }, ao_rach: { len: 40, wide: 62, sleeve: 42, legs: "rong", leg: "xam", bare: 1, front: "phanh", torn: 1 },
    ao_dai_the: { len: 205, wide: 92, sleeve: 40, legs: "rong", leg: "trang", front: "cheo", shoes: "den" }, tu_than: { len: 190, wide: 84, sleeve: 36, legs: "vay", leg: "den", front: "yem", bare: 1 }, ao_ba_ba: { len: 58, wide: 60, sleeve: 38, legs: "rong", leg: "den", front: "cai", bare: 1 },
    linh_le: { len: 60, wide: 66, sleeve: 38, legs: "rong", leg: "trang", front: "dai_do", bare: 1 }, au_phuc: { len: 62, wide: 64, sleeve: 38, legs: "au", front: "ve", shoes: "den" },
    ao_khoac: { len: 190, wide: 104, sleeve: 42, legs: "au", leg: "xam", front: "ve", shoes: "den" }, duoi_tom: { len: 150, wide: 84, sleeve: 38, legs: "au", leg: "xam", front: "gile", shoes: "den", tail: 1 }, tho: { len: 66, wide: 70, sleeve: 48, legs: "au", leg: "nau", front: "cai", shoes: "nau" },
    vay_dam: { len: 0, sleeve: 44, legs: "dam", front: "co_ren" }, tap_de: { len: 0, sleeve: 42, legs: "dam", front: "tap_de" }, ao_choang: { len: 215, wide: 150, sleeve: 46, legs: "au", leg: "den", front: "choang", shoes: "den" },
    quan_phuc: { len: 70, wide: 72, sleeve: 38, legs: "au", leg: "trang", front: "cuc_vang", shoes: "den" }, tu_nhan: { len: 66, wide: 70, sleeve: 44, legs: "au", leg: "nau_nhat", front: "so", shoes: "nau" }, tu_si: { len: 282, wide: 118, sleeve: 48, legs: "au", leg: "den", front: "thanh_gia", shoes: "den" },
  };
  V.HAIRS = ["ngan", "roi", "bui", "van", "dai", "xoan", "hoi", "troc", "trai_dao"];
  V.HATS = ["khong", "non_la", "khan_dong", "khan_van", "mo_qua", "khan_ran", "non_dau", "mu_cao", "mu_luoi_trai", "mu_vay", "mu_rong", "mu_kepi", "khan_choang"];
  V.BEARDS = ["khong", "ria", "rau_dai", "quai_non", "lom_chom"];
  V.MARKS = ["seo", "nhan", "say", "xam_nguc", "lem", "gay_go", "sam"];
  // mày trong, mày ngoài, nâng mày, khoé miệng, độ mở mắt, mở miệng
  V.MOODS = { thuong: [0, 0, 0, 1, 1, 0], vui: [-1, 1, -3, 7, .8, 0], buon: [-6, 5, -1, -6, .72, 0], lo: [-6, 3, -4, -3, 1.12, 0], gian: [7, -5, 2, -5, .86, 0], so: [-7, 2, -7, -2, 1.4, .5], khoc: [-8, 5, -1, -7, .2, .35], het: [8, -6, 0, -3, .95, 1], trong: [0, 3, 0, -2, .6, 0], khinh: [3, -4, -3, 4, .6, 0] };
  /* Tay: [bàn tay x, y tính từ vai, khuỷu gập ra sau 1 hay ra trước -1]. n tay gần, f tay xa. p chạy 0-1 thành một vòng cử động. */
  const s1 = p => Math.sin(p * TAU), c1 = p => Math.cos(p * TAU);
  V.POSES = {
    dung: () => ({ n: [-14, 186, 1], f: [16, 184, 1] }), di: p => ({ n: [-6 - 44 * s1(p), 172, 1], f: [14 + 44 * s1(p), 172, 1], step: p, lean: .035 }), quay_lung: () => ({ n: [-10, 188, 1], f: [8, 188, 1], back: 1 }),
    noi: p => ({ n: [66, 88 + 7 * s1(p), 1], f: [30, 170, 1] }), chi: p => ({ n: [-14, 184, 1], f: [150, 22 + 4 * s1(p), 1], point: 1 }), gio_tay: p => ({ n: [-26, 176, 1], f: [76 + 9 * s1(p), -118 + 7 * c1(p), 1], lean: -.05, tilt: -.16, fist: 1 }),
    chui: p => ({ n: [-96, 96 + 8 * s1(p), 1], f: [112 + 8 * c1(p), -34 + 12 * s1(p), 1], lean: -.07 + .015 * s1(p), tilt: -.2, wide: 1 }), lao_dao: p => ({ n: [-84, 118 + 10 * s1(p), 1], f: [88, 92 - 10 * s1(p), 1], lean: .13 + .05 * s1(p), tilt: .1, step: .12 + .04 * s1(p), wide: 1 }),
    uong: p => ({ n: [-20, 178, 1], f: [58, -18 + 5 * s1(p), 1], tilt: -.22, grip: 1 }), cam: () => ({ n: [-14, 186, 1], f: [66, 92, 1], grip: 1 }), om: p => ({ n: [62, 96, 1], f: [58, 72 + 2 * s1(p), 1], tilt: .16, hug: 1 }), nghi: () => ({ n: [48, 104, 1], f: [16, -8, 1], tilt: .1, over: 1 }), om_dau: () => ({ n: [-14, -74, -1], f: [26, -78, 1], tilt: .2, lean: .06, over: 1 }),
    khoanh_tay: () => ({ n: [52, 92, 1], f: [-24, 100, 1], cross: 1 }), chap_tay: () => ({ n: [66, 78, 1], f: [68, 76, 1], tilt: .2 }), cui: () => ({ n: [22, 178, 1], f: [44, 176, 1], lean: .3, tilt: .26 }), lam: p => ({ n: [54, 134 - 30 * s1(p), 1], f: [86, 96 - 44 * s1(p), 1], lean: .24 - .1 * s1(p), grip: 1, tool: 1, wide: 1 }),
    ngoi: () => ({ n: [58, 142, 1], f: [84, 138, 1], sit: 1 }), ngoi_dat: () => ({ n: [66, 118, 1], f: [88, 104, 1], sit: 2, tilt: .1 }), quy: () => ({ n: [62, 90, 1], f: [66, 86, 1], sit: 3, tilt: .14 }), guc: () => ({ n: [44, 96, 1], f: [60, 66, 1], sit: 2, tilt: .62, lean: .22 }), nam: () => ({ n: [18, 168, 1], f: [30, 172, 1], lie: 1 }), bi_troi: () => ({ n: [-40, 150, -1], f: [-22, 152, -1], tilt: .16, bound: 1 }), chay: p => ({ n: [40 - 80 * s1(p), 104, 1], f: [40 + 80 * s1(p), 100, 1], step: p, lean: .2, run: 1 }),
  };
  const MOVING = ["di", "chay"];
  V.frames = pose => MOVING.includes(pose) ? 24 : ["chui", "gio_tay", "lao_dao", "lam", "noi", "chi", "om", "uong"].includes(pose) ? 16 : 1;

  function joint([x0, y0], [x1, y1], a, b, bend) {
    const dx = x1 - x0, dy = y1 - y0, d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 1, a + b - 1), k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(a * a - k * k, 0)), l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    return [[x0 + ux * k - uy * h * bend, y0 + uy * k + ux * h * bend], [x0 + ux * d, y0 + uy * d]];
  }
  V.joint = joint;
  const thin = (pts, w = 2.6, k = INK, a = .7) => { V.c.globalAlpha *= a; line(pts, w, k, .5); V.c.globalAlpha = Math.min(1, V.c.globalAlpha / a); };

  /* ---------- đầu ---------- */
  function head(o, L) {
    const { skin, girl, kid, old } = L, m = V.MOODS[o.mood] || V.MOODS.thuong, marks = o.marks || [], dark = blend(skin, "#6B2E22", .34), hair = L.hair, has = k => marks.includes(k), hat = o.hat || "khong", shut = o.blink || m[4] < .3;
    const wraps = ["mo_qua", "khan_choang"].includes(hat), slim = has("gay_go") ? 5 : 0;
    // tóc phía sau
    if (!wraps) {
      if (o.hair === "dai") area([[-36, -46], [-62, -6], [-64, 60], [-74, 132], [-34, 146], [6, 120], [2, 20], [10, -40]], hair, { tex: 1, turn: 80 });
      if (o.hair === "bui" && !["khan_van", "khan_dong"].includes(hat)) oval(-54, 4, 23, 25, hair, { tex: 1 });
      if (o.hair === "roi") area([[-20, -62], [-46, -56], [-58, -36, 1], [-55, -20], [-64, -2, 1], [-55, 8], [-60, 30, 1], [-46, 26], [-42, 44, 1], [-20, 30], [0, -30]], hair, { tex: 1, turn: 70 });
      if (o.hair === "xoan") area([[-22, -62], [-58, -46], [-66, -10], [-62, 32], [-70, 62], [-44, 74], [-26, 50], [-10, 0]], hair, { tex: 1, turn: 60 });
    }
    if (o.back) {                                                   // nhìn từ sau lưng: chỉ thấy tóc, gáy
      area([[-44, -34], [-10, -62], [30, -54], [48, -14], [40, 28], [12, 48], [-20, 46], [-46, 14]], o.hair === "troc" ? skin : hair, { tex: 1, turn: 70, dark: [0, -50, 0, 60, .3] });
      for (const e of [-1, 1]) oval(2 + e * 46, 2, 8, 13, skin, { line: 3 }); return cover(o, L, hat);
    }
    const own = V.hash(V.key(o.id ?? "x")), own2 = V.hash(V.key(o.id ?? "x") + 5), jaw = (girl ? 0 : kid ? -3 : 4) + (own - .5) * 7, nose = (own2 - .5) * 7;   // mỗi người một khuôn mặt
    area([[-40, -34], [-8, -60], [32, -50], [46, -20], [45, 6], [43 - slim, 28], [34 - slim, 48 + jaw], [18, 60 + jaw], [2, 58 + jaw], [-20, 42], [-38, 18], [-46, -8]], skin, { tex: .35, line: 4, cut: [[[[-60, -70], [-22, -60], [-26, -8], [-20, 20], [4, 44], [20, 62], [0, 90], [-70, 60]], .17, "#5A2418"], ...(slim ? [[[[6, 20], [26, 26], [22, 46], [8, 48], [-8, 32]], .2, "#5A2418"]] : [])] });
    if (has("say")) for (const [x, y, r, a] of [[3, 20, 20, .5], [38, 18, 13, .45], [32, 16, 11, .5]]) V.glow(V.c, x, y, r, "#B2402E", a);
    else if (girl || kid) for (const [x, y, r] of [[4, 20, 18], [37, 18, 11]]) V.glow(V.c, x, y, r, "#C2553E", .34);
    if (!wraps) { oval(-34, 6, 9, 14, skin, { line: 3.4, tex: .2 }); thin([[-37, 0], [-31, 4], [-34, 12]], 2.2, dark, 1); }
    // mắt: mi trên đậm, lòng trắng hẹp
    const wide = m[4] * (girl || kid ? 1.12 : 1);
    for (const [x, w, e] of [[7, 10, -1], [34, 8, 1]]) {
      const y = -2, h = 4.9 * wide;
      if (shut) line([[x - w, y + 1], [x, y + 5], [x + w, y + 1]], 3.6, INK, .3);
      else { area([[x - w, y + 1, 1], [x - w * .3, y - h], [x + w * .5, y - h * .9], [x + w, y + 1, 1], [x + w * .3, y + h * .55], [x - w * .4, y + h * .5]], has("say") ? "#EFCDB8" : "#F4EAD8", { tex: 0, line: 0, shake: .2 }); V.c.fillStyle = "#231713"; V.c.beginPath(); V.c.ellipse(x + 2.2 + (o.gaze || 0) * 2, y - .4 + (m[4] < .8 ? 1 : 0), 4.3, Math.min(5.2, h), 0, 0, TAU); V.c.fill(); V.c.fillStyle = "#FFF6E6"; V.c.beginPath(); V.c.arc(x + 3.6, y - 2.2, 1.3, 0, TAU); V.c.fill(); line([[x - w - 1.5, y + 2], [x - w * .3, y - h], [x + w * .5, y - h * .9], [x + w + 1, y + 1]], girl ? 4.4 : 3.6, INK, .3); if (old || has("gay_go") || has("say")) thin([[x - w * .7, y + 8], [x, y + 10], [x + w * .7, y + 7]], 2, dark, .9); }
      const by = -19 + m[2] + (girl ? -1 : 0), near = e < 0; line(near ? [[x - 13, by + m[1]], [x, by - 3], [x + 11, by + m[0]]] : [[x - 9, by + m[0]], [x, by - 3], [x + 9, by + m[1]]], girl ? 3.4 : kid ? 3.4 : 6, old ? "#8C857A" : dim(hair, .2), .4);
    }
    line([[24, -8], [31 + nose * .5, 10], [35 + nose, 18 + nose * .4], [27, 22 + nose * .3], [22, 20]], 3, dark, .3);
    const y = 38 + (girl ? -2 : 0), blank = o.lips === "trong", open = o.lips === undefined ? Math.max(m[5], o.talk || 0) : 0;   // lips: "trong" để miệng cho V.speak vẽ, 0 là ngậm miệng nghe
    if (blank) V.mouth = { at: V.c.getTransform(), y: ["rau_dai", "quai_non"].includes(o.beard) ? 40 : y + (o.beard === "ria" ? 2 : 0), curve: m[3], bearded: ["ria", "rau_dai", "quai_non"].includes(o.beard), girl, kid, skin, dark };
    else if (open) { area([[6, y - 4], [18, y - 7], [32, y - 4], [31, y + 5 + open * 9], [19, y + 9 + open * 11], [8, y + 4 + open * 8]], "#551A18", { tex: 0, line: 2.8, shake: .3 }); if (open > .6) area([[10, y - 3], [19, y - 5], [29, y - 3], [28, y + 1], [12, y + 1]], "#EFE3CC", { tex: 0, line: 0, shake: .2 }); }
    else { line([[8, y - m[3] * .55], [19, y + m[3] * .75 + 1], [31, y - m[3] * .55]], girl ? 4 : 3.4, girl ? "#8E3A32" : "#5E2A22", .3); if (!kid) thin([[15, y + 8], [24, y + 8]], 2, dark, .6); }
    if (m[3] < -4 || old) thin([[-1, 24], [3, 32], [2, 40]], 2, dark, .8);
    if (o.mood === "khoc") for (const [x, l] of [[6, 26], [35, 20]]) { V.c.globalAlpha *= .8; line([[x, 4], [x + 1, 4 + l * .5], [x - 1, 4 + l]], 3.6, "#BFD8DF", .3); V.c.globalAlpha = Math.min(1, V.c.globalAlpha / .8); }
    if (o.mood === "lo" || o.mood === "so") thin([[10, -36], [20, -38], [30, -36]], 2, dark, .8);
    if (old || has("nhan")) { thin([[0, -38], [16, -41], [34, -37]], 2.2, dark, .9); thin([[4, -31], [18, -33], [32, -30]], 2, dark, .8); thin([[-10, 2], [-17, -1]], 2, dark, .9); thin([[-10, 6], [-18, 8]], 2, dark, .9); thin([[-4, 30], [0, 42]], 2, dark, .7); }
    if (has("lem")) { V.c.globalAlpha *= .3; oval(-8, 28, 12, 7, "#3A281E", { line: 0 }); oval(14, -34, 12, 5, "#3A281E", { line: 0 }); V.c.globalAlpha = Math.min(1, V.c.globalAlpha / .3); }
    if (has("seo")) for (const [a, b, q] of [[[-16, 8], [8, 32], 3], [[-2, -34], [12, -14], 2], [[30, 24], [40, 40], 1]]) { line([a, [(a[0] + b[0]) / 2 + 2, (a[1] + b[1]) / 2 - 1], b], 4.6, "#8E3B30", .5); for (let i = 1; i <= q; i++) { const t = i / (q + 1), x = mix(a[0], b[0], t), z = mix(a[1], b[1], t); line([[x - 4, z + 4], [x + 5, z - 4]], 2.4, "#6E2A22", .2); } }
    // râu
    const grey = old ? "#BFB7A8" : dim(hair, .1);
    if (o.beard === "ria") area([[6, 30], [20, 25], [34, 29], [40, 36, 1], [28, 33], [20, 31], [10, 34], [-1, 38, 1]], grey, { line: 2, tex: .6 });
    if (o.beard === "rau_dai") { area([[-16, 32], [0, 44], [8, 33], [20, 28], [33, 32], [39, 42], [36, 74], [22, 104, 1], [6, 84], [-10, 58]], grey, { line: 3, turn: 85 }); if (!blank) line([[9, 40], [19, 42], [30, 40]], 3, "#5E2A22", .3); }
    if (o.beard === "quai_non") { area([[-40, 2], [-28, 14], [-14, 34], [4, 44], [8, 32], [20, 27], [33, 31], [42, 34], [36, 58], [18, 70], [0, 66], [-24, 48], [-42, 22]], grey, { line: 3, turn: 70 }); if (!blank) line([[9, 40], [19, 42], [30, 40]], 3.4, "#7A3A30", .3); }
    if (o.beard === "lom_chom") { V.c.globalAlpha *= .6; for (let i = 0; i < 26; i++) { const x = V.rnd(-22, 38), z = V.rnd(28, 58); if (z > 58 - Math.abs(x - 12) * .4 || Math.abs(z - 38) < 5 && x > 5) continue; line([[x, z], [x - 1, z + 5]], 2.2, grey, .2); } V.c.globalAlpha = Math.min(1, V.c.globalAlpha / .6); }
    // tóc phía trước
    if (!wraps) {
      if (o.hair === "troc") { V.c.globalAlpha *= .16; area([[-44, -10], [-42, -36], [-8, -62], [32, -52], [44, -28], [20, -40], [-14, -38], [-30, -14]], hair, { line: 0 }); V.c.globalAlpha = Math.min(1, V.c.globalAlpha / .16); if (has("seo")) line([[-14, -52], [0, -44], [6, -50]], 4, "#8E3B30", .4); }
      else if (o.hair === "hoi") area([[-47, 10], [-52, -14], [-44, -38], [-26, -50], [-30, -28], [-27, -4], [-33, 4], [-34, 20]], hair, { tex: 1, turn: 70, line: 3.4 });
      else if (o.hair === "roi") area([[-46, 14, 1], [-53, -20], [-56, -36, 1], [-42, -50], [-34, -66, 1], [-14, -64], [4, -73, 1], [18, -63], [36, -63, 1], [42, -46], [53, -34, 1], [47, -16], [47, 2, 1], [36, -20], [30, -8, 1], [18, -30], [8, -10, 1], [-4, -32], [-18, -12, 1], [-24, -26], [-30, -4]], hair, { tex: 1, turn: 60, line: 3.6 });
      else if (o.hair === "trai_dao") { area([[-46, 6], [-52, -24], [-34, -58], [6, -70], [40, -52], [49, -22], [47, -8], [38, -34], [14, -44], [-14, -36], [-28, -12], [-32, 4]], hair, { tex: 1, turn: 50, line: 3.6 }); }
      else if (o.hair === "xoan") area([[-50, 18], [-60, -8], [-54, -34], [-36, -56], [-4, -72], [34, -62], [54, -34], [50, -8], [42, -20], [30, -34], [12, -30], [-6, -38], [-22, -18], [-32, -6], [-34, 14]], hair, { tex: 1, turn: 40, line: 3.6 });
      else if (girl || ["bui", "dai", "van"].includes(o.hair)) area([[-48, 16], [-54, -14], [-44, -48], [-8, -70], [34, -58], [50, -26], [48, 0], [40, -26], [17, -46], [-6, -34], [-26, -14], [-34, 12]], hair, { tex: 1, turn: 50, line: 3.6 });
      else area([[-46, 4], [-52, -22], [-38, -56], [0, -70], [38, -54], [49, -24], [46, -12], [36, -34], [20, -38], [2, -42], [-16, -34], [-26, -12], [-32, 0]], hair, { tex: 1, turn: 40, line: 3.6 });
    }
    cover(o, L, hat);
  }
  /* Miệng của người đang nói, vẽ từng khung hình lên hình người đã vẽ sẵn. m là chỗ của miệng V.person để lại trong V.mouth, lip là khẩu hình, 0 là ngậm. */
  V.speak = (m, lip) => {
    const c = V.c, { a, b, c: q, d, e, f } = m.at, drop = lip ? lip[0] : 0; c.save(); c.transform(a, b, q, d, e, f); c.translate(19.5, m.y);
    const lips = blend(m.skin, m.girl ? "#A23B35" : "#8C4638", m.girl ? .62 : .42), ink = m.girl ? "#7A2C27" : "#4E221C";
    if (lip) Lips.paint(c, Lips.shape(lip, 12.5, m.kid ? 17 : 20, -m.curve * .4), { ink, line: 1.8, shut: 3, lip: lips, rim: m.girl ? 2.4 : 1.8, hole: "#4A1614", teeth: "#EFE3CC", tongue: "#A8483F" });
    else { c.lineCap = "round"; c.strokeStyle = m.girl ? "#8E3A32" : "#5E2A22"; c.lineWidth = m.girl ? 4 : 3.4; c.beginPath(); c.moveTo(-11.5, -m.curve * .55); c.quadraticCurveTo(0, m.curve * 1.6 + 2, 11.5, -m.curve * .55); c.stroke(); }
    if (!m.kid && !m.bearded) { c.globalAlpha = .6; c.strokeStyle = m.dark; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, 8 + drop * 15); c.lineTo(4.5, 8 + drop * 15); c.stroke(); }
    c.restore();
  };
  /* ---------- mũ, khăn ---------- */
  function cover(o, L, hat) {
    const main = L.hatc, back = o.back;
    if (hat === "non_la") { area([[-112, -26, 1], [-58, -66], [0, -112, 1], [62, -70], [116, -30, 1], [40, -16], [-40, -14]], "#D9BE85", { tex: 1, turn: 8, cut: [[[[-130, -10], [-60, -40], [10, -112], [-20, -30], [-10, 0]], .16]] }); for (const k of [.3, .55, .8]) thin([[mix(0, -112, k), mix(-112, -26, k) - 3], [2, mix(-112, -20, k) + 6], [mix(0, 116, k), mix(-112, -30, k) - 3]], 2, "#7A5C33", .7); thin([[-34, -16], [-26, 40], [10, 66]], 3, "#8E3B40", .8); }
    if (hat === "non_dau") { area([[-66, -24, 1], [-46, -48], [0, -74, 1], [46, -50], [70, -28, 1], [0, -18]], "#C9A565", { tex: 1 }); oval(0, -74, 7, 6, "#9A3A2C", { line: 3 }); thin([[-40, -34], [0, -30], [46, -36]], 6, "#9A3A2C", 1); }
    if (hat === "khan_dong") { area([[-52, -20], [-56, -44], [-30, -68], [10, -74], [46, -58], [56, -34], [48, -18], [30, -34], [0, -40], [-30, -32]], "#2B2830", { tex: 1, turn: 10 }); for (const d of [0, 10, 20]) thin([[-50, -30 - d * .6], [-10, -48 - d], [24, -48 - d], [51, -32 - d * .8]], 2.4, "#6A6470", .8); area([[-28, -64], [4, -82], [30, -68], [6, -62]], back ? "#2B2830" : L.hair, { line: 3 }); }
    if (hat === "khan_van") { area([[-56, -8], [-62, -36], [-36, -64], [6, -74], [46, -58], [58, -32], [48, -22], [16, -48], [-16, -42], [-40, -14]], main || "#2F2A33", { tex: 1, turn: 20 }); for (const [a, b] of [[-44, -52], [-16, -64], [16, -66], [40, -52]]) thin([[a - 6, b - 4], [a + 8, b + 16]], 2.6, "#0F0C10", .6); }
    if (back && ["mo_qua", "khan_choang"].includes(hat)) return void area([[-50, 78], [-62, 24], [-60, -30], [-34, -68], [4, hat === "mo_qua" ? -88 : -76, hat === "mo_qua" ? 1 : 0], [42, -66], [60, -28], [60, 26], [50, 78], [0, 96]], main || (hat === "mo_qua" ? "#33303A" : C.do_gach), { tex: 1, turn: 70, dark: [-50, 0, 60, 0, .3] });
    if (hat === "mo_qua") { area([[-40, 62], [-60, 30], [-62, -24], [-40, -60], [0, -84, 1], [40, -62], [56, -26], [50, -6], [36, -36], [10, -46], [-12, -30], [-24, 6], [-6, 44], [14, 66], [6, 84], [-20, 80]], main || "#33303A", { tex: 1, turn: 60, cut: [[[[-80, -80], [-40, -60], [-44, 20], [-20, 70], [-80, 90]], .25]] }); thin([[-6, -72], [-34, -40], [-42, 10]], 2.6, "#0F0C10", .5); thin([[14, 70], [30, 82], [44, 78]], 7, main || "#33303A", 1); }
    if (hat === "khan_choang") { area([[-44, 84], [-62, 34], [-62, -22], [-36, -62], [4, -74], [42, -58], [54, -24], [48, -4], [38, -34], [8, -48], [-16, -28], [-26, 10], [-8, 48], [16, 66], [10, 92], [-16, 98]], main || C.do_gach, { tex: 1, turn: 60, cut: [[[[-80, -80], [-40, -60], [-44, 20], [-20, 70], [-80, 90]], .22]] }); thin([[-50, -10], [-40, 40], [-14, 78]], 2.6, INK, .5); }
    if (hat === "khan_ran") { area([[-52, -14], [-56, -36], [-10, -58], [44, -48], [54, -28], [46, -18], [0, -40]], main || "#8A4438", { tex: 1 }); area([[-50, -18, 1], [-74, 6, 1], [-62, 20, 1], [-44, -8]], main || "#8A4438", { line: 3 }); }
    if (hat === "mu_cao") { area([[-42, -44, 1], [-46, -136, 1], [2, -142], [46, -134, 1], [42, -44, 1]], "#312C33", { tex: 1, turn: 80, dark: [40, 0, -50, 0, .4] }); area([[-42, -62, 1], [42, -62, 1], [42, -48, 1], [-42, -48, 1]], "#6E3330", { line: 0 }); area([[-74, -44], [-40, -52], [0, -48], [44, -52], [78, -46], [44, -34], [-40, -32]], "#312C33", { tex: 1 }); }
    if (hat === "mu_luoi_trai") { area([[-52, -22], [-60, -46], [-24, -72], [22, -74], [52, -54], [50, -32], [0, -36]], main || "#5D5A55", { tex: 1, turn: 20 }); area([[14, -40], [52, -46], [76, -28, 1], [52, -26], [20, -30]], dim(main || "#5D5A55", .3), { tex: 1 }); }
    if (hat === "mu_vay") { area([[-34, 40], [-66, 12], [-72, -34], [-40, -74], [14, -88], [58, -68], [64, -34], [56, 2], [40, -40], [8, -52], [-18, -30], [-26, 8], [-10, 46]], main || C.kem, { tex: 1, turn: 50, cut: [[[[-90, -90], [-44, -70], [-48, 10], [-30, 60], [-90, 60]], .2]] }); thin([[-52, -52], [-46, -10], [-26, 32]], 7, C.do_tham, .9); line([[-8, 48], [10, 72], [2, 96]], 6, C.do_tham); line([[10, 72], [26, 92]], 6, C.do_tham); }
    if (hat === "mu_rong") { area([[-40, -44], [-42, -84], [-14, -100], [10, -92], [34, -98], [46, -72], [44, -42]], main || "#5A4636", { tex: 1 }); area([[-102, -40], [-50, -56], [0, -50], [50, -58], [100, -48], [58, -30], [0, -30], [-58, -28]], main || "#5A4636", { tex: 1 }); thin([[-42, -56], [0, -50], [46, -56]], 6, "#2A1E19", .8); }
    if (hat === "mu_kepi") { area([[-44, -30, 1], [-40, -88, 1], [2, -96], [44, -84, 1], [48, -32, 1], [0, -40]], main || C.cham, { tex: 1 }); area([[12, -40], [50, -42], [68, -26, 1], [44, -26]], "#262024", {}); thin([[-42, -46], [0, -52], [46, -46]], 7, "#C09A4A", 1); oval(20, -68, 7, 8, "#C9A24E", { line: 2.6 }); }
  }

  /* ---------- tay, bàn tay ---------- */
  function hand(x, y, turn, o, L, kind) {
    const c = V.c; c.save(); c.translate(x, y); c.rotate(turn);
    if (kind === "nam") { area([[-13, -4], [-9, 13], [6, 17], [15, 8], [14, -8], [0, -12]], L.skin, { tex: .3, line: 3.4 }); thin([[2, 14], [3, 5]], 2, INK, .6); thin([[8, 12], [9, 4]], 2, INK, .6); }
    else if (kind === "chi") { area([[-10, -6], [-9, 14], [-3, 18], [-1, 40], [6, 40], [7, 16], [13, 8], [11, -8]], L.skin, { tex: .3, line: 3.2 }); }
    else { area([[-11, -6], [-12, 14], [-7, 30], [3, 34], [10, 26], [12, 10], [19, 16], [21, 8], [11, -7]], L.skin, { tex: .3, line: 3.2 }); thin([[-3, 18], [-2, 30]], 2, INK, .5); thin([[4, 18], [4, 30]], 2, INK, .5); }
    c.restore();
  }
  function arm(o, L, P, near) {
    const F = L.F, reach = L.girl || L.kid ? 0 : 6, at = [near ? -36 - reach : 34 + reach, L.sh + 21], spec = near ? P.n : P.f, goal = P.reach?.[near ? "n" : "f"], want = goal ? L.inner(goal) : [at[0] + spec[0] * L.k, at[1] + spec[1] * L.k], [j, h] = joint(at, want, 98 * L.k, 94 * L.k, spec[2]);
    const w = F.sleeve || 34, wide = ["ao_dai_the", "tu_than", "vay_dam", "tu_si", "ao_choang"].includes(o.outfit), up = [(j[0] + at[0]) / 2, (j[1] + at[1]) / 2], d = Math.hypot(h[0] - j[0], h[1] - j[1]) || 1, u = [(h[0] - j[0]) / d, (h[1] - j[1]) / d], cuff = F.tran ? null : F.torn ? [j[0] + u[0] * 34, j[1] + u[1] * 34] : [h[0] - u[0] * 8, h[1] - u[1] * 8];
    const shade = near ? 0 : .22, turn = Math.atan2(u[1], u[0]) - Math.PI / 2;
    const bare = (a, b, c0) => area(tube([a, b, c0], [F.tran ? 36 : 24, 26, 18], F.tran), L.skin, { tex: .4, line: 3.8, dark: [a[0], a[1], c0[0], c0[1], .1 + shade] });
    const blendIn = k => { if (near || L.over) V.oval(at[0] + (near ? 13 : -13), at[1] + 2, 15, 17, k, { line: 0, tex: .5, turn: 60 }); };   // xoá nét ở chỗ tay nối vào vai
    if (F.tran || F.torn) { bare(at, j, h); if (F.tran) blendIn(L.skin); }
    const kind = o.grip || P.grip && !near || P.fist && !near || P.bound ? "nam" : P.point && !near ? "chi" : "xoe"; hand(h[0], h[1], turn, o, L, kind);
    if (cuff) { area(tube([at, up, j, cuff], [w + 2, w + 3, w - 1, wide ? w + 13 : w - 6], 1), L.top, { tex: .9, turn: 60, line: 4, cut: [[tube([[at[0] - 14, at[1]], [j[0] - 14, j[1] + 4], [cuff[0] - 12, cuff[1] + 6]], [16, 18, 16]), .18 + shade]] }); blendIn(L.top); if (u[1] > -.5) thin([[j[0] - u[0] * 4 + 8, j[1] - 10], [j[0] - 4, j[1] + 2]], 2.6); if (["au_phuc", "ao_khoac", "duoi_tom", "vay_dam"].includes(o.outfit)) { const q = [cuff[0] + u[0] * 3, cuff[1] + u[1] * 3]; area(tube([[cuff[0] - u[0] * 4, cuff[1] - u[1] * 4], q], [w - 4, w - 6]), "#E9DFC8", { line: 3 }); } if (F.torn) for (const e of [-9, 2, 10]) thin([[cuff[0] + e, cuff[1] - 2], [cuff[0] + e + 2, cuff[1] + 12]], 3, L.top, 1); }
    if (goal) V.hands[near ? "n" : "f"] = L.outer(h); return { h, turn, u };
  }

  /* ---------- chân ---------- */
  function legs(o, L, P, hip) {
    const F = L.F, col = L.leg, kids = L.k, foot = (x, y, turn, dark) => { const c = V.c; c.save(); c.translate(x, y); c.rotate(turn); if (F.bare) { area([[-12, -14], [-14, -2], [-4, 1], [30, 1], [36, -5], [18, -11], [8, -16]], L.skin, { tex: .3, line: 3.4, dark: [0, -14, 0, 4, dark] }); } else area([[-14, -20], [-16, -1, 1], [34, -1, 1], [38, -9], [18, -15], [10, -22]], C[F.shoes] || "#35302F", { line: 3.6 }); c.restore(); };
    const one = i => {
      const near = i === 1; let x = (near ? -27 : 22) * (P.wide ? 1.9 : 1), y = 0, turn = 0, bend = -1;
      if (P.step !== undefined) { const p = ((P.step + (near ? 0 : .5)) % 1 + 1) % 1, on = p < .5, R = P.run ? 92 : 58; x = on ? mix(R, -R, p * 2) : mix(-R, R, (p - .5) * 2); y = on ? 0 : -Math.sin((p - .5) * TAU) * (P.run ? 56 : 26); turn = on ? 0 : .35 * Math.sin((p - .5) * TAU); }
      let a = [near ? -16 : 14, hip - 4], b = [x, y - 14];
      if (P.sit === 4) { if (!near) return; b = [48, hip + 206]; turn = .2; } if (P.sit === 5) { b = [near ? 44 : 70, -14]; }
      if (P.sit === 1) { b = [near ? 92 : 112, -14]; } if (P.sit === 2) { b = [near ? 86 : 118, -14]; } if (P.sit === 3) { b = [near ? -96 : -70, -14]; bend = -1; }
      let [j, e] = P.sit === 1 ? [[a[0] + 112 * kids, hip - 2], [b[0] + 4, -14]] : P.sit === 2 ? [[near ? 74 : 104, hip - 92], b] : P.sit === 3 ? [[near ? 28 : 52, -14], b] : P.sit === 4 ? [[72, hip + 66], b] : P.sit === 5 ? [[near ? 92 : 112, hip - 58], b] : joint(a, b, 146 * kids, 146 * kids, bend);
      const wide = F.legs === "rong", W = wide ? [58, 54, 58] : [52, 42, 34], short = F.bare ? .72 : wide ? .95 : .98, end = [mix(j[0], e[0], short), mix(j[1], e[1], short)];
      if (F.bare) area(tube([[mix(j[0], e[0], .5), mix(j[1], e[1], .5)], e], [24, 17]), L.skin, { tex: .4, line: 3.6, dark: [0, e[1] - 60, 0, e[1], near ? .08 : .28] });
      foot(e[0], e[1] + 14, P.sit === 3 ? 1.2 : turn, near ? .1 : .3);
      area(tube([a, [(a[0] + j[0]) / 2, (a[1] + j[1]) / 2], j, end], [W[0], W[0] - 2, W[1], W[2]]), col, { turn: 78, line: 4, cut: [[tube([[a[0] - 20, a[1]], [j[0] - 20, j[1]], [end[0] - 20, end[1] + 4]], [22, 24, 26]), near ? .2 : .42], ...(near ? [] : [[[[-400, -900], [400, -900], [400, 100], [-400, 100]], .22]])] });
      if (F.torn) for (const q of [-14, 0, 12]) thin([[end[0] + q, end[1] - 4], [end[0] + q + 2, end[1] + 12]], 3.4, col, 1);
      thin([[j[0] + 10, j[1] - 8], [j[0] - 6, j[1] + 6]], 2.6);
    };
    one(0); one(1);
  }
  function skirt(o, L, P, hip) {
    const big = L.F.legs === "dam", col = big ? L.top : L.leg, w = big ? 146 : 62, sway = P.step === undefined ? 0 : s1(P.step) * 12, hem = big ? -8 : -44;
    if (P.sit === 4) {                                                  // ngồi một bên trên lưng con vật
      for (const x of [64, 84]) { area(tube([[x, hip + 130], [x + 2, hip + 196]], [22, 16]), L.skin, { line: 3.4, tex: .3 }); area([[x - 12, hip + 194], [x - 14, hip + 208], [x + 28, hip + 210], [x + 32, hip + 203], [x + 10, hip + 192]], L.F.bare ? L.skin : "#35302F", { line: 3.4 }); }
      area([[-44, hip - 30, 1], [40, hip - 32, 1], [96, hip - 8], [118, hip + 50], [112, hip + 160, 1], [40, hip + 164, 1], [16, hip + 66], [-38, hip + 34], [-58, hip]], col, { turn: 84, line: 4.4, dark: [90, hip, 0, hip + 160, .3] }); for (const x of [30, 62]) thin([[x - 30, hip], [x + 10, hip + 40], [x + 14, hip + 150]], 3, INK, .5); return;
    }
    if (!big || P.sit) { const c = V.c; for (const x of P.sit === 1 ? [96, 118] : P.sit ? [70, 100] : [-18, 20]) { if (!big) area(tube([[x, hem - 20], [x, -14]], [22, 16]), L.skin, { line: 3.4, tex: .3 }); area([[x - 12, -14], [x - 14, 0], [x + 30, 0], [x + 34, -6], [x + 10, -16]], L.F.bare ? L.skin : "#35302F", { line: 3.4 }); } }
    const s = P.sit, pts = s === 1 ? [[-44, hip - 30, 1], [40, hip - 32, 1], [128, hip - 16], [150, hip + 40], [146, hem, 1], [70, hem + 4, 1], [50, hip + 60], [-40, hip + 34], [-60, hip]] : s ? [[-46, hip - 30, 1], [40, hip - 30, 1], [116, hip - 40], [150, -30], [140, -4, 1], [-90, -4, 1], [-92, -40]] : [[-40, hip - 28, 1], [38, hip - 28, 1], [mix(40, w, .55), hip + 90], [w + sway, hem, 1], [w * .3 + sway, hem + 8], [-w * .4 + sway, hem + 7], [-w + sway * .5, hem, 1], [mix(-42, -w, .6), hip + 90]];
    area(pts, col, { turn: 84, line: 4.4, dark: [40, hip, -w, hem, .3] });
    if (!s) for (const [a, b] of big ? [[-20, -84], [-4, -34], [10, 20], [22, 82]] : [[-14, -26], [8, 14], [20, 40]]) thin([[a, hip + 16], [mix(a, b, .5) + 5, (hip + hem) / 2], [b + sway, hem - 6]], 3, INK, .55); else for (const x of [20, 60, 96]) thin([[x - 40, hip - 6], [x, hip + 20], [x + 14, hem - 10]], 3, INK, .5);
    if (o.outfit === "tap_de" && !s) area([[-14, hip - 26, 1], [36, hip - 28, 1], [84 + sway, hem - 46], [40 + sway, hem - 30], [-10 + sway, hem - 34], [-24, hip + 80]], "#E4D8BE", { turn: 84, line: 3.6 });
  }

  /* ---------- thân áo ---------- */
  function body(o, L, P, hip) {
    const F = L.F, sh = L.sh, c = V.c, col = L.top, girl = L.girl, wS = girl ? 49 : L.kid ? 52 : 63, waist = girl ? 36 : L.fat ? 62 : 44, sit = P.sit, len = sit ? Math.min(F.len || 0, 60) : F.len || 0, wide = F.wide || waist, back = o.back, sway = P.step === undefined ? 0 : s1(P.step) * 9;
    const neck = () => area([[-15, sh - 26, 1], [17, sh - 26, 1], [22, sh + 10, 1], [0, sh + 22], [-20, sh + 8, 1]], L.skin, { tex: .3, line: 3.4, cut: [[[[-30, sh - 30], [30, sh - 26], [14, sh - 2], [-30, sh + 4]], .28, "#5A2418"]] });
    if (F.tran) {
      neck(); area([[-wS, sh + 12], [-24, sh - 2], [24, sh - 2], [wS, sh + 12], [wS - 4, sh + 70], [waist - 2, hip - 40], [waist, hip + 4, 1], [-waist, hip + 4, 1], [-waist + 2, hip - 40], [-wS + 2, sh + 72]], L.skin, { tex: .5, line: 4.2, cut: [[[[-90, sh - 10], [-26, sh], [-20, sh + 90], [-22, hip + 10], [-90, hip + 10]], .16, "#5A2418"]] });
      if (!back) { thin([[-2, sh + 26], [6, sh + 60], [4, hip - 24]], 2.6, INK, .45); thin([[-30, sh + 64], [-8, sh + 72], [6, sh + 62]], 3, INK, .5); thin([[10, sh + 62], [30, sh + 70], [44, sh + 60]], 3, INK, .5); if ((o.marks || []).includes("gay_go")) for (const y of [92, 106, 120]) { thin([[-28, sh + y], [-6, sh + y - 5]], 2.6, INK, .4); thin([[14, sh + y - 5], [36, sh + y]], 2.6, INK, .4); } tattoo(o, L); }
      area([[-waist - 3, hip - 18, 1], [waist + 3, hip - 18, 1], [waist + 4, hip + 4, 1], [-waist - 4, hip + 4, 1]], dim(L.leg, .2), { line: 3.6 }); if (!back) area([[4, hip - 6], [20, hip - 8], [24, hip + 44, 1], [6, hip + 48, 1]], dim(L.leg, .1), { line: 3.2 }); return;
    }
    if (F.tail && !sit) area([[-waist - 4, hip - 20, 1], [-6, hip - 14, 1], [-26, hip + 120], [-58, hip + 150, 1], [-70, hip + 60]], dim(col, .16), { line: 4 });
    const low = hip + (F.tail ? 8 : len);
    const shape = [[-wS, sh + 12], [-26, sh - 6], [26, sh - 6], [wS, sh + 12], [wS - 2, sh + 76], [waist + (len > 100 ? 2 : 4), hip - 52], [mix(waist, wide, .55), mix(hip, low, .5)], [wide + sway, low, 1], [(wide - 20) * .3 + sway, low + 7], [-wide * .5 + sway * .5, low + 6], [-wide + sway * .4, low, 1], [-mix(waist, wide, .55), mix(hip, low, .5)], [-waist - 4, hip - 52], [-wS, sh + 76]];
    const open = F.front === "phanh" && !back; if (open) { neck(); area([[-30, sh], [34, sh], [36, hip + 8], [-26, hip + 8]], L.skin, { tex: .4, line: 0 }); tattoo(o, L); thin([[2, sh + 26], [8, sh + 70], [6, hip - 24]], 2.6, INK, .4); }
    const fill = (pts, more = {}) => area(pts, col, { turn: 82, line: 4.4, cut: [[[[-120, sh - 20], [-30, sh - 10], [-24, sh + 80], [-20, hip], [-wide * .4, low + 20], [-160, low + 20]], .2]], ...more });
    if (open) { fill([[-wS, sh + 12], [-22, sh - 6], [-12, sh + 30], [-16, hip - 30], [-22, low, 1], [-wide, low, 1], [-waist - 4, hip - 52], [-wS, sh + 76]]); fill([[24, sh - 6], [wS, sh + 12], [wS - 2, sh + 76], [waist + 4, hip - 52], [wide, low, 1], [28, low + 4, 1], [24, hip - 30], [28, sh + 40]], { cut: [] }); }
    else { neck(); fill(shape); if (!back) area([[-15, sh - 12], [1, sh - 10], [19, sh - 12], [14, sh + 2], [2, sh + 14], [-10, sh + 2]], blend(L.skin, "#5A2418", .16), { tex: .3, line: 3 }); }
    if (F.torn) { for (const x of [-44, -30, 32, 46]) area([[x - 7, low - 6, 1], [x + 7, low - 6, 1], [x + V.rnd(-4, 6), low + 20, 1]], col, { line: 2.6 }); area([[-44, sh + 88, 1], [-28, sh + 84, 1], [-26, sh + 104, 1], [-42, sh + 108, 1]], lit(col, .25), { line: 2.4 }); }
    // nếp vải
    thin([[wS - 14, sh + 60], [28, sh + 78], [16, sh + 82]], 2.8, INK, .5); thin([[-waist + 2, hip - 48], [-10, hip - 38]], 2.8, INK, .5);
    if (len > 90 && !sit) for (const [a, b] of [[-26, -wide * .55], [-4, -wide * .1], [18, wide * .4]]) thin([[a, hip - 10], [mix(a, b, .5) + 4, mix(hip, low, .5)], [b + sway * .6, low - 8]], 2.8, INK, .5);
    if (back) return;
    const mid = 8, collar = (k, w = 16) => { area([[-19, sh - 16], [-10, sh - 2], [2, sh + 4], [14, sh - 2], [22, sh - 16], [26, sh - 2], [4, sh + w + 6], [-24, sh - 2]], k, { line: 3, tex: .4 }); }, buttons = (n, gap, k, x = mid) => { for (let i = 0; i < n; i++) oval(x, sh + 36 + i * gap, 4, 4, k, { line: 2.2, tex: 0, shake: .2 }); };
    if (F.front === "cai") { collar(dim(col, .12), 10); thin([[4, sh + 8], [mid, sh + 90], [mid + 2, low - 2]], 3, INK, .8); buttons(4, 34, dim(col, .5)); if (o.outfit === "ao_nau") for (const x of [-26, 30]) area([[x - 12, hip - 6, 1], [x + 12, hip - 6, 1], [x + 12, hip + 22, 1], [x - 12, hip + 22, 1]], dim(col, .08), { line: 2.6 }); }
    if (F.front === "cheo") { collar(dim(col, .2), 6); thin([[8, sh + 4], [30, sh + 22], [42, sh + 60], [40, hip - 20]], 3, INK, .8); for (const [x, y] of [[12, 6], [30, 24], [41, 60]]) oval(x, sh + y, 4, 4, "#C9A24E", { line: 2, tex: 0 }); area([[-34, low - 2, 1], [wide - 20, low - 2, 1], [wide - 24, low + 10, 1], [-30, low + 12, 1]], "#E9DFC8", { line: 2.6 }); }
    if (F.front === "yem") { neck(); area([[-14, sh + 4], [4, sh + 12], [22, sh + 4], [30, sh + 60], [26, hip - 40], [-12, hip - 40], [-22, sh + 60]], L.sub || C.do_gach, { line: 3.4 }); area([[-wS + 8, sh], [-20, sh - 8], [-12, sh + 50], [-16, hip - 30], [-14, low - 6, 1], [-wide + 6, low - 2, 1], [-waist, hip - 52]], col, { line: 3.6, turn: 82 }); area([[22, sh - 8], [wS - 6, sh + 4], [waist + 2, hip - 52], [wide - 8, low - 2, 1], [22, low - 4, 1], [28, hip - 30], [28, sh + 50]], col, { line: 3.6, turn: 82 }); area([[-waist - 4, hip - 52, 1], [waist + 6, hip - 54, 1], [waist + 6, hip - 32, 1], [-waist - 4, hip - 30, 1]], L.sash || C.reu, { line: 3.4 }); area([[4, hip - 40], [18, hip - 42], [24, hip + 50, 1], [8, hip + 56, 1]], L.sash || C.reu, { line: 3 }); }
    if (F.front === "dai_do") { collar(dim(col, .2), 8); buttons(3, 34, "#C9A24E"); area([[-waist - 6, hip - 46, 1], [waist + 8, hip - 48, 1], [waist + 8, hip - 20, 1], [-waist - 6, hip - 18, 1]], C.do_gach, { line: 3.4 }); }
    if (F.front === "ve" || F.front === "gile") { area([[-14, sh - 6], [4, sh + 4], [22, sh - 6], [22, sh + 60], [12, sh + 112], [2, sh + 60]], "#EBE1CB", { line: 2.8, tex: .3 }); if (F.front === "gile") area([[-8, sh + 44], [8, sh + 66], [24, sh + 44], [28, hip - 8, 1], [6, hip + 6, 1], [-10, hip - 8, 1]], L.sub || C.vang_dat, { line: 3 }); area([[2, sh + 2], [14, sh + 2], [16, sh + 14], [22, sh + 50], [8, sh + 66], [0, sh + 48], [2, sh + 14]], L.sub || C.do_tham, { line: 2.6 }); area([[-24, sh - 8, 1], [-12, sh + 4], [4, sh + 84, 1], [-24, sh + 56, 1], [-30, sh + 40, 1]], lit(col, .1), { line: 3.2 }); area([[24, sh - 8, 1], [22, sh + 10], [12, sh + 84, 1], [36, sh + 56, 1], [38, sh + 36, 1]], lit(col, .1), { line: 3.2 }); if (F.front === "ve") { thin([[8, sh + 86], [9, hip], [12, low - 4]], 3, INK, .8); for (const y of [96, 126]) oval(16, sh + y, 4, 4, dim(col, .5), { line: 2.2, tex: 0 }); } }
    if (F.front === "co_ren") { area([[-22, sh - 16], [2, sh - 6], [26, sh - 16], [38, sh + 8], [8, sh + 34], [-32, sh + 12]], "#E9DFC8", { line: 3, tex: .4 }); oval(5, sh + 14, 7, 8, L.sub || C.do_tham, { line: 2.6 }); area([[-waist - 3, hip - 58, 1], [waist + 3, hip - 60, 1], [waist + 4, hip - 40, 1], [-waist - 4, hip - 38, 1]], L.sub || C.do_tham, { line: 3 }); }
    if (F.front === "tap_de") { collar("#E9DFC8", 14); area([[-18, sh + 50, 1], [28, sh + 48, 1], [36, hip - 26, 1], [-16, hip - 24, 1]], "#E4D8BE", { line: 3.2 }); thin([[-16, sh + 52], [-24, sh]], 6, "#E4D8BE", 1); thin([[26, sh + 50], [28, sh]], 6, "#E4D8BE", 1); area([[-waist - 3, hip - 42, 1], [waist + 3, hip - 44, 1], [waist + 4, hip - 26, 1], [-waist - 4, hip - 24, 1]], "#D2C3A2", { line: 3 }); }
    if (F.front === "cuc_vang") { collar(L.sub || C.do_gach, 8); for (const x of [-10, 24]) buttons(4, 28, "#C9A24E", x); line([[-40, sh + 14], [0, hip - 60], [34, hip - 30]], 8, "#E9DFC8"); area([[-waist - 6, hip - 36, 1], [waist + 6, hip - 38, 1], [waist + 6, hip - 18, 1], [-waist - 6, hip - 16, 1]], "#2C2528", { line: 3 }); oval(8, hip - 27, 9, 8, "#C9A24E", { line: 2.6 }); for (const e of [-1, 1]) area([[e * 34, sh - 4], [e * 58, sh + 8], [e * 60, sh + 22], [e * 34, sh + 8]], "#C9A24E", { line: 2.8 }); }
    if (F.front === "so") { collar(dim(col, .15), 8); thin([[4, sh + 8], [mid, sh + 90], [mid + 2, low - 2]], 3, INK, .7); area([[6, sh + 40, 1], [54, sh + 38, 1], [54, sh + 63, 1], [6, sh + 65, 1]], "#E4D8BE", { line: 2.6 }); if (o.number) { c.fillStyle = INK; c.font = "800 15px BVP"; c.textAlign = "center"; c.save(); c.translate(30, sh + 57); c.scale(o.flip || 1, 1); c.fillText(String(o.number).slice(0, 5), 0, 0, 42); c.restore(); } }
    if (F.front === "thanh_gia") { area([[-16, sh - 16], [2, sh - 6], [20, sh - 16], [22, sh], [2, sh + 10], [-20, sh]], "#E9DFC8", { line: 3 }); buttons(7, 30, dim(col, .5)); thin([[-22, sh + 2], [0, sh + 70], [24, sh + 2]], 2.6, "#C9A24E", 1); line([[0, sh + 66], [0, sh + 102]], 6, "#C9A24E", .3); line([[-11, sh + 78], [11, sh + 78]], 6, "#C9A24E", .3); area([[-waist - 4, hip - 44, 1], [waist + 6, hip - 46, 1], [waist + 6, hip - 24, 1], [-waist - 4, hip - 22, 1]], L.sub || C.do_tham, { line: 3 }); }
    if (F.front === "choang") { area([[-34, sh - 20], [2, sh - 4], [38, sh - 20], [70, sh + 50], [30, sh + 70], [0, sh + 40], [-34, sh + 74], [-74, sh + 54]], lit(col, .06), { line: 4, turn: 60 }); oval(4, sh + 14, 7, 7, "#C9A24E", { line: 2.6 }); thin([[6, sh + 40], [14, hip], [16, low - 6]], 3.4, INK, .8); }
  }
  function tattoo(o, L) {                                              // rồng phượng xăm trên ngực: vài nét uốn màu chàm
    if (!(o.marks || []).includes("xam_nguc")) return; const s = L.sh, k = "#2F4452"; V.c.globalAlpha *= .8;
    const p = [[-28, s + 26], [-12, s + 18], [2, s + 28], [-4, s + 44], [-20, s + 52], [-20, s + 70], [-2, s + 76], [14, s + 66], [26, s + 74]], w = [2, 6, 9, 10, 9, 9, 8, 6, 2]; area(tube(p, w), k, { line: 0, tex: .4 });
    for (let i = 1; i < 8; i++) { const [a, b, d] = [p[i - 1], p[i], p[i + 1]], dx = d[0] - a[0], dy = d[1] - a[1], l = Math.hypot(dx, dy); line([b, [b[0] + dy / l * 10, b[1] - dx / l * 10]], 3.4, k, .2); } line([[-28, s + 26], [-36, s + 20]], 3, k, .3); line([[-28, s + 26], [-37, s + 30]], 3, k, .3);
    area([[14, s + 34], [26, s + 24], [36, s + 28], [30, s + 40], [36, s + 52], [24, s + 48]], k, { line: 0, tex: .4 });
    area(tube([[22, s + 90], [6, s + 98], [-10, s + 92], [-24, s + 104], [-14, s + 120], [4, s + 116], [20, s + 124]], [2, 6, 8, 9, 8, 6, 2]), k, { line: 0, tex: .4 }); for (const [x, y] of [[-30, 88], [8, 50], [28, 62], [-6, 134], [16, 140]]) line([[x - 7, s + y + 3], [x, s + y - 4], [x + 7, s + y + 2]], 3.4, k, .3);
    V.c.globalAlpha = Math.min(1, V.c.globalAlpha / .8);
  }

  /* o: sex, age, build, skin, hair, haircolor, beard, hat, outfit, main, sub, marks, pose, mood, p, blink, hold, number, id */
  V.person = o => {
    const c = V.c, kid = o.age === "tre_em", teen = o.age === "thieu_nien", old = o.age === "gia", girl = o.sex === "nu", F = V.OUTFITS[o.outfit] || V.OUTFITS.ao_nau, P = Object.assign((V.POSES[o.pose] || V.POSES.dung)(o.p || 0), o.act), k = kid ? .62 : teen ? .87 : girl ? .95 : 1, fat = o.build === "map", thinner = o.build === "gay" || (o.marks || []).includes("gay_go");
    V.seed(V.key(o.id ?? "x") + 3);
    const main = C[o.main] || C.nau, L = { F, girl, kid, old, fat, skin: o.skin === "au" ? SKIN.au : kid ? SKIN.tre : girl ? SKIN.nu : SKIN.nam, hair: old ? "#A8A196" : { den: "#2B2222", nau: "#5B3D2B", vang: "#B88E4E", hung: "#8E4B2C", bac: "#A8A196" }[o.haircolor] || "#2B2222", top: main, leg: ["dam"].includes(F.legs) ? main : C[F.leg] || dim(main, .1), sub: C[o.sub], hatc: C[o.hatc], k: 1 };
    if ((o.marks || []).includes("sam")) L.skin = blend(L.skin, "#6A4028", .5);
    c.save(); c.scale(k, k);
    const hip = P.sit === 1 ? -150 : P.sit === 2 ? -44 : P.sit === 3 ? -118 : P.sit === 5 ? -104 : -302 + (P.run ? 12 : 0) - (P.step === undefined ? 0 : 5 * Math.abs(s1(P.step))), trunk = 196; L.sh = hip - trunk;
    { const a = (P.lean || 0) + (old ? .05 : 0), C = Math.cos(a), Z = Math.sin(a), w = k * (thinner ? .93 : 1) * (fat ? 1.1 : 1); L.outer = ([x, y]) => [(x * C - (y - hip) * Z) * w, (x * Z + (y - hip) * C + hip) * k]; L.inner = ([x, y]) => { x /= w; y = y / k - hip; return [x * C + y * Z, y * C - x * Z + hip]; }; V.hands = {}; }
    if (P.lie) { c.translate(300, -46); c.rotate(-Math.PI / 2); }
    if (P.sit === 1) { for (const x of [-34, 34]) area([[x - 6, -104, 1], [x + 6, -104, 1], [x + 8, 0, 1], [x - 4, 0, 1]], "#6B4A33", { line: 3.4 }); area([[-52, -120, 1], [54, -120, 1], [54, -102, 1], [-52, -102, 1]], "#8A6242", { line: 3.8 }); }
    if (thinner) c.scale(.93, 1); if (fat) c.scale(1.1, 1);
    const upper = draw => { c.save(); c.translate(0, hip); c.rotate((P.lean || 0) + (old ? .05 : 0)); c.translate(0, -hip); draw(); c.restore(); };
    o = { ...o, back: P.back };
    const skirted = F.legs === "vay" || F.legs === "dam", held = o.hold && o.hold !== "khong" ? o.hold : "", big = held === "be_bong" || P.hug;
    let far; upper(() => { if (!P.cross && !P.over && !big) far = arm(o, L, P, false); });
    skirted ? skirt(o, L, P, hip) : legs(o, L, P, hip);
    upper(() => {
      body(o, L, P, hip);
      const z = kid ? 1.42 : teen ? 1.1 : 1.05; c.save(); c.translate(4 + (P.lean || 0) * 20 + (old ? 8 : 0), L.sh - 6); c.rotate((P.tilt || 0) + (o.nod || 0) * .022); c.scale(z / (thinner ? .97 : fat ? 1.03 : 1), z); c.translate(0, -56); head(o, L); c.restore();
      if (P.cross || P.over || big) { L.over = 1; far = arm(o, L, P, false); }
      if (held && V.hold && !P.bound) { c.save(); c.translate(far.h[0] + far.u[0] * 8, far.h[1] + far.u[1] * 8); if (P.tool) c.rotate(.5 - .5 * s1(o.p || 0)); else if (o.pose === "uong") c.rotate(-1.9); c.scale(1 / k * (kid ? .8 : 1), 1 / k * (kid ? .8 : 1)); V.hold(held); c.restore(); if (!big) hand(far.h[0], far.h[1], far.turn, o, L, "nam"); }
      if (P.between) { c.save(); c.scale(1 / k, 1 / k); P.between(); c.restore(); hand(far.h[0], far.h[1], far.turn, o, L, "xoe"); }
      arm(o, L, P, true);
      if (P.bound) { const a = [-36 - 38, L.sh + 164]; for (const d of [0, 9]) line([[a[0] - 6, a[1] - 8 + d], [a[0] + 14, a[1] + d], [a[0] + 34, a[1] - 6 + d]], 6, "#B79A62"); }
    });
    c.restore();
  };
})();
