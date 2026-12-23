"""Nối kênh YouTube bằng OAuth của Google và đăng video. Tool không bao giờ thấy mật khẩu Gmail."""
import base64
import hashlib
import http.client
import json
import re
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
REVOKE = "https://oauth2.googleapis.com/revoke"
CHANNELS = "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"
SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly"
# Chỉ để hiện thống kê, thiếu thì vẫn đăng được video
STATS = ("https://www.googleapis.com/auth/yt-analytics.readonly", "https://www.googleapis.com/auth/yt-analytics-monetary.readonly")
# Để gửi phụ đề và xếp danh sách phát, thiếu thì vẫn đăng được video
MORE = "https://www.googleapis.com/auth/youtube.force-ssl"
API = "https://www.googleapis.com/youtube/v3/"
THUMBNAIL = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set"
CAPTIONS = "https://www.googleapis.com/upload/youtube/v3/captions"
CHUNK = 8 * 1024 * 1024  # phải là bội số của 256 KB
REASONS = {
    "quotaExceeded": "Hôm nay đã hết lượt đăng qua API. Lượt mới tính lại vào khoảng 14-15 giờ chiều theo giờ Việt Nam.",
    "uploadLimitExceeded": "Kênh đã đăng quá số video YouTube cho phép trong ngày. Hãy thử lại vào ngày mai.",
    "youtubeSignupRequired": "Tài khoản Google này chưa có kênh YouTube. Hãy tạo kênh trước.",
    "accessNotConfigured": "Dự án Google Cloud chưa bật YouTube Data API v3. Bật xong chờ vài phút rồi thử lại.",
    "insufficientPermissions": "Kênh chưa cho phép đăng video. Hãy nối lại kênh và đánh dấu đủ các quyền.",
    "invalidPublishAt": "YouTube không nhận giờ hẹn này. Hãy chọn giờ khác.",
    "uploadRateLimitExceeded": "Kênh vừa gửi quá nhiều ảnh bìa. Hãy đợi vài giờ rồi bấm Gửi lại.",
    "invalidTitle": "YouTube không nhận tiêu đề này.", "invalidTags": "YouTube không nhận các thẻ này.", "invalidDescription": "YouTube không nhận mô tả này.",
}


spent = lambda url, writing: None  # app.py gắn vào để đếm hạn mức đã dùng


class YouTubeError(Exception):
    reason = ""  # mã lỗi của Google


def _send(url, data=None, headers=None, method=None, timeout=60):
    """Trả về (mã, header, nội dung), kể cả khi mã báo lỗi. Rớt mạng thì mã là 0."""
    spent(url, data is not None)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data, headers or {}, method=method), timeout=timeout) as r:
            return r.status, r.headers, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.headers, e.read()
    except (urllib.error.URLError, OSError, http.client.HTTPException):
        return 0, {}, b""


def _fail(code, body, doing):
    try:
        e = json.loads(body)["error"]
        reason = e["errors"][0]["reason"] if isinstance(e, dict) else e
    except (ValueError, KeyError, IndexError, TypeError):
        reason = ""
    if code == 0:
        raise YouTubeError(f"Không kết nối được Google khi {doing}. Kiểm tra mạng rồi thử lại.")
    if reason == "invalid_grant":
        raise YouTubeError("Google không còn cho phép đăng lên kênh này. Hãy nối lại kênh trong mục YouTube.")
    if reason in ("invalid_client", "unauthorized_client"):
        raise YouTubeError("Client ID hoặc Client secret không đúng.")
    e = YouTubeError(REASONS.get(reason) or f"Google báo lỗi {code}{f' ({reason})' if reason else ''} khi {doing}.")
    e.reason = reason
    raise e


def _token(fields, doing):
    code, _, body = _send(TOKEN, urllib.parse.urlencode(fields).encode())
    if code != 200:
        _fail(code, body, doing)
    return json.loads(body)


def begin(client, email, redirect):
    """Trả về (địa chỉ trang cho phép của Google, state, verifier)."""
    state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    ask = {"client_id": client["id"], "redirect_uri": redirect, "response_type": "code", "scope": " ".join([SCOPES, *STATS, MORE]), "state": state, "code_challenge": challenge,
           "code_challenge_method": "S256", "access_type": "offline", "prompt": "consent select_account" if not email else "consent"}
    return AUTH + "?" + urllib.parse.urlencode({**ask, **({"login_hint": email} if email else {})}), state, verifier


def finish(client, code, verifier, redirect):
    """Đổi mã một lần lấy quyền lâu dài, trả về kênh vừa nối."""
    got = _token({"client_id": client["id"], "client_secret": client["secret"], "code": code, "code_verifier": verifier,
                  "grant_type": "authorization_code", "redirect_uri": redirect}, "nối kênh")
    if set(SCOPES.split()) - set(got.get("scope", "").split()) or not got.get("refresh_token"):
        raise YouTubeError("Chưa đủ quyền. Hãy nối lại và đánh dấu tất cả các ô quyền mà Google hỏi.")
    status, _, body = _send(CHANNELS, headers={"Authorization": "Bearer " + got["access_token"]})
    if status != 200:
        _fail(status, body, "đọc tên kênh")
    items = json.loads(body).get("items") or []
    if not items:
        raise YouTubeError(REASONS["youtubeSignupRequired"])
    return {"id": items[0]["id"], "title": items[0]["snippet"]["title"], "token": got["refresh_token"], "scope": got["scope"]}


def forget(channel):
    _send(REVOKE, urllib.parse.urlencode({"token": channel["token"]}).encode(), timeout=15)


