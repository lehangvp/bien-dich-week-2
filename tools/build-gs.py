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

# ---------- ứng dụng từ vựng W2&3 (6 bài, đạt 80% mới mở bài tiếp) ----------
import importlib.util, math
spec = importlib.util.spec_from_file_location("w23", root / "private/w23_vocab_source.py")
w23 = importlib.util.module_from_spec(spec); spec.loader.exec_module(w23)
lessons, vkey = [], {}
for lid, title, desc, items in w23.LESSONS:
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
    lessons.append({"id": lid, "title": title, "desc": desc, "durationMin": int(math.ceil(secs / 60 / 5) * 5), "items": pub})
vexam = {"id": "W23-VOCAB", "title": "Weeks 2 & 3 – The Earth and its Belongings: Từ vựng & Collocation", "lessons": lessons}
apps[vexam["id"]] = {"id": vexam["id"], "name": "Từ vựng W2&3 – 6 bài (đạt 80% mở bài tiếp)", "type": "vocab",
    "url": "https://lehangvp.github.io/bien-dich-week-2/tu-vung-w23/", "passMark": 8.0, "maxLeaves": 3,
    "showKeyOnlyWhenPassed": True, "exam": vexam, "key": vkey}
(root / "tu-vung-w23").mkdir(exist_ok=True)
(root / "tu-vung-w23/vocab-data.js").write_text(
    "/* Đề 6 bài từ vựng – KHÔNG có đáp án (đáp án nằm trong GV Hub). Tự sinh bởi tools/build-gs.py */\nwindow.EXAM = "
    + json.dumps(vexam, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")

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
