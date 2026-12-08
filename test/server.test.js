// 서버(server/Code.js) 시험 — 실행: node test/server.test.js  (어느 폴더에서 돌려도 됨)
// Apps Script는 여기서 돌릴 수 없으니 SpreadsheetApp·LockService·ContentService·HtmlService·ScriptApp·Utilities를
// 흉내 낸 가짜 위에서 Code.js를 vm으로 그대로 불러 doPost·doGet을 부른다. (꼬꼬 tools/test_server.mjs를 본뜸)
//
// 가짜 시트는 진짜처럼 "쓰기 지연"을 흉내 낸다: 한 실행(요청)이 쓴 값은 그 실행 안에서는 바로 보이지만,
// 다른 실행에는 flush()를 부르거나 얼마 뒤(무작위) 확정돼야 보인다. 꼬꼬 11/28 부하 시험에서 flush 없이 락을 놓아
// 같은 줄에 새 학생이 덮어써진 일을 재현하려는 것. 끝에 flush를 뺀 Code.js로 같은 시험을 돌려 이 가짜가 그 사고를 잡는지도 본다.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { makeGas, CODE, DEPLOY_ID } = require('./fake_gas');   // 가짜 GAS는 local_server.js와 같이 쓴다
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'appsscript.json'), 'utf8'));
const PAGES = 'https://skyang9838-hue.github.io/climate-explorers/';

let pass = 0; const fails = [];
const check = (c, m) => { if (c) pass++; else { fails.push(m); console.log('  ✗ ' + m); } };
const section = (t) => console.log('— ' + t);

/* ── 작은 난수 (씨앗 고정, 실패를 다시 볼 수 있게) ── */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }


const A = (s) => [s + '가', s + '나', s + '다', s + '2', s + '3'];
const valOf = (v) => (v && typeof v === 'object' && v.formula) ? { formula: v.formula } : v;

/* ── 1. 첫 등록 ───────────────────────────── */
section('첫 등록 — 탭 만들기');
{
  const g = makeGas();
  check(!g.ss.getSheetByName('답안'), '처음에는 답안 탭이 없다');
  const r = g.post({ action: 'register', ban: '3', num: '07' });
  check(r.ok === true && r.row === 2, '첫 학생은 2행 ' + JSON.stringify(r));
  check(Array.isArray(r.answers) && r.answers.length === 5 && r.answers.every((a) => a === ''), '빈 답 5개');
  check(r.submitted === false && r.submittedAt === '', '아직 제출 안 함');
  const sh = g.ss.getSheetByName('답안');
  check(!!sh, '첫 등록 때 답안 탭을 만든다');
  check(JSON.stringify(sh.row(1, 11)) === JSON.stringify(['반', '번호', '1-(가)', '1-(나)', '1-(다)', '2번', '3번', '상태', '마지막 저장', '최종 제출 시각', '최초 접속']), '머리글 11칸 ' + JSON.stringify(sh.row(1, 11)));
  check(sh.frozen === 1, '머리글 틀 고정');
  check(sh.widths[3] === 300 && sh.widths[11] === 140, '열 너비');
  check(sh.formats.some((f) => f[0] === 1 && f[1] === 1 && f[3] === 11 && f[4] === '@'), 'A~K 텍스트 서식');
  const line = sh.row(2, 11);
  check(line[0] === '3' && line[1] === '7', '반·번호 앞 0 떼서 저장 ' + JSON.stringify(line));
  check(line[7] === '작성중' && line[10] === '2026-12-01 09:30:00', '상태 작성중·최초 접속 시각 ' + JSON.stringify(line));
  check(sh.cells.size > 0 && !Object.keys(g.ss.sheets).some((n) => n !== '답안'), '탭은 답안 하나만');
  check(g.st.flushes >= 1, '락을 놓기 전에 flush');
  check(g.st.violations.length === 0, '락 위반 없음 ' + g.st.violations.join(', '));
}

