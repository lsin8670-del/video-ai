/* Nhân vật dẫn chuyện: gốc toạ độ ở giữa cạnh dưới, đầu cao khoảng 520 đơn vị. */
(function () {
  "use strict";
  const SKIN = "#F1BE93", SHADE = "#E0A377", HAIR = "#2B2118";
  // Khuỷu và bàn tay của [tay trái, tay phải] theo hướng người xem.
  const POSES = {
    binh_thuong: [[-158, -118, -34, -92], [158, -118, 34, -84]],
    vui: [[-212, -226, -236, -396], [158, -118, 70, -60]],
    chi: [[-214, -214, -322, -300], [158, -118, 70, -60]],
    lo: [[-196, -196, -92, -352], [196, -196, 92, -352]],
    nghi: [[-150, -96, 40, -128], [148, -126, 26, -300]],
    bat_ngo: [[-218, -206, -232, -372], [218, -206, 232, -372]],
  };
  // Lông mày: [độ cao, độ nghiêng trái, độ nghiêng phải]; miệng khép: độ cong.
  const FACES = {
    binh_thuong: [0, 0, 0, 9], vui: [-4, -4, 4, 18], chi: [-3, -3, 3, 13],
    lo: [-2, -13, 13, -10], nghi: [-2, 8, -10, -2], bat_ngo: [-14, -4, 4, 3],
  };
  const HAIRS = {
    nu: {
      back: "M-104 -404C-118 -540 118 -540 104 -404C112 -340 122 -286 92 -262C40 -246 -40 -246 -92 -262C-122 -286 -112 -340 -104 -404Z",
      front: "M-96 -396C-104 -470 -70 -512 0 -512C70 -512 104 -470 96 -396C84 -428 62 -452 30 -462C-6 -436 -60 -430 -96 -396Z",
    },
    nam: {
      back: "",
      front: "M-97 -400C-112 -478 -74 -524 -8 -522C64 -532 112 -486 97 -400C90 -418 84 -436 78 -448C30 -440 -30 -446 -62 -466C-80 -448 -90 -424 -97 -400Z",
    },
  };

  window.drawHost = function (el, parent, who, shirt) {
    const g = el("g", {}, parent), hair = HAIRS[who];
    const upper = el("g", {}, g), head = el("g", {}, upper);
    if (hair.back) el("path", { d: hair.back, fill: HAIR }, head);
    el("rect", { x: -36, y: -318, width: 72, height: 80, rx: 30, fill: SHADE }, upper);
    el("path", { d: "M-150 40L-146 -168C-144 -232 -104 -254 -42 -262Q0 -226 42 -262C104 -254 144 -232 146 -168L150 40Z", fill: shirt }, upper);
    el("path", { d: "M-42 -262Q0 -196 42 -262L52 -258Q0 -176 -52 -258Z", fill: "#fff", opacity: .85 }, upper);
    const face = el("g", {}, upper);
    el("circle", { cx: -92, cy: -386, r: 19, fill: SHADE }, face);
    el("circle", { cx: 92, cy: -386, r: 19, fill: SHADE }, face);
    el("path", { d: "M-90 -420C-92 -500 92 -500 90 -420C92 -340 60 -290 0 -290C-60 -290 -92 -340 -90 -420Z", fill: SKIN }, face);
    el("path", { d: hair.front, fill: HAIR }, face);
    el("circle", { cx: -54, cy: -360, r: 15, fill: "#EE8F72", opacity: .45 }, face);
    el("circle", { cx: 54, cy: -360, r: 15, fill: "#EE8F72", opacity: .45 }, face);
    const eyes = [-36, 36].map(x => el("ellipse", { cx: x, cy: -394, rx: 8.5, ry: 11.5, fill: HAIR }, face));
    const brows = [-36, 36].map(() => el("path", { stroke: HAIR, "stroke-width": 7, "stroke-linecap": "round", fill: "none" }, face));
    el("path", { d: "M-6 -366Q0 -360 6 -366", stroke: SHADE, "stroke-width": 5, "stroke-linecap": "round", fill: "none" }, face);
    const smile = el("path", { stroke: "#8A3B2E", "stroke-width": 6, "stroke-linecap": "round", fill: "none" }, face);
    const open = el("ellipse", { cx: 0, cy: -334, fill: "#7A2E28" }, face);
    const arms = [0, 1].map(() => {
      const a = el("g", {}, upper);
      return { edge: el("path", { stroke: "rgba(0,0,0,.16)", "stroke-width": 60, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" }, a),
        sleeve: el("path", { stroke: shirt, "stroke-width": 52, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" }, a),
        finger: el("path", { stroke: SKIN, "stroke-width": 17, "stroke-linecap": "round", fill: "none" }, a),
        hand: el("circle", { r: 30, fill: SKIN }, a) };
    });

    /* t: giây trong cảnh, T: giây trong cả video, talk: độ mở miệng 0-1 */
    return function (t, T, mood, talk) {
      const pose = POSES[mood], rest = POSES.binh_thuong, f = FACES[mood];
      const x = Math.min(Math.max((t - .25) / .55, 0), 1), k = x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
      const sway = Math.sin(T * 1.7), nod = Math.sin(T * 5.3) * talk;
      upper.setAttribute("transform", `translate(0 ${(sway * 3).toFixed(2)})`);
      face.setAttribute("transform", `rotate(${(sway * 1.3 + (mood === "nghi" ? 4 * Math.min(x, 1) : 0)).toFixed(2)} 0 -300) translate(0 ${(nod * 3).toFixed(2)})`);
      head.setAttribute("transform", face.getAttribute("transform"));
      const beat = T % 3.7, lid = beat < .14 ? Math.abs(beat - .07) / .07 : 1;
      eyes.forEach(e => e.setAttribute("transform", `translate(0 ${-394 * (1 - Math.max(lid, .1))}) scale(1 ${Math.max(lid, .1)})`));
      brows.forEach((b, i) => {
        const cx = i ? 36 : -36, y = -424 + f[0] * k, tilt = f[1 + i] * k;
        b.setAttribute("d", `M${cx - 16} ${y - tilt / 2}Q${cx} ${y - 7} ${cx + 16} ${y + tilt / 2}`);
      });
      const speaking = talk > .12 || mood === "bat_ngo";
      const curve = 9 + (f[3] - 9) * k;
      smile.setAttribute("d", `M-22 ${-336 - curve / 3}Q0 ${-336 + curve} 22 ${-336 - curve / 3}`);
      smile.setAttribute("opacity", speaking ? 0 : 1);
      open.setAttribute("opacity", speaking ? 1 : 0);
      open.setAttribute("rx", 15 + 6 * (1 - talk));
      open.setAttribute("ry", Math.max(4 + 15 * talk, mood === "bat_ngo" ? 13 : 0));
      arms.forEach((a, i) => {
        const p = pose[i].map((v, j) => rest[i][j] + (v - rest[i][j]) * k), s = i ? 1 : -1;
        const wave = mood === "vui" && !i ? Math.sin(T * 7) * 16 * Math.min(x, 1) : sway * 3;
        const [ex, ey] = p, hx = p[2] + wave, hy = p[3];
        const d = `M${s * 116} -204Q${ex} ${ey} ${hx + (ex - hx) * .16} ${hy + (ey - hy) * .16}`;
        a.edge.setAttribute("d", d); a.sleeve.setAttribute("d", d);
        a.hand.setAttribute("cx", hx); a.hand.setAttribute("cy", hy);
        const point = mood === "chi" && !i && x > .4;
        a.finger.setAttribute("d", point ? `M${hx} ${hy - 8}L${hx - 44} ${hy - 34}` : "");
      });
    };
  };
})();
