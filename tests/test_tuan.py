"""Báo cáo tuần: đồng hồ, máy chủ Google, AI và Telegram đều là đồ giả."""
import json, sys, tempfile, threading, unittest, urllib.parse
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, bao, lich, stats, tuan, writer, youtube

FULL = " ".join([youtube.SCOPES, *youtube.STATS])
at = lambda day, hour, minute=0, month=12: datetime(2026, month, day, hour, minute, tzinfo=lich.VN).timestamp()  # 21/12/2026 là thứ hai
VIDEOS = {"A": {"a1": (40, 20), "a2": (10, 60)}, "B": {"b1": (3, 4)}, "N": {}}  # lượt xem mỗi ngày từ ngày turn và trước đó


class Google(BaseHTTPRequestHandler):
    """Như Google thật: chỉ trả tới ngày known, đã tính xong. Kênh A có doanh thu, B ít người xem, N chưa ai xem."""
    def log_message(self, *a): pass

    def answer(self, code, body):
        data = json.dumps(body).encode(); self.send_response(code); self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def do_POST(self):
        f = dict(urllib.parse.parse_qsl(self.rfile.read(int(self.headers["Content-Length"])).decode())); who = f.get("refresh_token", "")
        self.answer(400, {"error": "invalid_grant"}) if who == "het" else self.answer(200, {"access_token": who})

    def do_GET(self):
        s, u = self.server, urllib.parse.urlparse(self.path); q = dict(urllib.parse.parse_qsl(u.query)); who = self.headers["Authorization"].split()[1]
        if s.down.get(who): s.down[who] -= 1; return self.answer(503, {})
        if u.path == "/channels": return self.answer(200, {"items": [{"statistics": {"subscriberCount": "412", "viewCount": "9000", "videoCount": "4"}}]})
        if u.path == "/videos": return self.answer(200, {"items": [{"id": i, "snippet": {"title": "Truyện " + i, "publishedAt": "2026-12-05T20:00:00Z"}, "contentDetails": {"duration": "PT10M"}} for i in q["id"].split(",")]})
        s.asked.append(q); names, dim, films = q["metrics"].split(","), q.get("dimensions"), VIDEOS[who]
        if "estimatedRevenue" in names and who != "A": return self.answer(403, {"error": {"code": 403, "errors": [{"reason": "forbidden"}]}})
        a, b = date.fromisoformat(q["startDate"]), min(date.fromisoformat(q["endDate"]), s.known); days = [a + timedelta(n) for n in range((b - a).days + 1)]
        on = lambda film, d: films[film][0 if d >= s.turn else 1]
        def row(v): base = {"views": v, "engagedViews": v, "estimatedMinutesWatched": v * 4, "subscribersGained": v // 10, "subscribersLost": v // 40, "estimatedRevenue": v * .01, "averageViewPercentage": 41.7}; return [base.get(m, 0) for m in names]
        rows = {"day": lambda: [[str(d), *row(sum(on(f, d) for f in films))] for d in days] if films else [], "video": lambda: sorted(([f, *row(sum(on(f, d) for d in days))] for f in films), key=lambda r: -r[1]),
                "creatorContentType": lambda: [["videoOnDemand", *row(6000)], ["shorts", *row(700)]], "elapsedVideoTimeRatio": lambda: [[n / 100, 1.0 if n < 10 else .7 if n < 50 else .55] for n in range(1, 101)], "country": lambda: [], None: lambda: [row(9)]}[dim]()
        self.answer(200, {"columnHeaders": [{"name": x} for x in ([dim] if dim else []) + names], "rows": rows})


def google(known=date(2026, 12, 17), turn=date(2026, 12, 11), port=0):
    s = ThreadingHTTPServer(("127.0.0.1", port), Google); s.known, s.turn, s.asked, s.down = known, turn, [], {}
    threading.Thread(target=s.serve_forever, args=(.02,), daemon=True).start()
    return s


class Queue:
    """Hàng việc chạy khi test bảo chạy."""
    def __init__(self): self.todo = []
    def submit(self, work): self.todo.append(work)
    def run(self):
        while self.todo: self.todo.pop(0)()


class Clock(unittest.TestCase):
    def test_monday_eight_in_vietnam(self):
        for now, want in ((at(21, 7, 59), at(14, 8)), (at(21, 8), at(21, 8)), (at(27, 23, 59), at(21, 8)), (at(28, 8), at(28, 8))): self.assertEqual(tuan.monday(now), want)

    def test_days_youtube_has_not_counted_are_left_out(self):
        self.assertEqual((tuan.newest(at(21, 8)), tuan.newest(at(21, 16))), (date(2026, 12, 17), date(2026, 12, 18)))  # 8 giờ sáng thứ hai còn là chủ nhật ở California

    def test_vietnamese_numbers(self):
        self.assertEqual((tuan.num(1234567), tuan.num(3.25, 1), tuan.compare(350, 560, 20), tuan.compare(5, 3, 20), tuan.compare(1000, 1001, 20), tuan.compare(7, 7, 1)),
                         ("1.234.567", "3,2", ("giảm 38%", -1), ("", 0), ("gần bằng tuần trước", 0), ("bằng tuần trước", 0)))


class Weekly(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.data, self.queue, self.google, self.asked, self.bad, self.reply = Path(tmp.name), Queue(), google(), [], 0, None
        here = f"http://127.0.0.1:{self.google.server_port}/"; stats._kept.clear(); self.now = at(16, 9)
        for p in (patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", jobs={}, runner=self.queue), patch.multiple(youtube, TOKEN=here + "token", REVOKE=here + "token"), patch.multiple(stats, REPORT=here + "reports", DATA=here),
                  patch.object(writer, "ask", self.ask), patch.object(app.weekly, "now", lambda: self.now)):
            p.start(); self.addCleanup(p.stop)
        goal = patch.object(stats, "goal", lambda day: {"subs": 1000, "hours": 4000, "shorts": 10_000_000}); goal.start(); self.addCleanup(goal.stop)
        tell = patch.object(bao, "tell"); self.tell = tell.start()
        for undo in (tmp.cleanup, self.google.server_close, self.google.shutdown, tell.stop): self.addCleanup(undo)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}"); self.link("A"); self.boot(); app.weekly.tick()

    def ask(self, system, user, cfg, schema):
        self.asked.append(json.loads(user))
        if self.bad: self.bad -= 1; raise writer.WriterError("AI hỏng")
        return {"tips": self.reply or [{"ref": "xem", "text": "Lượt xem giảm 38%, tuần này làm thêm video cùng kiểu a1."}, {"ref": "roi1", "text": "Cắt ngắn đoạn trước 1:00 vì mất 30%."}]}

    def link(self, *who, scope=FULL):
        app.store(self.data / "youtube.json", {"client": {"id": "x", "secret": "y"}, "channels": [{"id": "UC" + w, "title": "Kênh " + w, "token": w, "scope": youtube.SCOPES if w == "C" else scope} for w in who]})

    def boot(self):
        """Tool vừa bật lại: chỉ còn file."""
        app.jobs.clear(); self.queue.todo.clear(); app.weekly.job = None; app.weekly.kept.clear()

    def go(self, when, rounds=6):
        for n in range(rounds): self.now = when + n * 1800; self.google.known = tuan.newest(self.now); app.weekly.tick(); self.queue.run()

    def state(self): return self.web.get("/api/bao-cao").json()
    def press(self, want=200): r = self.web.post("/api/bao-cao"); self.assertEqual(r.status_code, want, r.text); self.queue.run(); return self.state()
    def told(self): return [c.args for c in self.tell.call_args_list]

    # ---------- số liệu ----------
    def test_numbers_of_the_week(self):
        self.now = at(21, 9); [r] = self.press()["items"]; [c] = r["channels"]
        self.assertEqual((r["id"], r["from"], r["to"], r["was_from"], r["was_to"]), ("2026-12-17", "2026-12-11", "2026-12-17", "2026-12-04", "2026-12-10"))
        self.assertEqual([(s["name"], s["now"], s["before"], s["change"], s["good"]) for s in c["sums"]],
                         [("Lượt xem", "350", "560", "giảm 38%", -1), ("Giờ xem", "23", "37", "giảm 38%", -1), ("Người đăng ký mới", "35", "56", "giảm 38%", -1), ("Người bỏ đăng ký", "7", "14", "", 0), ("Doanh thu ước tính", "$3,50", "$5,60", "giảm 38%", -1)])
        self.assertEqual([(v["title"], v["now"], v["before"], v["change"], v["percent"], v["posted"]) for v in c["best"]], [("Truyện a1", "280", "140", "tăng 100%", "42%", "6/12/2026"), ("Truyện a2", "70", "420", "giảm 83%", "42%", "6/12/2026")])
        self.assertEqual([(v["title"], v["change"]) for v in c["falling"]], [("Truyện a2", "giảm 83%")])
        self.assertEqual((c["leave"]["title"], [(d["at"], d["lost"]) for d in c["leave"]["drops"]]), ("Truyện a1", [("0:54", "30%"), ("4:54", "15%")]))
        self.assertEqual((c["paid"], c["few"], c["line"]), (True, False, ""))

    def test_a_late_google_moves_the_week_back(self):
        """Google mới tính tới 15/12: lấy đủ bảy ngày tới hôm đó, không so 5 ngày với 7 ngày."""
        self.google.known, self.google.turn = date(2026, 12, 15), date(2026, 12, 9); self.now = at(21, 9); [r] = self.press()["items"]
        self.assertEqual((r["from"], r["to"], r["channels"][0]["sums"][0]["now"]), ("2026-12-09", "2026-12-15", "350"))

    def test_too_few_views_says_so_and_ai_stays_out(self):
        self.link("B"); self.now = at(21, 9); [c] = self.press()["items"][0]["channels"]
        self.assertTrue(c["few"]); self.assertIn("quá nhỏ để kết luận", c["note"]); self.assertEqual((self.asked, c["tips"], c["falling"], {s["change"] for s in c["sums"]}, c["leave"]), ([], [], [], {""}, None))
        self.assertEqual([(g["name"], g["left"]) for g in c["goal"]], [("Người đăng ký", "588"), ("Giờ xem video dài, 12 tháng", "3.600"), ("Lượt xem Shorts, 90 ngày", "9.999.300")])

    def test_each_broken_channel_gets_one_line(self):
        self.link("A", "N", "C", "het"); self.now = at(21, 9); got = {c["id"]: c for c in self.press()["items"][0]["channels"]}
        for cid, words, fix in (("UCN", "Đăng video", ""), ("UCC", "Nối lại kênh", "noi"), ("UChet", "nối lại kênh", "noi")): self.assertIn(words, got[cid]["line"]); self.assertEqual((got[cid]["fix"], got[cid]["sums"]), (fix, []))
        self.assertEqual(got["UCA"]["line"], ""); self.assertEqual(len(self.asked), 1)
        with patch.object(stats, "_get", side_effect=stats.ApiOff): stats._kept.clear(); self.press(); c = self.state()["items"][0]["channels"][0]; self.assertEqual(c["fix"], "api"); self.assertIn("Analytics API", c["line"])

    # ---------- AI ----------
    def test_ai_sees_only_the_facts_and_each_tip_names_one(self):
        app.store(self.data / "binh-luan.json", {"UCA": {"at": at(20, 9), "people": 40, "few": False, "khen": [], "che": [{"name": "Nhạc nền to", "people": 9}], "mong": []}})
        self.now = at(21, 9); [c] = self.press()["items"][0]["channels"]
        self.assertEqual([(t["text"][:8], t["basis"]) for t in c["tips"]], [("Lượt xem", "Lượt xem: 350, tuần trước 560 (giảm 38%)"), ("Cắt ngắn", 'Video "Truyện a1", tính từ ngày đăng: mất 30% người xem ở 0:54')])
        facts = self.asked[0]["so_lieu"]; self.assertIn("9 người chê: Nhạc nền to", facts["che1"]); self.assertIn("20/12/2026", facts["che1"])
        self.assertFalse(set(self.asked[0]) - {"so_lieu"})

    def test_invented_numbers_and_unknown_facts_are_thrown_away(self):
        good = [{"ref": "xem", "text": "Lượt xem giảm 38%, làm 2 video ngắn."}, {"ref": "roi1", "text": "Sửa đoạn mất 30%."}]
        self.reply = [{"ref": "xem", "text": "Sẽ tăng 75% nếu đăng mỗi ngày."}, {"ref": "bia", "text": "Đổi ảnh bìa."}, {"ref": "xem", "text": ""}, *good, *({"ref": ref, "text": "Việc " + ref} for ref in ("xem", "roi2", "giam1", "nhieu1"))]
        self.now = at(21, 9); tips = self.press()["items"][0]["channels"][0]["tips"]; self.assertEqual([t["text"] for t in tips], [good[0]["text"], good[1]["text"], "Việc roi2", "Việc giam1"])  # mỗi việc một dòng số liệu, nhiều nhất bốn việc

    def test_naming_the_first_seconds_is_not_an_invented_number(self):
        self.reply = [{"ref": "roi1", "text": "Mất 30% người xem ở 0:54, viết lại 45 giây đầu cho video sau."}, {"ref": "xem", "text": "Lượt xem giảm 38%, đăng thêm 1 video."}, {"ref": "gio", "text": "Người xem ở lại 45 giây."}]
        self.now = at(21, 9); self.assertEqual(len(self.press()["items"][0]["channels"][0]["tips"]), 2)

    # ---------- đồng hồ ----------
    def test_monday_makes_one_report_and_one_message(self):
        self.link("A", "B", "C"); self.go(at(21, 7), 1); self.assertEqual(self.state()["items"], []); self.assertEqual(self.state()["next"], at(21, 8))
        self.go(at(21, 8)); self.boot(); self.go(at(21, 12)); self.go(at(27, 20))
        [r] = self.state()["items"]; [(kind, text, link)] = self.told()
        self.assertEqual((kind, link, self.state()["next"]), ("tuan", "thong-ke/" + r["id"], at(28, 8)))
        self.assertEqual(text.split("\n")[:3], ["11/12 - 17/12/2026, so với 7 ngày trước đó.", "Kênh A: 350 lượt xem (giảm 38%), 23 giờ xem (giảm 38%), thêm 35 và mất 7 người đăng ký, $3,50 (giảm 38%).", "Kênh B: 21 lượt xem, số quá nhỏ để kết luận."])
        self.assertIn("Kênh C: ", text); self.assertLess(len(text), 1400)
        self.go(at(28, 8)); self.assertEqual((len(self.state()["items"]), len(self.told())), (2, 2))

    def test_no_report_for_a_monday_before_the_tool_had_this(self):
        (self.data / "bao-cao.json").unlink(); self.assertEqual(self.state()["next"], at(21, 8)); self.go(at(16, 9)); self.assertEqual(self.state()["items"], [])

    def test_missed_mondays_are_made_up_once(self):
        self.go(at(30, 15)); self.go(at(31, 9)); self.assertEqual([r["id"] for r in self.state()["items"]], ["2026-12-24"]); self.assertEqual(len(self.told()), 1)

    def test_two_retries_then_a_report_without_ai(self):
        self.bad = 1; self.go(at(21, 8), 1); self.assertEqual(self.state()["items"], [])
        self.now = at(21, 8, 1); app.weekly.tick(); self.assertEqual(self.queue.todo, [])  # nghỉ rồi mới thử lại
        self.bad = 99; self.go(at(21, 9)); [c] = self.state()["items"][0]["channels"]
        self.assertEqual((c["sums"][0]["now"], c["tips"], len(self.told())), ("350", [], 1)); self.assertIn("AI chưa viết được", c["note"])

    def test_google_down_gives_up_after_three_tries_and_says_so_once(self):
        self.google.down["A"] = 9999; self.go(at(21, 8), 12); left = self.google.down["A"]; self.boot(); self.go(at(22, 8))
        self.assertEqual((self.google.down["A"], [t[0] for t in self.told()], self.state()["items"]), (left, ["loi"], [])); self.assertIn("503", self.state()["failed"])
        self.google.down["A"] = 0; self.assertEqual((len(self.press()["items"]), self.state()["failed"]), (1, "")); self.go(at(22, 12)); self.assertEqual(len(self.told()), 1)

    def test_a_short_outage_is_retried(self):
        self.link("A", "B"); self.google.down["B"] = 1; self.go(at(21, 8)); self.assertEqual(([c["line"] for c in self.state()["items"][0]["channels"]], len(self.told())), (["", ""], 1))

    def test_crashing_every_time_gives_up(self):
        for n in range(9): self.now = at(21, 8) + n; app.weekly.tick(); self.boot()
        self.assertEqual([t[0] for t in self.told()], ["loi"]); self.assertIn("tắt giữa chừng", self.state()["failed"])

    def test_manual_jobs_go_first(self):
        order = []; tay = lambda: app.start("tay", "x", "", lambda job: order.append(len(self.state()["items"]))); self.now = at(21, 8)
        tay(); app.weekly.tick(); self.assertEqual(len(self.queue.todo), 1); self.queue.run()
        for _ in range(5): app.weekly.tick(); tay(); self.queue.run()
        self.assertEqual((order, self.told()), ([0] * 6, [])); self.go(self.now); self.assertEqual((len(self.state()["items"]), [t[0] for t in self.told()]), (1, ["tuan"]))

    # ---------- trang ----------
    def test_the_button(self):
        self.now = at(21, 9); self.press(); self.press(); self.assertEqual((len(self.state()["items"]), self.told(), len(self.asked)), (1, [], 1))  # cùng tuần, cùng số thì không hỏi AI lại
        self.web.post("/api/bao-cao"); self.web.post("/api/bao-cao"); self.assertEqual(len(self.queue.todo), 1); self.assertEqual(self.state()["job"]["state"], "running"); self.queue.run()
        self.link(); self.press(422)

    def test_twelve_are_kept_newest_first(self):
        with patch.object(tuan, "newest", side_effect=[date(2026, 9, 3) + timedelta(7 * n) for n in range(14)]):
            for _ in range(14): self.google.known = date(2027, 1, 1); self.press()
        ids = [r["id"] for r in self.state()["items"]]; self.assertEqual((len(ids), ids[0], ids[-1]), (12, "2026-12-03", "2026-09-17"))

    def test_an_outage_does_not_wipe_a_good_report(self):
        self.link("A", "B"); self.now = at(21, 9); self.press(); stats._kept.clear(); self.google.down["B"] = 99; got = self.press(); self.assertEqual([len(c["sums"]) for c in got["items"][0]["channels"]], [5, 4])

    def test_disconnecting_deletes_the_reports(self):
        self.link("A", "B"); self.now = at(21, 9); self.press(); self.web.post("/api/bao-cao")
        self.assertEqual(self.web.delete("/api/youtube/UCA").status_code, 200); self.assertNotIn("UCA", (self.data / "bao-cao.json").read_text())
        self.queue.run(); self.assertEqual([c["id"] for c in self.state()["items"][0]["channels"]], ["UCB"])
        self.web.put("/api/youtube", json={"id": "khac.apps.googleusercontent.com", "secret": "bimat"}); self.assertEqual(self.state()["items"], [])

    def test_telegram_has_its_own_switch_and_old_settings_keep_it_on(self):
        app.store(self.data / "telegram.json", {"token": "x", "id": 1, "bot": "b", "chat": {"id": 1, "name": "n"}, "off": ["loi"], "recent": {}, "reminded": {}}); off = lambda: {k for k, on in self.web.get("/api/telegram").json()["kinds"].items() if not on}
        self.assertEqual(off(), {"loi"}); self.web.put("/api/telegram/kinds", json={"tuan": False}); self.assertEqual(off(), {"loi", "tuan"})


if __name__ == "__main__":
    unittest.main()
