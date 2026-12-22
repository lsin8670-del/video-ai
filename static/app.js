const KINDS = { tieu_de: "Chữ lớn", so_lon: "Một con số", cot: "Biểu đồ cột", phan_tram: "Tỷ lệ phần trăm", danh_sach: "Danh sách", so_sanh: "So sánh hai bên", quy_trinh: "Các bước", minh_hoa: "Hình minh hoạ" };
const HOSTS = { nu: "Nữ", nam: "Nam", khong: "Không có" };
const MOODS = { binh_thuong: "Bình thường", vui: "Vui, vẫy tay", chi: "Chỉ tay", lo: "Lo lắng", nghi: "Suy nghĩ", bat_ngo: "Bất ngờ", khong: "Ẩn ở khổ ngang" };
const STYLES = { so_do: "Sơ đồ động", nguoi_que: "Kể chuyện người que" };
const PLACES = { pho: "Đường phố", lang_que: "Làng quê", cho: "Chợ", nha: "Phòng khách", phong_ngu: "Phòng ngủ", lop_hoc: "Lớp học, phòng họp", van_phong: "Văn phòng", phong_may: "Phòng máy chủ", quan_ca_phe: "Quán cà phê", benh_vien: "Bệnh viện", nha_may: "Nhà máy", biet_thu: "Trước nhà cũ", trong: "Nền trống" };
const LIGHTS = { ngay: "Ban ngày", chieu: "Chiều tà", dem: "Ban đêm" };
const WEATHERS = { tanh: "Trời tạnh", mua: "Mưa", giong: "Mưa giông" };
const LOOKS = { nam: "Nam", nu: "Nữ", be_trai: "Bé trai", be_gai: "Bé gái", ong: "Ông già", ba: "Bà già", ma: "Hồn ma" };
const SHIRTS = { xanh: "Xanh dương", do: "Đỏ", la: "Xanh lá", vang: "Vàng", tim: "Tím", ngoc: "Xanh ngọc", trang: "Trắng", den: "Đen" };
const ACTIONS = { vao: "Đi vào", ra: "Đi ra", dung: "Đứng", di_bo: "Đi bộ", chi: "Chỉ tay", vay: "Vẫy tay", ngoi: "Ngồi", nghi: "Suy nghĩ", om_dau: "Ôm đầu", nhay: "Nhảy mừng", giat_minh: "Giật mình", nga: "Ngã xuống", nam: "Nằm trên giường" };
const FACES = { thuong: "Thường", vui: "Vui", lo: "Lo", buon: "Buồn", gian: "Giận", bat_ngo: "Bất ngờ" };
const SPOTS = { 1: "Mép trái", 2: "Trái", 3: "Giữa", 4: "Phải", 5: "Mép phải" };
const LANGS = { vi: "Tiếng Việt", en: "Tiếng Anh" };
const PLATFORMS = { youtube: "YouTube", tiktok: "TikTok", shorts: "YouTube Shorts", ca_hai: "YouTube và TikTok" };
const SHAPES = { ngang: "Ngang 16:9", doc: "Dọc 9:16", "ngang,doc": "Cả ngang và dọc" };
const TONES = { gan_gui: "Gần gũi", tin_tuc: "Tin tức", ke_chuyen: "Kể chuyện" };
const USUAL = { youtube: ["ngang", "vua"], tiktok: ["doc", "ngan"], shorts: ["doc", "ngan"], ca_hai: ["ngang,doc", "vua"] };
const LENGTHS = { ngan: "Ngắn, dưới 1 phút", vua: "Vừa, 1-2 phút", dai: "Dài, 3-4 phút", p10: "Khoảng 10 phút", p20: "Khoảng 20 phút" };
const THEMES = { vang: "Vàng", xanh: "Xanh dương", la: "Xanh lá", cam: "Cam" };
const FORMATS = { ngang: "Ngang 16:9", doc: "Dọc 9:16" };
const main = document.getElementById("main");
let voices = [], tube = { ready: false, channels: [] }, project, view = "ngang", timer, poll, saving = Promise.resolve(), sound, gallery;

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list") e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
const field = (label, input) => el("label", {}, label, input);
const select = (options, value, onchange) => el("select", { onchange }, Object.entries(options).map(([k, v]) => el("option", { value: k, selected: k === value }, v)));

function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.textContent = "", 5000);
}

