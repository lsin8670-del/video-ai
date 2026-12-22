"""Máy chủ web của Xưởng video. Chỉ nghe trên máy này."""
import hashlib
import html
import json
import logging
import os
import re
import secrets
import shutil
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import AfterValidator, BaseModel, Field

import art
import render
import shorts
import stats
import tiktok
import voice
import writer
import youtube
from login import COOKIE, DAYS, Login

ROOT = Path(__file__).parent
DATA = Path(os.environ.get("VIDEO_TOOL_DATA", ROOT / "data"))
PORT = int(os.environ.get("VIDEO_TOOL_PORT", "8765"))
URL = os.environ.get("VIDEO_TOOL_URL", f"http://127.0.0.1:{PORT}").rstrip("/")  # địa chỉ công khai khi đặt sau máy chủ web
HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}", URL.split("://")[-1]}
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
OLD = {"voice": voice.DEFAULT, "platform": "youtube", "tone": "gan_gui", "formats": ["ngang"], "caption": "", "host": "nu", "style": "so_do", "cast": [], "posts": [], "channel": ""}  # cho kịch bản lưu trước khi có các mục này
jobs, runner = {}, ThreadPoolExecutor(1)


@app.middleware("http")
async def local_only(request: Request, call_next):
    """Chặn trang web khác gọi vào tool qua trình duyệt."""
    origin = request.headers.get("origin")
    if request.headers.get("host") not in HOSTS or (origin and origin.split("://")[-1] not in HOSTS):
        return JSONResponse({"detail": "Địa chỉ này không được phép mở tool."}, 403)
    path = request.url.path
    if guarded() and not (path in OPEN or path.startswith("/fonts/")) and not account.valid(request.cookies.get(COOKIE)):
        return JSONResponse({"detail": "Hãy đăng nhập lại."}, 401) if path.startswith("/api/") else RedirectResponse("/dang-nhap", 303)
    response = await call_next(request)
    if not path.startswith("/fonts"):
        response.headers["Cache-Control"] = "no-store"
    return response


def folder(pid):
    if not re.fullmatch(r"[0-9a-f]{12}", pid) or not (DATA / pid / "project.json").exists():
        raise HTTPException(404, "Không tìm thấy video này.")
    return DATA / pid


def load(pid):
    p = {**OLD, **json.loads((folder(pid) / "project.json").read_text())}
    if p["platform"] == "ca_hai":  # lựa chọn cũ, nay YouTube và TikTok tách riêng
        p["platform"] = "youtube"
    fresh = writer.clean(p, p["style"])
    p["voice"] = voice.fit(p["voice"], p["lang"])
    p["scenes"], p["cast"] = fresh["scenes"], fresh["cast"]  # kịch bản cũ chưa có hình và nét mặt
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


account = Login(DATA / "dang-nhap.json", store)
OPEN = {"/gioi-thieu.html", "/quyen-rieng-tu.html", "/dang-nhap", "/dang-nhap.js", "/style.css", "/icon.svg", "/api/login"}


def guarded():
    """Chạy ở địa chỉ công khai thì luôn đòi mật khẩu, kể cả khi quên chưa đặt."""
    return bool(account.saved) or not URL.startswith("http://127.0.0.1")


def enter(response):
    response.set_cookie(COOKIE, account.ticket(), max_age=DAYS * 86400, httponly=True, secure=URL.startswith("https:"), samesite="lax")
    return {}


def prove(request, password):
    who = request.client.host if request.client else ""
    if wait := account.waiting(who):
        raise HTTPException(429, f"Sai quá nhiều lần. Hãy thử lại sau {wait // 60 + 1} phút.")
    if not account.check(who, password):
        raise HTTPException(403, "Mật khẩu chưa đúng.")


class Password(BaseModel):
    password: str = Field(max_length=200)


class NewPassword(Password):
    new: str = Field(max_length=200)


@app.get("/dang-nhap")
def login_page(request: Request):
    if not guarded() or account.valid(request.cookies.get(COOKIE)):
        return RedirectResponse("/", 303)
    return FileResponse(ROOT / "static/dang-nhap.html")


@app.post("/api/login")
def log_in(body: Password, request: Request, response: Response):
    if not account.saved:
        raise HTTPException(409, "Chưa đặt mật khẩu. Trên máy chủ hãy chạy: .venv/bin/python app.py mat-khau")
    prove(request, body.password)
    return enter(response)


