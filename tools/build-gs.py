#!/usr/bin/env python3
"""Tạo dist/Code.gs cho Trang GV Hub (Google Apps Script) – một file duy nhất.

Ghép: apps-script/hub.js + trang GV (dashboard.html + css + js) + các ứng dụng + bộ chấm.
Đáp án lấy từ thư mục private/ (KHÔNG đưa lên GitHub).
    python3 tools/build-gs.py
"""
import json, pathlib, re, subprocess

root = pathlib.Path(__file__).resolve().parent.parent
def rd(p): return (root / p).read_text(encoding="utf-8")

def js_object(src, var):
    """Đọc object JS (window.X = {...}) bằng node để chuyển sang JSON."""
    code = "global.window={};" + src + f";process.stdout.write(JSON.stringify(window.{var}))"
    return json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)

# ---------- các ứng dụng gắn sẵn ----------
exam = js_object(rd("js/exam-data.js"), "EXAM")
key = js_object(rd("private/w2-geography.key.js"), "ANSWER_KEY")
apps = {
    exam["id"]: {
        "id": exam["id"], "name": "[Nâng cao] Biên dịch – " + exam["title"], "type": "translation",
        "url": "https://lehangvp.github.io/bien-dich-week-2/",
        "durationMin": 150, "passMark": 6.0, "showKeyOnlyWhenPassed": True,
        "exam": exam, "key": key,
    }
}

