"""Máy chủ web của Xưởng video. Chỉ nghe trên máy này."""
import hashlib
import json
import logging
import os
import re
import secrets
import shutil
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import AfterValidator, BaseModel, Field

import art
import render
import voice
import writer

ROOT = Path(__file__).parent
DATA = Path(os.environ.get("VIDEO_TOOL_DATA", ROOT / "data"))
PORT = int(os.environ.get("VIDEO_TOOL_PORT", "8765"))
HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
OLD = {"voice": voice.DEFAULT, "platform": "youtube", "tone": "gan_gui", "formats": ["ngang"], "caption": "", "host": "nu", "style": "so_do", "cast": []}  # cho kịch bản lưu trước khi có các mục này
jobs, runner = {}, ThreadPoolExecutor(1)


@app.middleware("http")
async def local_only(request: Request, call_next):
    """Chặn trang web khác gọi vào tool qua trình duyệt."""
    origin = request.headers.get("origin")
    if request.headers.get("host") not in HOSTS or (origin and origin.split("://")[-1] not in HOSTS):
        return JSONResponse({"detail": "Chỉ dùng được trên máy này."}, 403)
    response = await call_next(request)
    if not request.url.path.startswith("/fonts"):
        response.headers["Cache-Control"] = "no-store"
    return response


def folder(pid):
    if not re.fullmatch(r"[0-9a-f]{12}", pid) or not (DATA / pid / "project.json").exists():
        raise HTTPException(404, "Không tìm thấy video này.")
    return DATA / pid


def load(pid):
    p = {**OLD, **json.loads((folder(pid) / "project.json").read_text())}
    p["scenes"] = writer.clean(p, p["style"])["scenes"]  # kịch bản cũ chưa có hình và nét mặt
    return p


def store(path, data, mode=0o644):
    tmp = path.with_suffix(".tmp")
    tmp.touch(mode=mode)
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    tmp.replace(path)


def save(p):
    store(DATA / p["id"] / "project.json", p)


def digest(p):
    look = [p["style"], p["cast"]] if p["style"] == "nguoi_que" else [p["theme"], p["host"]]
    parts = [p["scenes"], p["say"], look[0], p["lang"], p["voice"], look[1]]
    return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()


def settings():
    path = DATA / "settings.json"
    return json.loads(path.read_text()) if path.exists() else {"endpoint": "", "key": "", "model": ""}


def view(p):
    job = jobs.get(p["id"])
    videos = {f: v for f, v in p["videos"].items() if (DATA / p["id"] / f"{f}.mp4").exists()}
    return {**p, "videos": {f: {"seconds": v["seconds"], "made": v["made"], "stale": v["digest"] != digest(p)} for f, v in videos.items()},
            "job": job, "art": art.used(p["scenes"]), "warnings": [writer.unsupported_numbers(s, p["content"]) for s in p["scenes"]]}


def busy(pid):
    if jobs.get(pid, {}).get("state") == "running":
        raise HTTPException(409, "Video này đang được xử lý. Hãy chờ xong rồi thử lại.")


def start(pid, kind, message, work):
    busy(pid)
    job = jobs[pid] = {"kind": kind, "state": "running", "progress": 0, "message": message}

    def run():
        try:
            work(job)
            job.update(state="done", progress=1)
        except writer.WriterError as e:
            job.update(state="failed", message=str(e))
        except Exception:
            logging.exception("Việc %s của %s lỗi", kind, pid)
            job.update(state="failed", message="Có lỗi khi xử lý. Hãy thử lại, chi tiết nằm trong log của tool.")
    runner.submit(run)


def known_voice(name):
    if name not in voice.VOICES:
        raise ValueError("Không có giọng này.")
    return name


Voice = Annotated[str, AfterValidator(known_voice)]
Platform = Literal["youtube", "tiktok", "shorts", "ca_hai"]
Formats = Annotated[list[Literal["ngang", "doc"]], Field(min_length=1, max_length=2)]
Host = Literal["nu", "nam", "khong"]


