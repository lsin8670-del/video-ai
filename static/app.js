const KINDS = { tieu_de: "Chữ lớn", so_lon: "Một con số", cot: "Biểu đồ cột", phan_tram: "Tỷ lệ phần trăm", danh_sach: "Danh sách", so_sanh: "So sánh hai bên", quy_trinh: "Các bước", minh_hoa: "Hình minh hoạ" };
const HOSTS = { nu: "Nữ", nam: "Nam", khong: "Không có" };
const MOODS = { binh_thuong: "Bình thường", vui: "Vui, vẫy tay", chi: "Chỉ tay", lo: "Lo lắng", nghi: "Suy nghĩ", bat_ngo: "Bất ngờ", khong: "Ẩn ở khổ ngang" };
const STYLES = { so_do: "Sơ đồ động", nguoi_que: "Kể chuyện người que" };
const WAYS = { ...STYLES, van_hoc: "Tóm tắt tác phẩm" }, SPANS = { 3: "3", 5: "5", 10: "10", 20: "20", 30: "30" };  // van_hoc chỉ chọn được khi tạo video, kênh và video mẫu chưa có
const PLACES = { pho: "Đường phố", lang_que: "Làng quê", cho: "Chợ", nha: "Phòng khách", phong_ngu: "Phòng ngủ", lop_hoc: "Lớp học, phòng họp", van_phong: "Văn phòng", phong_may: "Phòng máy chủ", quan_ca_phe: "Quán cà phê", benh_vien: "Bệnh viện", nha_may: "Nhà máy", biet_thu: "Trước nhà cũ", dinh_lang: "Đình làng", gieng: "Giếng cổ", nghia_dia: "Nghĩa địa", ben_do: "Bến đò", nha_co: "Nhà cổ", duong_tre: "Đường tre", trong: "Nền trống" };
const LIGHTS = { ngay: "Ban ngày", chieu: "Chiều tà", dem: "Ban đêm" };
const WEATHERS = { tanh: "Trời tạnh", mua: "Mưa", giong: "Mưa giông" };
const LOOKS = { nam: "Nam", nu: "Nữ", be_trai: "Bé trai", be_gai: "Bé gái", ong: "Ông già", ba: "Bà già", ma: "Hồn ma" };
const GHOSTS = { ma_da: "Ma Da, chết đuối", ma_troi: "Ma Trơi, lửa xanh", ma_xo: "Ma Xó, góc nhà", ma_lai: "Ma Lai, ma cà rồng" };
const SHIRTS = { xanh: "Xanh dương", do: "Đỏ", la: "Xanh lá", vang: "Vàng", tim: "Tím", ngoc: "Xanh ngọc", trang: "Trắng", den: "Đen" };
const ACTIONS = { vao: "Đi vào", ra: "Đi ra", dung: "Đứng", di_bo: "Đi bộ", chi: "Chỉ tay", vay: "Vẫy tay", ngoi: "Ngồi", nghi: "Suy nghĩ", om_dau: "Ôm đầu", nhay: "Nhảy mừng", giat_minh: "Giật mình", nga: "Ngã xuống", nam: "Nằm trên giường" };
const FACES = { thuong: "Thường", vui: "Vui", lo: "Lo", buon: "Buồn", gian: "Giận", bat_ngo: "Bất ngờ" };
const SPOTS = { 1: "Mép trái", 2: "Trái", 3: "Giữa", 4: "Phải", 5: "Mép phải" };
const LANGS = { vi: "Tiếng Việt", en: "Tiếng Anh" };
const PLATFORMS = { youtube: "YouTube", tiktok: "TikTok", shorts: "YouTube Shorts" };
const SHAPES = { ngang: "Ngang 16:9", doc: "Dọc 9:16", "ngang,doc": "Cả ngang và dọc" };
const TONES = { gan_gui: "Gần gũi", tin_tuc: "Tin tức", ke_chuyen: "Kể chuyện" };
const USUAL = { youtube: ["ngang", "vua"], tiktok: ["doc", "ngan"], shorts: ["doc", "ngan"] };
const LENGTHS = { ngan: "Dưới 1", vua: "1-2", dai: "3-4", p10: "10", p20: "20" };
const THEMES = { vang: "Vàng", xanh: "Xanh dương", la: "Xanh lá", cam: "Cam" };
const FORMATS = { ngang: "Ngang 16:9", doc: "Dọc 9:16" };
const app = document.getElementById("app");
const HEX = { xanh: "#3F6A94", do: "#A9503F", la: "#5E7B4C", vang: "#B8863B", tim: "#6A5785", ngoc: "#3E7C80", trang: "#E6E2D4", den: "#2C2A2E" };
const PRIVACY = { public: "Công khai", unlisted: "Không công khai, ai có link thì xem", private: "Riêng tư" };
const SUBS = { en: "Tiếng Anh", vi: "Tiếng Việt", es: "Tiếng Tây Ban Nha", pt: "Tiếng Bồ Đào Nha", fr: "Tiếng Pháp", de: "Tiếng Đức", id: "Tiếng Indonesia", ja: "Tiếng Nhật" };
const TABS = { script: "Kịch bản", cast: "Nhân vật", video: "Video và đăng" };
const STEPS = { content: "Nội dung", cast: "Nhân vật", script: "Kịch bản", video: "Video và đăng" };
let voices = [], tube = { ready: false, channels: [] }, tiktok = { accounts: [], posts: [] }, account = {}, project, tab = "script", at = 0, view = "ngang", open, timer, poll, saving = Promise.resolve(), sound, gallery;

/* ---------- mảnh ghép ---------- */
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list") e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat(3).filter(k => k != null && k !== false));
  return e;
}
const ICONS = {
  play: "M7 4.500v15l12-7.500z", pause: "M8 5v14M16 5v14", plus: "M12 5v14M5 12h14", close: "M6 6l12 12M18 6 6 18", back: "M14.500 5.500 8 12l6.500 6.500", up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6",
  trash: "M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10 11v5M14 11v5", again: "M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4", film: "M4 5h16v14H4zM8 5v14M16 5v14M4 9.700h4M4 14.300h4M16 9.700h4M16 14.300h4", ear: "M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6",
  check: "M5 12.500 10 17.500 19.500 7", scissors: "M6.500 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM6.500 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.500 8 20 18M8.500 16 20 6", lock: "M6 10.500h12v9H6zM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500M12 14v2", gear: "M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800", tube: "M3.500 8.500c0-2 1-3 3-3h11c2 0 3 1 3 3v7c0 2-1 3-3 3h-11c-2 0-3-1-3-3zM10.500 9.500v5l4-2.500z",
  exit: "M10 4.500H5v15h5M15 8l4 4-4 4M19 12H9.500", load: "M12 4a8 8 0 1 0 8 8", copy: "M9 9h10v10H9zM15 9V5H5v10h4", save: "M12 4v11M7 10.500l5 5 5-5M5 20h14", send: "M12 20V8M7 12.500l5-5 5 5M5 4h14", image: "M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9.500h.01",
};
function icon(name) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "i"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", ICONS[name]); s.append(p); return s; }
const button = (name, className, onclick, text, props = {}) => el("button", { type: "button", className: className + (text ? "" : " square"), onclick, ...props }, name && icon(name), text);
const field = (label, input) => el("label", {}, label, input);
const select = (options, value, onchange, props = {}) => el("select", { onchange, ...props }, Object.entries(options).map(([k, v]) => el("option", { value: k, selected: k === String(value) }, v)));
let groups = 0;
/* Chọn một trong vài thứ, thấy hết ngay. pick(value) khi đổi. */
function segment(label, options, value, pick, className = "seg", face = v => v) {
  const name = "g" + groups++, node = el("div", { className, role: "radiogroup", "aria-label": label }, Object.entries(options).map(([k, v]) => el("label", { title: className === "seg" ? undefined : v }, el("input", { type: "radio", name, value: k, checked: k === String(value), "aria-label": v, onchange: () => pick(k) }), face(v, k))));
  node.inputs = Object.fromEntries([...node.querySelectorAll("input")].map(i => [i.value, i]));
  return node;
}
const titled = (label, node) => el("div", {}, el("span", { className: "label" }, label), node);

function toast(text) { const t = document.getElementById("toast"); t.textContent = text; clearTimeout(toast.t);
  if (t.matches(":popover-open")) t.hidePopover();
  if (!text) return;
  t.showPopover();  // mở lại để nằm trên cả hộp thoại đang mở
  toast.t = setTimeout(() => toast(""), 5000);
}
async function api(path, method = "GET", body) {
  let r;
  try { r = await fetch("/api" + path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) }); }
  catch { throw new Error("Không kết nối được tool. Kiểm tra xem tool còn đang chạy không."); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = "/dang-nhap" + location.hash; throw new Error(data.detail); }
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Dữ liệu nhập chưa đúng. Kiểm tra lại các ô.");
  return data;
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };
/* Hộp thoại nhỏ. build(close) trả về nội dung. */
function sheet(title, build) {
  const box = el("dialog", { "aria-label": title }), close = () => box.close();
  box.append(el("div", { className: "stack" }, el("h2", {}, title), build(close)));
  box.addEventListener("close", () => box.remove());
  document.body.append(box); box.showModal();
}
const confirmed = (title, text, action) => new Promise(done => sheet(title, close => {
  const box = [el("p", {}, text), el("div", { className: "row end" }, button(null, "quiet", close, "Giữ lại"), button(null, "main", () => { done(true); close(); }, action))];
  setTimeout(() => document.querySelector("dialog[open]:last-of-type")?.addEventListener("close", () => done(false)));
  return box;
}));

function drawing(name, size, art = project.art) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 32 32", width: size, height: size, "aria-hidden": true })) svg.setAttribute(k, v);
  svg.innerHTML = art[name] || "";
  return svg;
}
/* Nút mở bảng chọn hình cho target.icon. */
function pictureButton(target, label, text) {
  const pictures = document.getElementById("pictures");
  const face = () => target.icon ? [drawing(target.icon, 26), text && "Đổi " + text] : [icon("image"), text && "Thêm " + text];
  const b = el("button", { className: "pic", type: "button", title: label, "aria-label": label, onclick: guard(async () => {
    gallery ||= await api("/art");
    const use = (name, body) => { if (name) project.art[name] = body; target.icon = name; pictures.close(); b.replaceChildren(...face().filter(Boolean)); changed(); };
    document.getElementById("pictures-title").textContent = label;
    document.getElementById("gallery").replaceChildren(...gallery.map(g => el("button", { type: "button", title: g.name || g.icon, "aria-label": g.name || g.icon, "aria-pressed": g.icon === target.icon, onclick: () => use(g.icon, g.body) }, drawing(g.icon, 36, { [g.icon]: g.body }))));
    const form = document.getElementById("pictures-form"), problem = document.getElementById("pictures-error"), none = document.getElementById("no-picture");
    form.emoji.value = ""; problem.hidden = true; none.hidden = !target.icon; none.onclick = () => use("", "");
    form.onsubmit = async e => {
      e.preventDefault();
      try { const name = form.emoji.value.trim(); if (!name) throw new Error("Hãy dán một emoji vào ô trên."); const found = await api("/art/" + encodeURIComponent(name)); use(found.icon, found.body); }
      catch (err) { problem.textContent = err.message; problem.hidden = false; }
    };
    pictures.showModal(); document.getElementById("gallery").scrollTop = 0;
  }) }, ...face().filter(Boolean));
  return b;
}

/* Hình thu nhỏ, chỉ vẽ khi ở gần màn hình. */
const nearby = new IntersectionObserver(all => all.forEach(({ target, isIntersecting }) => { if (target.near !== isIntersecting) { target.near = isIntersecting; target.paint(); } }), { rootMargin: "500px" });
function shot(p, i, fmt = "ngang") {
  const box = el("div", { className: "shot" });
  box.paint = () => box.near && p.style === "van_hoc" ? slowly(box, p, i, fmt) : box.replaceChildren(...(box.near ? [Stage.scene(p, i, fmt).svg] : []));
  nearby.observe(box);
  return box;
}
/* Hình tóm tắt tác phẩm vẽ lâu: vẽ từng hình một khi rảnh và nhớ lại hình đã vẽ. big là khung xem lớn, giữ nguyên cỡ. */
const drawn = new Map(), undrawn = new Map(); let nextDraw;
function slowly(box, p, i, fmt, big) {
  const s = p.scenes[i], key = JSON.stringify([fmt, i, p.lang, p.theme, s, p.cast.filter(c => s.shots.some(x => x.people.some(y => y.who === c.name)))]);
  if (box.has === key && box.firstChild) return;
  const small = !big && drawn.get(key);
  if (small) { const copy = el("canvas", { width: small.width, height: small.height }); copy.getContext("2d").drawImage(small, 0, 0); box.has = key; undrawn.delete(box); box.replaceChildren(copy); return; }
  undrawn.set(box, () => {
    if (!big && drawn.has(key)) return slowly(box, p, i, fmt);
    const { svg } = Stage.scene(p, i, fmt), keep = el("canvas", { width: svg.width / 2, height: svg.height / 2 }); keep.getContext("2d").drawImage(svg, 0, 0, keep.width, keep.height);
    drawn.set(key, keep); if (drawn.size > 150) drawn.delete(drawn.keys().next().value);
    if (big) { box.has = key; box.replaceChildren(svg); } else slowly(box, p, i, fmt);
  });
  clearTimeout(nextDraw); nextDraw = setTimeout(nextShot, 120);
}
function nextShot() {
  for (const [box, paint] of undrawn) { undrawn.delete(box); if (!box.isConnected || box.near === false) continue; paint(); nextDraw = setTimeout(nextShot, 16); return; }
}

/* Nút nghe một đoạn tiếng. */
function listen(source, text, label) {
  const b = button("ear", text ? "" : "", guard(async () => {
    if (sound && !sound.paused) { sound.pause(); if (sound.owner === b) return; }
    b.disabled = true; b.classList.add("busy"); b.firstChild.replaceWith(icon("load"));
    const mine = sound = new Audio(await source()); mine.owner = b;
    const rest = () => { b.classList.remove("busy"); b.firstChild.replaceWith(icon("ear")); };
    mine.onpause = mine.onended = rest;
    try { await mine.play(); b.classList.remove("busy"); b.firstChild.replaceWith(icon("pause")); }
    catch { rest(); throw new Error("Không phát được giọng đọc. Hãy thử lại."); } finally { b.disabled = false; }
  }), text, { title: label, "aria-label": label });
  return b;
}
function voicePick(lang, value, onchange, label, none) {
  const pick = el("select", { "aria-label": label, onchange: () => { sound?.pause(); onchange(pick.value); } }, none && el("option", { value: "", selected: !value }, none), voices.filter(v => v.lang === lang).map(v => el("option", { value: v.name, selected: v.name === value }, `${v.name} (${v.about})`)));
  return el("div", { className: "voice" }, pick, listen(async () => `/api/voices/${encodeURIComponent(pick.value || project.voice)}.wav`, "", "Nghe mẫu giọng này"));
}

const tubeTabs = here => el("nav", { className: "sub", "aria-label": "YouTube" }, [["kenh", "Kênh"], ["y-tuong", "Ý tưởng"], ["lich", "Lịch"], ["binh-luan", "Bình luận"], ["thong-ke", "Thống kê"]].map(([k, v]) => el("a", { href: "#" + k, "aria-current": k === here ? "page" : undefined }, v)));

const waitingNow = () => tiktok.posts.filter(p => !p.posted && p.due && p.due * 1000 <= Date.now()).length;

