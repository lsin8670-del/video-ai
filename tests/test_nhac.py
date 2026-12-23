"""Nhạc nền, chỗ giật mình: chuẩn hoá, AI chọn, tổng hợp tiếng, trộn với giọng đọc, vẽ hình."""
import json, sys, tempfile, time, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
from fastapi.testclient import TestClient
import app, buoc, nhac, render, shorts, test_stage, voice, writer
from voice import SR

CAST = [{"name": "Linh", "look": "nu", "shirt": "do"}, {"name": "Mai", "look": "ma", "shirt": "trang"}]
ON = {"music": True, "volume": 60, "scares": True}
LINE = " ".join(["từ"] * 14)


def scene(**more):
    return {"place": "lang_que", "light": "dem", "weather": "tanh", "heading": "", "items": [], "source": "", "lines": [LINE] * 3, "beats": [], **more}


def story(scenes, **more):
    return {"title": "T", "content": "x" * 30, "say": [], "lang": "vi", "voice": "Mai Anh", "theme": "vang", "host": "nu", "style": "nguoi_que", **ON, **writer.clean({"cast": CAST, "scenes": scenes}, "nguoi_que"), **more}


def rms(a):
    return float(np.sqrt(np.mean(np.square(a, dtype=np.float64))))


def db(a, b):
    return 20 * np.log10(rms(a) / rms(b))


class Script(unittest.TestCase):
    def test_only_chosen_things_are_kept(self):
        got = writer.clean({"cast": CAST, "scenes": [scene(), scene(tune="buon", scare=9), scene(tune="rock", scare=0), scene(scare="2")]}, "nguoi_que")["scenes"]
        self.assertEqual([(s.get("tune"), s.get("scare")) for s in got], [(None, None), ("buon", 3), (None, None), (None, None)])
        self.assertNotIn("tune", got[0])  # kịch bản cũ không thêm mục nào nên không bị coi là đã sửa

    def test_every_scene_gets_a_tune(self):
        scenes = [scene(), scene(light="ngay"), scene(beats=[{"who": "Linh", "do": "giat_minh"}]), scene(beats=[{"who": "Linh", "mood": "buon"}]), scene(tune="khong")]
        nhac.fill(scenes)
        self.assertEqual([s["tune"] for s in scenes], ["u_am", "yen", "cang_thang", "buon", "khong"])


class Choose(unittest.TestCase):
    def ask(self, *answers, scenes=14):
        with patch.object(writer, "ask", side_effect=answers) as ask:
            got = [scene() for _ in range(scenes)]
            nhac.choose({"title": "T", "cast": CAST, "scenes": got}, "vi", {})
        self.assertIn(LINE, ask.call_args.args[1])
        return got, ask

    def test_tunes_run_until_the_next_change(self):
        got, _ = self.ask({"tunes": [{"scene": 4, "tune": "u_am"}, {"scene": 1, "tune": "yen"}, {"scene": 99, "tune": "buon"}, {"scene": 6, "tune": "khong"}], "scares": []})
        self.assertEqual([s["tune"] for s in got], ["yen"] * 3 + ["u_am"] * 11)

    def test_scares_are_late_apart_and_few(self):
        wish = [(1, 1), (5, 2), (5, 3), (6, 1), (9, 7), (9, 1), (11, 3), (13, 3), (14, 3)]
        got, ask = self.ask({"tunes": [], "scares": [{"scene": s, "line": n} for s, n in wish]})
        self.assertEqual({i + 1: s["scare"] for i, s in enumerate(got) if "scare" in s}, {5: 2, 9: 1, 11: 3, 13: 3})
        self.assertEqual(ask.call_count, 1)

    def test_one_scare_is_asked_again_and_none_is_an_answer(self):
        one = {"tunes": [], "scares": [{"scene": 5, "line": 2}]}
        self.assertEqual(self.ask(one, one)[1].call_count, 2)
        got, ask = self.ask({"tunes": [], "scares": []})
        self.assertEqual((ask.call_count, [s for s in got if "scare" in s]), (1, []))


