"""Hẹn giờ, ảnh bìa, danh sách phát, phụ đề, series, ý tưởng và giữ chân, với một máy chủ Google giả và AI giả."""
import json, re, sys, tempfile, threading, time, unittest, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, goiy, phude, stats, writer, youtube

FULL = " ".join([youtube.SCOPES, *youtube.STATS, youtube.MORE])
SRT = "1\n00:00:00,500 --> 00:00:02,000\nCâu một\n\n2\n00:00:02,300 --> 00:00:30,000\nCâu hai\n"
A, B = "a" * 12, "b" * 12
SCENE = {"kind": "tieu_de", "heading": "Mở", "lines": ["Câu một", "Câu hai"]}


class Google(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def answer(self, code, body=None, **headers):
        data = json.dumps(body or {}).encode(); self.send_response(code)
        for k, v in {**headers, "Content-Length": len(data)}.items():
            self.send_header(k, str(v))
        self.end_headers(); self.wfile.write(data)

    def handle_one(self):
        s, u = self.server, urllib.parse.urlparse(self.path)
        body, q = self.rfile.read(int(self.headers.get("Content-Length") or 0)), dict(urllib.parse.parse_qsl(u.query))
        if u.path == "/token": return self.answer(200, {"access_token": "t"})
        s.calls.append((u.path[1:], q, body, self.headers.get("Content-Type")))
        if s.fail.get(u.path[1:]):
            code, reason = s.fail[u.path[1:]].pop(0)
            return self.answer(code, {"error": {"code": code, "errors": [{"reason": reason}]}})
        n = len(s.calls)
        if u.path == "/upload": return self.answer(200, Location=f"http://127.0.0.1:{s.server_port}/session")
        if u.path == "/session" and body and s.cut:  # đã nhận đủ nhưng câu trả lời đứt giữa chừng
            s.cut = False; self.send_response(201); self.send_header("Content-Length", "99"); self.end_headers(); self.wfile.write(b"{"); self.close_connection = True; return
        if u.path == "/videos": return self.answer(200, {"items": [{"contentDetails": {"duration": "PT1M40S"}}]})
        if u.path == "/reports": return self.answer(200, {"columnHeaders": [{"name": "elapsedVideoTimeRatio"}, {"name": "audienceWatchRatio"}], "rows": [[i / 100, 1.0 if i <= 2 else .6 if i <= 50 else .5] for i in range(100, 0, -1)]})
        self.answer(200, {"id": f"vid{n}" if u.path == "/session" else f"PL{n}"})
    do_GET = do_POST = do_PUT = handle_one


def ai(system, user, cfg, schema):
    if schema is phude.SCHEMA: return {"lines": [{"n": x["n"], "text": "dich " + x["text"]} for x in json.loads(user)["can_dich"]]}
    if schema is goiy.IDEAS: return {"ideas": [{"title": t, "hook": "Vì sao", "plot": "Cốt truyện đủ dài để dựng thành phim."} for t in ("Ma Da", "Cây đa", "ma da")]}
    raise AssertionError("AI bị gọi ngoài dự tính")


class Dang(unittest.TestCase):
    def setUp(self):
        s = self.google = ThreadingHTTPServer(("127.0.0.1", 0), Google); s.calls, s.fail, s.cut = [], {}, False
        threading.Thread(target=s.serve_forever, daemon=True).start()
        at, tmp = f"http://127.0.0.1:{s.server_port}/", tempfile.TemporaryDirectory(); self.data = Path(tmp.name)
        for p in (patch.multiple(youtube, TOKEN=at + "token", UPLOAD=at + "upload", API=at, THUMBNAIL=at + "thumbnails/set", CAPTIONS=at + "captions", REVOKE=at + "revoke"), patch.multiple(stats, REPORT=at + "reports", DATA=at),
                  patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", jobs={}), patch.object(youtube.time, "sleep"), patch.object(writer, "ask", ai), patch.object(writer, "write", return_value={"title": "Truyện", "scenes": [SCENE]})):
            p.start(); self.addCleanup(p.stop)
        self.addCleanup(tmp.cleanup); self.addCleanup(s.server_close); self.addCleanup(s.shutdown)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")
        self.tube(FULL)

    def tube(self, scope, **plan):
        app.store(self.data / "youtube.json", {"client": {"id": "x", "secret": "y"}, "channels": [{"id": "UC1", "title": "Ma Việt", "token": "r", "scope": scope}],
                                               "plans": {"UC1": {"email": "", "topic": "Truyện ma", "lang": "vi", "voice": app.voice.DEFAULT, "style": "nguoi_que", "tone": "ke_chuyen", "length": "vua", **plan}}})

    def film(self, pid=A, **more):
        """Một video đã làm xong, có phụ đề và ảnh bìa."""
        home = self.data / pid; home.mkdir()
        p = {"id": pid, "created": time.time(), "content": "Nội dung.", "lang": "vi", "length": "vua", "theme": "vang", "style": "so_do", "channel": "UC1", "title": "Ma Da", "description": "", "tags": [], "say": [], "scenes": [SCENE],
             "covers": [{"text": "Ma"}, {"text": "Da"}], "chosen": 1, "videos": {"ngang": {"seconds": 30, "made": time.time() - 9, "digest": "d"}}, **more}
        app.store(home / "project.json", p); (home / "ngang.mp4").write_bytes(b"phim"); (home / "phu-de.srt").write_text(SRT)
        for n in (1, 2): (home / f"bia-{n}.jpg").write_bytes(b"\xff\xd8bia%d" % n)

    def done(self, pid=A):
        app.runner.submit(int).result(); p = self.web.get("/api/projects/" + pid).json()
        return p["job"], p["posts"][-1] if p["posts"] else None

    def post(self, pid=A, **more):
        r = self.web.post(f"/api/projects/{pid}/youtube", json={"format": "ngang", "channel": "UC1", "privacy": "public", **more}); self.assertEqual(r.status_code, 200, r.text)
        return self.done(pid)

    def again(self, post, pid=A):
        del self.google.calls[:]
        r = self.web.post(f"/api/projects/{pid}/youtube/{post['url'].split('/')[-1]}"); self.assertEqual(r.status_code, 200, r.text)
        return self.done(pid)

    def sent(self, kind): return [c for c in self.google.calls if c[0] == kind]

    def captions(self):
        """{ngôn ngữ: phụ đề} đọc theo đúng dạng multipart/related của Google."""
        out = {}
        for _, q, body, kind in self.sent("captions"):
            self.assertEqual(q, {"uploadType": "multipart", "part": "snippet"})
            edge = re.fullmatch("multipart/related; boundary=(.+)", kind)[1].encode()
            first, about, media, last = body.split(b"--" + edge); self.assertEqual((first, last), (b"", b"--\r\n"))
            (h1, about), (h2, media) = (x.strip(b"\r\n").split(b"\r\n\r\n", 1) for x in (about, media))
            self.assertIn(b"application/json", h1); self.assertIn(b"application/octet-stream", h2)
            about = json.loads(about)["snippet"]; self.assertLessEqual(set(about), {"videoId", "language", "name", "isDraft"}); out[about["language"]] = media.decode()
        return out

    # ---------- hẹn giờ ----------
    def test_schedule(self):
        self.film(); at = int(time.time()) + 7200
        for bad in (60, 400 * 86400): self.assertEqual(self.web.post(f"/api/projects/{A}/youtube", json={"format": "ngang", "channel": "UC1", "privacy": "public", "at": time.time() + bad}).status_code, 422)
        job, post = self.post(privacy="unlisted", at=at)
        q, body = self.sent("upload")[0][1:3]; status = json.loads(body)["status"]
        self.assertEqual(status, {"privacyStatus": "private", "selfDeclaredMadeForKids": False, "publishAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(at))})
        self.assertEqual((post["cid"], post["privacy"], post["due"], self.web.get("/api/projects").json()[0]["due"]), ("UC1", "public", at, at))
        self.assertEqual(app.due(app.Post(channel="UC1", privacy="public", at=time.time() - 5)), 0)  # quá giờ trong lúc chờ

    def test_shorts_link_only_to_a_public_video(self):
        now, cut = time.time(), self.data / "cat" / B; cut.mkdir(parents=True); (cut / "cccc.mp4").write_bytes(b"doan")
        old = {"format": "ngang", "channel": "Ma Việt", "privacy": "public", "url": "https://youtu.be/FULL", "at": 1}
        self.film(posts=[{**old, "cid": "UC1", "due": now + 7200}])
        app.store(cut / "cat.json", {"id": B, "created": 1, "url": "", "project": A, "title": "x", "seconds": 9, "clips": [{"id": "cccc", "title": "Đoạn", "start": 0, "end": 5, "posts": []}]})
        def about(**more):
            del self.google.calls[:]
            self.web.post(f"/api/cuts/{B}/clips/cccc/youtube", json={"channel": "UC1", "privacy": "public", **more}); app.runner.submit(int).result()
            return json.loads(self.sent("upload")[0][2])["snippet"]["description"]
        self.assertNotIn("FULL", about()); self.assertNotIn("FULL", about(at=now + 3600)); self.assertIn("FULL", about(at=now + 9000))
        app.change_project(A, lambda p: p.update(posts=[old])); self.assertIn("FULL", about())  # bài cũ không có due
        self.assertEqual(len(self.web.get("/api/cuts/" + B).json()["clips"][0]["posts"]), 4)

    # ---------- sau khi đăng ----------
    def test_everything_goes_with_the_video(self):
        self.tube(FULL, series="Chuyện <đêm>", subs=["en", "vi"]); self.film(series="Chuyện <đêm>", episode=1); self.film(B, series="Chuyện <đêm>", episode=2)
        job, post = self.post(); video = post["url"].split("/")[-1]
        self.assertEqual((job["state"], post["notes"], sorted(post["done"])), ("done", [], ["bia", "series", "srt-en", "srt-vi"]))
        self.assertEqual(self.sent("thumbnails/set"), [("thumbnails/set", {"uploadType": "media", "videoId": video}, b"\xff\xd8bia2", "image/jpeg")])
        self.assertEqual({k: v.strip() for k, v in self.captions().items()}, {"vi": SRT.strip(), "en": SRT.replace("Câu", "dich Câu").strip()})
        self.post(B); made, items = self.sent("playlists"), [json.loads(c[2])["snippet"] for c in self.sent("playlistItems")]
        self.assertEqual([(c[1], json.loads(c[2])) for c in made], [({"part": "snippet,status"}, {"snippet": {"title": "Chuyện đêm", "defaultLanguage": "vi"}, "status": {"privacyStatus": "public"}})])  # một lần cho cả series
        self.assertEqual((len(items), len({x["playlistId"] for x in items}), items[0]["resourceId"]), (2, 1, {"kind": "youtube#video", "videoId": video}))

    def test_retry_sends_only_what_is_missing(self):
        self.tube(FULL, series="Đêm", subs=["en"]); self.film(series="Đêm", episode=1)
        self.google.fail = {"thumbnails/set": [(403, "forbidden")], "playlistItems": [(500, "x")], "captions": [(503, "backendError")]}
        job, post = self.post()
        self.assertEqual((job["state"], post["done"], len(post["notes"])), ("done", ["srt-en"], 3)); self.assertIn("youtube.com/verify", post["notes"][0])
        self.google.fail = {"thumbnails/set": [(429, "uploadRateLimitExceeded")], "captions": [(409, "captionExists")], "playlistItems": [(409, "videoAlreadyInPlaylist")]}
        job, post = self.again(post)
        self.assertEqual((sorted(post["done"]), len(post["notes"])), (["series", "srt-en", "srt-vi"], 1)); self.assertNotIn("verify", post["notes"][0])
        self.assertEqual((len(self.sent("upload")), len(self.sent("playlists")), [*self.captions()]), (0, 0, ["vi"]))
        job, post = self.again(post); self.assertEqual((post["notes"], [c[0] for c in self.google.calls]), ([], ["thumbnails/set"]))

    def test_deleted_playlist_is_made_again(self):
        self.film(series="Đêm", episode=1); app.change_youtube(lambda y: y["lists"].update(UC1={"Đêm": "PLmat"})); self.google.fail = {"playlistItems": [(404, "playlistNotFound")]}
        self.assertEqual(self.post()[1]["notes"], []); self.assertEqual((len(self.sent("playlists")), len(self.sent("playlistItems"))), (1, 2)); self.assertNotEqual(app.youtube_file()["lists"]["UC1"]["Đêm"], "PLmat")

    def test_uploaded_video_is_never_forgotten(self):
        self.film(); self.google.cut = True
        with patch.object(youtube, "thumbnail", side_effect=ValueError), self.assertLogs(level="ERROR"): job, post = self.post()
        self.assertEqual((job["state"], len(self.sent("upload")), post["done"], len(post["notes"])), ("done", 1, ["srt-vi"], 1))
        with patch.object(app, "dress", side_effect=KeyError), self.assertLogs(level="ERROR"): job, post = self.post()
        self.assertEqual((job["state"], len(app.load(A)["posts"])), ("done", 2)); self.assertTrue(post["notes"])
        with patch.object(app, "store", side_effect=OSError), self.assertLogs(level="ERROR"): job, _ = self.post()
        self.assertEqual(job["state"], "failed"); self.assertIn("Đừng đăng lại", job["message"])
        with patch.object(youtube, "caption", side_effect=SystemExit), self.assertRaises(SystemExit): app.dress(A, post["url"].split("/")[-1], {})
        self.assertEqual(app.load(A)["posts"][-1]["done"], ["bia"])  # tool dừng giữa chừng vẫn nhớ phần đã gửi

    def test_missing_scope(self):
        self.tube(youtube.SCOPES, series="Đêm", subs=["en"]); self.film(series="Đêm", episode=1); job, post = self.post()
        self.assertEqual((job["state"], post["done"], self.sent("captions"), self.sent("playlists")), ("done", ["bia"], [], [])); self.assertIn("nối lại kênh", post["notes"][0])
        self.assertFalse(self.web.get("/api/youtube").json()["channels"][0]["more"])
        self.tube(FULL, series="Đêm", subs=["en"]); self.assertEqual(self.again(post)[1]["notes"], []); self.assertEqual(self.sent("thumbnails/set"), [])
        self.web.delete("/api/youtube/UC1"); self.assertEqual(self.web.post(f"/api/projects/{A}/youtube/{post['url'].split('/')[-1]}").status_code, 404)

    def test_captions_of_another_render_are_not_sent(self):
        self.film(); self.google.fail = {"captions": [(503, "backendError")]}; post = self.post()[1]
        app.change_project(A, lambda p: p["videos"].update(doc={"seconds": 9, "made": time.time() + 1, "digest": "d"})); (self.data / A / "phu-de.srt").write_text(SRT)
        app.change_project(A, lambda p: p["videos"]["doc"].update(digest="khác")); post = self.again(post)[1]
        self.assertEqual((self.sent("captions"), len(post["notes"])), ([], 1))
        app.change_project(A, lambda p: p["videos"]["doc"].update(digest="d")); self.assertEqual(self.again(post)[1]["notes"], []); self.assertEqual([*self.captions()], ["vi"])

    # ---------- series, dữ liệu cũ, ghi đè ----------
    def test_episodes(self):
        new = lambda **more: self.web.post("/api/projects", json={"channel": "UC1", "content": "Một câu chuyện đủ dài để viết.", **more}).json()
        self.assertEqual((new()["series"], new()["episode"]), ("", 0)); self.tube(FULL, series="Đêm")
        got = [new() for _ in range(3)]; self.assertEqual([(p["series"], p["episode"]) for p in got], [("Đêm", 1), ("Đêm", 2), ("Đêm", 3)]); self.assertEqual(new(platform="tiktok")["episode"], 0)
        app.runner.submit(int).result(); url = "/api/projects/" + got[2]["id"]
        self.assertEqual({k: self.web.put(url, json={"title": "Mới", "scenes": [SCENE]}).json()[k] for k in ("title", "series", "episode", "channel")}, {"title": "Mới", "series": "Đêm", "episode": 3, "channel": "UC1"})  # trang cũ không gửi series
        self.assertEqual(youtube.details(app.load(got[2]["id"]), "public", False)["snippet"]["title"], "Mới | Đêm #3")
        app.change_project(got[2]["id"], lambda p: p["posts"].append({"url": "https://youtu.be/x"})); self.web.delete(url); self.assertEqual(new()["episode"], 4)  # tập 3 đã đăng, xoá ở đây vẫn còn trên kênh
        self.web.put("/api/youtube/UC1", json={"topic": "Khác"}); plan = self.web.get("/api/youtube").json()["channels"][0]["plan"]; self.assertEqual((plan["topic"], plan["series"], plan["style"]), ("Khác", "Đêm", "nguoi_que"))

    def test_translation_starts_clean(self):
        self.film(series="Đêm", episode=7, covered=5, posts=[{"format": "ngang", "channel": "Ma Việt", "privacy": "public", "url": "https://youtu.be/x", "at": 1}], subs={"en": "x"}, moi="lạ")
        with patch.object(writer, "translate", return_value={"title": "Ghost"}): got = self.web.post(f"/api/projects/{A}/translate").json(); app.runner.submit(int).result()
        p = app.load(got["id"]); self.assertEqual([p[k] for k in ("lang", "title", "theme", "covers", "chosen", "covered", "posts", "subs", "series", "episode", "videos")], ["en", "Ghost", "vang", [], 0, 0, [], {}, "", 0, {}]); self.assertNotIn("moi", p)

    def test_old_data(self):
        self.film(posts=[{"format": "ngang", "channel": "Ma Việt", "privacy": "public", "url": "https://youtu.be/x", "at": 1}]); self.film(B)
        for pid in (A, B):  # chưa có các mục mới, và không được dùng chung danh sách rỗng
            app.store(self.data / pid / "project.json", {k: v for k, v in json.loads((self.data / pid / "project.json").read_text()).items() if k not in ("covers", "chosen", "series", "episode", "subs")})
        plan = self.web.get("/api/youtube").json()["channels"][0]["plan"]; self.assertEqual((plan["series"], plan["subs"]), ("", []))
        self.assertEqual([x["due"] for x in self.web.get("/api/projects").json()], [0, 0]); self.assertEqual(self.web.post(f"/api/projects/{A}/youtube/x").status_code, 404)
        self.post(B); self.assertEqual((len(app.load(B)["posts"]), app.OLD["posts"], app.OLD["subs"]), (1, [], {}))
        app.store(self.data / "tiktok.json", {"accounts": [], "posts": [{"id": "p", "from": "x/y", "title": "t", "caption": "", "account": "", "seconds": 1, "wide": False, "created": 1, "posted": 0, "url": ""}]})
        put = lambda **x: self.web.put("/api/tiktok/posts/p", json={"caption": "c", **x}).json()["posts"][0]["due"]
        self.assertEqual((self.web.get("/api/tiktok").json()["posts"][0]["due"], put(due=99), put(), put(due=0)), (0, 99, 99, 0))

    def test_youtube_file_keeps_every_change(self):
        app.asked["s"] = "v", "a@b.vn"
        def slow(*a):  # sửa chủ đề trong lúc đang nối
            self.web.put("/api/youtube/UC1", json={"topic": "Mới"}); app.change_youtube(lambda y: y["lists"].update(UC1={"Đêm": "PL"}))
            return {"id": "UC1", "title": "Tên mới", "token": "r2", "scope": FULL}
        with patch.object(youtube, "finish", slow): self.assertEqual(self.web.get("/youtube/xong?state=s&code=c").status_code, 200)
        y = app.youtube_file(); self.assertEqual((y["plans"]["UC1"]["topic"], y["plans"]["UC1"]["email"], y["lists"], y["channels"][0]["token"]), ("Mới", "a@b.vn", {"UC1": {"Đêm": "PL"}}, "r2"))

    # ---------- ý tưởng, giữ chân ----------
    def test_ideas(self):
        url = "/api/ideas/UC1"; self.assertEqual((self.web.get(url).json(), self.web.get("/api/ideas/UC9").status_code), ([], 404))
        self.assertEqual(self.web.post(url, json={"title": "  ", "plot": "x" * 30}).status_code, 422)
        self.web.post(url, json={"title": " Cây đa ", "plot": "Cốt truyện do người dùng tự nghĩ."}); got = self.web.post(url + "/more").json()
        self.assertEqual([x["title"] for x in got], ["Ma Da", "Cây đa"])
        made = self.web.post(f"{url}/{got[0]['id']}/make").json(); self.assertEqual((made["channel"], made["style"], made["content"][:5]), ("UC1", "nguoi_que", "Ma Da")); app.runner.submit(int).result()
        self.assertEqual(self.web.get(url).json()[0]["made"], made["id"]); self.web.delete("/api/projects/" + made["id"]); self.assertEqual(self.web.get(url).json()[0]["made"], "")
        self.assertEqual([x["title"] for x in self.web.delete(f"{url}/{got[0]['id']}").json()], ["Cây đa"]); self.assertEqual(self.web.post(f"{url}/{got[0]['id']}/make").status_code, 404)
        self.assertEqual(self.web.post(url + "/more").status_code, 502)  # AI chỉ nhắc lại truyện đã có, kể cả truyện đã bỏ

    def test_ideas_one_request_at_a_time(self):
        """Bấm hai lần liền thì AI chỉ nghĩ một lần, hỏng rồi vẫn bấm lại được."""
        inside, go = threading.Event(), threading.Event()
        def slow(*_): inside.set(); go.wait(5); raise writer.WriterError("AI bận")
        with patch.object(goiy, "ideas", slow):
            got = []; first = threading.Thread(target=lambda: got.append(self.web.post("/api/ideas/UC1/more").status_code)); first.start(); self.assertTrue(inside.wait(5))
            second = self.web.post("/api/ideas/UC1/more").status_code; go.set(); first.join()
        self.assertEqual((second, got), (409, [502])); self.assertEqual(self.web.post("/api/ideas/UC1/more").status_code, 200)

    def test_retention(self):
        self.film(posts=[{"format": "ngang", "channel": "Ma Việt", "privacy": "public", "url": "https://youtu.be/vid", "at": time.time()}]); got = self.web.get("/api/stats/UC1/vid").json()
        q = self.sent("reports")[0][1]; self.assertEqual((q["ids"], q["metrics"], q["dimensions"], q["filters"]), ("channel==MINE", "audienceWatchRatio", "elapsedVideoTimeRatio", "video==vid")); self.assertGreater(q["startDate"], "2008-07-01")
        self.assertEqual((got["length"], len(got["points"]), got["points"][0]), (100, 100, {"at": 1.0, "left": 100.0}))
        self.assertEqual(got["drops"], [{"at": 2.0, "lost": 40.0, "line": "Câu một"}, {"at": 50.0, "lost": 10.0, "line": ""}])
        self.tube(youtube.SCOPES); self.assertIn("nối lại kênh", self.web.get("/api/stats/UC1/vid").json()["detail"])


if __name__ == "__main__":
    unittest.main()
