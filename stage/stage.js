/* Vẽ các cảnh bằng SVG. Trang sửa và HyperFrames dùng chung file này.
   Mỗi cảnh dựng một lần, sau đó draw(t) chỉ phụ thuộc vào t nên tua tới lui đều ra cùng một hình. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", INK = "#161616", PAPER = "#FFFFFF", RED = "#D92B1F", FPS = 30;
  // band: đầu dải phụ đề. floor: sàn của nhân vật.
  // Khổ dọc: TikTok và Shorts phủ mô tả lên khoảng 440 px dưới cùng và nút bấm lên mép phải.
  const FORMATS = {
    ngang: { W: 1920, H: 1080, M: 120, top: 96, bottom: 850, source: 880, band: 910, floor: 1080 },
    doc: { W: 1080, H: 1920, M: 120, top: 150, bottom: 1140, source: 1190, band: 1230, floor: 1470 },
  };
  // Có nhân vật thì phụ đề dời lên, để gương mặt nằm trên phần bị phủ còn cái bàn nằm dưới.
  const TALL_HOST = { top: 120, bottom: 925, source: 962, band: 985, floor: 1195 };
  const THEMES = {
    vang: { main: "#FFC72C", on: INK, accent: "#1D4ED8", night: "#FFC72C", shirt: "#1D4ED8" },
    xanh: { main: "#1F4FD8", on: PAPER, accent: "#1F4FD8", night: "#7FA2FF", shirt: "#FFB020" },
    la: { main: "#0B6E4F", on: PAPER, accent: "#0B6E4F", night: "#4FD1A1", shirt: "#FFB020" },
    cam: { main: "#FF6B2C", on: INK, accent: "#C2410C", night: "#FF8A57", shirt: "#1F3A5F" },
  };
  const WITH_HOST = ["tieu_de", "so_lon", "danh_sach", "phan_tram", "cot"];

  const clamp = x => Math.min(Math.max(x, 0), 1);
  /* Khẩu hình trong timing.lips: mỗi khung hình là 0 (ngậm miệng) hoặc [mở, bề ngang, răng trên chạm môi dưới, đầu lưỡi], xem moi.py. */
  const Lips = window.Lips = {
    at: (timing, t) => timing.lips[Math.floor(t * FPS + 1e-6)] || 0,
    /* Nét của miệng quanh gốc toạ độ, dùng chung cho mọi kiểu vẽ. w: nửa bề ngang lúc thường, h: há hết cỡ, corner: khoé miệng thấp xuống bao nhiêu. */
    shape([open, wide, teeth, tongue], w, h, corner = 0) {
      const round = clamp(-wide), half = w * (1 + (wide < 0 ? .52 : .2) * wide), y = corner * (1 - open) * (1 - round) + h * open * (.2 + .1 * round), up = -h * .2 * open, low = h * (.8 * open + .03 + .12 * teeth), n = x => x.toFixed(2);
      const pull = half * (.62 + .44 * round), over = v => (v - y * .25) / .75, top = `M${n(-half)} ${n(y)}C${n(-pull)} ${n(over(up))} ${n(pull)} ${n(over(up))} ${n(half)} ${n(y)}`;
      if (!open) return { shut: `M${n(-half)} ${n(y)}Q0 ${n(-y * .8)} ${n(half)} ${n(y)}` };
      const bite = teeth > .4, edge = bite ? low : up + Math.min(h * .2, (low - up) * .42), side = half * .8, lift = y + (up - y) * .36;
      return {
        round, hole: `${top}C${n(pull)} ${n(over(low))} ${n(-pull)} ${n(over(low))} ${n(-half)} ${n(y)}Z`,
        teeth: round < .6 && low - up > h * .1 && `M${n(-side)} ${n(lift)}Q0 ${n(up * 2 - lift)} ${n(side)} ${n(lift)}Q${n(side * .7)} ${n(edge)} 0 ${n(edge)}Q${n(-side * .7)} ${n(edge)} ${n(-side)} ${n(lift)}Z`,
        tongue: !bite && round < .75 && (open > .3 || tongue > .4) && { y: low - (low - up) * (tongue > .4 ? .3 : .17), rx: half * .52, ry: (low - up) * (tongue > .4 ? .26 : .17) },
      };
    },
    /* Vẽ miệng lên canvas, gốc toạ độ đã ở giữa miệng. look: { ink, line, lip (màu môi), rim (môi dày), shut (nét lúc khép), hole, teeth, tongue } */
    paint(c, form, look) {
      c.lineCap = c.lineJoin = "round"; const path = d => new Path2D(d);
      if (form.shut) { if (look.lip) { c.strokeStyle = look.lip; c.lineWidth = look.shut + look.rim; c.stroke(path(form.shut)); } c.strokeStyle = look.ink; c.lineWidth = look.shut; c.stroke(path(form.shut)); return; }
      const hole = path(form.hole); if (look.lip) { c.strokeStyle = look.lip; c.lineWidth = look.line + look.rim * (2 + form.round * 1.4); c.stroke(hole); }
      c.fillStyle = look.hole; c.fill(hole); c.save(); c.clip(hole);
      if (form.tongue) { c.fillStyle = look.tongue; c.beginPath(); c.ellipse(0, form.tongue.y, form.tongue.rx, form.tongue.ry, 0, 0, Math.PI * 2); c.fill(); }
      if (form.teeth) { c.fillStyle = look.teeth; c.fill(path(form.teeth)); }
      c.restore(); c.strokeStyle = look.ink; c.lineWidth = look.line; c.stroke(hole);
    },
  };
  const ease = (t, start, dur) => 1 - Math.pow(1 - clamp((t - start) / dur), 3);
  const back = (t, start, dur) => { const x = clamp((t - start) / dur); return x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
  const mix = (a, b, p) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - p) + parseInt(b.slice(i, i + 2), 16) * p).toString(16).padStart(2, "0")).join("");
  const dark = c => [.3, .59, .11].reduce((s, m, i) => s + parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * m, 0) < 140;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  const pen = document.createElement("canvas").getContext("2d");
  function width(s, size, weight) { pen.font = `${weight} ${size}px BVP`; return pen.measureText(s).width; }
  function wrap(s, size, weight, maxw) {
    const lines = []; let cur = "";
    for (const w of s.split(/\s+/).filter(Boolean)) {
      const next = cur ? cur + " " + w : w;
      if (cur && width(next, size, weight) > maxw) { lines.push(cur); cur = w; } else cur = next;
    }
    return cur ? lines.concat(cur) : lines;
  }
  /* Cỡ chữ lớn nhất để cả đoạn nằm trong khung, rồi chia các dòng cho cân nhau. */
  function fit(s, weight, maxw, maxh, size, low = 22) {
    for (;;) {
      let lines = wrap(s, size, weight, maxw);
      const wide = Math.max(0, ...lines.map(l => width(l, size, weight)));
      if ((lines.length * size * 1.22 <= maxh && wide <= maxw) || size <= low) {
        const step = Math.max(maxw / 40, 4);
        for (let w = maxw - step; lines.length > 1 && w > step; w -= step) {
          const tighter = wrap(s, size, weight, w);
          if (tighter.length > lines.length || tighter.some(l => width(l, size, weight) > w)) break;
          lines = tighter;
        }
        return { size, lines, h: lines.length * size * 1.22 };
      }
      size = Math.max(size - Math.max(2, Math.floor(size / 20)), low);
    }
  }

  /* Các đoạn chữ ngang hàng nhau thì cùng một cỡ. */
  function even(texts, weight, maxw, maxh, size, low) {
    const least = Math.min(size, ...texts.filter(Boolean).map(s => fit(s, weight, maxw, maxh, size, low).size));
    return texts.map(s => s ? fit(s, weight, maxw, maxh, least, Math.min(low || 22, least)) : { h: 0 });
  }

  const layout = (fmt, project) => fmt === "doc" && project.host !== "khong" ? { ...FORMATS.doc, ...TALL_HOST } : FORMATS[fmt];

  const hasHost = (project, index, tall) => project.host !== "khong" && (tall || (project.scenes[index].mood !== "khong" && WITH_HOST.includes(project.scenes[index].kind)));
  const mood = scene => scene.mood === "khong" ? "binh_thuong" : scene.mood;

  class Scene {
    constructor(project, index, fmt, timing) {
      Object.assign(this, layout(fmt, project), { s: project.scenes[index], project, timing, tall: fmt === "doc", fx: [] });
      const total = project.scenes.length, th = this.th = THEMES[project.theme];
      let tone = index === 0 || index === total - 1 ? "main" : ["paper", "ink", "paper", "main"][(index - 1) % 4];
      if (tone === "main" && index === total - 2 && index) tone = "ink"; // cảnh cuối luôn là màu chính
      this.tone = tone;
      this.bg = { main: th.main, paper: PAPER, ink: INK }[tone];
      this.fg = { main: th.on, paper: INK, ink: PAPER }[tone];
      this.accent = { main: th.on, paper: th.accent, ink: th.night }[tone];
      this.soft = { main: th.on, paper: "#5F5F5F", ink: "#BDBDBD" }[tone];
      this.neg = { main: th.main === "#FFC72C" ? RED : th.on, paper: RED, ink: "#FF6A5E" }[tone];
      this.track = { main: mix(this.bg, this.fg, .22), paper: "#E4E4E4", ink: "#3A3A3A" }[tone];
      this.card = { main: PAPER, paper: "#F0F0EC", ink: "#2B2B2B" }[tone];
      this.cardInk = dark(this.card) ? PAPER : INK;
      this.g = el("g", {});
      el("rect", { width: this.W, height: this.H, fill: this.bg }, this.g);
      this.backdrop();
      const host = hasHost(project, index, this.tall);
      this.was = index && hasHost(project, index - 1, this.tall) ? mood(project.scenes[index - 1]) : null;
      this.opening = index ? null : -1; // cảnh đầu có chữ ngay từ khung hình đầu tiên, thường được lấy làm ảnh bìa
      const panel = !this.tall && (host || (this.s.icon && ["tieu_de", "so_lon"].includes(this.s.kind)));
      this.x1 = panel ? 1290 : this.W - this.M;
      this.w = this.x1 - this.M;
      this[this.s.kind](host);
      if (panel) this.panel(host);
      this.footer(host);
    }

    backdrop() {
      const c = mix(this.bg, this.fg, .05), g = el("g", {}, this.g);
      el("circle", { cx: this.W * .98, cy: this.band * .1, r: this.W * .19, fill: c }, g);
      el("circle", { cx: this.W * .02, cy: this.band * .98, r: this.W * .15, fill: c }, g);
      this.fx.push(t => g.setAttribute("transform", `translate(${(Math.sin(t * .5) * 14).toFixed(2)} ${(Math.cos(t * .4) * 12).toFixed(2)})`));
    }

    at(item) { return this.timing.starts[Math.min(item.line, this.timing.starts.length) - 1] + .1; }

    /* Trồi lên và hiện dần. */
    rise(node, start) {
      this.fx.push(t => { const p = ease(t, start, .5); node.setAttribute("opacity", p); node.setAttribute("transform", `translate(0 ${(32 * (1 - p)).toFixed(2)})`); });
      return node;
    }
    /* Bật ra từ tâm. */
    pop(node, start, cx, cy, dur = .55) {
      this.fx.push(t => { const p = back(t, start, dur); node.setAttribute("opacity", clamp((t - start) / .12)); node.setAttribute("transform", `translate(${cx} ${cy}) scale(${(.55 + .45 * p).toFixed(4)}) translate(${-cx} ${-cy})`); });
      return node;
    }

    lines(f, x, y, fill, weight, align = "start", parent = this.g) {
      const node = el("text", { fill, "font-family": "BVP", "font-size": f.size, "font-weight": weight, "text-anchor": align }, parent);
      f.lines.forEach((l, i) => { el("tspan", { x, y: y + f.size * .96 + i * f.size * 1.22 }, node).textContent = l; });
      return node;
    }
    say(start, f, x, y, { fill = this.fg, weight = 800, align = "start", parent = this.g } = {}) {
      const g = el("g", {}, parent);
      this.lines(f, x, y, fill, weight, align, g);
      this.rise(g, start);
      return y + f.h;
    }
    /* Con số chạy từ 0 tới giá trị thật. */
    count(item, start, size, x, y, { fill = this.accent, align = "start", sign = false, dur = 1.4, parent = this.g } = {}) {
      const node = el("text", { x, y: y + size * .96, fill, "font-family": "BVP", "font-size": size, "font-weight": 800, "text-anchor": align }, parent);
      this.fx.push(t => { node.setAttribute("opacity", t >= start ? 1 : 0); node.textContent = this.amount(item, ease(t, start, dur), sign); });
      return node;
    }
    amount(item, p = 1, sign = false) {
      const v = item.value, a = Math.abs(v), dec = Number.isInteger(a) ? 0 : Math.min((String(a).split(".")[1] || "").length, 2);
      let n = (a * p).toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, "\u0001");
      if (dec) { const [i, d] = (a * p).toFixed(dec).split("."); n = i.replace(/\B(?=(\d{3})+(?!\d))/g, "\u0001") + "\u0002" + d; }
      n = this.project.lang === "en" ? n.replace(/\u0001/g, ",").replace("\u0002", ".") : n.replace(/\u0001/g, ".").replace("\u0002", ",");
      return (v < 0 ? "-" : sign && v > 0 ? "+" : "") + n + (item.suffix === "%" ? "%" : item.suffix ? " " + item.suffix : "");
    }

    label(item) { return [item.label, item.value !== null ? this.amount(item) : ""].filter(Boolean).join(" "); }

    icon(name, x, y, size, parent = this.g) {
      const g = el("svg", { x, y, width: size, height: size, viewBox: "0 0 32 32", overflow: "visible" }, parent);
      g.innerHTML = this.project.art[name] || "";
      return g;
    }
    /* Hình trên miếng thẻ, có bóng như giấy cắt. */
    tile(name, start, x, y, size, fill = this.card) {
      const g = el("g", {}, this.g), pad = size * .13;
      el("rect", { x, y: y + size * .05, width: size, height: size, rx: size * .2, fill: "rgba(0,0,0,.16)" }, g);
      el("rect", { x, y, width: size, height: size, rx: size * .2, fill }, g);
      this.icon(name, x + pad, y + pad, size - 2 * pad, g);
      return this.pop(g, start, x + size / 2, y + size / 2);
    }
    box(parent, x, y, w, h, fill) {
      el("rect", { x, y: y + 10, width: w, height: h, rx: 24, fill: "rgba(0,0,0,.16)" }, parent);
      el("rect", { x, y, width: w, height: h, rx: 24, fill }, parent);
    }

    heading(room = this.tall ? 280 : 180) {
      if (!this.s.heading) return this.top;
      const f = fit(this.s.heading, 800, this.w, room, 76);
      return this.say(this.opening ?? .2, f, this.M, this.top) + (this.tall ? 52 : 34);
    }

    tieu_de() {
      const items = this.s.items.slice(0, 3), M = this.M, art = this.tall && this.s.icon && this.project.host === "khong" ? 300 : 0;
      const room = this.bottom - this.top - (art ? art + 50 : 0);
      const head = fit(this.s.heading, 800, this.w, items.length ? Math.min(room * .6, room - 26 - items.length * (room * .15 + 22)) : room * .9, this.tall ? 128 : 144);
      const rows = items.map(i => fit(i.label || i.note, 700, this.w, room * .15, 58));
      const h = head.h + rows.reduce((s, r) => s + r.h + 22, rows.length ? 26 : 0) + (art ? art + 50 : 0);
      let y = this.top + (this.bottom - this.top - h) / 2;
      if (art) { this.tile(this.s.icon, this.timing.starts[0], M, y, art); y += art + 50; }
      y = this.say(this.opening ?? .25, head, M, y) + 26;
      items.forEach((i, k) => { y = this.say(this.at(i), rows[k], M, y, { fill: this.accent, weight: 700 }) + 22; });
    }

    so_lon(host) {
      const y0 = this.heading(), [first, ...others] = this.s.items, M = this.M;
      if (!first) return;
      const rest = others.slice(0, 3), room = this.bottom - y0, has = first.value !== null, start = this.at(first);
      // Số đếm nhỏ thì vẽ đủ từng ấy hình: "3 bản" là 3 hình.
      const copies = has && first.icon && Number.isInteger(first.value) && first.value >= 1 && first.value <= 8 && first.suffix !== "%" ? first.value : first.icon && !(host && first.icon === this.s.icon) ? 1 : 0;
      const goal = has ? this.amount(first) : first.label, gap = 20;
      const under = [has ? first.label : "", first.note].filter(Boolean).map(s => fit(s, 700, this.w, room * .14, 56));
      const more = rest.map(i => { const s = (i.value !== null ? this.amount(i) + ": " : "") + (i.label || i.note); return fit(s, 700, this.w - (i.icon ? 88 : 36), room * .11, 46); });
      const texts = under.reduce((s, f) => s + f.h + 6, 0) + more.reduce((s, f) => s + f.h + 24, 0), left = room - texts - 4;
      // Số ngắn thì hình đứng cạnh số, còn lại hình nằm hàng trên.
      let big = fit(goal, 800, this.w, Math.min(left, 340), 280), art = 0, side = false;
      if (copies) {
        art = Math.min((this.w - width(goal, big.size, 800) - 50) / copies - gap, big.size * .8, 230);
        side = big.lines.length === 1 && art >= 130;
        if (!side && copies === 1) art = 0; // một hình thì chỉ vẽ khi còn đủ chỗ cạnh số
        else if (!side) { art = Math.min((this.w + gap) / copies - gap, left * .42, 230); big = fit(goal, 800, this.w, left - art - 26, 260); }
      }
      const h = big.h + (art && !side ? art + 26 : 0) + texts + 4;
      let y = y0 + Math.max((room - h) / 2, 0);
      const ax = side ? M + width(goal, big.size, 800) + 50 : M, ay = side ? y + (big.h - art) / 2 : y;
      for (let k = 0; k < copies; k++) this.tile(first.icon, start + .1 + k * .18, ax + k * (art + gap), ay, art);
      if (art && !side) y += art + 26;
      if (has && big.lines.length === 1) this.count(first, start, big.size, M, y, { dur: 1.6 }); else this.say(start, big, M, y, { fill: this.accent });
      y += big.h + 4;
      under.forEach(f => { y = this.say(start + .2, f, M, y, { weight: 700 }) + 6; });
      rest.forEach((i, k) => {
        y += 18;
        const f = more[k], s = this.at(i);
        if (i.icon) { const z = Math.min(64, f.h * 1.15); this.pop(this.wrapped(g => this.icon(i.icon, M + 32 - z / 2, y + (f.h - z) / 2, z, g)), s, M + 32, y + f.h / 2); }
        else this.rise(this.wrapped(g => el("rect", { x: M, y: y + 6, width: 10, height: f.h - 10, rx: 5, fill: this.accent }, g)), s);
        y = this.say(s, f, M + (i.icon ? 88 : 36), y, { weight: 700 }) + 6;
      });
    }
    wrapped(make) { const g = el("g", {}, this.g); make(g); return g; }

    cot() {
      const items = this.s.items.filter(i => i.value !== null);
      if (!items.length) return this.danh_sach();
      const y0 = this.heading(), n = items.length, col = this.w / n, bar = Math.min(col * .66, 300);
      const labels = items.map(i => fit(i.label, 700, col - 20, 100, 36, 18));
      const art = items.some(i => i.icon) ? Math.min(col * .4, 84) : 0;
      const labelH = Math.max(...labels.map(f => f.h)) + 26 + (art ? art + 6 : 0);
      const signed = items.some(i => i.value < 0);
      const size = Math.min(...items.map(i => fit(this.amount(i, 1, signed), 800, col - 16, 95, 72, 20).size)), valueH = size * 1.22 + 14;
      const up = Math.max(0, ...items.map(i => i.value)), down = Math.max(0, ...items.map(i => -i.value));
      const above = Math.max(up ? valueH : 0, down ? labelH : 0), below = Math.max(down ? valueH : 0, up ? labelH : 0);
      const room = this.bottom - y0 - above - below, scale = room / (up + down || 1), base = y0 + above + up * scale;
      items.forEach((item, i) => {
        const v = item.value, start = this.at(item), cx = this.M + col * (i + .5), len = Math.abs(v) * scale;
        const fill = v < 0 ? this.neg : v === up ? this.accent : this.soft;
        const r = el("rect", { x: cx - bar / 2, width: bar, rx: 10, fill }, this.g);
        const num = this.count(item, start, size, cx, 0, { fill, align: "middle", sign: signed, dur: 1.1 });
        this.fx.push(t => {
          const l = len * ease(t, start, 1.1), y = v < 0 ? base : base - l;
          r.setAttribute("y", y); r.setAttribute("height", l);
          num.setAttribute("y", (v < 0 ? base + l + 8 : y - valueH) + size * .96);
        });
        const f = labels[i], top = v < 0 ? base - labelH + 6 : base + 14;
        if (item.icon) this.pop(this.wrapped(g => this.icon(item.icon, cx - art / 2, top, art, g)), start, cx, top + art / 2);
        this.say(start, f, cx, top + (art ? art + 6 : 0), { weight: 700, align: "middle" });
      });
      el("rect", { x: this.M, y: base - 1.5, width: this.w, height: 3, fill: this.fg }, this.g);
    }

    phan_tram() {
      const items = this.s.items.filter(i => i.value !== null).slice(0, 3);
      if (!items.length) return this.danh_sach();
      let y0 = this.heading();
      const room = this.bottom - y0, row = Math.min(room / items.length, this.tall ? 380 : 250);
      y0 += (room - row * items.length) / 2;
      items.forEach((i, k) => {
        const start = this.at(i), y = y0 + k * row, art = i.icon ? row * .66 : 0, x = this.M + (art ? art + 34 : 0), w = this.x1 - x;
        if (art) this.tile(i.icon, start, this.M, y + (row * .9 - art) / 2, art);
        const size = Math.min(row * .38, 120), thick = Math.min(row * .17, 46), label = i.label || i.note;
        this.count(i, start, size, x, y);
        let by = y + size * 1.22;
        if (this.tall) by = this.say(start, fit(label, 700, w, row * .26, 46), x, by, { weight: 700 }) + 12;
        else {
          const lx = x + width(this.amount(i), size, 800) + 34, f = fit(label, 700, this.x1 - lx, size * 1.15, 46);
          this.say(start, f, lx, by - f.h - size * .16, { weight: 700 });
        }
        const g = this.wrapped(g => el("rect", { x, y: by, width: w, height: thick, rx: thick / 2, fill: this.track }, g));
        const fill = el("rect", { x, y: by, height: thick, rx: thick / 2, fill: this.accent }, g);
        this.fx.push(t => { g.setAttribute("opacity", t >= start ? 1 : 0); fill.setAttribute("width", w * clamp(i.value / 100) * ease(t, start, 1.3)); });
      });
    }

    danh_sach() {
      const items = this.s.items.slice(0, 5);
      let y0 = this.heading();
      if (!items.length) return;
      const room = this.bottom - y0, row = Math.min(room / items.length, this.tall ? 280 : 215);
      y0 += (room - row * items.length) / 2;
      const size = Math.min(row * .72, 150), x = this.M + size + 40;
      const labels = even(items.map(i => this.label(i)), 800, this.x1 - x, row * (items.some(i => i.note) ? .5 : .8), 66, 17);
      const notes = even(items.map(i => i.note), 500, this.x1 - x, row * .36, 40, 17);
      items.forEach((i, k) => {
        const start = this.at(i), y = y0 + k * row, mid = y + row / 2, a = labels[k], b = notes[k];
        if (i.icon) this.tile(i.icon, start, this.M, mid - size / 2, size);
        else {
          const g = el("g", {}, this.g), f = fit(String(k + 1), 800, size, size, size * .6);
          el("circle", { cx: this.M + size / 2, cy: mid, r: size / 2, fill: this.accent }, g);
          this.lines(f, this.M + size / 2, mid - f.h / 2 + f.size * .03, this.bg, 800, "middle", g);
          this.pop(g, start, this.M + size / 2, mid);
        }
        const end = this.say(start + .1, a, x, mid - (a.h + b.h) / 2);
        if (i.note) this.say(start + .22, b, x, end, { fill: this.soft, weight: 500 });
      });
    }

    /* Dãy thẻ cùng cỡ, có hình phía trên, chữ phía dưới (hoặc hình trái, chữ phải khi thẻ dẹt). boxes: [x, y, màu chữ]. */
    fill(items, boxes, w, h, sizes) {
      const flat = w > h * 1.9, pad = flat ? 28 : Math.min(w, h) * .08, art = !items.some(i => i.icon) ? 0 : flat ? Math.min(h * .7, 150) : Math.min(h * .4, w * .5, 240);
      const tw = w - 2 * pad - (flat && art ? art + pad : 0), th = h - 2 * (flat ? h * .08 : pad) - (!flat && art ? art + 16 : 0), noted = items.some(i => i.note);
      const labels = even(items.map(i => this.label(i)), 800, tw, noted ? th * .5 - 5 : th * .95, sizes[0], 17), notes = even(items.map(i => i.note), 700, tw, th * .48 - 5, sizes[1], 17);
      items.forEach((item, k) => {
        const [x, y, ink] = boxes[k], a = labels[k], b = notes[k], start = this.at(item), mine = item.icon ? art : 0;
        const text = a.h + (item.note ? b.h + 8 : 0), align = flat ? "start" : "middle";
        const tx = flat ? x + pad + (mine ? art + pad : 0) : x + w / 2;
        let ty = flat ? y + (h - text) / 2 : y + (h - text - (mine ? art + 16 : 0)) / 2;
        if (mine) {
          const ax = flat ? x + pad : x + (w - art) / 2, ay = flat ? y + (h - art) / 2 : ty;
          this.pop(this.wrapped(g => this.icon(item.icon, ax, ay, art, g)), start + .2, ax + art / 2, ay + art / 2);
          if (!flat) ty += art + 16;
        }
        ty = this.say(start + .25, a, tx, ty, { fill: ink, align });
        if (item.note) this.say(start + .35, b, tx, ty + 8, { fill: ink, weight: 700, align });
      });
    }

    so_sanh() {
      const items = this.s.items.slice(0, 2);
      if (items.length < 2) return this.danh_sach();
      const y0 = this.heading(), gap = 48, room = this.bottom - y0 - 20;
      const w = this.tall ? this.w : (this.w - gap) / 2, h = this.tall ? (room - gap) / 2 : room;
      const boxes = items.map((i, k) => {
        const start = this.at(i), x = this.tall ? this.M : this.M + k * (w + gap), y = this.tall ? y0 + k * (h + gap) : y0;
        const fill = k ? (this.tone === "main" && !dark(this.fg) ? "#0F1B3D" : this.accent) : this.card;
        this.pop(this.wrapped(g => this.box(g, x, y, w, h, fill)), start, x + w / 2, y + h / 2);
        return [x, y, dark(fill) ? PAPER : INK];
      });
      this.fill(items, boxes, w, h, [84, 44]);
    }

    quy_trinh() {
      // Khổ dọc mà từ 4 bước thì đánh số thay cho mũi tên, để chữ còn đủ to trên điện thoại.
      const dense = this.tall && this.s.items.length > 3;
      const items = this.s.items.slice(0, 5).map((i, k) => dense && i.label ? { ...i, label: `${k + 1}. ${i.label}` } : i), y0 = this.heading(dense ? 95 : undefined);
      if (!items.length) return;
      const n = items.length, gap = dense ? 22 : this.tall ? 46 : 72, room = this.bottom - y0 - 20;
      const w = this.tall ? this.w : (this.w - gap * (n - 1)) / n, h = this.tall ? Math.min((room - gap * (n - 1)) / n, 270) : Math.min(room, 520);
      const oy = y0 + (room - (this.tall ? h * n + gap * (n - 1) : h)) / 2;
      const boxes = items.map((i, k) => {
        const start = this.at(i), x = this.tall ? this.M : this.M + k * (w + gap), y = this.tall ? oy + k * (h + gap) : oy;
        if (k && !dense) {
          const cx = this.tall ? this.W / 2 : x - gap / 2, cy = this.tall ? y - gap / 2 + 5 : y + h / 2;
          this.pop(this.wrapped(g => el("path", { d: "M-24 -5H4V-20L28 0L4 20V5H-24Z", fill: this.fg, transform: `translate(${cx} ${cy})${this.tall ? " rotate(90) scale(.66)" : ""}` }, g)), start - .1, cx, cy);
        }
        this.pop(this.wrapped(g => this.box(g, x, y, w, h, this.card)), start, x + w / 2, y + h / 2);
        return [x, y, this.cardInk];
      });
      this.fill(items, boxes, w, h, [52, 36]);
    }

    minh_hoa() {
      const items = this.s.items.slice(0, 4), y0 = this.heading();
      if (!items.length) return;
      // Thử mọi cách chia hàng, lấy cách cho hình to nhất.
      const n = items.length, room = this.bottom - y0;
      const plans = items.map((_, k) => {
        const cols = k + 1, cw = this.w / cols, ch = room / Math.ceil(n / cols);
        const labels = even(items.map(i => this.label(i)), 800, cw - 28, ch * .24, 56, 17), notes = even(items.map(i => i.note), 500, cw - 28, ch * .2, 38, 17);
        const texts = labels.map((a, i) => ({ a, b: notes[i], h: a.h + notes[i].h + 24 }));
        return { cols, cw, ch, texts, art: Math.min(cw - 24, ch - Math.max(...texts.map(x => x.h)) - 20, 460) };
      });
      const { cols, cw, ch, texts, art } = plans.reduce((a, b) => b.art > a.art ? b : a);
      items.forEach((i, k) => {
        const start = this.at(i), row = Math.floor(k / cols), last = row === Math.floor((n - 1) / cols) ? n - row * cols : cols;
        const cx = this.M + this.w / 2 + (k % cols - (last - 1) / 2) * cw, { a, b } = texts[k];
        const y = y0 + row * ch + (ch - art - Math.max(...texts.map(x => x.h))) / 2;
        const g = el("g", {}, this.g), bob = el("g", {}, g);
        el("circle", { cx, cy: y + art / 2, r: art / 2, fill: this.tone === "paper" ? mix(PAPER, this.th.main, .3) : this.tone === "main" ? mix(this.bg, PAPER, .8) : "#3A3A3A" }, g);
        g.appendChild(bob);
        if (i.icon) this.icon(i.icon, cx - art * .34, y + art * .16, art * .68, bob);
        else this.lines(fit(String(k + 1), 800, art, art, art * .5), cx, y + art * .18, this.tone === "ink" ? PAPER : INK, 800, "middle", bob);
        this.pop(g, start, cx, y + art / 2);
        this.fx.push(t => bob.setAttribute("transform", `translate(0 ${(Math.sin(t * 2 + k) * 6).toFixed(2)})`));
        const end = this.say(start + .2, a, cx, y + art + 24, { align: "middle" });
        if (i.note) this.say(start + .3, b, cx, end, { fill: this.soft, weight: 500, align: "middle" });
      });
    }

    /* Khung bên phải của khổ ngang: nhân vật với bong bóng suy nghĩ, hoặc một hình lớn. */
    panel(host) {
      const cx = 1575, start = this.timing.starts[0];
      if (!host) {
        const g = el("g", {}, this.g), bob = el("g", {}, g);
        el("circle", { cx, cy: 470, r: 250, fill: this.tone === "main" ? PAPER : this.th.main }, g);
        g.appendChild(bob);
        this.icon(this.s.icon, cx - 165, 305, 330, bob);
        this.pop(g, start, cx, 470);
        this.fx.push(t => bob.setAttribute("transform", `translate(0 ${(Math.sin(t * 2) * 8).toFixed(2)})`));
        return;
      }
      const disc = el("circle", { cx, cy: 640, r: 282, fill: this.tone === "main" ? mix(this.bg, PAPER, .55) : this.th.main }, this.g);
      if (!this.was) this.pop(disc, .05, cx, 640);
      this.host(cx, 884, 1.08, -258, 282, 0);
      this.thought(1712, 190, 1, [[-92, 100, 19], [-116, 134, 11]]);
    }

    /* Nhân vật sau bàn, bàn kéo từ left tới right. */
    host(x, y, scale, left, right, depth) {
      const g = el("g", { transform: `translate(${x} ${y}) scale(${scale})` }, this.g);
      const draw = window.drawHost(el, g, this.project.host, this.th.shirt);
      window.drawDesk(el, g, left, right, depth);
      const mouth = this.timing.mouth || [], lip = t => this.timing.lips && Lips.at(this.timing, t);
      this.fx.push((t, T) => draw(t, T, mood(this.s), this.was, mouth[Math.floor(t * 15 + 1e-6)] || 0, lip(t)));
    }

    /* Bong bóng suy nghĩ hình đám mây, tail là các chấm nối về phía đầu nhân vật. */
    thought(cx, cy, scale, tail) {
      if (!this.s.icon) return;
      const g = el("g", {}, this.g), at = `translate(${cx} ${cy}) scale(${scale})`;
      const puffs = [[-70, -38, 62], [2, -66, 68], [74, -34, 62], [84, 32, 56], [22, 62, 62], [-54, 48, 62], [0, 0, 88], ...tail];
      [[INK, 7], [PAPER, 0]].forEach(([fill, more]) => { const layer = el("g", { transform: at, fill }, g); puffs.forEach(([x, y, r]) => el("circle", { cx: x, cy: y, r: r + more }, layer)); });
      const bob = el("g", {}, g);
      this.icon(this.s.icon, cx - 80 * scale, cy - 82 * scale, 160 * scale, bob);
      this.fx.push(t => bob.setAttribute("transform", `translate(0 ${(Math.sin(t * 2) * 4).toFixed(2)})`));
      this.pop(g, this.timing.starts[0] + .3, cx + tail[1][0] * scale, cy + tail[1][1] * scale);
    }

    /* Dòng nguồn, dải phụ đề và sàn của khổ dọc. */
    footer(host) {
      const { W, H, M, band } = this;
      if (this.s.source) {
        const f = fit((this.project.lang === "en" ? "Source: " : "Nguồn: ") + this.s.source, 500, W - 2 * M, 34, 26, 16);
        this.lines({ ...f, lines: f.lines.slice(0, 1) }, M, this.source - 24, this.soft, 500);
      }
      const strip = this.tone === "ink" ? "#2A2A2A" : INK, floor = this.tall && host;
      el("rect", { y: band, width: W, height: H - band, fill: strip }, this.g);
      if (floor) {
        el("rect", { y: this.floor, width: W, height: H - this.floor, fill: this.tone === "main" ? mix(this.th.main, PAPER, .78) : this.th.main }, this.g);
        const x = this.project.scenes.some(s => s.icon) ? 400 : 540;
        this.host(x, 1738, 1.06, -x, W - x, 300);
        this.thought(812, 1362, 1.02, [[-124, 26, 17], [-151, 40, 10]]);
      }
      const size = this.tall ? 52 : 46, bottom = floor ? this.floor : this.tall ? 1470 : H;
      this.s.lines.forEach((line, i) => {
        let f = fit(line, 700, W - 2 * M, (bottom - band - 34) / 1.3 * 1.22, size);
        const h = f.lines.length * f.size * 1.3, y = band + (bottom - band - h) / 2, g = el("text", { fill: PAPER, "font-family": "BVP", "font-size": f.size, "font-weight": 700, "text-anchor": "middle" }, this.g);
        f.lines.forEach((l, k) => { el("tspan", { x: W / 2, y: y + f.size * 1.02 + k * f.size * 1.3 }, g).textContent = l; });
        this.fx.push(t => g.setAttribute("opacity", this.current(t) === i ? 1 : 0));
      });
    }
    current(t) {
      const { starts, ends, still } = this.timing;
      if (still) return 0;
      for (let i = starts.length - 1; i >= 0; i--) if (t >= starts[i] - .1) return t < ends[i] + .25 ? i : -1;
      return -1;
    }

    draw(t, T = t) { this.fx.forEach(f => f(t, T)); }
  }

  const STILL = 101; // đủ muộn để mọi thứ đã hiện, và không trúng lúc nhân vật chớp mắt
  function canvas(fmt) {
    const { W, H } = FORMATS[fmt];
    return el("svg", { xmlns: NS, viewBox: `0 0 ${W} ${H}`, width: W, height: H });
  }

  window.Stage = {
    FORMATS, hasHost,
    ready: art => Promise.all([...[500, 700, 800].map(w => document.fonts.load(`${w} 40px BVP`, "Ắộđ")), art && Story.load(art)]),
    /* Một cảnh, dùng cho trang sửa. Không có timing thì hiện khung hình đầy đủ của cảnh. */
    scene(project, index, fmt, timing) {
      if (project.style === "nguoi_que") return Story.scene(project, index, fmt, timing);
      if (project.style === "van_hoc") return VanHoc.scene(project, index, fmt, timing);
      const n = project.scenes[index].lines.length, svg = canvas(fmt);
      const s = new Scene(project, index, fmt, timing || { starts: Array(n).fill(0), ends: Array(n).fill(0), still: true });
      svg.appendChild(s.g);
      s.draw(STILL);
      return { svg, draw: t => s.draw(t) };
    },
    /* Cả video. Cảnh mới trượt vào che cảnh cũ. */
    film(project, timings, fmt) {
      if (project.style === "nguoi_que") return Story.film(project, timings, fmt);
      if (project.style === "van_hoc") return VanHoc.film(project, timings, fmt);
      const svg = canvas(fmt), { W, H } = FORMATS[fmt], CUT = .45;
      let at = 0;
      const parts = timings.map((timing, i) => {
        const s = new Scene(project, i, fmt, timing), id = "canh-" + i, start = at, length = timing.frames / FPS;
        const clip = el("rect", { width: W, height: H }, el("clipPath", { id }, svg));
        const g = el("g", { "clip-path": `url(#${id})`, visibility: "hidden" }, svg);
        g.appendChild(s.g);
        at += length;
        return { s, g, clip, start, end: at, length };
      });
      return { svg, duration: at, draw(T) {
        const now = Math.max(parts.findIndex(p => T < p.end), T >= at ? parts.length - 1 : 0);
        parts.forEach((p, i) => {
          const t = T - p.start, leaving = i === now - 1 && T - parts[now].start < CUT;
          p.g.setAttribute("visibility", i === now || leaving ? "visible" : "hidden");
          if (i === now) { p.clip.setAttribute("width", i ? W * ease(t, 0, CUT) : W); p.s.draw(t, T); }
          if (leaving) { p.clip.setAttribute("width", W); p.s.draw(p.length, T); }
        });
      } };
    },
  };
})();
