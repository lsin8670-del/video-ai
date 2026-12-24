"""Lời thoại trong phim tóm tắt tác phẩm: AI viết ai nói câu nào, mỗi người một giọng, và lúc ai nói thì hình phải thấy mặt người đó.

scene["says"] là [{line, who}], chỉ có khi cảnh có lời thoại. Câu không có trong đó do người kể chuyện đọc."""
import re

import voice
import writer
from writer import text

# ---------- giọng ----------
# Độ cao giữa của từng giọng Việt tính bằng Hz, đo trên ba câu đọc thử. Để chọn giọng già, trẻ và hai người không giống nhau.
HZ = {"Adam": 87, "Phạm Tuyên": 101, "Thiền Tâm Đức": 101, "Đức Trí": 101, "Xuân Vĩnh": 106, "Thiện Minh": 116, "Thái Sơn": 126, "Quang Sơn": 128, "Quốc Tuấn": 147, "Minh Triết": 154, "Minh Đức": 162, "Thanh Bình": 163, "Hải Đăng": 165,
      "Ngọc Trân": 186, "Ngọc Linh": 205, "Mai Anh": 208, "Ngọc Huyền": 216, "Quỳnh Anh": 222, "Thùy Dung": 222, "Kim Thanh": 233, "Mỹ Duyên": 238, "Thục Đoan": 250, "Trúc Ly": 253, "Đoan Trang": 254}
AGED = {("nam", "gia"): 101, ("nam", "lon"): 130, ("nam", "thieu_nien"): 165, ("nam", "tre_em"): 254, ("nu", "gia"): 190, ("nu", "lon"): 220, ("nu", "thieu_nien"): 250, ("nu", "tre_em"): 254}
HARSH = r"\b(ác|gian|cường hào|địa chủ|lý trưởng|bá hộ|cai|tù trưởng|tham|hung|dữ|nghiêm|thanh tra)\b"    # người như vậy thì giọng trầm hơn


def human(c):
    return not c["looks"][0].get("beast")


def give_voices(cast, narrator):
    """Gợi ý giọng cho người chưa có: đúng giới, hợp tuổi và tính, khác người kể và khác những người đã có giọng."""
    used, region = [narrator, *(c["voice"] for c in cast if c.get("voice"))], voice.VOICES[narrator][1]
    for c in cast:
        if c.get("voice") or not human(c):
            continue
        first = c["looks"][0]
        want = AGED[first["sex"], first["age"]] * (.9 if re.search(HARSH, c.get("role", "").lower()) else 1)
        sex = "nam" if first["sex"] == "nam" and first["age"] != "tre_em" else "nữ"           # không có giọng trẻ con nên bé trai cũng dùng giọng nữ cao

        def cost(name):
            alike = sum(max(.12 - abs(HZ[name] / HZ[u] - 1), 0) for u in used if u in HZ)
            return used.count(name) * 2 + abs(HZ[name] / want - 1) + alike * 1.5 + .05 * (voice.VOICES[name][1] != region) + .08 * (voice.VOICES[name][2] == "tin tức")
        c["voice"] = min((n for n in HZ if voice.VOICES[n][0] == sex), key=cost)
        used.append(c["voice"])


def heard(cast, scenes):
    """Nhân vật kèm giọng, chỉ giữ giọng của người có nói. Đổi giọng người chưa nói câu nào thì phim không đổi."""
    who = {x["who"] for s in scenes for x in s.get("says", [])}
    return [c if c["name"] in who else {k: v for k, v in c.items() if k != "voice"} for c in cast]


# ---------- ai nói câu nào ----------
def clean(says, places, cast):
    """places: số câu cũ -> số câu mới, vì câu trống đã bị bỏ. Con vật và người không có trong phim thì không nói."""
    people, out = {c["name"] for c in cast if human(c)}, {}
    for x in says if isinstance(says, list) else []:
        if isinstance(x, dict) and isinstance(x.get("line"), int) and x["line"] in places and isinstance(x.get("who"), str) and x["who"] in people:
            out.setdefault(places[x["line"]], x["who"])
    return [{"line": n, "who": out[n]} for n in sorted(out)]