@app.get("/api/account")
def get_account():
    return {"login": guarded()}


@app.post("/api/logout")
def log_out(response: Response):
    response.delete_cookie(COOKIE)
    return {}


@app.put("/api/account")
def change_password(body: NewPassword, request: Request, response: Response):
    if not account.saved:
        raise HTTPException(409, "Bản này chạy trên máy cá nhân nên không có mật khẩu.")
    prove(request, body.password)
    try:
        account.set(body.new)
    except ValueError as e:
        raise HTTPException(422, str(e))
    return enter(response)


def settings():
    path = DATA / "settings.json"
    return json.loads(path.read_text()) if path.exists() else {"endpoint": "", "key": "", "model": ""}


def view(p):
    job = jobs.get(p["id"])
    videos = {f: v for f, v in p["videos"].items() if (DATA / p["id"] / f"{f}.mp4").exists()}
    return {**p, "videos": {f: {"seconds": v["seconds"], "made": v["made"], "stale": v["digest"] != digest(p)} for f, v in videos.items()},
            "job": job, "art": art.used(p["scenes"]), "warnings": [writer.unsupported_numbers(s, p["content"]) for s in p["scenes"]]}


def job_of(pid):
    """Đọc trước khi đọc file: thấy việc đã xong thì file chắc chắn đã có kết quả."""
    return dict(jobs[pid]) if pid in jobs else None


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
        except (writer.WriterError, youtube.YouTubeError, shorts.ShortsError) as e:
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
Platform = Literal["youtube", "tiktok", "shorts"]
Formats = Annotated[list[Literal["ngang", "doc"]], Field(min_length=1, max_length=2)]
Host = Literal["nu", "nam", "khong"]
Lang, Length = Literal["vi", "en"], Literal["ngan", "vua", "dai", "p10", "p20"]
Style, Tone = Literal["so_do", "nguoi_que"], Literal["gan_gui", "tin_tuc", "ke_chuyen"]


class NewProject(BaseModel):
    channel: str = Field("", max_length=100)
    style: Style = "so_do"
    voice: Voice = voice.DEFAULT
    platform: Platform = "youtube"
    formats: Formats = ["ngang"]
    host: Host = "nu"
    tone: Tone = "gan_gui"
    content: str = Field(min_length=20, max_length=60000)
    lang: Lang = "vi"
    length: Length = "vua"
    theme: str = Field("vang", pattern="^(vang|xanh|la|cam)$")


class Edit(BaseModel):
    channel: str = Field("", max_length=100)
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


class Post(BaseModel):
    channel: str = Field(max_length=100)
    privacy: Literal["public", "unlisted", "private"]
    kids: bool = False


class Build(BaseModel):
    formats: Formats
    post: Post | None = None


class PostFile(Post):
    format: Literal["ngang", "doc"]


class Client(BaseModel):
    id: str = Field(max_length=300, pattern=r"^\S+\.apps\.googleusercontent\.com$")
    secret: str = Field(min_length=5, max_length=300)


Email = Annotated[str, Field(max_length=200, pattern=r"^([^@\s]+@[^@\s]+)?$")]


class Connect(BaseModel):
    email: Email = ""


class Plan(BaseModel):
    """Định hướng của một kênh: làm về gì, bằng ngôn ngữ và giọng nào."""
    email: Email = ""
    topic: str = Field("", max_length=2000)
    lang: Lang = "vi"
    voice: Voice = voice.DEFAULT
    style: Style = "nguoi_que"
    tone: Tone = "ke_chuyen"
    length: Length = "vua"


class Settings(BaseModel):
    endpoint: str = Field("", max_length=300, pattern=r"^(https?://\S+)?$")
    key: str = Field("", max_length=500)
    model: str = Field("", max_length=100)


def topic_of(p):
    """Chủ đề của kênh YouTube hoặc tài khoản TikTok mà video này làm cho."""
    if p["platform"] == "tiktok":
        return next((a["topic"] for a in tiktok_file()["accounts"] if a["id"] == p["channel"]), "")
    return youtube_file()["plans"].get(p["channel"], {}).get("topic", "")


def compose(pid):
    def work(job):
        p = load(pid)
        script = writer.write(p["content"], settings(), p["lang"], p["length"], p["platform"], p["tone"], p["style"],
                              lambda x, m: job.update(progress=round(x, 3), message=m), p["voice"], topic_of(p))
        p.update(script)
        save(p)
    start(pid, "write", "AI đang viết kịch bản", work)


