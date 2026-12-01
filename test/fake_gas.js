// 가짜 Apps Script (SpreadsheetApp·LockService·ContentService·HtmlService·ScriptApp·Utilities) 위에 server/Code.js 를 vm 으로 올린다.
// test/server.test.js(단위 시험)와 test/local_server.js(로컬 개발 서버)가 같이 쓴다.
// 가짜 시트는 진짜처럼 '쓰기 지연'을 흉내 낸다(opts.delayed): 다른 실행에는 flush()나 얼마 뒤 확정돼야 보인다.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const CODE = fs.readFileSync(path.join(ROOT, 'server', 'Code.js'), 'utf8');
const DEPLOY_ID = 'AKfycbx_TEST-deploy_id_1234567890abcdefGHIJ';
/* ── 가짜 GAS ─────────────────────────────── */
function makeGas(opts = {}) {
  const rand = opts.rand || Math.random;
  const clock = { t: Date.UTC(2026, 11, 1, 0, 30, 0) };   // 2026-12-01 09:30 (서울)
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const lock = { held: false, failNext: 0, waits: 0 };
  const st = { flushes: 0, violations: [], exec: null, queue: [], url: 'url' in opts ? opts.url : ('https://script.google.com/macros/s/' + DEPLOY_ID + '/exec') };

  class Sheet {
    constructor(name) { this.name = name; this.cells = new Map(); this.cols = 26; this.frozen = 0; this.widths = {}; this.formats = []; }
    key(r, c) { return r + ',' + c; }
    // 이 실행이 아직 확정하지 않은 값이 있으면 그것, 아니면 확정된 값
    get(r, c) {
      const k = this.key(r, c);
      if (st.exec) for (let i = st.exec.pending.length - 1; i >= 0; i--) { const p = st.exec.pending[i]; if (p.sh === this && p.k === k) return p.v; }
      const v = this.cells.get(k); return v === undefined ? '' : v;
    }
    put(r, c, v) {
      // 진짜 시트처럼: 맨 앞 ' 는 글자로 저장하라는 표시라 값에는 안 남는다. 그렇지 않은 = + - @ 로 시작하는 글은 수식이 된다
      if (typeof v === 'string' && v[0] === "'") v = v.slice(1);
      else if (typeof v === 'string' && /^[=+\-@]/.test(v) && v.length > 1) v = { formula: v };
      const w = { sh: this, k: this.key(r, c), v: v === '' || v == null ? '' : v };
      if (st.exec) st.exec.pending.push(w); else commit([w]);
    }
    getLastRow() {
      let m = 0;
      for (const [k, v] of this.cells) if (v !== '') m = Math.max(m, +k.split(',')[0]);
      if (st.exec) for (const p of st.exec.pending) if (p.sh === this && p.v !== '') m = Math.max(m, +p.k.split(',')[0]);
      return m;
    }
    getRange(r, c, nr = 1, nc = 1) { if (r < 1 || c < 1 || nr < 1 || nc < 1) throw new Error('범위 오류 ' + [r, c, nr, nc]); return new Range(this, r, c, nr, nc); }
    getMaxRows() { return 1000; } getMaxColumns() { return this.cols; }
    insertColumnsAfter(_, n) { this.cols += n; }
    hideColumns(c) { if (!lock.held) st.violations.push('열을 락 없이 숨김'); this.hidden = (this.hidden || []).concat([c]); }
    setFrozenRows(n) { this.frozen = n; } setColumnWidth(c, w) { this.widths[c] = w; }
    row(r, n) { return this.getRange(r, 1, 1, n).getValues()[0]; }
  }
  class Range {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() { const o = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j)); o.push(row); } return o; }
    setValues(v) {
      if (v.length !== this.nr || v.some((row) => row.length !== this.nc)) throw new Error('setValues 크기가 범위와 다름 ' + this.nr + 'x' + this.nc);
      // 학생 save는 자기 줄 C~J열(8칸) 또는 C~L열(10칸, L = 숨은 저장 번호)만 락 없이 쓴다. 그 밖의 쓰기는 모두 락 안에서
      const ownRow = this.sh.name === '답안' && this.nr === 1 && this.c === 3 && (this.nc === 8 || this.nc === 10) && this.r >= 2;
      if (!lock.held && !ownRow) st.violations.push(this.sh.name + ' ' + this.r + '행 ' + this.c + '열을 락 없이 씀');
      v.forEach((row, i) => row.forEach((x, j) => this.sh.put(this.r + i, this.c + j, x)));
      return this;
    }
    setNumberFormat(f) { this.sh.formats.push([this.r, this.c, this.nr, this.nc, f]); return this; }
    setFontWeight() { return this; } setBackground() { return this; } setWrap() { return this; } setVerticalAlignment() { return this; }
  }
  function commit(ws) { for (const w of ws) { if (w.v === '') w.sh.cells.delete(w.k); else w.sh.cells.set(w.k, w.v); } }

  const ss = {
    sheets: {},
    getSheetByName(n) { return this.sheets[n] || null; },
    insertSheet(n) {
      if (!lock.held) st.violations.push(n + ' 탭을 락 없이 만듦');
      if (this.sheets[n]) throw new Error('이미 있는 시트 이름: ' + n);
      return (this.sheets[n] = new Sheet(n));
    },
  };

  const pad = (n) => String(n).padStart(2, '0');
  const ctx = {
    Date: FakeDate, JSON, Math, Number, String, Array, Object, Error, RegExp, isFinite, parseInt,
    SpreadsheetApp: {
      getActive: () => ss,
      getActiveSpreadsheet: () => ss,
      flush: () => { st.flushes++; if (st.exec) { commit(st.exec.pending); st.exec.pending = []; } },
    },
    LockService: { getScriptLock: () => ({
      waitLock() { lock.waits++; if (lock.failNext > 0) { lock.failNext--; throw new Error('잠금 대기 시간 초과'); } if (lock.held) throw new Error('락이 이미 잡혀 있음(가짜는 한 번에 하나)'); lock.held = true; },
      releaseLock() { lock.held = false; },
    }) },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (s) => ({ content: s, mime: null, setMimeType(m) { this.mime = m; return this; }, getContent() { return this.content; } }),
    },
    HtmlService: {
      createHtmlOutput: (h) => ({ html: h, title: '', meta: {}, setTitle(t) { this.title = t; return this; }, addMetaTag(k, v) { this.meta[k] = v; return this; }, getContent() { return this.html; } }),
    },
    ScriptApp: { getService: () => ({ getUrl: () => st.url }) },
    Utilities: {
      formatDate: (d, tz, fmt) => {
        if (tz !== 'Asia/Seoul' || fmt !== 'yyyy-MM-dd HH:mm:ss') throw new Error('가짜 formatDate가 모르는 형식');
        const k = new Date(d.getTime() + 9 * 3600e3);
        return k.getUTCFullYear() + '-' + pad(k.getUTCMonth() + 1) + '-' + pad(k.getUTCDate()) + ' ' + pad(k.getUTCHours()) + ':' + pad(k.getUTCMinutes()) + ':' + pad(k.getUTCSeconds());
      },
    },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(opts.code || CODE, ctx, { filename: 'Code.js' });

  // 한 요청 = 한 실행. 끝나도 쓴 값은 바로 확정되지 않고 대기열에 들어갔다가 무작위로(순서대로) 확정된다.
  const delayed = !!opts.delayed;
  function settle(all) {
    while (st.queue.length && (all || rand() < 0.5)) commit(st.queue.shift());
  }
  function run(fn) {
    st.exec = { pending: [] };
    let out;
    try { out = fn(); }
    finally {
      if (lock.held) st.violations.push('실행이 끝났는데 락이 잡혀 있음');
      lock.held = false;
      const p = st.exec.pending; st.exec = null;
      if (delayed) { st.queue.push(p); settle(false); } else commit(p);
    }
    return out;
  }
  const post = (body) => {
    const out = run(() => ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }));
    if (out.mime !== 'application/json') st.violations.push('doPost 응답이 JSON 형식이 아님');
    return JSON.parse(out.content);
  };
  const get = (parameter = {}) => run(() => ctx.doGet({ parameter }));
  const tick = (sec) => { clock.t += sec * 1000; };
  return { ctx, ss, lock, st, post, get, tick, settle: () => settle(true) };
}

module.exports = { makeGas, CODE, DEPLOY_ID, ROOT };
