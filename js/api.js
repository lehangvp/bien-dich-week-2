/* =========================================================
   API – tự chọn: máy chủ Google Apps Script hoặc chế độ chạy thử.
   ========================================================= */
window.API = (function () {
  "use strict";
  var C = window.APP_CONFIG;
  var DEMO = !C.API_URL;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* ---------- máy chủ ---------- */
  function call(action, data) {
    var body = JSON.stringify(Object.assign({ action: action, appId: window.EXAM && window.EXAM.id, preview: C.PREVIEW || undefined }, data || {}));
    return fetch(C.API_URL, { method: "POST", body: body, headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow" })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error("Máy chủ đang quá tải hoặc quá thời gian xử lý"); }
        if (!j.ok) throw new Error(j.error || "Lỗi máy chủ"); return j.data;
      });
  }

  /* ---------- chế độ chạy thử (localStorage) ---------- */
  var DBK = "tp_demo_db_v1";
  function db() { try { return JSON.parse(localStorage.getItem(DBK)) || { sessions: {}, subs: [] }; } catch (e) { return { sessions: {}, subs: [] }; } }
  function save(d) { try { localStorage.setItem(DBK, JSON.stringify(d)); } catch (e) {} }
  function finalOf(r) {
    var s = (r.teacherScore !== "" && r.teacherScore != null) ? Number(r.teacherScore) : r.grading.total;
    r.finalScore = Math.round(s * 10) / 10; r.passed = r.finalScore >= C.PASS_MARK; return r;
  }
  function attachKey(r, all) {
    var c = Object.assign({}, r);
    var anyPassed = all.some(function (x) { return x.student.studentId === r.student.studentId && x.passed; });
    if (!C.SHOW_KEY_ONLY_WHEN_PASSED || anyPassed) c.key = window.ANSWER_KEY || null;
    return c;
  }

  var demo = {
    start: function (student) {
      var d = db(), id = uid(), now = new Date().toISOString();
      var prev = d.subs.filter(function (s) { return s.student.studentId === student.studentId; });
      d.sessions[id] = { student: student, startedAt: now };
      save(d);
      return Promise.resolve({ sessionId: id, startedAt: now, attemptNo: prev.length + 1,
        passedBefore: prev.some(function (s) { return s.passed; }) });
    },
    submit: function (p) {
      var d = db(), sess = d.sessions[p.sessionId] || { startedAt: p.startedAt };
      var now = new Date();
      var dur = (now - new Date(sess.startedAt)) / 60000;
      var prev = d.subs.filter(function (s) { return s.student.studentId === p.student.studentId; });
      var grading = Grader.gradeHeuristic(window.EXAM, window.ANSWER_KEY || {}, p.answers);
      var r = finalOf({ id: uid(), submittedAt: now.toISOString(), startedAt: sess.startedAt,
        durationMin: Math.round(dur * 10) / 10, late: dur > C.DURATION_MIN + 2, attemptNo: prev.length + 1,
        student: p.student, answers: p.answers, leaves: p.leaves, events: p.events,
        autoSubmitted: !!p.autoSubmitted, autoReason: p.autoReason || "", grading: grading,
        teacherScore: "", teacherComment: "" });
      d.subs.push(r); delete d.sessions[p.sessionId]; save(d);
      return new Promise(function (res) { setTimeout(function () { res(attachKey(r, d.subs)); }, 900); });
    },
    history: function (studentId, dob) {
      var d = db();
      var list = d.subs.filter(function (s) { return s.student.studentId === studentId && s.student.dob === dob; })
        .map(function (r) { return attachKey(r, d.subs); });
      return Promise.resolve(list.reverse());
    },
    teacherList: function (pw) {
      if (pw !== C.DEMO_TEACHER_PASSWORD) return Promise.reject(new Error("Sai mật khẩu"));
      return Promise.resolve(db().subs.map(function (r) {
        var c = Object.assign({}, r); delete c.answers; return c; }).reverse());
    },
    teacherDetail: function (pw, id) {
      if (pw !== C.DEMO_TEACHER_PASSWORD) return Promise.reject(new Error("Sai mật khẩu"));
      var r = db().subs.filter(function (s) { return s.id === id; })[0];
      if (!r) return Promise.reject(new Error("Không tìm thấy bài"));
      var c = Object.assign({}, r); c.key = window.ANSWER_KEY || null; return Promise.resolve(c);
    },
    teacherUpdate: function (pw, id, score, comment) {
      if (pw !== C.DEMO_TEACHER_PASSWORD) return Promise.reject(new Error("Sai mật khẩu"));
      var d = db();
      d.subs.forEach(function (s) { if (s.id === id) { s.teacherScore = score; s.teacherComment = comment; finalOf(s); } });
      save(d); return Promise.resolve(true);
    },
    teacherDelete: function (pw, id) {
      if (pw !== C.DEMO_TEACHER_PASSWORD) return Promise.reject(new Error("Sai mật khẩu"));
      var d = db(); d.subs = d.subs.filter(function (s) { return s.id !== id; }); save(d); return Promise.resolve(true);
    }
  };

  var server = {
    start: function (student) { return call("start", { student: student }); },
    submit: function (p) { return call("submit", p); },
    grade: function (id) { return call("grade", { id: id }); },
    history: function (studentId, dob) { return call("history", { studentId: studentId, dob: dob }); },
    teacherList: function (pw) { return call("teacher_list", { password: pw }); },
    teacherDetail: function (pw, id) { return call("teacher_detail", { password: pw, id: id }); },
    teacherUpdate: function (pw, id, score, comment) { return call("teacher_update", { password: pw, id: id, teacherScore: score, teacherComment: comment }); },
    teacherDelete: function (pw, id) { return call("teacher_delete", { password: pw, id: id }); }
  };

  var api = DEMO ? demo : server;
  api.DEMO = DEMO;
  return api;
})();
