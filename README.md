# Nocturne · Piano Visualizer

Mở MIDI để xem các nốt rơi xuống bàn phím, nghe tiếng đàn tổng hợp và xuất thành video. Trang này chạy hoàn toàn phía trình duyệt, không cần máy chủ xử lý, API, tài khoản hay cài gói phụ thuộc. MIDI, ảnh và video bạn mở từ thiết bị không được ứng dụng gửi đi.

## Cập nhật trang đang chạy

ZIP **Nocturne-Settings** là bản cập nhật cho trang đã cài **Nocturne-Light-FX**, không chạy độc lập. Giải nén và ghi đè đúng bốn tệp `index.html`, `style.css`, `app.js`, `README.md` cạnh nhau tại thư mục gốc của Nocturne. Không tạo thêm thư mục con. Giữ nguyên tất cả các tệp khác, rồi commit cùng lúc và chờ Pages triển khai xong. Tải lại trang; bạn sẽ thấy nút **Lưu** cạnh **Đặt lại**.

## Ghi nhớ cài đặt

- Cài đặt tự lưu sau mỗi lần chỉnh. Có thể bấm **Lưu** để xác nhận. Mở lại đúng đường dẫn trang trong cùng trình duyệt, hồ sơ người dùng và thiết bị. Thử đổi màu hoặc hiệu ứng, tải lại rồi kiểm tra thông báo **Đã khôi phục cài đặt**.
- Trang nhớ màu, hiệu ứng, vạch ngang, vị trí/tỉ lệ/độ mờ của nền, bố cục, tiêu đề tự nhập, tiếng đàn, âm lượng nghe thử, độ phân giải, FPS, định dạng và tùy chọn âm thanh khi xuất. Để trống tiêu đề để lấy theo tên bài. Nếu FPS tự nhập không hợp lệ, trang giữ giá trị hợp lệ gần nhất.
- Để nhớ **tệp** nền, chọn ảnh/video rồi bật **Nền → Nhớ nền này trên máy**. Đợi thông báo **Đã nhớ nền** trước khi tải lại. Tối đa một bản sao 32 MiB trong trình duyệt, tùy dung lượng trống. Nền mới cần bật lại tùy chọn này. Tắt công tắc, thay nền, **Gỡ nền** hoặc **Đặt lại** sẽ xóa bản sao đã lưu, không xóa tệp gốc.
- **Đặt lại** trả các cài đặt về mặc định và xóa bản lưu. MIDI và nền đang mở vẫn dùng được trong tab hiện tại. Trang không lưu tệp MIDI, vị trí phát, giới hạn cắt đoạn, dữ liệu âm thanh hay video đã xuất. Sau khi tải lại, chọn lại MIDI của bạn.
- Cài đặt dùng bộ nhớ cục bộ của trang. Trình duyệt chặn lưu dữ liệu, chế độ riêng tư, đổi tên miền/đường dẫn, xóa dữ liệu trang hoặc thiết bị thiếu bộ nhớ có thể khiến bản lưu không còn khả dụng. Không đồng bộ lên tài khoản hoặc giữa thiết bị. Các trang cùng tên miền có thể dùng chung vùng lưu trữ; chỉ nhớ tệp nền trên thiết bị và tên miền bạn tin cậy.

## Đưa bản đầy đủ lên GitHub Pages

