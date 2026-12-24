"""Lời thoại trong phim tóm tắt tác phẩm: ai nói, giọng của ai, hình thấy mặt người nói, khẩu hình trong phim. AI và giọng đọc đều giả."""
import sys, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
import app, moi, render, tacpham, test_stage, thoai, tucat, vanhoc, voice, writer
from test_trang_vanhoc import Base
from test_vanhoc import CAST as TWO, shot

CAST = [*TWO, {"name": "Vện", "looks": [{"beast": "cho"}]}, {"name": "Thị Nở", "looks": [{"sex": "nu", "outfit": "tu_than"}]}]
LINES = ["Chí Phèo bước vào sân.", "Tôi đến đòi nợ đây.", "Anh Chí ngồi xuống đã.", "Tôi không ngồi.", "Cả làng lặng đi."]
SAYS = [{"line": 2, "who": "Chí Phèo"}, {"line": 3, "who": "Bá Kiến"}, {"line": 4, "who": "Chí Phèo"}]


def film(says=SAYS, lines=LINES, shots=(shot(1),), **more):
    s = vanhoc.clean({"title": "T", "cast": [{**c, "voice": v} for c, v in zip(CAST, ("Thái Sơn", "Đức Trí", "Mai Anh", "Trúc Ly"))], "scenes": [{"lines": list(lines), "shots": list(shots), "says": says}]})
    return {**app.OLD, **s, "id": "a" * 12, "style": "van_hoc", "lang": "vi", "voice": "Thiện Minh", "theme": "vang", "host": "khong", "say": [], **more}


def spoken(folder, line, lang, name, custom, *how):
    """Giọng giả: mỗi câu dài theo chữ, to nhỏ theo nhịp."""
    n = int(.2 * voice.SR * len(line.split()))
    t = np.arange(n) / voice.SR
    return .2 * np.sin(2 * np.pi * 150 * t) * (.6 + .4 * np.sin(2 * np.pi * 4 * t))


class Data(unittest.TestCase):
    def test_only_people_speak_and_lines_keep_their_speaker(self):
        says = [*SAYS, {"line": 1, "who": "Vện"}, {"line": 5, "who": "Người lạ"}, {"line": 9, "who": "Bá Kiến"}, "x", {"line": 2, "who": "Bá Kiến"}]
        self.assertEqual(film(says)["scenes"][0]["says"], SAYS)
        self.assertEqual(film(lines=["", *LINES], says=[{"line": 3, "who": "Bá Kiến"}])["scenes"][0]["says"], [{"line": 2, "who": "Bá Kiến"}])
        p = film(())
        self.assertNotIn("says", p["scenes"][0])
        self.assertNotIn("voice", vanhoc.clean({"cast": CAST, "scenes": []})["cast"][0])
        self.assertNotIn("voice", p["cast"][2])  # con vật không có giọng

    def test_each_line_has_its_own_voice(self):
        p = film()
        voices = [writer.speaker(p, p["scenes"][0], n) for n in range(1, 6)]
        self.assertEqual(voices, [("Thiện Minh", ""), ("Thái Sơn", ""), ("Đức Trí", "ong"), ("Thái Sơn", ""), ("Thiện Minh", "")])

    def test_suggested_voices_fit_and_differ(self):
        person = lambda name, sex, age, role="": {"name": name, "role": role, "looks": [{"sex": sex, "age": age}]}
        cast = vanhoc.clean_cast([person("Lão Hạc", "nam", "gia"), person("Ông giáo", "nam", "lon"), person("Con trai", "nam", "thieu_nien"), person("Vợ ông giáo", "nu", "lon"), person("Cái Tí", "nu", "tre_em"), person("Bà cụ", "nu", "gia"), CAST[2]])
        thoai.give_voices(cast, "Thiện Minh")
        got = {c["name"]: c.get("voice") for c in cast}
        self.assertIsNone(got.pop("Vện"))
        self.assertEqual(len({*got.values(), "Thiện Minh"}), 7)
        for name, sex in (("Lão Hạc", "nam"), ("Ông giáo", "nam"), ("Vợ ông giáo", "nữ"), ("Cái Tí", "nữ")):
            self.assertEqual(voice.VOICES[got[name]][0], sex)
        self.assertLess(thoai.HZ[got["Lão Hạc"]], thoai.HZ[got["Con trai"]])
        self.assertLess(thoai.HZ[got["Bà cụ"]], thoai.HZ[got["Cái Tí"]])

    def test_old_projects_keep_their_digest(self):
        p = film(())
        for c in p["cast"]:
            c.pop("voice", None)
        before = app.digest(p)
        p["cast"][0]["voice"] = "Thái Sơn"  # chưa nói câu nào thì phim không đổi
        self.assertEqual(app.digest(p), before)
        self.assertNotEqual(app.digest(film()), app.digest(film(SAYS[:1])))
        for style in ("so_do", "nguoi_que"):
            q = {**app.OLD, "style": style, "scenes": [], "say": [], "lang": "vi", "theme": "vang"}
            self.assertEqual(app.digest(q), app.digest({k: v for k, v in q.items() if k != "lips"}))
            self.assertNotEqual(app.digest(q), app.digest({**q, "lips": True}))


