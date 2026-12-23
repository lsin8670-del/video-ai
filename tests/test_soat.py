"""Soát video trước khi đăng: so lời, hình, tiếng, phụ đề, nội dung và hàng chờ. Whisper và AI được thay bằng câu trả lời soạn sẵn."""
import json, subprocess, sys, tempfile, threading, time, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app, render, shorts, soat, writer

A = "a" * 12
EN = ["The taxi slowed, then came to a stop in front of an old villa.", "Next to Minh sat Linh, 27, her best friend.", "She hugged her backpack tight, her eyes never leaving the road ahead.", "Thunder rumbled in the distance."]


def judge(heard, lines=EN, low=(), again=None, lang="en", say=()):
    """low: {câu: các cụm chữ Whisper không tin}. again: lời nghe lại, không nêu thì giống lần đầu."""
    low = dict(low)
    trust = [[.02 if n in low and (low[n] is True or w.strip(".,") in low[n]) else .9 for w in x.split()] for n, x in enumerate(lines)]
    cues = [(n * 5, n * 5 + 4, x) for n, x in enumerate(lines)]
    part = soat.parts(cues)
    todo = soat.doubts(lines, heard, trust, lang)
    got = {"n": 0, "heard": heard, "trust": trust, "again": {str(n): {"heard": (again or {}).get(n, heard), "trust": trust[n]} for n in todo}}
    found = soat.check_speech(part, {0: got}, {"lang": lang, "say": [{"word": w, "spoken": s} for w, s in say], "cast": [{"name": "Minh"}, {"name": "Linh"}]})
    return [(x["line"], x["level"]) for x in found]


class Speech(unittest.TestCase):
    def test_numbers_accents_and_names_are_not_mistakes(self):
        self.assertEqual(soat.words("Năm 2024, 26 tuổi", "vi"), "nam hai nghin khong tram hai muoi bon hai muoi sau tuoi".split())
        self.assertEqual(soat.words("In 2024, 1,500 people", "en"), "in twenty twenty four one thousand five hundred people".split())
        self.assertEqual(judge(" ".join(EN).replace("Minh sat Linh, 27", "Ming-Sat Ling twenty seven"), low={1: ["Minh", "Linh"]}), [])

    def test_whisper_mishearing_alone_is_not_enough(self):
        wrong = " ".join(EN).replace("villa", "filler room")
        self.assertEqual(judge(wrong), [])  # Whisper vẫn tin đúng từ trong kịch bản
        self.assertEqual(judge(wrong, low={0: ["villa"]}, again={0: EN[0]}), [])  # nghe lại riêng thì ra đúng

    def test_a_replaced_word_and_a_removed_sentence_are_found(self):
        self.assertEqual(judge(" ".join(EN).replace("villa", "hospital"), low={0: ["villa"]}, again={0: EN[0].replace("villa", "hospital")}), [(0, 2)])
        self.assertEqual(judge(" ".join([*EN[:2], EN[3]]), low={2: True}, again={2: ""}), [(2, 3)])
        self.assertEqual(judge(" ".join([*EN[:2], "She hugged her backpack tight.", EN[3]]), low={2: "her eyes never leaving the road ahead".split()}, again={2: "She hugged her backpack tight."}), [(2, 3)])

    def test_an_easy_word_does_not_hide_a_fault(self):
        """Whisper đoán được vài từ dễ dù không ai đọc, và có khi ngừng chép sớm dù câu vẫn được đọc."""
        rest = [w for w in EN[2].replace(",", "").replace(".", "").split() if w not in ("the", "her")]
        self.assertEqual(judge(" ".join([*EN[:2], EN[3]]), low={2: rest}, again={2: ""}), [(2, 3)])
        self.assertEqual(judge("", low={0: ["villa"]}, again={0: EN[0].replace("villa", "hospital")}), [(0, 2)])
        self.assertEqual(judge("", low={0: ["villa"]}, again={0: EN[0]}), [])

    def test_one_vietnamese_syllable_is_not_enough(self):
        said = "Chiếc taxi dừng hẳn trước một biệt thự cũ."
        self.assertEqual(judge(said.replace("Chiếc", "Các"), [said], low={0: ["Chiếc"]}, lang="vi"), [])
        self.assertEqual(judge(said.replace("biệt thự", "bệnh viện"), [said], low={0: ["biệt", "thự"]}, lang="vi"), [(0, 2)])
        self.assertEqual(judge("", ["Chạy!"], low={0: True}, lang="vi"), [(0, 3)])

    def test_a_line_with_only_a_name(self):
        self.assertEqual(judge(EN[0] + " Mean", [EN[0], "Minh!"], low={1: True}, again={1: "Mean"}), [])
        self.assertEqual(judge(EN[0], [EN[0], "Minh!"], low={1: True}, again={1: ""}), [(1, 3)])

    def test_parts_fit_what_whisper_hears_at_once(self):
        cues = [(n * 6, n * 6 + 5, "x") for n in range(20)] + [(200, 240, "quá dài"), (250, 255, "a" * 700), (260, 265, "b" * 400), (266, 271, "c" * 400)]
        got = soat.parts(cues)
        self.assertTrue(all(p["to"] - p["from"] < 30 for p in got))
        self.assertEqual([x["line"] for p in got for x in p["lines"]], [*range(20), 22, 23])
        self.assertEqual([x["line"] for x in got[-1]["lines"]], [23])