class NewProject(BaseModel):
    style: Literal["so_do", "nguoi_que"] = "so_do"
    voice: Voice = voice.DEFAULT
    platform: Platform = "youtube"
    formats: Formats = ["ngang"]
    host: Host = "nu"
    tone: Literal["gan_gui", "tin_tuc", "ke_chuyen"] = "gan_gui"
    content: str = Field(min_length=20, max_length=60000)
    lang: str = Field("vi", pattern="^(vi|en)$")
    length: str = Field("vua", pattern="^(ngan|vua|dai|p10|p20)$")
    theme: str = Field("vang", pattern="^(vang|xanh|la|cam)$")


class Edit(BaseModel):
    voice: Voice = voice.DEFAULT
    platform: Platform = "youtube"
    formats: Formats = ["ngang"]
    host: Host = "nu"
    caption: str = ""
    title: str = ""
    description: str = ""
    tags: list[str] = []
    say: list[dict] = []
    cast: list[dict] = []
    scenes: list[dict] = Field(min_length=1)
    theme: str = Field("vang", pattern="^(vang|xanh|la|cam)$")


class Build(BaseModel):
    formats: Formats


class Settings(BaseModel):
    endpoint: str = Field("", max_length=300, pattern=r"^(https?://\S+)?$")
    key: str = Field("", max_length=500)
    model: str = Field("", max_length=100)


def compose(pid):
    def work(job):
        p = load(pid)
        script = writer.write(p["content"], settings(), p["lang"], p["length"], p["platform"], p["tone"], p["style"],
                              lambda x, m: job.update(progress=round(x, 3), message=m))
        p.update(script)
        save(p)
    start(pid, "write", "AI đang viết kịch bản", work)


@app.get("/api/projects")
def projects():
    items = [load(f.parent.name) for f in DATA.glob("*/project.json")]
    return [{"id": p["id"], "title": p["title"] or p["content"][:70], "created": p["created"], "scenes": len(p["scenes"]),
             "videos": [f for f in p["videos"] if (DATA / p["id"] / f"{f}.mp4").exists()],
             "running": jobs.get(p["id"], {}).get("state") == "running"} for p in sorted(items, key=lambda p: -p["created"])]


@app.post("/api/projects")
def create(body: NewProject):
    if len(body.content.strip()) < 20:
        raise HTTPException(422, "Nội dung quá ngắn.")
    if body.platform == "shorts" and body.length not in ("ngan", "vua"):
        raise HTTPException(422, "YouTube Shorts chỉ nhận video tối đa 3 phút. Hãy chọn độ dài ngắn hơn.")
    p = {"id": secrets.token_hex(6), "created": time.time(), "content": body.content.strip(), "lang": body.lang, "length": body.length,
         "theme": body.theme, "voice": body.voice, "platform": body.platform, "host": body.host, "style": body.style, "cast": [],
         "formats": body.formats, "tone": body.tone, "caption": "", "title": "", "description": "", "tags": [], "say": [], "scenes": [], "videos": {}}
    (DATA / p["id"]).mkdir(parents=True)
    save(p)
    compose(p["id"])
    return view(p)


@app.get("/api/projects/{pid}")
def read(pid: str):
    return view(load(pid))


@app.put("/api/projects/{pid}")
def edit(pid: str, body: Edit):
    busy(pid)
    old = load(pid)
    script = writer.clean(body.model_dump(), old["style"])
    if not script["scenes"]:
        raise HTTPException(422, "Cần ít nhất một cảnh có lời đọc.")
    p = {**old, **script, "theme": body.theme, "voice": body.voice, "platform": body.platform, "formats": body.formats, "host": body.host}
    save(p)
    return view(p)


@app.post("/api/projects/{pid}/write")
def rewrite(pid: str):
    folder(pid)
    compose(pid)
    return read(pid)