class Shots(unittest.TestCase):
    def seen(self, shots, lines=LINES, says=SAYS):
        got = thoai.cover(vanhoc.arrange(vanhoc.clean({"cast": CAST, "scenes": [{"lines": lines, "shots": shots}]})["scenes"][0]["shots"], lines, {x["line"]: x["who"] for x in says}), lines, {x["line"]: x["who"] for x in says})
        for x in says:
            on = [s for s in got if s["line"] == x["line"]] or [[s for s in got if s["line"] < x["line"]][-1]]
            for s in on:
                self.assertTrue(thoai.shown(s, x["who"]), (x, s))
                if len(s["people"]) == 2 and s["view"] == "hai_nguoi":
                    left, right = sorted(s["people"], key=lambda p: p["x"])
                    self.assertEqual((left["face"], right["face"]), ("phai", "trai"))
                    self.assertGreater(right["x"] - left["x"], 20)
        return got

    def test_the_speaker_is_always_on_screen(self):
        back = shot(2, "hai_nguoi", people=("Chí Phèo",))
        back["people"][0]["pose"] = "quay_lung"
        for shots in ([shot(1)], [shot(1), shot(2, "vat", people=(), things=("bat_chao",)), shot(4, "rong", people=("Bá Kiến",))], [shot(1), back, shot(3, "can", people=("Chí Phèo",))], [shot(n, "can") for n in range(1, 6)]):
            got = self.seen(shots)
            self.assertGreater(len({s["view"] for s in got if s["line"] in (2, 3, 4)}), 1)

    def test_people_stand_still_while_talking(self):
        walk = shot(2, "hai_nguoi", people=("Chí Phèo", "Bá Kiến"))
        walk["people"][0]["pose"] = "di"
        self.assertNotIn("di", [p["pose"] for s in self.seen([shot(1), walk]) if s["line"] in (2, 3, 4) for p in s["people"]])

    def test_people_keep_their_side_and_narration_is_left_alone(self):
        shots = [shot(1), shot(5, "dam_dong", crowd={"kind": "viet", "many": 6, "mood": "so"})]
        got = self.seen(shots)
        sides = {(p["who"], p["face"]) for s in got if s["line"] in (2, 3, 4) for p in s["people"]}
        self.assertEqual(len(sides), 2)
        self.assertEqual([s["view"] for s in got if s["line"] == 5], ["dam_dong"])
        self.assertEqual(thoai.cover(shots, LINES, {}), shots)

    def test_a_person_alone_in_the_shot_keeps_their_side(self):
        alone = shot(1, "can", people=("Bá Kiến",))
        alone["people"][0].update(x=56, face="trai")
        got = thoai.cover([alone], ["Mời anh ngồi.", "Tôi đứng cũng được."], {1: "Bá Kiến", 2: "Chí Phèo"})
        self.assertEqual({p["who"]: p["face"] for s in got for p in s["people"]}, {"Bá Kiến": "trai", "Chí Phèo": "phai"})

    def test_changing_one_speaker_only_touches_that_line(self):
        s = film(shots=[shot(1), shot(3, "vat", people=(), things=("bat_chao",)), shot(5)])["scenes"][0]
        new = thoai.told_by(s, 2, "Bá Kiến", film()["cast"])
        self.assertEqual(new["says"][0], {"line": 2, "who": "Bá Kiến"})
        self.assertTrue(thoai.shown(next(x for x in new["shots"] if x["line"] == 2), "Bá Kiến"))
        self.assertEqual([x for x in new["shots"] if x["line"] != 2], s["shots"])
        self.assertEqual(thoai.told_by(new, 2, "", film()["cast"])["says"], SAYS[1:])


