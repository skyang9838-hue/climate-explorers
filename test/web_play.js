// 게임 화면(web/) 끝까지 플레이 검사 — 둘러보기 · ?stub · ?s(가짜 반 서버) · 잘린 주소 · localhost ?api · 20초 끊김 재시도 · 화면 폭.
// 12/1 검증 지적 반영: 둘러보기 저장 표시·엔딩 문구, 잘린 주소에 선생님 링크 숨김, 이어 쓰기 번호 확인, 형식은 맞지만 짧은 ID의 연결 실패 안내.
//
//   node test/web_play.js            (playwright 는 저장소에 깔지 않는다. 다른 곳에 깔았으면 PW_DIR=<그 폴더> 를 준다)
//   SHOTS=<폴더> 를 주면 장면마다 캡처를 남긴다.
//
// 실제 구글 서버에는 아무것도 보내지 않는다. ?s 장면은 script.google.com 요청을 page.route 로 가로채 가짜 서버가 답한다.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

function loadPlaywright() {
  const tries = [process.env.PW_DIR && path.join(process.env.PW_DIR, 'node_modules', 'playwright'), 'playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  console.error('playwright 를 찾지 못했다. 스크래치 폴더에 npm i playwright 하고 PW_DIR=<그 폴더> 로 다시 돌릴 것.');
  process.exit(2);
}
const { chromium } = loadPlaywright();

const WEB = path.join(__dirname, '..', 'web');
const SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
const SID = 'AKfycbTESTtestTEST_test-1234567890abcd';   // 형식만 맞춘 가짜 배포 ID

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : '실패 ') + msg); if (!cond) fails++; };

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(WEB, p);
    if (!file.startsWith(WEB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('없음'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// 가짜 반 서버 (server/Code.js 약속과 같은 모양). rows: "반/번호" → {row, answers, submitted, submittedAt}
function fakeServer() {
  // failNext: 처리하지 않고 끊음 / dropReply: 처리(시트에 씀)는 하고 응답만 끊음 / delay: 응답을 늦춤(ms)
  const st = { rows: {}, reqs: [], hangFirst: 0, failNext: 0, dropReply: 0, delay: 0, clock: 0 };
  st.handle = async (route) => {
    const req = route.request();
    if (st.hangFirst > 0) { st.hangFirst--; return; }   // 답하지 않는다 → 화면이 끊고 다시 보내야 한다
    if (st.failNext > 0) { st.failNext--; return route.abort('failed'); }
    const body = JSON.parse(req.postData() || '{}');
    st.reqs.push({ body, ct: req.headers()['content-type'], method: req.method() });
    let out;
    if (body.action === 'register') {
      const k = body.ban + '/' + body.num;
      if (!st.rows[k]) st.rows[k] = { row: Object.keys(st.rows).length + 2, answers: ['', '', '', '', ''], submitted: false, submittedAt: '', savedAt: '' };
      const r = st.rows[k];
      out = { ok: true, row: r.row, answers: r.answers.slice(), submitted: r.submitted, submittedAt: r.submittedAt, savedAt: r.savedAt };
    } else if (body.action === 'save') {
      const r = st.rows[body.ban + '/' + body.num];
      if (!r || r.row !== body.row) out = { ok: false, msg: '등록되지 않은 번호예요.' };
      else {
        r.answers = body.answers.slice(); r.savedAt = st.clock ? '2026-12-01 10:' + String(st.clock++).padStart(2, '0') : '2026-12-01 10:00';
        if (body.isFinal) { r.submitted = true; r.submittedAt = '2026-12-01 10:00'; }
        out = { ok: true, at: '2026-12-01 10:00', submitted: r.submitted, row: r.row };
      }
    } else out = { ok: false, msg: '알 수 없는 요청' };
    if (st.delay) await new Promise((r) => setTimeout(r, st.delay));
    if (st.dropReply > 0 && body.action === 'save') { st.dropReply--; return route.abort('failed'); }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
  };
  return st;
}

// 처음 시작하는 학생의 다짐 화면 통과 (문장 똑같이 치고 Enter)
async function passPledge(page) {
  await page.waitForSelector('#pledge .pl-ask.on', { timeout: 15000 });
  await page.fill('#pledge-in', '혼자 생각해서 쓰겠습니다');
  await page.press('#pledge-in', 'Enter');
}

async function noHScroll(page, label) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    bw: document.body.scrollWidth }));
  ok(m.sw <= m.cw && m.bw <= m.cw, `${label}: 가로 스크롤 없음 (scrollWidth ${m.sw} / body ${m.bw} / 화면 ${m.cw}px)`);
}
async function shot(page, name) { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); }
const visible = (page, sel) => page.locator(sel).isVisible();
// 서버에 쓴 기록이 있는 반·번호로 들어오면 "N반 M번으로 쓰던 기록이 있어요" 확인이 뜬다 → 네
async function confirmMine(page, tag) {
  await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 });
  const t = await page.textContent('#ov-ask-title');
  ok(/반 \d+번으로 쓰던 기록이 있어요/.test(t) && (await page.textContent('#ov-ask-yes')).indexOf('제 번호') >= 0, `${tag}: 이어 쓰기 번호 확인 창 ("${t}")`);
  await page.click('#ov-ask-yes');
}

