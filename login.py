"""Mật khẩu và phiên đăng nhập, cho bản chạy trên máy chủ."""
import hashlib
import hmac
import json
import secrets
import time
from threading import Lock

COOKIE, DAYS = "phien", 30
TRIES, WAIT = 5, 300  # sai 5 lần thì địa chỉ đó phải chờ 5 phút


def _hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2 ** 15, r=8, p=1, maxmem=2 ** 26).hex()


class Login:
    def __init__(self, path, write):
        self.path, self.write, self.wrong, self.lock = path, write, {}, Lock()
        self.saved = json.loads(path.read_text()) if path.exists() else None

    def set(self, password):
        """Đặt mật khẩu mới. Mọi phiên cũ hết hiệu lực vì khoá ký cũng đổi."""
        if len(password) < 8:
            raise ValueError("Mật khẩu cần ít nhất 8 ký tự.")
        salt = secrets.token_hex(16)
        saved = {"salt": salt, "hash": _hash(password, salt), "key": secrets.token_hex(32)}
        self.write(self.path, saved, 0o600)
        self.saved = saved

    def waiting(self, who):
        """Số giây địa chỉ này còn phải chờ."""
        with self.lock:
            now = time.time()
            self.wrong = {k: v for k, v in self.wrong.items() if v[1] > now}
            count, until = self.wrong.get(who, (0, 0))
            return round(until - now) if count >= TRIES else 0

    def check(self, who, password):
        with self.lock:  # tính trước khi so, để gửi dồn nhiều lượt cùng lúc cũng không quá số lần
            count = self.wrong.get(who, (0, 0))[0] + 1
            self.wrong[who] = (count, time.time() + WAIT)
        if count > TRIES or not hmac.compare_digest(_hash(password, self.saved["salt"]), self.saved["hash"]):
            return False
        with self.lock:
            self.wrong.pop(who, None)
        return True

    def _sign(self, until):
        return hmac.new(bytes.fromhex(self.saved["key"]), until.encode(), "sha256").hexdigest()

    def ticket(self):
        until = str(int(time.time()) + DAYS * 86400)
        return f"{until}.{self._sign(until)}"

    def valid(self, ticket):
        until, _, sign = (ticket or "").partition(".")
        return bool(self.saved) and until.isascii() and until.isdigit() and hmac.compare_digest(sign.encode(), self._sign(until).encode()) and int(until) > time.time()
