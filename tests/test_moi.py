"""Khẩu hình: âm từ chữ, canh giờ theo tiếng, độ mở từng khung hình."""
import sys, unittest
from pathlib import Path
import numpy as np
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
import moi
from voice import SR


def said(word, each=.12):
    """Tiếng giả: nguyên âm to, khép môi thì gần như câm. Trả về tiếng và giờ giữa của từng lần khép môi."""
    r, parts, shut = np.random.default_rng(1), [], []
    for i, p in enumerate(word):
        t = np.arange(int(each * SR)) / SR
        if p in "mbp":
            shut.append((i + .5) * each)
            parts.append(.004 * np.sin(2 * np.pi * 140 * t))
        elif p in "fsx":
            parts.append(.04 * np.diff(r.standard_normal(len(t) + 1)))
        else:
            parts.append(.03 * sum(np.sin(2 * np.pi * 140 * n * t) / (1 + abs(140 * n - {"i": 300, "u": 350}.get(p, 800)) / 200) for n in range(1, 25)))
    return np.concatenate(parts), shut


class Words(unittest.TestCase):
    def test_one_syllable_stays_one_word(self):
        self.assertEqual([len(moi.sounds(t, "vi")) for t in ("trách", "anh Thanh", "như trách tôi")], [1, 2, 3])

    def test_every_sound_has_a_shape_in_both_languages(self):
        for lang, line in (("vi", "Mẹ bảo ông giáo về phố, tôi vẫn ở đây 25 hôm nữa."), ("en", "My brother bought five apples, she thinks you should go.")):
            got = moi.sounds(line, lang)
            self.assertGreater(len(got), 8)
            for p in {p for w in got for p in w}:
                self.assertIn(p, moi.PHONES, (lang, p))

    def test_letters_land_on_the_right_shape(self):
        shape = lambda text, lang="vi": [moi.PHONES[p][0] for p in moi.sounds(text, lang)[0]]
        for text, want in (("mẹ", ["dong", "bet"]), ("phố", ["rang", "tron"]), ("vua", ["rang", "tron"]), ("bà", ["dong", "mo"]), ("đi", ["luoi", "bet"])):
            self.assertEqual(shape(text)[:2], want, text)
        self.assertEqual(shape("map", "en"), ["dong", "bet", "dong"])

    def test_nothing_to_say(self):
        for text in ("...", "", "?!"):
            self.assertEqual(moi.sounds(text, "vi"), [])
            self.assertEqual(len(moi.track(np.zeros(SR), text, "vi")), 30)


class Frames(unittest.TestCase):
    def setUp(self):
        self.a, self.shut = said("amabifasu")
        self.a = np.concatenate([np.zeros(SR // 10), self.a, np.zeros(SR // 2)])
        self.shut = [x + .1 for x in self.shut]
        self.got = moi.track(self.a, [["a", "m", "a"], ["b", "i"], ["f", "a", "s", "u"]], "vi")
        self.open = np.array([x[0] if x else 0 for x in self.got])

    def test_lips_close_on_m_and_b_and_stay_closed_long_enough_to_see(self):
        self.assertEqual(len(self.got), int(np.ceil(len(self.a) / SR * 30)))
        for t in self.shut:
            near = np.flatnonzero(self.open[int(t * 30) - 3:int(t * 30) + 4] == 0)
            self.assertGreaterEqual(len(near), 2, t)

    def test_mouth_is_shut_before_after_and_in_pauses(self):
        self.assertFalse(self.open[:2].any())
        self.assertFalse(self.open[int((.1 + 9 * .12) * 30) + 3:].any())
        two = moi.track(np.concatenate([self.a, self.a]), [["a", "m", "a"], ["b", "i"], ["f", "a", "s", "u"]] * 2, "vi")
        self.assertFalse(any(x and x[0] for x in two[int(1.35 * 30):int(1.55 * 30)]))

    def test_moves_smoothly_and_louder_opens_wider(self):
        self.assertLess(np.abs(np.diff(self.open)).max(), moi.FAST + .02)
        soft = self.a.copy()
        soft[:int(.22 * SR)] *= .15
        quiet = moi.track(soft, [["a", "m", "a"], ["b", "i"], ["f", "a", "s", "u"]], "vi")
        self.assertLess(max(x[0] for x in quiet[3:7] if x), self.open[3:7].max())

    def test_same_sound_same_lips(self):
        self.assertEqual(self.got, moi.track(self.a, [["a", "m", "a"], ["b", "i"], ["f", "a", "s", "u"]], "vi"))


if __name__ == "__main__":
    unittest.main()