// 처음부터 최종 제출까지. widthCheck 면 장면마다 가로 스크롤을 잰다.
async function playThrough(page, { ban, num, tag, widthCheck }) {
  const nb = String(parseInt(ban, 10)), nn = String(parseInt(num, 10));   // 화면은 앞 0을 뗀다("07" → "7")
  const chk = async (n) => { if (widthCheck) await noHScroll(page, `${tag} ${n}`); await shot(page, `${tag}-${n}`); };
  await chk('시작');
  await page.fill('#in-ban', ban); await page.fill('#in-num', num);
  await page.click('#btn-start');
  await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
  ok(await page.locator('#who-badge').textContent() === `${nb}반 ${nn}번`, `${tag}: 위쪽 표시가 "${nb}반 ${nn}번"`);
  await chk('브리핑');
  await page.click('#btn-brief');
  for (let st = 0; st < 5; st++) {
    await page.waitForSelector('#sc-quest:not(.hide) #dialogue:not(.hide)');
    if (st === 0) await chk('대화');
    await page.click('#btn-story-skip');
    await page.waitForSelector('#writing:not(.hide)');
    if (st === 0 || st === 3) await chk('기록' + (st + 1));
    await page.fill('#q-answer', `${tag} 답 ${st + 1}: 기온이 높다 = 저위도`);
    await page.click('#btn-next');
    if (st < 3) { await page.waitForSelector('#ov-spirit:not(.hide)'); if (st === 0) await chk('정령'); await page.click('#ov-spirit-ok'); }
  }
  await page.waitForSelector('#sc-review:not(.hide)');
  await chk('검토');
  const preview = await page.evaluate(() => window.__app.CFG.PREVIEW);
  await page.waitForFunction(() => !window.__app.S.saving && window.__app.S.lastSavedAt);
  const saveText = (await page.textContent('#savestate')).trim();
  ok(preview ? /^이 컴퓨터에만 보관 \d\d:\d\d$/.test(saveText) : /^기록 보관됨 \d\d:\d\d$/.test(saveText), `${tag}: 위쪽 저장 표시 "${saveText}"`);
  await page.click('#btn-submit');
  await page.waitForSelector('#ov-ask:not(.hide)');
  const askBody = await page.textContent('#ov-ask-body');
  ok(preview ? (askBody.indexOf('선생님께 가지 않고') >= 0 && askBody.indexOf('기지에 보냅니다') < 0) : askBody.indexOf('다섯 기록을 모두 기지에 보냅니다') === 0, `${tag}: 제출 확인 창 "${askBody.slice(0, 30)}…"`);
  await page.click('#ov-ask-yes');
  await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
  await chk('엔딩');
  const line = await page.locator('#end-line').textContent();
  ok(line.indexOf(`${nb}반 ${nn}번 대원의 수첩이`) === 0, `${tag}: 엔딩 문장에 반·번호 ("${line.slice(0, 22)}…")`);
  const endText = await page.locator('#sc-end').innerText();
  if (preview) ok(endText.indexOf('저장되지 않았습니다') >= 0 && endText.indexOf('제출이 끝난 것입니다') < 0 && endText.indexOf('제출 시각') < 0, `${tag}: 둘러보기 엔딩은 "저장되지 않았습니다" (제출 끝·제출 시각 문구 없음)`);
  else ok(endText.indexOf('이 화면이 보이면 제출이 끝난 것입니다') >= 0 && /제출 시각 · 2026/.test(endText), `${tag}: 반 서버 엔딩은 옛 판 그대로 (제출 시각·제출 끝 문구)`);
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
  const errors = [];
  const google = [];
  async function newPage(vp, extra, allowNetFail) {
    const ctx = await browser.newContext({ viewport: vp || { width: 1366, height: 768 } });
    if (extra) await extra(ctx);
    await ctx.addInitScript(() => { window.__pledgeMs = 0; });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      // 5-2처럼 일부러 연결을 끊은 장면에서는 그 끊김(ERR_FAILED)만 봐준다. 다른 오류는 그대로 센다.
      if (allowNetFail && /net::ERR_FAILED/.test(m.text())) return;
      errors.push(m.text());
    });
    page.on('request', (r) => { if (/script\.google/.test(r.url())) google.push(r.url()); });
    page.on('dialog', (d) => d.accept());
    return { ctx, page };
  }

  // 1) 둘러보기 (?s 없음) — 화면 폭 3가지에서 처음부터 제출까지
  for (const vp of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await newPage(vp);
    await page.goto(base);
    const tag = '둘러보기' + vp.width;
    ok(await visible(page, '#preview-band'), `${tag}: 둘러보기 띠 보임 ("${(await page.textContent('#preview-msg')).trim()}")`);
    ok(await visible(page, '#preview-link') && await page.getAttribute('#preview-link', 'href') === 'setup.html', `${tag}: 띠에 setup.html 링크`);
    ok(await visible(page, '#teacher-link'), `${tag}: 시작 화면 "선생님: 우리 반 게임 만들기" 링크 보임`);
    ok(await page.locator('input[name=school], #in-name').count() === 0, `${tag}: 학교·이름 칸 없음`);
    await playThrough(page, { ban: '2', num: '07', tag, widthCheck: true });
    const rows = await page.evaluate(() => JSON.parse(localStorage.getItem('terra-web-stub-server') || '{}'));
    ok(rows['2/7'] && rows['2/7'].submitted && rows['2/7'].answers[4].indexOf('답 5') > 0, `${tag}: 스텁에 2/7 제출·답 5칸 저장 ("07" → "7")`);
    if (vp.width === 1366) {
      // 이어 쓰기: 같은 반·번호로 다시 들어오면 제출한 기록(엔딩)으로, 새 번호는 쓰던 답이 돌아온다
      await page.reload();
      await page.fill('#in-ban', '2'); await page.fill('#in-num', '7'); await page.click('#btn-start');
      await page.waitForSelector('#ov-ask:not(.hide)');
      await page.click('#ov-ask-no');
      ok(await visible(page, '#sc-start') && !(await visible(page, '#who-badge')) && await page.evaluate(() => window.__app.S.row === 0)
        && (await page.textContent('#start-err')).indexOf('다시 적고') >= 0, `${tag}: 번호 확인에서 "아니요" → 시작 화면 그대로, 줄 정보 지움`);
      await page.click('#btn-start');
      await confirmMine(page, tag);
      await page.waitForSelector('#sc-end:not(.hide)');
      ok(true, `${tag}: 같은 반·번호로 다시 들어오면 제출 끝 화면`);
      await page.click('#btn-reopen');
      await page.waitForSelector('#sc-review:not(.hide)');
      ok((await page.inputValue('#rv-ta-0')).indexOf('답 1') > 0, `${tag}: 기록 다시 열기 → 1-(가) 답이 그대로`);
      await page.evaluate(() => { window.onbeforeunload = null; });
      await page.reload();
      await page.fill('#in-ban', '3'); await page.fill('#in-num', '5'); await page.click('#btn-start');
      await passPledge(page); await page.click('#btn-brief'); await page.click('#btn-story-skip');
      await page.fill('#q-answer', '쓰다 만 답'); await page.locator('#q-answer').blur();
      await page.waitForFunction(() => !window.__app.S.saving && !window.__app.S.dirty);
      await page.evaluate(() => { window.onbeforeunload = null; });
      await page.reload();
      await page.fill('#in-ban', '3'); await page.fill('#in-num', '5'); await page.click('#btn-start');
      await confirmMine(page, tag);
      await page.waitForSelector('#sc-quest:not(.hide)');
      await page.click('#btn-story-skip');
      ok(await page.inputValue('#q-answer') === '쓰다 만 답', `${tag}: 3반 5번 다시 들어오면 브리핑 건너뛰고 쓰던 답 이어 쓰기`);
      // 잘못된 입력
      await page.evaluate(() => { window.onbeforeunload = null; });
      await page.reload();
      await page.fill('#in-ban', '가'); await page.fill('#in-num', '1'); await page.click('#btn-start');
      ok((await page.textContent('#start-err')).indexOf('숫자') >= 0, `${tag}: 반에 글자를 넣으면 "숫자로만" 안내`);
    }
    await ctx.close();
  }

  // 2) ?stub (배포 ID가 있어도 강제 스텁) — 서버로 아무것도 가지 않는다
  {
    const before = google.length;
    const { ctx, page } = await newPage();
    await page.goto(base + '?stub&s=' + SID);
    ok(await page.evaluate(() => window.__app.CFG.API_URL === '' && window.__app.CFG.STUB), '?stub: API_URL 비움(스텁)');
    ok(await visible(page, '#preview-band') && !(await visible(page, '#teacher-link')), `?stub: 미리 보기 띠 보임("${(await page.textContent('#preview-msg')).trim()}"), 선생님 링크 숨김`);
    await playThrough(page, { ban: '1', num: '1', tag: 'stub', widthCheck: false });
    ok(google.length === before, '?stub: script.google.com 요청 0건');
    await ctx.close();
  }

  // 3) ?s=<배포 ID> — 가짜 반 서버. 첫 등록 요청은 일부러 답하지 않아 끊고 다시 보내는지 본다(시간은 1.5초로 줄여서)
  {
    const fake = fakeServer();
    fake.hangFirst = 1;
    const { ctx, page } = await newPage(null, async (c) => {
      await c.route('https://script.google.com/**', fake.handle);
      await c.addInitScript(() => {
        Object.defineProperty(window, 'CFG', { configurable: true, get() { return undefined; },
          set(v) { v.TIMEOUT_MS = 1500; Object.defineProperty(window, 'CFG', { value: v, writable: true, configurable: true }); } });
      });
    });
    await page.goto(base + '?s=' + SID);
    ok(await page.evaluate((sid) => window.__app.CFG.API_URL === 'https://script.google.com/macros/s/' + sid + '/exec', SID), '?s: API_URL = script.google.com/macros/s/<ID>/exec');
    ok(!(await visible(page, '#preview-band')) && !(await visible(page, '#teacher-link')), '?s: 둘러보기 띠·선생님 링크 숨김');
    await playThrough(page, { ban: '4', num: '12', tag: '반서버', widthCheck: true });
    const regs = fake.reqs.filter((r) => r.body.action === 'register');
    const saves = fake.reqs.filter((r) => r.body.action === 'save');
    ok(regs.length === 1 && JSON.stringify(regs[0].body) === JSON.stringify({ action: 'register', ban: '4', num: '12' }), '?s: 첫 요청이 끊긴 뒤 다시 보낸 register {action,ban,num} 1건 도착');
    ok(fake.reqs.every((r) => r.method === 'POST' && /^text\/plain;charset=utf-8$/i.test(r.ct || '')), '?s: 모두 POST · Content-Type text/plain;charset=utf-8');
    const fin = saves.filter((r) => r.body.isFinal);
    ok(saves.length >= 5 && saves.every((r) => r.body.row === 2 && r.body.answers.length === 5 && Object.keys(r.body).sort().join() === 'action,answers,ban,base,isFinal,num,row,seq'),
      `?s: save ${saves.length}건 모두 {action,row,ban,num,answers[5],isFinal,seq,base}`);
    const seqs = saves.map((r) => r.body.seq);
    const sess = seqs[0].split(':')[0];
    ok(seqs.every((q, i) => /^[A-Za-z0-9]{4,40}:\d+$/.test(q) && q.split(':')[0] === sess && (i === 0 || +q.split(':')[1] > +seqs[i - 1].split(':')[1])),
      `?s: seq는 한 세션에서 늘어나는 번호 (${seqs[0]} … ${seqs[seqs.length - 1]})`);
    ok(fin.length === 1 && fake.rows['4/12'].submitted && fake.rows['4/12'].answers[3].indexOf('답 4') > 0, '?s: 최종 제출 1건, 서버 줄에 답 5칸');
    const ls = await page.evaluate(() => Object.keys(localStorage));
    ok(ls.indexOf('terra-web:' + SID + ':4:12') >= 0 && ls.indexOf('terra-web-stub-server') < 0, '?s: 이 컴퓨터 사본은 반 서버 칸(terra-web:<ID>:반:번호), 스텁은 안 씀');
    // 같은 반·번호로 다시 → 서버 답으로 이어짐
    await page.evaluate(() => { window.onbeforeunload = null; });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.fill('#in-ban', '4'); await page.fill('#in-num', '12'); await page.click('#btn-start');
    await confirmMine(page, '?s');
    await page.waitForSelector('#sc-end:not(.hide)');
    ok(true, '?s: 이 컴퓨터 기록을 지워도 같은 반·번호면 서버 기록으로 제출 끝 화면');
    await ctx.close();
  }

  // 4) 서버가 저장을 거부하면 띠에 서버 말이 뜨고, 다시 저장 단추가 있다
  {
    const { ctx, page } = await newPage();
    await page.goto(base);
    await page.fill('#in-ban', '5'); await page.fill('#in-num', '5'); await page.click('#btn-start');
    await passPledge(page); await page.click('#btn-brief'); await page.click('#btn-story-skip');
    await page.evaluate(() => { window.__stub.okFalse = 1; });
    await page.fill('#q-answer', '거부될 답'); await page.locator('#q-answer').blur();
    await page.waitForSelector('#banner:not(.hide)');
    ok((await page.textContent('#banner-msg')).indexOf('스텁') >= 0, '거부: 저장 실패 띠에 서버 msg');
    await page.click('#banner-retry');
    await page.waitForSelector('#banner.hide', { state: 'attached' });
    ok(true, '거부: 다시 저장 → 띠 사라짐');
    await page.evaluate(() => { window.onbeforeunload = null; });
    await ctx.close();
  }

  // 5) 잘린 주소 (?s 형식 틀림)
  {
    const { ctx, page } = await newPage({ width: 390, height: 844 });
    await page.goto(base + '?s=AKfycb-short');
    ok((await page.textContent('#preview-msg')).indexOf('잘린') >= 0 && !(await visible(page, '#preview-link')), '잘린 주소: 띠에 "주소가 잘린 것 같아요", 만들기 링크 숨김');
    ok(!(await visible(page, '#teacher-link')) && await page.evaluate(() => window.__app.CFG.SETUP === false), '잘린 주소: 시작 화면 "선생님: 우리 반 게임 만들기" 링크도 숨김');
    await page.fill('#in-ban', '1'); await page.fill('#in-num', '1'); await page.click('#btn-start');
    ok((await page.textContent('#start-err')).indexOf('잘린') >= 0 && await visible(page, '#sc-start'), '잘린 주소: 시작이 막히고 안내');
    await noHScroll(page, '잘린 주소 390');
    await shot(page, '잘린주소-390');
    await ctx.close();
  }

  // 5-2) 형식은 맞지만 중간에서 잘린 배포 ID(40자) → 서버가 404(CORS 없음)라 연결 실패 → "주소가 잘렸을 수 있어요"
  //      실제 길이(AKfycb… 74자)면 같은 실패라도 "잠시 뒤 다시"만
  for (const [sid, cut] of [['AKfycbx' + 'a'.repeat(33), true], ['AKfycb' + 'Q'.repeat(68), false]]) {
    const { ctx, page } = await newPage(null, async (c) => {
      await c.route('https://script.google.com/**', (route) => route.abort('failed'));
      await c.addInitScript(() => {
        Object.defineProperty(window, 'CFG', { configurable: true, get() { return undefined; },
          set(v) { v.TIMEOUT_MS = 1500; Object.defineProperty(window, 'CFG', { value: v, writable: true, configurable: true }); } });
      });
    }, true);
    await page.goto(base + '?s=' + sid);
    ok(!(await visible(page, '#preview-band')), `ID ${sid.length}자: 형식은 맞아 띠 없음`);
    await page.fill('#in-ban', '1'); await page.fill('#in-num', '1'); await page.click('#btn-start');
    await page.waitForFunction(() => document.getElementById('start-err').textContent.length > 0, null, { timeout: 15000 });
    const msg = await page.textContent('#start-err');
    ok(cut ? msg.indexOf('주소가 잘렸을 수 있어요') >= 0 : (msg.indexOf('잠시 뒤 다시') >= 0 && msg.indexOf('잘렸') < 0), `ID ${sid.length}자 연결 실패: "${msg}"`);
    await ctx.close();
  }

  // 5-3) 12/8 Codex 지적으로 고친 것들 — 고치기 전 코드에서는 실패한다
  const fastCfg = async (c, noBeacon) => {
    await c.addInitScript((nb) => {
      if (nb) Object.defineProperty(Navigator.prototype, 'sendBeacon', { configurable: true, value: undefined });
      Object.defineProperty(window, 'CFG', { configurable: true, get() { return undefined; },
        set(v) { v.TIMEOUT_MS = 1500; Object.defineProperty(window, 'CFG', { value: v, writable: true, configurable: true }); } });
    }, !!noBeacon);
  };
  const toWriting = async (page) => {
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
    await page.click('#btn-brief'); await page.click('#btn-story-skip');
    await page.waitForSelector('#writing:not(.hide)');
  };
  const saved = (page) => page.waitForFunction(() => !window.__app.S.saving && !window.__app.S.dirty, null, { timeout: 15000 });
  // (가) 연결 중에 번호를 고쳐 Enter를 또 누름 → 앞 요청만 처리, 번호가 섞이지 않는다
  {
    const fake = fakeServer(); fake.delay = 1200;
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c); });
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '1'); await page.fill('#in-num', '7'); await page.press('#in-num', 'Enter');
    await page.fill('#in-num', '8'); await page.press('#in-num', 'Enter');
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => ({ num: window.__app.S.num, row: window.__app.S.row, badge: document.getElementById('who-badge').textContent }));
    const regs = fake.reqs.filter((r) => r.body.action === 'register');
    ok(regs.length === 1 && st.num === '7' && st.badge === '1반 7번' && st.row === fake.rows['1/7'].row,
      `연결 중 Enter 두 번: 등록 ${regs.length}번, 화면 ${st.badge}·row ${st.row} (7번 줄 ${fake.rows['1/7'].row})`);
    await ctx.close();
  }
  // (나) 최종 제출이 연결 실패 → 띠의 '다시 저장'은 다시 '제출'로 보낸다
  {
    const fake = fakeServer();
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c); }, true);
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '2'); await page.fill('#in-num', '3'); await page.click('#btn-start');
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
    await page.click('#btn-brief');
    for (let st = 0; st < 5; st++) {
      await page.waitForSelector('#sc-quest:not(.hide) #dialogue:not(.hide)');
      await page.click('#btn-story-skip');
      await page.fill('#q-answer', '제출 재시도 답 ' + (st + 1));
      await page.click('#btn-next');
      if (st < 3) { await page.waitForSelector('#ov-spirit:not(.hide)'); await page.click('#ov-spirit-ok'); }
    }
    await page.waitForSelector('#sc-review:not(.hide)');
    await saved(page);
    fake.failNext = 3;
    await page.click('#btn-submit'); await page.click('#ov-ask-yes');
    await page.waitForSelector('#banner:not(.hide)', { timeout: 15000 });
    ok(!fake.rows['2/3'].submitted, '제출 실패: 서버는 아직 제출 안 됨');
    await page.click('#banner-retry');
    await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
    const last = fake.reqs.filter((r) => r.body.action === 'save').pop();
    ok(fake.rows['2/3'].submitted && last.body.isFinal === true && await page.locator('#banner').evaluate((e) => e.classList.contains('hide')),
      `제출 실패 뒤 다시 저장: 제출로 다시 보냄(isFinal ${last.body.isFinal}) → 서버 제출됨·엔딩·띠 사라짐`);
    await ctx.close();
  }
  // (다) 저장은 서버에 갔는데 응답만 끊김 → 더 써 두고 새로고침 → 더 새 초안이 살아 있다
  {
    const fake = fakeServer(); fake.clock = 1;
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c, true); }, true);
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '3'); await page.fill('#in-num', '4'); await page.click('#btn-start');
    await toWriting(page);
    await page.fill('#q-answer', '첫 답'); await page.locator('#q-answer').blur(); await saved(page);
    fake.dropReply = 3;
    await page.fill('#q-answer', '둘째 답'); await page.locator('#q-answer').blur();
    await page.waitForSelector('#banner:not(.hide)', { timeout: 15000 });
    ok(fake.rows['3/4'].answers[0] === '둘째 답', '응답 끊김: 서버에는 둘째 답이 써짐');
    await page.fill('#q-answer', '셋째 답 (아직 안 보냄)');
    await page.reload();
    await page.fill('#in-ban', '3'); await page.fill('#in-num', '4'); await page.click('#btn-start');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 }); await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-quest:not(.hide)', { timeout: 15000 });
    await page.click('#btn-story-skip');
    const v = await page.inputValue('#q-answer');
    ok(v === '셋째 답 (아직 안 보냄)', `응답 끊긴 뒤 다시 들어옴: 이 컴퓨터의 더 새 초안이 살아 있음 ("${v}")`);
    await ctx.close();
  }
  // (라) 저장 전에 창을 떠남 → 떠나는 순간 한 번 보낸다(sendBeacon)
  {
    const fake = fakeServer();
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c); });
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '4'); await page.fill('#in-num', '5'); await page.click('#btn-start');
    await toWriting(page);
    await page.fill('#q-answer', '떠나기 직전 답');
    // 진짜로 떠나면 Playwright가 그 뒤의 beacon 요청을 가로채지 못해, 떠날 때 오는 pagehide 사건을 그대로 일으킨다
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
    for (let i = 0; i < 30 && fake.rows['4/5'].answers[0] !== '떠나기 직전 답'; i++) await new Promise((r) => setTimeout(r, 100));
    const b = fake.reqs.filter((r) => r.body.action === 'save').pop();
    ok(fake.rows['4/5'].answers[0] === '떠나기 직전 답' && b && /^text\/plain/.test(b.ct) && typeof b.body.seq === 'string',
      `창을 떠날 때 저장 안 된 글을 보냄 (서버 1-(가) "${fake.rows['4/5'].answers[0]}")`);
    await ctx.close();
  }
  // (가-2) '쓰던 기록이 있어요' 확인 창이 뜬 채로 번호를 고쳐 Enter → 무시, 확인하면 7번 그대로
  {
    const fake = fakeServer();
    fake.rows['1/7'] = { row: 2, answers: ['7번 답', '', '', '', ''], submitted: false, submittedAt: '', savedAt: '2026-12-01 09:00' };
    fake.rows['1/8'] = { row: 3, answers: ['8번 답', '', '', '', ''], submitted: false, submittedAt: '', savedAt: '2026-12-01 09:00' };
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c); });
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '1'); await page.fill('#in-num', '7'); await page.press('#in-num', 'Enter');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 });
    await page.fill('#in-num', '8', { force: true }); await page.press('#in-num', 'Enter');
    await page.waitForTimeout(800);
    await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-quest:not(.hide)', { timeout: 15000 });
    await page.click('#btn-story-skip');
    const st = await page.evaluate(() => ({ num: window.__app.S.num, row: window.__app.S.row, v: document.getElementById('q-answer').value }));
    const regs = fake.reqs.filter((r) => r.body.action === 'register').length;
    ok(regs === 1 && st.num === '7' && st.row === 2 && st.v === '7번 답', `확인 창 중 Enter: 등록 ${regs}번, ${st.num}번·row ${st.row}·답 "${st.v}"`);
    await ctx.close();
  }
  // (다-2) 응답이 끊긴 저장 뒤 다음 저장은 아예 못 감 → 다시 들어와도 더 새 초안이 살아 있다
  {
    const fake = fakeServer(); fake.clock = 1;
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c, true); }, true);
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '3'); await page.fill('#in-num', '5'); await page.click('#btn-start');
    await toWriting(page);
    await page.fill('#q-answer', '첫 답'); await page.locator('#q-answer').blur(); await saved(page);
    fake.dropReply = 3;
    await page.fill('#q-answer', '둘째 답'); await page.locator('#q-answer').blur();
    await page.waitForSelector('#banner:not(.hide)', { timeout: 15000 });
    fake.failNext = 3;
    await page.fill('#q-answer', '셋째 답'); await page.locator('#q-answer').blur();   // 이 저장은 서버에 닿지 못한다
    await page.waitForFunction(() => !window.__app.S.saving && window.__app.S.failed, null, { timeout: 15000 });
    await page.fill('#q-answer', '넷째 답 (안 보냄)');
    await page.reload();
    await page.fill('#in-ban', '3'); await page.fill('#in-num', '5'); await page.click('#btn-start');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 }); await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-quest:not(.hide)', { timeout: 15000 }); await page.click('#btn-story-skip');
    const v = await page.inputValue('#q-answer');
    ok(fake.rows['3/5'].answers[0] === '둘째 답' && v === '넷째 답 (안 보냄)', `응답 끊김 + 다음 저장 실패 뒤: 서버 "${fake.rows['3/5'].answers[0]}", 화면 "${v}"`);
    await ctx.close();
  }
  // (다-3) 다른 기기에서 같은 답으로 최종 제출했으면, 이 컴퓨터의 옛 초안은 되살리지 않는다
  {
    const fake = fakeServer(); fake.clock = 1;
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c, true); }, true);
    await page.goto(base + '?s=' + SID);
    await page.fill('#in-ban', '3'); await page.fill('#in-num', '6'); await page.click('#btn-start');
    await toWriting(page);
    await page.fill('#q-answer', '첫 답'); await page.locator('#q-answer').blur(); await saved(page);
    fake.dropReply = 3;
    await page.fill('#q-answer', '둘째 답'); await page.locator('#q-answer').blur();
    await page.waitForSelector('#banner:not(.hide)', { timeout: 15000 });
    await page.fill('#q-answer', '옛 초안');
    const r = fake.rows['3/6']; r.submitted = true; r.submittedAt = '2026-12-01 11:00'; r.savedAt = '2026-12-01 11:00';   // 다른 기기가 '둘째 답' 그대로 제출
    await page.reload();
    await page.fill('#in-ban', '3'); await page.fill('#in-num', '6'); await page.click('#btn-start');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 }); await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
    const st = await page.evaluate(() => ({ a: window.__app.S.answers[0], dirty: window.__app.S.dirty }));
    ok(st.a === '둘째 답' && !st.dirty, `다른 기기 제출 뒤 다시 들어옴: 서버 제출 답 "${st.a}", 옛 초안 안 살림`);
    await ctx.close();
  }
  // (바) 다짐 화면·평가 띠 (꼬꼬와 같음)
  {
    const fake = fakeServer();
    const { ctx, page } = await newPage(null, async (c) => { await c.route('https://script.google.com/**', fake.handle); await fastCfg(c); });
    await page.goto(base + '?s=' + SID);
    ok(!(await visible(page, '#eval-band')), '평가 띠: 시작 화면에서는 안 보임');
    await page.fill('#in-ban', '7'); await page.fill('#in-num', '1'); await page.click('#btn-start');
    await page.waitForSelector('#pledge .pl-ask.on', { timeout: 15000 });
    const lines = await page.$$eval('#pledge .pl-lines p.on', (ps) => ps.map((p) => p.textContent));
    ok(lines.length === 6 && lines[0] === '사회과 서·논술형 수행평가입니다.' && lines.includes('떠들면 0점 처리될 수 있습니다.') && lines.includes('종이 평가지도 준비되어 있습니다.'),
      `다짐: 안내 6줄 (${lines.join(' / ')})`);
    ok(!(await visible(page, '#eval-band')) && !(await visible(page, '#sc-brief')), '다짐 중: 평가 띠·브리핑 안 보임');
    await page.fill('#pledge-in', '혼자 쓰겠습니다'); await page.press('#pledge-in', 'Enter');
    ok(await visible(page, '#pledge') && await page.locator('#pledge-in').evaluate((e) => e.classList.contains('bad')), '다짐: 틀린 문장이면 안 넘어감(흔들림)');
    await page.fill('#pledge-in', '');
    await page.evaluate(() => { const i = document.getElementById('pledge-in'); const dt = new DataTransfer(); dt.setData('text/plain', '혼자 생각해서 쓰겠습니다');
      i.focus(); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    ok(await page.inputValue('#pledge-in') === '', '다짐: 붙여넣기는 막힘');
    await page.fill('#pledge-in', '혼자  생각해서 쓰겠습니다 '); await page.press('#pledge-in', 'Enter');
    await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
    ok(!(await visible(page, '#pledge')), '다짐: 똑같이 치면(띄어쓰기 무관) 브리핑으로');
    const band = await page.textContent('#eval-band');
    ok(await visible(page, '#eval-band') && band.trim() === '⚠ 이것은 평가입니다 · 떠들면 0점 처리될 수 있습니다', `평가 띠: 게임 중 보임 ("${band.trim()}")`);
    await noHScroll(page, '평가 띠 1366');
    await page.click('#btn-brief');
    for (let st = 0; st < 5; st++) {
      await page.waitForSelector('#sc-quest:not(.hide) #dialogue:not(.hide)');
      await page.click('#btn-story-skip');
      await page.fill('#q-answer', '띠 시험 ' + (st + 1));
      await page.click('#btn-next');
      if (st < 3) { await page.waitForSelector('#ov-spirit:not(.hide)'); await page.click('#ov-spirit-ok'); }
    }
    await page.waitForSelector('#sc-review:not(.hide)');
    ok(await visible(page, '#eval-band'), '평가 띠: 검토 화면에서 보임');
    await page.click('#btn-submit'); await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
    ok(!(await visible(page, '#eval-band')), '평가 띠: 제출 뒤 끝 화면에서는 숨김');
    await page.click('#btn-reopen');
    await page.waitForSelector('#sc-review:not(.hide)');
    ok(await visible(page, '#eval-band'), '평가 띠: 기록 다시 열기 중에는 다시 보임');
    // 다시 들어오면(이어 쓰기) 다짐은 안 나온다
    await page.reload();
    await page.fill('#in-ban', '7'); await page.fill('#in-num', '1'); await page.click('#btn-start');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 }); await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
    ok(!(await visible(page, '#pledge')), '다시 들어온 학생에게는 다짐이 안 나옴');
    await ctx.close();
  }
  // (바-2) 폰 폭에서 다짐·띠가 넘치지 않는다
  {
    const { ctx, page } = await newPage({ width: 390, height: 844 });
    await page.goto(base);
    await page.fill('#in-ban', '8'); await page.fill('#in-num', '2'); await page.click('#btn-start');
    await page.waitForSelector('#pledge .pl-ask.on', { timeout: 15000 });
    await noHScroll(page, '다짐 390');
    await shot(page, '다짐-390');
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)');
    const r = await page.locator('#eval-band').evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
    ok(r.sw <= r.cw, `평가 띠 390: 글이 잘리지 않음 (${r.sw}/${r.cw})`);
    await noHScroll(page, '평가 띠 390');
    await shot(page, '평가띠-390');
    await ctx.close();
  }
  // (마) 깨진 매개변수 이름(&%=1)이 붙어도 게임이 뜬다
  {
    const { ctx, page } = await newPage();
    await page.goto(base + '?s=' + SID + '&%=1');
    ok(await page.evaluate(() => !!(window.__app && window.__app.CFG.SID)), '깨진 매개변수 이름이 붙어도 설정이 읽힘');
    await ctx.close();
  }

  // 6) localhost 에서만 ?api= 덮어쓰기 (127.0.0.1 로 연 이 검사는 허용, 외부 주소 값은 거부)
  {
    const fake = fakeServer();
    const { ctx, page } = await newPage(null, async (c) => { await c.route('http://localhost:9/**', fake.handle); });
    await page.goto(base + '?api=' + encodeURIComponent('http://localhost:9/exec'));
    ok(await page.evaluate(() => window.__app.CFG.API_URL === 'http://localhost:9/exec'), '?api: localhost 주소로 덮어씀');
    await page.fill('#in-ban', '6'); await page.fill('#in-num', '3'); await page.click('#btn-start');
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)');
    ok(fake.reqs.length === 1 && fake.reqs[0].body.action === 'register', '?api: 등록 요청이 localhost 가짜 서버로');
    await page.goto(base + '?api=' + encodeURIComponent('https://evil.example.com/exec'));
    ok(await page.evaluate(() => window.__app.CFG.API_URL === ''), '?api: localhost 아닌 주소는 무시');
    await ctx.close();
  }

  await browser.close();
  srv.close();
  const realErr = errors.filter((e) => !/net::ERR_ABORTED|signal is aborted|AbortError/.test(e));
  ok(realErr.length === 0, `콘솔 오류 ${realErr.length}건` + (realErr.length ? ': ' + realErr.slice(0, 5).join(' | ') : ''));
  console.log('-'.repeat(62));
  console.log(fails ? `실패 ${fails}개` : '전부 통과');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
