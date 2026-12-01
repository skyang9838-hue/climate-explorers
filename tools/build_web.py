# -*- coding: utf-8 -*-
"""옛 GAS 앱(src/)에 base64로 박혀 있던 그림·글꼴을 web/ 아래 실제 파일로 뽑는다.

  python tools/build_web.py           뽑기 (web/assets/img, web/assets/fonts, web/data.js, web/theme.css 를 새로 씀)
  python tools/build_web.py --check   뽑아 둔 파일이 src/ 의 base64와 바이트까지 같은지만 본다 (아무것도 안 씀)

src/ 는 읽기만 한다(옛 학생 주소가 쓰는 코드라 손대지 않는다).
web/index.html · web/app.js · web/style.css · web/config.js 는 손으로 고치는 파일이라 여기서 만들지 않는다.
"""
import base64
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
SRC = os.path.join(ROOT, "src")
WEB = os.path.join(ROOT, "web")
EXT = {"jpeg": "jpg", "png": "png", "woff2": "woff2"}

# theme.html 의 CSS 선택자 → 뽑을 파일 이름
THEME_FILES = {".theme-art": "spirits", ".place-art": "places", ".adventure-art": "adventure"}


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as fp:
        return fp.read()


def collect():
    """[(웹 경로, 바이트)], data.js 내용, theme.css 내용."""
    files = []

    # 1) 자료 1 그림 (data.html: var IMG = {"head_ga": "data:image/jpeg;base64,..."})
    data = read("data.html")
    img_map = []
    for key, kind, b64 in re.findall(r'"(\w+)":\s*"data:image/(jpeg|png);base64,([A-Za-z0-9+/=]+)"', data):
        rel = "assets/img/%s.%s" % (key, EXT[kind])
        files.append((rel, base64.b64decode(b64), b64))
        img_map.append((key, rel))
    if len(img_map) != 9:
        raise SystemExit("data.html 에서 그림을 %d개 찾았다. 9개여야 한다." % len(img_map))

    # 2) 테마 그림 3장 + 글꼴 (theme.html: <style>.theme-art{background-image:url("data:...")}...@font-face{...}</style>)
    theme = read("theme.html")
    css = []
    for sel, kind, b64 in re.findall(r'(\.[\w-]+)\{background-image:url\("data:image/(jpeg|png);base64,([A-Za-z0-9+/=]+)"\);\}', theme):
        rel = "assets/img/theme-%s.%s" % (THEME_FILES[sel], EXT[kind])
        files.append((rel, base64.b64decode(b64), b64))
        css.append('%s{background-image:url("%s");}' % (sel, rel))
    if len(css) != 3:
        raise SystemExit("theme.html 에서 테마 그림을 %d개 찾았다. 3개여야 한다." % len(css))
    m = re.search(r'@font-face\{font-family:Pretendard;src:url\(data:font/woff2;base64,([A-Za-z0-9+/=]+)\) format\("woff2"\);([^}]*)\}', theme)
    if not m:
        raise SystemExit("theme.html 에서 글꼴을 찾지 못했다.")
    font_rel = "assets/fonts/PretendardVariable.woff2"
    files.append((font_rel, base64.b64decode(m.group(1)), m.group(1)))
    css.append('@font-face{font-family:Pretendard;src:url("%s") format("woff2");%s}' % (font_rel, m.group(2)))

    data_js = ("// 자료 1 그림 주소. tools/build_web.py 가 만든다. 직접 고치지 말 것.\n"
               "var IMG = {\n" + "".join('  "%s": "%s",\n' % kv for kv in img_map) + "};\n")
    theme_css = ("/* 테마 그림·글꼴. tools/build_web.py 가 만든다. 직접 고치지 말 것. */\n"
                 + "\n".join(css) + "\n")
    return files, data_js, theme_css


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")   # npm(cmd)에서 PYTHONUTF8 없이 돌려도 한글이 깨지지 않게
    check = "--check" in sys.argv
    files, data_js, theme_css = collect()
    texts = [("data.js", data_js), ("theme.css", theme_css)]
    bad = 0
    for rel, raw, b64 in files:
        path = os.path.join(WEB, rel)
        if check:
            ok = os.path.exists(path) and open(path, "rb").read() == raw
        else:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as fp:
                fp.write(raw)
            ok = base64.b64encode(open(path, "rb").read()).decode("ascii") == b64   # 다시 base64로 돌려 원본과 대조
        bad += not ok
        print("%s %-40s %8.1f KB" % ("OK  " if ok else "다름", rel, len(raw) / 1024.0))
    for rel, body in texts:
        path = os.path.join(WEB, rel)
        if check:
            ok = os.path.exists(path) and open(path, encoding="utf-8").read() == body
        else:
            with open(path, "w", encoding="utf-8", newline="\n") as fp:
                fp.write(body)
            ok = True
        bad += not ok
        print("%s %s" % ("OK  " if ok else "다름", rel))
    print("-" * 62)
    if bad:
        print("src/ 와 다른 파일 %d개. python tools/build_web.py 로 다시 뽑을 것." % bad)
        return 1
    print("그림·글꼴 %d개 + data.js·theme.css 가 src/ 의 base64와 바이트까지 같다." % len(files))
    return 0


if __name__ == "__main__":
    sys.exit(main())
