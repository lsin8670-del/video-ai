"""Tạo giọng đọc và giữ lại từng câu, để bản nghe thử giống hệt bản trong video."""
import ctypes
import gc
import hashlib
import os
import re
import sys
import unicodedata
import wave
from pathlib import Path
from threading import RLock

import numpy as np

ROOT = Path(__file__).parent
MODELS = ROOT / "voices"
SR = 48000
os.environ["HF_HOME"] = str(MODELS / "hf")
READY = MODELS / "hf" / "da-tai-xong"  # chỉ có sau lần đọc đầu tiên, để tải dở thì lần sau tải tiếp
if READY.exists():
    os.environ["HF_HUB_OFFLINE"] = "1"

# Giọng có sẵn của VieNeu-TTS v3 Turbo: tên -> (giới tính, miền, phong cách)
VOICES = {
    "Mai Anh": ("nữ", "Bắc", "tin tức"), "Ngọc Huyền": ("nữ", "Bắc", "tự nhiên"), "Trúc Ly": ("nữ", "Bắc", "tự nhiên"),
    "Đoan Trang": ("nữ", "Bắc", "tự nhiên"), "Ngọc Linh": ("nữ", "Bắc", "kể chuyện"), "Quỳnh Anh": ("nữ", "Bắc", "đọc truyện"),
    "Hải Đăng": ("nam", "Bắc", "tự nhiên"), "Minh Đức": ("nam", "Bắc", "tin tức"), "Phạm Tuyên": ("nam", "Bắc", "tự nhiên"),
    "Xuân Vĩnh": ("nam", "Bắc", "tự nhiên"), "Quốc Tuấn": ("nam", "Bắc", "tự nhiên"), "Adam bựa": ("nam", "Bắc", "tự nhiên"),
    "Thiện Minh": ("nam", "Bắc", "kể chuyện"), "Thanh Bình": ("nam", "Bắc", "kể chuyện"), "Thiền Tâm Đức": ("nam", "Bắc", "kể chuyện"),
    "Ngọc Trân": ("nữ", "Trung", "tự nhiên"), "Quang Sơn": ("nam", "Trung", "tự nhiên"),
    "Thùy Dung": ("nữ", "Nam", "tin tức"), "Thục Đoan": ("nữ", "Nam", "kể chuyện"), "Mỹ Duyên": ("nữ", "Nam", "đọc truyện"),
    "Kim Thanh": ("nữ", "Nam", "đọc truyện"), "Minh Triết": ("nam", "Nam", "tin tức"), "Adam": ("nam", "Nam", "tự nhiên"),
    "Thái Sơn": ("nam", "Nam", "kể chuyện"), "Đức Trí": ("nam", "Nam", "đọc truyện"),
}
# Giọng tiếng Anh của Kokoro: tên -> mã giọng
ENGLISH = {
    "Michael": "am_michael", "Fenrir": "am_fenrir", "Puck": "am_puck", "Onyx": "am_onyx", "George": "bm_george", "Fable": "bm_fable", "Lewis": "bm_lewis",
    "Heart": "af_heart", "Bella": "af_bella", "Sarah": "af_sarah", "Aoede": "af_aoede", "Kore": "af_kore", "Emma": "bf_emma", "Isabella": "bf_isabella", "Nicole": "af_nicole",
}
STYLES = {"Michael": "kể chuyện", "Onyx": "trầm", "George": "kể chuyện", "Lewis": "trầm", "Heart": "kể chuyện", "Emma": "kể chuyện", "Nicole": "thì thầm"}
VOICES |= {n: ("nam" if k[1] == "m" else "nữ", "Mỹ" if k[0] == "a" else "Anh", STYLES.get(n, "tự nhiên")) for n, k in ENGLISH.items()}
DEFAULT = "Mai Anh"
DEFAULTS = {"vi": DEFAULT, "en": "Michael"}
SAMPLE = {"vi": "Xin chào, đây là giọng đọc cho video của bạn. Năm 2026, cứ 10 người thì 7 người xem video trên điện thoại.",
          "en": "They say that on rainy nights, in an old village by the river, you can still hear her singing. Nobody has lived in that house for 20 years."}