class Film(unittest.TestCase):
    LINES = [[.5, 5, "Câu một"], [5.3, 11, "Câu hai"], [17, 19, "Câu ba"]]

    def test_silence_counts_only_where_someone_should_speak(self):
        still = lambda a, b: [a <= n / 10 < b for n in range(200)]
        self.assertEqual([(x["level"], x["at"]) for x in soat.check_sound(-14, still(3, 9), [0] * 20, self.LINES)], [(3, 3)])
        self.assertEqual(soat.check_sound(-14, still(11, 17), [0] * 20, self.LINES), [])
        self.assertEqual(soat.check_sound(-14, still(1, 4.5), [0] * 20, self.LINES), [])

    def test_clipping_and_loudness(self):
        self.assertEqual([(x["level"], x["at"]) for x in soat.check_sound(-14.3, [], [0, 5, 900, 900, 900, 0, 70], self.LINES)], [(3, 2), (2, 6)])
        self.assertIn("nhỏ", soat.check_sound(-20, [], [], self.LINES)[0]["text"])

    def test_still_pictures(self):
        seen = {"black": [(10, 13)], "freeze": [(10, 16), (20, 26), (40, 50)]}
        at = lambda told, changes: [x["at"] for x in soat.check_picture(seen, told, changes)]
        self.assertEqual((at(True, []), at(False, []), at(False, [23])), ([10, 40], [10], [10, 20]))

    def test_length(self):
        ok = {"video": 20, "audio": 20}
        self.assertEqual(soat.check_length(ok, 20, self.LINES), [])
        self.assertEqual(len(soat.check_length({**ok, "audio": 12}, 20, self.LINES)), 1)
        self.assertEqual(len(soat.check_length({"video": 15, "audio": 15}, 20, self.LINES)), 1)
        self.assertEqual(soat.check_length({**ok, "audio": 0}, 20, self.LINES)[0]["text"], "Video không có tiếng.")

    def test_subtitles(self):
        found = lambda *lines, told=True: [(x["line"], x["text"].split(",")[0]) for x in soat.check_subs(lines, told, ["ngang", "doc"])]
        self.assertEqual(found(*self.LINES), [])
        self.assertEqual(found([0, 5, "Một"], [4, 8, "Hai"]), [(0, "Phụ đề câu này chồng lên câu sau.")])
        self.assertEqual(found([0, 1, "Một câu dài hơn ba mươi chữ trong một giây"])[0][1], "Phụ đề hiện 1.0 giây")
        self.assertEqual(len(found([0, 9, "a" * 60])), 1)
        self.assertEqual(found([0, 9, "a" * 60], told=False), [])

    def test_a_real_film_with_planted_faults(self):
        with tempfile.TemporaryDirectory() as tmp:
            film = Path(tmp) / "ngang.mp4"
            sound = "sine=f=300:r=48000:d=16,volume='if(between(t,3,8),0,if(between(t,11,13),40,1))':eval=frame"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=320x180:r=10:d=16,drawbox=c=black:t=fill:enable='between(t,5,8)'", "-f", "lavfi", "-i", sound, "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", str(film)], check=True)
            free = lambda: False
            loud, still, clipped = soat.hear_sound(film, free)
            self.assertAlmostEqual(len(still) / 10, 16, delta=.2)
            self.assertLess(loud, 0)
            got = {x["text"].split()[0]: x["at"] for x in soat.check_sound(-14, still, clipped, [[0, 16, "x"]])}
            self.assertAlmostEqual(got["Im"], 3, delta=.3)
            self.assertAlmostEqual(got["Tiếng"], 11, delta=1)
            (a, b), = soat.watch_film(film, free)["black"]
            self.assertAlmostEqual(a, 5, delta=.6)
            self.assertAlmostEqual(b, 8, delta=.6)
            with self.assertRaises(soat.Paused):
                soat.watch_film(film, lambda: True)

    def test_a_planned_scare_is_not_a_fault(self):
        """Chỗ giật mình của nhac.py: 0,8 giây lặng và tối, 1,2 giây hồn ma kèm tiếng lớn, 0,2 giây nghỉ. Ở đây tối đen hẳn và to bằng mức render cho phép."""
        with tempfile.TemporaryDirectory() as tmp:
            film = Path(tmp) / "ngang.mp4"
            dark = "testsrc=s=320x180:r=30:d=12,drawbox=c=black:t=fill:enable='between(t,5,5.8)+between(t,7,7.4)'"
            sound = "aevalsrc='if(between(t,5,5.8)+between(t,7,8.5),0,if(between(t,5.8,7),.5*sin(350*t)+.3*sin(5500*t),.3*sin(1900*t)))':s=48000:d=12"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", dark, "-f", "lavfi", "-i", sound, "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", str(film)], check=True)
            _, still, clipped = soat.hear_sound(film, lambda: False)
            self.assertEqual(len(soat.spans(still, .1, .6)), 2)
            self.assertEqual(soat.check_sound(-14, still, clipped, [[.5, 5, "Một"], [8.5, 12, "Hai"]]), [])
            self.assertEqual(soat.check_picture(soat.watch_film(film, lambda: False), True, [0, 8]), [])

    def test_two_still_pictures_are_not_one_frozen_picture(self):
        with tempfile.TemporaryDirectory() as tmp:
            film = Path(tmp) / "ngang.mp4"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "color=red:s=320x180:r=10:d=6,drawbox=c=white:w=100:h=100:t=fill:enable='gte(t,3)'", "-c:v", "libx264", "-preset", "ultrafast", "-force_key_frames", "1,3,5", str(film)], check=True)
            self.assertEqual([(round(a), round(b)) for a, b in soat.watch_film(film, lambda: False)["freeze"]], [(0, 3), (3, 6)])


