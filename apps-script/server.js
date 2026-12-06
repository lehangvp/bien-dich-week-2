/* =====================================================================
   MÁY CHỦ – Google Apps Script (dán toàn bộ file Code.gs vào dự án Apps Script)
   Lưu bài vào Google Sheet, chấm bằng Gemini theo tiêu chí Mẫu 8-TNN
   (dự phòng: thuật toán tự động nếu chưa có khoá Gemini hoặc lỗi mạng).
   ---------------------------------------------------------------------
   Thuộc tính tập lệnh (Project Settings → Script properties):
     TEACHER_PASSWORD  mật khẩu trang giảng viên (bắt buộc)
     GEMINI_API_KEY    khoá API lấy tại https://aistudio.google.com/apikey (khuyến nghị)
     GEMINI_MODEL      (tuỳ chọn) mặc định gemini-2.5-flash
   ===================================================================== */

var CFG = { DURATION_MIN: 90, PASS_MARK: 7.0, SHOW_KEY_ONLY_WHEN_PASSED: true };
var SUB_SHEET = "BaiNop", SES_SHEET = "PhienLamBai";
var COLS = ["id", "submittedAt", "startedAt", "durationMin", "late", "attemptNo", "name", "dob", "studentId", "classCourse", "stt",
  "leaves", "autoSubmitted", "autoReason", "machineScore", "method", "teacherScore", "finalScore", "passed", "teacherComment", "events", "answers", "grading"];
var HEAD_VI = ["ID", "Nộp lúc", "Bắt đầu", "Số phút", "Quá giờ", "Lần làm", "Họ và tên", "Ngày sinh", "Mã SV", "Lớp + Khoá", "STT",
  "Rời trang", "Tự nộp", "Lý do tự nộp", "Điểm máy", "Cách chấm", "Điểm GV", "Điểm cuối", "Đạt", "Nhận xét GV", "Nhật ký (JSON)", "Bài làm (JSON)", "Chấm chi tiết (JSON)"];

/* Chạy hàm này MỘT LẦN sau khi dán code (nút ▶ Run) để tạo trang tính. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SUB_SHEET) || ss.insertSheet(SUB_SHEET);
  sh.getRange(1, 1, 1, HEAD_VI.length).setValues([HEAD_VI]).setFontWeight("bold").setBackground("#14213d").setFontColor("#ffffff");
  sh.setFrozenRows(1);
  sh.getRange(2, 1, sh.getMaxRows() - 1, HEAD_VI.length).setNumberFormat("@");
  var ses = ss.getSheetByName(SES_SHEET) || ss.insertSheet(SES_SHEET);
  ses.getRange(1, 1, 1, 5).setValues([["sessionId", "studentId", "name", "startedAt", "used"]]).setFontWeight("bold");
  ses.getRange(2, 1, ses.getMaxRows() - 1, 5).setNumberFormat("@");
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty("TEACHER_PASSWORD")) p.setProperty("TEACHER_PASSWORD", "doi-mat-khau-ngay");
  Logger.log("Đã tạo trang tính. Hãy đổi TEACHER_PASSWORD và thêm GEMINI_API_KEY trong Project Settings → Script properties.");
}

/* Kiểm tra nhanh khoá Gemini: chọn hàm này rồi bấm Run, xem nhật ký. */
function testGemini() {
  var ans = {}; EXAM.texts.forEach(function (t) { t.segments.forEach(function (s) { ans[s.id] = ANSWER_KEY[s.id]; }); });
  var r = gradeText_(EXAM.texts[1], ans);
  Logger.log(JSON.stringify(r, null, 2));
}

function doGet() { return out_({ ok: true, data: { service: "translation-practice", exam: EXAM.id } }); }

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents || "{}");
    var a = req.action, data;
    if (a === "start") data = start_(req);
    else if (a === "submit") data = submit_(req);
    else if (a === "history") data = history_(req);
    else if (/^teacher_/.test(a)) {
      if (String(req.password || "") !== String(PropertiesService.getScriptProperties().getProperty("TEACHER_PASSWORD") || "\u0000")) throw new Error("Sai mật khẩu giảng viên");
      if (a === "teacher_list") data = all_().map(function (r) { delete r.answers; return r; }).reverse();
      else if (a === "teacher_detail") { data = find_(req.id).rec; data.key = ANSWER_KEY; }
      else if (a === "teacher_update") data = update_(req);
      else if (a === "teacher_delete") data = del_(req.id);
      else throw new Error("Hành động không hợp lệ");
    } else throw new Error("Hành động không hợp lệ");
    return out_({ ok: true, data: data });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sh_(n) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); }