def plain(s):
    """YouTube không nhận dấu < và > trong tiêu đề, mô tả, thẻ."""
    return re.sub(r"[<>]", "", s or "").strip()


def details(project, privacy, kids, at=0):
    """Tiêu đề, mô tả, thẻ đúng giới hạn của YouTube. at: giờ hẹn công khai, YouTube bắt để riêng tư tới lúc đó."""
    about = plain(project["description"]).encode()[:4900].decode(errors="ignore")
    tags, size = [], 0
    for t in map(plain, project["tags"]):
        size += len(t) + 1 + (2 if " " in t else 0)
        if t and size <= 480:
            tags.append(t)
    title = plain(project["title"])[:100] or "Video mới"
    part = f" | {plain(project['series'])} #{project['episode']}" if project.get("series") and project.get("episode") else ""
    if len(title + part) <= 100 and plain(project.get("series")).lower() not in title.lower():
        title += part
    when = {"publishAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(at))} if at else {}
    return {"snippet": {"title": title, "description": about, "tags": tags,
                        "categoryId": "24" if project["style"] == "nguoi_que" else "27", "defaultLanguage": project["lang"], "defaultAudioLanguage": project["lang"]},
            "status": {"privacyStatus": "private" if at else privacy, "selfDeclaredMadeForKids": kids, **when}}


def upload(client, channel, path, body, progress):
    """Đăng file, gửi từng khúc và tự nối lại khi rớt mạng. Trả về mã video."""
    token, got_at = "", 0

    def auth():
        nonlocal token, got_at
        if time.time() - got_at > 2400:  # quyền tạm sống một giờ, video dài có thể gửi lâu hơn
            token = _token({"client_id": client["id"], "client_secret": client["secret"], "refresh_token": channel["token"], "grant_type": "refresh_token"}, "xin quyền đăng")["access_token"]
            got_at = time.time()
        return {"Authorization": "Bearer " + token}

    size, sent, fails = path.stat().st_size, 0, 0
    code, headers, reply = _send(UPLOAD, json.dumps(body).encode(), {**auth(), "Content-Type": "application/json; charset=UTF-8",
                                                                    "X-Upload-Content-Length": str(size), "X-Upload-Content-Type": "video/mp4"})
    if code != 200:
        _fail(code, reply, "bắt đầu đăng video")
    session = headers["Location"]
    with open(path, "rb") as f:
        while True:
            f.seek(sent)
            part = f.read(CHUNK)
            code, headers, reply = _send(session, part, {**auth(), "Content-Type": "video/mp4", "Content-Range": f"bytes {sent}-{sent + len(part) - 1}/{size}"}, "PUT", 600)
            if code == 0 or code >= 500:
                fails += 1
                if fails > 8:
                    _fail(code, reply, "gửi video")
                time.sleep(min(2 ** fails, 60))
                code, headers, reply = _send(session, b"", {**auth(), "Content-Range": f"bytes */{size}"}, "PUT")
                if code == 0 or code >= 500:
                    continue
            if code in (200, 201):
                return json.loads(reply)["id"]
            if code != 308:
                _fail(code, reply, "gửi video")
            now = int(headers["Range"].rsplit("-", 1)[1]) + 1 if headers.get("Range") else 0
            fails, sent = 0 if now > sent else fails, now
            progress(sent / size)

def access(client, channel, doing="xin quyền đăng"):
    return {"Authorization": "Bearer " + _token({"client_id": client["id"], "client_secret": client["secret"], "refresh_token": channel["token"], "grant_type": "refresh_token"}, doing)["access_token"]}


def _call(url, data, auth, kind, doing, had=None):
    """had: mã lỗi báo rằng lần trước đã gửi được rồi, coi như xong."""
    code, _, reply = _send(url, data, {**auth, "Content-Type": kind}, "POST", 120)
    if code not in (200, 201):
        try:
            _fail(code, reply, doing)
        except YouTubeError as e:
            if not had or e.reason != had:
                raise
    return json.loads(reply)


def thumbnail(auth, video, path):
    try:
        _call(THUMBNAIL + "?uploadType=media&videoId=" + video, path.read_bytes(), auth, "image/jpeg", "gắn ảnh bìa")
    except YouTubeError as e:
        verify = " Kênh phải xác minh số điện thoại ở youtube.com/verify mới dùng được ảnh bìa riêng." if e.reason == "forbidden" else ""
        raise YouTubeError(f"Chưa gắn được ảnh bìa. {e}{verify}")


def caption(auth, video, lang, srt):
    edge = "ranh-gioi-" + secrets.token_hex(12)
    about = json.dumps({"snippet": {"videoId": video, "language": lang, "name": "", "isDraft": False}})
    body = f"--{edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{about}\r\n--{edge}\r\nContent-Type: application/octet-stream\r\n\r\n{srt}\r\n--{edge}--\r\n"
    _call(CAPTIONS + "?uploadType=multipart&part=snippet", body.encode(), auth, "multipart/related; boundary=" + edge, "gửi phụ đề", "captionExists")


def playlist(auth, title, lang):
    return _call(API + "playlists?part=snippet,status", json.dumps({"snippet": {"title": plain(title)[:150], "defaultLanguage": lang}, "status": {"privacyStatus": "public"}}).encode(), auth, "application/json", "tạo danh sách phát")["id"]


def add_to_playlist(auth, playlist, video):
    _call(API + "playlistItems?part=snippet", json.dumps({"snippet": {"playlistId": playlist, "resourceId": {"kind": "youtube#video", "videoId": video}}}).encode(), auth, "application/json", "xếp vào danh sách phát", "videoAlreadyInPlaylist")
