# Luyện tập Biên dịch tiếng Anh – Week 2: Geography

Web luyện biên dịch cho sinh viên (chạy được trên điện thoại và máy tính) và trang quản lý cho giảng viên.

| Trang | Đường dẫn |
|---|---|
| Sinh viên làm bài | `index.html` |
| Giảng viên | `teacher.html` |

## Tính năng

**Sinh viên**
- Điền thông tin: Họ và tên, ngày sinh, mã SV, lớp + khoá, số thứ tự (chọn 01–100).
- 2 bài dịch theo từng đoạn: Text 1 (Việt → Anh, 12 đoạn) và Text 2 (Anh → Việt, 11 đoạn). Trên điện thoại văn bản gốc nằm trên ô dịch, trên máy tính hai cột nằm cạnh nhau.
- Đồng hồ 90 phút: báo trước khi còn 10, 5 và 1 phút, hết giờ thì bài tự nộp. Tải lại trang không làm đồng hồ chạy lại từ đầu.
- Được nộp sớm. Trước khi nộp có màn hình xem lại, đánh dấu những đoạn còn bỏ trống.
- Giám sát: chuyển tab, mở ứng dụng khác hay rời cửa sổ đều bị cảnh báo và ghi lại; đến lần thứ 5 bài tự nộp. Khi bấm đóng tab sẽ có hộp hỏi lại. Chặn sao chép, dán, chuột phải và kéo thả. Mỗi lần làm đều ghi nhật ký giám sát.
- Bản nháp tự lưu trên máy, không mất bài khi mạng chập chờn.
- Chấm theo 5 tiêu chí của Mẫu 8-TNN, thang điểm 10. **Dưới 7,0 phải làm lại cho đến khi đạt**: có nút "Làm lại bài" kèm 90 phút mới, bản dịch lần trước được giữ lại để sinh viên sửa theo nhận xét.
- Xem lại bài: điểm từng tiêu chí, nhận xét, đặt bản dịch của mình cạnh văn bản gốc. Đáp án tham khảo chỉ mở khi sinh viên đã đạt.
- Tra cứu các lần làm trước bằng mã SV và ngày sinh.

**Giảng viên** (`teacher.html`, đăng nhập bằng mật khẩu)
- Thống kê: số lượt nộp, số sinh viên, số SV đã đạt, số SV phải làm lại, điểm trung bình.
- Lọc theo lớp, theo kết quả, theo SV có vi phạm. Có chế độ chỉ xem lần mới nhất hoặc lần điểm cao nhất của mỗi SV. Bấm vào tiêu đề cột để sắp xếp.
- Xem chi tiết từng bài: thông tin SV, thời gian làm, số lần rời trang, nhật ký giám sát, điểm từng tiêu chí, bản dịch đặt cạnh đáp án.
- Sửa điểm, ghi nhận xét gửi SV (điểm GV thay thế điểm máy và quyết định Đạt/Chưa đạt), xoá bài nộp.
- Xuất CSV mở được bằng Excel, có đủ điểm 5 tiêu chí của từng bài.
- Xem lại bảng tiêu chí chấm.

## Cách chấm

- Mỗi bài chấm 5 tiêu chí: Accuracy · Choice of language · Register/TL language · Grammar/Style · Shifts/Omissions/Additions. Mỗi tiêu chí 1–10 điểm theo khung Xuất sắc / Giỏi / Khá / Trung bình / Kém.
- Điểm một bài là trung bình 5 tiêu chí. **Điểm tổng là trung bình Text 1 và Text 2**, làm tròn 1 chữ số thập phân. Đạt khi điểm tổng ≥ 7,0.
- **Chấm bằng AI (khuyến nghị):** Gemini đọc văn bản gốc, đáp án (các phương án ngăn cách bằng "/") và bản dịch của SV, rồi chấm theo đúng mô tả từng mức của Mẫu 8-TNN. Kết quả có nhận xét bằng tiếng Việt cho từng tiêu chí và từng đoạn có lỗi.
- **Chấm dự phòng:** khi chưa có khoá Gemini hoặc AI không phản hồi, hệ thống chấm bằng thuật toán đối chiếu đáp án (độ phủ thuật ngữ, số liệu, đoạn bỏ trống, độ dài, câu thiếu thành phần, chữ chưa dịch). Cách này chỉ là ước lượng, giảng viên nên xem lại các bài sát ngưỡng 7.

## Triển khai (khoảng 15 phút)