# ---------- các chuỗi bài từ vựng (đạt passMark mới mở bài tiếp) ----------
import importlib.util, math
def build_vocab(src, app_id, title, name, folder, pass_mark, max_leaves):
    spec = importlib.util.spec_from_file_location(app_id, root / src)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    lessons, vkey = [], {}
    for lid, ltitle, desc, items in mod.LESSONS:
        pub = []
        for i, (typ, prompt, opts, ans, hint, expl) in enumerate(items, 1):
            iid = f"{lid}-{i:02d}"
            q = {"id": iid, "type": typ, "prompt": prompt}
            if opts:
                assert ans[0] in opts, (iid, ans)
                q["options"] = opts
            if hint: q["hint"] = hint
            pub.append(q)
            vkey[iid] = {"answers": ans, "explain": expl}
        secs = sum(45 if q["type"] == "mcq" else 75 for q in pub)
        lessons.append({"id": lid, "title": ltitle, "desc": desc, "durationMin": int(math.ceil(secs / 60 / 5) * 5), "items": pub})
    vexam = {"id": app_id, "title": title, "passMark": pass_mark, "maxLeaves": max_leaves, "lessons": lessons}
    apps[app_id] = {"id": app_id, "name": name, "type": "vocab", "url": "https://lehangvp.github.io/bien-dich-week-2/" + folder + "/",
        "passMark": pass_mark, "maxLeaves": max_leaves, "showKeyOnlyWhenPassed": True, "exam": vexam, "key": vkey}
    (root / folder).mkdir(exist_ok=True)
    (root / folder / "vocab-data.js").write_text(
        "/* Đề từ vựng – KHÔNG có đáp án (đáp án nằm trong GV Hub). Tự sinh bởi tools/build-gs.py */\nwindow.EXAM = "
        + json.dumps(vexam, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")

# ---------- LUYỆN TẬP nhiều dạng bài (thẻ, ghép cặp, trắc nghiệm, đúng/sai, điền từ, viết, sắp xếp) ----------
VER = "15"
def is_en(x): return not re.search(r"[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]", x, re.I)
def practice_from_test(src):
    spec = importlib.util.spec_from_file_location("p" + str(abs(hash(src))), root / src)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    out = []
    for lid, ltitle, desc, items in mod.LESSONS:
        pairs, mcq, gaps, typed = [], [], [], []
        for typ, prompt, opts, ans, hint, expl in items:
            if typ == "mcq":
                short = len(prompt) <= 60 and len(ans[0]) <= 80 and not re.search(r"[:?]\s*$|___|nên dịch|là:|Câu nào|Từ nào|Cách", prompt)
                if short: pairs.append({"t": prompt, "m": ans[0], "tl": "en" if is_en(prompt) else "vi", "note": expl})
                mcq.append({"p": prompt, "o": opts, "a": ans[0], "x": expl})
            elif "___" in prompt and not re.search(r"\([A-Z]{3,}\)", prompt):
                gaps.append({"p": prompt, "a": ans, "x": expl})
            else:
                typed.append({"p": prompt, "a": ans, "h": hint if hint and "_" in hint else "", "x": expl})
        seen = {x["t"].lower() for x in pairs}
        for typ, prompt, opts, ans, hint, expl in items:      # cặp lấy từ lời giải thích dạng "A = B"
            for part in re.split(r";\s*|\.\s+", expl or ""):
                mt = re.match(r"^\s*([^=()]{2,45}?)\s*=\s*([^=]{2,70}?)\s*\.?\s*$", part)
                if mt and mt.group(1).lower() not in seen and "/" not in mt.group(1):
                    t, m2 = mt.group(1).strip(" “”\"'"), mt.group(2).strip(" “”\"'")
                    seen.add(t.lower()); pairs.append({"t": t, "m": m2, "tl": "en" if is_en(t) else "vi", "note": ""})
        out.append({"id": lid, "title": ltitle, "desc": desc, "pairs": pairs, "mcq": mcq, "gaps": gaps, "typed": typed})
    return out
def write_practice(app_id, title, name, folder, lessons, pass_mark, minutes, page):
    for l in lessons: l["durationMin"] = l.get("durationMin") or minutes
    ex = {"id": app_id, "title": title, "passMark": pass_mark, "maxLeaves": 5, "lessons": lessons}
    apps[app_id] = {"id": app_id, "name": name, "type": "practice", "url": "https://lehangvp.github.io/bien-dich-week-2/" + folder + "/",
                    "passMark": pass_mark, "maxLeaves": 5, "exam": ex, "key": {}}
    (root / folder).mkdir(parents=True, exist_ok=True)
    (root / folder / "vocab-data.js").write_text("/* Dữ liệu luyện tập – tự sinh bởi tools/build-gs.py */\nwindow.EXAM = " + json.dumps(ex, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    html = rd("tools/practice_template.html")
    for k, v in page.items(): html = html.replace("{{" + k + "}}", v)
    (root / folder / "index.html").write_text(html.replace("{{V}}", VER), encoding="utf-8")

ADV_SUB = "Biên dịch tiếng Anh nâng cao · Advanced English Translation"
write_practice("W23-VOCAB", "Weeks 2 & 3 – The Earth and its Belongings", "[Nâng cao] Luyện từ vựng W2&3 – 6 bài (đạt 60%)", "tu-vung-w23",
    practice_from_test("private/w23_vocab_source.py"), 6.0, 45,
    {"TITLE": "Luyện từ vựng Weeks 2 & 3 – Biên dịch tiếng Anh nâng cao", "ROOT": "../", "LOGO": "V", "HEAD": "Luyện từ vựng & Collocation – Weeks 2 & 3",
     "SUB": ADV_SUB, "INTRO": "6 bài luyện từ vựng, cụm từ và collocation của Weeks 2 & 3 bằng nhiều dạng bài. Đạt 60% mới mở bài tiếp theo.",
     "BACK": "../w4-15/", "BACKTXT": "Trang Biên dịch tiếng Anh nâng cao"})
write_practice("VOCAB-W2-15", "Từ vựng & cấu trúc dịch theo tuần – Tuần 2 đến 15", "[Nâng cao] Luyện từ vựng theo tuần 2–15 – 7 bài (đạt 60%)", "tu-vung-theo-tuan",
    practice_from_test("private/w415_vocab_source.py"), 6.0, 45,
    {"TITLE": "Luyện từ vựng theo tuần – Biên dịch tiếng Anh nâng cao", "ROOT": "../", "LOGO": "V", "HEAD": "Luyện từ vựng & cấu trúc dịch theo tuần",
     "SUB": ADV_SUB, "INTRO": "7 bài luyện, mỗi bài ứng với một tuần học (Tuần 2–3, 4–6, 8, 9–10, 11, 13, 14–15), gồm nhiều dạng: thẻ ghi nhớ, ghép cặp, trắc nghiệm, đúng/sai, điền từ, nhớ & viết, sắp xếp. Đạt 60% mới mở bài tiếp theo.",
     "BACK": "../w4-15/", "BACKTXT": "Trang Biên dịch tiếng Anh nâng cao"})

# ---------- WEB BIÊN DỊCH TIẾNG ANH (Module 3–8) ----------
BD = "bien-dich-tieng-anh"
MODS = json.loads(rd("private/modules_parsed.json"))
MOD_TITLE = {3: "Understanding the Text: History", 4: "Translation of Paraphrasing: Languages", 5: "Dealing with Ambiguous Translation: Literary Texts",
             6: "Translation of Metaphors & Cultural Terms: Culture & Beliefs", 7: "Translation of English Collocations & Idioms: Art & Art Works",
             8: "Machine & Computer-Assisted Translation: Socio-economics"}
PART_TITLE = {3: ["History of the United States", "Trận Chương Dương"], 4: ["Esperanto", "Tiếng Việt"], 5: ["An Occurrence at Owl Creek Bridge", "Mắt biếc"],
              6: ["Music in Britain", "British Superstitions", "Diều sáo Việt Nam bay xa", "Chùa Dâu"],
              7: ["Art", "Popular Dance", "Nghệ thuật cắm hoa Nhật Bản", "Thư pháp"], 8: ["Typical American Family Structure", "Tản mạn Ngày Gia đình Việt Nam"]}
def sentences(text): return [x.strip() for x in re.split(r"(?<=[.!?])\s+", text) if x.strip()]
bd_lessons, bd_index = [], []
(root / BD / "data").mkdir(parents=True, exist_ok=True)
for m in MODS:
    n = m["n"]; mid = "BD-M%02d" % n
    texts, key, tnotes, pairs, gaps = [], {}, {}, [], []
    for k, part in enumerate(m["parts"], 1):
        tid = "T%d" % k; segs = []
        for a, b2 in part["rows"]:
            sid = "%s-%02d" % (tid, len(segs) + 1); segs.append({"id": sid, "text": a}); key[sid] = b2
        dirl = "Anh → Việt" if part["dir"] == "en-vi" else "Việt → Anh"
        texts.append({"id": tid, "title": "Text %d (%s): %s" % (k, dirl, PART_TITLE[n][k - 1]), "direction": part["dir"], "segments": segs})
        tnotes[tid] = part["note"]
        en_sents = [x for a, b2 in part["rows"] for x in sentences(a if part["dir"] == "en-vi" else b2)]
        for t, mm in part["vocab"]:
            t = re.sub(r"^\d+\.\s*", "", t).strip(); mm = mm.strip()
            tl = "en" if part["dir"] == "en-vi" else "vi"
            pairs.append({"t": t, "m": mm, "tl": tl})
            e = t if tl == "en" else mm
            if re.search(r"[…/(]", e) or len(e) < 3: continue
            for sen in en_sents:
                mt = re.search(r"\b" + re.escape(e) + r"\b", sen, re.I)
                if mt and 6 <= len(sen.split()) <= 38:
                    gaps.append({"p": sen[:mt.start()] + "___" + sen[mt.end():], "a": [mt.group(0)], "x": (mm if tl == "en" else t)}); break
    exam = {"id": mid, "title": "Module %d – %s" % (n, MOD_TITLE[n]), "subtitle": "English Translation · Translation Practice", "durationMin": 120, "texts": texts}
    apps[mid] = {"id": mid, "name": "[Biên dịch TA] Module %d – %s" % (n, MOD_TITLE[n]), "type": "translation",
        "url": "https://lehangvp.github.io/bien-dich-week-2/%s/lam-bai.html?w=%s" % (BD, mid), "durationMin": 120, "passMark": 6.0,
        "showKeyOnlyWhenPassed": True, "exam": exam, "key": key, "teacherNotes": tnotes, "markingGuide": "\n".join(m["marking"])}
    (root / BD / "data" / (mid + ".js")).write_text("/* Đề %s – chỉ văn bản nguồn, KHÔNG có đáp án */\nwindow.EXAM = %s;\n" % (mid, json.dumps(exam, ensure_ascii=False, indent=1)), encoding="utf-8")
    bd_index.append({"id": mid, "n": n, "title": MOD_TITLE[n], "texts": [{"title": t["title"], "n": len(t["segments"])} for t in texts]})
    bd_lessons.append({"id": "L%d" % (len(bd_lessons) + 1), "title": "Bài %d – Module %d: %s" % (len(bd_lessons) + 1, n, MOD_TITLE[n]),
        "desc": "%d từ/cụm từ trong bảng Vocabulary của %s." % (len(pairs), " & ".join(PART_TITLE[n])), "durationMin": 40 if len(pairs) <= 30 else 50,
        "pairs": pairs, "mcq": [], "gaps": gaps[:12], "typed": []})
(root / BD / "data" / "modules.js").write_text("window.MODULES = " + json.dumps(bd_index, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
write_practice("BD-VOCAB", "Biên dịch tiếng Anh – Luyện từ vựng Module 3–8", "[Biên dịch TA] Luyện từ vựng Module 3–8 – 6 bài (đạt 60%)", BD + "/tu-vung",
    bd_lessons, 6.0, 40,
    {"TITLE": "Luyện từ vựng Module 3–8 – Biên dịch tiếng Anh", "ROOT": "../../", "LOGO": "V", "HEAD": "Luyện từ vựng – Module 3 đến 8",
     "SUB": "Biên dịch tiếng Anh · English Translation", "INTRO": "6 bài luyện, mỗi bài là bảng Vocabulary của một Module (Module 3–8), gồm nhiều dạng: thẻ ghi nhớ, ghép cặp, trắc nghiệm, đúng/sai, điền từ trong câu của bài đọc, nhớ & viết, sắp xếp. Đạt 60% mới mở bài tiếp theo.",
     "BACK": "../", "BACKTXT": "Trang Biên dịch tiếng Anh"})

# ---------- bài dịch theo tuần W4–15 (mỗi tuần một ứng dụng, 150 phút, đạt 6.0) ----------
w415 = json.loads(rd("private/w415_parsed.json"))
TITLES = {
 "W04-06": ["The Vikings Wayfaring Way", "Nhận diện một “cuộc xâm lăng văn hóa” kiểu mới"],
 "W08": ["Limitation of Liability and Disclaimer of Warranties", "Hợp đồng thuê nhà"],
 "W09-10": ["The Rise of the Novel", "Phong trào Thơ mới – dấu ấn đặc biệt trong dòng chảy văn học Việt Nam"],
 "W11": ["54 Great Examples of Modern-Day Neologisms", "Một số từ lóng “hot” giới trẻ Việt Nam hay dùng"],
 "W13": ["General Precautions & Recommendations", "Cấu tạo máy giặt cửa trên và cửa ngang"],
 "W14-15": ["Marriage in Britain", "Baptism", "Vùng văn hóa đồng bằng Bắc Bộ"],
}
THEMES = {"CULTURE [1]": "Culture [1]", "BUSINESS CONTRACTS": "Business Contracts", "HISTORY OF LITERATURE": "History of Literature",
          "HOW THE WORLD SAYS TODAY": "How the World Says Today", "MACHINES OF SOME TYPES": "Machines of Some Types", "CULTURE [2]": "Culture [2]"}
marking = "\n".join(w415["marking"])
week_index = []
(root / "w4-15/data").mkdir(parents=True, exist_ok=True)
for w in w415["weeks"]:
    nums = [int(n) for n in w["weeks"]]
    wid = "W%02d" % nums[0] + ("-%02d" % nums[-1] if len(nums) > 1 else "")
    label = "Tuần " + (", ".join(str(n) for n in nums[:-1]) + " & " + str(nums[-1]) if len(nums) > 1 else str(nums[0]))
    theme = THEMES.get(w["theme"], w["theme"])
    texts, key, tnotes = [], {}, {}
    for k, part in enumerate(w["parts"], 1):
        tid = "T%d" % k
        segs, last = [], None
        for a, b in part["rows"]:
            if a.startswith("★"):
                key[last] += "\n\n" + a
                continue
            last = "%s-%02d" % (tid, len(segs) + 1)
            segs.append({"id": last, "text": a})
            key[last] = b
        dirl = "Anh → Việt" if part["dir"] == "en-vi" else "Việt → Anh"
        texts.append({"id": tid, "title": "Text %d (%s): %s" % (k, dirl, TITLES[wid][k - 1]), "direction": part["dir"], "segments": segs})
        tnotes[tid] = part["note"]
    exam = {"id": wid, "title": label + " – " + theme, "subtitle": "Advanced English Translation · Translation Practice", "durationMin": 150, "texts": texts}
    apps[wid] = {"id": wid, "name": "[Nâng cao] Biên dịch " + label + " – " + theme, "type": "translation",
        "url": "https://lehangvp.github.io/bien-dich-week-2/w4-15/lam-bai.html?w=" + wid,
        "durationMin": 150, "passMark": 6.0, "showKeyOnlyWhenPassed": True, "exam": exam, "key": key,
        "teacherNotes": tnotes, "markingGuide": marking}
    (root / ("w4-15/data/%s.js" % wid)).write_text("/* Đề %s – chỉ văn bản nguồn, KHÔNG có đáp án. Tự sinh bởi tools/build-gs.py */\nwindow.EXAM = %s;\n"
        % (wid, json.dumps(exam, ensure_ascii=False, indent=1)), encoding="utf-8")
    week_index.append({"id": wid, "label": label, "theme": theme, "texts": [{"title": t["title"], "n": len(t["segments"]),
        "words": sum(len(s["text"].split()) for s in t["segments"])} for t in texts]})
(root / "w4-15/data/weeks.js").write_text("window.WEEKS = " + json.dumps(week_index, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")

# ---------- trang giảng viên ----------
html = rd("apps-script/dashboard.html")
html = html.replace("{{CSS}}", rd("css/style.css")).replace("{{GRADER}}", rd("js/grader.js")) \
           .replace("{{COMMON}}", rd("js/common.js")).replace("{{DASH}}", rd("apps-script/dashboard.js"))

cfg = json.loads(rd("private/hub-config.json"))
out = "\n\n".join([
    "/* GV HUB – file tự sinh bởi tools/build-gs.py. Dán TOÀN BỘ vào Apps Script (thay code cũ). */",
    rd("apps-script/hub.js").replace("__HUB_PASSWORD__", cfg["password"]),
    rd("apps-script/feedback.js"),
    "/* ===================== CÁC ỨNG DỤNG (có đáp án – bí mật) ===================== */",
    "var BUILTIN_APPS = " + json.dumps(apps, ensure_ascii=False, indent=1) + ";",
    "/* ===================== BỘ CHẤM ===================== */",
    rd("js/grader.js"),
    "/* ===================== GIAO DIỆN TRANG GIẢNG VIÊN ===================== */",
    "var DASHBOARD_HTML = " + json.dumps(html, ensure_ascii=False) + ";",
])
(root / "dist").mkdir(exist_ok=True)
(root / "dist/Code.gs").write_text(out, encoding="utf-8")
for a in apps.values():
    (root / f"dist/app-{a['id']}.json").write_text(json.dumps(a, ensure_ascii=False, indent=1), encoding="utf-8")
print("Đã tạo dist/Code.gs –", len(out), "ký tự")
