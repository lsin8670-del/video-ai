"""Kiểu Tóm tắt tác phẩm trên trang: dàn ý người dùng sửa được, lời kể viết từng chương và viết tiếp được khi bị ngắt, việc cần kiểm tra, mô tả khi đăng.

Hình vẽ ra sao là việc của stage/vanhoc*.js, ở đây chỉ dùng các từ có trong vanhoc.py."""
import math
import time

import thoai
import vanhoc
import writer
from writer import text

STYLE, MINUTES, MANY = "van_hoc", (3, 5, 10, 20, 30), 12  # MANY: số chương nhiều nhất
WAIT, OPEN, WRITING = "dan_y", "chon", "viet"  # step: chờ AI lập dàn ý, chờ người dùng chốt dàn ý và nhân vật, đã chốt và đang viết lời


# ---------- dữ liệu ----------
def fresh(work, minutes, talk=False):
    """Phần riêng của kiểu này trong project. draft là các phần lời đã viết khi chưa đủ cả phim, redo là chương đang viết lại, making là các khổ đang làm dở, talk là nhân vật có lời thoại."""
    return {"work": text(work, 90), "minutes": minutes, "author": {}, "year": None, "place": "viet", "question": "", "reflection": "", "chapters": [], "checks": [], "draft": [], "redo": 0, "making": [], "talk": talk}


def minutes_of(v):
    return round(min(max(v, .5), 30), 1) if isinstance(v, (int, float)) and math.isfinite(v) else 1


def chapters_of(rows):
    return [{"name": text(c.get("name"), 50), "plot": text(c.get("plot"), 1500), "minutes": minutes_of(c.get("minutes"))} for c in vanhoc.dicts(rows, MANY)]


def clean(p):
    """Kịch bản và phần riêng, đủ mọi mục và luôn vẽ được. Tên tác phẩm và tên chương trên hình lấy từ dàn ý."""
    b = {**fresh(p.get("work", ""), 10), **p["book"]}
    s = vanhoc.clean({**p, **{k: b[k] for k in ("work", "author", "year", "place", "question", "reflection")}})
    b = {**b, **{k: s[k] for k in ("work", "author", "year", "place", "question", "reflection")}, "chapters": chapters_of(b["chapters"]),
         "checks": [{"text": text(x.get("text"), 300), "done": x.get("done") is True, "chapter": vanhoc.number(x.get("chapter"), 0, MANY, 0)} for x in vanhoc.dicts(b["checks"], 200) if text(x.get("text"), 300)]}
    b["rights"], b["talk"] = vanhoc.rights(b["author"]), b["talk"] is True
    return {**{k: s[k] for k in ("title", "description", "caption", "tags", "say", "cast")}, "book": b, "scenes": headed(s["scenes"], b)}


def headed(scenes, b):
    """Xếp cảnh theo chương rồi ghi chữ trên hình: cảnh đầu là tên tác phẩm, đầu mỗi chương là tên chương."""
    scenes = sorted(({**s, "chapter": min(s.get("chapter") or 1, max(len(b["chapters"]), 1)), "heading": "", "sub": ""} for s in scenes), key=lambda s: s["chapter"])
    for n, c in enumerate(b["chapters"], 1):
        own = [s for s in scenes if s["chapter"] == n]
        if own:
            own[1 if own[0] is scenes[0] and len(own) > 1 else 0]["heading"] = f"Chương {n}: {c['name']}" if c["name"] else f"Chương {n}"
    if scenes:
        scenes[0] |= {"heading": b["work"], "sub": ", ".join(str(x) for x in (b["author"]["name"], b["year"]) if x)}
    return scenes


