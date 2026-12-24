"""Con vật trong kiểu tóm tắt tác phẩm: từ vựng, nhân vật là con vật, hình có con vật, người chạm vào con vật, chữ bìa không đè mặt. AI là đồ giả, vẽ trong Chrome thật."""
import hashlib, json, mimetypes, subprocess, sys, unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
import app, tacpham, test_vanhoc, vanhoc, writer
from test_trang_vanhoc import Base
from test_vanhoc import CAST, PLAN, ROOT, TIMING, film, shot

DOG = {"name": "Cậu Vàng", "role": "con chó của lão Hạc", "looks": [{"beast": "cho", "coat": "vang", "grown": "lon", "outfit": "ao_nau", "sex": "nam"}]}
PLACE = {"x": 60, "z": "giua", "pose": "ngoi", "mood": "buon", "face": "trai"}
pet = lambda **more: {"who": "", "kind": "cho", "coat": "vang", "grown": "lon", **PLACE, "many": 1, "with": "rieng", "whom": "", **more}
clean = lambda s, lines=1: vanhoc.clean_shot(s, vanhoc.clean_cast([*CAST, DOG]), lines)


class Words(unittest.TestCase):
    def test_every_animal_word_exists_on_the_stage(self):
        code = """globalThis.window = globalThis; for (const f of ["but", "nguoi", "vat", "thu"]) require(process.argv[1] + "/vanhoc-" + f + ".js");
            console.log(JSON.stringify({ ANIMALS: Object.keys(VH.BEASTS), COATS: Object.keys(VH.COATS), GAITS: VH.GAITS, TEMPERS: VH.TEMPERS, span: Object.keys(VH.SPAN) }))"""
        got = json.loads(subprocess.run(["node", "-e", code, str(ROOT / "stage")], capture_output=True, text=True, check=True).stdout)
        self.assertEqual(set(got.pop("span")), set(vanhoc.ANIMALS))
        for k, names in got.items():
            self.assertEqual(set(getattr(vanhoc, k)), set(names), k)
        self.assertEqual((set(vanhoc.FURS), set().union(*vanhoc.FURS.values())), (set(vanhoc.ANIMALS), set(vanhoc.COATS)))
        self.assertLessEqual(set("cho meo ga_mai ga_trong ga_con vit lon trau bo ngua de chim qua chuot ran ca soi ho".split()), set(vanhoc.ANIMALS))

    def test_the_ai_is_told_the_animals_and_who_is_one(self):
        prompt = vanhoc.shot_prompt({"cast": vanhoc.clean_cast([*CAST, DOG]), "place": "viet"})
        for name in [*vanhoc.ANIMALS, *vanhoc.GAITS, *vanhoc.TEMPERS, *vanhoc.WITH, *vanhoc.COATS]:
            self.assertIn(name, prompt)
        self.assertRegex(prompt, r"- Cậu Vàng: con vật, chó, lông vàng"); self.assertNotIn("Cậu Vàng: look", prompt)