async function api(path, method = "GET", body) {
  let r;
  try {
    r = await fetch("/api" + path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) });
  } catch { throw new Error("Không kết nối được tool. Kiểm tra xem tool còn đang chạy không."); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Dữ liệu nhập chưa đúng. Kiểm tra lại các ô.");
  return data;
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

function speaker(value, onchange) {
  const pick = el("select", { "aria-label": "Giọng đọc", onchange: () => { sound?.pause(); onchange?.(pick.value); } }, voices.map(v => el("option", { value: v.name, selected: v.name === value }, `${v.name} (${v.about})`)));
  const hear = player("Nghe mẫu", "outline", async () => `/api/voices/${encodeURIComponent(pick.value)}.wav`);
  return { pick, node: el("div", {}, el("label", {}, "Giọng đọc"), el("div", { className: "voice" }, pick, hear)) };
}

/* prepare trả về địa chỉ âm thanh, moving(giây) chạy theo tiếng, rested() khi tiếng dừng. */
function player(name, className, prepare, moving, rested) {
  const b = el("button", { className, onclick: guard(async () => {
    if (sound && !sound.paused) { sound.pause(); if (sound.button === b) return; }
    b.disabled = true; b.textContent = "Đang tạo giọng";
    try {
      const mine = sound = new Audio(await prepare());
      mine.button = b;
      mine.onpause = mine.onended = () => { b.textContent = name; rested?.(); };
      await mine.play();
      b.textContent = "Dừng";
      const step = () => { if (mine.paused || mine.ended) return; moving(mine.currentTime); requestAnimationFrame(step); };
      if (moving) step();
    } catch { b.textContent = name; rested?.(); throw new Error("Không phát được giọng đọc. Hãy thử lại."); } finally { b.disabled = false; }
  }) }, name);
  return b;
}

function drawing(icon, size) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 32 32", width: size, height: size, "aria-hidden": true })) svg.setAttribute(k, v);
  svg.innerHTML = project.art[icon] || "";
  return svg;
}

/* Nút mở bảng chọn hình cho target.icon, label nói rõ hình của cái gì. */
function pictureButton(target, label, text, done) {
  const face = () => target.icon ? [drawing(target.icon, 30), text && "Đổi hình"] : [text ? "Thêm hình" : "+"];
  const b = el("button", { className: "outline picture-button", type: "button", title: label, "aria-label": label, onclick: guard(async () => {
    gallery ||= await api("/art");
    const use = (icon, body) => {
      if (icon) project.art[icon] = body;
      target.icon = icon; pictures.close(); b.replaceChildren(...face().filter(Boolean)); done();
    };
    document.getElementById("pictures-title").textContent = label;
    document.getElementById("gallery").replaceChildren(...gallery.map(g => {
      project.art[g.icon] ||= g.body;
      return el("button", { type: "button", title: g.name || g.icon, "aria-label": g.name || g.icon, "aria-pressed": g.icon === target.icon, onclick: () => use(g.icon, g.body) }, drawing(g.icon, 36));
    }));
    const form = document.getElementById("pictures-form"), problem = document.getElementById("pictures-error");
    form.emoji.value = ""; problem.hidden = true;
    form.onsubmit = async e => {
      e.preventDefault();
      try {
        const icon = form.emoji.value.trim();
        if (!icon) throw new Error("Hãy dán một emoji vào ô trên.");
        const found = await api("/art/" + encodeURIComponent(icon));
        use(found.icon, found.body);
      } catch (err) { problem.textContent = err.message; problem.hidden = false; }
    };
    const none = document.getElementById("no-picture");
    none.hidden = !target.icon; none.onclick = () => use("", "");
    pictures.showModal();
    document.getElementById("gallery").scrollTop = 0;
  }) }, ...face().filter(Boolean));
  return b;
}

async function home() {
  const draft = sessionStorage.draft || "";
  const text = el("textarea", { id: "content", placeholder: "Dán bài viết, ghi chú hoặc số liệu vào đây. Có số liệu và nguồn thì video có biểu đồ và ghi nguồn.", value: draft, maxLength: 60000, oninput: () => sessionStorage.draft = text.value });
  const lang = select(LANGS, "vi"), length = select(LENGTHS, "vua"), theme = select(THEMES, "vang"), reader = speaker(localStorage.voice || "Mai Anh", v => localStorage.voice = v);
  const platform = select(PLATFORMS, "youtube", () => {
    [shape.value, length.value] = USUAL[platform.value];
    for (const long of ["dai", "p10", "p20"]) length.querySelector(`[value=${long}]`).disabled = platform.value === "shorts";
  }), shape = select(SHAPES, "ngang"), tone = select(TONES, "gan_gui"), host = select(HOSTS, localStorage.host || "nu", () => localStorage.host = host.value);
  lang.addEventListener("change", () => reader.node.hidden = lang.value !== "vi");
  const color = field("Màu", theme), guide = field("Nhân vật dẫn chuyện", host);
  const style = select(STYLES, localStorage.style || "so_do", () => { localStorage.style = style.value; styled(); });
  const styled = () => { color.hidden = guide.hidden = style.value === "nguoi_que"; if (style.value === "nguoi_que") tone.value = "ke_chuyen"; };
  styled();
  const go = el("button", { className: "main", onclick: guard(async () => {
    if (text.value.trim().length < 20) { text.focus(); throw new Error("Nội dung cần ít nhất 20 ký tự."); }
    go.disabled = true;
    try {
      const p = await api("/projects", "POST", { style: style.value, content: text.value, lang: lang.value, length: length.value, theme: theme.value, voice: reader.pick.value, platform: platform.value, formats: shape.value.split(","), tone: tone.value, host: host.value });
      sessionStorage.removeItem("draft");
      location.hash = p.id;
    } finally { go.disabled = false; }
  }) }, "Viết kịch bản");
  main.replaceChildren(el("section", { className: "new" },
    el("h1", {}, el("label", { htmlFor: "content", style: "font:inherit" }, "Đưa nội dung, nhận video")), text,
    el("div", { className: "options" }, field("Kiểu video", style), field("Đăng ở", platform), field("Khổ video", shape), field("Độ dài", length), field("Ngôn ngữ", lang), field("Giọng văn", tone), color, guide, reader.node, go)));
  const items = await api("/projects");
  if (location.hash.length > 1) return;
  if (items.length) main.append(el("section", { className: "section" }, el("h2", {}, "Video đã tạo"), el("ul", { className: "projects" }, items.map(p => el("li", {},
    el("a", { href: "#" + p.id }, el("b", {}, p.title), el("span", { className: "hint" },
      `${new Date(p.created * 1000).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}, ${p.running ? "đang xử lý" : p.videos.length ? "đã có video" : p.scenes ? "đã có kịch bản" : "chưa có kịch bản"}`)),
    el("button", { className: "plain danger", disabled: p.running, "aria-label": "Xoá " + p.title, onclick: guard(async () => {
      if (!confirm(`Xoá "${p.title}" cùng các video đã xuất?`)) return;
      await api("/projects/" + p.id, "DELETE");
      home();
    }) }, "Xoá"))))));
}