/* ── 2. 이어 쓰기·저장·제출 ───────────────── */
section('같은 반·번호 이어 쓰기, 저장, 제출');
{
  const g = makeGas();
  const r1 = g.post({ action: 'register', ban: 1, num: 5 });
  g.tick(60);
  const s1 = g.post({ action: 'save', row: r1.row, ban: '1', num: '5', answers: A('첫'), isFinal: false });
  check(s1.ok === true && s1.submitted === false && s1.at === '2026-12-01 09:31:00', '저장 ' + JSON.stringify(s1));
  const waits = g.lock.waits;
  const r2 = g.post({ action: 'register', ban: '01', num: ' 5 ' });
  check(r2.ok && r2.row === r1.row, '같은 반·번호로 다시 들어오면 같은 줄');
  check(JSON.stringify(r2.answers) === JSON.stringify(A('첫')), '쓰던 답을 돌려준다 ' + JSON.stringify(r2.answers));
  check(g.lock.waits === waits, '이미 있는 학생의 등록은 락을 잡지 않는다');
  check(g.ss.getSheetByName('답안').getLastRow() === 2, '줄이 늘지 않는다');

  g.tick(60);
  const s2 = g.post({ action: 'save', row: r1.row, ban: 1, num: 5, answers: A('끝'), isFinal: true });
  check(s2.ok && s2.submitted === true, '최종 제출 ' + JSON.stringify(s2));
  const sh = g.ss.getSheetByName('답안');
  let line = sh.row(2, 11);
  check(line[7] === '제출완료' && line[8] === '2026-12-01 09:32:00' && line[9] === '2026-12-01 09:32:00', '상태·마지막 저장·제출 시각 ' + JSON.stringify(line));
  check(line[10] === '2026-12-01 09:30:00', '최초 접속은 그대로');
  const r3 = g.post({ action: 'register', ban: 1, num: 5 });
  check(r3.submitted === true && r3.submittedAt === '2026-12-01 09:32:00', '다시 들어오면 제출 상태와 시각 ' + JSON.stringify(r3));

  g.tick(60);
  const s3 = g.post({ action: 'save', row: 2, ban: 1, num: 5, answers: A('고침'), isFinal: false });
  line = sh.row(2, 11);
  check(s3.ok && s3.submitted === true && line[7] === '제출완료', '제출 뒤 저장해도 제출완료로 남는다');
  check(line[9] === '2026-12-01 09:32:00' && line[8] === '2026-12-01 09:33:00', '제출 시각은 그대로, 마지막 저장만 새로');
  check(line[2] === '고침가', '고친 답이 들어간다');
  g.tick(60);
  g.post({ action: 'save', row: 2, ban: 1, num: 5, answers: A('재제출'), isFinal: true });
  check(sh.row(2, 11)[9] === '2026-12-01 09:34:00', '다시 제출하면 제출 시각만 새로');
  check(g.st.violations.length === 0, '락 위반 없음 ' + g.st.violations.join(', '));
}

/* ── 3. 다른 학생 줄·잘못된 row ───────────── */
section('다른 학생 줄 덮어쓰기 거부·잘못된 row');
{
  const g = makeGas();
  const a = g.post({ action: 'register', ban: 2, num: 1 });
  const b = g.post({ action: 'register', ban: 2, num: 2 });
  g.post({ action: 'save', row: b.row, ban: 2, num: 2, answers: A('B'), isFinal: false });
  const sh = g.ss.getSheetByName('답안');

  // A가 B의 줄 번호를 들고 저장 → B 줄은 그대로, A 자기 줄에 들어간다
  const x = g.post({ action: 'save', row: b.row, ban: 2, num: 1, answers: A('A'), isFinal: false });
  check(sh.row(b.row, 11)[2] === 'B가', 'B 줄은 덮어쓰지 않는다 ' + JSON.stringify(sh.row(b.row, 11)));
  check(x.ok && x.row === a.row && sh.row(a.row, 11)[2] === 'A가', '반·번호로 자기 줄을 다시 찾아 쓴다 ' + JSON.stringify(x));

  // 등록 안 된 반·번호가 남의 줄 번호를 들고 오면 거부
  const y = g.post({ action: 'save', row: b.row, ban: 2, num: 9, answers: A('X'), isFinal: true });
  check(y.ok === false && /등록되지 않은/.test(y.msg), '등록 안 된 번호는 거부 ' + JSON.stringify(y));
  check(sh.row(b.row, 11)[2] === 'B가' && sh.row(b.row, 11)[7] === '작성중', 'B 줄 그대로');
  check(sh.getLastRow() === 3, '줄을 새로 만들지 않는다');

  for (const row of [0, 1, -3, 2.5, 'abc', null, '', undefined]) {
    const z = g.post({ action: 'save', row, ban: 2, num: 1, answers: A('Z'), isFinal: false });
    check(z.ok === false && /자리 정보/.test(z.msg), '잘못된 row ' + JSON.stringify(row) + ' 거부 ' + JSON.stringify(z));
  }
  const far = g.post({ action: 'save', row: 999, ban: 2, num: 1, answers: A('먼'), isFinal: false });
  check(far.ok && far.row === a.row && sh.getLastRow() === 3, '시트보다 큰 row는 자기 줄을 찾아 쓰고 줄을 늘리지 않는다 ' + JSON.stringify(far));

  // 선생님이 시트를 정렬해 줄이 바뀐 경우: 옛 row로 저장해도 자기 줄에
  const ra = sh.row(a.row, 11), rb = sh.row(b.row, 11);
  ra.forEach((v, j) => sh.cells.set(sh.key(b.row, j + 1), v));
  rb.forEach((v, j) => sh.cells.set(sh.key(a.row, j + 1), v));
  const w = g.post({ action: 'save', row: b.row, ban: 2, num: 2, answers: A('B2'), isFinal: false });
  check(w.ok && w.row === a.row && sh.row(a.row, 11)[2] === 'B2가' && sh.row(b.row, 11)[2] === '먼가', '정렬 뒤에도 자기 줄에만 ' + JSON.stringify(w));

  // 탭이 없을 때 save
  const g2 = makeGas();
  const n = g2.post({ action: 'save', row: 2, ban: 1, num: 1, answers: A('-'), isFinal: false });
  check(n.ok === false && !g2.ss.getSheetByName('답안'), '탭이 없으면 거부하고 탭을 만들지 않는다');
  check(g.st.violations.length === 0 && g2.st.violations.length === 0, '락 위반 없음 ' + g.st.violations.concat(g2.st.violations).join(', '));
}

