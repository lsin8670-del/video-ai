"""Đăng nhập khi tool chạy ở địa chỉ công khai."""
import sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent.parent))
from fastapi.testclient import TestClient
import app
from login import Login


class LoginTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(); self.addCleanup(tmp.cleanup)
        self.account = Login(Path(tmp.name) / "dang-nhap.json", app.store)
        for k, v in {"DATA": Path(tmp.name), "URL": "https://thu.vn", "HOSTS": {"thu.vn"}, "account": self.account}.items():
            p = patch.object(app, k, v); p.start(); self.addCleanup(p.stop)

    def browser(self):
        return TestClient(app.app, base_url="https://thu.vn", follow_redirects=False)

    def enter(self, web, password):
        return web.post("/api/login", json={"password": password}).status_code

    def test_public_without_password_is_closed(self):
        web = self.browser()
        self.assertEqual((web.get("/api/projects").status_code, web.get("/").status_code, self.enter(web, "")), (401, 303, 409))

    def test_enter_change_and_leave(self):
        self.account.set("mat-khau-1"); web, other = self.browser(), self.browser()
        for path in ("/api/projects", "/api/settings", "/api/voices", "/api/projects/aaaaaaaaaaaa/files/ngang.mp4"):
            self.assertEqual(web.get(path).status_code, 401, path)
        self.assertEqual((web.get("/app.js").status_code, web.get("/dang-nhap").status_code, web.get("/style.css").status_code), (303, 200, 200))
        self.assertEqual((self.enter(web, "sai"), self.enter(web, "mat-khau-1"), self.enter(other, "mat-khau-1")), (403, 200, 200))
        self.assertEqual((web.get("/api/projects").status_code, web.get("/dang-nhap").headers["location"]), (200, "/"))
        self.assertEqual(web.put("/api/account", json={"password": "mat-khau-1", "new": "ngan"}).status_code, 422)
        self.assertEqual(web.put("/api/account", json={"password": "mat-khau-1", "new": "mat-khau-2"}).status_code, 200)
        self.assertEqual((web.get("/api/projects").status_code, other.get("/api/projects").status_code), (200, 401))
        web.post("/api/logout"); self.assertEqual(web.get("/api/projects").status_code, 401)

    def test_cookie_is_protected_and_cannot_be_forged(self):
        self.account.set("mat-khau-1"); web = self.browser()
        flags = web.post("/api/login", json={"password": "mat-khau-1"}).headers["set-cookie"].lower()
        self.assertTrue(all(x in flags for x in ("httponly", "secure", "samesite=lax")), flags)
        until, sign = self.account.ticket().split(".")
        for bad in ("", ".", "x.y", until, f"{int(until) + 1}.{sign}", f"{until}.é", "²." + sign, "1." + self.account._sign("1")):
            self.assertFalse(self.account.valid(bad), bad)

    def test_google_can_read_the_public_pages(self):
        web = self.browser()
        for page in ("gioi-thieu", "quyen-rieng-tu"):
            self.assertEqual(web.get(f"/{page}.html").status_code, 200)

    def test_guessing_is_stopped(self):
        self.account.set("mat-khau-1"); web = self.browser()
        self.assertEqual([self.enter(web, "sai") for _ in range(6)], [403] * 5 + [429])
        self.assertEqual(self.enter(web, "mat-khau-1"), 429)

    def test_own_machine_needs_no_password(self):
        with patch.object(app, "URL", "http://127.0.0.1:8765"):
            web = self.browser()
            self.assertEqual((web.get("/api/projects").status_code, web.get("/api/account").json()), (200, {"login": False}))


if __name__ == "__main__":
    unittest.main()
