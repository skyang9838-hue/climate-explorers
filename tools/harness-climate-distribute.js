export const meta = {
  name: 'climate-distribute',
  description: '기후 탐사대를 꼬꼬처럼 GitHub Pages 화면 + 사본 시트 서버로 나눠 배포 가능하게 만들기',
  phases: [
    { title: 'Build', detail: '화면·서버·만들기 안내를 따로 만든다' },
    { title: 'Integrate', detail: '연결하고 끝까지 플레이 검사' },
    { title: 'Verify', detail: '세 관점 독립 검증' },
    { title: 'Fix', detail: '확인된 문제 고치고 다시 검사' },
  ],
}

const REPO = 'C:/Users/user/Desktop/vibecoding/climate-explorers'
const KK = 'C:/Users/user/Desktop/vibecoding/sahoe-seonsul'
const HWPX = 'G:/내 드라이브/2026 일지/5 사이드 프로젝트/9 초등 평가 전문가 양성 연수(끝)/평가연수 산출물/평가 연수 산출물_작성본.hwpx'
const SCRATCH = 'C:/Users/user/AppData/Local/Temp/claude/17ec2d17f39aaf16/0ec150e6-86b9-4720-bf0d-1b549440ff40/scratchpad/climate'

const CTX = `
## 배경 (모든 글은 한국어로)
저장소: ${REPO} (git 브랜치 distribute, 이미 체크아웃됨. 먼저 ${REPO}/CLAUDE.md 를 읽어라).
"기후 탐사대"는 6학년 사회 서·논술형 평가 게임이다. 지금은 Google Apps Script 하나에 화면+서버가 다 들어 있다:
- src/index.html (GAS 스크립틀릿 <?!= include('ui|data|theme|app') ?>), src/ui.html(CSS), src/data.html(자료 그림 base64, var IMG), src/theme.html(테마 그림 base64 4.9MB), src/app.html(평가 원문 + 게임 로직, google.script.run 으로 register/saveAnswers 호출, 로컬 stub 있음), src/Code.js(서버: 학교 탭별, 학교·반·번호·이름).
- tools/build_preview.py 는 스크립틀릿을 풀어 단일 파일 미리보기를 만든다. tools/verify_text.py 는 평가 원문이 한글 기준본과 같은지 대조한다(기준본 경로가 옛 위치라 고쳐야 함. 진짜 경로: ${HWPX}).
- test/ 폴더와 npm 의존성은 지워져 없다.

목표: 꼬꼬의 첫 출근(${KK}, origin/master 기준. "git -C ${KK} show origin/master:<경로>"로 읽어라 — 작업 트리는 다른 브랜치다)처럼 바꾼다.
- 게임 화면은 GitHub Pages(주소 https://skyang9838-hue.github.io/climate-explorers/)에서 정적 파일로 돈다.
- 다른 선생님은 템플릿 시트를 "사본 만들기" → 확장 프로그램 → Apps Script → 배포 → 웹 앱 URL을 열면 "우리 반 주소"(= Pages 주소 + ?s=<배포ID>)를 받는다.
- 꼬꼬 참고 파일: game/src/config.js(SID 정규식·?stub·KEEP_Q·SETUP·BAD_SID), server/Code.gs(doGet 완료 화면 welcomePage_, doPost text/plain JSON, json_, 락·flush 뒤 해제 unlock_, safe_ 수식 막기, 재시도), game/src/setup.js + game/assets/setup/*.png(8단계 안내), .github/workflows/pages.yml.

## 사용자 결정 (바꾸지 말 것)
- 학교 선택 없앰. 학생은 **반·번호만** 입력(이름 칸 없음). 같은 반·번호로 다시 들어오면 이어 쓰기.
- 선생님은 사본 시트를 직접 열어 답안을 본다(교사 화면 만들지 않음).
- 옛 src/ 와 옛 학생 주소·시트는 **손대지 않는다**(src/ 파일 수정·삭제 금지).
- **평가 원문(문항 prompt·자료·조건 cond·위치 pos·생활 life·RESOURCE_ 등)은 한 글자도 바꾸지 않는다.** 게임 대사·이야기도 학교/이름 관련 문구만 최소로 고친다.

## 공통 계약 (화면 ↔ 서버)
- 화면 설정: ?s=<배포ID>(정규식 /^[A-Za-z0-9_-]{20,120}$/) 이면 API_URL = https://script.google.com/macros/s/<ID>/exec. ?stub 이면 강제 스텁. ?s 없으면 "둘러보기": 서버 연결 없음, 스텁(localStorage)으로 플레이되고 화면 위에 "둘러보기 — 답안이 저장되지 않아요 · 우리 반 게임 만들기 →(setup.html)" 띠. ?s가 있는데 형식이 틀리면 "주소가 잘린 것 같아요" 안내. 개발용: location.hostname 이 localhost/127.0.0.1 일 때만 ?api=<http://localhost:...> 로 API_URL 덮어쓰기 허용.
- 요청: fetch POST, Content-Type 'text/plain;charset=utf-8', body = JSON 문자열. 응답 JSON.
  - {action:'register', ban, num} → {ok:true,row,answers:[5개 문자열],submitted,submittedAt} | {ok:false,msg}
  - {action:'save', row, ban, num, answers:[5개], isFinal} → {ok:true,at,submitted} | {ok:false,msg}
  - 반·번호 규칙은 지금 digits_ 와 같다(숫자 1~2자리, 앞 0 떼기). 20초 넘으면 끊고 재시도(꼬꼬처럼).
- 서버 시트: 탭 이름 '답안' 하나. 열 A 반 | B 번호 | C 1-(가) | D 1-(나) | E 1-(다) | F 2번 | G 3번 | H 상태 | I 마지막 저장 | J 최종 제출 시각 | K 최초 접속. 등록(register)만 스크립트 락, 쓰고 SpreadsheetApp.flush() 한 뒤 락 해제. save 는 자기 줄만(반·번호 대조) 락 없이. 답안 글이 = + - @ 로 시작하면 수식이 되지 않게 막기(꼬꼬 safe_ 참고).
- 서버 doGet: ?ping → JSON {ok:true}. 그 밖에는 "우리 반 주소" 완료 화면(HtmlService): ScriptApp.getService().getUrl() 에서 배포 ID를 뽑아 https://skyang9838-hue.github.io/climate-explorers/?s=<ID> 를 크게 보여 주고 복사 단추. /dev 주소면 "새 배포로 만든 웹 앱 URL을 여세요" 안내. 꼬꼬 welcomePage_ 모양·말투를 본뜨되 기후 탐사대 테마.
- 새 파일 배치: web/ (Pages로 올라갈 정적 사이트: index.html, setup.html 등, 그림은 web/assets/ 아래 파일로), server/ (Code.js, appsscript.json — webapp access ANYONE_ANONYMOUS, executeAs USER_DEPLOYING, oauthScopes 는 시트 하나만 쓰게 https://www.googleapis.com/auth/spreadsheets.currentonly 와 필요한 최소), test/.
- 도구: Python 은 PYTHONUTF8=1. Node 있음. Playwright 가 필요하면 저장소가 아니라 ${SCRATCH} 에 npm i playwright 하고 channel:'chrome' 으로 띄운다(저장소에 node_modules 만들지 말 것). 로컬 서버는 python -m http.server 대신 ThreadingHTTPServer(대기열 큰 것)를 써라.
- 커밋은 하지 마라(메인이 한다). git push 금지. clasp 명령 금지(실제 구글에 올리지 않는다).
`