/* ── 4. 반·번호 형식·answers 개수·요청 형식 ── */
section('반·번호 형식, answers 5개, 요청 형식');
{
  const g = makeGas();
  const bad = [['', '1'], ['1', ''], [null, 3], ['a', '1'], ['1', '123'], ['1.5', '2'], ['-1', '2'], ['1반', '2']];
  for (const [ban, num] of bad) {
    const r = g.post({ action: 'register', ban, num });
    check(r.ok === false && typeof r.msg === 'string' && r.msg, '형식 틀린 반·번호 거부 ' + JSON.stringify([ban, num]) + ' ' + JSON.stringify(r));
  }
  check(!g.ss.getSheetByName('답안'), '형식이 틀리면 탭도 만들지 않는다');
  const ok = g.post({ action: 'register', ban: '00', num: '09' });
  check(ok.ok && g.ss.getSheetByName('답안').row(2, 2).join() === '0,9', '"00"·"09" → 0·9 ' + JSON.stringify(g.ss.getSheetByName('답안').row(2, 2)));

  for (const answers of [A('x').slice(0, 4), A('x').concat(['6']), 'abcde', null, undefined, {}]) {
    const s = g.post({ action: 'save', row: 2, ban: 0, num: 9, answers, isFinal: false });
    check(s.ok === false, 'answers ' + JSON.stringify(answers) + ' 거부');
  }
  const s0 = g.post({ action: 'save', row: 2, ban: 'x', num: 9, answers: A('x'), isFinal: false });
  check(s0.ok === false && /반·번호/.test(s0.msg), 'save 반 형식 거부');
  check(g.ss.getSheetByName('답안').row(2, 11)[2] === '', '거부된 저장은 아무것도 안 쓴다');

  const odd = g.post({ action: 'save', row: 2, ban: 0, num: 9, answers: [1, null, undefined, true, '  공백  '], isFinal: false });
  check(odd.ok && JSON.stringify(g.ss.getSheetByName('답안').row(2, 7).slice(2)) === JSON.stringify(['1', '', '', 'true', '  공백  ']), '글자가 아닌 답도 글자로 ' + JSON.stringify(g.ss.getSheetByName('답안').row(2, 7)));

  check(g.post('{깨진 JSON').ok === false, '깨진 JSON 거부');
  check(g.post({ action: 'login', pw: 'teacher' }).ok === false, '모르는 action 거부');
  check(g.post({ action: 'saveAnswers' }).ok === false, '옛 함수 이름 거부');
  const empty = g.ctx.doPost({});
  check(JSON.parse(empty.content).ok === false, 'postData 없는 요청 거부');
}

/* ── 5. 수식 막기 ─────────────────────────── */
section('수식 막기');
{
  const g = makeGas();
  const r = g.post({ action: 'register', ban: 4, num: 4 });
  const evil = ['=IMPORTXML("http://x","//a")', '+82 10', '-더운 곳', '@사막', '보통 글 = 괜찮음'];
  g.post({ action: 'save', row: r.row, ban: 4, num: 4, answers: evil, isFinal: false });
  const sh = g.ss.getSheetByName('답안');
  const got = sh.row(r.row, 7).slice(2).map(valOf);
  check(got.every((v) => typeof v === 'string'), '수식이 된 칸 없음 ' + JSON.stringify(got));
  check(JSON.stringify(got) === JSON.stringify(evil), '읽으면 원래 글 그대로 ' + JSON.stringify(got));
  const back = g.post({ action: 'register', ban: 4, num: 4 });
  check(JSON.stringify(back.answers) === JSON.stringify(evil), '이어 쓰기에도 원래 글');
  // 가짜가 정말 수식을 잡는지(대조): ' 없이 넣으면 수식이 된다
  sh.put(9, 3, '=1+1');
  check(typeof sh.get(9, 3) === 'object', '(대조) 가짜 시트는 = 글을 수식으로 만든다');
  const long = 'ㄱ'.repeat(25000);
  g.post({ action: 'save', row: r.row, ban: 4, num: 4, answers: [long, '', '', '', ''], isFinal: false });
  check(sh.get(r.row, 3).length === 20000, '아주 긴 글은 2만 자에서 자른다');
}