@app.get("/api/projects")
def projects():
    items = [load(f.parent.name) for f in DATA.glob("*/project.json")]
    return [{"id": p["id"], "title": p["title"] or p["content"][:70], "channel": p["channel"], "created": p["created"], "scenes": len(p["scenes"]),
             "videos": [f for f in p["videos"] if (DATA / p["id"] / f"{f}.mp4").exists()],
             "seconds": max((v["seconds"] for v in p["videos"].values()), default=0), "posted": bool(p["posts"]),
             "cover": {**{k: p[k] for k in ("style", "cast", "theme", "lang", "host")}, "scenes": p["scenes"][:1], "art": art.used(p["scenes"][:1])} if p["scenes"] else None,
             "running": jobs.get(p["id"], {}).get("state") == "running"} for p in sorted(items, key=lambda p: -p["created"])]


@app.post("/api/projects")
def create(body: NewProject):
    if len(body.content.strip()) < 20:
        raise HTTPException(422, "Nội dung quá ngắn.")
    if body.platform == "shorts" and body.length not in ("ngan", "vua"):
        raise HTTPException(422, "YouTube Shorts chỉ nhận video tối đa 3 phút. Hãy chọn độ dài ngắn hơn.")
    p = {"id": secrets.token_hex(6), "created": time.time(), "content": body.content.strip(), "channel": body.channel, "lang": body.lang, "length": body.length,
         "theme": body.theme, "voice": voice.fit(body.voice, body.lang), "platform": body.platform, "host": body.host, "style": body.style, "cast": [],
         "formats": body.formats, "tone": body.tone, "caption": "", "title": "", "description": "", "tags": [], "say": [], "scenes": [], "videos": {}}
    (DATA / p["id"]).mkdir(parents=True)
    save(p)
    compose(p["id"])
    return view(p)


@app.get("/api/projects/{pid}")
def read(pid: str):
    job = job_of(pid)
    return {**view(load(pid)), "job": job}


@app.put("/api/projects/{pid}")
def edit(pid: str, body: Edit):
    busy(pid)
    old = load(pid)
    script = writer.clean(body.model_dump(), old["style"])
    if not script["scenes"]:
        raise HTTPException(422, "Cần ít nhất một cảnh có lời đọc.")
    p = {**old, **script, "channel": body.channel, "theme": body.theme, "voice": voice.fit(body.voice, old["lang"]), "platform": body.platform, "formats": body.formats, "host": body.host}
    save(p)
    return view(p)


@app.post("/api/projects/{pid}/write")
def rewrite(pid: str):
    folder(pid)
    compose(pid)
    return read(pid)


@app.post("/api/projects/{pid}/translate")
def translate(pid: str):
    """Tạo video mới bằng ngôn ngữ còn lại, video gốc giữ nguyên."""
    busy(pid)
    old = load(pid)
    if not old["scenes"]:
        raise HTTPException(422, "Chưa có kịch bản để dịch.")
    lang = "en" if old["lang"] == "vi" else "vi"
    y = youtube_file()
    plans = {c["id"]: y["plans"][c["id"]] for c in y["channels"] if y["plans"].get(c["id"], {}).get("topic")}
    same = [c for c, plan in plans.items() if plan["lang"] == lang]
    channel = "" if old["platform"] == "tiktok" else old["channel"] if old["channel"] in same else same[0] if len(same) == 1 else ""
    p = {**old, "id": secrets.token_hex(6), "created": time.time(), "lang": lang, "channel": channel, "voice": voice.fit(plans[channel]["voice"] if channel else "", lang),
         "title": "", "description": "", "caption": "", "tags": [], "say": [], "cast": [], "scenes": [], "videos": {}, "posts": []}
    (DATA / p["id"]).mkdir(parents=True)
    save(p)

    def work(job):
        now = load(p["id"])
        now.update(writer.translate({**old, "voice": now["voice"]}, settings(), lang, lambda x, m: job.update(progress=round(x, 3), message=m)))
        save(now)
    start(p["id"], "write", "AI đang dịch kịch bản", work)
    return view(p)


