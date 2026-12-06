/* =========================================================
   CẤU HÌNH – giảng viên chỉ cần sửa file này.
   ========================================================= */
window.APP_CONFIG = {
  /* Dán URL Web App của Google Apps Script vào đây (kết thúc bằng /exec).
     Để trống "" = CHẾ ĐỘ CHẠY THỬ: dữ liệu chỉ lưu trên trình duyệt đang dùng,
     chấm bằng thuật toán tự động, đáp án nằm trong js/demo-key.js. */
  API_URL: "",

  DURATION_MIN: 90,          // thời gian làm bài (phút)
  PASS_MARK: 7.0,            // điểm tối thiểu phải đạt (thang 10)
  MAX_LEAVES: 5,             // rời trang / chuyển tab đến lần này thì tự động nộp bài
  REDO_PREFILL: true,        // làm lại: giữ bản dịch lần trước để SV sửa theo nhận xét
  BLOCK_COPY_PASTE: true,    // chặn sao chép / dán / chuột phải trong khi làm bài
  SHOW_KEY_ONLY_WHEN_PASSED: true, // chỉ hiện đáp án khi SV đã đạt ≥ PASS_MARK

  COURSE: "Biên dịch tiếng Anh – SFL-TNU",
  LECTURER: "ThS. Nguyễn Hải Việt",

  DEMO_TEACHER_PASSWORD: "gv123" // chỉ dùng ở chế độ chạy thử
};
