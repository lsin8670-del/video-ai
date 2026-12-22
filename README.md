# Xưởng video

Dán nội dung, chọn nơi đăng (YouTube, Shorts, TikTok), AI chia cảnh và viết lời đọc, xem và sửa, rồi xuất video 16:9, 9:16 hoặc cả hai. Chạy trên CPU.

## Chạy

    .venv/bin/python app.py

Mở http://127.0.0.1:8765. Tool chỉ nhận kết nối từ chính máy này.
Đổi cổng bằng `VIDEO_TOOL_PORT`, đổi thư mục dữ liệu bằng `VIDEO_TOOL_DATA`.

AI viết kịch bản dùng Claude Code đã đăng nhập trên máy, hoặc endpoint tương thích OpenAI nhập trong "Cài đặt AI".

## Cài mới

    uv venv -p 3.12 .venv
    uv pip install --python .venv/bin/python -r requirements.txt

Cần `ffmpeg`. Giọng Việt (VieNeu-TTS v3 Turbo, khoảng 700 MB) tự tải về `voices/hf` ở lần đọc đầu tiên. Giọng Anh (Piper en_US-ljspeech-high) tải một lần:

    mkdir -p voices
    U=https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ljspeech/high/en_US-ljspeech-high.onnx
    curl -L $U -o voices/en.onnx && curl -L $U.json -o voices/en.onnx.json

## Mã nguồn

- `writer.py`: gọi AI, chuẩn hoá kịch bản, tìm số không có trong nội dung gốc.
- `voice.py`: tạo giọng đọc, giữ lại từng câu đã đọc.
- `render.py`: vẽ hình, ghép video.
- `app.py`, `static/`: máy chủ và giao diện.
- `data/<mã>/`: kịch bản và video của từng lần làm.

Chạy test: `.venv/bin/python -m unittest tests.test_core`

## Giấy phép

VieNeu-TTS và các giọng có sẵn: Apache 2.0, dùng được cho video kiếm tiền. Giọng tiếng Anh LJ Speech: public domain. Font Be Vietnam Pro: OFL, xem `fonts/OFL.txt`.