class Clean(unittest.TestCase):
    def test_a_named_animal_is_a_character_without_human_parts(self):
        got = vanhoc.clean_cast([*CAST, DOG])[-1]
        self.assertEqual(got, {"name": "Cậu Vàng", "role": "con chó của lão Hạc", "looks": [{"when": "", "beast": "cho", "coat": "vang", "grown": "lon"}]})
        self.assertEqual(vanhoc.clean_cast([{"name": "Vện", "looks": [{"beast": "rồng", "coat": "vang"}, {}]}])[0]["looks"][0]["outfit"], "ao_nau")
        later = vanhoc.clean_cast([{"name": "Mực", "looks": [{"beast": "cho", "coat": "hồng", "grown": "non"}, {"when": "về sau", "grown": "lon", "beast": "meo"}]}])[0]["looks"]
        self.assertEqual(later, [{"when": "", "beast": "cho", "coat": "vang", "grown": "non"}, {"when": "về sau", "grown": "lon"}])

    def test_unknown_animals_are_dropped_and_the_shot_stays(self):
        s = clean(shot(animals=[pet(kind="rồng"), pet(who="Mèo lạ", kind=""), None, 3, pet(kind="meo", coat="xanh", pose="bay", mood="?", many=99, x=float("nan"))]))
        self.assertEqual(s["animals"], [{"kind": "meo", "coat": "van", "grown": "lon", "x": 50, "z": "giua", "pose": "dung", "mood": "thuong", "face": "trai", "many": 9, "with": "rieng", "whom": ""}])
        self.assertNotIn("animals", clean(shot(animals=[pet(kind="rồng")])))

    def test_a_name_put_among_people_moves_to_the_animals(self):
        s = clean({**shot(), "people": [{"who": "Chí Phèo", "x": 30}, {"who": "Cậu Vàng", "x": 60, "pose": "ngoi", "mood": "buon"}]})
        self.assertEqual(([p["who"] for p in s["people"]], [(a["who"], a["pose"], a["mood"], a["x"]) for a in s["animals"]]), (["Chí Phèo"], [("Cậu Vàng", "ngoi", "buon", 60)]))

    def test_touching_needs_a_person_who_is_there(self):
        near = clean(shot(animals=[pet(who="Cậu Vàng", kind="", **{"with": "vuot", "whom": "Chí Phèo"})]))["animals"][0]
        self.assertEqual((near["with"], near["whom"], "kind" in near), ("vuot", "Chí Phèo", False))
        self.assertEqual(clean(shot(animals=[pet(**{"with": "vuot", "whom": "Người lạ"})]))["animals"][0]["whom"], "Chí Phèo")
        self.assertEqual(clean(shot(people=(), animals=[pet(**{"with": "vuot", "whom": "Chí Phèo"})]))["animals"][0]["with"], "rieng")

    def test_a_close_look_at_an_animal_alone_is_kept(self):
        self.assertEqual([clean(shot(view=v, people=who, animals=[pet()]))["view"] for v, who in (("can", ()), ("hai_nguoi", ()), ("can", ("Chí Phèo",)), ("vat", ()))], ["can", "hai_nguoi", "hai_nguoi", "hai_nguoi"])

    def test_projects_without_animals_stay_byte_for_byte(self):
        p = film([shot(1), shot(2, "vat", things=["nen"])]); same = json.dumps(vanhoc.clean(p), sort_keys=True)
        self.assertEqual(same, json.dumps(vanhoc.clean({**p, "scenes": [{**p["scenes"][0], "shots": [{**s, "animals": []} for s in p["scenes"][0]["shots"]]}]}), sort_keys=True))
        self.assertNotIn("animals", same); self.assertNotIn("beast", same)
        self.assertEqual(hashlib.sha256(json.dumps([p["scenes"], p["cast"]], sort_keys=True).encode()).hexdigest()[:16], "383b09ef1db9ec31")

    def test_a_segment_is_drawn_again_when_its_animal_changes(self):
        p = {**film([shot(animals=[pet(who="Cậu Vàng", kind="")])]), "cast": vanhoc.clean_cast([*CAST, DOG])}; p["scenes"][0]["shots"][0] = clean(shot(animals=[pet(who="Cậu Vàng", kind="")]))
        self.assertEqual([c["name"] for c in vanhoc.part(p, [TIMING], 0, 1)[0]["cast"]], ["Chí Phèo", "Cậu Vàng"])


