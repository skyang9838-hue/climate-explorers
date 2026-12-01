# server — 우리 반 사본 시트에 붙는 Apps Script

- `Code.js` — 저장 서버. 게임(GitHub Pages)이 `doPost`로 `register`·`save`를 부르고, 웹 앱 주소를 브라우저로 열면 `doGet`이 "우리 반 주소"(`https://skyang9838-hue.github.io/climate-explorers/?s=<배포ID>`)를 보여 준다. `?ping`은 JSON.
- `appsscript.json` — 권한은 이 시트 하나(`spreadsheets.currentonly`). `webapp`(나로 실행 · 모든 사용자) 설정 덕에 사본에서 **배포 → 새 배포** 창이 웹 앱·나·모든 사용자로 미리 골라진다.
- 시트 탭은 `답안` 하나(A 반 | B 번호 | C~G 답 5칸 | H 상태 | I 마지막 저장 | J 최종 제출 시각 | K 최초 접속). 없으면 첫 등록 때 만든다.
- 시험: `node test/server.test.js` (가짜 GAS 위에서 Code.js를 그대로 돌림, 60명 동시 접속 포함).
- 로컬 개발: `node test/local_server.js 8787`(이 Code.js를 가짜 시트 위에 올려 POST를 받음) + `python tools/serve_web.py 8080` → `http://127.0.0.1:8080/?api=http://localhost:8787`. 통합 플레이 검사는 `node test/local_play.js`, 전부는 `npm test -- --pw <playwright 폴더>`.

## 템플릿 시트 만들 때 (메인이 할 일)

1. 새 구글 시트 「기후 탐사대 (우리 반 사본)」를 만들고 확장 프로그램 → Apps Script를 한 번 열어 스크립트를 만든다.
2. 프로젝트 설정에서 스크립트 ID를 복사해 **저장소 맨 위**에 `.clasp.json`을 만든다(깃에 안 들어감):
   `{"scriptId":"<스크립트 ID>","rootDir":"server"}`
3. 저장소 맨 위에서 `clasp push` → `Code.js`·`appsscript.json`만 올라간다(clasp는 .md를 올리지 않는다. push 뒤 편집기에서 파일이 두 개인지 확인).
4. 템플릿은 **배포하지 않는다.** 선생님이 사본을 만들어 직접 배포한다. 시트 공유는 "링크가 있는 모든 사용자 · 뷰어"로 두고 `/copy` 주소를 안내한다.

## 주의

- **새 배포를 만들면 웹 앱 주소(배포 ID)가 바뀐다.** 이미 학생에게 준 우리 반 주소가 죽는다. 코드를 고쳐 올린 뒤에는 배포 관리 → 기존 배포 편집 → 버전 "새 버전"으로 올려야 주소가 그대로다.
- 템플릿에 고친 코드를 push해도 **이미 만든 사본에는 반영되지 않는다**(사본은 따로 된 스크립트).
- 옛 `src/`(학교 탭 3개 앱, 이미 수업에 씀)와는 따로다. `src/`에 push하지 말 것.
