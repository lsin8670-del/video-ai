"""Khẩu hình theo lời nói: chữ thành âm, canh giờ từng âm theo tiếng đã đọc, rồi độ mở và dáng môi của từng khung hình.

Hai bộ giọng không cho biết giờ của từng âm, nên canh lại từ chính tiếng cuối cùng bằng một mô hình âm nhỏ (am/*.npz, xem am/hoc.py). Chạy bằng CPU, mỗi câu vài chục mili giây."""
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

import numpy as np
import soxr

import writer
from voice import SR

FPS = 30
AM = Path(__file__).parent / "am"
FAST = .5                                            # miệng mở thêm nhiều nhất bao nhiêu mỗi khung hình
RATE, HOP, WIN, SIZE = 16000, 160, 400, 512          # mô hình âm nghe ở 16 kHz, mỗi khung 10 ms

# Dáng môi: (mở 0-1, bề ngang -1 chúm tới 1 bẹt, môi dưới chạm răng, đầu lưỡi). Chỉ các dáng này được vẽ và có trong bảng mẫu.
SHAPES = {"nghi": (0, 0, 0, 0), "dong": (0, -.1, 0, 0), "rang": (.12, .15, 1, 0), "tron": (.42, -.85, 0, 0), "bet": (.34, .8, 0, 0), "mo": (.95, .1, 0, 0), "luoi": (.26, .25, 0, 1)}


def _phones():
    """Âm -> (dáng, mở, ngang, răng, lưỡi, nặng). Nặng là sức kéo các âm bên cạnh về dáng của mình."""
    rows = {
        "dong": {"m b p": (0, -.1, 3)},
        "rang": {"f v": (.12, .15, 2.6)},
        "tron": {"u ʊ": (.24, -1, 1.3), "o": (.42, -.85, 1.3), "ɔ ɒ": (.62, -.6, 1.2), "w": (.14, -1, 1.3)},
        "bet": {"i ɪ ᵻ": (.24, .9, 1), "y": (.26, .5, 1), "e": (.4, .75, 1), "ɛ": (.55, .6, 1), "æ": (.74, .45, 1), "j": (.2, .7, .5)},
        "mo": {"a A": (.95, .1, 1.1), "ɑ": (.95, -.1, 1.1), "ʌ ɐ": (.66, .1, 1), "ə E ɜ ɚ": (.5, .05, 1)},
        "luoi": {"t d ɗ n l ɾ θ ð": (.24, .25, .5), "s z": (.14, .5, .8), "ʃ ʒ C J ɹ": (.18, -.45, .8), "c ɲ": (.22, .5, .4), "k ɡ g x ɣ ŋ h ʔ q r": (.3, .1, .15)},
    }
    out = {}
    for shape, group in rows.items():
        for names, (mo, ngang, nang) in group.items():
            for p in names.split():
                out[p] = (shape, mo, ngang, float(shape == "rang"), float(p in "tdɗnlɾθð"), nang)
    return out


PHONES = _phones()
JOIN = {"tʃ": "C", "dʒ": "J", "əː": "E", "aː": "A"}   # hai ký hiệu của một âm


def sounds(text, lang, british=False):
    """Lời đọc thành các từ, mỗi từ là danh sách âm. Dùng đúng bộ đổi chữ ra âm của hai bộ giọng, nên số và chữ viết tắt cũng khớp."""
    if not re.search(r"\w", text):
        return []
    if lang == "vi":
        from vieneu_utils.phonemize_text import phonemize_text_with_emotions
        ipa = phonemize_text_with_emotions(text).replace("ɜ", "")            # trong tiếng Việt đây là dấu thanh
    else:
        plain = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).replace("đ", "d").replace("Đ", "D")
        ipa = _english().phonemize(plain, "en-gb" if british else "en-us")
    for two, one in JOIN.items():
        ipa = ipa.replace(two, one)
    words = ([p for p in unicodedata.normalize("NFD", w) if p in PHONES] for w in (ipa if lang == "vi" else ipa.replace("-", " ")).split())      # bộ âm Việt viết anh, ách thành e-ɲ, e-c
    return [w for w in words if w]


@lru_cache(1)
def _english():
    from kokoro_onnx.tokenizer import Tokenizer
    return Tokenizer()