const BUILD_REPORT = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' }, description: '만들거나 고친 파일' },
    checks: { type: 'array', items: { type: 'string' }, description: '직접 돌려 본 검사와 결과' },
    notes: { type: 'string', description: '다음 단계가 알아야 할 것·남은 문제' },
  },
  required: ['files', 'checks', 'notes'],
}

phase('Build')
const built = await parallel([
  () => agent(`${CTX}
## 네 일: 게임 화면 web/ 만들기 (화면 담당. server/·web/setup.* 은 다른 사람이 만든다 — 건드리지 마라)
1. src/ 를 읽고, 스크립틀릿을 풀어 web/index.html (정적) + 필요하면 web/app.js·web/style.css 등으로 나눈다. src/ 는 수정하지 말고 복사해서 쓴다.
2. data.html·theme.html 의 base64 그림을 web/assets/img/ 아래 실제 이미지 파일로 빼고 참조를 파일 주소로 바꾼다(첫 로딩을 줄이는 게 목적). 같은 그림이 같은 바이트인지 확인. 이 추출을 다시 할 수 있게 tools/build_web.py(또는 비슷한 이름)로 만든다면 좋다.
3. google.script.run 부분을 위 계약의 fetch API 로 바꾼다. 설정은 web/config.js 같은 곳에 꼬꼬처럼. 둘러보기 띠, BAD_SID 안내, ?stub, localhost 의 ?api= 덮어쓰기.
4. 시작 화면에서 학교 선택·이름 칸을 없애고 반·번호만. 학교·이름을 쓰던 표시(위쪽 막대 school-badge 등)와 저장 데이터를 정리. 시작 화면 구석에 작은 "선생님: 우리 반 게임 만들기" 링크(setup.html, 둘러보기일 때만 또는 늘).
5. tools/verify_text.py 를 web 쪽 원문 파일을 읽고 진짜 기준본 경로(${HWPX})를 쓰게 고쳐 통과시킨다. 원문이 그대로인지 src/app.html 과 새 파일의 평가 원문 구역을 diff 해서도 확인.
6. 브라우저로 둘러보기(?s 없음)와 ?stub 으로 처음부터 제출까지 실제로 플레이해 본다(Playwright). 콘솔 오류 0, 화면 폭 1366·1024·390 에서 가로 스크롤 없는지 px 로 잰다.
7. package.json 은 네가 맡는다: scripts 를 새 구조에 맞게(verify, build). devDependencies 에 playwright 넣지 말 것.`, { label: 'build:web', phase: 'Build', schema: BUILD_REPORT }),

  () => agent(`${CTX}
## 네 일: 서버 server/ 만들기 (서버 담당. web/ 는 건드리지 마라. package.json 도 건드리지 마라)
1. src/Code.js 를 바탕으로 server/Code.js 를 새로 쓴다: 계약대로 doPost(register·save), doGet(?ping JSON / 우리 반 주소 완료 화면), '답안' 탭 하나·반·번호만, 락·flush·수식 막기. 꼬꼬 server/Code.gs(origin/master)의 doGet·doPost·json_·unlock_·safe_ 를 읽고 검증된 방식을 가져온다. 탭이 없으면 첫 등록 때 만든다(머리글·열 너비·텍스트 서식·틀 고정은 옛 ensureSheet_ 처럼). 머리글이 밀렸으면 쓰지 않는 checkHeader_ 도 유지.
2. server/appsscript.json (계약대로). 템플릿 사본에서 새 배포 창이 웹 앱·나·모든 사용자로 미리 골라지게(꼬꼬 11/28 메모 참고).
3. test/server.test.js: Node 에서 SpreadsheetApp·LockService·ContentService·HtmlService·ScriptApp·Utilities 를 흉내 내는 가짜를 만들어 server/Code.js 를 vm 으로 불러 시험한다. 최소: 첫 등록·같은 반번호 이어쓰기·다른 학생 줄 덮어쓰기 거부·잘못된 row·반번호 형식·answers 5개 아님·제출 상태·수식 막기·머리글 밀림·doGet 완료 화면에 Pages 주소+ID·dev 주소 안내·ping. 그리고 가짜 학생 60명(두 반) 동시 등록·저장 흉내에서 줄이 겹치거나 사라지지 않는지(락 순서를 무작위로 섞어). node test/server.test.js 로 돌고 전부 통과시킨다.
4. server/README.md 짧게: 템플릿 만들 때 clasp push 하는 법(메인이 할 일), 새 배포를 만들면 주소가 바뀐다는 주의.`, { label: 'build:server', phase: 'Build', schema: BUILD_REPORT }),

  () => agent(`${CTX}
## 네 일: "우리 반 게임 만들기" 안내 화면 + Pages 배포 설정 (web/setup.html, web/setup.js, web/setup.css, web/assets/setup/, .github/workflows/pages.yml 만 만든다. 다른 파일은 건드리지 마라)
1. 꼬꼬 game/src/setup.js 와 그걸 띄우는 teacher.html·teacher.css(origin/master)를 읽고 web/setup.html 독립 페이지로 옮긴다. 8단계 문구는 꼬꼬와 같은 흐름(사본 만들기 → Apps Script → 새 배포 → 배포·승인 → 경고 넘어가기 → 허용 → 웹 앱 URL → 우리 반 주소). 마지막 단계 note 는 "학생에게 그 주소 하나만 주면 돼요. 답안은 사본 시트의 '답안' 탭에 쌓여요"(교사 비밀번호 없음). 계정 안내 "개인 지메일도 AIEP 계정도 괜찮아요" 유지.
2. 사본 링크는 const COPY_URL = 'https://docs.google.com/spreadsheets/d/TEMPLATE_SHEET_ID/copy' 자리표시(메인이 나중에 채움). 자리표시면 단추 옆에 작게 "준비 중" 표시가 나오게.
3. 캡처는 일단 꼬꼬 game/assets/setup/*.png 를 git show 로 web/assets/setup/ 에 복사해 쓴다(나중에 기후 탐사대 사본으로 다시 찍음 — setup.js 맨 위 주석에 적어 둠).
4. 디자인은 기후 탐사대 테마(src/ui.html 의 색·글꼴)에 맞춘다. 맨 아래 "← 둘러보기(게임 화면)" 링크(./), "이미 만든 선생님" 접기 안내(배포 관리에서 웹 앱 URL 다시 찾는 법).
5. .github/workflows/pages.yml: 꼬꼬 것을 본떠 push 마다 web/ 를 Pages 로 올린다(브랜치 main).
6. 브라우저로 setup.html 을 열어 8단계 넘김·키보드 ←→·폭 1366/390 가로 스크롤 없음·콘솔 오류 0 을 확인.`, { label: 'build:setup', phase: 'Build', schema: BUILD_REPORT }),
])