/* ---------- hẹn giờ và danh sách chọn ---------- */
const at19 = zone => { let t = Math.ceil((Date.now() + 72e5) / 36e5) * 36e5; while (+new Date(t).toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: zone }) !== 19) t += 36e5; return new Date(t); };
const moment = (d, zone) => new Date(d).toLocaleString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: zone });
/* Ô chọn ngày giờ. value() trả về giây, 0 khi để trống. */
function whenBox(label, value, note, onchange) {
  const input = el("input", { type: "datetime-local", onchange: () => { say(); onchange?.(); } }), hint = el("p", { className: "hint" });
  const put = d => { input.value = d ? new Date(d - new Date(d).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ""; say(); }, read = () => input.value ? new Date(input.value).getTime() / 1000 : 0;
  const say = () => { hint.textContent = note(read() * 1000); hint.hidden = !hint.textContent; };
  put(value ? value * 1000 : 0);
  return { node: el("div", { className: "when" }, field(label, input), hint), put, value: read };
}
function checks(label, options, chosen) {
  const boxes = Object.entries(options).map(([k, v]) => [k, el("input", { type: "checkbox", checked: chosen.includes(k) }), v]);
  return { node: titled(label, el("div", { className: "checks" }, boxes.map(([, box, v]) => el("label", { className: "check" }, box, v)))), value: () => boxes.filter(([, box]) => box.checked).map(([k]) => k) };
}
const postedLine = p => p.due * 1000 > Date.now() ? `Hẹn công khai trên ${p.channel}, ${moment(p.due * 1000)}. ` : `${PRIVACY[p.privacy]} trên ${p.channel}, ${new Date((p.due || p.at) * 1000).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}. `;
const seeTube = p => el("a", { href: p.url, target: "_blank", rel: "noopener" }, "Xem trên YouTube");

/* ---------- trang đầu ---------- */
const topBar = here => el("header", { className: "top" }, el("a", { className: "brand", href: "#" }, el("img", { src: "icon.svg", alt: "" }), el("span", {}, "Xưởng video")), el("nav", { className: "places" }, [["", "Làm video"], ["cat", "Cắt Shorts"], ["kenh", "YouTube"], ["tiktok", "TikTok"]].map(([k, v]) => el("a", { href: "#" + k, "aria-current": k === here ? "page" : undefined }, v, k === "tiktok" && waitingNow() > 0 && el("span", { className: "badge", title: "Video tới giờ đăng" }, waitingNow())))), el("span", { className: "grow" }), button("gear", "quiet", openSettings, "Cài đặt"), account.login && button("lock", "quiet", openAccount, "Tài khoản"));
const DEMO = {
  so_do: { style: "so_do", theme: "vang", lang: "vi", host: "nu", art: {}, scenes: [{ kind: "so_lon", heading: "Số người xem mỗi tháng", icon: "", mood: "bat_ngo", items: [{ label: "", value: 72, suffix: "%", note: "", icon: "", line: 1 }], source: "", lines: ["Bảy mươi hai phần trăm xem trên điện thoại."] }] },
  nguoi_que: { style: "nguoi_que", theme: "vang", lang: "vi", host: "nu", art: {}, cast: [{ name: "a", look: "nu", shirt: "do" }, { name: "b", look: "nam", shirt: "xanh" }], scenes: [{ place: "pho", light: "chieu", weather: "tanh", heading: "", items: [], source: "", lines: ["Chiều hôm đó, họ gặp lại nhau."], beats: [{ who: "a", line: 1, do: "vay", pos: 2, mood: "vui", talk: false, icon: "" }, { who: "b", line: 1, do: "dung", pos: 4, mood: "bat_ngo", talk: false, icon: "" }] }] },
  van_hoc: { style: "van_hoc", theme: "vang", lang: "vi", host: "khong", art: {}, cast: [{ name: "a", looks: [{ when: "", sex: "nam", age: "gia", build: "gay", skin: "a", hair: "bui", haircolor: "bac", beard: "rau_dai", hat: "khong", hatc: "nau", outfit: "ao_nau", main: "nau", sub: "do_gach", marks: [], number: "" }] }], scenes: [{ heading: "", sub: "", items: [], lines: [""], shots: [{ line: 1, view: "rong", back: "lang", light: "chieu", weather: "tanh", move: "vao", items: [{ what: "nha_tranh", x: 24, z: "giua", size: "lon", text: "" }, { what: "cau", x: 90, z: "xa", size: "vua", text: "" }], people: [{ who: "a", look: 0, x: 62, z: "giua", pose: "dung", mood: "buon", face: "trai", hold: "gay" }], crowd: null }] }] },
};
function demo(style) {
  if (style === "van_hoc") return shot(DEMO[style], 0);
  const { svg, draw } = Stage.scene(DEMO[style], 0, "ngang"), box = el("div", { className: "shot" }, svg);
  if (style === "nguoi_que" && !matchMedia("(prefers-reduced-motion: reduce)").matches) { // người que cử động khi rê chuột
    let id; const run = () => { draw(101 + performance.now() / 1000); id = requestAnimationFrame(run); };
    box.start = () => { cancelAnimationFrame(id); run(); }; box.stop = () => cancelAnimationFrame(id);
  }
  return box;
}
const clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

async function home() {
  document.title = "Xưởng video";
  const text = el("textarea", { id: "content", "aria-label": "Nội dung", placeholder: "Dán truyện, bài viết, kịch bản hoặc số liệu vào đây. Viết tiếng Việt cũng được, video sẽ theo ngôn ngữ đã chọn.\n\nTruyện thì nên chọn Kể chuyện người que. Bài có số liệu và nguồn thì chọn Sơ đồ động, video sẽ có biểu đồ và ghi nguồn.", value: sessionStorage.draft || "", maxLength: 60000, oninput: () => { sessionStorage.draft = text.value; count(); } });
  const words = el("span", { className: "hint grow" }), count = () => { const n = text.value.trim().split(/\s+/).filter(Boolean).length; words.textContent = n ? `${n.toLocaleString("vi-VN")} từ` : ""; };
  const now = { style: localStorage.style || "so_do", length: "vua", platform: "youtube", shape: "ngang", lang: localStorage.lang || "en" };
  const tone = select(TONES, "gan_gui"), theme = select(THEMES, "vang"), host = select(HOSTS, localStorage.host || "nu", () => localStorage.host = host.value);
  const steps = el("ol", { className: "steps", "aria-label": "Các bước" }, Object.values(STEPS).map((v, i) => el("li", { "aria-current": i ? undefined : "step" }, el("span", { className: "no" }, i + 1), v)));
  const work = el("input", { "aria-label": "Tên tác phẩm", placeholder: "Tên tác phẩm, ví dụ Lão Hạc", maxLength: 90, value: sessionStorage.work || "", oninput: () => sessionStorage.work = work.value }), usual = text.placeholder;
  const summing = () => now.style === "van_hoc", spoken = () => summing() ? "vi" : now.lang;
  const styled = () => {
    const acted = now.style === "nguoi_que", book = summing(); extras.hidden = acted || book; steps.hidden = !acted && !book; go.lastChild.data = book ? "Lập dàn ý" : acted ? "Chọn nhân vật" : "Viết kịch bản"; if (acted) tone.value = "ke_chuyen";
    work.hidden = spans.hidden = talk.hidden = !book; lengths.hidden = manner.hidden = book; text.placeholder = book ? "Dán thêm nguyên văn hoặc tóm tắt để AI kể đúng hơn. Không có cũng được." : usual;
    platform.querySelector("[value=shorts]").disabled = book; if (book && now.platform === "shorts") { platform.value = "youtube"; platform.onchange(); } speak();
  };
  const spans = titled("Độ dài, tính bằng phút", segment("Độ dài", SPANS, now.span = 10, v => now.span = +v));
  const talk = el("label", { className: "check" }, el("input", { type: "checkbox", checked: true }), "Nhân vật có lời thoại");
  const styles = segment("Kiểu video", WAYS, now.style, v => { now.style = localStorage.style = v; styled(); }, "styles", (v, k) => [demo(k), el("span", {}, v)]);
  styles.querySelectorAll("label").forEach(l => { const d = l.querySelector(".shot"); if (d.start) { l.onpointerenter = d.start; l.onpointerleave = d.stop; } });
  const length = segment("Độ dài", LENGTHS, now.length, v => now.length = v);
  const shape = segment("Khổ video", { ngang: "Ngang", doc: "Dọc", "ngang,doc": "Cả hai" }, now.shape, v => now.shape = v);
  const platform = select(PLATFORMS, "youtube"); platform.onchange = () => {
    now.platform = platform.value; [now.shape, now.length] = USUAL[now.platform];
    shape.inputs[now.shape].checked = length.inputs[now.length].checked = true;
    for (const k of ["dai", "p10", "p20"]) length.inputs[k].disabled = now.platform === "shorts";
    whose(); if (channel.value) apply();
  };
  const lengths = titled("Độ dài, tính bằng phút", length);
  const reader = titled("Giọng đọc", el("div"));
  const speak = () => { // mỗi ngôn ngữ có bộ giọng riêng, nhớ lựa chọn gần nhất
    const key = "voice-" + spoken(), own = voices.filter(v => v.lang === spoken()).map(v => v.name);
    now.voice = own.includes(localStorage[key]) ? localStorage[key] : own[0];
    reader.lastChild.replaceWith(voicePick(spoken(), now.voice, v => now.voice = localStorage[key] = v, "Giọng đọc"));
  };
  const lang = select(LANGS, now.lang, () => { now.lang = localStorage.lang = lang.value; speak(); });
  const manner = el("div", { className: "pair" }, field("Giọng văn", tone), field("Ngôn ngữ", lang));
  speak();
  const apply = () => { // chọn kênh nào thì lấy sẵn ngôn ngữ, giọng và kiểu của kênh đó
    if (now.platform === "tiktok") { localStorage.makingTikTok = channel.value; brief.textContent = accountOf(channel.value)?.topic || ""; return; }
    now.channel = localStorage.making = channel.value;
    const c = channelOf(now.channel), p = c?.plan;
    brief.textContent = c ? p?.topic || "Kênh này chưa đặt chủ đề. Vào YouTube ở thanh trên để đặt." : "";
    if (!p?.topic) return;
    lang.value = now.lang = p.lang; localStorage["voice-" + p.lang] = p.voice; speak();
    styles.inputs[p.style].checked = true; now.style = p.style; styled(); tone.value = p.tone;
    if (!length.inputs[p.length].disabled) { length.inputs[p.length].checked = true; now.length = p.length; }
  };
  const channel = select({}, "", () => apply()), brief = el("p", { className: "hint brief" }), target = field("", channel);
  const whose = () => { // danh sách kênh YouTube hoặc tài khoản TikTok, không trộn chung
    const tik = now.platform === "tiktok", list = tik ? accountList("Chưa chọn tài khoản") : { "": "Chưa chọn kênh", ...Object.fromEntries(tube.channels.map(c => [c.id, c.title])) }, last = localStorage[tik ? "makingTikTok" : "making"];
    channel.replaceChildren(...Object.entries(list).map(([k, v]) => el("option", { value: k, selected: k === last }, v)));
    target.firstChild.data = tik ? "Tài khoản TikTok" : "Kênh YouTube"; target.hidden = Object.keys(list).length < 2; brief.textContent = "";
  };
  whose();
  const extras = el("div", { className: "pair" }, field("Màu", theme), field("Nhân vật dẫn", host));
  const go = button("film", "main", guard(async () => {
    if (summing() && !work.value.trim()) { work.focus(); throw new Error("Hãy ghi tên tác phẩm."); }
    if (!summing() && text.value.trim().length < 20) { text.focus(); throw new Error("Nội dung cần ít nhất 20 ký tự."); }
    go.disabled = true;
    try {
      const p = await api("/projects", "POST", { channel: channel.value, style: now.style, content: text.value, lang: now.lang, length: now.length, theme: theme.value, voice: now.voice, platform: now.platform, formats: now.shape.split(","), tone: tone.value, host: host.value, ...(summing() ? { work: work.value.trim(), minutes: now.span, talk: talk.firstChild.checked } : {}) });
      sessionStorage.removeItem("draft"); sessionStorage.removeItem("work"); location.hash = p.id;
    } finally { go.disabled = false; }
  }), "Viết kịch bản");
  styled(); count(); if (channel.value) apply();
  const library = el("section", { className: "library" });
  app.className = ""; app.replaceChildren(topBar(""), el("main", { className: "home" }, el("div", { className: "row lead" }, el("h1", { className: "grow" }, "Đưa nội dung, nhận video"), button("film", "", () => location.hash = "mau", "Phân tích video mẫu")), steps,
    el("div", { className: "compose" }, el("div", { className: "paper" }, work, text, el("div", { className: "row" }, words, go)),
      el("div", { className: "options" }, field("Đăng ở", platform), el("div", {}, target, brief), styles, lengths, spans, titled("Khổ video", shape), reader, talk, manner, extras)), library));
  const items = await api("/projects");
  if (location.hash.length > 1) return;
  library.replaceChildren(el("h2", {}, "Video của bạn"), items.length ? el("ul", { className: "cards" }, items.map(p => {
    const name = p.title.replace(/^[#*\s]+/, "").replace(/\*\*/g, "");
    const [state, words] = p.running ? ["run", "Đang xử lý"] : p.posted ? ["done", "Đã đăng YouTube"] : p.videos.length ? ["done", "Đã có video"] : p.scenes ? ["", `Kịch bản ${p.scenes} cảnh`] : ["", p.style === "van_hoc" ? { dan_y: "Chưa có dàn ý", chon: "Đã có dàn ý" }[p.step] || "Chưa viết xong kịch bản" : p.step === "dich" ? "Chưa dịch xong" : p.step ? "Đang chọn nhân vật" : "Chưa có kịch bản"];
    return el("li", {}, el("a", { href: "#" + p.id }, p.cover ? cover(p) : el("div", { className: "shot" }, icon("film")), el("b", {}, name),
      el("span", { className: "hint" }, el("i", { className: "state " + state }), `${words}, ${new Date(p.created * 1000).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" })}`, (channelOf(p.channel) || accountOf(p.channel)) && ` · ${channelOf(p.channel)?.title || "TikTok @" + accountOf(p.channel).name}`, p.series && p.episode > 0 && ` · ${p.series} #${p.episode}`, p.due * 1000 > Date.now() && ` · công khai ${moment(p.due * 1000)}`)),
      button("trash", "quiet", guard(async () => { if (await confirmed("Xoá video này?", `"${name}" cùng kịch bản và các video đã xuất sẽ mất hẳn.`, "Xoá")) { await api("/projects/" + p.id, "DELETE"); home(); } }), "", { disabled: p.running, title: "Xoá", "aria-label": "Xoá " + name }));
  })) : el("p", { className: "empty" }, "Chưa có video nào. Dán nội dung vào ô trên để bắt đầu."));
}
function cover(p) { const s = shot(p.cover, 0); return p.seconds ? el("div", { className: "shot" }, s, el("span", { className: "time" }, clock(p.seconds))) : s; }

/* ---------- lưu ---------- */
const story = () => project.style === "nguoi_que", book = () => project.style === "van_hoc", running = () => project.job?.state === "running";
const payload = () => Object.fromEntries([...(project.scenes.length ? [] : ["content"]), "channel", "series", "episode", "title", "description", "tags", "say", "cast", "recast", "scenes", "theme", "voice", "platform", "formats", "host", "caption", "music", "volume", "scares", "feel", "lips"].map(k => [k, project[k]]).concat(book() ? [["book", bare(project.book)]] : []));
const bare = b => b && { ...b, draft: undefined, rights: undefined };
/* Mọi thay đổi đi qua đây. redraw: vẽ lại phần sửa vì có thêm hoặc bớt ô. */
function changed(redraw) {
  stopPlay();
  if (redraw) draw(); else repaint();
  mark("Đang lưu"); clearTimeout(timer); timer = setTimeout(flush, 600);
}
const mark = text => { const m = document.querySelector(".saved"); if (m) m.textContent = text; };
function flush() {
  clearTimeout(timer); timer = null;
  const id = project.id, sent = payload(), body = JSON.stringify(sent);
  saving = saving.then(async () => {
    const got = await api("/projects/" + id, "PUT", JSON.parse(body));
    if (project.id !== id) return;
    project.warnings = got.warnings; project.videos = got.videos;
    if (book()) for (const c of project.cast) { const v = !c.voice && got.cast.find(x => x.name === c.name)?.voice; if (v) { c.voice = v; const box = document.querySelector(`[aria-label="${CSS.escape("Giọng của " + c.name)}"]`); if (box) box.value = v; } }
    if (book()) { project.book.rights = got.book.rights; project.book.draft = got.book.draft; project.tail = got.tail; document.querySelector(".rights")?.replaceWith(rightsNote()); const end = document.querySelector(".tail"); if (end) end.value = got.tail; }
    // Máy chủ có thể sửa lại, ví dụ hai người đứng trùng chỗ. Đang gõ thì để yên.
    if (!timer && !document.activeElement?.matches("input:not([type=radio]), textarea") && JSON.stringify([got.scenes, got.cast, got.recast, bare(got.book)]) !== JSON.stringify([project.scenes, project.cast, project.recast, bare(project.book)])) { project = got; draw(); }
    if (!timer) mark("Đã lưu");
    warnings();
  }).catch(e => { mark("Chưa lưu được"); toast(e.message); });
  return saving;
}
const saved = () => timer ? flush() : saving;
const speakerOf = (scene, n) => scene.beats?.find(b => b.talk && b.line === n)?.who || scene.says?.find(x => x.line === n)?.who || "";
const minutes = () => book() ? project.scenes.reduce((sum, s) => sum + 1.25 + s.lines.reduce((t, x) => t + x.split(" ").length / 4.7 + .62, 0), 0) / 60 : project.scenes.reduce((sum, s) => sum + s.lines.join(" ").split(" ").length / 3.9 + 1.6, 0) / 60;
const about = n => n < 1.5 ? "khoảng 1 phút" : n < 90 || !project || !book() ? `khoảng ${Math.round(n)} phút` : `khoảng ${(Math.round(n / 30) / 2).toLocaleString("vi-VN")} giờ`;

/* ---------- phòng dựng ---------- */
let screen, stopPlay = () => {};
function repaint() {
  screen?.paint();
  const f = document.querySelector(".strip [aria-current=true]");
  if (f) { f.querySelector(".shot").paint(); f.querySelector("small").textContent = summary(project.scenes[at]); }
}
const summary = s => story() ? PLACES[s.place] + (project.scares && s.scare ? ", giật mình" : "") : s.heading || s.lines[0];
function warnings() {
  document.querySelectorAll(".strip .frame").forEach((f, i) => f.querySelector("small").classList.toggle("alert", !!project.warnings[i]?.length));
  const w = document.querySelector(".side .numbers"), found = project.warnings[at] || [];
  if (w) { w.hidden = !found.length; w.textContent = `Số không thấy trong nội dung gốc: ${found.join(", ")}. Hãy kiểm tra lại.`; }
}
function choose(i, focus) {
  if (i < 0 || i >= project.scenes.length) return;
  stopPlay(); at = i; open = null; draw();
  const f = document.querySelector(".strip [aria-current=true]"); f?.scrollIntoView({ block: "nearest", inline: "nearest" }); if (focus) f?.focus();
}
function strip() {
  return el("nav", { className: "strip", "aria-label": "Các cảnh", onkeydown: e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d && e.target.matches(".frame")) { e.preventDefault(); choose(at + d, true); } } },
    project.scenes.map((s, i) => el("button", { type: "button", className: "frame", "aria-current": i === at, "aria-label": `Cảnh ${i + 1}: ${summary(s)}`, onclick: () => choose(i) }, el("span", { className: "n" }, i + 1), el("span", {}, shot(project, i, view), el("small", {}, summary(s))))),
    button("plus", "quiet", () => { const last = project.scenes[at], fresh = { ...structuredClone(last), scare: undefined, reads: undefined, says: undefined, heading: "", items: [], source: "", lines: ["Câu mới."], ...(book() ? { sub: "", shots: [{ ...structuredClone(last.shots.at(-1)), line: 1 }] } : {}), ...(story() ? { beats: last.beats.filter((b, n, all) => all.findIndex(x => x.who === b.who) === n).map(b => ({ ...b, line: 1, do: "dung", talk: false })) } : {}) }; project.scenes.splice(at + 1, 0, fresh); project.warnings.splice(at + 1, 0, []); at++; open = null; changed(true); }, "Thêm cảnh"));
}
function viewer() {
  const scene = project.scenes[at], index = at, box = el("div", { className: "shot", role: "img", "aria-label": `Hình cảnh ${at + 1}` });
  let shown, timing, audio, id;
  screen = box; box.paint = () => { if (book() && !timing) return slowly(box, project, index, view, true); shown = Stage.scene(project, index, view, timing); box.has = ""; box.replaceChildren(shown.svg); };
  const seek = el("input", { type: "range", className: "seek", min: 0, max: 1, step: "any", value: 0, disabled: true, "aria-label": "Vị trí trong cảnh", oninput: () => { if (audio) { audio.currentTime = seek.value * audio.duration; shown.draw(audio.currentTime); place(); } } });
  const place = () => { const p = audio?.duration ? audio.currentTime / audio.duration : 0; seek.value = p; seek.style.setProperty("--p", p * 100 + "%"); time.textContent = audio?.duration ? `${clock(audio.currentTime)} / ${clock(audio.duration)}` : ""; };
  const time = el("span", { className: "hint percent" }), face = (name, text) => { play.replaceChildren(icon(name), text); play.classList.toggle("busy", name === "load"); };
  const reset = () => { cancelAnimationFrame(id); audio?.pause(); audio = timing = undefined; seek.disabled = true; place(); face("play", "Xem thử"); };
  stopPlay = () => { if (audio) reset(); };
  const step = () => { if (!audio || audio.paused) return; shown.draw(audio.currentTime); place(); id = requestAnimationFrame(step); };
  const play = button("play", "main play", guard(async () => {
    if (audio && !audio.paused) { audio.pause(); face("play", "Xem tiếp"); return; }
    if (!audio) {
      sound?.pause(); play.disabled = true; face("load", "Tạo giọng");
      try {
        await saved(); timing = await api(`/projects/${project.id}/scenes/${index}/timing`);
        if (index !== at || !box.isConnected) { timing = undefined; return; }
        box.paint(); audio = sound = new Audio(`/api/projects/${project.id}/scenes/${index}.wav?v=${Date.now()}`);
        audio.onended = () => { reset(); box.paint(); }; audio.onpause = () => audio && !audio.ended && face("play", "Xem tiếp");
      } catch (e) { reset(); throw e; } finally { play.disabled = false; }
    }
    await audio.play(); seek.disabled = false; face("pause", "Tạm dừng"); step();
  }), "Xem thử");
  box.paint();
  const move = d => { const s = project.scenes; [s[at], s[at + d]] = [s[at + d], s[at]]; at += d; changed(true); };
  return el("section", { className: "viewer", "aria-label": "Xem cảnh" }, el("div", { className: "screen" }, box), el("div", { className: "deck" }, seek, el("div", { className: "row" }, play, time, el("span", { className: "grow" }),
    segment("Xem theo khổ", { ngang: "Ngang", doc: "Dọc" }, view, v => { stopPlay(); view = v; draw(); }),
    button("again", "quiet", guard(async () => { reset(); await saved(); await api(`/projects/${project.id}/scenes/${index}/reread`, "POST"); Object.values(project.videos).forEach(v => v.stale = true); play.click(); }), "", { title: "Đọc lại cảnh này bằng lượt giọng mới", "aria-label": "Đọc lại" }),
    button("up", "quiet", () => move(-1), "", { disabled: !at || project.scenes[at - 1].chapter !== scene.chapter, title: "Đưa cảnh lên trước", "aria-label": "Đưa cảnh lên trước" }), button("down", "quiet", () => move(1), "", { disabled: at === project.scenes.length - 1 || project.scenes[at + 1].chapter !== scene.chapter, title: "Đưa cảnh xuống sau", "aria-label": "Đưa cảnh xuống sau" }),
    button("trash", "quiet", async () => { if (await confirmed(`Xoá cảnh ${index + 1}?`, scene.lines[0], "Xoá cảnh")) { project.scenes.splice(index, 1); project.warnings.splice(index, 1); at = Math.min(at, project.scenes.length - 1); changed(true); } }, "", { disabled: project.scenes.length < 2, title: "Xoá cảnh", "aria-label": "Xoá cảnh" }))));
}

/* ---------- sửa một cảnh ---------- */
function shift(scene, from, by) { for (const x of [...scene.items, ...(scene.beats || []), ...(scene.reads || []), ...(scene.shots || []), ...(scene.says || [])]) if (x.line >= from) x.line = Math.max(1, x.line + by); if (scene.scare >= from) scene.scare += by; }
function lineBox(scene, i) {
  const n = i + 1, acts = scene.beats?.filter(b => b.line === n) || [];
  const text = el("textarea", { value: scene.lines[i], rows: 1, "aria-label": "Câu " + n, oninput: () => { if (text.value.trim()) { scene.lines[i] = text.value.replace(/\n/g, " "); changed(); } },
    onblur: () => { if (!text.value.trim()) text.value = scene.lines[i]; }, onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); insert(); } } });
  const insert = () => { shift(scene, n + 1, 1); scene.lines.splice(n, 0, "Câu mới."); changed(true); const t = document.querySelectorAll(".line textarea")[n]; t.focus(); t.select(); };
  const speaker = story() && select({ "": "Người dẫn truyện", ...Object.fromEntries(project.cast.map(c => [c.name, c.name])) }, speakerOf(scene, n), e => {
    acts.forEach(b => b.talk = false);
    if (e.target.value) {
      let mine = acts.find(b => b.who === e.target.value);
      if (!mine) { const before = scene.beats.filter(b => b.who === e.target.value && b.line < n).pop(); mine = { who: e.target.value, line: n, do: "dung", pos: before?.pos || 3, mood: before?.mood || "thuong", talk: false, icon: before?.icon || "" }; scene.beats.push(mine); }
      mine.talk = true;
    }
    changed(true);
  }, { "aria-label": `Ai nói câu ${n}` });
  const teller = book() && select({ "": "Người kể", ...Object.fromEntries(project.cast.filter(c => !isPet(c)).map(c => [c.name, c.name])) }, speakerOf(scene, n), guard(async e => {
    const id = project.id, index = project.scenes.indexOf(scene), box = e.target, name = box.value; box.disabled = true;
    try {
      await saved(); const got = await api(`/projects/${id}/scenes/${index}/lines/${n}/who`, "PUT", { who: name });
      if (project.id !== id) return;
      delete scene.says; Object.assign(scene, got); changed(true);
    } catch (x) { box.value = speakerOf(scene, n); throw x; } finally { box.disabled = false; }
  }), { "aria-label": `Ai nói câu ${n}` });
  const who = project.cast?.find(c => c.name === speakerOf(scene, n));
  return el("div", { className: "line" },
    el("div", { className: "who" }, story() ? [el("span", { className: "dot", style: `background:${who ? HEX[who.shirt] : "transparent"}` }), speaker] : el("span", { className: "num" }, "Câu " + n), teller, el("span", { className: "grow" }),
      (story() || book()) && hearLine(n), button("plus", "quiet", insert, "", { title: "Thêm câu sau câu này", "aria-label": "Thêm câu sau câu " + n }),
      button("close", "quiet", () => { if (scene.shots) dropShots(scene, n); scene.lines.splice(i, 1); if (scene.scare === n) delete scene.scare; if (scene.says) scene.says = scene.says.filter(x => x.line !== n); setReads(scene, (scene.reads || []).filter(x => x.line !== n)); if (scene.beats) scene.beats = scene.beats.filter(b => b.line !== n || b === open); shift(scene, n + 1, -1); for (const x of scene.items) x.line = Math.min(x.line, scene.lines.length); open = null; changed(true); }, "", { disabled: scene.lines.length < 2, title: "Bỏ câu này", "aria-label": "Bỏ câu " + n })),
    text,
    book() && takes(scene, n),
    story() && el("div", { className: "acts" }, acts.map(b => el("button", { type: "button", className: "act", "aria-expanded": open === b, onclick: () => { open = open === b ? null : b; draw(); } },
      el("span", { className: "dot", style: `background:${HEX[project.cast.find(c => c.name === b.who)?.shirt]}` }), el("span", {}, el("b", {}, b.who), " " + ACTIONS[b.do].toLowerCase() + (b.mood === "thuong" ? "" : ", " + FACES[b.mood].toLowerCase())), b.icon && drawing(b.icon, 20))),
      project.cast.length > 0 && scene.beats.length < 16 && button("plus", "act add", () => { const last = scene.beats[scene.beats.length - 1]; open = { who: project.cast.find(c => !acts.some(b => b.who === c.name))?.name || project.cast[0].name, line: n, do: "dung", pos: last ? last.pos % 5 + 1 : 3, mood: "thuong", talk: false, icon: "" }; scene.beats.push(open); changed(true); }, "Hành động"), scareChip(scene, n), readChips(scene, n)),
    acts.includes(open) && beatEditor(scene, open));
}
function beatEditor(scene, b) {
  const pick = (label, options, k) => field(label, select(options, b[k], e => { b[k] = e.target.value; changed(true); }));
  return el("div", { className: "edit" }, el("div", { className: "three" }, pick("Ai", Object.fromEntries(project.cast.map(c => [c.name, c.name])), "who"), pick("Làm gì", ACTIONS, "do"), pick("Nét mặt", FACES, "mood")),
    titled("Chỗ đứng, từ trái sang phải", segment("Chỗ đứng", SPOTS, b.pos, v => { b.pos = +v; changed(); }, "spots", () => { const s = icon("play"); s.firstChild.setAttribute("d", "M12 10.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 10.500v5.500M12 16l-3 5M12 16l3 5M8 14l4-1.500 4 1.500"); return s; })),
    el("div", { className: "row" }, pictureButton(b, "Vật cầm trên tay", "đồ cầm"), el("span", { className: "grow" }), button("trash", "quiet danger", () => { scene.beats.splice(scene.beats.indexOf(b), 1); open = null; changed(true); }, "Bỏ"), button(null, "", () => { open = null; draw(); }, "Xong")));
}
function itemBox(scene, item) {
  const set = (k, f = v => v) => e => { item[k] = f(e.target.value); changed(); };
  return el("div", { className: "item" }, pictureButton(item, "Hình của ý này"), el("input", { value: item.label, "aria-label": "Chữ", placeholder: "Chữ trên hình", oninput: set("label") }),
    button("close", "quiet", () => { scene.items.splice(scene.items.indexOf(item), 1); changed(true); }, "", { title: "Bỏ ý này", "aria-label": "Bỏ ý này" }),
    el("div", { className: "more" }, el("input", { type: "number", step: "any", value: item.value ?? "", "aria-label": "Số", placeholder: "Số", oninput: set("value", v => v === "" ? null : Number(v)) }), el("input", { value: item.suffix, "aria-label": "Đơn vị", placeholder: "Đơn vị", oninput: set("suffix") }),
      el("input", { value: item.note, "aria-label": "Ghi chú", placeholder: "Ghi chú", oninput: set("note") }), select(Object.fromEntries(scene.lines.map((_, i) => [i + 1, "Câu " + (i + 1)])), item.line, set("line", Number), { "aria-label": "Hiện ở câu" })));
}
function inspector() {
  if (book()) return shotsPanel();
  const scene = project.scenes[at], found = project.warnings[at] || [], most = story() ? 4 : 5;
  const pick = (label, options, k) => field(label, select(options, scene[k], e => { scene[k] = e.target.value; changed(); }));
  return el("aside", { className: "side", "aria-label": "Sửa cảnh" },
    el("section", {}, el("h2", {}, `Cảnh ${at + 1}`), story() ? el("div", { className: "three" }, pick("Bối cảnh", PLACES, "place"), pick("Lúc", LIGHTS, "light"), pick("Thời tiết", WEATHERS, "weather"), project.music && tunePick(scene))
      : [el("div", { className: "two" }, pick("Kiểu hình", KINDS, "kind"), project.host !== "khong" && pick("Nét mặt nhân vật", MOODS, "mood")), el("div", {}, pictureButton(scene, "Hình của cảnh", "hình của cảnh"))]),
    el("section", {}, el("h3", {}, story() ? "Lời đọc và diễn xuất" : "Lời đọc"), el("p", { className: "warn numbers", hidden: !found.length }, `Số không thấy trong nội dung gốc: ${found.join(", ")}. Hãy kiểm tra lại.`), el("div", { className: "lines" }, scene.lines.map((_, i) => lineBox(scene, i)))),
    el("section", {}, el("h3", {}, story() ? "Khung chữ treo trên cảnh" : "Chữ trên hình"),
      el("input", { value: scene.heading, "aria-label": "Tiêu đề", placeholder: story() ? "Tiêu đề, để trống nếu không cần khung" : "Tiêu đề", oninput: e => { scene.heading = e.target.value; changed(); } }),
      scene.items.map(x => itemBox(scene, x)), (scene.items.length > 0 || scene.source) && el("input", { value: scene.source, "aria-label": "Nguồn", placeholder: "Nguồn số liệu, không bắt buộc", oninput: e => { scene.source = e.target.value; changed(); } }),
      scene.items.length < most && el("div", {}, button("plus", "", () => { scene.items.push({ label: "Ý mới", value: null, suffix: "", note: "", icon: "", line: 1 }); changed(true); }, "Thêm ý"))), moodBox(), feelBox(), lipsBox(), reviewBox());
}

/* ---------- nhạc nền và giật mình ---------- */
const TUNES = { u_am: "U ám", cang_thang: "Căng thẳng", buon: "Buồn", yen: "Yên bình", khong: "Không có nhạc" };
function tunePick(scene) {
  const hear = listen(async () => `/api/music/${scene.tune}.wav`, "", "Nghe mẫu nhạc này"), quiet = () => hear.hidden = !scene.tune || scene.tune === "khong";
  const pick = select(TUNES, scene.tune, e => { scene.tune = e.target.value; quiet(); changed(); }, { "aria-label": "Nhạc nền của cảnh" }); quiet();
  return el("div", { className: "tune" }, titled("Nhạc nền của cảnh", el("div", { className: "voice" }, pick, hear)));
}
function scareChip(scene, n) {
  if (!project.scares) return null;
  const on = scene.scare === n;
  return el("button", { type: "button", className: on ? "act scare" : "act add", "aria-pressed": on, title: on ? "Bỏ chỗ giật mình này" : "Hồn ma lao ra ngay sau câu này. Mỗi cảnh có một chỗ.", onclick: () => { if (on) delete scene.scare; else scene.scare = n; changed(true); } }, icon(on ? "close" : "plus"), "Hồn ma lao ra");
}
function moodBox() {
  if (!story() && !book()) return null;
  const flip = (k, text) => el("label", { className: "check" }, el("input", { type: "checkbox", checked: project[k], onchange: e => { project[k] = e.target.checked; changed(true); } }), text);
  const loud = el("span", { className: "hint percent" }, project.volume + "%"), volume = el("input", { type: "range", className: "seek", style: `--p:${project.volume}%`, min: 0, max: 100, step: 5, value: project.volume, "aria-label": "Âm lượng nhạc nền", oninput: () => { project.volume = +volume.value; volume.style.setProperty("--p", volume.value + "%"); loud.textContent = volume.value + "%"; changed(); } });
  const marked = project.scenes.map((s, i) => [s.scare, i]).filter(([line]) => line);
  return el("section", { className: "mood" }, el("h3", {}, book() ? "Nhạc nền của cả video" : "Nhạc nền và giật mình của cả video"), flip("music", "Có nhạc nền, tự nhỏ đi khi có lời đọc"), project.music && el("div", { className: "row" }, el("span", {}, "Âm lượng"), volume, loud),
    story() && flip("scares", "Có chỗ giật mình"), project.scares && (marked.length ? el("div", { className: "acts" }, marked.map(([line, i]) => el("button", { type: "button", className: "act", onclick: () => choose(i) }, `Cảnh ${i + 1}, sau câu ${line}`))) : el("p", { className: "hint" }, "Chưa có chỗ nào. Bấm Hồn ma lao ra dưới một câu, hoặc để AI chọn.")),
    story() && (project.music || project.scares) && el("div", {}, calm(working("again", "AI chọn nhạc và chỗ giật mình", async () => {
      const id = project.id; if (marked.length && !await confirmed("Để AI chọn lại?", "Nhạc và chỗ giật mình đang có trong các cảnh sẽ được thay.", "Chọn lại")) return;
      toast("AI đang đọc truyện, mất khoảng nửa phút."); await saved(); const got = await api(`/projects/${id}/mood`, "POST");
      if (project?.id !== id || got.length !== project.scenes.length) return;
      project.scenes.forEach((s, i) => { s.tune = got[i].tune; if (got[i].scare) s.scare = Math.min(got[i].scare, s.lines.length); else delete s.scare; }); toast(""); changed(true);
    }))));
}

/* ---------- cách đọc từng câu ---------- */
const READS = { "": "Đọc bình thường", thi_tham: "Thì thầm", run: "Run sợ", don_dap: "Dồn dập", buon: "Buồn", cham: "Chậm rãi" };
const readOf = (scene, n) => scene.reads?.find(x => x.line === n);
function setReads(scene, all) { if (all.length) scene.reads = all.sort((a, b) => a.line - b.line); else delete scene.reads; }
function setRead(scene, n, change) {
  const x = { line: n, how: "", rest: false, ...readOf(scene, n), ...change };
  setReads(scene, [...(scene.reads || []).filter(y => y.line !== n), ...(x.how || x.rest ? [x] : [])]); changed(true);
}
function readChips(scene, n) {
  if (!project.feel) return [];
  const x = readOf(scene, n);
  return [select(READS, x?.how || "", e => setRead(scene, n, { how: e.target.value }), { className: x?.how ? "act read on" : "act read", "aria-label": `Cách đọc câu ${n}` }),
    n > 1 && el("button", { type: "button", className: x?.rest ? "act on" : "act add", "aria-pressed": !!x?.rest, title: x?.rest ? "Bỏ chỗ ngưng này" : "Lặng gần một giây rồi mới đọc câu này", onclick: () => setRead(scene, n, { rest: !x?.rest }) }, icon(x?.rest ? "close" : "plus"), "Ngưng trước câu")];
}
function hearLine(n) {
  const id = project.id, index = at;
  return listen(async () => { await saved(); return `/api/projects/${id}/scenes/${index}/lines/${n}.wav?v=${Date.now()}`; }, "", "Nghe câu " + n);
}
function lipsBox() {
  if (!story() && project.host === "khong") return null;
  return el("section", {}, el("h3", {}, "Môi của cả video"), el("label", { className: "check" }, el("input", { type: "checkbox", checked: project.lips, onchange: e => { project.lips = e.target.checked; changed(true); } }), "Môi khớp từng tiếng"));
}
function feelBox() {
  if (!story()) return null;
  const all = project.scenes.flatMap(s => s.reads || []), lines = project.scenes.reduce((sum, s) => sum + s.lines.length, 0), count = all.filter(x => x.how).length, rests = all.filter(x => x.rest).length;
  const kinds = Object.entries(READS).slice(1).map(([k, name]) => [name, all.filter(x => x.how === k).length]).filter(([, many]) => many).map(([name, many]) => `${name.toLowerCase()} ${many}`);
  return el("section", { className: "mood" }, el("h3", {}, "Cách đọc của cả video"), el("label", { className: "check" }, el("input", { type: "checkbox", checked: project.feel, onchange: e => { project.feel = e.target.checked; changed(true); } }), "Đọc có cảm xúc ở những câu đã chọn"),
    project.feel && el("p", { className: "hint" }, all.length ? `${count} trong ${lines} câu đọc khác bình thường${kinds.length ? ": " + kinds.join(", ") : ""}.${rests ? ` Ngưng trước ${rests} câu.` : ""}` : "Chưa có câu nào. Chọn cách đọc dưới từng câu, hoặc để AI chọn."),
    project.feel && el("div", {}, calm(working("again", "AI chọn cách đọc", async () => {
      const id = project.id; if (all.length && !await confirmed("Để AI chọn lại?", "Cách đọc đang chọn ở các câu sẽ được thay.", "Chọn lại")) return;
      toast("AI đang đọc truyện, mất khoảng nửa phút."); await saved(); const got = await api(`/projects/${id}/reads`, "POST");
      if (project?.id !== id || got.length !== project.scenes.length) return;
      project.scenes.forEach((s, i) => setReads(s, got[i].filter(x => x.line <= s.lines.length))); toast(""); changed(true);
    }))));
}

/* ---------- hình nhân vật ---------- */
let figures;  // các phần chọn được và hình đã lưu, lấy từ máy chủ ở lần mở đầu tiên
const needFigures = async () => figures ||= await api("/nguoi"), TAILS = ["bob", "dai", "dai_xoan", "duoi_ngua", "hai_ben", "bui"], PEOPLE = Object.fromEntries(Object.entries(LOOKS).filter(([k]) => k !== "ma"));
function figureShot({ look, figure }) {
  const p = { style: "nguoi_que", lang: "vi", art: {}, cast: [{ name: "a", look, shirt: "xanh", figure }], scenes: [{ place: "trong", light: "ngay", weather: "tanh", heading: "", items: [], source: "", lines: [" "], beats: [{ who: "a", line: 1, do: "dung", pos: 3, mood: "vui", talk: false, icon: "" }] }] };
  return el("div", { className: "figure" }, Stage.scene(p, 0, "ngang").svg);
}
/* Chấm màu cạnh câu diễn xuất vẫn theo shirt, nên lấy màu gần áo mới nhất. */
function nearShirt(color) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = rgb(color), far = h => rgb(h).reduce((s, v, i) => s + (v - a[i]) ** 2, 0);
  return Object.keys(HEX).sort((x, y) => far(HEX[x]) - far(HEX[y]))[0];
}
const figureButtons = c => c.look !== "ma" && el("div", { className: "row" },
  button("image", "photo", () => photoSheet(c), "Tạo từ ảnh"),
  button(null, "act", guard(async () => { await needFigures(); editFigure(c, { look: c.look, figure: c.figure || { ...figures.usual, top_color: HEX[c.shirt], extras: [] } }); }), "Tự chọn hình"),
  button(null, "act", guard(async () => { await needFigures(); savedFigures(c); }), "Hình đã lưu"));