/* ── 6. 머리글 밀림 ───────────────────────── */
section('머리글이 밀린 탭에는 쓰지 않는다');
{
  const g = makeGas();
  const r = g.post({ action: 'register', ban: 5, num: 1 });
  g.post({ action: 'save', row: r.row, ban: 5, num: 1, answers: A('원'), isFinal: false });
  const sh = g.ss.getSheetByName('답안');
  // 선생님이 A열 앞에 열 하나를 끼움 → 모든 칸이 오른쪽으로 한 칸
  const snap = new Map(sh.cells); sh.cells.clear();
  for (const [k, v] of snap) { const [rr, cc] = k.split(',').map(Number); sh.cells.set(sh.key(rr, cc + 1), v); }
  const before = JSON.stringify([...sh.cells]);
  const s = g.post({ action: 'save', row: r.row, ban: 5, num: 1, answers: A('밀림'), isFinal: true });
  check(s.ok === false && /열 구성/.test(s.msg), '밀린 탭에 저장 거부 ' + JSON.stringify(s));
  const n = g.post({ action: 'register', ban: 5, num: 2 });
  check(n.ok === false && /열 구성/.test(n.msg), '밀린 탭에 새 등록 거부 ' + JSON.stringify(n));
  const o = g.post({ action: 'register', ban: 5, num: 1 });
  check(o.ok === false, '밀린 탭에서 이어 쓰기도 거부(엉뚱한 칸을 돌려주지 않게)');
  check(JSON.stringify([...sh.cells]) === before, '시트는 그대로');
  check(g.lock.held === false, '거부해도 락이 풀린다');

  // 머리글 글자만 고친 것(가운데 열)은 막지 않는다
  const g2 = makeGas();
  const r2 = g2.post({ action: 'register', ban: 6, num: 1 });
  g2.ss.getSheetByName('답안').cells.set('1,3', '1번 (가) 기후 비교');
  check(g2.post({ action: 'save', row: r2.row, ban: 6, num: 1, answers: A('ok'), isFinal: false }).ok, '머리글 글자만 고친 것은 괜찮다');

  // 선생님이 미리 만든 빈 답안 탭이 있으면 머리글을 넣어 쓴다
  const g3 = makeGas();
  g3.lock.held = true; g3.ss.insertSheet('답안'); g3.lock.held = false;
  const r3 = g3.post({ action: 'register', ban: 1, num: 1 });
  check(r3.ok && r3.row === 2 && g3.ss.getSheetByName('답안').row(1, 1)[0] === '반', '빈 답안 탭에 머리글을 넣는다');
}

/* ── 7. 락을 못 잡으면 ────────────────────── */
section('락 대기 초과');
{
  const g = makeGas();
  g.lock.failNext = 1;
  const r = g.post({ action: 'register', ban: 1, num: 1 });
  check(r.ok === false && /몰려/.test(r.msg) && !g.ss.getSheetByName('답안'), '락을 못 잡으면 안 쓰고 다시 누르라고 ' + JSON.stringify(r));
  const r2 = g.post({ action: 'register', ban: 1, num: 1 });
  check(r2.ok && r2.row === 2, '다시 보내면 들어간다');
  check(/LOCK_MS\s*=\s*(\d+)/.test(CODE) && Number(CODE.match(/LOCK_MS\s*=\s*(\d+)/)[1]) < 20000, '락 대기는 게임 재시도(20초)보다 짧다');
}

/* ── 8. doGet ─────────────────────────────── */
section('doGet — ping·우리 반 주소');
{
  const g = makeGas();
  const p = g.get({ ping: '' });
  check(p.mime === 'application/json' && JSON.parse(p.content).ok === true, '?ping → JSON {ok:true}');
  const h = g.get({});
  const html = h.getContent();
  const want = PAGES + '?s=' + DEPLOY_ID;
  check(typeof h.html === 'string' && h.title.includes('기후 탐사대'), '완료 화면은 HtmlService, 제목에 기후 탐사대');
  check(html.includes('value="' + want + '"'), '입력 칸에 Pages 주소 + ID ' + want);
  check(html.includes('href="' + want + '"'), '게임 열기 단추도 같은 주소');
  check(/주소 복사/.test(html) && /clipboard/.test(html), '복사 단추');
  check(/답안/.test(html) && !/teacher/.test(html), '선생님은 시트 답안 탭을 본다(교사 비밀번호 안내 없음)');
  check(h.meta.viewport && /width=device-width/.test(h.meta.viewport), 'viewport');
  check(!g.ss.getSheetByName('답안'), 'doGet은 시트를 건드리지 않는다');

  const gd = makeGas({ url: 'https://script.google.com/macros/s/' + DEPLOY_ID + '/dev' });
  const d = gd.get({}).getContent();
  check(/새 배포/.test(d) && /웹 앱 URL/.test(d) && !d.includes('?s='), '/dev 주소면 새 배포로 만든 웹 앱 URL을 열라고 ' );
  const gx = makeGas({ url: '' });
  const x = gx.get({}).getContent();
  check(/읽지 못했어요/.test(x) && !x.includes('?s='), '주소를 못 읽으면 안내');
  const gq = makeGas({ url: 'https://script.google.com/a/macros/school.go.kr/s/' + DEPLOY_ID + '/exec' });
  check(gq.get({}).getContent().includes('?s=' + DEPLOY_ID), '학교 계정(/a/macros/도메인/) 주소에서도 ID를 뽑는다');
  const idOk = /^[A-Za-z0-9_-]{20,120}$/.test(DEPLOY_ID);
  check(idOk, '시험용 ID가 화면 정규식(20~120자)에 맞는다');
}