1. Giải nén ZIP. Tạo một kho GitHub riêng cho Nocturne hoặc dùng một thư mục trống trong trang hiện có.
2. Chọn **Add file → Upload files**, kéo **toàn bộ nội dung sau giải nén** vào kho và commit. Không đưa nguyên ZIP lên thay cho mã. Giữ nguyên tên và cấu trúc: `index.html`, `style.css`, `mark.svg`, `app.js`, `scene.js`, `piano.js`, `video.js`, `README.md` và các thư mục `fonts/`, `media/`, `vendor/`, `licenses/`. Tệp lớn nhất khoảng 12,7 MiB. Không cần Git LFS hoặc npm.
3. Nếu dùng kho riêng, đặt `index.html` ngay ở gốc. Trong **Settings → Pages → Build and deployment**, chọn **Deploy from a branch → main → /(root) → Save** (chọn đúng nhánh nếu tên khác). Mở địa chỉ HTTPS của Pages sau khi triển khai. Nếu dùng thư mục con trên một trang đã xuất bản, mở đường dẫn đến thư mục đó.
4. Để thử riêng trên máy: mở terminal tại thư mục chứa `index.html`, chạy `python -m http.server 8000 --bind 127.0.0.1` (Windows có thể dùng `py`, macOS/Linux dùng `python3`), rồi mở <http://localhost:8000/>. Không mở trực tiếp bằng `file://`: trình duyệt có thể chặn Web Worker, MIDI mẫu và bộ âm thanh.

## Tạo video đầu tiên

- **Mở MIDI** hoặc thả tệp `.mid` / `.midi` vào trang. Nếu chưa có MIDI, nhấn nút phát để nghe bản mẫu **Mây ngâu**.
- **Tiếng đàn** dưới khung xem: **Piano cơ bản** được chọn sẵn. Có thể đổi sang **Piano nỉ**, **Piano điện** hoặc **Chuông pha lê**. Trình phát bắt đầu ngay khi có khối âm đầu, không chờ dựng hết bài và không tải bộ mẫu âm thanh. Nếu bản MIDI có khoảng nghỉ đầu bài, khoảng nghỉ đó được giữ nguyên.
- **Màu sắc**: thử **Băng lam** với lõi trắng xanh, chọn bảng màu khác hoặc tự đặt hai đầu màu. Có thể phân màu theo cao độ, hai vùng phím (ngăn ở C4), track, kênh MIDI hoặc lực đánh. Hai vùng phím không phải là nhận diện tay trái/phải tự động.
- **Hiệu ứng → Nốt rơi**: quầng sáng mềm ôm theo viền từng nốt. Chỉnh quầng sáng, độ sáng của lõi và độ rộng riêng. Tốc độ rơi chỉ thay đổi quãng thời gian nhìn thấy trước, không đổi tempo.
- **Khi chạm phím**: mặc định **Sương sao**. **Tia lửa** tung bụi sáng mịn, **Dải bụi sáng** cho các hạt trôi rời, **Xung tròn** tạo vòng lan. Thử **Chùm sáng**, **Bọt pha lê** và **Vệt sao** để đổi hình dáng và chuyển động. Mỗi nốt có biến thể riêng, tiếp tục phát hiệu ứng khi được giữ và tan dần sau lúc nhả. Chỉnh cường độ và thời gian tan, hoặc chọn **Tắt**.
- **Vạch ngang**: chọn **Lụa sáng**, **Cực quang**, **Tơ giao thoa**, **Dải tinh tú** hoặc **Tắt**. Vạch chuyển động độc lập theo thời gian, không giật theo phím. Đặt **Tốc độ chuyển động** về 0% để giữ tĩnh. Độ dày tính theo khung tham chiếu 1280 × 720, tự tăng giảm cùng độ phân giải.
- **Không gian**: chỉnh mật độ sao, bật/tắt vạch dọc hoặc quầng sáng nền. Khi dùng ảnh/video, quầng sáng nền mặc định được thay thế. Tắt cả sao và vạch dọc để giữ nền sạch.
- **Nền**: chọn ảnh hoặc video cục bộ. Dùng **Lấp đầy** để phủ kín khung, **Hiện toàn cảnh** để giữ đủ ảnh, rồi điều chỉnh vị trí, phóng to, độ tối và độ mờ. Để dễ đọc trên nền sáng, thử độ tối 65%, độ mờ 3–6 px. Video nền phát lặp, có thể đặt thời điểm bắt đầu và luôn tắt tiếng. MP4 H.264 và WebM là những lựa chọn nên thử; khả năng đọc phụ thuộc trình duyệt. Nền tùy chọn thay thế cảnh đồi và quầng sáng mặc định.
- **Bố cục**: mặc định 16:9 YouTube, có thể đổi sang 21:9 điện ảnh, 9:16 dọc hoặc 1:1 vuông. Chọn toàn bộ 88 phím hoặc **Vừa bản nhạc** để phóng lớn vùng đang chơi. Có thể ẩn bàn phím, chỉnh chiều cao, bật nhãn Đô, chỉ báo pedal và tiêu đề. Mặc định không ghi tên bản nhạc, logo hay giao diện vào video.
- Nhấn nút phát hoặc chạm vào khung hình để phát/tạm dừng. Có thể tua bằng thanh thời gian. Khi không nhập dữ liệu, dùng phím cách để phát/tạm dừng, mũi tên trái hoặc phải để nhảy 5 giây.
- Chọn **Xuất video → Tạo video → Tải video**. Để kiểm tra nhanh, bật **Chỉ xuất một đoạn**, nhập thời gian đầu/cuối theo giây. Thanh âm lượng của trình phát chỉ ảnh hưởng khi nghe thử. Video dùng đúng tiếng đàn đã chọn. Muốn xuất không tiếng, tắt **Âm thanh** trong hộp xuất.
- Lưu video trước khi tải lại hoặc đóng trang. Video đã dựng không nằm trong phần cài đặt tự lưu.

