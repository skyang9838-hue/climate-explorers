# -*- coding: utf-8 -*-
"""GAS 스크립틀릿을 풀어 브라우저에서 바로 열리는 단일 파일을 만든다.

test/preview.html 은 검증 전용이다. 배포되는 것은 src/ 쪽이다.
"""
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "src")
OUT = os.path.join(HERE, "..", "test", "preview.html")


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as fp:
        return fp.read()


def main():
    html = read("index.html")
    for part in ("ui", "data", "theme", "app"):
        body = read(part + ".html")
        pattern = re.compile(r"<\?!=\s*include\('" + part + r"'\);?\s*\?>")
        html, n = pattern.subn(lambda m: body, html)
        if n != 1:
            raise SystemExit("include('%s') 자리를 %d개 찾았다. 1개여야 한다." % (part, n))

    doc = "<!doctype html>\n<html lang=\"ko\">\n<head>\n" + html + "\n</html>\n"
    with open(OUT, "w", encoding="utf-8") as fp:
        fp.write(doc)
    print("preview.html %.1f KB" % (os.path.getsize(OUT) / 1024.0))


if __name__ == "__main__":
    main()