_loaded, _lock = {}, RLock()


def language(name):
    return "en" if name in ENGLISH else "vi"


def fit(name, lang):
    """Giọng này nếu đọc được ngôn ngữ của video, nếu không thì giọng mặc định của ngôn ngữ đó."""
    return name if name in VOICES and language(name) == lang else DEFAULTS[lang]


def release():
    """Trả lại khoảng 1,5 GB bộ nhớ của bộ giọng."""
    with _lock:
        _loaded.clear()
        gc.collect()
        if sys.platform == "linux":
            ctypes.CDLL(None).malloc_trim(0)  # không có dòng này thì tiến trình vẫn giữ hơn 1 GB đã giải phóng


def pronounce(text, custom):
    for word, spoken in sorted(custom.items(), key=lambda kv: -len(kv[0])):
        if word.strip() and spoken.strip():
            text = re.sub(rf"(?<!\w){re.escape(word)}(?!\w)", lambda _: spoken, text)
    return text


def _generate(text, lang, name, speed=0.95):
    with _lock:
        if lang == "en":
            import soxr
            from kokoro_onnx import Kokoro
            if "en" not in _loaded:
                _loaded["en"] = Kokoro(str(MODELS / "kokoro/kokoro-v1.0.onnx"), str(MODELS / "kokoro/voices-v1.0.bin"))
            # Giọng Anh đánh vần từng chữ có dấu tiếng Việt, nên bỏ dấu trước khi đọc.
            plain = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).replace("đ", "d").replace("Đ", "D")
            if not re.search(r"\w", plain):
                return np.zeros(SR // 4)
            audio, rate = _loaded["en"].create(plain, voice=ENGLISH[name], speed=speed, lang="en-gb" if ENGLISH[name][0] == "b" else "en-us")
            return soxr.resample(audio, rate, SR)
        if "vi" not in _loaded:
            from vieneu import Vieneu
            _loaded["vi"] = Vieneu()
        audio = _loaded["vi"].infer(text, voice=name)
        READY.touch()
        return audio


def cached(folder, text, lang, name, *speed):
    key = [lang, name, text, *map(str, speed)]
    return Path(folder) / (hashlib.sha256("\0".join(key).encode()).hexdigest()[:24] + ".wav")


def speak(folder, line, lang, name, custom, *speed):
    """Âm thanh của một câu, đã cắt khoảng lặng hai đầu và đưa về cùng độ to."""
    text = pronounce(line, custom)
    path = cached(folder, text, lang, name, *speed)
    with _lock:
        if not path.exists():
            a = _generate(text, lang, name, *speed)
            loud = np.flatnonzero(np.abs(a) > 0.01)
            if len(loud):
                a = a[max(loud[0] - SR // 50, 0):loud[-1] + SR // 15]
                a = a * min(0.1 / max(np.sqrt(np.mean(a ** 2)), 1e-4), 0.95 / np.abs(a).max())
            path.parent.mkdir(parents=True, exist_ok=True)
            save(path.with_suffix(".tmp"), a)
            path.with_suffix(".tmp").replace(path)
    with wave.open(str(path)) as w:
        return np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32768


def act(a, look):
    """Đổi giọng theo dáng nhân vật: trẻ con cao và nhanh hơn, người già trầm và chậm hơn, hồn ma có tiếng vọng."""
    speed = {"be_trai": 1.14, "be_gai": 1.12, "ong": 0.94, "ba": 0.95}.get(look)
    if speed:
        return np.interp(np.arange(int(len(a) / speed)) * speed, np.arange(len(a)), a)
    if look == "ma":
        out = np.concatenate([a, np.zeros(int(SR * .7))])
        for n in range(1, 5):
            late = int(SR * .13 * n)
            out[late:late + len(a)] += a * .42 ** n
        return out * min(1, .95 / max(np.abs(out).max(), 1e-4))
    return a


def forget(folder, lines, lang, name, custom):
    for line in lines:
        cached(folder, pronounce(line, custom), lang, name).unlink(missing_ok=True)


def save(path, a):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes())