const buildSummary = JSON.stringify(built, null, 1)
log('Build 끝 — 통합 검사로')

phase('Integrate')
const integ = await agent(`${CTX}
## 네 일: 통합. 세 명이 따로 만든 결과를 한 앱으로 잇고 끝까지 검사한다.
만든 사람들의 보고:
${buildSummary}

1. web/ 화면이 server/ 계약과 정확히 맞는지(요청 필드 이름·응답 처리·오류 msg 표시) 코드로 대조하고 어긋나면 고친다.
2. test/local_server.mjs(또는 비슷한 것): server/Code.js 를 가짜 GAS(test/server.test.js 의 가짜 재사용) 위에 올려 localhost 에서 POST 를 받는 개발 서버. web/ 를 다른 포트로 띄우고 ?api=http://localhost:포트 로 처음부터 최종 제출까지 실제 플레이(Playwright). 새로고침 뒤 같은 반·번호로 이어쓰기, 서버를 잠깐 꺼서 저장 실패 띠·다시 저장, 제출 뒤 상태. 가짜 시트 내용(답안 탭)에 답이 제자리에 들어갔는지 출력해 확인.
3. 둘러보기(?s 없음)·?stub·잘린 ?s 세 경우 화면 확인. setup.html ↔ index.html 링크 왕복.
4. 모든 검사 한 번에: python tools/verify_text.py, node test/server.test.js, 플레이 스크립트를 package.json scripts.test 로 묶는다(플레이는 ${SCRATCH} 의 playwright 를 쓰게 경로를 넘기는 식).
5. 폭 1366·1024·390 에서 시작·문항·제출 화면 가로 넘침 px 로 잰다.
결과를 정직하게 보고하라(못 돌린 검사는 못 돌렸다고).`, { label: 'integrate', phase: 'Integrate', schema: BUILD_REPORT })