def told(scene):
    """Lời của cảnh cho AI đọc, câu của nhân vật có ghi tên."""
    who = {x["line"]: x["who"] for x in scene.get("says", [])}
    return [f"{who[n]} nói: {line}" if n in who else line for n, line in enumerate(scene["lines"], 1)]


_text = {"type": "string"}
_obj = lambda **props: {"type": "object", "additionalProperties": False, "required": list(props), "properties": props}
TOLD = _obj(lines={"type": "array", "items": _obj(who=_text, text=_text, quote={"type": "boolean"})}, check={"type": "array", "items": _text}, say=writer.SCHEMA["properties"]["say"])
TELL = """- lines gồm lời kể và lời thoại xen nhau tự nhiên. who rỗng là người kể chuyện, là tên trong cast thì chính người đó nói câu ấy. Con vật không bao giờ nói. Người không có trong cast mà nói thì để người kể thuật lại.
- Khoảng một phần năm tới một phần ba số câu là lời thoại, chỉ ở chỗ các nhân vật thật sự nói với nhau trong tác phẩm hoặc tự nói với mình. Gom thành vài cuộc nói chuyện ngắn 2-5 câu qua lại, đừng rải đều từng câu lẻ. Đoạn chỉ có việc xảy ra thì không cần thoại.
- Lời thoại: 3-16 tiếng, đúng ngôi, đúng cách xưng hô, tuổi và tính người đó, như người thật đang nói. Không kèm "X nói:", không ngoặc kép. Câu kể ngay trước cuộc nói chuyện cho biết ai đang gặp ai, và không kể trước điều họ sắp nói.
- Lời thoại do bạn viết lại bằng lời khác, đúng ý, không chép nguyên tác. quote là true chỉ khi câu đó là một câu trích bạn nhớ từ tác phẩm, cả phim chỉ một, hai câu như vậy. Câu đó tự vào danh sách cần kiểm tra, đừng ghi lại vào check."""
FILM = """
Câu có ghi [tên nói] là lời của chính nhân vật đó: hình phải thấy rõ mặt người đang nói, view can (chỉ người đó) hoặc hai_nguoi (người đó và người nghe), không quay lưng, không che mặt. Người nghe quay mặt về người nói. Cuộc nói chuyện thì đổi qua lại giữa hai_nguoi và can của từng người, mỗi người đứng yên một bên."""


def said(rows, cast):
    """Lời AI viết thành (các câu, {câu: người nói}, việc cần kiểm tra)."""
    lines, says, check = [], {}, []
    pets, people = [{c["name"].lower(): c["name"] for c in cast if human(c) == yes} for yes in (False, True)]
    for x in rows if isinstance(rows, list) else []:
        if not isinstance(x, dict):
            continue
        who, line = text(x.get("who"), 40), text(x.get("text"), 400)
        if who:
            line = re.sub(rf"^{re.escape(who)}\s*(nói)?\s*:\s*", "", line.strip('"“”-– '), flags=re.I).strip('"“”-– ')
        if not line or who.lower() in pets:
            continue
        lines.append(line if who.lower() in people or not who else f"{who} nói: {line}")
        if who.lower() in people:
            says[len(lines)] = people[who.lower()]
        if x.get("quote") is True:
            check.append(f"Câu này trích từ tác phẩm theo trí nhớ, hãy so lại với nguyên văn: {line}")
    return lines, says, check


def numbered(lines, says):
    return "\n".join(f"{n}. " + (f"[{says[n]} nói] " if n in says else "") + x for n, x in enumerate(lines, 1))


# ---------- hình thấy mặt người nói ----------
HIDES = ("quay_lung", "nghi", "uong", "om_dau", "guc")      # dáng quay lưng hoặc tay che miệng
WALKS = ("di", "chay")                                     # hình nói chuyện đứng yên một chỗ, bước đi sẽ thành giậm chân
USUAL = {"look": 0, "x": 50, "z": "giua", "pose": "dung", "mood": "thuong", "face": "phai", "hold": "khong"}


