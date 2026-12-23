"""Báo tin Telegram, với một máy chủ Telegram giả. Không gọi Telegram thật."""
import json, logging, stat, sys, tempfile, threading, time, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, bao, render, writer, youtube

TOKEN, NEXT = "123456789:AAFakeFakeFakeFakeFakeFakeFakeFake_01", "987654321:AAOtherOtherOtherOtherOtherOther-_02"
A = "a" * 12
SCENE = {"kind": "tieu_de", "heading": "Mở", "lines": ["Câu một", "Câu hai"]}


def start(who, name, kind="private", **more):
    return {"update_id": who, "message": {"message_id": 1, "text": "/start", "chat": {"id": who, "type": kind, "first_name": name, **more}}}


class Telegram(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_POST(self):
        s, (_, bot, method) = self.server, self.path.split("/")
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        s.calls.append((method, body))
        code, more = s.plan.pop(0) if s.plan and method == "sendMessage" else (200, {})
        if bot.removeprefix("bot") not in s.bots: code, more = 401, {"description": "Unauthorized"}
        if code == "treo": time.sleep(more); return
        if code == "html": code, data = 502, b"<html>Bad Gateway</html>"
        else: data = json.dumps({"ok": True, "result": {"getMe": {"id": int(bot[3:].split(":")[0]), "username": "xuong_thu_bot", "first_name": "Xưởng"}, "getUpdates": s.updates}.get(method, {})} if code == 200 else {"ok": False, "error_code": code, **more}).encode()
        self.send_response(code); self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)