def edit(old, sent):
    """Bản vừa sửa trên trang. Có kịch bản rồi thì không thêm, bớt chương vì lời kể đã viết theo dàn ý. Phần lời viết dở nào không còn khớp dàn ý thì bỏ."""
    was, new = old["book"], sent["book"] or {}
    b = {**was, **{k: new[k] for k in ("work", "author", "year", "place", "question", "reflection", "chapters", "checks", "talk") if k in new}, "minutes": new["minutes"] if new.get("minutes") in MINUTES else was["minutes"]}
    if old["scenes"] and len(chapters_of(b["chapters"])) != len(was["chapters"]):
        raise ValueError("Đã có kịch bản nên không thêm, bớt chương được. Hãy bấm Sửa dàn ý trước.")
    out = clean({**sent, "book": b})
    b = out["book"]
    if not old["scenes"]:
        before, now = was["chapters"], b["chapters"]
        same = 0 if any(b[k] != was[k] for k in ("work", "author", "year", "question", "talk")) else next((n for n, (x, y) in enumerate(zip(before, now)) if x != y), min(len(before), len(now)))
        ending = {len(before), len(now)} if b["reflection"] != was["reflection"] or len(before) != len(now) else set()  # chương cuối kết bằng câu ngẫm
        b["draft"] = [d for d in was["draft"] if d["chapter"] <= same and d["chapter"] not in ending]
        if {c["name"] for c in old["cast"]} - {c["name"] for c in out["cast"]}:  # lời và hình đã viết còn nhắc người vừa bỏ hoặc đổi tên
            b["draft"] = []
    if b["talk"] or any(s.get("says") for s in out["scenes"]):
        thoai.give_voices(out["cast"], sent["voice"])
    return out


# ---------- dàn ý ----------
def outline(p, cfg):
    """Dàn ý AI vừa lập, thay cho dàn ý và nhân vật đang có."""
    b = p["book"]
    got = vanhoc.outline(b["work"], cfg, p["content"], b["minutes"])
    if b["talk"]:
        thoai.give_voices(got["cast"], p["voice"])
    return {**{k: got[k] for k in ("title", "description", "tags", "say", "cast")}, "step": OPEN,
            "book": {**fresh(b["work"], b["minutes"], b["talk"]), **{k: got[k] for k in ("work", "author", "year", "place", "question", "reflection", "chapters")}, "checks": [{"text": x, "done": False, "chapter": 0} for x in got["check"]]}}


def opened(p):
    return {"scenes": [], "step": OPEN, "book": {**p["book"], "draft": [], "redo": 0, "checks": [x for x in p["book"]["checks"] if not x["chapter"]]}}


# ---------- lời kể ----------
def ready(p):
    """Báo bằng lời khi chưa viết được."""
    b = p["book"]
    if p["step"] == WAIT or not b["chapters"]:
        raise ValueError("Chưa có dàn ý.")
    if p["scenes"] and not b["redo"]:
        raise ValueError("Kịch bản đã viết xong. Muốn viết lại thì viết lại từng chương hoặc bấm Sửa dàn ý.")
    for n, c in enumerate(b["chapters"], 1):
        if len(c["plot"]) < 10:
            raise ValueError(f"Chương {n} chưa có nội dung.")


def again(p, n, plot):
    p["book"]["chapters"][n - 1]["plot"] = text(plot, 1500)
    p["book"].update(redo=n, draft=[])


def parts(chapters):
    """[(chương, phần, số phần)] tính từ 1. Chương dài chia nhiều lần hỏi AI."""
    return [(n, k, many) for n, c in enumerate(chapters, 1) for many in [max(math.ceil(c["minutes"] / vanhoc.PART - .2), 1)] for k in range(1, many + 1)]


def plan_of(p):
    b = p["book"]
    return {**{k: b[k] for k in ("work", "author", "year", "place", "question", "reflection", "chapters")}, "cast": p["cast"], "check": [x["text"] for x in b["checks"]]}


