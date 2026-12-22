"""Hiểu yêu cầu cắt và cắt video thật bằng ffmpeg."""
import json, subprocess, sys, tempfile, time, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, shorts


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


if __name__ == "__main__":
    unittest.main()
