"""Số liệu xem và doanh thu của từng kênh, lấy từ YouTube Data API và YouTube Analytics API."""
import json
import re
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import youtube

REPORT = "https://youtubeanalytics.googleapis.com/v2/reports"
DATA = "https://www.googleapis.com/youtube/v3/"
SUMS = {"views": "views", "estimatedMinutesWatched": "minutes", "subscribersGained": "gained", "subscribersLost": "lost", "likes": "likes", "comments": "comments",
        "averageViewDuration": "duration", "averageViewPercentage": "percent"}
LATE = 3  # YouTube cần 2-3 ngày để tính xong một ngày, lấy sớm hơn thì so với kỳ trước bị lệch
KEEP = 1800  # Google chỉ cập nhật vài lần mỗi ngày
_kept = {}


class ApiOff(Exception):
    """Dự án Google Cloud chưa bật YouTube Analytics API."""


def goal(today):
    """Điều kiện vào Chương trình Đối tác YouTube, tăng gấp đôi từ 1/2/2027."""
    more = 2 if today >= date(2027, 2, 1) else 1
    return {"subs": 1000, "hours": 4000 * more, "shorts": 10_000_000 * more}


def _get(url, token, params, doing):
    code, _, body = youtube._send(url + "?" + urllib.parse.urlencode(params), headers={"Authorization": "Bearer " + token}, timeout=30)
    if code == 200:
        return json.loads(body)
    if b"accessNotConfigured" in body or b"SERVICE_DISABLED" in body:
        raise ApiOff
    if code == 403 and "estimatedRevenue" in params.get("metrics", ""):
        return None  # Google trả 403 khi kênh chưa bật kiếm tiền
    youtube._fail(code, body, doing)


def _report(token, start, end, metrics, **more):
    got = _get(REPORT, token, {"ids": "channel==MINE", "startDate": start, "endDate": end, "metrics": metrics, **more}, "đọc thống kê")
    if got is None:
        return None
    names = [h["name"] for h in got["columnHeaders"]]
    return [dict(zip(names, row)) for row in got.get("rows") or []]


def _read(client, channel, days, today):
    token = youtube._token({"client_id": client["id"], "client_secret": client["secret"], "refresh_token": channel["token"], "grant_type": "refresh_token"}, "đọc thống kê")["access_token"]
    items = _get(DATA + "channels", token, {"part": "statistics", "mine": "true"}, "đọc kênh").get("items") or [{}]
    now = items[0].get("statistics", {})
    out = {"subs": int(now.get("subscriberCount", 0)), "views": int(now.get("viewCount", 0)), "videos": int(now.get("videoCount", 0)), "goal": goal(today)}
    scope = channel.get("scope", "")
    if youtube.STATS[0] not in scope:
        return {**out, "need": "scope"}
    end = today - timedelta(LATE)
    start = end - timedelta(days - 1)
    was = start - timedelta(days), start - timedelta(1)
    money = youtube.STATS[1] in scope
    ask = {
        "total": (start, end, ",".join(SUMS), {}), "before": (*was, ",".join(SUMS), {}),
        "days": (start, end, "views,estimatedMinutesWatched", {"dimensions": "day", "sort": "day"}),
        "top": (start, end, "views,estimatedMinutesWatched,averageViewPercentage", {"dimensions": "video", "sort": "-views", "maxResults": 10}),
        "countries": (start, end, "views", {"dimensions": "country", "sort": "-views", "maxResults": 25}),
        "year": (today - timedelta(365), end, "estimatedMinutesWatched", {"dimensions": "creatorContentType"}),
        "quarter": (today - timedelta(90), end, "engagedViews", {"dimensions": "creatorContentType"}),
        **({"earned": (start, end, "estimatedRevenue", {"dimensions": "day", "sort": "day", "currency": "USD"}), "earned_before": (*was, "estimatedRevenue", {"currency": "USD"}),
            "earners": (start, end, "estimatedRevenue,views", {"dimensions": "video", "sort": "-estimatedRevenue", "maxResults": 50, "currency": "USD"})} if money else {})}
    with ThreadPoolExecutor(5) as pool:
        got = dict(zip(ask, pool.map(lambda a: _report(token, a[0], a[1], a[2], **a[3]), ask.values())))
    total = lambda rows: {v: (rows[0].get(k) or 0) if rows else 0 for k, v in SUMS.items()}
    kind = lambda r: r["creatorContentType"].lower()
    paid = money and got["earned"] is not None
    earned = {r["day"]: r["estimatedRevenue"] or 0 for r in got.get("earned") or []}
    by_video = {r["video"]: r["estimatedRevenue"] or 0 for r in got.get("earners") or []}
    seen = {r["day"]: r for r in got["days"]}
    last = max([*seen, *earned], default="")  # ngày Google chưa tính xong thì không vẽ thành số 0
    every = [str(start + timedelta(n)) for n in range(days)]
    names = {}
    if got["top"]:
        names = {v["id"]: v["snippet"]["title"] for v in _get(DATA + "videos", token, {"part": "snippet", "id": ",".join(r["video"] for r in got["top"])}, "đọc tên video").get("items") or []}
    return {**out, "need": "", "paid": paid if money else None, "total": total(got["total"]), "before": total(got["before"]),
            "earned": sum(earned.values()) if paid else None, "earned_before": sum(r["estimatedRevenue"] or 0 for r in got["earned_before"] or []) if paid else None,
            "days": [{"day": d, "views": seen.get(d, {}).get("views", 0), "minutes": seen.get(d, {}).get("estimatedMinutesWatched", 0), "earned": earned.get(d, 0) if paid else None} for d in every if d <= last],
            "top": [{"id": r["video"], "title": names.get(r["video"], "Video đã xoá"), "views": r["views"], "minutes": r["estimatedMinutesWatched"], "percent": r["averageViewPercentage"], "earned": by_video.get(r["video"], 0) if paid else None} for r in got["top"]],
            "countries": [{"code": r["country"], "views": r["views"]} for r in got["countries"]],
            "hours_year": sum(r["estimatedMinutesWatched"] for r in got["year"] if kind(r) != "shorts") / 60, "shorts_quarter": sum(r["engagedViews"] for r in got["quarter"] if kind(r) == "shorts")}


