"""Thống kê từng kênh với một máy chủ Google giả."""
import sys, tempfile, threading, unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
import app, google_gia, stats, youtube

FULL = " ".join([youtube.SCOPES, *youtube.STATS])


class Stats(unittest.TestCase):
    def setUp(self):
        s = google_gia.serve(); threading.Thread(target=s.serve_forever, daemon=True).start()
        at, tmp = f"http://127.0.0.1:{s.server_port}/", tempfile.TemporaryDirectory(); self.data = Path(tmp.name); stats._kept.clear()
        for p in (patch.object(youtube, "TOKEN", at + "token"), patch.multiple(stats, REPORT=at + "reports", DATA=at), patch.multiple(app, DATA=self.data, CUTS=self.data / "cat")):
            p.start(); self.addCleanup(p.stop)
        self.addCleanup(tmp.cleanup); self.addCleanup(s.server_close); self.addCleanup(s.shutdown)
        ch = lambda t, scope: {"id": "UC" + t, "title": "Kênh " + t, "token": t, "scope": scope}
        app.store(self.data / "youtube.json", {"client": {"id": "x", "secret": "y"}, "channels": [ch("A", FULL), ch("B", FULL), ch("C", youtube.SCOPES), ch("off", FULL)]})
        self.got = {c["id"][2:]: c for c in TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}").get("/api/stats?days=28").json()}

    def test_channel_with_money(self):
        a = self.got["A"]
        self.assertEqual((a["need"], a["paid"], a["subs"], a["posted"], len(a["top"]), a["countries"][0]["code"]), ("", True, 15230, 0, 8, "US"))
        self.assertEqual(len(a["days"]), 26)  # máy chủ giả thiếu hai ngày cuối, không được vẽ thành số 0
        self.assertAlmostEqual(a["earned"], sum(d["earned"] for d in a["days"]))
        self.assertGreater(a["hours_year"], 0); self.assertNotIn("token", a)

    def test_channel_without_money(self):
        b = self.got["B"]; self.assertEqual((b["need"], b["paid"], b["earned"], b["days"][0]["earned"]), ("", False, None, None))

    def test_what_is_missing_is_told(self):
        self.assertEqual((self.got["C"]["need"], self.got["C"]["subs"], self.got["off"]["need"]), ("scope", 38, "api"))

    def test_goal_doubles_in_2027(self):
        self.assertEqual([stats.goal(date(2027, m, 1))["hours"] for m in (1, 2)], [4000, 8000])


if __name__ == "__main__":
    unittest.main()
