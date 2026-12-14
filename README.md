# Nocturne · Piano Visualizer

Mở MIDI để xem các nốt rơi xuống bàn phím, nghe tiếng piano lấy mẫu và xuất thành video. Trang này chạy hoàn toàn phía trình duyệt, không cần máy chủ xử lý, API, tài khoản hay cài gói phụ thuộc. MIDI, ảnh và video bạn mở từ thiết bị không được ứng dụng gửi đi.

## Đưa lên GitHub Pages

1. Giải nén ZIP. Tạo một kho GitHub riêng cho Nocturne hoặc dùng một thư mục trống trong trang hiện có.
2. Chọn **Add file → Upload files**, kéo **toàn bộ nội dung sau giải nén** vào kho và commit. Không đưa nguyên ZIP lên thay cho mã. Giữ nguyên tên và cấu trúc: `index.html`, `style.css`, `mark.svg`, `app.js`, `scene.js`, `piano.js`, `video.js`, `README.md` và các thư mục `fonts/`, `media/`, `vendor/`, `licenses/`. Tệp lớn nhất khoảng 12,7 MiB. Không cần Git LFS hoặc npm.
3. Nếu dùng kho riêng, đặt `index.html` ngay ở gốc. Trong **Settings → Pages → Build and deployment**, chọn **Deploy from a branch → main → /(root) → Save** (chọn đúng nhánh nếu tên khác). Mở địa chỉ HTTPS của Pages sau khi triển khai. Nếu dùng thư mục con trên một trang đã xuất bản, mở đường dẫn đến thư mục đó.
4. Để thử riêng trên máy: mở terminal tại thư mục chứa `index.html`, chạy `python -m http.server 8000 --bind 127.0.0.1` (Windows có thể dùng `py`, macOS/Linux dùng `python3`), rồi mở <http://localhost:8000/>. Không mở trực tiếp bằng `file://`: trình duyệt có thể chặn Web Worker, MIDI mẫu và bộ âm thanh.

## Tạo video đầu tiên

- **Mở MIDI** hoặc thả tệp `.mid` / `.midi` vào trang. Nếu chưa có MIDI, nhấn nút phát để nghe bản mẫu **Mây ngâu**. Lần đầu phát, trang tải bộ tiếng đàn từ chính trang web và dựng âm thanh trong bộ nhớ.
- **Màu sắc**: thử **Băng lam** với lõi trắng xanh, chọn bảng màu khác hoặc tự đặt hai đầu màu. Có thể phân màu theo cao độ, hai vùng phím (ngăn ở C4), track, kênh MIDI hoặc lực đánh. Hai vùng phím không phải là nhận diện tay trái/phải tự động.
- **Hiệu ứng**: tốc độ rơi đổi quãng thời gian nhìn thấy trước, không đổi tempo. Tinh chỉnh ánh sáng, độ rộng nốt, tia lửa, sao và vạch dọc. Tắt sao nếu muốn giữ phông hình sạch.
- **Nền**: chọn ảnh hoặc video cục bộ. Dùng **Lấp đầy** để phủ kín khung, **Hiện toàn cảnh** để giữ đủ ảnh, rồi điều chỉnh vị trí, phóng to, độ tối và độ mờ. Để dễ đọc trên nền sáng, thử độ tối 65%, độ mờ 3–6 px. Video nền phát lặp, có thể đặt thời điểm bắt đầu và luôn tắt tiếng. MP4 H.264 và WebM là những lựa chọn nên thử; khả năng đọc phụ thuộc trình duyệt. Nền tùy chọn thay thế cảnh đồi và quầng sáng mặc định.
- **Bố cục**: 21:9 điện ảnh, 16:9 ngang, 9:16 dọc hoặc 1:1 vuông. Chọn toàn bộ 88 phím hoặc **Vừa bản nhạc** để phóng lớn vùng đang chơi. Có thể ẩn bàn phím, chỉnh chiều cao, bật nhãn Đô, chỉ báo pedal và tiêu đề. Mặc định không ghi tên bản nhạc, logo hay giao diện vào video.
- Nhấn nút phát hoặc chạm vào khung hình để phát/tạm dừng. Có thể tua bằng thanh thời gian. Khi không nhập dữ liệu, dùng phím cách để phát/tạm dừng, mũi tên trái hoặc phải để nhảy 5 giây.
- Chọn **Xuất video → Tạo video → Tải video**. Để kiểm tra nhanh, bật **Chỉ xuất một đoạn**, nhập thời gian đầu/cuối theo giây. Thanh âm lượng của trình phát chỉ ảnh hưởng khi nghe thử. Muốn xuất không tiếng, tắt **Tiếng piano** trong hộp xuất.
- Lưu video trước khi tải lại hoặc đóng trang. Tệp nguồn và cài đặt không được lưu qua lần mở kế tiếp. **Đặt lại** trả các tùy chỉnh về mặc định nhưng không gỡ MIDI hoặc phông nền.

