#!/bin/bash
umask 022
cd "$(dirname "$0")"
[ -x .venv/bin/python ] || { echo "Chưa cài. Hãy chạy ./cai-dat.sh trước."; exit 1; }
export PATH="$PWD/.tools/node/bin:$HOME/.local/bin:$PATH"
echo "Xưởng video: http://127.0.0.1:${VIDEO_TOOL_PORT:-8765} (Ctrl+C để dừng)"
exec .venv/bin/python -W ignore app.py
