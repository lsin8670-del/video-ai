"""Dựng video từ kịch bản: giọng đọc, hình, phụ đề."""
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
from collections import deque
from pathlib import Path

import numpy as np

import art
import giong
import moi
import nguoi
import nhac
import sound
import vanhoc
import voice
import writer
from voice import SR

ROOT = Path(__file__).parent
FPS = 30
LEAD, GAP, TAIL = 0.5, 0.32, 0.75
VOICE, DRAWN = 0.25, 0.97  # thanh tiến độ khi đọc xong và khi vẽ xong
MOUTH = 15  # số lần đo độ mở miệng mỗi giây, khớp với stage.js
FORMATS = {"ngang": (1920, 1080), "doc": (1080, 1920)}
STORIES = {"nguoi_que": sound.track, "van_hoc": vanhoc.track}  # các kiểu kể chuyện và cách làm dải tiếng động


def mouth(clip):
    """Độ mở miệng 0-1 theo độ to của giọng."""
    step = SR // MOUTH
    parts = np.pad(clip, (0, -len(clip) % step)).reshape(-1, step)
    loud = np.sqrt(np.mean(parts ** 2, axis=1))
    return [round(float(x), 2) for x in np.clip(loud / 0.16, 0, 1) ** 0.8]


def scene_audio(project, index, folder):
    scene, custom = project["scenes"][index], {x["word"]: x["spoken"] for x in project["say"]}
    parts, t, timing, pause = [np.zeros(int(LEAD * SR))], LEAD, {"starts": [], "ends": []}, vanhoc.GAP if project["style"] == "van_hoc" else GAP
    seen, lips = moi.wanted(project, scene), []
    for n, line in enumerate(scene["lines"], 1):
        name, look = writer.speaker(project, scene, n)
        how, rest, gap = giong.of(project, scene, n)
        read = giong.speak(Path(folder) / "giong", line, project["lang"], name, custom, how)
        a = voice.act(read, look)
        parts.append(np.zeros(int(rest * SR)))
        t += rest
        timing["starts"].append(t)
        timing["ends"].append(t + len(a) / SR)
        if n in seen:
            first = int(t * FPS + 1e-6)
            lips.append((first, moi.track(read, voice.pronounce(line, custom), project["lang"], voice.VOICES[name][1] == "Anh", t - first / FPS, 1 if look == "ma" else len(read) / len(a))))
        parts += [a, np.zeros(int(pause * gap * SR))]
        t += len(a) / SR + pause * gap
        if n == nhac.scare(project, scene):
            timing["scare"] = [t, t + nhac.QUIET, t + nhac.QUIET + nhac.SHOW]  # bắt đầu lặng, hồn ma hiện, hồn ma mất
            parts.append(np.zeros(int(nhac.PAUSE * SR)))
            t += nhac.PAUSE
    timing["frames"] = int(np.ceil((t + TAIL) * FPS))
    if seen:
        timing["lips"] = [0] * timing["frames"]
        for start, one in lips:
            timing["lips"][start:start + len(one)] = one
    clip, joined = np.zeros(timing["frames"] * SR // FPS), np.concatenate(parts)
    clip[:len(joined)] = joined
    timing["mouth"] = mouth(clip)
    return clip, timing


def pieces(timings, seconds=90, stops=()):
    """Chia phim thành các đoạn liền cảnh, mỗi đoạn khoảng seconds giây. Trả về (cảnh đầu, cảnh sau cuối). stops là các cảnh luôn mở đoạn mới."""
    out, first, frames = [], 0, 0
    for i, t in enumerate(timings):
        if i in stops and i > first:
            out.append((first, i))
            first, frames = i, 0
        frames += t["frames"]
        if frames >= seconds * FPS or i == len(timings) - 1:
            out.append((first, i + 1))
            first, frames = i + 1, 0
    if len(out) > 1 and out[-1][0] not in stops and sum(t["frames"] for t in timings[out[-1][0]:]) < seconds * FPS / 3:  # đuôi quá ngắn thì nhập vào đoạn trước
        (a, _), (_, b) = out[-2:]
        out[-2:] = [(a, b)]
    return out


def draw(project, timings, fmt, work, kept, progress):
    """Vẽ phần hình, trả về file mp4 chưa có tiếng. Đoạn nào đã vẽ và không đổi thì lấy lại từ thư mục kept."""
    kept.mkdir(exist_ok=True)
    starts = np.cumsum([0] + [t["frames"] for t in timings])
    stage = hashlib.sha256(b"".join(f.read_bytes() for f in sorted((ROOT / "stage").iterdir()))).hexdigest()
    base = {k: project[k] for k in ("style", "cast", "scenes", "theme", "lang", "host")} | {"scenes": nhac.bare(project["scenes"]), "cast": nguoi.bare(project["cast"])}
    parts, chapter = [], [s.get("chapter") for s in project["scenes"]]
    told = project["style"] in STORIES  # kiểu sơ đồ đổi màu theo thứ tự cảnh và nháy mắt theo giờ của cả phim
    for a, b in pieces(timings, stops=[i for i in range(1, len(chapter)) if chapter[i] != chapter[i - 1]]):
        key = [stage, fmt, {**base, "scenes": base["scenes"][max(a - 1, 0):b]}, timings[max(a - 1, 0):b], a > 0, b == len(timings), None if told else [a, len(timings), int(starts[a])]]
        if project["style"] == "van_hoc":
            key = [stage, fmt, *vanhoc.part(base, timings, a, b)]
        path = kept / (f"{fmt}-" + hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest()[:24] + ".mp4")
        parts.append((a, b, path))
    files, have = [path for _, _, path in parts], sum(int(starts[b] - starts[a]) for a, b, path in parts if path.exists())
    progress(have / starts[-1])
    for a, b, path in parts:
        if not path.exists():
            film = {"project": {**base, "art": art.used(project["scenes"])}, "timings": timings, "fmt": fmt, "from": int(starts[a]) / FPS}
            frames = int(starts[b] - starts[a])
            _film(film, frames, fmt, work, lambda x: progress((have + x * frames) / starts[-1])).replace(path)
            have += frames
            progress(have / starts[-1])
    for old in kept.glob(f"{fmt}-*.mp4"):
        if old not in files:
            old.unlink()
    if len(files) == 1:
        return files[0]
    (work / f"{fmt}.txt").write_text("".join(f"file '{f}'\n" for f in files))
    out = work / f"{fmt}-hinh.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(work / f"{fmt}.txt"), "-c", "copy", str(out)], check=True)
    return out


def _film(film, frames, fmt, work, progress, source=ROOT / "stage/index.html"):
    """Quay một đoạn bằng HyperFrames."""
    page, out, (w, h) = work / fmt, work / f"{fmt}-doan.mp4", FORMATS[fmt]
    shutil.rmtree(page, ignore_errors=True)
    out.unlink(missing_ok=True)
    page.mkdir()
    for f in (ROOT / "stage").glob("*.js"):
        shutil.copy(f, page)
    shutil.copytree(ROOT / "fonts", page / "fonts")
    shutil.copy(ROOT / "node_modules/gsap/dist/gsap.min.js", page)
    html = source.read_text()
    for k, v in {"W": w, "H": h, "SECONDS": frames / FPS}.items():
        html = html.replace("{{" + k + "}}", str(v))
    (page / "index.html").write_text(html)
    (page / "data.js").write_text("window.VIDEO = " + json.dumps(film) + ";")  # json chỉ có ASCII, nằm trong file .js riêng nên không thành thẻ HTML
    env = {k: os.environ[k] for k in ("PATH", "HOME") if k in os.environ}
    env.update({k: "1" for k in ("HYPERFRAMES_NO_TELEMETRY", "HYPERFRAMES_NO_UPDATE_CHECK", "HYPERFRAMES_SKIP_SKILLS", "DO_NOT_TRACK")})
    env["HYPERFRAMES_HISTORY_ROOT"] = str(work / "lich-su")  # để bản lưu nội dung bị xoá cùng thư mục tạm
    log = deque(maxlen=60)
    # Nhóm tiến trình riêng để khi lỗi thì dừng được cả Chrome do node mở.
    p = subprocess.Popen(["node", str(ROOT / "node_modules/hyperframes/bin/hyperframes.mjs"), "render", str(page), "-o", str(out), "-f", str(FPS), "--crf", "22" if film["project"]["style"] in STORIES else "17"],  # hạt nhiễu của các kiểu kể chuyện rất tốn dung lượng
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", env=env, cwd=page, start_new_session=True)
    try:
        for line in p.stdout:
            if line.startswith("@hf-progress "):
                progress(json.loads(line.split(" ", 1)[1])["pct"] / 100)
            else:
                log.append(line)
                if "PAGEERROR" in line:  # HyperFrames vẫn quay tiếp và cho ra video trắng
                    break
        if "PAGEERROR" in "".join(log) or p.wait() or not out.exists():
            raise RuntimeError(f"HyperFrames lỗi (mã {p.returncode}) khi vẽ khổ {fmt}:\n" + "".join(log))
    finally:
        try:
            os.killpg(p.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        p.wait()
    return out


def loudness(wav):
    """Bộ lọc đưa giọng đọc về -14 LUFS, đỉnh dưới -1.5 dB. Đo lại sau khi lọc vì bộ chặn đỉnh làm tiếng nhỏ đi."""
    gain, chain = 0.0, "anull"
    for _ in range(4):
        log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(wav), "-af", chain + ",ebur128", "-f", "null", "-"],
                             capture_output=True, text=True, check=True).stderr
        off = -14 - float(re.findall(r"I:\s+(\S+) LUFS", log)[-1])
        if abs(off) < 0.2 or off > 40:  # đã đúng mức, hoặc không có tiếng
            break
        gain += off
        chain = f"volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.8:attack=2:release=60:level=false,aresample=48000"
    return chain


def srt(project, timings):
    clock = lambda s: f"{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{int(s * 1000 % 1000):03}"
    out, t = [], 0.0
    for scene, tm in zip(project["scenes"], timings):
        for line, a, b in zip(scene["lines"], tm["starts"], tm["ends"]):
            out.append(f"{len(out) + 1}\n{clock(t + a)} --> {clock(t + b + 0.2)}\n{line}\n")
        t += tm["frames"] / FPS
    return "\n".join(out)


def build(project, folder, formats, progress):
    folder, scenes = Path(folder).resolve(), project["scenes"]
    work = folder / "work"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir()
    try:
        clips, timings = [], []
        for i in range(len(scenes)):
            progress(i / len(scenes) * VOICE, "Đang tạo giọng đọc")
            clip, timing = scene_audio(project, i, folder)
            clips.append(clip.astype(np.float32)); timings.append(timing)
        voice.release()
        speech, tracks = np.concatenate(clips), {}
        del clips
        for f in formats:
            told = STORIES.get(project["style"])
            tracks[f] = work / f"tieng-{f if told else 'chung'}.wav"
            if not tracks[f].exists():
                voice.save(tracks[f], nhac.mix(project, timings, speech, told(project, timings, f, len(speech))) if told else speech)
        levels = {t: loudness(t) for t in set(tracks.values())}
        part = (DRAWN - VOICE) / len(formats)
        for n, f in enumerate(formats):
            picture = draw(project, timings, f, work, folder / "hinh", lambda x: progress(VOICE + part * (n + x), "Đang vẽ hình"))
            tmp = work / f"{f}-xong.mp4"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(picture), "-i", str(tracks[f]), "-map", "0:v:0", "-map", "1:a:0",
                            "-c:v", "copy", "-af", levels[tracks[f]], "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
                            "-movflags", "+faststart", str(tmp)], check=True)
            tmp.replace(folder / f"{f}.mp4")
        (folder / "phu-de.srt").write_text(srt(project, timings))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return round(sum(t["frames"] for t in timings) / FPS, 1)
