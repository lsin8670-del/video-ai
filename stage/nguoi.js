/* Hình riêng của một nhân vật: màu da, tóc, râu, kính, mũ, quần áo, phụ kiện. story.js lo dáng và cử động, file này chỉ thay nét vẽ.
   Các lựa chọn nằm trong nguoi.py. Gốc của đầu ở giữa mặt, gốc của thân ở hông. */
(() => {
  const WIDE = { gay: .84, vua: 1, day: 1.22 }, LIMB = { gay: -2, vua: 0, day: 3 }, HEAD = { tron: [1.03, 1], dai: [.93, 1.1], vuong: [1, 1] };
  const BARE = ["thun", "vay"], STRAW = "#E6CF9A", GOLD = "#E3B341", LINEN = "#F1EDE2";
  const light = h => (.3 * parseInt(h.slice(1, 3), 16) + .59 * parseInt(h.slice(3, 5), 16) + .11 * parseInt(h.slice(5), 16)) / 255;

  window.Nguoi = (kit, o, T) => {
    const { paint, curve, line, oval, shape, dye, INK } = kit, c = kit.pen(), f = o.figure, w = WIDE[f.build] || 1, limb = 13 + (LIMB[f.build] || 0), has = k => f.extras.includes(k);
    // Màu quá tối thì nâng nhẹ để nét viền còn thấy được.
    const seen = (h, low) => light(h) < low ? dye(h, "#FFFFFF", (low - light(h)) * .9) : h, fold = h => light(h) < .3 ? dye(h, "#FFFFFF", .3) : dye(h, INK, .38);
    const skin = seen(f.skin, .3), hair = seen(f.hair_color, .09), top = seen(f.top_color, .16), low = seen(f.top === "vay" ? f.top_color : f.bottom_color, .16), scarf = seen(f.scarf_color, .16), bag = seen(f.bag_color, .16), hat = seen(f.hat_color, .14);
    const below = f.top === "vay" ? "chan_vay" : f.top === "ao_dai" ? "dai" : f.bottom, skirt = below.includes("vay") && below, legs = [], pts = (list, k = w) => list.map(([x, y]) => [x * k, y]);
    const tube = (list, width, fill) => { curve(list, false, 1); paint(null, width + 7, INK); paint(null, width, fill); };
    const between = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

    /* ---------- thân ---------- */
    function leg(a, j, foot) {
      legs.push([a, j, foot]); const bare = below !== "dai";
      tube([a, j, j, foot], bare ? limb - 2 : limb + 1, bare ? skin : low);
      if (!skirt && bare) tube([a, between(a, j, .5), between(a, j, .96)], limb + 5, low);
      line([foot, [foot[0] + 20, foot[1] - 1]], 14, INK, .8);
    }
    function arm(at, j, hand) {
      const bare = BARE.includes(f.top); tube([at, j, j, hand], bare ? limb - 3 : limb, bare ? skin : top);
      if (bare) tube([at, between(at, j, .5), between(at, j, .8)], limb + 2, top);
    }
    // Váy và tà áo dài đi theo hai chân nên đi, ngồi hay nhấc chân đều ôm đúng dáng.
    function drape(hip) {
      const down = k => legs.map(([a, j, foot]) => k < .5 ? between(a, j, k * 2) : between(j, foot, k * 2 - 1)).sort((a, b) => a[0] - b[0]);
      if (skirt) {
        const long = skirt === "vay_dai", [l, r] = down(long ? .93 : .64), e = (long ? 24 : 20) * w, m = between(l, r, .5), knee = Math.max(...legs.map(q => q[1][0])) + limb;
        shape([[-35 * w, hip - 4], [l[0] - e, l[1]], [m[0], Math.max(l[1], r[1]) + 5], [r[0] + e, r[1]], ...(knee > 38 * w ? [[knee, legs[0][1][1] - limb + 2]] : []), [35 * w, hip - 4]], low, 6, 1.4);
        for (const k of [-.45, 0, .45]) line([[k * 40 * w, hip + 22], [m[0] + k * (r[0] - l[0] + 2 * e), m[1] - 9]], 3, fold(low), 1);
      }
      if (f.top === "ao_dai") {
        const [l, r] = down(.82), m = between(l, r, .5), y = Math.max(m[1], hip + 40), wave = Math.sin(T * 2.2) * 3, knee = Math.max(...legs.map(q => q[1][0])) + limb;
        shape([[-33 * w, hip - 6], [m[0] - 30 * w + wave, y - 4], [m[0] + wave, y + 3], [m[0] + 30 * w + wave, y - 4], ...(knee > 38 * w ? [[knee, legs[0][1][1] - limb + 2]] : []), [33 * w, hip - 6]], top, 6, 1.4);
        line([[8, hip + 20], [m[0] + 10 + wave, y - 12]], 3, fold(top), 1);
      }
    }
    function body() {
      const trim = fold(top), waist = f.top === "ao_dai" || f.top === "vay", neck = () => { curve([[-15, -97], [-10, -84], [5, -77], [20, -84], [25, -97]], true, .8); paint(skin, 4); };
      curve(pts(waist ? [[-35, 8], [-33, -30], [-34, -60], [-31, -88], [0, -98], [31, -88], [34, -60], [33, -30], [35, 8], [0, 14]] : [[-34, 8], [-42, -30], [-32, -88], [0, -98], [32, -88], [42, -30], [34, 8], [0, 14]]), true, 1.2); paint(top, 7);
      if (waist) shape(pts([[-31, -8], [31, -8], [30, 16], [-30, 16]]), top, 0, .5);   // áo liền tà, không có gấu ở hông
      const collar = fill => { for (const e of [-1, 1]) shape([[5 + e * 3, -86], [5 + e * 22, -96], [5 + e * 20, -76]], fill, 3.5, .5); }, dots = (x, ys) => ys.forEach(y => { oval(x, y, 2.6, 2.6, .2); paint(trim, 0); });
      if (f.top === "thun") neck();
      if (f.top === "vay") { neck(); line(pts([[-31, -30], [0, -26], [31, -30]]), 6, trim, 1); }
      if (f.top === "so_mi") { line([[5, -80], [5, 9]], 3, trim, .8); dots(5, [-62, -42, -22, -2]); collar(dye(top, "#FFFFFF", .35)); }
      if (f.top === "len") { line(pts([[-30, -1], [0, 4], [30, -1]]), 4, trim, .8); for (const y of [-60, -44]) line(pts([[-33, y], [-20, y + 7], [-8, y], [5, y + 7], [18, y], [32, y + 7]]), 3, trim, .6); curve([[-16, -96], [-8, -84], [5, -80], [18, -84], [26, -96], [5, -88]], true, .8); paint(trim, 3); }
      if (f.top === "hoodie") { curve(pts([[-22, -2], [-17, -26], [5, -30], [25, -26], [30, -2]]), true, .8); paint(dye(top, INK, .14), 3.5, trim); curve([[-34, -92], [-26, -76], [5, -68], [36, -76], [42, -92], [5, -100]], true, 1); paint(dye(top, INK, .16), 4); for (const x of [-4, 14]) line([[x, -72], [x + 1, -50]], 3, LINEN, .6); }
      if (f.top === "khoac" || f.top === "vest") {
        const vest = f.top === "vest", y = vest ? -34 : 10, inner = light(top) > .72 ? "#4A5568" : LINEN;
        shape(vest ? [[-15, -95], [25, -95], [6, y]] : [[-13, -95], [23, -95], [17, y], [-5, y]], inner, 4, .8);
        for (const e of [-1, 1]) shape(vest ? [[5 + e * 21, -95], [5 + e * 31, -72], [5 + e * 21, -66], [6, y + 2]] : [[5 + e * 18, -97], [5 + e * 30, -76], [5 + e * 13, -60]], dye(top, light(top) < .3 ? "#FFFFFF" : INK, .14), 3.5, .6);
        if (vest) { line([[6, y], [6, 11]], 3, trim, .6); dots(11, [-22, -6]); } else for (const e of [-1, 1]) line(pts([[e * 26 - 5, -18], [e * 26 + 6, -20]]), 3.5, trim, .5);
      }
      if (f.top === "khoac_kin") { curve([[-20, -97], [-17, -80], [5, -72], [28, -80], [31, -97]], true, .8); paint(dye(top, light(top) < .3 ? "#FFFFFF" : INK, .14), 4); line([[5, -74], [5, 9]], 5, INK, .6); line([[5, -74], [5, 9]], 2, LINEN, .6); for (const e of [-1, 1]) line(pts([[e * 24 - 7, -14], [e * 24 + 7, -18]]), 3.5, trim, .5); }
      if (f.top === "ba_ba") { neck(); line([[5, -76], [5, 9]], 3, trim, .8); dots(5, [-62, -42, -22, -2]); for (const e of [-1, 1]) line(pts([[e * 20 - 8, -14], [e * 20 + 8, -14]]), 3.5, trim, .5); }
      if (f.top === "ao_dai") { curve([[-14, -98], [-12, -84], [5, -79], [22, -84], [24, -98]], true, .6); paint(dye(top, "#FFFFFF", .16), 4); line([[10, -80], [22, -66], [30 * w, -56]], 3.5, trim, .8); dots(20, [-70]); }
      if (has("day_chuyen")) { const p = [[-13, -88], [-8, -66], [5, -57], [18, -66], [23, -88]]; line(p, 6, INK, .4); line(p, 3, GOLD, .4); oval(5, -55, 5.5, 6.5, .3); paint(GOLD, 2.5); }
      if (has("ca_vat")) shape([[0, -86], [11, -86], [9, -76], [15, -34], [6, -22], [-3, -34], [2, -76]], scarf, 3.5, .6);
      if (has("tui")) { const p = [[26 * w, -88], [0, -44], [-38 * w, -2]]; line(p, 9, INK, .8); line(p, 4.5, bag, .8); shape(pts([[-62, -10], [-22, -10], [-19, 30], [-65, 30]]), bag, 5, 1); line(pts([[-61, 4], [-42, 10], [-21, 4]]), 3.5, fold(bag), .8); }
      if (has("khan")) { shape([[-20, -80], [-3, -78], [-6, -30], [-25, -32]], scarf, 4.5, 1); for (const x of [-20, -14, -9]) line([[x, -34], [x - 1, -25]], 3, scarf, .5); curve(pts([[-30, -100], [-34, -82], [0, -68], [36, -82], [32, -100]], Math.min(w, 1.1)), true, 1); paint(scarf, 5); line([[-24, -82], [2, -76], [26, -83]], 3, fold(scarf), .8); }
    }

    /* ---------- đầu ---------- */
    const LONG = ["bob", "dai", "dai_xoan", "duoi_ngua", "hai_ben", "bui"], cover = f.hat !== "khong" && f.hat, lid = cover === "bao_hiem" ? -20 : -27, wrapped = cover === "khan_trum";
    const under = draw => { if (wrapped) return; c.save(); if (cover) { c.beginPath(); c.rect(-300, lid, 600, 600); c.clip(); } draw(); c.restore(); };   // đội mũ thì chỉ thấy tóc dưới vành
    const curls = (list, r) => { for (const [x, y] of list) { oval(x, y, r, r, 1.2); paint(hair, 6); } for (const [x, y] of list) { oval(x, y, r - 1, r - 1, 1); paint(hair, 0); } };
    const ring = (n, a, b, rx, ry) => Array.from({ length: n }, (_, i) => { const q = a + (b - a) * i / (n - 1); return [Math.cos(q) * rx, Math.sin(q) * ry]; });
    function behind() {
      if (wrapped) { curve([[-58, -40], [-72, 10], [-70, 54], [-82, 84], [-30, 96], [30, 96], [82, 84], [70, 54], [72, 10], [58, -40], [0, -72]], true, 1.4); return paint(hat, 6); }
      under(() => {
        const h = f.hair;
        if (h === "bob") { curve([[-58, -30], [-72, 8], [-70, 44], [-52, 60], [-20, 50], [20, 50], [52, 60], [70, 44], [72, 8], [58, -30], [0, -56]], true); paint(hair, 6); }
        if (h === "dai") { curve([[-58, -30], [-72, 20], [-76, 92], [-62, 116], [-42, 106], [-40, 50], [0, 40], [40, 50], [42, 106], [62, 116], [76, 92], [72, 20], [58, -30], [0, -56]], true); paint(hair, 6); for (const e of [-1, 1]) line([[e * 60, 46], [e * 60, 96]], 3, fold(hair), 1); }
        if (h === "dai_xoan") curls([-1, 1].flatMap(e => [[e * 54, -14], [e * 64, 14], [e * 66, 42], [e * 64, 70], [e * 58, 96]]), 19);
        if (h === "xu") curls(ring(13, Math.PI * .86, Math.PI * 2.14, 66, 60), 24);
        if (h === "duoi_ngua") { curve([[-40, -46], [-78, -50], [-104, -20], [-102, 34], [-84, 74], [-76, 40], [-72, 4], [-50, -14]], true); paint(hair, 6); line([[-86, -20], [-90, 22]], 3, fold(hair), 1); oval(-60, -34, 10, 12, .6); paint(scarf, 4); }
        if (h === "hai_ben") for (const e of [-1, 1]) { curve([[e * 56, -8], [e * 84, -4], [e * 94, 30], [e * 80, 70], [e * 68, 40], [e * 60, 16]], true); paint(hair, 6); oval(e * 66, 0, 9, 10, .6); paint(scarf, 4); }
        if (h === "bui") { oval(-8, -78, 25, 21, 1); paint(hair, 6); line([[-22, -82], [-6, -88], [8, -80]], 3, fold(hair), .8); }
      });
    }
    function skull() {
      if (f.face === "vuong") curve([[0, -58], [-40, -56], [-62, -28], [-62, 16], [-56, 46], [-28, 60], [0, 59], [28, 60], [56, 46], [62, 16], [62, -28], [40, -56]], true, 1.2); else oval(0, 0, 60, 56, 1.2);
      paint(skin, 7);
      const jaw = [[-60, 4], [-54, 34], [-32, 53], [6, 59], [40, 50], [57, 28], [60, 2], [52, 16], [34, 26], [13, 19], [-8, 26], [-30, 26], [-50, 16]];
      if (f.beard === "lun_phun") { c.globalAlpha = .26; curve([[-57, 20], [-48, 40], [-28, 53], [6, 56], [38, 50], [54, 32], [57, 16], [44, 24], [30, 24], [13, 20], [-4, 24], [-22, 24], [-42, 26]], true, .8); paint(hair, 0); c.globalAlpha = 1; }
      if (f.beard === "quai_non") { curve(jaw, true, 1); paint(hair, 4.5); }
      if (f.beard === "ram") { curve([[-60, 4], [-56, 40], [-38, 68], [-10, 92], [8, 98], [26, 92], [48, 64], [58, 34], [60, 2], [52, 16], [34, 26], [13, 19], [-8, 26], [-30, 26], [-50, 16]], true, 1.2); paint(hair, 5); for (const x of [-14, 8, 28]) line([[x, 62], [x + 1, 80]], 3, fold(hair), .8); }
      if (f.beard === "quai_non" || f.beard === "ram") { oval(13, 36, 17, 8 + (o.lip ? o.lip[0] * 1.5 : o.talk || 0) * 9, .5); paint(dye(skin, "#A9503F", .25), 0); }   // chừa chỗ quanh miệng để thấy đang nói
      if (f.beard === "de" || f.beard === "ria_de") { curve([[-2, 47], [13, 44], [28, 47], [25, 62], [13, 70], [2, 62]], true, .8); paint(hair, 4); }
    }
    function front() {
      const h = f.hair;
      if (f.beard === "ria" || f.beard === "ria_de") { curve([[-12, 29], [2, 20], [13, 23], [24, 20], [38, 29], [24, 30], [13, 28], [2, 30]], true, .6); paint(hair, 3); }
      under(() => {
        const cap = list => { curve(list, true, 1.4); paint(hair, 5); }, strand = list => line(list, 3, fold(hair), .8);
        if (h === "ngan") cap([[-62, 4], [-64, -34], [-36, -66], [6, -70], [44, -60], [64, -28], [61, 0], [44, -20], [22, -26], [4, -18], [-16, -27], [-40, -18]]);
        if (h === "re_ngoi") { cap([[-62, 6], [-68, -34], [-44, -70], [8, -82], [54, -68], [69, -30], [62, 4], [54, -20], [34, -34], [0, -30], [-26, -44], [-46, -18]]); strand([[-28, -48], [-34, -66]]); strand([[4, -44], [36, -54], [56, -36]]); }
        if (h === "vuot") { cap([[-62, 2], [-67, -34], [-42, -70], [4, -80], [50, -68], [68, -32], [62, 2], [54, -24], [34, -42], [4, -46], [-28, -42], [-50, -24]]); for (const x of [-24, 2, 28]) strand([[x, -50], [x - 5, -68]]); }
        if (h === "dinh") { curve([[-61, -2], [-62, -32], [-38, -58], [4, -63], [44, -56], [63, -30], [61, -2], [54, -26], [34, -41], [4, -44], [-28, -41], [-50, -26]], true, 1); paint(dye(hair, skin, .22), 4.5); }
        if (h === "dung") { shape([[-62, 2], [-70, -30], [-58, -42], [-58, -68], [-38, -66], [-26, -92], [-8, -76], [10, -98], [24, -76], [46, -86], [50, -62], [70, -58], [64, -34], [70, -22], [61, 0], [50, -24], [28, -32], [14, -22], [-4, -34], [-22, -24], [-46, -22]], hair, 5, 1.4); }
        if (h === "xoan") curls([[-58, -14], ...ring(8, Math.PI * 1.13, Math.PI * 1.87, 56, 54), [58, -14], [-30, -36], [-8, -38], [16, -38], [38, -34]], 15);
        if (h === "xu") curls([[-46, -34], [-26, -42], [-4, -46], [18, -46], [38, -40], [52, -30]], 14);
        if (h === "hoi") for (const e of [-1, 1]) { oval(e * 58, -4, 11, 22, 1); paint(hair, 4); }
        if (LONG.includes(h)) {
          if (f.fringe === "mai") { cap([[-61, 14], [-67, -34], [-38, -68], [6, -73], [46, -64], [68, -30], [61, 14], [55, -14], [34, -23], [10, -20], [-14, -23], [-42, -14]]); for (const x of [-18, 6, 28]) strand([[x, -30], [x - 2, -46]]); }
          if (f.fringe === "ngoi") { cap([[-61, 22], [-68, -34], [-38, -68], [6, -73], [46, -64], [68, -30], [61, 22], [56, -8], [38, -32], [10, -56], [-18, -32], [-46, -6]]); strand([[9, -58], [7, -70]]); }
          if (f.fringe === "lech") { cap([[-61, 18], [-68, -34], [-38, -68], [6, -73], [46, -64], [68, -30], [61, 18], [57, -12], [36, -50], [6, -30], [-24, -18], [-48, -2]]); strand([[34, -54], [28, -68]]); strand([[8, -44], [-24, -34], [-46, -18]]); }
          if (h === "dai_xoan") curls([[-60, 2], [60, 2]], 13);
        }
      });
      if (f.glasses !== "khong") {
        const dark = f.glasses === "ram", frame = light(skin) < .42 ? "#120D0A" : "#2A2522";
        for (const e of [-1, 1]) {
          const x = 12 + e * 20.5;
          if (f.glasses === "tron") oval(x, 6, 19, 20, .5);
          else { const p = f.glasses === "mat_meo" ? [[x - e * 18, -9], [x + e * 30, -21], [x + e * 19, 15], [x, 25], [x - e * 16, 19]] : [[x - 19.5, -12], [x + 19.5, -12], [x + (dark ? 15 : 19), 25], [x - (dark ? 15 : 19), 25]]; curve(p.flatMap((q, i) => { const n = p[(i + 1) % p.length]; return [between(q, n, .12), between(q, n, .88)]; }), true, .5); }
          if (dark) { c.globalAlpha = .74; paint("#15171C", 0); c.globalAlpha = 1; } paint(null, 5, frame);
        }
        line([[-28, 0], [-58, -5]], 4, frame, .4); line([[51, 0], [59, -3]], 4, frame, .4);
      }
      if (cover) wear(cover);
      if (has("bong_tai")) for (const e of [-1, 1]) { const x = e * (wrapped ? 66 : 61); line([[x, 18], [x, 26]], 3, INK, .3); oval(x, 32, 6.5, 8, .4); paint(GOLD, 3); }
    }
    function wear(kind) {
      const trim = fold(hat), band = (list, fill) => { curve(list, true, .8); paint(fill, 4.5); }, dome = high => { curve([[-64, -20], [-66, -46], [-44, -72 - high], [2, -80 - high], [48, -70 - high], [68, -44], [65, -20], [2, -28]], true, 1); paint(hat, 6); };
      if (kind === "non_la") {
        for (const e of [-1, 1]) line([[e * 56, -26], [e * 50, 26], [6, 58]], 3.5, "#B0584E", .6);
        shape([[-100, -30], [-50, -70], [4, -106], [56, -70], [104, -30], [60, -21], [4, -18], [-54, -21]], STRAW, 6, 1); for (const k of [.3, .55, .8]) line([[4 - 98 * k, -106 + 78 * k], [4, -106 + 86 * k], [4 + 98 * k, -106 + 78 * k]], 3, "#B79A5E", .8);
      }
      if (kind === "luoi_trai") { dome(4); line([[4, -80], [6, -30]], 3, trim, .8); oval(3, -84, 5, 4, .3); paint(hat, 3.5); curve([[8, -34], [60, -38], [104, -24], [106, -13], [66, -18], [14, -19]], true, .8); paint(trim, 5); }
      if (kind === "rong_vanh" || kind === "phot") {
        const wide = kind === "phot" ? 84 : 104, up = kind === "phot" ? 92 : 84;
        curve([[-50, -30], [-48, -68], [-32, -up], [2, kind === "phot" ? -76 : -up - 4], [36, -up], [54, -68], [56, -30]], true, 1); paint(hat, 6); band([[-52, -32], [-51, -48], [4, -42], [57, -48], [58, -32], [4, -26]], trim);
        curve([[-wide, -34], [-wide * .6, -42], [-50, -38], [4, -32], [58, -38], [wide * .6, -42], [wide + 4, -34], [wide * .6, -22], [4, -18], [-wide * .55, -22]], true, 1); paint(hat, 6);
      }
      if (kind === "len") { dome(6); band([[-68, -20], [-68, -42], [2, -48], [70, -42], [69, -20], [2, -24]], trim); for (const x of [-44, -22, 2, 26, 48]) line([[x, -28], [x, -41]], 3, hat, .5); }
      if (kind === "bao_hiem") { for (const e of [-1, 1]) line([[e * 60, -14], [e * 50, 32], [6, 60]], 4.5, INK, .6); curve([[-70, -8], [-74, -44], [-48, -80], [2, -90], [54, -78], [77, -42], [72, -8], [44, -20], [4, -24], [-42, -20]], true, 1); paint(hat, 6); line([[-46, -58], [-22, -74], [4, -78]], 5, dye(hat, "#FFFFFF", .55), .8); line([[-68, -20], [4, -34], [70, -20]], 4, trim, .8); }
      if (kind === "khan_trum") { c.beginPath(); c.ellipse(2, 0, 70, 70, 0, 0, Math.PI * 2); c.ellipse(5, 4, 51, 50, 0, 0, Math.PI * 2); c.fillStyle = hat; c.fill("evenodd"); oval(2, 0, 70, 70, 1); paint(null, 6); oval(5, 4, 51, 50, .8); paint(null, 4); line([[-34, 60], [0, 76], [44, 66]], 3.5, trim, .8); }
      if (kind === "khan_van") { curve([[-65, -18], [-74, -50], [-44, -80], [4, -88], [52, -78], [78, -48], [67, -18], [34, -30], [4, -32], [-30, -30]], true, 1); paint(hat, 6); for (const [a, b] of [[-58, -34], [-34, -40]]) line([[-68, a + 14], [0, a - 12], [70, b + 6]], 3.5, trim, .8); }
    }
    return {
      skin, wide: w, fist: 9, leg, arm, drape, body,
      head() {
        if (o.back) { oval(0, 0, 60, 56, 1.2); paint(hair, 7); return; }
        c.save(); c.scale(...HEAD[f.face] || HEAD.tron); behind(); skull(); kit.face({ ...o, look: "" }, { brow: f.hair === "troc" && f.beard === "khong" ? INK : dye(hair, INK, .5) }, T, o.id || 0); front(); c.restore();
      },
    };
  };
})();