const payload = () => ({ title: project.title, description: project.description, tags: project.tags, say: project.say, cast: project.cast, scenes: project.scenes, theme: project.theme, voice: project.voice, platform: project.platform, formats: project.formats, host: project.host, caption: project.caption });
const running = () => project.job?.state === "running";

function changed(structure) {
  clearTimeout(timer);
  if (structure) { flush(true); return; }
  sound?.pause();
  document.querySelectorAll(".scene").forEach(s => s.paint());
  timer = setTimeout(() => flush(false), 700);
}

function flush(structure) {
  clearTimeout(timer);
  timer = null;
  const id = project.id, sent = JSON.stringify(payload());
  saving = saving.then(async () => {
    const saved = await api("/projects/" + id, "PUT", JSON.parse(sent));
    if (project.id !== id) return;
    if (structure) { project = saved; draw(); return; }
    project.warnings = saved.warnings;
    project.videos = saved.videos;
    refresh();
  }).catch(e => toast(e.message));
  return saving;
}

const saved = () => timer ? flush(false) : saving;

function refresh() {
  document.querySelectorAll(".scene").forEach((s, i) => {
    const w = s.querySelector(".warn"), found = project.warnings[i] || [];
    w.hidden = !found.length;
    w.textContent = `Số không thấy trong nội dung gốc: ${found.join(", ")}. Hãy kiểm tra lại.`;
  });
  document.querySelectorAll(".stale").forEach(s => s.hidden = !project.videos[s.dataset.f]?.stale);
}

function itemRow(scene, item) {
  const set = (k, f = v => v) => e => { item[k] = f(e.target.value); changed(); };
  const lines = Object.fromEntries(scene.lines.map((_, i) => [i + 1, "Câu " + (i + 1)]));
  return el("tr", {},
    el("td", { className: "p" }, pictureButton(item, `Hình cho ý ${scene.items.indexOf(item) + 1}`, false, () => changed())),
    el("td", {}, el("input", { value: item.label, "aria-label": "Chữ", placeholder: "Chữ", oninput: set("label") })),
    el("td", { className: "n" }, el("input", { type: "number", step: "any", value: item.value ?? "", "aria-label": "Số", placeholder: "Số", oninput: set("value", v => v === "" ? null : Number(v)) })),
    el("td", { className: "u" }, el("input", { value: item.suffix, "aria-label": "Đơn vị", placeholder: "Đơn vị", oninput: set("suffix") })),
    el("td", {}, el("input", { value: item.note, "aria-label": "Ghi chú", placeholder: "Ghi chú", oninput: set("note") })),
    el("td", { className: "l" }, el("select", { "aria-label": "Hiện ở câu", onchange: set("line", Number) }, Object.entries(lines).map(([k, v]) => el("option", { value: k, selected: +k === item.line }, v)))),
    el("td", {}, el("button", { className: "plain", title: "Bỏ dòng này", "aria-label": "Bỏ dòng này", onclick: () => { scene.items.splice(scene.items.indexOf(item), 1); changed(true); } }, "×")));
}

function castVoice(c) {
  const pick = el("select", { "aria-label": "Giọng của " + c.name, onchange: () => { sound?.pause(); c.voice = pick.value; changed(true); } },
    el("option", { value: "", selected: !c.voice }, "Người dẫn truyện đọc"), voices.map(v => el("option", { value: v.name, selected: v.name === c.voice }, `${v.name} (${v.about})`)));
  return el("div", { className: "voice" }, pick, player("Nghe", "outline", async () => `/api/voices/${encodeURIComponent(pick.value || project.voice)}.wav`));
}