function clean_(s, max) { return String(s == null ? "" : s).slice(0, max || 200); }

function cleanStudent_(s) {
  s = s || {};
  var st = { name: clean_(s.name, 80).trim(), dob: clean_(s.dob, 10), studentId: clean_(s.studentId, 30).trim().toUpperCase(),
    classCourse: clean_(s.classCourse, 60).trim(), stt: clean_(s.stt, 3) };
  if (!st.name || !st.dob || !st.studentId || !st.classCourse || !st.stt) throw new Error("Thiếu thông tin sinh viên");
  return st;
}

function start_(req) {
  var st = cleanStudent_(req.student);
  var id = Utilities.getUuid(), now = new Date().toISOString();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var ses = sh_(SES_SHEET), row = ses.getLastRow() + 1; ses.getRange(row, 1, 1, 5).setNumberFormat("@").setValues([[id, st.studentId, st.name, now, ""]]); }
  finally { lock.releaseLock(); }
  var prev = all_().filter(function (r) { return r.student.studentId === st.studentId; });
  return { sessionId: id, startedAt: now, attemptNo: prev.length + 1, passedBefore: prev.some(function (r) { return r.passed; }) };
}

function submit_(req) {
  var st = cleanStudent_(req.student);
  var answers = {};
  EXAM.texts.forEach(function (t) { t.segments.forEach(function (s) { answers[s.id] = clean_((req.answers || {})[s.id], 6000); }); });

  /* thời gian theo đồng hồ máy chủ */
  var startedAt = clean_(req.startedAt, 40), sesRow = 0;
  var ses = sh_(SES_SHEET), sv = ses.getDataRange().getValues();
  for (var i = 1; i < sv.length; i++) if (sv[i][0] === req.sessionId) { startedAt = sv[i][3]; sesRow = i + 1; if (sv[i][4]) throw new Error("Phiên làm bài này đã được nộp trước đó"); break; }
  var now = new Date(), dur = Math.round((now - new Date(startedAt)) / 6000) / 10;
  if (isNaN(dur)) dur = Number(req.clientDurationMin) || 0;

  var grading = gradeAll_(answers);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var prev = all_().filter(function (r) { return r.student.studentId === st.studentId; });
    var rec = { id: Utilities.getUuid(), submittedAt: now.toISOString(), startedAt: startedAt, durationMin: dur, late: dur > CFG.DURATION_MIN + 2,
      attemptNo: prev.length + 1, student: st, leaves: Number(req.leaves) || 0, autoSubmitted: !!req.autoSubmitted, autoReason: clean_(req.autoReason, 120),
      grading: grading, teacherScore: "", teacherComment: "", events: (req.events || []).slice(-300), answers: answers };
    finalOf_(rec);
    write_(rec, 0);
    if (sesRow) ses.getRange(sesRow, 5).setValue(rec.submittedAt);
  } finally { lock.releaseLock(); }
  return withKey_(rec, prev.concat([rec]));
}

function history_(req) {
  var id = clean_(req.studentId, 30).trim().toUpperCase(), dob = clean_(req.dob, 10);
  var list = all_().filter(function (r) { return r.student.studentId === id && r.student.dob === dob; });
  return list.map(function (r) { return withKey_(r, list); }).reverse();
}

function withKey_(r, list) {
  var anyPassed = list.some(function (x) { return x.passed; });
  if (!CFG.SHOW_KEY_ONLY_WHEN_PASSED || anyPassed) r.key = ANSWER_KEY;
  return r;
}

function finalOf_(r) {
  var s = (r.teacherScore !== "" && r.teacherScore != null) ? Number(r.teacherScore) : Number(r.grading.total);
  r.finalScore = Math.round(s * 10) / 10; r.passed = r.finalScore >= CFG.PASS_MARK; return r;
}

