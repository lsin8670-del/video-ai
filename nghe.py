"""Nghe lời trong video: nghe.py <video> <file json>. In ra giây đã nghe tới.
nghe.py <video> soat <ngôn ngữ>: so lời với kịch bản, đọc các phần cần nghe từ stdin, mỗi phần xong in ra một dòng JSON."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

CHECK = len(sys.argv) > 3
model = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=2 if CHECK else 0, download_root=str(Path(__file__).parent / "voices/whisper"))


def sound(*cut):
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", *cut, "-i", sys.argv[1], "-map", "0:a:0?", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout  # video không có tiếng thì rỗng
    return np.frombuffer(pcm, np.float32)


def check(lang):
    """Nghe từng phần dưới 30 giây. Mỗi phần chỉ mã hoá tiếng một lần, vừa để nghe tự do vừa để hỏi Whisper tin từng từ trong kịch bản tới đâu. Câu còn ngờ thì nghe lại riêng."""
    from faster_whisper.tokenizer import Tokenizer

    import soat
    letters = Tokenizer(model.hf_tokenizer, True, task="transcribe", language=lang)
    ask = model.get_prompt(letters, [], without_timestamps=True)

    def hear(audio, lines, beam):
        """(lời nghe được, với mỗi câu là xác suất của từng cụm chữ cách nhau bằng dấu cách)"""
        frames = model.feature_extractor(audio)[:, :3000]
        coded = model.encode(np.pad(frames, ((0, 0), (0, 3000 - frames.shape[1]))))
        text = letters.decode([t for t in model.model.generate(coded, [ask], beam_size=beam, max_length=448)[0].sequences_ids[0] if t < letters.eot])
        chunks = []
        for w in model.find_alignment(letters, [[t for x in lines for t in letters.encode(" " + x)]], coded, frames.shape[1])[0]:
            if w["word"].startswith(" ") or not chunks:
                chunks.append([])
            if any(c.isalnum() for c in w["word"]):
                chunks[-1].append(float(w["probability"]))
        flat = iter([round(sum(c) / len(c), 3) if c else 1 for c in chunks])
        return text.strip(), [[next(flat, 1) for _ in x.split()] for x in lines]

    for part in json.load(sys.stdin):
        start, audio, lines = part["from"], sound("-ss", str(part["from"]), "-t", str(part["to"] - part["from"])), [x["text"] for x in part["lines"]]
        heard, trust = hear(audio, lines, 1) if len(audio) > 1600 else ("", [[0] * len(x.split()) for x in lines])
        again = {}
        for n in soat.doubts(lines, heard, trust, lang):
            x = part["lines"][n]
            own = audio[int(max(x["a"] - start - .15, 0) * 16000):int((x["b"] - start + .15) * 16000)]
            if len(own) > 1600:
                text, sure = hear(own, [x["text"]], 5)
                again[n] = {"heard": text, "trust": sure[0]}
        print(json.dumps({"n": part["n"], "heard": heard, "trust": trust, "again": again}), flush=True)


if CHECK:
    check(sys.argv[3])
    sys.exit()
audio = sound()
if not len(audio):
    Path(sys.argv[2]).write_text("[]")
    sys.exit()
parts, out = model.transcribe(audio, beam_size=1, vad_filter=True, condition_on_previous_text=False)[0], []
for s in parts:
    out.append([round(s.start, 2), round(s.end, 2), s.text.strip()])
    print(s.end, flush=True)
Path(sys.argv[2]).write_text(json.dumps(out, ensure_ascii=False))
