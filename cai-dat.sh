#!/bin/bash
# Cài Xưởng video trên Ubuntu, Debian hoặc WSL2. Chạy lại được khi bị ngắt giữa chừng hoặc khi cập nhật.
set -euo pipefail
umask 022
cd "$(dirname "$0")"
buoc() { printf '\n== %s\n' "$*"; }
loi() { printf '\nLỗi: %s\n' "$*" >&2; exit 1; }
[ "$(uname -sm)" = "Linux x86_64" ] || loi "Chỉ hỗ trợ Linux x86_64. Trên Windows hãy cài trong WSL2, xem README."
export PATH="$PWD/.tools/bin:$PWD/.tools/node/bin:$PATH"
mkdir -p .tools voices
root() { if [ "$(id -u)" = 0 ]; then "$@"; else sudo "$@"; fi; }
goi() { command -v apt-get >/dev/null || loi "Máy thiếu: $*. Hãy cài bằng trình quản lý gói của máy rồi chạy lại."; root apt-get update -q; root apt-get install -y -q "$@"; }

buoc "1/5 Công cụ hệ thống"
thieu=()
for x in curl ffmpeg xz; do command -v $x >/dev/null || thieu+=("${x/#xz/xz-utils}"); done
[ -e /etc/ssl/certs/ca-certificates.crt ] || thieu+=(ca-certificates)
[ ${#thieu[@]} = 0 ] || goi "${thieu[@]}"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  N=https://nodejs.org/dist/latest-v22.x
  sums=$(curl -fsSL $N/SHASUMS256.txt | grep 'linux-x64.tar.xz$')
  f=${sums##* }
  curl -fL --retry 3 "$N/$f" -o ".tools/$f"
  (cd .tools && sha256sum -c <<<"$sums" && rm -rf node && mkdir node && tar -xJf "$f" -C node --strip-components=1 && rm "$f")
fi
command -v uv >/dev/null || curl -fsSL https://astral.sh/uv/install.sh | env UV_INSTALL_DIR="$PWD/.tools/bin" UV_NO_MODIFY_PATH=1 sh

buoc "2/5 Thư viện Python"
[ -x .venv/bin/python ] || uv venv -q -p 3.12 .venv
uv pip install -q --python .venv/bin/python -r requirements.txt -c constraints.txt

buoc "3/5 Bộ dựng video"
npm ci --no-audit --no-fund --loglevel=error
export HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_SKIP_SKILLS=1 DO_NOT_TRACK=1
hf() { node node_modules/hyperframes/bin/hyperframes.mjs browser "$1"; }
# HyperFrames từ chối chạy khi tài khoản khác ghi được vào hai thư mục này, mặc định của Debian là như vậy.
mkdir -p ~/.cache && chmod go-w ~ ~/.cache
hf ensure
chrome=$(hf path | tail -1)
if ldd "$chrome" | grep -q 'not found'; then
  am=libasound2; apt-cache show libasound2t64 >/dev/null 2>&1 && am=libasound2t64
  goi libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libdbus-1-3 fontconfig $am
  ! ldd "$chrome" | grep 'not found' || loi "Chrome còn thiếu các thư viện trên."
fi

buoc "4/5 Giọng tiếng Anh (340 MB)"
mkdir -p voices/kokoro
for f in voices-v1.0.bin kokoro-v1.0.onnx; do
  [ -s "voices/kokoro/$f" ] || { curl -fL --retry 3 "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f" -o voices/tai-do && mv voices/tai-do "voices/kokoro/$f"; }
done

buoc "5/5 Giọng tiếng Việt (700 MB) và đọc thử"
.venv/bin/python -W ignore - <<'PY'
import tempfile, voice
with tempfile.TemporaryDirectory() as d:
    for lang, text in (("vi", "Xin chào."), ("en", "Hello.")):
        assert len(voice.speak(d, text, lang, voice.DEFAULTS[lang], {})) > 4000, "Không tạo được giọng " + lang
PY

printf '\nĐã cài xong. Chạy ./chay.sh rồi mở http://127.0.0.1:%s\n' "${VIDEO_TOOL_PORT:-8765}"
command -v claude >/dev/null || echo "Máy chưa có Claude Code: cài và đăng nhập, hoặc nhập endpoint và API key trong Cài đặt AI trên trang."
