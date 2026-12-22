import sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path.insert(0, str(Path(__file__).parent.parent))
from render import FORMATS, THEMES, preview, srt
import voice
from writer import KINDS, clean, unsupported_numbers

LONG = "Một nhãn rất dài để thử xem chữ có tràn ra ngoài khung hay không nhé"


class Voice(unittest.TestCase):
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


class Drawing(unittest.TestCase):
    def test_vertical_captions_stay_clear_of_app_buttons(self):
        scene = clean({"scenes": [{"kind": "tieu_de", "heading": "a", "lines": [LONG + " " + LONG]}]})["scenes"]
        im = preview({"scenes": scene, "theme": "vang", "lang": "vi"}, 0, "doc")
        for box in ((0, 1480, 1080, 1920), (960, 1240, 1080, 1920)):
            self.assertEqual(len(im.crop(box).getcolors()), 1, box)

    def test_every_kind_draws_inside_the_margin(self):
        for kind in KINDS:
            for fmt, (w, h, m, *_, band) in FORMATS.items():
                for n in (0, 1, 2, 5):
                    items = [{"label": LONG, "value": (-1) ** i * 12345.67 if kind == "cot" else 55.5, "suffix": "%", "note": LONG, "line": 1} for i in range(n)]
                    scenes = clean({"scenes": [{"kind": kind, "heading": LONG, "items": items, "source": LONG, "lines": [LONG]}] * 3})["scenes"]
                    with self.subTest(kind=kind, fmt=fmt, n=n):
                        im = preview({"scenes": scenes, "theme": "vang", "lang": "vi"}, 1, fmt)
                        bg = im.getpixel((2, 2))
                        for box in ((0, 0, m - 6, band), (w - m + 6, 0, w, band), (0, 0, w, 60)):
                            self.assertEqual(im.crop(box).getcolors(), [((box[2] - box[0]) * (box[3] - box[1]), bg)], box)

    def test_srt(self):
        out = srt({"scenes": [{"lines": ["a"]}, {"lines": ["b"]}]}, [{"starts": [0.5], "ends": [1], "frames": 60}] * 2)
        self.assertIn("00:00:02,500 --> 00:00:03,200\nb", out)


if __name__ == "__main__":
    unittest.main()