class Content(unittest.TestCase):
    P = {"title": "T", "description": "", "lang": "en", "style": "nguoi_que", "covers": [{"text": "RUN"}], "scenes": [{"lines": ["One.", "Two."]}, {"lines": ["Three."]}]}

    def ask(self, *items):
        good = {"where": "canh", "scene": 1, "line": 1, "topic": "bao_luc", "level": 2, "why": "Tả kỹ.", "better": "Softer."}
        with patch.object(writer, "ask", return_value={"items": [{**good, **x} if isinstance(x, dict) else x for x in items]}) as self.asked:
            return [(x.get("where"), x.get("line"), x["level"]) for x in soat.check_content(self.P, {})]

    def test_places_are_checked(self):
        self.assertEqual(self.ask({"scene": 2}, {"scene": 2}, {"scene": 3}, {"line": 0}, {"scene": "1"}, {"topic": "la"}, {"level": 9}, {"why": " "}, "hỏng", {"where": "tieu_de", "scene": 0, "line": 0, "level": 3}), [(None, 2, 2), ("tieu_de", None, 3)])
        told = json.loads(self.asked.call_args.args[1])
        self.assertEqual((told["thumbnail_texts"], told["scenes"][1]), (["RUN"], {"scene": 2, "lines": [{"line": 1, "text": "Three."}]}))

    def test_no_answer_is_an_error(self):
        with patch.object(writer, "ask", return_value={}), self.assertRaises(writer.WriterError):
            soat.check_content(self.P, {})


