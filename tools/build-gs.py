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
        "id": exam["id"], "name": "Biên dịch – " + exam["title"], "type": "translation",
        "url": "https://lehangvp.github.io/bien-dich-week-2/",
        "durationMin": 90, "passMark": 7.0, "showKeyOnlyWhenPassed": True,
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

build_vocab("private/w23_vocab_source.py", "W23-VOCAB", "Weeks 2 & 3 – The Earth and its Belongings: Từ vựng & Collocation",
            "Từ vựng W2&3 – 6 bài (đạt 80% mở bài tiếp)", "tu-vung-w23", 8.0, 3)
build_vocab("private/w415_vocab_source.py", "VOCAB-W2-15", "Từ vựng & cấu trúc dịch theo tuần – Tuần 2 đến 15",
            "Từ vựng theo tuần 2–15 – 7 bài (đạt 70% mở bài tiếp)", "tu-vung-theo-tuan", 7.0, 3)

# ---------- bài dịch theo tuần W4–15 (mỗi tuần một ứng dụng, 90 phút, đạt 7.0) ----------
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
    exam = {"id": wid, "title": label + " – " + theme, "subtitle": "Advanced English Translation · Translation Practice", "texts": texts}
    apps[wid] = {"id": wid, "name": "Biên dịch " + label + " – " + theme, "type": "translation",
        "url": "https://lehangvp.github.io/bien-dich-week-2/w4-15/lam-bai.html?w=" + wid,
        "durationMin": 90, "passMark": 7.0, "showKeyOnlyWhenPassed": True, "exam": exam, "key": key,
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
