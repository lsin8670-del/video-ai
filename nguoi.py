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
SHIRTS = {"xanh": "#3F6A94", "do": "#A9503F", "la": "#5E7B4C", "vang": "#B8863B", "tim": "#6A5785", "ngoc": "#3E7C80", "trang": "#E6E2D4", "den": "#2C2A2E"}  # giống stage/story.js
# Hình đầu tiên của từng dáng người khi nội dung không tả gì thêm.
FIRST = {
    "nam": {"hair": "ngan", "top": "so_mi"}, "nu": {"hair": "dai", "fringe": "lech", "top": "len"}, "be_trai": {"hair": "dinh", "top": "thun", "bottom": "short"}, "be_gai": {"hair": "hai_ben", "fringe": "mai", "top": "vay"},
    "ong": {"hair": "hoi", "hair_color": "#B9B2A4", "top": "so_mi"}, "ba": {"hair": "bui", "fringe": "ngoi", "hair_color": "#C4BDAF", "top": "ba_ba"},
}


def clean(figure):
    """Chỉ giữ các lựa chọn có sẵn và màu dạng #rrggbb. Không phải hình riêng thì trả về None."""
    if not isinstance(figure, dict) or not figure:
        return None
    word = lambda v, known: isinstance(v, str) and v in known
    out = {k: figure[k] if word(figure.get(k), known) else USUAL[k] for k, known in PARTS.items()}
    out |= {k: figure[k].upper() if isinstance(figure.get(k), str) and HEX.fullmatch(figure[k]) else USUAL[k] for k in COLORS}
    worn = figure.get("extras") if isinstance(figure.get("extras"), list) else []
    return {**out, "extras": [k for k in EXTRAS if k in worn]}


def first(look, said, shirt):
    """Hình đầu tiên: điều nội dung có nói (said), còn lại là thứ bình thường của dáng người đó và áo màu shirt."""
    usual = {**USUAL, "top_color": SHIRTS[shirt], **FIRST[look]}
    told = {k: said[k] for k in PARTS if said.get(k) in PARTS[k]} | {k: said[k] for k in COLORS if isinstance(said.get(k), str) and HEX.fullmatch(said[k])}
    return clean({**usual, **told, "extras": said.get("extras")})


def near(color):
    rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    return min(SHIRTS, key=lambda k: sum((a - b) ** 2 for a, b in zip(rgb(SHIRTS[k]), rgb(color))))


def bare(cast):
    """Nhân vật không kèm dòng giới thiệu, phần hình và dấu của video không cần tới."""
    return [{k: v for k, v in c.items() if k != "role"} for c in cast]
