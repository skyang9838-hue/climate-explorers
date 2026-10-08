# -*- coding: utf-8 -*-
"""웹앱에 박아 넣은 평가 원문이 hwpx 작성본과 같은지 대조한다.

게임을 만들다가 문항·자료 문구를 건드리면 여기서 걸린다.
평가 설계를 훼손하지 않는 것이 이 프로젝트의 제1 원칙이므로, 이 검사는 매번 돌린다.
"""
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
HWPX = os.path.join(HERE, "..", "..", "평가 연수 산출물_작성본.hwpx")
APP = os.path.join(HERE, "..", "src", "app.html")


def hwpx_text():
    root = ET.fromstring(zipfile.ZipFile(HWPX).read("Contents/section0.xml").decode("utf-8"))
    return " ".join(root.itertext())


def squash(s):
    return re.sub(r"\s+", " ", s).strip()


def main():
    src = open(APP, encoding="utf-8").read()
    head = src.split("2. 게임 껍데기")[0]          # 평가 원문 구역만 본다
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
    if bad:
        print("원문과 다른 문구 %d개. 평가가 훼손됐다. 반드시 고칠 것." % bad)
        return 1
    print("대조 %d개 전부 hwpx 원문과 일치." % len(checks))
    return 0


if __name__ == "__main__":
    sys.exit(main())