class Page(unittest.TestCase):
    """Cả lượt soát qua máy chủ, phần nghe và xem phim được thay."""
    SRT = "1\n00:00:00,500 --> 00:00:02,000\nCâu một\n\n2\n00:00:02,300 --> 00:00:05,000\nCâu hai\n"

    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.data = Path(tmp.name); self.heard, self.silent = [], [True] * 60
        def listen(film, todo, lang, halt, keep):
            if halt(): raise soat.Paused
            self.heard.append(len(todo))
            for x in todo: keep({"n": x["n"], "heard": "Câu một câu hai", "trust": [[1, 1]] * 2, "again": {}})
        ai = lambda *a: {"items": [{"where": "canh", "scene": 2, "line": 1, "topic": "bao_luc", "level": 1, "why": "Tả kỹ.", "better": "Nhẹ hơn"}]}
        for p in (patch.multiple(app, DATA=self.data, jobs={}), patch.object(writer, "ask", ai), patch.object(render, "build", self.build), patch.object(app, "make_covers"),
                  patch.multiple(soat, listen=listen, probe=lambda f: {"video": 6, "audio": 6}, hear_sound=lambda f, halt: (-14, self.silent, [0]), watch_film=lambda *a: {"black": [], "freeze": []})):
            p.start(); self.addCleanup(p.stop)
        self.addCleanup(tmp.cleanup); self.addCleanup(self.rest)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")
        home = self.data / A; home.mkdir()
        app.store(home / "project.json", {"id": A, "created": 1, "content": "Nội dung.", "lang": "vi", "length": "vua", "theme": "vang", "style": "so_do", "title": "T", "description": "", "tags": [], "say": [], "scenes": [{"kind": "tieu_de", "heading": "a", "lines": ["Câu một"]}, {"kind": "tieu_de", "heading": "b", "lines": ["Câu hai"]}], "videos": {}})

    def build(self, p, home, formats, progress):
        for f in formats: (home / f"{f}.mp4").write_bytes(b"phim")
        (home / "phu-de.srt").write_text(self.SRT)
        return 6

    def rest(self):
        """Chờ hàng chờ chạy hết, kể cả lượt soát vừa xếp lại."""
        for _ in range(200):
            app.runner.submit(int).result()
            if not any(j["state"] == "running" for j in list(app.jobs.values())): return
        self.fail("Hàng chờ không cạn.")

    def call(self, path="", method="GET", body=None):
        r = self.web.request(method, f"/api/projects/{A}{path}", json=body); self.assertEqual(r.status_code, 200, r.text); return r.json()

    def film(self):
        self.call("/render", "POST", {"formats": ["ngang"]}); self.rest(); return self.call("/check")

    def test_a_new_film_is_checked_and_its_result_becomes_old(self):
        got = self.film()
        self.assertEqual((got["job"]["state"], got["last"]["old"]), ("done", False))
        self.assertEqual([(x["kind"], x["level"], x["scene"], x["at"]) for x in got["last"]["items"]], [("tieng", 3, 0, 0), ("noi_dung", 1, 1, 2.3)])
        self.web.put("/api/check", json={"auto": False})
        self.assertTrue(self.film()["last"]["old"])
        self.assertEqual(len(self.heard), 1)

    def test_items_marked_fine_stay_fine(self):
        one = self.film()["last"]["items"][0]
        self.assertTrue(self.call("/check/" + one["id"], "PUT", {"fine": True})["last"]["items"][0]["fine"])
        self.assertEqual([x["fine"] for x in self.film()["last"]["items"]], [True, False])
        self.assertEqual(self.web.put(f"/api/projects/{A}/check/la", json={"fine": True}).status_code, 404)

    def test_other_jobs_go_first(self):
        self.film(); gate, order = threading.Event(), []
        app.start("khac", "render", "", lambda job: gate.wait(5))
        self.call("/check", "POST"); self.call("/check", "POST")
        app.start("khac2", "render", "", lambda job: order.append(len(self.heard)))
        self.assertEqual(self.call()["job"]["state"], "done")  # đang soát vẫn sửa được video
        gate.set(); self.rest()
        self.assertEqual((order, len(self.heard)), ([1], 2))

    def test_ai_failure_keeps_the_rest(self):
        with patch.object(writer, "ask", side_effect=writer.WriterError("AI bận.")):
            got = self.film()["last"]
        self.assertEqual((len(got["items"]), got["notes"]), (1, ["Chưa soát được nội dung. AI bận."]))

    def test_old_projects_and_missing_films(self):
        self.assertEqual(self.call("/check"), {"auto": True, "job": None, "last": None})
        self.assertEqual(self.web.post(f"/api/projects/{A}/check").status_code, 422)

    def test_a_changed_script_still_points_at_the_right_scene(self):
        self.film(); scenes = self.call()["scenes"]
        self.call("", "PUT", {"scenes": [{**scenes[0], "lines": ["Câu mới"]}, *scenes]})
        self.assertEqual([x["scene"] for x in self.call("/check")["last"]["items"]], [1, 2])


if __name__ == "__main__":
    unittest.main()