/* Chọn từng phần, hình bên cạnh đổi theo ngay. photo là ảnh trên máy người dùng để so, chỉ nằm trong trang. */
function editFigure(c, from, photo) {
  const now = structuredClone(from), f = now.figure, view = el("div", { className: "preview" }), parts = el("div", { className: "parts" });
  const show = () => view.replaceChildren(figureShot(now), ...(photo ? [el("img", { src: photo, alt: "Ảnh đã chọn" })] : []));
  const set = (k, v, again) => { f[k] = v; show(); if (again) list(); };
  const pick = (label, k, again) => field(label, select(figures.parts[k], f[k], e => set(k, e.target.value, again), { name: k }));
  const color = k => field(figures.colors[k], el("input", { type: "color", name: k, value: f[k].toLowerCase(), oninput: e => set(k, e.target.value.toUpperCase()) }));
  const list = () => {
    const at = document.activeElement?.name, tied = ["khan", "ca_vat"].some(k => f.extras.includes(k)) || ["duoi_ngua", "hai_ben"].includes(f.hair);
    parts.replaceChildren(...[
      field("Dáng người", select(PEOPLE, now.look, e => { now.look = e.target.value; show(); }, { name: "look" })), color("skin"), pick("Khuôn mặt", "face"), pick("Vóc người", "build"),
      pick("Tóc", "hair", true), color("hair_color"), TAILS.includes(f.hair) && pick("Tóc trước trán", "fringe"), pick("Râu", "beard"), pick("Kính", "glasses"),
      pick("Mũ, khăn đầu", "hat", true), !["khong", "non_la"].includes(f.hat) && color("hat_color"),
      pick("Áo", "top", true), color("top_color"), !["vay", "ao_dai"].includes(f.top) && pick("Quần, váy", "bottom"), f.top !== "vay" && color("bottom_color"),
      el("div", { className: "checks" }, Object.entries(figures.extras).map(([k, v]) => el("label", { className: "check" }, el("input", { type: "checkbox", name: k, checked: f.extras.includes(k), onchange: e => set("extras", Object.keys(figures.extras).filter(x => x === k ? e.target.checked : f.extras.includes(x)), true) }), v))),
      tied && color("scarf_color"), f.extras.includes("tui") && color("bag_color"),
    ].filter(Boolean));
    if (at) parts.querySelector(`[name="${at}"]`)?.focus();
  };
  show(); list();
  sheet("Hình của " + c.name, close => [el("div", { className: "looks" }, view, parts), el("div", { className: "row end" },
    c.figure && button(null, "quiet danger", () => { delete c.figure; changed(true); close(); }, "Về hình mặc định"), button("save", "quiet", () => nameFigure("Lưu hình", c.name, name => api("/nguoi", "POST", { name, ...now })), "Lưu để dùng lại"), el("span", { className: "grow" }),
    button(null, "quiet", close, "Đóng"), button(null, "main", () => { useFigure(c, now); close(); }, "Dùng hình này"))]);
}
function useFigure(c, { look, figure }) { c.look = look; c.figure = structuredClone(figure); c.shirt = nearShirt(figure.top_color); changed(true); }
function nameFigure(title, name, save, done = () => {}) {
  sheet(title, close => {
    const input = el("input", { value: name, maxLength: 30, required: true });
    return el("form", { onsubmit: guard(async e => { e.preventDefault(); figures = await save(input.value); close(); toast("Đã lưu."); done(); }) }, field("Tên hình", input), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), el("button", { className: "main" }, "Lưu")));
  });
}
function savedFigures(c) {
  sheet("Hình đã lưu", close => {
    const box = el("div", { className: "saved-figures" }), draw = () => box.replaceChildren(...figures.saved.length ? figures.saved.map(s => el("article", {}, figureShot(s), el("div", { className: "row" }, el("b", { className: "grow" }, s.name),
      button("trash", "quiet", guard(async () => { if (await confirmed(`Xoá hình ${s.name}?`, "Các video đang dùng hình này không đổi.", "Xoá hình")) { figures = await api("/nguoi/" + s.id, "DELETE"); draw(); } }), "", { title: "Xoá hình", "aria-label": "Xoá hình " + s.name })), el("div", { className: "row" },
      button(null, "main", () => { useFigure(c, s); close(); }, "Dùng"), button(null, "quiet", () => nameFigure("Đổi tên hình", s.name, name => api("/nguoi/" + s.id, "PUT", { name }), draw), "Đổi tên")))) : [el("p", { className: "empty" }, "Chưa lưu hình nào.")]);
    draw();
    return [box, el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"))];
  });
}
function photoSheet(c, use = (one, mine) => editFigure(c, one, mine), face = figureShot) {
  const stop = new AbortController(), problem = el("p", { className: "error", role: "alert", hidden: true }), state = el("p", { role: "status", hidden: true }, "AI đang xem ảnh, thường dưới một phút."), found = el("div", { className: "saved-figures who-is-it" }); let photo;
  sheet("Tạo từ ảnh", close => {
    const next = one => { const mine = photo; photo = null; close(); use(one, mine); };
    const send = async e => {
      const file = e.target.files[0]; if (!file) return;
      problem.hidden = true; state.hidden = false; e.target.disabled = true; found.replaceChildren(); if (photo) URL.revokeObjectURL(photo); photo = null;
      try {
        await needFigures();
        const r = await fetch("/api/nguoi/anh" + (book() ? "?style=van_hoc" : ""), { method: "POST", body: file, headers: { "Content-Type": "application/octet-stream" }, signal: stop.signal }).catch(x => { throw stop.signal.aborted ? x : new Error("Không gửi được ảnh. Kiểm tra mạng rồi thử lại."); }), got = await r.json().catch(() => ({}));
        if (r.status === 401) location.href = "/dang-nhap" + location.hash;
        if (!r.ok) throw new Error(typeof got.detail === "string" ? got.detail : "Chưa đọc được ảnh. Hãy thử lại.");
        photo = URL.createObjectURL(file);
        if (got.length === 1) return next(got[0]);
        found.replaceChildren(el("p", {}, `Ảnh có ${got.length} người. Bạn muốn vẽ ai?`), el("img", { src: photo, alt: "Ảnh đã chọn" }), ...got.map(p => el("article", {}, face(p), button(null, "", () => next(p), p.where))));
      } catch (x) { if (stop.signal.aborted) return; problem.textContent = x.message; problem.hidden = false; }
      state.hidden = true; e.target.disabled = false; e.target.value = "";
    };
    setTimeout(() => problem.closest("dialog").addEventListener("close", () => { stop.abort(); if (photo) URL.revokeObjectURL(photo); }));
    return [el("p", {}, "Ảnh được gửi tới dịch vụ AI và không được lưu lại, nên chỉ dùng ảnh của bạn hoặc của người đã đồng ý."), field("Ảnh JPG, PNG hoặc WebP, tối đa 20 MB", el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", onchange: send })), state, problem, found,
      el("div", { className: "row end" }, button(null, "quiet", guard(async () => { await needFigures(); next({ look: c.look, figure: c.figure || { ...figures.usual, top_color: HEX[c.shirt], extras: [] } }); }), "Tự chọn từng phần"), button(null, "quiet", close, "Đóng"))];
  });
}

/* ---------- nhân vật ---------- */
const male = look => ["nam", "ong"].includes(look), firstLook = look => ({ ...figures.usual, ...figures.first[look] });
/* Giọng hợp dáng người, ưu tiên giọng chưa ai dùng. */
function voiceFor(look) {
  const fit = voices.filter(v => v.lang === project.lang && v.about.startsWith(male(look) ? "nam" : "nữ") && !["Adam bựa", "Nicole"].includes(v.name)).map(v => v.name), used = [project.voice, ...(project.recast || project.cast).map(c => c.voice)];
  return fit.find(n => !used.includes(n)) || fit[0] || "";
}
/* Đổi dáng người: phần còn là hình có sẵn của dáng cũ thì đổi theo, phần đã tự chọn giữ nguyên. */
async function changeLook(c, look) {
  await needFigures();
  if (figures.first[look]) {
    const from = figures.first[c.look] && firstLook(c.look), to = firstLook(look);
    if (c.figure && from) { for (const k in to) if (!["extras", "top_color"].includes(k) && c.figure[k] === from[k]) c.figure[k] = to[k]; }
    else if (!c.figure && !project.scenes.length) c.figure = { ...to, top_color: HEX[c.shirt], extras: [] };
  }
  if (c.voice && male(c.look) !== male(look) && !voices.find(v => v.name === c.voice)?.about.startsWith(male(look) ? "nam" : "nữ")) c.voice = voiceFor(look);
  c.look = look; changed(true);
}
/* Thêm, bỏ, đổi tên. Đã có kịch bản thì để ở danh sách chờ viết lại, kịch bản đang có không bị đụng tới. */
function reshape(act) {
  if (!project.scenes.length) { act(project.cast); changed(true); return; }
  const list = project.recast ||= project.cast.map(c => ({ ...structuredClone(c), was: c.name }));
  act(list);
  if (list.length === project.cast.length && list.every(c => c.was === c.name)) { project.cast = list.map(({ was, ...c }) => c); project.recast = null; }
  changed(true);
}
async function findPeople() { await saved(); project = await api(`/projects/${project.id}/cast`, "POST"); tab = "cast"; draw(); scrollTo(0, 0); watch(); }
async function toScript() { await saved(); project = await api(`/projects/${project.id}/write`, "POST"); tab = "script"; at = 0; draw(); scrollTo(0, 0); watch(); }
/* Lời nhắc ở đầu bước nhân vật: lần trước hỏng ở đâu, hoặc danh sách đang chờ viết lại. */
function castNote() {
  if (project.recast) return el("section", { className: "card notice" }, el("p", { className: "grow" }, "Danh sách nhân vật đã đổi. Viết lại kịch bản thì mới áp dụng."),
    button(null, "quiet", guard(async () => { await saved(); project.recast = null; changed(true); }), "Bỏ thay đổi"), working("again", "Viết lại kịch bản", rewrite));
  const failed = project.job?.state === "failed" && project.job.message;
  if (project.scenes.length || !failed && project.step === "chon") return null;
  if (project.step === "doc") return el("section", { className: "card notice", role: "alert" }, el("p", { className: "grow " + (failed ? "error" : "") }, failed || "Chưa tìm xong nhân vật trong nội dung."), calm(working("again", "Tìm lại", findPeople)));
  return el("section", { className: "card notice", role: "alert" }, el("p", { className: "grow " + (failed ? "error" : "") }, failed || "Tool đã bị tắt giữa chừng khi đang viết kịch bản. Hãy bấm Viết kịch bản lần nữa."));
}
function contentTab() {
  if (book()) return outlineTab();
  const length = LENGTHS[project.length].toLowerCase(), about = el("p", { className: "hint" }, `${PLATFORMS[project.platform]} · ${LANGS[project.lang]} · ${length} phút · ${WAYS[project.style]}`);
  if (project.scenes.length) return el("div", {}, el("section", { className: "stack" }, el("h2", {}, "Nội dung"), about, el("p", { className: "source" }, project.content)));
  const text = el("textarea", { value: project.content, rows: 16, maxLength: 60000, "aria-label": "Nội dung", oninput: () => { if (text.value.trim().length >= 20) { project.content = text.value; changed(); } }, onblur: () => { if (text.value.trim().length < 20) { text.value = project.content; toast("Nội dung cần ít nhất 20 ký tự."); } } });
  return el("div", {}, el("section", { className: "stack" }, el("h2", {}, "Nội dung"), about, text, el("div", {}, calm(working("again", "Tìm lại nhân vật", async () => {
    if (!project.cast.length || await confirmed("Tìm lại nhân vật?", "Người trùng tên giữ nguyên hình và giọng. Những người khác được thay bằng danh sách mới.", "Tìm lại")) await findPeople();
  })))));
}
function castTab() {
  if (book()) return peopleTab();
  const reader = titled(story() ? "Giọng người dẫn truyện" : "Giọng đọc", voicePick(project.lang, project.voice, v => { project.voice = v; changed(); }, "Giọng đọc"));
  if (!story()) return el("div", {}, el("section", { className: "stack", style: "max-width:520px" }, el("h2", {}, "Giọng và nhân vật dẫn"), reader, titled("Nhân vật dẫn", segment("Nhân vật dẫn", HOSTS, project.host, v => { project.host = v; changed(true); })), titled("Màu", segment("Màu", THEMES, project.theme, v => { project.theme = v; changed(); }))));
  const list = project.recast || project.cast, made = project.scenes.length > 0;
  const portrait = c => ({ style: "nguoi_que", lang: "vi", art: {}, cast: [c], scenes: [{ place: "trong", light: "ngay", weather: "tanh", heading: "", items: [], source: "", lines: [" "], beats: [{ who: c.name, line: 1, do: "dung", pos: 3, mood: "thuong", talk: false, icon: "" }] }] });
  return el("div", {}, castNote(), el("section", { className: "stack" }, el("h2", {}, "Nhân vật"), !list.length && project.step !== "doc" && el("p", { className: "hint" }, "Chưa có nhân vật nào. Có thể thêm người, hoặc để trống thì video chỉ có người dẫn truyện."), el("div", { className: "people" }, list.map((c, i) => el("div", { className: "person" }, shot(portrait(c), 0),
    el("div", { className: "stack" }, el("div", { className: "row", style: "flex-wrap:nowrap" }, el("input", { value: c.name, "aria-label": "Tên nhân vật", maxLength: 30, onchange: e => {
      const name = e.target.value.trim();
      if (!name || list.some(x => x !== c && x.name.toLowerCase() === name.toLowerCase())) { e.target.value = c.name; toast("Tên nhân vật không được trống hoặc trùng nhau."); return; }
      reshape(l => l[i].name = name);
    } }), button("trash", "quiet", async () => { if (await confirmed(`Bỏ ${c.name}?`, made ? "Kịch bản đang có vẫn như cũ cho tới khi viết lại." : "Kịch bản sẽ không có nhân vật này.", "Bỏ nhân vật")) reshape(l => l.splice(i, 1)); }, "", { title: "Bỏ nhân vật", "aria-label": "Bỏ " + c.name })),
      el("textarea", { className: "role", value: c.role || "", rows: 2, maxLength: 160, placeholder: "Là ai trong truyện", "aria-label": `${c.name} là ai trong truyện`, oninput: e => { c.role = e.target.value; changed(); } }),
      select(LOOKS, c.look, guard(e => changeLook(c, e.target.value)), { "aria-label": "Dáng người của " + c.name }),
      c.look === "ma" && select({ "": "Áo dài trắng", ...GHOSTS }, c.ghost || "", e => { c.ghost = e.target.value; changed(true); }, { "aria-label": "Loại ma của " + c.name }),
      figureButtons(c),
      (!c.figure || c.look === "ma") && segment("Màu áo của " + c.name, SHIRTS, c.shirt, v => { c.shirt = v; changed(true); }, "swatches", (v, k) => { const s = el("i"); s.style.background = HEX[k]; return s; })),
    voicePick(project.lang, c.voice, v => { c.voice = v; changed(); }, "Giọng của " + c.name, "Người dẫn truyện đọc"))),
    list.length < 8 && button("plus", "", guard(async () => {
      await needFigures(); let n = list.length + 1; while (list.some(x => x.name === "Nhân vật " + n)) n++;
      const shirt = Object.keys(SHIRTS).find(s => !list.some(x => x.shirt === s)) || "xanh";
      reshape(l => l.push({ name: "Nhân vật " + n, role: "", look: "nam", shirt, voice: voiceFor("nam"), figure: { ...firstLook("nam"), top_color: HEX[shirt], extras: [] } }));
      const name = [...document.querySelectorAll(".person")].pop()?.querySelector("input"); name?.focus(); name?.select();
    }), "Thêm nhân vật", { style: "min-height:120px" }))), el("section", { style: "max-width:520px" }, reader));
}

/* ---------- tóm tắt tác phẩm ---------- */
let terms;
const needTerms = async () => terms ||= await api("/tacpham");
const blank = { heading: "", sub: "", items: [], lines: [""] };
const notice = (bad, text, ...acts) => el("section", { className: "card notice", role: "alert" }, el("p", { className: "grow " + (bad ? "error" : "") }, bad || text), acts);
const broken = () => project.job?.state === "failed" && project.job.message;
const again = async (path, method, body, next) => { await saved(); project = await api(`/projects/${project.id}/${path}`, method, body); tab = next || tab; at = 0; draw(); scrollTo(0, 0); watch(); };
function unfinished() {
  const b = book() && project.book;
  if (!b || running()) return null;
  const making = project.scenes.length > 0 && b.making.length > 0 && notice(!b.redo && broken(), "Video đang làm dở. Đoạn đã vẽ xong được giữ lại.", working("film", "Làm tiếp", () => started("render", { formats: b.making }, () => { tab = "video"; })));
  if (b.redo) return [notice(broken(), `Chương ${b.redo} viết lại chưa xong, kịch bản vẫn là bản cũ.`, button(null, "quiet", guard(() => again("redo", "DELETE")), "Giữ bản cũ"), working("again", "Viết tiếp", toScript)), making];
  if (project.scenes.length) return making;
  if (project.step === "dan_y") return notice(broken(), "Chưa lập xong dàn ý.", tab !== "content" && button(null, "", () => { tab = "content"; draw(); }, "Tới dàn ý"));
  return project.step === "viet" && notice(broken(), b.draft.length ? `Đã viết xong ${new Set(b.draft.map(d => d.chapter)).size} trong ${b.chapters.length} chương.` : "Kịch bản chưa viết xong.", tab === "content" && working("film", "Viết tiếp", toScript));
}
const rightsNote = () => { const r = project.book.rights; return el("p", { className: "rights " + (r.state === "het_han" ? "hint" : "warn"), hidden: !project.book.author.name }, r.note); };
function truths(list, title) {
  return list.length > 0 && el("section", { className: "stack truths" }, el("h3", {}, `${title} (${list.filter(x => !x.done).length})`), el("div", {}, list.map(x => el("label", { className: "check" }, el("input", { type: "checkbox", checked: x.done, onchange: e => { x.done = e.target.checked; changed(); const h = e.target.closest(".truths").querySelector("h3"); h.textContent = `${title} (${list.filter(y => !y.done).length})`; } }), el("span", {}, x.text)))));
}
const openChecks = () => book() && truths(project.book.checks.filter(x => !x.done), "Chưa kiểm tra");

function outlineTab() {
  const b = project.book, made = project.scenes.length > 0, a = b.author, planned = project.step !== "dan_y";
  const typed = (label, value, set, props) => field(label, el("input", { value: value ?? "", oninput: e => { set(e.target.value); changed(); }, ...props }));
  const year = (label, box, k) => typed(label, box[k], v => box[k] = /^-?\d{1,4}$/.test(v.trim()) ? +v : null, { inputMode: "numeric", maxLength: 5 });
  const long = (label, k, rows) => made ? el("div", {}, el("span", { className: "label" }, label), el("p", { className: "source" }, b[k])) : field(label, el("textarea", { className: "fits", value: b[k], rows, maxLength: 600, oninput: e => { b[k] = e.target.value; changed(); } }));
  const total = el("span", { className: "hint" }), sum = () => total.textContent = `Tổng ${b.chapters.reduce((n, c) => n + c.minutes, 0).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} phút`; sum();
  const chapter = (c, i) => el("article", { className: "card chapter" }, el("div", { className: "row" }, el("span", { className: "no" }, i + 1), el("input", { value: c.name, maxLength: 50, placeholder: "Tên chương", "aria-label": `Tên chương ${i + 1}`, oninput: e => { c.name = e.target.value; changed(); } }),
    !made && el("div", { className: "row" }, el("input", { type: "number", min: .5, max: 30, step: "any", value: c.minutes, "aria-label": `Số phút của chương ${i + 1}`, oninput: e => { if (+e.target.value >= .5) { c.minutes = +e.target.value; sum(); changed(); } } }), el("span", { className: "hint" }, "phút"),
      button("up", "quiet", () => { b.chapters.splice(i - 1, 0, b.chapters.splice(i, 1)[0]); changed(true); }, "", { disabled: !i, title: "Đưa chương lên trước", "aria-label": `Đưa chương ${i + 1} lên trước` }), button("down", "quiet", () => { b.chapters.splice(i + 1, 0, b.chapters.splice(i, 1)[0]); changed(true); }, "", { disabled: i === b.chapters.length - 1, title: "Đưa chương xuống sau", "aria-label": `Đưa chương ${i + 1} xuống sau` }),
      button("trash", "quiet", async () => { if (!c.plot || await confirmed(`Bỏ chương ${i + 1}?`, c.name, "Bỏ chương")) { b.chapters.splice(b.chapters.indexOf(c), 1); changed(true); } }, "", { disabled: b.chapters.length < 2, title: "Bỏ chương", "aria-label": `Bỏ chương ${i + 1}` }))),
    made ? el("p", { className: "source" }, c.plot) : el("textarea", { value: c.plot, rows: 4, maxLength: 1500, placeholder: "Chương này kể việc gì", "aria-label": `Nội dung chương ${i + 1}`, oninput: e => { c.plot = e.target.value; changed(); } }));
  const source = el("textarea", { value: project.content, rows: 8, maxLength: 60000, "aria-label": "Tư liệu dán thêm", placeholder: "Dán nguyên văn hoặc tóm tắt để AI kể đúng hơn. Không có cũng được.", oninput: () => { project.content = source.value; changed(); } });
  const replan = calm(working("again", planned ? "Lập lại dàn ý" : "Lập dàn ý", async () => { if (!planned || await confirmed("Lập lại dàn ý?", "Các chương, nhân vật và việc cần kiểm tra đang có sẽ được thay bằng bản mới.", "Lập lại")) await again("outline", "POST", undefined, "content"); }));
  return el("div", {}, unfinished(), el("section", { className: "stack" }, el("h2", {}, "Tác phẩm"), el("p", { className: "hint" }, `${PLATFORMS[project.platform]} · ${b.minutes} phút · ${WAYS.van_hoc}`),
      el("div", { className: "two" }, typed("Tên tác phẩm", b.work, v => b.work = v, { maxLength: 90 }), planned && typed("Tác giả", a.name, v => a.name = v, { maxLength: 60 })),
      planned && el("div", { className: "years" }, year("Năm ra đời", b, "year"), year("Tác giả sinh năm", a, "born"), year("Tác giả mất năm", a, "died"), el("label", { className: "check" }, el("input", { type: "checkbox", checked: a.alive, onchange: e => { a.alive = e.target.checked; changed(); } }), "Còn sống")), planned && rightsNote()),
    planned && el("section", { className: "stack" }, el("div", { className: "row" }, el("h2", { className: "grow" }, "Dàn ý"), total, made && button(null, "", guard(async () => { if (await confirmed("Sửa dàn ý?", "Kịch bản hiện tại sẽ bị bỏ, sửa xong thì viết lại từ đầu. Video đã làm vẫn còn.", "Sửa dàn ý")) await again("script", "DELETE", undefined, "content"); }), "Sửa dàn ý")),
      long("Câu hỏi mở đầu", "question", 2), b.chapters.map(chapter), !made && b.chapters.length < terms.chapters && el("div", {}, button("plus", "", () => { b.chapters.push({ name: "", plot: "", minutes: 2 }); changed(true); [...document.querySelectorAll(".chapter input")].at(-2).focus(); }, "Thêm chương")), long("Đoạn kết", "reflection", 3)),
    planned && truths(b.checks.filter(x => !x.chapter), "Cần kiểm tra"),
    !made && el("section", { className: "stack" }, el("h2", {}, "Tư liệu dán thêm"), titled("Độ dài, tính bằng phút", segment("Độ dài", SPANS, b.minutes, v => { b.minutes = +v; changed(); })), source, el("div", {}, replan)),
    made && project.content && el("details", {}, el("summary", {}, "Tư liệu dán thêm"), el("p", { className: "source" }, project.content)));
}

/* Nhân vật: mỗi người có vài dáng theo thời gian, dáng sau chỉ ghi chỗ khác dáng trước. */
const lookAt = (c, n) => Object.assign({}, ...c.looks.slice(0, n + 1)), worn = new Map(), isPet = c => "beast" in c.looks[0];
const facing = (c, n) => ({ style: "van_hoc", lang: "vi", host: "khong", theme: "vang", art: {}, cast: [c], scenes: [{ ...blank, shots: [{ line: 1, view: "hai_nguoi", back: "nen", light: "ngay", weather: "tanh", move: "dung", items: [], crowd: null,
  ...(isPet(c) ? { people: [], animals: [{ who: c.name, look: n, x: 50, z: "giua", pose: "dung", mood: "thuong", face: "phai", many: 1, with: "rieng", whom: "" }] } : { people: [{ who: c.name, look: n, x: 50, z: "giua", pose: "dung", mood: "thuong", face: "phai", hold: "khong" }] }) }] }] });
const wearing = look => el("div", { className: "figure painted" + (look.beast ? " beast" : "") }, Stage.scene(facing({ name: "a", looks: [look] }, 0), 0, "doc").svg);
const allPeople = act => { for (const s of project.scenes) for (const x of s.shots) act(x); };
const allSays = () => project.scenes.flatMap(s => s.says || []);
const alonePets = (x, name) => { for (const a of x.animals || []) if (a.whom === name) { a.with = "rieng"; a.whom = ""; } };
function gone(x, name) {
  x.people = x.people.filter(p => p.who !== name); alonePets(x, name);
  if (x.animals) { x.animals = x.animals.filter(a => a.who !== name); if (!x.animals.length) delete x.animals; }
}
function rename(c, name) {
  const swap = t => t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "gu"), () => name), b = project.book;
  if (!project.scenes.length) { for (const x of b.chapters) x.plot = swap(x.plot); b.question = swap(b.question); b.reflection = swap(b.reflection); }
  for (const x of allSays()) if (x.who === c.name) x.who = name;
  allPeople(x => [...x.people, ...x.animals || []].forEach(p => { if (p.who === c.name) p.who = name; if (p.whom === c.name) p.whom = name; })); worn.set(name, worn.get(c.name)); c.name = name; changed(true);
}
const coatsOf = kind => Object.fromEntries(terms.furs[kind].map(k => [k, terms.coats[k]]));
function editLook(c, n, from = {}, photo) {
  const before = n ? lookAt(c, n - 1) : {}, now = { ...structuredClone(lookAt(c, n)), ...(c.looks[n] ? {} : { when: "" }), ...from }, view = el("div", { className: "preview" }), parts = el("div", { className: "parts" });
  const show = () => view.replaceChildren(wearing(now), ...(photo ? [el("img", { src: photo, alt: "Ảnh đã chọn" })] : []));
  const petParts = () => [!n && field("Loài", select(terms.animals, now.beast, e => { now.beast = e.target.value; if (!terms.furs[now.beast].includes(now.coat)) now.coat = terms.furs[now.beast][0]; show(); list(); }, { name: "beast" })),
    field("Màu lông", select(coatsOf(now.beast), now.coat, e => { now.coat = e.target.value; show(); }, { name: "coat" })), field("Lớn hay non", select(terms.grown, now.grown, e => { now.grown = e.target.value; show(); }, { name: "grown" }))];
  const needed = { hatc: () => now.hat !== "khong", beard: () => now.sex === "nam" };
  const list = () => {
    const at = document.activeElement?.name;
    parts.replaceChildren(...[n > 0 && field("Từ lúc nào", el("input", { value: now.when, maxLength: 120, placeholder: "sau khi ở tù về", oninput: e => now.when = e.target.value })),
      ...isPet(c) ? petParts() : [...terms.look.filter(x => !needed[x.key] || needed[x.key]()).map(x => field(x.name, select(x.options, now[x.key], e => { now[x.key] = e.target.value; show(); list(); }, { name: x.key }))), now.outfit === "tu_nhan" && field("Số áo tù", el("input", { value: now.number, maxLength: 5, oninput: e => { now.number = e.target.value; show(); } })),
      el("div", { className: "checks" }, Object.entries(terms.marks).map(([k, v]) => el("label", { className: "check" }, el("input", { type: "checkbox", name: k, checked: now.marks.includes(k), onchange: e => { now.marks = Object.keys(terms.marks).filter(m => m === k ? e.target.checked : now.marks.includes(m)); show(); } }), v)))]].filter(Boolean));
    if (at) parts.querySelector(`[name="${at}"]`)?.focus();
  };
  show(); list();
  sheet(n ? `Dáng khác của ${c.name}` : "Hình của " + c.name, close => [el("div", { className: "looks" }, view, parts), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), button(null, "main", () => {
    if (!n && (now.sex !== c.looks[0].sex || now.age !== c.looks[0].age)) delete c.voice;  // máy chủ gợi ý giọng khác hợp giới và tuổi mới
    c.looks[n] = Object.fromEntries(Object.entries(now).filter(([k, v]) => k === "when" || !n || JSON.stringify(v) !== JSON.stringify(before[k]))); worn.set(c.name, n); changed(true); close();
  }, "Dùng hình này"))]);
}
function peopleTab() {
  const list = project.cast, made = project.scenes.length > 0, reader = titled("Giọng người kể", voicePick(project.lang, project.voice, v => { project.voice = v; changed(); }, "Giọng người kể"));
  const unused = word => { let n = list.length + 1; while (list.some(x => x.name === `${word} ${n}`)) n++; return `${word} ${n}`; }, naming = () => { const name = [...document.querySelectorAll(".person")].at(-1)?.querySelector("input"); name?.focus(); name?.select(); };
  const person = (c, i) => {
    const n = Math.min(worn.get(c.name) || 0, c.looks.length - 1), called = k => c.looks[k].when || (k ? `Dáng ${k + 1}` : "Lúc đầu");
    return el("div", { className: "person painted" + (isPet(c) ? " beast" : "") }, shot(facing(c, n), 0, "doc"), el("div", { className: "stack" },
      el("div", { className: "row", style: "flex-wrap:nowrap" }, el("input", { value: c.name, "aria-label": "Tên nhân vật", maxLength: 40, onchange: e => { const name = e.target.value.trim(); if (!name || list.some(x => x !== c && x.name === name)) { e.target.value = c.name; toast("Tên nhân vật không được trống hoặc trùng nhau."); return; } if (name !== c.name) rename(c, name); } }),
        button("trash", "quiet", async () => { if (await confirmed(`Bỏ ${c.name}?`, made ? `${isPet(c) ? "Con vật" : "Người"} này sẽ mất khỏi mọi hình trong kịch bản.` : "Kịch bản sẽ không có nhân vật này.", "Bỏ nhân vật")) { allPeople(x => gone(x, c.name)); for (const s of project.scenes) if (s.says) s.says = s.says.filter(x => x.who !== c.name); list.splice(i, 1); changed(true); } }, "", { title: "Bỏ nhân vật", "aria-label": "Bỏ " + c.name })),
      el("textarea", { className: "role", value: c.role || "", rows: 2, maxLength: 120, placeholder: isPet(c) ? "Là con vật nào trong truyện" : "Là ai trong truyện", "aria-label": `${c.name} là ai trong truyện`, oninput: e => { c.role = e.target.value; changed(); } }),
      el("div", { className: "acts" }, c.looks.map((_, k) => el("button", { type: "button", className: "act", "aria-expanded": k === n, title: called(k), onclick: () => { worn.set(c.name, k); draw(); } }, el("span", {}, called(k)))),
        c.looks.length < terms.looks && button("plus", "act add", () => editLook(c, c.looks.length), "Dáng khác")),
      el("div", { className: "row" }, !isPet(c) && button("image", "photo", () => photoSheet(c, (one, mine) => editLook(c, n, one.parts, mine), p => wearing({ ...lookAt(c, n), ...p.parts })), "Tạo từ ảnh"), button(null, "act", () => editLook(c, n), "Tự chọn hình"),
        n > 0 && button(null, "act", async () => { if (await confirmed("Bỏ dáng này?", called(n), "Bỏ dáng")) { c.looks.splice(n, 1); allPeople(x => [...x.people, ...x.animals || []].forEach(p => { if (p.who === c.name && p.look >= n) p.look--; })); worn.set(c.name, n - 1); changed(true); } }, "Bỏ dáng này"))),
      !isPet(c) && (project.book.talk || allSays().some(x => x.who === c.name)) && voicePick(project.lang, c.voice, v => { c.voice = v; changed(); }, "Giọng của " + c.name));
  };
  return el("div", {}, unfinished(), el("section", { className: "stack" }, el("h2", {}, "Nhân vật"), !list.length && el("p", { className: "hint" }, "Chưa có nhân vật nào."), el("div", { className: "people" }, list.map(person),
    list.length < terms.people && button("plus", "", () => {
      const first = list.find(x => !isPet(x)), like = first ? lookAt(first, 0) : {}; list.push({ name: unused("Nhân vật"), role: "", looks: [{ ...DEMO.van_hoc.cast[0].looks[0], age: "lon", build: "vua", hair: "ngan", haircolor: like.haircolor || "den", beard: "khong", skin: like.skin || "a", outfit: like.outfit || "ao_nau" }] }); changed(true); naming();
    }, "Thêm nhân vật", { style: "min-height:120px" }), list.length < terms.people && button("plus", "", () => { list.push({ name: unused("Con vật"), role: "", looks: [{ when: "", beast: "cho", coat: "vang", grown: "lon" }] }); changed(true); naming(); }, "Thêm con vật", { style: "min-height:120px" }))), el("section", { className: "stack", style: "max-width:520px" }, reader, el("label", { className: "check" }, el("input", { type: "checkbox", checked: project.book.talk, onchange: e => { project.book.talk = e.target.checked; changed(true); } }), "Nhân vật có lời thoại"), made && el("p", { className: "hint" }, "Lựa chọn này dùng khi viết lại một chương hoặc cả kịch bản.")));
}

