"""Hình riêng cho người que: các phần chọn được và cách giữ chúng trong kịch bản. stage/nguoi.js vẽ, anh.py chọn hộ từ ảnh."""
import re

PARTS = {
    "face": {"tron": "Tròn", "dai": "Dài", "vuong": "Vuông"},
    "build": {"gay": "Gầy", "vua": "Vừa", "day": "Đậm"},
    "hair": {"ngan": "Ngắn", "re_ngoi": "Ngắn, rẽ ngôi", "vuot": "Vuốt ngược", "dinh": "Húi cua", "dung": "Dựng", "xoan": "Xoăn ngắn", "xu": "Xù tròn", "bob": "Ngang cằm", "dai": "Dài thẳng", "dai_xoan": "Dài xoăn",
             "duoi_ngua": "Đuôi ngựa", "hai_ben": "Buộc hai bên", "bui": "Búi", "hoi": "Hói, còn hai bên", "troc": "Trọc"},
    "fringe": {"mai": "Mái bằng", "lech": "Rẽ lệch", "ngoi": "Rẽ giữa"},
    "beard": {"khong": "Không", "lun_phun": "Lún phún", "ria": "Ria mép", "de": "Chòm ở cằm", "ria_de": "Ria và chòm cằm", "quai_non": "Quai nón", "ram": "Râu dài"},
    "glasses": {"khong": "Không", "tron": "Tròn", "vuong": "Vuông", "mat_meo": "Mắt mèo", "ram": "Kính râm"},
    "hat": {"khong": "Không", "non_la": "Nón lá", "luoi_trai": "Mũ lưỡi trai", "rong_vanh": "Mũ rộng vành", "phot": "Mũ phớt", "len": "Mũ len", "bao_hiem": "Mũ bảo hiểm", "khan_trum": "Khăn trùm đầu", "khan_van": "Khăn vấn"},
    "top": {"thun": "Áo thun", "so_mi": "Sơ mi", "khoac": "Áo khoác mở", "khoac_kin": "Áo khoác kéo khoá", "vest": "Vest", "len": "Áo len", "hoodie": "Áo có mũ", "ba_ba": "Áo bà ba", "ao_dai": "Áo dài", "vay": "Váy liền"},
    "bottom": {"dai": "Quần dài", "short": "Quần soóc", "chan_vay": "Chân váy", "vay_dai": "Chân váy dài"},
}
EXTRAS = {"khan": "Khăn quàng", "day_chuyen": "Dây chuyền", "bong_tai": "Bông tai", "tui": "Túi đeo", "ca_vat": "Cà vạt"}
COLORS = {"skin": "Màu da", "hair_color": "Màu tóc, râu", "hat_color": "Màu mũ", "top_color": "Màu áo", "bottom_color": "Màu quần, chân váy", "scarf_color": "Màu khăn, cà vạt", "bag_color": "Màu túi"}
USUAL = {**{k: next(iter(v)) for k, v in PARTS.items()}, "build": "vua", "skin": "#EFC9A4", "hair_color": "#17130F", "hat_color": "#3F6A94", "top_color": "#3F6A94", "bottom_color": "#33415C", "scarf_color": "#A9503F", "bag_color": "#6B4A30", "extras": []}
HEX = re.compile(r"#[0-9A-Fa-f]{6}")


def clean(figure):
    """Chỉ giữ các lựa chọn có sẵn và màu dạng #rrggbb. Không phải hình riêng thì trả về None."""
    if not isinstance(figure, dict) or not figure:
        return None
    word = lambda v, known: isinstance(v, str) and v in known
    out = {k: figure[k] if word(figure.get(k), known) else USUAL[k] for k, known in PARTS.items()}
    out |= {k: figure[k].upper() if isinstance(figure.get(k), str) and HEX.fullmatch(figure[k]) else USUAL[k] for k in COLORS}
    worn = figure.get("extras") if isinstance(figure.get("extras"), list) else []
    return {**out, "extras": [k for k in EXTRAS if k in worn]}


def keep(old, new):
    """Kịch bản viết lại: nhân vật trùng tên giữ hình đã chọn, kèm dáng và màu áo đi với hình đó."""
    had = {c["name"].casefold(): c for c in old if c.get("figure")}
    out = []
    for c in new:
        if was := had.get(c["name"].casefold()):
            c = {**c, "figure": was["figure"]}
            if c["look"] != "ma" and was["look"] != "ma":
                c |= {"shirt": was["shirt"], **({"look": was["look"], "voice": was["voice"]} if was["look"] != c["look"] else {})}  # giọng đi theo dáng
        out.append(c)
    return out
