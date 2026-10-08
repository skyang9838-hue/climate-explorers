# 세 기후 정령 — 장면 이미지

사용자가 Codex CLI 세션에 첨부한 세 기후 정령 테마(`reference-poster.png`)를 참조해 그 세션의 **image_gen 도구**로 만든 웹앱용 이미지다. 원본 첨부 포스터를 그대로 삽입한 것은 아니며, 캐릭터 특징과 색감·장소를 이어받은 글자 없는 장면으로 재구성했다.

- `climate-spirits-theme.png`: 좌측 무이/열대 숲, 중앙 리라/온대 마을, 우측 노르/냉대 숲. CSS로 각 장면을 표시한다.
- `terra-places.png`: 좌측 테라 기지, 우측 관측탑.
- `adventure-scenes.png`: 위에서부터 열대 숲 / 온대 마을 / 설원 장면, 각 정령과 모자·배낭 차림 탐험가 아이. 세로 3단 아틀라스이며, 정령 장소 세 곳의 전체화면 배경(`.adventure-art`)으로 쓴다.
- `reference-poster.png`: 사용자가 Codex 세션에 첨부한 세 기후 정령 기획 원본 포스터(정령 설정, 탐험 경로 기지→숲→마을→숲→관측탑→기지). 글자가 들어 있어 앱에는 쓰지 않는다. 일러스트를 더 만들 때 캐릭터·색감 기준으로 쓴다.
- `src/theme.html`: 위 배경 일러스트 3장을 JPEG로 바꿔 인코딩한 GAS HTML 조각(원본 PNG는 그대로 둔다). 외부 이미지 호스팅이 필요 없고, 단일 HTML 로컬 미리보기에서도 작동한다.

`python tools/build_theme.py`로 다시 임베드하고 `python tools/build_preview.py`로 미리보기를 갱신한다. 원본 파일은 수정하지 않는다.

## 생성 프롬프트

### 정령 장면

Use the last attached image (Korean three climate spirits poster) as the visual and character identity reference. Create a single web game background atlas: one wide image with THREE EXACTLY EQUAL VERTICAL PANELS side by side, no gaps, no borders. Each panel is its own complete landscape illustration. Left: lush tropical forest waterfall with the SAME adorable green leaf-eared spirit, cream belly, red hibiscus on its head, curled green tail, from reference. Center: sunny temperate European village and rolling hills, SAME tan deer/fox spirit with leafy antlers and leafy collar from reference. Right: snowy conifer forest and blue mountains with SAME fluffy white ice fox, dark blue ears, blue snowflake forehead and crystalline tail from reference. Characters fully visible, each standing centered horizontally in its own panel, lower-middle foreground. Rich clean hand-painted anime 2D RPG illustration, gentle cheerful classroom adventure, matching reference closely. Each character roughly 45 percent of panel height, with ample surrounding environment. The three panels are independently used with CSS cropping for three game scenes, so keep characters and all scene details within their respective equal thirds. NO TEXT, no letters, no UI, no labels, no infographic boxes, no sleeping inset portraits, no title, no watermark. Wide 3:1 composition if possible. Save generated image as project-consumable image.

### 기지와 관측탑

Use case: illustration-story. Project asset: a single background atlas for a gentle Korean classroom 2D climate RPG. Use the most recent generated three climate spirits image only as a style/color reference. Create a wide 2:1 image with TWO EXACTLY EQUAL SQUARE PANELS side by side, edge to edge without border or gap. LEFT panel: Terra observation base, a friendly white-and-blue rounded research building with a large blue-green globe on the roof, green lawn, flowered stone walkway, blue sky and soft clouds, welcoming adventure headquarters. RIGHT panel: a tall elegant blue-and-white observation tower on a green hill, circular glass observation deck and telescope, views of distant forests and villages beneath clouds. Rich clean hand-painted anime storybook style matching the provided spirit landscapes. Buildings entirely visible and centered with surrounding scenery. No people, no creatures, NO TEXT, no signs or labels, no UI, no watermark. These panels will be cropped separately in CSS for game chapter backgrounds. Clear readable silhouettes, cheerful sunlight, not photorealistic.

### 모험 장면

Reference image establishes the SAME three climate spirit character designs. Create ONE game background atlas consisting of THREE equal HORIZONTAL ROWS stacked top to bottom, no borders or gutters, no text. Each row is a WIDE landscape game screen, about 2.4:1 ratio. Overall portrait atlas about 0.8:1 ratio. Top row: lush tropical forest clearing, waterfall, foliage, leaf roof huts; SAME tiny green red hibiscus leaf spirit from reference and a small child explorer wearing a beige hat and blue backpack standing near center on a path. Middle row: warm temperate village plaza with orange-roof cottages, hills and trees; SAME small tan leafy-antler deer spirit and child explorer talking in center. Bottom row: snowy conifer forest clearing with wooden cabin, blue mountains; SAME small white snowflake ice fox and child explorer near center. View slightly from above like a storybook 2D RPG environment, soft hand-painted anime style, vibrant friendly colors. Characters are SMALL within environment: maximum 18% of EACH ROW height, centered horizontally around 50% and 58% width, positioned at 48% row height. Environment is the main subject, not portraits. No giant close-up faces, no UI, NO TEXT or labels. Keep lower 30% of EACH ROW quiet terrain to allow a dialogue overlay in the actual app. Show each environment as a complete independent rectangular scene.

참조 이미지로 `climate-spirits-theme.png`를 썼다.