class Bao(unittest.TestCase):
    def setUp(self):
        s = self.tg = ThreadingHTTPServer(("127.0.0.1", 0), Telegram); s.calls, s.plan, s.updates, s.bots = [], [], [start(42, "Khiêm", username="khiem")], {TOKEN, NEXT}
        threading.Thread(target=s.serve_forever, args=(.02,), daemon=True).start()
        tmp = tempfile.TemporaryDirectory(); self.data, self.slept, self.logs, self.replies = Path(tmp.name), [], [], []
        for p in (patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", URL="https://thu.vn", HOSTS={"thu.vn"}, jobs={}, guarded=lambda: False),
                  patch.multiple(bao, API=f"http://127.0.0.1:{s.server_port}", LIMIT=.3, sleep=self.slept.append)):
            p.start(); self.addCleanup(p.stop)
        self.addCleanup(tmp.cleanup); self.addCleanup(s.server_close); self.addCleanup(s.shutdown); self.addCleanup(bao.outbox.join); self.restart()
        catch = logging.Handler(); catch.emit = lambda r: self.logs.append(logging.Formatter().format(r)); logging.root.addHandler(catch); self.addCleanup(logging.root.removeHandler, catch)
        self.web = TestClient(app.app, base_url="https://thu.vn")

    def restart(self):
        """Như vừa bật lại tool: chỉ còn những gì đã ghi ra file."""
        bao.outbox.join(); bao.found.clear(); bao.flying.clear(); bao.later.clear()

    def tearDown(self):
        """Mọi test đều phải giữ kín token, trong câu trả lời lẫn trong log."""
        bao.outbox.join()
        for text in [*self.replies, *self.logs]:
            for secret in (TOKEN, NEXT, TOKEN.split(":")[1], "Traceback"): self.assertNotIn(secret, text)

    def call(self, method, path="", body=None, code=200):
        r = self.web.request(method, "/api/telegram" + path, json=body); self.replies.append(r.text + str(r.headers))
        self.assertEqual(r.status_code, code, r.text)
        return r.json()

    def join(self):
        self.call("PUT", body={"token": f" {TOKEN}\n"}); self.call("GET", "/chats"); got = self.call("PUT", "/chat", {"id": 42}); self.tg.calls.clear()
        return got

    def sent(self):
        bao.outbox.join(); return [b["text"] for m, b in self.tg.calls if m == "sendMessage"]

    def test_connect_find_confirm_and_disconnect(self):
        self.assertEqual(self.call("GET")["bot"], "")
        got = self.call("PUT", body={"token": TOKEN}); self.assertEqual((got["bot"], got["chat"]), ("xuong_thu_bot", ""))
        self.assertEqual(stat.S_IMODE((self.data / "telegram.json").stat().st_mode), 0o600)
        bao.tell("xong", "Chưa xác nhận thì chưa gửi"); self.assertEqual(self.sent(), [])
        self.tg.updates += [start(-7, "", "group", title="Nhóm lạ"), start(43, "Lan", last_name="Anh"), start(42, "Khiêm", username="khiem")]
        self.assertEqual(self.call("GET", "/chats"), [{"id": 42, "name": "Khiêm (@khiem)"}, {"id": 43, "name": "Lan Anh"}])
        self.call("PUT", "/chat", {"id": 999}, 404); self.call("PUT", "/chat", {"id": -7}, 404)
        self.assertEqual(self.call("PUT", "/chat", {"id": 42})["chat"], "Khiêm (@khiem)")
        self.call("POST", "/test"); method, body = self.tg.calls[-1]
        self.assertEqual((method, body["chat_id"], body["parse_mode"]), ("sendMessage", 42, "HTML"))
        self.assertEqual(self.call("PUT", body={"token": NEXT})["chat"], "")  # bot khác thì phải xác nhận lại
        self.assertEqual(self.call("DELETE")["bot"], ""); self.assertFalse((self.data / "telegram.json").exists())
        self.call("POST", "/test", code=422); self.call("GET", "/chats", code=422)

    def test_bad_tokens(self):
        for bad in ("", "abc", TOKEN + "/../x", TOKEN + " x", TOKEN * 20, [TOKEN], None):
            self.assertIn("BotFather", self.call("PUT", body={"token": bad}, code=422)["detail"])
        self.assertEqual(self.tg.calls, [])
        self.call("PUT", body={"tokn": TOKEN}, code=422)
        self.tg.bots.clear(); self.assertIn("không nhận token", self.call("PUT", body={"token": TOKEN}, code=422)["detail"])
        with patch.object(bao, "API", "http://127.0.0.1:1"): self.assertIn("Không kết nối", self.call("PUT", body={"token": TOKEN}, code=422)["detail"])
        self.assertFalse((self.data / "telegram.json").exists())

    def test_message_is_escaped_linked_and_private(self):
        self.join(); bao.tell("xong", "Đã làm xong: <b>Ma & Da</b> của a.b@gmail.com", "#cat/0123"); text = self.sent()[0]
        self.assertIn("&lt;b&gt;Ma &amp; Da&lt;/b&gt;", text); self.assertIn('<a href="https://thu.vn/#cat/0123">', text); self.assertNotIn("gmail", text)
        bao.tell("loi", "Dài " + "<" * 9000); self.assertLess(len(self.sent()[1]), 4096 * 4); self.assertNotIn("<a", self.sent()[1])
        with patch.object(app, "URL", "http://127.0.0.1:8765"): bao.tell("xong", "Máy nhà", A)
        self.assertNotIn("127.0.0.1", self.sent()[2])  # điện thoại không mở được địa chỉ này

    def test_same_event_once_also_after_restart(self):
        self.join(); now = time.time()
        for _ in range(3): bao.tell("xong", "Ma Da", A)
        self.restart(); bao.tell("xong", "Ma Da", A); self.assertEqual(len(self.sent()), 1)
        bao.tell("loi", "Ma Da", A); bao.tell("xong", "Ma Da", "b" * 12); self.assertEqual(len(self.sent()), 3)
        with patch.object(bao, "now", lambda: now + bao.SAME + 60): bao.tell("xong", "Ma Da", A)  # làm lại video sau đó là việc mới
        self.assertEqual(len(self.sent()), 4)

    def test_switches(self):
        self.join(); got = self.call("PUT", "/kinds", {"xong": False})["kinds"]
        self.assertEqual(got, {"xong": False, "loi": True, "tiktok": True, "duyet": True, "canh_bao": True, "tuan": True})
        bao.tell("xong", "Tắt"); bao.tell("duyet", "Bật"); self.assertEqual(len(self.sent()), 1)
        self.assertTrue(self.call("PUT", "/kinds", {"xong": True})["kinds"]["xong"])

    def test_waits_as_telegram_asks(self):
        self.join(); self.tg.plan = [(429, {"parameters": {"retry_after": 7}}), (500, {}), (200, {})]
        bao.tell("xong", "Ma Da"); self.assertEqual(len(self.sent()), 3); self.assertEqual(self.slept, [7, bao.WAITS[1]]); self.assertEqual(self.call("GET")["problem"], "")
        self.tg.plan = [(429, {"parameters": {"retry_after": 7}})] * 9
        bao.tell("xong", "Khác"); self.assertEqual(len(self.sent()), 3 + 1 + len(bao.WAITS)); self.assertIn("chậm lại", self.call("GET")["problem"])
        self.tg.plan = [(429, {"parameters": {"retry_after": 7}})]; self.assertIn("7 giây", self.call("POST", "/test", code=422)["detail"])

    def test_blocked_or_revoked_is_not_repeated(self):
        self.join(); self.tg.plan = [(403, {"description": "Forbidden: bot was blocked by the user"})]
        bao.tell("xong", "Ma Da"); self.assertEqual(len(self.sent()), 1); self.assertIn("chặn", self.call("GET")["problem"])
        self.call("POST", "/test"); self.assertEqual(self.call("GET")["problem"], "")
        self.tg.bots.clear(); bao.tell("loi", "Ma Da"); self.assertEqual(len(self.sent()), 3); self.assertIn("token", self.call("GET")["problem"])
        self.assertIn("token", self.call("POST", "/test", code=422)["detail"])

    def test_slow_or_dead_network_never_holds_a_job(self):
        self.join(); self.tg.plan = [("treo", .8)]; t = time.time()
        bao.tell("xong", "Ma Da"); self.assertLess(time.time() - t, .2)
        self.assertEqual(len(self.sent()), 1)  # có thể đã tới nơi nên không gửi lại, kẻo thành hai tin
        self.tg.plan = [("html", {})]; bao.tell("xong", "Cổng lỗi"); self.assertEqual(len(self.sent()), 2)
        with patch.object(bao, "API", "http://127.0.0.1:1"): bao.tell("xong", "Mất mạng"); bao.outbox.join()
        self.assertEqual(self.slept, list(bao.WAITS)); self.assertIn("Không kết nối", self.call("GET")["problem"])
        (self.data / "telegram.json").write_text("{hỏng"); bao.tell("xong", "File hỏng"); bao.tell(None, None, None)

    def test_disconnect_drops_what_is_waiting(self):
        self.join(); self.tg.plan = [(429, {"parameters": {"retry_after": 7}})]
        with patch.object(bao, "sleep", lambda s: bao.leave()): bao.tell("xong", "Ma Da"); self.assertEqual(len(self.sent()), 1)

    def post(self, pid="p1", ago=5, **more):
        return {"id": pid, "title": "Ma Da", "due": time.time() - ago, "posted": 0, "caption": "", "account": "", **more}

    def test_tiktok_reminder_once(self):
        with patch.object(bao, "now", lambda: time.time() - 100): self.join()
        due, later = self.post(), self.post("p2", -900)
        app.store(self.data / "tiktok.json", {"accounts": [], "posts": [due, later, self.post("p3", posted=1), self.post("p4", due=0), self.post("p5", 9999)]})
        tick = lambda: (bao.remind(app.tiktok_file()["posts"]), self.sent())[1]
        got = tick(); self.assertEqual(len(got), 1); self.assertIn("Ma Da", got[0]); self.assertIn("https://thu.vn/#tiktok", got[0])
        tick(); self.restart(); self.assertEqual(len(tick()), 1)
        app.change_tiktok(lambda t: t["posts"][0].update(due=time.time() - 1)); self.assertEqual(len(tick()), 2)  # hẹn lại giờ khác thì nhắc lại
        self.call("PUT", "/kinds", {"tiktok": False}); app.change_tiktok(lambda t: t["posts"][1].update(due=time.time() - 1)); tick()
        self.call("PUT", "/kinds", {"tiktok": True}); self.assertEqual(len(tick()), 2)  # bật lại không dội tin cũ

    def test_tiktok_reminder_survives_a_dead_network(self):
        with patch.object(bao, "now", lambda: time.time() - 100): self.join()
        posts = [self.post()]
        with patch.object(bao, "API", "http://127.0.0.1:1"): bao.remind(posts); bao.outbox.join()
        bao.remind(posts); self.assertEqual(self.sent(), [])  # nghỉ một lúc rồi mới thử lại
        with patch.object(bao, "now", lambda: time.time() + bao.LATER + 1): bao.remind(posts); bao.remind(posts)
        self.assertEqual(len(self.sent()), 1)

    def film(self):
        (self.data / A).mkdir(); p = {"id": A, "created": 1, "content": "Gửi a@b.vn", "lang": "vi", "length": "vua", "theme": "vang", "title": "Ma Da", "description": "", "tags": [], "say": [], "scenes": [SCENE], "videos": {}, "channel": "UC1"}
        app.store(self.data / A / "project.json", p); app.store(self.data / "youtube.json", {"client": {"id": "x", "secret": "y"}, "channels": [{"id": "UC1", "title": "rieng@gmail.com", "token": "r", "scope": ""}]})

    def make(self, post=None, code=200, **fakes):
        def build(p, path, formats, step): (path / "ngang.mp4").write_bytes(b"phim"); return 30
        with patch.object(render, "build", fakes.get("build", build)), patch.object(app, "make_covers"), patch.object(youtube, "upload", fakes.get("upload", lambda *a: "vid1")), patch.object(app, "dress"):
            r = self.web.post(f"/api/projects/{A}/render", json={"formats": ["ngang"], "post": post}); self.assertEqual(r.status_code, code, r.text); app.runner.submit(int).result()
        return self.sent()

    def test_render_and_upload_are_told(self):
        self.join(); self.film(); got = self.make({"channel": "UC1", "privacy": "public"}); self.assertEqual(len(got), 2)
        self.assertIn("Đã làm xong", got[0]); self.assertIn("YouTube", got[1])
        for text in got: self.assertIn("Ma Da", text); self.assertIn(f"https://thu.vn/#{A}", text); self.assertNotIn("@", text)

    def test_failures_are_told_without_the_reason(self):
        self.join(); self.film(); fail = unittest.mock.Mock(side_effect=writer.WriterError("Lỗi của ten@gmail.com"))
        got = self.make(build=fail); self.assertEqual(len(got), 1); self.assertIn("Chưa làm xong", got[0]); self.assertIn("Ma Da", got[0]); self.assertNotIn("Lỗi của", got[0])
        got = self.make({"channel": "UC1", "privacy": "public"}, upload=unittest.mock.Mock(side_effect=youtube.YouTubeError("Hết lượt"))); self.assertEqual(len(got), 3)
        self.assertIn("Đã làm xong", got[1]); self.assertIn("Đăng video chưa xong", got[2])

    def test_clip_upload_and_failure(self):
        self.join(); self.film(); home = self.data / "cat" / "0123456789ab"; home.mkdir(parents=True)
        app.store(home / "cat.json", {"id": "0123456789ab", "created": 1, "url": "", "project": "", "title": "Phim dài", "seconds": 60, "clips": [{"id": "aabbccdd", "title": "Đoạn hay", "start": 1, "end": 2, "posts": []}]})
        for upload in (lambda *a: "vid1", unittest.mock.Mock(side_effect=youtube.YouTubeError("Hết lượt"))):
            with patch.object(youtube, "upload", upload):
                self.assertEqual(self.web.post("/api/cuts/0123456789ab/clips/aabbccdd/youtube", json={"channel": "UC1", "privacy": "public"}).status_code, 200); app.runner.submit(int).result()
        got = self.sent(); self.assertEqual(len(got), 2); self.assertIn("Đoạn hay", got[0]); self.assertIn("Đăng video chưa xong: Đoạn hay", got[1]); self.assertIn("#cat/0123456789ab", got[1])

    def test_quiet_when_not_connected(self):
        self.film(); self.assertEqual(self.make(), []); self.assertEqual(self.tg.calls, []); self.assertFalse((self.data / "telegram.json").exists())


if __name__ == "__main__":
    unittest.main()
