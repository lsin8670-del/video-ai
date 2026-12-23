"""Báo tin cho chủ tool qua một bot Telegram. Chưa nối thì không làm gì. Bot chỉ gửi, không nhận lệnh.

Bot API: https://core.telegram.org/bots/api (getMe, getUpdates, sendMessage, ResponseParameters.retry_after)."""
import hashlib
import html
import http.client
import json
import logging
import re
from queue import Queue
from threading import Lock, Thread
from time import sleep, time as now
from urllib.parse import quote, urlsplit

API = "https://api.telegram.org"
KINDS = {"xong": "Xong", "loi": "Có lỗi", "tiktok": "Nhắc đăng TikTok", "duyet": "Chờ bạn duyệt", "canh_bao": "Cảnh báo", "tuan": "Báo cáo tuần"}
LIMIT = 10  # giây cho mỗi lần chờ Telegram
WAITS = (2, 10, 30)  # nghỉ giữa các lần gửi lại khi Telegram không nói phải đợi bao lâu
LONGEST = 900  # bị bảo đợi lâu hơn thế này thì bỏ tin
SAME = 180  # cùng một tin gọi lại trong chừng này giây là một việc, mỗi lần gọi lại tính giờ lại từ đầu
LATER = 900  # nhắc TikTok không gửi được thì chừng này giây sau thử lại
outbox, lock, starting = Queue(500), Lock(), Lock()
found, flying, later = {}, set(), {}  # chat vừa tìm thấy, lời nhắc đang chờ gửi, lời nhắc phải thử lại sau
_where = _write = _worker = None


class BaoError(Exception):
    """again: chắc chắn chưa gửi được và nên thử lại. maybe: không rõ tin đã tới chưa."""
    def __init__(self, text, status=422, again=False, maybe=False, wait=0):
        super().__init__(text)
        self.status, self.again, self.maybe, self.wait = status, again, maybe, wait


def setup(where, write):
    """where() trả về (thư mục dữ liệu, địa chỉ của tool)."""
    global _where, _write
    _where, _write = where, write


def _path():
    return _where()[0] / "telegram.json"


def _read(path):
    return json.loads(path.read_text()) if path.exists() else {}


def _change(path, change):
    """Vừa ngắt bot thì không ghi gì, để file chứa token không hiện lại."""
    with lock:
        if s := _read(path):
            change(s)
            _write(path, s, 0o600)
    return s


def _call(token, method, **body):
    """Lỗi báo ra không bao giờ chứa địa chỉ gọi, vì token nằm trong đó."""
    at = urlsplit(API)
    line = (http.client.HTTPSConnection if at.scheme == "https" else http.client.HTTPConnection)(at.netloc, timeout=LIMIT)
    try:
        try:
            line.connect()
        except (OSError, http.client.HTTPException):
            raise BaoError("Không kết nối được Telegram. Kiểm tra mạng của máy chủ rồi thử lại.", again=True) from None
        try:
            line.request("POST", f"/bot{token}/{method}", json.dumps(body).encode(), {"Content-Type": "application/json"})
            reply = line.getresponse()
            got = dict(json.loads(reply.read()))
        except (OSError, http.client.HTTPException, ValueError, TypeError):
            raise BaoError("Telegram trả lời quá chậm hoặc bị đứt giữa chừng, không rõ tin đã tới chưa.", maybe=True) from None
    finally:
        line.close()
    if got.get("ok"):
        return got.get("result")
    code = reply.status
    if code in (401, 404):
        raise BaoError("Telegram không nhận token này. Hãy lấy lại token ở BotFather rồi nối lại.")
    if code == 403:
        raise BaoError("Bạn đã chặn bot trong Telegram. Mở bot, bấm Bỏ chặn hoặc Start, rồi bấm Gửi thử.")
    if code == 409:
        raise BaoError("Bot này đang được một chương trình khác dùng. Hãy tạo bot mới cho Xưởng video.")
    if code == 429:
        wait = int((got.get("parameters") or {}).get("retry_after") or 5)
        raise BaoError(f"Telegram bảo gửi chậm lại. Hãy thử lại sau {wait} giây.", again=wait <= LONGEST, wait=wait)
    raise BaoError(f"Telegram báo lỗi {code}. Hãy thử lại sau.", again=code >= 500)


def _send(s, text):
    _call(s["token"], "sendMessage", chat_id=s["chat"]["id"], text=text, parse_mode="HTML", link_preview_options={"is_disabled": True})


# ---------- nối bot ----------
def view():
    s = _read(_path())
    return {"bot": s.get("bot", ""), "chat": (s.get("chat") or {}).get("name", ""), "kinds": {k: k not in s.get("off", []) for k in KINDS}, "problem": s.get("problem", "")}


def connect(token):
    token = token.strip() if isinstance(token, str) else ""
    if not re.fullmatch(r"[0-9]{5,20}:[A-Za-z0-9_-]{20,100}", token):
        raise BaoError("Token chưa đúng. Hãy chép cả dòng BotFather gửi, có dạng 123456789:AAH...")
    me, path = _call(token, "getMe"), _path()
    with lock:
        old = _read(path)
        s = old if old.get("id") == me["id"] else {"off": old.get("off", []), "chat": None, "recent": {}, "reminded": {}}  # token mới của bot cũ thì khỏi xác nhận lại
        s.update(token=token, id=me["id"], bot=me["username"], problem="")
        found.clear()
        _write(path, s, 0o600)
    return view()


def _connected(chat=True):
    s = _read(_path())
    if not s or chat and not s["chat"]:
        raise BaoError("Chưa nối Telegram.")
    return s


