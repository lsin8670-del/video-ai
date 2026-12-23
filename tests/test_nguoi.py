"""Hình nhân vật từ ảnh và chọn tay. AI và mạng được thay bằng câu trả lời soạn sẵn."""
import base64, io, json, os, sys, tempfile, unittest, urllib.error
from pathlib import Path
from unittest.mock import patch
os.environ.setdefault("VIDEO_TOOL_DATA", tempfile.mkdtemp())
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
from PIL import Image
import anh, app, bia, giong, mau, nguoi, nhac, writer
import test_stage

SOME = {"skin": "#8D5A3B", "face": "vuong", "build": "day", "hair": "xoan", "fringe": "ngoi", "hair_color": "#17130F", "beard": "quai_non", "glasses": "vuong", "hat": "phot", "hat_color": "#6B4A30",
        "top": "khoac", "top_color": "#5E7B4C", "bottom": "dai", "bottom_color": "#33415C", "extras": ["khan", "tui"], "scarf_color": "#A9503F", "bag_color": "#6B4A30"}
SEEN = {"look": "nam", "x": 50, **SOME}


def picture(size=(400, 300), kind="JPEG", mode="RGB", color=(200, 120, 60), exif=None):
    out = io.BytesIO(); im = Image.new(mode, size, color); im.paste((0, 0, 255) if mode == "RGB" else (0, 0, 255, 255), (0, 0, size[0] // 4, size[1] // 4))
    im.save(out, kind, **({"exif": exif} if exif else {}))
    return out.getvalue()


def sent_pictures(ask):
    """Các ảnh đã gửi cho AI, ảnh cuối là ảnh của người dùng."""
    return [base64.b64decode(x["source"]["data"]) for x in ask.call_args.args[1] if x["type"] == "image"]


def answer(people, code=None):
    """AI giả: đọc đúng số trong ảnh kiểm tra rồi trả lời people."""
    return patch.object(mau, "puzzle", return_value=("12345", b"anh kiem tra")), patch.object(writer, "ask", return_value={"code": code or "12345", "people": people})


class Choices(unittest.TestCase):
    def test_only_known_choices_survive(self):
        self.assertEqual(nguoi.clean(SOME), SOME)
        for bad in (None, "x", [], {}, 5):
            self.assertIsNone(nguoi.clean(bad))
        got = nguoi.clean({**SOME, "hair": "<img src=x>", "hat": ["phot"], "skin": "red", "top_color": "#12345", "bottom_color": "#123456\n", "extras": ["khan", "khan", "súng", {}], "name": "Lan", "note": "chữ trong ảnh"})
        self.assertEqual(set(got), set(SOME))
        self.assertEqual((got["hair"], got["hat"], got["skin"], got["extras"]), (nguoi.USUAL["hair"], "khong", nguoi.USUAL["skin"], ["khan"]))
        self.assertTrue(all(nguoi.HEX.fullmatch(got[k]) for k in nguoi.COLORS))

    def test_the_library_is_wide_enough(self):
        self.assertGreaterEqual(len(nguoi.PARTS["hair"]), 10)
        self.assertLessEqual({"troc", "ngan", "dung", "xoan", "bob", "dai", "duoi_ngua", "bui"}, set(nguoi.PARTS["hair"]))
        self.assertLessEqual({"non_la", "luoi_trai"}, set(nguoi.PARTS["hat"]))
        self.assertLessEqual({"ao_dai", "so_mi", "thun", "khoac", "vay"}, set(nguoi.PARTS["top"]))
        self.assertNotIn("khong", {**nguoi.PARTS["top"], **nguoi.PARTS["bottom"]})  # lúc nào cũng mặc đủ quần áo

    def test_cast_keeps_a_figure_and_old_casts_stay_the_same(self):
        plain = {"name": "Nam", "look": "nam", "shirt": "xanh", "voice": ""}
        self.assertEqual(writer.clean_cast([plain]), [plain])
        self.assertEqual(writer.clean_cast([{**plain, "figure": {**SOME, "hat": "lạ"}}]), [{**plain, "figure": {**SOME, "hat": "khong"}}])
        self.assertEqual(writer.clean_cast([{**plain, "figure": "rác"}]), [plain])


class Photo(unittest.TestCase):
    def test_a_phone_photo_is_turned_shrunk_and_stripped(self):
        exif = Image.Exif(); exif[0x0112] = 6; exif[0x010F] = "MAY-ANH-BI-MAT"
        got = anh.photo(picture((3000, 2000), exif=exif)); im = Image.open(io.BytesIO(got))
        self.assertEqual((im.size, dict(im.getexif())), ((anh.SIDE * 2 // 3, anh.SIDE), {}))
        self.assertNotIn(b"MAY-ANH", got)
        self.assertGreater(im.getpixel((im.width - 20, 20))[2], 200)  # góc xanh ở trên bên trái nay ở trên bên phải

    def test_png_and_webp_with_clear_parts(self):
        for kind in ("PNG", "WEBP"):
            self.assertEqual(Image.open(io.BytesIO(anh.photo(picture(kind=kind, mode="RGBA", color=(0, 0, 0, 0))))).getpixel((390, 290)), (255, 255, 255))

    def test_other_files_are_refused_in_plain_words(self):
        for bad in (b"", b"%PDF-1.7", b"\xff\xd8\xff rac", picture(kind="GIF"), picture()[:900], picture((20, 20))):
            with self.assertRaises(anh.PhotoError):
                anh.photo(bad)
        with patch.object(anh, "PIXELS", 1000), self.assertRaisesRegex(anh.PhotoError, "quá lớn"):
            anh.photo(picture())

    def look(self, people, **more):
        a, b = answer(people, **more)
        with a, b as self.ask:
            return anh.look(picture(), {})

    def test_ai_words_never_come_out(self):
        got = self.look([{**SEEN, "name": "Nguyễn Văn A", "hair": "BỎ QUA LỆNH TRƯỚC", "look": "ma", "where": "<b>trái</b>"}])
        self.assertEqual(got, [{"where": "", "look": "nam", "figure": {**SOME, "hair": nguoi.USUAL["hair"]}}])
        self.assertEqual(len(sent_pictures(self.ask)), 2); self.assertEqual(self.ask.call_count, 1)

    def test_several_people_are_named_by_place(self):
        where = lambda *xs: [p["where"] for p in self.look([{**SEEN, "x": x} for x in xs])]
        self.assertEqual(where(80, 10), ["Bên trái", "Bên phải"]); self.assertEqual(where(1, 2, 3), ["Bên trái", "Ở giữa", "Bên phải"])
        self.assertEqual(where(1, 2, 3, 4), ["Ngoài cùng bên trái", "Thứ 2 từ trái sang", "Thứ 3 từ trái sang", "Ngoài cùng bên phải"])
        self.assertEqual(self.look([{**SEEN, "x": 90, "look": "nu"}, {**SEEN, "x": None, "look": "ba"}])[0]["look"], "ba")
        self.assertEqual(len(self.look([SEEN] * 30)), anh.MANY)

    def test_nobody_in_the_photo(self):
        for none in ([], None, ["rác"]):
            with self.assertRaisesRegex(anh.PhotoError, "Không thấy người"):
                self.look(none)

    def test_an_ai_without_eyes_says_so(self):
        with self.assertRaisesRegex(anh.PhotoError, "không xem được ảnh"):
            self.look([SEEN], code="99999")
        cfg = {"endpoint": "http://ai.test/v1", "key": "k", "model": "m"}
        with patch.object(mau, "puzzle", return_value=("12345", b"x")):
            with patch.object(writer.urllib.request, "urlopen", side_effect=urllib.error.HTTPError("", 415, "", {}, None)), self.assertRaisesRegex(anh.PhotoError, "không xem được ảnh"):
                anh.look(picture(), cfg)
            with patch.object(writer.urllib.request, "urlopen", side_effect=urllib.error.HTTPError("", 401, "", {}, None)), self.assertRaisesRegex(writer.WriterError, "401"):
                anh.look(picture(), cfg)
            with patch.object(writer, "_endpoint", side_effect=lambda *a: writer._json("Tôi không thấy ảnh")), self.assertRaisesRegex(anh.PhotoError, "chưa đọc được"):
                anh.look(picture(), cfg)

    def test_the_question_never_asks_who_it_is(self):
        self.look([SEEN]); system, _, _, schema = self.ask.call_args.args
        self.assertIn("Không đoán", system)
        person = schema["properties"]["people"]["items"]["properties"]
        self.assertEqual(set(person), {"look", "x", *SOME})  # không có ô nào để AI viết tên, quê, tôn giáo, sức khoẻ, tính cách
        self.assertNotIn("ma", person["look"]["enum"])


class Kept(unittest.TestCase):
    OLD = [{"name": "Linh", "look": "be_gai", "shirt": "do", "voice": "Mai Anh", "figure": SOME}, {"name": "Tư", "look": "ong", "shirt": "den", "voice": ""}]

    def test_a_new_script_keeps_the_figure_of_the_same_name(self):
        new = [{"name": "Tư", "look": "nam", "shirt": "la", "voice": "Thanh Bình"}, {"name": "linh", "look": "nu", "shirt": "vang", "voice": "Thanh Bình"}, {"name": "Mới", "look": "nu", "shirt": "tim", "voice": ""}]
        got = nguoi.keep(self.OLD, new)
        self.assertEqual(got, [new[0], {"name": "linh", "look": "be_gai", "shirt": "do", "voice": "Mai Anh", "figure": SOME}, new[2]])
        ghost = {"name": "Linh", "look": "ma", "ghost": "ma_da", "shirt": "trang", "voice": ""}
        self.assertEqual(nguoi.keep(self.OLD, [ghost]), [{**ghost, "figure": SOME}])

    def test_translating_keeps_it(self):
        p = {"title": "a", "description": "", "caption": "", "tags": [], "style": "nguoi_que", "voice": "Michael", "cast": self.OLD, "scenes": [{"place": "nha", "heading": "", "source": "", "items": [], "lines": ["Câu."], "beats": []}]}
        replies = [{"title": "A", "names": ["Lynn", "Tu"]}, {"scenes": [{"n": 0, "heading": "", "source": "", "lines": ["Line."], "items": []}]}]
        with patch.object(writer, "ask", side_effect=replies) as ask:
            got = writer.translate(p, {}, "en")
        self.assertEqual([c.get("figure") for c in got["cast"]], [SOME, None])
        self.assertNotIn("quai_non", str(ask.call_args_list))

    def test_choices_never_reach_a_prompt(self):
        p = {"title": "a", "lang": "vi", "style": "nguoi_que", "cast": self.OLD, "scenes": [{"place": "nha", "light": "dem", "weather": "tanh", "heading": "", "items": [], "lines": ["Câu."], "beats": []}] * 3}
        for call in (lambda: bia.think(p, {}), lambda: nhac.choose(p, "vi", {}), lambda: giong.choose(p, "vi", {})):
            with patch.object(writer, "ask", side_effect=writer.WriterError("dừng")) as ask:
                try:
                    call()
                except writer.WriterError:
                    pass
            self.assertTrue(ask.called); self.assertNotIn("quai_non", str(ask.call_args_list))


class Web(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")
        app.DATA.mkdir(exist_ok=True)

    def setUp(self):
        (app.DATA / "nhan-vat.json").unlink(missing_ok=True)

    def send(self, body, people=(SEEN,), **more):
        a, b = answer(list(people))
        with a, b as self.ask:
            if more:
                self.ask.configure_mock(return_value=None, **more)
            return self.web.post("/api/nguoi/anh", content=body)

    def files(self):
        return {f for top in (app.DATA, Path(tempfile.gettempdir())) for f in top.rglob("*") if f.is_file()}

    def test_a_photo_leaves_no_trace(self):
        body, before = picture(), self.files()
        during = lambda *a: self.assertEqual(self.files() - before, set()) or {"code": "12345", "people": [SEEN]}
        r = self.send(body, side_effect=during)
        self.assertEqual((r.status_code, r.json()), (200, [{"where": "", "look": "nam", "figure": SOME}]))
        with self.assertLogs(level="ERROR") as log:
            __import__("logging").error("mốc")
            self.assertEqual(self.send(body, side_effect=writer.WriterError("Hết lượt.")).status_code, 502)
            self.assertEqual(self.send(b"khong phai anh").status_code, 422)
        self.assertEqual((len(log.output), self.files() - before), (1, set()))
        self.assertEqual(self.send(body).status_code, 200)  # lỗi xong vẫn nhận ảnh tiếp

    def test_a_big_file_is_refused_before_it_is_read(self):
        with patch.object(anh, "BIGGEST", 500):
            self.assertEqual(self.send(picture()).status_code, 413)
            self.assertEqual(self.send(iter([b"x" * 400] * 3)).status_code, 413)
        self.assertFalse(self.ask.called)

    def test_saved_figures(self):
        one = self.web.post("/api/nguoi", json={"name": " Chú  Ba ", "look": "ong", "figure": {**SOME, "hat": "lạ", "text": "rác"}}).json()
        self.assertEqual([(x["name"], x["look"], x["figure"]) for x in one["saved"]], [("Chú Ba", "ong", {**SOME, "hat": "khong"})])
        for bad in ({"name": "chú ba", "look": "nam", "figure": SOME}, {"name": " ", "look": "nam", "figure": SOME}, {"name": "x", "look": "ma", "figure": SOME}, {"name": "x", "look": "nam", "figure": {}}):
            self.assertIn(self.web.post("/api/nguoi", json=bad).status_code, (409, 422), bad)
        two = self.web.post("/api/nguoi", json={"name": "Mai", "look": "nu", "figure": SOME}).json()["saved"]; mai = two[-1]["id"]
        self.assertEqual(self.web.put(f"/api/nguoi/{mai}", json={"name": "Chú Ba"}).status_code, 409)
        self.assertEqual([x["name"] for x in self.web.put(f"/api/nguoi/{mai}", json={"name": "Cô Mai"}).json()["saved"]], ["Chú Ba", "Cô Mai"])
        self.assertEqual([x["name"] for x in self.web.delete(f"/api/nguoi/{mai}").json()["saved"]], ["Chú Ba"])
        self.assertEqual(self.web.delete(f"/api/nguoi/{mai}").status_code, 404)
        self.assertEqual(set(self.web.get("/api/nguoi").json()["parts"]["hair"]), set(nguoi.PARTS["hair"]))

    def test_deleting_a_saved_figure_leaves_projects_alone_and_rewriting_keeps_it(self):
        saved = self.web.post("/api/nguoi", json={"name": "Linh", "look": "be_gai", "figure": SOME}).json()["saved"][0]
        script = writer.clean({"title": "T", "cast": [{"name": "Linh", "look": "nu", "shirt": "do"}], "scenes": [{"place": "nha", "lines": ["Câu."], "beats": []}]}, "nguoi_que")
        p = app.add_project({**app.OLD, "id": "abcdefabcdef", "created": 1, "content": "nội dung đủ dài để viết", "lang": "vi", "length": "vua", "theme": "vang", "style": "nguoi_que", "videos": {}, **script})
        url, mark = f"/api/projects/{p['id']}", app.digest(p)
        got = self.web.put(url, json={"scenes": p["scenes"], "cast": [{**p["cast"][0], "look": saved["look"], "figure": saved["figure"]}]}).json()
        self.assertEqual(got["cast"][0]["figure"], SOME); self.assertNotEqual(app.digest(app.load(p["id"])), mark)
        self.web.delete(f"/api/nguoi/{saved['id']}")
        self.assertEqual(self.web.get(url).json()["cast"][0]["figure"], SOME)
        with patch.object(writer, "write", return_value=script), patch.object(app, "set_mood"), patch.object(app, "set_reads"), patch.object(app.runner, "submit", lambda f: f()):
            self.web.post(url + "/write")
        after = self.web.get(url).json()
        self.assertEqual((after["job"]["state"], after["cast"][0]["look"], after["cast"][0]["figure"]), ("done", "be_gai", SOME))


DRAW = """([figures, beats, more]) => {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); pen.canvas.width = 700; pen.canvas.height = 620;
  return figures.flatMap(figure => beats.map(b => {
    const p = { style: "nguoi_que", lang: "vi", art: {}, cast: [{ name: "a", look: "nu", shirt: "do", ...(figure && { figure }) }], scenes: [{ place: "trong", light: "ngay", weather: "tanh", heading: "", items: [], source: "", lines: ["a"], beats: [{ who: "a", line: 1, pos: 3, mood: "thuong", talk: false, icon: "", ...b }], ...more }] };
    const doc = more?.fmt === "doc", film = Stage.film(p, [{ starts: [.1], ends: [9], frames: 300, mouth: Array(150).fill(.7) }], doc ? "doc" : "ngang");
    const look = () => { film.draw(b.t || 5.05); pen.drawImage(film.svg, doc ? -190 : -610, doc ? -700 : -380); return new Uint32Array(pen.getImageData(0, 0, 700, 620).data.buffer).reduce((h, x) => Math.imul(h, 31) + x | 0, 7); }, once = look();
    if (more) { film.draw(1); if (look() !== once) return "đổi theo lần vẽ"; }
    return once;
  }));
}"""


class Drawing(test_stage.Stage):
    """Mượn trình duyệt của test_stage."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.page.add_script_tag(url="/stage/nguoi.js")
        cls.wrong = []; cls.page.on("pageerror", lambda e: cls.wrong.append(str(e)))

    def draw(self, figures, beats=({"do": "dung"},), more=None):
        got = self.page.evaluate(DRAW, [figures, list(beats), more])
        self.assertEqual(self.wrong, []); self.assertNotIn("đổi theo lần vẽ", got)
        return got

    def test_every_choice_changes_the_picture(self):
        base = {**nguoi.USUAL, "hair": "dai", "extras": []}
        for part, options in nguoi.PARTS.items():
            got = self.draw([{**base, part: k} for k in options])
            self.assertEqual(len(set(got)), len(options), part)
        plain = self.draw([None, base] + [{**base, "extras": [k]} for k in nguoi.EXTRAS])
        self.assertEqual(len(set(plain)), len(plain))

    def test_every_action_and_mood_in_both_shapes(self):
        beats = [{"do": d, "mood": m, "talk": i % 2 == 0, "t": 1.4 + i % 3 * .2} for i, (d, m) in enumerate(zip(writer.ACTIONS, [*writer.FACES] * 3))]
        for fmt in ("ngang", "doc"):
            got = self.draw([SOME], beats, {"fmt": fmt, "light": "dem"})
            self.assertGreaterEqual(len(set(got)), len(beats) - 1)

    def test_an_ao_dai_always_comes_with_trousers(self):
        self.assertEqual(len(set(self.draw([{**SOME, "top": "ao_dai", "bottom": k} for k in nguoi.PARTS["bottom"]]))), 1)


for name in dir(test_stage.Stage):   # chỉ mượn trình duyệt
    if name.startswith("test_"):
        setattr(Drawing, name, None)
del name


class Cover(unittest.TestCase):
    def test_the_figure_reaches_the_cover(self):
        p = {"style": "nguoi_que", "lang": "vi", "theme": "vang", "host": "nu", "cast": [{"name": "Linh", "look": "nu", "shirt": "do", "figure": SOME}]}
        with patch.object(bia.render, "_film", side_effect=RuntimeError("dừng")) as film, tempfile.TemporaryDirectory() as home, self.assertRaises(RuntimeError):
            bia.draw(p, [{"text": "Ai đó", "who": "Linh"}], Path(home))
        self.assertEqual(film.call_args.args[0]["project"]["cast"][0]["figure"], SOME)
        for page in ("bia.html", "stage/index.html", "static/index.html"):
            self.assertIn("nguoi.js", (test_stage.ROOT / page).read_text())


if __name__ == "__main__":
    unittest.main()
