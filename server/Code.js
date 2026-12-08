/**
 * 기후 탐사대 — 서버 (우리 반 사본용, 2026-12-01)
 *
 * 6학년 사회 「세계의 기후와 다양한 생활모습」 서·논술형 평가 게임의 저장 서버.
 * 게임 화면은 GitHub Pages(GAME_BASE)에 있고, 이 스크립트는 선생님이 사본으로 만든 시트에 붙어(컨테이너 바인딩)
 * 웹 앱(/exec)으로 배포된다. 옛 src/Code.js(학교 탭 3개·이름 칸)는 이미 수업에 쓴 앱이라 그대로 두고, 이 파일을 새로 썼다.
 *
 * 요청 = POST, Content-Type text/plain 에 JSON 한 덩어리 {action, ...}  (브라우저 사전 요청(CORS preflight)을 피하려고 text/plain)
 *   {action:'register', ban, num}                       → {ok:true,row,answers:[5],submitted,submittedAt,savedAt} | {ok:false,msg}
 *   {action:'save', row, ban, num, answers:[5], isFinal, seq} → {ok:true,at,submitted,row[,stale]} | {ok:false,msg}
 *     savedAt = I열(마지막 저장). 게임은 이 컴퓨터에 남은 '저장 안 된 글'이 이 시각 뒤에 만든 것일 때만 되살린다
 *       (다른 컴퓨터에서 그 뒤에 저장·제출했으면 서버 답을 쓴다).
 *     seq = '<화면 세션>:<저장 번호>'. 숨은 L열에 마지막으로 받은 seq를 적어 두고, 같은 세션의 더 옛 번호가
 *       늦게 도착하면(20초에 끊긴 요청이 GAS에서는 나중에 처리된 경우) 쓰지 않고 {ok:true, stale:true}를 돌려준다.
 * GET  = ?ping 이면 JSON {ok:true}. 그 밖에는 "우리 반 주소" 완료 화면(welcomePage_).
 *
 * 시트 탭 '답안' 하나. 학생 1명 = 1행. 반·번호가 같으면 같은 학생(이어 쓰기).
 *   A 반 | B 번호 | C 1-(가) | D 1-(나) | E 1-(다) | F 2번 | G 3번 | H 상태 | I 마지막 저장 | J 최종 제출 시각 | K 최초 접속
 *   (L = 숨은 열 '저장 번호'. 게임이 쓰는 칸이라 선생님은 볼 필요 없다)
 *
 * 동시 접속 (꼬꼬 11/28 부하 시험에서 검증한 방식)
 *   - 새 줄을 붙이는 register만 스크립트 락 안에서 쓴다. 쓰고 나서 SpreadsheetApp.flush() 한 뒤 락을 놓는다(unlock_).
 *     flush 없이 놓으면 다음 요청이 옛 getLastRow를 보고 같은 줄에 덮어쓴다.
 *   - 이미 있는 학생의 register(새로고침·이어 쓰기)는 읽기만 하므로 락 없이.
 *   - save는 자기 줄 C~L열만 고치므로 락 없이(K는 읽은 값 그대로 다시 쓴다). 받은 row의 반·번호를 대조하고, 어긋나면(선생님이 시트를 정렬했을 때 등)
 *     반·번호로 자기 줄을 다시 찾는다. 다른 학생 줄에는 절대 쓰지 않는다.
 *   - 학생 글이 = + - @ 로 시작하면 앞에 ' 를 붙여 수식이 되지 않게 한다(safe_).
 */

var TZ = 'Asia/Seoul';
var GAME_BASE = 'https://skyang9838-hue.github.io/climate-explorers/';
var SH_ANS = '답안';
var HEADERS = ['반', '번호', '1-(가)', '1-(나)', '1-(다)', '2번', '3번',
               '상태', '마지막 저장', '최종 제출 시각', '최초 접속'];
