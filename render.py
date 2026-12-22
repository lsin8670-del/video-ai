"""Dựng video từ kịch bản: giọng đọc, hình, phụ đề."""
import multiprocessing
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor, as_completed
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import voice
from voice import SR

ROOT = Path(__file__).parent
FPS = 30
LEAD, GAP, TAIL = 0.5, 0.32, 0.75
INK, PAPER, RED = "#161616", "#FFFFFF", "#D92B1F"
THEMES = {"vang": ("#FFC72C", INK, "#1D4ED8"), "xanh": ("#1F4FD8", PAPER, "#1F4FD8"),
          "la": ("#0B6E4F", PAPER, "#0B6E4F"), "cam": ("#FF6B2C", INK, "#C2410C")}
# Rộng, cao, lề, mép trên, đáy phần hình, dòng nguồn, đầu dải phụ đề.
# Khổ dọc chừa chỗ cho nút bấm (mép phải) và phần mô tả (khoảng 440 px dưới cùng) của TikTok, Shorts.
FORMATS = {"ngang": (1920, 1080, 120, 100, 850, 880, 910), "doc": (1080, 1920, 120, 170, 1150, 1195, 1240)}


@lru_cache(None)
def font(size, weight="ExtraBold"):
    return ImageFont.truetype(str(ROOT / "fonts" / f"{weight}.ttf"), size)


def ease(t, start, dur=0.7):
    x = min(max((t - start) / dur, 0), 1)
    return 1 - (1 - x) ** 3


def wrap(s, size, weight, maxw):
    f, lines, cur = font(size, weight), [], ""
    for w in s.split():
        nxt = f"{cur} {w}".strip()
        if cur and f.getlength(nxt) > maxw:
            lines.append(cur)
            cur = w
        else:
            cur = nxt
    return lines + [cur] if cur else lines


