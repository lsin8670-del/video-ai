"""Vẽ mọi kiểu cảnh trong Chrome thật rồi đo vị trí của chữ và hình."""
import mimetypes, sys, unittest
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import art
from writer import KINDS, MOODS, clean

LONG = "Một nhãn rất dài để thử xem chữ có tràn ra ngoài khung hay không nhé"
PAGE = """<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: BVP; src: url(/fonts/Medium.ttf); font-weight: 500; }
@font-face { font-family: BVP; src: url(/fonts/Bold.ttf); font-weight: 700; }
@font-face { font-family: BVP; src: url(/fonts/ExtraBold.ttf); font-weight: 800; }
body { margin: 0; } svg { display: block; }</style><script src="/stage/host.js"></script><script src="/stage/stage.js"></script><script src="/stage/story.js"></script>"""
# Khung của từng dòng chữ và từng hình đang hiện, theo toạ độ video.
MEASURE = """([project, fmt]) => {
  const { svg } = Stage.scene(project, 1, fmt);
  document.body.replaceChildren(svg);
  const shown = n => { for (; n !== svg; n = n.parentNode) if (n.getAttribute("opacity") === "0") return false; return true; };
  const text = [...svg.querySelectorAll("text")].filter(shown).flatMap(n => (n.children.length ? [...n.children] : [n]).map(l => {
    const r = l.getBoundingClientRect(), size = +n.getAttribute("font-size"), y = +l.getAttribute("y");
    return { text: l.textContent, size, x0: r.left, x1: r.right, y0: y - size * .96, y1: y + size * .26 };
  })).filter(r => r.text);
  const icons = [...svg.querySelectorAll("svg")].filter(shown).map(n => ({ text: "hình", x0: +n.getAttribute("x"), y0: +n.getAttribute("y"), x1: +n.getAttribute("x") + +n.getAttribute("width"), y1: +n.getAttribute("y") + +n.getAttribute("height") }));
  return { text, icons };
}"""


def serve(route):
    path = route.request.url.split("/", 3)[3]
    if path:
        route.fulfill(body=(ROOT / path).read_bytes(), content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")
    else:
        route.fulfill(body=PAGE, content_type="text/html")


def project(scenes, **more):
    scenes = clean({"scenes": scenes})["scenes"]
    return {"scenes": scenes, "theme": "vang", "lang": "vi", "host": "nu", "art": art.used(scenes), **more}


def overlap(a, b):
    return min(a["x1"], b["x1"]) - max(a["x0"], b["x0"]) > 2 and min(a["y1"], b["y1"]) - max(a["y0"], b["y0"]) > 2


class Stage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        cls.page = cls.browser.new_page(viewport={"width": 1920, "height": 1920})
        cls.page.route("**/*", serve)
        cls.page.goto("http://stage.test/")
        cls.page.evaluate("Stage.ready()")

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def check(self, p, fmt):
        got = self.page.evaluate(MEASURE, [p, fmt])
        tall, scene = fmt == "doc", p["scenes"][1]
        band = (985 if p["host"] != "khong" else 1230) if tall else 910
        panel = not tall and ((p["host"] != "khong" and scene["mood"] != "khong" and scene["kind"] in ("tieu_de", "so_lon", "danh_sach", "phan_tram", "cot"))
                              or (scene["icon"] and scene["kind"] in ("tieu_de", "so_lon")))
        right = 960 if tall else 1290 if panel else 1800
        for r in got["text"]:
            caption = r["y0"] >= band
            self.assertGreaterEqual(r["size"], 16, r)
            self.assertGreaterEqual(r["x0"], 118, r)
            self.assertLessEqual(r["x1"], (960 if tall else 1800) + 2 if caption or r["size"] <= 26 and r["y1"] > band - 40 else right + 2, r)
            self.assertGreaterEqual(r["y0"], 60, r)
            self.assertLessEqual(r["y1"], (1480 if tall else 1080) if caption else band, r)
        everything = got["text"] + got["icons"]
        for i, a in enumerate(got["text"]):
            for b in everything[i + 1:]:
                self.assertFalse(overlap(a, b), (a, b))

    def test_text_stays_in_place_for_every_kind(self):
        for kind in KINDS:
            for fmt in ("ngang", "doc"):
                for n in (0, 1, 2, 5):
                    for host in ("nu", "khong"):
                        for icon in ("server", ""):
                            for words, source in ((LONG, LONG), ("Ổ cứng", "")):
                                items = [{"label": words, "value": (-1) ** i * 12345.67 if kind == "cot" else 55.5 if kind == "phan_tram" else 3 if kind == "so_lon" else None,
                                          "suffix": "%" if kind == "phan_tram" else "", "note": words, "icon": icon, "line": 1} for i in range(n)]
                                scene = {"kind": kind, "heading": words, "items": items, "icon": icon, "mood": "chi", "source": source, "lines": [f"{LONG} {LONG}"]}
                                with self.subTest(kind=kind, fmt=fmt, n=n, host=host, icon=icon, words=words):
                                    self.check(project([scene] * 3, host=host), fmt)

    def test_a_frame_depends_only_on_its_time(self):
        scenes = [{"kind": k, "heading": "Tiêu đề", "icon": "server", "mood": m, "lines": ["Câu một.", "Câu hai."],
                   "items": [{"label": "Ý", "value": 12.5, "icon": "hdd", "line": 1}, {"label": "Ý", "value": 40, "line": 2}]} for k, m in zip([*KINDS], [*MOODS, "vui"])]
        timing = {"starts": [.5, 1.6], "ends": [1.4, 2.4], "frames": 90, "mouth": [0, .3, .8, .1] * 12}
        for fmt in ("ngang", "doc"):
            same = self.page.evaluate("""([project, timing, fmt]) => {
              const timings = project.scenes.map(() => timing), a = Stage.film(project, timings, fmt), b = Stage.film(project, timings, fmt);
              const look = f => [...f.svg.children].filter(n => n.getAttribute("visibility") === "visible").map(n => n.outerHTML).join("");
              const times = Array.from({ length: Math.floor(a.duration * 10) }, (_, i) => i / 10), forward = times.map(t => { a.draw(t); return look(a); });
              const mixed = times.map((_, i) => i * 37 % times.length);
              return new Set(mixed).size === times.length && mixed.every(i => { b.draw(times[i]); return look(b) === forward[i]; }) && new Set(forward).size > times.length * .9;
            }""", [project(scenes), timing, fmt])
            self.assertTrue(same, fmt)

    def test_user_text_never_becomes_markup(self):
        bad = "</script><img src=x onerror=alert(1)>"
        p = project([{"kind": "danh_sach", "heading": bad, "source": bad, "lines": [bad], "items": [{"label": bad, "note": bad}]}] * 3)
        self.page.evaluate(MEASURE, [p, "ngang"])
        self.assertEqual(self.page.evaluate("document.querySelectorAll('img, svg script').length"), 0)


if __name__ == "__main__":
    unittest.main()
