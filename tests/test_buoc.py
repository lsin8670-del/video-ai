"""Bốn bước làm video kể chuyện: nội dung, nhân vật, kịch bản, video. AI là đồ giả, hàng việc chạy khi test bảo chạy."""
import json, os, re, sys, tempfile, unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch
os.environ.setdefault("VIDEO_TOOL_DATA", tempfile.mkdtemp())
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
import app, buoc, giong, goiy, lich, mau, nguoi, nhac, voice, writer
from test_lich import Queue

TEXT = "Linh về quê gặp bà Tư. Bà Tư đội nón lá, tóc bạc, kể chuyện Ma Da ở bến đò."
SAID = {**{k: "" for k in (*nguoi.PARTS, *nguoi.COLORS)}, "extras": []}
PEOPLE = [{"name": "Linh", "role": "Cô gái về thăm quê", "look": "nu", "ghost": "", **SAID}, {"name": "Bà Tư", "role": "Bà lái đò già", "look": "ba", "ghost": "", **SAID, "hat": "non_la", "hair_color": "#EEEEEE"},
          {"name": "Ma Da", "role": "Hồn ma dưới sông", "look": "ma", "ghost": "ma_da", **SAID}]
NAMES = [c["name"] for c in PEOPLE]


def scene(*who, lines=("Trời tối dần trên bến đò.",)):
    return {"place": "ben_do", "light": "dem", "weather": "tanh", "heading": "", "items": [], "source": "", "lines": list(lines), "beats": [{"who": w, "line": 1, "do": "dung", "pos": n + 1, "mood": "lo", "talk": False, "icon": ""} for n, w in enumerate(who)]}


def script(*scenes, **more):
    return {"title": "Bến đò", "description": "", "caption": "", "tags": [], "say": [], "scenes": list(scenes), **more}


