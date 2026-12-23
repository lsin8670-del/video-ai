"""Lịch làm video của từng kênh: tới giờ thì làm một video rồi để đó chờ duyệt. Ở đây không có đường nào đăng video, chỉ người dùng bấm mới đăng."""
import json
import logging
import threading
import time
from contextvars import ContextVar
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

import bao
import goiy
import writer

VN = timezone(timedelta(hours=7))  # Asia/Ho_Chi_Minh, quanh năm không đổi giờ
TRIES, WAITING, REST = 3, 2, 300  # số lần thử mỗi bước, số video chờ duyệt tối đa của một kênh, số giây nghỉ trước khi thử lại
STEPS = {"y_tuong": "nghĩ được truyện mới", "viet": "viết được kịch bản", "cham": "chấm được kịch bản", "phim": "làm được video", "bia": "làm được ảnh bìa"}
OPTIONAL = {"cham", "bia"}  # hỏng thì video vẫn xem và duyệt được
EMPTY = {"on": False, "days": [], "time": "19:00", "since": 0, "last": "", "run": None, "wait": [], "failed": [], "why": ""}
soft = ContextVar("soft", default=False)  # việc tạo trong lúc này là của lịch


class Yielded(writer.WriterError):
    """Việc của lịch tự dừng."""


class Halted(Exception):
    """Người dùng bấm Dừng."""


class Job(dict):
    """Một việc trong hàng. Việc của lịch thấy có việc người dùng bấm thì dừng ở lần báo tiến độ kế tiếp, đoạn hình và giọng đã xong được dùng lại."""
    def __init__(self, jobs, **about):
        super().__init__(about)
        self.jobs, self.soft, self.stopped, self.yielded, self.review, self.halt = jobs, soft.get(), False, False, None, False

    def update(self, **new):
        if self.halt and "progress" in new and "state" not in new:
            raise Halted("Đã dừng.")
        if self.soft and "progress" in new and "state" not in new and (self.stopped or any(running(j) and not getattr(j, "soft", False) for j in list(self.jobs.values()))):
            self.yielded = True
            raise Yielded("Đã nhường cho việc bạn vừa bấm. Lịch sẽ tự làm tiếp.")
        super().update(**new)


def running(job):
    return job["state"] == "running"


def day(at):
    return datetime.fromtimestamp(at, VN).date().isoformat()


def slots(plan, now, steps):
    """Các lượt của lịch quanh lúc này. Mỗi ngày nhiều nhất một lượt, kể cả khi đổi giờ, nên một tuần không quá 7 video."""
    hour, minute = map(int, plan["time"].split(":"))
    today = datetime.fromtimestamp(now, VN).replace(hour=hour, minute=minute, second=0, microsecond=0)
    for n in steps:
        d = today + timedelta(n)
        if plan["on"] and d.weekday() in plan["days"] and d.date().isoformat() > plan["last"]:
            yield d.timestamp()


def due_slot(plan, now):
    """Lượt gần nhất đã tới giờ mà chưa làm. Máy chủ tắt qua nhiều lượt thì chỉ làm một."""
    return next((at for at in slots(plan, now, range(0, -8, -1)) if plan["since"] < at <= now), 0)


def next_slot(plan, now):
    return next((at for at in slots(plan, now, range(8)) if at > now), 0)