const FINDINGS = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          file: { type: 'string' },
          problem: { type: 'string' },
          evidence: { type: 'string', description: '직접 돌려 보거나 읽어서 확인한 근거(명령·출력·줄)' },
          fix: { type: 'string' },
        },
        required: ['severity', 'file', 'problem', 'evidence', 'fix'],
      },
    },
  },
  required: ['findings'],
}

phase('Verify')
const LENSES = [
  { key: 'faithful', p: `관점: 옛 앱과의 동일성·평가 원문. tools/build_preview.py 로 옛 src 미리보기를 ${SCRATCH}/legacy 에 만들어(출력 경로를 바꿔 실행하거나 같은 로직을 따로 돌려서, 저장소에 test/preview.html 을 남기지 말 것) 새 web/ 와 나란히 띄우고, 평가 원문·자료 그림·문항 순서·정령 대사·저장 표시가 학교·이름 관련 말고는 똑같은지 텍스트와 화면으로 비교. 그림이 하나라도 빠지거나 깨졌는지(naturalWidth 0) 모든 장면에서. 학교·이름 흔적이 화면·코드에 남았는지.` },
  { key: 'server', p: `관점: 서버 견고성. 실제 GAS 런타임과 가짜의 차이로 실서버에서만 터질 것(예: doPost e.postData.contents, ContentService 리디렉트·CORS, HtmlService 완료 화면 XFrame, getUrl 이 /dev 를 돌려주는 경우, 락 타임아웃, 시트 행 수 부족, 숫자로 바뀌는 반 '07', appsscript.json 스코프가 currentonly 일 때 사본에서 getActive 동작). 동시 60명 시험이 진짜 경쟁을 흉내 내는지. 다른 학생 줄을 덮을 수 있는 경로. 화면의 재시도가 같은 학생을 두 줄로 등록할 수 있는지.` },
  { key: 'teacher', p: `관점: 처음 쓰는 다른 학교 선생님. setup.html 8단계를 따라가며 막힐 곳, 서버 완료 화면(doGet HTML 을 파일로 뽑아 브라우저로 열어 봄)의 주소가 Pages 주소+?s 로 맞는지, 둘러보기 띠 문구, 학생이 주소를 잘라 붙였을 때, 폰(390px)에서 학생 화면, Pages 워크플로가 web/ 만 올리고 경로(상대 주소·대소문자)가 GitHub Pages 하위 경로 /climate-explorers/ 에서 깨지지 않는지(로컬에서 /climate-explorers/ 하위 경로로 띄워 확인).` },
]
const reviews = await parallel(LENSES.map(l => () => agent(`${CTX}
## 네 일: 독립 검증 (고치지 말고 찾기만. 파일 수정 금지)
${l.p}
직접 실행·측정해서 근거가 있는 문제만 보고하라. 추측은 빼라. 문제 없으면 빈 배열.`, { label: `verify:${l.key}`, phase: 'Verify', schema: FINDINGS })))

const all = reviews.filter(Boolean).flatMap(r => r.findings)
log(`검증 지적 ${all.length}개`)

phase('Fix')
let fixed = null
if (all.length) {
  fixed = await agent(`${CTX}
## 네 일: 검증 지적 고치기
지적 목록:
${JSON.stringify(all, null, 1)}

각 지적을 직접 재현해 보고 진짜면 고친다(가짜거나 사용자 결정과 어긋나면 고치지 말고 이유를 적는다). 다 고친 뒤 package.json 의 test 전체(verify_text·server.test·플레이)를 다시 돌려 통과시킨다. 보고의 notes 에 지적별 처리(고침/안 고침+이유)를 적어라.`, { label: 'fix', phase: 'Fix', schema: BUILD_REPORT })
}

return { built, integ, findings: all, fixed }