@app.post("/api/projects/{pid}/render")
def make(pid: str, body: Build):
    p, path = load(pid), folder(pid)
    if body.post:
        channel_of(body.post.channel)
    formats = [f for f in render.FORMATS if f in body.formats]
    if not p["scenes"] or not formats:
        raise HTTPException(422, "Chưa có kịch bản hoặc chưa chọn khổ video.")

    def work(job):
        seconds = render.build(p, path, formats, lambda x, m: job.update(progress=round(x, 3), message=m))
        now = load(pid)
        now["videos"].update({f: {"seconds": seconds, "made": time.time(), "digest": digest(p)} for f in formats})
        save(now)
        if body.post:  # làm cả hai khổ thì đăng bản ngang, bản dọc có nút đăng riêng
            try:
                publish(pid, formats[0], body.post, job)
            except youtube.YouTubeError as e:
                raise youtube.YouTubeError(f"Video đã làm xong nhưng chưa đăng được. {e}")
    start(pid, "render", "Đang chờ tới lượt", work)
    return read(pid)


def youtube_file():
    path = DATA / "youtube.json"
    return {"client": None, "channels": [], "plans": {}, **(json.loads(path.read_text()) if path.exists() else {})}


def channel_of(cid):
    found = next((c for c in youtube_file()["channels"] if c["id"] == cid), None)
    if not found:
        raise HTTPException(404, "Kênh này chưa được nối. Vào mục YouTube để nối.")
    return found


def publish(pid, fmt, post, job):
    p, channel = load(pid), channel_of(post.channel)
    job.update(progress=0, message=f"Đang đăng lên {channel['title']}")
    video = youtube.upload(youtube_file()["client"], channel, folder(pid) / f"{fmt}.mp4", youtube.details(p, post.privacy, post.kids), lambda x: job.update(progress=round(x, 3)))
    now = load(pid)
    now["posts"].append({"format": fmt, "channel": channel["title"], "privacy": post.privacy, "url": "https://youtu.be/" + video, "at": time.time()})
    save(now)


@app.post("/api/projects/{pid}/youtube")
def post_video(pid: str, body: PostFile):
    channel_of(body.channel)
    if not (folder(pid) / f"{body.format}.mp4").exists():
        raise HTTPException(404, "Chưa có video ở khổ này.")
    start(pid, "post", "Đang chờ tới lượt đăng", lambda job: publish(pid, body.format, body, job))
    return read(pid)


@app.get("/api/youtube")
def youtube_state():
    y = youtube_file()
    return {"ready": bool(y["client"]), "back": BACK, "channels": [{"id": c["id"], "title": c["title"], "plan": y["plans"].get(c["id"])} for c in y["channels"]]}


@app.put("/api/youtube")
def youtube_client(body: Client):
    y = youtube_file()
    if y["client"] and y["client"]["id"] != body.id:
        y["channels"] = []  # quyền của kênh chỉ dùng được với đúng client đã xin
    store(DATA / "youtube.json", {**y, "client": body.model_dump()}, 0o600)
    return youtube_state()


asked = {}  # state -> (verifier, Gmail), mỗi lần nối dùng một lần
BACK = URL + "/youtube/xong"


@app.post("/api/youtube/connect")
def youtube_connect(body: Connect):
    client = youtube_file()["client"]
    if not client:
        raise HTTPException(422, "Chưa có Client ID của Google.")
    url, state, verifier = youtube.begin(client, body.email, BACK)
    asked[state] = verifier, body.email
    return {"url": url}


@app.get("/youtube/xong")
def youtube_done(state: str = "", code: str = "", error: str = ""):
    verifier, email = asked.pop(state, (None, ""))
    page = lambda title, text, status=200: HTMLResponse(f'<!doctype html><html lang="vi"><meta charset="utf-8"><title>{title}</title><link rel="stylesheet" href="/style.css"><main class="alone"><h1>{html.escape(title)}</h1><p>{html.escape(text)}</p><p><a href="/">Về Xưởng video</a></p></main></html>', status)
    if not verifier or not code:
        return page("Chưa nối được kênh", "Bạn đã bấm từ chối." if error == "access_denied" else "Lượt nối này đã hết hạn. Hãy bấm nối lại từ trang chính.", 400)
    try:
        y = youtube_file()
        channel = youtube.finish(y["client"], code, verifier, BACK)
    except youtube.YouTubeError as e:
        return page("Chưa nối được kênh", str(e), 400)
    if email and channel["id"] in y["plans"]:
        y["plans"][channel["id"]]["email"] = email
    elif email:
        y["plans"][channel["id"]] = Plan(email=email).model_dump()
    others = [c["id"] for c in y["channels"]]  # nối lại thì giữ nguyên thứ tự
    y["channels"] = [channel if c == channel["id"] else old for c, old in zip(others, y["channels"])] + ([] if channel["id"] in others else [channel])
    store(DATA / "youtube.json", y, 0o600)
    return page("Đã nối kênh " + channel["title"], "Từ giờ tool đăng được video lên kênh này. Bạn có thể đóng trang này.")