## Chọn cấu hình

- Ưu tiên Chrome/Edge mới trên máy tính, qua HTTPS. Thử **Tự động · 720p · 60 fps** trước. Ở 16:9, **2K · 1440p** là 2560 × 1440 (QHD), **4K · 2160p** là 3840 × 2160 (UHD). 9:16 đảo chiều; 1:1 dùng cạnh bằng mức đã chọn. Ở 21:9, 2160p là 5040 × 2160, một số máy chỉ mã hóa được chiều ngang đến 4096 px. Xem kích thước thật và dung lượng ước tính trong hộp xuất.
- Chọn **24, 25, 30, 48, 50, 60, 90, 120 fps** hoặc **Tùy chỉnh** từ 1 đến 240 fps, tối đa 3 chữ số thập phân. Ví dụ: 23,976 hoặc 59.94. Có thể dùng dấu phẩy hoặc chấm. Trình duyệt phải có bộ mã hóa tương ứng với cả độ phân giải lẫn fps. Tăng fps không thay đổi tốc độ bản nhạc.
- **Dựng từng khung hình**: WebCodecs kết xuất theo thời gian bản MIDI với tốc độ khung hình đã chọn. Máy chậm có thể mất nhiều thời gian hơn độ dài bản nhạc mà không cần bỏ khung. Số hình/giây xử lý trên thanh tiến trình là tốc độ dựng, không phải tốc độ phát của tệp. Video nền được tua theo từng khung xuất; video 24/30 fps không tự biến thành 60 hình mới mỗi giây. Nền dài hoặc nén mạnh có thể khiến quá trình này chậm.
- **Ghi thời gian thực**: khi WebCodecs không hỗ trợ và mục tiêu không quá 60 fps, trang thử MediaRecorder. Đây là tốc độ đích, không đảm bảo đủ mọi khung. Giữ tab hiển thị và màn hình bật. Thời gian xuất xấp xỉ độ dài đoạn nhạc. Tối ưu nhất là dùng ảnh nền, hạ còn 30 fps, giảm hiệu ứng hoặc chọn 480p khi máy yếu.
- Hỗ trợ MP4 (H.264, AAC khi bật tiếng) và WebM (VP8/VP9, Opus khi bật tiếng) tùy trình duyệt. Nếu MP4 bị từ chối hoặc xuất lỗi, chọn **WebM · 720p · 30 fps**. Trình duyệt có thể hỗ trợ xem mà không hỗ trợ mã hóa.
- Trên điện thoại hãy thử đoạn ngắn trước. Bản dài, 2K/4K, video nền và fps cao cần nhiều RAM. Ở 4K 60 fps, một phút có thể cần khoảng 430 MiB cho tệp xuất, chưa kể bộ nhớ để xử lý. Nếu gặp lỗi, thử 1080p, giảm fps hoặc thay video nền bằng ảnh. Cắt đoạn chỉ giảm dung lượng video: nếu có tiếng, toàn bộ âm thanh bài MIDI vẫn được dựng trong bộ nhớ. Khi thiếu RAM, chia MIDI thành bài ngắn hoặc xuất không tiếng.
- MIDI chuẩn loại 0/1 dùng PPQ; tối đa 8 MiB, 10 phút nhạc, 65.000 nốt, 256 track, 250.000 sự kiện. Có thêm 3 giây cho âm cuối ngân. Tất cả kênh dùng chung tiếng đàn đã chọn, không giữ nguyên phối khí General MIDI. Nốt ngoài vùng A0–C8 được đổi quãng tám về trong vùng này.
- Độ dài thanh nốt theo lúc nhấn/nhả phím; âm ngân có thể kéo dài hơn nhờ sustain. Chỉ báo **PED** lấy giá trị CC64 cao nhất giữa các kênh. Giá trị 64–127 giữ âm đến khi nhả pedal, 1–63 mô phỏng phần ngân ngắn. Cách này không tái tạo hoàn toàn bộ cộng hưởng cơ học của từng cây đàn.

