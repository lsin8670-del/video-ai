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
from copy import deepcopy
from pathlib import Path
from threading import Lock, RLock
from typing import Annotated, Any, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import AfterValidator, BaseModel, Field, StringConstraints
from starlette.concurrency import run_in_threadpool
from starlette.requests import ClientDisconnect

import anh
import art
import bao
import bia
import binhluan
import buoc
import giong
import goiy
import lich
import mau
import moi
import nguoi
import nhac
import phude
import render
import shorts
import soat
import stats
import tacpham
import thoai
import tiktok
import tuan
import traloi
import tucat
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
OLD = {"voice": voice.DEFAULT, "platform": "youtube", "tone": "gan_gui", "formats": ["ngang"], "caption": "", "host": "nu", "style": "so_do", "cast": [], "posts": [], "channel": "", "covers": [], "chosen": 0, "covered": 0, "series": "", "episode": 0, "subs": {}, "music": False, "volume": nhac.USUAL, "scares": False, "feel": False, "lips": False, "step": "", "go": False, "recast": None, "book": None}  # cho kịch bản lưu trước khi có các mục này
jobs, runner = {}, ThreadPoolExecutor(1)
project_lock = RLock()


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
    p = {**deepcopy(OLD), **json.loads((folder(pid) / "project.json").read_text())}
    if p["platform"] == "ca_hai":  # lựa chọn cũ, nay YouTube và TikTok tách riêng
        p["platform"] = "youtube"
    p["voice"] = voice.fit(p["voice"], p["lang"])
    if p["style"] == tacpham.STYLE:
        return {**p, **tacpham.clean(p)}
    fresh = writer.clean(p, p["style"])
    p["scenes"], p["cast"] = fresh["scenes"], fresh["cast"]  # kịch bản cũ chưa có hình và nét mặt
    if p["style"] in writer.ACTED and not p["scenes"]:
        p["step"] = p["step"] or "doc"
    return p


def store(path, data, mode=0o644):
    tmp = path.with_suffix(".tmp")
    tmp.touch(mode=mode)
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    tmp.replace(path)


def save(p):
    store(DATA / p["id"] / "project.json", p)


def change_project(pid, change):
    """Đọc bản mới nhất, sửa rồi ghi trong một lượt, để việc chạy lâu không ghi đè chỗ vừa sửa."""
    with project_lock:
        p = load(pid)
        change(p)
        save(p)
    return p


def digest(p):
    if p["style"] == tacpham.STYLE:
        parts = [nhac.bare(p["scenes"]), p["say"], p["style"], p["lang"], p["voice"], thoai.heard(nguoi.bare(p["cast"]), p["scenes"])] + nhac.marks(p)
        return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()
    look = [p["style"], nguoi.bare(p["cast"])] if p["style"] == "nguoi_que" else [p["theme"], p["host"]]
    parts = [nhac.bare(p["scenes"]), p["say"], look[0], p["lang"], p["voice"], look[1]] + (nhac.marks(p) + giong.marks(p) if p["style"] == "nguoi_que" else []) + moi.marks(p)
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
    return {**p, "videos": {f: {"seconds": v["seconds"], "made": v["made"], "stale": v["digest"] != digest(p), **({"marks": v["marks"]} if "marks" in v else {})} for f, v in videos.items()},
            **({"tail": tacpham.tail(p), "book": {**p["book"], "draft": [{"chapter": d["chapter"], "part": d["part"]} for d in p["book"]["draft"]]}} if p["style"] == tacpham.STYLE else {}),
            "covers": p["covers"] if (DATA / p["id"] / "bia-1.jpg").exists() else [], "subs": fresh_subs(p), "shorts": auto_state(p), "job": job, "art": art.used(p["scenes"]), "warnings": [[] if p["style"] == tacpham.STYLE else writer.unsupported_numbers(s, p["content"]) for s in p["scenes"]]}


def job_of(pid):
    """Đọc trước khi đọc file: thấy việc đã xong thì file chắc chắn đã có kết quả."""
    return dict(jobs[pid]) if pid in jobs else None


def busy(pid):
    if jobs.get(pid, {}).get("state") == "running":
        raise HTTPException(409, "Video này đang được xử lý. Hãy chờ xong rồi thử lại.")


def start(pid, kind, message, work):
    with project_lock:  # bấm hai lần liền nhau không được thành hai lượt đăng
        busy(pid)
        job = jobs[pid] = lich.Job(jobs, kind=kind, state="running", progress=0, message=message)

    def run():
        try:
            work(job)
            job.update(state="done", progress=1)
        except (writer.WriterError, youtube.YouTubeError, shorts.ShortsError) as e:
            job.update(state="failed", message=str(e))
        except HTTPException as e:
            job.update(state="failed", message=e.detail)
        except lich.Halted as e:
            job.update(state="stopped", message=str(e))
        except Exception:
            logging.exception("Việc %s của %s lỗi", kind, pid)
            job.update(state="failed", message="Có lỗi khi xử lý. Hãy thử lại, chi tiết nằm trong log của tool.")
        if job["state"] == "failed" and not job.soft:  # lịch còn thử lại, hỏng hẳn thì lịch tự báo
            tell_failed(pid, job)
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
SubLang = Literal[tuple(phude.LANGS)]


class NewProject(BaseModel):
    channel: str = Field("", max_length=100)
    style: Style | Literal[tacpham.STYLE] = "so_do"
    work: str = Field("", max_length=90)  # hai mục này của kiểu tóm tắt tác phẩm, kiểu đó không bắt buộc có content
    minutes: Literal[tacpham.MINUTES] = 10
    talk: bool = True
    voice: Voice = voice.DEFAULT
    platform: Platform = "youtube"
    formats: Formats = ["ngang"]
    host: Host = "nu"
    tone: Tone = "gan_gui"
    content: str = Field("", max_length=60000)
    lang: Lang = "vi"
    length: Length = "vua"
    theme: str = Field("vang", pattern="^(vang|xanh|la|cam)$")


class Edit(BaseModel):
    content: str = Field("", max_length=60000)
    channel: str = Field("", max_length=100)
    voice: Voice = voice.DEFAULT
    platform: Platform = "youtube"
    formats: Formats = ["ngang"]
    host: Host = "nu"
    caption: str = ""
    title: str = ""
    description: str = ""
    tags: list[str] = []
    series: str = Field("", max_length=60)
    episode: int = Field(0, ge=0, le=9999)
    say: list[dict] = []
    cast: list[dict] = []
    scenes: list[dict] = []
    recast: list[dict] | None = None
    book: dict | None = None
    music: bool = False
    volume: int = Field(nhac.USUAL, ge=0, le=100)
    scares: bool = False
    feel: bool = False
    lips: bool = False
    theme: str = Field("vang", pattern="^(vang|xanh|la|cam)$")


class Post(BaseModel):
    channel: str = Field(max_length=100)
    privacy: Literal["public", "unlisted", "private"]
    kids: bool = False
    at: float = 0  # hẹn giờ công khai, 0 là không hẹn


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
    series: str = Field("", max_length=60)
    subs: list[SubLang] = []


class Settings(BaseModel):
    endpoint: str = Field("", max_length=300, pattern=r"^(https?://\S+)?$")
    key: str = Field("", max_length=500)
    model: str = Field("", max_length=100)


def every_project():
    return [load(f.parent.name) for f in DATA.glob("*/project.json")]


def add_project(p):
    """Ghi video mới. Kênh làm series thì đây là tập kế tiếp, hai video tạo cùng lúc không trùng số tập."""
    with project_lock:
        y = youtube_file()
        name = y["plans"].get(p["channel"], {}).get("series", "") if p["platform"] != "tiktok" else ""
        if name:
            last = y["episodes"].get(p["channel"], {}).get(name, 0)
            p.update(series=name, episode=max([last, *(q["episode"] for q in every_project() if q["channel"] == p["channel"] and q["series"] == name)]) + 1)
        (DATA / p["id"]).mkdir(parents=True)
        save(p)
    return p


def topic_of(p):
    """Chủ đề của kênh YouTube hoặc tài khoản TikTok mà video này làm cho."""
    if p["platform"] == "tiktok":
        return next((a["topic"] for a in tiktok_file()["accounts"] if a["id"] == p["channel"]), "")
    topic = youtube_file()["plans"].get(p["channel"], {}).get("topic", "")
    if p["series"]:
        where = f"là tập {p['episode']} của" if p["episode"] else "nằm trong"
        topic += f"\nVideo này {where} series {p['series']}, mỗi tập một truyện trọn vẹn. Câu cuối cùng của video là người dẫn truyện mời người xem đăng ký kênh để đón tập sau, một câu ngắn, tự nhiên, không hứa trước nội dung."
    return topic


# ---------- các bước của video có nhân vật ----------
# step khi chưa có kịch bản: doc là chờ AI đọc nhân vật, chon là chờ người dùng chốt nhân vật, viet là đã chốt, dich là bản dịch đang dở. Rỗng là không còn gì chờ.
def compose(pid, chosen=False, fresh=False):
    """Làm tiếp bước đang dở. Đọc xong nhân vật thì dừng chờ người dùng, trừ video có go. chosen: người dùng đã chốt nhân vật. fresh: đọc lại nội dung mới."""
    with project_lock:
        busy(pid)
        p = load(pid)
        if p["style"] == tacpham.STYLE:
            if p["step"] == tacpham.WAIT and not chosen:
                return start(pid, "outline", "AI đang lập dàn ý", lambda job: outline_work(pid))
            try:
                tacpham.ready(p)
            except ValueError as e:
                raise HTTPException(422, str(e))
            if not p["scenes"]:
                change_project(pid, lambda now: now.update(step=tacpham.WRITING))
            return start(pid, "write", "AI đang viết lời kể", lambda job: write_work(pid, job))
        reading = p["step"] == "doc" and not chosen
        if p["step"] == "dich":
            return start(pid, "write", "AI đang dịch kịch bản", lambda job: translate_script(pid, job))
        if p["style"] in writer.ACTED and not reading:
            change_project(pid, lambda now: now.update(step="viet"))

        def work(job):
            if reading:
                read_people(pid, job, fresh)
                if not p["go"]:
                    return
                job.update(kind="write", message="AI đang viết kịch bản")
            write_script(pid, job)
        start(pid, "cast" if reading else "write", "AI đang tìm nhân vật trong nội dung" if reading else "AI đang viết kịch bản", work)


def read_people(pid, job, fresh):
    job.update(progress=0)
    p = load(pid)
    found = buoc.read(p["content"], settings(), p["lang"], p["voice"])
    change_project(pid, lambda now: now.update(cast=buoc.merge(now["cast"], found, not fresh)[:buoc.MANY], step="viet" if p["go"] else "chon"))