/* Bảng nhân vật của cả video. */
function castTable() {
  const rows = project.cast.map((c, i) => el("tr", {},
    el("td", {}, el("input", { value: c.name, "aria-label": "Tên nhân vật", maxLength: 30, onchange: e => {
      const name = e.target.value.trim();
      if (!name || project.cast.some(x => x !== c && x.name === name)) { e.target.value = c.name; toast("Tên nhân vật không được trống hoặc trùng nhau."); return; }
      project.scenes.forEach(s => s.beats.forEach(b => { if (b.who === c.name) b.who = name; }));
      c.name = name; changed(true);
    } })),
    el("td", {}, el("select", { "aria-label": "Dáng người của " + c.name, onchange: e => { c.look = e.target.value; changed(true); } }, Object.entries(LOOKS).map(([k, v]) => el("option", { value: k, selected: k === c.look }, v)))),
    el("td", {}, el("select", { "aria-label": "Màu áo của " + c.name, onchange: e => { c.shirt = e.target.value; changed(true); } }, Object.entries(SHIRTS).map(([k, v]) => el("option", { value: k, selected: k === c.shirt }, v)))),
    project.lang === "vi" ? el("td", {}, castVoice(c)) : null,
    el("td", {}, el("button", { className: "plain", title: "Bỏ nhân vật này", "aria-label": "Bỏ nhân vật " + c.name, onclick: () => {
      if (!confirm(`Bỏ ${c.name} khỏi mọi cảnh?`)) return;
      project.cast.splice(i, 1); project.scenes.forEach(s => s.beats = s.beats.filter(b => b.who !== c.name)); changed(true);
    } }, "×"))));
  return el("section", { className: "cast" }, el("h2", {}, "Nhân vật"),
    rows.length ? el("table", { className: "items people" }, el("thead", {}, el("tr", {}, ["Tên", "Dáng người", "Màu áo", ...(project.lang === "vi" ? ["Giọng nói"] : []), ""].map(h => el("th", {}, h)))), el("tbody", {}, rows)) : null,
    project.cast.length < 8 ? el("button", { className: "outline", onclick: () => {
      let n = project.cast.length + 1; while (project.cast.some(x => x.name === "Nhân vật " + n)) n++;
      project.cast.push({ name: "Nhân vật " + n, look: "nam", shirt: Object.keys(SHIRTS)[n % 6], voice: "" }); changed(true);
    } }, "Thêm nhân vật") : null);
}

function beatRow(scene, beat) {
  const pick = (name, options, k, f = v => v) => el("td", {}, el("select", { "aria-label": name, onchange: e => { beat[k] = f(e.target.value); changed(true); } }, Object.entries(options).map(([v, label]) => el("option", { value: v, selected: v === String(beat[k]) }, label))));
  return el("tr", {},
    pick("Ai", Object.fromEntries(project.cast.map(c => [c.name, c.name])), "who"),
    pick("Từ câu", Object.fromEntries(scene.lines.map((_, i) => [i + 1, "Câu " + (i + 1)])), "line", Number),
    pick("Làm gì", ACTIONS, "do"), pick("Ở đâu", SPOTS, "pos", Number), pick("Nét mặt", FACES, "mood"),
    el("td", { className: "t" }, el("input", { type: "checkbox", checked: beat.talk, "aria-label": "Đang nói", onchange: e => { beat.talk = e.target.checked; changed(true); } })),
    el("td", { className: "p" }, pictureButton(beat, "Vật cầm trên tay của " + beat.who, false, () => changed())),
    el("td", {}, el("button", { className: "plain", title: "Bỏ việc này", "aria-label": "Bỏ việc này", onclick: () => { scene.beats.splice(scene.beats.indexOf(beat), 1); changed(true); } }, "×")));
}

/* Các ô chỉ có ở kiểu người que. */
function acting(scene) {
  const pick = (label, options, k) => field(label, select(options, scene[k], e => { scene[k] = e.target.value; changed(true); }));
  return [el("div", { className: "three" }, pick("Bối cảnh", PLACES, "place"), pick("Lúc", LIGHTS, "light"), pick("Thời tiết", WEATHERS, "weather")),
    scene.beats.length ? el("table", { className: "items beats" }, el("thead", {}, el("tr", {}, ["Ai", "Từ câu", "Làm gì", "Ở đâu", "Nét mặt", "Nói", "Cầm", ""].map(h => el("th", {}, h)))), el("tbody", {}, scene.beats.map(b => beatRow(scene, b)))) : null,
    project.cast.length && scene.beats.length < 16 ? el("div", {}, el("button", { className: "outline", onclick: () => {
      const last = scene.beats[scene.beats.length - 1];
      scene.beats.push({ who: last?.who || project.cast[0].name, line: scene.lines.length, do: "dung", pos: last?.pos || 3, mood: "thuong", talk: false, icon: "" }); changed(true);
    } }, "Thêm hành động")) : null];
}

const nearby = new IntersectionObserver(all => all.forEach(({ target, isIntersecting }) => { if (target.near !== isIntersecting) { target.near = isIntersecting; target.paint(); } }), { rootMargin: "900px" });
const minutes = () => { const n = project.scenes.reduce((sum, s) => sum + s.lines.join(" ").split(" ").length / 3.9 + 1.6, 0) / 60; return n < 1.5 ? "khoảng 1 phút" : `khoảng ${Math.round(n)} phút`; };