class Choosing(unittest.TestCase):
    cast = vanhoc.clean_cast([*CAST, DOG])

    def test_what_a_sentence_says_about_animals(self):
        for line, want in (("Cậu Vàng vẫy đuôi mừng lão.", [("cho", "Cậu Vàng")]), ("Con mèo nhảy lên bếp.", [("meo", "")]), ("Lũ gà con chạy theo gà mẹ.", [("ga_con", "")]), ("Đàn vịt bơi trên sông.", [("vit", "")]), ("Lão dắt con trâu ra đồng.", [("trau", "")]),
                           ("Hắn bò ra đường.", []), ("Heo may thổi về.", []), ("Bà hổ thẹn cúi đầu.", []), ("Việc ấy là chuyện cá nhân.", []), ("Chiếc quạt nằm trên bàn.", []), ("Hắn cưỡi ngựa vào thành.", [("ngua", "")])):
            self.assertEqual(vanhoc.spoken_of(line, self.cast), want, line)

    def test_a_missing_animal_is_put_in_the_picture(self):
        lines = ["Cậu Vàng nằm dưới chân lão, vẫy đuôi.", "Hắn khổ như một con chó.", "Lão kể rằng đã bán cậu Vàng.", "Con mèo nằm ngủ trên bậc cửa."]
        out = vanhoc.with_animals(lines, [clean(shot(n), 4) for n in range(1, 5)], self.cast)
        self.assertEqual([[a.get("who") or a["kind"] for a in s.get("animals", [])] for s in out], [["Cậu Vàng"], [], [], ["meo"]])
        self.assertEqual(out[3]["animals"][0]["pose"], "ngu"); self.assertEqual([clean(s, 4) for s in out], out)
        for line, want in (("Lão báo ngay: “Cậu Vàng đi đời rồi, ông giáo ạ!”", 0), ("Lão tự trách mình già bằng này tuổi còn đi lừa một con chó.", 0), ("Ông nghĩ mãi về chuyện con chó của lão Hạc.", 0), ("Lão vuốt ve cậu Vàng.", 1), ("Đêm ấy, cậu Vàng sủa vang.", 1), ("Hắn dắt con ngựa ra sân.", 1)):
            self.assertEqual(sum(len(s.get("animals", [])) for s in vanhoc.with_animals([line], [clean(shot(1))], self.cast)), want, line)
        once = [clean({**shot(1), "animals": [pet(who="Cậu Vàng", kind="")]}, 4)]; self.assertEqual(vanhoc.with_animals(lines[:1], once, self.cast), once)

    def test_the_reviewer_hears_which_sentences_miss_an_animal(self):
        with patch.object(writer, "ask", return_value={"wrong": []}) as ask:
            got = vanhoc.review({**PLAN, "cast": self.cast}, ["Lão nhớ cậu Vàng.", "Cậu Vàng sủa vang."], [clean(shot(1), 2), clean(shot(2), 2)], {})
        self.assertRegex(ask.call_args.args[1], r"<con_vat>\n1\. Cậu Vàng\n2\. Cậu Vàng\n</con_vat>"); self.assertEqual(["animals" in s for s in got], [False, True])

    def test_changing_the_size_of_the_picture_keeps_the_animal(self):
        wide, alone = clean(shot(animals=[pet()])), clean(shot(people=(), animals=[pet()]))
        self.assertEqual([(vanhoc.another(s, v)["view"], len(vanhoc.another(s, v)["animals"])) for s, v in ((wide, None), (wide, "can"), (alone, None), (vanhoc.another(alone), None))], [("hai_nguoi", 1), ("hai_nguoi", 1), ("hai_nguoi", 1), ("can", 1)])
        out = vanhoc.arrange([clean(shot(1), 2), clean(shot(2, animals=[pet()]), 2)], ["Lão Hạc ngồi một mình trên bậc cửa nhìn ra sân.", "Chó sủa."])
        self.assertEqual([s["line"] for s in out], [1, 2])          # câu ngắn vẫn có hình riêng khi con vật vừa tới

    def test_the_page_is_given_the_words(self):
        w = tacpham.words(); self.assertEqual((set(w["animals"]), set(w["furs"]), w["animals"]["cho"]), (set(vanhoc.ANIMALS), set(vanhoc.ANIMALS), "Chó"))
        self.assertTrue(set(w["gaits"]) == set(vanhoc.GAITS) and set(w["tempers"]) == set(vanhoc.TEMPERS) and set(w["with"]) == set(vanhoc.WITH))