var N_ANS = 5;
var COL_ANSWER1 = 3;   // C
var COL_STATUS = 8;    // H
var COL_SAVED = 9;     // I
var COL_SUBMIT = 10;   // J
var COL_FIRST = 11;    // K
var LAST_COL = 11;
var COL_SEQ = 12;      // L (숨김) 저장 번호
var SEQ_HEADER = '저장 번호';
var ST_WORK = '작성중', ST_DONE = '제출완료';
var MAX_TEXT = 20000;  // 칸 하나 최대 글자 수 (시트 칸 한도는 5만 자)
var LOCK_MS = 18000;   // 게임은 20초 넘으면 끊고 다시 보내므로 그 안에 답한다

/* ── 웹앱 진입점 ─────────────────────────── */

/**
 * 서버 주소(/exec)를 브라우저로 열면 = 우리 반 주소 안내.
 * 다른 선생님은 사본 시트 → 웹 앱 배포 → 나온 주소를 열기만 하면 우리 반 주소를 받는다.
 * 게임은 POST만 쓰므로 GET은 이 화면 전용. ?ping 이면 JSON.
 */
function doGet(e) {
  if (e && e.parameter && 'ping' in e.parameter) return json_({ ok: true, msg: '기후 탐사대 서버가 켜져 있어요. 게임에서 POST로 부릅니다.' });
  var url = String(ScriptApp.getService().getUrl() || '');
  var m = /\/s\/([A-Za-z0-9_-]+)\/exec/.exec(url);   // /dev(테스트 배포) 주소는 학생이 못 들어온다
  var dev = !m && /\/dev(\?|$)/.test(url);
  return HtmlService.createHtmlOutput(welcomePage_(m ? m[1] : '', dev))
    .setTitle('기후 탐사대 · 우리 반 주소')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 설치 완료 화면. id는 [A-Za-z0-9_-]만 들어온다. */
function welcomePage_(id, dev) {
  var game = GAME_BASE + '?s=' + id;
  var css = 'html,body{margin:0;min-height:100%}' +
    // 꼬꼬 완료 화면처럼 밝은 그림 배경 (게임 시작 화면의 세 정령 그림, Pages에서 불러옴). 12/8 사용자: 어두운 바탕이 탁함
    'body{min-height:100vh;background:#cfe8f2 url(' + GAME_BASE + 'assets/img/theme-spirits.jpg) center 30%/cover no-repeat fixed;' +
    'font-family:Pretendard,"Malgun Gothic",sans-serif;color:#142f39;text-align:center}' +
    'main{padding:22px 16px 24px}' +
    '.badge{display:inline-flex;align-items:center;gap:8px;margin:0 0 10px;padding:6px 14px;border-radius:999px;background:rgba(16,43,52,.72);color:#fff;font-size:14px;font-weight:700}' +
    '.badge i{width:9px;height:9px;border-radius:50%;background:#efae34;display:inline-block}' +
    'h1{margin:0 0 16px;line-height:1.2;font-size:clamp(34px,6vw,54px);font-weight:800;color:#fff;letter-spacing:1px;text-shadow:0 3px 0 #1f6b5a,0 0 3px #1f6b5a,0 6px 18px rgba(0,0,0,.35)}' +
    '.card{box-sizing:border-box;width:min(660px,100%);margin:0 auto;padding:18px 22px 14px;background:rgba(255,255,255,.96);border-radius:20px;box-shadow:0 2px 6px rgba(0,0,0,.06),0 20px 50px rgba(0,0,0,.18)}' +
    'h2{margin:0 0 12px;font-size:23px;font-weight:800;color:#26704e}' +
    '.url{display:flex;gap:8px;margin-bottom:14px}' +
    'input{flex:1;min-width:0;font:inherit;font-size:14px;padding:10px 12px;border:2px solid #cfd9d2;border-radius:8px;background:#fff;color:#142f39}' +
    'button,.go{font-family:inherit;font-weight:800;cursor:pointer;text-decoration:none;white-space:nowrap}' +
    'button{font-size:16px;padding:9px 16px;border:2px solid #142f39;border-radius:8px;background:#fff;color:#142f39}' +
    '.go{display:inline-block;font-size:21px;padding:12px 36px;border-radius:10px;background:#efae34;color:#142f39;box-shadow:0 5px 0 #a8731a}' +
    '.go:active{transform:translateY(3px);box-shadow:0 2px 0 #a8731a}' +
    'ol{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 8px;padding:0}' +
    'li{flex:1 1 170px;background:#e9f3ea;border-radius:10px;padding:9px 8px 10px;font-size:13.5px;line-height:1.5;word-break:keep-all;color:#3f5b64}' +
    'li b{display:block;font-size:15.5px;color:#26704e}' +
    '.fine{margin:0;font-size:12.5px;line-height:1.6;color:#3f5b64;word-break:keep-all}';
  var body;
  if (id) {
    body = '<h2>설치 끝! 우리 반 탐사 기지가 생겼어요</h2>' +
      '<div class="url"><input id="u" readonly aria-label="우리 반 주소" value="' + game + '" onclick="this.select()">' +
      '<button type="button" onclick="var u=document.getElementById(\'u\'),b=this;u.select();try{document.execCommand(\'copy\')}catch(e){}if(navigator.clipboard)navigator.clipboard.writeText(u.value).catch(function(){});b.textContent=\'복사됨!\'">주소 복사</button></div>' +
      '<a class="go" href="' + game + '" target="_blank" rel="noopener">우리 반 게임 열기</a>' +
      '<ol><li><b>① 즐겨찾기</b>게임을 열고 Ctrl + D</li>' +
      '<li><b>② 학생에게</b>이 주소를 그대로 알려 주세요</li>' +
      '<li><b>③ 답안 보기</b>이 구글 시트의 「답안」 탭</li></ol>' +
      '<p class="fine">학생은 반·번호만 넣고 들어와요. 같은 반·번호로 다시 들어오면 쓰던 답이 이어져요.<br>' +
      '학생 답은 선생님 구글 시트에만 저장돼요. 수업 전에 없는 반(예: 9반)으로 한 번 해 보세요.<br>' +
      '서·논술형 평가라 종이 평가지도 있어요: <a href="' + GAME_BASE + 'assets/paper/climate-test.pdf" target="_blank" rel="noopener">평가지 PDF 받기</a></p>';
  } else if (dev) {
    body = '<h2>테스트 주소로 열었어요</h2>' +
      '<p class="fine">지금 주소(/dev)는 선생님만 열 수 있어서 학생이 저장하지 못해요.<br>' +
      'Apps Script에서 <b>배포 → 새 배포</b>(유형: 웹 앱, 액세스: 모든 사용자)로 만든 <b>웹 앱 URL</b>을 여세요.</p>';
  } else {
    body = '<h2>주소를 읽지 못했어요</h2>' +
      '<p class="fine">Apps Script의 배포 → 배포 관리에서 웹 앱 URL을 다시 열어 주세요.</p>';
  }
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">' +
    '<style>' + css + '</style></head><body><main><p class="badge"><i></i>6학년 사회 · 세계의 기후</p>' +
    '<h1>기후 탐사대</h1><section class="card">' + body + '</section></main></body></html>';
}

function doPost(e) {
  var body;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ ok: false, msg: '요청 형식이 맞지 않아요.' }); }
  return json_(route_(body || {}));
}