@app.put("/api/youtube/{cid}")
def youtube_plan(cid: str, body: Plan):
    channel_of(cid)
    y = youtube_file()
    y["plans"][cid] = {**body.model_dump(), "voice": voice.fit(body.voice, body.lang), "topic": body.topic.strip()}
    store(DATA / "youtube.json", y, 0o600)
    return youtube_state()


@app.delete("/api/youtube/{cid}")
def youtube_forget(cid: str):
    youtube.forget(channel_of(cid))
    y = youtube_file()
    store(DATA / "youtube.json", {**y, "channels": [c for c in y["channels"] if c["id"] != cid]}, 0o600)
    return youtube_state()


@app.get("/api/stats")
def channel_stats(days: Literal["7", "28", "90", "365"] = "28", fresh: bool = False):
    y = youtube_file()
    posts = [p["channel"] for f in DATA.glob("*/project.json") for p in json.loads(f.read_text()).get("posts", [])]
    posts += [p["channel"] for f in CUTS.glob("*/cat.json") for c in json.loads(f.read_text())["clips"] for p in c["posts"]]
    return [{**c, "posted": posts.count(c["title"])} for c in stats.channels(y["client"], y["channels"], int(days), fresh)]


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
    for n, line in enumerate(p["scenes"][index]["lines"], 1):
        voice.forget(folder(pid) / "giong", [line], p["lang"], writer.speaker(p, p["scenes"][index], n)[0], {x["word"]: x["spoken"] for x in p["say"]})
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
    return [{"name": n, "lang": voice.language(n), "about": f"{g}, {'giọng' if n in voice.ENGLISH else 'miền'} {m}, {s}"} for n, (g, m, s) in voice.VOICES.items()]


@app.get("/api/voices/{name}.wav")
def sample(name: str):
    if name not in voice.VOICES:
        raise HTTPException(404, "Không có giọng này.")
    lang = voice.language(name)
    voice.speak(DATA / "giong-mau", voice.SAMPLE[lang], lang, name, {})
    return FileResponse(voice.cached(DATA / "giong-mau", voice.SAMPLE[lang], lang, name), media_type="audio/wav")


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


# ---------- cắt Shorts ----------
CUTS, cuts_lock = DATA / "cat", Lock()
Frame = Literal["nen_mo", "day"]


class CutRequest(BaseModel):
    request: str = Field(min_length=1, max_length=4000)
    frame: Frame = "nen_mo"


class NewCut(CutRequest):
    url: str = Field("", max_length=2000)
    project: str = ""


class Name(BaseModel):
    title: str = Field(max_length=100)


def cut_folder(cid):
    if not re.fullmatch(r"[0-9a-f]{12}", cid) or not (CUTS / cid / "cat.json").exists():
        raise HTTPException(404, "Không tìm thấy video này.")
    return CUTS / cid


def load_cut(cid):
    return json.loads((cut_folder(cid) / "cat.json").read_text())


def change_cut(cid, change):
    with cuts_lock:  # đổi tiêu đề trong lúc đang cắt không được ghi đè lên nhau
        c = load_cut(cid)
        change(c)
        store(CUTS / cid / "cat.json", c)
    return c


def view_cut(cid):
    job = job_of(cid)
    c = load_cut(cid)
    return {**c, "channel": load(c["project"])["channel"] if c["project"] and (DATA / c["project"] / "project.json").exists() else "", "job": job,
            "tiktok": [p["from"].split("/")[1] for p in tiktok_file()["posts"] if p["from"].startswith(cid + "/")]}


def cut_source(c):
    path = DATA / c["project"] / "ngang.mp4" if c["project"] else CUTS / c["id"] / "nguon.mp4"
    if not path.exists():
        raise shorts.ShortsError("Video gốc không còn trên máy chủ.")
    return path