/* ---------- đọc / ghi trang tính ---------- */
function toRow_(r) {
  return [r.id, r.submittedAt, r.startedAt, r.durationMin, r.late ? "1" : "", r.attemptNo, r.student.name, r.student.dob, r.student.studentId, r.student.classCourse, r.student.stt,
    r.leaves, r.autoSubmitted ? "1" : "", r.autoReason, r.grading.total, r.grading.method, r.teacherScore, r.finalScore, r.passed ? "Đạt" : "Chưa đạt", r.teacherComment,
    JSON.stringify(r.events || []), JSON.stringify(r.answers || {}), JSON.stringify(r.grading)].map(String);
}
function fromRow_(v) {
  var o = {}; COLS.forEach(function (c, i) { o[c] = v[i]; });
  function j(s, d) { try { return JSON.parse(s); } catch (e) { return d; } }
  var r = { id: String(o.id), submittedAt: String(o.submittedAt), startedAt: String(o.startedAt), durationMin: Number(o.durationMin), late: !!o.late,
    attemptNo: Number(o.attemptNo), student: { name: String(o.name), dob: String(o.dob), studentId: String(o.studentId), classCourse: String(o.classCourse), stt: String(o.stt) },
    leaves: Number(o.leaves) || 0, autoSubmitted: !!o.autoSubmitted, autoReason: String(o.autoReason), teacherScore: o.teacherScore === "" ? "" : Number(o.teacherScore),
    teacherComment: String(o.teacherComment || ""), events: j(o.events, []), answers: j(o.answers, {}), grading: j(o.grading, { total: Number(o.machineScore), texts: [] }) };
  return finalOf_(r);
}
function all_() {
  var sh = sh_(SUB_SHEET); if (!sh) throw new Error("Chưa chạy hàm setup()");
  var v = sh.getDataRange().getValues(); var out = [];
  for (var i = 1; i < v.length; i++) if (v[i][0]) out.push(fromRow_(v[i]));
  return out;
}
function find_(id) {
  var v = sh_(SUB_SHEET).getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]) === String(id)) return { row: i + 1, rec: fromRow_(v[i]) };
  throw new Error("Không tìm thấy bài nộp");
}
function write_(r, row) {
  var sh = sh_(SUB_SHEET); row = row || sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, COLS.length).setNumberFormat("@").setValues([toRow_(r)]);
}
function update_(req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var f = find_(req.id), r = f.rec;
    var ts = req.teacherScore;
    r.teacherScore = (ts === "" || ts == null) ? "" : Math.max(0, Math.min(10, Math.round(Number(ts) * 10) / 10));
    r.teacherComment = clean_(req.teacherComment, 2000);
    finalOf_(r); write_(r, f.row);
  } finally { lock.releaseLock(); }
  return true;
}
function del_(id) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var f = find_(id); sh_(SUB_SHEET).deleteRow(f.row); } finally { lock.releaseLock(); }
  return true;
}

/* ---------- CHẤM BÀI ---------- */
function gradeAll_(answers) {
  var heur = Grader.gradeHeuristic(EXAM, ANSWER_KEY, answers);
  var key = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!key) return heur;
  var allAi = true;
  var texts = EXAM.texts.map(function (t, i) {
    var filled = t.segments.filter(function (s) { return String(answers[s.id] || "").trim(); }).length;
    if (!filled) { allAi = false; return heur.texts[i]; }
    try { return gradeText_(t, answers); }
    catch (e) { Logger.log("Gemini lỗi: " + e); allAi = false; var h = heur.texts[i]; h.feedback = h.feedback.concat(["(Chấm dự phòng bằng thuật toán do AI tạm thời không phản hồi.)"]); return h; }
  });
  return Grader.finalize(texts, allAi ? "ai" : "auto");
}

