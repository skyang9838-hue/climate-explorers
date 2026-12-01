// 로컬 개발 서버 — server/Code.js 를 가짜 Apps Script(test/fake_gas.js) 위에 올려 localhost 에서 POST 를 받는다.
// 실제 구글에는 아무것도 보내지 않는다. 시트는 메모리 속 가짜라 끄면 사라진다.
//
//   node test/local_server.js [포트=8787]
//   그다음 web/ 을 띄우고(python tools/serve_web.py) 브라우저에서
//     http://127.0.0.1:8080/?api=http://localhost:8787/exec
//   GET /exec?ping → {ok:true}, GET /exec → 우리 반 주소 완료 화면, GET /__sheet → 가짜 '답안' 탭 내용(JSON)
//
// 진짜 웹 앱(/exec)은 응답에 Access-Control-Allow-Origin: * 을 붙여 주므로 여기서도 붙인다.
// test/local_play.js 는 이 파일을 require 해서 start()/stop() 으로 서버를 껐다 켠다.
'use strict';
const http = require('http');
const { makeGas } = require('./fake_gas');

const COLS = ['반', '번호', '1-(가)', '1-(나)', '1-(다)', '2번', '3번', '상태', '마지막 저장', '최종 제출 시각', '최초 접속'];

function create(opts = {}) {
  const gas = makeGas(opts.url ? { url: opts.url } : {});   // 기본 = 가짜 배포 ID의 /exec 주소
  const log = [];
  let srv = null, port = opts.port || 0;

  // 가짜 '답안' 탭을 [{반, 번호, ...}] 로. 수식이 된 칸은 {formula} 그대로 보인다.
  function sheet() {
    const sh = gas.ss.getSheetByName('답안');
    if (!sh) return { header: null, rows: [] };
    const last = sh.getLastRow();
    const header = sh.row(1, COLS.length);
    const rows = [];
    for (let r = 2; r <= last; r++) {
      const v = sh.row(r, COLS.length), o = { _row: r };
      COLS.forEach((c, i) => { o[c] = v[i]; });
      rows.push(o);
    }
    return { header, rows };
  }

  function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const send = (code, type, body) => {
      res.writeHead(code, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
      res.end(body);
    };
    if (req.method === 'OPTIONS') { // text/plain POST 라 사전 요청은 오면 안 된다. 오면 기록해 둔다
      log.push({ method: 'OPTIONS', path: url.pathname });
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST' }); res.end(); return;
    }
    if (req.method === 'GET' && url.pathname === '/__sheet') return send(200, 'application/json; charset=utf-8', JSON.stringify(sheet(), null, 1));
    if (req.method === 'GET') {
      const parameter = Object.fromEntries(url.searchParams);
      gas.tick(1);
      const out = gas.get(parameter);
      if (out.mime) return send(200, 'application/json; charset=utf-8', out.getContent());
      return send(200, 'text/html; charset=utf-8', out.getContent());
    }
    if (req.method !== 'POST') return send(405, 'text/plain', 'POST 만');
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      gas.tick(1);   // 가짜 시계를 요청마다 1초씩
      let out;
      try { out = gas.post(body); } catch (e) { out = { ok: false, msg: '가짜 서버 오류: ' + e }; }
      let parsed = null; try { parsed = JSON.parse(body); } catch (e) {}
      log.push({ method: 'POST', path: url.pathname, ct: req.headers['content-type'] || '', body: parsed, out });
      send(200, 'application/json; charset=utf-8', JSON.stringify(out));
    });
  }

  function start() {
    return new Promise((resolve, reject) => {
      srv = http.createServer(handler);
      srv.on('error', reject);
      srv.listen(port, '127.0.0.1', () => { port = srv.address().port; resolve(port); });
    });
  }
  // 서버를 끈다(연결 거부). 브라우저가 붙잡고 있는 keep-alive 연결도 끊는다.
  function stop() {
    return new Promise((resolve) => {
      if (!srv) return resolve();
      const s = srv; srv = null;
      s.close(() => resolve());
      if (s.closeAllConnections) s.closeAllConnections();
    });
  }
  return { gas, log, sheet, start, stop, get port() { return port; }, get running() { return !!srv; } };
}

module.exports = { create, COLS };

if (require.main === module) {
  const port = Number(process.argv[2]) || 8787;
  const s = create({ port });
  s.start().then((p) => {
    console.log('가짜 반 서버: http://localhost:' + p + '/exec  (server/Code.js + 가짜 시트, 메모리 전용)');
    console.log('게임: python tools/serve_web.py 8080 → http://127.0.0.1:8080/?api=http://localhost:' + p + '/exec');
    console.log('시트 보기: http://localhost:' + p + '/__sheet   완료 화면: http://localhost:' + p + '/exec');
  });
}