## Chọn cấu hình

- Ưu tiên Chrome/Edge mới trên máy tính, qua HTTPS. Thử **Tự động · 720p · 60 fps** trước. Ở tỉ lệ 21:9, 720p là 1680 × 720; với 9:16, 720p là 720 × 1280. Hộp xuất hiển thị kích thước thật, định dạng và phương thức sẵn có.
- **Dựng từng khung hình**: WebCodecs kết xuất theo đồng hồ MIDI, 24/30/60 fps. Máy chậm có thể mất nhiều thời gian hơn độ dài bản nhạc mà không cần bỏ khung. Số hình/giây xử lý trên thanh tiến trình là tốc độ dựng, không phải tốc độ phát của tệp. Video nền được tua theo từng khung xuất; video 24/30 fps không tự biến thành 60 hình mới mỗi giây. Nền dài hoặc nén mạnh có thể khiến quá trình này chậm.
- **Ghi thời gian thực**: khi WebCodecs không hỗ trợ, trang thử MediaRecorder. Đây là tốc độ đích, không đảm bảo đủ mọi khung. Giữ tab hiển thị và màn hình bật. Thời gian xuất xấp xỉ độ dài đoạn nhạc. Tối ưu nhất là dùng ảnh nền, hạ còn 30 fps, giảm hiệu ứng hoặc chọn 480p khi máy yếu.
- Hỗ trợ MP4 (H.264, AAC khi bật tiếng) và WebM (VP8/VP9, Opus khi bật tiếng) tùy trình duyệt. Nếu MP4 bị từ chối hoặc xuất lỗi, chọn **WebM · 720p · 30 fps**. Trình duyệt có thể hỗ trợ xem mà không hỗ trợ mã hóa.
- Trên điện thoại hãy thử đoạn ngắn trước. Bản dài, 1080p, video nền và 60 fps cần nhiều RAM. Cắt đoạn chỉ giảm dung lượng video: nếu có tiếng, toàn bộ âm thanh bài MIDI vẫn được dựng trong bộ nhớ. Khi thiếu RAM, chia MIDI thành bài ngắn hoặc xuất không tiếng.
- MIDI chuẩn loại 0/1 dùng PPQ; tối đa 8 MiB, 10 phút nhạc, 65.000 nốt, 256 track, 250.000 sự kiện. Có thêm 3 giây cho âm cuối ngân. Tất cả kênh phát bằng tiếng piano, không giữ nguyên phối khí General MIDI. Nốt ngoài vùng A0–C8 được đổi quãng tám về trong vùng này.
- Độ dài thanh nốt theo lúc nhấn/nhả phím; âm ngân có thể kéo dài hơn nhờ sustain. Chỉ báo **PED** lấy giá trị CC64 cao nhất giữa các kênh. Giá trị 64–127 giữ âm đến khi nhả pedal, 1–63 mô phỏng phần ngân ngắn. Cách này không tái tạo hoàn toàn bộ cộng hưởng cơ học của từng cây đàn.

## Nguồn và giấy phép

Giữ các ghi công và thư mục `licenses/` khi đăng lại trang. Không có quan hệ tài trợ hoặc chứng thực từ các hãng hay tác giả bên dưới.

- **Tiếng đàn**: Yamaha Disklavier Pro, Zenph Studios, Dr. Mikhail Krishtal và cộng sự, thu cho [OLPC](https://wiki.laptop.org/go/Sound_samples) trong bộ mẫu của Dr. Richard Boulanger / cSounds.com. Roberto (FreePats) biên tập **YDP Grand Piano**, 04/08/2016. [Nguồn FreePats](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) · [bản gốc SF2](https://freepats.zenvoid.org/Piano/YDP-GrandPiano/YDP-GrandPiano-SF2-20160804.tar.bz2) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Phiên bản dùng ở đây giữ 121 mẫu mono và ánh xạ chương trình 0, chuyển sang SF3 nén Ogg Vorbis 44,1 kHz. Bộ dựng âm thanh từ Piano 11 bổ sung không gian stereo, EQ, reverb và cân âm lượng ở 48 kHz.
- Mẫu ghi công ngắn cho phần mô tả video: “YDP Grand Piano · Zenph Studios / Dr. Mikhail Krishtal et al., OLPC / Dr. Richard Boulanger, Roberto / FreePats. SF3 conversion and stereo processing. https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/”
- [SpessaSynth Core](https://github.com/spessasus/spessasynth_core) (Apache 2.0), kèm fflate và stb_vorbis. [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) và [webm-muxer](https://github.com/Vanilagy/webm-muxer) của Vanilagy (MIT). Phông Manrope và Newsreader theo SIL Open Font License. Các bản giấy phép nằm trong `licenses/`.
- Bài mẫu **Mây ngâu** lấy từ bộ demo Piano 11. Với tác phẩm, MIDI, ảnh hoặc video của bên thứ ba, hãy bảo đảm bạn có quyền sử dụng trước khi công bố.
