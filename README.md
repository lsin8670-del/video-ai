# Xưởng video

Dán nội dung, chọn nơi đăng (YouTube, YouTube Shorts hoặc TikTok), AI chia cảnh và viết lời đọc, xem và sửa, rồi xuất video 16:9, 9:16 hoặc cả hai, có giọng đọc, hình minh hoạ và nhân vật dẫn chuyện. Chạy trên CPU.

Có ba kiểu video:

- **Sơ đồ động**: chữ, số liệu, biểu đồ, hình minh hoạ và nhân vật dẫn chuyện.
- **Kể chuyện người que**: người que vẽ tay diễn lại câu chuyện trong các bối cảnh, có thời tiết và tiếng động. AI chọn bối cảnh và hành động theo từng câu, sửa được trên trang. Có sẵn cảnh Việt Nam như đình làng, giếng cổ, bến đò, và các loại ma như Ma Da, Ma Trơi, Ma Xó, Ma Lai (chọn trong bước "Nhân vật").
- **Tóm tắt tác phẩm**: phim vẽ tay kể lại một tác phẩm văn học trong 3 tới 30 phút, có người kể chuyện, chia theo chương.

Video người que đi qua bốn bước: **Nội dung**, **Nhân vật**, **Kịch bản**, **Video và đăng**. AI đọc nội dung và liệt kê nhân vật rồi dừng lại. Bạn chỉnh hình, giọng, vai, thêm hoặc bớt người, xong bấm **Viết kịch bản**. Kịch bản chỉ dùng đúng những nhân vật đó. Để trống thì video chỉ có người dẫn truyện. Khi đã có kịch bản, đổi hình và giọng áp dụng ngay, còn thêm, bớt, đổi tên thì phải viết lại. Lịch làm video và nút **Viết luôn** không dừng ở bước Nhân vật.

Video tóm tắt tác phẩm cũng đi qua bốn bước đó, chỉ cần tên tác phẩm:

1. **Nội dung**: AI lập dàn ý rồi dừng. Bạn sửa, thêm, bớt, đổi thứ tự chương. Trang ghi tác phẩm có thể còn được bảo hộ hay không, tính theo năm mất của tác giả.
2. **Nhân vật**: mỗi người có thể có vài dáng theo thời gian và một giọng riêng, tool gợi ý theo giới và tuổi. Bỏ chọn **Nhân vật có lời thoại** thì chỉ có người kể chuyện. Bấm **Viết kịch bản** thì AI mới viết.
3. **Kịch bản**: sửa từng câu, đổi người nói, đổi từng hình, viết lại từng chương. Đổi người nói thì hình của câu đó đổi theo để thấy mặt người nói. Đánh dấu dần các mục trong **Cần kiểm tra**.
4. **Video và đăng**: mỗi phút phim mất khoảng 8 phút để làm. Bấm **Dừng** hoặc tool bị tắt thì lần sau làm tiếp, giữ lại các đoạn đã vẽ. Mô tả khi đăng có thêm tên tác phẩm, tác giả và mốc giờ các chương.

Kiểu này chỉ có tiếng Việt, chưa dùng được trong lịch làm video.

## Cài đặt

Cần Ubuntu hoặc Debian 64-bit, 8 GB RAM trở lên và khoảng 5 GB ổ đĩa. Trên Windows, mở PowerShell chạy `wsl --install -d Ubuntu`, khởi động lại máy, rồi làm các bước dưới đây trong cửa sổ Ubuntu.

    sudo apt install -y git
    git clone https://github.com/lsin8670-del/video-ai.git
    cd video-ai
    ./cai-dat.sh

Script tự cài ffmpeg, Node, Python, trình duyệt dựng hình và giọng đọc. Bị ngắt giữa chừng thì chạy lại.

AI viết kịch bản dùng một trong hai cách:

