"""Hiểu yêu cầu cắt và cắt video thật bằng ffmpeg."""
import json, subprocess, sys, tempfile, time, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, render, shorts, tucat


class RequestTest(unittest.TestCase):
    def test_times(self):
        for text, want in {
            "2:10 - 2:55": [(130, 175, "")], "từ 2:10 đến 2:55": [(130, 175, "")], "cắt đoạn 0:05-0:09.5: Mở đầu": [(5, 9.5, "Mở đầu")], "1:02:03 – 1:02:30": [(3723, 3750, "")],
            "1. 0:01 - 0:05 Một\n2. 0:07 - 0:09 Hai": [(1, 5, "Một"), (7, 9, "Hai")], "0:01-0:05, 0:07-0:09": [(1, 5, ""), (7, 9, "")], "0:01 -> 0:05; 0:07 -> 0:09": [(1, 5, ""), (7, 9, "")],
        }.items():
            self.assertEqual([(c["start"], c["end"], c["title"]) for c in shorts.ranges(text)], want, text)

    def test_words_go_to_ai(self):
        for text in ("cắt đoạn Linh ngất xỉu", "2:10 - 2:55\nvà đoạn cuối", "2:10 - 2:55 và đoạn Linh ngất", "phút 2 đến phút 3", "chọn 3 đoạn hay nhất", " \n"):
            self.assertIsNone(shorts.ranges(text), text)

    def test_wrong_times_are_explained(self):
        clip = lambda a, b: [{"start": a, "end": b, "title": ""}]
        for clips in (clip(100, 120), clip(20, 10), clip(5, 5.5), clip(0, 5) * 11):
            with self.assertRaises(shorts.ShortsError):
                shorts.check(clips, 60)
        with self.assertRaises(shorts.ShortsError):
            shorts.check(clip(0, 700), 900)
        self.assertEqual(shorts.check(clip(50, 90), 60)[0]["end"], 60)

    def test_links(self):
        for url in ("https://youtu.be/Wxp1169NU7I?si=a", "https://www.youtube.com/watch?v=Wxp1169NU7I&t=3", "https://www.youtube.com/watch?app=x&v=Wxp1169NU7I", "https://youtube.com/shorts/Wxp1169NU7I"):
            self.assertEqual(shorts.video_id(url), "Wxp1169NU7I", url)
        self.assertIsNone(shorts.video_id("https://vimeo.com/123"))
        for url in ("http://127.0.0.1:8770/", "http://169.254.169.254/latest", "http://localhost/", "file:///etc/passwd", "--exec=ls", "ftp://a.vn/x", ""):
            self.assertFalse(shorts.public(url), url)

    def test_downloaded_captions(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "nguon.vi-orig.json3").write_text(json.dumps({"events": [{"tStartMs": 0, "dDurationMs": 5000, "segs": [{"utf8": "xin"}, {"utf8": " chào"}]}, {"tStartMs": 2000, "aAppend": 1, "segs": [{"utf8": "\n"}]}, {"tStartMs": 2500, "dDurationMs": 2000, "segs": [{"utf8": "các bạn"}]}]}))
            self.assertEqual(shorts.captions(Path(d)), [[0, 2.5, "xin chào"], [2.5, 4.5, "các bạn"]])


class CutTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data = Path(tmp.name)
        for k, v in {"DATA": self.data, "CUTS": self.data / "cat"}.items():
            p = patch.object(app, k, v); p.start(); self.addCleanup(p.stop)
        self.web = TestClient(app.app, base_url="http://127.0.0.1:8765")

    def fetch(self, url, folder, progress):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:r=25:d=12", "-f", "lavfi", "-i", "sine=d=12", "-pix_fmt", "yuv420p", "-shortest", str(folder / "nguon.mp4")], check=True)
        return "Video <gốc>"

    def wait(self, cid):
        for _ in range(300):
            c = self.web.get("/api/cuts/" + cid).json()
            if c["job"]["state"] != "running":
                return c
            time.sleep(0.1)
        self.fail("quá lâu")

    def make(self, **body):
        with patch.object(shorts, "fetch", self.fetch):
            return self.wait(self.web.post("/api/cuts", json={"url": "https://a.vn/v", **body}).json()["id"])

    def test_cut_more_rename_remove(self):
        c = self.make(request="0:01 - 0:04\n0:05 - 0:07 Đoạn hai")
        self.assertEqual((c["job"]["state"], [(x["title"], x["end"] - x["start"]) for x in c["clips"]]), ("done", [("Video <gốc> (phần 1)", 3), ("Đoạn hai", 2)]))
        length, width, height = shorts.probe(self.data / "cat" / c["id"] / f"{c['clips'][0]['id']}.mp4")
        self.assertEqual((width, height, round(length)), (1080, 1920, 3))
        url, clip = "/api/cuts/" + c["id"], c["clips"][0]["id"]
        self.assertEqual(self.web.put(f"{url}/clips/{clip}", json={"title": "Mới"}).json()["clips"][0]["title"], "Mới")
        self.assertEqual((self.web.get(f"{url}/files/{clip}.mp4").status_code, self.web.get(f"{url}/files/nguon.mp4").status_code, self.web.get(f"{url}/files/cat.json").status_code), (200, 200, 404))
        self.web.post(url + "/clips", json={"request": "0:08 - 0:10", "frame": "day"}); self.assertEqual(len(self.wait(c["id"])["clips"]), 3)
        self.assertEqual(len(self.web.delete(f"{url}/clips/{clip}").json()["clips"]), 2)
        self.assertEqual((self.web.get("/api/cuts").json()[0]["clips"], self.web.get("/api/projects").json()), (2, []))
        self.web.delete(url); self.assertEqual((self.web.get("/api/cuts").json(), self.web.get(url).status_code), ([], 404))

    def test_done_is_never_shown_without_the_clips(self):
        c = self.make(request="0:01 - 0:02"); cid, load = c["id"], app.load_cut
        app.jobs[cid] = {"state": "running"}
        def finish_while_reading(x):
            got = load(x); app.jobs[cid] = {"state": "done"}
            return got
        with patch.object(app, "load_cut", finish_while_reading):
            self.assertEqual(app.view_cut(cid)["job"]["state"], "running")

    def test_described_part(self):
        lines = [[0, 3, "mở đầu"], [3.2, 6.4, "Linh ngất xỉu"]]
        with patch.object(shorts, "transcript", lambda *a: lines), patch.object(shorts.writer, "ask", return_value={"clips": [{"start": 3.2, "end": 6.4, "title": "Linh ngất"}]}) as ask:
            c = self.make(request="cắt đoạn Linh ngất")
        self.assertIn("3.2-6.4: Linh ngất xỉu", ask.call_args[0][1])
        self.assertEqual([(x["start"], x["end"], x["title"]) for x in c["clips"]], [(3.2, 6.4, "Linh ngất")])

    def test_mistakes_are_told(self):
        c = self.make(request="0:30 - 0:40"); self.assertEqual((c["job"]["state"], c["clips"]), ("failed", [])); self.assertIn("chỉ dài 0:12", c["job"]["message"])
        with patch.object(shorts, "transcript", lambda *a: []):
            self.assertIn("mốc thời gian", self.make(request="đoạn vui")["job"]["message"])
        self.assertEqual(self.web.post("/api/cuts", json={"request": "0:01 - 0:02"}).status_code, 422)
        c = self.web.post("/api/cuts", json={"url": "http://127.0.0.1:8765/", "request": "0:01 - 0:02"}).json(); self.assertIn("Không mở được", self.wait(c["id"])["job"]["message"])


