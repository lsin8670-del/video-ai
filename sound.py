"""Tiếng động cho kiểu người que. Tự tổng hợp nên không vướng bản quyền."""
import json
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np

from voice import SR

ROOT = Path(__file__).parent


def _noise(seconds, low, high, seed=1):
    """Tiếng ồn chỉ giữ dải tần low-high Hz, biên độ lớn nhất bằng 1."""
    n = int(seconds * SR)
    f = np.fft.rfft(np.random.default_rng(seed).standard_normal(n))
    hz = np.fft.rfftfreq(n, 1 / SR)
    f *= 1 / (1 + (low / np.maximum(hz, 1)) ** 4) / (1 + (hz / high) ** 4)
    x = np.fft.irfft(f, n)
    return x / np.abs(x).max()


def _time(seconds):
    return np.arange(int(seconds * SR)) / SR


@lru_cache(None)
def one(kind, seed=0):
    """Tiếng ngắn, kêu một lần."""
    if kind == "buoc":
        t = _time(.13)
        return .10 * np.exp(-t * 42) * (_noise(.13, 60, 420, seed) + .5 * np.sin(2 * np.pi * 85 * t))
    if kind == "nga":
        t = _time(.5)
        return .34 * np.exp(-t * 13) * (_noise(.5, 30, 260, 3) + np.sin(2 * np.pi * 62 * t))
    if kind == "giat":
        t = _time(.8)
        return .10 * np.exp(-t * 5) * np.minimum(t * 200, 1) * sum(np.sin(2 * np.pi * f * t) for f in (311, 440, 622)) / 1.6
    if kind == "hien":
        t = _time(2)
        return .10 * np.sin(np.pi * t / 2) ** 2 * (.8 * _noise(2, 250, 900, 4) + .5 * np.sin(2 * np.pi * (520 * t + 1.4 * np.sin(2 * np.pi * 5 * t))))
    if kind == "sam":
        t = _time(3.6)
        return .42 * np.minimum(t * 14, 1) * np.exp(-t * 1.1) * _noise(3.6, 25, 170, 5) * (.7 + .3 * np.sin(t * 9))
    if kind == "bip":
        t = _time(.16)
        return .045 * np.sin(np.pi * t / .16) * np.sin(2 * np.pi * 880 * t)
    raise KeyError(kind)


def bed(kind, seconds):
    """Tiếng nền kéo dài hết cảnh."""
    t = _time(seconds)
    if kind == "mua":
        x = .035 * _noise(seconds, 500, 5200, 6) + .02 * _noise(seconds, 90, 400, 7)
    elif kind == "de":
        x = .006 * np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0) * (t % 1.1 < .45)
    elif kind == "may":
        x = .012 * _noise(seconds, 90, 700, 8)
    else:
        raise KeyError(kind)
    fade = min(.4, seconds / 2)
    return x * np.clip(np.minimum(t, seconds - t) / fade, 0, 1)


def track(project, timings, fmt, length):
    """Dải tiếng động dài length mẫu. Thời điểm lấy từ story.js nên luôn khớp với hình."""
    code = "globalThis.window = globalThis; require(process.argv[1]); let s = ''; process.stdin.on('data', d => s += d).on('end', () => console.log(JSON.stringify(Story.sounds(...JSON.parse(s)))))"
    slim = [{k: t[k] for k in ("starts", "ends", "frames")} for t in timings]
    r = subprocess.run(["node", "-e", code, str(ROOT / "stage/story.js")], input=json.dumps([{"cast": project["cast"], "scenes": project["scenes"]}, slim, fmt]),
                       capture_output=True, text=True, check=True)
    out = np.zeros(length, np.float32)  # video 20 phút dài gần 60 triệu mẫu
    for n, s in enumerate(json.loads(r.stdout)):
        a = bed(s["kind"], s["len"]) if "len" in s else one(s["kind"], n % 5 if s["kind"] == "buoc" else 0)
        i = int(s["at"] * SR)
        out[i:i + len(a)] += a[:max(length - i, 0)]
    return out
