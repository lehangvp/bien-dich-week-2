/* =========================================================
   6 BÀI TỪ VỰNG – làm bài, giám sát rời trang, mở khoá theo tiến độ
   ========================================================= */
(function () {
  "use strict";
  var C = window.APP_CONFIG, E = window.EXAM, $ = U.$, esc = U.esc;
  C.VOCAB_PASS_MARK = E.passMark || 8.0;
  var MAX_LEAVES = E.maxLeaves || 3;
  var SK = "tpv_state_" + E.id, STUK = "tp_student_v1";
  var S = null, stu = null, prog = null, tick = null, warned = {}, submitting = false, blurTimer = null, awayFrom = null, awayKind = "";


  /* Lớp: Ngôn ngữ Anh 1 (A) … 15 (O); Khoá do SV tự điền */
  (function () {
    var sc = document.getElementById("fClass");
    for (var i = 1; i <= 15; i++) { var o = document.createElement("option"); o.value = o.textContent = "Ngôn ngữ Anh " + i + " (Ngôn ngữ Anh " + String.fromCharCode(64 + i) + ")"; sc.appendChild(o); }
  })();
  function classCourseOf() { var c = document.getElementById("fClass").value, k = document.getElementById("fKhoa").value.trim().toUpperCase(); return c && k ? c + " – " + k : ""; }
  function fillClass(cc) { var m = String(cc || "").split(" – "); document.getElementById("fClass").value = m[0] || ""; document.getElementById("fKhoa").value = m.slice(1).join(" – "); }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function persist() { if (S) store(SK, S); }
  function api(action, data) {
    if (!C.API_URL) return Promise.reject(new Error("Chưa nối GV Hub (API_URL trống)"));
    return fetch(C.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action: action, appId: E.id, preview: C.PREVIEW || undefined }, data || {})) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || "Lỗi máy chủ"); return j.data; });
  }
  function show(id) {
    ["scr-info", "scr-list", "scr-exam", "scr-grading", "scr-result"].forEach(function (s) { $("#" + s).classList.toggle("hidden", s !== id); });
    $("#masthead").classList.toggle("hidden", id === "scr-exam");
    window.scrollTo(0, 0);
  }
  function lesson(id) { return E.lessons.filter(function (l) { return l.id === id; })[0]; }
  function logEv(type, detail) { if (!S) return; S.events.push({ t: new Date().toISOString(), type: type, detail: detail || "" }); persist(); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- thông tin SV ---------- */
  var sel = $("#fStt");
  for (var i = 1; i <= 300; i++) { var o = document.createElement("option"); o.value = o.textContent = (i < 10 ? "0" : "") + i; sel.appendChild(o); }
  $("#pp1").textContent = Math.round(C.VOCAB_PASS_MARK * 10) + "%";
  $("#rulesList").innerHTML = [
    "Có <b>" + E.lessons.length + " bài</b>, mỗi bài " + E.lessons[0].items.length + " câu, thời gian " + (function (d) { var lo = Math.min.apply(null, d), hi = Math.max.apply(null, d); return lo === hi ? lo : lo + "–" + hi; })(E.lessons.map(function (l) { return l.durationMin; })) + " phút. Hết giờ bài tự động nộp; được nộp sớm. Không có phần nghe.",
    "Phải đạt tối thiểu <b>" + Math.round(C.VOCAB_PASS_MARK * 10) + "%</b> (" + Math.ceil(E.lessons[0].items.length * C.VOCAB_PASS_MARK / 10) + "/" + E.lessons[0].items.length + " câu) mới mở được bài tiếp theo. Chưa đạt thì làm lại, không giới hạn số lần.",
    "<b>Không rời khỏi trang</b> (chuyển tab, mở ứng dụng khác, tải lại trang). Mỗi lần đều bị ghi lại và cảnh báo; đến lần thứ <b>" + MAX_LEAVES + "</b> bài tự động nộp.",
    "Không sao chép, dán, tra từ điển hay dùng công cụ dịch.",
    "Thứ tự đáp án trắc nghiệm được xáo trộn mỗi lần làm. Đáp án đúng chỉ hiện khi bạn đã đạt bài đó."
  ].map(function (x) { return "<li>" + x + "</li>"; }).join("");
  var st0 = load(STUK);
  if (st0) { $("#fName").value = st0.name || ""; $("#fDob").value = st0.dob || ""; $("#fId").value = st0.studentId || ""; fillClass(st0.classCourse); $("#fStt").value = st0.stt || ""; }

  $("#infoForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var s = { name: $("#fName").value.trim().replace(/\s+/g, " "), dob: $("#fDob").value, studentId: $("#fId").value.trim().toUpperCase(),
      classCourse: classCourseOf(), stt: $("#fStt").value };
    var miss = [];
    if (s.name.split(" ").length < 2) miss.push("họ và tên đầy đủ");
    if (!s.dob) miss.push("ngày sinh"); if (s.studentId.length < 4) miss.push("mã sinh viên");
    if (!$("#fClass").value) miss.push("lớp"); if (!$("#fKhoa").value.trim()) miss.push("khoá"); if (!s.stt) miss.push("số thứ tự");
    if (!$("#fAgree").checked) miss.push("xác nhận quy chế");
    if (miss.length) { $("#infoErr").textContent = "Vui lòng điền/chọn: " + miss.join(", ") + "."; return; }
    $("#infoErr").textContent = ""; stu = s; store(STUK, s); openList();
  });
  $("#btnChange").onclick = function () { show("scr-info"); };

  /* ---------- danh sách bài ---------- */
  function openList() {
    show("scr-list");
    $("#whoLine").textContent = stu.name + " · " + stu.studentId + " · STT " + stu.stt;
    $("#lessons").innerHTML = '<div class="spinner"></div>'; $("#listErr").textContent = "";
    api("progress", { studentId: stu.studentId, dob: stu.dob }).then(function (p) { prog = p; renderList(); })
      .catch(function (e) { $("#listErr").textContent = "Không tải được tiến độ: " + e.message; $("#lessons").innerHTML = ""; });
  }
  function renderList() {
    $("#lessons").innerHTML = E.lessons.map(function (l, i) {
      var p = prog.lessons.filter(function (x) { return x.id === l.id; })[0] || {};
      var cls = p.passed ? "done" : p.unlocked ? "" : "lock";
      var status = p.passed ? '<span class="pill ok">✓ Đạt – cao nhất ' + Math.round(p.best * 10) + '%</span>'
        : p.attempts ? '<span class="pill bad">Chưa đạt – cao nhất ' + Math.round(p.best * 10) + '% · ' + p.attempts + ' lần</span>'
        : p.unlocked ? '<span class="pill">Chưa làm</span>' : '<span class="pill">🔒 Đạt bài ' + i + ' để mở</span>';
      var btn = p.unlocked ? '<button class="btn sm' + (p.passed ? " ghost" : "") + '" data-l="' + l.id + '">' + (p.passed ? "Làm lại" : p.attempts ? "Làm lại" : "Bắt đầu") + '</button>' : "";
      return '<div class="lesson ' + cls + '"><div class="num">' + (p.passed ? "✓" : i + 1) + '</div><div class="info"><b>' + esc(l.title) + '</b>' +
        '<div class="muted small">' + esc(l.desc) + '</div><div class="small" style="margin-top:4px">' + l.items.length + ' câu · ' + l.durationMin + ' phút · ' + status + '</div></div>' + btn + '</div>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#lessons button[data-l]"), function (b) {
      b.onclick = function () { if (confirm("Bắt đầu " + lesson(b.dataset.l).title + "? Đồng hồ " + lesson(b.dataset.l).durationMin + " phút sẽ chạy ngay.")) startLesson(b.dataset.l, b); };
    });
  }

  function startLesson(lid, btn) {
    if (btn) { btn.disabled = true; btn.textContent = "Đang mở…"; }
    var L = lesson(lid);
    api("start", { student: stu, lesson: lid }).then(function (r) {
      var order = {};
      L.items.forEach(function (it) { if (it.options) order[it.id] = shuffle(it.options); });
      S = { phase: "exam", lesson: lid, student: stu, sessionId: r.sessionId, startedAt: r.startedAt, attemptNo: r.attemptNo,
        deadline: Date.now() + L.durationMin * 60000, answers: {}, order: order, leaves: 0, events: [] };
      warned = {}; logEv("start", L.title + " – lần " + r.attemptNo); persist(); enterExam();
    }).catch(function (e) { alert(e.message); if (btn) { btn.disabled = false; btn.textContent = "Bắt đầu"; } });
  }

  /* ---------- làm bài ---------- */
  function enterExam() {
    var L = lesson(S.lesson);
    show("scr-exam");
    $("#exName").textContent = S.student.name;
    $("#exMeta").textContent = S.student.studentId + " · " + L.id.replace("L", "Bài ") + " · Lần " + S.attemptNo;
    $("#exTitle").textContent = L.title; $("#exDesc").textContent = L.desc;
    $("#questions").innerHTML = L.items.map(function (it, i) {
      var h = '<div class="qcard" id="q-' + it.id + '"><span class="vqn">Câu ' + (i + 1) + '/' + L.items.length + '</span><div class="qp">' + esc(it.prompt) + '</div>';
      if (it.type === "mcq") {
        h += S.order[it.id].map(function (op) {
          var on = S.answers[it.id] === op;
          return '<label class="opt' + (on ? " sel" : "") + '"><input type="radio" name="' + it.id + '" value="' + esc(op) + '"' + (on ? " checked" : "") + '><span>' + esc(op) + '</span></label>';
        }).join("");
      } else {
        h += '<input type="text" data-id="' + it.id + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Nhập câu trả lời…" value="' + esc(S.answers[it.id] || "") + '">' +
          (it.hint ? '<div class="qhint">Gợi ý: ' + esc(it.hint) + '</div>' : "");
      }
      return h + '</div>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll('#questions input[type=radio]'), function (r) {
      r.addEventListener("change", function () {
        S.answers[r.name] = r.value; persist(); updProgress();
        Array.prototype.forEach.call(document.querySelectorAll('input[name="' + r.name + '"]'), function (x) { x.parentNode.classList.toggle("sel", x.checked); });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#questions input[type=text]'), function (t) {
      t.addEventListener("input", function () { S.answers[t.dataset.id] = t.value; persist(); updProgress(); });
    });
    updProgress(); updLeaves();
    clearInterval(tick); tick = setInterval(updTimer, 1000); updTimer();
  }
  function answered() { return lesson(S.lesson).items.filter(function (it) { return String(S.answers[it.id] || "").trim(); }).length; }
  function updProgress() { $("#progBar").style.width = (answered() / lesson(S.lesson).items.length * 100) + "%"; }
  function updLeaves() {
    var p = $("#leavePill"); p.textContent = (window.innerWidth < 520 ? "⚠ " : "Rời trang: ") + S.leaves + "/" + MAX_LEAVES;
    p.className = "pill" + (S.leaves >= MAX_LEAVES - 1 ? " bad" : S.leaves ? " warn" : "");
  }
  function updTimer() {
    if (!S || S.phase !== "exam") return;
    var left = Math.max(0, S.deadline - Date.now()), sec = Math.floor(left / 1000), mm = Math.floor(sec / 60), ss = sec % 60;
    var el = $("#timer"); el.textContent = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
    el.className = "timer" + (sec <= 60 ? " crit" : sec <= 180 ? " low" : "");
    [3, 1].forEach(function (m) { if (sec <= m * 60 && sec > m * 60 - 3 && !warned[m]) { warned[m] = 1; U.toast("⏰ Còn " + m + " phút.", 4000); } });
    if (left <= 0) autoSubmit("Hết giờ làm bài");
  }

  /* ---------- giám sát rời trang ---------- */
  function away(kind) { if (!S || S.phase !== "exam" || awayFrom) return; awayFrom = Date.now(); awayKind = kind; logEv("leave_start", kind); }
  function back() { if (!S || S.phase !== "exam" || !awayFrom) return; var secs = Math.round((Date.now() - awayFrom) / 1000); awayFrom = null; registerLeave(awayKind + " (" + secs + " giây)"); }
  function registerLeave(desc) {
    S.leaves++; logEv("leave", desc); updLeaves();
    if (S.leaves >= MAX_LEAVES) { autoSubmit("Rời trang " + S.leaves + " lần (vượt quy định)"); return; }
    $("#warnText").innerHTML = "Hệ thống ghi nhận bạn đã rời khỏi trang: <b>" + esc(desc) + "</b>.<br>Lần thứ <b>" + S.leaves + "/" + MAX_LEAVES +
      "</b>. Đến lần thứ " + MAX_LEAVES + " bài sẽ <b>tự động nộp</b>. Giảng viên thấy được mọi lần rời trang.";
    $("#mWarn").classList.remove("hidden");
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { clearTimeout(blurTimer); away("Chuyển tab / ứng dụng khác"); } else back(); });
  window.addEventListener("blur", function () { clearTimeout(blurTimer); blurTimer = setTimeout(function () { if (document.visibilityState === "visible" && !document.hasFocus()) away("Rời khỏi cửa sổ làm bài"); }, 700); });
  window.addEventListener("focus", function () { clearTimeout(blurTimer); if (document.visibilityState === "visible") back(); });
  window.addEventListener("beforeunload", function (e) { if (S && S.phase === "exam") { persist(); e.preventDefault(); e.returnValue = "Bạn đang làm bài."; return e.returnValue; } });
  ["copy", "cut", "paste", "contextmenu", "drop", "dragstart"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!S || S.phase !== "exam") return;
      e.preventDefault();
      var names = { copy: "sao chép", cut: "cắt", paste: "dán", contextmenu: "chuột phải", drop: "kéo thả", dragstart: "kéo thả" };
      if (ev !== "dragstart") { logEv("blocked_" + ev, "Thử " + names[ev]); U.toast("Không được " + names[ev] + " trong khi làm bài. Hành vi đã được ghi lại."); }
    }, true);
  });

  /* ---------- nộp ---------- */
  function openReview() {
    var L = lesson(S.lesson), n = answered(), left = Math.max(0, Math.round((S.deadline - Date.now()) / 60000));
    $("#reviewSummary").innerHTML = "Đã trả lời <b>" + n + "/" + L.items.length + "</b> câu · Còn khoảng <b>" + left + " phút</b>." + (n < L.items.length ? ' <span style="color:var(--bad)">Câu bỏ trống tính là sai.</span>' : "");
    $("#reviewList").innerHTML = "";
    L.items.forEach(function (it, i) {
      var v = String(S.answers[it.id] || "").trim(), li = document.createElement("li");
      li.innerHTML = "<span>Câu " + (i + 1) + "</span>" + (v ? '<span class="pill ok">Đã trả lời</span>' : '<span class="pill bad">Bỏ trống</span>');
      li.onclick = function () { $("#mReview").classList.add("hidden"); $("#q-" + it.id).scrollIntoView({ behavior: "smooth" }); };
      $("#reviewList").appendChild(li);
    });
    $("#mReview").classList.remove("hidden");
  }
  $("#btnReview").onclick = openReview; $("#btnReview2").onclick = openReview;
  $("#btnBack").onclick = function () { $("#mReview").classList.add("hidden"); };
  $("#btnSubmit").onclick = function () { $("#mReview").classList.add("hidden"); submit(false, ""); };
  $("#btnWarnOk").onclick = function () { $("#mWarn").classList.add("hidden"); };
  function autoSubmit(reason) { if (submitting) return; $("#mWarn").classList.add("hidden"); $("#mReview").classList.add("hidden"); U.toast("Bài được tự động nộp: " + reason, 6000); submit(true, reason); }
  function submit(auto, reason) {
    if (submitting || !S) return;
    submitting = true; clearInterval(tick);
    logEv(auto ? "auto_submit" : "submit", reason || "Nộp bài");
    S.phase = "submitting";
    S.payload = { sessionId: S.sessionId, startedAt: S.startedAt, student: S.student, lesson: S.lesson, answers: S.answers, leaves: S.leaves, events: S.events,
      autoSubmitted: auto, autoReason: reason };
    persist(); send();
  }
  function send() {
    show("scr-grading"); $("#gradeErr").textContent = ""; $("#btnRetrySubmit").classList.add("hidden");
    api("submit", S.payload).then(function (res) {
      stu = S.student; S = null; localStorage.removeItem(SK); submitting = false; showResult(res);
    }).catch(function (e) {
      $("#gradeErr").textContent = "Chưa nộp được: " + e.message + ". Bài vẫn lưu trên máy – kiểm tra mạng rồi bấm thử lại.";
      $("#btnRetrySubmit").classList.remove("hidden");
    });
  }
  $("#btnRetrySubmit").onclick = send;

  /* ---------- kết quả ---------- */
  function showResult(r) {
    show("scr-result");
    var idx = E.lessons.map(function (l) { return l.id; }).indexOf(r.lesson), next = E.lessons[idx + 1];
    var act = '<div class="row no-print" style="margin-top:14px">';
    if (r.passed && next) act += '<button class="btn ok" id="btnNext">Làm ' + esc(next.title.split(" – ")[0]) + ' →</button>';
    if (r.passed && !next) act += '<div class="rules" style="background:var(--ok-bg);color:var(--ok)"><b>🎉 Chúc mừng! Bạn đã hoàn thành cả " + E.lessons.length + " bài.</b></div>';
    if (!r.passed) act += '<button class="btn danger" id="btnRedo">Làm lại ' + esc(lesson(r.lesson).title.split(" – ")[0]) + '</button>';
    act += '<button class="btn ghost" id="btnList">Danh sách bài</button></div>';
    if (!r.passed) act = '<div class="rules" style="margin-top:14px;background:var(--bad-bg);color:var(--bad)">Chưa đạt ' + Math.round(C.VOCAB_PASS_MARK * 10) + '%. Xem lại các câu sai bên dưới rồi làm lại để mở bài tiếp theo.</div>' + act;
    $("#resultBox").innerHTML = U.renderVocabResult(r, { actions: act });
    var b;
    if ((b = $("#btnNext"))) b.onclick = function () { startLesson(next.id, b); };
    if ((b = $("#btnRedo"))) b.onclick = function () { startLesson(r.lesson, b); };
    $("#btnList").onclick = openList;
  }

  /* ---------- khởi động ---------- */
  var saved = load(SK);
  if (saved && saved.phase === "exam") {
    S = saved; stu = S.student;
    if (Date.now() >= S.deadline) { enterExam(); autoSubmit("Hết giờ làm bài"); }
    else { enterExam(); registerLeave("Tải lại / mở lại trang làm bài"); }
  } else if (saved && saved.phase === "submitting") { S = saved; stu = S.student; submitting = true; send(); }
  else show("scr-info");
})();