class Music(unittest.TestCase):
    TUNES = [k for k in writer.TUNES if k != "khong"]

    @classmethod
    def setUpClass(cls):
        cls.made = {k: np.concatenate([nhac.piece(k, at * nhac.RATE, 30 * nhac.RATE) for at in (0, 30, 1140)]) for k in cls.TUNES}

    def test_same_every_time_and_whole_across_blocks(self):
        self.assertGreaterEqual(len(self.TUNES), 4)
        for k in self.TUNES:
            np.testing.assert_allclose(nhac.piece(k, 25 * nhac.RATE, 10 * nhac.RATE), self.made[k][25 * nhac.RATE * 2:35 * nhac.RATE * 2], atol=1e-3)

    def test_rich_sound_at_one_level(self):
        for k, x in self.made.items():
            power = np.abs(np.fft.rfft(x)) ** 2
            hz = np.fft.rfftfreq(len(x), 1 / SR)
            bands = [power[(hz >= a) & (hz < a * 2)].sum() / power.sum() for a in (55, 110, 220, 440)]
            self.assertGreater(sum(b > .01 for b in bands), 2, (k, bands))          # không phải một tiếng tút
            self.assertLess(np.sort(power)[-40:].sum() / power.sum(), .6, k)
            self.assertLess(abs(20 * np.log10(rms(x) / nhac.LEVEL)), 4, k)
            self.assertLess(np.abs(x).max(), 10 * nhac.LEVEL, k)

    def test_no_loop(self):
        """Độ to theo từng nửa cung, từng nửa giây: không đoạn 30 giây nào lặp lại đoạn khác."""
        for k, x in self.made.items():
            step = SR // 2
            spec = np.abs(np.fft.rfft(x[:len(x) // step * step].reshape(-1, step) * np.hanning(step), axis=1))
            hz = np.fft.rfftfreq(step, 1 / SR)
            notes = np.stack([spec[:, (hz >= 110 * 2 ** (n / 12)) & (hz < 110 * 2 ** ((n + 1) / 12) + 2)].sum(1) for n in range(40)], 1)
            parts = notes.reshape(3, -1, 40)
            parts = parts - parts.mean((1, 2), keepdims=True)
            for a in range(3):
                for b in range(a):
                    like = float((parts[a] * parts[b]).sum() / np.linalg.norm(parts[a]) / np.linalg.norm(parts[b]))
                    self.assertLess(like, .9, (k, a, b))


class Mix(unittest.TestCase):
    """Giọng giả: tiếng ồn to bằng giọng thật."""
    def film(self, scenes, **more):
        p = story(scenes, **more)
        said = lambda folder, line, *a: np.random.default_rng(len(line)).standard_normal(3 * SR) * .1
        with patch.object(voice, "speak", said):
            clips, timings = zip(*(render.scene_audio(p, i, "") for i in range(len(p["scenes"]))))
        speech = np.concatenate(clips).astype(np.float32)
        return p, list(timings), speech, nhac.mix(p, timings, speech, np.zeros(len(speech), np.float32))

    def test_nothing_changes_when_off(self):
        p, timings, speech, got = self.film([scene(tune="u_am", scare=1)], music=False, scares=False)
        self.assertNotIn("scare", timings[0])
        np.testing.assert_array_equal(got, speech)

    def test_music_ducks_under_every_word(self):
        p, timings, speech, got = self.film([scene(tune=k) for k in Music.TUNES])
        music, at = got - speech, 0
        for tm in timings:
            for a, b in zip(tm["starts"], tm["ends"]):
                i, j = int((at + a) * SR), int((at + b) * SR)
                self.assertGreater(db(speech[i:j], music[i:j]), 16)
                self.assertGreater(rms(music[i:j]), .0008)
            at += tm["frames"] / render.FPS
        edge = int(timings[0]["frames"] / render.FPS * SR)
        self.assertGreater(db(music[edge - SR // 4:edge], music[edge - 3 * SR:edge - 2 * SR]), 0)
        loud, off = (self.film([scene(tune="yen")], volume=v) for v in (100, 0))
        self.assertGreater(db(loud[3] - loud[2], music[:len(loud[2])]), 3)
        self.assertEqual(float(np.abs(off[3] - off[2]).max()), 0)

    def test_tunes_cross_fade(self):
        with patch.object(nhac, "piece", lambda k, i, n: np.full(2 * n, {"yen": 1., "buon": -1.}[k], np.float32)):
            p, timings, speech, got = self.film([scene(tune="yen"), scene(tune="buon")])
        music, edge = got - speech, int(timings[0]["frames"] / render.FPS * SR)
        self.assertGreater(music[edge - 2 * SR], 0)
        self.assertLess(music[edge + 2 * SR], 0)
        self.assertLess(np.abs(np.diff(music[edge - 2 * SR:edge + 2 * SR])).max(), .01 * np.abs(music).max())

    def test_scare_is_a_silence_then_a_hit(self):
        p, timings, speech, got = self.film([scene(tune="u_am"), scene(tune="u_am", scare=2), scene()])
        self.assertEqual([("scare" in t) for t in timings], [False, True, False])
        tm, at = timings[1], timings[0]["frames"] / render.FPS
        still, hit, back = tm["scare"]
        self.assertTrue(tm["ends"][1] < still < hit < back <= tm["starts"][2])
        cut = lambda a, b: got[int((at + a) * SR):int((at + b) * SR)]
        said = cut(tm["starts"][0], tm["ends"][0])
        self.assertLess(rms(cut(still + .25, hit - .01)), .0003)
        self.assertTrue(3 < db(cut(hit, hit + .4), said) < 10)
        self.assertLess(np.abs(cut(hit, back)).max(), .7)
        times = [x.split(" --> ")[0] for x in render.srt(p, timings).split("\n") if "-->" in x]
        self.assertEqual(len(times), 9)
        third = at + tm["starts"][2]
        self.assertAlmostEqual(shorts.seconds(*times[5].split(":")), third, 2)
        self.assertGreater(rms(got[int(third * SR):int((third + 1) * SR)]), .09)

    def test_pictures_are_redrawn_only_for_scares(self):
        with tempfile.TemporaryDirectory() as d:
            kept, seen = Path(d) / "hinh", []
            film = lambda film, frames, fmt, work, progress: (seen.append(film), (Path(d) / "x.mp4").write_bytes(b""), Path(d) / "x.mp4")[2]
            with patch.object(render, "_film", film):
                for more in ({"tune": "yen"}, {"tune": "buon"}, {"tune": "buon", "scare": 1}):
                    p, timings, *_ = self.film([scene(**more)])
                    render.draw(p, timings, "doc", Path(d), kept, lambda x: None)
        self.assertEqual([("scare" in f["timings"][0], "tune" in f["project"]["scenes"][0]) for f in seen], [(False, False), (True, False)])


class Web(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup); self.data = Path(tmp.name)
        script = {**{k: v for k, v in story([scene(), scene(), scene()]).items() if k in ("cast", "scenes", "title", "say")}, "description": "", "caption": "", "tags": []}
        for p in (patch.object(nhac, "READY", True), patch.object(buoc, "read", return_value=script["cast"]), patch.object(buoc, "only"), patch.multiple(app, DATA=self.data, CUTS=self.data / "cat", jobs={}), patch.object(writer, "write", side_effect=lambda *a: json.loads(json.dumps(script)))):
            p.start(); self.addCleanup(p.stop)
        self.web = TestClient(app.app, base_url=f"http://127.0.0.1:{app.PORT}")

    def make(self, answer, **more):
        with patch.object(writer, "ask", **answer) as self.asked:
            pid = self.web.post("/api/projects", json={"content": "Chuyện ma ở làng quê bên sông.", "style": "nguoi_que", **more}).json()["id"]
            if more.get("style") != "so_do":  # bước nhân vật do test_buoc.py lo
                app.runner.submit(int).result(); self.web.post(f"/api/projects/{pid}/write")
            while (p := self.web.get("/api/projects/" + pid).json())["job"]["state"] == "running":
                time.sleep(.02)
        self.assertEqual(p["job"]["state"], "done", p["job"])
        return p

    def test_new_story_has_both(self):
        p = self.make({"return_value": {"tunes": [{"scene": 1, "tune": "buon"}], "scares": [{"scene": 3, "line": 2}]}})
        self.assertEqual((p["music"], p["volume"], p["scares"], [s["tune"] for s in p["scenes"]], p["scenes"][2]["scare"]), (True, 60, True, ["buon"] * 3, 2))
        copy = {**p, "id": "c" * 12}
        self.assertEqual(app.digest({**copy, "music": False, "scares": False}), app.digest({**copy, "music": False, "scares": False, "scenes": [scene()] * 3}))
        self.assertEqual(len({app.digest({**copy, **x}) for x in ({}, {"volume": 20}, {"music": False}, {"scares": False})}), 4)

    def test_script_survives_when_ai_cannot_choose(self):
        p = self.make({"side_effect": writer.WriterError("hết lượt")})
        self.assertEqual(([s["tune"] for s in p["scenes"]], [s for s in p["scenes"] if "scare" in s]), (["u_am"] * 3, []))

    def test_new_story_is_quiet_when_not_ready(self):
        with patch.object(nhac, "READY", False):
            p = self.make({"side_effect": AssertionError})
        self.assertEqual((p["music"], p["scares"]), (False, False))

    def test_diagram_has_neither(self):
        p = self.make({"side_effect": AssertionError}, style="so_do")
        self.assertEqual((p["music"], p["scares"]), (False, False))

    def test_old_project_is_untouched_until_asked(self):
        home = self.data / ("a" * 12); home.mkdir()
        old = {**story([scene(), scene()]), "id": home.name, "created": 1, "description": "", "tags": [], "videos": {}, "theme": "vang", "content": "x" * 30}
        for k in ON: old.pop(k)
        (home / "project.json").write_text(json.dumps(old))
        url = "/api/projects/" + home.name
        p = self.web.get(url).json()
        self.assertEqual((p["music"], p["scares"], p["scenes"]), (False, False, old["scenes"]))
        look = [old["style"], old["cast"]]  # cách tính dấu của video trước khi có nhạc
        self.assertEqual(app.digest(app.load(home.name)), app.hashlib.sha256(json.dumps([old["scenes"], old["say"], look[0], old["lang"], old["voice"], look[1]], sort_keys=True).encode()).hexdigest())
        p = self.web.put(url, json={"scenes": p["scenes"], "cast": p["cast"], "music": True}).json()
        self.assertEqual([s.get("tune") for s in p["scenes"]], ["u_am"] * 2)
        with patch.object(writer, "ask", return_value={"tunes": [{"scene": 1, "tune": "yen"}], "scares": []}):
            self.assertEqual(self.web.post(url + "/mood").json(), [{"tune": "yen", "scare": 0}] * 2)

    def test_samples(self):
        self.assertEqual((self.web.get("/api/music/buon.wav").status_code, self.web.get("/api/music/khong.wav").status_code), (200, 404))


class Redraw(unittest.TestCase):
    def test_clip_is_redrawn_only_when_times_still_match(self):
        p, timings = story([scene(), scene(scare=1)]), [{"starts": [.5, 5], "ends": [4, 8], "frames": 300}] * 2
        said = lambda *a: np.full(3 * SR, .1)
        with tempfile.TemporaryDirectory() as d, patch.object(voice, "speak", said), patch.object(render, "build") as build, patch.object(shorts, "encode"):
            home, clip = Path(d), {"start": 12, "end": 20}
            (home / "phu-de.srt").write_text(render.srt(p, [render.scene_audio(p, i, d)[1] for i in range(2)]))
            redraw = lambda q: shorts.redraw(q, home, clip, home / "o.mp4", home / "ve", lambda x, m: None)
            self.assertTrue(redraw(p))
            self.assertFalse(redraw({**p, "scares": False}))
            self.assertEqual(build.call_count, 1)


class Picture(test_stage.Stage):
    """Mượn trình duyệt của test_stage."""
    def test_ghost_jumps_once_without_strobe(self):
        p = {**story([scene(light="ngay", scare=1)]), "art": {}}
        tm = {"starts": [.5, 4.5, 8], "ends": [2, 7, 9], "frames": 300, "mouth": [0] * 150, "scare": [2.3, 3.1, 4.3]}
        for fmt in ("ngang", "doc"):
            # Độ sáng (theo WCAG) của lưới 12x12 ô ở từng khung hình.
            got = np.array(self.page.evaluate("""([p, tm, fmt]) => { const f = Stage.film(p, [tm], fmt), s = document.createElement("canvas"); s.width = s.height = 12; const x = s.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high";
              const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, out = [];
              for (let i = 60; i < 150; i++) { f.draw(i / 30 + 1e-6); x.drawImage(f.svg, 0, 0, 12, 12); const d = x.getImageData(0, 0, 12, 12).data, row = []; for (let k = 0; k < d.length; k += 4) row.push(.2126 * lin(d[k]) + .7152 * lin(d[k + 1]) + .0722 * lin(d[k + 2])); out.push(row); }
              return out; }""", [p, tm, fmt]))
            before, dim, ghost = got[0], got[int(3.05 * 30) - 60], got[int(3.5 * 30) - 60]
            self.assertLess(dim.mean(), before.mean() * .7, fmt)
            self.assertGreater(np.abs(ghost - before).mean(), .05, fmt)
            swings = []
            for cell in got.T:                            # số lần đổi chiều sáng tối từ 10% trở lên
                last, way, n = cell[0], 0, 0
                for v in cell[1:]:
                    if abs(v - last) >= .1 and min(v, last) < .8:
                        n, way, last = n + (np.sign(v - last) != way), np.sign(v - last), v
                    elif (v - last) * way > 0:
                        last = v
                swings.append(n)
            self.assertLessEqual(np.percentile(swings, 75), 6, (fmt, swings))   # ba chớp là sáu lần đổi chiều
            same = self.page.evaluate("""([p, tm, fmt]) => { const f = Stage.film(p, [tm], fmt); f.draw(3.3); const a = f.svg.toDataURL(); f.draw(1); f.draw(3.3); return a === f.svg.toDataURL(); }""", [p, tm, fmt])
            self.assertTrue(same, fmt)


for name in dir(test_stage.Stage):
    if name.startswith("test_"):
        setattr(Picture, name, None)

if __name__ == "__main__":
    unittest.main()
