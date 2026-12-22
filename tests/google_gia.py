"""Máy chủ Google giả cho Thống kê: kênh A đã bật kiếm tiền, kênh B chưa, kênh C nối từ trước."""
import json, math, sys, urllib.parse
from datetime import date, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def answer(self, code, body):
        data = json.dumps(body).encode(); self.send_response(code); self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def do_POST(self):
        f = dict(urllib.parse.parse_qsl(self.rfile.read(int(self.headers["Content-Length"])).decode()))
        self.answer(200, {"access_token": f["refresh_token"]})

    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = dict(urllib.parse.parse_qsl(u.query)); who = self.headers["Authorization"].split()[1]
        if who == "off": return self.answer(403, {"error": {"code": 403, "errors": [{"reason": "accessNotConfigured"}]}}) if u.path == "/reports" else self.answer(200, {"items": [{"statistics": {}}]})
        if u.path == "/channels": return self.answer(200, {"items": [{"statistics": {"subscriberCount": {"A": "15230", "B": "412"}.get(who, "38"), "viewCount": "1840210", "videoCount": "47"}}]})
        if u.path == "/videos": return self.answer(200, {"items": [{"id": i, "snippet": {"title": f"Vietnamese ghost story number {i}: the lamp by the river"}} for i in q["id"].split(",")]})
        names, k = q["metrics"].split(","), {"A": 1, "B": .06}[who]
        if "estimatedRevenue" in names and who != "A": return self.answer(403, {"error": {"code": 403, "errors": [{"reason": "forbidden"}]}})
        a, b = date.fromisoformat(q["startDate"]), date.fromisoformat(q["endDate"]); n = (b - a).days + 1
        def row(scale):
            v = int(5200 * scale * k); base = {"views": v, "engagedViews": v, "estimatedMinutesWatched": v * 4, "estimatedRevenue": round(v * .0031, 3), "subscribersGained": v // 90, "subscribersLost": v // 800, "likes": v // 30, "comments": v // 200, "averageViewDuration": 212, "averageViewPercentage": 41.7}
            return [base[m] for m in names]
        dim = q.get("dimensions")
        rows = {None: lambda: [row(n)], "day": lambda: [[str(a + timedelta(i)), *row(1 + .45 * math.sin(i / 3.1) + i / n * .6)] for i in range(n - 2)], "video": lambda: [[f"v{who}{i}", *row(n / (i + 2.2) / 2)] for i in range(8)],
                "country": lambda: [[c, *row(n / (i + 1.6) / 3)] for i, c in enumerate(["US", "VN", "GB", "AU", "CA", "PH", "IN", "DE", "SG"])], "creatorContentType": lambda: [["shorts", *row(n / 3)], ["videoOnDemand", *row(n / 3)]]}[dim]()
        self.answer(200, {"columnHeaders": [{"name": x} for x in ([dim] if dim else []) + names], "rows": rows})


def serve(port=0):
    return ThreadingHTTPServer(("127.0.0.1", port), Fake)