# ---------- canh giờ ----------
@lru_cache(1)
def _bank():
    mel, hz = lambda f: 2595 * np.log10(1 + f / 700), lambda m: 700 * (10 ** (m / 2595) - 1)
    at = np.floor((SIZE + 1) * hz(np.linspace(mel(60), mel(7600), 28)) / RATE).astype(int)
    bank = np.zeros((26, SIZE // 2 + 1))
    for row, a, b, c in zip(bank, at, at[1:], at[2:]):
        row[a:b + 1], row[b:c + 1] = np.linspace(0, 1, b - a + 1), np.linspace(1, 0, c - b + 1)
    return bank.T, np.cos(np.pi * np.arange(13)[:, None] * (np.arange(26) + .5) / 26).T


def feats(a):
    """39 số cho mỗi 10 ms tiếng, đã trừ khác biệt giữa các giọng."""
    x = soxr.resample(a, SR, RATE)
    x = np.pad(np.append(x[:1], x[1:] - .97 * x[:-1]), (WIN // 2, WIN))
    frames = x[np.arange(WIN) + HOP * np.arange((len(x) - WIN) // HOP)[:, None]] * np.hamming(WIN)
    bank, turn = _bank()
    c = np.log(np.abs(np.fft.rfft(frames, SIZE)) ** 2 @ bank + 1e-7) @ turn
    c = (c - c.mean(0)) / (c.std(0) + 1e-3)
    slope = lambda c: sum((np.roll(c, -k, 0) - np.roll(c, k, 0)) * k for k in (1, 2)) / 10
    return np.hstack([c, slope(c) * 2, slope(slope(c)) * 3])


def chain(words):
    """Các bước phải đi qua theo thứ tự: mỗi âm ba bước, giữa hai từ có thể lặng. Kèm bước nào được nhảy qua chỗ lặng để tới."""
    steps, skip = [("_", 0)], [False]
    for w in words:
        for i, p in enumerate(w):
            steps += [(p, k) for k in range(3)]
            skip += [not i, False, False]
        steps.append(("_", 0))
        skip.append(False)
    return steps, np.array(skip)


def score(F, model, steps):
    """Từng khung hợp với từng bước tới đâu."""
    out, known = np.empty((len(F), len(steps))), {}
    for j, s in enumerate(steps):
        if s not in known:
            mu, iv, g = model[s if s in model else ("E" if ("E", 0) in model else "ə", s[1])]
            q = g - .5 * ((F[:, None] - mu) ** 2 * iv).sum(2)
            top = q.max(1)
            known[s] = top + np.log(np.exp(q - top[:, None]).sum(1))
        out[:, j] = known[s]
    return out


def walk(L, skip):
    """Đường đi hợp nhất (Viterbi): mỗi khung ở bước nào."""
    T, S = L.shape
    best, back = np.full(S, -1e9), np.zeros((T, S), np.int8)
    best[:2] = L[0, :2]
    for t in range(1, T):
        ways = np.stack([best, np.r_[-1e9, best[:-1]], np.where(skip, np.r_[-1e9, -1e9, best[:-2]], -1e9)])
        back[t] = ways.argmax(0)
        best = ways.max(0) + L[t]
    s = S - 1 if best[-1] >= best[-2] else S - 2
    path = np.zeros(T, int)
    for t in range(T - 1, -1, -1):
        path[t] = s
        s -= int(back[t, s])
    return path, float(best[path[-1]])


@lru_cache(2)
def model(lang):
    d = np.load(AM / f"{lang}.npz")
    cut = np.r_[0, np.cumsum(d["count"])]
    return {(n[0], int(n[1])): (d["mu"][a:b].astype(float), d["iv"][a:b].astype(float), d["g"][a:b].astype(float)) for n, a, b in zip(d["name"], cut, cut[1:])}


def _level(a, low=0, high=SR // 2):
    """Độ to từng 5 ms trong một dải tần, tính bằng dB."""
    wide, step = 960, SR // 200
    x = np.pad(a, (wide // 2, wide))
    s = np.abs(np.fft.rfft(x[np.arange(wide) + step * np.arange(-(-len(a) // step))[:, None]] * np.hanning(wide))) ** 2
    hz = np.fft.rfftfreq(wide, 1 / SR)
    return 10 * np.log10(s[:, (hz >= low) & (hz <= high)].sum(1) + 1e-6)


def dip(level, a, b):
    """Giây mà giọng hụt hẳn giữa hai mốc a, b, None nếu không có chỗ hụt rõ."""
    i, j = max(int(a * 200), 0), min(int(b * 200) + 1, len(level))
    if j - i < 8:
        return None
    k = int((level[i:j] + .6 * np.abs(np.arange(j - i) - (j - i) / 2)).argmin())     # âm tắc bên cạnh cũng làm hụt giọng, nên ưu tiên chỗ gần giữa
    deep = min(level[i:i + k + 1].max(), level[i + k:j].max()) - level[i + k]
    if deep < 6 or not 2 < k < j - i - 3:
        return None
    flat = i + np.flatnonzero(level[i:j] < level[i + k] + 2)         # đáy phẳng thì lấy giữa đáy
    return float(flat[np.abs(flat - i - k) <= 8].mean() + .5) / 200


def align(a, words, lang):
    """Giờ của từng âm trong tiếng a: [(âm, từ thứ mấy, giây đầu, giây cuối)]. Chỗ không có trong danh sách là lặng."""
    steps, skip = chain(words)
    F = feats(a)
    if len(F) < len(steps) + 2:                       # đọc quá nhanh so với chữ: chia đều
        flat = [(p, i) for i, w in enumerate(words) for p in w]
        each = len(a) / SR / len(flat)
        return [(p, i, n * each, (n + 1) * each) for n, (p, i) in enumerate(flat)]
    path, out, j = walk(score(F, model(lang), steps), skip)[0], [], 1
    for i, w in enumerate(words):
        for p in w:
            at = np.flatnonzero((path >= j) & (path < j + 3))
            out.append((p, i, at[0] / 100, (at[-1] + 1) / 100))
            j += 3
        j += 1
    return out


# ---------- từng khung hình ----------
def track(a, text, lang, british=False, at=0, speed=1):
    """Môi của một câu theo từng khung hình: 0 là ngậm miệng nghỉ, còn lại [mở, ngang, răng, lưỡi]. text là lời đọc hoặc các âm đã tách.

    at: câu bắt đầu sau khung đầu tiên bao nhiêu giây, speed: trong phim tiếng này chạy nhanh lên bao nhiêu lần."""
    frames = int(np.ceil((len(a) / SR / speed + at) * FPS - 1e-6))
    words = sounds(text, lang, british) if isinstance(text, str) else text
    loud = _level(a, 80, 8000)
    if not words or loud.max() < -20:
        return [0] * frames
    on = np.flatnonzero(loud > np.percentile(loud, 95) - 32)
    begin, end = on[0] / 200, (on[-1] + 1) / 200
    grid = np.arange(len(loud))                       # mỗi ô 5 ms
    sums, pull, closed, talking = np.zeros((4, len(grid))), np.zeros(len(grid)), [], np.zeros(len(grid), bool)
    voiced = _level(a, 300, 3500)
    for p, _, x, y in align(a, words, lang):
        shape, *want, weight = PHONES[p]
        if shape == "dong":                           # môi khép đúng chỗ giọng hụt, nếu nghe ra được
            low = dip(voiced, x - .06, y + .06)
            if low is not None and abs(low - (x + y) / 2) < .07:
                x, y = low - (y - x) / 2, low + (y - x) / 2
            closed.append((x, y))
        x, y = max(x, begin), min(y, end)
        i, j = int(round(x * 200)), max(int(round(y * 200)), int(round(x * 200)) + 1)
        talking[i:j] = True
        sums[:, i:j], pull[i:j] = np.array(want)[:, None] * weight, weight
    quiet = np.flatnonzero(np.diff(np.r_[0, loud <= np.percentile(loud, 95) - 32, 0]))
    for i, j in quiet.reshape(-1, 2):
        if j - i >= 28:                               # lặng từ 140 ms là nghỉ, không phải phụ âm tắc
            talking[i:j] = False
    gaps = np.flatnonzero(np.diff(np.r_[1, talking, 1]))
    for i, j in gaps.reshape(-1, 2):
        if j - i < 20 and i and j < len(grid):        # kẽ ngắn giữa hai từ thì môi đi thẳng sang âm sau
            talking[i:j] = True
        else:
            sums[:, i:j], pull[i:j] = 0, 1
    blur = np.hanning(19)
    near = np.stack([np.convolve(np.pad(r, 9, mode="edge"), blur, "valid") for r in [*sums, pull]])
    mo, ngang, rang, luoi = near[:4] / np.maximum(near[4], 1e-6)
    heavy = np.convolve(np.pad(loud, 6, mode="edge"), np.ones(13) / 13, "valid")
    mo = mo * np.clip(1.1 + (heavy - np.percentile(heavy, 90)) / 26, .5, 1.12)
    mid = ((np.arange(frames) + .5) / FPS - at) * speed   # hình đứng yên suốt một khung, nên đo ở giữa khung
    spot = np.clip((mid * 200).astype(int), 0, len(grid) - 1)
    shut, rest = np.zeros(frames, bool), (mid < begin - 1 / FPS) | (mid > end + 1 / FPS) | ~np.array([talking[max(i - 6, 0):i + 7].any() for i in spot])
    for x, y in closed:
        shut |= (mid >= x) & (mid <= y)
        shut[np.argsort(np.abs(mid - (x + y) / 2), kind="stable")[:2]] = True
    open_ = np.where(shut | rest, 0, np.clip(np.maximum(mo[spot], .03 * talking[spot]), 0, 1))
    for way in (range(1, frames), range(frames - 2, -1, -1)):   # hàm không há, không ngậm nhanh hơn mắt theo kịp
        for n in way:
            open_[n] = min(open_[n], open_[n - way.step] + FAST)
    row = lambda n, i: [round(float(open_[n]), 2), round(float(ngang[i]), 2), *(0 if shut[n] else round(float(x[i]), 2) for x in (rang, luoi))]
    return [0 if rest[n] else row(n, i) for n, i in enumerate(spot)]


# ---------- trong phim ----------
def wanted(project, scene):
    """Các câu có người nói thấy được trên hình. Phim tóm tắt tác phẩm có lời thoại thì luôn khớp môi, hai kiểu kia khi project có lips."""
    lines = range(1, len(scene["lines"]) + 1)
    if project["style"] == "van_hoc":
        return {x["line"] for x in scene.get("says", [])}
    if not project.get("lips"):
        return set()
    return {n for n in lines if writer.who(scene, n)} if project["style"] == "nguoi_que" else {*lines} if project["host"] != "khong" else set()


def marks(project):
    """Phần khớp môi trong dấu của video. Đang tắt thì bỏ, để video cũ vẫn khớp."""
    return [["khop moi"]] if project.get("lips") else []
