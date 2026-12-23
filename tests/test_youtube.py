"""Nối kênh và đăng video với một máy chủ Google giả."""
import json, sys, tempfile, threading, unittest, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, youtube

CLIENT = {"id": "x.apps.googleusercontent.com", "secret": "s-bi-mat"}
P = {"title": "Một <b> tiêu đề " + "dài " * 40, "description": "Mô tả ă" * 2000, "tags": ["ma", "kinh dị"] * 60, "style": "nguoi_que", "lang": "vi"}


class Google(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def answer(self, code, body=None, **headers):
        self.send_response(code)
        for k, v in headers.items():
            self.send_header(k, v)
        data = json.dumps(body or {}).encode()
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def do_GET(self):
        self.answer(200, {"items": [{"id": "UC1", "snippet": {"title": "Kênh <thử>"}}]})

    def do_POST(self):
        s, body = self.server, self.rfile.read(int(self.headers["Content-Length"]))
        if self.path == "/token":
            s.tokens.append(dict(urllib.parse.parse_qsl(body.decode())))
            self.answer(*s.token)
        elif self.path == "/upload":
            s.asked = json.loads(body); self.answer(200, Location=f"http://127.0.0.1:{s.server_port}/session")
        else:
            self.answer(200)

    def do_PUT(self):
        s, body, where = self.server, self.rfile.read(int(self.headers["Content-Length"])), self.headers["Content-Range"]
        if body:
            s.puts += 1
            if s.puts == 2:                                    # nhận nửa khúc rồi lỗi
                s.got += body[:300000]; return self.answer(503)
            assert int(where.split()[1].split("-")[0]) == len(s.got), where
            s.got += body
        size = int(where.split("/")[1])
        if len(s.got) == size:
            return self.answer(201, {"id": "abc123"})
        self.answer(308, **({"Range": f"bytes=0-{len(s.got) - 1}"} if s.got else {}))


class YouTube(unittest.TestCase):
    def setUp(self):
        s = self.google = HTTPServer(("127.0.0.1", 0), Google)
        s.tokens, s.got, s.puts, s.token = [], b"", 0, (200, {"access_token": "a", "refresh_token": "r", "scope": youtube.SCOPES})
        threading.Thread(target=s.serve_forever, daemon=True).start()
        at, tmp = f"http://127.0.0.1:{s.server_port}", tempfile.TemporaryDirectory()
        self.data = Path(tmp.name)
        for p in (patch.multiple(youtube, TOKEN=at + "/token", CHANNELS=at + "/channels", UPLOAD=at + "/upload", REVOKE=at + "/revoke"), patch.object(app, "DATA", self.data), patch.object(youtube.time, "sleep")):
            p.start(); self.addCleanup(p.stop)
        self.addCleanup(tmp.cleanup); self.addCleanup(s.server_close); self.addCleanup(s.shutdown)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")

    def connect(self):
        self.assertEqual(self.web.put("/api/youtube", json=CLIENT).json(), {"ready": True, "back": "http://127.0.0.1:8765/youtube/xong", "channels": []})
        url = self.web.post("/api/youtube/connect", json={"email": "a@gmail.com"}).json()["url"]
        ask = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(url).query))
        return ask, self.web.get("/youtube/xong", params={"state": ask["state"], "code": "ma"})

    def test_connect_keeps_the_token_private(self):
        ask, page = self.connect()
        self.assertEqual((ask["login_hint"], ask["code_challenge_method"], page.status_code), ("a@gmail.com", "S256", 200))
        self.assertIn("Kênh &lt;thử&gt;", page.text)
        self.assertEqual(self.web.get("/api/youtube").json(), {"ready": True, "back": "http://127.0.0.1:8765/youtube/xong", "channels": [{"id": "UC1", "title": "Kênh <thử>", "plan": app.Plan(email="a@gmail.com").model_dump(), "more": False}]})
        self.assertEqual((self.data / "youtube.json").stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.web.get("/youtube/xong", params={"state": ask["state"], "code": "ma"}).status_code, 400)  # dùng lại
        self.assertEqual(self.web.delete("/api/youtube/UC1").json()["channels"], [])

    def test_each_channel_keeps_its_own_topic(self):
        self.connect()
        plan = {"email": "b@gmail.com", "topic": " Truyện ma Việt Nam ", "lang": "en", "voice": "Mai Anh", "length": "p10"}
        got = self.web.put("/api/youtube/UC1", json=plan).json()["channels"][0]["plan"]
        self.assertEqual((got["topic"], got["voice"], got["length"]), ("Truyện ma Việt Nam", "Michael", "p10"))
        self.assertEqual(self.web.put("/api/youtube/UC9", json=plan).status_code, 404)
        self.web.delete("/api/youtube/UC1"); self.connect_again()  # ngắt rồi nối lại vẫn còn chủ đề
        self.assertEqual(self.web.get("/api/youtube").json()["channels"][0]["plan"], {**got, "email": "a@gmail.com"})
        with patch.object(app.writer, "write", return_value={}) as write:
            self.web.post("/api/projects", json={"channel": "UC1", "content": "Một câu chuyện đủ dài để viết.", "lang": "en"}); app.runner.submit(int).result()
        self.assertEqual(write.call_args.args[-1], "Truyện ma Việt Nam")
        self.assertEqual(self.web.get("/api/projects").json()[0]["channel"], "UC1")

    def connect_again(self):
        url = self.web.post("/api/youtube/connect", json={"email": "a@gmail.com"}).json()["url"]
        self.web.get("/youtube/xong", params={"state": dict(urllib.parse.parse_qsl(urllib.parse.urlparse(url).query))["state"], "code": "ma"})

    def test_missing_permission_is_explained(self):
        self.google.token = (200, {"access_token": "a", "refresh_token": "r", "scope": youtube.SCOPES.split()[0]})
        self.assertIn("Chưa đủ quyền", self.connect()[1].text)
        self.google.token = (400, {"error": "invalid_grant"})
        with self.assertRaisesRegex(youtube.YouTubeError, "nối lại kênh"):
            youtube.upload(CLIENT, {"token": "r"}, Path(__file__), {}, lambda x: None)

    def test_upload_resumes_after_a_failure(self):
        video, seen = self.data / "v.mp4", []
        video.write_bytes(bytes(range(256)) * 80000)
        body = youtube.details(P, "private", False)
        self.assertEqual(youtube.upload(CLIENT, {"token": "r"}, video, body, seen.append), "abc123")
        self.assertEqual(self.google.got, video.read_bytes())
        self.assertEqual(self.google.asked["status"], {"privacyStatus": "private", "selfDeclaredMadeForKids": False})
        self.assertEqual(seen, sorted(seen))

    def test_details_fit_youtube(self):
        s = youtube.details(P, "public", False)["snippet"]
        self.assertLessEqual(len(s["title"]), 100)
        self.assertLessEqual(len(s["description"].encode()), 5000)
        self.assertLessEqual(sum(len(t) + (3 if " " in t else 1) for t in s["tags"]), 500)
        self.assertNotIn("<", s["title"])


if __name__ == "__main__":
    unittest.main()