def cut_work(cid, body, job):
    home, c = cut_folder(cid), load_cut(cid)
    step = lambda text: lambda x: job.update(progress=round(x, 3), message=text)
    if not c["project"] and not (home / "nguon.mp4").exists():
        job["message"] = "Đang tải video"
        title = shorts.fetch(c["url"], home, step("Đang tải video"))
        c = change_cut(cid, lambda c: c.update(title=title or c["url"]))
    source = cut_source(c)
    length, width, height = shorts.probe(source)
    c = change_cut(cid, lambda c: c.update(seconds=length))
    project = load(c["project"]) if c["project"] else None
    clips = shorts.ranges(body.request)
    if clips is None:
        job.update(progress=0, message="Đang nghe lời trong video")
        lines = shorts.cues((DATA / c["project"] / "phu-de.srt").read_text()) if project and (DATA / c["project"] / "phu-de.srt").exists() else shorts.transcript(source, home, c["url"], length, step("Đang nghe lời trong video"))
        job.update(progress=0, message="AI đang tìm đoạn cần cắt")
        clips = shorts.choose(body.request, lines, settings())
    many = len(clips) > 1
    clips = [{"id": secrets.token_hex(4), "posts": [], **x, "title": x["title"] or (f"{c['title'][:85]} ({'part' if project and project['lang'] == 'en' else 'phần'} {n})" if many else c["title"][:100])} for n, x in enumerate(shorts.check(clips, length), 1)]
    for n, clip in enumerate(clips):
        text = f"Đang cắt đoạn {n + 1}/{len(clips)}" if many else "Đang cắt"
        job.update(progress=round(n / len(clips), 3), message=text)
        out = home / f"{clip['id']}.mp4"
        if not (project and shorts.redraw(project, DATA / c["project"], clip, out, home / "ve", lambda x, m: job.update(progress=round((n + x) / len(clips), 3), message=text))):
            shorts.encode(source, out, clip["start"], clip["end"], shorts.reframe(width, height, body.frame))
        change_cut(cid, lambda c: c["clips"].append(clip))


@app.get("/api/cuts")
def cuts():
    items = [load_cut(f.parent.name) for f in CUTS.glob("*/cat.json")]
    return [{**{k: c[k] for k in ("id", "title", "url", "created", "seconds")}, "clips": len(c["clips"]), "running": jobs.get(c["id"], {}).get("state") == "running"} for c in sorted(items, key=lambda c: -c["created"])]


@app.post("/api/cuts")
def new_cut(body: NewCut):
    url, pid = body.url.strip(), body.project
    if url and (vid := shorts.video_id(url)):  # video đăng từ tool này thì dùng luôn bản gốc, kể cả khi đang riêng tư
        pid = next((f.parent.name for f in DATA.glob("*/project.json") if any(p["format"] == "ngang" and p["url"].endswith("/" + vid) for p in load(f.parent.name)["posts"])), pid)
    if pid and not (folder(pid) / "ngang.mp4").exists():
        raise HTTPException(422, "Video này chưa có bản ngang để cắt.")
    if not pid and not url:
        raise HTTPException(422, "Hãy dán đường dẫn video.")
    cid = secrets.token_hex(6)
    (CUTS / cid).mkdir(parents=True)
    store(CUTS / cid / "cat.json", {"id": cid, "created": time.time(), "url": url, "project": pid, "title": load(pid)["title"] if pid else url, "seconds": 0, "clips": []})
    start(cid, "cut", "Đang chờ tới lượt", lambda job: cut_work(cid, body, job))
    return view_cut(cid)


@app.get("/api/cuts/{cid}")
def read_cut(cid: str):
    return view_cut(cid)


@app.post("/api/cuts/{cid}/clips")
def more_clips(cid: str, body: CutRequest):
    cut_folder(cid)
    start(cid, "cut", "Đang chờ tới lượt", lambda job: cut_work(cid, body, job))
    return view_cut(cid)


@app.delete("/api/cuts/{cid}")
def remove_cut(cid: str):
    busy(cid)
    shutil.rmtree(cut_folder(cid))
    jobs.pop(cid, None)
    return {}


def clip_of(c, clip):
    found = next((x for x in c["clips"] if x["id"] == clip), None)
    if not found:
        raise HTTPException(404, "Không tìm thấy đoạn này.")
    return found


@app.put("/api/cuts/{cid}/clips/{clip}")
def rename_clip(cid: str, clip: str, body: Name):
    change_cut(cid, lambda c: clip_of(c, clip).update(title=body.title.strip() or clip_of(c, clip)["title"]))
    return view_cut(cid)