def fit(s, weight, maxw, maxh, size, low=22):
    """Cỡ chữ lớn nhất để cả đoạn nằm trong khung."""
    while True:
        lines = wrap(s, size, weight, maxw)
        wide = max((font(size, weight).getlength(l) for l in lines), default=0)
        if (len(lines) * size * 1.22 <= maxh and wide <= maxw) or size <= low:
            step = maxw // 40
            while len(lines) > 1 and step:
                tighter = wrap(s, size, weight, maxw - step)
                if len(tighter) > len(lines) or any(font(size, weight).getlength(l) > maxw for l in tighter):
                    break
                lines, maxw = tighter, maxw - step
            return size, lines
        size = max(size - max(2, size // 20), low)


class Stage:
    def __init__(self, scene, theme, fmt, lang, index, total, t, starts):
        self.s, self.t, self.lang, self.fmt = scene, t, lang, fmt
        self.W, self.H, self.M, self.top, self.bottom, self.source_y, self.band = FORMATS[fmt]
        self.tall = fmt == "doc"
        primary, on_primary, accent = THEMES[theme]
        tone = "primary" if index in (0, total - 1) else ("paper", "ink", "paper", "primary")[(index - 1) % 4]
        if tone == "primary" and index == total - 2 and index:
            tone = "ink"  # cảnh cuối luôn là màu chính, tránh hai cảnh liền nhau cùng màu
        self.bg, self.fg, self.accent, self.neg, self.soft = {
            "primary": (primary, on_primary, on_primary, RED if primary == "#FFC72C" else on_primary, on_primary),
            "paper": (PAPER, INK, accent, RED, "#5F5F5F"),
            "ink": (INK, PAPER, primary if primary in ("#FFC72C", "#FF6B2C") else {"#1F4FD8": "#7FA2FF", "#0B6E4F": "#4FD1A1"}[primary],
                    "#FF6A5E", "#BDBDBD")}[tone]
        self.track = {"primary": self._mix(self.bg, self.fg, 0.22), "paper": "#E4E4E4", "ink": "#3A3A3A"}[tone]
        self.starts = starts
        self.im = Image.new("RGB", (self.W, self.H), self.bg)
        self.d = ImageDraw.Draw(self.im)

    @staticmethod
    def _mix(a, b, p):
        pa, pb = ([int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in (a, b))
        return "#" + "".join(f"{int(x + (y - x) * p):02x}" for x, y in zip(pa, pb))

    def at(self, item):
        return self.starts[min(item["line"], len(self.starts)) - 1] + 0.1

    def num(self, v, final):
        dec = 0 if final == int(final) else min(len(f"{final:.10g}".partition(".")[2]), 2)
        out = f"{v:,.{dec}f}"
        return out if self.lang == "en" else out.replace(",", "\0").replace(".", ",").replace("\0", ".")

    def amount(self, item, p=1.0, sign=False):
        v, unit = item["value"], item["suffix"]
        body = ("-" if v < 0 else "+" if sign and v > 0 else "") + self.num(abs(v) * p, abs(v))
        return body + (unit if unit == "%" else f" {unit}" if unit else "")

    def write(self, start, x, y, s, size, lines=None, fill=None, weight="ExtraBold", maxw=None, maxh=None, align="l", slide=True):
        """Viết đoạn chữ, y là mép trên. Trả về mép dưới."""
        if not s:
            return y
        if lines is None:
            size, lines = fit(s, weight, maxw or self.W - self.M - x, maxh or 10 ** 6, size)
        step = int(size * 1.22)
        p = ease(self.t, start, 0.5)
        if p > 0:
            whole = p >= 1 or not slide
            target = self.im if whole else Image.new("L", self.im.size, 0)
            d = self.d if whole else ImageDraw.Draw(target)
            dy = 0 if whole else int(32 * (1 - p))
            for i, l in enumerate(lines):
                d.text((x, y + dy + int(size * 0.96) + i * step), l, font=font(size, weight),
                       fill=(fill or self.fg) if whole else 255, anchor={"l": "ls", "m": "ms"}[align])
            if not whole:
                self.im.paste(Image.new("RGB", self.im.size, fill or self.fg), mask=target.point(lambda v: int(v * p)))
        return y + step * len(lines)

    def heading(self):
        if not self.s["heading"]:
            return self.top
        size, lines = fit(self.s["heading"], "ExtraBold", self.W - 2 * self.M, 300 if self.tall else 180, 76)
        return self.write(0.2, self.M, self.top, self.s["heading"], size, lines) + (60 if self.tall else 36)

    def frame(self):
        getattr(self, self.s["kind"])()
        if self.s["source"]:
            s = ("Source: " if self.lang == "en" else "Nguồn: ") + self.s["source"]
            size, lines = fit(s, "Medium", self.W - 2 * self.M, 34, 26, 16)
            self.write(0, self.M, self.source_y - 24, s, size, lines[:1], self.soft, "Medium", slide=False)
        return self.im

    def tieu_de(self):
        items, w = self.s["items"][:3], self.W - 2 * self.M
        room = self.bottom - self.top
        size, lines = fit(self.s["heading"], "ExtraBold", w, room * (0.6 if items else 0.9), 140 if self.tall else 150)
        rows = [fit(i["label"] or i["note"], "Bold", w, room * 0.15, 60) for i in items]
        h = len(lines) * size * 1.22 + sum(len(l) * z * 1.22 + 22 for z, l in rows) + (30 if rows else 0)
        y = self.top + int((room - h) / 2)
        y = self.write(self.starts[0], self.M, y, self.s["heading"], size, lines) + 30
        for i, (z, l) in zip(items, rows):
            y = self.write(self.at(i), self.M, y, i["label"] or i["note"], z, l, self.accent, "Bold") + 22

    def so_lon(self):
        y0, items, w = self.heading(), self.s["items"], self.W - 2 * self.M
        if not items:
            return
        first, rest, room = items[0], items[1:4], self.bottom - y0
        has = first["value"] is not None
        goal = self.amount(first) if has else first["label"]
        size, lines = fit(goal, "ExtraBold", w, room * (0.4 if rest else 0.6), 280)
        under = [s for s in (first["label"] if has else "", first["note"]) if s]
        rows = [(s, *fit(s, "Bold", w, room * 0.15, 60)) for s in under]
        extra = [((self.amount(i) + ": " if i["value"] is not None else "") + (i["label"] or i["note"]), i) for i in rest]
        more = [(s, i, *fit(s, "Bold", w, room * 0.13, 50)) for s, i in extra]
        h = len(lines) * size * 1.22 + sum(len(r[2]) * r[1] * 1.22 + 6 for r in rows) + sum(len(r[3]) * r[2] * 1.22 + 26 for r in more)
        y, st = y0 + max(int((room - h) / 2), 0), self.at(first)
        if has and self.t >= st:
            now = self.amount(first, ease(self.t, st, 1.8))
            lines = [now] if len(lines) == 1 else wrap(now, size, "ExtraBold", w)
        y = self.write(st, self.M, y, goal, size, lines, self.accent, slide=not has) + 4
        for s, z, l in rows:
            y = self.write(st + 0.2, self.M, y, s, z, l, weight="Bold") + 6
        for s, i, z, l in more:
            y += 20
            if ease(self.t, self.at(i)) > 0:
                self.d.rectangle((self.M, y + 8, self.M + 10, y + int(len(l) * z * 1.22) - 4), fill=self.accent)
            y = self.write(self.at(i), self.M + 36, y, s, z, l, weight="Bold") + 6

    def cot(self):
        y0, items = self.heading(), [i for i in self.s["items"] if i["value"] is not None]
        if not items:
            return self.danh_sach()
        w, n = self.W - 2 * self.M, len(items)
        col = w / n
        bar = int(min(col * 0.68, 340))
        labels = [fit(i["label"], "Bold", col - 20, 110, 36, 18) for i in items]
        label_h = int(max(len(l) * z * 1.22 for z, l in labels)) + 24
        signed = any(i["value"] < 0 for i in items)
        text = min(fit(self.amount(i, sign=signed), "ExtraBold", col - 16, 100, 76, 20)[0] for i in items)
        value_h = int(text * 1.22) + 14
        up, down = max(max(i["value"], 0) for i in items), max(max(-i["value"], 0) for i in items)
        above = max(value_h if up else 0, label_h if down else 0)
        below = max(value_h if down else 0, label_h if up else 0)
        room = self.bottom - y0 - above - below
        scale = min(room, 820) / ((up + down) or 1)
        base = y0 + above + int(up * scale) + max(int((room - (up + down) * scale) / 2), 0)
        for i, item in enumerate(items):
            v, st, cx = item["value"], self.at(item), int(self.M + col * (i + 0.5))
            if self.t < st:
                continue
            p = ease(self.t, st, 1.2)
            y = base - int(v * scale * p)
            colour = self.neg if v < 0 else self.accent if v == up else self.soft
            self.d.rectangle((cx - bar // 2, min(y, base), cx + bar // 2, max(y, base)), fill=colour)
            z, l = labels[i]
            if v < 0:
                self.write(st, cx, y + 8, "x", text, [self.amount(item, p, signed)], colour, align="m", slide=False)
                self.write(st, cx, base - int(len(l) * z * 1.22) - 14, "x", z, l, weight="Bold", align="m", slide=False)
            else:
                self.write(st, cx, y - value_h, "x", text, [self.amount(item, p, signed)], colour, align="m", slide=False)
                self.write(st, cx, base + 14, "x", z, l, weight="Bold", align="m", slide=False)
        self.d.rectangle((self.M, base - 1, self.W - self.M, base + 2), fill=self.fg)

    def phan_tram(self):
        y0, items = self.heading(), [i for i in self.s["items"] if i["value"] is not None][:3]
        if not items:
            return self.danh_sach()
        w, room = self.W - 2 * self.M, self.bottom - y0
        row = min(room / len(items), 420 if self.tall else 250)
        y0 += int((room - row * len(items)) / 2)
        for k, i in enumerate(items):
            st, y = self.at(i), int(y0 + k * row)
            if self.t < st:
                continue
            p, z = ease(self.t, st, 1.3), int(min(row * 0.4, 130))
            thick = int(min(row * 0.2, 54))
            self.write(st, self.M, y, "x", z, [self.amount(i, p)], self.accent, slide=False)
            by = y + int(z * 1.25)
            label = i["label"] or i["note"]
            if self.tall:
                lz, ll = fit(label, "Bold", w, row * 0.28, 50)
                by = self.write(st, self.M, by, label, lz, ll, weight="Bold") + 14
            else:
                x = self.M + int(font(z).getlength(self.amount(i))) + 40
                lz, ll = fit(label, "Bold", self.W - self.M - x, z * 1.15, 50)
                self.write(st, x, by - int(len(ll) * lz * 1.22) - int(z * 0.18), label, lz, ll, weight="Bold")
            self.d.rectangle((self.M, by, self.M + w, by + thick), fill=self.track)
            self.d.rectangle((self.M, by, self.M + int(w * min(max(i["value"], 0), 100) / 100 * p), by + thick), fill=self.accent)

    def danh_sach(self):
        y0, items = self.heading(), self.s["items"][:5]
        if not items:
            return
        room = self.bottom - y0
        row = min(room / len(items), 300 if self.tall else 210)
        y0 += int((room - row * len(items)) / 2)
        z = int(min(row * 0.62, 140))
        x = self.M + int(z * 1.05)
        for k, i in enumerate(items):
            st, y = self.at(i), int(y0 + k * row)
            label = i["label"] + (" " + self.amount(i) if i["value"] is not None else "")
            self.write(st, self.M, y, str(k + 1), z, [str(k + 1)], self.accent)
            a, la = fit(label, "ExtraBold", self.W - self.M - x, row * (0.5 if i["note"] else 0.8), 72)
            end = self.write(st + 0.1, x, y + 6, label, a, la)
            if i["note"]:
                b, lb = fit(i["note"], "Medium", self.W - self.M - x, y + row - end - 8, 42)
                self.write(st + 0.25, x, end, i["note"], b, lb, self.soft, "Medium")

    def so_sanh(self):
        y0, items = self.heading(), self.s["items"][:2]
        if len(items) < 2:
            return self.danh_sach()
        gap, room = 40, self.bottom - y0 - 24
        bw = self.W - 2 * self.M if self.tall else (self.W - 2 * self.M - gap) // 2
        bh = (room - gap) // 2 if self.tall else room
        for k, i in enumerate(items):
            st = self.at(i)
            p = ease(self.t, st, 0.5)
            if p <= 0:
                continue
            x, y = (self.M, y0 + k * (bh + gap)) if self.tall else (self.M + k * (bw + gap), y0)
            fill = self.accent if k else self.track
            dark = sum(int(fill[c:c + 2], 16) * m for c, m in ((1, 0.3), (3, 0.59), (5, 0.11))) < 140
            ink = PAPER if dark else INK
            self.d.rectangle((x, y, x + int(bw * p), y + bh), fill=fill)
            head = self.amount(i) if i["value"] is not None else i["label"]
            body = [s for s in ([i["label"]] if i["value"] is not None else []) + [i["note"]] if s]
            a, la = fit(head, "ExtraBold", bw - 96, bh * 0.45, 96)
            rows = [(s, *fit(s, "Bold", bw - 96, bh * 0.2, 46)) for s in body]
            h = len(la) * a * 1.22 + sum(len(l) * z * 1.22 + 16 for _, z, l in rows)
            yy = self.write(st + 0.25, x + 48, int(y + (bh - h) / 2), head, a, la, ink)
            for s, z, l in rows:
                yy = self.write(st + 0.4, x + 48, yy + 16, s, z, l, ink, "Bold")

    def quy_trinh(self):
        y0, items = self.heading(), self.s["items"][:5]
        if not items:
            return
        n, room, gap = len(items), self.bottom - y0, 70
        if self.tall:
            bw, bh = self.W - 2 * self.M, int(min((room - gap * (n - 1)) / n, 260))
        else:
            bw, bh = int((self.W - 2 * self.M - gap * (n - 1)) / n), int(min(room, 380))
        oy = y0 + int((room - (bh * n + gap * (n - 1) if self.tall else bh)) / 2)
        for k, i in enumerate(items):
            st = self.at(i)
            p = ease(self.t, st, 0.5)
            if p <= 0:
                continue
            x, y = (self.M, oy + k * (bh + gap)) if self.tall else (self.M + k * (bw + gap), oy)
            if k:
                if self.tall:
                    c, a = self.W // 2, y - gap
                    self.d.rectangle((c - 4, a + 10, c + 4, a + 40), fill=self.fg)
                    self.d.polygon([(c - 18, a + 38), (c + 18, a + 38), (c, a + 60)], fill=self.fg)
                else:
                    c, a = y + bh // 2, x - gap
                    self.d.rectangle((a + 10, c - 4, a + 40, c + 4), fill=self.fg)
                    self.d.polygon([(a + 38, c - 18), (a + 38, c + 18), (a + 60, c)], fill=self.fg)
            self.d.rectangle((x, y, x + bw, y + bh), fill=self.track)
            self.d.rectangle((x, y, x + int(bw * p), y + 12), fill=self.accent)
            label = i["label"] + (" " + self.amount(i) if i["value"] is not None else "")
            a, la = fit(label, "ExtraBold", bw - 52, bh * (0.5 if i["note"] else 0.8), 58)
            b, lb = fit(i["note"], "Medium", bw - 52, bh * 0.32, 34) if i["note"] else (0, [])
            h = len(la) * a * 1.22 + (len(lb) * b * 1.22 + 12 if lb else 0)
            end = self.write(st + 0.15, x + 26, int(y + (bh - h) / 2) + 4, label, a, la)
            self.write(st + 0.25, x + 26, end + 12, i["note"], b, lb, weight="Medium")


def caption(st, s):
    d, W, H = st.d, st.W, st.H
    d.rectangle((0, st.band, W, H), fill="#2A2A2A" if st.bg == INK else INK)
    if not s:
        return
    maxw, size, rows = W - 2 * st.M, 46 if not st.tall else 52, 2 if not st.tall else 3
    size, lines = fit(s, "Bold", maxw, size * 1.22 * rows + 1, size)
    if len(lines) == 2:
        words, width = s.split(), font(size, "Bold").getlength
        cuts = [(" ".join(words[:i]), " ".join(words[i:])) for i in range(1, len(words))]
        lines = min(cuts, key=lambda c: max(map(width, c)))
    step = int(size * 1.3)
    y = st.band + (H - st.band - step * len(lines)) // 2 if not st.tall else st.band + 34
    for i, l in enumerate(lines):
        d.text((W // 2, y + int(size * 1.02) + i * step), l, font=font(size, "Bold"), fill=PAPER, anchor="ms")


def draw(project, index, fmt, t, timing):
    scenes = project["scenes"]
    scene = scenes[index]
    st = Stage(scene, project["theme"], fmt, project["lang"], index, len(scenes), t, timing["starts"])
    im = st.frame()
    cur = [s for s, a, b in zip(scene["lines"], timing["starts"], timing["ends"]) if a - 0.1 <= t < b + 0.25]
    caption(st, cur[0] if cur else "")
    if index and t < 0.4:
        prev = Stage(scenes[index - 1], project["theme"], fmt, project["lang"], index - 1, len(scenes), 0, [0])
        st.d.rectangle((int(st.W * ease(t, 0, 0.4)), 0, st.W, st.band), fill=prev.bg)
    return im


def preview(project, index, fmt):
    n = len(project["scenes"][index]["lines"])
    return draw(project, index, fmt, 100, {"starts": [0] * n, "ends": [100] + [0] * (n - 1)})


def scene_audio(project, index, folder):
    scene, custom = project["scenes"][index], {x["word"]: x["spoken"] for x in project["say"]}
    parts, t, timing = [np.zeros(int(LEAD * SR))], LEAD, {"starts": [], "ends": []}
    for line in scene["lines"]:
        a = voice.speak(Path(folder) / "giong", line, project["lang"], project["voice"], custom)
        timing["starts"].append(t)
        timing["ends"].append(t + len(a) / SR)
        parts += [a, np.zeros(int(GAP * SR))]
        t += len(a) / SR + GAP
    timing["frames"] = int(np.ceil((t + TAIL) * FPS))
    clip, joined = np.zeros(timing["frames"] * SR // FPS), np.concatenate(parts)
    clip[:len(joined)] = joined
    return clip, timing


def render_scene(project, index, fmt, timing, path):
    W, H = FORMATS[fmt][:2]
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-threads", "2", str(path)], stdin=subprocess.PIPE)
    for f in range(timing["frames"]):
        p.stdin.write(draw(project, index, fmt, f / FPS, timing).tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError(f"ffmpeg lỗi ở cảnh {index + 1}")


def srt(project, timings):
    clock = lambda s: f"{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{int(s * 1000 % 1000):03}"
    out, t = [], 0.0
    for scene, tm in zip(project["scenes"], timings):
        for line, a, b in zip(scene["lines"], tm["starts"], tm["ends"]):
            out.append(f"{len(out) + 1}\n{clock(t + a)} --> {clock(t + b + 0.2)}\n{line}\n")
        t += tm["frames"] / FPS
    return "\n".join(out)


def build(project, folder, formats, progress):
    folder, work = Path(folder), Path(folder) / "work"
    work.mkdir(parents=True, exist_ok=True)
    clips, timings = [], []
    for i in range(len(project["scenes"])):
        progress(i / len(project["scenes"]) * 0.5, "Đang tạo giọng đọc")
        clip, timing = scene_audio(project, i, folder)
        clips.append(clip); timings.append(timing)
    voice.release()
    voice.save(work / "voice.wav", np.concatenate(clips))
    (folder / "phu-de.srt").write_text(srt(project, timings))
    done, total = 0, sum(t["frames"] for t in timings) * len(formats)
    with ProcessPoolExecutor(max(1, min(5, (os.cpu_count() or 2) // 2)), multiprocessing.get_context("spawn")) as ex:
        jobs = {ex.submit(render_scene, project, i, f, t, work / f"{f}-{i}.mp4"): t["frames"] for f in formats for i, t in enumerate(timings)}
        for j in as_completed(jobs):
            j.result()
            done += jobs[j]
            progress(0.5 + 0.45 * done / total, "Đang vẽ hình")
    progress(0.96, "Đang ghép tiếng và hình")
    for f in formats:
        (work / f"{f}.txt").write_text("".join(f"file '{f}-{i}.mp4'\n" for i in range(len(timings))))
        tmp = work / f"{f}-xong.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-i", str(work / f"{f}.txt"), "-i", str(work / "voice.wav"),
                        "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
                        "-movflags", "+faststart", str(tmp)], check=True)
        tmp.replace(folder / f"{f}.mp4")
    for p in work.iterdir():
        p.unlink()
    work.rmdir()
    return round(sum(t["frames"] for t in timings) / FPS, 1)