def write_script(pid, job):
    p, step = load(pid), lambda x, m: job.update(progress=round(x, 3), message=m)
    cast = [{k: v for k, v in c.items() if k != "was"} for c in (p["cast"] if p["recast"] is None else p["recast"])] if p["style"] in writer.ACTED else None
    script = writer.write(p["content"], settings(), p["lang"], p["length"], p["platform"], p["tone"], p["style"], step, p["voice"], cast, topic_of({**p, "channel": ""} if follows(p) else p) + manner_of(p))
    unlike_sample(p, script, job, cast)
    if cast is not None:
        buoc.only(script, cast, p["content"], p["lang"], settings(), step)
        script.update(cast=cast, step="", go=False, recast=None)
    set_mood(p, script, job)
    set_reads(p, script, job)
    change_project(pid, lambda now: now.update(script))


def outline_work(pid):
    got = tacpham.outline(load(pid), settings())
    change_project(pid, lambda now: now.update(got))


def write_work(pid, job):
    """Viết các phần còn thiếu, xong phần nào ghi ngay phần đó nên bị ngắt thì lần sau viết tiếp."""
    keep = lambda one: change_project(pid, lambda now: now["book"]["draft"].append(one))
    tacpham.write(load(pid), settings(), keep, lambda x, m: job.update(progress=round(x, 3), message=m))
    change_project(pid, lambda now: now.update(tacpham.finished(now)))


def translate_script(pid, job):
    p = load(pid)
    if not (DATA / p["goc"] / "project.json").exists():
        raise writer.WriterError("Video gốc đã bị xoá nên không dịch tiếp được.")
    script = writer.translate({**load(p["goc"]), "voice": p["voice"]}, settings(), p["lang"], lambda x, m: job.update(progress=round(x, 3), message=m))
    change_project(pid, lambda now: now.update({**script, "step": ""}))


@app.get("/api/projects")
def projects():
    items = every_project()
    return [{"id": p["id"], "style": p["style"], "title": p["title"] or p["content"][:70], "channel": p["channel"], "created": p["created"], "scenes": len(p["scenes"]),
             "videos": [f for f in p["videos"] if (DATA / p["id"] / f"{f}.mp4").exists()],
             "seconds": max((v["seconds"] for v in p["videos"].values()), default=0), "step": p["step"], "posted": bool(p["posts"]), "series": p["series"], "episode": p["episode"], "due": max((x.get("due", 0) for x in p["posts"]), default=0),
             "cover": {**{k: p[k] for k in ("style", "cast", "theme", "lang", "host")}, "scenes": p["scenes"][:1], "art": art.used(p["scenes"][:1])} if p["scenes"] else None,
             "running": jobs.get(p["id"], {}).get("state") == "running"} for p in sorted(items, key=lambda p: -p["created"])]


@app.post("/api/projects")
def create(body: NewProject):
    if body.style == tacpham.STYLE:
        return create_work(body)
    if len(body.content.strip()) < 20:
        raise HTTPException(422, "Nội dung quá ngắn.")
    if body.platform == "shorts" and body.length not in ("ngan", "vua"):
        raise HTTPException(422, "YouTube Shorts chỉ nhận video tối đa 3 phút. Hãy chọn độ dài ngắn hơn.")
    p = {"id": secrets.token_hex(6), "created": time.time(), "content": body.content.strip(), "channel": body.channel, "lang": body.lang, "length": body.length,
         "theme": body.theme, "voice": voice.fit(body.voice, body.lang), "platform": body.platform, "host": body.host, "style": body.style, "cast": [],
         "formats": body.formats, "tone": body.tone, "caption": "", "title": "", "description": "", "tags": [], "say": [], "scenes": [], "videos": {}, "go": lich.soft.get(), "music": nhac.READY and body.style == "nguoi_que", "scares": nhac.READY and body.style == "nguoi_que", "feel": giong.READY and body.style == "nguoi_que", "lips": True}
    p = add_project({**deepcopy(OLD), **p})
    compose(p["id"])
    return view(p)


def create_work(body):
    """Video tóm tắt tác phẩm: chỉ cần tên, tư liệu dán thêm là tuỳ ý. Lời kể chỉ có tiếng Việt."""
    if not writer.text(body.work, 90):
        raise HTTPException(422, "Hãy ghi tên tác phẩm.")
    if body.platform == "shorts":
        raise HTTPException(422, "Video tóm tắt dài hơn mức của YouTube Shorts. Hãy làm video thường rồi cắt Shorts.")
    p = add_project({**deepcopy(OLD), "id": secrets.token_hex(6), "created": time.time(), "content": body.content.strip(), "channel": body.channel, "lang": "vi", "length": "vua", "theme": body.theme,
                     "voice": voice.fit(body.voice, "vi"), "platform": body.platform, "host": "khong", "style": body.style, "formats": body.formats, "tone": "ke_chuyen", "title": body.work.strip(), "description": "", "tags": [], "say": [],
                     "scenes": [], "videos": {}, "music": nhac.READY, "step": tacpham.WAIT, "book": tacpham.fresh(body.work, body.minutes, body.talk)})
    compose(p["id"])
    return view(load(p["id"]))


@app.get("/api/projects/{pid}")
def read(pid: str):
    job = job_of(pid)
    return {**view(load(pid)), "job": job}


@app.put("/api/projects/{pid}")
def edit(pid: str, body: Edit):
    """Mục nào trang không gửi thì giữ nguyên."""
    with project_lock:
        busy(pid)
        old = load(pid)
        sent = {**old, **body.model_dump(exclude_unset=True)}
        if old["scenes"]:  # đã có kịch bản thì nội dung gốc chỉ để xem
            sent["content"] = old["content"]
        if old["style"] == tacpham.STYLE:
            try:
                script = tacpham.edit(old, sent)
            except ValueError as e:
                raise HTTPException(422, str(e))
            if old["scenes"] and not script["scenes"]:
                raise HTTPException(422, "Cần ít nhất một cảnh có lời đọc.")
            p = {**sent, **script, "lang": "vi", "voice": voice.fit(sent["voice"], "vi"), "series": writer.text(sent["series"], 60)}
            save(p)
            return view(p)
        if not old["scenes"] and "content" in body.model_fields_set and len(sent["content"].strip()) < 20:
            raise HTTPException(422, "Nội dung quá ngắn.")
        script = writer.clean(sent, old["style"])
        if not script["scenes"] and (old["scenes"] or old["style"] not in writer.ACTED):
            raise HTTPException(422, "Cần ít nhất một cảnh có lời đọc.")
        if not script["scenes"]:
            sent["recast"] = None
        if sent["recast"] is not None:  # danh sách chờ viết lại: hình và giọng áp dụng luôn cho kịch bản đang có
            sent["recast"] = writer.clean_cast(sent["recast"])
            now = {c["was"]: {k: v for k, v in c.items() if k != "was"} for c in sent["recast"] if c.get("was")}
            script["cast"] = [{**now[c["name"]], "name": c["name"]} if c["name"] in now else c for c in script["cast"]]
        p = {**sent, **script, "voice": voice.fit(sent["voice"], old["lang"]), "series": writer.text(sent["series"], 60)}
        if p["music"] and p["style"] == "nguoi_que":
            nhac.fill(p["scenes"])
        save(p)
    return view(p)


@app.post("/api/projects/{pid}/write")
def rewrite(pid: str):
    folder(pid)
    compose(pid, chosen=True)
    return read(pid)


@app.post("/api/projects/{pid}/cast")
def find_people(pid: str):
    """Đọc nhân vật từ nội dung, lần đầu bị hỏng hoặc khi nội dung vừa đổi."""
    with project_lock:
        busy(pid)
        p = load(pid)
        if p["scenes"] or p["style"] == tacpham.STYLE or p["step"] not in ("doc", "chon", "viet"):
            raise HTTPException(422, "Chỉ tìm nhân vật khi video chưa có kịch bản.")
        change_project(pid, lambda now: now.update(step="doc", go=p["go"] and p["step"] == "doc"))
        compose(pid, fresh=p["step"] != "doc")
    return read(pid)


class Chapter(BaseModel):
    plot: str = Field(min_length=10, max_length=1500)


def work_of(pid):
    busy(pid)
    p = load(pid)
    if p["style"] != tacpham.STYLE:
        raise HTTPException(422, "Chỉ video tóm tắt tác phẩm mới có dàn ý.")
    return p


@app.post("/api/projects/{pid}/outline")
def new_outline(pid: str):
    """AI lập lại dàn ý và nhân vật, khi lần trước bị hỏng hoặc người dùng muốn bản khác."""
    with project_lock:
        if work_of(pid)["scenes"]:
            raise HTTPException(422, "Video đã có kịch bản. Hãy bấm Sửa dàn ý trước.")
        change_project(pid, lambda now: now.update(step=tacpham.WAIT))
        compose(pid)
    return read(pid)


@app.delete("/api/projects/{pid}/script")
def open_outline(pid: str):
    """Bỏ kịch bản để sửa dàn ý. Video đã làm vẫn giữ."""
    with project_lock:
        work_of(pid)
        return view(change_project(pid, lambda now: now.update(tacpham.opened(now))))


@app.post("/api/projects/{pid}/chapters/{n}")
def rewrite_chapter(pid: str, n: int, body: Chapter):
    """Viết lại lời và hình của một chương, các chương khác giữ nguyên từng chữ."""
    with project_lock:
        p = work_of(pid)
        if not p["scenes"] or not 1 <= n <= len(p["book"]["chapters"]):
            raise HTTPException(404, "Không có chương này.")
        change_project(pid, lambda now: tacpham.again(now, n, body.plot))
        compose(pid, chosen=True)
    return read(pid)


class Wish(BaseModel):
    wish: str = Field("", max_length=300)


@app.post("/api/projects/{pid}/scenes/{index}/shots/{n}")
def another_shot(pid: str, index: int, n: int, body: Wish = Wish()):
    """AI chọn hình khác cho một câu, trang tự điền vào cảnh rồi lưu."""
    p = work_of(pid)
    if not 0 <= index < len(p["scenes"]) or not 0 <= n < len(p["scenes"][index]["shots"]):
        raise HTTPException(404, "Không có hình này.")
    try:
        return tacpham.another(p, index, n, body.wish, settings())
    except writer.WriterError as e:
        raise HTTPException(502, str(e))


class Speaker(BaseModel):
    who: str = Field("", max_length=40)


@app.put("/api/projects/{pid}/scenes/{index}/lines/{line}/who")
def change_speaker(pid: str, index: int, line: int, body: Speaker):
    """Đổi người nói một câu, hình của câu đó đổi theo để thấy mặt người nói. Trang tự điền vào cảnh rồi lưu."""
    p = work_of(pid)
    if not 0 <= index < len(p["scenes"]) or not 1 <= line <= len(p["scenes"][index]["lines"]):
        raise HTTPException(404, "Không có câu này.")
    return thoai.told_by(p["scenes"][index], line, body.who, p["cast"])


@app.get("/api/tacpham")
def work_words():
    return tacpham.words()


@app.delete("/api/projects/{pid}/redo")
def drop_redo(pid: str):
    """Thôi viết lại chương đang dở, dùng tiếp bản cũ."""
    with project_lock:
        work_of(pid)
        return view(change_project(pid, lambda now: now["book"].update(redo=0, draft=[])))


