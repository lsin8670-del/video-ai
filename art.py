"""Tìm hình minh hoạ theo emoji, thêm vài hình máy móc mà bộ emoji không có."""
import json
import re
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).parent
SET = ROOT / "node_modules" / "@iconify-json" / "fluent-emoji-flat"

# Hình tự vẽ, cùng khung 32x32 với bộ Fluent Emoji.
OWN = {
    "server": ("Máy chủ", '<rect x="5" y="3" width="22" height="26" rx="3" fill="#433b6b"/><g fill="#636a9c"><rect x="7.5" y="6" width="17" height="5.6" rx="1.4"/><rect x="7.5" y="13.2" width="17" height="5.6" rx="1.4"/><rect x="7.5" y="20.4" width="17" height="5.6" rx="1.4"/></g><g fill="#00d26a"><circle cx="10.4" cy="8.8" r="1.2"/><circle cx="10.4" cy="16" r="1.2"/></g><circle cx="10.4" cy="23.2" r="1.2" fill="#f9c23c"/><path d="M14 8.8h8M14 16h8M14 23.2h8" stroke="#d3d3d3" stroke-width="1.2" stroke-linecap="round"/>'),
    "hdd": ("Ổ cứng", '<rect x="6" y="2" width="20" height="28" rx="3" fill="#9b9b9b"/><rect x="8" y="4" width="16" height="24" rx="2" fill="#d3d3d3"/><circle cx="16" cy="13" r="7.4" fill="#f3f3f3"/><circle cx="16" cy="13" r="7.4" fill="none" stroke="#9b9b9b" stroke-width=".8"/><circle cx="16" cy="13" r="2.4" fill="#636363"/><path d="M22 25.5 17.6 15.2" stroke="#433b6b" stroke-width="2" stroke-linecap="round"/><circle cx="22" cy="25" r="1.9" fill="#433b6b"/><rect x="10" y="23.4" width="6" height="2.4" rx=".8" fill="#00a6ed"/>'),
    "hdd-hong": ("Ổ cứng hỏng", '<rect x="6" y="2" width="20" height="28" rx="3" fill="#7a7a7a"/><rect x="8" y="4" width="16" height="24" rx="2" fill="#b4b4b4"/><circle cx="16" cy="13" r="7.4" fill="#d8d8d8"/><circle cx="16" cy="13" r="2.4" fill="#636363"/><path d="M22 25.5 17.6 15.2" stroke="#433b6b" stroke-width="2" stroke-linecap="round"/><path d="m7 7 18 18M25 7 7 25" stroke="#f8312f" stroke-width="4" stroke-linecap="round"/>'),
    "database": ("Cơ sở dữ liệu", '<path d="M5 7v18c0 2.8 4.9 5 11 5s11-2.2 11-5V7z" fill="#0074ba"/><path d="M5 13c0 2.8 4.9 5 11 5s11-2.2 11-5v3c0 2.8-4.9 5-11 5S5 18.8 5 16zm0 7c0 2.8 4.9 5 11 5s11-2.2 11-5v2.600c0 2.8-4.9 5-11 5s-11-2.2-11-5z" fill="#00a6ed"/><ellipse cx="16" cy="7" rx="11" ry="5" fill="#8fd6f8"/>'),
    "network": ("Mạng", '<path d="M16 8v8M16 16 7 24M16 16l9 8" stroke="#636363" stroke-width="2"/><circle cx="16" cy="16" r="4.2" fill="#f9c23c"/><circle cx="16" cy="6" r="4" fill="#00a6ed"/><circle cx="6.5" cy="25" r="4" fill="#00d26a"/><circle cx="25.5" cy="25" r="4" fill="#f8312f"/>'),
    "chip": ("Chip", '<path d="M11 2v28M16 2v28M21 2v28M2 11h28M2 16h28M2 21h28" stroke="#f9c23c" stroke-width="1.8"/><rect x="6" y="6" width="20" height="20" rx="3" fill="#1c8a5c"/><rect x="11" y="11" width="10" height="10" rx="1.5" fill="#212121"/><path d="M13.5 14h5" stroke="#9b9b9b" stroke-width="1.2" stroke-linecap="round"/>'),
}
# Hình hay dùng, bày sẵn trong bảng chọn.
COMMON = ("💻 📱 🖥️ ☁️ 🔒 🔑 🛡️ ⚠️ ✅ ❌ ⏰ ⏳ 📅 💰 💵 💳 📈 📉 📊 🏠 🏢 🏭 🏥 🏫 🏦 🛒 📦 🚚 🚗 🏍️ ✈️ 🚀 🌍 🌳 🌱 ☀️ 🌧️ 🔥 💧 ⚡ "
          "💡 📚 📄 📝 ✉️ 💬 📢 🔍 ⚙️ 🔧 🤖 🧠 ❤️ 💊 💉 🍜 ☕ 🎯 🏆 🎁 ⚖️ 🤝 👥 👨‍👩‍👧 👨‍💻 👩‍💼 👷 👩‍🏫 👩‍⚕️ 🧑‍🌾 📷 🎬 🎵 🎮 🔋 🧪 🌡️ 🧱 🗑️ 🔔").split()


@lru_cache(1)
def _icons():
    chars = json.loads((SET / "chars.json").read_text())
    icons = json.loads((SET / "icons.json").read_text())["icons"]
    return {code: icons[name]["body"] for code, name in chars.items() if name in icons}


def body(icon):
    """Phần thân SVG 32x32 của một hình, None nếu không có."""
    if icon in OWN:
        return OWN[icon][1]
    code = "-".join(f"{ord(c):x}" for c in icon)
    found = _icons().get(code) or _icons().get(re.sub(r"-?fe0f", "", code))
    if found and 'id="' in found:  # tránh trùng id khi nhiều hình nằm chung một trang
        found = re.sub(r'id="([^"]+)"', rf'id="{code}-\1"', found)
        found = re.sub(r"url\(#([^)]+)\)", rf"url(#{code}-\1)", found)
        found = re.sub(r'href="#([^"]+)"', rf'href="#{code}-\1"', found)
    return found


def known(icon):
    icon = str(icon or "").strip()[:30]
    return icon if icon and body(icon) else ""


def used(scenes):
    return {i: body(i) for s in scenes for i in [s.get("icon"), *(x["icon"] for x in [*s["items"], *s.get("beats", [])])] if i}


def gallery():
    return [{"icon": i, "name": OWN[i][0], "body": body(i)} for i in OWN] + [{"icon": i, "name": "", "body": body(i)} for i in COMMON if body(i)]
