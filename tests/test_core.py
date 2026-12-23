import sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path.insert(0, str(Path(__file__).parent.parent))
import art
from render import mouth, srt
import voice
import writer
from writer import clean, unsupported_numbers


class Voice(unittest.TestCase):
    def test_limit_is_told_in_vietnamese_time(self):
        self.assertIn("lúc 13:40 giờ Việt Nam", writer._limit("You've hit your 5-hour limit · resets 6:40am (UTC)"))
        self.assertIn("lúc 00:00 giờ Việt Nam", writer._limit("You've hit your weekly limit · resets 5pm (UTC)"))
        self.assertIn("thử lại sau", writer._limit("You've hit your weekly limit"))
        self.assertEqual(writer._limit("Invalid API key"), "")

    def test_custom_words_replace_whole_words_only(self):
        self.assertEqual(voice.pronounce("Ceph và Cephadm, Ceph.", {"Ceph": "Xép", "": "x"}), "Xép và Cephadm, Xép.")

    def test_a_line_is_generated_once_until_forgotten(self):
        with tempfile.TemporaryDirectory() as d, patch.object(voice, "_generate", return_value=np.full(48000, 0.2)) as g:
            a = voice.speak(d, "Một câu", "vi", "Mai Anh", {})
            voice.speak(d, "Một câu", "vi", "Mai Anh", {})
            self.assertEqual(g.call_count, 1)
            self.assertAlmostEqual(float(np.sqrt(np.mean(a ** 2))), 0.1, 3)
            voice.speak(d, "Một câu", "vi", "Hải Đăng", {})
            voice.forget(d, ["Một câu"], "vi", "Mai Anh", {})
            voice.speak(d, "Một câu", "vi", "Mai Anh", {})
            self.assertEqual(g.call_count, 3)


class Script(unittest.TestCase):
    def test_clean_repairs_bad_input(self):
        s = clean({"scenes": [{"kind": "la", "lines": ["  a   b "], "items": [{"label": "x", "value": "9", "line": 99}]}, {"lines": []}]})
        self.assertEqual(len(s["scenes"]), 1)
        self.assertEqual(s["scenes"][0]["kind"], "tieu_de")
        self.assertEqual(s["scenes"][0]["items"][0]["line"], 1)

    def test_flags_only_invented_numbers(self):
        s = clean({"scenes": [{"kind": "cot", "heading": "", "source": "", "lines": ["Hơn 165.000 người năm 2025, tăng 40%."],
                               "items": [{"label": "a", "value": 7.35, "suffix": "", "note": "", "line": 1}]}]})["scenes"][0]
        self.assertEqual(unsupported_numbers(s, "165.118 người năm 2026, chi 7,35 tỷ"), ["2025", "40"])


    def test_pictures_and_moods_are_checked(self):
        s = clean({"scenes": [{"kind": "minh_hoa", "icon": "🖥️", "mood": "vui", "lines": ["a"], "items": [{"label": "x", "icon": "server"}, {"label": "y", "icon": "<b>"}]},
                              {"kind": "tieu_de", "mood": "giận", "lines": ["a"]}]})["scenes"]
        self.assertEqual([(x["kind"], x["icon"], x["mood"]) for x in s], [("minh_hoa", "🖥️", "vui"), ("tieu_de", "", "khong")])
        self.assertEqual([i["icon"] for i in s[0]["items"]], ["server", ""])
        self.assertEqual(set(art.used(s)), {"🖥️", "server"})

    def test_first_pictures_show_from_the_first_line(self):
        raw = {"scenes": [{"kind": "minh_hoa", "lines": ["a", "b", "c"], "items": [{"label": "x", "line": n} for n in (2, 2, 3)]}]}
        with patch.object(writer, "_claude", return_value=raw):
            self.assertEqual([i["line"] for i in writer.write("nội dung", {})["scenes"][0]["items"]], [1, 1, 3])


class Timing(unittest.TestCase):
    def test_mouth_opens_only_with_sound(self):
        a = mouth(np.concatenate([np.zeros(48000), np.full(48000, 0.2)]))
        self.assertEqual((len(a), a[0], a[-1]), (30, 0, 1))

    def test_srt(self):
        out = srt({"scenes": [{"lines": ["a"]}, {"lines": ["b"]}]}, [{"starts": [0.5], "ends": [1], "frames": 60}] * 2)
        self.assertIn("00:00:02,500 --> 00:00:03,200\nb", out)


if __name__ == "__main__":
    unittest.main()