function sceneRow(scene, i) {
  const story = project.style === "nguoi_que";
  const move = d => () => { const s = project.scenes; [s[i], s[i + d]] = [s[i + d], s[i]]; changed(true); };
  const lines = el("textarea", { value: scene.lines.join("\n"), rows: Math.max(scene.lines.length + 1, 3), oninput: () => {
    const next = lines.value.split("\n").map(x => x.trim()).filter(Boolean);
    if (next.length) { scene.lines = next; changed(); }
  }, onchange: () => changed(true) });
  let shown, timing;
  const picture = el("div", { className: "picture", role: "img" });
  const note = el("p", { className: "hint", style: "margin:0" }, "Ở khổ ngang, kiểu hình này dùng hết chiều rộng nên không có nhân vật và hình của cảnh.");
  // Video dài có hơn trăm cảnh, chỉ vẽ cảnh đang ở gần màn hình.
  const paint = () => {
    if (!picture.near) { picture.replaceChildren(); return; }
    shown = Stage.scene(project, i, view, timing);
    picture.replaceChildren(shown.svg);
    picture.setAttribute("aria-label", `Hình cảnh ${i + 1}: ${scene.heading}`);
    note.hidden = story || view === "doc" || Stage.hasHost(project, i, false) || ["tieu_de", "so_lon"].includes(scene.kind) || (project.host === "khong" && !scene.icon);
  };
  const play = player("Nghe thử", "plain", async () => {
    await saved();
    timing = await api(`/projects/${project.id}/scenes/${i}/timing`);
    paint();
    return `/api/projects/${project.id}/scenes/${i}.wav?v=${Date.now()}`;
  }, t => shown.draw(t), () => { timing = undefined; paint(); });
  const found = project.warnings[i] || [];
  picture.paint = paint; nearby.observe(picture);
  const row = el("section", { className: "scene" },
    el("div", { className: "shot" }, picture,
      el("div", { className: "tools" }, play,
        el("button", { className: "plain", title: "Tạo lại giọng cho cảnh này", onclick: guard(async () => {
          sound?.pause(); await saved();
          await api(`/projects/${project.id}/scenes/${i}/reread`, "POST");
          Object.values(project.videos).forEach(v => v.stale = true); refresh();
          play.click();
        }) }, "Đọc lại"),
        el("button", { className: "plain", disabled: !i, onclick: move(-1) }, "Lên"),
        el("button", { className: "plain", disabled: i === project.scenes.length - 1, onclick: move(1) }, "Xuống"),
        el("button", { className: "plain danger", disabled: project.scenes.length < 2, onclick: () => { if (confirm(`Xoá cảnh ${i + 1}?`)) { project.scenes.splice(i, 1); changed(true); } } }, "Xoá"))),
    el("div", { className: "fields" },
      el("div", { className: story ? "" : "two" }, field(story ? `Cảnh ${i + 1}: chữ trên khung (để trống nếu không cần)` : `Cảnh ${i + 1}: chữ tiêu đề`, el("input", { value: scene.heading, oninput: e => { scene.heading = e.target.value; changed(); } })),
        story ? null : field("Kiểu hình", select(KINDS, scene.kind, e => { scene.kind = e.target.value; changed(); }))),
      story ? null : el("div", { className: "looks" }, el("div", {}, el("span", { className: "name" }, "Hình của cảnh"), pictureButton(scene, `Hình của cảnh ${i + 1}`, true, () => changed())),
        project.host === "khong" ? null : field("Nét mặt nhân vật", select(MOODS, scene.mood, e => { scene.mood = e.target.value; changed(); }))),
      note,
      field("Lời đọc, mỗi dòng một câu", lines),
      ...(story ? acting(scene) : []),
      el("p", { className: "warn", hidden: !found.length, style: "margin:0" }, `Số không thấy trong nội dung gốc: ${found.join(", ")}. Hãy kiểm tra lại.`),
      scene.items.length ? el("table", { className: "items" }, el("thead", {}, el("tr", {}, ["Hình", "Chữ trên hình", "Số", "Đơn vị", "Ghi chú", "Hiện ở", ""].map(h => el("th", {}, h)))),
        el("tbody", {}, scene.items.map(it => itemRow(scene, it)))) : null,
      el("div", { className: "row" }, scene.items.length < (story ? 4 : 5) ? el("button", { className: "outline", onclick: () => { scene.items.push({ label: "Ý mới", value: null, suffix: "", note: "", icon: "", line: 1 }); changed(true); } }, story ? "Thêm ý vào khung" : "Thêm ý") : null,
        el("input", { className: "grow", value: scene.source, "aria-label": "Nguồn", placeholder: "Nguồn số liệu (không bắt buộc)", oninput: e => { scene.source = e.target.value; changed(); } }))));
  row.paint = paint;
  return row;
}

