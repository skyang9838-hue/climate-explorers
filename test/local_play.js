// 통합 플레이 검사 — 진짜 server/Code.js(가짜 GAS 위, test/local_server.js)에 게임 화면 web/ 을 ?api= 로 붙여 끝까지 플레이한다.
//
//   node test/local_play.js       (playwright 는 저장소에 깔지 않는다. PW_DIR=<playwright 를 깐 폴더>)
//   SHOTS=<폴더> 를 주면 장면마다 캡처를 남긴다.
//
// 보는 것
//   1. 화면 폭 1366·1024·390 에서 처음부터 최종 제출까지 → 가짜 '답안' 탭의 C~G 칸에 문항별 답이 제자리에, H 제출완료, J 제출 시각.
//      장면(시작·브리핑·문항 5개·검토·엔딩)마다 가로 넘침을 px 로 잰다.
//   2. 새로고침 + 이 컴퓨터 기록 지움 → 같은 반·번호로 이어 쓰기(서버 답으로 돌아옴).
//   3. 서버를 잠깐 끔 → 저장 실패 띠 → 서버 켜고 '다시 저장' → 띠 사라짐, 시트에 새 답.
//   4. 선생님이 시트를 정렬해 줄이 바뀜 → 저장이 반·번호로 자기 줄을 다시 찾고, 화면이 새 줄 번호를 따른다.
//   5. 제출 뒤 다시 들어오면 엔딩(제출 시각), 기록 다시 열기.
//   6. 서버가 꺼진 채 시작하면 시작 화면에 안내.
//   7. 둘러보기 ↔ setup.html 링크 왕복, 서버 완료 화면(doGet) 390 폭 렌더.
// 실제 구글에는 아무것도 보내지 않는다.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { create: createApi } = require('./local_server');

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

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : '실패 ') + msg); if (!cond) fails++; };

function serveWeb() {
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

const widthRows = [];   // [폭, 장면, 넘침 px]
// 처음 시작하는 학생의 다짐 화면 통과 (문장 똑같이 치고 Enter)
async function passPledge(page) {
  await page.waitForSelector('#pledge .pl-ask.on', { timeout: 15000 });
  await page.fill('#pledge-in', '혼자 생각해서 쓰겠습니다');
  await page.press('#pledge-in', 'Enter');
}

async function measure(page, vw, scene) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, cw: document.documentElement.clientWidth }));
  const over = Math.max(m.sw, m.bw) - m.cw;
  widthRows.push([vw, scene, over, m.cw]);
  return over;
}
async function shot(page, name) { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); }
const noLeave = (page) => page.evaluate(() => { window.onbeforeunload = null; });
const waitSaved = (page) => page.waitForFunction(() => !window.__app.S.saving && !window.__app.S.dirty, null, { timeout: 15000 });

// 문항별 답. 2번째는 = 로 시작해 수식 막기도 본다.
const answersFor = (tag) => [
  `${tag} 1-(가): 일 년 내내 기온이 높아 열대 기후이다`,
  `=${tag} 1-(나): 기온이 낮다`,
  `${tag} 1-(다): 건조하다`,
  `${tag} 2번: 집을 높게 짓는다`,
  `${tag} 3번: 옷차림이 다르다`,
];

async function enter(page, ban, num) {
  await page.fill('#in-ban', ban); await page.fill('#in-num', num);
  await page.click('#btn-start');
}