def channel(client, c, days, fresh=False):
    """Số liệu của một kênh trong days ngày gần nhất. Lỗi của kênh này không làm hỏng kênh khác."""
    key = c["id"], days, c["token"]
    kept = _kept.get(key)
    if kept and not fresh and time.time() - kept["at"] < KEEP:
        return kept
    base = {"id": c["id"], "title": c["title"], "at": time.time()}
    try:
        _kept[key] = {**base, **_read(client, c, days, datetime.now(ZoneInfo("America/Los_Angeles")).date())}  # YouTube tính ngày theo giờ California
        return _kept[key]
    except ApiOff:
        return {**base, "need": "api"}
    except youtube.YouTubeError as e:
        return {**base, "need": "error", "error": str(e)}


def channels(client, items, days, fresh=False):
    with ThreadPoolExecutor(4) as pool:
        return list(pool.map(lambda c: channel(client, c, days, fresh), items))

def retention(client, c, video):
    """Tỷ lệ người còn xem ở từng phần trăm của video và ba chỗ mất nhiều người nhất."""
    if youtube.STATS[0] not in c.get("scope", ""):
        raise youtube.YouTubeError("Kênh này chưa cho quyền xem số liệu. Hãy nối lại kênh.")
    token = youtube._token({"client_id": client["id"], "client_secret": client["secret"], "refresh_token": c["token"], "grant_type": "refresh_token"}, "đọc thống kê")["access_token"]
    items = _get(DATA + "videos", token, {"part": "contentDetails", "id": video}, "đọc video").get("items") or []
    if not items:
        raise youtube.YouTubeError("Không tìm thấy video này trên kênh.")
    d, h, m, s = (int(x or 0) for x in re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", items[0]["contentDetails"]["duration"]).groups())
    length = d * 86400 + h * 3600 + m * 60 + s
    today = datetime.now(ZoneInfo("America/Los_Angeles")).date()  # Google chỉ có số liệu từ sau 1/7/2008, mỗi điểm là cuối một khoảng
    rows = _report(token, date(2009, 1, 1), today, "audienceWatchRatio", dimensions="elapsedVideoTimeRatio", filters="video==" + video) or []
    points = [{"at": round(r["elapsedVideoTimeRatio"] * length, 1), "left": round(r["audienceWatchRatio"] * 100, 1)} for r in sorted(rows, key=lambda r: r["elapsedVideoTimeRatio"])]
    falls = sorted(({"at": a["at"], "lost": round(a["left"] - b["left"], 1)} for a, b in zip(points, points[1:])), key=lambda x: -x["lost"])
    drops = []
    for x in falls:  # ba chỗ cách nhau, không lấy ba điểm liền nhau của cùng một dốc
        if len(drops) < 3 and x["lost"] >= 1 and all(abs(x["at"] - y["at"]) > length * .05 for y in drops):
            drops.append(x)
    return {"length": length, "points": points, "drops": sorted(drops, key=lambda x: x["at"])}
