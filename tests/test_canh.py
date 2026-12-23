"""Nơi và loại ma Việt Nam: chuẩn hoá kịch bản, khớp tên giữa các file, vẽ ra khác nhau."""
import itertools, json, re, sys, unittest
from pathlib import Path
from unittest.mock import patch
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
import bia, render, test_stage, writer
from test_story import TIMING, beat

NEW = ["dinh_lang", "gieng", "nghia_dia", "ben_do", "nha_co", "duong_tre"]
GHOSTS = ["", *writer.GHOSTS]
SCARE = {**TIMING, "scare": [3.3, 4.1, 5.3]}


def film(place="trong", ghost="", light="dem", weather="tanh", **more):
    cast = [{"name": "Lan", "look": "nu", "shirt": "do"}, {"name": "Ma", "look": "ma", "shirt": "trang", "ghost": ghost}]
    scene = {"place": place, "light": light, "weather": weather, "lines": ["a", "b"], "beats": [beat("Lan", pos=2), beat("Ma", pos=4)], **more}
    return {**writer.clean({"cast": cast, "scenes": [scene]}, "nguoi_que"), "style": "nguoi_que", "lang": "vi", "theme": "vang", "host": "nu", "art": {}}


class Script(unittest.TestCase):
    def test_only_ghosts_have_a_kind(self):
        cast = writer.clean_cast([{"name": "a", "look": "ma", "ghost": "ma_da"}, {"name": "b", "look": "nu", "ghost": "ma_da"}, {"name": "c", "look": "ma", "ghost": "rồng"}, {"name": "d", "look": "ma"}])
        self.assertEqual([c.get("ghost") for c in cast], ["ma_da", None, None, None])
        self.assertEqual(set(cast[3]), {"name", "look", "shirt", "voice"})  # kịch bản cũ giữ nguyên

    def test_walking_needs_a_long_place(self):
        does = {p: writer.clean_beats([beat("a", "di_bo")], {"a"}, 1, p)[0]["do"] for p in NEW}
        self.assertEqual([p for p in NEW if does[p] == "di_bo"], ["nghia_dia", "ben_do", "duong_tre"])

    def test_ai_is_told_about_every_place_and_ghost(self):
        prompt = writer.system_prompt("vi", "vua", "youtube", "gan_gui", "nguoi_que")
        for name in [*NEW, *writer.GHOSTS]:
            self.assertIn(name, prompt)
        self.assertEqual(writer.STORY["properties"]["cast"]["items"]["properties"]["ghost"]["enum"], [*writer.GHOSTS, ""])

    def test_names_match_the_page_and_the_stage(self):
        page, stage = [(Path(writer.__file__).parent / f).read_text() for f in ("static/app.js", "stage/story.js")]
        keys = lambda name: re.findall(r"(\w+): \"", re.search(rf"^const {name} = \{{(.*)\}};$", page, re.M)[1])
        self.assertEqual((keys("PLACES"), keys("GHOSTS")), (list(writer.PLACES), list(writer.GHOSTS)))
        for name in [*NEW, *writer.GHOSTS]:
            self.assertRegex(stage, rf"(?m)^    {name}[:(]")
        self.assertEqual(re.findall(r"\"(\w+)\"", re.search(r"OUTDOOR = \[(.*?)\]", stage)[1]), list(writer.OUTDOOR))

    def test_the_cover_gets_the_kind_of_ghost(self):
        p, seen = {**film(ghost="ma_xo"), "title": "t"}, []
        with patch.object(render, "_film", side_effect=lambda f, *a: seen.append(f) or 1 / 0), self.assertRaises(ZeroDivisionError):
            import tempfile
            with tempfile.TemporaryDirectory() as tmp:
                bia.draw(p, [{"text": "Góc nhà", "who": "Ma"}], Path(tmp))
        self.assertEqual(seen[0]["project"]["cast"][1]["ghost"], "ma_xo")
        with patch.object(writer, "ask", return_value={"covers": [{"text": "Góc nhà", "who": "Ma"}]}) as ask:
            bia.think(p, {})
        self.assertEqual([c.get("ghost") for c in json.loads(ask.call_args.args[1])["cast"]], [None, "ma_xo"])


class Picture(test_stage.Stage):
    """Mượn trình duyệt của test_stage. Mỗi khung hình thu về 48x48 điểm màu."""
    def shots(self, films, t, fmt="ngang"):
        wrong = []
        self.page.on("pageerror", lambda e: wrong.append(str(e)))
        got = self.page.evaluate("""([films, tm, t, fmt]) => films.map(p => { const x = Stage.scene(p, 0, fmt, tm), s = document.createElement("canvas"); s.width = s.height = 48; x.draw(t);
          const g = s.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(x.svg, 0, 0, 48, 48); return [...g.getImageData(0, 0, 48, 48).data]; })""", [films, SCARE, t, fmt])
        self.assertEqual(wrong, [])
        return got

    def apart(self, shots, least):
        for (i, a), (j, b) in itertools.combinations(enumerate(shots), 2):
            self.assertGreater(sum(abs(x - y) for x, y in zip(a, b)) / len(a), least, (i, j))

    def test_new_places_look_different(self):
        for fmt in ("ngang", "doc"):
            self.apart(self.shots([film(p, light="ngay") for p in [*NEW, "lang_que", "nha", "biet_thu", "trong"]], 1, fmt), 4)

    def test_light_and_weather_change_every_new_place(self):
        for p in NEW:
            day, night, rain = self.shots([film(p, light="ngay"), film(p), film(p, weather="mua")], 1)
            self.apart([day, night], 12)
            self.apart([night, rain], 1 if p != "nha_co" else .03)  # trong nhà chỉ thấy mưa qua cửa sổ

    def test_ghosts_look_different_in_the_scene_and_in_the_scare(self):
        films = [film(ghost=g, light="ngay") for g in GHOSTS]
        self.apart(self.shots(films, 1), 1)
        self.apart(self.shots(films, 4.7), 8)

    def test_scare_uses_the_ghost_of_the_scene(self):
        two = film(ghost="ma_troi"); two["cast"].insert(0, {"name": "Khác", "look": "ma", "shirt": "trang", "ghost": "ma_xo", "voice": ""})
        got, same, other = self.shots([two, film(ghost="ma_troi"), film(ghost="ma_xo")], 4.7); far = lambda a, b: sum(abs(x - y) for x, y in zip(a, b)) / len(a)
        self.assertLess(far(got, same), .1); self.assertGreater(far(got, other), 8)

    def test_a_frame_depends_only_on_its_time(self):
        for p, g in zip(NEW, [*GHOSTS, "ma_da"]):
            walk = film(p, g, "chieu", "giong", beats=[beat("Lan", "di_bo", 2), beat("Ma", "nga", 4), beat("Ma", "ngoi", 4, 2)])
            self.assertTrue(self.page.evaluate("""([p, tm]) => ["ngang", "doc"].every(f => { const x = Stage.film(p, [tm], f), at = t => { x.draw(t); return x.svg.toDataURL(); }, a = at(3.7); at(1); return a === at(3.7); })""", [walk, TIMING]), (p, g))


for name in dir(test_stage.Stage):
    if name.startswith("test_"):
        setattr(Picture, name, None)

if __name__ == "__main__":
    unittest.main()
