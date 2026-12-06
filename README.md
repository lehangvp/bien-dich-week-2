# Luyện tập Biên dịch tiếng Anh – Week 2: Geography

- **Trang sinh viên:** https://lehangvp.github.io/bien-dich-week-2/
- **Trang giảng viên:** GV Hub chạy trên Google Apps Script. Mở `teacher.html` sẽ tự chuyển sang đó.

## Kiến trúc

```
Web sinh viên (GitHub Pages)  ──nộp bài──►  GV Hub (Google Apps Script)  ──►  Google Sheet kết quả
                                                     │
                                                     └──►  AI chấm theo tiêu chí (Claude / OpenAI / Gemini)
```

- **GV Hub** là trang quản lý dùng chung cho **mọi ứng dụng** trên GitHub. Mỗi ứng dụng lưu vào một trang tính riêng.
- **Đáp án không đưa lên GitHub.** Đáp án chỉ nằm trong GV Hub (`dist/Code.gs`, không commit) và thư mục `private/` (cũng không commit).

## Cài GV Hub (làm 1 lần, khoảng 5 phút)

1. Vào https://script.google.com và chọn **Dự án mới**.
2. Xoá hết code có sẵn, dán toàn bộ file `Code.gs` (Claude gửi riêng) rồi bấm 💾 Lưu.
3. Bấm **Triển khai → Tùy chọn triển khai mới**. Ở ⚙ chọn loại **Ứng dụng web**, đặt *Thực thi với tư cách*: **Tôi**, *Người có quyền truy cập*: **Bất kỳ ai** → **Triển khai**.
4. Bấm **Cấp quyền truy cập** rồi chọn tài khoản Google. Nếu Google cảnh báo "chưa được xác minh", chọn **Nâng cao → Đi tới … (không an toàn)** → **Cho phép**.
5. Sao chép **URL ứng dụng web** (kết thúc bằng `/exec`) và gửi cho Claude để nối vào web.
6. Mở URL đó và đăng nhập bằng mật khẩu giảng viên (Claude gửi riêng, không ghi ở đây). Vào **Cài đặt chấm AI**, dán khoá Claude và/hoặc OpenAI → **Lưu** → **Kiểm tra kết nối AI**.

Google Sheet kết quả được tạo tự động; link nằm ở tab **Ứng dụng**.

## Cập nhật Code.gs sau này
Khi Claude gửi `Code.gs` mới: dán đè vào dự án → **Triển khai → Quản lý các bản triển khai → ✏ → Phiên bản: Phiên bản mới → Triển khai**. URL không đổi, khoá AI và dữ liệu vẫn còn nguyên.

Ứng dụng mới cùng dạng bài dịch: chỉ cần tải tệp `.json` ở tab **Ứng dụng → Thêm ứng dụng**, không phải dán lại code.

## Dành cho người phát triển
- Mật khẩu mặc định của Hub: `private/hub-config.json` (không commit).
- Sửa đề: `js/exam-data.js`. Sửa đáp án: `private/w2-geography.key.js`. Sau đó chạy `python3 tools/build-gs.py` để tạo `dist/Code.gs` và `dist/app-*.json`.
- Cấu hình web: `js/config.js`. Ở đây đặt `API_URL` (URL của GV Hub), thời gian làm bài, điểm đạt, số lần rời trang tối đa.
