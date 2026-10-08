"""Embed project artwork for GAS and standalone file:// preview; no external URLs.
Source PNGs are re-encoded to JPEG (quality=85) on the way in to keep theme.html small; assets/ originals are untouched."""
import base64
from io import BytesIO
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
rules = []
for filename, selector in [('climate-spirits-theme.png', '.theme-art'), ('terra-places.png', '.place-art'), ('adventure-scenes.png', '.adventure-art')]:
    path = ROOT / 'assets' / filename
    if path.exists():
        buf = BytesIO()
        Image.open(path).convert('RGB').save(buf, format='JPEG', quality=85, optimize=True, progressive=True)
        encoded = base64.b64encode(buf.getvalue()).decode('ascii')
        rules.append(selector + '{background-image:url("data:image/jpeg;base64,' + encoded + '");}')
font = base64.b64encode((ROOT / 'assets/fonts/PretendardVariable.woff2').read_bytes()).decode('ascii')
rules.append('@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,' + font + ') format("woff2");font-weight:45 920;font-style:normal;font-display:swap;}')
(ROOT / 'src' / 'theme.html').write_text('<style>' + ''.join(rules) + '</style>\n', encoding='utf-8')
print('Embedded theme assets:', len(rules))
