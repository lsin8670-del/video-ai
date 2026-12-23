"""Ảnh bìa: câu trả lời hỏng của AI, dàn cảnh, và một lần vẽ thật."""
import itertools, json, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
import bia, writer

CAST = [{"name": "Linh", "look": "nu", "shirt": "vang", "voice": ""}, {"name": "Mai", "look": "ma", "shirt": "trang", "voice": ""}]
STORY = {"style": "nguoi_que", "lang": "vi", "theme": "vang", "host": "nu", "title": "Tiếng gọi", "cast": CAST,
         "scenes": [{"place": "nha", "light": "dem", "weather": "tanh", "heading": "", "lines": [f"Câu số {n}."]} for n in range(10)]}
CHART = {**STORY, "style": "so_do", "cast": [], "scenes": [{"kind": "tieu_de", "heading": "", "lines": [f"Câu số {n}."]} for n in range(10)]}
COVER = {"text": "Đừng quay lại", "who": "Linh", "do": "chi", "mood": "lo", "other": "Mai", "place": "nha", "light": "dem", "weather": "tanh", "icon": "🔑"}


class Cover(unittest.TestCase):
    def think(self, covers, p=STORY):
        with patch.object(writer, "ask", return_value={"covers": covers}) as self.ask:
            return bia.think(p, {})

    def test_bad_answers_are_repaired_or_dropped(self):
        got = self.think([{**COVER, "text": " Ai   gõ cửa. ", "who": "Người lạ", "do": "nga", "mood": ["lo"], "other": "Linh", "place": "mặt trăng", "light": None, "icon": "abc"},
                          {**COVER, "text": "AI GÕ CỬA"}, {**COVER, "text": "câu này dài quá không ai đọc kịp"}, {"text": "Cửa mở"}, "rác", {**COVER, "text": ""}])
        self.assertEqual(got, [{"text": "Ai gõ cửa", "who": "Linh", "other": "", "do": "dung", "mood": "lo", "place": "trong", "light": "dem", "weather": "tanh", "icon": ""},
                               {"text": "Cửa mở", "who": "Linh", "other": "", "do": "dung", "mood": "lo", "place": "trong", "light": "dem", "weather": "tanh", "icon": ""}])
        for bad in ([], None, [{**COVER, "text": "..."}]):
            with self.assertRaises(writer.WriterError):
                self.think(bad)
        self.assertEqual(len(self.think([{**COVER, "text": f"Cửa số {n}"} for n in range(5)])), bia.MANY)

    def test_a_missing_idea_is_asked_again(self):
        with patch.object(writer, "ask", side_effect=[{"covers": [COVER, {**COVER, "text": "một câu quá dài cho ảnh"}]}, {"covers": [{**COVER, "text": t} for t in ("Đừng quay lại", "Ai gõ cửa", "Chìa khoá lạ", "Thừa")]}]) as ask:
            self.assertEqual([c["text"] for c in bia.think(STORY, {})], ["Đừng quay lại", "Ai gõ cửa", "Chìa khoá lạ"])
        self.assertEqual([json.loads(c.args[1])["da_co"] for c in ask.call_args_list], [[], ["Đừng quay lại"]])

    def test_the_ending_of_a_story_is_never_sent(self):
        self.think([COVER]); sent = json.loads(self.ask.call_args.args[1])
        self.assertEqual([s["lines"] for s in sent["scenes"]], [s["lines"] for s in STORY["scenes"][:6]])
        self.think([COVER], CHART); self.assertEqual(len(json.loads(self.ask.call_args.args[1])["scenes"]), 10)

    def test_acting(self):
        moods = lambda **x: [(b["who"], b["mood"]) for b in bia.scene(bia.clean({**COVER, **x}, STORY), STORY)["beats"]]
        self.assertEqual(moods(), [("Linh", "lo")] + [("Mai", "gian")] * 3)
        self.assertEqual(moods(who="Mai", other="Linh")[-1], ("Linh", "bat_ngo")); self.assertEqual(moods(other=""), [("Linh", "lo")])
        self.assertEqual([bia.scene(bia.clean({**COVER, "do": d}, STORY), STORY)["beats"][0]["icon"] for d in ("chi", "dung")], ["", "🔑"])

    def draw(self, p, covers):
        """Vẽ thật ba mẫu, mỗi mẫu trả về ảnh xám 64x36."""
        with tempfile.TemporaryDirectory() as tmp:
            home, shots = Path(tmp), []
            (home / "bia-4.jpg").write_text("mẫu thừa của lần trước")
            bia.draw(p, covers, home)
            self.assertEqual(sorted(f.name for f in home.iterdir()), ["bia-1.jpg", "bia-2.jpg", "bia-3.jpg"])
            for f in sorted(home.iterdir()):
                self.assertLess(f.stat().st_size, 2_000_000)
                size = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(f)], capture_output=True, text=True, check=True).stdout.strip()
                self.assertEqual(size, "1280,720")
                shots.append(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-vf", "scale=64:36", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True, check=True).stdout)
        for a, b in itertools.combinations(shots, 2):
            self.assertGreater(sum(abs(x - y) for x, y in zip(a, b)) / len(a), 3)  # khác hẳn, không chỉ khác nhiễu nén
        for s in shots:
            self.assertGreater(max(s) - min(s), 120)  # không phải ảnh trắng hay đen
        return shots

    def test_real_story(self):
        self.draw(STORY, [COVER, {**COVER, "who": "Đã bị xoá", "other": "", "text": "Một câu do người dùng tự sửa"}, {**COVER, "who": "Mai", "other": ""}])

    def test_real_chart_has_no_caption_strip(self):
        for s in self.draw(CHART, [{"text": t, "icon": i, "mood": m} for t, i, m in (("Pin chai", "🔋", "lo"), ("Mất 40%", "📱", "vui"), ("Sạc đêm", "🔌", "bat_ngo"))]):
            self.assertGreater(min(s[-64:-40]), 60)  # mép dưới bên trái là màu nền, không phải dải đen


if __name__ == "__main__":
    unittest.main()