/* ── 8-2. 늦게 도착한 옛 저장·마지막 저장 시각 ── */
section('늦게 도착한 옛 저장은 쓰지 않는다 (seq)·register의 savedAt·숨은 L열');
{
  const g = makeGas();
  const r = g.post({ action: 'register', ban: 3, num: 7 });
  check(r.savedAt === '', '새 학생 savedAt은 빈칸 ' + JSON.stringify(r));
  const sh = g.ss.getSheetByName('답안');
  check(sh.row(1, 12)[11] === '저장 번호' && (sh.hidden || []).indexOf(12) >= 0, 'L1 머리글 "저장 번호"·L열 숨김');
  g.tick(60);
  const s1 = g.post({ action: 'save', row: r.row, ban: 3, num: 7, answers: A('최종'), isFinal: true, seq: 'tabA1:2' });
  check(s1.ok && !s1.stale && s1.submitted, '최종 제출 ' + JSON.stringify(s1));
  g.tick(60);
  const old = g.post({ action: 'save', row: r.row, ban: 3, num: 7, answers: A('옛'), isFinal: false, seq: 'tabA1:1' });
  let line = sh.row(2, 12);
  check(old.ok === true && old.stale === true && old.at === '2026-12-01 09:31:00' && old.submitted === true, '같은 화면의 더 옛 저장 → ok·stale, 서버 시각 ' + JSON.stringify(old));
  check(line[2] === '최종가' && line[6] === '최종3' && line[7] === '제출완료' && line[8] === '2026-12-01 09:31:00', '시트는 최종 답 그대로 ' + JSON.stringify(line));
  const dup = g.post({ action: 'save', row: r.row, ban: 3, num: 7, answers: A('최종'), isFinal: true, seq: 'tabA1:2' });
  check(dup.ok && dup.stale && sh.row(2, 12)[9] === '2026-12-01 09:31:00', '같은 번호 재전송(이미 처리됨)은 다시 쓰지 않는다·제출 시각 그대로');
  const r2 = g.post({ action: 'register', ban: 3, num: 7 });
  check(r2.savedAt === '2026-12-01 09:31:00' && r2.submitted, 'register가 마지막 저장 시각을 돌려준다 ' + r2.savedAt);
  g.tick(60);
  const other = g.post({ action: 'save', row: r.row, ban: 3, num: 7, answers: A('새컴'), isFinal: false, seq: 'tabB9:1' });
  line = sh.row(2, 12);
  check(other.ok && !other.stale && line[2] === '새컴가' && line[11] === 'tabB9:1' && line[10] === '2026-12-01 09:30:00', '다른 화면(새 세션)의 저장은 쓴다·K 최초 접속 그대로 ' + JSON.stringify(line));
  const noSeq = g.post({ action: 'save', row: r.row, ban: 3, num: 7, answers: A('번호없음'), isFinal: false });
  check(noSeq.ok && !noSeq.stale && sh.row(2, 12)[2] === '번호없음가' && sh.row(2, 12)[11] === 'tabB9:1', 'seq 없는 저장도 쓴다(L은 그대로)');
  const badSeq = g.post({ action: 'save', row: r.row, ban: 3, num: 7, answers: A('이상'), isFinal: false, seq: '=HYPERLINK("x"):1' });
  check(badSeq.ok && sh.row(2, 12)[11] === 'tabB9:1', '형식 틀린 seq는 무시(L에 쓰지 않음)');
  check(g.st.violations.length === 0, '락 위반 없음 ' + g.st.violations.join(', '));
}
/* ── 8-3. 제출한 줄을 다른 화면의 옛 저장이 덮지 않는다 (12/8 Codex 지적) ── */
section('제출 뒤 다른 화면(옛 탭)의 늦은 작성중 저장은 거부·다시 들어온 화면의 고쳐 쓰기는 됨');
{
  const g = makeGas();
  const sh = () => g.ss.getSheetByName('답안');
  // 옛 탭 A: 등록하고 한 번 저장 (base = 그때 시각)
  const rA = g.post({ action: 'register', ban: 2, num: 4 });
  g.tick(60);
  const a1 = g.post({ action: 'save', row: rA.row, ban: 2, num: 4, answers: A('A첫'), isFinal: false, seq: 'tabAA:1', base: rA.savedAt });
  const baseA = a1.at;
  // 새 탭 B: 다시 들어와(register) 고쳐서 최종 제출
  g.tick(60);
  const rB = g.post({ action: 'register', ban: 2, num: 4 });
  check(rB.savedAt === baseA, 'B는 지금 마지막 저장 시각을 받는다 ' + rB.savedAt);
  g.tick(60);
  const b1 = g.post({ action: 'save', row: rB.row, ban: 2, num: 4, answers: A('B최종'), isFinal: true, seq: 'tabBB:1', base: rB.savedAt });
  check(b1.ok && b1.submitted, 'B 최종 제출 ' + JSON.stringify(b1));
  // 옛 탭 A의 늦은 자동 저장(그 뒤 바뀐 줄을 모름) → 거부, 시트는 B 답 그대로
  g.tick(60);
  const late = g.post({ action: 'save', row: rA.row, ban: 2, num: 4, answers: A('A옛'), isFinal: false, seq: 'tabAA:2', base: baseA });
  let line = sh().row(2, 12);
  check(late.ok === false && late.conflict === true && /다른 화면/.test(late.msg), '옛 탭 저장 거부 ' + JSON.stringify(late));
  check(line[2] === 'B최종가' && line[7] === '제출완료' && line[11] === 'tabBB:1', '시트는 B의 제출 답 그대로 ' + JSON.stringify(line));
  // B 자신은 제출 뒤 고쳐 쓰기가 된다 (같은 세션)
  g.tick(60);
  const b2 = g.post({ action: 'save', row: rB.row, ban: 2, num: 4, answers: A('B고침'), isFinal: false, seq: 'tabBB:2', base: b1.at });
  check(b2.ok && sh().row(2, 12)[2] === 'B고침가' && sh().row(2, 12)[7] === '제출완료', 'B의 제출 뒤 고쳐 쓰기는 됨·상태 유지');
  // 새 컴퓨터 C가 다시 들어와(register로 base를 받고) 고쳐 쓰기 → 됨
  g.tick(60);
  const rC = g.post({ action: 'register', ban: 2, num: 4 });
  g.tick(60);
  const c1 = g.post({ action: 'save', row: rC.row, ban: 2, num: 4, answers: A('C고침'), isFinal: false, seq: 'tabCC:1', base: rC.savedAt });
  check(c1.ok && sh().row(2, 12)[2] === 'C고침가', '다시 들어온 다른 컴퓨터의 고쳐 쓰기는 됨 ' + JSON.stringify(c1));
  // 옛 탭 A가 '다시 제출'(isFinal)을 누르면 그건 학생의 뜻이라 쓴다
  g.tick(60);
  const aFinal = g.post({ action: 'save', row: rA.row, ban: 2, num: 4, answers: A('A다시제출'), isFinal: true, seq: 'tabAA:3', base: baseA });
  check(aFinal.ok && sh().row(2, 12)[2] === 'A다시제출가', '옛 탭의 다시 제출(학생이 누름)은 쓴다');
  // 아직 제출 안 한 줄에서는 예전처럼 마지막 저장이 이긴다
  const rD = g.post({ action: 'register', ban: 2, num: 9 });
  g.tick(60);
  g.post({ action: 'save', row: rD.row, ban: 2, num: 9, answers: A('D1'), isFinal: false, seq: 'tabD1:1', base: '' });
  const d2 = g.post({ action: 'save', row: rD.row, ban: 2, num: 9, answers: A('D2'), isFinal: false, seq: 'tabD2:1', base: '' });
  check(d2.ok && sh().row(3, 12)[2] === 'D2가', '제출 전 줄은 다른 화면 저장도 쓴다(바뀐 것 없음)');
}
section('최종 제출이 더 새 저장(창 떠날 때 보낸 것 등)보다 늦게 오면 답은 두고 제출 상태만 남긴다');
{
  const g = makeGas();
  const r = g.post({ action: 'register', ban: 5, num: 6 });
  g.tick(60);
  g.post({ action: 'save', row: r.row, ban: 5, num: 6, answers: A('새'), isFinal: false, seq: 'tabEE:3', base: '' });
  g.tick(60);
  const fin = g.post({ action: 'save', row: r.row, ban: 5, num: 6, answers: A('제출'), isFinal: true, seq: 'tabEE:2', base: '' });
  const line = g.ss.getSheetByName('답안').row(2, 12);
  check(fin.ok && fin.stale && fin.submitted && line[2] === '새가' && line[7] === '제출완료' && line[9] === '2026-12-01 09:32:00',
    '늦은 최종 제출 → 답은 더 새 것 그대로, 상태 제출완료·제출 시각 ' + JSON.stringify(line));
}
{
  // L열이 없는 옛 탭(열 11개)에도 저장은 된다 — 순서 확인만 빠진다
  const g = makeGas();
  const r = g.post({ action: 'register', ban: 1, num: 1 });
  const sh = g.ss.getSheetByName('답안');
  sh.cols = 11;
  const s1 = g.post({ action: 'save', row: r.row, ban: 1, num: 1, answers: A('좁은'), isFinal: false, seq: 'tabC1:5' });
  check(s1.ok && sh.row(2, 11)[2] === '좁은가', '열 11개 탭에도 C~J 저장 ' + JSON.stringify(s1));
  check(g.st.violations.length === 0, '락 위반 없음 ' + g.st.violations.join(', '));
}
{
  // 이미 있는 탭에 L열 머리글이 없으면 새 학생 등록(락 안) 때 붙인다
  const g = makeGas();
  g.post({ action: 'register', ban: 1, num: 1 });
  const sh = g.ss.getSheetByName('답안');
  sh.put(1, 12, ''); sh.hidden = [];
  g.post({ action: 'register', ban: 1, num: 2 });
  check(sh.row(1, 12)[11] === '저장 번호' && sh.hidden.indexOf(12) >= 0, 'L열 머리글을 나중에라도 붙이고 숨긴다');
  check(g.st.violations.length === 0, '락 위반 없음 ' + g.st.violations.join(', '));
}