def chats():
    """Những người vừa nhắn cho bot, để chủ tool nhận ra mình."""
    updates = _call(_connected(chat=False)["token"], "getUpdates", offset=-100, limit=100, timeout=0, allowed_updates=["message"])
    found.clear()
    for u in updates:
        c = (u.get("message") or {}).get("chat") or {}
        if c.get("type") == "private":
            name = " ".join(filter(None, [c.get("first_name"), c.get("last_name")]))
            found[c["id"]] = f"{name} (@{c['username']})" if c.get("username") else name
    return [{"id": k, "name": v} for k, v in found.items()]


def choose(who):
    if who not in found:
        raise BaoError("Không thấy cuộc trò chuyện này nữa. Hãy bấm Start trong bot rồi thử lại.", 404)
    _change(_path(), lambda s: s.update(chat={"id": who, "name": found[who]}, since=now(), problem=""))
    return view()


def switch(kinds):
    _change(_path(), lambda s: s.update(off=[k for k in KINDS if not kinds.get(k, k not in s["off"])]))
    return view()


def test():
    s = _connected()
    _send(s, "<b>Xưởng video</b>\nĐã nối xong. Tin của tool sẽ tới đây.")
    _change(_path(), lambda s: s.update(problem=""))
    return view()


def leave():
    with lock:
        _path().unlink(missing_ok=True)
        found.clear()
    return view()


# ---------- gửi tin ----------
def _message(kind, text, link):
    url = _where()[1]
    text = re.sub(r"[^\s@<>()\"']+@[^\s@<>()\"']+\.\w+", "(email đã ẩn)", str(text or "")).strip()[:1500]
    tail = f'\n<a href="{html.escape(url)}/#{quote(link.lstrip("#"))}">Mở trong Xưởng video</a>' if link and urlsplit(url).hostname not in ("127.0.0.1", "localhost") else ""
    return f"<b>{KINDS.get(kind, 'Xưởng video')}</b>\n{html.escape(text)}{tail}"


def tell(kind, text, link=""):
    """kind: xong, loi, tiktok, duyet, canh_bao hoặc tuan. link là phần sau dấu # của trang. Không bao giờ ném lỗi."""
    try:
        path = _path()
        s = _read(path)
        if not s.get("chat") or kind in s["off"]:
            return
        body, t = _message(kind, text, link), now()
        key, fresh = hashlib.sha256(body.encode()).hexdigest()[:16], []

        def note(s):
            fresh.append(key not in s["recent"] or t - s["recent"][key] > SAME)
            s["recent"] = {**{k: at for k, at in s["recent"].items() if t - at <= SAME}, key: t}
        _change(path, note)
        if fresh == [True]:
            _post(path, body)
    except Exception as e:
        logging.warning("Không báo được tin Telegram: %s", type(e).__name__)


def _post(path, body, mark=None):
    global _worker
    outbox.put_nowait((path, body, mark))
    with starting:
        if not _worker:
            _worker = Thread(target=_work, daemon=True)
            _worker.start()


def _work():
    while True:
        path, body, mark = outbox.get()
        try:
            _deliver(path, body, mark)
        except Exception as e:
            logging.warning("Không gửi được tin Telegram: %s", type(e).__name__)
            if mark:
                later[mark[0]] = now() + LATER
        finally:
            if mark:
                flying.discard(mark[0])
            outbox.task_done()


def _deliver(path, body, mark):
    for wait in (*WAITS, None):
        s = _read(path)  # đọc lại mỗi lần, vì có thể vừa ngắt hoặc đổi bot
        if not s.get("chat"):
            return
        if mark:  # ghi trước khi gửi, tool tắt ngang thì không nhắc hai lần
            _change(path, lambda s: s["reminded"].update([mark]))
        try:
            _send(s, body)
        except BaoError as e:
            problem = str(e)
            if mark and not e.maybe:
                _change(path, lambda s: s["reminded"].pop(mark[0], None))
                later[mark[0]] = now() + LATER
            if not e.again or wait is None:
                break
            sleep(e.wait or wait)
        else:
            problem = ""
            break
    if s.get("problem") != problem:
        _change(path, lambda s: s.update(problem=problem))


# ---------- nhắc giờ đăng TikTok ----------
def remind(posts):
    """Mỗi mục tới giờ được nhắc một lần, hẹn lại giờ khác thì nhắc lại. Mục tới giờ trước khi nối bot thì thôi."""
    path = _path()
    s = _read(path)
    if not s.get("chat"):
        return
    done, t = s["reminded"], now()
    ready = [p for p in posts if p.get("due") and not p["posted"] and s["since"] < p["due"] <= t and done.get(p["id"]) != p["due"] and p["id"] not in flying and later.get(p["id"], 0) <= t]
    gone = set(done) - {p.get("id") for p in posts}
    quiet = {p["id"]: p["due"] for p in ready} if "tiktok" in s["off"] else {}
    if gone or quiet:
        _change(path, lambda s: s.update(reminded={k: v for k, v in {**s["reminded"], **quiet}.items() if k not in gone}))
    for p in ready:
        if p["id"] not in quiet:
            flying.add(p["id"])
            _post(path, _message("tiktok", f"Tới giờ đăng: {p['title']}", "tiktok"), (p["id"], p["due"]))


def watch(posts):
    """Một luồng nhẹ xem giờ. posts() trả về hàng chờ TikTok."""
    def run():
        while True:
            try:
                remind(posts())
            except Exception as e:
                logging.warning("Không xem được giờ nhắc TikTok: %s", type(e).__name__)
            sleep(30)
    Thread(target=run, daemon=True).start()
