/**
 * 기후 탐사대 — 서버
 *
 * 6학년 사회 「세계의 기후와 다양한 생활모습」 서·논술형 평가용 웹앱.
 * 스프레드시트에 연결된(컨테이너 바인딩) 스크립트로 쓴다.
 *
 * 학교마다 탭 하나 — 탭 이름이 곧 학교 이름이다(SCHOOLS). 학생 1명 = 1행
 *   A 반 | B 번호 | C 이름 | D 1-(가) | E 1-(나) | F 1-(다) | G 2번 | H 3번
 *   I 상태 | J 마지막 저장 | K 최종 제출 시각 | L 최초 접속
 * 학교·반·번호·이름이 모두 같아야 같은 학생으로 본다.
 * 예전에 쓰던 '응답' 탭은 더 이상 읽지도 쓰지도 않는다.
 *
 * 동시 접속 설계
 *   - 탭을 만들고 행을 배정하는 register()에서만 스크립트 락을 잡는다.
 *   - saveAnswers()는 배정받은 자기 행에만 쓰므로 락이 필요 없다.
 *     (다른 학생 행을 덮어쓰지 않도록 반·번호·이름을 대조한 뒤에 쓴다.)
 */

// 시작 화면(index.html)의 학교 단추와 같은 목록이어야 한다. test/server.js가 대조한다.
var SCHOOLS = ['인천학익초등학교', '인천부곡초등학교', '인천효성남초등학교'];
var TZ = 'Asia/Seoul';
var HEADERS = ['반', '번호', '이름', '1-(가)', '1-(나)', '1-(다)', '2번', '3번',
               '상태', '마지막 저장', '최종 제출 시각', '최초 접속'];

var COL_ANSWER1 = 4;   // D
var COL_COUNT   = 8;   // D~K
var LAST_COL    = 12;  // L

/* ── 웹앱 진입점 ─────────────────────────── */

function doGet() {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('기후 탐사대')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/* ── 시트 준비 ───────────────────────────── */

/** 학교 탭을 찾고, 없으면 만든다. 락 안(register)에서만 부른다. */
function ensureSheet_(school) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(school) || ss.insertSheet(school);
  if (sh.getLastRow() > 0) {
    checkHeader_(sh, school);
    return sh;
  }
  if (sh.getMaxColumns() < LAST_COL) sh.insertColumnsAfter(sh.getMaxColumns(), LAST_COL - sh.getMaxColumns());
  sh.getRange(1, 1, 1, LAST_COL).setValues([HEADERS])
    .setFontWeight('bold').setBackground('#eef3f7');
  sh.setFrozenRows(1);
  sh.getRange(1, 1, sh.getMaxRows(), 3).setNumberFormat('@');   // 반·번호·이름은 텍스트로
  sh.setColumnWidth(1, 48);
  sh.setColumnWidth(2, 56);
  sh.setColumnWidth(3, 90);
  sh.setColumnWidth(4, 300);
  sh.setColumnWidth(5, 340);
  sh.setColumnWidth(6, 400);
  sh.setColumnWidth(7, 340);
  sh.setColumnWidth(8, 400);
  sh.setColumnWidth(9, 80);
  sh.setColumnWidth(10, 140);
  sh.setColumnWidth(11, 140);
  sh.setColumnWidth(12, 140);
  sh.getRange(1, 4, sh.getMaxRows(), 5).setWrap(true).setVerticalAlignment('top').setNumberFormat('@');
  return sh;
}

/**
 * A~L 사이에 열을 끼우거나 지우면 A1이나 L1 머리글이 밀린다. 그런 탭에 쓰면 답안이 엉뚱한 칸에 들어간다.
 * 머리글 글자만 고친 것은 막지 않는다.
 */
function checkHeader_(sh, school) {
  var head = sh.getRange(1, 1, 1, LAST_COL).getValues()[0];
  if (head[0] !== HEADERS[0] || head[LAST_COL - 1] !== HEADERS[LAST_COL - 1]) {
    throw new Error(school + ' 탭의 열 구성을 확인해 주세요.');
  }
}

function now_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
}

function norm_(v) {
  return String(v == null ? '' : v).replace(/^\s+|\s+$/g, '');
}

/** 반·번호: 숫자 1~2자리만 받고 앞의 0을 뗀다('07' → '7'). 아니면 빈 문자열. app.html의 digits()와 같은 규칙이다. */
function digits_(v) {
  v = norm_(v);
  return /^\d{1,2}$/.test(v) ? String(parseInt(v, 10)) : '';
}

