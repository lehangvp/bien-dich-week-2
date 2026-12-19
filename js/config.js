/* =========================================================
   CẤU HÌNH – giảng viên chỉ cần sửa file này.
   ========================================================= */
window.APP_CONFIG = {
  /* URL của Trang GV Hub (Google Apps Script Web App, kết thúc bằng /exec).
     Để trống "" = chế độ chạy thử (chỉ lưu trên trình duyệt, không có đáp án). */
  API_URL: "https://script.google.com/macros/s/AKfycbw8lYXGcqN-ZGwonRpFpbFkVkc9GSgFCTKgU7xDbjXK-pS86oeKx35xXUyTlE9lg1QzHQ/exec",

  DURATION_MIN: 120,         // thời gian làm bài (phút)
  PASS_MARK: 6.0,            // điểm tối thiểu phải đạt (thang 10)
  MAX_LEAVES: 5,             // rời trang / chuyển tab đến lần này thì tự động nộp bài
  REDO_PREFILL: true,        // làm lại: giữ bản dịch lần trước để SV sửa theo nhận xét
  BLOCK_COPY_PASTE: true,    // chặn sao chép / dán / chuột phải trong khi làm bài
  SHOW_KEY_ONLY_WHEN_PASSED: true, // chỉ hiện đáp án khi SV đã đạt ≥ PASS_MARK

  COURSE: "Biên dịch tiếng Anh – SFL-TNU",
  LECTURER: "ThS. Nguyễn Hải Việt",

  DEMO_TEACHER_PASSWORD: "gv123" // chỉ dùng ở chế độ chạy thử
};

/* Chế độ XEM THỬ của giảng viên: link mở từ GV Hub có ?gv=<mã> */
(function () {
  var C = window.APP_CONFIG, t = new URLSearchParams(location.search).get("gv");
  try { if (t) sessionStorage.setItem("tp_gv_preview", t); C.PREVIEW = sessionStorage.getItem("tp_gv_preview") || ""; } catch (e) { C.PREVIEW = t || ""; }
})();
