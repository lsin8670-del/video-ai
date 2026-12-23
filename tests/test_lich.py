"""Lịch làm video: đồng hồ, hàng việc, AI, dựng hình và YouTube đều là đồ giả. Đụng tới YouTube là hỏng test."""
import json, sys, tempfile, unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, bao, bia, goiy, lich, render, writer, youtube

SCRIPT = {"title": "Ma Da", "scenes": [{"kind": "tieu_de", "heading": "Mở", "lines": ["Câu một", "Câu hai"]}]}
PLOT = "Cốt truyện đủ dài để dựng thành phim."
at = lambda day, hour, minute=0: datetime(2026, 12, day, hour, minute, tzinfo=lich.VN).timestamp()  # 21/12/2026 là thứ hai


class Queue:
    """Hàng việc chạy khi test bảo chạy."""
    def __init__(self): self.todo = []
    def submit(self, work): self.todo.append(work)
    def run(self):
        while self.todo: self.todo.pop(0)()


class Clock(unittest.TestCase):
    PLAN = {**lich.EMPTY, "on": True, "days": [0, 6], "time": "19:00", "since": at(20, 20)}

    def test_next_slot_crosses_the_week(self):
        for now, last, want in ((at(21, 18, 59), "", at(21, 19)), (at(21, 19), "2026-12-21", at(27, 19)), (at(27, 19), "2026-12-27", at(28, 19)), (at(21, 8), "2026-12-21", at(27, 19))):
            self.assertEqual(lich.next_slot({**self.PLAN, "last": last}, now), want)
        self.assertEqual(lich.next_slot({**self.PLAN, "on": False}, at(21, 8)), 0)

    def test_only_the_latest_missed_slot_is_due(self):
        due = lambda now, **more: lich.due_slot({**self.PLAN, **more}, now)
        self.assertEqual((due(at(21, 18, 59)), due(at(21, 19)), due(at(30, 5))), (0, at(21, 19), at(28, 19)))
        self.assertEqual((due(at(30, 5), last="2026-12-28"), due(at(21, 19), since=at(21, 19, 1))), (0, 0))