def write(p, cfg, keep, progress):
    """Viết các phần còn thiếu của cả phim, hoặc của riêng chương redo. Mỗi phần xong được đưa cho keep."""
    b, plan, draft = p["book"], plan_of(p), list(p["book"]["draft"])
    jobs = [j for j in parts(b["chapters"]) if b["redo"] in (0, j[0])]
    for i, (n, part, many) in enumerate(jobs):
        if any((d["chapter"], d["part"]) == (n, part) for d in draft):
            continue
        name = f"chương {n}/{len(b['chapters'])}" + (f", phần {part}/{many}" if many > 1 else "")
        progress(i / len(jobs), f"AI đang viết lời {name}")
        past = [s for s in p["scenes"] if s["chapter"] < n] + [s for d in sorted(draft, key=lambda d: (d["chapter"], d["part"])) if (d["chapter"], d["part"]) < (n, part) for s in d["scenes"]]
        got = vanhoc.narrate(plan, n - 1, cfg, [x for s in past for x in thoai.told(s)], part, many, p["content"], b["talk"])
        says = got["says"]
        progress((i + .4) / len(jobs), f"AI đang chọn hình {name}")
        shots, tunes = vanhoc.shoot(plan, got["lines"], cfg, [x for s in past[-3:] for x in s["shots"]][-3:], says)
        progress((i + .7) / len(jobs), f"AI đang soát hình {name}")
        shots = thoai.cover(vanhoc.arrange(vanhoc.review(plan, got["lines"], shots, cfg, says), got["lines"], says), got["lines"], says)
        near = [f"Câu này gần như chép nguyên tư liệu, nên viết lại: {got['lines'][k]}" for k in vanhoc.copied(got["lines"], p["content"])]
        one = {"chapter": n, "part": part, "scenes": [{**s, "chapter": n} for s in vanhoc.split(got["lines"], shots, tunes, says)], "check": got["check"] + near, "say": got["say"]}
        keep(one)
        draft.append(one)


def finished(p):
    """Ghép các phần đã viết thành kịch bản. Viết lại một chương thì chỉ thay cảnh và việc cần kiểm tra của chương đó."""
    b, n = p["book"], p["book"]["redo"]
    draft = sorted(b["draft"], key=lambda d: (d["chapter"], d["part"]))
    known = {x["text"] for x in b["checks"] if x["chapter"] != n or not n}
    new = [{"text": x, "done": False, "chapter": d["chapter"]} for d in draft for x in d["check"] if x and not (x in known or known.add(x))]
    p = {**p, "scenes": [s for s in p["scenes"] if n and s["chapter"] != n] + [s for d in draft for s in d["scenes"]], "say": list({x["word"]: x for d in [{"say": p["say"]}, *draft] for x in reversed(d["say"]) if x.get("word")}.values()),
         "book": {**b, "draft": [], "redo": 0, "checks": [x for x in b["checks"] if not n or x["chapter"] != n] + new}}
    return {**clean(p), "step": ""}


# ---------- hình của một câu ----------
ONE = vanhoc._obj(shot=vanhoc.SHOT)


def another(p, index, n, wish, cfg):
    """Hình khác thay cho hình thứ n của một cảnh, vẫn đi cùng câu cũ."""
    scene, plan = p["scenes"][index], plan_of(p)
    system = vanhoc.shot_prompt(plan) + (thoai.FILM if scene.get("says") else "") + """

VIỆC LẦN NÀY: chọn một hình KHÁC thay cho hình số <thay> trong <hinh>, vẫn cho thấy đúng việc câu của nó đang nói, khác các hình bên cạnh về cỡ hình hoặc vật chính. <y_muon> là điều người làm phim muốn thấy trong hình, theo nó nếu vẽ được bằng các từ ở trên. Trả về shot với cùng line."""
    chapter = plan["chapters"][scene["chapter"] - 1]
    user = "\n".join([vanhoc.tag("loi_ke", thoai.numbered(scene["lines"], {x["line"]: x["who"] for x in scene.get("says", [])})), vanhoc.tag("boi_canh", f"{plan['work']}. {chapter['name']}: {chapter['plot']}"),
                      vanhoc.tag("hinh", "\n".join(f"{i}. {vanhoc._brief(s)}" for i, s in enumerate(scene["shots"], 1))), vanhoc.tag("thay", n + 1), vanhoc.tag("y_muon", wish)])
    got = vanhoc.clean_shot(writer.ask(system, user, cfg, ONE).get("shot"), p["cast"], len(scene["lines"]), plan["place"])
    if not got:
        raise writer.WriterError("AI chưa chọn được hình khác. Hãy thử lại hoặc tự chọn.")
    return {**got, "line": scene["shots"][n]["line"]}