@app.post("/api/projects/{pid}/translate")
def translate(pid: str):
    """Tạo video mới bằng ngôn ngữ còn lại, video gốc giữ nguyên."""
    busy(pid)
    old = load(pid)
    if not old["scenes"]:
        raise HTTPException(422, "Chưa có kịch bản để dịch.")
    if old["style"] == tacpham.STYLE:
        raise HTTPException(422, "Kiểu tóm tắt tác phẩm chỉ có lời kể tiếng Việt.")
    lang = "en" if old["lang"] == "vi" else "vi"
    y = youtube_file()
    plans = {c["id"]: y["plans"][c["id"]] for c in y["channels"] if y["plans"].get(c["id"], {}).get("topic")}
    same = [c for c, plan in plans.items() if plan["lang"] == lang]
    channel = "" if old["platform"] == "tiktok" else old["channel"] if old["channel"] in same else same[0] if len(same) == 1 else ""
    p = add_project({**deepcopy(OLD), **{k: old[k] for k in ("content", "length", "theme", "platform", "host", "style", "formats", "tone", "music", "volume", "scares", "feel") if k in old},
                     "id": secrets.token_hex(6), "created": time.time(), "lang": lang, "channel": channel, "voice": voice.fit(plans[channel]["voice"] if channel else "", lang),
                     "lips": True, "title": "", "description": "", "tags": [], "say": [], "scenes": [], "videos": {}, "step": "dich", "goc": pid})
    compose(p["id"])
    return view(p)


@app.post("/api/projects/{pid}/render")
def make(pid: str, body: Build):
    p, path = load(pid), folder(pid)
    if body.post:
        can_post(body.post)
    formats = [f for f in render.FORMATS if f in body.formats]
    if not p["scenes"] or not formats:
        raise HTTPException(422, "Chưa có kịch bản hoặc chưa chọn khổ video.")

    long, more = p["style"] == tacpham.STYLE, {}
    left = tacpham.Left(tacpham.length(p), len(formats), bool(p["book"]["making"])) if long else None

    def step(job, x, m):
        reading = x < render.VOICE
        job.update(progress=round(x, 3), message=m, **({"left": left.tell(x / render.VOICE if reading else min((x - render.VOICE) / (render.DRAWN - render.VOICE), 1), reading)} if long else {}))

    def work(job):
        if long:  # tool bị tắt giữa chừng thì trang vẫn biết là đang làm dở
            change_project(pid, lambda now: now["book"].update(making=formats))
        seconds = render.build(p, path, formats, lambda x, m: step(job, x, m))
        if long:
            more["marks"] = tacpham.marks(p, shorts.cues((path / "phu-de.srt").read_text()))
            change_project(pid, lambda now: now["book"].update(making=[]))
            job.update(left=None)
        now = change_project(pid, lambda now: now["videos"].update({f: {"seconds": seconds, "made": time.time(), "digest": digest(p), **more} for f in formats}))
        if now["platform"] == "youtube" and "ngang" in formats and not now["covers"]:
            job.update(message="Đang làm ảnh bìa")
            try:
                make_covers(pid)
            except Exception:  # video đã xong, thiếu ảnh bìa thì vẫn dùng được và có nút làm lại
                logging.exception("Không làm được ảnh bìa cho %s", pid)
        if not job.soft:  # video của lịch có tin chờ duyệt riêng
            bao.tell("xong", f"Đã làm xong video: {now['title'] or 'Video mới'}", pid)
        auto_after(pid)
        if check_auto():
            check_start(pid)
        if body.post:  # làm cả hai khổ thì đăng bản ngang, bản dọc có nút đăng riêng
            try:
                publish(pid, formats[0], body.post, job)
            except youtube.YouTubeError as e:
                raise youtube.YouTubeError(f"Video đã làm xong nhưng chưa đăng được. {e}")
    start(pid, "render", "Đang chờ tới lượt", work)
    return read(pid)


@app.post("/api/projects/{pid}/stop")
def stop(pid: str):
    """Dừng ở lần báo tiến độ kế tiếp. Chương đã viết và đoạn đã vẽ được dùng lại khi làm tiếp."""
    folder(pid)
    with project_lock:
        job = jobs.get(pid)
        if not job or job["state"] != "running" or job["kind"] not in ("outline", "write", "render") or "posting" in job:
            raise HTTPException(409, "Không có việc nào đang dừng được.")
        job.halt = True
        job.update(message="Đang dừng")
    return read(pid)


tube_lock = Lock()


def youtube_file():
    path = DATA / "youtube.json"
    y = {"client": None, "channels": [], "plans": {}, "lists": {}, "episodes": {}, **(json.loads(path.read_text()) if path.exists() else {})}
    y["plans"] = {cid: {"series": "", "subs": [], **plan} for cid, plan in y["plans"].items()}  # kênh lưu trước khi có hai mục này
    return y


def change_youtube(change):
    with tube_lock:
        y = youtube_file()
        change(y)
        store(DATA / "youtube.json", y, 0o600)
    return y


def channel_of(cid):
    found = next((c for c in youtube_file()["channels"] if c["id"] == cid), None)
    if not found:
        raise HTTPException(404, "Kênh này chưa được nối. Vào mục YouTube để nối.")
    return found


def can_post(post):
    channel = channel_of(post.channel)
    if post.at and not time.time() + 600 < post.at < time.time() + 365 * 86400:
        raise HTTPException(422, "Giờ hẹn phải sau lúc này ít nhất 10 phút và trong vòng một năm.")
    return channel


def due(post):
    """Giờ hẹn đã qua trong lúc chờ làm video thì công khai luôn."""
    return post.at if post.at > time.time() + 60 else 0


def posted(channel, post, at, video):
    return {"cid": channel["id"], "channel": channel["title"], "privacy": "public" if post.at else post.privacy, "due": at, "url": "https://youtu.be/" + video, "at": time.time()}


def post_of(p, video):
    return next((x for x in p["posts"] if x["url"].endswith("/" + video)), None)


def keep(video, write):
    """Ghi lại video vừa lên kênh. Không ghi được thì phải nói rõ, kẻo người dùng đăng lại thành hai video."""
    try:
        write()
    except Exception:
        logging.exception("Không ghi lại được video đã đăng %s", video)
        raise HTTPException(500, f"Video đã lên kênh ở https://youtu.be/{video} nhưng tool không ghi lại được. Đừng đăng lại, hãy kiểm tra ổ đĩa của máy chủ.")


def same_film(p, post):
    """Phụ đề đang có đúng là của video đã đăng, chưa bị thay bởi lần làm sau với kịch bản khác."""
    own, last = p["videos"].get(post["format"]), max(p["videos"].values(), key=lambda v: v["made"], default=None)
    return bool(own) and own["made"] <= post["at"] and own["digest"] == last["digest"]


def dress(pid, video, job):
    """Gắn ảnh bìa, xếp danh sách phát và gửi phụ đề. Phần nào lỗi thì ghi lại để gửi lại sau, video đã đăng không bị ảnh hưởng."""
    p, home = load(pid), folder(pid)
    post = post_of(p, video)
    channel, done, notes = channel_of(post["cid"]), list(post.get("done", [])), []
    y = youtube_file()

    def step(key, message, act):
        if key in done:
            return
        job.update(message=message)
        try:
            act()
        except (youtube.YouTubeError, writer.WriterError) as e:
            notes.append(str(e))
        except Exception:
            logging.exception("Không gửi được phần %s của %s", key, video)
            notes.append("Có phần chưa gửi được, chi tiết nằm trong log của tool. Hãy bấm Gửi lại.")
        else:
            done.append(key)
            change_project(pid, lambda now: post_of(now, video).update(done=done))  # ghi ngay, tool dừng giữa chừng thì lần sau không gửi trùng

    def listed():
        made = youtube_file()["lists"].get(channel["id"], {}).get(p["series"])
        if made:
            try:
                return youtube.add_to_playlist(auth, made, video)
            except youtube.YouTubeError as e:
                if e.reason != "playlistNotFound":  # danh sách bị xoá trên YouTube thì tạo lại
                    raise
        made = youtube.playlist(auth, p["series"], p["lang"])
        change_youtube(lambda y: y["lists"].setdefault(channel["id"], {}).update({p["series"]: made}))
        youtube.add_to_playlist(auth, made, video)

    def translated(lang):
        make_subs(pid, [lang], job)
        youtube.caption(auth, video, lang, (home / f"phu-de.{lang}.srt").read_text())

    try:
        auth = youtube.access(y["client"], channel)
    except youtube.YouTubeError as e:
        notes.append(str(e))
    else:
        cover, srt = home / f"bia-{p['chosen'] + 1}.jpg", home / "phu-de.srt"
        if post["format"] == "ngang" and p["covers"] and cover.exists():
            step("bia", "Đang gắn ảnh bìa", lambda: youtube.thumbnail(auth, video, cover))
        series = p["series"] and "series" not in done
        wanted = {*y["plans"].get(channel["id"], {}).get("subs", []), *fresh_subs(p)} - {p["lang"]}
        extra = [x for x in sorted(wanted) if "srt-" + x not in done] if srt.exists() else []
        if youtube.MORE in channel.get("scope", ""):
            if series:
                step("series", "Đang xếp vào danh sách phát", listed)
            if srt.exists() and same_film(p, post):
                step("srt-" + p["lang"], "Đang gửi phụ đề", lambda: youtube.caption(auth, video, p["lang"], srt.read_text()))
                for x in extra:
                    step("srt-" + x, "Đang gửi phụ đề", lambda: translated(x))
            elif srt.exists() and (extra or "srt-" + p["lang"] not in done):
                notes.append("Video đã được làm lại sau khi đăng, phụ đề mới không khớp bài này nên không gửi.")
        elif series or extra:
            notes.append("Chưa gửi được phụ đề và danh sách phát. Hãy vào mục YouTube nối lại kênh để cho thêm quyền này, rồi bấm Gửi lại.")
    change_project(pid, lambda now: post_of(now, video).update(done=done, notes=list(dict.fromkeys(notes))))


def publish(pid, fmt, post, job):
    p, channel = load(pid), channel_of(post.channel)
    job.update(progress=0, message=f"Đang đăng lên {channel['title']}", posting=p["title"])
    at = due(post)
    video = youtube.upload(youtube_file()["client"], channel, folder(pid) / f"{fmt}.mp4", youtube.details({**p, "description": tacpham.about(p, fmt)} if p["style"] == tacpham.STYLE else p, "public" if post.at else post.privacy, post.kids, at), lambda x: job.update(progress=round(x, 3)))
    keep(video, lambda: change_project(pid, lambda now: now["posts"].append({"format": fmt, **posted(channel, post, at, video)})))
    tell_posted(f"{p['title']} (bản {'dọc' if fmt == 'doc' else 'ngang'})", channel, at, pid)
    try:
        dress(pid, video, job)
    except Exception:  # video đã lên kênh, báo cả lượt là lỗi thì người dùng sẽ đăng lại
        logging.exception("Không gắn thêm được gì cho %s", video)
        change_project(pid, lambda now: post_of(now, video).update(notes=["Video đã đăng nhưng ảnh bìa, danh sách phát hoặc phụ đề chưa gửi xong. Hãy bấm Gửi lại."]))


