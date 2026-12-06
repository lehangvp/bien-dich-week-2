/* ⚠ FILE TỰ SINH bởi tools/build-gs.py – sửa ở js/*.js và apps-script/server.js rồi build lại. */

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


/* ===================== ĐỀ THI ===================== */

/* =========================================================
   ĐỀ THI – chỉ chứa văn bản nguồn (KHÔNG chứa đáp án).
   Đáp án nằm trong apps-script/Code.gs (máy chủ) và
   js/demo-key.js (chỉ dùng cho chế độ chạy thử).
   ========================================================= */
var EXAM = {
  id: "W2-GEOGRAPHY",
  title: "Week 2 – Geography: Vietnam",
  subtitle: "Translation Practice (Biên dịch tiếng Anh)",
  texts: [
    {
      id: "T1",
      title: "Text 1: Translate the text into English",
      direction: "vi-en",
      segments: [
        { id: "T1-01", heading: "Giới thiệu về Đất nước Việt Nam",
          text: "Diện tích: 331.114 km²\nDân số: 80.902.400 người (2003)\nThủ đô: Hà Nội\nDân tộc: 87% Việt, 11% thiểu số, 2% Hoa\nNgôn ngữ: Tiếng Việt\nTôn giáo: Phật giáo, Nho giáo, và Thiên Chúa giáo v.v..\nGDP: 33,7 tỷ đô-la Mỹ (2003)\nGDP bình quân đầu người: 485 đô-la Mỹ (2003)\nMặt hàng xuất khẩu chính (2003): dầu thô, dệt may, hải sản, giầy dép, lúa gạo, cà phê v.v...\nMặt hàng nhập khẩu chính (2003): xăng dầu, dệt, thép v.v…" },
        { id: "T1-02", heading: "Vị trí địa lý",
          text: "Việt Nam là một nước nằm ở phía đông bán đảo Đông Dương có tổng diện tích là 331.114 km², phía bắc tiếp giáp Trung Quốc, phía tây tiếp giáp Lào và Campuchia, phía đông tiếp giáp Biển Đông, phía đông và nam tiếp giáp Thái Bình Dương." },
        { id: "T1-03",
          text: "Ở vị trí này, Việt Nam là một đầu mối giao thông quan trọng giữa Ấn Độ Dương và Thái Bình Dương." },
        { id: "T1-04", heading: "Khí hậu và tài nguyên",
          text: "Đặc trưng của khí hậu Việt Nam là gió mùa, có số ngày nắng, lượng mưa, và độ ẩm cao. Mặc dù nằm ở vùng khí hậu nhiệt đới và cận nhiệt đới, Việt Nam có khí hậu đa dạng do sự khác biệt về kinh tuyến và vĩ tuyến." },
        { id: "T1-05",
          text: "Mùa đông có thể sẽ rất lạnh ở miền bắc, trong khi đó ở miền nam lại có nhiệt độ vùng cận xích đạo, ấm áp quanh năm." },
        { id: "T1-06",
          text: "Việt Nam có nhiều nguồn tài nguyên khoáng sản. Nằm sâu trong lòng đất là những loại đá quý hiếm, than, và nhiều loại khoáng sản có giá trị như thiếc, kẽm, bạc, vàng, và antimon. Cả trong đất liền cũng như ngoài biển khơi đều có dầu và khí đốt với trữ lượng rất lớn." },
        { id: "T1-07", heading: "Con người và ngôn ngữ",
          text: "Việt Nam có trên 80 triệu dân với 54 dân tộc khác nhau. Người Việt (hay Kinh) chiếm 80% dân số. Tiếng Việt là ngôn ngữ chính thống ở Việt Nam đồng thời là phương tiện để gắn kết cho một cộng đồng vững mạnh. Nhiều tiếng nước ngoài như tiếng Anh, Pháp, Nga, Trung, Đức được sử dụng trong giao dịch quốc tế." },
        { id: "T1-08", heading: "Kinh tế",
          text: "Công cuộc Đổi mới khởi xướng từ năm 1986 đã đưa đến nhiều thắng lợi to lớn và thành tựu đáng kể trong nền kinh tế của Việt Nam. Kinh tế tăng trưởng, đời sống của người dân Việt Nam đã được nâng cao một cách đáng kể. Năm 1995 Việt Nam đã chính thức gia nhập Hiệp hội các Quốc gia Đông Nam Châu Á (ASEAN). Đó là một điều kiện thuận lợi để phát triển kinh tế và hội nhập vào khu vực và thế giới." },
        { id: "T1-09",
          text: "Hiện nay, kinh tế Việt Nam phát triển trên nhiều lĩnh vực, từ xuất khẩu cho đến thu hút đầu tư nước ngoài, thu hút khách du lịch quốc tế. Sản xuất công nghiệp, nông nghiệp tiếp tục duy trì tỷ lệ tăng trưởng cao và đi dần vào thế ổn định." },
        { id: "T1-10",
          text: "Theo báo cáo mới nhất của Ngân hàng Thế giới (công bố ngày 9/11/2004), tăng trưởng kinh tế của Việt Nam năm 2004 dự báo đạt 7,2%, đứng thứ 4 trên thế giới." },
        { id: "T1-11", heading: "Hệ thống hành chính",
          text: "Việt Nam là quốc gia theo chế độ Xã hội Chủ nghĩa do Đảng Cộng sản Việt Nam lãnh đạo, hoà bình và ổn định. Quốc hội là cơ quan quyền lực cao nhất, có quyền lựa chọn ra Chủ tịch nước và Thủ tướng Chính phủ. Chính phủ gồm có các Bộ và Cơ quan ngang Bộ." },
        { id: "T1-12",
          text: "Về đơn vị hành chính, Việt Nam có 64 tỉnh thành. Uỷ ban Nhân dân và Hội đồng Nhân dân các cấp là cơ quan quản lý nhà nước ở các tỉnh thành và các đơn vị hành chính thấp hơn." }
      ]
    },
    {
      id: "T2",
      title: "Text 2: Translate the text into Vietnamese",
      direction: "en-vi",
      segments: [
        { id: "T2-01", text: "Vietnam is shaped in a long \"S\" stretching for 1000 miles from China in the north to the Gulf of Thailand in the south." },
        { id: "T2-02", text: "The country's land area including water is about 127,000 square miles which makes it slightly larger than Italy or a bit smaller than Japan." },
        { id: "T2-03", text: "It is broad in the north and south and narrow in the center, where at one point, it is only 31 miles wide; Vietnamese often describe their country as resembling a bamboo pole supporting a basket of rice on each end since." },
        { id: "T2-04", text: "This image can also be seen as a metaphor for the demography of Vietnam with the heavily populated, grain producing areas located in the north in the Red River Delta and in the south in the Mekong Delta with a thin, less productive and less densely inhabited coastal region linking them." },
        { id: "T2-05", text: "Vietnam has 2144 miles of coastline and 2372 miles of land borders: 966 miles shared with Laos, 796 miles with China, and 610 miles with Cambodia." },
        { id: "T2-06", text: "Vietnam is a country of tropical lowlands, hills, and densely forested highlands, with level land covering no more than 20 percent of the area." },
        { id: "T2-07", text: "Three quarters of Vietnam is made up of mountains and hills. In the north, there is the Hoang Lien Mountains which contains the highest point in Vietnam, Fan Si Pan, extending 10,312 feet into the sky." },
        { id: "T2-08", text: "The country can be divided into four geographical regions: the highlands and the Red River Delta in the north, the Truong Son Mountains from the Central Highlands running almost the full length of Vietnam along its borders with Laos and Cambodia, the coastal lowlands, and the Mekong River Delta in the south." },
        { id: "T2-09", text: "The Red River and the Mekong River are navigable in their entirety and are considered to be the two major rivers in Vietnam." },
        { id: "T2-10", text: "To help prevent flooding in their deltas, a system of dikes and canals have been built which confines the rivers to their paths." },
        { id: "T2-11", text: "However, silt carried by the Red River and its tributaries has raised the level of the river beds above that of the surrounding plains and breaks in the levees result in disastrous flooding every year during the Monsoon season." }
      ]
    }
  ]
};