def shown(s, who):
    """Hình này có thấy rõ mặt who không."""
    return s["view"] in ("can", "hai_nguoi") and any(p["who"] == who and p["pose"] not in HIDES for p in s["people"][:1 if s["view"] == "can" else 2])


def cover(shots, lines, says, only=None):
    """Câu nào có nhân vật nói thì hình của câu đó thấy mặt người ấy, hai người quay vào nhau và luân phiên cỡ hình. only: chỉ sửa hình của một câu."""
    out, sides = [], {}

    def person(who, n, s):
        near = sorted((abs(x["line"] - n), i, p) for i, x in enumerate([s, *shots]) for p in x["people"] if p["who"] == who) if who else []
        return {**USUAL, "who": who, **(near[0][2] if near else {})}

    def partner(who, n, s):
        close = [says[m] for d in (1, 2, 3) for m in (n - d, n + d) if says.get(m, who) != who]
        return next(iter(close + [p["who"] for x in [s, *out[-1:]] for p in x["people"] if p["who"] != who]), "")

    def place(who, other, n, s):
        """Mỗi người giữ một bên suốt cuộc nói chuyện."""
        if who not in sides:
            sides[who] = -sides[other] if other in sides else 1 if person(who, n, s)["x"] > person(other, n, s)["x"] else -1
        if other and sides.get(other) != -sides[who]:
            sides[other] = -sides[who]

    def frame(s, who, n):
        other, last = partner(who, n, s), out[-1] if out else None
        view = s["view"] if shown(s, who) else "can" if not other or last and last["view"] == "hai_nguoi" else "hai_nguoi"
        if last and last["view"] == view and shown(last, who):
            view = "hai_nguoi" if view == "can" and other else "can"
        place(who, other, n, s)
        people = []
        for name in [who, *([other] if view == "hai_nguoi" and other else [])]:
            p, me = person(name, n, s), name == who
            pose = ("noi" if me else "dung") if p["pose"] in (*HIDES, *WALKS, "dung" if me else "noi") else p["pose"]
            people.append({**p, "pose": pose, "z": "giua", "x": 50 + sides[name] * (6 if view == "can" else 20), "face": "trai" if sides[name] > 0 else "phai"})
        new = {**s, "line": n, "view": view, "people": people, "crowd": None if view != s["view"] else s["crowd"], "items": [] if s["view"] == "vat" else s["items"]}
        if s.get("animals"):
            new["animals"] = [a if a["whom"] in ("", *(p["who"] for p in people)) else {**a, "with": "rieng", "whom": ""} for a in s["animals"]]
        return new

    for n in range(1, len(lines) + 1):
        own, who = [s for s in shots if s["line"] == n], says.get(n)
        last = out[-1] if out else None
        if not who or only not in (None, n):
            out += own
        elif not own and last and last["line"] == n - 1 and says.get(n - 1) and shown(last, who):
            continue                                    # hai người đang cùng trong hình thì không cần cắt hình
        else:
            for s in own or [last or shots[0]]:
                out.append(frame(s, who, n))
    return out


def told_by(scene, n, who, cast):
    """Cảnh sau khi câu n đổi người nói. Chỉ hình của câu đó đổi theo."""
    says = clean([*(x for x in scene.get("says", []) if x["line"] != n), {"line": n, "who": who}], {i: i for i in range(1, len(scene["lines"]) + 1)}, cast)
    new = {k: v for k, v in scene.items() if k != "says"} | ({"says": says} if says else {})
    by = {x["line"]: x["who"] for x in says}
    now = [s for s in scene["shots"] if s["line"] == n] or [s for s in scene["shots"] if s["line"] < n][-1:]
    if n in by and not all(shown(s, by[n]) for s in now):
        new["shots"] = cover(scene["shots"], scene["lines"], by, n)
        after = n + 1
        if after <= len(scene["lines"]) and not any(s["line"] in (n, after) for s in scene["shots"]):     # câu sau đang dùng tiếp hình cũ thì vẫn dùng hình cũ
            new["shots"] = sorted([*new["shots"], {**now[-1], "line": after}], key=lambda s: s["line"])
    return new
