/* =========================================================
   LUYỆN TỪ VỰNG & CẤU TRÚC – nhiều dạng bài luyện tập
   Thẻ ghi nhớ · Ghép cặp · Chọn nghĩa · Đúng/Sai · Điền từ (ngân hàng từ)
   · Nhớ & viết · Sắp xếp. Phản hồi ngay, giải thích, ôn câu sai.
   Đạt passMark mới mở bài tiếp theo (kiểm tra cả ở GV Hub).
   ========================================================= */
(function () {
  "use strict";
  var C = window.APP_CONFIG, E = window.EXAM, $ = U.$, esc = U.esc;
  var PASS = E.passMark || 6.0, PASS_PCT = Math.round(PASS * 10), MAX_LEAVES = E.maxLeaves || 5;
  var SK = "tpp_state_" + E.id, STUK = "tp_student_v1";
  var S = null, stu = null, prog = null, tick = null, submitting = false, blurTimer = null, awayFrom = null, awayKind = "";

  /* ---------- tiện ích ---------- */
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function persist() { if (S) store(SK, S); }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function norm(s) { return String(s == null ? "" : s).toLowerCase().replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/\s+/g, " ").replace(/[\s.!;,]+$/, "").trim(); }
  function api(action, data) {
    if (!C.API_URL) return Promise.reject(new Error("Chưa nối GV Hub (API_URL trống)"));
    return fetch(C.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ action: action, appId: E.id, preview: C.PREVIEW || undefined }, data || {})) })
      .then(function (r) { return r.text(); }).then(function (t) { var j; try { j = JSON.parse(t); } catch (e) { throw new Error("Máy chủ đang quá tải hoặc quá thời gian xử lý"); } if (!j.ok) throw new Error(j.error || "Lỗi máy chủ"); return j.data; });
  }
  function show(id) {
    ["scr-info", "scr-list", "scr-run", "scr-grading", "scr-result"].forEach(function (s) { $("#" + s).classList.toggle("hidden", s !== id); });
    $("#masthead").classList.toggle("hidden", id === "scr-run");
    window.scrollTo(0, 0);
  }
  function lesson(id) { return E.lessons.filter(function (l) { return l.id === id; })[0]; }
  function logEv(type, detail) { if (!S) return; S.events.push({ t: new Date().toISOString(), type: type, detail: detail || "" }); persist(); }
  function isEn(s) { return !/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(s); }
  function hintOf(ans) { return ans.split(" ").map(function (w) { return w.charAt(0) + w.slice(1).replace(/[A-Za-z]/g, "_"); }).join(" "); }

  /* ---------- dựng các hoạt động của một bài ---------- */
  var KINDS = [
    { k: "flash", icon: "📇", name: "Thẻ ghi nhớ", scored: false, tip: "Lật thẻ để xem nghĩa. Chọn “Đã nhớ” hoặc “Chưa nhớ” – thẻ chưa nhớ sẽ quay lại." },
    { k: "match", icon: "🔗", name: "Ghép cặp", scored: true, tip: "Chạm một mục ở cột trái rồi chạm nghĩa tương ứng ở cột phải." },
    { k: "mcq", icon: "✅", name: "Chọn đáp án đúng", scored: true, tip: "Chọn nghĩa / cách dịch đúng nhất." },
    { k: "tf", icon: "⚡", name: "Đúng hay sai?", scored: true, tip: "Cặp từ – nghĩa dưới đây khớp nhau (Đúng) hay không (Sai)?" },
    { k: "bank", icon: "🧺", name: "Điền từ", scored: true, tip: "Chạm vào từ/cụm từ phù hợp trong ngân hàng từ để điền vào chỗ trống." },
    { k: "type", icon: "⌨️", name: "Nhớ & viết", scored: true, tip: "Gõ lại từ/cụm từ tiếng Anh từ nghĩa và chữ cái gợi ý." },
    { k: "order", icon: "🧩", name: "Sắp xếp", scored: true, tip: "Chạm các mảnh theo đúng thứ tự để ghép thành cụm từ / cấu trúc đúng." }
  ];
  function buildPlan(L, seed) {
    var r = rng(seed), P = L.pairs || [], plan = [];
    var en = function (p) { return p.tl === "en" ? p.t : p.m; }, vi = function (p) { return p.tl === "en" ? p.m : p.t; };
    /* 1. thẻ */
    plan.push({ k: "flash", items: shuffle(P, r).map(function (p, i) { return { id: "F" + i, front: p.t, back: p.m, note: p.note || "" }; }) });
    /* 2. ghép cặp */
    var mp = shuffle(P, r).slice(0, Math.min(P.length, 15));
    var rounds = []; for (var i = 0; i < mp.length; i += 5) rounds.push(mp.slice(i, i + 5));
    if (mp.length) plan.push({ k: "match", rounds: rounds.map(function (rd, ri) { return rd.map(function (p, j) { return { id: "M" + ri + "-" + j, a: p.t, b: p.m }; }); }) });
    /* 3. trắc nghiệm: câu soạn sẵn + câu tự sinh (hai chiều) */
    var mq = shuffle((L.mcq || []).map(function (q, i) { return { id: "Q" + i, prompt: q.p, options: shuffle(q.o, r), answer: q.a, explain: q.x || "" }; }), r).slice(0, 12);
    shuffle(P, r).slice(0, Math.max(4, 10 - mq.length)).forEach(function (p, i) {
      var rev = r() < 0.45, q = rev ? p.m : p.t, a = rev ? p.t : p.m;
      var pool = P.filter(function (x) { return x !== p; }).map(function (x) { return rev ? x.t : x.m; });
      var opts = shuffle([a].concat(shuffle(pool, r).slice(0, 3)), r);
      mq.push({ id: "A" + i, prompt: (rev ? "Từ / cụm từ nào có nghĩa: " : "Nghĩa / tương đương của: ") + "“" + q + "”", options: opts, answer: a, explain: p.note || "" });
    });
    if (mq.length) plan.push({ k: "mcq", items: shuffle(mq, r) });
    /* 4. đúng / sai */
    if (P.length >= 4) plan.push({ k: "tf", items: shuffle(P, r).slice(0, 6).map(function (p, i) {
      var t = r() < 0.5, other = shuffle(P.filter(function (x) { return x !== p; }), r)[0];
      return { id: "T" + i, a: p.t, b: t ? p.m : other.m, truth: t, correct: p.m };
    }) });
    /* 5. điền từ – ngân hàng từ */
    var wc = function (x) { return String(x).split(" ").length; };
    var bankWords = P.map(en).filter(function (w) { return w.length < 40 && !/[…/]/.test(w); }).concat((L.gaps || []).map(function (g) { return g.a[0]; }));
    var SMALL = ["to", "in", "on", "with", "for", "of", "from", "at", "by", "about", "into", "as", "so", "than"];
    var gq = (L.gaps || []).map(function (g, i) {
      var ans = g.a[0], cand = bankWords.filter(function (w) { return norm(w) !== norm(ans) && g.a.map(norm).indexOf(norm(w)) < 0 && Math.abs(wc(w) - wc(ans)) <= 1; });
      if (wc(ans) === 1 && ans.length <= 5) cand = cand.concat(SMALL.filter(function (w) { return g.a.map(norm).indexOf(w) < 0; }));
      var seen = {}, pool = shuffle(cand, r).filter(function (w) { var k = norm(w); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 3);
      return { id: "G" + i, prompt: g.p, answer: g.a[0], accept: g.a, chips: shuffle([g.a[0]].concat(pool), r), explain: g.x || "" };
    });
    if (gq.length) plan.push({ k: "bank", items: shuffle(gq, r).slice(0, 8) });
    /* 6. nhớ & viết */
    var tq = (L.typed || []).map(function (q, i) { return { id: "W" + i, prompt: q.p, accept: q.a, answer: q.a[0], hint: q.h || hintOf(q.a[0]), explain: q.x || "" }; });
    shuffle(P.filter(function (p) { var e = en(p); return e.split(" ").length <= 4 && !/[…/()]/.test(e) && e.length <= 32; }), r).slice(0, Math.max(0, 6 - tq.length)).forEach(function (p, i) {
      tq.push({ id: "V" + i, prompt: vi(p), accept: [en(p)], answer: en(p), hint: hintOf(en(p)), explain: "" });
    });
    if (tq.length) plan.push({ k: "type", items: shuffle(tq, r) });
    /* 7. sắp xếp */
    var oq = shuffle(P.filter(function (p) { var n = en(p).split(" ").length; return n >= 3 && n <= 9 && !/[…/]/.test(en(p)); }), r).slice(0, 5)
      .map(function (p, i) { var w = en(p).replace(/[()]/g, "").split(" "); return { id: "O" + i, prompt: vi(p), words: w, tiles: shuffle(w.map(function (x, j) { return { w: x, j: j }; }), r) }; });
    if (oq.length) plan.push({ k: "order", items: oq });
    return plan;
  }
  function kindOf(k) { return KINDS.filter(function (x) { return x.k === k; })[0]; }
  function scoredTotal(plan) { var n = 0; plan.forEach(function (st) { if (st.k === "match") st.rounds.forEach(function (rd) { n += rd.length; }); else if (kindOf(st.k).scored) n += st.items.length; }); return n; }

  /* ---------- thông tin SV ---------- */
  var sel = $("#fStt");
  for (var i = 1; i <= 300; i++) { var o = document.createElement("option"); o.value = o.textContent = (i < 10 ? "0" : "") + i; sel.appendChild(o); }
  (function () { var sc = $("#fClass"); for (var i = 1; i <= 15; i++) { var o = document.createElement("option"); o.value = o.textContent = "Ngôn ngữ Anh " + i + " (Ngôn ngữ Anh " + String.fromCharCode(64 + i) + ")"; sc.appendChild(o); } })();
  function classCourseOf() { var c = $("#fClass").value, k = $("#fKhoa").value.trim().toUpperCase(); return c && k ? c + " – " + k : ""; }
  function fillClass(cc) { var m = String(cc || "").split(" – "); $("#fClass").value = m[0] || ""; $("#fKhoa").value = m.slice(1).join(" – "); }
  $("#rulesList").innerHTML = [
    "Có <b>" + E.lessons.length + " bài luyện</b>. Mỗi bài gồm nhiều dạng: thẻ ghi nhớ, ghép cặp, chọn đáp án, đúng/sai, điền từ, nhớ & viết, sắp xếp.",
    "Sai câu nào sẽ thấy ngay đáp án và giải thích; cuối mỗi phần có bảng <b>ôn lại câu sai</b>.",
    "Điểm tính theo <b>lần trả lời đầu tiên</b> của mỗi câu. Đạt từ <b>" + PASS_PCT + "%</b> mới mở bài tiếp theo; chưa đạt thì luyện lại, không giới hạn số lần.",
    "Thời gian mỗi bài tối đa <b>" + (E.lessons[0].durationMin || 40) + " phút</b>. Không rời khỏi trang trong lúc luyện: mỗi lần rời trang bị ghi lại; đến lần thứ " + MAX_LEAVES + " lượt luyện <b>bị huỷ và phải luyện lại từ đầu</b>. Không có phần nghe."
  ].map(function (x) { return "<li>" + x + "</li>"; }).join("");
  var st0 = load(STUK);
  if (st0) { $("#fName").value = st0.name || ""; $("#fDob").value = st0.dob || ""; $("#fId").value = st0.studentId || ""; fillClass(st0.classCourse); $("#fStt").value = st0.stt || ""; }
  $("#infoForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var s = { name: $("#fName").value.trim().replace(/\s+/g, " "), dob: $("#fDob").value, studentId: $("#fId").value.trim().toUpperCase(), classCourse: classCourseOf(), stt: $("#fStt").value };
    var miss = [];
    if (s.name.split(" ").length < 2) miss.push("họ và tên đầy đủ"); if (!s.dob) miss.push("ngày sinh"); if (s.studentId.length < 4) miss.push("mã sinh viên");
    if (!$("#fClass").value) miss.push("lớp"); if (!$("#fKhoa").value.trim()) miss.push("khoá"); if (!s.stt) miss.push("số thứ tự");
    if (!$("#fAgree").checked) miss.push("xác nhận quy định");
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
      var status = p.passed ? '<span class="pill ok">✓ Đạt – cao nhất ' + Math.round(p.best * 10) + '%</span>'
        : p.attempts ? '<span class="pill bad">Chưa đạt – cao nhất ' + Math.round(p.best * 10) + '% · ' + p.attempts + ' lần</span>'
        : p.unlocked ? '<span class="pill">Chưa luyện</span>' : '<span class="pill">🔒 Đạt bài ' + i + ' để mở</span>';
      var btn = p.unlocked ? '<button class="btn sm' + (p.passed ? " ghost" : "") + '" data-l="' + l.id + '">' + (p.passed || p.attempts ? "Luyện lại" : "Bắt đầu") + '</button>' : "";
      return '<div class="lesson ' + (p.passed ? "done" : p.unlocked ? "" : "lock") + '"><div class="num">' + (p.passed ? "✓" : i + 1) + '</div><div class="info"><b>' + esc(l.title) + '</b>' +
        '<div class="muted small">' + esc(l.desc) + '</div><div class="small" style="margin-top:4px">' + (l.pairs || []).length + ' từ/cụm từ · tối đa ' + l.durationMin + ' phút · ' + status + '</div></div>' + btn + '</div>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#lessons button[data-l]"), function (b) { b.onclick = function () { startLesson(b.dataset.l, b); }; });
  }

  function startLesson(lid, btn) {
    if (btn) { btn.disabled = true; btn.textContent = "Đang mở…"; }
    var L = lesson(lid);
    api("start", { student: stu, lesson: lid }).then(function (r) {
      var seed = Math.floor(Math.random() * 1e9);
      S = { phase: "run", lesson: lid, student: stu, sessionId: r.sessionId, startedAt: r.startedAt, attemptNo: r.attemptNo, seed: seed,
        deadline: Date.now() + L.durationMin * 60000, step: 0, results: {}, leaves: 0, events: [] };
      logEv("start", L.title + " – lần " + r.attemptNo); persist(); enterRun();
    }).catch(function (e) { alert(e.message); if (btn) { btn.disabled = false; btn.textContent = "Bắt đầu"; } });
  }

  /* ---------- chạy bài luyện ---------- */
  var plan = null;
  function enterRun() {
    var L = lesson(S.lesson);
    plan = buildPlan(L, S.seed);
    show("scr-run");
    $("#exName").textContent = S.student.name;
    $("#exMeta").textContent = S.student.studentId + " · " + L.title.split(" – ")[0] + " · Lần " + S.attemptNo;
    $("#runTitle").textContent = L.title;
    updLeaves(); clearInterval(tick); tick = setInterval(updTimer, 1000); updTimer();
    renderStep();
  }
  function record(id, ok, given, expected, prompt, kind) {
    if (S.results[id]) return S.results[id].correct;          // chỉ tính lần đầu
    S.results[id] = { correct: !!ok, given: String(given || "").slice(0, 200), expected: String(expected || "").slice(0, 200), prompt: String(prompt || "").slice(0, 200), kind: kind };
    persist(); updProgress(); return ok;
  }
  function updProgress() {
    var tot = scoredTotal(plan), done = Object.keys(S.results).length, ok = 0;
    Object.keys(S.results).forEach(function (k) { if (S.results[k].correct) ok++; });
    $("#progBar").style.width = (tot ? done / tot * 100 : 0) + "%";
    $("#scorePill").textContent = "✓ " + ok + "/" + done;
  }
  function stepsBar() {
    $("#steps").innerHTML = plan.map(function (st, i) {
      var K = kindOf(st.k);
      return '<span class="step' + (i === S.step ? " on" : i < S.step ? " done" : "") + '" title="' + esc(K.name) + '">' + K.icon + '<span class="sn"> ' + esc(K.name) + '</span></span>';
    }).join("");
  }
  function renderStep() {
    stepsBar(); updProgress();
    if (S.step >= plan.length) return finish();
    var st = plan[S.step], K = kindOf(st.k), box = $("#activity");
    box.innerHTML = '<div class="acthead"><h2>' + K.icon + " " + esc(K.name) + '</h2><p class="muted small">' + esc(K.tip) + '</p></div><div id="actBody"></div>';
    window.scrollTo(0, 0);
    ({ flash: runFlash, match: runMatch, mcq: runMcq, tf: runTf, bank: runBank, type: runType, order: runOrder })[st.k](st, $("#actBody"), function () { reviewWrong(st, function () { S.step++; persist(); renderStep(); }); });
  }
  function itemIds(st) { if (st.k === "match") { var a = []; st.rounds.forEach(function (rd) { rd.forEach(function (x) { a.push(x.id); }); }); return a; } return st.items.map(function (x) { return x.id; }); }
  function reviewWrong(st, next) {
    if (!kindOf(st.k).scored) return next();
    var wrong = itemIds(st).filter(function (id) { return S.results[id] && !S.results[id].correct; });
    var ids = itemIds(st), ok = ids.filter(function (id) { return S.results[id] && S.results[id].correct; }).length;
    var h = '<div class="card" style="text-align:center"><div class="bigscore ' + (ok / ids.length * 100 >= PASS_PCT ? "" : "fail") + '" style="margin:0 auto;width:96px;height:96px;font-size:1.6rem">' + ok + '/' + ids.length + '</div>' +
      '<p style="margin-top:10px"><b>' + esc(kindOf(st.k).name) + '</b> – xong phần này.</p></div>';
    if (wrong.length) {
      h += '<div class="card"><h3>📌 Ôn lại câu sai</h3><p class="muted small">Đọc lại để ghi nhớ trước khi sang phần tiếp theo.</p>' + wrong.map(function (id) {
        var x = S.results[id];
        return '<div class="vq bad"><div class="vqp">' + esc(x.prompt) + '</div><div class="small">Bạn chọn: <s>' + esc(x.given || "(bỏ trống)") + '</s></div><div class="small key">Đúng: <b>' + esc(x.expected) + '</b></div></div>';
      }).join("") + '</div>';
    }
    h += '<div class="row" style="justify-content:flex-end;margin:16px 0 50px"><button class="btn" id="btnNextStep">' + (S.step + 1 < plan.length ? "Sang phần tiếp theo →" : "Xem kết quả & nộp") + '</button></div>';
    $("#activity").innerHTML = h; window.scrollTo(0, 0);
    $("#btnNextStep").onclick = next;
  }
  function fb(ok, correct, explain) {
    return '<div class="fb ' + (ok ? "ok" : "bad") + '">' + (ok ? "✓ Chính xác!" : "✗ Chưa đúng. Đáp án: <b>" + esc(correct) + "</b>") + (explain ? '<div class="small" style="margin-top:4px">💡 ' + esc(explain) + '</div>' : "") + '</div>';
  }
  function counter(i, n) { return '<div class="qcount">Câu ' + (i + 1) + '/' + n + '</div>'; }
  function nextBtn(label) { return '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" id="btnGo">' + (label || "Tiếp →") + '</button></div>'; }
  /* tìm câu đầu tiên chưa làm (để tiếp tục sau khi tải lại trang) */
  function firstOpen(items) { for (var i = 0; i < items.length; i++) if (!S.results[items[i].id]) return i; return items.length; }

  /* 📇 Thẻ ghi nhớ */
  function runFlash(st, box, done) {
    var q = st.items.slice(), seen = 0, total = q.length;
    function card() {
      if (!q.length) { box.innerHTML = '<div class="card" style="text-align:center"><p>🎉 Bạn đã xem hết ' + total + ' thẻ.</p>' + nextBtn("Bắt đầu luyện tập →") + '</div>'; $("#btnGo").onclick = done; return; }
      var c = q[0];
      box.innerHTML = '<div class="muted small" style="text-align:center">Thẻ ' + Math.min(seen + 1, total) + ' · còn ' + q.length + ' thẻ</div>' +
        '<div class="flash" id="flash"><div class="fface"><div class="fterm">' + esc(c.front) + '</div><div class="muted small">Chạm để lật thẻ</div></div></div>' +
        '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn ghost" id="fNo">Chưa nhớ ↺</button><button class="btn ok" id="fYes">Đã nhớ ✓</button></div>' +
        '<div style="text-align:center;margin-top:14px"><a href="#" id="fSkip" class="small">Bỏ qua phần thẻ →</a></div>';
      var flipped = false;
      $("#flash").onclick = function () { flipped = !flipped; this.innerHTML = flipped ? '<div class="fface back"><div class="fterm">' + esc(c.back) + '</div>' + (c.note ? '<div class="small muted">' + esc(c.note) + '</div>' : "") + '<div class="muted small">' + esc(c.front) + '</div></div>' : '<div class="fface"><div class="fterm">' + esc(c.front) + '</div><div class="muted small">Chạm để lật thẻ</div></div>'; };
      $("#fYes").onclick = function () { q.shift(); seen++; card(); };
      $("#fNo").onclick = function () { q.push(q.shift()); if (!flipped) $("#flash").click(); setTimeout(card, flipped ? 0 : 900); };
      $("#fSkip").onclick = function (e) { e.preventDefault(); done(); };
    }
    card();
  }
  /* 🔗 Ghép cặp */
  function runMatch(st, box, done) {
    var ri = 0;
    while (ri < st.rounds.length && st.rounds[ri].every(function (x) { return S.results[x.id]; })) ri++;
    function round() {
      if (ri >= st.rounds.length) return done();
      var rd = st.rounds[ri], r = rng(S.seed + ri * 7 + 3), left = shuffle(rd, r), right = shuffle(rd, r), sel = null, left2 = rd.length, wrongOn = {};
      box.innerHTML = '<div class="muted small">Lượt ' + (ri + 1) + '/' + st.rounds.length + '</div><div class="match"><div id="mL"></div><div id="mR"></div></div>';
      left.forEach(function (x) { var b = document.createElement("button"); b.className = "mbtn"; b.textContent = x.a; b.dataset.id = x.id; $("#mL").appendChild(b); });
      right.forEach(function (x) { var b = document.createElement("button"); b.className = "mbtn"; b.textContent = x.b; b.dataset.id = x.id; $("#mR").appendChild(b); });
      Array.prototype.forEach.call(document.querySelectorAll("#mL .mbtn"), function (b) { b.onclick = function () { if (b.disabled) return; Array.prototype.forEach.call(document.querySelectorAll("#mL .mbtn"), function (x) { x.classList.remove("sel"); }); b.classList.add("sel"); sel = b; }; });
      Array.prototype.forEach.call(document.querySelectorAll("#mR .mbtn"), function (b) {
        b.onclick = function () {
          if (b.disabled || !sel) return;
          var it = rd.filter(function (x) { return x.id === sel.dataset.id; })[0];
          if (b.dataset.id === sel.dataset.id) {
            record(it.id, !wrongOn[it.id], it.b, it.b, it.a + " ↔ ?", "match");
            sel.disabled = b.disabled = true; sel.classList.remove("sel"); sel.classList.add("good"); b.classList.add("good"); sel = null;
            if (--left2 === 0) { ri++; setTimeout(round, 500); }
          } else {
            wrongOn[it.id] = true; record(it.id, false, b.textContent, it.b, it.a + " ↔ ?", "match");
            b.classList.add("badf"); sel.classList.add("badf"); var s2 = sel; setTimeout(function () { b.classList.remove("badf"); s2.classList.remove("badf"); }, 500);
          }
        };
      });
    }
    round();
  }
  /* ✅ Chọn đáp án đúng */
  function runMcq(st, box, done) {
    var i = firstOpen(st.items);
    function q() {
      if (i >= st.items.length) return done();
      var it = st.items[i];
      box.innerHTML = counter(i, st.items.length) + '<div class="qcard"><div class="qp">' + esc(it.prompt) + '</div>' +
        it.options.map(function (o, j) { return '<button class="opt2" data-j="' + j + '">' + esc(o) + '</button>'; }).join("") + '<div id="fbk"></div></div>';
      Array.prototype.forEach.call(box.querySelectorAll(".opt2"), function (b) {
        b.onclick = function () {
          if (box.querySelector(".opt2.picked")) return;
          var v = it.options[+b.dataset.j], ok = norm(v) === norm(it.answer);
          record(it.id, ok, v, it.answer, it.prompt, "mcq");
          b.classList.add("picked", ok ? "good" : "badf");
          Array.prototype.forEach.call(box.querySelectorAll(".opt2"), function (x) { if (norm(it.options[+x.dataset.j]) === norm(it.answer)) x.classList.add("good"); x.disabled = true; });
          $("#fbk").innerHTML = fb(ok, it.answer, it.explain) + nextBtn(); $("#btnGo").onclick = function () { i++; q(); }; $("#btnGo").focus();
        };
      });
    }
    q();
  }
  /* ⚡ Đúng / Sai */
  function runTf(st, box, done) {
    var i = firstOpen(st.items);
    function q() {
      if (i >= st.items.length) return done();
      var it = st.items[i];
      box.innerHTML = counter(i, st.items.length) + '<div class="qcard" style="text-align:center"><div class="qp" style="font-size:1.15rem">' + esc(it.a) + '</div><div class="muted">=</div><div class="qp" style="font-size:1.1rem">' + esc(it.b) + '</div>' +
        '<div class="row" style="justify-content:center"><button class="btn ok" id="tT">Đúng</button><button class="btn danger" id="tF">Sai</button></div><div id="fbk"></div></div>';
      function pick(v) {
        if ($("#tT").disabled) return; $("#tT").disabled = $("#tF").disabled = true;
        var ok = v === it.truth; record(it.id, ok, v ? "Đúng" : "Sai", it.truth ? "Đúng" : "Sai – nghĩa đúng: " + it.correct, it.a + " = " + it.b, "tf");
        $("#fbk").innerHTML = fb(ok, it.truth ? "Đúng" : "Sai", it.truth ? "" : "“" + it.a + "” nghĩa là: " + it.correct) + nextBtn(); $("#btnGo").onclick = function () { i++; q(); };
      }
      $("#tT").onclick = function () { pick(true); }; $("#tF").onclick = function () { pick(false); };
    }
    q();
  }
  /* 🧺 Điền từ – ngân hàng từ */
  function runBank(st, box, done) {
    var i = firstOpen(st.items);
    function q() {
      if (i >= st.items.length) return done();
      var it = st.items[i], parts = it.prompt.split("___");
      box.innerHTML = counter(i, st.items.length) + '<div class="qcard"><div class="qp">' + esc(parts[0]) + '<span class="blank" id="blank">______</span>' + esc(parts.slice(1).join("___")) + '</div>' +
        '<div class="chips">' + it.chips.map(function (c, j) { return '<button class="chip" data-j="' + j + '">' + esc(c) + '</button>'; }).join("") + '</div><div id="fbk"></div></div>';
      Array.prototype.forEach.call(box.querySelectorAll(".chip"), function (b) {
        b.onclick = function () {
          if (box.querySelector(".chip.picked")) return;
          var v = it.chips[+b.dataset.j], ok = it.accept.some(function (a) { return norm(a) === norm(v); });
          record(it.id, ok, v, it.answer, it.prompt, "bank");
          b.classList.add("picked", ok ? "good" : "badf"); $("#blank").textContent = it.answer; $("#blank").classList.add(ok ? "good" : "badf");
          Array.prototype.forEach.call(box.querySelectorAll(".chip"), function (x) { x.disabled = true; });
          $("#fbk").innerHTML = fb(ok, it.answer, it.explain) + nextBtn(); $("#btnGo").onclick = function () { i++; q(); };
        };
      });
    }
    q();
  }
  /* ⌨️ Nhớ & viết */
  function runType(st, box, done) {
    var i = firstOpen(st.items);
    function q() {
      if (i >= st.items.length) return done();
      var it = st.items[i];
      box.innerHTML = counter(i, st.items.length) + '<div class="qcard"><div class="qp">' + esc(it.prompt) + '</div><div class="qhint" style="font-family:ui-monospace,Menlo,monospace;font-size:1rem;letter-spacing:.08em">Gợi ý: ' + esc(it.hint) + '</div>' +
        '<div class="row" style="margin-top:10px;flex-wrap:nowrap"><input type="text" id="tIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Gõ câu trả lời…"><button class="btn" id="tChk">Kiểm tra</button></div><div id="fbk"></div></div>';
      $("#tIn").focus();
      function chk() {
        if ($("#tChk").disabled) return; var v = $("#tIn").value.trim(); if (!v) return;
        var ok = it.accept.some(function (a) { return norm(a) === norm(v); });
        record(it.id, ok, v, it.answer, it.prompt, "type"); $("#tChk").disabled = true; $("#tIn").disabled = true; $("#tIn").classList.add(ok ? "good" : "badf");
        $("#fbk").innerHTML = fb(ok, it.answer, it.explain) + nextBtn(); $("#btnGo").onclick = function () { i++; q(); }; $("#btnGo").focus();
      }
      $("#tChk").onclick = chk; $("#tIn").onkeydown = function (e) { if (e.key === "Enter") chk(); };
    }
    q();
  }
  /* 🧩 Sắp xếp */
  function runOrder(st, box, done) {
    var i = firstOpen(st.items);
    function q() {
      if (i >= st.items.length) return done();
      var it = st.items[i], built = [];
      box.innerHTML = counter(i, st.items.length) + '<div class="qcard"><div class="qp">' + esc(it.prompt) + '</div><div class="built" id="built"><span class="muted small">Chạm các mảnh bên dưới…</span></div>' +
        '<div class="chips" id="tiles">' + it.tiles.map(function (t, j) { return '<button class="chip" data-j="' + j + '">' + esc(t.w) + '</button>'; }).join("") + '</div>' +
        '<div class="row" style="justify-content:space-between;margin-top:10px"><button class="btn ghost sm" id="oUndo">↶ Xoá mảnh cuối</button><button class="btn" id="oChk" disabled>Kiểm tra</button></div><div id="fbk"></div></div>';
      function draw() {
        $("#built").innerHTML = built.length ? built.map(function (j) { return '<span class="chip on">' + esc(it.tiles[j].w) + '</span>'; }).join(" ") : '<span class="muted small">Chạm các mảnh bên dưới…</span>';
        Array.prototype.forEach.call(box.querySelectorAll("#tiles .chip"), function (b) { b.disabled = built.indexOf(+b.dataset.j) >= 0 || $("#oChk").dataset.done === "1"; });
        $("#oChk").disabled = built.length !== it.tiles.length || $("#oChk").dataset.done === "1";
      }
      Array.prototype.forEach.call(box.querySelectorAll("#tiles .chip"), function (b) { b.onclick = function () { built.push(+b.dataset.j); draw(); }; });
      $("#oUndo").onclick = function () { if ($("#oChk").dataset.done !== "1") { built.pop(); draw(); } };
      $("#oChk").onclick = function () {
        var v = built.map(function (j) { return it.tiles[j].w; }).join(" "), ans = it.words.join(" "), ok = norm(v) === norm(ans);
        $("#oChk").dataset.done = "1"; draw(); record(it.id, ok, v, ans, it.prompt, "order");
        $("#built").classList.add(ok ? "good" : "badf");
        $("#fbk").innerHTML = fb(ok, ans, "") + nextBtn(); $("#btnGo").onclick = function () { i++; q(); };
      };
    }
    q();
  }

  /* ---------- kết thúc, nộp ---------- */
  function finish() {
    var tot = scoredTotal(plan), ok = 0, done = Object.keys(S.results).length;
    Object.keys(S.results).forEach(function (k) { if (S.results[k].correct) ok++; });
    var pct = tot ? Math.round(ok / tot * 100) : 0;
    $("#activity").innerHTML = '<div class="card" style="text-align:center"><h2>Hoàn thành tất cả các phần</h2><p>Đúng ngay lần đầu <b>' + ok + '/' + tot + '</b> câu (' + pct + '%). ' +
      (pct >= PASS_PCT ? "Đủ điều kiện mở bài tiếp theo." : "Chưa đạt " + PASS_PCT + "% – bạn có thể nộp rồi luyện lại.") + '</p><button class="btn" id="btnFinish">Nộp kết quả</button></div>';
    $("#btnFinish").onclick = function () { submit(false, ""); };
  }
  function itemsOut() {
    var out = [];
    plan.forEach(function (st) {
      if (!kindOf(st.k).scored) return;
      itemIds(st).forEach(function (id) { var x = S.results[id] || { correct: false, given: "", expected: "", prompt: "", kind: st.k }; out.push({ id: id, correct: !!x.correct, given: x.given, expected: x.expected, prompt: x.prompt, kind: x.kind || st.k }); });
    });
    return out;
  }
  function submit(auto, reason) {
    if (submitting || !S) return;
    submitting = true; clearInterval(tick);
    logEv(auto ? "auto_submit" : "submit", reason || "Nộp kết quả");
    S.phase = "submitting";
    S.payload = { sessionId: S.sessionId, startedAt: S.startedAt, student: S.student, lesson: S.lesson, practice: itemsOut(), leaves: S.leaves, events: S.events, autoSubmitted: auto, autoReason: reason };
    persist(); send();
  }
  function send() {
    show("scr-grading"); $("#gradeErr").textContent = ""; $("#btnRetrySubmit").classList.add("hidden");
    api("submit", S.payload).then(function (res) { stu = S.student; S = null; localStorage.removeItem(SK); submitting = false; showResult(res); })
      .catch(function (e) { $("#gradeErr").textContent = "Chưa nộp được: " + e.message + ". Kết quả vẫn lưu trên máy – kiểm tra mạng rồi bấm thử lại."; $("#btnRetrySubmit").classList.remove("hidden"); });
  }
  $("#btnRetrySubmit").onclick = send;
  function showResult(r) {
    show("scr-result");
    var idx = E.lessons.map(function (l) { return l.id; }).indexOf(r.lesson), next = E.lessons[idx + 1];
    var act = '<div class="row no-print" style="margin-top:14px">';
    if (r.passed && next) act += '<button class="btn ok" id="btnNext">Luyện ' + esc(next.title.split(" – ")[0]) + ' →</button>';
    if (r.passed && !next) act += '<div class="rules" style="background:var(--ok-bg);color:var(--ok)"><b>🎉 Chúc mừng! Bạn đã hoàn thành cả ' + E.lessons.length + ' bài.</b></div>';
    act += '<button class="btn ' + (r.passed ? "ghost" : "danger") + '" id="btnRedo">Luyện lại bài này</button><button class="btn ghost" id="btnList">Danh sách bài</button></div>';
    if (!r.passed) act = '<div class="rules" style="margin-top:14px;background:var(--bad-bg);color:var(--bad)">Chưa đạt ' + PASS_PCT + '%. Xem lại các câu sai bên dưới rồi luyện lại để mở bài tiếp theo.</div>' + act;
    $("#resultBox").innerHTML = U.renderPracticeResult(r, { actions: act });
    var b;
    if ((b = $("#btnNext"))) b.onclick = function () { startLesson(next.id, b); };
    $("#btnRedo").onclick = function () { startLesson(r.lesson, $("#btnRedo")); };
    $("#btnList").onclick = openList;
  }

  /* ---------- đồng hồ & giám sát rời trang ---------- */
  function updTimer() {
    if (!S || S.phase !== "run") return;
    var left = Math.max(0, S.deadline - Date.now()), sec = Math.floor(left / 1000), mm = Math.floor(sec / 60), ss = sec % 60;
    var el = $("#timer"); el.textContent = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
    el.className = "timer" + (sec <= 60 ? " crit" : sec <= 300 ? " low" : "");
    if (left <= 0) autoSubmit("Hết thời gian luyện tập");
  }
  function updLeaves() { var p = $("#leavePill"); p.textContent = (window.innerWidth < 520 ? "⚠ " : "Rời trang: ") + S.leaves + "/" + MAX_LEAVES; p.className = "pill" + (S.leaves >= MAX_LEAVES - 1 ? " bad" : S.leaves ? " warn" : ""); }
  function away(kind) { if (!S || S.phase !== "run" || awayFrom) return; awayFrom = Date.now(); awayKind = kind; logEv("leave_start", kind); }
  function back() { if (!S || S.phase !== "run" || !awayFrom) return; var secs = Math.round((Date.now() - awayFrom) / 1000); awayFrom = null; registerLeave(awayKind + " (" + secs + " giây)"); }
  function registerLeave(desc) {
    S.leaves++; logEv("leave", desc); updLeaves();
    if (S.leaves >= MAX_LEAVES) { voidAttempt(); return; }
    $("#warnText").innerHTML = "Hệ thống ghi nhận bạn đã rời khỏi trang: <b>" + esc(desc) + "</b>.<br>Lần thứ <b>" + S.leaves + "/" + MAX_LEAVES + "</b>. Đến lần thứ " + MAX_LEAVES + " bài sẽ <b>bị huỷ và phải luyện lại từ đầu</b>.";
    $("#mWarn").classList.remove("hidden");
  }
  function voidAttempt() {
    if (submitting || !S) return;
    submitting = true; clearInterval(tick); logEv("void", "Rời trang " + S.leaves + " lần – huỷ bài");
    var lid = S.lesson, payload = { sessionId: S.sessionId, startedAt: S.startedAt, student: S.student, lesson: S.lesson, practice: itemsOut(), leaves: S.leaves, events: S.events,
      autoSubmitted: true, autoReason: "Rời trang " + S.leaves + " lần – bài bị huỷ, luyện lại từ đầu", voided: true };
    stu = S.student; S.phase = "voided"; persist();
    $("#warnText").innerHTML = "Bạn đã rời khỏi trang <b>" + S.leaves + " lần</b>. Theo quy định, <b>lượt luyện này bị huỷ</b> và bạn phải <b>luyện lại bài từ đầu</b>.";
    var btn = $("#btnWarnOk"); btn.textContent = "Đang ghi nhận…"; btn.disabled = true; $("#mWarn").classList.remove("hidden");
    var go = function () {
      try { localStorage.removeItem(SK); } catch (e) {}
      S = null; submitting = false; btn.disabled = false; btn.textContent = "Luyện lại từ đầu";
      btn.onclick = function () { $("#mWarn").classList.add("hidden"); btn.textContent = "Tôi hiểu, quay lại luyện tập"; btn.onclick = function () { $("#mWarn").classList.add("hidden"); }; show("scr-list"); startLesson(lid, null); };
    };
    api("submit", payload).then(go, go);
  }
  function autoSubmit(reason) { if (submitting) return; $("#mWarn").classList.add("hidden"); U.toast("Bài được tự động nộp: " + reason, 6000); submit(true, reason); }
  $("#btnWarnOk").onclick = function () { $("#mWarn").classList.add("hidden"); };
  $("#btnQuit").onclick = function () { if (confirm("Nộp kết quả ngay bây giờ? Các câu chưa làm sẽ tính là sai.")) submit(false, "Nộp sớm"); };
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { clearTimeout(blurTimer); away("Chuyển tab / ứng dụng khác"); } else back(); });
  window.addEventListener("blur", function () { clearTimeout(blurTimer); blurTimer = setTimeout(function () { if (document.visibilityState === "visible" && !document.hasFocus()) away("Rời khỏi cửa sổ luyện tập"); }, 700); });
  window.addEventListener("focus", function () { clearTimeout(blurTimer); if (document.visibilityState === "visible") back(); });
  window.addEventListener("beforeunload", function (e) { if (S && S.phase === "run") { persist(); e.preventDefault(); e.returnValue = "Bạn đang luyện tập."; return e.returnValue; } });
  ["copy", "cut", "paste", "contextmenu"].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (!S || S.phase !== "run") return; e.preventDefault(); if (ev === "paste") { logEv("blocked_paste", "Thử dán"); U.toast("Không được dán trong khi luyện tập."); } }, true);
  });

  /* ---------- khởi động ---------- */
  var saved = load(SK);
  if (saved && saved.phase === "run") { S = saved; stu = S.student; if (Date.now() >= S.deadline) { enterRun(); autoSubmit("Hết thời gian luyện tập"); } else { enterRun(); registerLeave("Tải lại / mở lại trang"); } }
  else if (saved && saved.phase === "voided") { localStorage.removeItem(SK); show("scr-info"); }
  else if (saved && saved.phase === "submitting") { S = saved; stu = S.student; submitting = true; send(); }
  else show("scr-info");
})();