/* ===================== ĐÁP ÁN (bí mật – chỉ ở máy chủ) ===================== */

/* =========================================================
   ĐÁP ÁN – lấy nguyên văn từ file "Week 2 - Geography - Sample translation".
   Dấu "/" ngăn cách các phương án dịch chấp nhận được.
   ⚠ File này CHỈ dùng cho chế độ chạy thử (chưa nối máy chủ).
   Khi đã cài Google Apps Script, hãy XOÁ file này khỏi GitHub
   để sinh viên không xem được đáp án (đáp án đã có trong Code.gs).
   ========================================================= */
var ANSWER_KEY = {
  "T1-01": "An Introduction to Vietnam\nArea: 331.114 km2\nPopulation: 80.902.400 people (2003)\nCapital / Capital City: Hanoi\nPeople/Ethnic groups: 87% Kinh/ Viet group, 11% ethnic minorities, 2% Hoa group.\nLanguage: Vietnamese\nReligions: Buddhism, Confucianism and Christianity, etc.\nGDP (Gross Domestic Product): 33,7 billion US dollars (2003)\nGDP per capita: 485 US dollars\nMain exporting products (items)/ main exports (2003): crude oil, garments and textiles, seafood, footwear, rice, coffee, etc.\nMain importing products (items)/imports (2003): petroleum/gasoline, textiles, steel, etc.",
  "T1-02": "Location\nVietnam is located in/situated in/lies in the east of Indochina peninsula, covering a total area of 331.114 km2 (with the total area of 331.114 km2). It borders China to the north, Lao and Cambodia to the west, the East Sea to the east, and the Pacific Ocean to the east and south./It shares a long borderline/border with China to the North, with Lao and Cambodia to the west, East Sea to the east, and the Pacific Ocean to the east and south.",
  "T1-03": "At this position, Vietnam has become an important transportation link/connection/hub between the Indian Ocean and the Pacific Ocean.",
  "T1-04": "Climate and Natural Resources\nVietnam is characterized by/ typically has a monsoon-influenced/monsoon climate (The climate is monsoonal in Vietnam/ Monsoon is a distinctive feature of Vietnam's climate), with high sunshine hours, and high levels of rainfall and humidity. Although located in tropical and sub-tropical/temperate climate zones (the country lies within the tropics and subtropics), the country/it has a varied/ diverse climate due to the difference/variation in longitude and latitude.",
  "T1-05": "It might be very cold in winter in the north, while the south experiences the equatorial temperature, remaining warm all the year through/round/year-round/throughout the year (whereas at the same time it might be warm in the south - the place belongs to the subtropics with warm weather/while, at the same time, the equatorial temperature makes the area warm almost all the year round.)",
  "T1-06": "Vietnam is rich in/abundant of mineral resources /has abundant mineral resources. Deep inside the ground, there are precious stones, coal and other valuable minerals such as tin, zinc, silver, gold, and antimony. Huge/ high reserves of oil appear both onshore and offshore/both on the mainland and in the open sea.",
  "T1-07": "People and Languages\nVietnam has a population of /There are more than 80 million people with 54 different ethnic groups living together in Vietnam, in which Viet/ Kinh group accounts for/makes up about 80% in total. Vietnamese is the official language in Vietnam, serving as a means to connect/unite/create a powerful/strong community (Also, it serves as/ is a means to connect/unite/create a powerful/strong community). Other foreign languages like English, French, Russian, Chinese and German are also used, especially in international transactions.",
  "T1-08": "Economy\nThe innovation reform/ The open-door Policy/ The policy of Doi Moi/ The reform/ initiated/ launched in 1986 has led the country to/brought out great victories and significant achievements in Vietnam's economy. Together with economic growth (the economy has grown/developed), the life of Vietnamese people/ Vietnamese people's life/People's living standard in Vietnam has improved significantly (The economic development/growth has led to/resulted in a significant improvement in people's living standard). In 1995, Vietnam officially joined/took part in the Association of Southeast Asian Nations (ASEAN), which has created favorable/advantageous conditions for economic development and integration into the regional and global economy (which is a favorable/advantageous condition for the country to develop the economy and integrate into the region and the world).",
  "T1-09": "Nowadays/ today/these days/ Currently the Vietnamese economy/ Vietnam's economy is developing in/across various/different fields/ aspects/ areas, from exporting (goods)/ to attracting foreign investments and international tourists (including exports, foreign investments and international tourism). Industrial manufacturing and agricultural production have maintained/kept their high growth rates and are becoming more and more/increasingly stable.",
  "T1-10": "According to the latest report by the World Bank (published on November 9th, 2004) Vietnam's economic growth in 2004 is forecast to/projected to/predicted to/expected to win/ reach/ gain/ achieve 7.2%, ranking fourth in the world.",
  "T1-11": "Administrative System\nVietnam is under the socialist regime led by the Communist Party. It is believed to be a peaceful and stable country. The National Assembly is the highest authority and has the power to choose the President and the Prime Minister. The Government includes Ministries and ministerial-level Agencies.",
  "T1-12": "In terms of administrative units, Vietnam has/ contains 64 different provinces. People's Committee and People's Council of all levels are national management agencies in provinces or cities, and in lower administrative units.",
  "T2-01": "Đất nước Việt Nam là dải đất có hình chữ \"S\" kéo dài hơn 1.609,344 km từ Trung Quốc ở phía bắc đến Vịnh Thái Lan ở phía nam.",
  "T2-02": "Với diện tích khoảng 328.928,5 km² bao gồm cả diện tích bề mặt nước, Việt Nam lớn hơn một chút so với Ý nhưng nhỏ hơn Nhật Bản.",
  "T2-03": "Đất nước (ta) rộng ở hai đầu Nam Bắc, và hẹp ở khu vực miền Trung./ và thu nhỏ lại ở khu vực miền Trung, có chỗ chỉ rộng khoảng 49,89 km. Hình dáng này gợi lên hình ảnh quen thuộc với người Việt ví như/giống như cây đòn gánh gánh hai thúng gạo ở hai đầu./Người Việt Nam thường miêu tả đất nước mình với hình ảnh cái đòn gánh gánh hai thúng gạo ở hai đầu.",
  "T2-04": "Hình ảnh ẩn dụ này cũng phản ánh phân bố dân cư và sản xuất nông nghiệp – tập trung chủ yếu ở đồng bằng sông Hồng phía bắc và đồng bằng sông Cửu Long phía nam, trong khi vùng duyên hải miền Trung đóng vai trò nối liền hai vùng này có diện tích nhỏ hẹp, dân cư thưa thớt và sản xuất nông nghiệp cũng kém hơn.",
  "T2-05": "Việt Nam có đường biên giới đất liền dài 3.821 km: giáp Lào (1.555 km), Trung Quốc (1.281 km) và Campuchia (982 km); cùng với đường bờ biển dài khoảng 3.444 km.",
  "T2-06": "Địa hình nước ta rất đa dạng: từ vùng đồng bằng nhiệt đới, đến đồi núi và cao nguyên rừng rậm, trong đó, khoảng hơn 20% diện tích là đồng bằng.",
  "T2-07": "Khoảng 75%/3/4 diện tích lãnh thổ là đồi núi. Ở phía Bắc có dãy Hoàng Liên Sơn với đỉnh Phan Xi Păng – nóc nhà của Việt Nam – cao 3.143 mét.",
  "T2-08": "Về địa lý, Việt Nam được chia thành 4 vùng chính: vùng núi và đồng bằng sông Hồng ở phía bắc; dãy Trường Sơn và Tây Nguyên kéo dài dọc biên giới Lào – Campuchia; dải đồng bằng ven biển miền Trung; và Đồng bằng sông Cửu Long ở phía nam.",
  "T2-09": "Sông Hồng và sông Mê Kông là hai con sông có lượng giao thương đường thủy lớn và được coi là hai con sông chính ở Việt Nam.",
  "T2-10": "Để chống/ngăn ngập lụt ở những vùng đồng bằng ven sông, hệ thống đê điều và kênh rạch được xây dựng nhằm điều chỉnh/điều tiết/kiểm soát dòng chảy của hai con sông.",
  "T2-11": "Tuy nhiên, lượng phù sa do sông Hồng và các nhánh sông làm cho lòng sông cao hơn so với các vùng đồng bằng xung quanh; hậu quả là đê vỡ, và lũ lụt nghiêm trọng xảy ra hàng năm vào mỗi mùa nước nổi/mùa mưa."
};


