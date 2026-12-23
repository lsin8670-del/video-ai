"""Cách đọc từng câu: chuẩn hoá, AI chọn, xử lý tiếng, khớp giờ với hình và phụ đề, trang web."""
import hashlib, json, sys, tempfile, time, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
import app, buoc, giong, nhac, render, shorts, voice, writer
from test_nhac import CAST, LINE, db, rms, scene, story
from voice import SR


def said(seconds=2.4, f=140):
    """Giọng giả: nguyên âm có thanh, xen phụ âm xì và chỗ ngắt."""
    t = np.arange(int(seconds * SR)) / SR
    tone = sum(np.sin(2 * np.pi * f * n * t) / (1 + abs(f * n - 600) / 200) for n in range(1, 30))
    hiss = np.diff(np.random.default_rng(1).standard_normal(len(t) + 1)) * .3
    part = (t * 2.5 % 1)
    x = np.where(part < .7, tone, np.where(part < .85, hiss, 0))
    return x * .1 / rms(x)


def pitch(a):
    """Tần số giọng và độ rõ của dây thanh ở giữa nguyên âm đầu."""
    x = a[int(.08 * SR):int(.2 * SR)]
    c = np.correlate(x, x, "full")[len(x) - 1:] / np.dot(x, x)
    at = np.argmax(c[SR // 400:SR // 80]) + SR // 400
    return SR / at, float(c[at])


class Script(unittest.TestCase):
    def test_only_real_choices_are_kept(self):
        wish = [{"line": 3, "how": "buon"}, {"line": 1, "how": "thi_tham", "rest": True}, {"line": 2, "how": "hat", "rest": True}, {"line": 3, "how": "run"}, {"line": 9, "how": "buon"}, {"line": 2}, "x", {"line": "1", "how": "buon"}]
        got = writer.clean({"cast": CAST, "scenes": [scene(), scene(reads=wish), scene(reads=[{"line": 1, "rest": True}])]}, "nguoi_que")["scenes"]
        self.assertEqual(got[1]["reads"], [{"line": 1, "how": "thi_tham", "rest": False}, {"line": 2, "how": "", "rest": True}, {"line": 3, "how": "buon", "rest": False}])
        self.assertEqual([("reads" in s) for s in got], [False, True, False])  # kịch bản cũ không thêm mục nào


class Choose(unittest.TestCase):
    def ask(self, rows, scenes=10):
        got = [scene() for _ in range(scenes)]
        with patch.object(writer, "ask", return_value={"reads": rows}) as ask:
            giong.choose({"title": "T", "cast": CAST, "scenes": got}, "vi", {})
        self.assertIn(LINE, ask.call_args.args[1])
        return {(n, r["line"]): (r["how"], r["rest"]) for n, s in enumerate(got, 1) for r in s.get("reads", [])}

    def test_most_lines_stay_normal(self):
        every = [{"scene": s, "line": n, "how": "thi_tham" if n == 1 else "run", "rest": True} for s in range(1, 11) for n in (1, 2, 3)]
        got = self.ask(every)
        hows = [h for h, _ in got.values() if h]
        self.assertLessEqual(len(hows), 30 * giong.MOST)
        self.assertLessEqual(hows.count("thi_tham"), 30 * giong.WHISPERS)
        self.assertTrue(0 < sum(r for _, r in got.values()) <= 30 * giong.RESTS)

    def test_bad_rows_are_ignored(self):
        self.assertEqual(self.ask([{"scene": 99, "line": 1, "how": "run"}, {"scene": 2, "line": 8, "how": "run"}, {"scene": 2, "line": 2, "how": "la"}, None, {"scene": 3, "line": 2, "how": "buon", "rest": False}]), {(3, 2): ("buon", False)})
        self.assertEqual(self.ask(None), {})


class Sound(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a = said()
        cls.made = {h: giong.shape(cls.a, h, "vi") for h in giong.HOWS}

    def test_each_way_changes_what_it_should(self):
        f0, clear = pitch(self.a)
        long = {h: len(x) / len(self.a) for h, x in self.made.items()}
        self.assertLess(long["don_dap"], .9)
        self.assertGreater(long["buon"], 1.05)
        self.assertGreater(long["cham"], 1.1)
        self.assertLess(pitch(self.made["thi_tham"])[1], clear * .75)
        self.assertLess(pitch(self.made["buon"])[0], f0 * .98)
        self.assertLess(abs(pitch(self.made["cham"])[0] / f0 - 1), .02)

    def test_levels_and_peaks_hold(self):
        for h, x in self.made.items():
            self.assertTrue(np.isfinite(x).all(), h)
            self.assertLess(np.abs(x).max(), .96, h)
            self.assertTrue(-5 < db(x, self.a) < 1, (h, db(x, self.a)))
            np.testing.assert_array_equal(x, giong.shape(self.a, h, "vi"))

    def test_whisper_keeps_the_shape_of_the_mouth(self):
        """Độ to theo thời gian và theo dải tần vẫn đi cùng câu gốc, nên vẫn nghe ra chữ."""
        def bands(x):
            s = np.abs(np.fft.rfft(x[:len(x) // 1200 * 1200].reshape(-1, 1200) * np.hanning(1200), axis=1)) ** 2
            return np.log(np.stack([s[:, a:b].sum(1) for a, b in ((10, 20), (20, 40), (40, 80), (80, 160))], 1) + 1e-3)
        a, b = bands(self.a), bands(giong._whisper(self.a, "vi"))
        self.assertGreater(np.corrcoef(a.ravel(), b.ravel())[0, 1], .7)


class Cache(unittest.TestCase):
    def test_old_lines_are_reused_and_each_way_is_made_once(self):
        with tempfile.TemporaryDirectory() as d, patch.object(voice, "_generate", side_effect=lambda *a: said()) as make:
            old = Path(d) / (hashlib.sha256("vi\0Mai Anh\0Một câu".encode()).hexdigest()[:24] + ".wav")
            read = lambda how, name="Mai Anh": giong.speak(d, "Một câu", voice.language(name), name, {}, how)
            read("")
            self.assertTrue(old.exists())
            first = read("buon")
            np.testing.assert_array_equal(read("buon"), first)
            self.assertEqual(make.call_count, 1)                       # giọng Việt: chỉnh từ chính câu đã đọc
            read("buon", "Michael")
            self.assertLess(make.call_args.args[3], .95)               # giọng Anh: dùng tốc độ có sẵn của Kokoro
            giong.forget(d, "Một câu", "vi", "Mai Anh", {})
            self.assertFalse(old.exists())
            before = make.call_count
            read("buon")
            self.assertEqual(make.call_count, before + 1)


class Film(unittest.TestCase):
    READS = [{"line": 1, "how": "thi_tham", "rest": False}, {"line": 2, "how": "don_dap", "rest": False}, {"line": 3, "how": "", "rest": True}]

    def film(self, d, reads=READS, **more):
        p = story([scene(tune="u_am", reads=reads)], **more)
        with patch.object(voice, "_generate", side_effect=lambda *a: said()):
            return p, *render.scene_audio(p, 0, d)

    def test_times_mouth_subtitles_and_music_follow_the_voice(self):
        with tempfile.TemporaryDirectory() as d:
            p, clip, tm = self.film(d, feel=True)
            _, off, plain = self.film(d)
            self.assertAlmostEqual(tm["starts"][2] - tm["ends"][1], render.GAP * giong.HOWS["don_dap"]["gap"] + giong.REST, 3)
            self.assertAlmostEqual(plain["starts"][2] - plain["ends"][1], render.GAP, 6)
            self.assertLess(tm["ends"][1] - tm["starts"][1], plain["ends"][1] - plain["starts"][1])
            self.assertEqual(len(clip), tm["frames"] * SR // render.FPS)
            at = lambda t: tm["mouth"][int(t * render.MOUTH)]
            for a, b in zip(tm["starts"], tm["ends"]):
                self.assertGreater(max(at(x) for x in np.arange(a + .1, b - .1, .05)), .3)
            self.assertEqual(at(tm["starts"][2] - .4), 0)
            times = [x.split(" --> ")[0] for x in render.srt(p, [tm]).split("\n") if "-->" in x]
            self.assertAlmostEqual(float(times[2][-6:].replace(",", ".")), tm["starts"][2], 2)
            speech = clip.astype(np.float32)
            music = nhac.mix(p, [tm], speech, np.zeros(len(speech), np.float32)) - speech
            i, j = (int(x * SR) for x in (tm["starts"][0], tm["ends"][0]))
            self.assertGreater(db(speech[i:j], music[i:j]), 14)

    def test_subtitles_never_overlap(self):
        for how in giong.HOWS:
            with tempfile.TemporaryDirectory() as d:
                p, _, tm = self.film(d, [{"line": n, "how": how} for n in (1, 2, 3)], feel=True)
            cues = shorts.cues(render.srt(p, [tm]))
            self.assertTrue(all(a[1] <= b[0] for a, b in zip(cues, cues[1:])), (how, cues))

    def test_no_second_pause_after_a_scare(self):
        with tempfile.TemporaryDirectory() as d:
            p = story([scene(reads=self.READS, scare=2)], feel=True)
            with patch.object(voice, "_generate", side_effect=lambda *a: said()):
                tm = render.scene_audio(p, 0, d)[1]
            self.assertAlmostEqual(tm["starts"][2] - tm["scare"][0], nhac.PAUSE, 3)


class Web(unittest.TestCase):
    ROWS = {"tunes": [], "scares": [], "reads": [{"scene": 2, "line": 2, "how": "thi_tham", "rest": True}]}

    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data = Path(tmp.name)
        script = {**{k: v for k, v in story([scene(), scene(), scene()]).items() if k in ("cast", "scenes", "title", "say")}, "description": "", "caption": "", "tags": []}
        for p in (patch.object(giong, "READY", True), patch.object(buoc, "read", return_value=script["cast"]), patch.object(buoc, "only"), patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", jobs={}), patch.object(writer, "write", side_effect=lambda *a: json.loads(json.dumps(script))), patch.object(voice, "_generate", side_effect=lambda *a: said())):
            p.start(); self.addCleanup(p.stop)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")

    def make(self, answer, **more):
        with patch.object(writer, "ask", **answer):
            pid = self.web.post("/api/projects", json={"content": "Chuyện ma ở làng quê bên sông.", "style": "nguoi_que", **more}).json()["id"]
            if more.get("style") != "so_do":  # bước nhân vật do test_buoc.py lo
                app.runner.submit(int).result(); self.web.post(f"/api/projects/{pid}/write")
            while (p := self.web.get("/api/projects/" + pid).json())["job"]["state"] == "running":
                time.sleep(.02)
        self.assertEqual(p["job"]["state"], "done", p["job"])
        return p

    def test_new_story_has_it_and_can_turn_it_off(self):
        p = self.make({"return_value": self.ROWS})
        self.assertEqual((p["feel"], [s.get("reads") for s in p["scenes"]]), (True, [None, [{"line": 2, "how": "thi_tham", "rest": True}], None]))
        copy = {**p, "id": "c" * 12}
        self.assertNotEqual(app.digest(copy), app.digest({**copy, "feel": False}))
        self.assertEqual(app.digest({**copy, "feel": False}), app.digest({**copy, "feel": False, "scenes": [{k: v for k, v in s.items() if k != "reads"} for s in p["scenes"]]}))
        url = "/api/projects/" + p["id"]
        self.assertEqual([self.web.get(f"{url}/scenes/1/lines/{n}.wav").status_code for n in (1, 2, 3, 4)], [200, 200, 200, 404])
        self.assertFalse(self.web.put(url, json={"scenes": p["scenes"], "cast": p["cast"], "feel": False}).json()["feel"])
        with patch.object(writer, "ask", return_value={"reads": [{"scene": 1, "line": 3, "how": "buon", "rest": False}]}):
            self.assertEqual(self.web.post(url + "/reads").json(), [[{"line": 3, "how": "buon", "rest": False}], [], []])

    def test_script_survives_when_ai_cannot_choose(self):
        p = self.make({"side_effect": writer.WriterError("hết lượt")})
        self.assertEqual([s for s in p["scenes"] if "reads" in s], [])

    def test_diagram_has_none(self):
        self.assertFalse(self.make({"side_effect": AssertionError}, style="so_do")["feel"])

    def test_old_project_is_untouched_until_asked(self):
        home = self.data / ("a" * 12); home.mkdir()
        old = {**story([scene(tune="yen"), scene(tune="yen")]), "id": home.name, "created": 1, "description": "", "tags": [], "videos": {}}
        (home / "project.json").write_text(json.dumps(old))
        p = app.load(home.name)
        self.assertEqual((p["feel"], p["scenes"]), (False, old["scenes"]))
        self.assertEqual(app.digest(p), app.digest({**p, "feel": True}))   # bật mà chưa chọn câu nào thì tiếng y như cũ


if __name__ == "__main__":
    unittest.main()