@app.post("/api/projects/{pid}/youtube/{video}")
def dress_again(pid: str, video: str):
    post = post_of(load(pid), video)
    if not post or not post.get("cid"):
        raise HTTPException(404, "Không tìm thấy bài đăng này.")
    channel_of(post["cid"])
    start(pid, "post", "Đang gửi lại", lambda job: dress(pid, video, job))
    return read(pid)


@app.post("/api/projects/{pid}/youtube")
def post_video(pid: str, body: PostFile):
    can_post(body)
    if not (folder(pid) / f"{body.format}.mp4").exists():
        raise HTTPException(404, "Chưa có video ở khổ này.")
    start(pid, "post", "Đang chờ tới lượt đăng", lambda job: publish(pid, body.format, body, job))
    return read(pid)


@app.get("/api/youtube")
def youtube_state():
    y = youtube_file()
    return {"ready": bool(y["client"]), "back": BACK, "channels": [{"id": c["id"], "title": c["title"], "plan": y["plans"].get(c["id"]), "more": youtube.MORE in c.get("scope", "")} for c in y["channels"]]}


@app.put("/api/youtube")
def youtube_client(body: Client):
    def change(y):
        if y["client"] and y["client"]["id"] != body.id:
            y["channels"] = []  # quyền của kênh chỉ dùng được với đúng client đã xin
        y["client"] = body.model_dump()
    forget_replies(change_youtube(change))
    weekly.prune()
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
        channel = youtube.finish(youtube_file()["client"], code, verifier, BACK)
    except youtube.YouTubeError as e:
        return page("Chưa nối được kênh", str(e), 400)

    def change(y):
        if email:
            y["plans"].setdefault(channel["id"], Plan().model_dump())["email"] = email
        others = [c["id"] for c in y["channels"]]  # nối lại thì giữ nguyên thứ tự
        y["channels"] = [channel if c == channel["id"] else old for c, old in zip(others, y["channels"])] + ([] if channel["id"] in others else [channel])
    change_youtube(change)
    return page("Đã nối kênh " + channel["title"], "Từ giờ tool đăng được video lên kênh này. Bạn có thể đóng trang này.")


@app.put("/api/youtube/{cid}")
def youtube_plan(cid: str, body: Plan):
    channel_of(cid)

    def change(y):
        plan = {**Plan().model_dump(), **y["plans"].get(cid, {}), **body.model_dump(exclude_unset=True)}  # mục nào trang không gửi thì giữ nguyên
        y["plans"][cid] = {**plan, "voice": voice.fit(plan["voice"], plan["lang"]), "topic": plan["topic"].strip(), "series": writer.text(plan["series"], 60)}
    change_youtube(change)
    return youtube_state()


@app.delete("/api/youtube/{cid}")
def youtube_forget(cid: str):
    youtube.forget(channel_of(cid))
    forget_replies(change_youtube(lambda y: y.update(channels=[c for c in y["channels"] if c["id"] != cid])))
    with comments_lock:  # gỡ kênh thì không giữ bình luận của người xem kênh đó
        store(DATA / "binh-luan.json", {k: v for k, v in comments_file().items() if k != cid})
    weekly.prune()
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
    p = scene_of(pid, index)
    clip = nhac.preview(p, index, *render.scene_audio(p, index, folder(pid)))
    path = folder(pid) / "nghe-thu.wav"
    voice.save(path, clip)
    return Response(path.read_bytes(), media_type="audio/wav")


@app.get("/api/projects/{pid}/scenes/{index}/timing")
def timing(pid: str, index: int):
    return render.scene_audio(scene_of(pid, index), index, folder(pid))[1]


@app.post("/api/projects/{pid}/scenes/{index}/reread")
def reread(pid: str, index: int):
    with project_lock:
        busy(pid)
        p = scene_of(pid, index)
        for n, line in enumerate(p["scenes"][index]["lines"], 1):
            giong.forget(folder(pid) / "giong", line, p["lang"], writer.speaker(p, p["scenes"][index], n)[0], {x["word"]: x["spoken"] for x in p["say"]})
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
    if not re.fullmatch(r"ngang\.mp4|doc\.mp4|phu-de(\.[a-z]{2})?\.srt|bia-[1-9]\.jpg", name) or not (folder(pid) / name).exists():
        raise HTTPException(404, "Chưa có file này.")
    title = re.sub(r"[^\w\- ]", "", load(pid)["title"]).strip() or "video"
    return FileResponse(folder(pid) / name, filename=f"{title} - {name}" if tai else None)


@app.delete("/api/projects/{pid}")
def remove(pid: str):
    with project_lock:
        busy(pid)
        p = load(pid)
        if p["posts"] and p["series"]:  # tập đã đăng vẫn còn trên kênh, tập sau không được dùng lại số này
            def change(y):
                past = y["episodes"].setdefault(p["channel"], {})
                past[p["series"]] = max(past.get(p["series"], 0), p["episode"])
            change_youtube(change)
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


# ---------- ảnh bìa, phụ đề, chấm kịch bản ----------
class Covers(BaseModel):
    texts: list[Annotated[str, Field(max_length=40)]] = Field([], max_length=bia.MANY)


class Chosen(BaseModel):
    chosen: int = Field(ge=0, lt=bia.MANY)


class Subs(BaseModel):
    langs: list[SubLang] = Field(min_length=1, max_length=len(phude.LANGS))


def make_covers(pid, texts=()):
    """Vẽ ảnh bìa. Có texts thì giữ mẫu cũ và chỉ đổi chữ."""
    p = load(pid)
    covers = [{**c, "text": writer.text(t, 40) or c["text"]} for c, t in zip(p["covers"], texts)] if texts and len(texts) == len(p["covers"]) else bia.think(p, settings())
    bia.draw(p, covers, folder(pid))
    change_project(pid, lambda now: now.update(covers=covers, chosen=now["chosen"] if texts and now["chosen"] < len(covers) else 0, covered=time.time()))


@app.post("/api/projects/{pid}/covers")
def new_covers(pid: str, body: Covers):
    if not load(pid)["scenes"]:
        raise HTTPException(422, "Chưa có kịch bản để làm ảnh bìa.")
    start(pid, "cover", "Đang làm ảnh bìa", lambda job: make_covers(pid, body.texts))
    return read(pid)


@app.put("/api/projects/{pid}/cover")
def choose_cover(pid: str, body: Chosen):
    def change(p):
        busy(pid)
        if body.chosen >= len(p["covers"]):
            raise HTTPException(404, "Không có mẫu này.")
        p["chosen"] = body.chosen
    return view(change_project(pid, change))


def fresh_subs(p):
    """Các bản dịch còn khớp với phụ đề của video hiện tại."""
    own = DATA / p["id"] / "phu-de.srt"
    now = phude.mark(own.read_text()) if own.exists() else ""
    return [lang for lang, made in p["subs"].items() if made == now and (DATA / p["id"] / f"phu-de.{lang}.srt").exists()]


def make_subs(pid, langs, job):
    p, home = load(pid), folder(pid)
    srt = (home / "phu-de.srt").read_text()
    todo = [x for x in langs if x != p["lang"] and x not in fresh_subs(p)]
    if not todo:
        return
    job.update(progress=0, message="AI đang dịch phụ đề")
    got = phude.translate(srt, todo, p["title"], settings(), lambda x: job.update(progress=round(x, 3)))
    for lang, text in got.items():
        (home / f"phu-de.{lang}.srt").write_text(text)
    change_project(pid, lambda now: now["subs"].update({lang: phude.mark(srt) for lang in got}))


@app.post("/api/projects/{pid}/subs")
def translate_subs(pid: str, body: Subs):
    if not (folder(pid) / "phu-de.srt").exists():
        raise HTTPException(422, "Hãy làm video trước, phụ đề lấy từ video đó.")
    start(pid, "subs", "Đang chờ tới lượt", lambda job: make_subs(pid, body.langs, job))
    return read(pid)


@app.post("/api/projects/{pid}/review")
def review(pid: str):
    p = load(pid)
    if not p["scenes"]:
        raise HTTPException(422, "Chưa có kịch bản để chấm.")
    try:
        return goiy.review(p, settings())
    except writer.WriterError as e:
        raise HTTPException(502, str(e))


# ---------- cách đọc từng câu ----------
def set_reads(p, script, job):
    """Kịch bản vừa viết xong thì chọn cách đọc. AI không chọn được thì đọc bình thường."""
    if p["style"] != "nguoi_que" or not p["feel"]:
        return
    job.update(message="AI đang chọn cách đọc từng câu")
    try:
        giong.choose(script, p["lang"], settings())
    except Exception:
        logging.exception("AI chưa chọn được cách đọc cho %s", p["id"])


@app.post("/api/projects/{pid}/reads")
def choose_reads(pid: str):
    """AI chọn lại, trang tự điền vào các cảnh rồi lưu."""
    p = load(pid)
    if p["style"] != "nguoi_que" or not p["scenes"]:
        raise HTTPException(422, "Chỉ video kể chuyện đã có kịch bản mới chọn được cách đọc.")
    try:
        giong.choose(p, p["lang"], settings())
    except writer.WriterError as e:
        raise HTTPException(502, str(e))
    return [s.get("reads", []) for s in p["scenes"]]


@app.get("/api/projects/{pid}/scenes/{index}/lines/{line}.wav")
def hear_line(pid: str, index: int, line: int):
    """Nghe riêng một câu, đúng giọng và cách đọc sẽ có trong video."""
    p = scene_of(pid, index)
    s = p["scenes"][index]
    if not 1 <= line <= len(s["lines"]):
        raise HTTPException(404, "Không có câu này.")
    name, look = writer.speaker(p, s, line)
    a = giong.speak(folder(pid) / "giong", s["lines"][line - 1], p["lang"], name, {x["word"]: x["spoken"] for x in p["say"]}, giong.of(p, s, line)[0])
    path = folder(pid) / "nghe-cau.wav"
    voice.save(path, voice.act(a, look))
    return Response(path.read_bytes(), media_type="audio/wav")


# ---------- nhạc nền và giật mình ----------
def set_mood(p, script, job):
    """Kịch bản vừa viết xong thì chọn nhạc và chỗ giật mình. AI không chọn được thì vẫn có nhạc theo cảnh."""
    if p["style"] != "nguoi_que" or not (p["music"] or p["scares"]):
        return
    job.update(message="AI đang chọn nhạc và chỗ giật mình")
    try:
        nhac.choose(script, p["lang"], settings())
    except Exception:
        logging.exception("AI chưa chọn được nhạc cho %s", p["id"])
        nhac.fill(script["scenes"])


