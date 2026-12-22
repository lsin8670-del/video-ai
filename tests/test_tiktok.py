"""Hàng chờ TikTok, tách riêng với YouTube."""
import json, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, tiktok, writer

CLIP = {"id": "aabbccdd", "title": "The girl in the river", "start": 5, "end": 9, "posts": []}


class TikTok(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data = Path(tmp.name)
        p = patch.multiple(app, DATA=self.data, CUTS=self.data / "cat"); p.start(); self.addCleanup(p.stop)
        self.web, self.home = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}"), self.data / "cat" / "0123456789ab"
        self.home.mkdir(parents=True)
        app.store(self.home / "cat.json", {"id": "0123456789ab", "created": 1, "url": "https://a.vn", "project": "", "title": "Ma Da", "seconds": 60, "clips": [CLIP]})
        (self.home / "loi.json").write_text(json.dumps([[0, 4, "before"], [5, 8, "she calls my name"], [10, 12, "after"]]))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=s=108x192:d=1", str(self.home / "aabbccdd.mp4")], check=True)

    def export(self, **more):
        with patch.object(writer, "ask", return_value={"caption": "Would you answer?", "hashtags": ["#MaDa", "ghost story", "MaDa"]}) as self.ask:
            return self.web.post("/api/tiktok/posts", json={"cut": "0123456789ab", "clip": "aabbccdd", **more})

    def test_clip_goes_to_its_own_queue(self):
        me = self.web.post("/api/tiktok/accounts", json={"name": "@ma.viet", "topic": "Truyện ma"}).json()["accounts"][0]
        self.assertEqual(self.web.post("/api/tiktok/accounts", json={"name": "Ma.Viet"}).status_code, 409)
        self.assertEqual(self.web.put("/api/tiktok/accounts/" + me["id"], json={"name": "ma.viet", "topic": "Truyện ma"}).status_code, 200)
        got = self.export(account=me["id"]); self.assertEqual((got.status_code, got.json()["note"], me["name"]), (200, "", "ma.viet"))
        system, user = self.ask.call_args.args[:2]
        self.assertIn("tiếng Anh", system); self.assertIn("YouTube", system); self.assertIn("she calls", user); self.assertNotIn("before", user); self.assertIn("Truyện ma", user)
        post = self.web.get("/api/tiktok").json()["posts"][0]
        self.assertEqual((post["caption"], post["account"], post["posted"], post["wide"]), ("Would you answer? #MaDa #ghoststory", me["id"], 0, False))
        self.assertEqual(self.web.get("/api/cuts/0123456789ab").json()["tiktok"], ["aabbccdd"])
        self.assertEqual(self.web.get("/api/youtube").json()["channels"], []); self.assertEqual(self.web.get("/api/projects").json(), [])
        self.web.delete("/api/cuts/0123456789ab"); url = f"/api/tiktok/posts/{post['id']}"
        self.assertEqual(self.web.get(url + ".mp4").status_code, 200)  # xoá video gốc, hàng chờ vẫn còn
        put = lambda **x: self.web.put(url, json={"caption": "Mới", "account": me["id"], **x})
        self.assertEqual(put(posted=True, url="https://evil.com/x").status_code, 422); self.assertEqual(put(account="ttsai").status_code, 404)
        done = put(posted=True, url="https://www.tiktok.com/@a/video/1").json()["posts"][0]; self.assertTrue(done["posted"]); self.assertEqual(done["caption"], "Mới")
        left = self.web.delete("/api/tiktok/accounts/" + me["id"]).json(); self.assertEqual((left["accounts"], left["posts"][0]["account"]), ([], ""))
        self.assertEqual(self.web.delete(url).json()["posts"], []); self.assertEqual(list((self.data / "tiktok").iterdir()), [])

    def test_ai_trouble_does_not_lose_the_video(self):
        with patch.object(writer, "ask", side_effect=writer.WriterError("Hết lượt.")):
            got = self.web.post("/api/tiktok/posts", json={"cut": "0123456789ab", "clip": "aabbccdd"}).json()
        self.assertIn("Hết lượt.", got["note"]); self.assertEqual(self.web.get("/api/tiktok").json()["posts"][0]["caption"], CLIP["title"])
        self.assertEqual(self.export(clip="saisai00").status_code, 404); self.assertEqual(self.export(account="ttsai").status_code, 404)


if __name__ == "__main__":
    unittest.main()
