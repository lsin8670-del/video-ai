"""Ý tưởng truyện, chấm kịch bản và dịch phụ đề. AI được thay bằng câu trả lời soạn sẵn."""
import json, sys, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
import goiy, phude, writer

PLOT = "Một cốt truyện đủ dài để viết thành kịch bản."
PLAN = {"topic": "Truyện ma", "lang": "en", "length": "vua", "style": "nguoi_que"}


def ai(*answers):
    return patch.object(writer, "ask", side_effect=answers)


class Ideas(unittest.TestCase):
    def more(self, got, known=(), **plan):
        with ai({"ideas": got}) as self.ask:
            return [x["title"] for x in goiy.ideas({**PLAN, **plan}, list(known), {})]

    def test_bad_and_repeated_ideas_are_dropped(self):
        idea = lambda title, plot=PLOT: {"title": title, "hook": "h", "plot": plot}
        got = [idea("Ma Trơi: The Blue Flame"), idea("ma troi - the blue flame!"), idea("Ma Da"), idea("Cụt", "ngắn"), idea(""), "hỏng", {"title": "Thiếu"}, idea("Ma Xó")]
        self.assertEqual(self.more(got, ["MA DA."]), ["Ma Trơi: The Blue Flame", "Ma Xó"])
        self.assertIn("MA DA.", self.ask.call_args.args[1])

    def test_nothing_usable_is_an_error(self):
        for got in ([], None, "hỏng", [{"title": "Cụt", "hook": "", "plot": "ngắn"}]):
            with self.assertRaises(writer.WriterError):
                self.more(got)

    def test_a_long_video_gets_richer_plots(self):
        idea = [{"title": "A", "hook": "", "plot": PLOT}]
        asked = {length: (self.more(idea, length=length), self.ask.call_args.args[0])[1] for length in ("vua", "p20")}
        self.assertEqual(set(goiy.SIZES), set(writer.LENGTHS) | set(writer.LONG))
        self.assertIn("đúng 8 ý tưởng", asked["vua"]); self.assertIn("đúng 4 ý tưởng", asked["p20"])
        self.assertIn(writer.PLACES["quan_ca_phe"], asked["vua"])
        self.assertNotIn(writer.PLACES["quan_ca_phe"], (self.more(idea, style="so_do"), self.ask.call_args.args[0])[1])


class Review(unittest.TestCase):
    P = {"title": "T", "lang": "en", "scenes": [{"lines": ["word " * 40, "Go home!"], "beats": [{"who": "Linh", "line": 2, "talk": True}]}, {"lines": ["word " * 40]}, {"lines": ["The end."]}]}

    def check(self, **got):
        with ai({"score": 6, "verdict": "v", "lines": [], "slow": [], **got}) as self.ask:
            return goiy.review(self.P, {})

    def test_ai_counts_from_one_and_the_page_from_zero(self):
        got = self.check(lines=[{"scene": 1, "line": 2, "why": "w", "text": "Run!"}], slow=[{"scene": 3, "why": "w"}])
        self.assertEqual(got["lines"], [{"scene": 0, "line": 1, "old": "Go home!", "text": "Run!", "why": "w"}])
        self.assertEqual(got["slow"], [{"scene": 2, "why": "w"}])
        told = json.loads(self.ask.call_args.args[1])["scenes"]
        self.assertEqual((told[0]["scene"], told[0]["lines"][1]), (1, {"line": 2, "who": "Linh", "text": "Go home!"}))

    def test_wrong_places_and_empty_changes_are_dropped(self):
        line = lambda scene, n, text="New.": {"scene": scene, "line": n, "why": "", "text": text}
        got = self.check(lines=[line(0, 1), line(3, 1), line(1, 0), line(1, 3), line("1", 1), line(1, 2, "Go home!"), line(1, 2, " "), "hỏng", line(2, 1), line(2, 1, "Lại")],
                         slow=[{"scene": 0, "why": ""}, {"scene": 4, "why": ""}, {"scene": None}, {"scene": 3, "why": "a"}, {"scene": 3, "why": "b"}])
        self.assertEqual([(x["scene"], x["line"], x["text"]) for x in got["lines"]], [(1, 0, "New.")])  # cảnh 3 đã ngoài 30 giây đầu
        self.assertEqual(got["slow"], [{"scene": 2, "why": "a"}])

    def test_score_stays_between_one_and_ten(self):
        self.assertEqual([self.check(score=s)["score"] for s in (99, -3, 7)], [10, 1, 7])
        for bad in ("cao", None):
            with self.assertRaises(writer.WriterError):
                self.check(score=bad)


class Subtitles(unittest.TestCase):
    MANY = phude.STEP + 5
    TIMES = [f"00:{n // 60:02}:{n % 60:02},000 --> 00:{n // 60:02}:{n % 60:02},900" for n in range(MANY)]
    SRT = "".join(f"{n}\n{t}\nLine {n}.\n\n" for n, t in enumerate(TIMES, 1))

    def run_with(self, broken=0, srt=SRT, langs=("es", "pt")):
        self.agreed, self.asked, self.seen = [], [], []
        def ask(system, user, cfg, schema):
            if schema is phude.AGREE:
                self.agreed.append(system)
                return {"terms": [{"from": "Mrs. Ha", "to": "señora Ha"}], "voice": "Minh là nữ"}
            want = json.loads(user)["can_dich"]; self.asked.append((system, want))
            lines = [{"n": x["n"], "text": "Dịch\n\n" + x["text"]} for x in want]
            return {"lines": lines if len(self.asked) > broken else [*lines[1:], "hỏng", {"n": 0, "text": " "}]}
        with patch.object(writer, "ask", ask):
            return phude.translate(srt, list(langs), "T", {}, self.seen.append)

    def test_only_words_change(self):
        got = self.run_with()
        self.assertEqual((list(got), len(self.asked), sorted(self.seen)[-1]), (["es", "pt"], 4, 1))
        for srt in got.values():
            self.assertEqual(phude.blocks(srt), [[str(n), t, f"Dịch Line {n}."] for n, t in enumerate(self.TIMES, 1)])

    def test_every_batch_follows_the_same_glossary(self):
        self.run_with()
        self.assertEqual(len(self.agreed), 2)
        self.assertTrue(all("señora Ha" in system and "Minh là nữ" in system for system, _ in self.asked))
        self.run_with(srt="".join(self.SRT.partition("\n\n")[:2]))
        self.assertEqual((len(self.agreed), len(self.asked)), (0, 2))  # một lần dịch là hết thì khỏi chốt từ

    def test_missing_lines_are_asked_again(self):
        self.assertEqual(len(phude.blocks(self.run_with(2)["pt"])), self.MANY)
        with self.assertRaises(writer.WriterError):
            self.run_with(99)

    def test_room_to_read_follows_the_time_on_screen(self):
        self.assertEqual([phude.room("00:00:01,000 --> 00:00:05,000", x) for x in ("es", "ja")], [80, 32])
        self.assertEqual(phude.room("00:59:59,900 --> 01:00:00,100", "es"), 15)


if __name__ == "__main__":
    unittest.main()