@app.post("/api/projects/{pid}/mood")
def choose_mood(pid: str):
    """AI chọn lại, trang tự điền vào các cảnh rồi lưu."""
    p = load(pid)
    if p["style"] != "nguoi_que" or not p["scenes"]:
        raise HTTPException(422, "Chỉ video kể chuyện đã có kịch bản mới có nhạc nền và giật mình.")
    try:
        nhac.choose(p, p["lang"], settings())
    except writer.WriterError as e:
        raise HTTPException(502, str(e))
    return [{"tune": s["tune"], "scare": s.get("scare", 0)} for s in p["scenes"]]


@app.get("/api/music/{name}.wav")
def hear_music(name: str):
    if name not in nhac.TUNES:
        raise HTTPException(404, "Không có loại nhạc này.")
    path = DATA / f"nhac-{name}.wav"
    voice.save(path, nhac.sample(name))
    return Response(path.read_bytes(), media_type="audio/wav")


# ---------- soát video trước khi đăng ----------
class Auto(BaseModel):
    auto: bool


class Fine(BaseModel):
    fine: bool


def check_auto():
    path = DATA / "soat.json"
    return json.loads(path.read_text())["auto"] if path.exists() else True


def latest(p):
    """Các khổ của lần làm gần nhất, khớp với phụ đề và giọng đọc đang có."""
    have = {f: v for f, v in p["videos"].items() if (DATA / p["id"] / f"{f}.mp4").exists()}
    last = max(have.values(), key=lambda v: v["made"], default=None)
    return {f: v for f, v in have.items() if v["digest"] == last["digest"]} if (DATA / p["id"] / "phu-de.srt").exists() else {}


def check_wait():
    """Có việc nào khác đang chờ hoặc đang chạy thì soát nhường."""
    return any(j["state"] == "running" for key, j in list(jobs.items()) if not key.startswith("soat "))


def check_turn(pid, job, film=None):
    """Một lượt soát trong hàng chờ chung. Có việc khác thì xếp lại xuống cuối hàng, xong việc đó lại soát tiếp."""
    try:
        with project_lock:
            p = load(pid)
        made = latest(p)
        if not made:
            raise HTTPException(409, "Video này không còn để soát.")
        if not film or film.made != made:  # vừa làm lại video thì soát bản mới
            film = soat.Check(p, folder(pid), made, settings())
        got = film.go(check_wait, lambda x, m: job.update(progress=round(x, 3), message=m))
        with project_lock:
            if latest(load(pid)) != made:
                raise soat.Paused
            path = folder(pid) / "soat.json"
            fine = {x["id"] for x in json.loads(path.read_text())["items"] if x.get("fine")} if path.exists() else set()
            store(path, {**got, "items": [{**x, "fine": x["id"] in fine} for x in got["items"]]})
        job.update(state="done", progress=1)
    except soat.Paused:
        job.update(message="Đang nhường máy cho việc khác")
        time.sleep(.2)
        runner.submit(lambda: check_turn(pid, job, film))
    except HTTPException as e:  # video bị xoá giữa chừng
        job.update(state="failed", message=e.detail)
    except Exception:
        logging.exception("Không soát được %s", pid)
        job.update(state="failed", message="Có lỗi khi soát. Hãy thử lại, chi tiết nằm trong log của tool.")


def check_start(pid):
    key = "soat " + pid
    with project_lock:
        if jobs.get(key, {}).get("state") != "running":
            job = jobs[key] = {"kind": "check", "state": "running", "progress": 0, "message": "Đang chờ tới lượt"}
            runner.submit(lambda: check_turn(pid, job))


@app.get("/api/projects/{pid}/check")
def check_state(pid: str):
    job, p, path = job_of("soat " + pid), load(pid), folder(pid) / "soat.json"
    return {"auto": check_auto(), "job": job, "last": soat.show(json.loads(path.read_text()), p) if path.exists() else None}


@app.post("/api/projects/{pid}/check")
def check_video(pid: str):
    if not latest(load(pid)):
        raise HTTPException(422, "Hãy làm video trước rồi mới soát được.")
    check_start(pid)
    return check_state(pid)


@app.put("/api/projects/{pid}/check/{item}")
def check_fine(pid: str, item: str, body: Fine):
    with project_lock:
        path = folder(pid) / "soat.json"
        got = json.loads(path.read_text()) if path.exists() else {"items": []}
        found = next((x for x in got["items"] if x["id"] == item), None)
        if not found:
            raise HTTPException(404, "Không tìm thấy mục này. Hãy tải lại trang.")
        found["fine"] = body.fine
        store(path, got)
    return check_state(pid)


@app.put("/api/check")
def check_setting(body: Auto):
    store(DATA / "soat.json", body.model_dump())
    return body


# ---------- kho ý tưởng của từng kênh ----------
ideas_lock = Lock()


class Idea(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    plot: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=5000)]


def ideas_file():
    path = DATA / "y-tuong.json"
    return json.loads(path.read_text()) if path.exists() else {}


def change_ideas(cid, change):
    with ideas_lock:
        every = ideas_file()
        change(every.setdefault(cid, []))
        store(DATA / "y-tuong.json", every)
    return ideas_of(cid)


def ideas_of(cid):
    """Ý tưởng đã bỏ vẫn được nhớ để AI không gợi ý lại."""
    return [{**x, "made": x["made"] if x["made"] and (DATA / x["made"] / "project.json").exists() else ""} for x in reversed(ideas_file().get(cid, [])) if not x["dropped"]]


def idea_of(items, iid):
    found = next((x for x in items if x["id"] == iid and not x["dropped"]), None)
    if not found:
        raise HTTPException(404, "Không tìm thấy ý tưởng này.")
    return found


def plan_of(cid):
    channel_of(cid)
    plan = Plan(**youtube_file()["plans"].get(cid, {})).model_dump()
    if not plan["topic"]:
        raise HTTPException(422, "Kênh này chưa đặt chủ đề. Vào Kênh, bấm Sửa chủ đề trước.")
    return plan


@app.get("/api/ideas/{cid}")
def list_ideas(cid: str):
    channel_of(cid)
    return ideas_of(cid)


@app.post("/api/ideas/{cid}")
def add_idea(cid: str, body: Idea):
    channel_of(cid)
    return change_ideas(cid, lambda items: items.append({"id": secrets.token_hex(4), "title": body.title, "hook": "", "plot": body.plot, "made": "", "dropped": False, "at": time.time()}))


THINKING: set[str] = set()
LOCK_IDEAS = Lock()


@app.post("/api/ideas/{cid}/more")
def more_ideas(cid: str):
    plan = plan_of(cid)
    with LOCK_IDEAS:
        if cid in THINKING:
            raise HTTPException(409, "AI đang nghĩ truyện cho kênh này rồi, chờ một chút rồi mở lại trang.")
        THINKING.add(cid)
    try:
        known = [x["title"] for x in ideas_file().get(cid, [])] + [p["title"] for p in every_project() if p["channel"] == cid and p["title"]]
        got = goiy.ideas(plan, known, settings())
    except writer.WriterError as e:
        raise HTTPException(502, str(e))
    finally:
        THINKING.discard(cid)
    return change_ideas(cid, lambda items: items.extend({"id": secrets.token_hex(4), **x, "made": "", "dropped": False, "at": time.time()} for x in reversed(got)))


@app.delete("/api/ideas/{cid}/{iid}")
def drop_idea(cid: str, iid: str):
    return change_ideas(cid, lambda items: idea_of(items, iid).update(dropped=True, plot=""))


@app.post("/api/ideas/{cid}/{iid}/make")
def make_idea(cid: str, iid: str):
    """Từ ý tưởng ra kịch bản, theo đúng ngôn ngữ, giọng, độ dài của kênh."""
    plan, idea = plan_of(cid), idea_of(ideas_file().get(cid, []), iid)
    p = create(NewProject(channel=cid, content=f"{idea['title']}\n\n{idea['plot']}", **{k: plan[k] for k in ("style", "voice", "lang", "tone", "length")}))
    change_ideas(cid, lambda items: idea_of(items, iid).update(made=p["id"]))
    return p


@app.get("/api/stats/{cid}/{video}")
def video_retention(cid: str, video: str):
    """Người xem còn lại theo thời gian, kèm câu đọc ở chỗ mất nhiều người nhất nếu video do tool làm."""
    try:
        got = stats.retention(youtube_file()["client"], channel_of(cid), video)
    except stats.ApiOff:
        raise HTTPException(409, "Dự án Google Cloud chưa bật YouTube Analytics API.")
    except youtube.YouTubeError as e:
        raise HTTPException(502, str(e))
    p = next((p for p in every_project() if post_of(p, video)), None)
    own = DATA / p["id"] / "phu-de.srt" if p else None
    if own and own.exists() and same_film(p, post_of(p, video)):
        lines = shorts.cues(own.read_text())
        for d in got["drops"]:
            d["line"] = next((text for a, b, text in lines if b >= d["at"]), "")
    return got


# ---------- bình luận của từng kênh ----------
comments_lock = Lock()


def comments_file():
    path = DATA / "binh-luan.json"
    return json.loads(path.read_text()) if path.exists() else {}


def read_comments(cid):
    client, channel, plan = youtube_file()["client"], channel_of(cid), Plan(**youtube_file()["plans"].get(cid, {})).model_dump()
    known = [x["title"] for x in ideas_file().get(cid, [])] + [p["title"] for p in every_project() if p["channel"] == cid and p["title"]]
    return client, channel, plan, known


def comments_work(cid, job):
    got = binhluan.analyse(*read_comments(cid), settings(), lambda x, text: job.update(progress=round(x, 3), message=text))
    got["ideas"] = [{"id": secrets.token_hex(4), **x} for x in got["ideas"]]
    with comments_lock:
        channel_of(cid)  # kênh có thể vừa bị gỡ trong lúc AI đọc
        store(DATA / "binh-luan.json", {**comments_file(), cid: got})


@app.get("/api/comments/{cid}")
def comments_of(cid: str):
    channel_of(cid)
    job, last, kept = job_of("binh-luan " + cid), comments_file().get(cid), {x["id"] for x in ideas_of(cid)}
    return {"last": last and {**last, "ideas": [{**x, "kept": x["id"] in kept} for x in last["ideas"]]}, "job": job}


@app.post("/api/comments/{cid}")
def analyse_comments(cid: str):
    channel_of(cid)
    if (job_of("binh-luan " + cid) or {}).get("state") != "running":
        start("binh-luan " + cid, "comments", "Đang chờ tới lượt", lambda job: comments_work(cid, job))
    return comments_of(cid)


@app.post("/api/comments/{cid}/ideas/{iid}")
def keep_comment_idea(cid: str, iid: str):
    """Cho ý tưởng rút từ bình luận vào kho ý tưởng của kênh."""
    channel_of(cid)
    x = next((x for x in comments_file().get(cid, {}).get("ideas", []) if x["id"] == iid), None)
    if not x:
        raise HTTPException(404, "Không tìm thấy ý tưởng này. Hãy tải lại trang.")

    def add(items):
        if not any(i["id"] == iid and not i["dropped"] for i in items):
            items[:] = [i for i in items if i["id"] != iid] + [{"id": iid, "title": x["title"], "hook": x["hook"], "plot": x["plot"], "made": "", "dropped": False, "at": time.time()}]
    change_ideas(cid, add)
    return comments_of(cid)


