"""Nghe lời trong video: nghe.py <video> <file json>. In ra giây đã nghe tới."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(Path(__file__).parent / "voices/whisper"))
pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", sys.argv[1], "-map", "0:a:0?", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout  # video không có tiếng thì rỗng
audio = np.frombuffer(pcm, np.float32)
if not len(audio):
    Path(sys.argv[2]).write_text("[]")
    sys.exit()
parts, out = model.transcribe(audio, beam_size=1, vad_filter=True, condition_on_previous_text=False)[0], []
for s in parts:
    out.append([round(s.start, 2), round(s.end, 2), s.text.strip()])
    print(s.end, flush=True)
Path(sys.argv[2]).write_text(json.dumps(out, ensure_ascii=False))