async function playThrough(page, { ban, num, tag, vw }) {
  const ans = answersFor(tag);
  await measure(page, vw, '시작'); await shot(page, `${tag}-시작`);
  await enter(page, ban, num);
  await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
  await measure(page, vw, '브리핑');
  await page.click('#btn-brief');
  for (let st = 0; st < 5; st++) {
    await page.waitForSelector('#sc-quest:not(.hide) #dialogue:not(.hide)');
    await page.click('#btn-story-skip');
    await page.waitForSelector('#writing:not(.hide)');
    await page.fill('#q-answer', ans[st]);
    await measure(page, vw, '문항' + (st + 1)); await shot(page, `${tag}-문항${st + 1}`);
    await page.click('#btn-next');
    if (st < 3) { await page.waitForSelector('#ov-spirit:not(.hide)'); await page.click('#ov-spirit-ok'); }
  }
  await page.waitForSelector('#sc-review:not(.hide)');
  await measure(page, vw, '검토(제출 전)'); await shot(page, `${tag}-검토`);
  await page.click('#btn-submit');
  await page.waitForSelector('#ov-ask:not(.hide)');
  await measure(page, vw, '제출 확인창');
  await page.click('#ov-ask-yes');
  await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
  await measure(page, vw, '엔딩(제출 뒤)'); await shot(page, `${tag}-엔딩`);
  return ans;
}