# ---------- trả lời bình luận ----------
replies = traloi.Box(lambda: DATA, store)
meter = traloi.Meter(lambda: DATA, store)


class Reply(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Drafts(BaseModel):
    ids: list[str] = Field([], max_length=traloi.MOST)  # rỗng là mọi bình luận chưa có câu nào


def forget_replies(y):
    replies.keep_only([c["id"] for c in y["channels"]])


@app.exception_handler(traloi.ReplyError)
def reply_trouble(request: Request, e: traloi.ReplyError):
    return JSONResponse({"detail": str(e)}, 409)


def with_google(act, *args):
    try:
        return act(*args)
    except youtube.YouTubeError as e:
        raise HTTPException(502, str(e))


def told_in(videos):
    """Lời kể của các video do tool làm và đã đăng, lấy từ phụ đề của đúng bản đã đăng."""
    out = {}
    for p in every_project():
        srt = DATA / p["id"] / "phu-de.srt"
        for post in p["posts"]:
            if (video := post["url"].rsplit("/", 1)[-1]) in videos and srt.exists() and same_film(p, post):
                out[video] = [text for _, _, text in shorts.cues(srt.read_text())]
    return out


def draft_work(cid, ids, job):
    channel, box = channel_of(cid), replies.view(cid)
    items = [x for x in box["items"] if not x["state"] and not x["gone"] and (x["id"] in ids if ids else not x["kind"] and not x["reply"])]
    plan = Plan(**youtube_file()["plans"].get(cid, {})).model_dump()
    traloi.draft(items, told_in({x["video"] for x in items}), plan, [x["text"] for x in box["sent"]] + [x["reply"] for x in box["items"] if x["reply"]], settings(),
                 lambda x: job.update(progress=round(x, 3)), lambda got: replies.fill(cid, got))


@app.get("/api/replies/{cid}")
def replies_of(cid: str):
    channel_of(cid)
    return {"job": job_of("tra-loi " + cid), **replies.view(cid), "quota": meter.view()}


@app.post("/api/replies/{cid}/read")
def read_replies(cid: str):
    with_google(replies.read, youtube_file()["client"], channel_of(cid), lambda: channel_of(cid))
    return replies_of(cid)


@app.post("/api/replies/{cid}/draft")
def draft_replies(cid: str, body: Drafts):
    channel_of(cid)
    if (job_of("tra-loi " + cid) or {}).get("state") != "running":
        start("tra-loi " + cid, "replies", "AI đang soạn câu trả lời", lambda job: draft_work(cid, body.ids, job))
    return replies_of(cid)


@app.post("/api/replies/{cid}/send/{iid}")
def send_reply(cid: str, iid: str, body: Reply):
    """Nơi duy nhất gửi trả lời, mỗi lần một câu do người dùng bấm."""
    return {"result": with_google(replies.send, cid, iid, body.text, youtube_file()["client"], channel_of(cid)), **replies_of(cid)}


@app.post("/api/replies/{cid}/check/{iid}")
def check_reply(cid: str, iid: str):
    return {"result": with_google(replies.check, cid, iid, youtube_file()["client"], channel_of(cid)), **replies_of(cid)}


@app.post("/api/replies/{cid}/unskip")
def unskip_replies(cid: str):
    channel_of(cid)
    replies.unskip(cid)
    return replies_of(cid)


@app.delete("/api/replies/{cid}/{iid}")
def skip_reply(cid: str, iid: str):
    channel_of(cid)
    replies.skip(cid, iid)
    return replies_of(cid)


# ---------- lịch làm video ----------
planner = lich.Planner(sys.modules[__name__])


class Schedule(BaseModel):
    on: bool
    days: list[Annotated[int, Field(ge=0, le=6)]] = Field(max_length=7)
    time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


@app.get("/api/lich")
def schedules():
    return planner.state()


@app.put("/api/lich/{cid}")
def set_schedule(cid: str, body: Schedule):
    plan_of(cid) if body.on else channel_of(cid)
    if body.on and not body.days:
        raise HTTPException(422, "Hãy chọn ít nhất một ngày trong tuần.")
    planner.set(cid, body.on, body.days, body.time)
    return planner.state()


@app.delete("/api/lich/{cid}/video/{pid}")
def reject_video(cid: str, pid: str, xoa: bool = False):
    """Không duyệt. Video vẫn nằm ở trang đầu, trừ khi người dùng chọn xoá."""
    if not any(x["pid"] == pid for x in planner.waiting(cid)):
        raise HTTPException(404, "Video này không còn chờ duyệt.")
    busy(pid)
    if xoa:
        remove(pid)
    planner.change(cid, lambda plan: plan.update(wait=[x for x in plan["wait"] if x["pid"] != pid]))
    return planner.state()


@app.delete("/api/lich/{cid}/loi/{day}")
def dismiss_failure(cid: str, day: str):
    channel_of(cid)
    planner.change(cid, lambda plan: plan.update(failed=[x for x in plan["failed"] if x["date"] != day]))
    return planner.state()


# ---------- báo cáo tuần ----------
weekly = tuan.Weekly(sys.modules[__name__])


@app.get("/api/bao-cao")
def reports():
    return weekly.state()


@app.post("/api/bao-cao")
def report_now():
    weekly.press()
    return weekly.state()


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
    p = load(c["project"]) if c["project"] and (DATA / c["project"] / "project.json").exists() else None
    return {**c, "mark": film_mark(p) if p and c.get("auto") else "", "channel": p["channel"] if p else "", "job": job,
            "tiktok": [p["from"].split("/")[1] for p in tiktok_file()["posts"] if p["from"].startswith(cid + "/")]}


def cut_source(c):
    path = DATA / c["project"] / "ngang.mp4" if c["project"] else CUTS / c["id"] / "nguon.mp4"
    if c.get("auto") and not path.exists():  # video dài chỉ làm khổ dọc
        path = path.with_name("doc.mp4")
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
    channel = can_post(body)
    clip_of(load_cut(cid), clip)

    def work(job):
        c = load_cut(cid)
        project = load(c["project"]) if c["project"] else None
        title = clip_of(c, clip)["title"]
        lang = language_of(title, project)
        about = {"title": title, "description": "#Shorts", "tags": project["tags"] if project else [], "style": "nguoi_que", "lang": lang}
        at = due(body)
        full = next((p["url"] for p in project["posts"] if p["format"] == "ngang" and p["privacy"] != "private" and p.get("due", 0) <= max(at, time.time())), "") if project else ""
        if full:
            about["description"] = f"{'Xem bản đầy đủ' if lang == 'vi' else 'Watch the full story'}: {full}\n\n#Shorts"
        job.update(message=f"Đang đăng lên {channel['title']}", posting=title)
        video = youtube.upload(youtube_file()["client"], channel, CUTS / cid / f"{clip}.mp4", youtube.details(about, "public" if body.at else body.privacy, body.kids, at), lambda x: job.update(progress=round(x, 3)))
        keep(video, lambda: change_cut(cid, lambda c: clip_of(c, clip)["posts"].append(posted(channel, body, at, video))))
        tell_posted(title, channel, at, "cat/" + cid)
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


# ---------- tự cắt Shorts từ video do tool làm ----------
STALE = "Video chưa có các thay đổi mới nhất. Bấm Làm video rồi cắt lại."


class AutoCut(BaseModel):
    on: bool


def auto_on():
    path = DATA / "tu-cat.json"
    return path.exists() and json.loads(path.read_text())["on"]


def auto_id(pid):
    """Mỗi video có đúng một mục cắt tự động."""
    return hashlib.sha256(f"tu-cat {pid}".encode()).hexdigest()[:12]


def last_film(p):
    """Lần làm video gần nhất, phụ đề là của lần này."""
    if not (DATA / p["id"] / "phu-de.srt").exists():
        return None
    return max((v for f, v in p["videos"].items() if (DATA / p["id"] / f"{f}.mp4").exists()), key=lambda v: v["made"], default=None)


def film_mark(p):
    """Dấu của bản video hiện tại, đổi khi làm lại với kịch bản khác. Rỗng khi không biết là bản nào."""
    film = last_film(p)
    return hashlib.sha256((film["digest"] + (DATA / p["id"] / "phu-de.srt").read_text()).encode()).hexdigest()[:16] if film and film["digest"] else ""


def auto_state(p):
    cid = auto_id(p["id"])
    job, film, mark = job_of(cid), last_film(p), film_mark(p)
    c = load_cut(cid) if (CUTS / cid / "cat.json").exists() else {"clips": [], "auto": {"mark": "", "left": []}}
    mine = [x for x in c["clips"] if x.get("mark")]
    old = sum(bool(mark) and x["mark"] != mark for x in mine)
    return {"can": bool(film) and film["seconds"] > tucat.LONG, "on": auto_on(), "cut": c.get("id", ""), "job": job, "clips": len(mine) - old, "old": old, "left": len(c["auto"]["left"]) if c["auto"]["mark"] == mark else 0}


def auto_start(pid):
    """Xếp việc tự cắt vào hàng chờ. Bản video này đã cắt đủ rồi thì thôi."""
    p, cid = load(pid), auto_id(pid)
    film = last_film(p)
    if not film or film["seconds"] <= tucat.LONG:
        raise HTTPException(422, "Chỉ tự cắt được video đã làm và dài hơn 3 phút.")
    if film["digest"] != digest(p):
        raise HTTPException(422, STALE)
    with project_lock:
        if jobs.get(cid, {}).get("state") == "running":
            return
        if not (CUTS / cid / "cat.json").exists():
            (CUTS / cid).mkdir(parents=True, exist_ok=True)
            store(CUTS / cid / "cat.json", {"id": cid, "created": time.time(), "url": "", "project": pid, "title": p["title"], "seconds": film["seconds"], "clips": [], "auto": {"mark": "", "left": []}})
        now = auto_state(p)
        if now["left"] or not now["clips"]:
            start(cid, "cut", "Đang chờ tới lượt", lambda job: auto_work(cid, job))


def auto_after(pid):
    """Gọi ngay sau khi làm xong video. Có lỗi gì thì video vẫn nguyên."""
    try:
        if auto_on():
            auto_start(pid)
    except HTTPException:  # video ngắn, hoặc vừa sửa kịch bản trong lúc làm
        pass
    except Exception:
        logging.exception("Không tự cắt Shorts được cho %s", pid)


def auto_work(cid, job):
    home, c = cut_folder(cid), load_cut(cid)
    p = load(c["project"])
    film, mark = last_film(p), film_mark(p)
    if not mark or film["digest"] != digest(p):
        raise shorts.ShortsError(STALE)
    left = c["auto"]["left"] if c["auto"]["mark"] == mark else []
    if not left:
        job["message"] = "AI đang chọn đoạn hay"
        said = shorts.cues((DATA / p["id"] / "phu-de.srt").read_text())
        left = [{"id": secrets.token_hex(4), "posts": [], "mark": mark, **x} for x in tucat.pick(p, said, settings())]
        change_cut(cid, lambda c: c.update(title=p["title"], seconds=film["seconds"], auto={"mark": mark, "left": left}))  # ghi trước khi vẽ, hỏng giữa chừng thì lần sau làm tiếp
    for n, clip in enumerate(left):
        text = f"Đang vẽ đoạn {n + 1}/{len(left)}"
        job.update(progress=round(n / len(left), 3), message=text)
        if not shorts.redraw(p, DATA / p["id"], clip, home / f"{clip['id']}.mp4", home / "ve", lambda x, m: job.update(progress=round((n + x) / len(left), 3), message=text)):
            raise shorts.ShortsError(STALE)
        change_cut(cid, lambda c: (c["clips"].append(clip), c["auto"]["left"].pop(0)))


@app.get("/api/projects/{pid}/shorts")
def read_auto(pid: str):
    return auto_state(load(pid))


@app.post("/api/projects/{pid}/shorts")
def cut_auto(pid: str):
    auto_start(pid)
    return read_auto(pid)


@app.put("/api/auto-cut")
def set_auto(body: AutoCut):
    store(DATA / "tu-cat.json", body.model_dump())
    return body


# ---------- phân tích video mẫu ----------
SAMPLES, samples_lock, uploading = DATA / "mau", Lock(), set()


class NewSample(BaseModel):
    url: str = Field(min_length=1, max_length=2000)


class LikeSample(BaseModel):
    """Làm video theo cách của mẫu. go là viết luôn truyện đầu tiên, không chờ chọn."""
    platform: Platform = "youtube"
    channel: str = Field("", max_length=100)
    style: Style = "nguoi_que"
    lang: Lang = "en"
    length: Length = "vua"
    formats: Formats = ["ngang"]
    voice: str = Field("", max_length=60)
    wish: str = Field("", max_length=1000)
    follow: Literal["bam", "moi", "nhan_vat"] = "bam"
    who: str = Field("", max_length=100)
    facts: str = Field("", max_length=8000)
    go: bool = False


def sample_folder(mid):
    if not re.fullmatch(r"[0-9a-f]{12}", mid) or not (SAMPLES / mid / "mau.json").exists():
        raise HTTPException(404, "Không tìm thấy bài phân tích này.")
    return SAMPLES / mid


def load_sample(mid):
    return json.loads((sample_folder(mid) / "mau.json").read_text())


def change_sample(mid, change):
    with samples_lock:
        s = load_sample(mid)
        change(s)
        store(SAMPLES / mid / "mau.json", s)
    return s


def sweep_samples():
    """Xoá file mẫu còn sót khi tool bị tắt giữa chừng hoặc tải lên dở dang."""
    for home in SAMPLES.glob("*"):
        if home.name in uploading or jobs.get(home.name, {}).get("state") == "running":
            continue
        if (home / "mau.json").exists():
            mau.forget(home)
        else:
            shutil.rmtree(home, ignore_errors=True)


def view_sample(mid):
    job = job_of(mid)
    s = load_sample(mid)
    out = {k: s[k] for k in ("id", "title", "url", "created", "seconds", "report", "stories", "ask")} | {"job": job, "so": s["so"], "shots": s["shots"] if s["report"] else [], "again": bool(s["url"] or s["so"])}
    if s["report"]:
        out |= {"limits": mau.limits(s["report"], s["so"], s["seconds"]), "suggest": mau.suggest(s["report"], s["seconds"], s["width"], s["height"])}
    out["stories"] = [{**x, "made": x["made"] if x["made"] and (DATA / x["made"] / "project.json").exists() else ""} for x in s["stories"]]
    return out


def enough_room(more=0):
    SAMPLES.mkdir(parents=True, exist_ok=True)
    if shutil.disk_usage(SAMPLES).free < mau.ROOM + more:
        raise HTTPException(507, "Ổ đĩa của máy chủ sắp đầy nên chưa nhận thêm video được. Hãy xoá bớt video cũ.")


def add_sample(mid, title, url):
    (SAMPLES / mid).mkdir(parents=True, exist_ok=True)
    store(SAMPLES / mid / "mau.json", {"id": mid, "created": time.time(), "title": title, "url": url, "seconds": 0, "width": 0, "height": 0, "so": None, "shots": [], "report": None, "stories": [], "ask": None})


def sample_work(mid, job):
    home, s = sample_folder(mid), load_sample(mid)
    step = lambda text: job.update(progress=0, message=text) or (lambda x: job.update(progress=round(x, 3), message=text))
    if not s["so"]:
        try:
            if s["url"]:
                try:
                    title = shorts.fetch(s["url"], home, step("Đang tải video"), res=720)
                except shorts.ShortsError as e:
                    raise shorts.ShortsError(f"{e} Bạn có thể mở trang đó bằng Cốc Cốc, tải video về máy rồi chọn file ở mục Video mẫu.")
                s = change_sample(mid, lambda s: s.update(title=title or s["url"]))
            source = mau.source(home)
            if not source:
                raise shorts.ShortsError("File đã tải lên không còn trên máy chủ. Hãy chọn lại file đó ở mục Video mẫu.")
            length, width, height = mau.check(source)
            change_sample(mid, lambda s: s.update(seconds=round(length, 1), width=width, height=height))
            so, said, shots = mau.measure(source, home, s["url"], length, step)
        finally:
            mau.forget(home)
        store(home / "loi.json", said)
        s = change_sample(mid, lambda s: s.update(so=so, shots=[{"n": n, "at": at} for n, at in enumerate(shots, 1)]))
    step("AI đang xem và phân tích")
    said, shots = json.loads((home / "loi.json").read_text()), [x["at"] for x in s["shots"]]
    got = mau.report(home, s["title"], said, s["so"], shots, s["seconds"], settings())
    kept = mau.keep_few(home, len(shots))
    change_sample(mid, lambda s: s.update(report=got, shots=[x for x in s["shots"] if x["n"] in kept]))


@app.get("/api/mau")
def samples():
    sweep_samples()
    items = [load_sample(f.parent.name) for f in SAMPLES.glob("*/mau.json")]
    return [{**{k: s[k] for k in ("id", "title", "created", "seconds")}, "done": bool(s["report"]), "running": jobs.get(s["id"], {}).get("state") == "running"} for s in sorted(items, key=lambda s: -s["created"])]


@app.post("/api/mau")
def new_sample(body: NewSample):
    url = body.url.strip()
    if not shorts.public(url):
        raise HTTPException(422, "Không mở được đường dẫn này. Hãy dán đường dẫn đầy đủ, bắt đầu bằng https://")
    enough_room()
    mid = secrets.token_hex(6)
    add_sample(mid, url, url)
    start(mid, "sample", "Đang chờ tới lượt", lambda job: sample_work(mid, job))
    return view_sample(mid)


@app.put("/api/mau/file")
async def upload_sample(request: Request, ten: str = ""):
    """Nhận file video và ghi thẳng xuống đĩa, không giữ trong bộ nhớ."""
    too_big = HTTPException(413, "File lớn hơn 2 GB. Hãy tải bản có độ phân giải thấp hơn, 720p là đủ để phân tích.")
    size = request.headers.get("content-length", "")
    if size.isdigit() and int(size) > mau.BIGGEST:
        raise too_big
    if uploading:
        raise HTTPException(409, "Đang nhận một file khác. Hãy chờ file đó tải lên xong.")
    mid = secrets.token_hex(6)
    uploading.add(mid)
    home, got, ready = SAMPLES / mid, 0, False
    try:
        enough_room(int(size) if size.isdigit() else mau.BIGGEST)
        home.mkdir(parents=True)
        with open(home / "nguon.mp4", "wb") as f:
            async for block in request.stream():
                got += len(block)
                if got > mau.BIGGEST:
                    raise too_big
                await run_in_threadpool(f.write, block)
        if size.isdigit() and got != int(size):
            raise HTTPException(400, "File tải lên chưa đủ. Hãy thử lại.")
        try:
            await run_in_threadpool(mau.check, home / "nguon.mp4")
        except shorts.ShortsError as e:
            raise HTTPException(422, str(e))
        add_sample(mid, writer.text(Path(ten).stem, 200) or "Video tải lên", "")
        start(mid, "sample", "Đang chờ tới lượt", lambda job: sample_work(mid, job))
        ready = True
        return view_sample(mid)
    except ClientDisconnect:  # người dùng bấm dừng hoặc đóng trang
        return Response(status_code=400)
    finally:
        uploading.discard(mid)
        if not ready:
            shutil.rmtree(home, ignore_errors=True)


@app.get("/api/mau/{mid}")
def read_sample(mid: str):
    return view_sample(mid)


@app.delete("/api/mau/{mid}")
def remove_sample(mid: str):
    busy(mid)
    shutil.rmtree(sample_folder(mid))
    jobs.pop(mid, None)
    return {}


@app.post("/api/mau/{mid}/lai")
def analyse_again(mid: str):
    """Chạy tiếp từ chỗ hỏng. Đã đo xong thì chỉ gọi lại AI."""
    s = load_sample(mid)
    if s["report"]:
        return view_sample(mid)
    if not s["so"]:
        enough_room()
    start(mid, "sample", "Đang chờ tới lượt", lambda job: sample_work(mid, job))
    return view_sample(mid)


@app.get("/api/mau/{mid}/khung-{n}.jpg")
def sample_shot(mid: str, n: int):
    path = sample_folder(mid) / f"khung-{n}.jpg"
    if not path.exists():
        raise HTTPException(404, "Không có khung hình này.")
    return FileResponse(path)


@app.post("/api/mau/{mid}/truyen")
def sample_stories(mid: str, body: LikeSample):
    s = load_sample(mid)
    if not s["report"]:
        raise HTTPException(422, "Chưa phân tích xong video mẫu này.")
    if body.follow == "nhan_vat" and not body.who.strip():
        raise HTTPException(422, "Hãy ghi tên nhân vật muốn kể.")
    if body.platform == "shorts" and body.length not in ("ngan", "vua"):
        raise HTTPException(422, "YouTube Shorts chỉ nhận video tối đa 3 phút. Hãy chọn độ dài ngắn hơn.")
    if body.channel:
        one_of(tiktok_file()["accounts"], body.channel) if body.platform == "tiktok" else channel_of(body.channel)

    def work(job):
        job.update(progress=0, message="AI đang nghĩ truyện mới")
        want = body.model_dump(exclude={"go"}) | {"wish": "" if body.follow == "nhan_vat" else body.wish.strip(), "who": " ".join(body.who.split()), "facts": body.facts.strip()}
        known = [p["title"] for p in every_project() if p["channel"] == body.channel and p["title"]] + [x["title"] for x in ideas_file().get(body.channel, [])]
        topic = topic_of({"platform": body.platform, "channel": body.channel, "series": ""})
        said = json.loads((sample_folder(mid) / "loi.json").read_text())
        if body.follow == "nhan_vat":
            found = mau.person(s["report"], {**s, "said": said}, want, known, settings())
        else:
            found = mau.stories(s["report"], s["so"], {**s, "said": said}, {**want, "topic": topic}, known, want["wish"], settings())
        found = [{"id": secrets.token_hex(4), **x, "made": ""} for x in found]
        change_sample(mid, lambda s: s.update(ask=want, stories=found))
        if body.go:
            job["made"] = make_like(mid, found[0]["id"], True)["id"]
    start(mid, "stories", "Đang chờ tới lượt", work)
    return view_sample(mid)


def make_like(mid, sid, go=False):
    """Video mới từ truyện đã chọn, go là không dừng ở bước nhân vật. Lời của mẫu đi cùng để lần viết lại nào cũng so được câu chữ."""
    s = load_sample(mid)
    story = next((x for x in s["stories"] if x["id"] == sid), None)
    if not story:
        raise HTTPException(404, "Không tìm thấy truyện này. Hãy tải lại trang.")
    ask, r = s["ask"], s["report"]
    who = story.get("who", "")
    if who:
        r = {**r, "teller": "nguoi_dan", "talk": "it" if who == "dan_gian" else "khong"}
    plan = youtube_file()["plans"].get(ask["channel"], {}) if ask["platform"] != "tiktok" else {}
    body = NewProject(content=f"{story['title']}\n\n{story['plot']}", tone=r["tone"], voice=voice.fit(ask["voice"] or plan.get("voice") or voice.DEFAULT, ask["lang"]), **{k: ask[k] for k in ("channel", "platform", "style", "lang", "length", "formats")})
    p = add_project({**deepcopy(OLD), **body.model_dump(), "id": secrets.token_hex(6), "created": time.time(), "title": "", "description": "", "tags": [], "say": [], "scenes": [], "videos": {}, "go": go, "lips": True,
                     "mau": {"id": mid, "wish": ask["wish"], "follow": ask.get("follow", "moi"), "manner": mau.manner(r, s["so"], s["seconds"]) + (mau.about(ask["who"], who) if who else ""), "source": f"Tư liệu: {s['title']} {s['url']}".strip() if who else ""}})
    store(DATA / p["id"] / "mau.json", {"said": json.loads((sample_folder(mid) / "loi.json").read_text()), "names": r["names"], "lang": r["lang"], "title": s["title"]})
    change_sample(mid, lambda s: next(x for x in s["stories"] if x["id"] == sid).update(made=p["id"]))
    compose(p["id"])
    return p


@app.post("/api/mau/{mid}/truyen/{sid}")
def make_from_sample(mid: str, sid: str):
    return view(make_like(mid, sid))


def follows(p):
    """Video bám nội dung mẫu hoặc kể về nhân vật thì không ép theo chủ đề của kênh."""
    return (p.get("mau") or {}).get("follow") in ("bam", "nhan_vat")


def manner_of(p):
    """Cách kể học từ video mẫu, rỗng khi video không làm theo mẫu nào."""
    like = p.get("mau")
    return like["manner"] + (f"\n- Người làm video muốn: {like['wish']}" if like["wish"] else "") if like else ""


def unlike_sample(p, script, job, cast=None):
    """Không để câu nào của kịch bản giống lời video mẫu."""
    if p.get("mau"):
        sample = json.loads((DATA / p["id"] / "mau.json").read_text())
        source = p["mau"].get("source")
        script["mau"] = {**p["mau"], "so": mau.unlike(script, {**sample, "names": []} if source else sample, p["lang"], settings(), lambda x, m: job.update(progress=round(x, 3), message=m), " ".join([p["mau"]["wish"], *(c["name"] for c in cast or [])]), follows(p), mau.QUOTES if source else 0)}
        if source:
            script["description"] = f"{script['description']}\n\n{source}".strip()
    return script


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
    due: float = Field(0, ge=0)  # giờ nhắc đăng, 0 là không nhắc
    posted: bool = False
    url: str = Field("", max_length=300, pattern=r"^(https://([a-z]+\.)?tiktok\.com/\S*)?$")


def tiktok_file():
    path = DATA / "tiktok.json"
    t = {"accounts": [], "posts": [], **(json.loads(path.read_text()) if path.exists() else {})}
    t["posts"] = [{"due": 0, **p} for p in t["posts"]]  # mục lưu trước khi có giờ nhắc
    return t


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
        lines = clip.get("said") or [text for a, b, text in every if b > clip["start"] and a < clip["end"]]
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
                                               "wide": width > height, "created": time.time(), "due": 0, "posted": 0, "url": ""}))
    return {"id": pid, "note": note}


