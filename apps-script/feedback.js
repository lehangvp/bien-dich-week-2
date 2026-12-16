/* =====================================================================
   PHIẾU GÓP Ý ẨN DANH (FEEDBACK) – phần mở rộng của GV Hub
   • Web phiếu góp ý trên GitHub gửi về: action "feedback_submit" (công khai, KHÔNG lưu tên)
   • Trang tổng hợp kết quả gọi: action "feedback_summary" (cần mật khẩu GV Hub)
   • Mỗi phiếu (formId) lưu vào một trang tính riêng: "FB_<formId>"
   Dùng chung các hàm của hub: ss_(), sheet_(), clean_(), auth_()
   ===================================================================== */

var FB_TEXT = [["impress1", "Ấn tượng 1"], ["impress2", "Ấn tượng 2"], ["impress3", "Ấn tượng 3"], ["learned", "Em học được gì"],
  ["hrImpress", "Ấn tượng về tập huấn GVCN"], ["wishLesson", "Mong muốn cho giảng mẫu sau"],
  ["wishHomeroom", "Mong muốn cho tập huấn GVCN sau"], ["other", "Góp ý khác"]];
var FB_HEAD = ["ID", "Gửi lúc", "Thử nghiệm", "Vai trò", "Điểm bài giảng mẫu (1-5)", "Điểm tập huấn GVCN (1-5)",
  "Điểm từng tiêu chí (JSON)", "Muốn áp dụng"].concat(FB_TEXT.map(function (t) { return t[1]; }));

function feedbackRoute_(req) {
  var a = req.action;
  if (a === "feedback_submit") return { ok: true, data: feedbackSubmit_(req) };
  if (a === "feedback_summary") return { ok: true, data: feedbackSummary_(req) };
  if (a === "feedback_ping") return { ok: true, data: { ok: true, feedback: true } };
  throw new Error("Hành động không hợp lệ");
}
function fbFormId_(id) {
  var f = String(id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  if (!f) throw new Error("Thiếu mã phiếu góp ý");
  return f;
}
function fbStar_(v) { v = Number(v); return v >= 1 && v <= 5 ? Math.round(v) : ""; }

function feedbackSubmit_(req) {
  var f = fbFormId_(req.formId), d = req.feedback || {};
  var scores = {}, src = d.scores || {};
  Object.keys(src).slice(0, 60).forEach(function (k) { var v = fbStar_(src[k]); if (v) scores[clean_(k, 20)] = v; });
  if (!fbStar_(d.lesson)) throw new Error("Bạn chưa chấm điểm bài giảng mẫu");
  var id = Utilities.getUuid().slice(0, 8);
  var row = [id, new Date(), req.test ? "Có" : "", clean_(d.role, 60), fbStar_(d.lesson), fbStar_(d.homeroom),
    JSON.stringify(scores), clean_((d.apply || []).join("; "), 800)]
    .concat(FB_TEXT.map(function (t) { return clean_(d[t[0]], 3000); }));
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { sheet_("FB_" + f, FB_HEAD).appendRow(row); } finally { lock.releaseLock(); }
  return { id: id };
}

function feedbackSummary_(req) {
  auth_(req.password);
  var f = fbFormId_(req.formId);
  var sh = ss_().getSheetByName("FB_" + f);
  var rows = sh ? sh.getDataRange().getValues().slice(1) : [];
  var items = rows.map(function (r) {
    var sc = {}; try { sc = JSON.parse(r[6] || "{}"); } catch (e) {}
    var o = { id: r[0], at: r[1] instanceof Date ? r[1].toISOString() : String(r[1]), test: r[2] === "Có", role: r[3],
      lesson: Number(r[4]) || null, homeroom: Number(r[5]) || null, scores: sc, apply: String(r[7] || "").split("; ").filter(String) };
    FB_TEXT.forEach(function (t, i) { o[t[0]] = String(r[8 + i] || ""); });
    return o;
  });
  return { formId: f, sheetUrl: ss_().getUrl(), items: items };
}
