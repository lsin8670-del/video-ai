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
  problem.textContent = text; go.disabled = false; go.textContent = "Đăng nhập"; input.select();
};