function route_(b) {
  try {
    switch (b.action) {
      case 'register': return register_(b.ban, b.num);
      case 'save':     return save_(b);
      default:         return { ok: false, msg: '알 수 없는 요청이에요.' };
    }
  } catch (err) {
    return { ok: false, msg: '기지와 연결하지 못했어요. (' + err + ')' };
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ── 작은 도구 ───────────────────────────── */

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function norm_(v) { return String(v == null ? '' : v).replace(/^\s+|\s+$/g, ''); }
/** 반·번호: 숫자 1~2자리만 받고 앞의 0을 뗀다('07' → '7'). 아니면 빈 문자열. 게임의 digits()와 같은 규칙. */
function digits_(v) { v = norm_(v); return /^\d{1,2}$/.test(v) ? String(parseInt(v, 10)) : ''; }
/** 시트가 날짜 값으로 바꿔 놓은 칸도 글자로 돌려준다. */
function txt_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm:ss') : String(v == null ? '' : v); }
function blank_() { var a = []; for (var i = 0; i < N_ANS; i++) a.push(''); return a; }
/** 학생 글이 =, +, -, @로 시작하면 시트가 수식으로 읽지 않게 앞에 ' 를 붙인다(시트에는 안 보이고 읽으면 원래 글). */
function safe_(v) {
  v = String(v == null ? '' : v);
  if (v.length > MAX_TEXT) v = v.slice(0, MAX_TEXT);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function lock_(ms) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(ms); return lock; } catch (e) { return null; }
}
/** 락을 놓기 전에 시트 쓰기를 확정한다 (꼬꼬 11/28 부하 시험: flush 없이 놓으면 다음 요청이 옛 getLastRow를 보고 같은 줄에 새 학생을 덮어씀). */
function unlock_(lock) {
  try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
}

/* ── 시트 준비 ───────────────────────────── */

/** '답안' 탭을 찾고, 없거나 비어 있으면 머리글을 넣어 만든다. 락 안(register·setup)에서만 부른다. */
function ensureSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SH_ANS) || ss.insertSheet(SH_ANS);
  if (sh.getLastRow() > 0) {
    checkHeader_(sh);
    if (sh.getMaxColumns() < COL_SEQ || norm_(sh.getRange(1, COL_SEQ).getValues()[0][0]) !== SEQ_HEADER) ensureSeqCol_(sh);
    return sh;
  }
  if (sh.getMaxColumns() < LAST_COL) sh.insertColumnsAfter(sh.getMaxColumns(), LAST_COL - sh.getMaxColumns());
  sh.getRange(1, 1, 1, LAST_COL).setValues([HEADERS])
    .setFontWeight('bold').setBackground('#eef3f7');
  sh.setFrozenRows(1);
  sh.getRange(1, 1, sh.getMaxRows(), LAST_COL).setNumberFormat('@');   // 반·번호·답·시각을 모두 글자로
  var w = [48, 56, 300, 340, 400, 340, 400, 80, 140, 140, 140];
  for (var i = 0; i < w.length; i++) sh.setColumnWidth(i + 1, w[i]);
  sh.getRange(1, COL_ANSWER1, sh.getMaxRows(), N_ANS).setWrap(true).setVerticalAlignment('top');
  ensureSeqCol_(sh);
  return sh;
}

