"""Kiểu Tóm tắt tác phẩm trên trang: dàn ý, nhân vật, lời kể từng chương, làm video, chuẩn bị đăng. AI là đồ giả, hàng việc chạy khi test bảo chạy."""
import json, os, sys, tempfile, unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch
os.environ.setdefault("VIDEO_TOOL_DATA", tempfile.mkdtemp())
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
import app, bia, nguoi, render, soat, tacpham, thoai, vanhoc, writer, youtube
from test_lich import Queue
from test_vanhoc import CAST, PLAN, SHOTS, TOLD, shot

QUOTA = "Tài khoản Claude trên máy chủ đã hết lượt dùng AI."


class Ai:
    """Trả lời theo loại câu hỏi. fail là số lượt còn trả lời được trước khi hết lượt dùng."""
    def __init__(self): self.plan, self.asked, self.fail = deepcopy(PLAN), [], None

    def __call__(self, system, user, cfg, schema):
        kind = {id(vanhoc.OUTLINE): "dan_y", id(vanhoc.TOLD): "loi", id(thoai.TOLD): "thoai", id(vanhoc.SHOTS): "hinh", id(vanhoc.WRONG): "soat", id(tacpham.ONE): "mot_hinh", id(tacpham.COVERS): "bia"}.get(id(schema), "khac")
        if self.fail is not None:
            if not self.fail: raise writer.WriterError(QUOTA)
            self.fail -= 1
        self.asked.append((kind, system, user))
        return deepcopy({"dan_y": self.plan, "loi": TOLD, "thoai": {**TOLD, "lines": [{"who": "Bá Kiến" if n == 1 else "", "text": x, "quote": False} for n, x in enumerate(TOLD["lines"])]}, "hinh": SHOTS, "soat": {"wrong": []}, "mot_hinh": {"shot": shot(9, "vat", "nen", (), ("bat_chao",))},
                         "bia": {"covers": [{"text": f"Vì sao {n}", "shot": shot(1, "can", "lang")} for n in "ABC"]}}[kind])

    def count(self, kind): return sum(k == kind for k, *_ in self.asked)
    def last(self, kind): return next(x for x in reversed(self.asked) if x[0] == kind)


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data, self.queue, self.ai = Path(tmp.name), Queue(), Ai()
        for p in (patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", SAMPLES=self.data / "mau", jobs={}, runner=self.queue), patch.object(writer, "ask", self.ai)):
            p.start(); self.addCleanup(p.stop)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")

    def call(self, method, path, want=200, **body):
        r = self.web.request(method, "/api/projects" + path, **({"json": body} if body or method == "PUT" else {})); self.assertEqual(r.status_code, want, r.text); return r.json()

    def new(self, **more):
        self.pid = self.call("POST", "", **{"style": "van_hoc", "work": "Chí Phèo", "minutes": 5, "voice": "Thiện Minh", "talk": False, **more})["id"]; self.queue.run(); return self.see()

    def see(self): return self.call("GET", "/" + self.pid)
    def put(self, want=200, **body): return self.call("PUT", "/" + self.pid, want, **body)
    def restart(self): app.jobs.clear(); self.queue.todo.clear()
    def write(self): self.call("POST", f"/{self.pid}/write"); self.queue.run(); return self.see()


class Outline(Base):
    def test_a_title_is_enough_and_the_outline_waits_for_the_user(self):
        p = self.new(); b = p["book"]
        self.assertEqual((p["step"], p["scenes"], p["job"]["state"], [k for k, *_ in self.ai.asked]), ("chon", [], "done", ["dan_y"]))
        self.assertEqual((b["work"], b["author"]["name"], b["minutes"], [c["name"] for c in b["chapters"]]), ("Chí Phèo", "Nam Cao", 5, ["Lò gạch", "Bát cháo", "Con dao"]))
        self.assertEqual((b["rights"]["state"], [(x["text"], x["done"]) for x in b["checks"]]), ("het_han", [("Năm in lần đầu", False)]))
        self.assertEqual([c["name"] for c in p["cast"]], [c["name"] for c in vanhoc.clean_cast(CAST)])

    def test_the_user_changes_the_outline_and_the_protection_notice_follows(self):
        p = self.new(); b = p["book"]; one, two, three = b["chapters"]
        self.put(book={**b, "author": {**b["author"], "died": None, "alive": True}, "chapters": [three, one, {"name": "Chương thêm", "plot": "", "minutes": 2}], "draft": [{"chapter": 1}], "redo": 9, "checks": [{**b["checks"][0], "done": True}]})
        b = self.see()["book"]
        self.assertEqual(([c["name"] for c in b["chapters"]], b["checks"][0]["done"], b["draft"], b["redo"]), (["Con dao", "Lò gạch", "Chương thêm"], True, [], 0))
        self.assertEqual(b["rights"]["state"], "con_han"); self.assertIn("có thể vẫn còn được bảo hộ", b["rights"]["note"])
        self.call("POST", f"/{self.pid}/write", 422); self.assertEqual(self.see()["step"], "chon")                  # chương thêm chưa có nội dung

    def test_wrong_requests_are_refused_in_words(self):
        for body in ({"work": " "}, {"work": "A", "platform": "shorts"}, {"work": "A", "minutes": 7}):
            self.call("POST", "", 422, style="van_hoc", **body)
        self.call("POST", "", 422, style="so_do", content="ngắn"); self.new()
        for path in ("cast", "translate", "mood", "reads"):
            self.call("POST", f"/{self.pid}/{path}", 422)

    def test_a_failed_outline_can_be_asked_again(self):
        self.ai.fail = 0; p = self.new(); self.assertEqual((p["step"], p["job"]["state"], p["job"]["message"]), ("dan_y", "failed", QUOTA))
        self.restart(); self.ai.fail = None; self.put(book={**p["book"], "work": "Chí Phèo của Nam Cao"}, content="Tư liệu dán thêm."); self.call("POST", f"/{self.pid}/outline"); self.queue.run()
        self.assertEqual((self.see()["step"], "Tư liệu dán thêm." in self.ai.last("dan_y")[2]), ("chon", True))


class Script(Base):
    def test_nothing_is_written_before_the_user_says_so_then_every_chapter_is(self):
        p = self.new(); self.put(cast=[{**p["cast"][0], "name": "Chí", "role": "Người bị đẩy vào tù"}, p["cast"][1]]); self.assertEqual(self.ai.count("loi"), 0)
        p = self.write(); self.assertEqual((p["step"], [c["name"] for c in p["cast"]], p["cast"][0]["role"], self.ai.count("dan_y")), ("", ["Chí", "Bá Kiến"], "Người bị đẩy vào tù", 1))
        self.assertEqual([s["heading"] for s in p["scenes"] if s["heading"]], ["Chí Phèo", "Chương 1: Lò gạch", "Chương 2: Bát cháo", "Chương 3: Con dao"])
        self.assertEqual(({s["chapter"] for s in p["scenes"]}, p["scenes"][0]["sub"], p["warnings"]), ({1, 2, 3}, "Nam Cao, 1941", [[]] * len(p["scenes"])))
        self.assertIn("Người bị đẩy vào tù", self.ai.last("loi")[2]); self.assertIn(("Người nhặt là ai", 1), [(x["text"], x["chapter"]) for x in p["book"]["checks"]])
        self.call("POST", f"/{self.pid}/write", 422)

    def test_running_out_of_quota_or_restarting_never_writes_a_chapter_twice(self):
        self.new(); self.ai.fail = 4; p = self.write()                                                                   # xong chương 1, hỏng khi chọn hình chương 2
        self.assertEqual((p["job"]["state"], p["job"]["message"], p["step"], p["scenes"], [d["chapter"] for d in p["book"]["draft"]]), ("failed", QUOTA, "viet", [], [1]))
        self.restart(); self.ai.fail = None; self.ai.asked = []; p = self.write()
        self.assertEqual((p["step"], self.ai.count("loi"), sorted({s["chapter"] for s in p["scenes"]}), p["book"]["draft"]), ("", 2, [1, 2, 3], []))

    def test_changing_the_outline_midway_keeps_only_what_still_fits(self):
        self.new(); self.ai.fail = 7; b = self.write()["book"]; self.assertEqual([d["chapter"] for d in b["draft"]], [1, 2]); self.ai.fail = None
        self.assertEqual([d["chapter"] for d in self.put(book={**b, "chapters": [b["chapters"][0], {**b["chapters"][1], "plot": "Thị Nở mang cháo sang."}, b["chapters"][2]]})["book"]["draft"]], [1])
        self.assertEqual(self.put(book={**b, "question": "Câu hỏi khác?"})["book"]["draft"], [])

    def test_one_chapter_is_rewritten_and_the_others_stay_word_for_word(self):
        self.new(); p = self.write(); old = p["scenes"]; b = p["book"]; self.put(book={**b, "checks": [{**x, "done": True} for x in b["checks"]]})
        fresh = {"lines": ["Thị Nở mang bát cháo sang.", "Hắn ăn và khóc."], "check": ["Bát cháo có hành không"], "say": []}
        with patch.dict(TOLD, fresh, clear=True):
            self.call("POST", f"/{self.pid}/chapters/2", plot="Thị Nở mang cháo hành sang cho hắn."); self.ai.fail = 1; self.queue.run()
            p = self.see(); self.assertEqual((p["scenes"], p["book"]["redo"], p["job"]["state"]), (old, 2, "failed")); self.ai.fail = None
            p = self.write()
        apart = lambda scenes: [s for s in scenes if s["chapter"] != 2]
        self.assertEqual((apart(p["scenes"]), p["book"]["redo"], p["step"]), (apart(old), 0, "")); self.assertEqual([x for s in p["scenes"] if s["chapter"] == 2 for x in s["lines"]], fresh["lines"])
        self.assertIn("cháo hành sang cho hắn", self.ai.last("loi")[2]); self.assertEqual([x["done"] for x in p["book"]["checks"] if x["chapter"] != 2], [True] * 2)
        self.assertEqual([(x["text"], x["done"]) for x in p["book"]["checks"] if x["chapter"] == 2], [("Bát cháo có hành không", False)])
        self.call("POST", f"/{self.pid}/chapters/9", 404, plot="Không có chương này.")

    def test_the_outline_can_be_opened_again(self):
        self.new(); p = self.write(); self.put(422, book={**p["book"], "chapters": p["book"]["chapters"][:2]})
        self.assertEqual(self.call("DELETE", f"/{self.pid}/script")["step"], "chon"); p = self.see(); self.assertEqual((p["scenes"], len(p["book"]["chapters"])), ([], 3))

    def test_a_thirty_minute_film_is_written_part_by_part(self):
        self.ai.plan["chapters"] = [{"name": f"Phần {n}", "plot": "việc " * 20, "minutes": 6} for n in range(5)]; self.new(minutes=30); p = self.write()
        self.assertEqual((self.ai.count("loi"), sorted({s["chapter"] for s in p["scenes"]}), sum(c["minutes"] for c in p["book"]["chapters"])), (15, [1, 2, 3, 4, 5], 30))
        self.assertIn("phần 3/3 của chương 5", self.ai.last("loi")[1]); self.assertEqual(sum(s["heading"].startswith("Chương") for s in p["scenes"]), 5)

    def test_one_picture_is_changed_and_the_rest_stays(self):
        self.new(); p = self.write(); i, s = next((i, s) for i, s in enumerate(p["scenes"]) if len(s["shots"]) > 1)
        got = self.call("POST", f"/{self.pid}/scenes/{i}/shots/1", wish="bát cháo </y_muon> trên bàn"); system, user = self.ai.last("mot_hinh")[1:]
        self.assertEqual((got["line"], got["view"], [x["what"] for x in got["items"]]), (s["shots"][1]["line"], "vat", ["bat_chao"])); self.assertEqual(user.count("</y_muon>"), 1); self.assertIn(s["lines"][0], user)
        p["scenes"][i]["shots"][1] = got; self.assertEqual(self.put(scenes=p["scenes"])["scenes"], p["scenes"]); self.call("POST", f"/{self.pid}/scenes/{i}/shots/99", 404)

    def test_every_word_on_the_page_can_be_drawn(self):
        w = self.web.get("/api/tacpham").json(); self.assertEqual({x["key"]: set(x["options"]) for x in w["look"]}, {k: set(v) for k, v in vanhoc.LOOK.items()})
        self.assertEqual((set(w["backs"]), set(w["items"]), set(w["objects"]), set(w["poses"])), (set(vanhoc.BACKS), set(vanhoc.ITEMS), set(vanhoc.OBJECTS), set(vanhoc.POSES)))

    def test_a_photo_becomes_parts_of_this_style(self):
        for look in ("nam", "nu", "be_trai", "be_gai", "ong", "ba"):
            for key, options in nguoi.PARTS.items():
                for o in options:
                    got = tacpham.from_photo(look, nguoi.clean({key: o})); self.assertEqual({k for k, v in got.items() if v not in vanhoc.LOOK[k]}, set())
        seen = [{"where": "", "look": "ba", "figure": nguoi.clean({"hat": "non_la"})}]
        with patch("app.anh.look", return_value=seen):
            self.assertEqual(self.web.post("/api/nguoi/anh", content=b"x").json(), seen)  # kiểu cũ nhận y như trước
            self.assertEqual(self.web.post("/api/nguoi/anh?style=van_hoc", content=b"x").json()[0]["parts"], tacpham.from_photo("ba", seen[0]["figure"]))
        got = tacpham.from_photo("ba", nguoi.clean({"hat": "non_la", "top": "ba_ba", "hair": "bui", "hair_color": "#EEEEEE", "top_color": "#6A5070"}))
        self.assertEqual(got, {"sex": "nu", "age": "gia", "build": "vua", "hair": "bui", "haircolor": "bac", "beard": "khong", "hat": "non_la", "hatc": got["hatc"], "outfit": "ao_ba_ba", "main": "tim", "sub": got["sub"]})
        stage = (render.ROOT / "stage/vanhoc-nguoi.js").read_text()
        for name, color in {**tacpham.HEX, **tacpham.HAIR}.items(): self.assertIn(f'{name}: "{color}"', stage)                 # màu so với ảnh đúng là màu sẽ vẽ


class Film(Base):
    """Bản dựng là đồ giả: _film ghi một file rỗng, giọng là khoảng lặng."""
    def setUp(self):
        super().setUp(); self.drawn = []; self.new(); self.p = self.write()

    def timings(self, p): return [{"starts": [.5 + 20 * k for k in range(len(s["lines"]))], "ends": [20 * (k + 1) for k in range(len(s["lines"]))], "frames": 600 * len(s["lines"])} for s in p["scenes"]]

    def draw(self, p, seen=None):
        def shoot(film, frames, fmt, work, progress):
            self.drawn.append(film["from"]); progress(.5); out = Path(work) / "a.mp4"; out.write_bytes(b""); return out
        self.drawn = []; work = self.data / "work"; work.mkdir(exist_ok=True)
        with patch.object(render, "_film", side_effect=shoot), patch.object(render.subprocess, "run"):
            render.draw(p, self.timings(p), "ngang", work, self.data / "hinh", lambda x: seen is not None and seen.append(round(x, 3)))
        return len(self.drawn)

    def test_a_changed_picture_redraws_one_segment(self):
        p = app.load(self.pid); starts, at = [], 0
        for s, tm in zip(p["scenes"], self.timings(p)): starts.append(at); at += tm["frames"] / 30
        first = self.draw(p); self.assertGreaterEqual(first, 3); self.assertIn(starts[next(i for i, s in enumerate(p["scenes"]) if s["chapter"] == 2)], self.drawn); self.assertEqual(self.draw(p), 0)
        p["scenes"][0]["shots"][0]["light"] = "dem"; seen = []; self.assertEqual(self.draw(p, seen), 1); self.assertGreater(seen[0], .3)          # đoạn có sẵn được tính là xong ngay
        two = [i for i, s in enumerate(p["scenes"]) if s["chapter"] == 2]; p["scenes"][two[-1]]["shots"][-1]["light"] = "chieu"; self.assertEqual(self.draw(p), 1)        # hình cuối chương không kéo theo chương sau
        p["cast"][1]["looks"][0]["main"] = "tim"; self.assertEqual(self.draw(p), 0 if not any(q["who"] == "Bá Kiến" for s in p["scenes"] for x in s["shots"] for q in x["people"]) else first)

    def build(self, act):
        def run(p, folder, formats, progress):
            act(progress)
            for f in formats: (folder / f"{f}.mp4").write_bytes(b"x")
            at, cues = 0, []
            for s, tm in zip(p["scenes"], self.timings(p)): cues += [(at + a, at + b, x) for a, b, x in zip(tm["starts"], tm["ends"], s["lines"])]; at += tm["frames"] / 30
            clock = lambda s: f"{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{int(s * 1000 % 1000):03}"
            (folder / "phu-de.srt").write_text("\n".join(f"{n}\n{clock(a)} --> {clock(b)}\n{x}\n" for n, (a, b, x) in enumerate(cues, 1))); return at
        with patch.object(render, "build", side_effect=run), patch.object(app, "make_covers"), patch.object(app, "check_start"):
            self.call("POST", f"/{self.pid}/render", formats=["ngang"]); self.queue.run()
        return self.see()

    def test_stopping_is_not_an_error_and_the_page_knows_it_can_go_on(self):
        def act(progress): progress(.3, "Đang vẽ hình"); self.call("POST", f"/{self.pid}/stop"); progress(.4, "Đang vẽ hình"); self.fail("phải dừng ở đây")
        p = self.build(act); self.assertEqual((p["job"]["state"], p["book"]["making"], p["videos"]), ("stopped", ["ngang"], {}))
        self.restart(); self.assertEqual(self.see()["book"]["making"], ["ngang"]); self.call("POST", f"/{self.pid}/stop", 409)
        p = self.build(lambda progress: None); self.assertEqual((p["job"]["state"], p["book"]["making"], list(p["videos"])), ("done", [], ["ngang"]))

    def test_time_left_follows_the_measured_speed(self):
        now = [0.0]; left = tacpham.Left(600, 1, clock=lambda: now[0]); first = left.tell(.0, True); self.assertGreater(first, 3000)
        left.tell(0, False); left.tell(.5, False); self.assertAlmostEqual(left.tell(.5, False), 300 * left.usual, delta=60)         # nửa phim có sẵn trên đĩa, không tính là tốc độ vẽ
        for k in range(1, 21): now[0] += 20; x = left.tell(.5 + k * .01, False)                                                       # vẽ 6 giây phim mất 20 giây
        self.assertAlmostEqual(x, 180 * 20 / 6, delta=90); self.assertIsNone(tacpham.Left(600, 1, True, lambda: 0).tell(.1, True))   # làm tiếp thì chờ biết còn mấy đoạn rồi mới báo

    def test_the_description_names_the_work_and_the_chapters(self):
        p = self.build(lambda progress: None); marks = p["videos"]["ngang"]["marks"]; sent = tacpham.about(app.load(self.pid), "ngang")
        self.assertEqual((marks[0], [name for _, name in marks]), ([0, "Lò gạch"], ["Lò gạch", "Bát cháo", "Con dao"])); self.assertTrue(marks[0][0] < marks[1][0] < marks[2][0])
        for x in ("Tác phẩm: Chí Phèo", "Tác giả: Nam Cao (1917-1951)", "0:00 Lò gạch", p["description"]): self.assertIn(x, sent)
        self.put(description="ă" * 3000); long = tacpham.about(app.load(self.pid), "ngang"); self.assertLess(len(long.encode()), 4900); self.assertIn("Con dao", long)
        seen = []; job = app.lich.Job(app.jobs, kind="post", state="running")
        with patch.object(app, "channel_of", return_value={"id": "K", "title": "Kênh", "scope": ""}), patch.object(app, "youtube_file", return_value={"client": {}, "plans": {}, "lists": {}, "channels": [], "episodes": {}}), patch.object(youtube, "upload", side_effect=lambda c, k, path, body, step: seen.append(body) or "vid"), patch.object(app, "dress"), patch.object(app, "tell_posted"):
            app.publish(self.pid, "ngang", app.Post(channel="K", privacy="private"), job)
        self.assertIn("0:00 Lò gạch", seen[0]["snippet"]["description"])

    def test_covers_are_drawn_in_this_style(self):
        p = app.load(self.pid); got = bia.think(p, {}); self.assertEqual([c["text"] for c in got], ["Vì sao A", "Vì sao B", "Vì sao C"])
        self.assertNotIn(p["book"]["chapters"][-1]["plot"], self.ai.last("bia")[2])                                                    # không lộ kết cục
        s = bia.scene(got[0], p); self.assertGreaterEqual(s["shots"][0]["people"][0]["x"], 60); self.assertEqual(bia.clean({"text": "A", "shot": None}, p)["text"], "A")

    def test_the_check_knows_the_style(self):
        p, asked = app.load(self.pid), []
        with patch.object(writer, "ask", side_effect=lambda s, u, c, k: asked.append(s) or {"items": []}): soat.check_content(p, {})
        self.assertIn("tóm tắt tác phẩm văn học", asked[0])


if __name__ == "__main__":
    unittest.main()