/* ===================== BỘ CHẤM ===================== */

/* =========================================================
   BỘ CHẤM – Tiêu chí (Mẫu 8-TNN) + chấm tự động dự phòng.
   Dùng chung cho trình duyệt (chế độ thử) và Google Apps Script.
   ========================================================= */
var Grader = (function () {
  "use strict";

  var PASS_MARK = 7.0;

  var BANDS = [
    { key: "xs", name: "Xuất sắc", min: 9.0, max: 10 },
    { key: "g", name: "Giỏi", min: 8.0, max: 8.9 },
    { key: "k", name: "Khá", min: 7.0, max: 7.9 },
    { key: "tb", name: "Trung bình", min: 4.5, max: 6.9 },
    { key: "kem", name: "Kém", min: 1.0, max: 4.4 }
  ];

  var CLOS = "1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 3.1";

  var RUBRIC = [
    { key: "accuracy", name: "Accuracy (Dịch chính xác)", bands: {
      xs: "Bản dịch độc lập của chính SV; không gặp khó khăn trong hiểu và truyền tải ý nghĩa; ý văn bản gốc được truyền tải gần như hoàn hảo, không bỏ ý, thêm ý.",
      g: "Bản dịch độc lập; ý nghĩa được truyền tải tốt, trừ một số chỗ dùng từ chuyên ngành; những chỗ khó không ảnh hưởng đến quá trình đọc hiểu; vẫn còn bỏ ý hoặc thêm ý.",
      k: "Còn một số điểm tham khảo bài dịch khác; ý tưởng được truyền tải tương đối đầy đủ nhưng còn nhiều chỗ khó hiểu do hiểu nhầm/hiểu sai; tự ý bỏ hoặc thêm ý nhiều lần.",
      tb: "Có sự trùng lặp/sao chép ý tưởng từ bài dịch khác hoặc thiết bị hỗ trợ dịch; diễn đạt nhiều chỗ chưa rõ ý; gặp nhiều vấn đề trong chuyển tải ý; bản dịch tương đối khó hiểu.",
      kem: "Bản sao chép có chỉnh sửa của bản dịch khác; gặp vấn đề nghiêm trọng trong chuyển tải ý; người đọc không hiểu được người viết muốn diễn đạt gì." } },
    { key: "choice", name: "Choice of language (Lựa chọn từ, ngữ)", bands: {
      xs: "Hiểu rõ tất cả yếu tố từ vựng, ngữ pháp; lựa chọn và sử dụng chính xác các yếu tố tương đương trong ngôn ngữ đích; từ ngữ tinh tế như văn bản gốc chính thống.",
      g: "Hiểu tổng thể văn bản gốc, vốn từ vựng và cấu trúc phong phú; yếu tố chuyên ngành được dịch tương đối thành công, dù còn một số chỗ chưa tương đương hoàn toàn.",
      k: "Hiểu nhiều yếu tố từ ngữ nhưng còn nhiều chỗ chưa thoát ý; có cố gắng tìm yếu tố tương đương về ngôn ngữ, nhận thức, chơi chữ.",
      tb: "Chưa thực sự hiểu hết từ vựng, cấu trúc; nhiều chỗ tối ý; khó khăn trong tìm từ tương đương, không tìm được từ chuyên ngành.",
      kem: "Sử dụng từ ngữ không phù hợp, không hiểu ý văn bản gốc ngay cả với yếu tố thông thường; bản dịch tương đối vô nghĩa." } },
    { key: "register", name: "Register, TL language (Văn phạm, văn hoá)", bands: {
      xs: "Rất nhạy cảm với sắc thái ngữ nghĩa, văn phạm; nhận thức tinh tế về bối cảnh văn hoá; đáp ứng yêu cầu cao về từ vựng, cấu trúc, văn phạm.",
      g: "Thể hiện sự nhạy cảm tương đối với sắc thái ngữ nghĩa, văn phạm và bối cảnh văn hoá.",
      k: "Sự chú ý đến sắc thái ngữ nghĩa, văn phạm/thuật ngữ chưa ổn định; từ ngữ, cấu trúc, văn phạm không phải lúc nào cũng phù hợp.",
      tb: "Không chú trọng sắc thái ngữ nghĩa, văn phạm, bối cảnh văn hoá; thiếu xót nghiêm trọng về tương đương văn phạm/thuật ngữ.",
      kem: "Không hiểu sắc thái, văn phạm/thuật ngữ, bối cảnh văn hoá; không có sự đa dạng về mẫu câu." } },
    { key: "grammar", name: "Grammar, Style (Ngữ pháp, Phong cách)", bands: {
      xs: "Bản dịch không cần chỉnh lý về ngữ pháp, văn phong; dù có đôi chỗ chưa thật thuần, ngữ pháp dùng như người bản ngữ.",
      g: "Nhạy bén trong sử dụng yếu tố thể hiện phong cách ngôn ngữ đích; gặp rất ít vấn đề ngữ pháp, chỉ là yếu tố nhỏ, không ảnh hưởng thông điệp.",
      k: "Có xu hướng dùng yếu tố ngữ pháp không tự nhiên, kì cục; có cố gắng thể hiện phong cách văn bản gốc; một vài vấn đề ngữ pháp tương đối rõ, ảnh hưởng tiêu cực.",
      tb: "Rất thường xuyên dùng yếu tố ngữ pháp vô lý, không tự nhiên; không cố gắng thể hiện phong cách; ngữ pháp cần kiểm tra lại.",
      kem: "Không có nhận thức về văn phong, bản dịch tối ý; kiến thức ngữ pháp rất yếu, lỗi ảnh hưởng lớn đến chuyển tải thông điệp." } },
    { key: "shifts", name: "Shifts, Omissions, Additions & Inventing equivalents", bands: {
      xs: "Dùng đúng mệnh đề quan hệ, dạng động từ, cấu trúc song song; có cách dùng mới cho yếu tố tương đương không có sẵn; không có câu dài, thiếu thành phần.",
      g: "Thực hiện hầu hết chuyển đổi cần thiết; có một số phát hiện/cách dùng mới; không có câu dài, thiếu thành phần.",
      k: "Có thực hiện chuyển đổi nhưng không đều đặn; dùng cấu trúc kì lạ; xuất hiện vài câu dài, thiếu thành phần.",
      tb: "Rất ít đa dạng cấu trúc; thực hiện rất ít chuyển đổi cần thiết; không hoặc rất ít dấu hiệu tìm kiếm yếu tố tương đương.",
      kem: "Cấu trúc rất khó hiểu do bỏ qua chuyển đổi cần thiết; không có kĩ năng xử lý yếu tố tương đương, không sáng tạo." } }
  ];

  function bandOf(score) {
    for (var i = 0; i < BANDS.length; i++) if (score >= BANDS[i].min) return BANDS[i];
    return BANDS[BANDS.length - 1];
  }

  /* ---------------- tiện ích văn bản ---------------- */
  var EN_STOP = ("a an the of in on at to for from by with and or but is are was were be been being has have had " +
    "it its this that these those as which who whom whose there their they them than then so such into onto " +
    "about also very more most other etc all each both every can could may might will would shall should do does did " +
    "not no our we us you your he she his her i my me up down out over under while whereas").split(" ");
  var VI_STOP = ("và của là có ở được các những một với cho trong từ đến khi đã sẽ đang thì mà này đó cũng như " +
    "để theo về hay hoặc rất nhiều tại nên vì do bởi ra vào lại còn hơn so").split(" ");
  var stopSet = {};
  EN_STOP.concat(VI_STOP).forEach(function (w) { stopSet[w] = 1; });

  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[“”"«»]/g, '"').replace(/[‘’]/g, "'")
      .replace(/[–—]/g, "-");
  }
  function tokens(s) {
    return norm(s).replace(/[^0-9a-zà-ỹđ\s'-]/gi, " ").split(/\s+/).filter(Boolean);
  }
  function stem(w) {
    if (/[à-ỹđ]/i.test(w)) return w;
    return w.replace(/'s$/, "").replace(/(ies)$/, "y").replace(/(ing|ed|es|s)$/, "");
  }
  function contentWords(s) {
    return tokens(s).filter(function (w) { return !stopSet[w] && w.length > 1 && !/^\d/.test(w); }).map(stem);
  }
  function numbersIn(s) {
    var m = String(s || "").match(/\d[\d.,]*/g) || [];
    return m.map(function (n) { return n.replace(/[.,]/g, ""); }).filter(function (n) { return n.length; });
  }
  function wordCount(s) { return tokens(s).length; }
  function hasVietDiacritics(s) { return (String(s).match(/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/gi) || []).length; }

  /* Từ "cốt lõi" của đáp án: những từ KHÔNG nằm cạnh dấu "/" và không trong ngoặc */
  function coreWords(key) {
    var noParen = String(key).replace(/\([^)]*\)/g, " ");
    var parts = noParen.split(/\s+/);
    var core = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.indexOf("/") >= 0) continue;
      var prev = parts[i - 1] || "", next = parts[i + 1] || "";
      if (/\/$/.test(prev) || /^\//.test(next)) continue;
      contentWords(p).forEach(function (w) { core.push(w); });
    }
    var seen = {}, out = [];
    core.forEach(function (w) { if (!seen[w]) { seen[w] = 1; out.push(w); } });
    return out;
  }

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* ---------------- chấm 1 đoạn ---------------- */
  function scoreSegment(source, key, answer, direction) {
    var ans = String(answer || "").trim();
    var res = { empty: !ans };
    if (!ans) { res.recall = 0; res.precision = 0; res.numbers = 0; res.lenRatio = 0; res.mech = 0; res.untranslated = 0; res.fluency = 0; res.copied = false; return res; }

    var keyVocab = {};
    contentWords(key).forEach(function (w) { keyVocab[w] = 1; });
    var core = coreWords(key);
    var stud = contentWords(ans);
    var studSet = {};
    stud.forEach(function (w) { studSet[w] = 1; });

    var hit = 0; core.forEach(function (w) { if (studSet[w]) hit++; });
    res.recall = core.length ? hit / core.length : 1;
    var ph = 0; stud.forEach(function (w) { if (keyVocab[w]) ph++; });
    res.precision = stud.length ? ph / stud.length : 0;

    var srcNums = numbersIn(source), keyNums = numbersIn(key), ansNums = numbersIn(ans);
    var ansNumSet = {}; ansNums.forEach(function (n) { ansNumSet[n] = 1; });
    if (srcNums.length) {
      var nh = 0;
      srcNums.forEach(function (n, i) { if (ansNumSet[n] || (keyNums[i] && ansNumSet[keyNums[i]])) nh++; });
      res.numbers = nh / srcNums.length;
    } else res.numbers = 1;

    var keyLen = wordCount(String(key).replace(/\([^)]*\)/g, " ").replace(/\s*\/\s*\S+/g, " "));
    res.lenRatio = keyLen ? wordCount(ans) / keyLen : 1;

    /* bản dịch chép lại nguyên văn bản nguồn */
    var srcSet = {}; contentWords(source).forEach(function (w) { srcSet[w] = 1; });
    var same = 0; stud.forEach(function (w) { if (srcSet[w]) same++; });
    res.copied = stud.length > 5 && same / stud.length > 0.7 && res.precision < 0.4;

    /* chữ chưa dịch */
    if (direction === "vi-en") {
      res.untranslated = clamp(hasVietDiacritics(ans) / Math.max(1, ans.length) * 20, 0, 1);
    } else {
      var engWords = tokens(ans).filter(function (w) { return /^[a-z]{4,}$/.test(w) && !/^(mekong|kông|asean|gdp)$/.test(w); });
      res.untranslated = clamp(engWords.length / Math.max(1, wordCount(ans)) * 3, 0, 1);
    }

    /* hình thức: viết hoa đầu câu, dấu câu cuối, lặp từ */
    var sentences = ans.split(/(?<=[.!?…])\s+|\n+/).filter(function (s) { return s.trim(); });
    var capOk = 0; sentences.forEach(function (s) { if (/^[\s"'(]*[A-ZÀ-ỸĐ0-9]/.test(s)) capOk++; });
    var cap = sentences.length ? capOk / sentences.length : 1;
    var endPunct = /[.!?…:)"]\s*$/.test(ans) ? 1 : 0.6;
    var rep = (ans.match(/\b(\w+)\s+\1\b/gi) || []).length;
    var longPenalty = sentences.some(function (s) { return wordCount(s) > 60; }) ? 0.15 : 0;
    res.mech = clamp(0.55 * cap + 0.45 * endPunct - 0.1 * rep - longPenalty, 0, 1);

    /* tỉ lệ hư từ (mạo từ, giới từ, trợ động từ…) so với đáp án: phát hiện câu "điện báo", thiếu thành phần */
    function fnRatio(x) { var t = tokens(x); if (!t.length) return 0; var k = 0; t.forEach(function (w) { if (stopSet[w]) k++; }); return k / t.length; }
    var kr = fnRatio(String(key).replace(/\([^)]*\)/g, " ")), sr = fnRatio(ans);
    res.fluency = kr ? clamp(sr / (kr * 0.85), 0, 1) : 1;
    return res;
  }

  function aggregate(segResults) {
    var n = segResults.length || 1, sum = { recall: 0, precision: 0, numbers: 0, mech: 0, untranslated: 0, lenScore: 0, fluency: 0 };
    var empty = 0, copied = 0;
    segResults.forEach(function (r) {
      if (r.empty) { empty++; return; }
      if (r.copied) copied++;
      sum.recall += r.recall; sum.precision += r.precision; sum.numbers += r.numbers;
      sum.mech += r.mech; sum.untranslated += r.untranslated; sum.fluency += r.fluency;
      var lr = r.lenRatio, ls = lr >= 0.75 && lr <= 1.4 ? 1 : lr < 0.75 ? clamp(lr / 0.75, 0, 1) : clamp(1 - (lr - 1.4), 0.3, 1);
      sum.lenScore += ls;
    });
    var done = n - empty, f = done / n;
    var avg = function (k) { return done ? sum[k] / done : 0; };
    return { completion: f, recall: avg("recall"), precision: avg("precision"), numbers: avg("numbers"),
      mech: avg("mech"), fluency: avg("fluency"), untranslated: avg("untranslated"), lenScore: avg("lenScore"), empty: empty, copied: copied };
  }

  /* Ánh xạ chỉ số → điểm 1–10 cho 5 tiêu chí */
  function toCriteria(a) {
    function s(x) { return r1(clamp(1 + 8.8 * x, 1, 10)); }
    var flu = a.fluency, mech = a.mech;
    var comp = a.completion;
    var copyPen = a.copied ? 0.5 : 0;
    var rec = clamp((a.recall - 0.1) / 0.6, 0, 1);       // ~0.7 recall là rất tốt (đáp án có nhiều phương án)
    var pre = clamp((a.precision - 0.25) / 0.55, 0, 1);
    var c = {
      accuracy: s(comp * (0.55 * rec + 0.25 * a.numbers + 0.2 * a.lenScore) - copyPen),
      choice: s(comp * (0.4 * pre + 0.4 * rec + 0.2 * flu) * (1 - 0.5 * a.untranslated) - copyPen),
      register: s(comp * (0.45 * pre + 0.2 * rec + 0.15 * mech + 0.2 * flu) * (1 - 0.6 * a.untranslated) - copyPen),
      grammar: s(comp * mech * (0.35 + 0.35 * flu + 0.3 * pre) * (1 - 0.4 * a.untranslated) - copyPen),
      shifts: s(comp * (0.35 * a.lenScore + 0.25 * rec + 0.15 * pre + 0.25 * flu) - copyPen)
    };
    return c;
  }

  function criteriaAvg(c) { return r1((c.accuracy + c.choice + c.register + c.grammar + c.shifts) / 5); }

  function feedbackFor(a, c, dir) {
    var fb = [];
    if (a.empty) fb.push("Còn " + a.empty + " đoạn chưa dịch – bỏ ý làm giảm mạnh điểm Accuracy.");
    if (a.copied) fb.push("Có đoạn gần như chép lại văn bản nguồn, chưa thực sự dịch.");
    if (a.numbers < 0.9) fb.push("Kiểm tra lại số liệu, năm, đơn vị (số liệu sai/thiếu là lỗi chính xác nghiêm trọng).");
    if (a.untranslated > 0.15) fb.push(dir === "vi-en" ? "Còn chữ tiếng Việt chưa dịch trong bản tiếng Anh." : "Còn để nguyên từ tiếng Anh trong bản tiếng Việt.");
    if (a.lenScore < 0.8) fb.push("Độ dài bản dịch lệch nhiều so với bản gốc – có thể bỏ ý hoặc thêm ý.");
    if (a.recall < 0.4) fb.push("Nhiều ý/thuật ngữ then chốt chưa được chuyển tải hoặc chưa dùng đúng thuật ngữ tương đương.");
    if (a.fluency < 0.75) fb.push("Câu thiếu thành phần (mạo từ, giới từ, động từ…) – cần viết câu hoàn chỉnh, tự nhiên.");
    if (a.mech < 0.7) fb.push("Chú ý viết hoa đầu câu, dấu câu và tránh câu quá dài, thiếu thành phần.");
    if (!fb.length) fb.push("Bản dịch bám sát ý và thuật ngữ của văn bản gốc. Tiếp tục trau chuốt văn phong cho tự nhiên.");
    return fb;
  }

  /**
   * Chấm cả bài.
   * exam: window.EXAM ; key: {segId: text} ; answers: {segId: text}
   */
  function gradeHeuristic(exam, key, answers) {
    var texts = exam.texts.map(function (t) {
      var segs = t.segments.map(function (s) { return scoreSegment(s.text, key[s.id] || "", answers[s.id], t.direction); });
      var a = aggregate(segs);
      var c = toCriteria(a);
      var total = criteriaAvg(c);
      return { id: t.id, title: t.title, criteria: c, total: total, band: bandOf(total).name,
        feedback: feedbackFor(a, c, t.direction) };
    });
    return finalize(texts, "auto");
  }

  function finalize(texts, method) {
    var total = r1(texts.reduce(function (s, t) { return s + t.total; }, 0) / texts.length);
    return { method: method, texts: texts, total: total, band: bandOf(total).name, passed: total >= PASS_MARK };
  }

  return { RUBRIC: RUBRIC, BANDS: BANDS, CLOS: CLOS, PASS_MARK: PASS_MARK, bandOf: bandOf,
    gradeHeuristic: gradeHeuristic, finalize: finalize, criteriaAvg: criteriaAvg, r1: r1 };
})();
if (typeof window !== "undefined") window.Grader = Grader;