function results() {
  const list = Object.entries(project.videos);
  if (!list.length || running()) return null;
  return el("section", { className: "results" }, list.map(([f, v]) => el("div", {},
    el("video", { controls: true, preload: "metadata", src: `/api/projects/${project.id}/files/${f}.mp4?v=${v.made}` }),
    el("div", { className: "row" }, el("a", { href: `/api/projects/${project.id}/files/${f}.mp4?tai=true` }, "Tải video"), el("a", { href: `/api/projects/${project.id}/files/phu-de.srt?tai=true` }, "Tải phụ đề"),
      el("span", { className: "hint" }, `${Math.floor(v.seconds / 60)}:${String(Math.round(v.seconds % 60)).padStart(2, "0")}`)),
    el("p", { className: "hint stale", hidden: !v.stale, "data-f": f }, "Video này chưa có các thay đổi mới nhất. Bấm Làm video để cập nhật."),
    project.platform === "shorts" && v.seconds > 180 ? el("p", { className: "warn" }, "Dài hơn 3 phút nên không đăng được dưới dạng Shorts.") : null,
    el("div", { className: "row" },
      tube.channels.length ? el("button", { className: "outline", onclick: () => askPost(f, v) }, "Đăng YouTube") : el("button", { className: "outline", onclick: openTube }, "Nối kênh YouTube"),
      el("button", { className: "outline", title: "Chép mô tả, tải video về và mở trang đăng của TikTok", onclick: guard(async () => {
        await navigator.clipboard.writeText(project.caption || project.title);
        window.open("https://www.tiktok.com/tiktokstudio/upload", "_blank", "noopener");
        el("a", { href: `/api/projects/${project.id}/files/${f}.mp4?tai=true` }).click();
        toast("Đã chép mô tả và đang tải video. Kéo file vào trang TikTok rồi dán mô tả.");
      }) }, "Đăng TikTok")),
    (project.posts || []).filter(p => p.format === f).map(p => el("p", { className: "hint" }, `${PRIVACY[p.privacy]} trên ${p.channel}, ${new Date(p.at * 1000).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}: `, el("a", { href: p.url, target: "_blank", rel: "noopener" }, "Xem trên YouTube"))))));
}

const PRIVACY = { public: "Công khai", unlisted: "Không công khai, ai có link thì xem", private: "Riêng tư" };
/* Ô chọn kênh, chế độ và đối tượng. value() trả về null khi không đăng. */
const chosen = {};   // lựa chọn "Làm xong thì" của từng video, giữ qua mỗi lần vẽ lại trang
function postOptions(none) {
  const kept = none ? chosen[project.id] ||= { channel: "", kids: false } : { kids: false };
  const list = Object.fromEntries(tube.channels.map(c => [c.id, none ? "Đăng lên " + c.title : c.title]));
  const channel = select({ ...(none ? { "": none } : {}), ...list }, none ? (list[kept.channel] ? kept.channel : "") : list[localStorage.channel] ? localStorage.channel : tube.channels[0]?.id, () => { kept.channel = channel.value; show(); });
  const privacy = select(PRIVACY, localStorage.privacy || "private", () => localStorage.privacy = privacy.value), kids = el("input", { type: "checkbox", checked: kept.kids, onchange: () => kept.kids = kids.checked });
  const more = [field("Ai xem được", privacy), el("label", { className: "check" }, kids, "Video dành cho trẻ em")];
  const show = () => more.forEach(m => m.hidden = !channel.value);
  show();
  return { nodes: [field(none ? "Làm xong thì" : "Kênh", channel), ...more], value: () => {
    if (!channel.value) return null;
    localStorage.channel = channel.value; localStorage.privacy = privacy.value;
    return { channel: channel.value, privacy: privacy.value, kids: kids.checked };
  } };
}

function askPost(f, v) {
  const options = postOptions(), box = el("dialog", {}), again = project.posts.some(p => p.format === f);
  const go = el("button", { className: "main", onclick: guard(async () => {
    go.disabled = true;
    try {
      await saved();
      project = await api(`/projects/${project.id}/youtube`, "POST", { format: f, ...options.value() });
      box.close(); draw(); scrollTo({ top: 0 }); watch();
    } finally { go.disabled = false; }
  }) }, "Đăng");
  box.append(el("div", { className: "fields" }, el("h2", {}, "Đăng lên YouTube"), el("p", {}, el("b", {}, project.title)), el("p", { className: "hint" }, "Tiêu đề, mô tả và thẻ lấy từ mục Nội dung để đăng."),
    again ? el("p", { className: "warn" }, "Khổ này đã đăng rồi. Đăng tiếp sẽ tạo thêm một video mới trên kênh.") : null,
    v.stale ? el("p", { className: "warn" }, "Video này chưa có các thay đổi mới nhất.") : null,
    v.seconds > 900 ? el("p", { className: "warn" }, "Video dài hơn 15 phút: kênh phải xác minh số điện thoại ở youtube.com/verify thì YouTube mới nhận.") : null,
    options.nodes, el("div", { className: "row end" }, el("button", { className: "plain", onclick: () => box.close() }, "Đóng"), go)));
  box.addEventListener("close", () => box.remove());
  document.body.append(box); box.showModal();
}