const alone = s => ({ ...project, scenes: [{ ...blank, shots: [{ ...s, line: 1 }] }] });
function dropShots(scene, n) {
  const kept = scene.shots.filter(s => s.line !== n), last = scene.shots.findLast(s => s.line === n);
  if (last && n < scene.lines.length && !kept.some(s => s.line === n + 1)) kept.push({ ...last, line: n + 1 });  // câu sau đang dùng tiếp hình này
  scene.shots = kept.length ? kept.sort((a, b) => a.line - b.line) : scene.shots.slice(0, 1);
}
function takes(scene, n) {
  const mine = scene.shots.filter(s => s.line === n);
  const add = () => { const last = scene.shots.findLast(s => s.line <= n) || scene.shots[0], fresh = { ...structuredClone(last), line: n }; editShot(scene, fresh, () => { scene.shots.splice(scene.shots.findLastIndex(s => s.line <= n) + 1, 0, fresh); }); };
  return el("div", { className: "takes" }, mine.map(s => el("button", { type: "button", title: "Đổi hình", "aria-label": `Đổi hình ${terms.views[s.view].toLowerCase()} của câu ${n}`, onclick: () => editShot(scene, s) }, shot(alone(s), 0, view))),
    scene.shots.length < 30 && mine.length < 3 && button("plus", "act add", add, mine.length ? "Thêm hình" : "Đang dùng hình trước, thêm hình"));
}
const PLACED = { 12: "Mép trái", 30: "Trái", 50: "Giữa", 70: "Phải", 88: "Mép phải" }, nearSpot = x => Object.keys(PLACED).reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
function editShot(scene, s, insert) {
  let now = structuredClone(s); const id = project.id, index = project.scenes.indexOf(scene), place = scene.shots.indexOf(s), screen = el("div", { className: "preview shot-of" + (view === "doc" ? " doc" : "") }), parts = el("div", { className: "stack" }), state = el("p", { className: "hint", role: "status", hidden: true }, "AI đang chọn hình, thường dưới một phút."), problem = el("p", { className: "error", role: "alert", hidden: true });
  const show = () => screen.replaceChildren(Stage.scene(alone(now), 0, view).svg), redo = () => { show(); list(); };
  const pick = (label, options, box, k, more) => field(label, select(options, box[k], e => { box[k] = e.target.value; more?.(); redo(); }));
  const fits = () => { const inside = terms.inside.includes(now.back), open = terms.outside.includes(now.back); return now.view === "vat" ? terms.objects : Object.fromEntries(Object.entries(terms.items).filter(([k]) => (k !== "trau" || now.items.some(x => x.what === k)) && (open || !terms.buildings.includes(k)) && (inside || !terms.room.includes(k)))); };
  const dropUnfit = () => {
    const ok = fits(); now.items = now.items.filter(x => x.what in ok);
    if (now.view === "vat") { now.people = []; now.animals = []; now.crowd = null; if (!now.items.length) now.items = [{ what: Object.keys(ok)[0], x: 50, z: "giua", size: "vua", text: "" }]; }
    if (now.view === "dam_dong") now.crowd ||= { kind: "viet", many: 8, mood: "thuong" }; else if (now.view !== "rong") now.crowd = null;
    if (now.view === "can" && now.people.length && now.animals?.length) now.view = "hai_nguoi";
    now.people = now.people.slice(0, room()); for (const a of now.animals || []) if (a.whom && !now.people.some(p => p.who === a.whom)) { a.with = "rieng"; a.whom = ""; }
    if (!now.animals?.length) { delete now.animals; if (["can", "hai_nguoi"].includes(now.view) && !now.people.length && humans.length) now.people = [body(humans[0].name)]; }
    if (!terms.outside.includes(now.back)) now.weather = "tanh";
  };
  const humans = project.cast.filter(c => !isPet(c)), named = project.cast.filter(isPet), beast = name => ({ ...(name ? { who: name, look: 0 } : { kind: "cho", coat: "vang", grown: "lon" }), x: now.people.length ? 70 : 50, z: "giua", pose: "dung", mood: "thuong", face: "phai", many: 1, with: "rieng", whom: "" });
  const looksOf = c => Object.fromEntries((c?.looks || []).map((x, k) => [k, x.when || (k ? `Dáng ${k + 1}` : "Lúc đầu")]));
  const petLine = a => {
    const c = a.who && project.cast.find(x => x.name === a.who), b = c ? lookAt(c, a.look) : { ...a, beast: a.kind }, title = a.who || terms.animals[a.kind], id = a.who ? "@" + a.who : a.kind;
    const which = { ...Object.fromEntries(named.filter(x => x.name === a.who || !now.animals.some(y => y.who === x.name)).map(x => ["@" + x.name, x.name])), ...terms.animals };
    const near = Object.fromEntries(Object.entries(terms.with).filter(([k]) => VH.canDo({ kind: b.beast, grown: b.grown }, k)));
    return el("div", { className: "line" }, el("div", { className: "who" }, el("b", { className: "grow" }, title), drop(now.animals, a, "Bỏ " + title)), el("div", { className: "three" },
      field("Con vật", select(which, id, e => { const v = e.target.value, kind = v[0] === "@" ? lookAt(named.find(x => x.name === v.slice(1)), 0).beast : v; for (const k of ["who", "look", "kind", "coat", "grown"]) delete a[k]; Object.assign(a, v[0] === "@" ? { who: v.slice(1), look: 0, many: 1 } : { kind, coat: terms.furs[kind][0], grown: "lon" }); if (!terms.gaits_of[kind].includes(a.pose)) a.pose = terms.gaits_of[kind][0]; a.with = "rieng"; a.whom = ""; redo(); })),
      c?.looks.length > 1 && field("Dáng", select(looksOf(c), a.look, e => { a.look = +e.target.value; redo(); })), !a.who && pick("Màu lông", coatsOf(a.kind), a, "coat"), !a.who && pick("Lớn hay non", terms.grown, a, "grown"),
      pick("Làm gì", Object.fromEntries(terms.gaits_of[b.beast].map(k => [k, terms.gaits[k]])), a, "pose"), pick("Vẻ", terms.tempers, a, "mood"), now.people.length > 0 && a.many === 1 && field("Với người", select(near, a.with, e => { a.with = e.target.value; a.whom = a.with === "rieng" ? "" : a.whom || now.people[0].who; redo(); })),
      a.whom && now.people.length > 1 && pick("Người nào", Object.fromEntries(now.people.map(p => [p.who, p.who])), a, "whom"), !a.whom && pick("Quay mặt", { trai: "Sang trái", phai: "Sang phải" }, a, "face"), !a.whom && spot(a),
      !a.who && !a.whom && field("Số con", el("input", { type: "number", min: 1, max: 9, value: a.many, onchange: e => { a.many = Math.min(9, Math.max(1, Math.round(+e.target.value) || 1)); redo(); } }))));
  };
  const room = () => ({ vat: 0, can: 1, hai_nguoi: 2 }[now.view] ?? 3), body = who => ({ who, look: 0, x: now.people.length ? 70 : 40, z: "giua", pose: "dung", mood: "thuong", face: now.people.length ? "trai" : "phai", hold: "khong" });
  const spot = box => field("Chỗ", select(PLACED, nearSpot(box.x), e => { box.x = +e.target.value; redo(); })), drop = (all, x, label) => button("trash", "quiet", () => { all.splice(all.indexOf(x), 1); dropUnfit(); redo(); }, "", { title: label, "aria-label": label });
  const list = () => {
    const ok = fits(), free = humans.filter(c => !now.people.some(p => p.who === c.name));
    parts.replaceChildren(...[el("div", { className: "three" }, pick("Cỡ hình", terms.views, now, "view", dropUnfit), pick("Nơi chốn", terms.backs, now, "back", dropUnfit), pick("Lúc", terms.lights, now, "light"), terms.outside.includes(now.back) && pick("Thời tiết", terms.weathers, now, "weather"), pick("Máy quay", terms.moves, now, "move")),
      now.people.map(p => { const c = project.cast.find(x => x.name === p.who); return el("div", { className: "line" }, el("div", { className: "who" }, el("b", { className: "grow" }, p.who), drop(now.people, p, "Bỏ " + p.who)), el("div", { className: "three" }, field("Ai", select(Object.fromEntries([p.who, ...free.map(x => x.name)].map(x => [x, x])), p.who, e => { alonePets(now, p.who); p.who = e.target.value; p.look = 0; redo(); })), c?.looks.length > 1 && field("Dáng", select(looksOf(c), p.look, e => { p.look = +e.target.value; redo(); })),
        pick("Làm gì", terms.poses, p, "pose"), pick("Nét mặt", terms.moods, p, "mood"), pick("Cầm", { khong: "Không", ...terms.objects }, p, "hold"), pick("Quay mặt", { trai: "Sang trái", phai: "Sang phải" }, p, "face"), spot(p))); }),
      (now.animals || []).map(petLine),
      now.crowd && el("div", { className: "line" }, el("div", { className: "who" }, el("b", { className: "grow" }, "Đám đông"), now.view === "rong" && button("trash", "quiet", () => { now.crowd = null; redo(); }, "", { title: "Bỏ đám đông", "aria-label": "Bỏ đám đông" })), el("div", { className: "three" }, pick("Gồm", terms.crowds, now.crowd, "kind"), pick("Nét mặt", terms.moods, now.crowd, "mood"), field("Số người", el("input", { type: "number", min: 3, max: 14, value: now.crowd.many, onchange: e => { now.crowd.many = Math.min(14, Math.max(3, Math.round(+e.target.value) || 8)); redo(); } })))),
      now.items.map(x => el("div", { className: "line" }, el("div", { className: "who" }, el("b", { className: "grow" }, ok[x.what]), drop(now.items, x, "Bỏ " + ok[x.what])), el("div", { className: "three" }, pick("Đồ vật", ok, x, "what"), now.view !== "vat" && spot(x), now.view !== "vat" && pick("Xa gần", { xa: "Xa", giua: "Giữa", gan: "Gần" }, x, "z"), pick("Cỡ", { nho: "Nhỏ", vua: "Vừa", lon: "Lớn" }, x, "size"), terms.written.includes(x.what) && field("Chữ", el("input", { value: x.text, maxLength: 14, oninput: e => { x.text = e.target.value; show(); } }))))),
      el("div", { className: "acts" }, now.people.length < room() && free.length > 0 && button("plus", "act add", () => { now.people.push(body(free[0].name)); redo(); }, "Thêm người"), now.view !== "vat" && (now.animals || []).length < 4 && button("plus", "act add", () => { (now.animals ||= []).push(beast(named.find(c => !now.animals.some(a => a.who === c.name))?.name)); dropUnfit(); redo(); }, "Thêm con vật"), now.items.length < (now.view === "vat" ? 3 : 7) && button("plus", "act add", () => { now.items.push({ what: Object.keys(ok).find(k => !now.items.some(x => x.what === k)), x: 70, z: "giua", size: "vua", text: "" }); redo(); }, "Thêm đồ vật"), now.view === "rong" && !now.crowd && button("plus", "act add", () => { now.crowd = { kind: "viet", many: 6, mood: "thuong" }; redo(); }, "Thêm đám đông"))].flat().filter(Boolean));
  };
  const wish = el("input", { maxLength: 300, placeholder: "Muốn thấy gì, không bắt buộc", "aria-label": "Muốn thấy gì trong hình" });
  const ask = calm(working("again", "AI chọn hình khác", async () => {
    problem.hidden = true; state.hidden = false;
    try { await saved(); const got = await api(`/projects/${id}/scenes/${index}/shots/${place}`, "POST", { wish: wish.value.trim() }); now = got; redo(); } catch (e) { problem.textContent = e.message; problem.hidden = false; } finally { state.hidden = true; }
  }));
  redo();
  sheet(insert ? `Thêm hình cho câu ${s.line}` : `Hình của câu ${s.line}`, close => [el("p", { className: "hint" }, scene.lines[s.line - 1]), el("div", { className: "looks" }, screen, el("div", { className: "stack" }, !insert && [wish, el("div", {}, ask), state, problem], parts)), el("div", { className: "row end" },
    !insert && scene.shots.length > 1 && button(null, "quiet danger", () => { scene.shots.splice(scene.shots.indexOf(s), 1); changed(true); close(); }, "Bỏ hình"), el("span", { className: "grow" }), button(null, "quiet", close, "Đóng"), button(null, "main", () => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, now); insert?.(); changed(true); close(); }, "Dùng hình này"))]);
}
function rewriteChapter(n) {
  const c = project.book.chapters[n - 1], plot = el("textarea", { value: c.plot, rows: 7, maxLength: 1500 });
  sheet(`Viết lại chương ${n}`, close => [field("Chương này kể việc gì", plot), el("p", { className: "hint" }, "Lời và hình của chương này được thay mới. Các chương khác giữ nguyên."), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("again", "Viết lại chương", async () => {
    if (plot.value.trim().length < 10) { plot.focus(); throw new Error("Hãy ghi chương này kể việc gì."); }
    const here = at; await started("chapters/" + n, { plot: plot.value.trim() }, close); at = here;
  }))]);
}
function shotsPanel() {
  const scene = project.scenes[at], n = scene.chapter, b = project.book, c = b.chapters[n - 1], others = b.checks.filter(x => x.chapter && x.chapter !== n);
  return el("aside", { className: "side", "aria-label": "Sửa cảnh" }, unfinished(),
    el("section", {}, el("h2", {}, `Cảnh ${at + 1}`), el("div", { className: "row" }, el("span", { className: "hint grow" }, `Chương ${n}: ${c.name}`), button("again", "", () => rewriteChapter(n), "Viết lại chương")), project.music && tunePick(scene)),
    el("section", {}, el("h3", {}, "Lời kể và hình"), el("div", { className: "lines" }, scene.lines.map((_, i) => lineBox(scene, i)))),
    truths(b.checks.filter(x => !x.chapter || x.chapter === n), "Cần kiểm tra"), others.length > 0 && el("details", {}, el("summary", {}, `Cần kiểm tra ở chương khác (${others.filter(x => !x.done).length})`), el("div", {}, others.map(x => el("label", { className: "check" }, el("input", { type: "checkbox", checked: x.done, onchange: e => { x.done = e.target.checked; changed(); } }), el("span", {}, `Chương ${x.chapter}: ${x.text}`))))), moodBox(), reviewBox());
}

/* ---------- ảnh bìa, series, phụ đề ---------- */
function coverBox() {
  if (project.platform !== "youtube") return null;
  const busy = project.job?.state === "running", list = project.covers, make = texts => started("covers", { texts }, () => {});
  const say = el("p", { className: "hint" }, "Ảnh đang chọn được gắn vào video khi đăng YouTube. Kênh phải xác minh số điện thoại ở ", el("a", { href: "https://www.youtube.com/verify", target: "_blank", rel: "noopener" }, "youtube.com/verify"), ".");
  if (!list.length) return el("section", { className: "stack" }, el("h2", {}, "Ảnh bìa"), say, el("div", {}, button("image", "", guard(() => make([])), "Làm 3 mẫu ảnh bìa", { disabled: busy || !project.scenes.length })));
  const words = list.map((c, i) => el("input", { value: c.text, maxLength: 40, "aria-label": `Chữ trên mẫu ${i + 1}`, oninput: () => redo.disabled = busy || words.every((w, k) => w.value.trim() === list[k].text) }));
  const redo = button("image", "", guard(() => make(words.map((w, i) => w.value.trim() || list[i].text))), "Vẽ lại với chữ mới", { disabled: true }), name = "bia" + groups++;
  return el("section", { className: "stack" }, el("h2", {}, "Ảnh bìa"), say, el("div", { className: "covers" }, list.map((c, i) => el("div", { className: "stack" }, el("label", { className: "cover" }, el("input", { type: "radio", name, checked: i === project.chosen, disabled: busy, "aria-label": `Chọn mẫu ${i + 1}: ${c.text}`, onchange: guard(async () => { await saved(); await api(`/projects/${project.id}/cover`, "PUT", { chosen: i }); project.chosen = i; }) }),
    el("img", { src: `/api/projects/${project.id}/files/bia-${i + 1}.jpg?v=${project.covered}`, alt: "", loading: "lazy" })), el("div", { className: "copy" }, field("Chữ trên ảnh", words[i]), button("save", "quiet", () => el("a", { href: `/api/projects/${project.id}/files/bia-${i + 1}.jpg?tai=true` }).click(), "", { title: "Tải ảnh", "aria-label": `Tải mẫu ${i + 1}` }))))),
    el("div", { className: "row" }, redo, button("again", "quiet", guard(async () => { if (await confirmed("Làm 3 mẫu khác?", "Ba mẫu hiện tại sẽ được thay bằng mẫu mới.", "Làm mẫu khác")) await make([]); }), "3 mẫu khác", { disabled: busy })));
}
function seriesFields() {
  return el("div", { className: "series" }, field("Series, để trống nếu là video lẻ", el("input", { value: project.series, maxLength: 60, placeholder: "Vietnamese Ghosts", oninput: e => { project.series = e.target.value; changed(); } })),
    field("Tập", el("input", { type: "number", min: 1, max: 9999, value: project.episode || "", oninput: e => { project.episode = Math.min(9999, Math.max(0, Math.round(+e.target.value) || 0)); changed(); } })));
}
function subsBox() {
  if (project.platform === "tiktok" || !Object.keys(project.videos).length) return null;
  const file = lang => `/api/projects/${project.id}/files/phu-de${lang ? "." + lang : ""}.srt?tai=true`, rest = Object.fromEntries(Object.entries(SUBS).filter(([k]) => k !== project.lang && !project.subs.includes(k))), wanted = channelOf(project.channel)?.plan?.subs || [];
  const pick = checks("Dịch thêm sang", rest, wanted);
  return el("section", { className: "stack" }, el("h2", {}, "Phụ đề nhiều thứ tiếng"), el("p", { className: "hint" }, "Người xem YouTube bật được phụ đề tiếng của họ. Các bản đã dịch được gửi kèm khi đăng."),
    el("div", { className: "row" }, ["", ...project.subs].map(k => button("save", "", () => el("a", { href: file(k) }).click(), SUBS[k || project.lang], { title: "Tải phụ đề " + SUBS[k || project.lang].toLowerCase() }))),
    Object.keys(rest).length > 0 && [pick.node, el("div", {}, button("again", "", guard(() => { const langs = pick.value(); if (!langs.length) throw new Error("Hãy chọn ít nhất một thứ tiếng."); return started("subs", { langs }, () => {}); }), "Dịch phụ đề", { disabled: project.job?.state === "running" }))]);
}

/* ---------- chấm kịch bản ---------- */
function openReview(got) {
  sheet("Giữ người xem ở lại", close => {
    const use = x => { const lines = project.scenes[x.scene]?.lines; if (lines?.[x.line] !== x.old) throw new Error("Câu này đã được sửa, không thay được nữa."); lines[x.line] = x.text; changed(true); };
    return [el("p", {}, el("b", { className: "score" }, `${got.score}/10`), " cho 30 giây đầu. ", got.verdict),
      got.lines.length > 0 && el("div", { className: "advice" }, el("h3", {}, "Câu nên viết lại"), got.lines.map(x => { const b = button("check", "", guard(() => { use(x); b.disabled = true; b.lastChild.data = "Đã dùng"; }), "Dùng câu mới"); return el("article", {}, el("span", { className: "hint" }, `Cảnh ${x.scene + 1}, câu ${x.line + 1}`), el("p", { className: "old" }, x.old), el("p", {}, x.text), el("p", { className: "hint" }, x.why), el("div", {}, b)); })),
      got.slow.length > 0 && el("div", { className: "advice" }, el("h3", {}, "Cảnh nên cắt hoặc rút ngắn"), got.slow.map(x => el("article", {}, el("p", {}, x.why), el("div", {}, button("play", "", () => { close(); tab = "script"; choose(x.scene); }, `Tới cảnh ${x.scene + 1}`))))),
      el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"))];
  });
}
const reviewBox = () => el("section", {}, el("h3", {}, "Giữ người xem"), el("p", { className: "hint" }, "AI chấm 30 giây đầu, gợi ý câu viết lại và chỉ cảnh lê thê trong cả video."), el("div", {}, calm(working("check", "Chấm kịch bản", async () => { const id = project.id; toast("AI đang đọc kịch bản, mất khoảng nửa phút."); await saved(); const got = await api(`/projects/${id}/review`, "POST"); if (project?.id === id) { toast(""); openReview(got); } }))));

/* ---------- soát trước khi đăng ---------- */
const LEVELS = { 3: "Nghiêm trọng", 2: "Nên xem lại", 1: "Nhỏ" }, CHECKS = { loi: "Lời đọc", tieng: "Tiếng", hinh: "Hình", phu_de: "Phụ đề", noi_dung: "Nội dung" }, TOPICS = { bao_luc: "Bạo lực", tu_hai: "Tự hại", nguy_hiem: "Hành động nguy hiểm", tinh_duc: "Tình dục", thu_ghet: "Thù ghét", sai_su_that: "Gây hiểu lầm", tre_em: "Trẻ em" };
let checked, checkPoll;
function checkNote() {
  const mine = checked?.id === project.id && checked, bad = mine && mine.last && !mine.last.old ? mine.last.items.filter(x => x.level === 3 && !x.fine).length : 0;
  return bad ? el("p", { className: "warn" }, `Kết quả soát còn ${bad} chỗ nghiêm trọng chưa xử lý. Bạn vẫn đăng được.`) : mine && mine.job?.state === "running" && el("p", { className: "hint" }, "Video đang được soát, chưa có kết quả.");
}
function checkItem(x, old, mark) {
  const jump = () => { const v = document.querySelector(`.film.${x.format} video`) || document.querySelector(".film video"), go = () => { v.currentTime = Math.max(0, x.at - 1); v.play().catch(() => {}); }; v.scrollIntoView({ block: "center" }); if (v.readyState) go(); else { v.addEventListener("loadedmetadata", go, { once: true }); v.load(); } };
  return el("article", { className: "found l" + x.level }, el("div", { className: "row" }, el("b", {}, LEVELS[x.level]), el("span", { className: "hint" }, [CHECKS[x.kind], TOPICS[x.topic], x.where === "tieu_de" ? "tiêu đề" : x.where === "anh_bia" ? "ảnh bìa" : "", Object.keys(project.videos).length > 1 && x.format ? FORMATS[x.format] : ""].filter(Boolean).join(", "))),
    el("p", {}, x.text), x.say && el("p", { className: "hint" }, `Câu trong kịch bản: “${x.say}”`), x.heard && el("p", { className: "hint" }, `Nghe được: “${x.heard}”`), x.better && el("p", { className: "better" }, "Nên đổi thành: ", x.better),
    el("div", { className: "row" }, x.at != null && !old && button("play", "", jump, clock(Math.floor(x.at)), { "aria-label": "Xem ở " + clock(Math.floor(x.at)) }), x.scene != null && button(null, "", () => { tab = "script"; choose(x.scene); }, `Tới cảnh ${x.scene + 1}`),
      !old && button(x.fine ? null : "check", "quiet", guard(() => mark(x)), x.fine ? "Bỏ dấu ổn" : "Chỗ này ổn")));
}
function checkBox() {
  if (!Object.keys(project.videos).length) return null;
  const id = project.id, box = el("section", { className: "stack checkup" }), path = `/projects/${id}/check`;
  const take = got => { checked = { ...got, id }; paint(); clearTimeout(checkPoll); if (got.job?.state === "running") checkPoll = setTimeout(load, 2000); };
  const load = async () => { if (!box.isConnected) return; try { const got = await api(path); if (box.isConnected) take(got); } catch (e) { toast(e.message); } };
  const mark = async x => take(await api(`${path}/${x.id}`, "PUT", { fine: !x.fine }));
  const paint = () => {
    const { last, job, auto } = checked, busy = job?.state === "running", open = last ? last.items.filter(x => !x.fine) : [], fine = last ? last.items.filter(x => x.fine) : [], list = items => items.map(x => checkItem(x, last.old, mark)), shut = box.querySelectorAll("details"), was = [...shut].filter(d => d.open).map(d => d.dataset.name);
    const more = (name, title, items) => items.length > 0 && el("details", { "data-name": name, open: was.includes(name) }, el("summary", {}, title), el("div", { className: "founds" }, list(items)));
    box.replaceChildren(...[el("div", { className: "row" }, el("h2", { className: "grow" }, "Soát trước khi đăng"), !busy && button("check", "", guard(async () => take(await api(path, "POST"))), last ? "Soát lại" : "Soát video")),
      busy && el("div", { className: "stack tight" }, el("div", { className: "row" }, el("span", { className: "grow", role: "status" }, job.message), el("span", { className: "percent" }, Math.round(job.progress * 100) + "%")), el("div", { className: "meter" }, (() => { const i = el("i"); i.style.width = job.progress * 100 + "%"; return i; })())),
      job?.state === "failed" && el("p", { className: "error" }, job.message),
      last ? [last.old && el("p", { className: "warn" }, "Kết quả này là của bản video trước, chưa phải bản đang có."), ...last.notes.map(n => el("p", { className: "warn" }, n)),
        el("p", {}, el("span", { className: "state " + (open.length ? "run" : "done") }), el("b", {}, open.length ? `${open.length} chỗ cần xem` : last.notes.length ? "Phần đã soát đều đạt" : "Đạt"), el("span", { className: "hint" }, `, soát ${moment(last.at * 1000)}`)),
        el("div", { className: "founds" }, list(open.slice(0, 6))), more("more", `Xem thêm ${open.length - 6} chỗ`, open.slice(6)), more("fine", `Đã đánh dấu ổn (${fine.length})`, fine)]
        : !busy && el("p", { className: "hint" }, `Tool nghe lại lời đọc so với kịch bản, xem hình, tiếng, phụ đề${project.platform === "tiktok" ? "" : " và nội dung theo luật của YouTube"}.`),
      el("label", { className: "check" }, el("input", { type: "checkbox", checked: auto, onchange: guard(async e => { await api("/check", "PUT", { auto: e.target.checked }); checked.auto = e.target.checked; }) }), "Tự soát sau mỗi lần làm video")].flat(3).filter(Boolean));
  };
  if (checked?.id === id) paint(); else box.append(el("h2", {}, "Soát trước khi đăng"));
  setTimeout(load);
  return box;
}

/* ---------- video và đăng ---------- */
/* Ô chọn kênh, chế độ và đối tượng. value() trả về null khi không đăng. */
function postOptions(none, meant) {
  const list = Object.fromEntries(tube.channels.map(c => [c.id, none ? "Đăng lên " + c.title : c.title])), privacy = select({ ...PRIVACY, hen: "Hẹn giờ công khai" }, localStorage.privacy || "private", () => show()), when = whenBox("Công khai lúc", at19("America/New_York") / 1000, t => t ? `Tức ${moment(t, "America/New_York")} ở New York, ${moment(t, "America/Los_Angeles")} ở Los Angeles. YouTube tự công khai, không cần mở tool.` : ""), kids = el("input", { type: "checkbox" });
  const channel = select({ ...(none ? { "": none } : {}), ...list }, none ? "" : list[meant] ? meant : list[localStorage.channel] ? localStorage.channel : tube.channels[0]?.id, () => show());
  const wrong = el("p", { className: "warn" });
  const more = [field("Ai xem được", privacy), when.node, el("label", { className: "check" }, kids, "Video dành cho trẻ em")], show = () => { more.forEach(m => m.hidden = !channel.value); when.node.hidden = !channel.value || privacy.value !== "hen"; wrong.hidden = !channel.value || !list[meant] || channel.value === meant; if (list[meant]) wrong.textContent = `Video này làm cho kênh ${channelOf(meant).title}, không phải kênh đang chọn.`; };
  show();
  return { nodes: [field(none ? "Làm xong thì" : "Kênh", channel), wrong, ...more], value: () => { if (!channel.value) return null; localStorage.channel = channel.value; localStorage.privacy = privacy.value; const later = privacy.value === "hen", at = later ? when.value() : 0; if (later && at * 1000 < Date.now() + 6e5) throw new Error("Giờ hẹn phải sau lúc này ít nhất 10 phút."); return { channel: channel.value, privacy: later ? "public" : privacy.value, kids: kids.checked, at }; } };
}
const longNote = s => s > 900 && el("p", { className: "warn" }, "Video dài hơn 15 phút: kênh phải xác minh số điện thoại ở youtube.com/verify thì YouTube mới nhận.");
const started = async (path, body, close) => { await saved(); project = await api(`/projects/${project.id}/${path}`, "POST", body); close(); draw(); watch(); };
const calm = b => { b.className = ""; return b; };
const working = (name, text, act) => { const b = button(name, "main", guard(async () => { b.disabled = true; try { await act(); } finally { b.disabled = false; } }), text); return b; };
function askPost(f, v) {
  sheet("Đăng lên YouTube", close => { const options = postOptions(null, project.channel); return [el("div", {}, el("b", {}, project.title), el("p", { className: "hint" }, "Tiêu đề, mô tả và thẻ lấy từ mục Nội dung để đăng YouTube.")),
    project.posts.some(p => p.format === f) && el("p", { className: "warn" }, "Khổ này đã đăng rồi. Đăng tiếp sẽ tạo thêm một video mới trên kênh."), v.stale && el("p", { className: "warn" }, "Video này chưa có các thay đổi mới nhất."), longNote(v.seconds), checkNote(), openChecks(),
    options.nodes, el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("send", "Đăng", () => started("youtube", { format: f, ...options.value() }, close)))]; });
}
function askMake() {
  sheet("Làm video", close => {
    const after = tube.channels.length && project.platform !== "tiktok" ? postOptions("Chỉ lưu trên máy", project.channel) : null, note = el("p", { className: "hint" }), cost = () => note.textContent = `Video dài ${about(minutes())}. Máy này cần ${about(minutes() * (book() ? 1.3 + 6.5 * project.formats.length : .9 + 1.35 * project.formats.length))} để làm, lâu hơn nếu máy đang bận.`;
    const shapes = el("div", { className: "shapes" }, Object.entries(FORMATS).map(([f, name]) => el("label", { className: f }, el("input", { type: "checkbox", checked: project.formats.includes(f), onchange: e => {
      const next = Object.keys(FORMATS).filter(x => x === f ? e.target.checked : project.formats.includes(x));
      if (!next.length) { e.target.checked = true; toast("Cần chọn ít nhất một khổ video."); return; }
      project.formats = next; cost(); clearTimeout(timer); timer = setTimeout(flush, 300);
    } }), el("i"), name)));
    cost();
    return [shapes, note, after ? [after.nodes, longNote(minutes() * 60), openChecks()] : project.platform === "tiktok" ? el("p", { className: "hint" }, "Làm xong, bấm Xuất cho TikTok để đưa vào hàng chờ.") : el("p", { className: "hint" }, "Muốn làm xong tự đăng? ", el("a", { href: "#", onclick: e => { e.preventDefault(); close(); openTube(); } }, "Nối kênh YouTube"), "."),
      el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("film", "Bắt đầu làm", () => started("render", { formats: project.formats, post: after?.value() || null }, () => { close(); tab = "video"; })))];
  });
}
function films() {
  const list = Object.entries(project.videos), tik = project.platform === "tiktok";
  if (!list.length) return el("div", { className: "empty stack", style: "justify-items:center" }, el("p", {}, "Chưa có video. Xem lại kịch bản rồi bấm Làm video."), button("film", "main", askMake, "Làm video"));
  return el("div", { className: "films" }, list.map(([f, v]) => { const file = `/api/projects/${project.id}/files/`; return el("div", { className: "film " + f }, el("video", { controls: true, preload: "metadata", src: `${file}${f}.mp4?v=${v.made}` }),
    v.stale && el("p", { className: "warn" }, "Video này chưa có các thay đổi mới nhất. Bấm Làm video để cập nhật."), project.platform === "shorts" && v.seconds > 180 && el("p", { className: "warn" }, "Dài hơn 3 phút nên không đăng được dưới dạng Shorts."),
    el("div", { className: "row" }, tik ? button("send", "main", () => toTikTok(project.title, { project: project.id, format: f }, project.channel, null), "Xuất cho TikTok") : tube.channels.length ? button("send", "main", () => askPost(f, v), "Đăng YouTube") : button("tube", "main", openTube, "Nối kênh YouTube"),
      button("save", "", () => el("a", { href: `${file}${f}.mp4?tai=true` }).click(), "Tải video"), button("save", "quiet", () => el("a", { href: `${file}phu-de.srt?tai=true` }).click(), "Tải phụ đề")),
    project.posts.filter(p => p.format === f).map(p => el("div", {}, el("p", { className: "hint" }, postedLine(p), seeTube(p)), (p.notes?.length > 0 || p.cid && !p.notes && project.job?.state !== "running") && el("div", { className: "stack" }, (p.notes || ["Tool dừng giữa chừng nên ảnh bìa, phụ đề hoặc danh sách phát có thể chưa gửi."]).map(n => el("p", { className: "warn" }, n)), el("div", {}, button("again", "", guard(() => started("youtube/" + p.url.split("/").pop(), {}, () => {})), "Gửi lại", { disabled: project.job?.state === "running" })))))); }));
}
function videoTab() {
  const copy = (label, input) => el("div", { className: "copy" }, field(label, input), button("copy", "quiet", guard(async () => { await navigator.clipboard.writeText(input.value); toast("Đã chép."); }), "Chép"));
  const say = el("textarea", { rows: 5, value: project.say.map(x => `${x.word} = ${x.spoken}`).join("\n"), oninput: () => { project.say = say.value.split("\n").map(l => l.split("=")).filter(p => p.length > 1).map(([w, ...s]) => ({ word: w.trim(), spoken: s.join("=").trim() })); changed(); } });
  const other = story() ? "so_do" : "nguoi_que", youtube = project.platform !== "tiktok";
  return el("div", {}, unfinished(), films(), openChecks(), checkBox(), shortsBox(), coverBox(),
    el("section", { className: "stack" }, el("h2", {}, youtube ? "Nội dung để đăng YouTube" : "Nội dung để đăng TikTok"), el("div", { className: "publish" }, el("div", { className: "stack" }, copy("Tiêu đề", el("input", { value: project.title, oninput: e => { project.title = e.target.value; document.querySelector(".title input").value = project.title; changed(); } })),
      youtube && seriesFields(), youtube && copy("Thẻ YouTube, cách nhau bằng dấu phẩy", el("textarea", { rows: 3, value: project.tags.join(", "), oninput: e => { project.tags = e.target.value.split(",").map(x => x.trim()).filter(Boolean); changed(); } })), (youtube ? tube.channels : tiktok.accounts).length > 0 && field(youtube ? "Kênh YouTube" : "Tài khoản TikTok", select(youtube ? { "": "Chưa chọn kênh", ...Object.fromEntries(tube.channels.map(c => [c.id, c.title])) } : accountList("Chưa chọn tài khoản"), (youtube ? channelOf : accountOf)(project.channel) ? project.channel : "", e => { project.channel = e.target.value; const series = youtube && channelOf(project.channel)?.plan?.series || ""; if (series !== project.series) { project.series = series; project.episode = 0; } changed(true); })), field("Đăng ở", select(book() ? { youtube: PLATFORMS.youtube, tiktok: PLATFORMS.tiktok } : PLATFORMS, project.platform, e => { if ((project.platform === "tiktok") !== (e.target.value === "tiktok")) project.channel = ""; project.platform = e.target.value; changed(true); }))),
      el("div", { className: "stack" }, youtube && copy("Mô tả YouTube", el("textarea", { rows: 6, value: project.description, oninput: e => { project.description = e.target.value; changed(); } })), youtube && book() && copy("Thêm vào cuối mô tả khi đăng", el("textarea", { className: "tail", rows: 8, readOnly: true, value: project.tail })), !youtube && copy("Mô tả TikTok kèm hashtag", el("textarea", { rows: 4, value: project.caption, oninput: e => { project.caption = e.target.value; changed(); } }))))),
    subsBox(),
    !book() && el("section", { className: "stack" }, el("div", { className: "row" }, el("div", { className: "grow" }, el("h2", {}, project.lang === "vi" ? "Bản tiếng Anh" : "Bản tiếng Việt"), el("p", { className: "hint" }, "Dịch lời đọc, chữ trên hình, tiêu đề và mô tả thành một video mới. Video này giữ nguyên.")),
      button("again", "", guard(async e => { e.currentTarget.disabled = true; await saved(); location.hash = (await api(`/projects/${project.id}/translate`, "POST")).id; }), project.lang === "vi" ? "Dịch sang tiếng Anh" : "Dịch sang tiếng Việt"))),
    el("section", { className: "stack" }, el("details", {}, el("summary", {}, "Sửa cách đọc từ khó"), field(`Mỗi dòng một từ, ví dụ: ${project.lang === "vi" ? "Ceph = Xép" : "Thao = Tow"}`, say)), project.content && el("details", {}, el("summary", {}, "Nội dung gốc"), el("p", { className: "source" }, project.content)),
      !book() && el("details", {}, el("summary", {}, "Viết lại hoặc đổi kiểu"), el("div", { className: "row" }, button("again", "", guard(rewrite), "Viết lại kịch bản"),
        button("film", "", guard(async () => { await saved(); const { channel, content, lang, length, theme, voice, platform, formats, tone, host } = project; location.hash = (await api("/projects", "POST", { channel, style: other, content, lang, length, theme, voice, platform, formats, tone: other === "nguoi_que" ? "ke_chuyen" : tone, host })).id; }), "Làm thêm bản " + STYLES[other].toLowerCase(), { title: "Tạo video mới từ cùng nội dung, video này giữ nguyên" })))));
}
async function rewrite() {
  if (project.scenes.length && !await confirmed("Viết lại kịch bản?", "Toàn bộ kịch bản hiện tại sẽ được thay bằng bản mới." + (story() ? " Hình và giọng của nhân vật giữ nguyên." : ""), "Viết lại")) return;
  await toScript();
}

