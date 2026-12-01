# -*- coding: utf-8 -*-
"""웹앱에 박아 넣은 평가 원문이 hwpx 작성본과 같은지 대조한다.

게임을 만들다가 문항·자료 문구를 건드리면 여기서 걸린다.
평가 설계를 훼손하지 않는 것이 이 프로젝트의 제1 원칙이므로, 이 검사는 매번 돌린다.

  1) web/app.js 의 평가 원문 구역(문항 prompt·조건 cond·위치 pos·생활 life·지역 name·RESOURCE_)이 hwpx 원문 안에 그대로 있는지
  2) 그 구역이 옛 GAS판 src/app.html 의 같은 구역과 글자 하나 다르지 않은지 (수업에 이미 쓴 원문 그대로 옮겼는지)

기준본 hwpx 는 구글 드라이브(2026 일지)에 있다. 다른 곳에 있으면 환경 변수 TERRA_HWPX 로 경로를 준다.
"""
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
HWPX = os.environ.get("TERRA_HWPX") or (
    "G:/내 드라이브/2026 일지/5 사이드 프로젝트/9 초등 평가 전문가 양성 연수(끝)/평가연수 산출물/평가 연수 산출물_작성본.hwpx")
APP = os.path.join(HERE, "..", "web", "app.js")
OLD = os.path.join(HERE, "..", "src", "app.html")
START, END = "1. 평가 원문", "2. 게임 껍데기"


def hwpx_text():
    root = ET.fromstring(zipfile.ZipFile(HWPX).read("Contents/section0.xml").decode("utf-8"))
    return " ".join(root.itertext())


def squash(s):
    return re.sub(r"\s+", " ", s).strip()


def section(path):
    src = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    if src.count(START) != 1 or src.count(END) != 1:
        raise SystemExit("%s 에서 평가 원문 구역 표시를 찾지 못했다." % path)
    return src[src.index(START):src.index(END)]


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")   # npm(cmd)에서 PYTHONUTF8 없이 돌려도 한글이 깨지지 않게
    if not os.path.exists(HWPX):
        print("!! 기준본 hwpx 가 없다: %s" % HWPX)
        return 1
    head = section(APP)
    origin = squash(hwpx_text())

    checks = []
    for field in ("prompt", "pos", "life", "name"):
        for m in re.finditer(field + r':\s*"([^"]+)"', head):
            checks.append((field, m.group(1)))
    for m in re.finditer(r'cond:\s*\[([^\]]+)\]', head):
        for item in re.findall(r'"([^"]+)"', m.group(1)):
            checks.append(("cond", item))
    for m in re.finditer(r'RESOURCE_\w+\s*=\s*"([^"]+)"', head):
        checks.append(("resource", m.group(1)))

    if len(checks) < 14:
        print("!! 대조 대상이 %d개뿐이다. 추출 규칙이 깨졌는지 확인할 것." % len(checks))
        return 1

    bad = 0
    for field, text in checks:
        ok = squash(text) in origin
        if not ok:
            bad += 1
        print("%s %-9s %s" % ("OK  " if ok else "다름", field, text[:64]))

    print("-" * 62)
    same_old = head == section(OLD)
    print("%s web/app.js 평가 원문 구역 == src/app.html 같은 구역 (%d자)" % ("OK  " if same_old else "다름", len(head)))
    if bad or not same_old:
        if bad:
            print("원문과 다른 문구 %d개. 평가가 훼손됐다. 반드시 고칠 것." % bad)
        if not same_old:
            print("옛 src/app.html 과 평가 원문 구역이 다르다. 반드시 고칠 것.")
        return 1
    print("대조 %d개 전부 hwpx 원문과 일치, 옛 판과도 글자 단위로 같다." % len(checks))
    return 0


if __name__ == "__main__":
    sys.exit(main())