class Writing(unittest.TestCase):
    def test_script_mixes_narration_and_speech(self):
        said = {"lines": [{"who": "", "text": "Lão Hạc sang nhà ông giáo.", "quote": False}, {"who": "Chí Phèo", "text": '"Chí Phèo: Tôi đến đây."', "quote": False}, {"who": "Bá Kiến", "text": "Ai cho tao lương thiện?", "quote": True}, {"who": "Vện", "text": "Gâu.", "quote": False}, {"who": "Lý Cường", "text": "Đi ngay.", "quote": False}], "check": [], "say": []}
        plan = {"work": "T", "author": {}, "year": None, "question": "", "reflection": "", "place": "viet", "check": [], "cast": vanhoc.clean_cast(CAST), "chapters": [{"name": "A", "plot": "x" * 20, "minutes": 1}]}
        with patch.object(writer, "ask", return_value=said) as ask:
            got = vanhoc.narrate(plan, 0, {}, talk=True)
        self.assertIs(ask.call_args.args[3], thoai.TOLD)
        self.assertEqual(got["lines"], ["Lão Hạc sang nhà ông giáo.", "Tôi đến đây.", "Ai cho tao lương thiện?", "Lý Cường nói: Đi ngay."])
        self.assertEqual(got["says"], {2: "Chí Phèo", 3: "Bá Kiến"})
        self.assertIn("Ai cho tao lương thiện?", got["check"][0])
        scenes = vanhoc.split(got["lines"], [shot(1), shot(3)], {}, got["says"])
        self.assertEqual(scenes[0]["says"], [{"line": 2, "who": "Chí Phèo"}, {"line": 3, "who": "Bá Kiến"}])
        self.assertEqual(thoai.told(scenes[0])[1], "Chí Phèo nói: Tôi đến đây.")

    def test_choice_is_on_for_new_films_and_off_for_old_ones(self):
        self.assertTrue(app.NewProject().talk)
        self.assertFalse(tacpham.clean({**film(()), "book": {"work": "T"}})["book"]["talk"])


class Page(Base):
    def test_from_a_new_film_to_changing_who_speaks(self):
        p = self.new(talk=True)
        self.assertEqual(p["scenes"], [])
        voices = [c["voice"] for c in p["cast"]]
        self.assertEqual(len({*voices, p["voice"]}), 3)
        p = self.write()
        self.assertEqual(p["scenes"][0]["says"], [{"line": 2, "who": "Bá Kiến"}])
        got = self.call("PUT", f"/{self.pid}/scenes/0/lines/1/who", who="Chí Phèo")
        self.assertEqual(got["says"][0], {"line": 1, "who": "Chí Phèo"})
        p["scenes"][0] = got
        p["cast"][0]["voice"] = "Quốc Tuấn"
        saved = self.put(scenes=p["scenes"], cast=p["cast"])
        self.assertEqual((saved["scenes"][0], saved["cast"][0]["voice"]), (got, "Quốc Tuấn"))
        self.call("PUT", f"/{self.pid}/scenes/0/lines/99/who", 404, who="Chí Phèo")

    def test_hiding_the_speaker_by_hand_is_kept(self):
        self.new(talk=True); p = self.write()
        p["scenes"][0]["shots"] = [shot(1, "vat", people=(), things=("bat_chao",))]
        self.assertEqual([s["view"] for s in self.put(scenes=p["scenes"])["scenes"][0]["shots"]], ["vat"])

    def test_a_person_added_later_gets_a_voice(self):
        p = self.new(talk=True)
        p["cast"].append({"name": "Thị Nở", "looks": [{"sex": "nu", "outfit": "tu_than"}]})
        self.assertEqual(voice.VOICES[self.put(cast=p["cast"])["cast"][-1]["voice"]][0], "nữ")