/* ---------- tự cắt Shorts ---------- */
/* Tự vẽ lại một mình khi đang chạy, không đụng tới ô đang gõ ở chỗ khác. */
function shortsBox() {
  const s = project.shorts, id = project.id, job = s.job, busy = job?.state === "running";
  if (!s.can && !s.cut) return null;
  const box = el("section", { className: "stack" }), again = got => { if (project?.id !== id) return; project.shorts = got; if (box.isConnected) box.replaceWith(shortsBox()); };
  const go = text => button("scissors", "", guard(async e => { const b = e.currentTarget; b.disabled = true; try { await saved(); again(await api(`/projects/${id}/shorts`, "POST")); } finally { b.disabled = false; } }), text, { disabled: running() });
  const see = el("a", { href: "#cat/" + s.cut }, "Xem các đoạn");
  box.append(...[el("h2", {}, "Cắt Shorts tự động"), el("p", { className: "hint" }, "AI chọn 3-5 đoạn 20-55 giây gây tò mò, không lộ kết, rồi vẽ lại theo khổ dọc. Các đoạn nằm trong mục Cắt Shorts, bạn xem rồi tự đăng."),
    busy && el("div", { className: "stack", role: "status" }, el("div", { className: "row" }, el("b", { className: "grow" }, job.message), job.progress > 0 && el("span", { className: "percent" }, Math.round(job.progress * 100) + "%")), el("div", { className: "meter" + (job.progress ? "" : " idle") }, el("i", { style: job.progress ? `width:${job.progress * 100}%` : "" }))),
    !busy && job?.state === "failed" && el("p", { className: "error", role: "alert" }, job.message),
    s.old > 0 && el("p", { className: "warn" }, `${s.old} đoạn đã cắt là của bản trước, khi kịch bản chưa đổi.`),
    s.clips + s.old > 0 && el("p", {}, s.clips > 0 && `Đã cắt ${s.clips} đoạn từ video này. `, see),
    !busy && s.can && (s.left > 0 || !s.clips) && el("div", {}, go(s.left > 0 ? `Cắt tiếp ${s.left} đoạn` : s.old > 0 ? "Cắt lại từ bản mới" : "Cắt Shorts tự động")),
    el("label", { className: "check" }, el("input", { type: "checkbox", checked: s.on, onchange: guard(async e => { const on = e.target.checked; try { await api("/auto-cut", "PUT", { on }); s.on = on; toast(on ? "Từ giờ video nào dài hơn 3 phút làm xong sẽ tự cắt." : "Đã tắt tự cắt."); } catch (x) { e.target.checked = !on; throw x; } }) }), "Tự cắt mỗi khi làm xong video dài hơn 3 phút")].filter(Boolean));
  const follow = async () => { if (!box.isConnected) return; try { again(await api(`/projects/${id}/shorts`)); } catch (e) { toast(e.message); setTimeout(follow, 3000); } };
  if (busy) setTimeout(follow, 1500);
  return box;
}

/* ---------- cắt Shorts ---------- */
const FRAMES = { nen_mo: "Đủ hình, nền mờ", day: "Kín khung, cắt hai bên" };
const ASK = "2:10 - 2:55\n5:00 - 5:40 Tiêu đề của đoạn\n\nHoặc tả bằng lời: cắt đoạn Linh ngất xỉu, chọn 3 đoạn hồi hộp nhất";
const stamp = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const frameChoice = now => { const box = titled("Khung dọc", segment("Khung dọc", FRAMES, now.frame, v => now.frame = localStorage.frame = v)); return box; };
const REDRAWN = "Video làm bằng tool này được vẽ lại theo khổ dọc, nên không phải chọn khung.";
let cut;
async function cutsPage() {
  document.title = "Cắt Shorts - Xưởng video";
  const [items, films] = await Promise.all([api("/cuts"), api("/projects")]);
  const mine = films.filter(p => p.videos.includes("ngang")), now = { frame: localStorage.frame || "nen_mo" };
  const url = el("input", { type: "url", inputMode: "url", placeholder: "https://www.youtube.com/watch?v=...", maxLength: 2000, oninput: () => { if (url.value) from.value = ""; show(); } });
  const from = select({ "": "Không, dùng đường dẫn ở trên", ...Object.fromEntries(mine.map(p => [p.id, `${p.title} (${clock(p.seconds)})`])) }, "", () => { if (from.value) url.value = ""; show(); });
  const request = el("textarea", { rows: 6, maxLength: 4000, placeholder: ASK }), frame = frameChoice(now), note = el("p", { className: "hint" }, REDRAWN);
  const show = () => { frame.hidden = !!from.value; note.hidden = !from.value; };
  const go = button("scissors", "main", guard(async () => {
    if (!url.value.trim() && !from.value) { url.focus(); throw new Error("Hãy dán đường dẫn video."); }
    if (!request.value.trim()) { request.focus(); throw new Error("Hãy ghi phần cần cắt."); }
    go.disabled = true;
    try { location.hash = "cat/" + (await api("/cuts", "POST", { url: url.value.trim(), project: from.value, request: request.value, frame: now.frame })).id; } finally { go.disabled = false; }
  }), "Cắt");
  show();
  app.className = ""; app.replaceChildren(topBar("cat"), el("main", { className: "home narrow" }, el("h1", {}, "Cắt Shorts từ video dài"),
    el("div", { className: "card stack" }, field("Đường dẫn video", url), mine.length > 0 && field("Hoặc lấy video đã làm", from), field("Cắt phần nào", request), frame, note,
      el("div", { className: "row" }, el("p", { className: "hint grow" }, "Chỉ dùng video của bạn hoặc video bạn được phép dùng lại."), go)),
    items.length > 0 && el("section", { className: "library" }, el("h2", {}, "Đã cắt"), el("ul", { className: "rows" }, items.map(c => el("li", {}, el("a", { href: "#cat/" + c.id }, el("b", {}, c.title),
      el("span", { className: "hint" }, el("i", { className: "state " + (c.running ? "run" : c.clips ? "done" : "") }), c.running ? "Đang xử lý" : c.clips ? `${c.clips} đoạn` : "Chưa có đoạn nào", c.seconds ? `, video dài ${clock(c.seconds)}` : "")),
      button("trash", "quiet", guard(async () => { if (await confirmed("Xoá video này?", `Video đã tải về và ${c.clips} đoạn đã cắt sẽ mất hẳn.`, "Xoá")) { await api("/cuts/" + c.id, "DELETE"); cutsPage(); } }), "", { disabled: c.running, title: "Xoá", "aria-label": "Xoá " + c.title })))))));
}
function drawCut() {
  const busy = cut.job?.state === "running", path = `/api/cuts/${cut.id}/files/`, now = { frame: localStorage.frame || "nen_mo" };
  document.title = `${cut.title} - Xưởng video`;
  const typed = document.getElementById("request")?.value || "", old = document.querySelector(".source-video"), y = scrollY;
  const player = cut.seconds ? (old || el("video", { className: "source-video", controls: true, preload: "metadata", src: path + "nguon.mp4" })) : null;
  const request = el("textarea", { id: "request", rows: 6, maxLength: 4000, placeholder: ASK, value: typed });
  let first = null;
  const mark = end => () => { // ghi thời điểm đang xem vào ô yêu cầu
    const t = stamp(player.currentTime), text = request.value.replace(/\s+$/, "");
    if (!end) { first = player.currentTime; request.value = (text ? text + "\n" : "") + t + " - "; }
    else if (/\d:\d{2} -$/.test(text)) request.value = text + " " + t;
    else toast("Hãy bấm Bắt đầu từ đây trước.");
  };
  const state = busy ? el("div", { className: "card stack", role: "status" }, el("div", { className: "row" }, el("b", { className: "grow" }, cut.job.message), cut.job.progress > 0 && el("span", { className: "percent" }, Math.round(cut.job.progress * 100) + "%")),
    el("div", { className: "meter" + (cut.job.progress ? "" : " idle") }, el("i", { style: cut.job.progress ? `width:${cut.job.progress * 100}%` : "" }))) : cut.job?.state === "failed" && el("p", { className: "error", role: "alert" }, cut.job.message);
  const again = (cut.seconds || !busy) && el("div", { className: "stack" }, field("Cắt thêm phần khác", request), !cut.project && frameChoice(now),
    el("div", { className: "row end" }, button("scissors", "main", guard(async () => { if (!request.value.trim()) { request.focus(); throw new Error("Hãy ghi phần cần cắt."); } cut = await api(`/cuts/${cut.id}/clips`, "POST", { request: request.value, frame: now.frame }); request.value = ""; drawCut(); watchCut(); }), "Cắt", { disabled: busy })));
  const clips = [...cut.clips].reverse().map(c => el("article", { className: "clip" }, document.getElementById("v" + c.id) || el("video", { id: "v" + c.id, controls: true, preload: "metadata", playsInline: true, src: `${path}${c.id}.mp4` }), el("div", { className: "stack" },
    el("textarea", { value: c.title, rows: 2, maxLength: 100, "aria-label": "Tiêu đề", onchange: guard(async e => { const got = await api(`/cuts/${cut.id}/clips/${c.id}`, "PUT", { title: e.target.value }); c.title = e.target.value = got.clips.find(x => x.id === c.id).title; toast("Đã lưu tiêu đề."); }) }),
    el("p", { className: "hint" }, `${stamp(c.start)} - ${stamp(c.end)}, dài ${Math.round(c.end - c.start)} giây`), c.why && el("p", { className: "hint" }, c.why), c.mark && cut.mark && c.mark !== cut.mark && el("p", { className: "warn" }, "Đoạn này cắt từ bản trước của video."), c.end - c.start > 180 && el("p", { className: "warn" }, "Dài hơn 3 phút nên YouTube không nhận là Shorts."),
    el("div", { className: "row" }, tube.channels.length ? button("send", "main", () => postClip(c), "Đăng YouTube", { disabled: busy }) : button("tube", "main", openTube, "Nối kênh YouTube"), button("send", "", () => toTikTok(c.title, { cut: cut.id, clip: c.id }, "", async () => { cut = await api("/cuts/" + cut.id); drawCut(); watchCut(); }), "Xuất cho TikTok")),
    el("div", { className: "row" }, button("save", "quiet", () => el("a", { href: `${path}${c.id}.mp4?tai=true` }).click(), "Tải"), el("span", { className: "grow" }),
      button("trash", "quiet", guard(async () => { if (await confirmed("Xoá đoạn này?", c.title, "Xoá")) { cut = await api(`/cuts/${cut.id}/clips/${c.id}`, "DELETE"); drawCut(); } }), "", { disabled: busy, title: "Xoá đoạn", "aria-label": "Xoá " + c.title })),
    cut.tiktok.includes(c.id) && el("p", { className: "hint" }, "Đã đưa sang ", el("a", { href: "#tiktok" }, "mục TikTok"), "."),
    c.posts.map(p => el("p", { className: "hint" }, postedLine(p), seeTube(p))))));
  app.className = ""; app.replaceChildren(topBar("cat"), el("main", { className: "home" }, el("a", { href: "#cat", className: "crumb" }, icon("back"), "Cắt Shorts"), el("h1", {}, cut.title),
    el("div", { className: player ? "bench" : "narrow stack" }, player && el("div", { className: "stack" }, player, el("div", { className: "row" }, button(null, "", mark(false), "Bắt đầu từ đây"), button(null, "", mark(true), "Kết thúc ở đây"), el("span", { className: "hint" }, "Lấy thời điểm đang xem"))), el("div", { className: "stack" }, state, again)),
    clips.length > 0 && el("section", { className: "library" }, el("h2", {}, "Các đoạn đã cắt"), el("div", { className: "clips" }, clips))));
  scrollTo(0, y);
}
function postClip(c) {
  sheet("Đăng Shorts lên YouTube", close => { const options = postOptions(null, cut.channel); return [el("b", {}, c.title), c.posts.length > 0 && el("p", { className: "warn" }, "Đoạn này đã đăng rồi. Đăng tiếp sẽ tạo thêm một video mới trên kênh."), options.nodes,
    el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("send", "Đăng", async () => { cut = await api(`/cuts/${cut.id}/clips/${c.id}/youtube`, "POST", options.value()); close(); drawCut(); watchCut(); }))]; });
}
function watchCut() {
  clearTimeout(poll);
  if (cut?.job?.state !== "running") return;
  const id = cut.id;
  poll = setTimeout(async () => {
    try {
      const c = await api("/cuts/" + id);
      if (location.hash !== "#cat/" + id) return;
      const was = JSON.stringify(cut); cut = c;
      if (JSON.stringify(c) !== was && !document.activeElement?.matches(".clip textarea")) drawCut();
    } catch (e) { toast(e.message); }
    watchCut();
  }, 1000);
}

/* ---------- phân tích video mẫu ---------- */
let sample;
const bar = (text, done, ...more) => el("div", { className: "card stack", role: "status" }, el("div", { className: "row" }, el("b", { className: "grow" }, text), done > 0 && el("span", { className: "percent" }, Math.round(done * 100) + "%")), el("div", { className: "meter" + (done ? "" : " idle") }, el("i", { style: done ? `width:${done * 100}%` : "" })), ...more);
/* Gửi file thẳng từ máy, có tiến độ. Trả về {xhr, done}. */
function sendFile(file, progress) {
  const xhr = new XMLHttpRequest(), done = new Promise((ok, fail) => {
    xhr.open("PUT", "/api/mau/file?ten=" + encodeURIComponent(file.name));
    xhr.upload.onprogress = e => progress(e.loaded / file.size);
    xhr.onload = () => { let data = {}; try { data = JSON.parse(xhr.responseText); } catch { } if (xhr.status === 401) location.href = "/dang-nhap" + location.hash; xhr.status === 200 ? ok(data) : fail(new Error(typeof data.detail === "string" ? data.detail : "Máy chủ không nhận file này. Hãy thử lại.")); };
    xhr.onerror = () => fail(new Error("Mất kết nối khi đang tải lên. Hãy thử lại.")); xhr.onabort = () => fail(new Error("Đã dừng tải lên."));
  });
  xhr.send(file); return { xhr, done };
}
async function samplesPage() {
  document.title = "Phân tích video mẫu - Xưởng video";
  const items = await api("/mau"), state = el("div");
  const url = el("input", { type: "url", inputMode: "url", placeholder: "https://www.youtube.com/watch?v=...", maxLength: 2000, oninput: () => { if (url.value) file.value = ""; } }), file = el("input", { type: "file", accept: "video/*,.mkv,.flv,.ts", onchange: () => { url.value = ""; } });
  const go = button("film", "main", guard(async () => {
    const f = file.files[0];
    if (!f && !url.value.trim()) { url.focus(); throw new Error("Hãy dán đường dẫn hoặc chọn file video."); }
    if (f?.size > 2 * 1024 ** 3) throw new Error("File lớn hơn 2 GB. Hãy tải bản có độ phân giải thấp hơn, 720p là đủ để phân tích.");
    go.disabled = url.disabled = file.disabled = true;
    try {
      let got;
      if (f) {
        const show = x => { const now = bar(x < 1 ? "Đang tải lên " + f.name : "Đang kiểm tra file", x < 1 ? x : 0, x < 1 && el("div", { className: "row end" }, button("close", "quiet", () => sent.xhr.abort(), "Dừng"))); state.replaceChildren(now); }, sent = sendFile(f, show);
        show(0); got = await sent.done;
      } else got = await api("/mau", "POST", { url: url.value.trim() });
      if (go.isConnected) location.hash = "mau/" + got.id; else toast("Đã tải lên xong, video đang được phân tích.");
    } finally { go.disabled = url.disabled = file.disabled = false; state.replaceChildren(); }
  }), "Phân tích");
  app.className = ""; app.replaceChildren(topBar(""), el("main", { className: "home narrow" }, el("a", { href: "#", className: "crumb" }, icon("back"), "Làm video"), el("h1", {}, "Phân tích video mẫu"),
    el("div", { className: "card stack" }, el("p", {}, "Đưa một video bạn thích, tool xem nó được làm thế nào rồi giúp bạn làm video mới theo cách đó, với câu chuyện của riêng bạn."), field("Đường dẫn video", url), field("Hoặc chọn file video trên máy", file),
      el("p", { className: "hint" }, "Trang nào chặn tool tải thì mở bằng Cốc Cốc, tải video về máy rồi chọn file đó. Tối đa 2 GB và 3 giờ. Xem xong tool xoá video mẫu, chỉ giữ bài phân tích và vài khung hình nhỏ."), el("div", { className: "row end" }, go)), el("div", { className: "upload" }, state),
    items.length > 0 && el("section", { className: "library" }, el("h2", {}, "Đã phân tích"), el("ul", { className: "rows" }, items.map(s => el("li", {}, el("a", { href: "#mau/" + s.id }, el("b", {}, s.title), el("span", { className: "hint" }, el("i", { className: "state " + (s.running ? "run" : s.done ? "done" : "") }), s.running ? "Đang xử lý" : s.done ? "Đã có bài phân tích" : "Chưa phân tích xong", s.seconds ? `, dài ${clock(s.seconds)}` : "", `, ${new Date(s.created * 1000).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" })}`)),
      button("trash", "quiet", guard(async () => { if (await confirmed("Xoá bài phân tích này?", `"${s.title}" sẽ mất hẳn. Video đã làm theo mẫu này vẫn còn, và giữ lại lời của mẫu để so câu chữ khi viết lại.`, "Xoá")) { await api("/mau/" + s.id, "DELETE"); samplesPage(); } }), "", { disabled: s.running, title: "Xoá", "aria-label": "Xoá " + s.title })))))));
}
function drawSample() {
  const s = sample, r = s.report, so = s.so, busy = s.job?.state === "running", y = scrollY, spans = list => list.slice(0, 12).map(([a, b]) => `${stamp(a)} - ${stamp(b)}`).join(", ") || "Không có";
  document.title = `${s.title} - Xưởng video`;
  const section = (title, ...kids) => el("section", { className: "card stack" }, el("h2", {}, title), ...kids), number = (name, value, note) => el("div", { className: "tile" }, el("span", { className: "hint" }, name), el("b", {}, value), note && el("small", { className: "hint" }, note));
  const state = busy ? bar(s.job.message, s.job.progress, el("p", { className: "hint" }, "Bạn có thể đóng trang này hoặc làm việc khác, tool vẫn chạy tiếp.")) : s.job?.state === "failed" ? el("div", { className: "card stack", role: "alert" }, el("p", { className: "error" }, s.job.message)) : !r && el("p", { className: "warn" }, "Tool đã bị tắt giữa chừng khi đang phân tích.");
  const again = !r && !busy && el("div", { className: "row" }, s.again ? button("again", "main", guard(async () => { sample = await api(`/mau/${s.id}/lai`, "POST"); drawSample(); watchSample(); }), "Phân tích lại") : button("film", "main", () => location.hash = "mau", "Chọn lại video"));
  const parts = !r ? [] : [
    !r.eyes && el("p", { className: "warn" }, "AI đang dùng không nhận được hình, nên bài này chỉ dựa vào lời, âm thanh và số đo. Muốn AI xem cả hình thì vào Cài đặt đổi sang model đọc được ảnh, rồi phân tích lại từ đầu."),
    so.watched < s.seconds * 0.97 - 2 && el("p", { className: "warn" }, `Video nặng nên tool chỉ kịp xem hình tới ${stamp(so.watched)}. Số lần chuyển cảnh chỉ tính trên phần đó.`),
    so.sound && so.heard < s.seconds * 0.97 - 2 && el("p", { className: "warn" }, `Tool chỉ kịp nghe lời tới ${stamp(so.heard)}. Phần sau AI chưa biết nói gì.`),
    s.stories.length > 0 && el("section", {}, el("h2", {}, s.ask?.follow === "nhan_vat" ? "Kể về " + s.ask.who : s.ask?.follow === "bam" ? "Truyện bám nội dung mẫu" : "Truyện mới theo cách này"), el("div", { className: "accounts" }, s.stories.map(x => el("article", { className: "card channel" }, el("h2", {}, x.title), el("p", {}, x.hook), el("details", {}, el("summary", {}, "Cốt truyện"), el("p", { className: "source" }, x.plot)),
      el("div", { className: "row" }, x.made ? button("film", "", () => location.hash = x.made, "Mở kịch bản") : calm(working("film", "Viết kịch bản", async () => { location.hash = (await api(`/mau/${s.id}/truyen/${x.id}`, "POST")).id; }))))))),
    el("div", { className: "tiles" }, number("Độ dài", stamp(s.seconds)), number("Chuyển cảnh mỗi phút", so.per_minute.toLocaleString("vi-VN"), `mỗi cảnh khoảng ${Math.round(so.shot)} giây`), so.words ? number("Từ mỗi phút khi nói", whole(so.wpm_said), `có lời ${so.said}% thời gian`) : number("Lời nói", "Không có"), number("Tiếng to bất ngờ", so.sound ? whole(so.jumps.length) + " lần" : "Không có tiếng", so.sound && so.quiet.length > 0 && `${so.quiet.length} khoảng gần như im lặng`)),
    el("div", { className: "halves even" }, section("Video nói về gì", el("p", {}, r.about)), section("30 giây đầu", el("p", {}, r.hook.what), el("p", { className: "hint" }, r.hook.why))),
    s.shots.length > 0 && el("div", { className: "shots" }, s.shots.map(x => el("figure", {}, el("img", { src: `/api/mau/${s.id}/khung-${x.n}.jpg`, alt: r.seen[x.n] || "", loading: "lazy" }), el("figcaption", { className: "hint" }, el("b", {}, stamp(x.at)), r.seen[x.n] ? " " + r.seen[x.n] : "")))),
    section("Các phần của video", el("ol", { className: "beats" }, r.parts.map(x => el("li", { className: ["bat_ngo", "cao"].includes(x.stage) ? "turn" : "" }, el("span", { className: "at" }, stamp(x.at)), el("div", {}, el("b", {}, x.name), el("p", {}, x.what)))))),
    el("div", { className: "goals" }, [["Nhịp", r.pace], ["Giọng kể", r.voice], ["Hình", r.picture], ["Tiếng", r.sound], ["Kết thúc", r.ending]].filter(x => x[1]).map(([k, v]) => section(k, el("p", {}, v)))),
    el("div", { className: "halves even" }, section("Nên học", el("ul", {}, r.learn.map(x => el("li", {}, x)))), section("Còn yếu", el("ul", {}, r.weak.map(x => el("li", {}, x))))),
    el("div", { className: "halves even" }, section("Tool không làm giống được", el("ul", {}, s.limits.map(x => el("li", {}, x)))), section("Không biết được từ file video", el("ul", {}, el("li", {}, "Bao nhiêu người xem tới cuối và họ bỏ đi ở đâu."), el("li", {}, "Nhạc nghe ra sao, gợi cảm xúc gì. Tool chỉ đo được to nhỏ."), el("li", {}, "Video được nhiều người xem vì cách làm hay vì lý do khác.")))),
    el("details", {}, el("summary", {}, "Số đo chi tiết"), el("div", { className: "figures" }, el("table", {}, el("tbody", {}, [["Số lần chuyển cảnh", `${so.cuts}, trong 30 giây đầu ${so.opening}`], ["Chuyển cảnh mỗi phút ở bốn phần tư video", so.quarters.map(x => x.toLocaleString("vi-VN")).join(", ")], ["Độ sáng trung bình", so.bright + "%"], ["Thời gian hình gần như đứng yên", so.still + "%"],
      so.words > 0 && ["Tổng số từ", `${whole(so.words)}, lấy từ ${so.source === "phu_de" ? "phụ đề" : "máy nghe, có thể sai vài chữ"}`], so.sentence > 0 && ["Mỗi câu trung bình", so.sentence + " từ"], so.pitch > 0 && ["Độ cao giọng nghe nhiều nhất", so.pitch + " Hz"], so.words > 0 && ["Khoảng không có lời", spans(so.gaps)], so.lufs !== null && ["Độ to chung", `${so.lufs.toLocaleString("vi-VN")} LUFS, chênh ${so.range.toLocaleString("vi-VN")} LU`], so.sound && ["Khoảng gần như im lặng", spans(so.quiet)], so.sound && ["Tiếng to bất ngờ ở", so.jumps.slice(0, 20).map(stamp).join(", ") || "Không có"]].filter(Boolean).map(([k, v]) => el("tr", {}, el("th", { scope: "row" }, k), el("td", {}, v)))))),
      el("p", { className: "hint" }, "Máy tự đo, AI không sửa. Chỗ hình mờ dần rất chậm có thể bị đếm sót, các lần chuyển cách nhau dưới 1 giây tính là một."))];
  app.className = ""; app.replaceChildren(topBar(""), el("main", { className: "home stats sample" }, el("a", { href: "#mau", className: "crumb" }, icon("back"), "Phân tích video mẫu"),
    el("div", { className: "row heads" }, el("h1", { className: "grow" }, s.title), r && button("film", "main", askLike, s.stories.length ? "Nghĩ truyện khác" : "Làm video theo mẫu này", { disabled: busy })), state, again, ...parts.filter(Boolean)));
  scrollTo(0, y);
}
function askLike() {
  const s = sample, last = s.ask, now = { follow: "bam", ...s.suggest, ...last };
  sheet("Làm video theo mẫu này", close => {
    const wish = el("textarea", { rows: 3, maxLength: 1000, value: last?.wish || "", placeholder: "Ví dụ: chuyện xảy ra ở vùng biển, nhân vật chính là một bà cụ. Để trống cũng được." }), channel = el("select"), target = field("", channel), brief = el("p", { className: "hint brief" });
    const who = el("input", { maxLength: 100, value: last?.who || "", placeholder: "Tên nhân vật" }), facts = el("textarea", { rows: 4, maxLength: 8000, value: last?.facts || "", placeholder: "Quê quán, vì sao được biết tới, câu chuyện đáng nhớ. Để trống thì chỉ dùng điều có trong video." });
    const person = field("Kể về ai", who), more = field("Thông tin bạn biết thêm", facts), wanted = field("Bạn muốn truyện thế nào", wish);
    const about = el("p", { className: "hint" }), tell = () => { const one = now.follow === "nhan_vat"; person.hidden = more.hidden = !one; wanted.hidden = one; about.textContent = one ? "Giới thiệu một nhân vật có trong video, gọi đúng tên. Tool chỉ kể điều có trong video và thông tin bạn ghi thêm, không tự bịa." : now.follow === "bam" ? "Cùng chủ đề và các ý chính với video mẫu. Nhân vật, tình huống và lời kể là của bạn." : "Chỉ lấy thể loại, nhịp và cách kể của mẫu. Câu chuyện khác hẳn, theo chủ đề kênh."; };
    const follow = segment("Nội dung", { bam: "Bám nội dung", moi: "Khác hẳn", nhan_vat: "Kể về nhân vật" }, now.follow, v => { now.follow = v; tell(); }); tell();
    const lang = select(LANGS, now.lang, () => now.lang = lang.value), length = segment("Độ dài", LENGTHS, now.length, v => now.length = v), style = select(STYLES, now.style, () => now.style = style.value);
    const pick = () => { now.channel = channel.value; const p = now.platform === "tiktok" ? accountOf(now.channel) : channelOf(now.channel)?.plan; brief.textContent = p?.topic || ""; if (p?.lang) lang.value = now.lang = p.lang; };
    const whose = () => { const tik = now.platform === "tiktok", list = tik ? accountList("Chưa chọn tài khoản") : { "": "Chưa chọn kênh", ...Object.fromEntries(tube.channels.map(c => [c.id, c.title])) }, kept = last?.platform === now.platform ? last.channel : localStorage[tik ? "makingTikTok" : "making"];
      channel.replaceChildren(...Object.entries(list).map(([k, v]) => el("option", { value: k, selected: k === kept }, v))); target.firstChild.data = tik ? "Tài khoản TikTok" : "Kênh YouTube"; target.hidden = Object.keys(list).length < 2;
      for (const k of ["dai", "p10", "p20"]) length.inputs[k].disabled = now.platform === "shorts"; if (length.inputs[now.length].disabled) { now.length = "vua"; length.inputs.vua.checked = true; } pick(); };
    channel.onchange = pick;
    const platform = select(PLATFORMS, now.platform, () => { now.platform = platform.value; whose(); });
    whose(); if (last) lang.value = now.lang = last.lang;
    const send = go => async () => { if (now.follow === "nhan_vat" && !who.value.trim()) { who.focus(); throw new Error("Hãy ghi tên nhân vật muốn kể."); } sample = await api(`/mau/${s.id}/truyen`, "POST", { platform: now.platform, channel: now.channel, style: now.style, lang: now.lang, length: now.length, formats: [now.platform === "youtube" ? now.shape || "ngang" : "doc"], voice: voices.find(v => v.lang === now.lang && v.name === localStorage["voice-" + now.lang])?.name || "", wish: wish.value.trim(), follow: now.follow, who: who.value.trim(), facts: facts.value.trim(), go }); close(); drawSample(); scrollTo(0, 0); watchSample(); };
    return [titled("Nội dung", follow), about, person, el("div", { className: "two" }, field("Đăng ở", platform), target), brief, el("div", { className: "two" }, field("Ngôn ngữ", lang), field("Kiểu video", style)), titled("Độ dài, tính bằng phút", length), wanted, more,
      el("details", {}, el("summary", {}, "Tool không làm giống được những gì"), el("ul", { className: "hint" }, s.limits.map(x => el("li", {}, x)))), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), calm(working("film", "Viết luôn", send(true))), working("plus", "Gợi ý 3 truyện", send(false)))];
  });
}
function watchSample() {
  clearTimeout(poll);
  if (sample?.job?.state !== "running") return;
  const id = sample.id;
  poll = setTimeout(async () => {
    try {
      const s = await api("/mau/" + id);
      if (location.hash !== "#mau/" + id) return;
      const was = JSON.stringify(sample); sample = s;
      if (s.job?.made && s.job.state === "done") { location.hash = s.job.made; return; }
      if (JSON.stringify(s) !== was) drawSample();
    } catch (e) { toast(e.message); }
    watchSample();
  }, 1000);
}