@app.put("/api/tiktok/posts/{pid}")
def tiktok_save(pid: str, body: Queued):
    def change(t):
        p = one_of(t["posts"], pid)
        if body.account:
            one_of(t["accounts"], body.account)
        p.update(caption=body.caption.strip(), account=body.account, url=body.url, due=body.due if "due" in body.model_fields_set else p["due"], posted=(p["posted"] or time.time()) if body.posted else 0)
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


# ---------- báo tin Telegram ----------
bao.setup(lambda: (DATA, URL), store)


def tell_posted(title, channel, at, link):
    bao.tell("xong", f"Đã đăng lên kênh YouTube {channel['title']}: {title}" + (". Video tự công khai đúng giờ hẹn." if at else ""), link)


def tell_failed(key, job):
    """Không kèm lý do, vì câu báo lỗi có thể chứa điều riêng tư."""
    if job["kind"] not in ("render", "post"):
        return
    cut = CUTS / key / "cat.json"
    title = job.get("posting") or json.loads((cut if cut.exists() else DATA / key / "project.json").read_text())["title"] or "Video mới"
    if job["kind"] == "post" or "posting" in job:
        bao.tell("loi", f"Đăng video chưa xong: {title}. Hãy mở tool xem lý do trước khi đăng lại.", "cat/" + key if cut.exists() else key)
    else:
        bao.tell("loi", f"Chưa làm xong video: {title}. Hãy mở tool xem lý do.", key)


