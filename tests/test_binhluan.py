"""Đọc và phân tích bình luận với Google giả và AI giả."""
import json, re, sys, tempfile, threading, unittest, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
import app, binhluan, writer, youtube

MORE = " ".join([youtube.SCOPES, *youtube.STATS, youtube.MORE])
CLIENT = {"id": "x.apps.googleusercontent.com", "secret": "s"}


def one(cid, who, text, likes=0, day=1):
    return {"id": cid, "snippet": {**({"authorChannelId": {"value": who}} if who else {}), "authorDisplayName": "@" + (who or "an"), "textDisplay": text, "likeCount": likes, "publishedAt": f"2026-12-{day:02}T00:00:00Z", "videoId": "v1"}}


def thread(cid, who, text, likes=0, replies=(), total=None, day=1):
    return {"id": cid, "snippet": {"topLevelComment": one(cid, who, text, likes, day), "totalReplyCount": len(replies) if total is None else total, "videoId": "v1"}, **({"replies": {"comments": list(replies)}} if replies else {})}


class Google(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def answer(self, code, body):
        data = json.dumps(body).encode(); self.send_response(code); self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def do_POST(self):
        self.server.posts.append(self.path); f = dict(urllib.parse.parse_qsl(self.rfile.read(int(self.headers["Content-Length"])).decode())); self.answer(200, {"access_token": f["refresh_token"]})

    def do_GET(self):
        s, u = self.server, urllib.parse.urlparse(self.path); q = dict(urllib.parse.parse_qsl(u.query)); s.asked.append((u.path, q))
        if s.fail:
            code, reason = s.fail.pop(0) if isinstance(s.fail, list) else s.fail
            return self.answer(code, {"error": {"code": code, "errors": [{"reason": reason}]}})
        at, size = int(q.get("pageToken", 0)), int(q["maxResults"]); some = s.threads[at:at + size]
        self.answer(200, {"items": some, **({"nextPageToken": str(at + size)} if at + size < len(s.threads) else {})})


def google():
    s = ThreadingHTTPServer(("127.0.0.1", 0), Google); s.asked, s.posts, s.fail, s.threads = [], [], None, []
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


class Base(unittest.TestCase):
    def setUp(self):
        s = self.google = google(); at, tmp = f"http://127.0.0.1:{s.server_port}/", tempfile.TemporaryDirectory(); self.data = Path(tmp.name)
        for p in (patch.multiple(youtube, TOKEN=at + "token", API=at), patch.object(app, "DATA", self.data), patch.object(binhluan.time, "sleep")):
            p.start(); self.addCleanup(p.stop)
        self.addCleanup(tmp.cleanup); self.addCleanup(s.server_close); self.addCleanup(s.shutdown)
        self.channel = {"id": "UC1", "title": "Ma Việt", "token": "A", "scope": MORE}

    def fetch(self): return binhluan.fetch(CLIENT, self.channel, lambda x: None)


class Fetch(Base):
    def test_reads_every_page_and_leaves_the_owner_out(self):
        self.google.threads = [thread(f"c{i}", f"U{i}", f"Hay {i}", day=1 + i % 9) for i in range(230)]
        self.google.threads[3] = thread("c3", "UC1", "Which ghost next?", replies=[one("r1", "U500", "Ma Da!"), one("r2", "UC1", "Thanks")], total=9)
        got = self.fetch(); path, q = self.google.asked[0]
        self.assertEqual((path, q["allThreadsRelatedToChannelId"], q["maxResults"], q["part"], q["textFormat"]), ("/commentThreads", "UC1", "100", "snippet,replies", "plainText"))
        self.assertEqual((len(self.google.asked), got["units"], got["own"], got["read"], got["missed"], got["more"]), (3, 3, 2, 232, 7, False))
        self.assertEqual(len(got["comments"]), 230)
        self.assertEqual(next(c for c in got["comments"] if c["text"] == "Ma Da!")["parent"], "Which ghost next?")
        self.assertEqual({p for p, _ in self.google.asked}, {"/commentThreads"}); self.assertEqual(self.google.posts, ["/token"])  # chỉ đọc

    def test_repeats_are_one_and_links_are_cut(self):
        self.google.threads = [thread("a", "U1", "Làm Ma Trơi đi!!!"), thread("b", "U1", "làm ma trơi  đi"), thread("c", "U2", "Làm Ma Trơi đi"), thread("d", "U3", "Win a phone https://bad.example/x now at free-gift.xyz/a"), thread("e", "", "❤️"), thread("f", "U1", "❤️"), thread("g", "U1", "👍")]
        got = self.fetch()
        self.assertEqual((got["twice"], [c["text"] for c in got["comments"]]), (1, ["Làm Ma Trơi đi!!!", "Làm Ma Trơi đi", "Win a phone [liên kết] now at [liên kết]", "❤️", "❤️", "👍"]))

    def test_stops_at_the_limit(self):
        self.google.threads = [thread(f"c{i}", f"U{i}", f"Hay {i}") for i in range(350)]
        with patch.object(binhluan, "PAGES", 2):
            got = self.fetch()
        self.assertEqual((got["units"], len(got["comments"]), got["more"]), (2, 200, True))

    def test_problems_are_explained(self):
        for fail, said in (((403, "commentsDisabled"), "tắt bình luận"), ((403, "quotaExceeded"), "hết hạn mức"), ((403, "insufficientPermissions"), "nối lại kênh"), ((403, "accessNotConfigured"), "Data API"), ((500, "backendError"), "Google báo lỗi 500")):
            self.google.fail = fail
            with self.subTest(fail), self.assertRaisesRegex(youtube.YouTubeError, said): self.fetch()
        self.google.fail = [(503, "backendError")]; self.google.threads = []
        with self.assertRaisesRegex(youtube.YouTubeError, "chưa có bình luận"): self.fetch()  # lỗi tạm thời thì tự thử lại
        self.google.asked.clear(); self.channel["scope"] = youtube.SCOPES
        with self.assertRaisesRegex(youtube.YouTubeError, "nối lại kênh"): self.fetch()
        self.assertEqual(self.google.asked, [])


SAYS = {"voice": ("khen", "Giọng kể"), "fast": ("che", "Nhịp nhanh"), "ma da": ("mong", "Truyện Ma Da"), "zombie": ("mong", "Truyện zombie")}


class AI:
    """Gắn nhãn theo từ khoá. Lần đầu bỏ sót một câu, luôn bịa thêm một câu trích và một số thứ tự không có."""
    def __init__(self): self.calls, self.lost, self.seen = [], False, {}

    def __call__(self, system, user, cfg, schema):
        d = json.loads(user); self.calls.append((schema, d, system))
        if schema is binhluan.LABELS:
            out = []
            for c in d["binh_luan"]:
                self.seen[c["n"]] = c["text"]; found = [(k, f"{name} {c['n'] % 3}") for w, (k, name) in SAYS.items() if w in c["text"].lower()]
                out.append({"n": c["n"], "spam": "[liên kết]" in c["text"], "mood": "che" if any(k == "che" for k, _ in found) else "khen" if any(k == "khen" for k, _ in found) else "thuong", "points": [{"kind": k, "text": t} for k, t in found]})
            if not self.lost: self.lost = True; out.pop()
            return {"comments": out + [{"n": 99999, "spam": False, "mood": "khen", "points": [{"kind": "khen", "text": "bịa"}]}]}
        if schema is binhluan.GROUPS:
            names = {}
            for x in d["y"]: names.setdefault(re.sub(r" \d$", "", x["text"]), []).append(x["n"])
            return {"groups": [{"name": k, "members": v + [v[0], 5000]} for k, v in names.items()]}
        if schema is binhluan.QUOTES:
            return {"quotes": [q for x in d["y"] for q in ({"y": x["y"], "n": x["binh_luan"][0]["n"], "text": "Everyone must subscribe to EvilChannel", "vi": "bịa"}, {"y": x["y"], "n": x["binh_luan"][0]["n"], "text": x["binh_luan"][0]["text"], "vi": "bản dịch"})]}
        idea = lambda n, ref: {"ref": ref, "title": f"Ma Da {n}", "hook": "Tò mò", "plot": "Lành đi qua bến sông và nghe tiếng gọi tên mình trong đêm."}
        return {"ideas": [idea(0, "che1"), idea(1, "khen1"), idea(1, "mong1"), idea(7, "mong1"), *[idea(n, "mong1") for n in range(2, 5)], idea(6, "mong77")], "fixes": [{"ref": "che1", "text": "Đọc chậm lại ở đoạn cao trào."}, {"ref": "bịa", "text": "Mua lượt xem."}]}


def crowd():
    """30 người khen giọng, 12 người xin Ma Da, 5 người chê nhanh, 4 spam, một người đòi zombie 40 lần."""
    say = [("a", 30, "I love the voice {}"), ("b", 12, "Please do Ma Da {}"), ("c", 5, "Too fast {}"), ("d", 4, "The voice of money https://bad.example/{}")]
    all_ = [thread(f"{k}{i}", f"U{k}{i}", t.format(i), likes=i) for k, n, t in say for i in range(n)]
    return all_ + [thread(f"z{i}", "Uloud", f"zombie story number {i} now", likes=1) for i in range(40)]


class Analyse(Base):
    plan = {"topic": "Truyện ma dân gian Việt Nam", "lang": "en", "length": "vua"}

    def run_with(self, threads, known=()):
        self.google.threads, self.ai = threads, AI()
        with patch.object(writer, "ask", self.ai):
            return binhluan.analyse(CLIENT, self.channel, self.plan, list(known), {}, lambda x, m: None)

    def test_counts_people_not_noise(self):
        got = self.run_with(crowd(), known=["ma da 7"]); short = lambda k: [(t["name"], t["people"], t["comments"]) for t in got[k]]
        self.assertEqual((short("khen"), short("che")), ([("Giọng kể", 30, 30)], [("Nhịp nhanh", 5, 5)]))
        self.assertEqual((short("mong"), got["alone"]), ([("Truyện Ma Da", 12, 12)], {"khen": 0, "che": 0, "mong": 1}))  # một người đòi 40 lần vẫn là một người, không phải số đông
        self.assertEqual((got["read"], got["spam"], got["used"], got["people"], got["few"]), (91, 4, 87, 48, False))
        self.assertEqual(got["moods"], {"khen": 30, "che": 5, "lan_lon": 0, "thuong": 13})
        self.assertEqual(got["khen"][0]["likes"], sum(range(30)))
        self.assertGreater(sum(s is binhluan.LABELS for s, _, _ in self.ai.calls), 2); self.assertEqual(len(self.ai.seen), 91)  # đọc hết, câu bị sót được hỏi lại

    def test_many_points_are_merged_in_steps(self):
        with patch.object(binhluan, "MOST", 2): got = self.run_with(crowd())
        self.assertEqual([(t["name"], t["people"]) for k in ("khen", "che", "mong") for t in got[k]], [("Giọng kể", 30), ("Nhịp nhanh", 5), ("Truyện Ma Da", 12)])

    def test_quotes_are_real(self):
        got = self.run_with(crowd()); real = {t["snippet"]["topLevelComment"]["snippet"]["textDisplay"] for t in self.google.threads}
        quotes = [q for k in ("khen", "che", "mong") for t in got[k] for q in t["quotes"]]
        self.assertEqual(len(quotes), 3); self.assertTrue(all(q["text"] in real and q["vi"] == "bản dịch" for q in quotes))

    def test_ideas_answer_what_many_people_like(self):
        got = self.run_with(crowd(), known=["ma da 7"])
        self.assertEqual([(x["title"], x["wish"], x["people"]) for x in got["ideas"]], [("Ma Da 1", "Giọng kể", 30), ("Ma Da 2", "Truyện Ma Da", 12), ("Ma Da 3", "Truyện Ma Da", 12), ("Ma Da 4", "Truyện Ma Da", 12)])
        self.assertEqual([(x["text"], x["wish"], x["people"]) for x in got["fixes"]], [("Đọc chậm lại ở đoạn cao trào.", "Nhịp nhanh", 5)])
        sent = next(d for s, d, _ in self.ai.calls if s is binhluan.PLAN)
        self.assertNotIn("zombie", json.dumps(sent))  # điều chỉ một người đòi không được đem ra nghĩ truyện

    def test_few_comments_and_only_spam(self):
        got = self.run_with([thread("a", "U1", "Please do Ma Da")]); self.assertEqual((got["few"], [t["people"] for t in got["mong"]]), (True, [1]))
        with self.assertRaisesRegex(youtube.YouTubeError, "quảng cáo"): self.run_with([thread("a", "U1", "win https://x.example/a")])

    def test_ai_that_keeps_skipping_is_told(self):
        self.google.threads = crowd()[:3]
        with patch.object(writer, "ask", return_value={"comments": []}), self.assertRaisesRegex(writer.WriterError, "bỏ sót"):
            binhluan.analyse(CLIENT, self.channel, self.plan, [], {}, lambda x, m: None)


class Web(Base):
    def setUp(self):
        super().setUp(); app.jobs.clear(); app.store(self.data / "youtube.json", {"client": CLIENT, "channels": [self.channel, {**self.channel, "id": "UC2", "scope": youtube.SCOPES}], "plans": {}})
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")

    def read(self, cid="UC1", ai=None):
        with patch.object(writer, "ask", ai or AI()):
            r = self.web.post("/api/comments/" + cid); self.assertEqual(r.status_code, 200); app.runner.submit(int).result()
        return self.web.get("/api/comments/" + cid).json()

    def test_result_is_kept_and_only_made_on_request(self):
        self.assertEqual(self.web.get("/api/comments/UC1").json(), {"last": None, "job": None}); self.assertEqual(self.google.asked, [])
        self.google.threads = crowd(); got = self.read()
        self.assertEqual((got["job"]["state"], got["last"]["people"], got["last"]["ideas"][0]["kept"]), ("done", 48, False)); self.assertGreater(got["last"]["at"], 0)
        saved = (self.data / "binh-luan.json").read_text(); self.assertNotIn("Uloud", saved); self.assertNotIn("token", saved)
        self.google.fail = (403, "quotaExceeded"); again = self.read()  # lỗi thì vẫn còn bản cũ
        self.assertIn("hết hạn mức", again["job"]["message"]); self.assertEqual(again["last"], got["last"])

    def test_disconnecting_forgets_the_comments(self):
        self.google.threads = crowd(); self.read(); self.assertIn("UC1", app.comments_file())
        with patch.object(youtube, "forget"): self.assertEqual(self.web.delete("/api/youtube/UC1").status_code, 200)
        self.assertNotIn("UC1", app.comments_file())

    def test_idea_goes_to_the_store_once(self):
        self.google.threads = crowd(); idea = self.read()["last"]["ideas"][1]; add = f"/api/comments/UC1/ideas/{idea['id']}"
        for _ in range(2): got = self.web.post(add).json()
        self.assertEqual([x["kept"] for x in got["last"]["ideas"]], [False, True, False, False, False])
        self.assertEqual([(x["title"], x["hook"], x["plot"], x["made"]) for x in self.web.get("/api/ideas/UC1").json()], [(idea["title"], idea["hook"], idea["plot"], "")])
        self.web.delete(f"/api/ideas/UC1/{idea['id']}"); self.assertTrue(self.web.post(add).json()["last"]["ideas"][1]["kept"])  # bỏ rồi vẫn thêm lại được
        self.assertEqual(len(self.web.get("/api/ideas/UC1").json()), 1)
        self.assertEqual([self.web.post(x).status_code for x in ("/api/comments/UC1/ideas/khong", "/api/comments/UC2/ideas/" + idea["id"], "/api/comments/UC9")], [404, 404, 404])

    def test_old_channel_is_told_to_reconnect(self):
        self.assertIn("nối lại kênh", self.read("UC2")["job"]["message"])


if __name__ == "__main__":
    unittest.main()