function status() {
  const j = project.job;
  if (!j && !project.scenes.length) return el("div", { className: "status" }, el("p", { style: "margin:0 0 14px" }, "Kịch bản chưa viết xong vì tool đã bị tắt giữa chừng."), el("button", { className: "main", onclick: guard(rewrite) }, "Viết lại"));
  if (!j || j.state === "done") return null;
  if (j.state === "failed") return el("div", { className: "status" }, el("p", { className: "error", style: "margin:0" }, j.message),
    project.scenes.length ? null : el("button", { className: "main", style: "margin-top:14px", onclick: guard(rewrite) }, "Thử lại"));
  return el("div", { className: "status", role: "status" }, el("b", {}, j.message + (j.progress ? ` ${Math.round(j.progress * 100)}%` : "")),
    el("div", { className: "meter" + (j.progress ? "" : " wait") }, el("i", { style: j.progress ? `width:${j.progress * 100}%` : "" })));
}

async function rewrite() {
  if (project.scenes.length && !confirm("Viết lại sẽ thay toàn bộ kịch bản hiện tại. Tiếp tục?")) return;
  project = await api(`/projects/${project.id}/write`, "POST");
  draw(); watch();
}

function details() {
  const say = el("textarea", { rows: 5, value: project.say.map(x => `${x.word} = ${x.spoken}`).join("\n"), oninput: () => {
    project.say = say.value.split("\n").map(l => l.split("=")).filter(p => p.length > 1).map(([w, ...s]) => ({ word: w.trim(), spoken: s.join("=").trim() }));
    changed();
  } });
  const youtube = project.platform !== "tiktok", tiktok = ["tiktok", "ca_hai"].includes(project.platform);
  const copy = (label, input) => el("div", {}, field(label, input), el("button", { className: "plain", onclick: guard(async () => { await navigator.clipboard.writeText(input.value); toast("Đã chép."); }) }, "Chép"));
  return [el("details", { open: true }, el("summary", {}, "Nội dung để đăng"), el("div", { className: "fields" },
    el("div", { style: "max-width:260px" }, field("Đăng ở", select(PLATFORMS, project.platform, e => { project.platform = e.target.value; changed(true); }))),
    youtube ? copy("Mô tả YouTube", el("textarea", { rows: 4, value: project.description, oninput: e => { project.description = e.target.value; changed(); } })) : null,
    youtube ? copy("Thẻ YouTube, cách nhau bằng dấu phẩy", el("input", { value: project.tags.join(", "), oninput: e => { project.tags = e.target.value.split(",").map(x => x.trim()).filter(Boolean); changed(); } })) : null,
    tiktok ? copy("Mô tả TikTok kèm hashtag", el("textarea", { rows: 3, value: project.caption, oninput: e => { project.caption = e.target.value; changed(); } })) : null)),
  project.lang === "vi" ? el("details", {}, el("summary", {}, "Sửa cách đọc từ khó"), el("div", { className: "fields" }, field("Mỗi dòng một từ, ví dụ: Ceph = Xép", say))) : null,
  el("details", {}, el("summary", {}, "Nội dung gốc"), el("p", { style: "white-space:pre-wrap;overflow-wrap:anywhere" }, project.content))];
}

function scriptButtons() {
  const other = project.style === "nguoi_que" ? "so_do" : "nguoi_que";
  const twin = el("button", { className: "plain", title: "Tạo video mới từ cùng nội dung, video này giữ nguyên", onclick: guard(async () => {
    twin.disabled = true;
    try {
      await saved();
      const { content, lang, length, theme, voice, platform, formats, tone, host } = project;
      location.hash = (await api("/projects", "POST", { style: other, content, lang, length, theme, voice, platform, formats, tone: other === "nguoi_que" ? "ke_chuyen" : tone, host })).id;
    } finally { twin.disabled = false; }
  }) }, "Làm bản " + STYLES[other].toLowerCase());
  return [el("button", { className: "plain", onclick: guard(rewrite) }, "Viết lại"), twin];
}

function dock() {
  const boxes = Object.entries(FORMATS).map(([f, name]) => el("label", { className: "check" }, el("input", { type: "checkbox", checked: project.formats.includes(f), onchange: e => {
    const next = Object.keys(FORMATS).filter(x => x === f ? e.target.checked : project.formats.includes(x));
    if (!next.length) { e.target.checked = true; toast("Cần chọn ít nhất một khổ video."); return; }
    project.formats = next; changed();
  } }), name));
  const go = el("button", { className: "main", onclick: guard(async () => {
    go.disabled = true;
    try {
      await saved();
      project = await api(`/projects/${project.id}/render`, "POST", { formats: project.formats, post: after?.value() || null });
      draw(); scrollTo({ top: 0 }); watch();
    } finally { go.disabled = false; }
  }) }, "Làm video");
  const after = tube.channels.length ? postOptions("Chỉ lưu trên máy") : null;
  return el("div", { className: "dock" }, el("div", {}, boxes, after ? el("div", { className: "after" }, after.nodes) : null, el("span", { className: "grow" }), go));
}