class Token(BaseModel):
    token: Any = ""  # kiểm tra trong bao.py, để câu báo lỗi của FastAPI không chép lại token


class Chat(BaseModel):
    id: int


class Kinds(BaseModel):
    xong: bool = True
    loi: bool = True
    tiktok: bool = True
    duyet: bool = True
    canh_bao: bool = True
    tuan: bool = True


@app.exception_handler(bao.BaoError)
def telegram_trouble(request: Request, e: bao.BaoError):
    return JSONResponse({"detail": str(e)}, e.status)


@app.get("/api/telegram")
def telegram_state():
    return bao.view()


@app.put("/api/telegram")
def telegram_connect(body: Token):
    return bao.connect(body.token)


@app.delete("/api/telegram")
def telegram_leave():
    return bao.leave()


@app.get("/api/telegram/chats")
def telegram_chats():
    return bao.chats()


@app.put("/api/telegram/chat")
def telegram_choose(body: Chat):
    return bao.choose(body.id)


@app.put("/api/telegram/kinds")
def telegram_kinds(body: Kinds):
    return bao.switch(body.model_dump(exclude_unset=True))


@app.post("/api/telegram/test")
def telegram_test():
    return bao.test()


# ---------- hình nhân vật ----------
figures_lock, looking = Lock(), Lock()


class Named(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class Figure(Named):
    look: Literal[tuple(anh.LOOKS)]
    figure: dict = Field(min_length=1)


@app.exception_handler(anh.PhotoError)
def photo_trouble(request: Request, e: anh.PhotoError):
    return JSONResponse({"detail": str(e)}, 422)


def figures_file():
    path = DATA / "nhan-vat.json"
    return json.loads(path.read_text()) if path.exists() else []


def view_figures():
    return {"parts": nguoi.PARTS, "colors": nguoi.COLORS, "extras": nguoi.EXTRAS, "usual": nguoi.USUAL, "first": nguoi.FIRST, "saved": figures_file()}


def change_figures(change):
    with figures_lock:
        store(DATA / "nhan-vat.json", change(figures_file()))
    return view_figures()


def free_name(items, name, own=""):
    name = writer.text(name, 30)
    if not name:
        raise HTTPException(422, "Hãy đặt tên cho hình này.")
    if any(x["name"].casefold() == name.casefold() and x["id"] != own for x in items):
        raise HTTPException(409, f"Đã có hình tên {name}. Hãy đặt tên khác.")
    return name


def saved_figure(items, fid):
    if all(x["id"] != fid for x in items):
        raise HTTPException(404, "Không tìm thấy hình này.")
    return items


@app.get("/api/nguoi")
def figures():
    return view_figures()


@app.post("/api/nguoi")
def save_figure(body: Figure):
    def add(items):
        if len(items) >= 200:
            raise HTTPException(422, "Đã lưu 200 hình. Hãy xoá bớt hình cũ.")
        return [*items, {"id": secrets.token_hex(6), "name": free_name(items, body.name), "look": body.look, "figure": nguoi.clean(body.figure)}]
    return change_figures(add)


@app.put("/api/nguoi/{fid}")
def rename_figure(fid: str, body: Named):
    return change_figures(lambda items: [{**x, "name": free_name(items, body.name, fid)} if x["id"] == fid else x for x in saved_figure(items, fid)])


@app.delete("/api/nguoi/{fid}")
def remove_figure(fid: str):
    return change_figures(lambda items: [x for x in saved_figure(items, fid) if x["id"] != fid])


@app.post("/api/nguoi/anh")
async def figure_from_photo(request: Request, style: str = ""):
    """Ảnh chỉ nằm trong bộ nhớ của lượt gọi này, gửi AI một lần rồi bỏ."""
    too_big = HTTPException(413, f"Ảnh lớn hơn {anh.BIGGEST // 1024 // 1024} MB. Hãy chọn ảnh nhỏ hơn.")
    size = request.headers.get("content-length", "")
    if size.isdigit() and int(size) > anh.BIGGEST:
        raise too_big
    if not looking.acquire(blocking=False):
        raise HTTPException(409, "Đang xem một ảnh khác. Hãy chờ xong rồi thử lại.")
    try:
        data = bytearray()
        async for block in request.stream():
            data += block
            if len(data) > anh.BIGGEST:
                raise too_big
        got = await run_in_threadpool(anh.look, bytes(data), settings())
        return [{**x, "parts": tacpham.from_photo(x["look"], x["figure"])} for x in got] if style == tacpham.STYLE else got
    except writer.WriterError as e:
        raise HTTPException(502, str(e))
    except ClientDisconnect:  # đóng trang khi đang tải lên
        return Response(status_code=400)
    finally:
        looking.release()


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
    bao.watch(lambda: tiktok_file()["posts"])
    planner.start()
    weekly.start()
    youtube.spent = meter.add
    replies.watch()
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