class Lich(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data, self.queue, self.bad, self.built = Path(tmp.name), Queue(), {}, []
        touched = AssertionError("Lịch đã đụng tới YouTube")
        for p in (patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", jobs={}, runner=self.queue), patch.object(writer, "ask", self.ask), patch.object(writer, "write", self.write), patch.object(render, "build", self.build),
                  patch.object(bia, "think", self.think), patch.object(bia, "draw", lambda p, covers, home: [(home / f"bia-{n}.jpg").write_bytes(b"x") for n in (1, 2, 3)]), patch.object(youtube, "_send", side_effect=touched)):
            p.start(); self.addCleanup(p.stop)
        for name, mock in (("upload", patch.object(youtube, "upload", side_effect=touched)), ("tell", patch.object(bao, "tell"))):
            setattr(self, name, mock.start()); self.addCleanup(mock.stop)
        self.link("UC1", "UC2")
        self.boot(); self.now = at(21, 8)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")
        clock = patch.object(app.planner, "now", lambda: self.now); clock.start(); self.addCleanup(clock.stop)
        app.change_ideas("UC1", lambda items: items.extend({"id": i, "title": t, "hook": "", "plot": PLOT, "made": "", "dropped": d, "at": 0} for i, t, d in (("bo", "Bỏ", True), ("cu", "Cũ", False), ("moi", "Mới", False))))

    def link(self, *ids):
        plan = {"topic": "Truyện ma", "lang": "vi", "voice": app.voice.DEFAULT, "style": "so_do", "length": "vua"}
        app.store(self.data / "youtube.json", {"client": {"id": "x", "secret": "y"}, "channels": [{"id": c, "title": "Kênh " + c, "token": "r", "scope": ""} for c in ids], "plans": {c: plan for c in ("UC1", "UC2")}})

    def boot(self):
        """Tool vừa bật lại: mọi việc đang dở mất hết, chỉ còn file."""
        app.jobs.clear(); self.queue.todo.clear(); app.planner.mine.clear()

    def broken(self, step):
        if self.bad.get(step): self.bad[step] -= 1; raise writer.WriterError("Hỏng " + step)

    def ask(self, system, user, cfg, schema):
        if schema is goiy.IDEAS: self.broken("y_tuong"); return {"ideas": [{"title": "AI nghĩ", "hook": "", "plot": PLOT}]}
        self.broken("cham"); return {"score": 6, "verdict": "Ổn", "lines": [{"scene": 1, "line": 1, "why": "nhạt", "text": "Câu mới"}], "slow": []}

    def write(self, content, *a): self.broken("viet"); self.story = content; return json.loads(json.dumps(SCRIPT))
    def think(self, p, cfg): self.broken("bia"); return [{"text": x} for x in "abc"]

    def build(self, p, home, formats, progress):
        progress(.1, "Đang vẽ hình"); self.broken("phim"); self.built.append(p["scenes"][0]["lines"][0])
        for f in formats: (home / f"{f}.mp4").write_bytes(b"phim")
        return 30

    def plan(self, cid="UC1", want=200, **body):
        r = self.web.put("/api/lich/" + cid, json={"on": True, "days": [0, 1, 2, 3, 4, 5, 6], "time": "19:00", **body}); self.assertEqual(r.status_code, want, r.text); return r.json()

    def state(self): return self.web.get("/api/lich").json()
    def channel(self, cid="UC1"): return next(c for c in self.state()["kenh"] if c["id"] == cid)

    def go(self, when, rounds=12):
        """Đồng hồ tới lúc when, rồi cho tool chạy; mỗi vòng cách nhau 10 phút để qua thời gian nghỉ giữa các lần thử."""
        for n in range(rounds): self.now = when + n * 600; app.planner.tick(); self.queue.run()

    def test_off_until_switched_on(self):
        self.go(at(21, 19)); self.assertFalse(self.channel()["on"]); self.assertEqual(self.state()["cho"], [])
        self.now = at(21, 8); self.plan(days=[], want=422); self.plan(time="25:00", want=422); self.plan(days=[7], want=422); self.plan(cid="UC9", want=404)
        self.assertFalse(self.state()["hieu"])
        got = self.plan(days=[2, 2, 0]); self.assertEqual((got["hieu"], self.channel()["days"], self.channel()["next"]), (True, [0, 2], at(21, 19)))

    def test_a_slot_makes_one_video_and_stops_at_the_user(self):
        self.plan(); self.go(at(21, 18), 3); self.assertEqual(app.every_project(), [])
        self.go(at(21, 19)); self.go(at(21, 21))
        [x] = self.state()["cho"]; p = app.load(x["pid"])
        self.assertIn("Cũ", self.story)
        self.assertEqual((x["review"]["score"], x["review"]["used"], len(x["covers"]), x["title"], x["format"]), (6, 1, 3, "Ma Da", "ngang"))
        self.assertEqual((p["scenes"][0]["lines"], self.built, p["posts"]), (["Câu mới", "Câu hai"], ["Câu mới"], []))
        self.assertEqual([c.args[0] for c in self.tell.call_args_list], ["duyet"]); self.assertIn("Ma Da", self.tell.call_args.args[1])
        self.upload.assert_not_called()

    def test_an_empty_store_asks_ai_for_more(self):
        self.plan("UC2"); self.go(at(21, 19)); self.assertIn("AI nghĩ", self.story); self.assertEqual(len(self.state()["cho"]), 1)

    def test_two_waiting_videos_pause_the_plan(self):
        app.change_ideas("UC1", lambda items: items.extend({**items[-1], "id": f"them{n}", "title": f"Thêm {n}"} for n in range(3)))
        self.plan()
        for day in (21, 22, 23, 24): self.go(at(day, 19))
        self.assertEqual((len(self.state()["cho"]), self.channel()["full"]), (2, True))
        pid = self.state()["cho"][0]["pid"]
        self.assertEqual(self.web.delete(f"/api/lich/UC1/video/{pid}").status_code, 200)
        self.assertTrue((self.data / pid).exists())
        self.go(at(25, 8)); self.assertEqual((len(self.state()["cho"]), self.channel()["full"]), (1, False))  # lượt đã qua lúc tạm dừng thì không làm bù
        self.go(at(25, 19)); pid = self.state()["cho"][0]["pid"]
        self.web.delete(f"/api/lich/UC1/video/{pid}?xoa=true"); self.assertFalse((self.data / pid).exists()); self.assertEqual(len(self.state()["cho"]), 1)

    def test_missed_slots_run_once(self):
        self.plan(); self.go(at(24, 9)); self.go(at(24, 12)); self.assertEqual(len(app.every_project()), 1)
        self.go(at(24, 19)); self.assertEqual(len(app.every_project()), 2)

    def test_moving_the_hour_does_not_give_a_second_video_that_day(self):
        self.plan(); self.go(at(21, 19)); self.plan(time="23:00"); self.assertEqual(self.channel()["next"], at(22, 23)); self.go(at(21, 23)); self.assertEqual(len(app.every_project()), 1)

    def test_a_restart_in_every_step_goes_on_with_the_same_video(self):
        self.plan()
        for n in range(12): self.now = at(21, 19) + n; app.planner.tick(); self.boot(); app.planner.tick(); self.queue.run()
        self.assertEqual((len(app.every_project()), len(self.state()["cho"]), self.built), (1, 1, ["Câu mới"]))
        self.assertEqual([c.args[0] for c in self.tell.call_args_list], ["duyet"])

    def test_crashing_every_time_gives_up(self):
        self.plan()
        for n in range(9): self.now = at(21, 19) + n; app.planner.tick(); self.boot()
        [x] = self.channel()["failed"]; self.assertIn("tắt giữa chừng", x["text"]); self.assertIsNone(self.channel()["run"])

    def test_two_retries_then_the_reason(self):
        self.plan(); self.bad["phim"] = 2; self.go(at(21, 19)); self.assertEqual(len(self.state()["cho"]), 1); self.tell.reset_mock()
        self.bad["phim"] = 3; self.go(at(22, 19))
        [x] = self.channel()["failed"]; self.assertIn("Hỏng phim", x["text"]); self.assertTrue((self.data / x["pid"]).exists())
        self.assertEqual((self.bad["phim"], [c.args[0] for c in self.tell.call_args_list], len(self.state()["cho"])), (0, ["loi"], 1))
        self.web.delete(f"/api/lich/UC1/loi/{x['date']}"); self.assertEqual(self.channel()["failed"], [])

    def test_an_idea_that_could_not_be_written_is_used_next_time(self):
        self.plan(); self.bad["viet"] = 3; self.go(at(21, 19)); self.assertEqual((app.every_project(), self.channel()["failed"][0]["pid"]), ([], ""))
        self.go(at(22, 19)); self.assertIn("Cũ", self.story)

    def test_no_score_or_cover_still_leaves_a_video_to_approve(self):
        self.plan(); self.bad.update(cham=3, bia=9); self.go(at(21, 19), 20)
        [x] = self.state()["cho"]; self.assertIsNone(x["review"]); self.assertEqual(len(x["notes"]), 2); self.assertIn("Hỏng cham", x["notes"][0])

    def test_a_manual_job_goes_first(self):
        self.plan(); order = []; self.now = at(21, 19)
        app.start("tay", "x", "", lambda job: order.append("tay")); app.planner.tick(); self.assertEqual(len(self.queue.todo), 1); self.queue.run()
        while app.planner.file()["kenh"]["UC1"]["run"]["step"] != "phim": self.queue.run(); app.planner.tick()
        app.start("tay", "x", "", lambda job: order.append("tay")); self.queue.run()
        self.assertEqual((self.built, order), ([], ["tay", "tay"]))
        self.go(self.now); self.assertEqual((len(self.built), len(self.state()["cho"]), self.channel()["failed"]), (1, 1, []))
        self.assertEqual([c.args[0] for c in self.tell.call_args_list], ["duyet"])  # nhường máy không phải là lỗi

    def test_a_disconnected_channel_stops(self):
        self.plan(); self.now = at(21, 19); app.planner.tick(); self.link("UC2"); app.planner.tick(); self.link("UC1", "UC2")
        self.assertEqual((self.channel()["on"], self.channel()["run"]), (False, None)); self.assertIn("ngắt", self.channel()["why"])
        self.go(at(22, 19)); self.assertEqual(self.state()["cho"], [])

    def test_an_unreadable_file_does_not_stop_the_clock(self):
        self.plan(); good = (self.data / "youtube.json").read_text(); (self.data / "youtube.json").write_text("{"); self.now = at(21, 19)
        with self.assertLogs(level="ERROR"): app.planner.tick()
        (self.data / "youtube.json").write_text(good); self.go(at(21, 19)); self.assertEqual(len(self.state()["cho"]), 1)

    def test_a_video_deleted_halfway_ends_the_slot(self):
        self.plan(); self.now = at(21, 19); app.planner.tick(); self.queue.run(); self.web.delete("/api/projects/" + app.every_project()[0]["id"])
        self.go(self.now); self.assertEqual((self.state()["cho"], self.channel()["run"], self.channel()["failed"], app.every_project()), ([], None, [], []))

    def test_only_the_users_click_posts(self):
        self.plan(); self.go(at(21, 19)); pid = self.state()["cho"][0]["pid"]; self.upload.side_effect = None; self.upload.return_value = "vid1"
        with patch.object(app, "dress"): self.web.post(f"/api/projects/{pid}/youtube", json={"format": "ngang", "channel": "UC1", "privacy": "public", "at": 0}); self.assertEqual(self.state()["cho"][0]["job"]["state"], "running"); self.queue.run()
        self.assertEqual((self.upload.call_count, self.state()["cho"]), (1, []))


if __name__ == "__main__":
    unittest.main()