class Drawn(test_vanhoc.Picture):
    """Mượn trình duyệt của test_vanhoc, không chạy lại các bài ở đó."""
    locals().update({k: None for k in dir(test_vanhoc.Picture) if k.startswith("test_")})

    @classmethod
    def setUpClass(cls):
        super().setUpClass(); cls.page.add_script_tag(url="/stage/vanhoc-thu.js")

    def film(self, *shots):
        p = film(shots); return {**p, "cast": vanhoc.clean_cast([*CAST, DOG]), "scenes": [{**p["scenes"][0], "shots": [clean(s, 2) for s in shots]}]}

    def test_every_animal_draws_in_both_sizes_and_differs(self):
        films = [self.film(shot(view=("hai_nguoi", "rong", "can")[i % 3], people=(), animals=[pet(kind=k, coat="", pose=vanhoc.GAITS_OF[k][i % len(vanhoc.GAITS_OF[k])], many=1 + i % 2)])) for i, k in enumerate(vanhoc.ANIMALS)]
        empty = self.draw([self.film(shot(view="rong", people=()))], 2)[0]
        for fmt, some in (("ngang", films), ("doc", films[::4])):
            got = self.draw(some, 2, fmt); self.assertGreater(got.reshape(len(some), -1, 4)[:, :, :3].std(axis=1).min(), 4)
            if fmt == "ngang":
                self.assertGreater(min(np.abs(x - empty).mean() for x in got), 1)

    def test_hands_and_riders_touch_the_animal(self):
        bad = self.page.evaluate("""() => {
            const V = window.VH, out = [], e = document.createElement("canvas"); e.width = e.height = 60; V.c = e.getContext("2d");
            const people = [["nam", "lon", "ao_nau"], ["nu", "lon", "tu_than"], ["nam", "gia", "ao_dai_the"], ["nam", "tre_em", "ao_nau"], ["nu", "thieu_nien", "vay_dam"]];
            for (const kind of Object.keys(V.BEASTS)) for (const [sex, age, outfit] of people) for (const pose of ["dung", "ngoi", "ngoi_dat"]) for (const rel of ["vuot", "be", "cuoi", "dat", "canh", "chan"]) for (const gait of ["dung", "nam", "di"]) for (const p of [.3]) {
                const beast = { kind, grown: rel === "be" && ["cho", "lon", "de"].includes(kind) ? "non" : "lon", pose: gait, mood: "thuong" };
                if (["cuoi", "be", "dat"].includes(rel) && !V.canDo(beast, rel)) continue;
                const r = V.pair({ who: { sex, age, outfit, pose, id: "a" }, beast, rel, p }); if (!(r.off < 9) || !(Object.keys(r.goals).length || ["canh", "chan"].includes(r.rel))) out.push([kind, sex, age, pose, rel, gait, r.rel, Math.round(r.off)]);
                if (rel === "vuot" && ["cho", "meo", "ngua", "trau"].includes(kind) && !["vuot", "be"].includes(r.rel) && !(pose !== "dung" && ["ngua", "trau"].includes(kind))) out.push([kind, age, pose, gait, "không vuốt được"]);
            } return out; }""")
        self.assertEqual(bad[:8], [])

    def test_an_idle_animal_moves_a_little(self):
        a, b = (self.draw([self.film(shot(view="can", people=(), animals=[pet(mood="vui", pose="dung")]))], t)[0] for t in (1, 1.6)); self.assertGreater(np.abs(a - b).mean(), .02)

    def test_no_cover_puts_words_over_a_face(self):
        two, dog, crowd = ("Chí Phèo", "Bá Kiến"), pet(who="Cậu Vàng", kind=""), {"kind": "viet", "many": 9, "mood": "so"}
        shots = [shot(view="can"), shot(people=two, view="hai_nguoi"), shot(people=two), shot(people=(), view="dam_dong", crowd=crowd), shot(view="hai_nguoi", animals=[{**dog, "with": "vuot", "whom": "Chí Phèo"}]), shot(view="can", people=(), animals=[dog]),
                 shot(view="hai_nguoi", animals=[pet(kind="ngua", pose="chay", face="trai", **{"with": "cuoi", "whom": "Chí Phèo"})]), shot(people=(), animals=[pet(kind="soi", many=5)]), shot(view="hai_nguoi", animals=[pet(kind="meo", **{"with": "be", "whom": "Chí Phèo"})])]
        for s in (shots[0], shots[1]):
            s["people"][0]["face"] = "trai"
        cast = vanhoc.clean_cast([*CAST, DOG]); project = {"style": "van_hoc", "cast": cast, "theme": "vang", "lang": "vi", "host": "nu", "art": {}}
        covers = [{"text": "Vì sao lão khóc?", "scene": {"items": [], "source": "", "lines": [""], "heading": "", "sub": "", "shots": [tacpham.cover(s, {"cast": cast, "book": {"place": "viet"}})]}} for s in shots]
        for fmt, (w, h) in {"ngang": (1920, 1080), "doc": (1080, 1920)}.items():
            html = (ROOT / "bia.html").read_text().replace("{{W}}", str(w)).replace("{{H}}", str(h)).replace("{{SECONDS}}", "1"); page = self.browser.new_page()

            def serve(route):
                path = route.request.url.split("/", 3)[3]
                if path in ("", "data.js"):
                    return route.fulfill(body=f"const VIDEO = {json.dumps({'project': project, 'covers': covers, 'fmt': fmt})}" if path else html, content_type="text/javascript" if path else "text/html")
                f = next(f for f in (ROOT / "stage" / path, ROOT / path, ROOT / "node_modules/gsap/dist" / path) if f.exists()); route.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")

            page.add_init_script("const old = Element.prototype.append; window.all = []; Element.prototype.append = function (...x) { if (this.className === `cover`) all.push(x[0]); return old.apply(this, x); }")
            page.route("**/*", serve); page.goto("http://bia.test/"); page.wait_for_function("!!window.__timelines?.main")
            got = page.evaluate("all.map(c => [c.dataset.chu.split(',').map(Number), JSON.parse(c.dataset.mat)])"); page.close(); self.assertEqual(len(got), len(shots)); self.assertEqual([len(faces) for _, faces in got[:1] + got[4:]], [1, 2, 1, 2, 5, 2])
            for i, ((l, t, r, b), faces) in enumerate(got):
                self.assertTrue(faces and r - l >= 420 and b - t >= 200, (fmt, i)); self.assertEqual([f for f in faces if f[0] < r and f[2] > l and f[1] < b and f[3] > t], [], (fmt, i))