/* ── 등록 / 이어쓰기 복구 ─────────────────── */

/**
 * 고른 학교 탭에서 반·번호·이름으로 행을 찾거나 새로 만든다.
 * 같은 학교·반·번호·이름으로 다시 들어오면 쓰던 답안을 돌려준다.
 */
function register(school, ban, num, name) {
  school = norm_(school);
  name = norm_(name);
  if (SCHOOLS.indexOf(school) < 0) return { ok: false, msg: '학교를 골라 주세요.' };
  if (!norm_(ban) || !norm_(num) || !name) return { ok: false, msg: '반, 번호, 이름을 모두 적어 주세요.' };
  ban = digits_(ban);
  num = digits_(num);
  if (!ban || !num) return { ok: false, msg: '반과 번호는 숫자로만 적어 주세요.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (e) {
    return { ok: false, msg: '지금 접속이 몰려 있습니다. 잠시 뒤 다시 눌러 주세요.' };
  }

  try {
    var sh = ensureSheet_(school);
    var last = sh.getLastRow();

    if (last >= 2) {
      var keys = sh.getRange(2, 1, last - 1, LAST_COL).getValues();
      for (var i = 0; i < keys.length; i++) {
        if (norm_(keys[i][0]) === ban && norm_(keys[i][1]) === num && norm_(keys[i][2]) === name) {
          return {
            ok: true,
            row: i + 2,
            answers: keys[i].slice(3, 8).map(function(v) { return String(v || ''); }),
            submitted: norm_(keys[i][8]) === '제출완료',
            submittedAt: String(keys[i][10] || '')
          };
        }
      }
    }

    var row = Math.max(last, 1) + 1;
    sh.getRange(row, 1, 1, LAST_COL).setValues([[
      ban, num, name, '', '', '', '', '', '작성중', '', '', now_()
    ]]);
    return { ok: true, row: row, answers: ['', '', '', '', ''], submitted: false, submittedAt: '' };

  } catch (e) {
    return { ok: false, msg: '기지와 연결하지 못했습니다. (' + e + ')' };
  } finally {
    lock.releaseLock();
  }
}

/* ── 답안 저장 ───────────────────────────── */

/**
 * 고른 학교 탭에서 배정받은 자기 행에만 쓴다. 반·번호·이름이 어긋나면 쓰지 않는다.
 * D~K 여덟 칸을 한 번에 기록해 쓰기 호출을 1회로 줄인다.
 */
function saveAnswers(row, school, ban, num, name, answers, isFinal) {
  school = norm_(school);
  ban = digits_(ban);
  num = digits_(num);
  name = norm_(name);
  row = Number(row);
  if (!isFinite(row) || row % 1 || row < 2) return { ok: false, msg: '자리 정보가 없습니다. 새로고침한 뒤 다시 들어와 주세요.' };
  if (!Array.isArray(answers) || answers.length !== 5) return { ok: false, msg: '새로고침한 뒤 새 탐사 화면에서 다시 들어와 주세요.' };

  try {
    // 탭은 락이 걸린 register()에서만 만든다. 여기서 탭이 없으면 잘못 온 요청이다.
    var sh = SCHOOLS.indexOf(school) < 0 ? null : SpreadsheetApp.getActive().getSheetByName(school);
    if (!sh || row > sh.getLastRow()) return { ok: false, msg: '자리 정보가 어긋났습니다. 새로고침한 뒤 다시 들어와 주세요.' };
    checkHeader_(sh, school);

    var cur = sh.getRange(row, 1, 1, LAST_COL).getValues()[0];
    if (!ban || !num || norm_(cur[0]) !== ban || norm_(cur[1]) !== num || norm_(cur[2]) !== name) {
      return { ok: false, msg: '자리 정보가 어긋났습니다. 새로고침한 뒤 다시 들어와 주세요.' };
    }

    var a = answers || [];
    var at = now_();
    var submittedAt = String(cur[10] || '');
    var status = norm_(cur[8]) === '제출완료' ? '제출완료' : '작성중';
    if (isFinal) { status = '제출완료'; submittedAt = at; }

    sh.getRange(row, COL_ANSWER1, 1, COL_COUNT).setValues([[
      String(a[0] || ''), String(a[1] || ''), String(a[2] || ''),
      String(a[3] || ''), String(a[4] || ''),
      status, at, submittedAt
    ]]);

    return { ok: true, at: at, submitted: status === '제출완료' };

  } catch (e) {
    return { ok: false, msg: '저장하지 못했습니다. (' + e + ')' };
  }
}
