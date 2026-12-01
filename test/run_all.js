// 모든 검사를 한 번에 — npm test  (또는 node test/run_all.js)
//
//   npm test -- --pw <playwright 를 npm i 한 폴더>     ← 플레이 검사 둘이 그 폴더의 playwright 를 쓴다
//   (또는 PW_DIR=<그 폴더> npm test)  playwright 는 저장소에 깔지 않는다(node_modules 를 만들지 않으려고).
//
// 차례: 평가 원문 대조 → 그림·글꼴 바이트 확인 → 서버 단위 시험 → 게임 화면 플레이(가짜 응답) → 진짜 Code.js 에 붙인 통합 플레이.
// 하나가 실패해도 끝까지 돌리고, 맨 끝에 표로 보여 준다. playwright 를 못 찾으면 플레이 둘은 "못 돌림"으로 실패 처리한다.
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const pwArg = args.indexOf('--pw') >= 0 ? args[args.indexOf('--pw') + 1] : '';
const PW_DIR = pwArg || process.env.PW_DIR || '';
const PY = process.env.PYTHON || 'python';
const env = Object.assign({}, process.env, { PYTHONUTF8: '1', PW_DIR });

const hasPw = (() => {
  const tries = [PW_DIR && path.join(PW_DIR, 'node_modules', 'playwright'), path.join(ROOT, 'node_modules', 'playwright')].filter(Boolean);
  return tries.some((t) => fs.existsSync(t));
})();

const steps = [
  ['평가 원문 대조', PY, ['tools/verify_text.py']],
  ['그림·글꼴 바이트 확인', PY, ['tools/build_web.py', '--check']],
  ['서버 단위 시험', 'node', ['test/server.test.js']],
  ['게임 화면 플레이 (가짜 응답)', 'node', ['test/web_play.js'], true],
  ['통합 플레이 (Code.js + 가짜 시트)', 'node', ['test/local_play.js'], true],
];

const results = [];
for (const [name, cmd, a, needPw] of steps) {
  console.log('\n=== ' + name + ' ===');
  if (needPw && !hasPw) {
    console.log('playwright 를 찾지 못해 못 돌림. npm test -- --pw <playwright 를 깐 폴더>');
    results.push([name, '못 돌림']);
    continue;
  }
  const t = Date.now();
  const r = spawnSync(cmd, a, { cwd: ROOT, env, stdio: 'inherit' });
  results.push([name, r.status === 0 ? '통과' : '실패 (종료 코드 ' + (r.status == null ? r.error : r.status) + ')', ((Date.now() - t) / 1000).toFixed(1) + '초']);
}

console.log('\n' + '='.repeat(56));
for (const [n, s, sec] of results) console.log('  ' + (s === '통과' ? 'OK  ' : 'XX  ') + n + ' — ' + s + (sec ? ' (' + sec + ')' : ''));
const bad = results.filter((r) => r[1] !== '통과').length;
console.log(bad ? '\n' + bad + '개 실패·못 돌림' : '\n전부 통과');
process.exit(bad ? 1 : 0);