/* ---------- kênh ---------- */
const channelOf = id => tube.channels.find(c => c.id === id);
async function channelsPage() {
  document.title = "Kênh - Xưởng video";
  let films; [tube, films] = await Promise.all([api("/youtube"), api("/projects")]);
  app.className = ""; app.replaceChildren(topBar("kenh"), el("main", { className: "home narrow" }, tubeTabs("kenh"), el("div", { className: "row" }, el("h1", { className: "grow" }, "Kênh YouTube"), button("plus", "main", openTube, tube.channels.length ? "Nối thêm kênh" : "Nối kênh")),
    tube.channels.length ? tube.channels.map(channelCard) : el("p", { className: "empty" }, "Chưa nối kênh nào. Mỗi Gmail nối một lần, sau đó đặt chủ đề riêng cho kênh.")));
  function channelCard(c) {
    const p = c.plan, own = films.filter(f => f.channel === c.id);
    return el("article", { className: "card channel" }, el("div", { className: "row" }, el("h2", { className: "grow" }, c.title), button("gear", "", () => editPlan(c), "Sửa chủ đề"), button("trash", "quiet", guard(async () => {
      if (!await confirmed(`Ngắt kênh ${c.title}?`, "Tool sẽ không đăng lên kênh này nữa. Video đã đăng vẫn còn, chủ đề được giữ lại cho lần nối sau.", "Ngắt")) return;
      tube = await api("/youtube/" + encodeURIComponent(c.id), "DELETE"); channelsPage();
    }), "", { title: "Ngắt kênh", "aria-label": "Ngắt " + c.title })),
      el("p", { className: p?.topic ? "" : "hint" }, p?.topic || "Chưa đặt chủ đề."),
      el("p", { className: "hint" }, [p?.email, p?.topic && `${LANGS[p.lang]}, giọng ${p.voice}, ${STYLES[p.style].toLowerCase()}, ${LENGTHS[p.length].toLowerCase()} phút`, `${own.length} video, ${own.filter(f => f.posted).length} đã đăng`].filter(Boolean).join(" · ")),
      p?.series && el("p", { className: "hint" }, `Series ${p.series}, đã có ${own.filter(f => f.series === p.series).length} tập`),
      own.filter(f => f.due * 1000 > Date.now()).sort((a, b) => a.due - b.due).slice(0, 3).map(f => el("p", { className: "hint" }, `Sắp công khai: ${f.title}, ${moment(f.due * 1000)}`)),
      !c.more && (p?.series || p?.subs?.length > 0) && el("p", { className: "warn" }, "Để tự gửi phụ đề và xếp danh sách phát, hãy nối lại kênh một lần. Google sẽ hỏi thêm quyền quản lý video của kênh."),
      el("div", { className: "row" }, button("film", "", () => { localStorage.making = c.id; location.hash = ""; }, "Làm video cho kênh này"), button("plus", "", () => { localStorage.thinking = c.id; location.hash = "y-tuong"; }, "Ý tưởng"), !c.more && button("tube", "quiet", reconnect(c), "Nối lại")));
  }
}
function editPlan(c) {
  const p = { email: "", topic: "", lang: "en", style: "nguoi_que", tone: "ke_chuyen", length: "vua", ...c.plan };
  sheet(c.title, close => {
    const topic = el("textarea", { rows: 5, maxLength: 2000, value: p.topic, placeholder: "Truyện ma dân gian Việt Nam kể cho người nước ngoài. Kết truyện luôn bất ngờ, không máu me." }), email = el("input", { type: "email", value: p.email, maxLength: 200, placeholder: "ten@gmail.com" });
    const reader = titled("Giọng đọc", el("div")), speak = () => { const own = voices.filter(v => v.lang === p.lang).map(v => v.name); if (!own.includes(p.voice)) p.voice = own[0]; reader.lastChild.replaceWith(voicePick(p.lang, p.voice, v => p.voice = v, "Giọng đọc")); };
    speak();
    const series = el("input", { value: p.series || "", maxLength: 60, placeholder: "Vietnamese Ghosts" }), subs = checks("Phụ đề dịch thêm khi đăng", SUBS, p.subs || []);
    return [field("Kênh này làm về gì", topic), el("div", { className: "two" }, field("Ngôn ngữ", select(LANGS, p.lang, e => { p.lang = e.target.value; speak(); })), field("Kiểu video", select(STYLES, p.style, e => p.style = e.target.value))), reader,
      el("div", { className: "two" }, field("Độ dài, tính bằng phút", select(LENGTHS, p.length, e => p.length = e.target.value)), field("Giọng văn", select(TONES, p.tone, e => p.tone = e.target.value))), field("Tên series, để trống nếu làm video lẻ", series), el("p", { className: "hint" }, "Video mới tự thành tập kế tiếp: có số tập ở tiêu đề, câu mời xem tập sau và tự xếp vào danh sách phát cùng tên."), subs.node, field("Gmail của kênh, để dễ nhận ra", email),
      el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("save", "Lưu", async () => { tube = await api("/youtube/" + encodeURIComponent(c.id), "PUT", { ...p, topic: topic.value, email: email.value.trim(), series: series.value.trim(), subs: subs.value() }); close(); channelsPage(); }))];
  });
}

/* ---------- kho ý tưởng ---------- */
async function ideasPage() {
  document.title = "Ý tưởng - Xưởng video"; tube = await api("/youtube");
  const c = channelOf(localStorage.thinking) || tube.channels[0], head = [topBar("kenh")], frame = (...kids) => { app.className = ""; app.replaceChildren(...head, el("main", { className: "home narrow" }, tubeTabs("y-tuong"), ...kids)); };
  if (!c) { frame(el("h1", {}, "Ý tưởng"), el("p", { className: "empty" }, "Chưa nối kênh nào. Vào ", el("a", { href: "#kenh" }, "Kênh"), " để nối.")); return; }
  const path = "/ideas/" + encodeURIComponent(c.id), draw = list => {
    if (location.hash !== "#y-tuong" || (localStorage.thinking || c.id) !== c.id && channelOf(localStorage.thinking)) return;
    const more = working("plus", "Gợi ý truyện mới", async () => { toast("AI đang nghĩ truyện, mất khoảng 2 phút. Rời trang này cũng được, truyện vẫn được lưu."); draw(await api(path + "/more", "POST")); toast("Đã thêm truyện mới ở đầu danh sách."); }); more.disabled = !c.plan?.topic;
    frame(el("div", { className: "row heads" }, el("h1", { className: "grow" }, "Ý tưởng"), tube.channels.length > 1 && select(Object.fromEntries(tube.channels.map(x => [x.id, x.title])), c.id, e => { localStorage.thinking = e.target.value; ideasPage().catch(x => toast(x.message)); }, { "aria-label": "Kênh" }), button("plus", "", () => ownIdea(path, draw), "Tự thêm"), more),
      c.plan?.topic ? el("p", { className: "hint" }, `Truyện hợp với ${c.title}, không trùng truyện đã làm hoặc đã bỏ.`) : el("p", { className: "warn" }, "Kênh này chưa đặt chủ đề. Vào ", el("a", { href: "#kenh" }, "Kênh"), ", bấm Sửa chủ đề trước."),
      list.length ? list.map(x => el("article", { className: "card channel" }, el("h2", {}, x.title), x.hook && el("p", {}, x.hook), el("details", {}, el("summary", {}, "Cốt truyện"), el("p", { className: "source" }, x.plot)),
        el("div", { className: "row" }, x.made ? button("film", "", () => location.hash = x.made, "Mở kịch bản") : calm(working("film", "Viết kịch bản", async () => { location.hash = (await api(`${path}/${x.id}/make`, "POST")).id; })), el("span", { className: "grow" }),
          button("trash", "quiet", guard(async () => { if (await confirmed("Bỏ ý tưởng này?", x.title + ". AI sẽ không gợi ý lại truyện này.", "Bỏ")) draw(await api(`${path}/${x.id}`, "DELETE")); }), "", { title: "Bỏ ý tưởng", "aria-label": "Bỏ " + x.title }))))
        : el("p", { className: "empty" }, "Chưa có ý tưởng nào. Bấm Gợi ý truyện mới để AI nghĩ giúp."));
  };
  draw(await api(path));
}
function ownIdea(path, draw) {
  sheet("Thêm ý tưởng", close => { const title = el("input", { maxLength: 100, placeholder: "Người đàn bà bên giếng cạn" }), plot = el("textarea", { rows: 8, maxLength: 5000, placeholder: "Kể vắn tắt chuyện gì xảy ra, có những ai, kết thế nào." });
    return [field("Tên truyện", title), field("Cốt truyện", plot), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("save", "Thêm", async () => {
      if (!title.value.trim()) { title.focus(); throw new Error("Hãy đặt tên truyện."); }
      if (plot.value.trim().length < 20) { plot.focus(); throw new Error("Cốt truyện cần ít nhất 20 ký tự."); }
      const list = await api(path, "POST", { title: title.value.trim(), plot: plot.value.trim() }); close(); draw(list); }))]; });
}

/* ---------- lịch làm video ---------- */
const WEEK = ["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy", "Chủ nhật"], VN = "Asia/Ho_Chi_Minh";
async function planPage() {
  document.title = "Lịch - Xưởng video";
  const waitBox = el("div", { className: "plans" }), planBox = el("div", { className: "plans" }), count = el("h2"), here = () => location.hash === "#lich" && waitBox.isConnected, drawn = new Map();
  /* Chỉ vẽ lại thẻ có thay đổi, để video đang xem và chữ đang gõ không bị mất. */
  const fill = (box, items, key, make, none) => { const old = drawn.get(box) || new Map(), now = new Map(items.map(x => { const k = JSON.stringify(key(x)); return [k, old.get(k) || make(x)]; })); drawn.set(box, now);
    const next = now.size ? [...now.values()] : [none]; if (next.length !== box.children.length || next.some((n, i) => n !== box.children[i])) box.replaceChildren(...next); items.forEach((x, i) => next[i].say?.(x)); };
  const show = got => {
    if (!here()) return;
    const nth = {}; got.cho.forEach(x => x.nth = nth[x.cid] = (nth[x.cid] ?? -1) + 1);
    count.textContent = got.cho.length ? `Chờ duyệt (${got.cho.length})` : "Chờ duyệt";
    fill(waitBox, got.cho, x => ({ ...x, nth: 0, chosen: 0, job: x.job && [x.job.state, x.job.message] }), approveCard, el("p", { className: "empty" }, "Chưa có video nào chờ duyệt."));
    fill(planBox, got.kenh.map(c => ({ ...c, hieu: got.hieu })), c => ({ ...c, run: 0, next: 0, full: 0 }), scheduleCard, el("p", { className: "empty" }, "Chưa nối kênh nào. Vào ", el("a", { href: "#kenh" }, "Kênh"), " để nối."));
  };
  const load = async () => show(await api("/lich")), remove = async (path, done) => { show(await api("/lich/" + path, "DELETE")); toast(done); };
  const run = r => el("div", { className: "stack", role: "status", style: "gap:8px" }, el("p", {}, r.message ? r.message + (r.title ? `: ${r.title}` : "") : r.error ? `Lần vừa rồi chưa được: ${r.error} Tool sẽ tự thử lại.` : "Đang chờ việc khác làm xong."), r.message && el("div", { className: "meter" + (r.progress ? "" : " idle") }, el("i", { style: r.progress ? `width:${r.progress * 100}%` : "" })));
  function scheduleCard(c) {
    const days = checks("Làm vào các ngày", WEEK, c.days.map(String)), time = el("input", { type: "time", value: c.time, required: true }), key = encodeURIComponent(c.id);
    const put = async on => {
      const want = { on, days: days.value().map(Number), time: time.value };
      if (on && !want.days.length) throw new Error("Hãy chọn ít nhất một ngày trong tuần.");
      if (!want.time) { time.focus(); throw new Error("Hãy chọn giờ."); }
      show(await api("/lich/" + key, "PUT", want)); toast(!on ? "Đã tắt lịch." : c.on ? "Đã lưu lịch." : "Đã bật lịch.");
    };
    const turnOn = () => c.hieu ? put(true) : sheet("Trước khi bật lịch", close => [el("p", {}, "YouTube không bật kiếm tiền cho kênh đăng hàng loạt video na ná nhau. Hãy xem kỹ từng video, sửa cho mỗi video có điểm riêng rồi mới duyệt."),
      el("p", {}, "Tool chỉ làm video rồi để ở mục Chờ duyệt. Không video nào được đăng khi bạn chưa bấm."), el("div", { className: "row end" }, button(null, "quiet", close, "Để sau"), working("check", "Đã hiểu, bật lịch", async () => { await put(true); close(); }))]);
    const status = el("div"), say = c => status.replaceChildren(c.run ? run(c.run) : c.full ? el("p", { className: "warn" }, "Đang tạm dừng vì kênh có 2 video chờ duyệt. Duyệt hoặc bỏ bớt thì lịch chạy tiếp từ lượt sau.") : c.next ? el("p", {}, `Lượt tới: ${moment(c.next * 1000, VN)}, giờ Việt Nam.`) : "");
    return Object.assign(el("article", { className: "card channel" }, el("div", { className: "row" }, el("h2", { className: "grow" }, c.title), el("span", { className: "hint" }, c.on ? "Đang bật" : "Đang tắt")), status, c.why && el("p", { className: "warn" }, c.why),
      c.failed.map(x => el("div", { className: "warn row" }, el("span", { className: "grow" }, `${x.title ? x.title + ", lượt" : "Lượt"} ${moment(x.slot * 1000, VN)}: ${x.text}`), x.pid && el("a", { href: "#" + x.pid }, "Mở video"), button("close", "quiet", guard(() => remove(`${key}/loi/${x.date}`, "Đã ẩn.")), "", { title: "Ẩn báo lỗi này", "aria-label": "Ẩn báo lỗi này" }))),
      c.topic ? [el("div", { className: "week" }, days.node, field("Giờ Việt Nam", time)), el("div", { className: "row" }, c.on ? [calm(working("save", "Lưu lịch", () => put(true))), button(null, "quiet", guard(() => put(false)), "Tắt lịch")] : working("check", "Bật lịch", turnOn))]
        : el("p", { className: "hint" }, "Kênh này chưa đặt chủ đề. Vào ", el("a", { href: "#kenh" }, "Kênh"), ", bấm Sửa chủ đề trước.")), { say });
  }
  function approveCard(x) {
    const file = `/api/projects/${x.pid}/files/`, zone = x.lang === "en" ? "America/New_York" : VN, busy = x.job?.state === "running", linked = !!x.channel, how = { when: "hen" };
    const title = el("input", { value: x.title, maxLength: 100, disabled: busy }), kids = el("input", { type: "checkbox", disabled: busy }), name = "duyet" + groups++;
    const when = whenBox("Công khai lúc", at19(zone) / 1000 + x.nth * 86400, t => t && zone !== VN ? `Tức ${moment(t, zone)} ở New York.` : ""), label = () => { when.node.hidden = how.when !== "hen"; go.lastChild.data = how.when === "hen" ? "Duyệt và hẹn đăng" : "Duyệt và đăng ngay"; };
    const go = working("send", "Duyệt và hẹn đăng", async () => {
      const at = how.when === "hen" ? when.value() : 0, name = title.value.trim();
      if (!name) { title.focus(); throw new Error("Hãy đặt tên video."); }
      if (how.when === "hen" && at * 1000 < Date.now() + 6e5) throw new Error("Giờ hẹn phải sau lúc này ít nhất 10 phút.");
      if (name !== x.title) await api("/projects/" + x.pid, "PUT", { title: name, scenes: (await api("/projects/" + x.pid)).scenes });
      await api(`/projects/${x.pid}/youtube`, "POST", { format: x.format, channel: x.cid, privacy: "public", kids: kids.checked, at }); await load();
    });
    const options = segment("Khi nào đăng", { hen: "Hẹn giờ", ngay: "Đăng ngay" }, "hen", v => { how.when = v; label(); });
    label(); go.disabled = busy || !linked || !x.video;
    const refuse = () => sheet("Không duyệt video này?", close => { const drop = (all, done) => guard(async () => { await remove(`${encodeURIComponent(x.cid)}/video/${x.pid}${all ? "?xoa=true" : ""}`, done); close(); });
      return [el("p", {}, `"${x.title}" sẽ rời mục Chờ duyệt. Giữ lại thì vẫn sửa và đăng được từ trang đầu.`), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), button("trash", "danger", drop(true, "Đã xoá video."), "Xoá hẳn"), button(null, "main", drop(false, "Đã chuyển về trang đầu."), "Giữ lại"))]; });
    return el("article", { className: "card approve" },
      el("div", { className: "stack" }, x.video && el("video", { controls: true, preload: "metadata", playsInline: true, src: `${file}${x.format}.mp4?v=${x.video.made}` }), x.video?.stale && el("p", { className: "warn" }, "Video này chưa có các thay đổi mới nhất. Mở để sửa rồi bấm Làm video."),
        x.review && el("div", {}, el("p", {}, el("b", { className: "score" }, `${x.review.score}/10`), " cho 30 giây đầu", x.review.used > 0 && `, chấm trước khi thay ${x.review.used} câu theo gợi ý của AI`, ". ", x.review.verdict), x.review.slow.length > 0 && el("details", {}, el("summary", {}, `${x.review.slow.length} cảnh có thể nên cắt`), x.review.slow.map(s => el("p", { className: "hint" }, `Cảnh ${s.scene + 1}: ${s.why}`)))),
        x.notes.map(n => el("p", { className: "warn" }, n))),
      el("div", { className: "stack" }, el("p", { className: "hint" }, x.channel || "Kênh đã bị ngắt"), field("Tiêu đề", title),
        x.covers.length > 0 && titled("Ảnh bìa", el("div", { className: "covers" }, x.covers.map((c, i) => el("label", { className: "cover" }, el("input", { type: "radio", name, checked: i === x.chosen, disabled: busy, "aria-label": `Chọn mẫu ${i + 1}: ${c.text}`, onchange: guard(() => api(`/projects/${x.pid}/cover`, "PUT", { chosen: i })) }), el("img", { src: `${file}bia-${i + 1}.jpg?v=${x.covered}`, alt: "", loading: "lazy" }))))),
        x.video && longNote(x.video.seconds), titled("Khi nào đăng", options), when.node, el("label", { className: "check" }, kids, "Video dành cho trẻ em"),
        !linked && el("p", { className: "warn" }, "Nối lại kênh trong mục Kênh thì mới đăng được."), x.job?.state === "failed" && el("p", { className: "warn", role: "alert" }, x.job.message), busy && el("p", { role: "status" }, x.job.message + "..."),
        el("div", { className: "row" }, go, button("film", "", () => location.hash = x.pid, "Mở để sửa"), button(null, "quiet", refuse, "Không duyệt", { disabled: busy }))));
  }
  app.className = ""; app.replaceChildren(topBar("kenh"), el("main", { className: "home stats" }, tubeTabs("lich"), el("div", {}, el("h1", {}, "Lịch làm video"), el("p", { className: "hint" }, "Tới giờ, tool lấy một ý tưởng của kênh, viết kịch bản, làm video và ảnh bìa rồi để ở đây chờ bạn duyệt. Tool không tự đăng.")),
    el("section", {}, count, waitBox), el("section", {}, el("h2", {}, "Lịch của từng kênh"), planBox)));
  await load();
  poll = setTimeout(async function again() { if (!here()) return; try { await load(); } catch (e) { toast(e.message); } if (here()) poll = setTimeout(again, 3000); }, 3000);
}

/* ---------- bình luận ---------- */
async function commentsPage() {
  document.title = "Bình luận - Xưởng video"; tube = await api("/youtube");
  const c = channelOf(localStorage.thinking) || tube.channels[0], frame = (...kids) => { app.className = ""; app.replaceChildren(topBar("kenh"), el("main", { className: "home stats" }, tubeTabs("binh-luan"), ...kids)); };
  if (!c) { frame(el("h1", {}, "Bình luận"), el("p", { className: "empty" }, "Chưa nối kênh nào. Vào ", el("a", { href: "#kenh" }, "Kênh"), " để nối.")); return; }
  const path = "/comments/" + encodeURIComponent(c.id), here = () => location.hash === "#binh-luan" && (channelOf(localStorage.thinking) || tube.channels[0])?.id === c.id;
  const section = (title, ...kids) => el("section", { className: "card stack" }, el("h2", {}, title), ...kids), day = t => new Date(t).toLocaleDateString("vi-VN");
  const said = q => el("div", {}, el("p", { className: "source" }, `"${q.text}"`), q.vi && el("p", { className: "hint" }, "Dịch: " + q.vi));
  const theme = t => el("article", {}, el("p", {}, el("b", {}, t.name)), el("p", { className: "hint" }, `${whole(t.people)} người nói${t.comments > t.people ? ` trong ${whole(t.comments)} bình luận` : ""}${t.likes ? `, ${whole(t.likes)} lượt thích` : ""}`), said(t.quotes[0]),
    t.quotes.length > 1 && el("details", {}, el("summary", {}, `Thêm ${t.quotes.length - 1} câu`), el("div", { className: "stack" }, t.quotes.slice(1).map(said))));
  const themes = (title, list, alone, none) => section(title, list.length ? el("div", { className: "advice points" }, list.map(theme)) : el("p", { className: "hint" }, alone ? "Chưa có ý nào từ hai người trở lên." : none), alone > 0 && el("p", { className: "hint" }, `Không kể ${whole(alone)} ý chỉ có một người nói.`));
  const because = x => el("p", { className: "hint" }, `Từ ý "${x.wish}", ${whole(x.people)} người nói`);
  const result = r => { const left = [[r.spam, "quảng cáo hoặc chữ vô nghĩa"], [r.twice, "câu một người gửi lặp lại"], [r.own, "câu của chính kênh"]].filter(x => x[0]).map(([n, what]) => `${whole(n)} ${what}`); return [
    r.few && el("p", { className: "warn" }, `Mới có ${whole(r.people)} người bình luận nên chưa thể nói là số đông. Hãy xem đây là ý kiến riêng của từng người.`),
    el("div", { className: "halves" }, section("Cảm nhận chung", el("p", { className: "hint" }, `Tính trên ${whole(r.people)} người, mỗi người một lần dù bình luận nhiều.`), meters([["Khen", r.moods.khen], ["Chê", r.moods.che], ["Khen lẫn chê", r.moods.lan_lon], ["Trung tính", r.moods.thuong]], BLUE)),
      section("Đã đọc những gì", el("p", {}, `${whole(r.used)} bình luận từ ${day(r.since)} tới ${day(r.at * 1000)}.`), el("p", { className: "hint" }, [left.length > 0 && `Không tính ${left.join(", ")}.`, r.missed > 0 && `Còn ${whole(r.missed)} trả lời chưa đọc vì YouTube chỉ gửi kèm tối đa 5 trả lời cho mỗi bình luận.`, r.more && "Kênh có nhiều bình luận nên chỉ đọc phần mới nhất.", `Tốn ${whole(r.units)} trong 10.000 đơn vị Google cho mỗi ngày.`].filter(Boolean).join(" ")))),
    el("div", { className: "goals" }, themes("Người xem thích", r.khen, r.alone.khen, "Chưa ai khen điều gì cụ thể."), themes("Người xem chê", r.che, r.alone.che, "Chưa ai chê điều gì cụ thể."), themes("Người xem muốn xem", r.mong, r.alone.mong, "Chưa ai nói muốn xem gì.")),
    el("section", {}, el("h2", {}, "Nội dung nên làm tiếp"), r.ideas.length ? el("div", { className: "accounts wishes" }, r.ideas.map(x => el("article", { className: "card channel" }, el("h2", {}, x.title), el("p", {}, x.hook), because(x), el("details", {}, el("summary", {}, "Cốt truyện"), el("p", { className: "source" }, x.plot)),
      el("div", { className: "row" }, x.kept ? el("p", {}, "Đã có trong ", el("a", { href: "#y-tuong" }, "Ý tưởng")) : calm(working("plus", "Thêm vào Ý tưởng", async () => draw(await api(`${path}/ideas/${x.id}`, "POST")))))))) : el("p", { className: "hint" }, "Chưa đủ người nói cùng một ý để gợi ý nội dung mới.")),
    r.fixes.length > 0 && section("Nên làm khác đi ở video tới", el("div", { className: "advice" }, r.fixes.map(x => el("article", {}, el("p", {}, x.text), because(x)))))]; };
  const answers = c.more && repliesPart(c);
  const draw = got => {
    if (!here()) return;
    clearTimeout(poll);
    const { last, job } = got, busy = job?.state === "running", go = working("again", last ? "Phân tích lại" : "Phân tích bình luận", async () => draw(await api(path, "POST"))); go.disabled = busy || !c.more;
    frame(el("div", { className: "row heads" }, el("h1", { className: "grow" }, "Bình luận"), tube.channels.length > 1 && select(Object.fromEntries(tube.channels.map(x => [x.id, x.title])), c.id, e => { localStorage.thinking = e.target.value; commentsPage().catch(x => toast(x.message)); }, { "aria-label": "Kênh" }), go),
      c.more ? el("p", { className: "hint" }, last ? `Phân tích lúc ${new Date(last.at * 1000).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}.` : "AI đọc bình luận trên mọi video của kênh, tìm điều nhiều người thích, chê, muốn xem rồi gợi ý nội dung mới.")
        : el("div", { className: "card notice" }, el("div", { className: "grow" }, el("b", {}, c.title), el("p", { className: "hint" }, "Kênh này nối từ trước nên chưa cho đọc bình luận. Nối lại một lần và đánh dấu đủ các quyền Google hỏi.")), button("tube", "main", reconnect(c), "Nối lại")),
      busy && el("div", { className: "card stack", role: "status" }, el("p", {}, job.message + (job.progress ? "" : "...")), el("div", { className: "meter" + (job.progress ? "" : " idle") }, el("i", { style: job.progress ? `width:${job.progress * 100}%` : "" })), el("p", { className: "hint" }, "Vài trăm bình luận mất vài phút. Bạn có thể sang mục khác rồi quay lại.")),
      job?.state === "failed" && el("p", { className: "warn", role: "alert" }, job.message), answers && answers.node,
      last ? result(last) : !busy && c.more && job?.state !== "failed" && el("p", { className: "empty" }, "Chưa phân tích lần nào."));
    if (busy) poll = setTimeout(async function again() { try { const next = await api(path); if (!here()) return; if (next.job?.state !== "running") { draw(next); return; } const line = document.querySelector("[role=status] p"), bar = document.querySelector(".stats .meter"); if (line && bar) { line.textContent = next.job.message; bar.classList.toggle("idle", !next.job.progress); bar.firstChild.style.width = next.job.progress ? next.job.progress * 100 + "%" : ""; } } catch (e) { toast(e.message); } if (here()) poll = setTimeout(again, 1500); }, 1500);
  };
  draw(await api(path));
  if (answers && here()) await answers.load();
}