# ---------- từ để trang cho chọn ----------
SAYS = {"rong": "Toàn cảnh", "hai_nguoi": "Một, hai người", "can": "Gần mặt", "dam_dong": "Đám đông", "vat": "Đồ vật"}
NAMES = {"sex": ("Giới tính", {"nam": "Nam", "nu": "Nữ"}), "age": ("Tuổi", vanhoc.AGES), "build": ("Vóc người", {"vua": "Vừa", "gay": "Gầy", "map": "Mập"}), "skin": ("Nét mặt", {"a": "Người Á", "au": "Người Âu"}),
         "outfit": ("Trang phục", vanhoc.OUTFITS), "main": ("Màu áo", vanhoc.COLORS), "sub": ("Màu phụ", vanhoc.COLORS), "hair": ("Tóc", {**vanhoc.HAIRS, "trai_dao": "hơi dài", "van": "chải sát"}),
         "haircolor": ("Màu tóc", {"den": "Đen", "nau": "Nâu", "vang": "Vàng", "hung": "Hung", "bac": "Bạc"}), "beard": ("Râu", vanhoc.BEARDS), "hat": ("Mũ, khăn", vanhoc.HATS), "hatc": ("Màu mũ", vanhoc.COLORS)}


def words():
    """Các từ trang cho chọn, kèm tên ngắn. Thêm từ trong vanhoc.py thì trang có ngay."""
    short = lambda options: {k: v.split(",")[0][:1].upper() + v.split(",")[0][1:] for k, v in options.items()}
    return {"views": SAYS, "backs": short({**vanhoc.BACKS, "nen": "nền trơn"}), "outside": list(vanhoc.OUTSIDE), "inside": list(vanhoc.INSIDE), "lights": short(vanhoc.LIGHTS), "weathers": short(vanhoc.WEATHERS), "moves": short(vanhoc.MOVES),
            "items": short(vanhoc.ITEMS), "buildings": list(vanhoc.BUILDINGS), "room": list(vanhoc.ROOM), "objects": short(vanhoc.OBJECTS), "written": vanhoc.WRITTEN, "poses": short(vanhoc.POSES), "moods": short(vanhoc.MOODS), "crowds": short(vanhoc.CROWDS),
            "look": [{"key": k, "name": name, "options": short(options)} for k, (name, options) in NAMES.items()], "marks": short(vanhoc.MARKS), "animals": short(vanhoc.ANIMALS), "coats": short(vanhoc.COATS), "furs": vanhoc.FURS, "grown": short(vanhoc.GROWN), "gaits": short(vanhoc.GAITS), "gaits_of": vanhoc.GAITS_OF, "tempers": short(vanhoc.TEMPERS),
            "with": {"rieng": "Ở riêng", "canh": "Cạnh người", "chan": "Dưới chân", "vuot": "Được vuốt ve", "be": "Được bế", "cuoi": "Cho cưỡi", "dat": "Được dắt"}, "looks": 5, "people": 14, "chapters": MANY}


# ---------- hình nhân vật từ ảnh ----------
HEX = {"nau": "#7A5238", "nau_nhat": "#A9825A", "den": "#35302F", "trang": "#E9DFC8", "xam": "#8B8A83", "cham": "#3C4C63", "xanh_xam": "#62798A", "reu": "#66704A", "do_gach": "#A4503A", "do_tham": "#7C2E2C", "vang_dat": "#C2954B", "tim": "#6B5370", "hong": "#C98B82", "kem": "#D8C49C"}  # giống stage/vanhoc-nguoi.js
HAIR = {"den": "#2B2222", "nau": "#5B3D2B", "vang": "#B88E4E", "hung": "#8E4B2C", "bac": "#A8A196"}  # giống stage/vanhoc-nguoi.js


