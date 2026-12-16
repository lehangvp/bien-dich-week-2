/* Tiện ích dùng chung cho trang SV và trang GV */
/* Banner + điền sẵn thông tin khi giảng viên xem thử */
document.addEventListener("DOMContentLoaded", function () {
  var C = window.APP_CONFIG;
  if (!C || !C.PREVIEW || !document.getElementById("fName")) return;
  var b = document.createElement("div");
  b.className = "demo-banner";
  b.style.cssText = "background:#e8eef8;color:#1f4e8c;border-color:#c9d6ea;font-weight:600";
  b.innerHTML = '👁 CHẾ ĐỘ XEM THỬ CỦA GIẢNG VIÊN – mọi bài được mở, chấm thật nhưng KHÔNG lưu vào danh sách bài nộp. <a href="#" id="exitPreview" style="margin-left:8px">Thoát xem thử</a>';
  document.body.insertBefore(b, document.body.firstChild);
  document.getElementById("exitPreview").onclick = function (e) { e.preventDefault(); try { sessionStorage.removeItem("tp_gv_preview"); } catch (x) {} location.href = location.pathname + location.search.replace(/[?&]gv=[^&]*/, "").replace(/^&/, "?"); };
  var set = function (id, v) { var el = document.getElementById(id); if (el && !el.value) el.value = v; };
  set("fName", "Giảng viên xem thử"); set("fDob", "2000-01-01"); set("fId", "GV-XEMTHU"); set("fKhoa", "GV"); set("fStt", "01");
  var fc = document.getElementById("fClass"); if (fc && !fc.value && fc.options.length > 1) fc.selectedIndex = 1;
  var ag = document.getElementById("fAgree"); if (ag) ag.checked = true;
});

