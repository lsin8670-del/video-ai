/* Nhân vật dẫn chuyện ngồi sau bàn. Gốc toạ độ ở giữa mép trên của bàn, đỉnh đầu ở khoảng y = -490. */
(function () {
  "use strict";
  const SKIN = "#F6C49B", SHADE = "#E3A57C", HAIR = "#33241F", SHINE = "#5A4138", LINE = "#2A1D1A";
  // Mỗi tay: khuỷu x y, cổ tay x y, góc xoay thêm của bàn tay, hình bàn tay. Tay trái, tay phải theo hướng người xem.
  const POSES = {
    binh_thuong: [[-160, -52, -62, -22, 0, "ep"], [166, -84, 186, -196, 8, "xoe"]],
    vui: [[-186, -128, -206, -262, 0, "xoe"], [160, -52, 62, -22, 0, "ep"]],
    chi: [[-182, -118, -200, -246, -6, "tro"], [160, -52, 62, -22, 0, "ep"]],
    lo: [[-146, -40, -99, -226, 0, "ep"], [146, -40, 99, -226, 0, "ep"]],
    nghi: [[-160, -52, -40, -24, 0, "ep"], [138, -44, 52, -196, 8, "nam"]],
    bat_ngo: [[-178, -104, -186, -232, 0, "xoe"], [176, -96, 178, -216, 0, "xoe"]],
  };
  POSES.dau = [[-160, -52, -62, -22, 0, "ep"], [160, -52, 62, -22, 0, "ep"]]; // hai tay đặt trên bàn, lúc mới xuất hiện
  // Lông mày: độ cao từng bên, độ nghiêng từng bên. Miệng khép: độ cong. Mắt: nhìn ngang, nhìn dọc, độ to.
  const FACES = {
    dau: { brow: [0, 0, 0, 0], curve: 12, look: [0, 0], eye: 1, tilt: 0 },
    binh_thuong: { brow: [0, 0, 0, 0], curve: 12, look: [0, 0], eye: 1, tilt: 0 },
    vui: { brow: [-6, -6, 0, 0], curve: 20, look: [0, 0], eye: 1, tilt: -4 },
    chi: { brow: [-3, -9, 0, 2], curve: 16, look: [-4, -2], eye: 1.04, tilt: 0 },
    lo: { brow: [-3, -3, -13, 13], curve: -11, look: [0, 2], eye: 1, tilt: 0 },
    nghi: { brow: [2, -10, 1, 3], curve: -3, look: [5, -6], eye: 1, tilt: 5 },
    bat_ngo: { brow: [-12, -12, -2, 2], curve: 4, look: [0, 0], eye: 1.2, tilt: 0 },
  };

  const blend = (a, b, k) => Array.isArray(a) ? a.map((v, i) => blend(v, b[i], k)) : a + (b - a) * k;
  /* Cử động lặp của một bàn tay: lệch x, lệch y, xoay. */
  function idle(mood, i, T) {
    const shape = POSES[mood][i][5];
    if (mood === "vui" && !i) { const wave = Math.sin(T * 8); return [wave * 17, 0, wave * 12]; }
    if (shape === "xoe") return [Math.sin(T * 2.3 + i) * 7, Math.sin(T * 3.1 + i) * 6, Math.sin(T * 2.3) * 5];
    return shape === "tro" ? [0, Math.sin(T * 3) * 4, 0] : [0, 0, 0];
  }

  window.drawHost = function (el, parent, who, shirt) {
    const girl = who === "nu", g = el("g", {}, parent), upper = el("g", {}, g);
    const back = el("g", {}, upper);
    if (girl) el("path", { d: "M-110 -345C-126 -508 126 -508 110 -345C112 -300 134 -250 112 -214C76 -188 -76 -188 -112 -214C-134 -250 -112 -300 -110 -345Z", fill: HAIR }, back);
    el("path", { d: "M-142 30C-146 -60 -146 -120 -132 -160C-118 -196 -66 -204 -36 -214H36C66 -204 118 -196 132 -160C146 -120 146 -60 142 30Z", fill: shirt }, upper);
    el("path", { d: "M-28 -262H28V-214Q0 -178 -28 -214Z", fill: SHADE }, upper);
    if (girl) el("path", { d: "M-37 -215Q0 -166 37 -215", stroke: "#fff", "stroke-width": 10, "stroke-linecap": "round", fill: "none" }, upper);
    else {
      el("path", { d: "M-30 -222L-46 -206L-26 -164L0 -192ZM30 -222L46 -206L26 -164L0 -192Z", fill: "#fff", stroke: "rgba(0,0,0,.14)", "stroke-width": 2, "stroke-linejoin": "round" }, upper);
      el("path", { d: "M0 -186V20", stroke: "rgba(0,0,0,.16)", "stroke-width": 4 }, upper);
    }
    const head = el("g", {}, upper);
    [-1, 1].forEach(s => { el("circle", { cx: s * 93, cy: -326, r: 19, fill: SKIN }, head); el("path", { d: `M${s * 98} -335Q${s * 88} -326 ${s * 97} -317`, stroke: SHADE, "stroke-width": 4, "stroke-linecap": "round", fill: "none" }, head); });
    if (!girl) el("path", { d: "M-97 -334C-112 -490 112 -490 97 -334Z", fill: HAIR }, head);
    el("path", { d: "M-92 -350C-94 -468 94 -468 92 -350C92 -272 54 -236 0 -236C-54 -236 -92 -272 -92 -350Z", fill: SKIN }, head);
    if (girl) {
      el("path", { d: "M-103 -318C-116 -446 -70 -484 4 -484C78 -484 116 -444 103 -318C98 -362 84 -394 54 -420C22 -400 -36 -392 -80 -396C-94 -374 -100 -346 -103 -318Z", fill: HAIR }, head);
      el("path", { d: "M-70 -432Q-40 -460 8 -462", stroke: SHINE, "stroke-width": 8, "stroke-linecap": "round", fill: "none" }, head);
      el("path", { d: "M62 -432L88 -404", stroke: "#fff", "stroke-width": 17, "stroke-linecap": "round" }, head);
      el("path", { d: "M62 -432L88 -404", stroke: "#F8467B", "stroke-width": 11, "stroke-linecap": "round" }, head);
      [-1, 1].forEach(s => el("circle", { cx: s * 94, cy: -300, r: 6, fill: "#FFC72C" }, head));
    } else {
      el("path", { d: "M-97 -334C-122 -424 -98 -482 -46 -482C-26 -508 66 -510 92 -466C118 -440 110 -372 97 -334C94 -362 90 -380 80 -408C46 -402 -6 -404 -34 -424C-48 -410 -66 -404 -80 -402C-90 -376 -95 -358 -97 -334Z", fill: HAIR }, head);
      el("path", { d: "M-22 -474Q24 -490 62 -466", stroke: SHINE, "stroke-width": 8, "stroke-linecap": "round", fill: "none" }, head);
    }
    [-1, 1].forEach(s => el("ellipse", { cx: s * 62, cy: -294, rx: 17, ry: 12, fill: "#F0785E", opacity: .4 }, head));
    const eyes = [-38, 38].map(x => {
      const all = el("g", {}, head), ball = el("g", {}, all);
      el("ellipse", { rx: 11, ry: 14.5, fill: LINE }, ball);
      el("circle", { cx: 3.6, cy: -5.4, r: 4.2, fill: "#fff" }, ball);
      el("circle", { cx: -3.4, cy: 5, r: 2, fill: "#fff", opacity: .7 }, ball);
      if (girl) el("path", { d: `M${x < 0 ? -10 : 10} -9L${x < 0 ? -17 : 17} -15`, stroke: LINE, "stroke-width": 4.5, "stroke-linecap": "round" }, all);
      return { x, all, ball, arc: el("path", { stroke: LINE, "stroke-width": 6.5, "stroke-linecap": "round", fill: "none" }, head) };
    });
    if (!girl) {
      [-38, 38].forEach(x => el("rect", { x: x - 29, y: -362, width: 58, height: 54, rx: 22, stroke: LINE, "stroke-width": 5, fill: "rgba(255,255,255,.18)" }, head));
      el("path", { d: "M-9 -340Q0 -347 9 -340M-67 -340L-88 -346M67 -340L88 -346", stroke: LINE, "stroke-width": 5, "stroke-linecap": "round", fill: "none" }, head);
    }
    const brows = [-38, 38].map(() => el("path", { stroke: HAIR, "stroke-width": girl ? 7 : 9, "stroke-linecap": "round", fill: "none" }, head));
    el("path", { d: "M-7 -304Q0 -297 7 -304", stroke: SHADE, "stroke-width": 5.5, "stroke-linecap": "round", fill: "none" }, head);
    const smile = el("path", { stroke: "#8C2F2A", "stroke-width": 6.5, "stroke-linecap": "round", fill: "none" }, head);
    const open = el("g", {}, head), lips = el("path", { fill: "#7C2327" }, open), tongue = el("ellipse", { cx: 0, fill: "#EF6B6B" }, open); let teeth;
    const sweat = el("path", { d: "M76 -424C88 -406 90 -398 86 -391C81 -383 69 -384 66 -392C64 -400 70 -410 76 -424Z", fill: "#5CC4F2", stroke: "#fff", "stroke-width": 3 }, head);

    const arms = [0, 1].map(() => {
      const a = el("g", {}, upper), line = (stroke, width) => el("path", { stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" }, a);
      const edge = line("rgba(0,0,0,.2)", 60), sleeve = line(shirt, 54), cuff = line("#fff", 44), hand = el("g", {}, a), forms = {};
      const skin = (d, width, parent) => el("path", { d, stroke: SKIN, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" }, parent);
      const crease = (d, parent) => el("path", { d, stroke: SHADE, "stroke-width": 3.5, "stroke-linecap": "round", fill: "none" }, parent);
      const form = (name, make) => { const f = forms[name] = el("g", {}, hand); skin("M0 12V-16", 34, f); make(f); };
      // Các hình bàn tay: ngón hướng lên trên, ngón cái ở phía x dương.
      form("xoe", f => { skin("M-8 -26L9 -26", 34, f); skin("M-17 -34L-26 -62M-6 -38L-9 -72M6 -38L9 -71M17 -34L25 -59", 13.5, f); skin("M16 -14L40 -32", 14.5, f); crease("M-12 -20Q0 -12 11 -20", f); });
      form("ep", f => { skin("M-6 -24L7 -24", 36, f); skin("M-13 -36L-12 -56M-1 -38L0 -62M11 -36L12 -56", 15, f); skin("M16 -12L30 -30", 14, f); crease("M-6.500 -42V-56M6 -42V-56", f); });
      form("nam", f => { skin("M-9 -28L9 -28", 40, f); crease("M-12 -44V-32M0 -46V-33M12 -44V-32", f); skin("M20 -14L24 -40", 14, f); });
      form("tro", f => { skin("M-9 -28L9 -28", 40, f); skin("M-12 -40L-13 -84", 15.5, f); crease("M1 -45V-33M12 -43V-32", f); skin("M18 -12L-2 -22", 13, f); crease("M8 -26Q-2 -30 -9 -24", f); });
      return { edge, sleeve, cuff, hand, forms };
    });

    /* t: giây trong cảnh, T: giây trong cả video, was: nét mặt của cảnh trước, talk: độ mở miệng 0-1, lip: khẩu hình theo lời, không có thì miệng chỉ mở theo độ to */
    return function (t, T, mood, was, talk, lip) {
      const x = Math.min(Math.max((t - .25) / .6, 0), 1), soft = Math.min(x * 1.4, 1), f = {}, old = was || "dau";
      const k = x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
      for (const n in FACES[mood]) f[n] = blend(FACES[old][n], FACES[mood][n], soft);
      const shown = x > .4 ? mood : old;
      const sway = Math.sin(T * 1.5), nod = Math.sin(T * 5.3) * talk;
      upper.setAttribute("transform", `scale(1 ${(1 + sway * .006).toFixed(4)})`);
      const turn = `rotate(${(sway * 1.4 + f.tilt).toFixed(2)} 0 -236) translate(0 ${(nod * 2.5).toFixed(2)})`;
      head.setAttribute("transform", turn); back.setAttribute("transform", turn);

      const beat = (T + 1.9) % 3.9, lid = beat < .16 ? Math.max(Math.abs(beat - .08) / .08, .06) : 1, glad = shown === "vui";
      eyes.forEach(e => {
        const size = f.eye, shut = glad || lid < .35;
        e.all.setAttribute("transform", `translate(${e.x} -334) scale(${size.toFixed(3)} ${(size * lid).toFixed(3)})`);
        e.ball.setAttribute("transform", `translate(${f.look[0].toFixed(2)} ${f.look[1].toFixed(2)})`);
        e.all.setAttribute("opacity", shut ? 0 : 1); e.arc.setAttribute("opacity", shut ? 1 : 0);
        e.arc.setAttribute("d", glad ? `M${e.x - 15} -328Q${e.x} -350 ${e.x + 15} -328` : `M${e.x - 13} -334Q${e.x} -326 ${e.x + 13} -334`);
      });
      brows.forEach((b, i) => {
        const cx = i ? 38 : -38, y = (girl ? -365 : -376) + f.brow[i], lean = f.brow[2 + i];
        b.setAttribute("d", `M${cx - 17} ${y - lean / 2}Q${cx} ${y - 8} ${cx + 17} ${y + lean / 2}`);
      });

      const gasp = shown === "bat_ngo", speaking = talk > .1 || gasp, curve = f.curve, y = -274;
      smile.setAttribute("d", `M-22 ${y - curve * .45}Q0 ${y + curve} 22 ${y - curve * .45}`);
      smile.setAttribute("opacity", speaking ? 0 : 1); open.setAttribute("opacity", speaking ? 1 : 0);
      // Miệng nói: mép trên theo nét mặt, mép dưới hạ theo tiếng.
      const w = gasp ? 15 : 23 - 5 * talk, drop = Math.max(8 + 24 * talk, gasp ? 24 : 0), lift = gasp ? -11 : curve * .35;
      lips.setAttribute("d", `M${-w} ${y - 6 - Math.max(lift, 0) * .4}Q0 ${y - 6 + lift} ${w} ${y - 6 - Math.max(lift, 0) * .4}C${w + 3} ${y + drop * .9} ${-w - 3} ${y + drop * .9} ${-w} ${y - 6 - Math.max(lift, 0) * .4}Z`);
      tongue.setAttribute("cy", y + drop * .48); tongue.setAttribute("rx", w * .5); tongue.setAttribute("ry", Math.max(drop * .16, 1));
      if (lip !== undefined) {
        teeth ||= el("path", { fill: "#FFF8EE" }, open);
        const form = lip && window.Lips.shape(lip, 25, 38, -curve * .3), at = `translate(0 ${y})`, show = (n, on) => n.setAttribute("opacity", on ? 1 : 0);
        show(smile, !form || form.shut); show(open, form.hole); show(teeth, form.teeth); show(tongue, form.tongue); open.setAttribute("transform", at);
        if (form.shut) smile.setAttribute("d", `M-23 ${y - curve * .12}Q0 ${y + curve * .2} 23 ${y - curve * .12}`);
        if (form.hole) { lips.setAttribute("d", form.hole); lips.setAttribute("stroke", "#B4524A"); lips.setAttribute("stroke-width", 3 + form.round * 4); }
        if (form.teeth) teeth.setAttribute("d", form.teeth);
        if (form.tongue) { tongue.setAttribute("cy", form.tongue.y); tongue.setAttribute("rx", form.tongue.rx); tongue.setAttribute("ry", form.tongue.ry); }
      }
      sweat.setAttribute("opacity", shown === "lo" ? 1 : 0);
      sweat.setAttribute("transform", `translate(0 ${(((T * .7) % 1) * 12).toFixed(2)}) scale(${girl ? -1 : 1} 1)`);

      arms.forEach((a, i) => {
        const s = i ? 1 : -1, from = POSES[old][i], to = POSES[mood][i], move = blend(idle(old, i, T), idle(mood, i, T), soft);
        const p = blend(from.slice(0, 5), to.slice(0, 5), k), [ex, ey] = p, hx = p[2] + move[0], hy = p[3] + move[1], extra = p[4] + move[2];
        const len = Math.hypot(hx - ex, hy - ey) || 1, ux = (hx - ex) / len, uy = (hy - ey) / len;
        const sx = s * 106, sy = -160, q = 34, back = Math.hypot(ex - sx, ey - sy) || 1;
        const d = `M${sx} ${sy}L${ex - (ex - sx) / back * q} ${ey - (ey - sy) / back * q}Q${ex} ${ey} ${ex + ux * q} ${ey + uy * q}L${hx - ux * 26} ${hy - uy * 26}`;
        a.edge.setAttribute("d", d); a.sleeve.setAttribute("d", d);
        a.cuff.setAttribute("d", `M${hx - ux * 16} ${hy - uy * 16}L${hx - ux * 14} ${hy - uy * 14}`);
        const now = POSES[shown][i], shape = now[5], thumb = { xoe: -s, tro: 1, nam: -s, ep: now[3] < -100 ? -s : s }[shape];
        for (const n in a.forms) a.forms[n].setAttribute("visibility", n === shape ? "inherit" : "hidden");
        a.hand.setAttribute("transform", `translate(${hx.toFixed(2)} ${hy.toFixed(2)}) rotate(${(Math.atan2(uy, ux) * 180 / Math.PI + 90 + extra).toFixed(2)}) scale(${thumb} 1)`);
      });
    };
  };

  /* Bàn, máy tính và cốc nước đặt trước nhân vật. left, right: hai đầu bàn. */
  window.drawDesk = function (el, parent, left, right, depth) {
    const g = el("g", {}, parent);
    if (depth > 60) {
      el("rect", { x: left + 20, y: 10, width: right - left - 40, height: depth, fill: "#8A5230" }, g);
      el("rect", { x: left + 20, y: 26, width: right - left - 40, height: 14, fill: "rgba(0,0,0,.18)" }, g);
    }
    el("rect", { x: left, y: 0, width: right - left, height: 28, rx: depth > 60 ? 0 : 8, fill: "#C47F45" }, g);
    el("rect", { x: left, y: 0, width: right - left, height: 8, rx: 4, fill: "#DDA065" }, g);
    el("path", { d: "M92 -118Q92 -130 104 -130H250Q262 -130 261 -118L256 -8H97Z", fill: "#39406B" }, g);
    el("path", { d: "M92 -118Q92 -130 104 -130H250Q262 -130 261 -118L260.500 -108H92.500Z", fill: "#4C5588" }, g);
    el("circle", { cx: 177, cy: -66, r: 12, fill: "#fff", opacity: .9 }, g);
    el("rect", { x: 78, y: -10, width: 198, height: 12, rx: 6, fill: "#262B4B" }, g);
    el("path", { d: "M-196 -52H-214C-236 -52 -236 -16 -212 -16H-196", stroke: "#D92F63", "stroke-width": 9, fill: "none" }, g);
    el("path", { d: "M-202 -64H-146L-150 -10Q-151 0 -161 0H-187Q-197 0 -198 -10Z", fill: "#F8467B" }, g);
    el("path", { d: "M-201 -46H-147.500L-149 -34H-199.500Z", fill: "#fff" }, g);
  };
})();