def nearest(color, known):
    rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return min(known, key=lambda k: sum((a - b) ** 2 for a, b in zip(rgb(color), rgb(known[k]))))


def from_photo(look, f):
    """Người anh.look đọc được từ ảnh, đổi sang các phần của kiểu này. Không đoán người Á hay người Âu, mục đó giữ như đang có."""
    girl = look in ("nu", "be_gai", "ba")
    dress = {"ba_ba": "ao_ba_ba" if girl else "ao_nau", "ao_dai": "tu_than" if girl else "ao_dai_the", "vay": "vay_dam", "khoac": "ao_khoac", "khoac_kin": "ao_khoac"}
    return {"sex": "nu" if girl else "nam", "age": {"be_trai": "tre_em", "be_gai": "tre_em", "ong": "gia", "ba": "gia"}.get(look, "lon"), "build": {"day": "map"}.get(f["build"], f["build"]),
            "hair": {"dung": "roi", "xoan": "xoan", "xu": "xoan", "bob": "trai_dao", "dai": "dai", "dai_xoan": "dai", "hai_ben": "dai", "duoi_ngua": "van", "bui": "bui", "hoi": "hoi", "troc": "troc"}.get(f["hair"], "ngan"), "haircolor": nearest(f["hair_color"], HAIR),
            "beard": {"khong": "khong", "ria": "ria", "ria_de": "quai_non", "quai_non": "quai_non", "ram": "rau_dai"}.get(f["beard"], "lom_chom"),
            "hat": {"non_la": "non_la", "luoi_trai": "mu_luoi_trai", "rong_vanh": "mu_rong", "phot": "mu_rong", "len": "mu_luoi_trai", "khan_trum": "khan_choang", "khan_van": "khan_van"}.get(f["hat"], "khong"), "hatc": nearest(f["hat_color"], HEX),
            "outfit": dress.get(f["top"]) or ("vay_dam" if f["bottom"] in ("chan_vay", "vay_dai") else "ao_ba_ba" if girl else "au_phuc"), "main": nearest(f["top_color"], HEX), "sub": nearest(f["bottom_color"], HEX)}


# ---------- làm video ----------
class Left:
    """Còn bao nhiêu giây nữa thì xong. Tốc độ vẽ lấy từ các đoạn của chính lượt này, lúc mới bắt đầu thì theo mức đã đo trên máy chủ. again: đang làm tiếp, một phần đã có trên đĩa."""
    usual, reads = 6.5, 1.3  # số giây để vẽ và để đọc một giây phim

    def __init__(self, seconds, formats, again=False, clock=time.monotonic):
        self.film, self.all, self.again, self.clock, self.last, self.took, self.drawn = seconds, seconds * formats, again, clock, None, 0, 0

    def tell(self, x, reading):
        """x là phần đã xong của việc đọc hoặc việc vẽ, từ 0 tới 1."""
        if reading:
            return None if self.again else round((1 - x) * self.film * self.reads + self.all * self.usual)
        now = self.clock()
        if self.last:
            took, drawn = now - self.last[0], (x - self.last[1]) * self.all
            if drawn <= 3 * took:  # nhanh hơn thế là đoạn có sẵn trên đĩa
                self.took, self.drawn = self.took + took, self.drawn + drawn
        self.last = now, x
        return round((1 - x) * self.all * (10 * self.usual + self.took) / (10 + self.drawn))


def length(p):
    return sum(vanhoc.seconds(x) for s in p["scenes"] for x in s["lines"]) + 1.25 * len(p["scenes"])


# ---------- khi đăng ----------
def marks(p, said):
    """[giây bắt đầu, tên] của từng chương. said là phụ đề của video vừa làm."""
    out, n, seen = [], 0, set()
    for s in p["scenes"]:
        if s["chapter"] not in seen:
            seen.add(s["chapter"])
            out.append([int(max(said[n][0] - .5, 0)) if out else 0, p["book"]["chapters"][s["chapter"] - 1]["name"] or f"Chương {s['chapter']}"])
        n += len(s["lines"])
    return out


