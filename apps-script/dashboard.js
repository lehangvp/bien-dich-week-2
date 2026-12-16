/* Trang GV Hub – chạy bên trong Apps Script (google.script.run) */
(function () {
  "use strict";
  var $ = U.$, esc = U.esc;
  var PWK = "hub_pw", pw = "", apps = [], appId = "", meta = null, rows = [], sortK = "submittedAt", sortDir = -1;
  try { pw = sessionStorage.getItem(PWK) || ""; } catch (e) {}

  function gs(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (res, rej) {
      var r = google.script.run.withSuccessHandler(res).withFailureHandler(function (e) { rej(e instanceof Error ? e : new Error(String(e && e.message || e))); });
      r[fn].apply(r, args);
    });
  }

  /* ---------- đăng nhập ---------- */
  $("#loginForm").addEventListener("submit", function (e) { e.preventDefault(); pw = $("#pw").value; login(true); });
  $("#btnLogout").onclick = function () { try { sessionStorage.removeItem(PWK); } catch (e) {} location.reload(); };
  function login(manual) {
    $("#btnLogin").disabled = true; $("#loginErr").textContent = "";
    gs("hub_login", pw).then(function (r) {
      try { sessionStorage.setItem(PWK, pw); } catch (e) {}
      apps = r.apps; fillSettings(r.settings);
      $("#login").classList.add("hidden"); $("#dash").classList.remove("hidden"); $("#btnLogout").classList.remove("hidden");
      $("#appSel").innerHTML = apps.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name) + ' (' + a.count + ' bài)</option>'; }).join("");
      renderApps(); renderPreview();
      if (apps.length) selectApp(appId && apps.some(function (a) { return a.id === appId; }) ? appId : apps[0].id);
      if (!r.settings.claudeKey && !r.settings.openaiKey && !r.settings.geminiKey) { showPanel("pSet"); U.toast("Hãy nhập khoá Claude hoặc OpenAI để bật chấm bằng AI.", 5000); }
    }).catch(function (e) { $("#login").classList.remove("hidden"); $("#loginErr").textContent = e.message; })
      .then(function () { $("#btnLogin").disabled = false; });
  }

  /* ---------- tab ---------- */
  function showPanel(id) {
    ["pSubs", "pPrev", "pApps", "pSet"].forEach(function (p) { $("#" + p).classList.toggle("hidden", p !== id); });
    Array.prototype.forEach.call(document.querySelectorAll("#hubTabs .tab"), function (b) { b.classList.toggle("on", b.dataset.p === id); });
  }
  Array.prototype.forEach.call(document.querySelectorAll("#hubTabs .tab"), function (b) { b.onclick = function () { showPanel(b.dataset.p); }; });

  /* ---------- ứng dụng ---------- */
  $("#appSel").onchange = function () { selectApp(this.value); };
  function selectApp(id) {
    appId = id; $("#appSel").value = id;
    gs("hub_appMeta", pw, id).then(function (m) {
      meta = m; window.EXAM = m.exam; window.APP_CONFIG.PASS_MARK = m.passMark; window.APP_CONFIG.VOCAB_PASS_MARK = m.passMark; window.APP_CONFIG.DURATION_MIN = m.durationMin;
      var isV = m.type === "vocab" || m.type === "practice";
      $("#fLessonBox").classList.toggle("hidden", !isV); $("#progCard").classList.toggle("hidden", !isV);
      $("#fLesson").innerHTML = '<option value="">Tất cả</option>' + (isV ? m.exam.lessons.map(function (l) { return '<option value="' + l.id + '">' + esc(l.title.split(" – ")[0]) + '</option>'; }).join("") : "");
      $("#subsTitle").textContent = "Bài nộp – " + m.name; loadRows();
    }).catch(function (e) { U.toast(e.message); });
  }
  function renderApps() {
    $("#appList").innerHTML = apps.map(function (a) {
      return '<div class="appcard"><h3>' + esc(a.name) + '</h3><div class="muted small">Mã: ' + esc(a.id) + ' · ' + a.count + ' bài nộp</div>' +
        (a.url ? '<div style="margin-top:8px"><a href="' + esc(a.url) + '" target="_blank" rel="noopener">Mở trang sinh viên ↗</a></div>' : "") + '</div>';
    }).join("") || '<p class="muted">Chưa có ứng dụng.</p>';
  }
  /* ---------- xem thử ---------- */
  function renderPreview() {
    $("#prevList").innerHTML = apps.map(function (a, i) {
      return '<div class="lesson"><div class="num">' + (i + 1) + '</div><div class="info"><b>' + esc(a.name) + '</b><div class="muted small">' +
        (a.type === "practice" ? "Luyện từ vựng & cấu trúc – nhiều dạng bài" : a.type === "vocab" ? "Bài từ vựng – chấm theo đáp án" : "Bài dịch – chấm bằng AI theo tiêu chí") + '</div></div>' +
        '<div class="row" style="gap:6px">' + (a.url ? '<button class="btn sm" data-try="' + esc(a.id) + '">Làm thử như SV ↗</button>' : '') +
        '<button class="btn sm ghost" data-key="' + esc(a.id) + '">Xem đề &amp; đáp án</button></div></div>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#prevList [data-try]"), function (b) {
      b.onclick = function () {
        var a = apps.filter(function (x) { return x.id === b.dataset.try; })[0];
        var w = window.open("about:blank", "_blank");
        gs("hub_previewToken", pw).then(function (tok) {
          var url = a.url + (a.url.indexOf("?") >= 0 ? "&" : "?") + "gv=" + encodeURIComponent(tok);
          if (w) w.location.href = url; else window.open(url, "_blank");
        }).catch(function (e) { if (w) w.close(); U.toast(e.message); });
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll("#prevList [data-key]"), function (b) { b.onclick = function () { openKey(b.dataset.key); }; });
  }
  function openKey(id) {
    $("#keyBox").innerHTML = '<div class="spinner"></div>'; $("#mKey").classList.remove("hidden");
    gs("hub_appKey", pw, id).then(function (d) {
      var h = ['<div class="row"><h2 style="margin:0">' + esc(d.name) + '</h2><div class="spacer"></div><button class="btn sm ghost" onclick="window.print()">In</button><button class="btn sm ghost" id="kClose">Đóng ✕</button></div>'];
      if (d.type === "practice") {
        d.exam.lessons.forEach(function (l) {
          h.push('<h3 style="margin-top:18px">' + esc(l.title) + ' <span class="muted small">· ' + (l.pairs || []).length + ' cặp từ · tối đa ' + l.durationMin + ' phút</span></h3>');
          h.push('<div class="tablewrap"><table><thead><tr><th>#</th><th>Từ / cụm từ</th><th>Nghĩa / tương đương</th></tr></thead><tbody>' + (l.pairs || []).map(function (p, i) {
            return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(p.t) + '</b></td><td>' + esc(p.m) + (p.note ? '<div class="muted small">' + esc(p.note) + '</div>' : '') + '</td></tr>'; }).join("") + '</tbody></table></div>');
          if ((l.mcq || []).length) h.push('<h4>Câu chọn đáp án soạn sẵn</h4>' + l.mcq.map(function (q) { return '<div class="vq ok"><div class="vqp">' + esc(q.p) + '</div><div class="small key">✓ ' + esc(q.a) + '</div>' + (q.x ? '<div class="small muted">💡 ' + esc(q.x) + '</div>' : '') + '</div>'; }).join(""));
          if ((l.gaps || []).length) h.push('<h4>Câu điền từ</h4>' + l.gaps.map(function (q) { return '<div class="vq ok"><div class="vqp">' + esc(q.p) + '</div><div class="small key">✓ ' + esc(q.a.join(" / ")) + '</div></div>'; }).join(""));
          if ((l.typed || []).length) h.push('<h4>Câu nhớ & viết</h4>' + l.typed.map(function (q) { return '<div class="vq ok"><div class="vqp">' + esc(q.p) + '</div><div class="small key">✓ ' + esc(q.a.join(" / ")) + '</div></div>'; }).join(""));
        });
      } else if (d.type === "vocab") {
        d.exam.lessons.forEach(function (l) {
          h.push('<h3 style="margin-top:18px">' + esc(l.title) + ' <span class="muted small">· ' + l.items.length + ' câu · ' + l.durationMin + ' phút</span></h3>');
          l.items.forEach(function (it, i) {
            var k = d.key[it.id] || {};
            h.push('<div class="vq ok"><div class="vqh"><span class="vqn">Câu ' + (i + 1) + (it.type === "text" ? " · tự điền" : "") + '</span></div><div class="vqp">' + esc(it.prompt) + '</div>' +
              (it.options ? '<div class="small">' + it.options.map(function (o) { return (k.answers || []).indexOf(o) >= 0 ? '<b style="color:var(--ok)">✓ ' + esc(o) + '</b>' : '<span class="muted">○ ' + esc(o) + '</span>'; }).join("<br>") + '</div>' :
                '<div class="small key">Đáp án chấp nhận: <b>' + esc((k.answers || []).join(" / ")) + '</b>' + (it.hint ? ' <span class="muted">(gợi ý cho SV: ' + esc(it.hint) + ')</span>' : '') + '</div>') +
              (k.explain ? '<div class="small muted" style="margin-top:4px">💡 ' + esc(k.explain) + '</div>' : '') + '</div>');
          });
        });
      } else {
        d.exam.texts.forEach(function (t) {
          h.push('<h3 style="margin-top:18px">' + esc(t.title) + ' <span class="muted small">· ' + t.segments.length + ' đoạn</span></h3>');
          t.segments.forEach(function (sg, i) {
            h.push('<div class="cmp" style="grid-template-columns:1fr 1fr"><div class="src"><span class="lab">Đoạn ' + (i + 1) + ' – Văn bản gốc</span>' + (sg.heading ? '<b>' + esc(sg.heading) + '</b>\n' : '') + esc(sg.text) + '</div>' +
              '<div class="key"><span class="lab">Đáp án / bản dịch mẫu</span>' + esc(d.key[sg.id] || "") + '</div></div>');
          });
        });
      }
      $("#keyBox").innerHTML = h.join("");
      $("#kClose").onclick = function () { $("#mKey").classList.add("hidden"); };
    }).catch(function (e) { $("#keyBox").innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
  }
  $("#mKey").addEventListener("click", function (e) { if (e.target.id === "mKey") $("#mKey").classList.add("hidden"); });

  $("#appFile").onchange = function () {
    var f = this.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      gs("hub_saveApp", pw, rd.result).then(function () { U.toast("Đã thêm / cập nhật ứng dụng"); login(false); }).catch(function (e) { U.toast(e.message, 5000); });
    };
    rd.readAsText(f); this.value = "";
  };

  /* ---------- cài đặt ---------- */
  function fillSettings(s) {
    $("#sProv").value = s.provider; $("#sClaudeM").value = s.claudeModel; $("#sOpenaiM").value = s.openaiModel; $("#sGeminiM").value = s.geminiModel;
    $("#mClaude").textContent = s.claudeKey ? "(đã lưu " + s.claudeKey + ")" : "(chưa có)";
    $("#mOpenai").textContent = s.openaiKey ? "(đã lưu " + s.openaiKey + ")" : "(chưa có)";
    $("#mGemini").textContent = s.geminiKey ? "(đã lưu " + s.geminiKey + ")" : "(chưa có)";
    $("#sheetLink").href = s.sheetUrl; $("#hubUrl").textContent = s.webAppUrl || "";
    ["#sClaude", "#sOpenai", "#sGemini"].forEach(function (k) { $(k).value = ""; });
  }
  $("#btnSaveSet").onclick = function () {
    $("#setMsg").textContent = "Đang lưu…";
    gs("hub_saveSettings", pw, { provider: $("#sProv").value, claudeKey: $("#sClaude").value, openaiKey: $("#sOpenai").value, geminiKey: $("#sGemini").value,
      claudeModel: $("#sClaudeM").value, openaiModel: $("#sOpenaiM").value, geminiModel: $("#sGeminiM").value })
      .then(function (s) { fillSettings(s); $("#setMsg").innerHTML = '<span class="okline">✓ Đã lưu</span>'; })
      .catch(function (e) { $("#setMsg").innerHTML = '<span class="err">' + esc(e.message) + '</span>'; });
  };
  $("#btnTestAI").onclick = function () {
    $("#setMsg").textContent = "Đang gọi AI…";
    gs("hub_testAI", pw).then(function (r) { $("#setMsg").innerHTML = '<span class="okline">✓ ' + esc(r.provider) + ' phản hồi sau ' + (r.ms / 1000).toFixed(1) + ' giây – sẵn sàng chấm bài.</span>'; })
      .catch(function (e) { $("#setMsg").innerHTML = '<span class="err">' + esc(e.message) + '</span>'; });
  };
  $("#btnPw").onclick = function () {
    var n = $("#sNewPw").value;
    gs("hub_saveSettings", pw, { newPassword: n }).then(function () { pw = n; try { sessionStorage.setItem(PWK, pw); } catch (e) {} $("#sNewPw").value = ""; U.toast("Đã đổi mật khẩu"); })
      .catch(function (e) { U.toast(e.message); });
  };

  /* ---------- danh sách bài ---------- */
  $("#btnReload").onclick = loadRows;
  $("#btnGradePending").onclick = function () {
    var ids = rows.filter(function (r) { return r.pending; }).map(function (r) { return r.id; });
    if (!ids.length) { U.toast("Không có bài nào đang chờ AI chấm."); return; }
    var b = $("#btnGradePending"), done = 0, fail = 0; b.disabled = true;
    (function next() {
      if (!ids.length) { b.disabled = false; b.textContent = "🤖 Chấm AI các bài đang chờ"; U.toast("Đã chấm " + done + " bài" + (fail ? ", " + fail + " bài AI vẫn chưa chấm được" : "") + "."); loadRows(); return; }
      b.textContent = "Đang chấm… còn " + ids.length + " bài";
      gs("hub_gradePending", pw, appId, ids.shift()).then(function (r) { if (r.grading && r.grading.aiPending) fail++; else done++; next(); }).catch(function () { fail++; next(); });
    })();
  };
  function loadRows() {
    $("#tbl tbody").innerHTML = '<tr><td colspan="12"><div class="spinner"></div></td></tr>';
    gs("hub_list", pw, appId).then(function (list) { rows = list.map(flat); fillClasses(); render(); }).catch(function (e) { U.toast(e.message); });
  }
  function flat(r) {
    return { id: r.id, raw: r, stt: r.student.stt, name: r.student.name, studentId: r.student.studentId, dob: r.student.dob, classCourse: r.student.classCourse,
      lesson: r.lesson || "", attemptNo: r.attemptNo, submittedAt: r.submittedAt, durationMin: r.durationMin, leaves: r.leaves, finalScore: Number(r.finalScore), passed: !!r.passed,
      pending: !!(r.grading && r.grading.aiPending), auto: r.autoSubmitted, autoReason: r.autoReason, late: r.late, voided: !!(r.grading && r.grading.method === "void"),
      blocked: (r.events || []).filter(function (e) { return /^blocked_/.test(e.type); }).length };
  }
  function fillClasses() {
    var cur = $("#fClass").value, set = {};
    rows.forEach(function (r) { set[r.classCourse] = 1; });
    $("#fClass").innerHTML = '<option value="">Tất cả</option>' + Object.keys(set).sort().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join("");
    $("#fClass").value = cur;
  }
  function filtered() {
    var q = $("#q").value.trim().toLowerCase(), cls = $("#fClass").value, st = $("#fStatus").value, view = $("#fView").value, les = $("#fLesson").value;
    var out = rows.filter(function (r) {
      if (q && (r.name + " " + r.studentId).toLowerCase().indexOf(q) < 0) return false;
      if (les && r.lesson !== les) return false;
      return !cls || r.classCourse === cls;
    });
    if (view !== "all") {
      var by = {};
      out.forEach(function (r) { var kk = r.studentId + "|" + r.lesson, b = by[kk]; if (!b || (view === "latest" ? r.attemptNo > b.attemptNo : r.finalScore > b.finalScore)) by[kk] = r; });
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
    var list = filtered(), stu = {};
    rows.forEach(function (r) { var s = stu[r.studentId] || (stu[r.studentId] = { pass: false }); s.pass = s.pass || r.passed; });
    var ids = Object.keys(stu), nPass = ids.filter(function (k) { return stu[k].pass; }).length;
    var avg = rows.length ? rows.reduce(function (s, r) { return s + r.finalScore; }, 0) / rows.length : 0;
    $("#stats").innerHTML = [["Lượt nộp bài", rows.length], ["Số sinh viên", ids.length], ["SV đã đạt", nPass], ["SV chưa đạt (phải làm lại)", ids.length - nPass], ["Điểm TB các lượt", avg.toFixed(1)]]
      .map(function (s) { return '<div class="stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>'; }).join("");
    $("#countLine").textContent = list.length + " dòng";
    renderProgress();
    var tb = $("#tbl tbody");
    if (!list.length) { tb.innerHTML = '<tr><td colspan="12" class="muted" style="text-align:center;padding:24px">Chưa có bài nộp phù hợp.</td></tr>'; return; }
    tb.innerHTML = list.map(function (r) {
      var flags = [];
      if (r.voided) flags.push('<span class="pill bad" title="' + esc(r.autoReason) + '">⛔ Huỷ – rời trang</span>');
      else if (r.auto) flags.push('<span class="pill bad" title="' + esc(r.autoReason) + '">Tự nộp</span>');
      if (r.late) flags.push('<span class="pill bad">Quá giờ</span>');
      if (r.pending) flags.push('<span class="pill warn" title="Điểm tạm tính – chưa được AI chấm">⏳ Chờ AI</span>');
      if (r.blocked) flags.push('<span class="pill warn" title="Thử sao chép/dán">C/V ×' + r.blocked + '</span>');
      return '<tr class="click" data-id="' + esc(r.id) + '"><td>' + esc(r.stt) + '</td><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.studentId) + '</td><td>' + esc(U.fmtDob(r.dob)) +
        '</td><td>' + esc(r.classCourse) + '</td><td>' + esc(r.lesson || "—") + '</td><td class="num">' + r.attemptNo + '</td><td>' + esc(U.fmtDate(r.submittedAt)) + '</td><td class="num">' + r.durationMin +
        '</td><td class="num">' + (r.leaves ? '<span class="pill ' + (r.leaves >= 3 ? "bad" : "warn") + '">' + r.leaves + '</span>' : "0") + '</td><td class="num"><b>' + r.finalScore.toFixed(1) +
        '</b></td><td>' + (r.passed ? '<span class="pill ok">Đạt</span>' : '<span class="pill bad">Chưa đạt</span>') + ' ' + flags.join(" ") + '</td></tr>';
    }).join("");
    Array.prototype.forEach.call(tb.querySelectorAll("tr.click"), function (tr) { tr.onclick = function () { openDetail(tr.dataset.id); }; });
  }
  function renderProgress() {
    if (!meta || (meta.type !== "vocab" && meta.type !== "practice")) return;
    var L = meta.exam.lessons, cls = $("#fClass").value, q = $("#q").value.trim().toLowerCase(), stu = {};
    rows.forEach(function (r) {
      if (cls && r.classCourse !== cls) return;
      if (q && (r.name + " " + r.studentId).toLowerCase().indexOf(q) < 0) return;
      var s = stu[r.studentId] || (stu[r.studentId] = { name: r.name, cls: r.classCourse, stt: r.stt, L: {} });
      var c = s.L[r.lesson] || (s.L[r.lesson] = { best: 0, n: 0, pass: false });
      c.best = Math.max(c.best, r.finalScore); c.n++; c.pass = c.pass || r.passed;
    });
    var ids = Object.keys(stu).sort(function (a, b) { return (stu[a].stt > stu[b].stt) ? 1 : -1; });
    var h = ['<thead><tr><th>Sinh viên</th>' + L.map(function (l) { return '<th>' + l.id.replace("L", "Bài ") + '</th>'; }).join("") + '<th>Hoàn thành</th></tr></thead><tbody>'];
    ids.forEach(function (id) {
      var s = stu[id], done = 0, open = true;
      h.push('<tr><td><b>' + esc(s.name) + '</b><div class="muted small">' + esc(id) + ' · STT ' + esc(s.stt) + '</div></td>');
      L.forEach(function (l) {
        var c = s.L[l.id];
        if (c && c.pass) done++;
        h.push('<td>' + (c ? '<span class="pill ' + (c.pass ? "ok" : "bad") + '">' + (c.pass ? "✓ " : "") + Math.round(c.best * 10) + '%</span><div class="muted small">' + c.n + ' lần</div>' : (open ? '<span class="muted">–</span>' : '🔒')) + '</td>');
        open = !!(c && c.pass);
      });
      h.push('<td><b>' + done + '/' + L.length + '</b></td></tr>');
    });
    if (!ids.length) h.push('<tr><td colspan="' + (L.length + 2) + '" class="muted">Chưa có dữ liệu.</td></tr>');
    $("#progTbl").innerHTML = h.join("") + '</tbody>';
  }
  ["#q", "#fClass", "#fStatus", "#fView", "#fLesson"].forEach(function (s) { $(s).addEventListener("input", render); });
  Array.prototype.forEach.call(document.querySelectorAll("th.sort"), function (th) {
    th.onclick = function () { var k = th.dataset.k; if (sortK === k) sortDir *= -1; else { sortK = k; sortDir = 1; } render(); };
  });

  /* ---------- chi tiết ---------- */
  function kv(k, v) { return "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>"; }
  function closeDetail() { $("#mDetail").classList.add("hidden"); }
  $("#mDetail").addEventListener("click", function (e) { if (e.target.id === "mDetail") closeDetail(); });
  function openDetail(id) {
    $("#detailBox").innerHTML = '<div class="spinner"></div>'; $("#mDetail").classList.remove("hidden");
    gs("hub_detail", pw, appId, id).then(function (r) {
      var s = r.student, h = [];
      h.push('<div class="row"><h2 style="margin:0">' + esc(s.name) + '</h2><div class="spacer"></div><button class="btn sm ghost" id="dClose">Đóng ✕</button></div>');
      h.push('<div class="grid2" style="margin-top:12px"><dl class="kv">' + kv("Ngày sinh", U.fmtDob(s.dob)) + kv("Mã SV", s.studentId) + kv("Lớp + Khoá", s.classCourse) + kv("STT", s.stt) + kv("Lần làm", r.attemptNo) +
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
        gs("hub_update", pw, appId, id, v === "" ? "" : Math.round(+v * 10) / 10, $("#tComment").value.trim())
          .then(function () { U.toast("Đã lưu"); closeDetail(); loadRows(); }).catch(function (e) { U.toast(e.message); });
      };
      $("#tDel").onclick = function () {
        if (!confirm("Xoá vĩnh viễn bài nộp lần " + r.attemptNo + " của " + s.name + "? Không thể hoàn tác.")) return;
        gs("hub_delete", pw, appId, id).then(function () { U.toast("Đã xoá"); closeDetail(); loadRows(); }).catch(function (e) { U.toast(e.message); });
      };
    }).catch(function (e) { $("#detailBox").innerHTML = '<p class="err">' + esc(e.message) + '</p><button class="btn ghost" id="dClose">Đóng</button>'; $("#dClose").onclick = closeDetail; });
  }

  /* ---------- tiêu chí ---------- */
  $("#btnRubric").onclick = function () {
    var B = Grader.BANDS, h = ['<div class="row"><h2 style="margin:0">Tiêu chí chấm bài dịch (Mẫu 8-TNN)</h2><div class="spacer"></div><button class="btn sm ghost" id="rClose">Đóng ✕</button></div>',
      '<p class="muted small">CLOs: ' + Grader.CLOS + '. Mỗi tiêu chí 1–10; điểm bài = trung bình 5 tiêu chí; điểm tổng = trung bình các bài. Đạt khi ≥ ' + window.APP_CONFIG.PASS_MARK.toFixed(1) + '.</p>',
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
    var head = ["STT", "Họ và tên", "Ngày sinh", "Mã SV", "Lớp + Khoá", "Bài", "Lần làm", "Bắt đầu", "Nộp lúc", "Số phút", "Rời trang", "Tự nộp", "Lý do tự nộp", "Quá giờ"];
    var nT = 0; list.forEach(function (f) { nT = Math.max(nT, (f.raw.grading.texts || []).length); });
    for (var i = 1; i <= nT; i++) head = head.concat(["T" + i + " Accuracy", "T" + i + " Choice", "T" + i + " Register", "T" + i + " Grammar", "T" + i + " Shifts", "Điểm Text " + i]);
    head = head.concat(["Điểm máy", "Điểm GV", "Điểm cuối", "Kết quả", "Cách chấm", "Nhận xét GV"]);
    var lines = [head];
    list.forEach(function (f) {
      var r = f.raw, g = r.grading, row = [r.student.stt, r.student.name, U.fmtDob(r.student.dob), r.student.studentId, r.student.classCourse, r.lesson || "", r.attemptNo, U.fmtDate(r.startedAt), U.fmtDate(r.submittedAt),
        r.durationMin, r.leaves, r.autoSubmitted ? "Có" : "", r.autoReason || "", r.late ? "Có" : ""];
      for (var i = 0; i < nT; i++) { var t = (g.texts || [])[i]; row = row.concat(t ? ["accuracy", "choice", "register", "grammar", "shifts"].map(function (k) { return U.critVal(t.criteria[k]); }).concat([t.total]) : ["", "", "", "", "", ""]); }
      lines.push(row.concat([(g.type === "vocab" || g.type === "practice") ? g.percent + "% (" + g.correct + "/" + g.n + ")" : g.total, r.teacherScore, r.finalScore, r.passed ? "Đạt" : "Chưa đạt", U.methodText(g.method), r.teacherComment || ""]));
    });
    var csv = "﻿" + lines.map(function (l) { return l.map(function (v) { v = String(v == null ? "" : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "ket-qua-" + appId + "-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  };

  if (pw) login(false);
})();