### Bước 1 – Đưa web lên GitHub Pages
1. Tạo repository mới trên GitHub, ví dụ `bien-dich-week2`, rồi tải toàn bộ thư mục này lên.
2. Vào **Settings → Pages → Build and deployment**, chọn *Deploy from a branch*, nhánh `main`, thư mục `/ (root)` → **Save**.
3. Sau 1–2 phút web chạy tại `https://<tên-tài-khoản>.github.io/bien-dich-week2/`.

Lúc này web đang ở **chế độ chạy thử**: bài chỉ lưu trên trình duyệt của từng người, mật khẩu GV là `gv123`. Muốn giảng viên xem được bài của cả lớp thì làm tiếp Bước 2.

### Bước 2 – Máy chủ lưu bài và chấm (Google Sheet + Apps Script, miễn phí)
1. Tạo một Google Sheet mới, đặt tên ví dụ "Kết quả Biên dịch Week 2".
2. Vào **Tiện ích mở rộng → Apps Script**. Xoá code có sẵn, rồi dán toàn bộ nội dung file `apps-script/Code.gs`.
3. Vào ⚙ **Project Settings**, bật *Show "appsscript.json"*, sau đó dán nội dung `apps-script/appsscript.json` vào file này.
4. Chọn hàm `setup` → bấm **▶ Run** → cấp quyền. Hệ thống tạo 2 trang tính `BaiNop` và `PhienLamBai`.
5. Vẫn trong ⚙ **Project Settings → Script properties**, thêm hai thuộc tính:
   - `TEACHER_PASSWORD`: mật khẩu trang giảng viên (đổi giá trị mặc định đi).
   - `GEMINI_API_KEY`: lấy miễn phí tại <https://aistudio.google.com/apikey>.
   - (tuỳ chọn) `GEMINI_MODEL`: mặc định `gemini-2.5-flash`.
6. Chọn hàm `testGemini` → **Run** → mở *Execution log*. Thấy điểm hiện ra là khoá đã hoạt động.
7. Bấm **Deploy → New deployment → Web app**. Đặt *Execute as*: **Me**, *Who has access*: **Anyone** → **Deploy**, rồi sao chép URL kết thúc bằng `/exec`.

### Bước 3 – Nối web với máy chủ
1. Mở `js/config.js` và dán URL vừa sao chép vào `API_URL: "https://script.google.com/macros/s/…/exec"`.
2. **Xoá file `js/demo-key.js` khỏi GitHub**, vì repo công khai thì sinh viên mở file này ra là thấy đáp án. Đáp án đã nằm sẵn trong Code.gs ở phía máy chủ.
3. Commit. Từ đây mọi bài nộp đều ghi vào Google Sheet, giảng viên xem tại `teacher.html` bằng mật khẩu đã đặt.

## Tuỳ chỉnh

- `js/config.js`: thời gian làm bài, điểm đạt, số lần rời trang tối đa, chặn sao chép/dán, giữ hay không giữ bản dịch cũ khi làm lại, ẩn hay hiện đáp án.
  Nếu sửa `DURATION_MIN` hoặc `PASS_MARK` thì sửa cả biến `CFG` ở đầu `apps-script/server.js`, rồi build lại Code.gs.
- **Đổi đề / đáp án:** sửa `js/exam-data.js` (văn bản nguồn) và `js/demo-key.js` (đáp án, cùng mã đoạn). Sau đó chạy:
  ```
  python3 tools/build-gs.py
  ```
  Dán lại Code.gs mới vào Apps Script, rồi vào **Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy**. URL giữ nguyên.

## Lưu ý

- Web chỉ phát hiện được việc rời trang trên chính thiết bị đang làm bài. Nếu SV tra cứu bằng thiết bị thứ hai thì hệ thống không biết, nên vẫn cần giám sát trực tiếp trong phòng.
- Gói Gemini miễn phí giới hạn số lượt gọi mỗi phút. Khi cả lớp nộp cùng lúc, hệ thống tự thử lại; nếu vẫn lỗi thì chuyển sang chấm dự phòng và ghi rõ trong nhận xét.
- Với gói miễn phí, Google có thể dùng nội dung gửi lên để cải thiện sản phẩm. Bài dịch không chứa thông tin cá nhân vì hệ thống chỉ gửi văn bản bài làm, không gửi họ tên.
- Dữ liệu nằm trong Google Sheet của giảng viên; có thể lọc, sắp xếp và in trực tiếp ở đó.
