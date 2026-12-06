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