const rowOf = (api, ban, num) => api.sheet().rows.find((r) => String(r['반']) === ban && String(r['번호']) === num);
const short = (s) => (typeof s === 'object' ? JSON.stringify(s) : String(s)).slice(0, 34);

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const web = await serveWeb();
  const base = `http://127.0.0.1:${web.address().port}/`;
  const api = createApi();
  await api.start();
  const API = `http://localhost:${api.port}`;          // 경로 없이도 되는지 본다(config.js)
  const game = (extra = '') => base + '?api=' + encodeURIComponent(API) + extra;
  console.log('게임 ' + base + '   가짜 반 서버 ' + API + '/exec');

  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
  const errors = [];
  async function newPage(vp) {
    const ctx = await browser.newContext({ viewport: vp || { width: 1366, height: 768 } });
    await ctx.addInitScript(() => { window.__pledgeMs = 0; });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('dialog', (d) => d.accept());
    return { ctx, page };
  }

  // 1) 세 폭에서 처음부터 최종 제출까지 → 시트 확인
  const plays = [{ w: 1366, h: 768, ban: '3', num: '07' }, { w: 1024, h: 768, ban: '3', num: '8' }, { w: 390, h: 844, ban: '04', num: '1' }];
  for (const p of plays) {
    const { ctx, page } = await newPage({ width: p.w, height: p.h });
    await page.goto(game());
    ok(await page.evaluate((a) => window.__app.CFG.API_URL === a, API), `${p.w}: ?api=${API} (경로 없음) 로 서버 주소를 덮어씀`);
    ok(!(await page.locator('#preview-band').isVisible()), `${p.w}: 반 서버에 붙으면 둘러보기 띠 숨김`);
    const tag = 'W' + p.w;
    const ans = await playThrough(page, { ban: p.ban, num: p.num, tag, vw: p.w });
    const nb = String(+p.ban), nn = String(+p.num);
    const r = rowOf(api, nb, nn);
    ok(!!r, `${p.w}: 시트에 ${nb}반 ${nn}번 줄이 생김 (${r ? r._row + '행' : '없음'})`);
    if (r) {
      const cols = ['1-(가)', '1-(나)', '1-(다)', '2번', '3번'];
      const same = cols.every((c, i) => r[c] === ans[i]);
      ok(same, `${p.w}: C~G 칸에 문항별 답이 제자리 (1-(나) "=" 시작 글도 수식이 아닌 글로: ${short(r['1-(나)'])})`);
      ok(r['상태'] === '제출완료' && /^2026-12-01 \d\d:\d\d:\d\d$/.test(r['최종 제출 시각']) && r['마지막 저장'] && r['최초 접속'],
        `${p.w}: H 상태 "${r['상태']}", I 마지막 저장 ${r['마지막 저장']}, J 제출 ${r['최종 제출 시각']}, K 최초 접속 ${r['최초 접속']}`);
      const stamp = await page.textContent('#end-stamp');
      ok(stamp.indexOf(r['최종 제출 시각']) >= 0, `${p.w}: 엔딩 제출 시각 = 시트 J칸 ("${stamp.trim()}")`);
    }
    await noLeave(page);
    await ctx.close();
  }

  // 2~5) 이어 쓰기 · 서버 끔 · 정렬 · 제출 뒤
  {
    const { ctx, page } = await newPage();
    await page.goto(game());
    await enter(page, '5', '5');
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)');
    await page.click('#btn-brief'); await page.click('#btn-story-skip');
    await page.fill('#q-answer', '첫 답: 덥고 비가 많다'); await page.locator('#q-answer').blur();
    await waitSaved(page);
    let r = rowOf(api, '5', '5');
    ok(r && r['1-(가)'] === '첫 답: 덥고 비가 많다' && r['상태'] === '작성중', `이어 쓰기 전: 시트 ${r && r._row}행 C칸 저장·작성중`);

    // 새로고침 + 이 컴퓨터 기록 지움 → 서버 답으로 이어 쓰기
    await noLeave(page);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await enter(page, '5', '05');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 });
    ok(/5반 5번으로 쓰던 기록이 있어요/.test(await page.textContent('#ov-ask-title')), '이어 쓰기: 서버에 쓴 기록이 있어 번호 확인 창이 뜸');
    await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-quest:not(.hide)');
    ok(!(await page.locator('#sc-brief').isVisible()), '이어 쓰기: 브리핑을 건너뛰고 바로 탐사');
    await page.click('#btn-story-skip');
    ok(await page.inputValue('#q-answer') === '첫 답: 덥고 비가 많다', '이어 쓰기: 이 컴퓨터 기록을 지워도 서버에서 쓰던 답이 돌아옴 ("05" → 5번)');

    // 서버를 끈다 → 저장 실패 띠
    await api.stop();
    await page.fill('#q-answer', '서버 꺼진 동안 고친 답'); await page.locator('#q-answer').blur();
    await page.waitForSelector('#banner:not(.hide)', { timeout: 15000 });
    const msg = (await page.textContent('#banner-msg')).trim();
    ok(true, `서버 끔: 저장 실패 띠 ("${msg}")`);
    await measure(page, 1366, '저장 실패 띠');
    await shot(page, '서버끔-띠');
    ok(rowOf(api, '5', '5')['1-(가)'] === '첫 답: 덥고 비가 많다', '서버 끔: 시트는 옛 답 그대로');
    await api.start();
    await page.click('#banner-retry');
    await page.waitForSelector('#banner.hide', { state: 'attached', timeout: 15000 });
    await waitSaved(page);
    ok(rowOf(api, '5', '5')['1-(가)'] === '서버 꺼진 동안 고친 답', '서버 다시 켬: 다시 저장 → 띠 사라지고 시트에 새 답');

    // 선생님이 시트를 정렬해 5반 5번 줄이 다른 줄로 옮겨짐 → 저장이 자기 줄을 다시 찾는다
    const before = rowOf(api, '5', '5')._row;
    const sh = api.gas.ss.getSheetByName('답안');
    const swapRow = 2 === before ? 3 : 2;
    for (let c = 1; c <= 11; c++) { const a = sh.cells.get(before + ',' + c), b = sh.cells.get(swapRow + ',' + c);
      if (b === undefined) sh.cells.delete(before + ',' + c); else sh.cells.set(before + ',' + c, b);
      if (a === undefined) sh.cells.delete(swapRow + ',' + c); else sh.cells.set(swapRow + ',' + c, a); }
    const other = api.sheet().rows.find((x) => x._row === before);
    const otherAns = other['1-(가)'];
    await page.fill('#q-answer', '정렬 뒤 고친 답'); await page.locator('#q-answer').blur();
    await waitSaved(page);
    const moved = rowOf(api, '5', '5');
    const S_row = await page.evaluate(() => window.__app.S.row);
    ok(moved._row === swapRow && moved['1-(가)'] === '정렬 뒤 고친 답' && api.sheet().rows.find((x) => x._row === before)['1-(가)'] === otherAns,
      `정렬: ${before}행 → ${swapRow}행으로 옮겨진 자기 줄에 저장, ${before}행(${other['반']}반 ${other['번호']}번) 답은 그대로`);
    ok(S_row === swapRow, `정렬: 화면이 save 응답의 row(${swapRow})를 따름 (S.row=${S_row})`);

    // 나머지를 써서 최종 제출
    await page.click('#btn-next'); await page.waitForSelector('#ov-spirit:not(.hide)'); await page.click('#ov-spirit-ok');
    for (let st = 1; st < 5; st++) {
      await page.waitForSelector('#sc-quest:not(.hide) #dialogue:not(.hide)');
      await page.click('#btn-story-skip');
      await page.fill('#q-answer', `5반 5번 답 ${st + 1}`);
      await page.click('#btn-next');
      if (st < 3) { await page.waitForSelector('#ov-spirit:not(.hide)'); await page.click('#ov-spirit-ok'); }
    }
    await page.waitForSelector('#sc-review:not(.hide)');
    await page.click('#btn-submit'); await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-end:not(.hide)', { timeout: 15000 });
    r = rowOf(api, '5', '5');
    ok(r['상태'] === '제출완료' && r['3번'] === '5반 5번 답 5' && r['최종 제출 시각'], `제출: 시트 상태 제출완료, G칸 "${r['3번']}", J ${r['최종 제출 시각']}`);

    // 제출 뒤 새로고침 → 같은 반·번호면 엔딩, 기록 다시 열기
    await noLeave(page);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await enter(page, '5', '5');
    await page.waitForSelector('#ov-ask:not(.hide)', { timeout: 15000 });
    await page.click('#ov-ask-yes');
    await page.waitForSelector('#sc-end:not(.hide)');
    const stamp = (await page.textContent('#end-stamp')).trim();
    ok(stamp.indexOf(r['최종 제출 시각']) >= 0, `제출 뒤 다시 들어옴: 바로 엔딩, "${stamp}"`);
    await page.click('#btn-reopen');
    await page.waitForSelector('#sc-review:not(.hide)');
    ok(await page.inputValue('#rv-ta-0') === '정렬 뒤 고친 답', '제출 뒤: 기록 다시 열기 → 서버 답 그대로');
    // 제출 뒤 고쳐 저장해도 상태는 제출완료로 남는다
    await page.fill('#rv-ta-0', '제출 뒤 고친 답'); await page.locator('#rv-ta-0').blur();
    await waitSaved(page);
    r = rowOf(api, '5', '5');
    ok(r['1-(가)'] === '제출 뒤 고친 답' && r['상태'] === '제출완료', `제출 뒤 고쳐 저장: 시트 C칸 새 답, 상태 "${r['상태']}" 유지`);
    await noLeave(page);
    await ctx.close();
  }

  // 6) 서버가 꺼진 채 시작
  {
    await api.stop();
    const { ctx, page } = await newPage();
    await page.goto(game());
    await enter(page, '6', '1');
    await page.waitForFunction(() => document.getElementById('start-err').textContent.length > 0, null, { timeout: 15000 });
    ok(await page.locator('#sc-start').isVisible(), `서버 꺼진 채 시작: 시작 화면에 머묾 ("${(await page.textContent('#start-err')).trim()}")`);
    await api.start();
    await page.click('#btn-start');
    await passPledge(page); await page.waitForSelector('#sc-brief:not(.hide)', { timeout: 15000 });
    ok(true, '서버 켠 뒤 다시 누르면 들어감');
    await noLeave(page);
    await ctx.close();
  }

  // 7) 둘러보기 ↔ setup.html, 서버 완료 화면
  {
    const { ctx, page } = await newPage({ width: 390, height: 844 });
    await page.goto(base);
    await page.click('#preview-link');
    await page.waitForURL(/setup\.html$/);
    await page.waitForSelector('#setup h1, #setup h2, #setup .st-step, #setup *');
    ok(/setup\.html$/.test(page.url()) && (await page.title()).indexOf('우리 반 게임 만들기') >= 0, `둘러보기 띠 링크 → setup.html ("${await page.title()}")`);
    await page.click('text=← 둘러보기(게임 화면)');
    await page.waitForSelector('#sc-start:not(.hide)');
    ok(await page.locator('#preview-band').isVisible(), `setup.html "← 둘러보기" → 게임 시작 화면 (${page.url().replace(base, '/')})`);
    await page.click('#teacher-link');
    await page.waitForURL(/setup\.html$/);
    ok(true, '시작 화면 "선생님: 우리 반 게임 만들기" → setup.html');

    await page.goto(API + '/exec');

    const want = 'https://skyang9838-hue.github.io/climate-explorers/?s=';
    const val = await page.inputValue('#u');
    ok(val.indexOf(want) === 0 && /^[A-Za-z0-9_-]{20,120}$/.test(val.slice(want.length)), `서버 완료 화면(doGet): 우리 반 주소 ${val}`);
    ok(await page.getAttribute('a.go', 'href') === val, '서버 완료 화면: "우리 반 게임 열기" 링크 = 같은 주소');
    const over = await measure(page, 390, '서버 완료 화면');
    await shot(page, '서버완료-390');
    ok(over <= 0, `서버 완료 화면 390 폭 가로 넘침 ${over}px`);
    const ping = await (await page.request.get(API + '/exec?ping')).json();
    ok(ping.ok === true, '?ping → {ok:true}');
    await ctx.close();
  }

  await browser.close();
  await api.stop();
  web.close();

  // 결과
  console.log('-'.repeat(62));
  console.log('가로 넘침(px, 0 이하 = 넘침 없음)');
  const scenes = [...new Set(widthRows.filter((r) => [1366, 1024, 390].includes(r[0])).map((r) => r[1]))];
  for (const sc of scenes) {
    const cells = [1366, 1024, 390].map((w) => { const row = widthRows.find((r) => r[0] === w && r[1] === sc); return row ? String(row[2]).padStart(4) : '   -'; });
    console.log('  ' + sc.padEnd(12, '　') + ' 1366:' + cells[0] + '  1024:' + cells[1] + '  390:' + cells[2]);
  }
  const worst = Math.max(...widthRows.map((r) => r[2]));
  ok(worst <= 0, `모든 장면 가로 넘침 없음 (가장 큰 값 ${worst}px)`);
  const pre = api.log.filter((l) => l.method === 'OPTIONS').length;
  const posts = api.log.filter((l) => l.method === 'POST');
  ok(pre === 0 && posts.every((l) => /^text\/plain;charset=utf-8$/i.test(l.ct)), `요청 ${posts.length}건 모두 text/plain POST, 사전 요청(OPTIONS) ${pre}건`);
  ok(api.gas.st.violations.length === 0, '서버 락 규칙 위반 0건' + (api.gas.st.violations.length ? ': ' + api.gas.st.violations.slice(0, 3).join(', ') : ''));
  console.log('가짜 \'답안\' 탭:');
  for (const r of api.sheet().rows) console.log(`  ${r._row}행 | ${r['반']}반 ${r['번호']}번 | ${short(r['1-(가)'])} | ${short(r['1-(나)'])} | … | ${short(r['3번'])} | ${r['상태']} | 제출 ${r['최종 제출 시각'] || '-'}`);
  // 서버를 일부러 끈 동안의 연결 실패만 빼고 콘솔 오류
  const realErr = errors.filter((e) => !/ERR_CONNECTION_REFUSED|Failed to fetch|net::ERR_ABORTED|AbortError/.test(e));
  ok(realErr.length === 0, `콘솔 오류 ${realErr.length}건 (서버 끈 동안 연결 거부 ${errors.length - realErr.length}건은 뺌)` + (realErr.length ? ': ' + realErr.slice(0, 5).join(' | ') : ''));
  console.log('-'.repeat(62));
  console.log(fails ? `실패 ${fails}개` : '전부 통과');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