def story(cid="a" * 12, words="Câu", seconds=4):
    """Truyện 60 câu, 20 cảnh, mỗi câu 4 giây kể cả khoảng nghỉ, kèm phụ đề đúng như lúc xuất video."""
    scenes = [{"place": "nha", "light": "dem", "weather": "mua", "heading": "", "items": [], "source": "", "beats": [], "lines": [f"{words} {i * 3 + n}." for n in (1, 2, 3)]} for i in range(20)]
    timings = [{"starts": [.5 + seconds * n for n in range(3)], "ends": [.5 + seconds * n + seconds - .32 for n in range(3)], "frames": round((seconds * 3 + 1.25) * 30)} for _ in scenes]
    return {"id": cid, "created": 1, "content": "Truyện.", "lang": "vi", "length": "p10", "theme": "vang", "style": "nguoi_que", "title": "Ma Da", "description": "", "tags": ["ma"], "say": [], "cast": [], "scenes": scenes}, render.srt({"scenes": scenes}, timings), sum(t["frames"] for t in timings) / 30


def picks(*spans):
    return {"clips": [{"first": a, "last": b, "title": f"Đoạn {a}", "why": f"Vì câu {a}"} for a, b in spans]}


class PickTest(unittest.TestCase):
    def pick(self, *answers):
        p, srt, _ = story(); self.said = shorts.cues(srt)
        with patch.object(tucat.writer, "ask", side_effect=answers) as self.ask:
            return tucat.pick(p, self.said, {})

    def test_bounds_follow_the_sentences(self):
        got = self.pick(picks((4, 11), (20, 27), (34, 42)))
        self.assertEqual([(x["title"], x["why"], x["said"][0], x["said"][-1]) for x in got], [("Đoạn 4", "Vì câu 4", "Câu 4.", "Câu 11."), ("Đoạn 20", "Vì câu 20", "Câu 20.", "Câu 27."), ("Đoạn 34", "Vì câu 34", "Câu 34.", "Câu 42.")])
        for x, (a, b) in zip(got, ((4, 11), (20, 27), (34, 42))):
            self.assertTrue(self.said[a - 2][1] - .2 < x["start"] < self.said[a - 1][0], x)  # sau tiếng câu trước, trước tiếng câu đầu
            self.assertLess(self.said[a - 1][0] - x["start"], .05)  # sớm hơn thì khung đầu còn phụ đề của câu trước
            self.assertTrue(self.said[b - 1][1] <= x["end"] < self.said[b][0], x)
        self.assertEqual(self.ask.call_count, 1); self.assertIn("4 | ", self.ask.call_args[0][1])

    def test_wrong_choices_are_asked_again_once(self):
        bad = picks((4, 11), (9, 16), (20, 22), (30, 50), (53, 60), (0, 7), (70, 80), (9, 2))  # đúng, chồng, ngắn, dài, lộ kết, ngoài kịch bản, ngược
        got = self.pick(bad, picks((20, 27), (5, 12), (34, 42)))
        self.assertEqual([x["title"] for x in got], ["Đoạn 4", "Đoạn 20", "Đoạn 34"])
        told = self.ask.call_args[0][1]
        for word in ("chồng", "chỉ dài", "dài tới", "kết", "không có trong"): self.assertIn(word, told)

    def test_never_more_than_five_in_order_of_time(self):
        got = self.pick(picks((50, 55), (1, 6), (8, 13), (15, 20), (22, 27), (29, 34)))
        self.assertEqual([x["title"] for x in got], ["Đoạn 1", "Đoạn 8", "Đoạn 15", "Đoạn 22", "Đoạn 50"])

    def test_nothing_usable_is_told(self):
        for junk in ({"clips": []}, {"clips": "x"}, {"clips": [None, {"first": "a"}]}, {}):
            with self.assertRaises(shorts.ShortsError): self.pick(junk, junk)


class AutoTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data = Path(tmp.name)
        self.ai = patch.object(tucat.writer, "ask", return_value=picks((4, 11), (20, 27), (34, 42))).start()
        self.redraw = patch.object(shorts, "redraw", side_effect=self.drawn).start()
        patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", jobs={}).start(); self.addCleanup(patch.stopall)
        self.web = TestClient(app.app, base_url="http://127.0.0.1:8765"); self.pid = "a" * 12; self.film()

    def drawn(self, project, home, clip, out, work, progress):
        progress(.5, ""); out.write_bytes(b"doc " + clip["title"].encode()); return True

    def film(self, **more):
        """Một lần làm video xong, chưa có gì phía sau."""
        p, srt, length = story(**more); home = self.data / p["id"]; home.mkdir(exist_ok=True)
        p = app.writer.clean(p, "nguoi_que") | {k: p[k] for k in ("id", "created", "content", "lang", "length", "theme", "style")} | {"posts": self.posts() if home.joinpath("project.json").exists() else []}
        app.store(home / "project.json", {**p, "videos": {}}); p = app.load(p["id"])
        app.change_project(p["id"], lambda now: now["videos"].update(ngang={"seconds": length, "made": time.time(), "digest": app.digest(p)}))
        (home / "ngang.mp4").write_bytes(b"phim"); (home / "phu-de.srt").write_text(srt)

    def posts(self): return app.load(self.pid)["posts"]

    def state(self):
        app.runner.submit(int).result(); return self.web.get(f"/api/projects/{self.pid}").json()["shorts"]

    def run_auto(self):
        r = self.web.post(f"/api/projects/{self.pid}/shorts"); self.assertEqual(r.status_code, 200, r.text); return self.state()

    def cut(self): return self.web.get("/api/cuts/" + self.state()["cut"]).json()

    def test_clips_join_the_usual_list(self):
        self.assertEqual({k: self.state()[k] for k in ("can", "on", "cut", "clips")}, {"can": True, "on": False, "cut": "", "clips": 0})
        got = self.run_auto(); self.assertEqual((got["job"]["state"], got["clips"], got["old"], got["left"]), ("done", 3, 0, 0))
        c = self.cut(); url = "/api/cuts/" + c["id"]
        self.assertEqual([(x["title"], x["why"], x["posts"]) for x in c["clips"]], [("Đoạn 4", "Vì câu 4", []), ("Đoạn 20", "Vì câu 20", []), ("Đoạn 34", "Vì câu 34", [])])
        self.assertEqual([(x["id"], x["clips"]) for x in self.web.get("/api/cuts").json()], [(c["id"], 3)])
        one = c["clips"][0]["id"]
        self.assertEqual(self.web.get(f"{url}/files/{one}.mp4").content, "doc Đoạn 4".encode())
        self.assertEqual(self.web.put(f"{url}/clips/{one}", json={"title": "Mới"}).json()["clips"][0]["title"], "Mới")
        self.assertEqual(len(self.web.delete(f"{url}/clips/{one}").json()["clips"]), 2)

    def test_twice_makes_no_duplicates(self):
        first = self.run_auto(); self.film(); second = self.run_auto()  # làm lại video mà kịch bản không đổi thì vẫn là bản cũ
        self.assertEqual((second["cut"], second["clips"], second["old"], self.ai.call_count), (first["cut"], 3, 0, 1))

    def test_changed_script_gets_fresh_clips_and_marks_the_old(self):
        self.run_auto(); self.film(words="Lời"); before = self.state(); self.assertEqual((before["clips"], before["old"]), (0, 3))
        after = self.run_auto(); self.assertEqual((after["clips"], after["old"], self.ai.call_count), (3, 3, 2))
        c = self.cut(); self.assertEqual([x["mark"] == c["mark"] for x in c["clips"]], [False] * 3 + [True] * 3)

    def test_failure_keeps_the_video_and_resumes(self):
        def second_breaks(*a, n=[]):
            n.append(1)
            if len(n) == 2: raise RuntimeError("Chrome")
            return self.drawn(*a)
        self.redraw.side_effect = second_breaks
        got = self.run_auto(); self.assertEqual((got["job"]["state"], got["clips"], got["left"]), ("failed", 1, 2))
        p = self.web.get(f"/api/projects/{self.pid}").json(); self.assertFalse(p["videos"]["ngang"]["stale"]); self.assertIsNone(p["job"])
        got = self.run_auto(); self.assertEqual((got["job"]["state"], got["clips"], got["left"], self.ai.call_count), ("done", 3, 0, 1))
        self.assertEqual([x["title"] for x in self.cut()["clips"]], ["Đoạn 4", "Đoạn 20", "Đoạn 34"])
        self.ai.side_effect = app.writer.WriterError("AI bận"); self.film(words="Khác")
        got = self.run_auto(); self.assertEqual((got["job"]["message"], got["old"]), ("AI bận", 3))

    def test_short_or_edited_videos_are_refused(self):
        app.change_project(self.pid, lambda p: p.update(title="Đổi tên thì không sao")); self.assertEqual(self.run_auto()["clips"], 3)
        app.change_project(self.pid, lambda p: p["scenes"][0]["lines"].__setitem__(0, "Câu mới."))
        r = self.web.post(f"/api/projects/{self.pid}/shorts"); self.assertEqual(r.status_code, 422); self.assertIn("Làm video", r.json()["detail"])
        self.film(seconds=2); self.assertFalse(self.state()["can"]); self.assertEqual(self.web.post(f"/api/projects/{self.pid}/shorts").status_code, 422)

    def test_runs_after_a_render_only_when_asked(self):
        render_it = lambda: (self.web.post(f"/api/projects/{self.pid}/render", json={"formats": ["ngang"]}), app.runner.submit(int).result())
        with patch.object(render, "build", return_value=265.0), patch.object(app, "make_covers"):
            render_it(); self.assertEqual(self.state()["cut"], "")
            self.assertEqual(self.web.put("/api/auto-cut", json={"on": True}).json(), {"on": True}); self.assertTrue(self.state()["on"])
            render_it(); got = self.state(); self.assertEqual((got["job"]["state"], got["clips"]), ("done", 3))
            self.assertEqual(self.posts(), []); self.assertEqual([x["posts"] for x in self.cut()["clips"]], [[]] * 3)  # không tự đăng gì

    def test_long_video_made_only_upright(self):
        home = self.data / self.pid; (home / "ngang.mp4").rename(home / "doc.mp4")
        app.change_project(self.pid, lambda p: p.update(videos={"doc": p["videos"]["ngang"]}))
        self.assertEqual(self.run_auto()["clips"], 3); self.assertEqual(self.web.get(f"/api/cuts/{self.cut()['id']}/files/nguon.mp4").content, b"phim")

    def test_posted_clip_links_to_the_public_long_video(self):
        app.store(self.data / "youtube.json", {"client": {"id": "x", "secret": "y"}, "channels": [{"id": "UC1", "title": "Ma Việt", "token": "r"}]})
        self.run_auto(); c = self.cut()
        def about():
            with patch.object(app.youtube, "upload", return_value="NGAN") as sent:
                self.web.post(f"/api/cuts/{c['id']}/clips/{c['clips'][0]['id']}/youtube", json={"channel": "UC1", "privacy": "public"}); app.runner.submit(int).result()
            return sent.call_args[0][3]["snippet"]["description"]
        self.assertNotIn("youtu.be", about())
        app.change_project(self.pid, lambda p: p.update(posts=[{"format": "ngang", "cid": "UC1", "channel": "Ma Việt", "privacy": "public", "url": "https://youtu.be/DAI", "at": 1}])); self.assertIn("https://youtu.be/DAI", about())

    def test_tiktok_reads_the_words_of_its_own_version(self):
        self.run_auto(); c = self.cut(); self.film(words="Lời")
        with patch.object(app.tiktok, "describe", return_value="mô tả") as told, patch.object(shorts, "probe", return_value=(30, 1080, 1920)):
            self.assertEqual(self.web.post("/api/tiktok/posts", json={"cut": c["id"], "clip": c["clips"][0]["id"]}).status_code, 200)
        self.assertEqual(told.call_args[0][1][0], "Câu 4."); self.assertEqual(self.cut()["tiktok"], [c["clips"][0]["id"]])


if __name__ == "__main__":
    unittest.main()
