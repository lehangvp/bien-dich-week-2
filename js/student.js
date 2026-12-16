/* =========================================================
   TRANG SINH VIÊN – làm bài, giám sát, nộp, xem kết quả
   ========================================================= */
(function () {
  "use strict";
  var C = window.APP_CONFIG, E = window.EXAM, $ = U.$, esc = U.esc;
  if (E.durationMin) C.DURATION_MIN = E.durationMin;   /* thời gian riêng của từng môn: nâng cao 150', cơ bản 120' */
  var SK = E.id === "W2-GEOGRAPHY" ? "tp_state_v1" : "tp_state_v1_" + E.id, STUK = "tp_student_v1", LASTK = "tp_last_result_v1_" + E.id;
  var S = null;               // trạng thái bài đang làm
  var tick = null, warned = {}, submitting = false, blurTimer = null, awayFrom = null, awayKind = "";

  /* ---------- lưu trữ ---------- */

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

  function show(id) {
    ["scr-info", "scr-exam", "scr-grading", "scr-result"].forEach(function (s) { $("#" + s).classList.toggle("hidden", s !== id); });
    $("#masthead").classList.toggle("hidden", id === "scr-exam");
    window.scrollTo(0, 0);
  }
  function allSegs() { var a = []; E.texts.forEach(function (t) { t.segments.forEach(function (s) { a.push({ t: t, s: s }); }); }); return a; }
  function logEv(type, detail) { if (!S) return; S.events.push({ t: new Date().toISOString(), type: type, detail: detail || "" }); persist(); }

  /* ---------- màn hình thông tin ---------- */
  function initInfo() {
    if (API.DEMO) $("#demoBanner").classList.remove("hidden");
    $("#courseLine").textContent = C.COURSE + " · " + C.LECTURER;
    $("#examTitle").textContent = E.title;
    $("#examSub").textContent = E.subtitle + " · " + E.texts.length + " bài dịch · " + E.texts.reduce(function (n, t) { return n + t.segments.length; }, 0) + " đoạn · " + C.DURATION_MIN + " phút";
    var sel = $("#fStt");
    for (var i = 1; i <= 300; i++) { var o = document.createElement("option"); o.value = o.textContent = (i < 10 ? "0" : "") + i; sel.appendChild(o); }
    $("#rulesList").innerHTML = [
      "Thời gian làm bài: <b>" + C.DURATION_MIN + " phút</b>, tính từ lúc bấm “Bắt đầu”. Hết giờ bài tự động nộp.",
      "Được phép <b>nộp bài sớm</b>; trước khi nộp có màn hình xem lại toàn bộ bài.",
      "<b>Không rời khỏi trang</b> (chuyển tab, mở ứng dụng khác, tải lại trang). Mỗi lần rời trang đều bị ghi lại và cảnh báo; đến lần thứ <b>" + C.MAX_LEAVES + "</b> bài <b>bị huỷ và phải làm lại từ đầu</b> (bài trắng, tính lại " + C.DURATION_MIN + " phút).",
      C.BLOCK_COPY_PASTE ? "Không được sao chép, dán văn bản hay dùng công cụ dịch máy." : "Không dùng công cụ dịch máy.",
      "Chấm theo 5 tiêu chí (Mẫu 8-TNN), thang điểm 10. Điểm tối thiểu <b>" + C.PASS_MARK.toFixed(1) + "</b>; dưới mức này phải <b>làm lại cho đến khi đạt</b>."
    ].map(function (x) { return "<li>" + x + "</li>"; }).join("");

    var st = load(STUK);
    if (st) { $("#fName").value = st.name || ""; $("#fDob").value = st.dob || ""; $("#fId").value = st.studentId || ""; fillClass(st.classCourse); $("#fStt").value = st.stt || ""; $("#hId").value = st.studentId || ""; $("#hDob").value = st.dob || ""; }

    $("#infoForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var stu = { name: $("#fName").value.trim().replace(/\s+/g, " "), dob: $("#fDob").value, studentId: $("#fId").value.trim().toUpperCase(),
        classCourse: classCourseOf(), stt: $("#fStt").value };
      var miss = [];
      if (stu.name.split(" ").length < 2) miss.push("họ và tên đầy đủ");
      if (!stu.dob) miss.push("ngày sinh");
      if (stu.studentId.length < 4) miss.push("mã sinh viên");
      if (!$("#fClass").value) miss.push("lớp"); if (!$("#fKhoa").value.trim()) miss.push("khoá");
      if (!stu.stt) miss.push("số thứ tự");
      if (!$("#fAgree").checked) miss.push("xác nhận quy chế");
      if (miss.length) { $("#infoErr").textContent = "Vui lòng điền/chọn: " + miss.join(", ") + "."; return; }
      $("#infoErr").textContent = "";
      store(STUK, stu);
      startAttempt(stu, null);
    });

    $("#histForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = $("#hId").value.trim().toUpperCase(), dob = $("#hDob").value;
      if (!id || !dob) { $("#histOut").innerHTML = '<p class="err">Nhập mã SV và ngày sinh.</p>'; return; }
      $("#histOut").innerHTML = '<div class="spinner"></div>';
      API.history(id, dob).then(function (list) {
        if (!list.length) { $("#histOut").innerHTML = '<p class="muted">Chưa có bài làm nào.</p>'; return; }
        var anyPassed = list.some(function (r) { return r.passed; });
        var h = ['<div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>Lần</th><th>Nộp lúc</th><th class="num">Điểm</th><th>Kết quả</th><th></th></tr></thead><tbody>'];
        list.forEach(function (r, i) {
          h.push('<tr><td>' + r.attemptNo + '</td><td>' + esc(U.fmtDate(r.submittedAt)) + '</td><td class="num"><b>' + Number(r.finalScore).toFixed(1) + '</b></td><td>' +
            (r.passed ? '<span class="pill ok">Đạt</span>' : '<span class="pill bad">Chưa đạt</span>') + '</td><td><button class="btn sm ghost" data-i="' + i + '">Xem</button></td></tr>');
        });
        h.push('</tbody></table></div>');
        if (!anyPassed) h.push('<p class="err" style="margin-top:8px">Bạn chưa có lần nào đạt ' + C.PASS_MARK.toFixed(1) + ' – cần làm lại.</p>');
        $("#histOut").innerHTML = h.join("");
        Array.prototype.forEach.call($("#histOut").querySelectorAll("button[data-i]"), function (b) {
          b.onclick = function () { showResult(list[+b.dataset.i], !anyPassed && +b.dataset.i === 0); };
        });
      }).catch(function (err) { $("#histOut").innerHTML = '<p class="err">' + esc(err.message) + '</p>'; });
    });
  }

  /* ---------- bắt đầu một lần làm ---------- */
  function startAttempt(stu, prefill) {
    var btn = $("#btnStart"); btn.disabled = true; btn.textContent = "Đang khởi tạo…";
    API.start(stu).then(function (r) {
      S = { phase: "exam", student: stu, sessionId: r.sessionId, startedAt: r.startedAt, attemptNo: r.attemptNo,
        deadline: Date.now() + C.DURATION_MIN * 60000, answers: prefill || {}, leaves: 0, events: [], activeText: E.texts[0].id };
      logEv("start", "Bắt đầu lần làm thứ " + r.attemptNo);
      persist();
      enterExam();
      tryFullscreen();
    }).catch(function (err) { $("#infoErr").textContent = "Không kết nối được máy chủ: " + err.message; show("scr-info"); })
      .then(function () { btn.disabled = false; btn.textContent = "Bắt đầu làm bài"; });
  }

  function tryFullscreen() {
    var el = document.documentElement;
    var fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn && window.matchMedia("(min-width: 900px)").matches) { try { var p = fn.call(el); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  }

  /* ---------- màn hình làm bài ---------- */
  function enterExam() {
    show("scr-exam");
    $("#whoName").textContent = S.student.name;
    $("#whoMeta").textContent = S.student.studentId + " · STT " + S.student.stt + " · Lần " + S.attemptNo;
    var tabs = $("#textTabs"); tabs.innerHTML = "";
    E.texts.forEach(function (t) {
      var b = document.createElement("button"); b.className = "tab"; b.dataset.t = t.id;
      b.textContent = t.id.replace("T", "Text ") + " · " + (t.direction === "vi-en" ? "Việt → Anh" : "Anh → Việt");
      b.onclick = function () { switchText(t.id); }; tabs.appendChild(b);
    });
    var box = $("#segments"); box.innerHTML = "";
    var n = 0;
    E.texts.forEach(function (t) {
      var wrap = document.createElement("div"); wrap.dataset.text = t.id;
      wrap.innerHTML = '<h2 style="margin-top:8px">' + esc(t.title) + '</h2>';
      t.segments.forEach(function (s, i) {
        n++;
        var d = document.createElement("div"); d.className = "seg"; d.id = "seg-" + s.id;
        d.innerHTML = '<div class="src"><span class="segno">ĐOẠN ' + (i + 1) + '</span>' + (s.heading ? '<span class="h">' + esc(s.heading) + '</span>' : "") + esc(s.text) + '</div>' +
          '<div class="tgt"><textarea spellcheck="false" autocomplete="off" autocorrect="off" data-id="' + s.id + '" placeholder="' +
          (t.direction === "vi-en" ? "Type your English translation here…" : "Nhập bản dịch tiếng Việt tại đây…") + '"></textarea>' +
          '<div class="meta"><span class="wc">0 từ</span><span class="sv"></span></div></div>';
        var ta = d.querySelector("textarea");
        ta.value = S.answers[s.id] || "";
        ta.setAttribute("aria-label", t.title + " – đoạn " + (i + 1));
        ta.addEventListener("input", function () { onInput(ta); });
        wrap.appendChild(d);
        setTimeout(function () { autosize(ta); updWc(ta); }, 0);
      });
      box.appendChild(wrap);
    });
    switchText(S.activeText || E.texts[0].id);
    updProgress(); updLeaves();
    clearInterval(tick); tick = setInterval(updTimer, 1000); updTimer();
  }

  function switchText(id) {
    S.activeText = id; persist();
    Array.prototype.forEach.call(document.querySelectorAll("#textTabs .tab"), function (b) { b.classList.toggle("on", b.dataset.t === id); });
    Array.prototype.forEach.call(document.querySelectorAll("#segments>[data-text]"), function (w) { w.classList.toggle("hidden", w.dataset.text !== id); });
    var idx = E.texts.map(function (t) { return t.id; }).indexOf(id);
    $("#btnOther").textContent = idx < E.texts.length - 1 ? "Sang " + E.texts[idx + 1].title.split(":")[0] + " →" : "← Về " + E.texts[0].title.split(":")[0];
    window.scrollTo(0, 0);
  }

  var saveT;
  function onInput(ta) {
    S.answers[ta.dataset.id] = ta.value;
    autosize(ta); updWc(ta);
    clearTimeout(saveT);
    saveT = setTimeout(function () { if (!S || S.phase !== "exam") return; persist(); var sv = ta.parentNode.querySelector(".sv"); sv.textContent = "Đã lưu nháp"; setTimeout(function () { sv.textContent = ""; }, 1500); updProgress(); }, 400);
  }
  function autosize(ta) { ta.style.height = "auto"; ta.style.height = Math.max(140, ta.scrollHeight + 4) + "px"; }
  function updWc(ta) { ta.parentNode.querySelector(".wc").textContent = U.words(ta.value) + " từ"; }
  function doneCount() { return allSegs().filter(function (x) { return (S.answers[x.s.id] || "").trim(); }).length; }
  function updProgress() { var all = allSegs().length; $("#progBar").style.width = (doneCount() / all * 100) + "%"; }
  function updLeaves() {
    var p = $("#leavePill"); var narrow = window.innerWidth < 520;
    p.textContent = (narrow ? "⚠ " : "Rời trang: ") + S.leaves + "/" + C.MAX_LEAVES;
    p.className = "pill" + (S.leaves >= C.MAX_LEAVES - 1 ? " bad" : S.leaves ? " warn" : "");
  }

  function updTimer() {
    if (!S || S.phase !== "exam") return;
    var left = Math.max(0, S.deadline - Date.now()), sec = Math.floor(left / 1000);
    var mm = Math.floor(sec / 60), ss = sec % 60;
    var el = $("#timer"); el.textContent = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
    el.className = "timer" + (sec <= 120 ? " crit" : sec <= 600 ? " low" : "");
    [10, 5, 1].forEach(function (m) { if (sec <= m * 60 && sec > m * 60 - 3 && !warned[m]) { warned[m] = 1; U.toast("⏰ Còn " + m + " phút. Hết giờ bài sẽ tự động nộp.", 5000); } });
    if (left <= 0) autoSubmit("Hết giờ làm bài");
  }

  /* ---------- giám sát rời trang ---------- */
  function away(kind) { if (!S || S.phase !== "exam" || awayFrom) return; awayFrom = Date.now(); awayKind = kind; logEv("leave_start", kind); }
  function back() {
    if (!S || S.phase !== "exam" || !awayFrom) return;
    var secs = Math.round((Date.now() - awayFrom) / 1000); awayFrom = null;
    registerLeave(awayKind + " (" + secs + " giây)");
  }
  function registerLeave(desc) {
    S.leaves++; logEv("leave", desc); updLeaves();
    if (S.leaves >= C.MAX_LEAVES) { voidAttempt(); return; }
    $("#warnText").innerHTML = "Hệ thống ghi nhận bạn đã rời khỏi trang làm bài: <b>" + esc(desc) + "</b>.<br>Đây là lần thứ <b>" + S.leaves + "/" + C.MAX_LEAVES +
      "</b>. Đến lần thứ " + C.MAX_LEAVES + ", bài sẽ <b>bị huỷ và phải làm lại từ đầu</b>. Mọi lần rời trang đều được báo cho giảng viên.";
    $("#mWarn").classList.remove("hidden");
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") { clearTimeout(blurTimer); away("Chuyển tab / ứng dụng khác"); }
    else back();
  });
  window.addEventListener("blur", function () {
    clearTimeout(blurTimer);
    blurTimer = setTimeout(function () { if (document.visibilityState === "visible" && !document.hasFocus()) away("Rời khỏi cửa sổ làm bài"); }, 700);
  });
  window.addEventListener("focus", function () { clearTimeout(blurTimer); if (document.visibilityState === "visible") back(); });
  window.addEventListener("pagehide", function () { if (S && S.phase === "exam") { logEv("pagehide", "Đóng / rời trang"); } });
  window.addEventListener("beforeunload", function (e) { if (S && S.phase === "exam") { persist(); e.preventDefault(); e.returnValue = "Bạn đang làm bài. Rời trang sẽ bị ghi nhận vi phạm."; return e.returnValue; } });
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && S && S.phase === "exam") { logEv("fullscreen_exit", "Thoát chế độ toàn màn hình"); } });

  ["copy", "cut", "paste", "contextmenu", "drop", "dragstart"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!C.BLOCK_COPY_PASTE || !S || S.phase !== "exam") return;
      e.preventDefault();
      var names = { copy: "sao chép", cut: "cắt", paste: "dán", contextmenu: "chuột phải", drop: "kéo thả", dragstart: "kéo thả" };
      if (ev !== "dragstart") { logEv("blocked_" + ev, "Thử " + names[ev]); U.toast("Không được " + names[ev] + " trong khi làm bài. Hành vi đã được ghi lại."); }
    }, true);
  });

  /* ---------- xem lại & nộp ---------- */
  function openReview() {
    var all = allSegs(), done = doneCount(), left = Math.max(0, Math.round((S.deadline - Date.now()) / 60000));
    $("#reviewSummary").innerHTML = "Đã dịch <b>" + done + "/" + all.length + "</b> đoạn · Còn khoảng <b>" + left + " phút</b>. " +
      (done < all.length ? '<span style="color:var(--bad)">Còn đoạn bỏ trống – bỏ ý sẽ bị trừ điểm Accuracy.</span>' : "Bạn có thể nộp sớm nếu đã hoàn thành.");
    var ul = $("#reviewList"); ul.innerHTML = "";
    all.forEach(function (x, i) {
      var v = (S.answers[x.s.id] || "").trim(), li = document.createElement("li");
      var idx = x.t.segments.indexOf(x.s) + 1;
      li.innerHTML = "<span>" + esc(x.t.id.replace("T", "Text ")) + " – Đoạn " + idx + "</span>" +
        (v ? '<span class="pill ok">' + U.words(v) + " từ</span>" : '<span class="pill bad">Bỏ trống</span>');
      li.onclick = function () { $("#mReview").classList.add("hidden"); switchText(x.t.id); var el = $("#seg-" + x.s.id); el.scrollIntoView({ behavior: "smooth" }); el.querySelector("textarea").focus({ preventScroll: true }); };
      ul.appendChild(li);
    });
    $("#mReview").classList.remove("hidden");
  }
  $("#btnReview").onclick = openReview; $("#btnReview2").onclick = openReview;
  $("#btnBack").onclick = function () { $("#mReview").classList.add("hidden"); };
  $("#btnSubmit").onclick = function () { $("#mReview").classList.add("hidden"); submit(false, ""); };
  $("#btnWarnOk").onclick = function () { $("#mWarn").classList.add("hidden"); };
  $("#btnOther").onclick = function () { var ids = E.texts.map(function (t) { return t.id; }); var i = ids.indexOf(S.activeText); switchText(ids[(i + 1) % ids.length]); };

  /* Rời trang quá số lần cho phép → huỷ bài, làm lại từ đầu */
  function voidAttempt() {
    if (submitting || !S) return;
    submitting = true; clearInterval(tick);
    Array.prototype.forEach.call(document.querySelectorAll("#segments textarea"), function (ta) { S.answers[ta.dataset.id] = ta.value; });
    logEv("void", "Rời trang " + S.leaves + " lần – huỷ bài");
    var stu = S.student, payload = { sessionId: S.sessionId, startedAt: S.startedAt, student: S.student, answers: S.answers, leaves: S.leaves, events: S.events,
      autoSubmitted: true, autoReason: "Rời trang " + S.leaves + " lần – bài bị huỷ, làm lại từ đầu", voided: true };
    S.phase = "voided"; persist();
    $("#mReview").classList.add("hidden");
    $("#warnText").innerHTML = "Bạn đã rời khỏi trang làm bài <b>" + S.leaves + " lần</b>. Theo quy chế, <b>bài này bị huỷ</b> (giảng viên vẫn thấy lần làm này) và bạn phải <b>làm lại từ đầu</b> với bài trắng và thời gian " + C.DURATION_MIN + " phút mới.";
    var btn = $("#btnWarnOk"); btn.textContent = "Đang ghi nhận…"; btn.disabled = true;
    $("#mWarn").classList.remove("hidden");
    var go = function () {
      try { localStorage.removeItem(SK); } catch (e) {}
      S = null; submitting = false; btn.disabled = false; btn.textContent = "Làm lại từ đầu";
      btn.onclick = function () { $("#mWarn").classList.add("hidden"); btn.textContent = "Tôi hiểu, quay lại làm bài"; btn.onclick = function () { $("#mWarn").classList.add("hidden"); }; show("scr-info"); startAttempt(stu, null); };
    };
    API.submit(payload).then(go, go);
  }

  function autoSubmit(reason) {
    if (submitting) return;
    $("#mWarn").classList.add("hidden"); $("#mReview").classList.add("hidden");
    U.toast("Bài làm được tự động nộp: " + reason, 6000);
    submit(true, reason);
  }

  function submit(auto, reason) {
    if (submitting || !S) return;
    submitting = true; clearInterval(tick); clearTimeout(saveT);
    Array.prototype.forEach.call(document.querySelectorAll("#segments textarea"), function (ta) { S.answers[ta.dataset.id] = ta.value; });
    logEv(auto ? "auto_submit" : "submit", reason || "Nộp bài");
    S.phase = "submitting";
    S.payload = { sessionId: S.sessionId, startedAt: S.startedAt, student: S.student, answers: S.answers, leaves: S.leaves, events: S.events,
      autoSubmitted: auto, autoReason: reason, clientDurationMin: Math.round((C.DURATION_MIN * 60000 - Math.max(0, S.deadline - Date.now())) / 6000) / 10 };
    persist();
    if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) {} }
    sendPayload();
  }

  function sendPayload() {
    show("scr-grading"); $("#gradeErr").textContent = ""; $("#btnRetrySubmit").classList.add("hidden");
    API.submit(S.payload).then(function (res) {
      store(LASTK, res);
      S = null; localStorage.removeItem(SK); submitting = false;
      if (res.grading && res.grading.aiPending && API.grade) return gradeAI(res, 0);
      showResult(res, true);
    }).catch(function (err) {
      $("#gradeErr").textContent = "Chưa nộp được: " + err.message + ". Bài làm vẫn được lưu trên máy – hãy kiểm tra mạng rồi bấm thử lại.";
      $("#btnRetrySubmit").classList.remove("hidden");
    });
  }
  $("#btnRetrySubmit").onclick = sendPayload;

  /* Bước 2: bài ĐÃ LƯU – chờ AI chấm theo tiêu chí (tự thử lại nếu AI bận) */
  function gradeAI(saved, tries) {
    show("scr-grading");
    $("#scr-grading h2").textContent = "✓ Đã lưu bài – đang chấm theo tiêu chí bằng AI…";
    $("#scr-grading p.muted").textContent = "Bài của bạn đã được lưu an toàn. Việc chấm có thể mất 1–4 phút, vui lòng không đóng trang.";
    $("#gradeErr").textContent = tries ? "AI đang bận, đang thử lại lần " + tries + "…" : "";
    API.grade(saved.id).then(function (res) {
      store(LASTK, res);
      if (res.grading && res.grading.aiPending && tries < 2) return setTimeout(function () { gradeAI(res, tries + 1); }, 20000);
      showResult(res, true);
    }).catch(function () {
      if (tries < 2) return setTimeout(function () { gradeAI(saved, tries + 1); }, 20000);
      showResult(saved, true);
    });
  }

  /* ---------- kết quả ---------- */
  function showResult(r, canRedo) {
    show("scr-result");
    $("#resultBox").innerHTML = U.renderResult(r, { canRedo: !!canRedo });
    var redo = $("#btnRedo");
    if (redo) redo.onclick = function () {
      if (!confirm("Bắt đầu lần làm mới? Đồng hồ " + C.DURATION_MIN + " phút sẽ chạy ngay.")) return;
      show("scr-info");
      startAttempt(r.student, C.REDO_PREFILL ? Object.assign({}, r.answers) : null);
    };
    var home = $("#btnHome"); if (home) home.onclick = function () { show("scr-info"); };
  }

  /* ---------- khởi động ---------- */
  initInfo();
  var saved = load(SK);
  if (saved && saved.phase === "exam") {
    S = saved;
    if (Date.now() >= S.deadline) { enterExam(); autoSubmit("Hết giờ làm bài"); }
    else { enterExam(); registerLeave("Tải lại / mở lại trang làm bài"); }
  } else if (saved && saved.phase === "voided") {
    localStorage.removeItem(SK); show("scr-info");
  } else if (saved && saved.phase === "submitting") {
    S = saved; submitting = true; sendPayload();
  } else {
    show("scr-info");
  }
})();
