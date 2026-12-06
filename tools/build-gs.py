#!/usr/bin/env python3
"""Ghép server.js + đề + đáp án + bộ chấm thành 1 file apps-script/Code.gs.
Chạy lại mỗi khi sửa js/exam-data.js, js/demo-key.js hoặc js/grader.js:
    python3 tools/build-gs.py
"""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
def rd(p): return (root / p).read_text(encoding="utf-8")
exam = re.sub(r"window\.EXAM\s*=", "var EXAM =", rd("js/exam-data.js"))
key = re.sub(r"window\.ANSWER_KEY\s*=", "var ANSWER_KEY =", rd("js/demo-key.js"))
out = "\n\n".join([
    "/* ⚠ FILE TỰ SINH bởi tools/build-gs.py – sửa ở js/*.js và apps-script/server.js rồi build lại. */",
    rd("apps-script/server.js"),
    "/* ===================== ĐỀ THI ===================== */", exam,
    "/* ===================== ĐÁP ÁN (bí mật – chỉ ở máy chủ) ===================== */", key,
    "/* ===================== BỘ CHẤM ===================== */", rd("js/grader.js"),
])
(root / "apps-script/Code.gs").write_text(out, encoding="utf-8")
print("Đã tạo apps-script/Code.gs", len(out), "ký tự")
