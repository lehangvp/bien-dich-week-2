/* =========================================================
   TRANG GIẢNG VIÊN – danh sách, lọc, xem chi tiết, sửa điểm, xuất CSV
   ========================================================= */
(function () {
  "use strict";
  var C = window.APP_CONFIG, $ = U.$, esc = U.esc;
  var PWK = "tp_teacher_pw";
  var pw = sessionStorage.getItem(PWK) || "", rows = [], sortK = "submittedAt", sortDir = -1;

  if (API.DEMO) $("#demoBanner").classList.remove("hidden");
  $("#courseLine").textContent = C.COURSE + " · " + window.EXAM.title;

  $("#loginForm").addEventListener("submit", function (e) {
    e.preventDefault(); pw = $("#pw").value; $("#loginErr").textContent = "";
    load(true);
  });
  $("#btnLogout").onclick = function () { sessionStorage.removeItem(PWK); pw = ""; location.reload(); };
  $("#btnReload").onclick = function () { load(false); };

  function load(fromLogin) {
    API.teacherList(pw).then(function (list) {
      sessionStorage.setItem(PWK, pw);
      rows = list.map(flat);
      $("#login").classList.add("hidden"); $("#dash").classList.remove("hidden"); $("#btnLogout").classList.remove("hidden");
      fillClasses(); render();
    }).catch(function (err) {
      if (fromLogin || !rows.length) { $("#login").classList.remove("hidden"); $("#dash").classList.add("hidden"); $("#loginErr").textContent = err.message; }
      else U.toast(err.message);
    });
  }
  function flat(r) {
    return { id: r.id, raw: r, stt: r.student.stt, name: r.student.name, studentId: r.student.studentId, dob: r.student.dob, classCourse: r.student.classCourse,
      attemptNo: r.attemptNo, submittedAt: r.submittedAt, durationMin: r.durationMin, leaves: r.leaves, finalScore: Number(r.finalScore),
      passed: !!r.passed, auto: r.autoSubmitted, autoReason: r.autoReason, late: r.late, method: r.grading && r.grading.method,
      blocked: (r.events || []).filter(function (e) { return /^blocked_/.test(e.type); }).length };
  }
  function fillClasses() {
    var cur = $("#fClass").value, set = {};
    rows.forEach(function (r) { set[r.classCourse] = 1; });
    $("#fClass").innerHTML = '<option value="">Tất cả</option>' + Object.keys(set).sort().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join("");
    $("#fClass").value = cur;
  }

  function filtered() {
    var q = $("#q").value.trim().toLowerCase(), cls = $("#fClass").value, st = $("#fStatus").value, view = $("#fView").value;
    var out = rows.filter(function (r) {
      if (q && (r.name + " " + r.studentId).toLowerCase().indexOf(q) < 0) return false;
      if (cls && r.classCourse !== cls) return false;
      return true;
    });
    if (view !== "all") {
      var by = {};
      out.forEach(function (r) {
        var b = by[r.studentId];
        if (!b || (view === "latest" ? r.attemptNo > b.attemptNo : r.finalScore > b.finalScore)) by[r.studentId] = r;
      });
      out = Object.keys(by).map(function (k) { return by[k]; });
    }
    out = out.filter(function (r) {
      if (st === "pass") return r.passed; if (st === "fail") return !r.passed;
      if (st === "flag") return r.leaves > 0 || r.auto || r.late || r.blocked > 0; return true;
    });
    out.sort(function (a, b) { var x = a[sortK], y = b[sortK]; return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
    return out;
  }

  function render() {
    var list = filtered();
    /* thống kê theo SV */
    var stu = {}; rows.forEach(function (r) { var s = stu[r.studentId] || (stu[r.studentId] = { pass: false, best: 0 }); s.pass = s.pass || r.passed; s.best = Math.max(s.best, r.finalScore); });
    var ids = Object.keys(stu), nPass = ids.filter(function (k) { return stu[k].pass; }).length;
    var avg = rows.length ? rows.reduce(function (s, r) { return s + r.finalScore; }, 0) / rows.length : 0;
    $("#stats").innerHTML = [["Lượt nộp bài", rows.length], ["Số sinh viên", ids.length], ["SV đã đạt", nPass], ["SV chưa đạt (phải làm lại)", ids.length - nPass], ["Điểm TB các lượt", avg.toFixed(1)]]
      .map(function (s) { return '<div class="stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>'; }).join("");
    $("#countLine").textContent = list.length + " dòng";
    var tb = $("#tbl tbody");
    if (!list.length) { tb.innerHTML = '<tr><td colspan="11" class="muted" style="text-align:center;padding:24px">Chưa có bài nộp phù hợp.</td></tr>'; return; }
    tb.innerHTML = list.map(function (r) {
      var flags = [];
      if (r.auto) flags.push('<span class="pill bad" title="' + esc(r.autoReason) + '">Tự nộp</span>');
      if (r.late) flags.push('<span class="pill bad">Quá giờ</span>');
      if (r.blocked) flags.push('<span class="pill warn" title="Thử sao chép/dán">C/V ×' + r.blocked + '</span>');
      return '<tr class="click" data-id="' + esc(r.id) + '"><td>' + esc(r.stt) + '</td><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.studentId) + '</td><td>' + esc(U.fmtDob(r.dob)) +
        '</td><td>' + esc(r.classCourse) + '</td><td class="num">' + r.attemptNo + '</td><td>' + esc(U.fmtDate(r.submittedAt)) + '</td><td class="num">' + r.durationMin +
        '</td><td class="num">' + (r.leaves ? '<span class="pill ' + (r.leaves >= 3 ? "bad" : "warn") + '">' + r.leaves + '</span>' : "0") + '</td><td class="num"><b>' + r.finalScore.toFixed(1) +
        '</b></td><td>' + (r.passed ? '<span class="pill ok">Đạt</span>' : '<span class="pill bad">Chưa đạt</span>') + ' ' + flags.join(" ") + '</td></tr>';
    }).join("");
    Array.prototype.forEach.call(tb.querySelectorAll("tr.click"), function (tr) { tr.onclick = function () { openDetail(tr.dataset.id); }; });
  }
  ["#q", "#fClass", "#fStatus", "#fView"].forEach(function (s) { $(s).addEventListener("input", render); });
  Array.prototype.forEach.call(document.querySelectorAll("th.sort"), function (th) {
    th.onclick = function () { var k = th.dataset.k; if (sortK === k) sortDir *= -1; else { sortK = k; sortDir = 1; } render(); };
  });

  /* ---------- chi tiết ---------- */
  function openDetail(id) {
    $("#detailBox").innerHTML = '<div class="spinner"></div>'; $("#mDetail").classList.remove("hidden");
    API.teacherDetail(pw, id).then(function (r) {
      var s = r.student, h = [];
      h.push('<div class="row"><h2 style="margin:0">' + esc(s.name) + '</h2><div class="spacer"></div><button class="btn sm ghost" id="dClose">Đóng ✕</button></div>');
      h.push('<div class="grid2" style="margin-top:12px"><dl class="kv">' +
        kv("Ngày sinh", U.fmtDob(s.dob)) + kv("Mã SV", s.studentId) + kv("Lớp + Khoá", s.classCourse) + kv("STT", s.stt) + kv("Lần làm", r.attemptNo) +
        '</dl><dl class="kv">' + kv("Bắt đầu", U.fmtDate(r.startedAt)) + kv("Nộp lúc", U.fmtDate(r.submittedAt)) + kv("Thời gian làm", r.durationMin + " phút" + (r.late ? " (QUÁ GIỜ)" : "")) +
        kv("Rời trang", r.leaves + " lần") + kv("Cách nộp", r.autoSubmitted ? "Tự động – " + r.autoReason : "SV tự nộp") + '</dl></div>');
      h.push('<h3 style="margin-top:14px">Nhật ký giám sát</h3><div class="evlog">' + ((r.events || []).map(function (e) { return esc(U.fmtDate(e.t) + "  " + e.type + "  " + (e.detail || "")); }).join("\n") || "(trống)") + '</div>');
      h.push('<div class="card" style="margin-top:14px;background:var(--accent-2);box-shadow:none"><h3>Điều chỉnh điểm của giảng viên</h3>' +
        '<div class="grid2"><div class="field"><label for="tScore">Điểm GV (để trống = dùng điểm máy ' + r.grading.total + ')</label><input type="number" id="tScore" min="0" max="10" step="0.1" value="' + esc(r.teacherScore) + '"></div>' +
        '<div class="field"><label for="tComment">Nhận xét gửi SV</label><textarea id="tComment" rows="3">' + esc(r.teacherComment || "") + '</textarea></div></div>' +
        '<div class="row"><button class="btn" id="tSave">Lưu điểm &amp; nhận xét</button><div class="spacer"></div><button class="btn sm danger" id="tDel">Xoá bài nộp này</button></div></div>');
      h.push('<div style="margin-top:14px" class="stack">' + U.renderResult(r, { teacher: true }) + '</div>');
      $("#detailBox").innerHTML = h.join("");
      $("#dClose").onclick = closeDetail;
      $("#tSave").onclick = function () {
        var v = $("#tScore").value.trim();
        if (v !== "" && (isNaN(+v) || +v < 0 || +v > 10)) { U.toast("Điểm phải từ 0 đến 10"); return; }
        API.teacherUpdate(pw, id, v === "" ? "" : Math.round(+v * 10) / 10, $("#tComment").value.trim()).then(function () { U.toast("Đã lưu"); closeDetail(); load(false); }).catch(function (e) { U.toast(e.message); });
      };
      $("#tDel").onclick = function () {
        if (!confirm("Xoá vĩnh viễn bài nộp lần " + r.attemptNo + " của " + s.name + "? Không thể hoàn tác.")) return;
        API.teacherDelete(pw, id).then(function () { U.toast("Đã xoá"); closeDetail(); load(false); }).catch(function (e) { U.toast(e.message); });
      };
    }).catch(function (e) { $("#detailBox").innerHTML = '<p class="err">' + esc(e.message) + '</p><button class="btn ghost" id="dClose">Đóng</button>'; $("#dClose").onclick = closeDetail; });
  }
  function kv(k, v) { return "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>"; }
  function closeDetail() { $("#mDetail").classList.add("hidden"); }
  $("#mDetail").addEventListener("click", function (e) { if (e.target.id === "mDetail") closeDetail(); });

  /* ---------- tiêu chí ---------- */
  $("#btnRubric").onclick = function () {
    var B = Grader.BANDS, h = ['<div class="row"><h2 style="margin:0">Tiêu chí chấm bài dịch (Mẫu 8-TNN)</h2><div class="spacer"></div><button class="btn sm ghost" id="rClose">Đóng ✕</button></div>',
      '<p class="muted small">CLOs: ' + Grader.CLOS + '. Mỗi tiêu chí chấm 1–10; điểm bài = trung bình 5 tiêu chí; điểm tổng = trung bình Text 1 và Text 2. Đạt khi ≥ ' + C.PASS_MARK.toFixed(1) + '.</p>',
      '<div class="tablewrap"><table class="rubric"><thead><tr><th>Tiêu chí</th>'];
    B.forEach(function (b) { h.push('<th>' + b.name + '<br><span class="muted">' + b.min.toFixed(1) + ' – ' + b.max.toFixed(1) + '</span></th>'); });
    h.push('</tr></thead><tbody>');
    Grader.RUBRIC.forEach(function (c) { h.push('<tr><td>' + esc(c.name) + '</td>' + B.map(function (b) { return '<td>' + esc(c.bands[b.key]) + '</td>'; }).join("") + '</tr>'); });
    h.push('</tbody></table></div>');
    $("#rubricBox").innerHTML = h.join(""); $("#mRubric").classList.remove("hidden");
    $("#rClose").onclick = function () { $("#mRubric").classList.add("hidden"); };
  };
  $("#mRubric").addEventListener("click", function (e) { if (e.target.id === "mRubric") $("#mRubric").classList.add("hidden"); });

  /* ---------- CSV ---------- */
  $("#btnCsv").onclick = function () {
    var list = filtered();
    var head = ["STT", "Họ và tên", "Ngày sinh", "Mã SV", "Lớp + Khoá", "Lần làm", "Bắt đầu", "Nộp lúc", "Số phút", "Rời trang", "Tự nộp", "Lý do tự nộp", "Quá giờ",
      "T1 Accuracy", "T1 Choice", "T1 Register", "T1 Grammar", "T1 Shifts", "Điểm Text 1", "T2 Accuracy", "T2 Choice", "T2 Register", "T2 Grammar", "T2 Shifts", "Điểm Text 2",
      "Điểm máy", "Điểm GV", "Điểm cuối", "Kết quả", "Cách chấm", "Nhận xét GV"];
    var lines = [head];
    list.forEach(function (f) {
      var r = f.raw, g = r.grading, t1 = g.texts[0], t2 = g.texts[1];
      function cs(t) { return ["accuracy", "choice", "register", "grammar", "shifts"].map(function (k) { return U.critVal(t.criteria[k]); }).concat([t.total]); }
      lines.push([r.student.stt, r.student.name, U.fmtDob(r.student.dob), r.student.studentId, r.student.classCourse, r.attemptNo, U.fmtDate(r.startedAt), U.fmtDate(r.submittedAt),
        r.durationMin, r.leaves, r.autoSubmitted ? "Có" : "", r.autoReason || "", r.late ? "Có" : ""].concat(cs(t1), cs(t2),
        [g.total, r.teacherScore, r.finalScore, r.passed ? "Đạt" : "Chưa đạt", g.method === "ai" ? "AI theo tiêu chí" : "Tự động", r.teacherComment || ""]));
    });
    var csv = "﻿" + lines.map(function (l) { return l.map(function (v) { v = String(v == null ? "" : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "ket-qua-bien-dich-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
  };

  if (pw) load(false);
})();