function gradeText_(t, answers) {
  var p = PropertiesService.getScriptProperties();
  var model = p.getProperty("GEMINI_MODEL") || "gemini-2.5-flash";
  var rub = Grader.RUBRIC.map(function (c) {
    return "### " + c.key + " – " + c.name + "\n" + Grader.BANDS.map(function (b) { return "- " + b.name + " (" + b.min.toFixed(1) + "–" + b.max.toFixed(1) + "): " + c.bands[b.key]; }).join("\n");
  }).join("\n\n");
  var segs = t.segments.map(function (s) {
    return "[" + s.id + "]\nNGUỒN: " + (s.heading ? s.heading + "\n" : "") + s.text + "\nĐÁP ÁN THAM KHẢO: " + (ANSWER_KEY[s.id] || "") +
      "\nBẢN DỊCH SV: " + (String(answers[s.id] || "").trim() || "(BỎ TRỐNG)");
  }).join("\n\n");
  var dirTxt = t.direction === "vi-en" ? "tiếng Việt sang tiếng Anh" : "tiếng Anh sang tiếng Việt";
  var prompt = [
    "Bạn là giảng viên chấm bài biên dịch " + dirTxt + " của sinh viên đại học ngành Ngôn ngữ Anh. Chấm nghiêm túc, công bằng, đúng tiêu chí.",
    "QUY TẮC:",
    "- Chấm 5 tiêu chí, mỗi tiêu chí một điểm từ 1.0 đến 10.0 (một chữ số thập phân), chọn đúng khung điểm theo mô tả mức độ bên dưới.",
    "- Đáp án tham khảo dùng dấu \"/\" và ngoặc đơn để ghi các phương án chấp nhận được. Chấp nhận mọi bản dịch đúng nghĩa, tự nhiên dù khác đáp án.",
    "- Đoạn bỏ trống = bỏ ý: trừ mạnh Accuracy và Shifts/Omissions, tỉ lệ với phần bỏ trống.",
    "- Sai số liệu, năm, tên riêng, thuật ngữ chuyên ngành địa lý – kinh tế – hành chính là lỗi chính xác. Với Text 2, đổi dặm/feet sang km/m đúng hoặc giữ nguyên đơn vị gốc đều được.",
    "- Nếu bản dịch có dấu hiệu dịch máy (văn phong máy, sai ngữ cảnh kiểu Google Translate) hoặc chép văn bản nguồn, chấm theo mức Trung bình/Kém của Accuracy.",
    "- Viết nhận xét bằng tiếng Việt, cụ thể, có dẫn ví dụ lỗi và gợi ý sửa ngắn gọn.",
    "",
    "TIÊU CHÍ (Mẫu 8-TNN):", rub, "",
    "BÀI LÀM (" + t.title + "):", segs, "",
    'Trả về DUY NHẤT JSON đúng cấu trúc: {"criteria":{"accuracy":{"score":0,"comment":""},"choice":{"score":0,"comment":""},"register":{"score":0,"comment":""},"grammar":{"score":0,"comment":""},"shifts":{"score":0,"comment":""}},' +
    '"feedback":["2–4 nhận xét tổng quát"],"notes":{"<mã đoạn>":"lỗi chính và gợi ý sửa (chỉ ghi cho đoạn có lỗi đáng kể, tối đa 2 câu)"}}'
  ].join("\n");

  var url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(p.getProperty("GEMINI_API_KEY"));
  var body = { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: "application/json" } };
  var resp, tries = 0;
  while (true) {
    resp = UrlFetchApp.fetch(url, { method: "post", contentType: "application/json", payload: JSON.stringify(body), muteHttpExceptions: true });
    var code = resp.getResponseCode();
    if (code === 200) break;
    if ((code === 429 || code >= 500) && ++tries < 3) { Utilities.sleep(2500 * tries); continue; }
    throw new Error("Gemini HTTP " + code + ": " + resp.getContentText().slice(0, 300));
  }
  var j = JSON.parse(resp.getContentText());
  var txt = j.candidates[0].content.parts.map(function (x) { return x.text || ""; }).join("");
  var o = JSON.parse(txt.replace(/^```json\s*|```\s*$/g, ""));
  var crit = {};
  Grader.RUBRIC.forEach(function (c) {
    var v = o.criteria && o.criteria[c.key]; var sc = Number(v && v.score);
    if (isNaN(sc)) throw new Error("Thiếu điểm tiêu chí " + c.key);
    sc = Math.max(1, Math.min(10, Math.round(sc * 10) / 10));
    crit[c.key] = { score: sc, comment: String(v.comment || "").slice(0, 600) };
  });
  var tot = Grader.r1((crit.accuracy.score + crit.choice.score + crit.register.score + crit.grammar.score + crit.shifts.score) / 5);
  var notes = {}; Object.keys(o.notes || {}).forEach(function (k) { if (/^T\d-\d\d$/.test(k)) notes[k] = String(o.notes[k]).slice(0, 400); });
  return { id: t.id, title: t.title, criteria: crit, total: tot, band: Grader.bandOf(tot).name,
    feedback: (o.feedback || []).slice(0, 5).map(function (x) { return String(x).slice(0, 400); }), notes: notes, method: "ai" };
}