/* ---------- trả lời bình luận ---------- */
const typed = new Map(), REPLIED = { gui: "Đã gửi trả lời.", co_san: "Kênh đã trả lời bình luận này rồi nên tool không gửi thêm.", khong_ro: "Google chưa cho biết đã nhận câu này chưa.", cho: "YouTube chưa thấy câu này. Đợi khoảng 5 phút rồi kiểm tra lại.", mo_lai: "Lần trước không tới. Bạn gửi lại được." };
function repliesPart(c) {
  const path = "/replies/" + encodeURIComponent(c.id), node = el("section", { className: "card stack" }), ago = t => new Date(t * 1000).toLocaleDateString("vi-VN"), cards = new Map();
  let again;
  const act = async (way, method, body) => {  // hỏng thì vẫn vẽ lại, để thấy lý do ở đúng bình luận đó
    try { const got = await api(path + way, method, body); if (got.result) toast(REPLIED[got.result]); draw(got); return got; }
    catch (e) { try { draw(await api(path)); } catch { } throw e; }
  };
  const seen = x => el("a", { href: `https://www.youtube.com/watch?v=${encodeURIComponent(x.video)}&lc=${encodeURIComponent(x.id)}`, target: "_blank", rel: "noopener" }, "Mở trên YouTube");
  function card(x, busy) {
    const at = "/" + encodeURIComponent(x.id), unclear = x.state === "khong_ro", locked = !!x.state || x.gone;
    const text = el("textarea", { name: x.id, rows: 2, maxLength: 1000, value: typed.get(x.id) ?? x.reply, disabled: locked, "aria-label": "Câu trả lời cho " + x.who, placeholder: x.flag ? "Tự viết câu trả lời." : "Tự viết, hoặc để AI soạn.", oninput: () => { typed.set(x.id, text.value); say(); } });
    const meaning = el("p", { className: "hint" }, "Dịch: " + x.reply_vi), say = () => meaning.hidden = !x.reply_vi || text.value !== x.reply; say();
    const send = calm(working("send", "Gửi trả lời", async () => { const words = text.value.trim(); if (!words) { text.focus(); throw new Error("Hãy viết câu trả lời trước."); } await act("/send" + at, "POST", { text: words }); typed.delete(x.id); }));
    const write = el("div", { className: "stack", hidden: !!x.flag && !typed.get(x.id) && !x.reply && !x.state }, text, meaning);
    const own = x.flag && write.hidden && button(null, "quiet", () => { write.hidden = false; own.replaceWith(send); text.focus(); }, "Tự viết trả lời");
    return el("article", { className: "answer" },
      el("div", { className: "stack" }, el("p", { className: "hint" }, el("b", {}, x.who || "Người xem"), `, ${ago(x.at)}${x.title ? ", " + x.title : ""}`), el("p", { className: "source" }, x.text), x.vi && el("p", { className: "hint" }, "Dịch: " + x.vi)),
      el("div", { className: "stack" }, x.flag && el("p", { className: "warn" }, el("b", {}, x.flag + ". "), x.why), unclear && el("p", { className: "warn" }, "Chưa rõ câu này đã lên YouTube chưa. Tool không gửi lại để khỏi trùng."), x.error && el("p", { className: "warn" }, x.error), write,
        el("div", { className: "row" }, unclear ? calm(working("again", "Kiểm tra lại", () => act("/check" + at, "POST"))) : x.state ? el("span", { className: "hint" }, "Đang gửi...") : !x.gone && (own || send),
          !x.flag && !locked && button("again", "quiet", guard(async () => { typed.delete(x.id); await act("/draft", "POST", { ids: [x.id] }); }), x.reply ? "Soạn lại" : "AI soạn", { disabled: busy }), el("span", { className: "grow" }), !x.gone && seen(x), !x.state && button("close", "quiet", guard(async () => { await act(at, "DELETE"); typed.delete(x.id); }), "Bỏ qua"))));
  }
  const list = (items, busy) => items.map(x => { const key = JSON.stringify([x, busy]), old = cards.get(x.id); if (old?.key === key) return old.node; const node = card(x, busy); cards.set(x.id, { key, node }); return node; });
  function draw(got) {
    clearTimeout(again);
    const { items, job, quota } = got, busy = job?.state === "running", mine = items.filter(x => x.flag), open = items.filter(x => !x.flag), blank = open.filter(x => !x.reply && !x.kind && !x.state && !x.gone), left = Math.max(0, Math.floor((quota.limit - quota.used) / quota.each));
    const at = document.activeElement, keep = node.contains(at) && at.tagName === "TEXTAREA" && [at.selectionStart, at.selectionEnd];
    const read = working("again", "Đọc bình luận mới", () => act("/read", "POST")), write = working(null, `AI soạn ${whole(blank.length)} câu`, () => act("/draft", "POST", { ids: [] })); read.disabled = write.disabled = busy;
    node.replaceChildren(...[el("div", { className: "row" }, el("h2", { className: "grow" }, "Trả lời bình luận"), blank.length ? calm(read) : read, blank.length > 0 && write),
      el("p", { className: "hint" }, "AI chỉ soạn nháp. Không câu nào được gửi khi bạn chưa bấm Gửi trả lời ở đúng câu đó."),
      busy && el("div", { className: "stack", role: "status" }, el("p", {}, job.message + (job.progress ? "" : "...")), el("div", { className: "meter" + (job.progress ? "" : " idle") }, el("i", { style: job.progress ? `width:${job.progress * 100}%` : "" }))),
      job?.state === "failed" && el("p", { className: "warn", role: "alert" }, job.message),
      got.at > 0 && !items.length && el("p", { className: "empty" }, "Không còn bình luận nào chờ trả lời trong 4 tuần qua."),
      open.length > 0 && el("div", { className: "answers" }, el("h3", {}, `Chờ trả lời (${open.length})`), list(open, busy)),
      mine.length > 0 && el("div", { className: "answers" }, el("h3", {}, `Bạn tự xử lý (${mine.length})`), list(mine, busy)),
      got.more && el("p", { className: "hint" }, "Kênh còn bình luận chưa hiện ở đây. Xử lý bớt rồi bấm Đọc bình luận mới."),
      got.sent.length > 0 && el("details", {}, el("summary", {}, `Đã gửi (${got.sent.length})`), el("div", { className: "answers" }, got.sent.map(x => el("article", { className: "stack" }, el("p", { className: "source" }, x.text), el("p", { className: "hint" }, `${ago(x.at)}${x.title ? ", " + x.title : ""}. `, seen(x)))))),
      got.skipped > 0 && el("div", { className: "row" }, el("p", { className: "hint" }, `Đã bỏ qua ${whole(got.skipped)} bình luận.`), button(null, "quiet", guard(async () => { await act("/unskip", "POST"); await act("/read", "POST"); }), "Cho hiện lại", { disabled: busy })),
      el("p", { className: "hint" }, `Hôm nay tool đã dùng ${whole(quota.used)} trong ${whole(quota.limit)} đơn vị Google cho mỗi ngày. Mỗi câu trả lời tốn khoảng ${quota.each}, còn gửi được chừng ${whole(left)} câu. Hạn mức tính lại vào khoảng 14-15 giờ chiều.`)].filter(Boolean));
    const now = keep && (at.isConnected ? at : cards.get(at.name)?.node.querySelector("textarea")); if (now?.isConnected) { now.focus({ preventScroll: true }); now.setSelectionRange(...keep); }
    /* Chưa có câu mới thì không vẽ lại, để không ngắt bộ gõ tiếng Việt. */
    if (busy) again = setTimeout(async function next() { if (!node.isConnected) return; try { const later = await api(path); if (!node.isConnected) return; if (later.job?.state !== "running" || JSON.stringify(later.items) !== JSON.stringify(items)) { draw(later); return; } } catch (e) { toast(e.message); } again = setTimeout(next, 1500); }, 1500);
  }
  return { node, load: async () => draw(await api(path)) };
}

/* ---------- người xem ở lại tới đâu ---------- */
async function openRetention(v) {
  const got = await api(`/stats/${encodeURIComponent(v.cid)}/${encodeURIComponent(v.id)}`);
  sheet("Người xem ở lại tới đâu", close => [el("p", {}, el("b", {}, v.title)), got.points.length ? [el("p", { className: "hint" }, "Phần trăm so với số lượt bắt đầu xem. Trên 100% là đoạn được tua lại xem nhiều lần."), chart(got.points.map(p => ({ from: p.at, to: p.at, value: p.left })), { label: "Còn xem", color: BLUE, show: n => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "%", at: p => stamp(p.from) }),
    got.drops.length > 0 && el("div", { className: "advice" }, el("h3", {}, "Chỗ mất nhiều người nhất"), got.drops.map(d => el("article", {}, el("p", {}, el("b", {}, stamp(d.at)), ` mất ${d.lost.toLocaleString("vi-VN")}% người xem`), d.line && el("p", { className: "hint" }, `Đang đọc: "${d.line}"`))))] : el("p", { className: "empty" }, "YouTube chưa có đủ lượt xem để vẽ biểu đồ cho video này."), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"))]);
}

/* ---------- thống kê ---------- */
const RANGES = { 7: "7 ngày", 28: "28 ngày", 90: "90 ngày", 365: "1 năm" }, BLUE = "#338ced", AQUA = "#00a888";
const whole = n => Math.round(n).toLocaleString("vi-VN"), short = n => n >= 1e4 ? new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(n) : whole(n);
const dollars = n => "$" + n.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayName = d => { const [y, m, n] = d.split("-"); return `${+n}/${+m}/${y}`; }, dayShort = d => { const [, m, n] = d.split("-"); return `${+n}/${+m}`; };
const country = code => { try { return new Intl.DisplayNames("vi", { type: "region" }).of(code); } catch { return code; } };
const svg = (tag, props = {}, ...kids) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids.flat().filter(Boolean)); return e; };
const totals = list => list.reduce((a, b) => a + b, 0);
function niceTop(max, money) { if (max <= 0) return money ? 1 : 4; const p = 10 ** Math.floor(Math.log10(max / 4)); let step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(k => k * p * 4 >= max) * p; if (!money) step = Math.max(1, Math.ceil(step)); return step * 4; }
/* Một chuỗi số theo thời gian. points: [{ from, to, value }] */
function chart(points, { label, color, money, bars, show, at }) {
  const say = show || (v => money ? dollars(v) : whole(v)), tick = at || (p => dayShort(p.from)), when = at || (p => p.from === p.to ? dayName(p.from) : `${dayShort(p.from)} - ${dayName(p.to)}`);
  const tip = el("div", { className: "tip", hidden: true }), box = el("div", { className: "plot", tabIndex: 0, role: "img", "aria-label": `${label}: ${points.length ? `${at ? "" : say(totals(points.map(p => p.value))) + " trong kỳ, "}cao nhất ${say(Math.max(...points.map(p => p.value)))}` : "chưa có số liệu"}. Dùng phím mũi tên để xem từng mốc.` });
  let on = -1, move = () => {};
  const paint = () => {
    const W = box.clientWidth, H = 220, top = 12, bottom = 26, max = niceTop(Math.max(0, ...points.map(p => p.value)), money), axis = v => show ? show(v) : money ? (max < 8 ? dollars(v) : "$" + short(v)) : short(v);
    if (!W) return;
    const left = 14 + Math.max(...[0, 1, 2, 3, 4].map(k => axis(max * k / 4).length)) * 7.2, right = 10, slot = (W - left - right) / points.length, x = i => left + slot * (i + .5), y = v => top + (H - top - bottom) * (1 - v / max);
    const text = (t, a, b, anchor) => { const e = svg("text", { x: a, y: b, "text-anchor": anchor }); e.textContent = t; return e; };
    const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor((W - left) / 74)))), line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" L"), wide = Math.max(1, Math.min(24, slot - 2));
    const hair = svg("line", { y1: top, y2: H - bottom, class: "hair", visibility: "hidden" }), dot = svg("circle", { r: 4.5, fill: color, class: "dot", visibility: "hidden" });
    const column = p => { const h = y(0) - y(p.value), r = Math.min(4, wide / 2, h); return h > 0 ? `M${-wide / 2},0 V${-h + r} q0,${-r} ${r},${-r} H${wide / 2 - r} q${r},0 ${r},${r} V0 Z` : ""; };
    const marks = bars ? points.map((p, i) => svg("path", { d: column(p), transform: `translate(${x(i)} ${y(0)})`, fill: color })) : [svg("path", { d: `M${x(0)},${y(0)} L${line} L${x(points.length - 1)},${y(0)} Z`, fill: color, opacity: .12 }), svg("path", { d: "M" + line, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" })];
    const pic = svg("svg", { width: W, height: H, "aria-hidden": "true" }, [0, 1, 2, 3, 4].map(k => [svg("line", { x1: left, x2: W - right, y1: y(max * k / 4), y2: y(max * k / 4), class: "grid" }), text(axis(max * k / 4), left - 8, y(max * k / 4) + 4, "end")]).flat(),
      points.map((p, i) => i % every === 0 && text(tick(p), x(i), H - 8, "middle")), hair, marks, dot);
    box.replaceChildren(pic, tip);
    move = i => {
      on = i; tip.hidden = i < 0; hair.setAttribute("visibility", i < 0 || bars ? "hidden" : "visible"); dot.setAttribute("visibility", i < 0 || bars ? "hidden" : "visible");
      if (bars) marks.forEach((m, k) => m.setAttribute("opacity", i < 0 || k === i ? 1 : .45));
      if (i < 0) return;
      const p = points[i]; hair.setAttribute("x1", x(i)); hair.setAttribute("x2", x(i)); dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(p.value));
      tip.replaceChildren(el("b", {}, say(p.value)), el("span", {}, when(p))); tip.style.left = Math.min(Math.max(x(i), tip.offsetWidth / 2), W - tip.offsetWidth / 2) + "px"; tip.style.top = Math.max(0, y(p.value) - tip.offsetHeight - 12) + "px";
    };
    pic.onpointermove = e => move(Math.min(points.length - 1, Math.max(0, Math.floor((e.clientX - pic.getBoundingClientRect().left - left) / slot))));
    pic.onpointerleave = () => move(-1);
  };
  box.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); move(Math.min(points.length - 1, Math.max(0, on + d))); } }; box.onblur = () => move(-1);
  if (!points.length) return el("p", { className: "empty" }, "Chưa có số liệu trong khoảng này.");
  new ResizeObserver(paint).observe(box);
  return el("div", {}, box, el("details", {}, el("summary", {}, "Xem dạng bảng"), table(["Thời gian", label], points.map((_, i) => points[at ? i : points.length - 1 - i]).map(p => [when(p), say(p.value)]))));
}
const table = (heads, rows) => el("div", { className: "figures" }, el("table", {}, el("thead", {}, el("tr", {}, heads.map(h => el("th", { scope: "col" }, h)))), el("tbody", {}, rows.map(r => el("tr", {}, r.map(c => el("td", {}, c)))))));
/* 1 năm thì gộp theo tuần cho dễ nhìn */
function spans(days, get) { const size = days.length > 100 ? 7 : 1, out = []; for (let i = 0; i < days.length; i += size) { const part = days.slice(i, i + size); out.push({ from: part[0].day, to: part.at(-1).day, value: totals(part.map(get)) }); } return out; }
const meters = (rows, color) => { const max = Math.max(1, ...rows.map(r => r[1])); return el("div", { className: "meters" }, rows.map(([name, value]) => el("div", {}, el("span", {}, name), el("i", {}, el("b", { style: `width:${value / max * 100}%;background:${color}` })), el("span", { className: "num" }, whole(value))))); };
function tile(name, value, now, before) {
  const change = before > 0 ? (now - before) / before * 100 : null;
  return el("div", { className: "tile" }, el("span", {}, name), el("b", {}, value), change !== null && el("span", { className: "hint " + (Math.abs(change) < .5 ? "" : change > 0 ? "up" : "down") }, Math.abs(change) < .5 ? "Bằng kỳ trước" : `${change > 0 ? "▲" : "▼"} ${Math.abs(change).toLocaleString("vi-VN", { maximumFractionDigits: 0 })}% so với kỳ trước`));
}
const reconnect = c => guard(async () => { location.href = (await api("/youtube/connect", "POST", { email: channelOf(c.id)?.plan?.email || "" })).url; });
const PAID = c => c.need ? ["", "Chưa đọc được"] : c.paid ? ["done", "Đã bật kiếm tiền"] : c.paid === false ? ["", "Chưa bật kiếm tiền"] : ["", "Chưa cho xem doanh thu"];
async function statsPage(fresh) {
  document.title = "Thống kê - Xưởng video";
  const days = RANGES[localStorage.range] ? localStorage.range : "28";
  if (!document.querySelector(".stats")) { app.className = ""; app.replaceChildren(topBar("kenh"), el("main", { className: "home stats" }, tubeTabs("thong-ke"), el("h1", {}, "Thống kê YouTube"), el("p", { className: "hint", role: "status" }, "Đang lấy số liệu từ YouTube"))); }
  document.querySelector(".stats").setAttribute("aria-busy", "true");
  [tube] = await Promise.all([api("/youtube"), null]);
  const all = await api(`/stats?days=${days}${fresh ? "&fresh=true" : ""}`);
  if (location.hash !== "#thong-ke") return;
  const one = all.length === 1 ? all[0] : all.find(c => c.id === localStorage.watching), shown = one ? [one] : all, ready = shown.filter(c => !c.need), paid = ready.filter(c => c.paid);
  const sum = (key, part = "total") => totals(ready.map(c => c[part][key])), byDay = {};
  for (const c of ready) for (const d of c.days) { const t = byDay[d.day] ||= { day: d.day, views: 0, earned: 0 }; t.views += d.views; t.earned += d.earned || 0; }
  const line = Object.values(byDay).sort((a, b) => a.day < b.day ? -1 : 1), step = line.length > 100 ? "mỗi tuần" : "mỗi ngày";
  const top = ready.flatMap(c => c.top.map(v => ({ ...v, channel: c.title, cid: c.id }))).sort((a, b) => b.views - a.views).slice(0, 10), places = {};
  for (const c of ready) for (const p of c.countries) places[p.code] = (places[p.code] || 0) + p.views;
  const problem = c => c.need && el("div", { className: "card notice" }, el("div", { className: "grow" }, el("b", {}, c.title), el("p", { className: "hint" }, { scope: "Kênh này nối từ trước khi có mục Thống kê. Nối lại một lần và đánh dấu các quyền xem số liệu, doanh thu.", api: "Dự án Google Cloud chưa bật YouTube Analytics API. Bật xong chờ vài phút rồi bấm Cập nhật.", error: c.error }[c.need])),
    c.need === "api" ? el("a", { className: "link", href: "https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com", target: "_blank", rel: "noopener" }, "Mở trang bật API") : button("tube", "main", reconnect(c), "Nối lại"));
  const steps = c => { const g = c.goal, bar = (name, now, need) => el("div", { className: "goal" }, el("div", { className: "row" }, el("span", { className: "grow" }, name), el("span", { className: "hint" }, `${short(now)} / ${short(need)}`)), el("div", { className: "meter" }, el("i", { style: `width:${Math.min(100, now / need * 100)}%` })));
    return el("article", { className: "card stack" }, el("h3", {}, c.title), bar("Người đăng ký", c.subs, g.subs), bar("Giờ xem video dài, 12 tháng", c.hours_year, g.hours), el("p", { className: "hint" }, "hoặc"), bar("Lượt xem Shorts, 90 ngày", c.shorts_quarter, g.shorts)); };
  const waiting = ready.filter(c => !c.paid), section = (title, ...kids) => el("section", { className: "card stack" }, el("h2", {}, title), ...kids);
  app.className = ""; app.replaceChildren(topBar("kenh"), el("main", { className: "home stats" }, tubeTabs("thong-ke"),
    el("div", { className: "row heads" }, el("h1", { className: "grow" }, "Thống kê YouTube"), all.length > 1 && select({ "": "Tất cả kênh", ...Object.fromEntries(all.map(c => [c.id, c.title])) }, one?.id || "", e => { localStorage.watching = e.target.value; statsPage(); }, { "aria-label": "Kênh" }),
      segment("Khoảng thời gian", RANGES, days, v => { localStorage.range = v; statsPage().catch(e => toast(e.message)); }), button("again", "quiet", guard(() => statsPage(true)), "Cập nhật")),
    !all.length && el("p", { className: "empty" }, "Chưa nối kênh nào. Vào ", el("a", { href: "#kenh" }, "Kênh"), " để nối."),
    shown.map(problem),
    all.length > 0 && weekCard(),
    ready.length > 0 && [el("div", { className: "tiles" }, tile("Doanh thu ước tính", paid.length ? dollars(totals(paid.map(c => c.earned))) : "Chưa có", totals(paid.map(c => c.earned)), totals(paid.map(c => c.earned_before))), tile("Lượt xem", short(sum("views")), sum("views"), sum("views", "before")),
      tile("Giờ xem", short(sum("minutes") / 60), sum("minutes"), sum("minutes", "before")), tile("Người đăng ký mới", whole(sum("gained") - sum("lost")), 0, 0), ready.length === 1 && tile("Xem được trung bình", Math.round(ready[0].total.percent) + "%", ready[0].total.percent, ready[0].before.percent)),
      section(`Lượt xem ${step}`, chart(spans(line, d => d.views), { label: "Lượt xem", color: BLUE })), paid.length > 0 && section(`Doanh thu ước tính ${step}`, chart(spans(line, d => d.earned), { label: "Doanh thu", color: AQUA, money: true, bars: true }))],
    all.length > 0 && !one && section("Từng kênh", table(["Kênh", "Kiếm tiền", "Doanh thu", "Lượt xem", "Người đăng ký", "Video công khai", "Đăng từ tool"], all.map(c => [c.title, el("span", { className: "status" }, el("i", { className: "state " + PAID(c)[0] }), PAID(c)[1]), c.paid ? dollars(c.earned) : "-", c.need ? "-" : whole(c.total.views), c.subs === undefined ? "-" : whole(c.subs), c.videos === undefined ? "-" : whole(c.videos), whole(c.posted)]))),
    one && el("div", { className: "tiles" }, tile("Kiếm tiền", one.need || one.paid === null ? "Chưa rõ" : one.paid ? "Đã bật" : "Chưa bật"), one.subs !== undefined && [tile("Người đăng ký", whole(one.subs)), tile("Tổng lượt xem", short(one.views)), tile("Video công khai", whole(one.videos))], tile("Đăng từ tool", whole(one.posted))),
    ready.length > 0 && el("div", { className: "halves" }, section("Video xem nhiều nhất", top.length ? table(["Video", "Lượt xem", "Xem được", ...(paid.length ? ["Doanh thu"] : []), "Ở lại tới đâu"], top.map(v => [el("div", {}, el("a", { href: "https://youtu.be/" + v.id, target: "_blank", rel: "noopener" }, v.title), !one && all.length > 1 && el("span", { className: "hint" }, v.channel)), whole(v.views), Math.round(v.percent) + "%", ...(paid.length ? [v.earned === null ? "-" : dollars(v.earned)] : []), button(null, "", guard(() => openRetention(v)), "Xem", { "aria-label": "Người xem ở lại tới đâu trong " + v.title })])) : el("p", { className: "empty" }, "Chưa có lượt xem.")),
      section("Người xem ở đâu", Object.keys(places).length ? meters(Object.entries(places).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [country(k), v]), BLUE) : el("p", { className: "empty" }, "Chưa có lượt xem."))),
    waiting.length > 0 && el("section", { className: "stack" }, el("h2", {}, "Đường tới kiếm tiền"), el("p", { className: "hint" }, "Cần đủ người đăng ký và một trong hai mục còn lại. YouTube tính theo lượt hợp lệ nên số trong YouTube Studio có thể thấp hơn. Từ 1/2/2027 mức giờ xem và lượt xem Shorts tăng gấp đôi."), el("div", { className: "goals" }, waiting.map(steps))),
    ready.length > 0 && el("p", { className: "hint" }, `YouTube tính số liệu trễ 2-3 ngày. Doanh thu là ước tính, số cuối cùng nằm trong AdSense. Cập nhật lúc ${new Date(Math.min(...ready.map(c => c.at)) * 1000).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}.`)));
}