@app.post("/api/projects/{pid}/render")
def make(pid: str, body: Build):
    p, path = load(pid), folder(pid)
    formats = [f for f in render.FORMATS if f in body.formats]
    if not p["scenes"] or not formats:
        raise HTTPException(422, "Chưa có kịch bản hoặc chưa chọn khổ video.")

    def work(job):
        seconds = render.build(p, path, formats, lambda x, m: job.update(progress=round(x, 3), message=m))
        now = load(pid)
        now["videos"].update({f: {"seconds": seconds, "made": time.time(), "digest": digest(p)} for f in formats})
        save(now)
    start(pid, "render", "Đang chờ tới lượt", work)
    return read(pid)


def scene_of(pid, index):
    p = load(pid)
    if not 0 <= index < len(p["scenes"]):
        raise HTTPException(404, "Không có cảnh này.")
    return p


@app.get("/api/projects/{pid}/scenes/{index}.wav")
def listen(pid: str, index: int):
    clip, _ = render.scene_audio(scene_of(pid, index), index, folder(pid))
    path = folder(pid) / "nghe-thu.wav"
    voice.save(path, clip)
    return Response(path.read_bytes(), media_type="audio/wav")


@app.get("/api/projects/{pid}/scenes/{index}/timing")
def timing(pid: str, index: int):
    return render.scene_audio(scene_of(pid, index), index, folder(pid))[1]


@app.post("/api/projects/{pid}/scenes/{index}/reread")
def reread(pid: str, index: int):
    busy(pid)
    p = scene_of(pid, index)
    voice.forget(folder(pid) / "giong", p["scenes"][index]["lines"], p["lang"], p["voice"], {x["word"]: x["spoken"] for x in p["say"]})
    for v in p["videos"].values():
        v["digest"] = ""
    save(p)
    return {}


@app.get("/api/art")
def pictures():
    return art.gallery()


@app.get("/api/art/{icon}")
def drawing(icon: str):
    if not art.known(icon):
        raise HTTPException(404, "Chưa có hình cho emoji này. Hãy thử emoji khác.")
    return {"icon": art.known(icon), "body": art.body(art.known(icon))}


@app.get("/api/voices")
def voices():
    return [{"name": n, "about": f"{g}, miền {m}, {s}"} for n, (g, m, s) in voice.VOICES.items()]


@app.get("/api/voices/{name}.wav")
def sample(name: str):
    if name not in voice.VOICES:
        raise HTTPException(404, "Không có giọng này.")
    voice.speak(DATA / "giong-mau", voice.SAMPLE, "vi", name, {})
    return FileResponse(voice.cached(DATA / "giong-mau", voice.SAMPLE, "vi", name), media_type="audio/wav")


@app.get("/api/projects/{pid}/files/{name}")
def download(pid: str, name: str, tai: bool = False):
    if name not in ("ngang.mp4", "doc.mp4", "phu-de.srt") or not (folder(pid) / name).exists():
        raise HTTPException(404, "Chưa có file này.")
    title = re.sub(r"[^\w\- ]", "", load(pid)["title"]).strip() or "video"
    return FileResponse(folder(pid) / name, filename=f"{title} - {name}" if tai else None)


@app.delete("/api/projects/{pid}")
def remove(pid: str):
    busy(pid)
    shutil.rmtree(folder(pid))
    jobs.pop(pid, None)
    return {}


@app.get("/api/settings")
def get_settings():
    s = settings()
    return {"endpoint": s["endpoint"], "model": s["model"], "has_key": bool(s["key"])}


@app.put("/api/settings")
def put_settings(body: Settings):
    old, new = settings(), body.model_dump()
    if new["endpoint"] and new["endpoint"] == old["endpoint"]:
        new["key"] = new["key"] or old["key"]
    if new["endpoint"] and not (new["key"] and new["model"]):
        raise HTTPException(422, "Dùng endpoint riêng thì cần cả API key và tên model.")
    if not new["endpoint"]:
        new["key"] = ""
    store(DATA / "settings.json", new, 0o600)
    return get_settings()


app.mount("/stage", StaticFiles(directory=ROOT / "stage"))
app.mount("/fonts", StaticFiles(directory=ROOT / "fonts"))
app.mount("/", StaticFiles(directory=ROOT / "static", html=True))

if __name__ == "__main__":
    import uvicorn
    DATA.mkdir(exist_ok=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