## Nguồn và giấy phép

Giữ các ghi công và thư mục `licenses/` khi đăng lại trang. Không có quan hệ tài trợ hoặc chứng thực từ các hãng hay tác giả bên dưới.

- **Âm thanh hiện tại**: tổng hợp cục bộ ở 48 kHz, không dùng mẫu thu âm.
- **Ghi công cho bộ mẫu cũ còn trong bản đầy đủ**: Yamaha Disklavier Pro, Zenph Studios, Dr. Mikhail Krishtal và cộng sự, thu cho [OLPC](https://wiki.laptop.org/go/Sound_samples) trong bộ mẫu của Dr. Richard Boulanger / cSounds.com. Roberto (FreePats) biên tập **YDP Grand Piano**, 04/08/2016. [Nguồn FreePats](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) · [bản gốc SF2](https://freepats.zenvoid.org/Piano/YDP-GrandPiano/YDP-GrandPiano-SF2-20160804.tar.bz2) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Phiên bản cũ giữ 121 mẫu mono và ánh xạ chương trình 0, chuyển sang SF3 nén Ogg Vorbis 44,1 kHz. Bộ dựng âm thanh từ Piano 11 bổ sung không gian stereo, EQ, reverb và cân âm lượng ở 48 kHz.
- Mẫu ghi công ngắn chỉ cho video dùng bộ mẫu cũ: “YDP Grand Piano · Zenph Studios / Dr. Mikhail Krishtal et al., OLPC / Dr. Richard Boulanger, Roberto / FreePats. SF3 conversion and stereo processing. https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/”
- Bộ phát cũ: [SpessaSynth Core](https://github.com/spessasus/spessasynth_core) (Apache 2.0), kèm fflate và stb_vorbis. [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) và [webm-muxer](https://github.com/Vanilagy/webm-muxer) của Vanilagy (MIT). Phông Manrope và Newsreader theo SIL Open Font License. Các bản giấy phép nằm trong `licenses/`.
- Bài mẫu **Mây ngâu** lấy từ bộ demo Piano 11. Với tác phẩm, MIDI, ảnh hoặc video của bên thứ ba, hãy bảo đảm bạn có quyền sử dụng trước khi công bố.