/** 숨은 L열(저장 번호)을 준비한다. 락 안에서만. */
function ensureSeqCol_(sh) {
  if (sh.getMaxColumns() < COL_SEQ) sh.insertColumnsAfter(sh.getMaxColumns(), COL_SEQ - sh.getMaxColumns());
  sh.getRange(1, COL_SEQ).setValues([[SEQ_HEADER]]);
  sh.getRange(1, COL_SEQ, sh.getMaxRows(), 1).setNumberFormat('@');
  sh.hideColumns(COL_SEQ);
}

/** 이미 있는 '답안' 탭(없으면 null). 머리글을 확인한다. */
function existingSheet_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SH_ANS);
  if (!sh || sh.getLastRow() < 1) return null;
  checkHeader_(sh);
  return sh;
}

/**
 * A~K 사이에 열을 끼우거나 지우면 A1이나 K1 머리글이 밀린다. 그런 탭에 쓰면 답안이 엉뚱한 칸에 들어간다.
 * 머리글 글자만 고친 것은 막지 않는다.
 */
function checkHeader_(sh) {
  var head = sh.getRange(1, 1, 1, LAST_COL).getValues()[0];
  if (norm_(head[0]) !== HEADERS[0] || norm_(head[LAST_COL - 1]) !== HEADERS[LAST_COL - 1]) {
    throw new Error(SH_ANS + ' 탭의 열 구성을 확인해 주세요. (머리글 ' + HEADERS[0] + '·' + HEADERS[LAST_COL - 1] + '이 A1·K1에 있어야 해요)');
  }
}

/** 반·번호가 같은 행 번호(시트 기준). keys = 2행부터의 [반, 번호, ...]. 없으면 0. */
function findRow_(keys, ban, num) {
  for (var i = 0; i < keys.length; i++) if (digits_(keys[i][0]) === ban && digits_(keys[i][1]) === num) return i + 2;
  return 0;
}

/** 편집기에서 한 번 실행해도 되고 안 해도 된다(첫 등록 때 탭이 저절로 생긴다). */
function setup() {
  var lock = lock_(30000);
  if (!lock) throw new Error('잠시 뒤 다시 실행해 주세요.');
  try { ensureSheet_(); Logger.log('답안 탭 준비 끝'); } finally { unlock_(lock); }
}