@app.delete("/api/cuts/{cid}/clips/{clip}")
def remove_clip(cid: str, clip: str):
    busy(cid)
    change_cut(cid, lambda c: c["clips"].remove(clip_of(c, clip)))
    (CUTS / cid / f"{clip}.mp4").unlink(missing_ok=True)
    return view_cut(cid)


@app.post("/api/cuts/{cid}/clips/{clip}/youtube")
def post_clip(cid: str, clip: str, body: Post):
    channel = channel_of(body.channel)
    clip_of(load_cut(cid), clip)

    def work(job):
        c = load_cut(cid)
        project = load(c["project"]) if c["project"] else None
        title = clip_of(c, clip)["title"]
        lang = language_of(title, project)
        about = {"title": title, "description": "#Shorts", "tags": project["tags"] if project else [], "style": "nguoi_que", "lang": lang}
        full = next((p["url"] for p in project["posts"] if p["format"] == "ngang" and p["privacy"] != "private"), "") if project else ""
        if full:
            about["description"] = f"{'Xem bản đầy đủ' if lang == 'vi' else 'Watch the full story'}: {full}\n\n#Shorts"
        job["message"] = f"Đang đăng lên {channel['title']}"
        video = youtube.upload(youtube_file()["client"], channel, CUTS / cid / f"{clip}.mp4", youtube.details(about, body.privacy, body.kids), lambda x: job.update(progress=round(x, 3)))
        change_cut(cid, lambda c: clip_of(c, clip)["posts"].append({"channel": channel["title"], "privacy": body.privacy, "url": "https://youtu.be/" + video, "at": time.time()}))
    start(cid, "post", "Đang chờ tới lượt đăng", work)
    return view_cut(cid)


@app.get("/api/cuts/{cid}/files/{name}")
def cut_file(cid: str, name: str, tai: bool = False):
    c, path = load_cut(cid), cut_folder(cid)
    if name == "nguon.mp4":
        try:
            return FileResponse(cut_source(c))
        except shorts.ShortsError as e:
            raise HTTPException(404, str(e))
    clip = clip_of(c, name.removesuffix(".mp4"))
    title = re.sub(r"[^\w\- ]", "", clip["title"]).strip() or "shorts"
    return FileResponse(path / f"{clip['id']}.mp4", filename=f"{title}.mp4" if tai else None)


# ---------- TikTok, tách hẳn với YouTube ----------
tiktok_lock = Lock()


class Account(BaseModel):
    name: str = Field(max_length=60, pattern=r"^\s*@?[\w.]+\s*$")
    topic: str = Field("", max_length=2000)


class Export(BaseModel):
    """Lấy một khổ video của project, hoặc một đoạn clip của cut."""
    project: str = ""
    format: Literal["ngang", "doc"] = "doc"
    cut: str = ""
    clip: str = ""
    account: str = Field("", max_length=20)


class Queued(BaseModel):
    caption: str = Field(max_length=2200)
    account: str = Field("", max_length=20)
    posted: bool = False
    url: str = Field("", max_length=300, pattern=r"^(https://([a-z]+\.)?tiktok\.com/\S*)?$")


def tiktok_file():
    path = DATA / "tiktok.json"
    return {"accounts": [], "posts": [], **(json.loads(path.read_text()) if path.exists() else {})}


def change_tiktok(change):
    with tiktok_lock:
        t = tiktok_file()
        change(t)
        store(DATA / "tiktok.json", t)
    return t


def one_of(items, key):
    found = next((x for x in items if x["id"] == key), None)
    if not found:
        raise HTTPException(404, "Không tìm thấy mục này trong TikTok.")
    return found


def language_of(title, project):
    return project["lang"] if project else "vi" if re.search("[à-ỹđ]", title.lower()) else "en"


def named(t, body, aid=""):
    name = body.name.strip().lstrip("@")
    if any(a["name"].lower() == name.lower() and a["id"] != aid for a in t["accounts"]):
        raise HTTPException(409, f"Đã có tài khoản @{name}.")
    return {"name": name, "topic": body.topic.strip()}


@app.get("/api/tiktok")
def tiktok_state():
    return tiktok_file()


@app.post("/api/tiktok/accounts")
def tiktok_add(body: Account):
    return change_tiktok(lambda t: t["accounts"].append({"id": "tt" + secrets.token_hex(4), **named(t, body)}))