window.U = (function () {
  "use strict";
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var toastT;
  function toast(msg, ms) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add("hidden"); }, ms || 2800);
  }
  function fmtDate(iso) { if (!iso) return ""; var d = new Date(iso); return d.toLocaleString("vi-VN", { hour12: false }); }
  function fmtDob(s) { if (!s) return ""; var p = String(s).slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : s; }
  function words(s) { var m = String(s || "").trim().match(/\S+/g); return m ? m.length : 0; }

  var CRIT_SHORT = { accuracy: "Accuracy – Dịch chính xác", choice: "Choice of language – Lựa chọn từ, ngữ",
    register: "Register, TL language – Văn phạm, văn hoá", grammar: "Grammar, Style – Ngữ pháp, phong cách",
    shifts: "Shifts, Omissions, Additions & Inventing equivalents" };
  var PROV = { claude: "Claude", openai: "OpenAI", gemini: "Gemini" };
  function methodText(m) {
    m = String(m || "");
    if (m === "void") return "Bài bị huỷ do rời trang quá số lần cho phép – không chấm";
    if (m.indexOf("ai") === 0) { var p = m.split(":")[1]; return "Chấm theo tiêu chí bằng AI" + (p ? " (" + (PROV[p] || p) + ")" : "") + ", đối chiếu đáp án"; }
    return "Chấm tự động bằng thuật toán đối chiếu đáp án (ước lượng)";
  }

  function critVal(c) { return typeof c === "object" && c ? c.score : c; }
  function critComment(c) { return typeof c === "object" && c ? c.comment : ""; }

  /**
   * Vẽ kết quả một lần nộp bài.
   * opts: { teacher:bool, canRedo:bool }
   */
  function lessonById(id) { return ((window.EXAM && window.EXAM.lessons) || []).filter(function (l) { return l.id === id; })[0]; }

  /* Kết quả bài từ vựng */
  function renderVocabResult(r, opts) {
    opts = opts || {};
    var C = window.APP_CONFIG, g = r.grading, L = lessonById(r.lesson) || { title: r.lesson, items: [] };
    var passPct = Math.round((C.VOCAB_PASS_MARK || C.PASS_MARK) * 10);
    var pct = r.teacherScore !== "" && r.teacherScore != null ? Math.round(r.finalScore * 10) : g.percent;
    var h = [];
    h.push('<div class="card"><div class="scorehero"><div class="bigscore ' + (r.passed ? "" : "fail") + '">' + pct + '%</div><div>');
    h.push('<div class="muted small">' + esc(L.title) + '</div>');
    h.push('<div class="verdict ' + (r.passed ? "ok" : "fail") + '">' + (r.passed ? "ĐẠT" : "CHƯA ĐẠT – PHẢI LÀM LẠI") + '</div>');
    h.push('<div>Đúng <b>' + g.correct + '/' + g.n + '</b> câu · Điểm ' + Number(r.finalScore).toFixed(1) + '/10 · Yêu cầu tối thiểu ' + passPct + '%</div>');
    h.push('<div class="muted small">' + esc(r.student.name) + ' · Mã SV ' + esc(r.student.studentId) + ' · Lần làm thứ ' + r.attemptNo + ' · Nộp lúc ' + esc(fmtDate(r.submittedAt)) + ' · ' + r.durationMin + ' phút</div>');
    if (r.autoSubmitted) h.push('<div class="pill bad" style="display:inline-block;margin-top:6px">Tự động nộp: ' + esc(r.autoReason) + '</div>');
    if (r.teacherScore !== "" && r.teacherScore != null) h.push('<div class="pill ok" style="display:inline-block;margin-top:6px">Điểm đã được giảng viên điều chỉnh (máy chấm: ' + g.percent + '%)</div>');
    h.push('</div></div>');
    if (r.teacherComment) h.push('<div class="rules" style="margin-top:14px"><b>Nhận xét của giảng viên:</b> ' + esc(r.teacherComment) + '</div>');
    if (opts.actions) h.push(opts.actions);
    h.push('</div>');
    var hasKey = !!r.key, res = {};
    (g.items || []).forEach(function (x) { res[x.id] = x.correct; });
    h.push('<div class="card"><h2>Xem lại bài làm</h2>');
    if (!hasKey) h.push('<div class="locked">Bạn thấy được câu nào đúng/sai. Đáp án đúng và giải thích sẽ hiện khi bạn đạt từ ' + passPct + '% trở lên.</div>');
    L.items.forEach(function (it, i) {
      var mine = (r.answers || {})[it.id] || "", ok = res[it.id];
      var k = hasKey && r.key[it.id];
      h.push('<div class="vq ' + (ok ? "ok" : "bad") + '"><div class="vqh"><span class="vqn">Câu ' + (i + 1) + '</span>' +
        (ok ? '<span class="pill ok">✓ Đúng</span>' : '<span class="pill bad">✗ Sai</span>') + '</div>' +
        '<div class="vqp">' + esc(it.prompt) + '</div>' +
        '<div class="small"><span class="muted">' + (opts.teacher ? "SV trả lời" : "Bạn trả lời") + ':</span> ' + (mine ? '<b>' + esc(mine) + '</b>' : '<i class="muted">(bỏ trống)</i>') + '</div>' +
        (k ? '<div class="small key">Đáp án: <b>' + esc(k.answers.join(" / ")) + '</b>' + (k.explain ? ' — ' + esc(k.explain) : '') + '</div>' : '') + '</div>');
    });
    h.push('</div>');
    return h.join("");
  }

  /* Kết quả bài LUYỆN TẬP nhiều dạng */
  var PK = { match: "🔗 Ghép cặp", mcq: "✅ Chọn đáp án", tf: "⚡ Đúng/Sai", bank: "🧺 Điền từ", type: "⌨️ Nhớ & viết", order: "🧩 Sắp xếp" };
  function renderPracticeResult(r, opts) {
    opts = opts || {};
    var C = window.APP_CONFIG, E = window.EXAM || {}, g = r.grading, L = lessonById(r.lesson) || { title: r.lesson };
    var passPct = Math.round((E.passMark || C.PASS_MARK || 7) * 10);
    var pct = r.teacherScore !== "" && r.teacherScore != null ? Math.round(r.finalScore * 10) : g.percent;
    var h = ['<div class="card"><div class="scorehero"><div class="bigscore ' + (r.passed ? "" : "fail") + '">' + pct + '%</div><div>',
      '<div class="muted small">' + esc(L.title) + '</div>',
      '<div class="verdict ' + (r.passed ? "ok" : "fail") + '">' + (r.passed ? "ĐẠT" : "CHƯA ĐẠT – LUYỆN LẠI") + '</div>',
      '<div>Đúng ngay lần đầu <b>' + g.correct + '/' + g.n + '</b> câu · Yêu cầu tối thiểu ' + passPct + '%</div>',
      '<div class="muted small">' + esc(r.student.name) + ' · Mã SV ' + esc(r.student.studentId) + ' · Lần luyện thứ ' + r.attemptNo + ' · ' + esc(fmtDate(r.submittedAt)) + ' · ' + r.durationMin + ' phút</div>'];
    if (r.autoSubmitted) h.push('<div class="pill bad" style="display:inline-block;margin-top:6px">Tự động nộp: ' + esc(r.autoReason) + '</div>');
    if (r.teacherComment) h.push('<div class="rules" style="margin-top:10px"><b>Nhận xét:</b> ' + esc(r.teacherComment) + '</div>');
    h.push('</div></div>');
    /* theo dạng bài */
    var by = {};
    (g.items || []).forEach(function (x) { var b = by[x.kind] || (by[x.kind] = { ok: 0, n: 0 }); b.n++; if (x.correct) b.ok++; });
    h.push('<div class="kinds">' + Object.keys(PK).filter(function (k) { return by[k]; }).map(function (k) {
      var b = by[k], p = Math.round(b.ok / b.n * 100);
      return '<div class="kind"><span>' + PK[k] + '</span><b class="' + (p >= passPct ? "okc" : "badc") + '">' + b.ok + '/' + b.n + '</b></div>';
    }).join("") + '</div>');
    if (opts.actions) h.push(opts.actions);
    h.push('</div>');
    var wrong = (g.items || []).filter(function (x) { return !x.correct; });
    h.push('<div class="card"><h2>📌 Các câu cần ôn lại (' + wrong.length + ')</h2>' + (wrong.length ? "" : '<p class="muted">Không có câu sai – tuyệt vời!</p>'));
    wrong.forEach(function (x) {
      h.push('<div class="vq bad"><div class="vqh"><span class="vqn">' + esc(PK[x.kind] || x.kind) + '</span></div><div class="vqp">' + esc(x.prompt) + '</div>' +
        '<div class="small"><span class="muted">' + (opts.teacher ? "SV trả lời" : "Bạn trả lời") + ':</span> <s>' + esc(x.given || "(chưa làm)") + '</s></div><div class="small key">Đúng: <b>' + esc(x.expected) + '</b></div></div>');
    });
    h.push('</div>');
    return h.join("");
  }

  function renderResult(r, opts) {
    if (r.grading && r.grading.method === "void") return '<div class="card"><div class="verdict fail">⛔ BÀI BỊ HUỶ – RỜI TRANG QUÁ SỐ LẦN CHO PHÉP</div><p>' + esc(r.autoReason) + '. Lần làm này không được chấm (0 điểm); sinh viên phải làm lại từ đầu.</p>' +
      '<p class="muted small">' + esc(r.student.name) + ' · Mã SV ' + esc(r.student.studentId) + ' · Lần ' + r.attemptNo + ' · ' + esc(fmtDate(r.submittedAt)) + ' · đã làm ' + r.durationMin + ' phút</p></div>';
    if (r.grading && r.grading.type === "practice") return renderPracticeResult(r, opts);
    if (r.grading && r.grading.type === "vocab") return renderVocabResult(r, opts);
    opts = opts || {};
    var C = window.APP_CONFIG, E = window.EXAM, g = r.grading;
    var passed = r.passed, score = r.finalScore != null ? r.finalScore : g.total;
    var h = [];
    h.push('<div class="card"><div class="scorehero">');
    h.push('<div class="bigscore ' + (passed ? "" : "fail") + '">' + Number(score).toFixed(1) + '</div><div>');
    h.push(g.aiPending ? '<div class="verdict" style="color:var(--warn)">⏳ ĐIỂM TẠM TÍNH – CHỜ AI CHẤM</div>'
      : '<div class="verdict ' + (passed ? "ok" : "fail") + '">' + (passed ? "ĐẠT" : "CHƯA ĐẠT – BẮT BUỘC LÀM LẠI") + '</div>');
    h.push('<div>Xếp loại: <b>' + esc(Grader.bandOf(score).name) + '</b> · Thang điểm 10 · Mức tối thiểu ' + C.PASS_MARK.toFixed(1) + '</div>');
    h.push('<div class="muted small">' + esc(r.student.name) + ' · Mã SV ' + esc(r.student.studentId) + ' · Lần làm thứ ' + r.attemptNo +
      ' · Nộp lúc ' + esc(fmtDate(r.submittedAt)) + ' · Thời gian làm ' + r.durationMin + ' phút</div>');
    if (r.autoSubmitted) h.push('<div class="pill bad" style="display:inline-block;margin-top:6px">Tự động nộp: ' + esc(r.autoReason) + '</div>');
    if (r.teacherScore !== "" && r.teacherScore != null) h.push('<div class="pill ok" style="display:inline-block;margin-top:6px">Điểm đã được giảng viên điều chỉnh (điểm máy: ' + g.total + ')</div>');
    h.push('</div></div>');
    if (r.teacherComment) h.push('<div class="rules" style="margin-top:14px"><b>Nhận xét của giảng viên:</b> ' + esc(r.teacherComment) + '</div>');
    if (g.aiPending) h.push('<div class="rules" style="margin-top:14px;background:var(--warn-bg);color:var(--warn)"><b>⏳ Bài đã được lưu. Đây là ĐIỂM TẠM TÍNH</b> – AI chưa chấm xong theo tiêu chí (máy chủ đang bận). ' +
      (opts.teacher ? 'Bấm “Chấm AI các bài đang chờ” ở danh sách bài nộp.' : 'Điểm chính thức sẽ được cập nhật: hãy xem lại sau ở mục “Xem lại bài đã làm”. Bạn chưa cần làm lại ngay.') + '</div>');
    if (!passed && opts.canRedo && !g.aiPending) {
      h.push('<div class="rules" style="margin-top:14px;background:var(--bad-bg);color:var(--bad)"><b>Bài chưa đạt ' + C.PASS_MARK.toFixed(1) +
        ' điểm.</b> Theo quy định, bạn phải làm lại cho đến khi đạt. Hãy đọc kỹ nhận xét bên dưới rồi bấm “Làm lại bài”.</div>');
      h.push('<div class="row no-print" style="margin-top:12px"><button class="btn danger" id="btnRedo">Làm lại bài (' + C.DURATION_MIN + ' phút)</button>' +
        '<button class="btn ghost" onclick="window.print()">In / Lưu PDF</button></div>');
    } else if (opts.canRedo !== undefined) {
      h.push('<div class="row no-print" style="margin-top:12px"><button class="btn ghost" onclick="window.print()">In / Lưu PDF</button>' +
        '<button class="btn ghost" id="btnHome">Về trang đầu</button></div>');
    }
    h.push('</div>');

    /* bảng điểm theo tiêu chí */
    h.push('<div class="card"><h2>Điểm theo tiêu chí</h2><p class="muted small">' + esc(methodText(g.method)) + '. Điểm mỗi bài = trung bình 5 tiêu chí; điểm tổng = trung bình các bài.</p>');
    h.push('<div class="tablewrap"><table><thead><tr><th>Tiêu chí</th>');
    g.texts.forEach(function (t) {
      var et = (E.texts || []).filter(function (x) { return x.id === t.id; })[0] || {};
      h.push('<th class="num">' + esc(t.id.replace("T", "Text ") + (et.direction ? " (" + (et.direction === "vi-en" ? "V→A" : "A→V") + ")" : "")) + '</th>'); });
    h.push('</tr></thead><tbody>');
    Grader.RUBRIC.forEach(function (c) {
      h.push('<tr><td>' + esc(CRIT_SHORT[c.key]) + '</td>');
      g.texts.forEach(function (t) {
        var v = critVal(t.criteria[c.key]);
        h.push('<td class="num"><b>' + Number(v).toFixed(1) + '</b><div class="muted small">' + esc(Grader.bandOf(v).name) + '</div></td>');
      });
      h.push('</tr>');
    });
    h.push('<tr><td><b>Điểm bài</b></td>');
    g.texts.forEach(function (t) { h.push('<td class="num"><b>' + Number(t.total).toFixed(1) + '</b></td>'); });
    h.push('</tr></tbody></table></div>');

    g.texts.forEach(function (t) {
      h.push('<h3 style="margin-top:16px">' + esc(t.title) + ' – Nhận xét</h3><ul class="fb">');
      (t.feedback || []).forEach(function (f) { h.push('<li>' + esc(f) + '</li>'); });
      Grader.RUBRIC.forEach(function (c) { var cm = critComment(t.criteria[c.key]); if (cm) h.push('<li><b>' + esc(c.name.split(" (")[0]) + ':</b> ' + esc(cm) + '</li>'); });
      h.push('</ul>');
    });
    h.push('</div>');

    /* xem lại bài làm */
    var hasKey = !!r.key;
    h.push('<div class="card"><h2>Xem lại bài làm</h2>');
    if (!hasKey) h.push('<div class="locked">Đáp án tham khảo sẽ hiển thị khi bạn đạt từ ' + C.PASS_MARK.toFixed(1) + ' điểm trở lên.</div>');
    E.texts.forEach(function (t) {
      var gt = g.texts.filter(function (x) { return x.id === t.id; })[0] || {};
      var notes = gt.notes || {};
      h.push('<h3 style="margin-top:18px">' + esc(t.title) + '</h3>');
      t.segments.forEach(function (s, i) {
        var mine = (r.answers || {})[s.id] || "";
        h.push('<div class="cmp"><div class="src"><span class="lab">Đoạn ' + (i + 1) + ' – Văn bản gốc</span>' + (s.heading ? "<b>" + esc(s.heading) + "</b>\n" : "") + esc(s.text) + '</div>');
        h.push('<div class="mine"><span class="lab">Bản dịch ' + (opts.teacher ? "của SV" : "của bạn") + ' (' + words(mine) + ' từ)</span>' + (mine ? esc(mine) : '<i class="muted">(bỏ trống)</i>') + '</div>');
        h.push('<div class="key"><span class="lab">Đáp án tham khảo</span>' + (hasKey ? esc(r.key[s.id] || "") : '<i class="muted">🔒 Ẩn</i>') + '</div>');
        if (notes[s.id]) h.push('<div class="note">💬 ' + esc(notes[s.id]) + '</div>');
        h.push('</div>');
      });
    });
    h.push('</div>');
    return h.join("");
  }

  return { renderPracticeResult: renderPracticeResult, renderVocabResult: renderVocabResult, lessonById: lessonById, methodText: methodText, $: $, esc: esc, toast: toast, fmtDate: fmtDate, fmtDob: fmtDob, words: words, renderResult: renderResult, critVal: critVal, CRIT_SHORT: CRIT_SHORT };
})();