/* ── 등록 / 이어 쓰기 ─────────────────────── */

function found_(sh, ban, num) {
  var last = sh.getLastRow();
  if (last < 2) return null;
  var rows = sh.getRange(2, 1, last - 1, LAST_COL).getValues();
  var row = findRow_(rows, ban, num);
  if (!row) return null;
  var r = rows[row - 2];
  return {
    ok: true, row: row,
    answers: r.slice(COL_ANSWER1 - 1, COL_ANSWER1 - 1 + N_ANS).map(function (v) { return txt_(v); }),
    submitted: norm_(r[COL_STATUS - 1]) === ST_DONE,
    submittedAt: txt_(r[COL_SUBMIT - 1]),
    savedAt: txt_(r[COL_SAVED - 1])
  };
}

/** 반·번호로 줄을 찾거나 맨 끝에 새로 붙인다. 같은 반·번호로 다시 들어오면 쓰던 답안을 돌려준다. */
function register_(ban, num) {
  if (!norm_(ban) || !norm_(num)) return { ok: false, msg: '반과 번호를 모두 적어 주세요.' };
  ban = digits_(ban); num = digits_(num);
  if (!ban || !num) return { ok: false, msg: '반과 번호는 숫자로만 적어 주세요.' };

  // 이미 있는 학생(새로고침·이어 쓰기)은 읽기만 하므로 락 없이
  var sh0 = existingSheet_();
  if (sh0) { var again = found_(sh0, ban, num); if (again) return again; }

  var lock = lock_(LOCK_MS);
  if (!lock) return { ok: false, msg: '지금 접속이 몰려 있어요. 잠시 뒤 다시 눌러 주세요.' };
  try {
    var sh = ensureSheet_();
    var had = found_(sh, ban, num);   // 락을 기다리는 사이 같은 번호가 먼저 들어왔으면 그 줄
    if (had) return had;
    var row = Math.max(sh.getLastRow(), 1) + 1;
    // 새 줄은 맨 끝에 붙이기만 한다. save가 락 없이 줄 번호로 쓰므로 줄을 옮기지 않는다
    sh.getRange(row, 1, 1, LAST_COL).setValues([[ban, num, '', '', '', '', '', ST_WORK, '', '', now_()]]);
    return { ok: true, row: row, answers: blank_(), submitted: false, submittedAt: '', savedAt: '' };
  } finally {
    unlock_(lock);
  }
}

/* ── 답안 저장 / 최종 제출 ────────────────── */

/**
 * 자기 줄 C~J 여덟 칸만 한 번에 쓴다(락 없음). 받은 row의 반·번호가 맞으면 그 줄,
 * 어긋나면 반·번호로 자기 줄을 다시 찾는다(선생님이 시트를 정렬했을 때). 없으면 거부 — 다른 학생 줄에는 쓰지 않는다.
 * 제출한 뒤 다시 저장해도 상태는 제출완료로 남는다(다시 제출하면 제출 시각만 새로).
 */