function draw() {
  nearby.disconnect();
  const y = scrollY, ready = project.scenes.length && !running();
  main.className = view === "doc" ? "tall" : "";
  main.replaceChildren(...[
    ready ? field("Tên video", el("input", { value: project.title, style: "font-weight:700;font-size:20px", oninput: e => { project.title = e.target.value; changed(); } })) : el("h1", {}, project.title || "Video mới"),
    status(), results(),
    ready && project.lang === "vi" ? el("div", { style: "margin-top:18px;max-width:560px" }, speaker(project.voice, v => { project.voice = v; changed(); }).node) : null,
    ready && project.style === "nguoi_que" ? castTable() : null,
    ready ? el("div", { className: "row", style: "margin:22px 0 18px" }, el("h2", { className: "grow" }, `Kịch bản, ${project.scenes.length} cảnh, ${minutes()}`), scriptButtons(),
      project.style === "nguoi_que" ? null : el("label", { style: "width:150px" }, "Nhân vật", select(HOSTS, project.host, e => { project.host = e.target.value; changed(true); })),
      project.style === "nguoi_que" ? null : el("label", { style: "width:150px" }, "Màu", select(THEMES, project.theme, e => { project.theme = e.target.value; changed(); })),
      el("label", { style: "width:190px" }, "Xem hình theo khổ", select(FORMATS, view, e => { view = e.target.value; draw(); }))) : null,
    ...(ready ? project.scenes.map(sceneRow) : []), ...(ready ? [...details(), dock()] : []),
  ].flat().filter(Boolean));
  scrollTo(0, y);
}

function watch() {
  clearTimeout(poll);
  if (!running()) return;
  const id = project.id;
  poll = setTimeout(async () => {
    try {
      const p = await api("/projects/" + id);
      if (location.hash.slice(1) !== id) return;
      project = p; draw();
    } catch (e) { toast(e.message); }
    watch();
  }, 1000);
}

async function route() {
  clearTimeout(poll);
  sound?.pause();
  if (timer) await flush(false);
  const id = location.hash.slice(1);
  try {
    if (!voices.length) [voices, tube] = await Promise.all([api("/voices"), api("/youtube"), Stage.ready()]);
    if (!id) { main.className = ""; await home(); return; }
    project = await api("/projects/" + id);
    view = project.formats[0];
    draw(); scrollTo(0, 0); watch();
  } catch (e) { main.replaceChildren(el("p", { className: "error" }, e.message), el("a", { href: "#" }, "Về trang đầu")); }
}

const box = document.getElementById("settings"), form = document.getElementById("settings-form"), problem = document.getElementById("settings-error");
document.getElementById("open-settings").onclick = guard(async () => {
  const s = await api("/settings");
  form.endpoint.value = s.endpoint; form.model.value = s.model; form.key.value = "";
  form.key.placeholder = s.has_key ? "Đã lưu, để trống nếu không đổi" : "";
  problem.hidden = true;
  box.showModal();
});
form.onsubmit = async e => {
  if (e.submitter?.value !== "save") return;
  e.preventDefault();
  try {
    await api("/settings", "PUT", { endpoint: form.endpoint.value.trim(), key: form.key.value.trim(), model: form.model.value.trim() });
    box.close(); toast("Đã lưu cài đặt AI.");
  } catch (err) { problem.textContent = err.message; problem.hidden = false; }
};
const tubeBox = document.getElementById("youtube"), connectForm = document.getElementById("connect-form"), clientForm = document.getElementById("client-form"), tubeProblem = document.getElementById("youtube-error");
function showTube(client = !tube.ready) {
  connectForm.hidden = client; clientForm.hidden = !client; tubeProblem.hidden = true;
  document.getElementById("change-client").hidden = client;
  document.getElementById("channels").replaceChildren(...tube.channels.map(c => el("li", {}, el("b", { className: "grow" }, c.title), el("button", { className: "plain danger", onclick: guard(async () => {
    if (!confirm(`Ngắt kênh "${c.title}" khỏi tool? Video đã đăng vẫn còn trên kênh.`)) return;
    tube = await api("/youtube/" + encodeURIComponent(c.id), "DELETE"); showTube(); if (project && location.hash.length > 1) draw();
  }) }, "Ngắt"))));
}
const tubeTry = fn => async e => { e.preventDefault(); try { await fn(); } catch (err) { tubeProblem.textContent = err.message; tubeProblem.hidden = false; } };
async function openTube() { try { tube = await api("/youtube"); } catch (e) { toast(e.message); return; } showTube(); tubeBox.showModal(); }
document.getElementById("open-youtube").onclick = openTube;
document.getElementById("close-youtube").onclick = () => tubeBox.close();
document.getElementById("change-client").onclick = () => showTube(true);
clientForm.onsubmit = tubeTry(async () => {
  let c;
  try { c = JSON.parse(await clientForm.file.files[0].text()).installed; } catch { }
  if (!c?.client_id) throw new Error("Hãy chọn file JSON của client loại Desktop app.");
  tube = await api("/youtube", "PUT", { id: c.client_id, secret: c.client_secret }); clientForm.reset(); showTube();
});
connectForm.onsubmit = tubeTry(async () => { if (timer) await flush(false); location.href = (await api("/youtube/connect", "POST", { email: connectForm.email.value.trim() })).url; });
const pictures = document.getElementById("pictures");
document.getElementById("close-pictures").onclick = () => pictures.close();
addEventListener("hashchange", route);
addEventListener("beforeunload", e => { if (timer) { flush(false); e.preventDefault(); } });
route();