class Planner:
    """tool là app.py. Trạng thái nằm trong lich.json, chỉ việc đang chạy là nhớ trong máy."""
    def __init__(self, tool):
        self.tool, self.now, self.lock, self.mine = tool, time.time, threading.RLock(), {}

    def start(self):
        def loop():
            while True:
                self.tick()
                time.sleep(5)
        threading.Thread(target=loop, daemon=True).start()

    # ---------- sổ ----------
    def file(self):
        path = self.tool.DATA / "lich.json"
        f = {"hieu": False, "kenh": {}, **(json.loads(path.read_text()) if path.exists() else {})}
        f["kenh"] = {cid: {**EMPTY, **plan} for cid, plan in f["kenh"].items()}
        return f

    def change(self, cid, act):
        with self.lock:
            f = self.file()
            act(f["kenh"].setdefault(cid, {**EMPTY, "wait": [], "failed": []}))
            f["hieu"] = f["hieu"] or f["kenh"][cid]["on"]  # đã đọc lời nhắc về kiếm tiền
            self.tool.store(self.tool.DATA / "lich.json", f)

    def set(self, cid, on, days, hour):
        def act(plan):
            new = {"on": on, "days": sorted(set(days)), "time": hour}
            if any(plan[k] != v for k, v in new.items()):
                plan.update(new, since=self.now(), why="")  # giờ đã qua trước lúc đặt không tính là lỡ
        self.change(cid, act)

    def project(self, pid):
        return self.tool.load(pid) if pid and (self.tool.DATA / pid / "project.json").exists() else None

    def waiting(self, cid):
        """Video đã đăng hoặc đã xoá thì không còn chờ duyệt."""
        items = self.file()["kenh"].get(cid, EMPTY)["wait"]
        return [x for x in items if (p := self.project(x["pid"])) and not p["posts"]]

    # ---------- chạy ----------
    def tick(self):
        try:
            linked, plans = {c["id"]: c for c in self.tool.youtube_file()["channels"]}, self.file()["kenh"]
        except Exception:
            return logging.exception("Không đọc được lịch")
        for cid, plan in plans.items():
            try:
                if cid in linked:
                    self.advance(cid, plan, linked[cid]["title"])
                elif plan["on"] or plan["run"]:
                    self.cut(cid)
            except Exception:
                logging.exception("Lịch của kênh %s lỗi", cid)

    def cut(self, cid):
        job = self.mine.pop(cid, None)
        if job:
            job.stopped = True
        self.change(cid, lambda plan: plan.update(on=False, run=None, why="Kênh đã bị ngắt nên lịch tự tắt. Bật lại nếu muốn làm tiếp."))

    def advance(self, cid, plan, title):
        run = plan["run"]
        if not run:
            at = due_slot(plan, self.now())
            if not at:
                return
            run = None if len(self.waiting(cid)) >= WAITING else {"slot": at, "pid": "", "idea": "", "step": "", "tries": 0, "after": 0, "error": "", "skip": [], "notes": [], "review": None}
            self.change(cid, lambda now: now.update(last=day(at), run=run))
            if not run:
                return
        job = self.mine.get(cid)
        if job and running(job):
            return
        if self.mine.pop(cid, None):
            if job.yielded:
                run["tries"] -= 1
            elif job["state"] == "failed":
                run.update(error=job["message"], after=self.now() + REST * run["tries"])
            run["review"] = job.review or run["review"]
        self.go_on(cid, run, title)

    def go_on(self, cid, run, title):
        if not run["pid"] and run["idea"]:  # tool tắt ngay sau khi tạo video từ ý tưởng
            run["pid"] = next((x["made"] for x in self.tool.ideas_file().get(cid, []) if x["id"] == run["idea"]), "")
        p = self.project(run["pid"])
        if run["pid"] and not p:  # người dùng đã xoá video đang làm dở
            return self.change(cid, lambda plan: plan.update(run=None))
        step = self.need(cid, run, p)
        if step in OPTIONAL and step == run["step"] and run["tries"] >= TRIES:
            run["skip"].append(step)
            run["notes"].append(f"Không {STEPS[step]}. {run['error'] or 'Tool bị tắt giữa chừng nhiều lần.'}")
            step = self.need(cid, run, p)
        if not step:
            return self.finish(cid, run, p, title)
        if step != run["step"]:
            run.update(step=step, tries=0, after=0, error="")
        if run["tries"] >= TRIES:
            return self.give_up(cid, run, p, title)
        if self.now() >= run["after"] and not any(running(j) for j in list(self.tool.jobs.values())):
            run["tries"] += 1
            self.keep(cid, run)  # ghi trước khi chạy: bước làm sập tool cũng bị đếm, không lặp mãi
            self.send(cid, run, p)
        self.keep(cid, run)

    def keep(self, cid, run):
        self.change(cid, lambda plan: plan.update(run=run))

    def need(self, cid, run, p):
        """Bước đầu tiên chưa có kết quả. Nhìn vào kết quả nên tool tắt lúc nào cũng làm tiếp đúng chỗ."""
        if not p:
            return "viet" if self.idea(cid) else "y_tuong"
        if not p["scenes"]:
            return "viet"
        if not run["review"] and "cham" not in run["skip"]:
            return "cham"
        seen = self.tool.view(p)
        if any(f not in seen["videos"] or seen["videos"][f]["stale"] for f in p["formats"]):
            return "phim"
        return "bia" if "ngang" in p["formats"] and not seen["covers"] and "bia" not in run["skip"] else ""

    def idea(self, cid):
        """Ý tưởng cũ nhất chưa dùng. Ý tưởng có video đã xoá vẫn tính là dùng rồi."""
        return next((x for x in self.tool.ideas_file().get(cid, []) if not x["made"] and not x["dropped"]), None)

    def send(self, cid, run, p):
        tool, step, key = self.tool, run["step"], run["pid"] or "lich " + cid
        token = soft.set(True)
        try:
            if step == "y_tuong":
                tool.start(key, "ideas", "AI đang nghĩ truyện", lambda job: (job.update(progress=0), tool.more_ideas(cid)))
            elif step == "viet" and p:
                tool.compose(key)
            elif step == "viet":
                run["idea"] = self.idea(cid)["id"]
                self.keep(cid, run)
                run["pid"] = key = tool.make_idea(cid, run["idea"])["id"]
            elif step == "cham":
                tool.start(key, "review", "AI đang chấm kịch bản", lambda job: self.review(key, job))
            elif step == "phim":
                tool.make(key, tool.Build(formats=p["formats"]))
            else:
                tool.new_covers(key, tool.Covers())
            self.mine[cid] = tool.jobs[key]
        except HTTPException as e:
            run.update(error=e.detail, after=self.now() + REST * run["tries"])
        finally:
            soft.reset(token)

    def review(self, pid, job):
        """Chấm rồi thay luôn các câu mở đầu AI gợi ý."""
        job.update(progress=0)
        got, used = goiy.review(self.tool.load(pid), self.tool.settings()), []

        def change(p):
            for x in got["lines"]:
                lines = p["scenes"][x["scene"]]["lines"] if x["scene"] < len(p["scenes"]) else []
                if x["line"] < len(lines) and lines[x["line"]] == x["old"]:
                    lines[x["line"]] = x["text"]
                    used.append(x)
        self.tool.change_project(pid, change)
        job.review = {"score": got["score"], "verdict": got["verdict"], "used": len(used), "slow": got["slow"]}

    def finish(self, cid, run, p, title):
        item = {"pid": p["id"], "review": run["review"], "notes": run["notes"], "at": self.now()}
        left = self.waiting(cid)
        self.change(cid, lambda plan: plan.update(run=None, wait=[*(x for x in left if x["pid"] != p["id"]), item]))
        bao.tell("duyet", f"Video \"{p['title']}\" của kênh {title} đã làm xong và đang chờ bạn duyệt.", "lich")

    def give_up(self, cid, run, p, title):
        if p and not p["scenes"]:  # chưa viết được chữ nào: bỏ video rỗng, trả ý tưởng về kho cho lượt sau
            self.tool.remove(p["id"])
            self.tool.change_ideas(cid, lambda items: [x.update(made="") for x in items if x["id"] == run["idea"]])
            p = None
        text = f"Không {STEPS[run['step']]} sau {TRIES} lần. {run['error'] or 'Tool bị tắt giữa chừng nhiều lần.'}"
        one = {"date": day(run["slot"]), "slot": run["slot"], "text": text, "pid": p["id"] if p else "", "title": p["title"] if p else ""}
        self.change(cid, lambda plan: plan.update(run=None, failed=[*(x for x in plan["failed"] if x["date"] != one["date"]), one][-5:]))
        bao.tell("loi", f"Lịch của kênh {title}: {text}", "lich")

    # ---------- cho trang ----------
    def state(self):
        y, f, titles = self.tool.youtube_file(), self.file(), {}
        out = []
        for c in y["channels"]:
            plan, about = f["kenh"].get(c["id"], EMPTY), y["plans"].get(c["id"], {})
            titles[c["id"]] = c["title"]
            out.append({"id": c["id"], "title": c["title"], "topic": bool(about.get("topic")), "next": next_slot(plan, self.now()), "full": plan["on"] and len(self.waiting(c["id"])) >= WAITING,
                        "run": self.seen(c["id"], plan["run"]), **{k: plan[k] for k in ("on", "days", "time", "why", "failed")}})
        return {"hieu": f["hieu"], "kenh": out, "cho": [self.item(cid, titles.get(cid, ""), x) for cid in f["kenh"] for x in self.waiting(cid)]}

    def seen(self, cid, run):
        if not run:
            return None
        job, p = self.mine.get(cid), self.project(run["pid"])
        live = job is not None and running(job)
        return {"pid": run["pid"], "title": p["title"] if p else "", "message": job["message"] if live else "", "progress": job["progress"] if live else 0, "error": run["error"], "after": run["after"], "slot": run["slot"]}

    def item(self, cid, title, x):
        p = self.tool.view(self.project(x["pid"]))
        fmt = "ngang" if "ngang" in p["videos"] else next(iter(p["videos"]), "")
        job = p["job"]
        return {**x, "cid": cid, "channel": title, "format": fmt, "video": p["videos"].get(fmt), "job": {k: job[k] for k in ("kind", "state", "message", "progress")} if job else None,
                **{k: p[k] for k in ("title", "lang", "covers", "chosen", "covered")}}