/* ---------- báo cáo tuần ---------- */
const MONDAYS = "Tool tự làm báo cáo lúc 8 giờ sáng thứ hai.";
/* Tóm tắt báo cáo mới nhất ở trang Thống kê, tự tải để không bắt cả trang chờ */
function weekCard() {
  const box = el("section", { className: "card stack report" }, el("h2", {}, "Báo cáo tuần"));
  const fill = got => { const r = got.items[0], busy = got.job?.state === "running";
    box.append(r ? el("p", { className: "hint" }, `${r.days}, so với 7 ngày trước đó.`) : el("p", { className: "hint" }, `Chưa có báo cáo nào. ${MONDAYS}`), ...got.brief.map(t => el("p", {}, t)),
      el("div", { className: "row" }, r && button(null, "main", () => location.hash = "thong-ke/" + r.id, "Xem báo cáo"), button("again", "", guard(async () => { if (!busy) await api("/bao-cao", "POST"); location.hash = "thong-ke/tuan"; }), busy ? "Đang làm báo cáo" : "Làm báo cáo ngay"))); };
  api("/bao-cao").then(fill).catch(e => box.append(el("p", { className: "error" }, e.message)));
  return box;
}
function weekOf(c) {
  const part = (title, ...kids) => el("section", { className: "card stack" }, el("h3", {}, title), ...kids), film = v => el("div", {}, el("a", { href: "https://youtu.be/" + v.id, target: "_blank", rel: "noopener" }, v.title), v.posted && el("span", { className: "hint" }, "Đăng " + v.posted));
  const films = list => table(["Video", "Tuần này", "Tuần trước"], list.map(v => [film(v), el("div", {}, v.now, v.change && el("span", { className: "hint" }, v.change)), v.before || "-"]));
  const goals = c.goal.length > 0 && part("Đường tới kiếm tiền", c.goal.map(g => el("div", { className: "goal" }, el("div", { className: "row" }, el("span", { className: "grow" }, g.name), el("span", { className: "hint" }, `${g.now} / ${g.need}`)), el("div", { className: "meter" }, el("i", { style: `width:${g.part}%` })), el("p", { className: "hint" }, g.left === "0" ? "Đã đủ" : `Còn thiếu ${g.left}`))), el("p", { className: "hint" }, "Cần đủ người đăng ký và một trong hai mục còn lại."));
  return el("section", { className: "report" }, el("h2", {}, c.title),
    c.line && el("div", { className: "card notice" }, el("p", { className: "grow" }, c.line), c.fix === "noi" && button("tube", "main", reconnect(c), "Nối lại"), c.fix === "api" && el("a", { className: "link", href: "https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com", target: "_blank", rel: "noopener" }, "Mở trang bật API")),
    c.note && el("p", { className: "warn" }, c.note),
    c.sums.length > 0 && el("div", { className: "tiles" }, c.sums.map(s => el("div", { className: "tile" }, el("span", {}, s.name), el("b", {}, s.now), s.change && el("span", { className: "hint " + (s.good > 0 ? "up" : s.good < 0 ? "down" : "") }, s.change[0].toUpperCase() + s.change.slice(1)), el("span", { className: "hint" }, "Tuần trước " + s.before)))),
    c.tips.length > 0 && part("Việc nên làm tuần này", el("div", { className: "advice" }, c.tips.map(t => el("article", {}, el("p", {}, t.text), el("p", { className: "hint" }, "Dựa vào: " + t.basis)))), el("p", { className: "hint" }, "AI viết gợi ý từ các số trong báo cáo. AI chưa xem video và không biết vì sao số thay đổi.")),
    c.best.length > 0 && part("Xem nhiều nhất", films(c.best)), c.falling.length > 0 && part("Giảm nhiều nhất", films(c.falling)),
    c.leave && part("Người xem bỏ đi ở đâu", el("p", {}, `Trong video xem nhiều nhất tuần, "${c.leave.title}". Tính từ ngày đăng, không riêng tuần này.`), c.leave.drops.length ? el("div", { className: "advice" }, c.leave.drops.map(d => el("article", {}, el("p", {}, el("b", {}, d.at), ` mất ${d.lost} người xem`), d.line && el("p", { className: "hint" }, `Đang đọc: "${d.line}"`)))) : el("p", { className: "hint" }, "YouTube chưa có đủ lượt xem để biết, hoặc không có chỗ nào mất nhiều người.")),
    goals, c.paid && el("p", { className: "hint" }, "Kênh đã bật kiếm tiền. Doanh thu là ước tính, số cuối cùng nằm trong AdSense."));
}
async function weekPage(rid) {
  document.title = "Báo cáo tuần - Xưởng video"; tube = await api("/youtube");
  const here = () => location.hash === "#thong-ke/" + rid, day = d => new Date(d + "T00:00").toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
  const make = guard(async () => { const got = await api("/bao-cao", "POST"); if (rid === "tuan") draw(got); else location.hash = "thong-ke/tuan"; });
  const draw = got => {
    if (!here()) return;
    clearTimeout(poll);
    const { items, job } = got, r = items.find(x => x.id === rid) || items[0], busy = job?.state === "running", problem = job?.state === "failed" ? job.message : got.failed;
    app.className = ""; app.replaceChildren(topBar("kenh"), el("main", { className: "home stats" }, tubeTabs("thong-ke"), el("a", { className: "crumb", href: "#thong-ke" }, icon("back"), "Thống kê"),
      el("div", { className: "row heads" }, el("h1", { className: "grow" }, "Báo cáo tuần"), items.length > 1 && select(Object.fromEntries(items.map(x => ["t" + x.id, x.days])), "t" + r.id, e => { location.hash = "thong-ke/" + e.target.value.slice(1); }, { "aria-label": "Tuần" }), button("again", "", make, "Làm báo cáo ngay", { disabled: busy || !tube.channels.length })),
      r && el("p", { className: "hint" }, `Số liệu từ ${day(r.from)} tới ${day(r.to)}, so với ${day(r.was_from)} tới ${day(r.was_to)}. YouTube tính trễ 2-3 ngày nên những ngày sau đó chưa có trong báo cáo. Ngày tính theo giờ California. Làm lúc ${new Date(r.at * 1000).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}, lần tới ${moment(got.next * 1000)}.`),
      busy && el("div", { className: "card stack", role: "status" }, el("p", {}, job.message), el("div", { className: "meter" + (job.progress ? "" : " idle") }, el("i", { style: `width:${job.progress * 100}%` }))),
      problem && !busy && el("p", { className: "warn", role: "alert" }, problem),
      r ? r.channels.map(weekOf) : !busy && el("p", { className: "empty" }, tube.channels.length ? `Chưa có báo cáo nào. ${MONDAYS}` : ["Chưa nối kênh nào. Vào ", el("a", { href: "#kenh" }, "Kênh"), " để nối."])));
    if (busy) poll = setTimeout(async function again() {
      try { const next = await api("/bao-cao"); if (!here()) return; if (next.job?.state !== "running") { draw(next); return; } const box = document.querySelector("[role=status].card"), bar = box?.querySelector(".meter"); if (bar) { box.firstChild.textContent = next.job.message; bar.classList.toggle("idle", !next.job.progress); bar.firstChild.style.width = next.job.progress * 100 + "%"; } } catch (e) { toast(e.message); }
      if (here()) poll = setTimeout(again, 1500);
    }, 1500);
  };
  draw(await api("/bao-cao")); scrollTo(0, 0);
}

/* ---------- TikTok, tách hẳn với YouTube ---------- */
const accountOf = id => tiktok.accounts.find(a => a.id === id);
const accountList = none => ({ "": none, ...Object.fromEntries(tiktok.accounts.map(a => [a.id, "@" + a.name])) });
function toTikTok(title, source, meant, done) {
  sheet("Xuất cho TikTok", close => {
    const account = select(accountList("Chưa chọn tài khoản"), accountOf(meant) ? meant : tiktok.accounts.length === 1 ? tiktok.accounts[0].id : "");
    return [el("b", {}, title), tiktok.accounts.length > 0 && field("Tài khoản TikTok", account), el("p", { className: "hint" }, "Video và mô tả được đưa vào hàng chờ ở mục TikTok. AI viết mô tả mất khoảng 10-20 giây."),
      el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("save", "Xuất cho TikTok", async () => { const got = await api("/tiktok/posts", "POST", { ...source, account: account.value }); tiktok = await api("/tiktok"); close(); toast(got.note || "Đã đưa vào hàng chờ ở mục TikTok."); await done?.(); }))];
  });
}
function editAccount(a) {
  sheet(a ? "@" + a.name : "Thêm tài khoản TikTok", close => {
    const name = el("input", { value: a?.name || "", maxLength: 60, placeholder: "ten.tai.khoan" }), topic = el("textarea", { rows: 4, maxLength: 2000, value: a?.topic || "", placeholder: "Đoạn truyện ma Việt Nam bằng tiếng Anh, dừng ở lúc gay cấn." });
    return [field("Tên tài khoản, không cần @", name), field("Tài khoản này làm về gì", topic), el("p", { className: "hint" }, "Chỉ để sắp xếp video và viết mô tả đúng chủ đề. Tool không đăng nhập vào TikTok và không hỏi mật khẩu."),
      el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("save", "Lưu", async () => {
        if (!/^@?[\p{L}\p{N}_.]+$/u.test(name.value.trim())) { name.focus(); throw new Error("Tên tài khoản chỉ gồm chữ, số, dấu chấm và gạch dưới."); }
        tiktok = await api("/tiktok/accounts" + (a ? "/" + a.id : ""), a ? "PUT" : "POST", { name: name.value.trim(), topic: topic.value }); close(); drawTikTok(); }))];
  });
}
async function tiktokPage() { document.title = "TikTok - Xưởng video"; tiktok = await api("/tiktok"); drawTikTok(); }
function drawTikTok() {
  const only = accountOf(localStorage.tiktokOnly) ? localStorage.tiktokOnly : "", shown = tiktok.posts.filter(p => !only || p.account === only), y = scrollY;
  const wait = shown.filter(p => !p.posted).reverse().sort((a, b) => (a.due || 1e12) - (b.due || 1e12)), done = shown.filter(p => p.posted).sort((a, b) => b.posted - a.posted);
  const keep = async (p, change) => { tiktok = await api("/tiktok/posts/" + p.id, "PUT", { caption: p.caption, account: p.account, posted: !!p.posted, url: p.url, due: p.due || 0, ...change }); };
  const remove = p => button("trash", "quiet", guard(async () => { if (await confirmed("Xoá khỏi mục TikTok?", p.posted ? "Chỉ xoá trong tool, video trên TikTok vẫn còn." : "Video gốc trong Làm video hoặc Cắt Shorts vẫn còn.", "Xoá")) { tiktok = await api("/tiktok/posts/" + p.id, "DELETE"); drawTikTok(); } }), "", { title: "Xoá", "aria-label": "Xoá " + p.title });
  const card = p => {
    const file = `/api/tiktok/posts/${p.id}.mp4`, caption = el("textarea", { rows: 5, maxLength: 2200, value: p.caption, "aria-label": "Mô tả TikTok", onchange: guard(async () => { p.caption = caption.value; await keep(p, {}); toast("Đã lưu mô tả."); }) });
    return el("article", { className: "clip" }, el("video", { controls: true, preload: "metadata", playsInline: true, src: file }), el("div", { className: "stack" }, el("b", {}, p.title), caption,
      tiktok.accounts.length > 0 && select(accountList("Chưa chọn tài khoản"), p.account, guard(async e => { await keep(p, { account: e.target.value }); drawTikTok(); }), { "aria-label": "Tài khoản TikTok" }),
      remind(p, keep), p.wide && el("p", { className: "warn" }, "Video ngang sẽ hiện nhỏ trên TikTok. Nên dùng bản dọc."),
      el("div", { className: "row" }, button("send", "main", guard(async () => { await navigator.clipboard.writeText(caption.value); window.open("https://www.tiktok.com/tiktokstudio/upload", "_blank", "noopener"); el("a", { href: file + "?tai=true" }).click(); toast("Đã chép mô tả và đang tải video. Kéo file vào trang TikTok rồi dán mô tả."); }), "Mở TikTok để đăng", { title: "Chép mô tả, tải video về và mở trang đăng của TikTok" }), button("check", "", () => markPosted(p, keep), "Đã đăng xong"), el("span", { className: "grow" }), remove(p))));
  };
  app.className = ""; app.replaceChildren(topBar("tiktok"), el("main", { className: "home" }, el("div", { className: "row heads" }, el("h1", { className: "grow" }, "TikTok"), tiktok.accounts.length > 1 && select(accountList("Tất cả tài khoản"), only, e => { localStorage.tiktokOnly = e.target.value; drawTikTok(); }, { "aria-label": "Lọc theo tài khoản" }), button("plus", "", () => editAccount(), "Thêm tài khoản")),
    tiktok.accounts.length > 0 && el("div", { className: "accounts" }, tiktok.accounts.map(a => { const own = tiktok.posts.filter(p => p.account === a.id), out = own.filter(p => p.posted).length; return el("article", { className: "card channel" }, el("div", { className: "row" }, el("h2", { className: "grow" }, el("a", { href: "https://www.tiktok.com/@" + encodeURIComponent(a.name), target: "_blank", rel: "noopener" }, "@" + a.name)), button("gear", "quiet", () => editAccount(a), "", { title: "Sửa", "aria-label": "Sửa @" + a.name }),
      button("trash", "quiet", guard(async () => { if (await confirmed(`Bỏ @${a.name}?`, "Video trong hàng chờ vẫn còn và chuyển về chưa chọn tài khoản.", "Bỏ")) { tiktok = await api("/tiktok/accounts/" + a.id, "DELETE"); drawTikTok(); } }), "", { title: "Bỏ tài khoản", "aria-label": "Bỏ @" + a.name })),
      el("p", { className: a.topic ? "" : "hint" }, a.topic || "Chưa đặt chủ đề."), el("p", { className: "hint" }, `${own.length - out} chờ đăng, ${out} đã đăng`)); })),
    el("section", { className: "library" }, el("h2", {}, "Chờ đăng"), wait.length ? el("div", { className: "clips" }, wait.map(card)) : el("p", { className: "empty" }, "Chưa có video nào. Vào ", el("a", { href: "#cat" }, "Cắt Shorts"), ", bấm Xuất cho TikTok ở đoạn muốn đăng.")),
    done.length > 0 && el("section", { className: "library" }, el("h2", {}, "Đã đăng"), el("ul", { className: "rows" }, done.map(p => el("li", {}, el("div", { className: "grow posted" }, el("b", {}, p.title), el("span", { className: "hint" }, [accountOf(p.account) && "@" + accountOf(p.account).name, new Date(p.posted * 1000).toLocaleDateString("vi-VN")].filter(Boolean).join(", "), p.url && [". ", el("a", { href: p.url, target: "_blank", rel: "noopener" }, "Xem trên TikTok")])),
      button("again", "quiet", guard(async () => { await keep(p, { posted: false }); drawTikTok(); }), "", { title: "Đưa lại hàng chờ", "aria-label": "Đưa lại hàng chờ " + p.title }), remove(p)))))));
  scrollTo(0, y);
}
const remind = (p, keep) => { const now = p.due && p.due * 1000 <= Date.now(), box = whenBox("Nhắc đăng lúc", p.due, t => !t ? "" : t <= Date.now() ? "Tới giờ đăng rồi." : `Tức ${moment(t, "America/New_York")} ở New York.`, guard(async () => { p.due = box.value(); await keep(p, {}); })); box.node.classList.toggle("now", !!now);
  return el("div", { className: "remind" }, box.node, !p.due && button(null, "quiet", guard(async () => { await keep(p, { due: at19("America/New_York") / 1000 }); drawTikTok(); }), "Đặt 19 giờ ở New York")); };
function markPosted(p, keep) {
  sheet("Đã đăng xong", close => { const url = el("input", { type: "url", maxLength: 300, placeholder: "https://www.tiktok.com/@ten/video/..." });
    return [el("b", {}, p.title), field("Đường dẫn bài đăng, không bắt buộc", url), el("div", { className: "row end" }, button(null, "quiet", close, "Đóng"), working("check", "Xong", async () => {
      if (url.value.trim() && !/^https:\/\/([a-z]+\.)?tiktok\.com\/\S*$/.test(url.value.trim())) { url.focus(); throw new Error("Đường dẫn phải là của tiktok.com."); }
      await keep(p, { posted: true, url: url.value.trim() }); close(); drawTikTok(); }))]; });
}

/* ---------- báo tin Telegram ---------- */
const TELLS = { xong: "Video làm xong hoặc đăng xong", loi: "Làm hoặc đăng video bị lỗi", tiktok: "Tới giờ đăng TikTok", duyet: "Video chờ bạn duyệt", canh_bao: "Cảnh báo khác", tuan: "Báo cáo tuần, sáng thứ hai" };
const openTelegram = guard(async () => {
  let t = await api("/telegram"), wait;
  sheet("Báo tin Telegram", close => {
    const body = el("div", { className: "stack" }), out = (url, text) => el("a", { href: url, target: "_blank", rel: "noopener" }, text), shut = () => button(null, "quiet", close, "Đóng");
    const note = el("p", { role: "status" }), say = (text, className = "error") => { note.textContent = text; note.className = className; note.hidden = !text; };
    const act = (name, className, text, fn) => { const b = button(name, className, async () => { say(""); b.disabled = true; try { await fn(); } catch (e) { say(e.message); } finally { b.disabled = false; } }, text); return b; };
    const show = async work => { t = await work; draw(); body.querySelector("input, .main")?.focus(); };
    const leave = (text, why) => act(null, "quiet danger", text, async () => { if (await confirmed(text + "?", why, text)) await show(api("/telegram", "DELETE")); });
    function askToken() {
      const token = el("input", { type: "password", autocomplete: "off", maxLength: 200, placeholder: "123456789:AAH..." });
      return [el("p", {}, "Tool nhắn tin qua một bot của riêng bạn. Tạo bot miễn phí, mất khoảng 2 phút:"),
        el("ol", { className: "steps" }, el("li", {}, "Trong Telegram, mở ", out("https://t.me/BotFather", "@BotFather"), " rồi bấm Start."), el("li", {}, "Gửi ", el("code", {}, "/newbot"), "."),
          el("li", {}, "BotFather hỏi tên bot, gõ gì cũng được, ví dụ Xưởng video."), el("li", {}, "Nó hỏi tiếp username: chữ không dấu, viết liền, kết thúc bằng bot, ví dụ ", el("code", {}, "xuong_video_cua_toi_bot"), ". Báo trùng thì thử tên khác."),
          el("li", {}, "BotFather gửi lại một dòng dạng ", el("code", {}, "123456789:AAH..."), ", đó là token. Chép cả dòng và dán vào đây.")),
        field("Token của bot", token), el("p", { className: "hint" }, "Token như chìa khoá của bot, đừng gửi cho ai. Tool cất trên máy chủ và không hiện lại."),
        el("div", { className: "row end" }, shut(), act(null, "main", "Tiếp tục", () => show(api("/telegram", "PUT", { token: token.value }))))];
    }
    function askChat() {
      const line = el("p", { role: "status" }, "Đang chờ bạn bấm Start..."), people = el("ul", { className: "people" }); let known = "";
      const look = async () => {
        if (!line.isConnected) return;
        try {
          const got = await api("/telegram/chats"), now = JSON.stringify(got);
          if (now !== known) { known = now; people.replaceChildren(...got.map(c => el("li", {}, el("b", { className: "grow" }, c.name), act("check", "", "Đúng là tôi", () => show(api("/telegram/chat", "PUT", { id: c.id })))))); }
          line.className = ""; line.textContent = !got.length ? "Đang chờ bạn bấm Start..." : got.length > 1 ? "Có nhiều người đã nhắn cho bot. Chọn đúng bạn:" : "Đã thấy một người. Có phải bạn không?";
        } catch (e) { line.className = "error"; line.textContent = e.message; }
        wait = setTimeout(look, 3000);
      };
      setTimeout(look);
      return [el("ol", { className: "steps" }, el("li", {}, "Mở ", out("https://t.me/" + t.bot, "@" + t.bot), " trong Telegram."), el("li", {}, "Bấm Start. Không thấy nút Start thì nhắn một chữ bất kỳ."), el("li", {}, "Quay lại đây và xác nhận tên của bạn.")),
        line, people, el("div", { className: "row" }, leave("Dùng bot khác", "Tool quên token đang có, bạn dán token mới."), el("span", { className: "grow" }), shut())];
    }
    function ready() {
      return [el("p", {}, "Đang gửi cho ", el("b", {}, t.chat), " qua ", out("https://t.me/" + t.bot, "@" + t.bot), "."), t.problem && el("p", { className: "warn", role: "status" }, "Lần gửi gần nhất bị lỗi. " + t.problem),
        titled("Báo tin khi", el("div", { className: "tells", role: "group", "aria-label": "Báo tin khi" }, Object.entries(TELLS).map(([k, v]) => el("label", { className: "check" }, el("input", { type: "checkbox", checked: t.kinds[k], onchange: async e => { const box = e.target; try { t = await api("/telegram/kinds", "PUT", { [k]: box.checked }); } catch (err) { box.checked = !box.checked; say(err.message); } } }), v)))),
        el("div", { className: "row" }, leave("Ngắt Telegram", "Tool xoá token và không nhắn nữa. Bot vẫn còn trong Telegram của bạn."), el("div", { className: "row sends" }, shut(), act("send", "main", "Gửi thử", async () => { await show(api("/telegram/test", "POST")); say("Đã gửi. Mở Telegram để xem.", ""); })))];
    }
    function draw() { clearTimeout(wait); say(""); const parts = (!t.bot ? askToken() : !t.chat ? askChat() : ready()).filter(Boolean); body.replaceChildren(...parts.slice(0, -1), note, parts.at(-1)); }
    draw(); return body;
  });
});
document.getElementById("open-telegram").onclick = openTelegram;

/* ---------- khung ---------- */
function waiting() {
  const j = project.job, has = project.scenes.length;
  if (running()) return el("div", { className: "wait" }, el("div", { role: "status" }, has > 0 && shot(project, Math.min(Math.floor((j.progress || 0) * has), has - 1), "ngang"), el("div", { className: "row" }, el("h2", { className: "grow" }, j.message), j.progress > 0 && el("span", { className: "percent" }, Math.round(j.progress * 100) + "%")),
    el("div", { className: "meter" + (j.progress ? "" : " idle") }, el("i", { style: j.progress ? `width:${j.progress * 100}%` : "" })), el("p", { className: "hint" }, j.left > 0 && `Còn ${about(j.left / 60)}. `, "Bạn có thể đóng trang này hoặc làm việc khác, tool vẫn chạy tiếp."),
    book() && ["write", "outline", "render"].includes(j.kind) && !j.posting && el("div", {}, button("close", "", guard(async e => { e.currentTarget.disabled = true; project = await api(`/projects/${project.id}/stop`, "POST"); draw(); watch(); }), "Dừng", { disabled: j.message === "Đang dừng" }))));
  const [title, doing, again] = project.step === "dich" ? ["Chưa dịch xong", "dịch", "Dịch lại"] : ["Chưa có kịch bản", "viết", "Viết lại"];
  return el("div", { className: "wait" }, el("div", {}, el("h2", {}, title), el("p", { className: j ? "error" : "" }, j?.message || `Tool đã bị tắt giữa chừng khi đang ${doing}.`), el("div", {}, button("again", "main", guard(rewrite), again))));
}
function draw() {
  const keep = [".strip", ".side", ".sheet"].map(s => [s, document.querySelector(s)?.scrollTop, document.querySelector(s)?.scrollLeft]), y = scrollY, made = project.scenes.length > 0, ready = made && !running(), stepped = (story() || book()) && project.step !== "dich", shaping = stepped && !made && !running();
  if (stepped && running()) tab = { outline: "content", cast: "cast", write: "script" }[project.job.kind] || "video";
  else if (shaping && tab !== "content") tab = "cast";
  nearby.disconnect(); screen = null; at = Math.min(at, Math.max(project.scenes.length - 1, 0));
  document.title = (project.title || "Video mới") + " - Xưởng video";
  app.className = view === "doc" ? "tall" : "";
  const bar = el("header", { className: "top" }, el("a", { href: "#", className: "brand", title: "Về trang đầu", "aria-label": "Về trang đầu" }, icon("back"), el("img", { src: "icon.svg", alt: "" })),
    el("div", { className: "title" }, ready ? el("input", { value: project.title, "aria-label": "Tên video", oninput: e => { project.title = e.target.value; changed(); } }) : el("b", {}, project.title || "Video mới")),
    (ready || shaping) && el("span", { className: "hint saved", role: "status" }, "Đã lưu"),
    (ready || stepped) && el("div", { className: "tabs", role: "tablist" }, Object.entries(stepped ? STEPS : TABS).map(([k, v], i) => el("button", { type: "button", role: "tab", "aria-selected": tab === k, disabled: tab !== k && (running() || shaping && i > 1), onclick: () => { if (running()) return; stopPlay(); sound?.pause(); tab = k; draw(); } }, stepped && el("span", { className: "no" }, i + 1), k === "cast" && !stepped ? "Giọng" : v))),
    ready ? button("film", "main", askMake, "Làm video") : shaping && book() ? tab === "content" ? button("film", "main", () => { tab = "cast"; draw(); scrollTo(0, 0); }, "Chọn nhân vật", { disabled: project.step === "dan_y" }) : working("film", project.step === "viet" && project.book.draft.length ? "Viết tiếp" : "Viết kịch bản", toScript) : shaping && Object.assign(working("film", "Viết kịch bản", toScript), { disabled: project.step === "doc" && !project.cast.length }));
  const failed = ready && project.job?.state === "failed" && !project.job.seen;
  app.replaceChildren(el("div", { className: "studio" }, bar, !ready && !shaping ? waiting() : tab === "script" ? el("main", { className: "desk" }, strip(), viewer(), inspector()) : el("main", { className: "sheet" }, tab === "content" ? contentTab() : tab === "cast" ? castTab() : videoTab())));
  if (failed) { project.job.seen = true; sheet("Chưa làm xong", close => [el("p", { className: "error" }, project.job.message), el("div", { className: "row end" }, button(null, "main", close, "Đã hiểu"))]); }
  if (ready) warnings();
  for (const [s, top, left] of keep) { const e = document.querySelector(s); if (e && top !== undefined) { e.scrollTop = top; e.scrollLeft = left; } }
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
      const was = project.job.message + project.job.progress; project = p;
      if (was !== p.job.message + p.job.progress || !running()) draw();
    } catch (e) { toast(e.message); }
    watch();
  }, 1000);
}
async function route() {
  clearTimeout(poll); stopPlay(); sound?.pause();
  if (timer) await flush();
  const id = location.hash.slice(1);
  try {
    if (!voices.length) [voices, tube, tiktok, account] = await Promise.all([api("/voices"), api("/youtube"), api("/tiktok"), api("/account"), Stage.ready()]);
    nearby.disconnect();
    if (!id) { project = undefined; await home(); return; }
    if (id.startsWith("thong-ke/")) { project = undefined; await weekPage(id.slice(9)); return; }
    if (id === "thong-ke") { project = undefined; await statsPage(); return; }
    if (id === "binh-luan") { project = undefined; await commentsPage(); return; }
    if (id === "y-tuong") { project = undefined; await ideasPage(); return; }
    if (id === "lich") { project = undefined; await planPage(); return; }
    if (id === "tiktok") { project = undefined; await tiktokPage(); return; }
    if (id === "kenh") { project = undefined; await channelsPage(); return; }
    if (id === "mau") { project = undefined; await samplesPage(); return; }
    if (id.startsWith("mau/")) { project = undefined; sample = await api("/mau/" + id.slice(4)); drawSample(); scrollTo(0, 0); watchSample(); return; }
    if (id === "cat") { project = undefined; await cutsPage(); return; }
    if (id.startsWith("cat/")) { project = undefined; cut = await api("/cuts/" + id.slice(4)); drawCut(); scrollTo(0, 0); watchCut(); return; }
    project = await api("/projects/" + id); if (book()) await needTerms();
    view = project.formats[0]; at = 0; open = null; tab = Object.keys(project.videos).length || project.job?.kind === "render" || project.book?.making.length ? "video" : book() && !project.scenes.length ? "content" : "script";
    draw(); scrollTo(0, 0); watch();
  } catch (e) { app.replaceChildren(topBar(), el("div", { className: "alone" }, el("p", { className: "error" }, e.message), el("a", { href: "#" }, "Về trang đầu"))); }
}

/* ---------- hộp thoại cố định ---------- */
function openAccount() {
  sheet("Tài khoản", close => {
    const input = (label, name, autocomplete) => field(label, el("input", { type: "password", name, autocomplete, required: true, minLength: name === "password" ? 1 : 8, maxLength: 200 }));
    const problem = el("p", { className: "error", role: "alert", hidden: true }), save = el("button", { className: "main" }, "Đổi mật khẩu");
    return [el("form", { onsubmit: async e => {
      e.preventDefault(); const f = e.target; save.disabled = true; problem.hidden = true;
      try {
        if (f.new.value !== f.again.value) throw new Error("Hai lần nhập mật khẩu mới chưa giống nhau.");
        await api("/account", "PUT", { password: f.password.value, new: f.new.value }); close(); toast("Đã đổi mật khẩu. Các máy khác phải đăng nhập lại.");
      } catch (err) { problem.textContent = err.message; problem.hidden = false; } finally { save.disabled = false; }
    } }, el("input", { hidden: true, autocomplete: "username", value: "xuong-video", readOnly: true }), input("Mật khẩu hiện tại", "password", "current-password"), input("Mật khẩu mới, ít nhất 8 ký tự", "new", "new-password"), input("Nhập lại mật khẩu mới", "again", "new-password"), problem,
      el("div", { className: "row" }, button("exit", "quiet", guard(async () => { await saved(); await api("/logout", "POST"); location.href = "/dang-nhap"; }), "Đăng xuất"), el("span", { className: "grow" }), button(null, "quiet", close, "Đóng"), save))];
  });
}
const box = document.getElementById("settings"), form = document.getElementById("settings-form"), problem = document.getElementById("settings-error");
const openSettings = guard(async () => { const s = await api("/settings"); form.endpoint.value = s.endpoint; form.model.value = s.model; form.key.value = ""; form.key.placeholder = s.has_key ? "Đã lưu, để trống nếu không đổi" : ""; problem.hidden = true; box.showModal(); });
form.onsubmit = async e => {
  if (e.submitter?.value !== "save") return;
  e.preventDefault();
  try { await api("/settings", "PUT", { endpoint: form.endpoint.value.trim(), key: form.key.value.trim(), model: form.model.value.trim() }); box.close(); toast("Đã lưu cài đặt AI."); }
  catch (err) { problem.textContent = err.message; problem.hidden = false; }
};
const tubeBox = document.getElementById("youtube"), connectForm = document.getElementById("connect-form"), clientForm = document.getElementById("client-form"), tubeProblem = document.getElementById("youtube-error");
const remote = () => tube.back.startsWith("https:"); // Google chỉ cho client Desktop quay về chính máy đang mở trang
function showTube(client = !tube.ready) {
  if (remote()) document.getElementById("client-kind").replaceChildren("tạo client loại Web application, dán địa chỉ này vào Authorized redirect URIs: ", el("code", {}, tube.back));
  connectForm.hidden = client; clientForm.hidden = !client; tubeProblem.hidden = true;
  document.getElementById("change-client").hidden = client;
  document.getElementById("channels").replaceChildren(...tube.channels.map(c => el("li", {}, el("b", { className: "grow" }, c.title), button(null, "quiet danger", guard(async () => {
    if (!await confirmed(`Ngắt kênh ${c.title}?`, "Tool sẽ không đăng lên kênh này nữa. Video đã đăng vẫn còn.", "Ngắt")) return;
    tube = await api("/youtube/" + encodeURIComponent(c.id), "DELETE"); showTube(); if (project) draw(); else if (location.hash.startsWith("#cat/")) drawCut();
  }), "Ngắt"))));
}
const tubeTry = fn => async e => { e.preventDefault(); try { await fn(); } catch (err) { tubeProblem.textContent = err.message; tubeProblem.hidden = false; } };
async function openTube() { try { tube = await api("/youtube"); } catch (e) { toast(e.message); return; } showTube(); tubeBox.showModal(); }
document.getElementById("close-youtube").onclick = () => tubeBox.close();
document.getElementById("change-client").onclick = () => showTube(true);
document.getElementById("close-pictures").onclick = () => document.getElementById("pictures").close();
clientForm.onsubmit = tubeTry(async () => {
  let c;
  try { c = JSON.parse(await clientForm.file.files[0].text())[remote() ? "web" : "installed"]; } catch { }
  if (!c?.client_id) throw new Error(`Hãy chọn file JSON của client loại ${remote() ? "Web application" : "Desktop app"}.`);
  tube = await api("/youtube", "PUT", { id: c.client_id, secret: c.client_secret }); clientForm.reset(); showTube();
});
connectForm.onsubmit = tubeTry(async () => { if (timer) await flush(); location.href = (await api("/youtube/connect", "POST", { email: connectForm.email.value.trim() })).url; });
addEventListener("hashchange", route);
addEventListener("beforeunload", e => { if (timer) { flush(); e.preventDefault(); } });
route();
