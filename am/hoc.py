"""Học mô hình âm cho moi.py từ các câu hai bộ giọng đã đọc. Chỉ chạy lại khi đổi bộ giọng: python am/hoc.py vi cau.json (danh sách [lời đọc, file wav])."""
import json
import sys
import wave
from multiprocessing import Pool
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
import moi

ROUNDS, now = [1] * 7 + [2] * 3 + [4] * 4, None      # số cụm của mỗi bước tăng dần qua các vòng


def load(row):
    with wave.open(row[1]) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32768
    return moi.feats(a), row[2]


def place(x):
    """Mỗi khung thuộc bước nào. Vòng đầu chưa có mô hình thì chia đều, chỗ nhỏ nhất coi là lặng."""
    F, words = x
    steps, skip = moi.chain(words)
    if now:
        return moi.walk(moi.score(F, now, steps), skip)
    core = [i for i, s in enumerate(steps) if s[0] != "_"]
    even = np.array(core)[np.minimum(np.arange(len(F)) * len(core) // len(F), len(core) - 1)]
    return np.where(F[:, 0] < np.percentile(F[:, 0], 8), 0, even), 0


def fit(data, paths, most):
    pool, r = {}, np.random.default_rng(1)
    for (F, words), path in zip(data, paths):
        steps, _ = moi.chain(words)
        for s in set(path):
            pool.setdefault(steps[s], []).append(F[path == s])
    usual, out = np.concatenate([x for v in pool.values() for x in v]).var(0), {}
    for s, v in pool.items():
        X = np.concatenate(v)
        k = min(most, max(1, len(X) // 60))
        mu = X[r.choice(len(X), k, replace=False)] if k > 1 else X.mean(0)[None]
        for _ in range(8 if k > 1 else 1):
            z = ((X[:, None] - mu) ** 2 / usual).sum(2).argmin(1)
            mu = np.stack([X[z == i].mean(0) if (z == i).any() else mu[i] for i in range(k)])
        n = np.array([(z == i).sum() for i in range(k)]) + 1.0
        var = np.stack([(((X[z == i] - mu[i]) ** 2).sum(0) + usual * 8) / (n[i] + 7) for i in range(k)]) + .01
        out[s] = mu, 1 / var, np.log(n / n.sum()) - .5 * np.log(2 * np.pi * var).sum(1)
    return out


if __name__ == "__main__":
    lang, rows = sys.argv[1], json.loads(Path(sys.argv[2]).read_text())
    rows = [(text, path, words) for text, path in rows if (words := moi.sounds(text, lang))]
    with Pool(3) as pool:
        data = [x for x in pool.map(load, rows) if len(x[0]) > len(moi.chain(x[1])[0])]
    paths = [place(x)[0] for x in data]
    for most in ROUNDS:
        now = fit(data, paths, most)
        with Pool(3) as pool:
            got = pool.map(place, data, chunksize=20)
        paths = [p for p, _ in got]
        print(round(sum(s for _, s in got) / sum(len(F) for F, _ in data), 3), flush=True)
    names = sorted(now)
    np.savez_compressed(moi.AM / f"{lang}.npz", name=[p + str(k) for p, k in names], count=[len(now[s][2]) for s in names],
                        **{k: np.concatenate([now[s][i] for s in names]).astype(np.float32) for i, k in enumerate(("mu", "iv", "g"))})