def tail(p, fmt=None):
    """Phần tool viết thêm vào cuối mô tả: tác phẩm, tác giả và mốc giờ các chương để YouTube chia chương."""
    b, year = p["book"], lambda y: f"{-y} TCN" if y < 0 else str(y)
    a, at = b["author"], p["videos"].get(fmt or next(iter(p["videos"]), ""), {}).get("marks", [])
    life = f" ({year(a['born']) if a['born'] else '?'}-{year(a['died']) if a['died'] else '' if a['alive'] else '?'})" if a["born"] or a["died"] else ""
    about = [f"Tác phẩm: {b['work']}", a["name"] and f"Tác giả: {a['name']}{life}", b["year"] and f"Năm ra đời: {year(b['year'])}"]
    clock = lambda s: f"{s // 3600}:{s // 60 % 60:02}:{s % 60:02}" if s >= 3600 else f"{s // 60}:{s % 60:02}"
    return "\n".join(x for x in about if x) + ("\n\nCác chương:\n" + "\n".join(f"{clock(s)} {name}" for s, name in at) if at else "")


def about(p, fmt):
    """Mô tả đầy đủ khi đăng. YouTube nhận tối đa 5000 byte nên phần người dùng viết nhường chỗ cho mốc chương."""
    end = "\n\n" + tail(p, fmt)
    return p["description"].encode()[:4800 - len(end.encode())].decode(errors="ignore").rstrip() + end


# ---------- ảnh bìa ----------
COVERS = vanhoc._obj(covers=vanhoc._list(vanhoc._obj(text={"type": "string"}, shot=vanhoc.SHOT)))


def covers(p, many, words, cfg):
    """[{text, shot}] từ AI, chưa lọc. Chương cuối không đưa cho AI đọc nên không thể lộ kết cục."""
    plan = plan_of(p)
    told = plan["chapters"][:-1] or plan["chapters"]
    system = vanhoc.shot_prompt(plan) + f"""

VIỆC LẦN NÀY: thiết kế ảnh bìa YouTube cho phim, không chọn hình cho lời kể. Đưa ra đúng {many} mẫu khác hẳn nhau trong covers:
1. Nhân vật chính một mình, view can, nét mặt mạnh.
2. Hai người đối mặt, view hai_nguoi.
3. Nơi chốn hoặc đồ vật tượng trưng nhất của truyện, view rong hoặc vat.
- text: 2-{words} từ tiếng Việt có dấu, mỗi tiếng tính là một từ, gây tò mò, ba mẫu không dùng chung từ chính. Không chép tên phim, không dấu chấm, không emoji.
- Chữ nằm bên trái ảnh nên người và vật chính đặt bên phải, x từ 60 tới 88. Truyện xoay quanh một con vật thì một mẫu có nó.
- Trung thực với truyện, không nói truyện kết thúc ra sao. line luôn là 1."""
    user = vanhoc.tag("tac_pham", f"{p['title']}\n{plan['work']}, {plan['author']['name']}\n{plan['question']}") + "\n" + vanhoc.tag("chuong", "\n".join(f"{c['name']}: {c['plot']}" for c in told))
    return vanhoc.dicts(writer.ask(system, user, cfg, COVERS).get("covers"))


def cover(shot, p):
    """Hình của một mẫu bìa, người và vật nằm bên phải để chừa chỗ cho chữ."""
    s = vanhoc.clean_shot(shot, p["cast"], 1, p["book"]["place"]) or vanhoc.clean_shot({}, p["cast"], 1, p["book"]["place"])
    spots = {1: [74], 2: [64, 88]}.get(len(s["people"]), [58, 74, 90])
    people = [{**q, "x": x} for q, x in zip(sorted(s["people"], key=lambda q: q["x"]), spots)]
    pets = {"animals": [{**a, "x": x, "face": a["face"] if people else "trai"} for a, x in zip(s["animals"], [84, 62, 92, 56] if people else [74, 90, 60, 82])]} if s.get("animals") else {}
    return {**s, "line": 1, "move": "dung", "people": people, **pets}