class Ai:
    """Trả lời theo loại câu hỏi. scripts là hàng câu trả lời của người viết kịch bản, câu cuối dùng mãi. bad là các bước đang hỏng."""
    def __init__(self): self.people, self.scripts, self.plans, self.extra, self.lines, self.bad, self.asked = PEOPLE, [script(scene(*NAMES))], [], [[]], [], set(), []

    def __call__(self, system, user, cfg, schema):
        has = schema["properties"]
        kind = "doc" if schema is buoc.PEOPLE else "ten" if schema is buoc.NAMES else "sua" if schema is mau.TOLD else "dan_y" if "parts" in has else "dich" if schema in (writer.ABOUT, writer.SAID) else "y_tuong" if schema is goiy.IDEAS else "viet"
        self.asked.append((kind, system, user, schema))
        if kind in self.bad: raise writer.WriterError("Tài khoản Claude trên máy chủ đã hết lượt dùng AI.")
        take = lambda items: deepcopy(items.pop(0) if len(items) > 1 else items[0])
        if schema is writer.ABOUT: return {"title": "T", "description": "", "caption": "", "tags": [], "names": [x + " en" for x in json.loads(user)["nhan_vat"]], "terms": []}
        if kind == "dich": return {"say": [], "scenes": [{"n": s["n"], "heading": "", "source": "", "lines": ["Line."] * len(s["lines"]), "items": []} for s in json.loads(user)["can_dich"]]}
        if kind == "y_tuong": return {"ideas": [{"title": "Bến đò", "hook": "", "plot": TEXT}]}
        return {"doc": lambda: {"people": deepcopy(self.people)}, "ten": lambda: {"people": take(self.extra)}, "sua": lambda: {"lines": take(self.lines)}, "dan_y": lambda: take(self.plans), "viet": lambda: take(self.scripts)}[kind]()

    def count(self, kind): return sum(k == kind for k, *_ in self.asked)
    def last(self, kind): return next(x for x in reversed(self.asked) if x[0] == kind)


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data, self.queue, self.ai = Path(tmp.name), Queue(), Ai()
        for p in (patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", SAMPLES=self.data / "mau", jobs={}, runner=self.queue), patch.object(writer, "ask", self.ai), patch.object(nhac, "READY", False), patch.object(giong, "READY", False)):
            p.start(); self.addCleanup(p.stop)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")

    def call(self, method, path, want=200, **body):
        r = self.web.request(method, "/api/projects" + path, **({"json": body} if body or method == "PUT" else {})); self.assertEqual(r.status_code, want, r.text); return r.json()

    def new(self, **more):
        self.pid = self.call("POST", "", content=TEXT, style="nguoi_que", **more)["id"]; self.queue.run(); return self.see()

    def see(self): return self.call("GET", "/" + self.pid)
    def write(self): self.call("POST", f"/{self.pid}/write"); self.queue.run(); return self.see()
    def put(self, **body): return self.call("PUT", "/" + self.pid, **body)
    def restart(self): app.jobs.clear(); self.queue.todo.clear()


class Steps(Base):
    def test_characters_come_first_and_the_script_waits_for_the_user(self):
        p = self.new()
        self.assertEqual((p["step"], p["scenes"], self.ai.count("viet"), p["job"]["state"]), ("chon", [], 0, "done"))
        self.assertEqual([(c["name"], c["role"], c["look"]) for c in p["cast"]], [(c["name"], c["role"], c["look"]) for c in PEOPLE])
        linh, tu, ma = p["cast"]
        self.assertEqual((tu["figure"]["hat"], tu["figure"]["hair_color"], tu["figure"]["hair"], linh["figure"]["hair"]), ("non_la", "#EEEEEE", "bui", "dai"))
        self.assertEqual((ma["ghost"], "figure" in ma), ("ma_da", False)); self.assertEqual(len({c["shirt"] for c in p["cast"]}), 3); self.assertEqual(len({c["voice"] for c in p["cast"]} | {p["voice"]}), 4)
        lan = {**ma, "name": "Lan", "role": "Bạn của Linh", "look": "be_gai", "voice": ""}
        self.put(cast=[{**linh, "voice": "Mỹ Duyên", "figure": {**linh["figure"], "glasses": "tron"}}, lan]); self.restart()
        self.ai.scripts = [script(scene("Linh", "Lan"))]; got = self.write()
        self.assertEqual((got["step"], len(got["scenes"]), [c["name"] for c in got["cast"]]), ("", 1, ["Linh", "Lan"]))
        self.assertEqual((got["cast"][0]["figure"]["glasses"], got["cast"][0]["voice"], got["cast"][1]["voice"], self.ai.count("doc")), ("tron", "Mỹ Duyên", "", 1))
        _, system, user, schema = self.ai.last("viet")
        self.assertIn("Bạn của Linh", user); self.assertNotIn("Bạn của Linh", system); self.assertNotIn("cast", schema["properties"])
        self.assertEqual(schema["properties"]["scenes"]["items"]["properties"]["beats"]["items"]["properties"]["who"]["enum"], ["Linh", "Lan"])

    def test_errors_and_restarts_keep_everything(self):
        self.ai.bad = {"doc"}; p = self.new()
        self.assertEqual((p["job"]["state"], p["step"], p["content"]), ("failed", "doc", TEXT)); self.assertIn("hết lượt", p["job"]["message"])
        self.put(cast=[{"name": "Tự thêm", "look": "nam"}]); self.restart(); self.ai.bad = set()
        self.call("POST", f"/{self.pid}/cast"); self.restart(); self.assertEqual((self.see()["step"], len(self.see()["cast"])), ("doc", 1))
        self.call("POST", f"/{self.pid}/cast"); self.queue.run(); p = self.see(); self.assertEqual([c["name"] for c in p["cast"]], ["Tự thêm", *NAMES])
        self.put(cast=p["cast"][1:]); self.ai.bad = {"viet"}; bad = self.write()
        self.assertEqual((bad["job"]["state"], bad["step"], bad["cast"]), ("failed", "viet", p["cast"][1:]))
        self.ai.bad = set(); self.call("POST", f"/{self.pid}/write"); self.restart(); self.assertEqual((self.see()["step"], self.see()["cast"]), ("viet", bad["cast"]))
        self.assertEqual((self.write()["cast"], self.ai.count("doc")), (bad["cast"], 2))

    def test_new_content_is_read_again(self):
        first = self.new(); self.put(cast=[{**first["cast"][0], "look": "be_gai"}, first["cast"][1]])
        self.put(content="ngắn", want=422); self.put(content=TEXT + " Thêm ông Sáu."); self.ai.people = [PEOPLE[0], {**PEOPLE[1], "name": "Ông Sáu", "look": "ong"}]
        self.call("POST", f"/{self.pid}/cast"); self.queue.run(); p = self.see()
        self.assertEqual([(c["name"], c["look"]) for c in p["cast"]], [("Linh", "be_gai"), ("Ông Sáu", "ong")]); self.assertIn("ông Sáu", self.ai.last("doc")[2])

    def test_a_story_without_people_has_only_the_narrator(self):
        self.ai.people = []; self.assertEqual((self.new()["cast"], self.see()["step"]), ([], "chon"))
        self.ai.scripts = [script(scene("Ai đó")), script(scene())]; p = self.write()
        self.assertEqual((p["scenes"][0]["beats"], p["cast"], self.ai.count("viet")), ([], [], 2)); self.assertIn("chỉ có người dẫn truyện", self.ai.last("viet")[1])

    def test_other_ways_to_start(self):
        self.ai.scripts = [script({"kind": "tieu_de", "heading": "Mở", "lines": ["Câu."]})]
        self.pid = self.call("POST", "", content=TEXT, style="so_do")["id"]; self.queue.run(); p = self.see()
        self.assertEqual((len(p["scenes"]), self.ai.count("doc"), p["step"]), (1, 0, "")); self.call("POST", f"/{self.pid}/cast", 422)

    def test_changing_people_after_the_script(self):
        self.new(); p = self.write(); film = app.digest(app.load(self.pid)); linh, tu, ma = p["cast"]
        self.put(cast=[{**linh, "role": "Vai khác"}, tu, ma]); self.assertEqual(app.digest(app.load(self.pid)), film)  # chỉ đổi dòng giới thiệu thì video vẫn khớp
        new = [{**linh, "was": "Linh", "name": "Mai", "look": "be_gai"}, {**ma, "was": "Ma Da"}, {**tu, "name": "Bé Na", "was": ""}]
        got = self.put(cast=p["cast"], recast=new)
        self.assertEqual([(c["name"], c["look"]) for c in got["cast"]], [("Linh", "be_gai"), ("Bà Tư", "ba"), ("Ma Da", "ma")])  # hình đổi ngay, kịch bản cũ còn nguyên
        self.assertEqual(got["scenes"], p["scenes"]); self.restart(); self.assertEqual([c["name"] for c in self.see()["recast"]], ["Mai", "Ma Da", "Bé Na"])
        self.ai.bad = {"viet"}; bad = self.write(); self.assertEqual((bad["scenes"], len(bad["recast"])), (p["scenes"], 3))
        self.ai.bad = set(); self.ai.scripts = [script(scene("Mai", "Ma Da", "Bé Na"))]; got = self.write()
        self.assertEqual(([c["name"] for c in got["cast"]], got["recast"], "was" in got["cast"][0], got["cast"][0]["look"]), (["Mai", "Ma Da", "Bé Na"], None, False, "be_gai"))
        self.assertIsNone(self.put(cast=got["cast"], recast=None)["recast"])

    def test_writing_again_keeps_looks_voices_and_colours(self):
        self.new(); p = self.write(); mine = [{**c, "voice": v, "shirt": "tim"} for c, v in zip(p["cast"], ("Kim Thanh", "", "Adam"))]
        self.put(cast=mine); self.ai.scripts = [script(scene(*NAMES), cast=[{"name": "Linh", "look": "ong", "shirt": "do"}])]
        self.assertEqual(self.write()["cast"], mine)

    def test_a_translation_has_no_second_step(self):
        self.new(); p = self.write(); self.put(cast=[{**p["cast"][0], "voice": ""}, *p["cast"][1:]]); self.ai.bad = {"dich"}; first = self.pid
        self.pid = self.call("POST", f"/{first}/translate")["id"]; self.queue.run(); self.assertEqual((self.see()["step"], self.see()["job"]["state"]), ("dich", "failed"))
        (self.data / first).rename(self.data / "doi"); self.call("POST", f"/{self.pid}/write"); self.queue.run(); self.assertIn("Video gốc đã bị xoá", self.see()["job"]["message"]); (self.data / "doi").rename(self.data / first)
        self.ai.bad = set(); self.restart(); got = self.write()  # thử lại là dịch tiếp, không đọc lại từ đầu
        self.assertEqual(([c["name"] for c in got["cast"]], got["step"], self.ai.count("doc"), self.ai.count("viet")), ([n + " en" for n in NAMES], "", 1, 1))
        self.assertEqual([c.get("figure") for c in got["cast"]], [c.get("figure") for c in p["cast"]]); self.assertEqual((got["cast"][0]["voice"], voice.language(got["cast"][1]["voice"])), ("", "en"))

    def test_old_projects_open_where_they_were(self):
        def old(pid, **more):
            (self.data / pid).mkdir(); (self.data / pid / "project.json").write_text(json.dumps({"id": pid, "created": 1, "content": TEXT, "lang": "vi", "length": "vua", "theme": "vang", "style": "nguoi_que", "title": "", "description": "", "tags": [], "say": [], "videos": {}, "scenes": [], **more})); self.pid = pid; return self.see()
        done = writer.clean(script(scene("Lan"), cast=[{"name": "Lan", "look": "nu", "shirt": "do", "voice": "Mai Anh"}]), "nguoi_que")
        p = old("a" * 12, cast=done["cast"], scenes=done["scenes"]); self.assertEqual((p["step"], p["cast"], p["scenes"], p["recast"]), ("", done["cast"], done["scenes"], None))
        self.assertEqual((old("b" * 12)["step"], old("c" * 12, style="so_do")["step"]), ("doc", ""))


class Without(Base):
    """Video không chờ ai: của lịch và Viết luôn."""
    def test_the_planner_never_waits(self):
        app.store(self.data / "youtube.json", {"client": None, "channels": [{"id": "UC1", "title": "Kênh"}], "plans": {"UC1": {"topic": "Truyện ma", "style": "nguoi_que"}}})
        app.change_ideas("UC1", lambda items: items.append({"id": "x", "title": "Bến đò", "hook": "", "plot": TEXT, "made": "", "dropped": False, "at": 0}))
        with patch.object(app.planner, "now", lambda: self.now), patch.object(app.planner, "mine", {}):
            self.now = lich.datetime(2026, 12, 21, 8, tzinfo=lich.VN).timestamp(); app.planner.set("UC1", True, [0], "19:00"); self.now += 11 * 3600
            def go():
                for _ in range(2): app.planner.tick(); self.now += 600
                self.queue.run()
            self.ai.bad = {"doc"}; app.planner.tick(); self.queue.run(); [p] = app.every_project(); self.assertEqual((p["step"], p["scenes"]), ("doc", []))
            self.ai.bad = {"viet"}; go(); [p] = app.every_project(); self.assertEqual((p["step"], len(p["cast"])), ("viet", 3))
            self.ai.bad = set(); go()
        [p] = app.every_project(); self.assertEqual((len(p["scenes"]), self.ai.count("doc")), (1, 2))
        app.change_ideas("UC1", lambda items: items[0].update(made="")); self.queue.todo.clear(); app.jobs.clear()
        self.pid = self.web.post("/api/ideas/UC1/x/make").json()["id"]; self.queue.run(); self.assertEqual((self.see()["step"], self.see()["scenes"]), ("chon", []))  # người dùng bấm thì dừng ở nhân vật

    def test_samples_stop_only_when_asked(self):
        mid = "d" * 12; app.add_sample(mid, "Mẫu", ""); (self.data / "mau" / mid / "loi.json").write_text("[]")
        report = {"genre": next(iter(mau.GENRES)), "feel": next(iter(mau.FEELS)), "hook_kind": next(iter(mau.HOOKS)), "teller": next(iter(mau.TELLERS)), "talk": next(iter(mau.TALKS)), "end_kind": next(iter(mau.ENDS)), "tone": "ke_chuyen", "parts": [], "names": ["Linh"], "lang": "vi", "about": ""}
        ask = {k: v for k, v in app.LikeSample(lang="vi", wish="").model_dump().items() if k != "go"}
        app.change_sample(mid, lambda s: s.update(report=report, so={"per_minute": 5, "sentence": 0}, seconds=60, ask=ask, stories=[{"id": "s", "title": "Bến đò", "hook": "", "plot": TEXT, "made": ""}]))
        self.pid = self.web.post(f"/api/mau/{mid}/truyen/s").json()["id"]; self.queue.run(); self.assertEqual((self.see()["step"], self.ai.count("viet")), ("chon", 0))
        self.pid = app.make_like(mid, "s", True)["id"]; self.restart(); self.assertEqual(self.see()["step"], "doc")
        self.call("POST", f"/{self.pid}/cast"); self.queue.run(); self.assertEqual((len(self.see()["scenes"]), self.see()["cast"][0]["name"]), (1, "Linh"))


class Script(Base):
    CAST = writer.clean_cast([{k: c[k] for k in ("name", "role", "look", "ghost")} for c in PEOPLE])

    def make(self, length="vua", **more): return writer.write(TEXT, {}, length=length, style="nguoi_que", cast=self.CAST, **more)

    def test_a_wrong_cast_is_asked_again_then_refused(self):
        self.ai.scripts = [script(scene("Linh", "Ma Da", "Hùng")), script(scene("linh ", "BÀ TƯ", "Ma Da"))]; got = self.make()
        self.assertEqual([b["who"] for b in got["scenes"][0]["beats"]], NAMES); self.assertEqual(self.ai.count("viet"), 2)
        for word in ("Hùng", "Bà Tư"): self.assertIn(word, self.ai.last("viet")[2].split("</noi_dung>")[1])
        self.ai.scripts = [script(scene("Linh", "Bà Tư"))]
        with self.assertRaisesRegex(writer.WriterError, "Ma Da"): self.make()
        self.assertEqual(self.ai.count("viet"), 5); self.ai.bad = {"viet"}
        with self.assertRaisesRegex(writer.WriterError, "hết lượt"): self.make()
        self.assertEqual(self.ai.count("viet"), 6)  # hết lượt thì không hỏi dồn

    def test_long_scripts_use_everybody(self):
        plan = lambda *who: script(parts=[{"name": str(n), "plot": "việc xảy ra trong phần này", "who": list(w)} for n, w in enumerate(who)])
        for length in writer.LONG:
            self.ai.asked.clear(); self.ai.plans = [plan(["Linh"], ["Bà Tư"]), plan(["Linh"], ["Bà Tư", "Ma Da"])]
            self.ai.scripts = [script(scene("Linh")), script(scene("Bà Tư")), script(scene("Bà Tư", "Ma Da"))]; got = self.make(length)
            self.assertEqual((self.ai.count("dan_y"), self.ai.count("viet"), {b["who"] for s in got["scenes"] for b in s["beats"]}, got["cast"]), (2, 3, set(NAMES), self.CAST))
        self.ai.plans = [plan(["Linh"])]
        with self.assertRaisesRegex(writer.WriterError, "Ma Da"): self.make("p10")

    def test_other_names_in_the_words_are_rewritten(self):
        told = lambda line: script(scene(*NAMES, lines=[line]))
        self.new(); self.ai.scripts = [told("Linh gọi Hùng ra bến đò.")]; self.ai.extra = [[{"n": 2, "name": "Hùng"}], []]; self.ai.lines = [[{"n": 2, "text": "Linh gọi người bạn ra bến đò."}]]
        self.assertEqual(self.write()["scenes"][0]["lines"], ["Linh gọi người bạn ra bến đò."])
        self.ai.extra = [[{"n": 2, "name": "Hùng"}]]; self.ai.lines = [[{"n": 2, "text": "Hùng ơi, ra đây."}]]; p = self.write()
        self.assertEqual((p["job"]["state"], len(p["cast"]), p["scenes"][0]["lines"]), ("failed", 3, ["Linh gọi người bạn ra bến đò."])); self.assertIn("Hùng", p["job"]["message"])

    def test_plain_words_do_not_cost_a_question(self):
        got = lambda *lines: sorted({w for _, words in buoc.capitals(script(scene(lines=lines), title=""), self.CAST, "Linh ra bến đò. trời tối dần") for w in words})
        self.assertEqual(got("Trời tối dần. Linh gọi Bà Tư.", "Linh sợ Ma Da."), [])
        self.assertEqual(got("Linh gặp Hùng.", "Hỏi Trần Văn Tư đi."), ["Hùng", "Trần Văn Tư"])


class First(unittest.TestCase):
    def test_a_first_figure_fits_the_person(self):
        self.assertEqual(set(nguoi.FIRST), set(writer.LOOKS) - {"ma"})
        for look, own in nguoi.FIRST.items(): self.assertEqual({k: v for k, v in nguoi.first(look, SAID, "do").items() if k in own}, own, look)
        self.assertEqual(nguoi.first("nam", {**SAID, "hair": "rồng", "top_color": "red"}, "do")["top_color"], nguoi.SHIRTS["do"])
        page, stage = [(Path(app.__file__).parent / f).read_text() for f in ("static/app.js", "stage/story.js")]
        for text, name in ((page, "HEX"), (stage, "SHIRTS")): self.assertEqual(dict(re.findall(r'(\w+): "(#\w+)"', re.search(rf"const {name} = \{{(.*?)\}}", text)[1])), nguoi.SHIRTS)
        self.assertEqual([nguoi.near(c) for c in nguoi.SHIRTS.values()], list(nguoi.SHIRTS))

    def test_only_what_the_content_says(self):
        for word in ("mảng rỗng", "chuỗi rỗng", "không đặt tên mới"): self.assertIn(word, buoc.system_prompt("vi"))
        self.assertIn("không dấu", buoc.system_prompt("en"))


if __name__ == "__main__":
    unittest.main()