function save_(b) {
  var ban = digits_(b.ban), num = digits_(b.num), answers = b.answers, row = Number(b.row);
  if (!ban || !num) return { ok: false, msg: '반·번호 정보가 없어요. 새로고침한 뒤 다시 들어와 주세요.' };
  if (b.row == null || b.row === '' || !isFinite(row) || row % 1 || row < 2) return { ok: false, msg: '자리 정보가 없어요. 새로고침한 뒤 다시 들어와 주세요.' };
  if (!Array.isArray(answers) || answers.length !== N_ANS) return { ok: false, msg: '새로고침한 뒤 다시 들어와 주세요.' };

  var notReg = { ok: false, msg: '등록되지 않은 번호예요. 새로고침한 뒤 다시 들어와 주세요.' };
  var sh = existingSheet_();
  if (!sh) return notReg;
  var last = sh.getLastRow();
  if (last < 2) return notReg;

  // L열(저장 번호)이 없는 옛 탭(예: 이 판 전에 만든 탭)이면 순서 확인 없이 C~J만 쓴다
  var width = sh.getMaxColumns() >= COL_SEQ ? COL_SEQ : LAST_COL;
  var cur = row <= last ? sh.getRange(row, 1, 1, width).getValues()[0] : null;
  if (!cur || digits_(cur[0]) !== ban || digits_(cur[1]) !== num) {
    row = findRow_(sh.getRange(2, 1, last - 1, 2).getValues(), ban, num);
    if (!row) return notReg;
    cur = sh.getRange(row, 1, 1, width).getValues()[0];
  }

  var curDone = norm_(cur[COL_STATUS - 1]) === ST_DONE;
  var seq = parseSeq_(b.seq);
  // 이미 제출된 줄에, 다른 화면(세션)이 그 뒤 바뀐 줄을 모르고 보낸 작성중 저장 → 쓰지 않는다.
  // (새 탭·다른 컴퓨터에서 제출한 뒤 옛 탭의 늦은 자동 저장이 제출한 답을 덮는 것을 막는다.
  //  다시 들어와 등록한 화면은 base = 지금 '마지막 저장'이라 제출 뒤 고쳐 쓰기는 그대로 된다)
  if (curDone && !b.isFinal && width === COL_SEQ && seq && typeof b.base === 'string') {
    var owner = parseSeq_(txt_(cur[COL_SEQ - 1]));
    if (owner && owner.s !== seq.s && b.base !== txt_(cur[COL_SAVED - 1])) {
      return { ok: false, conflict: true, msg: '다른 화면에서 이미 최종 제출했어요. 이 창을 새로고침한 뒤 다시 들어와 주세요.' };
    }
  }
  if (width === COL_SEQ && seq) {
    var had = parseSeq_(txt_(cur[COL_SEQ - 1]));
    // 같은 화면이 먼저 보낸(더 옛) 저장이 늦게 도착함 → 쓰지 않는다. 그 사이 쓴 더 새 답을 지킨다
    if (had && had.s === seq.s && seq.n <= had.n) {
      // 늦게 온 것이 최종 제출이면 답은 그대로 두고(더 새 답이 이미 있음) 제출 상태만 남긴다
      if (b.isFinal && !curDone) {
        var at0 = now_();
        sh.getRange(row, COL_STATUS, 1, 3).setValues([[ST_DONE, txt_(cur[COL_SAVED - 1]) || at0, at0]]);
        SpreadsheetApp.flush();
        return { ok: true, stale: true, at: txt_(cur[COL_SAVED - 1]) || at0, submitted: true, submittedAt: at0, row: row };
      }
      return { ok: true, stale: true, at: txt_(cur[COL_SAVED - 1]), submitted: curDone, submittedAt: txt_(cur[COL_SUBMIT - 1]), row: row };
    }
  }

  var at = now_();
  var done = curDone || !!b.isFinal;
  var submittedAt = b.isFinal ? at : txt_(cur[COL_SUBMIT - 1]);
  var vals = answers.map(safe_).concat([done ? ST_DONE : ST_WORK, at, submittedAt]);
  if (width === COL_SEQ) {
    vals.push(txt_(cur[COL_FIRST - 1]), seq ?seq.s + ':' + seq.n : txt_(cur[COL_SEQ - 1]));   // K는 그대로, L은 새 번호
    sh.getRange(row, COL_ANSWER1, 1, COL_SEQ - COL_ANSWER1 + 1).setValues([vals]);
  } else {
    sh.getRange(row, COL_ANSWER1, 1, N_ANS + 3).setValues([vals]);
  }
  // 응답 전에 확정한다: 늦게 도착한 옛 요청이 L열(저장 번호)을 읽을 때 이 쓰기가 이미 보여야 막을 수 있다
  SpreadsheetApp.flush();
  return { ok: true, at: at, submitted: done, row: row };
}

/** '<세션>:<번호>' → {s, n}. 형식이 아니면 null (옛 게임 화면이 seq 없이 보내도 저장은 된다). */
function parseSeq_(v) {
  var m = /^([A-Za-z0-9]{4,40}):(\d{1,15})$/.exec(String(v == null ? '' : v));
  return m ? { s: m[1], n: parseInt(m[2], 10) } : null;
}
