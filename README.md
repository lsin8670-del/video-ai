# Xưởng video

Dán nội dung, chọn nơi đăng (YouTube, Shorts, TikTok), AI chia cảnh và viết lời đọc, xem và sửa, rồi xuất video 16:9, 9:16 hoặc cả hai, có giọng đọc, hình minh hoạ và nhân vật dẫn chuyện. Chạy trên CPU.

Có hai kiểu video:

- **Sơ đồ động**: chữ, số liệu, biểu đồ, hình minh hoạ và nhân vật dẫn chuyện.
- **Kể chuyện người que**: người que vẽ tay diễn lại câu chuyện trong các bối cảnh, có thời tiết và tiếng động. AI chọn nhân vật, bối cảnh và hành động theo từng câu, sửa được trên trang.

## Chạy

    .venv/bin/python app.py

Mở http://127.0.0.1:8765. Tool chỉ nhận kết nối từ chính máy này.
Đổi cổng bằng `VIDEO_TOOL_PORT`, đổi thư mục dữ liệu bằng `VIDEO_TOOL_DATA`.

AI viết kịch bản dùng Claude Code đã đăng nhập trên máy, hoặc endpoint tương thích OpenAI nhập trong "Cài đặt AI".

## Cài mới

    uv venv -p 3.12 .venv
    uv pip install --python .venv/bin/python -r requirements.txt
    npm install

Cần `ffmpeg`, Node 22 trở lên và Google Chrome. Giọng Việt (VieNeu-TTS v3 Turbo, khoảng 700 MB) tự tải về `voices/hf` ở lần đọc đầu tiên. Giọng Anh (Piper en_US-ljspeech-high) tải một lần:

    mkdir -p voices
    U=https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ljspeech/high/en_US-ljspeech-high.onnx
    curl -L $U -o voices/en.onnx && curl -L $U.json -o voices/en.onnx.json

## Đăng YouTube

Bấm "Kênh YouTube" trên trang và làm theo các bước để tạo Client ID của Google (một lần), rồi nối kênh. Quyền đăng nằm trong `data/youtube.json`, chỉ tài khoản của bạn trên máy đọc được. TikTok không cấp quyền đăng tự động cho công cụ cá nhân, nên nút "Đăng TikTok" chép mô tả, tải video và mở trang đăng của TikTok.

## Mã nguồn

- `youtube.py`: nối kênh và đăng video.
- `writer.py`: gọi AI, chuẩn hoá kịch bản, tìm số không có trong nội dung gốc.
- `voice.py`: tạo giọng đọc, giữ lại từng câu đã đọc.
- `stage/`: vẽ hình, dùng chung cho trang sửa và video. `stage.js` là kiểu sơ đồ, `story.js` là kiểu người que.
- `sound.py`: tổng hợp tiếng động cho kiểu người que.
- `art.py`: tìm hình minh hoạ theo emoji, thêm vài hình tự vẽ.
- `render.py`: quay `stage/` thành từng đoạn bằng HyperFrames, ghép đoạn và tiếng. Đoạn không đổi được dùng lại ở lần làm sau.
- `app.py`, `static/`: máy chủ và giao diện.
- `data/<mã>/`: kịch bản và video của từng lần làm.

Chạy test (cần `playwright` trong `.venv` và Google Chrome): `.venv/bin/python -m unittest discover -s tests`

## Giấy phép

VieNeu-TTS và các giọng có sẵn: Apache 2.0, dùng được cho video kiếm tiền. Giọng tiếng Anh LJ Speech: public domain. Font Be Vietnam Pro: OFL, xem `fonts/OFL.txt`. Hình minh hoạ Fluent Emoji của Microsoft: MIT. HyperFrames: Apache 2.0. GSAP: giấy phép chuẩn miễn phí của GSAP, dùng được cho mục đích thương mại.