/* ── 9. 매니페스트·코드 모양 ──────────────── */
section('appsscript.json·코드 모양');
{
  check(MANIFEST.webapp && MANIFEST.webapp.access === 'ANYONE_ANONYMOUS' && MANIFEST.webapp.executeAs === 'USER_DEPLOYING', 'webapp: 모든 사용자 · 나로 실행');
  check(JSON.stringify(MANIFEST.oauthScopes) === JSON.stringify(['https://www.googleapis.com/auth/spreadsheets.currentonly']), '권한은 이 시트 하나만 ' + JSON.stringify(MANIFEST.oauthScopes));
  check(MANIFEST.runtimeVersion === 'V8' && MANIFEST.timeZone === 'Asia/Seoul', 'V8·서울 시간');
  check(!/openById|DriveApp|UrlFetchApp|GmailApp|include\(|google\.script|SCHOOLS|이름/.test(CODE.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), '다른 권한·옛 학교·이름 코드 없음');
}

/* ── 10. 60명 동시 등록·저장 (무작위 순서·쓰기 지연) ── */
function classroom(seed, code) {
  const rand = rng(seed);
  const g = makeGas({ rand, delayed: true, code });
  const students = [];
  for (const ban of ['1', '2']) for (let n = 1; n <= 30; n++) students.push({ ban, num: String(n), row: 0, step: 0, last: null, sent: 0 });
  // 학생마다: 등록(가끔 두 번 — 더블클릭·새로고침) → 저장 3번 → 최종 제출. 요청을 무작위로 섞어 하나씩 처리한다.
  const pending = [];
  for (const s of students) { pending.push({ s, kind: 'reg' }); if (rand() < 0.3) pending.push({ s, kind: 'reg' }); }
  shuffle(pending, rand);
  let guard = 0, lockFails = 0, refused = 0, ghosts = 0;
  while (pending.length && guard++ < 20000) {
    const i = Math.floor(rand() * Math.min(pending.length, 25));   // 앞쪽 25개 중 아무거나 = 동시에 와 있는 요청
    const job = pending.splice(i, 1)[0]; const s = job.s;
    if (rand() < 0.05) { g.lock.failNext = 1; lockFails++; }       // 가끔 락 대기 초과
    if (job.kind === 'reg') {
      const r = g.post({ action: 'register', ban: s.ban, num: s.num });
      g.lock.failNext = 0;
      if (!r.ok) { refused++; pending.push(job); continue; }       // 게임처럼 다시 보낸다
      if (s.row && s.row !== r.row) s.conflict = (s.conflict || 0) + 1;
      s.row = r.row;
      if (s.step === 0) { s.step = 1; pending.push({ s, kind: 'save', k: 1 }); }
    } else if (job.kind === 'ghost') {
      const r = g.post({ action: 'save', row: s.row, ban: s.ban, num: s.num, answers: job.ans, isFinal: false, seq: job.seq });
      g.lock.failNext = 0;
      if (r.ok && !r.stale) s.ghostWrote = (s.ghostWrote || 0) + 1;
      ghosts++;
    } else {
      const fin = job.k === 4;
      const ans = A(s.ban + '-' + s.num + '-' + job.k);
      const seq = 'tab' + s.ban + 'n' + s.num + ':' + job.k;
      const r = g.post({ action: 'save', row: s.row, ban: s.ban, num: s.num, answers: ans, isFinal: fin, seq });
      g.lock.failNext = 0;
      if (!r.ok) { refused++; pending.push(job); continue; }
      // 20초에 끊긴 요청이 GAS에서는 나중에 한 번 더 처리되는 경우: 같은 저장의 옛 사본을 대기열 끝에 넣는다(제출 뒤에 도착할 수도 있다)
      if (!fin && rand() < 0.35) pending.push({ s, kind: 'ghost', ans: A('옛' + s.ban + '-' + s.num + '-' + job.k), seq });
      s.last = ans; s.sent++;
      if (!fin) pending.push({ s, kind: 'save', k: job.k + 1 }); else s.done = true;
    }
    g.tick(rand() < 0.5 ? 0 : 1);
  }
  g.settle();
  return { g, students, lockFails, refused, guard, ghosts };
}

function judge(res) {
  const { g, students } = res;
  const sh = g.ss.getSheetByName('답안');
  const problems = [];
  if (!sh) return ['답안 탭 없음'];
  const last = sh.getLastRow();
  if (last !== 61) problems.push('마지막 줄 ' + last + ' (61이어야 함)');
  const seen = {};
  for (let r = 2; r <= last; r++) {
    const line = sh.row(r, 11);
    const key = line[0] + '-' + line[1];
    if (!line[0] || !line[1]) problems.push(r + '행 비어 있음');
    if (seen[key]) problems.push(key + ' 두 줄(' + seen[key] + ',' + r + ')');
    seen[key] = r;
  }
  for (const s of students) {
    const r = seen[s.ban + '-' + s.num];
    if (!r) { problems.push(s.ban + '-' + s.num + ' 사라짐'); continue; }
    const line = sh.row(r, 11);
    if (!s.done) problems.push(s.ban + '-' + s.num + ' 제출 못 함');
    if (JSON.stringify(line.slice(2, 7)) !== JSON.stringify(s.last)) problems.push(s.ban + '-' + s.num + ' 답이 다름 ' + JSON.stringify(line.slice(2, 7)));
    if (line[7] !== '제출완료') problems.push(s.ban + '-' + s.num + ' 상태 ' + line[7]);
    if (s.conflict) problems.push(s.ban + '-' + s.num + ' 등록 줄이 바뀜');
    if (s.ghostWrote) problems.push(s.ban + '-' + s.num + ' 늦게 온 옛 저장이 ' + s.ghostWrote + '번 쓰임');
  }
  if (g.st.violations.length) problems.push('락 위반: ' + g.st.violations.slice(0, 3).join(', '));
  return problems;
}

section('가짜 학생 60명(두 반) 동시 등록·저장 — 씨앗 30개');
{
  let worst = [], lockFails = 0, refused = 0, ghosts = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const res = classroom(seed);
    lockFails += res.lockFails; refused += res.refused; ghosts += res.ghosts;
    const p = judge(res);
    if (p.length) { worst = worst.concat(['씨앗 ' + seed + ': ' + p.slice(0, 4).join(' / ')]); }
  }
  check(worst.length === 0, '60명 모두 한 줄씩, 겹침·사라짐 없음, 마지막 답 그대로 ' + worst.slice(0, 3).join(' | '));
  console.log('    락 실패 ' + lockFails + '번, 거절 뒤 재시도 ' + refused + '번, 늦게 온 옛 저장 ' + ghosts + '번');
  check(ghosts > 100, '늦게 온 옛 저장 장면도 섞였다 (' + ghosts + '번)');
  check(lockFails > 0 && refused > 0, '락 대기 초과·재시도 장면도 섞였다 (락 실패 ' + lockFails + '번, 거절 뒤 재시도 ' + refused + '번)');
}