class Film(unittest.TestCase):
    def test_lips_and_captions_follow_each_speaker(self):
        p = film()
        with patch.object(voice, "speak", spoken):
            _, tm = render.scene_audio(p, 0, "/tmp")
            _, bare = render.scene_audio(film(()), 0, "/tmp")
        self.assertNotIn("lips", bare)
        self.assertEqual(len(tm["lips"]), tm["frames"])
        busy = lambda n: any(tm["lips"][int(tm["starts"][n - 1] * 30) + 1:int(tm["ends"][n - 1] * 30)])
        self.assertEqual([busy(n) for n in range(1, 6)], [False, True, True, True, False])
        self.assertNotIn("Bá Kiến", render.srt(p, [tm]))
        self.assertIn("Bá Kiến: Anh Chí ngồi xuống đã.", tucat.told(p, list(zip(tm["starts"], tm["ends"], p["scenes"][0]["lines"]))))

    def test_changing_a_voice_keeps_the_drawn_parts_with_the_same_timing(self):
        p, tm = film(), [{"starts": [0] * 5, "ends": [1] * 5, "frames": 30}]
        before = vanhoc.part(p, tm, 0, 1)
        p["cast"][0]["voice"] = "Quốc Tuấn"
        self.assertEqual(vanhoc.part(p, tm, 0, 1), before)

    def test_other_styles_get_lips_only_when_asked(self):
        p = {**app.OLD, "lang": "vi", "say": [], "scenes": [{"lines": ["Xin chào các bạn."], "items": []}]}
        with patch.object(voice, "speak", spoken):
            self.assertNotIn("lips", render.scene_audio(p, 0, "/tmp")[1])
            self.assertTrue(any(render.scene_audio({**p, "lips": True}, 0, "/tmp")[1]["lips"]))
            self.assertNotIn("lips", render.scene_audio({**p, "lips": True, "host": "khong"}, 0, "/tmp")[1])


class Picture(test_stage.Stage):
    """Mượn trình duyệt của test_stage."""
    def test_mouth_moves_only_on_the_speaker(self):
        for f in ("nguoi", "vanhoc-but", "vanhoc-nguoi", "vanhoc-vat", "vanhoc-thu", "vanhoc"):
            self.page.add_script_tag(url=f"/stage/{f}.js")
        two = shot(1, "hai_nguoi", people=("Chí Phèo", "Bá Kiến"))
        tm = {"starts": [.5], "ends": [9], "frames": 300, "mouth": [0] * 150}
        got = self.page.evaluate("""([p, q, tm]) => {
          const pixels = (p, tm, t) => { const f = VanHoc.film(p, [tm], "ngang"); f.draw(t); return f.svg.getContext("2d").getImageData(0, 0, 1920, 1080).data; };
          const box = (a, b) => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) { const x = i / 4 % 1920, y = (i / 4 - x) / 1920; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, x1, y0, y1]; };
          const lips = v => ({ ...tm, lips: Array(300).fill(v) });
          return { moved: box(pixels(p, lips(0), 3), pixels(p, lips([.9, .1, 0, 0]), 3)), old: box(pixels(q, tm, 3), pixels(q, lips([.9, .1, 0, 0]), 3)) };
        }""", [film([{"line": 1, "who": "Chí Phèo"}], ["Tôi đây."], [two]), film((), ["Tôi đây."], [two]), tm])
        x0, x1, y0, y1 = got["moved"]
        self.assertTrue(10 < x1 - x0 < 110 and 10 < y1 - y0 < 110 and x1 < 960, got)
        self.assertEqual(got["old"][1], -1)  # hình không có lời thoại vẽ như cũ


for name in dir(test_stage.Stage):
    if name.startswith("test_"):
        setattr(Picture, name, None)


if __name__ == "__main__":
    unittest.main()
