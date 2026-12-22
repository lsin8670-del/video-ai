"""Làm một video thật mỗi kiểu qua tool đang chạy, để thử bản cài trên máy trắng."""
import json
import subprocess
import time
import urllib.request
from pathlib import Path

URL = "http://127.0.0.1:8765"
DATA = Path(__file__).parent.parent / "data"


def call(path, body=None):
    r = urllib.request.Request(URL + path, body and json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(r, timeout=30) as f:
        return f.read()


def scene(**more):
    return {"heading": "Thử máy mới", "icon": "", "mood": "vui", "items": [], "source": "", "lines": ["Xin chào, tool đã chạy được."], **more}


BASE = {"created": time.time(), "content": "Thử trên máy mới.", "lang": "vi", "length": "ngan", "theme": "vang", "voice": "Mai Anh", "platform": "youtube", "host": "nu",
        "formats": ["ngang"], "tone": "gan_gui", "caption": "", "title": "Thử", "description": "", "tags": [], "say": [], "videos": {}}
beat = {"who": "Minh", "line": 1, "do": "vay", "pos": 3, "mood": "vui", "talk": True, "icon": ""}
FILMS = {
    "000000000001": {**BASE, "style": "so_do", "scenes": [scene(kind="so_lon", items=[{"label": "điểm", "value": 10, "suffix": "", "note": "", "icon": "", "line": 1}])]},
    "000000000002": {**BASE, "style": "nguoi_que", "cast": [{"name": "Minh", "look": "nam", "shirt": "xanh", "voice": "Thanh Bình"}],
                     "scenes": [scene(place="pho", light="ngay", weather="mua", beats=[beat])]},
}
for pid, film in FILMS.items():
    (DATA / pid).mkdir(parents=True, exist_ok=True)
    (DATA / pid / "project.json").write_text(json.dumps({"id": pid, **film}))
for _ in range(60):
    try:
        call("/")
        break
    except OSError:
        time.sleep(1)
for pid in FILMS:
    call(f"/api/projects/{pid}/render", {"formats": ["ngang"], "post": None})
    while (p := json.loads(call(f"/api/projects/{pid}")))["job"]["state"] == "running":
        time.sleep(2)
    assert p["job"]["state"] == "done", p["job"]
    out = DATA / pid / "ngang.mp4"
    print(pid, subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height,duration", "-of", "compact", out], check=True, capture_output=True, text=True).stdout)
    assert p["videos"]["ngang"]["seconds"] > 1