@app.put("/api/tiktok/accounts/{aid}")
def tiktok_edit(aid: str, body: Account):
    return change_tiktok(lambda t: one_of(t["accounts"], aid).update(named(t, body, aid)))


@app.delete("/api/tiktok/accounts/{aid}")
def tiktok_remove(aid: str):
    def change(t):
        t["accounts"].remove(one_of(t["accounts"], aid))
        for p in t["posts"]:
            if p["account"] == aid:
                p["account"] = ""
    return change_tiktok(change)


@app.post("/api/tiktok/posts")
def tiktok_export(body: Export):
    accounts = tiktok_file()["accounts"]
    topic = one_of(accounts, body.account)["topic"] if body.account else ""
    lines, ready = [], ""
    if body.cut:
        c = load_cut(body.cut)
        clip = clip_of(c, body.clip)
        path, title, key = CUTS / body.cut / f"{body.clip}.mp4", clip["title"], f"{body.cut}/{body.clip}"
        project = load(c["project"]) if c["project"] and (DATA / c["project"] / "project.json").exists() else None
        said, heard = DATA / (c["project"] or "-") / "phu-de.srt", CUTS / body.cut / "loi.json"
        every = shorts.cues(said.read_text()) if said.exists() else json.loads(heard.read_text()) if heard.exists() else []
        lines = [text for a, b, text in every if b > clip["start"] and a < clip["end"]]
    else:
        project = load(body.project)
        path, title, key, ready = folder(body.project) / f"{body.format}.mp4", project["title"], f"{body.project}/{body.format}", project["caption"]
    if not path.exists():
        raise HTTPException(404, "Chưa có video để xuất.")
    note = ""
    if not ready:
        try:
            ready = tiktok.describe(title, lines, language_of(title, project), bool(body.cut), topic, settings())
        except writer.WriterError as e:
            ready, note = title, f"AI chưa viết được mô tả, tạm dùng tiêu đề. {e}"
    seconds, width, height = shorts.probe(path)
    pid = secrets.token_hex(6)
    (DATA / "tiktok").mkdir(exist_ok=True)
    copy = DATA / "tiktok" / f"{pid}.mp4"  # bản riêng, xoá video gốc thì hàng chờ TikTok vẫn còn
    try:
        os.link(path, copy)
    except OSError:
        shutil.copyfile(path, copy)
    change_tiktok(lambda t: t["posts"].append({"id": pid, "from": key, "title": title, "caption": ready, "account": body.account, "seconds": round(seconds, 1),
                                               "wide": width > height, "created": time.time(), "posted": 0, "url": ""}))
    return {"id": pid, "note": note}


@app.put("/api/tiktok/posts/{pid}")
def tiktok_save(pid: str, body: Queued):
    def change(t):
        p = one_of(t["posts"], pid)
        if body.account:
            one_of(t["accounts"], body.account)
        p.update(caption=body.caption.strip(), account=body.account, url=body.url, posted=(p["posted"] or time.time()) if body.posted else 0)
    return change_tiktok(change)


@app.delete("/api/tiktok/posts/{pid}")
def tiktok_delete(pid: str):
    t = change_tiktok(lambda t: t["posts"].remove(one_of(t["posts"], pid)))
    (DATA / "tiktok" / f"{pid}.mp4").unlink(missing_ok=True)
    return t


@app.get("/api/tiktok/posts/{pid}.mp4")
def tiktok_video(pid: str, tai: bool = False):
    p = one_of(tiktok_file()["posts"], pid)
    title = re.sub(r"[^\w\- ]", "", p["title"]).strip() or "tiktok"
    return FileResponse(DATA / "tiktok" / f"{pid}.mp4", filename=f"{title}.mp4" if tai else None)


app.mount("/stage", StaticFiles(directory=ROOT / "stage"))
app.mount("/fonts", StaticFiles(directory=ROOT / "fonts"))
app.mount("/", StaticFiles(directory=ROOT / "static", html=True))

if __name__ == "__main__":
    import uvicorn
    DATA.mkdir(exist_ok=True)
    if sys.argv[1:] == ["mat-khau"]:
        import getpass
        try:
            account.set(getpass.getpass("Mật khẩu mới: ") if sys.stdin.isatty() else sys.stdin.readline().rstrip("\n"))
        except ValueError as e:
            sys.exit(str(e))
        sys.exit("Đã đặt mật khẩu. Khởi động lại tool để áp dụng.")
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