section('(대조) unlock_에서 flush를 빼면 이 시험이 사고를 잡는다');
{
  const broken = CODE.replace(/try \{ SpreadsheetApp\.flush\(\); \} finally \{ lock\.releaseLock\(\); \}/, 'lock.releaseLock();');
  check(broken !== CODE, '(대조) flush를 뺀 코드를 만들었다');
  let caught = 0;
  for (let seed = 1; seed <= 10; seed++) if (judge(classroom(seed, broken)).length) caught++;
  console.log('    flush 뺀 코드: 씨앗 10개 중 ' + caught + '개에서 사고');
  check(caught >= 8, '(대조) flush 없는 코드는 씨앗 10개 중 ' + caught + '개에서 줄이 겹치거나 사라진다');
}

section('(대조) 옛 저장 막기(seq)를 빼면 이 시험이 사고를 잡는다');
{
  const broken = CODE.replace(/if \(had && had\.s === seq\.s && seq\.n <= had\.n\) \{/, 'if (false) {');
  check(broken !== CODE, '(대조) seq 확인을 뺀 코드를 만들었다');
  let caught = 0;
  for (let seed = 1; seed <= 10; seed++) if (judge(classroom(seed, broken)).some((p) => /옛 저장/.test(p))) caught++;
  console.log('    seq 확인 뺀 코드: 씨앗 10개 중 ' + caught + '개에서 옛 답이 남음');
  check(caught >= 8, '(대조) seq 확인 없는 코드는 씨앗 10개 중 ' + caught + '개에서 옛 저장이 새 답을 덮는다');
}

console.log('\n' + (fails.length ? '실패 ' + fails.length + '개 / 통과 ' + pass + '개' : '모두 통과 (' + pass + '개)'));
process.exit(fails.length ? 1 : 0);