class Page(Base):
    def test_a_named_animal_lives_through_the_page(self):
        self.ai.plan["cast"] = [*CAST, DOG]; p = self.new(); self.assertEqual(p["cast"][-1]["looks"][0]["beast"], "cho")
        p = self.write(); s = p["scenes"][0]["shots"][0]; s |= {"view": "rong", "animals": [pet(who="Cậu Vàng", kind="")]}; self.put(scenes=p["scenes"]); before = app.digest(app.load(self.pid))
        self.assertEqual(self.see()["scenes"][0]["shots"][0]["animals"][0]["who"], "Cậu Vàng")
        p["cast"][-1]["looks"][0]["coat"] = "den"; self.put(cast=p["cast"]); self.assertEqual(self.see()["cast"][-1]["looks"][0]["coat"], "den"); self.assertNotEqual(app.digest(app.load(self.pid)), before)
        self.put(cast=p["cast"][:-1]); self.assertNotIn("animals", self.see()["scenes"][0]["shots"][0])

    def test_the_cover_keeps_animals_on_the_right(self):
        p = {"cast": vanhoc.clean_cast([*CAST, DOG]), "book": {"place": "viet"}}; got = tacpham.cover(shot(9, "can", people=(), animals=[pet(who="Cậu Vàng", kind="", x=10)]), p)
        self.assertEqual((got["view"], [a["x"] for a in got["animals"]]), ("can", [74])); self.assertNotIn("animals", tacpham.cover(shot(9, "can"), p))


if __name__ == "__main__":
    unittest.main()
