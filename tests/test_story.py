"""Kiểu kể chuyện người que: chuẩn hoá kịch bản, vẽ mọi bối cảnh, tiếng động."""
import json, sys, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
import art, render, sound, voice, writer
import test_stage
from writer import ACTIONS, FACES, LIGHTS, LOOKS, PLACES, SHIRTS, WEATHERS, clean

CAST = [{"name": k, "look": k, "shirt": s} for k, s in zip(LOOKS, SHIRTS)]


def beat(who, do="dung", pos=3, line=1, **more):
    return {"who": who, "line": line, "do": do, "pos": pos, "mood": "thuong", "talk": False, "icon": "", **more}


def story(scenes):
    p = {**clean({"cast": CAST, "scenes": scenes}, "nguoi_que"), "style": "nguoi_que", "lang": "vi", "theme": "vang", "host": "nu"}
    return {**p, "art": art.used(p["scenes"])}


def every():
    """Mỗi bối cảnh một cảnh, xoay vòng hết nhân vật, việc, nét mặt, giờ và thời tiết."""
    people, does, moods, item = list(LOOKS), list(ACTIONS), list(FACES), {"label": "Một nhãn rất dài để thử xem chữ có tràn không", "value": 12500.5, "suffix": "triệu đồng", "icon": "💰", "line": 1}
    return story([{"place": p, "light": list(LIGHTS)[i % 3], "weather": list(WEATHERS)[i // 3 % 3], "heading": "Tiêu đề khá dài của khung chữ này" if i % 2 else "", "items": [item] * (i % 5),
                   "source": "một nguồn dài", "lines": ["Câu đầu tiên của cảnh này khá là dài để phụ đề phải xuống dòng.", "Câu hai."],
                   "beats": [beat(people[(i + k) % 7], "nam" if p in writer.BEDROOM and k == 2 else does[(i + k * 5 + line) % len(does)], 1 + k * 2, line, mood=moods[(i + k) % 6], talk=k == 0, icon="☕" if k else "") for line in (1, 2) for k in range(3)]}
                  for i, p in enumerate(PLACES)])


TIMING = {"starts": [.5, 3.5], "ends": [3.2, 5], "frames": 180, "mouth": [.5] * 90}


class Library(unittest.TestCase):
    def test_every_character_reaches_the_stage(self):
        p = every()
        self.assertEqual({b["who"] for s in p["scenes"] for b in s["beats"]}, set(LOOKS))
        self.assertEqual({b["do"] for s in p["scenes"] for b in s["beats"]}, set(ACTIONS))


class Script(unittest.TestCase):
    def test_clean_repairs_the_acting(self):
        s = clean({"cast": [{"name": "Nam", "look": "khủng long"}, {"name": "Nam"}, {"name": "Lan", "look": "nu", "shirt": "do"}],
                   "scenes": [{"place": "mặt trăng", "lines": ["a", "b"], "beats": [beat("Lan", pos=9, line=7), beat("Nam", "di_bo", 5), beat("Ai đó")]}]}, "nguoi_que")
        self.assertEqual(s["cast"], [{"name": "Nam", "look": "nam", "shirt": "xanh", "voice": ""}, {"name": "Lan", "look": "nu", "shirt": "do", "voice": ""}])
        scene = s["scenes"][0]
        self.assertEqual((scene["place"], scene["light"], scene["weather"]), ("trong", "ngay", "tanh"))
        self.assertEqual([(b["who"], b["do"], b["pos"], b["line"]) for b in scene["beats"]], [("Nam", "dung", 5, 1), ("Lan", "dung", 4, 2)])

    def test_a_bed_is_needed_to_lie_on(self):
        s = story([{"place": p, "lines": ["a"], "beats": [beat("nam", "nam")]} for p in ("benh_vien", "pho")])
        self.assertEqual([x["beats"][0]["do"] for x in s["scenes"]], ["nam", "nga"])

    def test_nobody_enters_twice(self):
        s = story([{"place": "pho", "lines": ["a"], "beats": [beat("nam", "vao"), beat("nam", "vao", 2), beat("nam", "ra"), beat("nam", "vao")]}])
        self.assertEqual([b["do"] for b in s["scenes"][0]["beats"]], ["vao", "dung", "ra", "vao"])

    def test_writer_asks_for_a_story(self):
        raw = {"cast": CAST[:1], "scenes": [{"place": "pho", "lines": ["a"], "beats": [beat("nam")]}]}
        with patch.object(writer, "_claude", return_value=raw) as ask:
            self.assertEqual(writer.write("nội dung", {}, style="nguoi_que")["scenes"][0]["beats"][0]["who"], "nam")
        self.assertEqual(ask.call_args.args[3], writer.STORY)
        for name in [*PLACES, *ACTIONS, *LOOKS, *WEATHERS]:
            self.assertIn(name, ask.call_args.args[0])


class Voices(unittest.TestCase):
    def test_each_character_speaks_with_their_own_voice(self):
        raw = {"cast": CAST, "scenes": [{"place": "nha", "lines": ["Kể.", "Tôi đây."], "beats": [beat("ma", "vao", 4), beat("ma", "dung", 4, 2, talk=True)]}]}
        with patch.object(writer, "_claude", return_value=raw):
            p = {**writer.write("nội dung", {}, style="nguoi_que", narrator="Thanh Bình"), "lang": "vi", "voice": "Thanh Bình"}
        voices = [c["voice"] for c in p["cast"]]
        self.assertEqual(len({*voices, "Thanh Bình"}), len(CAST) + 1)
        for c in p["cast"]:
            self.assertEqual(voice.VOICES[c["voice"]][0], "nam" if c["look"] in ("nam", "ong") else "nữ", c)
        self.assertEqual([writer.speaker(p, p["scenes"][0], n) for n in (1, 2)], [("Thanh Bình", ""), (p["cast"][-1]["voice"], "ma")])
        self.assertEqual(writer.speaker({**p, "lang": "en"}, p["scenes"][0], 2), ("Thanh Bình", ""))  # giọng Việt không đọc tiếng Anh

    def test_english_story_uses_english_voices(self):
        raw = {"cast": CAST, "scenes": [{"place": "nha", "lines": ["A door opens.", "I am here."], "beats": [beat("ma", "vao", 4), beat("ma", "dung", 4, 2, talk=True)]}]}
        with patch.object(writer, "_claude", return_value=raw) as ask:
            p = {**writer.write("nội dung", {}, "en", style="nguoi_que", narrator="George"), "lang": "en", "voice": "George"}
        self.assertIn("English", ask.call_args.args[0])
        self.assertEqual({voice.language(c["voice"]) for c in p["cast"]}, {"en"})
        self.assertEqual(len({*(c["voice"] for c in p["cast"]), "George"}), len(CAST) + 1)
        self.assertEqual(writer.speaker(p, p["scenes"][0], 2), (p["cast"][-1]["voice"], "ma"))
        self.assertEqual((voice.fit("Mai Anh", "en"), voice.fit("George", "en"), voice.fit("George", "vi")), ("Michael", "George", "Mai Anh"))

    def test_age_and_ghosts_change_the_sound(self):
        a = np.sin(np.arange(48000) / 20) * .5
        self.assertLess(len(voice.act(a, "be_gai")), len(a))
        self.assertGreater(len(voice.act(a, "ong")), len(a))
        self.assertGreater(np.abs(voice.act(a, "ma")[len(a):]).max(), .02)
        self.assertIs(voice.act(a, "nu"), a)


class Long(unittest.TestCase):
    PLAN = {"title": "T", "cast": CAST[:1], "say": [{"word": "x", "spoken": "y"}], "parts": [{"name": "A", "plot": "việc một"}, {"name": "B", "plot": "việc hai"}]}
    PART = {"scenes": [{"place": "pho", "lines": ["câu của phần"], "beats": [beat("nam")]}], "say": []}

    def test_parts_are_written_in_order_and_joined(self):
        seen = []
        with patch.object(writer, "_claude", side_effect=[self.PLAN, writer.WriterError("rớt mạng"), self.PART, self.PART]) as ask:
            s = writer.write("nội dung", {}, length="p20", style="nguoi_que", progress=lambda x, m: seen.append(m))
        self.assertEqual((s["title"], len(s["scenes"]), s["scenes"][1]["beats"][0]["who"], s["say"][0]["word"]), ("T", 2, "nam", "x"))
        self.assertEqual(seen, ["AI đang lập dàn ý", "AI đang viết phần 1/2", "AI đang viết phần 2/2"])
        self.assertIn("câu của phần", ask.call_args.args[1])
        self.assertIn("phần cuối", ask.call_args.args[0])

    def test_film_is_cut_between_scenes(self):
        cut = lambda *seconds: render.pieces([{"frames": s * 30} for s in seconds])
        self.assertEqual(cut(10), [(0, 1)])
        self.assertEqual(cut(50, 50, 50, 50, 10), [(0, 2), (2, 5)])
        self.assertEqual(cut(100, 60), [(0, 1), (1, 2)])


class Sound(unittest.TestCase):
    def test_sounds_follow_the_acting(self):
        p = story([{"place": "pho", "light": "dem", "weather": "mua", "lines": ["a", "b"], "beats": [beat("nam", "vao"), beat("nam", "giat_minh", 3, 2)]}])
        got = sound.track(p, [TIMING], "ngang", 6 * sound.SR)
        self.assertEqual(len(got), 6 * sound.SR)
        level = lambda a, b: float(np.sqrt(np.mean(got[int(a * sound.SR):int(b * sound.SR)] ** 2)))
        self.assertGreater(level(3.4, 3.9), 1.5 * level(4.8, 5.4))
        self.assertLess(np.abs(got).max(), .5)

    def test_quiet_scene_has_no_sound(self):
        p = story([{"place": "nha", "lines": ["a", "b"], "beats": [beat("nam")]}])
        self.assertEqual(float(np.abs(sound.track(p, [TIMING], "doc", 1000)).max()), 0)

    def test_every_sound_the_stage_asks_for_exists(self):
        for fmt in ("ngang", "doc"):
            p = every()
            sound.track(p, [TIMING] * len(p["scenes"]), fmt, 100)


class Picture(test_stage.Stage):
    """Mượn trình duyệt của test_stage."""
    def test_every_place_draws(self):
        wrong = []
        self.page.on("pageerror", lambda e: wrong.append(str(e)))
        p = every()
        self.page.evaluate("a => Stage.ready(a)", p["art"])
        got = self.page.evaluate("""([p, tm]) => {
          const flat = c => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4004) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return s.size; };
          return ["ngang", "doc"].flatMap(f => p.scenes.map((s, i) => { const x = Stage.scene(p, i, f, tm); return [0, 2, 4, 5.9].map(t => { x.draw(t); return flat(x.svg); }); }));
        }""", [p, TIMING])
        self.assertEqual(wrong, [])
        self.assertGreater(min(min(x) for x in got), 12)

    def test_a_story_frame_depends_only_on_its_time(self):
        p = every()
        same = self.page.evaluate("""([p, tm]) => { const f = Stage.film(p, p.scenes.map(() => tm), "ngang"); f.draw(20); const a = f.svg.toDataURL(); f.draw(3); f.draw(20); return a === f.svg.toDataURL(); }""", [p, TIMING])
        self.assertTrue(same)


for name in dir(test_stage.Stage):   # chỉ mượn trình duyệt, không chạy lại các test của kiểu sơ đồ
    if name.startswith("test_"):
        setattr(Picture, name, None)


class Translate(unittest.TestCase):
    OLD = {"title": "Ma", "description": "", "caption": "", "tags": ["ma"], "style": "nguoi_que", "voice": "Michael", "cast": [{"name": "Cô Hà", "look": "ba", "shirt": "den", "voice": "Mai Anh"}],
           "scenes": [{"place": "nha", "light": "dem", "weather": "mua", "heading": "", "source": "", "items": [{"label": "Năm", "value": 20, "suffix": "năm", "note": "", "icon": "", "line": 2}], "lines": [f"Câu {n}.", "Tôi đây."],
                       "beats": [{"who": "Cô Hà", "line": 2, "do": "vay", "pos": 2, "mood": "lo", "talk": True, "icon": ""}]} for n in range(12)]}

    def run_with(self, broken):
        calls = []
        def ask(system, user, cfg, schema):
            if schema is writer.ABOUT:
                return {"title": "Ghost", "description": "", "caption": "", "tags": ["ghost"], "names": ["Mrs. Ha"], "terms": []}
            want = json.loads(user)["can_dich"]; calls.append(want)
            return {"say": [{"word": "Ha", "spoken": "Hah"}], "scenes": [{"n": s["n"], "heading": "", "source": "", "lines": [f"Line {s['n']}.", "I am here."][:1 if len(calls) <= broken else 2], "items": [{"label": "Years", "suffix": "years", "note": ""}]} for s in want]}
        with patch.object(writer, "ask", ask):
            return writer.translate(self.OLD, {}, "en"), calls

    def test_only_words_change(self):
        got, calls = self.run_with(0)
        self.assertEqual((got["title"], got["cast"][0]["name"], len(got["scenes"]), len(calls)), ("Ghost", "Mrs. Ha", 12, 2))
        self.assertEqual([s["lines"][0] for s in got["scenes"]], [f"Line {n}." for n in range(12)])
        self.assertEqual(got["scenes"][3]["beats"], [{**self.OLD["scenes"][3]["beats"][0], "who": "Mrs. Ha"}])
        self.assertEqual((got["scenes"][3]["items"][0]["value"], got["scenes"][3]["items"][0]["suffix"], got["scenes"][3]["place"]), (20, "years", "nha"))
        self.assertEqual(voice.language(got["cast"][0]["voice"]), "en")

    def test_missing_lines_are_asked_again(self):
        self.assertEqual(len(self.run_with(2)[0]["scenes"]), 12)
        with self.assertRaises(writer.WriterError):
            self.run_with(99)


if __name__ == "__main__":
    unittest.main()