- [Claude Code](https://code.claude.com/docs/en/setup) đã đăng nhập trên máy đó.
- Endpoint tương thích OpenAI và API key, nhập trong "Cài đặt" trên trang.

## Chạy

    ./chay.sh

Mở http://127.0.0.1:8765. Tool chỉ nhận kết nối từ chính máy này.
Đổi cổng bằng `VIDEO_TOOL_PORT`, đổi thư mục dữ liệu bằng `VIDEO_TOOL_DATA`.

Muốn mở ra Internet thì đặt mật khẩu, đặt tool sau Caddy để có HTTPS, rồi chạy với `VIDEO_TOOL_URL=https://ten-mien`. Có địa chỉ công khai thì tool luôn đòi đăng nhập.

    .venv/bin/python app.py mat-khau

    # /etc/caddy/Caddyfile
    ten-mien {
        reverse_proxy 127.0.0.1:8765
    }

Cập nhật: `git pull && ./cai-dat.sh`. Mang video cũ sang máy khác: chép thư mục `data/`. Thư mục này chứa cả API key, token Telegram và quyền đăng YouTube, đừng gửi cho người khác.

## Thống kê

Tab "Thống kê" trong mục YouTube hiện lượt xem, giờ xem, doanh thu, video và quốc gia xem nhiều nhất của từng kênh, kèm mức còn thiếu để được bật kiếm tiền. Cần bật [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com) trong dự án Google Cloud và cho phép quyền xem số liệu khi nối kênh.

**Báo cáo tuần**: 8 giờ sáng thứ hai, tool so 7 ngày mới nhất đã có đủ số với 7 ngày trước đó cho từng kênh: lượt xem, giờ xem, người đăng ký, doanh thu, video lên và xuống, chỗ người xem bỏ đi. Số do tool tính, AI chỉ viết 2-4 việc nên làm và ghi rõ dựa vào số nào. Dưới 100 lượt xem mỗi tuần thì tool không kết luận. Báo cáo nằm trong "Thống kê", giữ 12 bản, và có tin tóm tắt qua Telegram.

## Dịch Anh - Việt

Trong "Video và đăng", bấm "Dịch sang tiếng Anh" hoặc "Dịch sang tiếng Việt" để có một video mới bằng ngôn ngữ kia, giữ nguyên cảnh và diễn xuất. Video gốc không đổi.

## Nhiều kênh

Mở "YouTube" để nối từng Gmail và đặt chủ đề, ngôn ngữ, giọng, độ dài riêng. Khi làm video, chọn kênh thì các mục này được điền sẵn và AI viết theo chủ đề của kênh. Lúc đăng, kênh đó được chọn sẵn, chọn kênh khác sẽ có cảnh báo.

## Cắt Shorts

Mở "Cắt Shorts", dán đường dẫn video hoặc chọn video đã làm, ghi phần cần cắt bằng mốc thời gian (`2:10 - 2:55`) hoặc tả bằng lời. Video do tool làm được vẽ lại theo khổ dọc. Video khác được đặt trên nền mờ hoặc phóng kín khung. Khi tả bằng lời, tool đọc phụ đề có sẵn hoặc nghe bằng Whisper (tải khoảng 480 MB ở lần đầu). Chỉ dùng video của bạn hoặc được phép dùng lại. YouTube đổi cách tải thì cập nhật `yt-dlp`.

**Cắt Shorts tự động**: video do tool làm dài hơn 3 phút có mục này trong "Video và đăng". AI chọn 3-5 đoạn 20-55 giây từ kịch bản, đặt tiêu đề, ghi lý do rồi vẽ dọc. Các đoạn nằm trong "Cắt Shorts", bạn xem rồi tự đăng. Bật "Tự cắt mỗi khi làm xong" thì video nào làm xong cũng được cắt. Đổi kịch bản và làm lại video thì cắt lại được, đoạn cũ vẫn còn và được ghi là của bản trước.

## Làm theo video mẫu

Ở trang đầu bấm **Phân tích video mẫu**, dán đường dẫn hoặc chọn file video trên máy (tối đa 2 GB, 3 giờ). Trang nào chặn máy chủ tải thì tải bằng trình duyệt Cốc Cốc rồi chọn file. Máy tự đo chuyển cảnh, tốc độ nói, độ to và khoảng lặng, AI đọc lời và nhìn khoảng 20 khung hình, rồi tool viết bài phân tích bằng tiếng Việt có mốc thời gian. Xong thì xoá video mẫu, chỉ giữ lời, số đo và tối đa 8 khung hình nhỏ. AI trong Cài đặt không nhận ảnh thì bài chỉ dựa vào lời và âm thanh, trang có ghi rõ.

**Làm video theo mẫu này** gợi ý 3 truyện, hoặc viết luôn. **Bám nội dung** giữ chủ đề và các ý chính, còn nhân vật, tình huống, lời kể là mới. **Khác hẳn** theo chủ đề kênh, chỉ giống mẫu ở thể loại, nhịp và cách kể. **Kể về nhân vật** giới thiệu một nhân vật có trong mẫu, gọi đúng tên, chỉ dùng điều có trong mẫu và thông tin bạn ghi thêm, ghi nguồn ở mô tả video. Tool so từng câu của kịch bản với lời mẫu (khác ngôn ngữ thì dịch rồi so) và viết lại câu nào quá giống. Tool không chép nhạc, giọng, hình của mẫu, và chỉ vẽ được hai kiểu video ở trên.

## Hình nhân vật từ ảnh

Chỉ có ở kiểu người que. Trong bước "Nhân vật", bấm **Tạo từ ảnh** rồi chọn ảnh của bạn hoặc của người đã đồng ý. AI chọn kiểu tóc, râu, kính, mũ, quần áo, phụ kiện và màu có sẵn, tool vẽ ra người que. Hình giống ở những nét đó, không giống từng nét mặt. Sửa được từng phần, hoặc bấm **Tự chọn hình** để làm không cần ảnh. Bấm **Lưu để dùng lại** để dùng hình ở video khác. Ảnh chỉ nằm trong bộ nhớ lúc xử lý, gửi AI một lần rồi bỏ.

## Đăng YouTube

Bấm "Nối kênh" trong mục YouTube và làm theo các bước để tạo Client ID của Google (một lần), rồi nối kênh. Quyền đăng nằm trong `data/youtube.json`, chỉ tài khoản của bạn trên máy đọc được.

Khi đăng có thể chọn **Hẹn giờ công khai**, YouTube tự mở video đúng giờ. Ảnh bìa đang chọn, phụ đề và danh sách phát được gửi cùng video. Phần nào hỏng thì bấm **Gửi lại**, tool chỉ gửi phần còn thiếu.

- Ảnh bìa: kênh phải xác minh số điện thoại ở https://youtube.com/verify.
- Phụ đề và danh sách phát: cần quyền `youtube.force-ssl`. Kênh nối từ bản cũ phải nối lại một lần.

## Soát trước khi đăng

Làm xong video, tool tự soát và ghi kết quả trong "Video và đăng": **Đạt** hoặc danh sách chỗ cần xem, nặng nhất trước. Bấm giờ để xem đúng chỗ đó, bấm **Chỗ này ổn** để bỏ qua. Kết quả chỉ để tham khảo, không chặn việc đăng.

- Lời đọc: Whisper nghe lại video, so với kịch bản, tìm câu đọc sai, thiếu hoặc cụt. Câu tiếng Việt chỉ sai một tiếng thì tool không báo, vì Whisper hay nghe nhầm một tiếng đứng riêng.
- Hình, tiếng, phụ đề: im lặng, vỡ tiếng, sai độ to, hình đen, đứng hình, lệch độ dài, phụ đề chồng nhau hoặc quá nhanh.
- Nội dung: AI chỉ chỗ YouTube có thể hạn chế hoặc tắt kiếm tiền, kèm câu thay thế nhẹ hơn.

Có việc khác thì soát dừng lại nhường, xong việc đó soát tiếp. Bỏ dấu **Tự soát sau mỗi lần làm video** để chỉ soát khi bấm.

## Ảnh bìa, series và phụ đề

- Ảnh bìa: AI nghĩ 3 mẫu chữ to 2-4 từ, tool vẽ bằng nhân vật trong video. Sửa được chữ rồi vẽ lại.
- Series: đặt tên ở chủ đề kênh. Video mới tự thành tập kế tiếp, có câu mời xem tập sau và vào danh sách phát cùng tên.
- Phụ đề: dịch sang 8 thứ tiếng, giữ nguyên thời gian từng câu.

## Ý tưởng và giữ người xem

- **YouTube > Ý tưởng**: AI gợi ý truyện hợp chủ đề kênh, không trùng truyện đã làm hoặc đã bỏ. Bấm **Viết kịch bản** để làm luôn.
- **YouTube > Bình luận**: AI đọc bình luận, đếm số người khen, chê, muốn xem gì, rồi đề xuất truyện theo ý số đông. Cần quyền `youtube.force-ssl`.
- **Trả lời bình luận** (cùng mục): tool liệt kê bình luận gốc trong 4 tuần qua mà kênh chưa trả lời, AI soạn nháp bằng ngôn ngữ của người xem kèm bản dịch. Bạn sửa rồi bấm gửi từng câu, tool không tự gửi. Bình luận xúc phạm, quảng cáo, chuyện sức khoẻ, pháp lý hoặc có thông tin riêng thì để bạn tự xử lý. Mỗi câu tốn khoảng 51 trong 10.000 đơn vị Google mỗi ngày. Lời và tên người xem nằm trong `data/tra-loi.json`, tự xoá sau 14 ngày, khi trả lời xong hoặc khi ngắt kênh.
- **Chấm kịch bản**: AI chấm 30 giây đầu, gợi ý câu viết lại và chỉ cảnh lê thê.
- **Thống kê**: mỗi video có biểu đồ người xem ở lại và chỗ mất nhiều người nhất.

## Lịch làm video

**YouTube > Lịch**: chọn ngày và giờ cho từng kênh, mỗi ngày nhiều nhất một video. Tới giờ, tool lấy ý tưởng cũ nhất của kênh, làm video và ảnh bìa rồi để ở **Chờ duyệt**. Tool không tự đăng. Kênh có 2 video chờ duyệt thì lịch tạm dừng. Mặc định tắt.

## Nhạc nền và giật mình

Chỉ có ở kiểu người que. Truyện mới có sẵn cả hai, tắt được từng video trong tab "Kịch bản". Video cũ thì tự bật.

- Nhạc do tool tự tổng hợp nên không vướng bản quyền. AI chọn u ám, căng thẳng, buồn hoặc yên bình cho từng cảnh, sửa được. Nhạc tự nhỏ đi khi có lời đọc.
- Giật mình: phim lặng gần một giây rồi hồn ma lao ra kèm tiếng động lớn. AI chọn 2-4 chỗ, chuyển, bỏ hoặc thêm bằng nút **Hồn ma lao ra** dưới từng câu. Hình không chớp quá 3 lần mỗi giây.

## Cách đọc từng câu

Chỉ có ở kiểu người que. Truyện mới có sẵn, tắt được từng video trong tab "Kịch bản". Video cũ thì tự bật.

AI chọn câu nào đọc thì thầm, run sợ, dồn dập, buồn hoặc chậm rãi, và chỗ ngưng trước cao trào. Phần lớn câu đọc bình thường. Đổi được dưới từng câu, bấm hình cái loa để nghe riêng câu đó. Bỏ chọn **Đọc có cảm xúc ở những câu đã chọn** thì cả video đọc bình thường.

## Môi theo lời nói

Nhân vật đang nói thì môi khớp từng tiếng: khép ở m, b, p, chạm răng ở ph, v, chúm ở o, ô, u. Người nghe ngậm miệng. Có ở cả ba kiểu, tiếng Việt và tiếng Anh. Video mới có sẵn. Video cũ giữ nguyên cho tới khi bạn chọn **Môi khớp từng tiếng** trong tab "Kịch bản" rồi làm lại video.

## TikTok

Mục "TikTok" tách riêng với YouTube: có tài khoản, hàng chờ và mô tả riêng, lưu trong `data/tiktok.json` và `data/tiktok/`. Bấm "Xuất cho TikTok" ở một đoạn cắt hoặc ở video chọn đăng TikTok, AI viết mô tả rồi đưa vào hàng chờ. TikTok không cho công cụ cá nhân tự đăng công khai, nên nút "Mở TikTok để đăng" chép mô tả, tải video và mở trang đăng của TikTok.

## Báo tin Telegram

Mở "Cài đặt", bấm **Cài đặt báo tin** và làm theo các bước: tạo bot bằng @BotFather, dán token, bấm Start trong bot rồi xác nhận tên mình. Tool nhắn khi video làm xong, đăng xong, bị lỗi, tới giờ đăng TikTok hoặc có báo cáo tuần. Bot chỉ gửi cho người đã xác nhận và không nhận lệnh. Token nằm trong `data/telegram.json`, chỉ tài khoản của bạn trên máy đọc được. Tin có link mở đúng trang khi tool chạy với `VIDEO_TOOL_URL`.

## Mã nguồn

- `login.py`: mật khẩu và phiên đăng nhập.
- `youtube.py`: nối kênh và đăng video.
- `writer.py`: gọi AI, chuẩn hoá kịch bản, tìm số không có trong nội dung gốc.
- `buoc.py`: tìm nhân vật trong nội dung, và bỏ tên lạ khỏi kịch bản.
- `shorts.py`, `nghe.py`: tải video, tìm và cắt đoạn, nghe lời.
- `mau.py`: đo và phân tích video mẫu, nghĩ truyện mới, so câu chữ với mẫu.
- `tucat.py`: chọn đoạn hay trong video do tool làm để tự cắt Shorts.
- `tiktok.py`: mô tả cho hàng chờ TikTok.
- `bao.py`: gửi tin Telegram và nhắc giờ đăng TikTok.
- `bia.py`, `bia.html`: nghĩ và vẽ ảnh bìa.
- `binhluan.py`: đọc và phân tích bình luận.
- `traloi.py`: soạn và gửi trả lời bình luận.
- `goiy.py`: ý tưởng truyện và chấm kịch bản.
- `phude.py`: dịch phụ đề.
- `lich.py`: lịch làm video và danh sách chờ duyệt.
- `soat.py`: soát video trước khi đăng, nghe lời bằng `nghe.py`.
- `stats.py`: số liệu kênh và video.
- `tuan.py`: báo cáo tuần.
- `voice.py`: tạo giọng đọc, giữ lại từng câu đã đọc.
- `giong.py`: cách đọc từng câu, chỉnh tiếng và AI chọn.
- `moi.py`, `am/`: chữ thành âm, canh giờ từng âm theo tiếng đã đọc, ra khẩu hình từng khung. `am/hoc.py` học lại mô hình âm từ các câu do chính hai bộ giọng đọc.
- `nguoi.py`, `anh.py`: các phần của hình nhân vật, và đọc ảnh thành các phần đó.
- `stage/`: vẽ hình, dùng chung cho trang sửa và video. `stage.js` là kiểu sơ đồ, `story.js` là kiểu người que, `nguoi.js` là hình nhân vật riêng.
- `tacpham.py`, `vanhoc.py`, `thoai.py`, `stage/vanhoc*.js`: kiểu tóm tắt tác phẩm, xem mục dưới.
- `sound.py`: tổng hợp tiếng động cho kiểu người que.
- `nhac.py`: tổng hợp nhạc nền, tiếng giật mình, trộn với giọng đọc.
- `art.py`: tìm hình minh hoạ theo emoji, thêm vài hình tự vẽ.
- `render.py`: quay `stage/` thành từng đoạn bằng HyperFrames, ghép đoạn và tiếng. Đoạn không đổi được dùng lại ở lần làm sau.
- `app.py`, `static/`: máy chủ và giao diện.
- `data/<mã>/`: kịch bản và video của từng lần làm.

### Kiểu tóm tắt tác phẩm

`tacpham.py` lo các bước trên trang, `vanhoc.py` hỏi AI và giữ danh sách những gì vẽ được, `stage/vanhoc*.js` vẽ. Gọi bằng mã: `vanhoc.write(tên tác phẩm, cfg, content=tư liệu dán thêm, minutes=10)` trả về project để đưa thẳng cho `render.build`.

- `book`: dàn ý, việc cần kiểm tra và phần đang viết hoặc đang làm dở, chỉ có khi tạo từ trang.

- `check`: những điều AI không chắc, cần kiểm tra trước khi đăng. `rights`: tác phẩm có thể còn được bảo hộ hay không, tính theo năm mất của tác giả.
- `cast[].looks`: các dáng của nhân vật, dáng sau chỉ ghi chỗ khác dáng liền trước. Dáng có `beast` là con vật, chỉ gồm loài, màu lông `coat` và lớn hay non `grown`.
- `scenes[].shots`: hình bắt đầu ở câu `line`, gồm cỡ hình `view`, nơi chốn `back`, `light`, `weather`, `move`, đồ vật `items`, người `people`, đám đông `crowd` và con vật `animals` (chỉ có khi hình có con vật). Vị trí `x` từ 0 đến 100, độ sâu `z` là `xa`, `giua` hoặc `gan`.
- `scenes[].says`: `{line, who}` cho từng câu do nhân vật nói, chỉ có khi cảnh có lời thoại. `cast[].voice` là giọng của người đó. `thoai.py` lo phần này.

Thêm một đồ vật, trang phục, con vật hay nơi chốn: vẽ trong `stage/vanhoc-vat.js`, `stage/vanhoc-nguoi.js`, `stage/vanhoc-thu.js` hoặc `stage/vanhoc.js`, rồi ghi tên và mô tả vào danh sách cùng loại trong `vanhoc.py` để AI biết, trang cho chọn theo đúng danh sách đó. Test báo khi hai bên lệch nhau.

Chạy test: cài Google Chrome, `uv pip install --python .venv/bin/python playwright`, rồi `.venv/bin/python -m unittest discover -s tests`

## Giấy phép

VieNeu-TTS và các giọng có sẵn: Apache 2.0, dùng được cho video kiếm tiền. Giọng tiếng Anh Kokoro-82M: Apache 2.0. Font Be Vietnam Pro: OFL, xem `fonts/OFL.txt`. Hình minh hoạ Fluent Emoji của Microsoft: MIT. HyperFrames: Apache 2.0. GSAP: giấy phép chuẩn miễn phí của GSAP, dùng được cho mục đích thương mại.
