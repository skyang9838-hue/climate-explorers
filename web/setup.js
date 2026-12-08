// 우리 반 게임 만들기 — 다른 선생님이 템플릿 시트 사본으로 자기 반 서버를 만드는 8단계 안내 (12/1).
// 꼬꼬의 첫 출근(sahoe-seonsul) game/src/setup.js 를 독립 페이지로 옮김. 완료 화면은 server/Code.js doGet.
// 캡처(assets/setup/*.png)는 꼬꼬 설치 화면에서 이름을 기후 탐사대로 바꾸고(i01·a1), 꼬꼬가 보이는 곳은 자르거나 흐림(a2·i03). i05는 기후판 완료 화면.
// COPY_URL 의 TEMPLATE_SHEET_ID 는 템플릿 시트를 만든 뒤 채운다(자리표시면 단추 옆에 "준비 중").
(function () {
  'use strict';
  var COPY_URL = 'https://docs.google.com/spreadsheets/d/13pojh-KRt8zKiikW6dSEe_cK-fkTlobSufV18CvpVdo/copy';
  var COPY_READY = COPY_URL.indexOf('TEMPLATE_SHEET_ID') < 0;
  var SID_RE = /^[A-Za-z0-9_-]{20,120}$/;

  var STEPS = [
    { title: '사본 만들기', img: 'i01-copy.png',
      text: '아래 단추를 누르면 새 탭이 열려요. 거기서 파란 <b>사본 만들기</b>를 눌러요.',
      note: '구글 계정으로 로그인해 주세요. <b>개인 지메일</b>도 <b>AIEP 계정</b>도 괜찮아요.',
      action: true },
    { title: 'Apps Script 열기', img: 'i02-menu.png',
      text: '복사된 시트의 위쪽 메뉴에서 <b>확장 프로그램 → Apps Script</b>를 눌러요.' },
    { title: '새 배포', img: 'i03-deploy.png',
      text: '새로 열린 화면 오른쪽 위의 <b>배포 → 새 배포</b>를 눌러요.' },
    { title: '배포하고 승인 시작', img: 'i04-dialog.png',
      text: '바꿀 것 없이 <b>배포</b>를 눌러요. 이어서 <b>액세스 승인</b> → 내 계정 선택.' },
    { title: '경고 화면 넘어가기', img: 'a1-warning.png',
      text: '<b>Advanced</b>(고급) → 맨 아래 <b>Go to … (unsafe)</b>(…(으)로 이동, 안전하지 않음)를 눌러요.',
      note: '빨간 경고가 나와도 정상이에요. 구글 심사를 받지 않은 앱이라 뜨는 화면이고, 내가 만든 사본이 <b>내 시트</b>에 쓰는 거예요. 파란 <b>BACK TO SAFETY</b>는 누르지 마세요.' },
    { title: '허용하기', img: 'a2-continue.png',
      text: '화면을 맨 아래로 내려 <b>Continue</b>(계속)를 눌러요.',
      note: '요청하는 권한은 <b>구글 시트 읽고 쓰기</b> 하나예요.' },
    { title: '웹 앱 URL 열기', img: 'a3-url.png',
      text: '“배포가 업데이트되었습니다” 창의 <b>웹 앱 URL</b>(파란 주소)을 눌러요.' },
    { title: '우리 반 주소 받기', img: 'i05-done.png',
      text: '이 화면이 나오면 끝이에요. <b>우리 반 주소</b>를 복사해 두세요.',
      note: '학생에게 그 주소 하나만 주면 돼요. 답안은 사본 시트의 <b>\'답안\'</b> 탭에 쌓여요.' }
  ];

  function actionHtml() {
    if (COPY_READY) {
      return '<p class="st-act"><a class="st-open" href="' + COPY_URL + '" target="_blank" rel="noopener">사본 만들기 열기</a></p>';
    }
    return '<p class="st-act"><a class="st-open is-off" aria-disabled="true" role="link" tabindex="-1">사본 만들기 열기</a>' +
      '<span class="st-soon">준비 중</span></p>';
  }

  // 게임 화면이 잘린 ?s= 로 이 페이지를 보냈거나(?bad), 여기에 ?s= 가 붙어 왔는데 형식이 틀린 경우
  function isBadSid() {
    var q = new URLSearchParams(location.search);
    if (q.has('bad')) return true;
    var s = q.get('s');
    return s !== null && !SID_RE.test(s);
  }

  var root = document.getElementById('setup');
  var at = 0;
  root.innerHTML =
    '<div class="setup-card">' +
    '<p class="st-kicker"><span class="st-mk" aria-hidden="true">✦</span>기후 탐사대 · 6학년 사회 서·논술형</p>' +
    '<h1>우리 반 게임 만들기</h1>' +
    '<p class="st-sub">구글 계정 1개 · 코딩 없음 · 5분쯤 · 한 번만</p>' +
    '<div class="st-info">' +
      '<p><b>서·논술형 평가예요.</b> 3문항(기후 판단 · 위도와 기온 · 기후와 생활) — 학생은 문장으로 쓰고, 선생님은 시트에서 읽고 채점해요.</p>' +
      '<p><b>종이 평가지도 있어요.</b> 문항·자료가 게임과 똑같아서, 기기가 모자라거나 인터넷이 끊기면 종이로 보면 돼요. ' +
      '<a class="st-paper" href="assets/paper/climate-test.pdf" download="기후 탐사대 서논술형 평가지.pdf" target="_blank" rel="noopener">평가지 PDF 받기</a></p>' +
    '</div>' +
    (isBadSid() ? '<p class="st-bad">주소가 잘린 것 같아요. 이미 만들었다면 우리 반 주소를 처음부터 끝까지 다시 붙여 넣어 주세요.</p>' : '') +
    '<ol class="st-dots">' + STEPS.map(function (s, i) {
      return '<li><button type="button" data-at="' + i + '" aria-label="' + (i + 1) + '단계 ' + s.title + '">' + (i + 1) + '</button></li>';
    }).join('') + '</ol>' +
    '<div class="st-body" aria-live="polite"></div>' +
    '<div class="st-nav"><button type="button" class="st-prev">← 이전</button>' +
    '<span class="st-count"></span>' +
    '<button type="button" class="st-next">다음 →</button></div>' +
    '<details class="st-have"><summary><b>이미 만든 선생님</b>은 새로 만들지 말고 우리 반 주소를 다시 찾으세요</summary>' +
    '<p>만든 시트 → <b>확장 프로그램 → Apps Script</b> → 오른쪽 위 <b>배포 → 배포 관리</b> → <b>웹 앱 URL</b>을 열면 우리 반 주소 화면이 다시 나와요.<br>' +
    '<b>새 배포</b>를 또 만들면 주소가 바뀌니, 이미 학생에게 준 주소가 있으면 배포 관리에서 찾으세요.<br>' +
    '답안은 그 시트의 <b>\'답안\'</b> 탭에서 바로 볼 수 있어요.</p></details>' +
    '<div class="st-links"><a href="./">← 둘러보기(게임 화면)</a></div>' +
    '</div>';

  function $(q) { return root.querySelector(q); }
  var body = $('.st-body'), prev = $('.st-prev'), next = $('.st-next'), count = $('.st-count');

  function draw() {
    var s = STEPS[at];
    body.innerHTML =
      '<div class="st-side"><h2><span class="st-no">' + (at + 1) + '</span>' + s.title + '</h2>' +
      '<p class="st-text">' + s.text + '</p>' +
      (s.action ? actionHtml() : '') +
      (s.note ? '<p class="st-note">' + s.note + '</p>' : '') + '</div>' +
      '<a class="st-shot" href="assets/setup/' + s.img + '?v=2" target="_blank" rel="noopener" title="눌러서 크게 보기">' +
      '<img src="assets/setup/' + s.img + '?v=2" alt="' + s.title + ' 화면"></a>';
    root.querySelectorAll('.st-dots button').forEach(function (b, i) {
      b.setAttribute('aria-current', i === at ? 'step' : 'false');
      b.classList.toggle('done', i < at);
    });
    prev.disabled = at === 0;
    next.disabled = at === STEPS.length - 1;
    count.textContent = (at + 1) + ' / ' + STEPS.length;
  }
  function go(i) { at = Math.max(0, Math.min(STEPS.length - 1, i)); draw(); }

  prev.addEventListener('click', function () { go(at - 1); });
  next.addEventListener('click', function () { go(at + 1); });
  root.querySelectorAll('.st-dots button').forEach(function (b) {
    b.addEventListener('click', function () { go(+b.dataset.at); });
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') go(at + 1);
    else if (e.key === 'ArrowLeft') go(at - 1);
  });
  draw();
})();
