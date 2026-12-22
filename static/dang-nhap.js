const form = document.getElementById("login"), input = form.password, problem = document.getElementById("problem"), go = document.getElementById("go"), show = document.getElementById("show");
show.onclick = () => { const on = input.type === "password"; input.type = on ? "text" : "password"; show.textContent = on ? "Ẩn" : "Hiện"; show.setAttribute("aria-pressed", on); input.focus(); };
form.onsubmit = async e => {
  e.preventDefault(); go.disabled = true; go.textContent = "Đang mở"; problem.textContent = "";
  let text = "Không kết nối được máy chủ. Hãy thử lại.";
  try {
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: input.value }) });
    if (r.ok) { location.replace("/" + location.hash); return; }
    const { detail } = await r.json(); if (typeof detail === "string") text = detail;
  } catch { }
  problem.textContent = text; go.disabled = false; go.textContent = "Đăng nhập"; input.select(); act("lo", "om_dau");
};

/* Cảnh bên cạnh: người que chờ trước nhà trong đêm mưa, ôm đầu khi nhập sai. */
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let draw, from, back;
function act(mood, move) {
  const beat = (who, pos, doing, face) => ({ who, line: 1, do: doing, pos, mood: face, talk: false, icon: "" });
  const film = { style: "nguoi_que", theme: "vang", lang: "vi", host: "khong", art: {}, cast: [{ name: "a", look: "nam", shirt: "vang" }, { name: "b", look: "nu", shirt: "do" }],
    scenes: [{ place: "biet_thu", light: "dem", weather: "mua", heading: "", items: [], source: "", lines: [" "], beats: [beat("a", 2, move, mood), beat("b", 4, "dung", mood === "lo" ? "bat_ngo" : "vui")] }] };
  const s = Stage.scene(film, 0, "ngang"); draw = s.draw; from = performance.now();
  document.getElementById("scene").replaceChildren(s.svg);
  clearTimeout(back); if (mood === "lo") back = setTimeout(() => act("vui", "vay"), 3500);
}
Stage.ready().then(() => {
  act("vui", "vay");
  if (!still) requestAnimationFrame(function run() { if (!document.hidden) draw(1 + (performance.now() - from) / 1000); requestAnimationFrame(run); });
});
