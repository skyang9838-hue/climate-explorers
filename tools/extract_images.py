# -*- coding: utf-8 -*-
"""작성본 hwpx 안의 BMP 9장을 웹용 이미지로 변환한다.

기후 그래프 3장은 눈금 글자가 살아야 하므로 PNG(무손실), 사진 6장은 JPEG로 줄인다.
결과는 tools/out/ 에 저장하고, src/data.html 에 base64로 박아 넣는다.
"""
import base64
import io
import os
import zipfile

from PIL import Image

HWPX = os.path.join(os.path.dirname(__file__), "..", "..", "평가 연수 산출물_작성본.hwpx")
OUT = os.path.join(os.path.dirname(__file__), "out")
DATA_HTML = os.path.join(os.path.dirname(__file__), "..", "src", "data.html")

# BinData 이름 -> (키, 기대 크기, 종류)
# 기대 크기는 hwpx 표에서 확인한 값. 어긋나면 자료가 바뀐 것이므로 멈춘다.
SPEC = [
    ("image1.bmp", "head_ga",  (174, 113), "photo"),
    ("image2.bmp", "head_na",  (271, 167), "photo"),
    ("image3.bmp", "head_da",  (909, 512), "photo"),
    ("image4.bmp", "graph_ga", (639, 708), "graph"),
    ("image5.bmp", "graph_na", (595, 677), "graph"),
    ("image6.bmp", "graph_da", (689, 773), "graph"),
    ("image7.bmp", "life_ga",  (750, 500), "photo"),
    ("image8.bmp", "life_na",  (243, 160), "photo"),
    ("image9.bmp", "life_da",  (507, 355), "photo"),
]

PHOTO_MAX = 800
JPEG_Q = 82


def main():
    os.makedirs(OUT, exist_ok=True)
    zf = zipfile.ZipFile(HWPX)
    uris = {}
    total = 0
    print("%-10s %-9s %-11s %-6s %10s" % ("key", "kind", "size", "fmt", "bytes"))
    print("-" * 52)
    for name, key, expect, kind in SPEC:
        raw = zf.read("BinData/" + name)
        im = Image.open(io.BytesIO(raw))
        if im.size != expect:
            raise SystemExit(
                "크기 불일치: %s 는 %s 여야 하는데 %s 다. 자료가 바뀌었는지 확인할 것."
                % (name, expect, im.size)
            )
        buf = io.BytesIO()
        if kind == "graph":
            im.convert("RGB").save(buf, "PNG", optimize=True)
            ext, mime = "png", "image/png"
        else:
            im = im.convert("RGB")
            im.thumbnail((PHOTO_MAX, PHOTO_MAX), Image.LANCZOS)
            im.save(buf, "JPEG", quality=JPEG_Q, optimize=True, progressive=True)
            ext, mime = "jpg", "image/jpeg"
        data = buf.getvalue()
        total += len(data)
        with open(os.path.join(OUT, key + "." + ext), "wb") as fp:
            fp.write(data)
        uris[key] = "data:%s;base64,%s" % (mime, base64.b64encode(data).decode("ascii"))
        print("%-10s %-9s %-11s %-6s %10d" % (key, kind, "%dx%d" % im.size, ext, len(data)))

    print("-" * 52)
    print("원본 합계 %.1f KB -> 변환 합계 %.1f KB" % (
        sum(zf.getinfo("BinData/" + s[0]).file_size for s in SPEC) / 1024.0,
        total / 1024.0))

    lines = ["<script>", "// 자료 1 이미지. extract_images.py 가 생성한다. 직접 고치지 말 것.", "var IMG = {"]
    for key in [s[1] for s in SPEC]:
        lines.append('  "%s": "%s",' % (key, uris[key]))
    lines.append("};", )
    lines.append("</script>")
    with open(DATA_HTML, "w", encoding="utf-8") as fp:
        fp.write("\n".join(lines))
    size = os.path.getsize(DATA_HTML)
    print("data.html %.1f KB (base64)" % (size / 1024.0))
    if size > 1_400_000:
        print("!! 목표(800KB 내외)를 크게 넘었다. 그래프 양자화를 검토할 것.")


if __name__ == "__main__":
    main()
