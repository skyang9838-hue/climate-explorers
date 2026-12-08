/* 기후 탐사대 — 클라이언트 로직 (웹판: GitHub Pages)
   ES5로 작성한다. 학교 PC 브라우저 버전을 알 수 없다.
   옛 GAS판 src/app.html 을 옮겨 왔다. 1번 구역(평가 원문)은 src/app.html 과 글자 하나 다르지 않아야 한다
   (tools/verify_text.py 가 hwpx 원문·src/app.html 둘 다와 대조). 서버 설정은 config.js(CFG), 그림 주소는 data.js(IMG). */
(function () {
"use strict";

/* ─────────────────────────────────────────────
   1. 평가 원문  ※ 평가 설계 문서(hwpx)와 글자 단위로 같아야 한다
   ───────────────────────────────────────────── */

var RESOURCE_TITLE = "<자료 1> 세 지역의 위치와 기후, 그리고 생활 모습";
var RESOURCE_LEAD  = "※ 다음 <자료 1>을 읽고 물음에 답하시오.";

var REGIONS = [
  { key:"ga", tag:"(가)", name:"쿠알라룸푸르(말레이시아)",
    pos:"저위도(북위 약 3°)",
    life:"바람이 잘 통하도록 창을 크게 만들고 기둥을 세워 바닥을 땅에서 띄워 집을 짓는다.",
    head:"head_ga", graph:"graph_ga", photo:"life_ga" },
  { key:"na", tag:"(나)", name:"로마(이탈리아)",
    pos:"중위도(북위 약 42°)",
    life:"올리브, 포도 등을 많이 재배하고, 해변에는 여름에 많은 관광객이 찾는다.",
    head:"head_na", graph:"graph_na", photo:"life_na" },
  { key:"da", tag:"(다)", name:"오슬로(노르웨이)",
    pos:"고위도(북위 약 60°)",
    life:"침엽수림이 넓게 발달하여 목재와 펄프 생산이 활발하다.",
    head:"head_da", graph:"graph_da", photo:"life_da" }
];

var QUESTIONS = [
  { no:1, rows:4, lines:"답안란 3줄 분량",
    prompt:"<자료 1>의 (가), (나), (다)는 각각 어떤 기후에 속하는지 쓰고, 각 지역의 기온 특징과 관련지어 그렇게 판단한 까닭을 설명하시오.",
    cond:null },
  { no:2, rows:6, lines:"답안란 4줄 분량",
    prompt:"<자료 1>의 세 지역을 위치(위도)와 기온을 중심으로 비교하고, 위도와 기온 사이에 어떤 관계가 있는지 설명하시오.",
    cond:["가) 세 지역의 위치(위도)와 기온을 모두 비교할 것.", "나) 위도와 기온의 관계가 드러나게 쓸 것."] },
  { no:3, rows:9, lines:"답안란 6줄 분량",
    prompt:"<자료 1>의 세 지역 중 한 곳을 골라, 그 지역 사람들의 생활 모습이 왜 그렇게 나타나는지 기후와 관련지어 근거를 들어 판단하시오.",
    cond:null }
];

/* ─────────────────────────────────────────────
   2. 게임 껍데기 (평가 내용과 무관한 연출)
   ───────────────────────────────────────────── */

var ART_MUI =
  '<svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">' +
  '<circle cx="44" cy="44" r="40" fill="#e8f6ef" stroke="#2e9e6b" stroke-width="2.5"/>' +
  '<path d="M44 20 C58 30 61 47 44 63 C27 47 30 30 44 20 Z" fill="#2e9e6b"/>' +
  '<path d="M44 26 L44 58" stroke="#e8f6ef" stroke-width="2.4" stroke-linecap="round"/>' +
  '<circle cx="26" cy="32" r="3.4" fill="#2e9e6b"/>' +
  '<circle cx="62" cy="32" r="3.4" fill="#2e9e6b"/>' +
  '<circle cx="44" cy="72" r="3.4" fill="#2e9e6b"/></svg>';

var ART_RIRA =
  '<svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">' +
  '<circle cx="44" cy="44" r="40" fill="#fbf2e2" stroke="#c0872c" stroke-width="2.5"/>' +
  '<path d="M27 50 A17 17 0 0 1 61 50 Z" fill="#c0872c"/>' +
  '<path d="M44 20 L44 27 M27 27 L31 32 M61 27 L57 32" stroke="#c0872c" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M24 59 q7 -6 14 0 t14 0 t12 0" stroke="#c0872c" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
  '<path d="M24 68 q7 -6 14 0 t14 0 t12 0" stroke="#c0872c" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".55"/></svg>';

var ART_NOR =
  '<svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">' +
  '<circle cx="44" cy="44" r="40" fill="#eaf1f8" stroke="#5b8cb8" stroke-width="2.5"/>' +
  '<path d="M44 21 L55 42 H33 Z" fill="#5b8cb8"/>' +
  '<path d="M44 34 L59 60 H29 Z" fill="#5b8cb8"/>' +
  '<rect x="41" y="59" width="6" height="9" rx="1" fill="#5b8cb8"/>' +
  '<circle cx="24" cy="34" r="2.8" fill="#5b8cb8"/>' +
  '<circle cx="66" cy="30" r="2.4" fill="#5b8cb8"/>' +
  '<circle cx="69" cy="52" r="2.8" fill="#5b8cb8"/>' +
  '<circle cx="21" cy="52" r="2.4" fill="#5b8cb8"/></svg>';

var ZONES = [
  { label:"무이의 숲", tab:"all",
    zone:"#2e9e6b", soft:"#e8f6ef", deep:"#0e2119",
    spirit:{ name:"무이", art:ART_MUI, line:"무이가 깨어났습니다. 기록이 한 조각 돌아왔습니다." } },
  { label:"리라의 마을", tab:"all",
    zone:"#c0872c", soft:"#fbf2e2", deep:"#211a0c",
    spirit:{ name:"리라", art:ART_RIRA, line:"리라가 깨어났습니다. 지도의 길이 다시 이어집니다." } },
  { label:"노르의 숲", tab:"all",
    zone:"#5b8cb8", soft:"#eaf1f8", deep:"#0d1a26",
    spirit:{ name:"노르", art:ART_NOR, line:"노르가 깨어났습니다. 세 정령이 모두 돌아왔습니다." } }
];

/* ─────────────────────────────────────────────
   3. 서버 연결
   CFG.API_URL(사본 시트의 Apps Script 웹 앱 /exec)이 있으면 fetch로 server/Code.js doPost에 보내고,
   비어 있으면(둘러보기·?stub) 이 브라우저 localStorage로 서버를 흉내 내는 스텁으로 똑같이 돈다.
   약속 (server/Code.js와 같게. 요청 = Content-Type text/plain에 JSON 한 덩어리, 응답 = JSON)
     {action:"register", ban, num}                  → {ok, row, answers[5], submitted, submittedAt, savedAt} | {ok:false, msg}
     {action:"save", row, ban, num, answers[5], isFinal, seq} → {ok, at, submitted, row[, stale]} | {ok:false, msg}
     savedAt = 서버의 '마지막 저장' 시각. 이 컴퓨터에 남은 저장 안 된 글은 그 시각을 바탕으로 만든 것일 때만 되살린다.
     seq = "<이 화면 세션>:<저장 번호>". 20초에 끊긴 옛 요청이 서버에서 늦게 처리돼도 더 새 답을 덮지 않게(stale = 안 씀).
     save 응답의 row = 서버가 실제로 쓴 줄(선생님이 시트를 정렬해 줄이 옮겨졌으면 반·번호로 다시 찾은 줄). 다음 저장부터 그 줄을 쓴다.
   ───────────────────────────────────────────── */

var SRV = (function () {
  if (CFG.API_URL) {
    // 20초 넘게 답이 없으면 끊는다 → 부른 쪽이 다시 보낸다 (꼬꼬 11/28: GAS 요청 하나가 몇 분씩 안 돌아온 적이 있음)
    var post = function (body, ok, fail) {
      var ac = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = setTimeout(function () { if (ac) ac.abort(); }, CFG.TIMEOUT_MS);
      fetch(CFG.API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
        signal: ac ? ac.signal : undefined
      }).then(function (r) { return r.json(); })
        .then(function (res) { clearTimeout(timer); ok(res); },
              function (err) { clearTimeout(timer); fail(err); });
    };
    return {
      live: true,
      register: function (ban, num, ok, fail) { post({ action: "register", ban: ban, num: num }, ok, fail); },
      save: function (p, ok, fail) {
        post({ action: "save", row: p.row, ban: p.ban, num: p.num, answers: p.answers, isFinal: !!p.isFinal, seq: p.seq, base: p.base || "" }, ok, fail);
      }
    };
  }
  // 스텁 (둘러보기·?stub). 반 서버에는 아무것도 가지 않는다.
  //   시험용 손잡이 window.__stub: failNext(다음 n번 연결 실패), okFalse(다음 n번 거부), rows, calls, delay
  var KEY = "terra-web-stub-server";
  var stub = { failNext: 0, okFalse: 0, rows: {}, calls: [], delay: 120 };
  try { stub.rows = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  window.__stub = stub;
  function later(fn) { setTimeout(fn, stub.delay); }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(stub.rows)); } catch (e) {} }
  return {
    live: false,
    register: function (ban, num, ok, fail) {
      later(function () {
        if (stub.failNext > 0) { stub.failNext--; fail(new Error("stub register fail")); return; }
        var k = ban + "/" + num;
        if (!stub.rows[k]) stub.rows[k] = { row: Object.keys(stub.rows).length + 2, answers: ["", "", "", "", ""], submitted: false, submittedAt: "", savedAt: "" };
        keep();
        var r = stub.rows[k];
        ok({ ok: true, row: r.row, answers: r.answers.slice(), submitted: r.submitted, submittedAt: r.submittedAt || "", savedAt: r.savedAt || "" });
      });
    },
    save: function (p, ok, fail) {
      stub.calls.push(JSON.parse(JSON.stringify(p)));
      later(function () {
        if (stub.failNext > 0) { stub.failNext--; fail(new Error("stub save fail")); return; }
        if (stub.okFalse > 0) { stub.okFalse--; ok({ ok: false, msg: "저장하지 못했어요. (스텁)" }); return; }
        var r = stub.rows[p.ban + "/" + p.num];
        if (!r || r.row !== p.row) { ok({ ok: false, msg: "등록되지 않은 번호예요. (스텁)" }); return; }
        var at = stamp(new Date());
        r.answers = p.answers.slice();
        r.savedAt = at;
        if (p.isFinal) { r.submitted = true; r.submittedAt = at; }
        keep();
        ok({ ok: true, at: at, submitted: r.submitted, row: r.row });
      });
    }
  };
})();

/* ─────────────────────────────────────────────
   4. 상태
   ───────────────────────────────────────────── */

var STEPS = [
  {q:0,z:0,title:"무이의 숲",speaker:"숲의 정령 · 무이",line:"어서 와! 흩어진 관측 자료를 찾았어. 자료의 (가) 지역은 어떤 기후일까? 기온 특징과 관련지어 그렇게 판단한 까닭도 함께 기록해 줄래?"},
  {q:0,z:1,title:"리라의 마을",speaker:"마을의 정령 · 리라",line:"여기까지 잘 왔어. 이번에는 (나) 지역의 기록을 복원해 보자. 어떤 기후인지, 기온 특징과 관련지어 판단한 까닭과 함께 적어 줘. 세 지역 자료는 언제든 다시 펼칠 수 있어."},
  {q:0,z:2,title:"노르의 숲",speaker:"숲의 정령 · 노르",line:"벌써 세 번째 기록이구나. (다) 지역은 어떤 기후일까? 기온 특징과 관련지어 그렇게 판단한 까닭을 네 말로 남겨 줘."},
  {q:1,z:1,title:"관측탑에서 잇는 세 지역",speaker:"관측 대장 · 테라",line:"세 곳을 모두 다녀왔구나! 이제 관측탑에서 자료를 나란히 펼쳐 보자. 위도와 기온 사이에는 어떤 관계가 있을까?"},
  {q:2,z:2,title:"기지에 전하는 생활 이야기",speaker:"관측 대장 · 테라",line:"이제 기후와 사람들의 이야기를 연결할 차례야. 세 지역 중 네가 이야기하고 싶은 곳을 한 곳 골라 줘."}
];
var ANSWER_LABELS = ["1-(가)", "1-(나)", "1-(다)", "2번", "3번"];
var STORY = [
  [
    ["탐사 수첩", "커다란 잎사귀를 젖히자, 붉은 꽃을 단 작은 정령이 보였다. 감긴 눈 옆으로 희미한 초록빛이 반짝인다.", "narrator"],
    ["숲의 정령 · 무이", "…누구야? 나는 무이. 원래는 이 숲의 이야기를 기억했는데, 기록이 흩어진 뒤로 자꾸 잠이 와. 네 수첩에서 종이 넘기는 소리가 들려서 눈을 떴어.", "spirit"],
    ["숲의 정령 · 무이", "자료 속에 내 기억의 조각이 있을 거야. 먼저 (가) 지역을 살펴봐 줄래? 어떤 기후인지, 기온 특징과 관련지어 그렇게 판단한 까닭과 함께 적어 줘. 다른 지역 자료도 펼쳐 볼 수 있어!", "spirit"]
  ],
  [
    ["탐사 수첩", "무이가 알려 준 오솔길 끝에 마을이 나타났다. 광장의 풍향계 아래, 나뭇가지 뿔을 가진 정령이 빈 지도 한 장을 꼭 안고 있다.", "narrator"],
    ["마을의 정령 · 리라", "반가워, 여행자! 나는 리라야. 이 지도에 마을의 이야기를 적어 두었는데… 지금은 종이만 남았어. 혹시 숲에서 무이를 만나고 왔니?", "spirit"],
    ["마을의 정령 · 리라", "그럼 나도 너와 함께 기록을 찾아볼래. 이번 수첩에는 (나) 지역이 어떤 기후인지, 기온 특징과 관련지어 판단한 까닭과 함께 적어 줘. 한 장 한 장 모으면 지도가 다시 이어질 거야.", "spirit"]
  ],
  [
    ["탐사 수첩", "마을 너머 길을 따라가니 발밑에서 눈이 사각거렸다. 푸른 숲 한가운데, 하얀 꼬리가 동그랗게 말려 있다. 귀가 살짝 움직인다.", "narrator"],
    ["숲의 정령 · 노르", "…왔구나. 나는 노르야. 발소리를 듣고 있었어. 길을 잃은 건 아니지? 네 수첩에서 무이와 리라의 작은 빛이 느껴져.", "spirit"],
    ["숲의 정령 · 노르", "내 기록까지 찾으면 관측탑으로 가는 길이 열릴 거야. (다) 지역은 어떤 기후일까? 기온 특징과 관련지어 판단한 까닭과 함께 남겨 줘. 생각이 잘 안 나면 자료를 다시 펼쳐도 괜찮아.", "spirit"]
  ],
  [
    ["탐사 수첩", "세 정령의 빛이 나침반에 모였다. 멈췄던 바늘이 빙글 돌더니 높은 관측탑을 가리킨다. 탑 꼭대기에는 세 지역을 펼칠 넓은 책상이 있다.", "narrator"],
    ["테라 기지 · 무전", "치직… 대원, 잘 들리나요? 세 지역의 기록이 도착했어요. 하지만 각각의 기록만으로는 아직 전체 지도를 완성할 수 없어요.", "radio"],
    ["테라 기지 · 무전", "이제 기록들을 서로 연결해 주세요. 세 지역의 위치(위도)와 기온을 비교하며 위도와 기온의 관계를 하나의 이야기로 설명해 봅시다.", "radio"]
  ],
    [
    ["탐사 수첩", "관측탑의 불빛이 켜지자 기지로 돌아오는 길이 환해졌다. 창가에 모인 세 정령이 마지막 수첩 한 장을 내민다. 제목은 ‘그곳에 사는 사람들’이다.", "narrator"],
    ["테라 기지 · 무전", "수고했어요, 대원! 기후의 기록에는 그곳에서 살아가는 사람들의 이야기도 담겨 있어야 해요. 자료의 세 지역 중 한 곳을 골라 주세요.", "radio"],
    ["테라 기지 · 무전", "그 지역의 생활 모습이 왜 나타나는지, 기후와 연결해 근거를 들어 설명해 주세요. 마지막 기록까지 쓰면 수첩을 다시 읽고 기지에 보낼 수 있어요.", "radio"]
  ]
];
var CHAPTERS = ["잎사귀 너머의 작은 목소리", "빈 지도를 안고 있는 친구", "눈길 끝에서 기다린 발소리", "흩어진 점들이 이어지는 곳", "기록의 마지막 주인공"];
var FAREWELLS = [
  "무이가 꽃잎을 흔들었다. ‘내 이야기를 들어 줘서 고마워! 저 오솔길을 따라가면 리라가 있는 마을이 나와. 이 초록빛을 가져가. 다음 길을 비춰 줄 거야.’",
  "리라가 빈 지도 위에 작은 잎을 올렸다. ‘지도가 다시 이어지고 있어! 숲 너머에서 노르가 기다릴 거야. 이 황금빛도 네 수첩에 끼워 줄게.’",
  "노르가 꼬리를 살짝 흔들었다. ‘이제 세 빛이 모두 모였어. 관측탑으로 가 봐. 서로 다른 기록을 나란히 놓으면, 혼자서는 볼 수 없던 이야기가 보일 거야.’"
];
var storyPage = 0;
function sceneArt(zone, extra) {
  return '<div class="theme-art theme-zone-' + zone + ' ' + (extra || '') + '" role="img" aria-label="' + ['무이가 사는 숲', '리라가 사는 마을', '노르가 사는 숲'][zone] + '"></div>';
}
function renderStory() {
  var beat = STORY[S.stage][storyPage];
  $("npc-name").textContent = beat[0];
  $("dialogue-text").textContent = beat[1];
  $("dialogue").setAttribute("data-voice", beat[2]);
  $("story-page").textContent = (storyPage + 1) + " / " + STORY[S.stage].length;
  $("btn-story-prev").disabled = storyPage === 0;
  $("btn-talk").textContent = storyPage < STORY[S.stage].length - 1 ? "이야기 계속 ▸" : "자료 살펴보고 기록하기 ▸";
}
function openNotebook() {
  hide("dialogue"); show("writing"); $("sc-quest").classList.remove("talking"); $("q-answer").focus();
}
function normalizeAnswers(a) { return a && a.length === 5 ? a.slice() : ["", "", "", (a && a[1]) || "", (a && a[2]) || ""]; }
var S = {
  ban: "", num: "", row: 0,
  answers: ["", "", "", "", ""],
  stage: 0,        // 0~2 지역 관측 / 3 비교 / 4 생활 / 5 검토
  maxStage: 0,
  submitted: false,
  submittedAt: "",
  dirty: false,
  saving: false,
  lastSavedAt: "",
  base: "",        // 이 화면이 마지막으로 안 서버의 '마지막 저장' 시각 (register의 savedAt, save의 at)
  failed: false,
  tab: "ga"
};

/* ─────────────────────────────────────────────
   5. 잡동사니
   ───────────────────────────────────────────── */

function $(id) { return document.getElementById(id); }
function show(id) { $(id).classList.remove("hide"); }
function hide(id) { $(id).classList.add("hide"); }
function two(n) { return (n < 10 ? "0" : "") + n; }
function stamp(d) {
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) +
         " " + two(d.getHours()) + ":" + two(d.getMinutes());
}
function hhmm(d) { return two(d.getHours()) + ":" + two(d.getMinutes()); }

// 반 서버에 연결된 기록과 둘러보기 기록은 다른 칸에 둔다 (둘러보기에서 쓴 답이 실제 수업 답에 섞이지 않게)
function lsKey() { return "terra-web:" + (CFG.API_URL ? CFG.SID || "api" : "preview") + ":" + S.ban + ":" + S.num; }
function lsSave() {
  try { window.localStorage.setItem(lsKey(), JSON.stringify({answers:S.answers, pending:S.dirty, base:S.base, sent:S.sent || []})); } catch (e) {}
}
function lsLoad() {
  try {
    var v = window.localStorage.getItem(lsKey());
    return v ? JSON.parse(v) : null;
  } catch (e) { return null; }
}


function renderWorld(zone, cover, place) {
  var world = $("world");
  world.setAttribute("data-zone", zone);
  world.classList.toggle("cover-world", !!cover);
  if (cover) {
    $("world-art").innerHTML = '<div class="theme-cover">' + sceneArt(0) + sceneArt(1) + sceneArt(2) + '</div>';
  } else if (place || S.stage >= 3) {
    var tower = !place && S.stage === 3;
    $("world-art").innerHTML = '<div class="place-art scene-landscape place-' + (tower ? 'tower' : 'base') + '" role="img" aria-label="' + (tower ? '관측탑' : '기지 테라') + '"></div>';
  } else {
    $("world-art").innerHTML = '<div class="adventure-art adventure-zone-' + zone + ' scene-landscape" role="img" aria-label="정령과 탐험가가 만나는 장면"></div>';
  }
}

function applyZone(i) {
  var z = ZONES[i] || ZONES[0];
  var r = document.documentElement.style;
  r.setProperty("--zone", z.zone);
  r.setProperty("--zone-soft", z.soft);
  r.setProperty("--zone-deep", z.deep);
}

/* ─────────────────────────────────────────────
   6. 자료판
   ───────────────────────────────────────────── */

function regionByKey(k) {
  for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].key === k) return REGIONS[i];
  return null;
}

function renderTabs() {
  var wrap = $("dp-tabs"); wrap.innerHTML = "";
  var items = S.stage === 3 ? [] : REGIONS;
  for (var i = 0; i < items.length; i++) (function (r) {
    var b = document.createElement("button"); b.className="tab"; b.type="button";
    b.setAttribute("role","tab"); b.setAttribute("aria-selected", S.tab===r.key ? "true":"false");
    b.textContent=r.tag;
    b.onclick=function(){S.tab=r.key;if(S.stage===4)S.selectedRegion=r.key;renderTabs();renderData();}; wrap.appendChild(b);
  })(items[i]);
  if (S.stage === 3) wrap.textContent = "(가) · (나) · (다) 함께 비교";
}

function imgTag(key, cls, alt) {
  return '<img class="' + cls + '" src="' + IMG[key] + '" alt="' + alt + '" data-zoom="' + key + '">';
}

var materialPage = 0;
function renderData() {
  var body=$("dp-body"), h="";
  var regions=S.stage===3 ? REGIONS : [regionByKey(S.tab) || REGIONS[0]];
  if(regions.length===3) h='<div class="compare-grid">';
  for(var i=0;i<regions.length;i++) {
    var r=regions[i], photo=imgTag(r.head,'region-photo',r.tag+' '+r.name+' 사진');
    if(regions.length===3) h+='<section class="compare-region">'+photo+'<h3>'+r.tag+' '+r.name+'</h3><p class="region-pos">'+r.pos+'</p>';
    else h+='<div class="region-head">'+photo+'<div><h3 class="region-name">'+r.tag+' '+r.name+'</h3><p class="region-pos">'+r.pos+'</p></div></div>';
    h+=imgTag(materialPage===0?r.graph:r.photo, 'resource-image '+(materialPage===0?'graph':'photo'),r.name+(materialPage===0?' 기후 그래프':' 생활 모습'));
    if(materialPage===1) h+='<p class="resource-life">'+r.life+'</p>';
    if(regions.length===3)h+='</section>';
  }
  if(regions.length===3)h+='</div>';
  h+='<p class="zoomhint">그림을 누르면 크게 볼 수 있어요</p>';
  body.innerHTML=h;
  var imgs=body.getElementsByTagName("img");
  for(var n=0;n<imgs.length;n++) {
    imgs[n].tabIndex=0; imgs[n].setAttribute("role","button");
    imgs[n].onclick=function(){openZoom(this.getAttribute("data-zoom"),this.alt);};
    imgs[n].onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();this.click();}};
  }
  $("material-graph").setAttribute("aria-pressed",materialPage===0?"true":"false");
  $("material-life").setAttribute("aria-pressed",materialPage===1?"true":"false");
}

function renderChips() {
  var wrap = $("chips");
  wrap.innerHTML = "";
  var labels = ["무이의 숲", "리라의 마을", "노르의 숲", "관측탑", "생활 이야기", "탐사 수첩"];
  for (var i = 0; i < labels.length; i++) {
    (function (idx) {
      var b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      var state = idx === S.stage ? "now" : (idx < S.maxStage ? "done" : "todo");
      b.setAttribute("data-state", state);
      b.innerHTML = '<span class="n">' + (idx === 5 ? "✓" : (idx + 1)) + "</span>" + labels[idx];
      if (idx > S.maxStage) b.disabled = true;
      else b.onclick = function () { goStage(idx); };
      wrap.appendChild(b);
    })(i);
  }
}

function renderSaveState() {
  var el = $("savestate");
  el.className = "";
  if (!S.row) { el.textContent = ""; return; }
  if (S.saving) { el.textContent = "저장 중…"; return; }
  if (S.failed) { el.className = "err"; el.textContent = "저장 실패"; return; }
  if (S.lastSavedAt) {
    // 둘러보기(?s 없음)·?stub은 서버가 없다 — '보관됨'이라고 하면 띠의 '저장되지 않아요'와 어긋난다
    el.innerHTML = (CFG.PREVIEW ? "이 컴퓨터에만 보관 <b>" : "기록 보관됨 <b>") + S.lastSavedAt + "</b>";
    return;
  }
  el.textContent = "";
}

/* ─────────────────────────────────────────────
   8. 저장
   ───────────────────────────────────────────── */

function syncFromUI() {
  if (S.stage >= 0 && S.stage <= 4 && !$("sc-quest").classList.contains("hide")) {
    S.answers[S.stage] = $("q-answer").value;
  }
  if (!$("sc-review").classList.contains("hide")) {
    for (var i = 0; i < 5; i++) {
      var t = $("rv-ta-" + i);
      if (t) S.answers[i] = t.value;
    }
  }
  lsSave();
}

var saveQueue = [];
// 이 화면(탭) 세션 이름 + 저장마다 늘어나는 번호. 서버는 같은 세션의 더 옛 번호가 늦게 오면 쓰지 않는다.
var SESSION = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).replace(/[^A-Za-z0-9]/g, "");
var saveSeq = 0;
function save(isFinal, done) {
  syncFromUI();
  if (S.saving) { saveQueue.push({final:isFinal,done:done}); return; }
  var snapshot = S.answers.slice();
  var seq = SESSION + ":" + (++saveSeq);   // 다시 보내기(같은 내용)는 같은 번호
  if (!S.row) { if (done) done(false); return; }
  S.saving = true; renderSaveState();
  // 응답을 못 받아도 '서버에 갔을 수 있는 답'들을 기억(성공 응답을 받을 때까지 쌓음) → 다시 들어올 때 더 새 초안을 잃지 않게
  S.sent = (S.sent || []).concat([snapshot]).slice(-6); lsSave();
  var tries = 0;
  function attempt() {
    tries++;
    SRV.save(
      { row: S.row, ban: S.ban, num: S.num, answers: snapshot, isFinal: !!isFinal, seq: seq, base: S.base },
      function (res) {
        S.saving = false;
        if (res && res.ok) {
          if (res.row) S.row = res.row;   // 서버가 줄을 다시 찾았으면 그 줄로
          if (res.at) S.base = res.at;    // stale(이미 처리된 다시 보내기)이면 서버의 지금 '마지막 저장' 시각
          S.dirty = JSON.stringify(S.answers) !== JSON.stringify(snapshot); S.failed = false; S.sent = []; lsSave();
          S.lastSavedAt = hhmm(new Date());
          if (isFinal) { S.submitted = true; S.submittedAt = res.at || stamp(new Date()); S.finalPending = false; }
          if (S.finalPending) showBanner("최종 제출이 아직 끝나지 않았어요. '다시 저장'을 누르면 다시 제출해요.");
          else hide("banner");
        } else {
          S.failed = true; if (isFinal) S.finalPending = true; showBanner(res && res.msg);
        }
        renderSaveState();
        if (done) done(!!(res && res.ok));
        drainSaveQueue();
      },
      function () {
        if (tries < 3) { setTimeout(attempt, 700 * tries); return; }
        S.saving = false; S.failed = true; if (isFinal) S.finalPending = true;
        renderSaveState(); showBanner(null);
        if (done) done(false);
        drainSaveQueue();
      }
    );
  }
  attempt();
}

function drainSaveQueue() { if (saveQueue.length) { var job = saveQueue.shift(); save(job.final, job.done); } }

function showBanner(msg) {
  $("banner-msg").textContent = msg ||
    "답안을 서버에 저장하지 못했습니다. 답안은 이 컴퓨터에 남아 있으니 선생님께 알려 주세요.";
  show("banner");
}

/* ─────────────────────────────────────────────
   9. 화면 전환
   ───────────────────────────────────────────── */

function hideAll() {
  hide("sc-start"); hide("sc-brief"); hide("sc-quest"); hide("sc-review"); hide("sc-end");
}

function goStage(idx) {
  if (idx === S.stage && !$("sc-quest").classList.contains("hide")) return;
  syncFromUI();
  var prev = S.stage;
  S.stage = idx;
  if (idx > S.maxStage) S.maxStage = idx;
  // 반드시 화면을 먼저 그린다. save()가 다시 syncFromUI()를 부르는데,
  // 그 시점에 입력창이 아직 이전 문항 답안을 들고 있으면 새 문항 칸을 덮어쓴다.
  if (idx === 5) renderReview(); else renderQuest();
  if (prev !== idx) save(false);
  renderChips();
}

function renderQuest() {
  hideAll(); show("sc-quest");
  var step = STEPS[S.stage];
  applyZone(step.z);
  var z = ZONES[step.z], q = QUESTIONS[step.q];
  renderWorld(step.z);
  $("chapter-kicker").textContent = "CHAPTER 0" + (S.stage + 1);
  $("chapter-title").textContent = CHAPTERS[S.stage];
  $("chapter-subtitle").textContent = S.stage < 3 ? ZONES[step.z].spirit.name + "의 기억을 찾아서" : "세 정령과 함께 이어 쓰는 이야기";
  $("scene-title").textContent = step.title;
  $("npc-name").textContent = step.speaker;
  $("dialogue-text").textContent = step.line;
  $("scene-progress").textContent = "탐험 " + (S.stage + 1) + " / 5";
  $("answer-label").textContent = S.stage < 3 ? REGIONS[S.stage].tag + " 관측 기록" : "나의 탐사 기록";
  $("answer-label").setAttribute("for", "q-answer");
  hide("writing"); show("dialogue"); $("sc-quest").classList.add("talking");
  $("portrait").innerHTML = S.stage < 3 ? sceneArt(step.z, "portrait-art") : '<span class="radio-portrait" aria-label="기지 무전">✧</span>';
  storyPage = 0; renderStory();
  $("q-zonename").textContent = z.label;
  $("q-no").textContent = q.no + ".";
  $("q-prompt").textContent = q.prompt;
  if (q.cond) {
    var cb = $("q-cond-body");
    cb.innerHTML = "";
    for (var i = 0; i < q.cond.length; i++) {
      var p = document.createElement("p");
      p.textContent = q.cond[i];
      cb.appendChild(p);
    }
    show("q-cond");
  } else hide("q-cond");
  var ta = $("q-answer");
  ta.rows = q.rows;
  ta.value = S.answers[S.stage];
  $("q-guide").textContent = q.lines;
  updateCount();
  if (S.stage === 0) $("btn-prev").classList.add("hide"); else $("btn-prev").classList.remove("hide");
  $("btn-next").textContent = S.stage === 4 ? "탐사 수첩 펼치기 →" : "기록하고 다음 장소로 →";
  S.tab = S.stage < 3 ? REGIONS[S.stage].key : (S.stage === 3 ? "all" : (S.selectedRegion || "ga"));
  materialPage = S.stage === 4 ? 1 : 0; renderTabs(); renderData();
  window.scrollTo(0, 0);
  $("btn-talk").focus();
}

function updateCount() {
  $("q-count").textContent = $("q-answer").value.length + "자";
}

function renderReview() {
  hideAll(); show("sc-review");
  renderWorld(0, true);
  $("scene-title").textContent = "기지 테라 · 탐사 수첩 정리";
  $("scene-progress").textContent = "귀환 완료";
  applyZone(2);
  var list = $("rv-list");
  list.innerHTML = "";
  $("rv-tabs").innerHTML = "";
  for (var i = 0; i < 5; i++) {
    (function (idx) {
      var q = QUESTIONS[STEPS[idx].q];
      var box = document.createElement("div");
      box.className = "rv-item";
      box.id = "rv-page-" + idx;
      var tab = document.createElement("button"); tab.type="button"; tab.className="tab";
      tab.textContent=ANSWER_LABELS[idx]; tab.onclick=function(){reviewPage(idx);};
      $("rv-tabs").appendChild(tab);
      var head = document.createElement("p");
      head.className = "rv-q";
      var n = document.createElement("span");
      n.className = "n";
      n.textContent = ANSWER_LABELS[idx] + " · ";
      head.appendChild(n);
      head.appendChild(document.createTextNode(q.prompt));
      box.appendChild(head);
      var ta = document.createElement("textarea");
      ta.id = "rv-ta-" + idx;
      ta.rows = q.rows;
      ta.value = S.answers[idx];
      ta.onblur = function () { syncFromUI(); if (S.dirty) save(false); };
      ta.setAttribute("aria-label", ANSWER_LABELS[idx] + " 답안");
      ta.oninput = function () { S.dirty = true; syncFromUI(); };
      box.appendChild(ta);
      if (!S.answers[idx].replace(/\s/g, "")) {
        var w = document.createElement("p");
        w.className = "rv-empty";
        w.textContent = "아직 비어 있습니다.";
        box.appendChild(w);
      }
      list.appendChild(box);
    })(i);
  }
  reviewPage(0);
  $("rv-err").textContent = "";
  $("btn-submit").textContent = S.submitted ? "다시 제출" : "최종 제출";
  window.scrollTo(0, 0);
}

function reviewPage(idx) {
  var tabs=$("rv-tabs").children;
  for(var i=0;i<5;i++){ $("rv-page-"+i).classList.toggle("hide",i!==idx);tabs[i].setAttribute("aria-selected",i===idx?"true":"false"); }
}

function renderEnd() {
  hideAll(); show("sc-end");
  renderWorld(0, true);
  $("scene-title").textContent = "기지 테라 · 다시 만난 세 정령";
  $("scene-progress").textContent = "탐험 완료";
  $("end-line").textContent = S.ban + "반 " + S.num + "번 대원의 수첩이 기지에 도착했습니다. 무이, 리라, 노르의 빛이 커다란 지도 위에서 하나로 이어집니다. 오늘의 탐험은 끝났지만, 세상의 기후 이야기는 계속됩니다.";
  applyZone(2);
  var dex = $("end-dex");
  dex.innerHTML = "";
  for (var i = 0; i < 3; i++) {
    var c = document.createElement("div");
    c.className = "dex-card";
    c.innerHTML = sceneArt(i, "dex-art") +
      '<p class="nm">' + ZONES[i].spirit.name + '</p><p class="ds">' + ZONES[i].label + "</p>";
    dex.appendChild(c);
  }
  if (CFG.PREVIEW) {
    // 둘러보기: 답안이 아무 데도 가지 않았다는 것을 분명히 (선생님이 ?s 없는 주소를 잘못 나눠 준 경우에 학생이 알 수 있게)
    $("end-stamp").textContent = "둘러보기 · 답안이 선생님께 가지 않았어요";
    $("end-note").textContent = "둘러보기라 답안이 저장되지 않았습니다. 평가는 선생님이 준 우리 반 주소로 들어와서 다시 해 주세요.";
  } else {
    $("end-stamp").textContent = S.submittedAt ? "제출 시각 · " + S.submittedAt : "";
    $("end-note").textContent = "이 화면이 보이면 제출이 끝난 것입니다. 창을 닫아도 됩니다.";
  }
  if (!$("btn-reopen")) {
    var b = document.createElement("button");
    b.className = "btn ghost";
    b.id = "btn-reopen";
    b.type = "button";
    b.textContent = "기록 다시 열기";
    b.onclick = function () { S.stage = 5; S.maxStage = 5; renderChips(); renderReview(); };
    $("sc-end").appendChild(b);
  }
  window.scrollTo(0, 0);
}

/* ─────────────────────────────────────────────
   10. 오버레이
   ───────────────────────────────────────────── */

function openZoom(key, alt) {
  $("ov-zoom-img").src = IMG[key];
  $("ov-zoom-img").alt = alt || "";
  $("ov-zoom").classList.remove("hide");
  $("ov-zoom").classList.add("fade");
}
function closeZoom() { $("ov-zoom").classList.add("hide"); }

function spirit(idx, after) {
  var sp = ZONES[idx].spirit;
  $("ov-spirit-art").innerHTML = sceneArt(idx, "farewell-art");
  $("ov-spirit-name").textContent = sp.name + "의 빛이 수첩에 깃들었다";
  $("ov-spirit-line").textContent = FAREWELLS[idx];
  $("ov-spirit-ok").textContent = ["리라의 마을로 출발 ▸", "노르의 숲으로 출발 ▸", "관측탑으로 출발 ▸"][idx];
  var ov = $("ov-spirit");
  ov.classList.remove("hide");
  ov.classList.add("fade");
  $("ov-spirit-ok").onclick = function () { ov.classList.add("hide"); after(); };
  $("ov-spirit-ok").focus();
}

function ask(title, body, yes, no, labels) {
  $("ov-ask-title").textContent = title;
  $("ov-ask-body").textContent = body;
  $("ov-ask-yes").textContent = (labels && labels[0]) || "예";
  $("ov-ask-no").textContent = (labels && labels[1]) || "아니요";
  var ov = $("ov-ask");
  ov.classList.remove("hide");
  ov.classList.add("fade");
  $("ov-ask-yes").onclick = function () { ov.classList.add("hide"); yes(); };
  $("ov-ask-no").onclick = function () { ov.classList.add("hide"); if (no) no(); };
}

/* ─────────────────────────────────────────────
   11. 동작 연결
   ───────────────────────────────────────────── */

function trim(v) { return String(v).replace(/^\s+|\s+$/g, ""); }

// 반·번호: 숫자 1~2자리만 받고 앞의 0을 뗀다("07" → "7"). 아니면 "". Code.js의 digits_()와 같은 규칙이다.
function digits(v) {
  v = trim(v);
  return /^\d{1,2}$/.test(v) ? String(parseInt(v, 10)) : "";
}

var startTok = 0;
function start() {
  if ($("btn-start").disabled) return;   // 연결 중에 Enter를 또 누르면(번호를 고쳐서) 앞 요청의 답과 새 번호가 섞인다
  if (!$("ov-ask").classList.contains("hide")) return;   // '쓰던 기록이 있어요' 확인 창이 떠 있는 동안도 마찬가지
  var banText = trim($("in-ban").value);
  var numText = trim($("in-num").value);
  var err = $("start-err");
  if (CFG.BAD_SID) { err.textContent = "주소가 잘린 것 같아요. 선생님이 준 주소로 다시 들어와 주세요."; return; }
  if (!banText || !numText) { err.textContent = "반과 번호를 모두 적어 주세요."; return; }
  var ban = digits(banText), num = digits(numText);
  if (!ban || !num) { err.textContent = "반과 번호는 숫자로만 적어 주세요."; return; }
  err.textContent = "";
  var btn = $("btn-start");
  btn.disabled = true; btn.textContent = "기지와 연결 중…";

  S.ban = ban; S.num = num;
  var tok = ++startTok;   // 더 나중에 시작한 시도가 있으면 이 응답은 버린다
  var tries = 0;
  function attempt() {
  tries++;
  SRV.register(ban, num, function (res) {
    if (tok !== startTok) return;
    btn.disabled = false; btn.textContent = "탐사 시작";
    if (!res || !res.ok) {
      err.textContent = (res && res.msg) || "기지와 연결하지 못했습니다. 다시 눌러 주세요.";
      return;
    }
    var fromServer = normalizeAnswers(res.answers);
    var serverAt = res.savedAt || "";
    // 반·번호를 잘못 치면(7번 → 17번) 다른 학생 줄로 들어간다. 서버에 쓴 기록이 있으면 한 번 확인한다(이름 칸은 두지 않는다)
    if (fromServer.join("") || res.submitted) {
      ask(ban + "반 " + num + "번으로 쓰던 기록이 있어요",
          "내 반·번호가 맞나요? 내 번호가 아니면 '아니요'를 누르고 반·번호를 다시 적어 주세요.",
          function () { if (tok === startTok) enter(res, fromServer, serverAt, ban, num); },
          function () {
            S.ban = ""; S.num = ""; S.row = 0;
            err.textContent = "반·번호를 다시 적고 탐사 시작을 눌러 주세요.";
            $("in-num").focus(); $("in-num").select();
          },
          ["네, 제 번호예요", "아니요"]);
      return;
    }
    enter(res, fromServer, serverAt, ban, num);
  }, function () {
    if (tok !== startTok) return;
    if (tries < 2) { setTimeout(attempt, 800); return; }   // 끊겼거나(20초) 연결 실패 → 한 번 더 보낸다
    btn.disabled = false; btn.textContent = "탐사 시작";
    err.textContent = CFG.SID_SHORT
      ? "기지와 연결하지 못했습니다. 주소가 잘렸을 수 있어요 — 선생님이 준 주소 전체를 다시 열어 주세요."
      : "기지와 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.";
  });
  }
  attempt();
}

function enter(res, fromServer, serverAt, ban, num) {
  S.ban = ban; S.num = num;   // 이 응답을 받은 반·번호 (그 사이 칸을 고쳤어도 섞이지 않게)
  S.row = res.row;
  $("who-badge").textContent = ban + "반 " + num + "번";
  show("who-badge");
  var local = lsLoad();
  var oldLocal = Array.isArray(local) ? local : null;
  // 이 컴퓨터에 남은 '저장 안 된 글'은 서버가 그 뒤로 바뀌지 않았을 때만 되살린다.
  // (다른 컴퓨터에서 그 뒤에 저장·최종 제출했으면 서버 답이 더 새 것 — 옛 글로 덮으면 제출한 답이 지워진다)
  // 또는 서버 답이 이 컴퓨터가 마지막으로 보낸 답과 같으면(저장은 됐는데 응답만 끊긴 경우) 그 뒤에 쓴 로컬 초안이 더 새 것이다.
  var pending = local && local.pending && Array.isArray(local.answers) &&
    ((local.base || "") === serverAt ||
     (!res.submitted && Array.isArray(local.sent) && local.sent.some(function (a) {
        return Array.isArray(a) && JSON.stringify(normalizeAnswers(a)) === JSON.stringify(fromServer); })));
  S.answers = pending ? normalizeAnswers(local.answers) : fromServer;
  if (oldLocal) {
    var converted = normalizeAnswers(oldLocal);
    for (var i = 0; i < 5; i++) if (!S.answers[i]) S.answers[i] = converted[i];
  }
  S.base = serverAt;
  S.dirty = !!pending;
  S.submitted = !!res.submitted;
  S.submittedAt = res.submittedAt || "";
  lsSave();
  renderChips();
  if (S.submitted && !pending) { S.stage = 5; S.maxStage = 5; renderChips(); renderEnd(); return; }
  var wrote = S.answers.join("");
  if (wrote) {                       // 이어쓰기 — 브리핑을 건너뛴다
    S.maxStage = 5;
    goStage(0);
  } else {
    // 처음 시작하는 학생: 다짐을 마친 뒤 브리핑 (이어 쓰기·제출한 학생에게는 안 나옴 — 꼬꼬와 같음)
    hideAll();
    showPledge(showBrief);
  }
}

function showBrief() {
  hideAll(); show("sc-brief");
  renderWorld(0, false, "base");
  $("scene-title").textContent = "기지 테라 · 도착한 구조 신호";
  $("chapter-kicker").textContent = "PROLOGUE";
  $("chapter-title").textContent = "빛을 잃어버린 지도";
  $("chapter-subtitle").textContent = "모험은 작은 구조 신호에서 시작되었다.";
}

/* 다짐: 안내 문장이 한 줄씩 → "혼자 생각해서 쓰겠습니다"를 똑같이 쳐야 시작. 붙여넣기 막음 (꼬꼬 showPledge를 옮김) */
var PLEDGE_GOAL = "혼자생각해서쓰겠습니다";
function showPledge(done) {
  var box = $("pledge"), lines = box.querySelectorAll(".pl-lines p"), ask = box.querySelector(".pl-ask"), inp = $("pledge-in");
  var finished = false, i;
  for (i = 0; i < lines.length; i++) lines[i].classList.remove("on");
  ask.classList.remove("on"); inp.value = ""; inp.classList.remove("bad"); delete box.dataset.ready;
  box.classList.remove("hide");
  var gap = typeof window.__pledgeMs === "number" ? window.__pledgeMs : 900;   // 시험에서만 줄인다
  for (i = 0; i < lines.length; i++) (function (l, k) { setTimeout(function () { l.classList.add("on"); }, gap * 0.45 + k * gap); })(lines[i], i);
  setTimeout(function () { ask.classList.add("on"); box.dataset.ready = "1"; inp.focus(); }, gap * 0.45 + lines.length * gap + gap * 0.3);
  function block(e) { e.preventDefault(); }
  function onBefore(e) { if (/^insertFrom(Paste|Drop)/.test(e.inputType || "")) e.preventDefault(); }
  function onKey(e) {
    if (e.key !== "Enter" || finished) return;
    e.preventDefault();
    if (inp.value.replace(/\s/g, "") === PLEDGE_GOAL) {
      finished = true; inp.blur();
      inp.removeEventListener("paste", block); inp.removeEventListener("drop", block);
      inp.removeEventListener("beforeinput", onBefore); inp.removeEventListener("keydown", onKey);
      box.classList.add("hide"); delete box.dataset.ready; done();
    } else { inp.classList.remove("bad"); void inp.offsetWidth; inp.classList.add("bad"); }
  }
  box.onclick = function () { if (box.dataset.ready) inp.focus(); };
  inp.addEventListener("paste", block); inp.addEventListener("drop", block);
  inp.addEventListener("beforeinput", onBefore);
  inp.addEventListener("keydown", onKey);
}

/* 평가 띠: 반·번호로 들어온 뒤, 시작·다짐·끝 화면이 아닐 때 (제출 뒤 '기록 다시 열기' 중에도 보인다) */
function updBand() {
  var on = !!S.row && $("sc-start").classList.contains("hide") && $("sc-end").classList.contains("hide") && $("pledge").classList.contains("hide");
  $("eval-band").classList.toggle("hide", !on);
  document.documentElement.classList.toggle("has-eval", on);
}

function next() {
  syncFromUI();
  var empty = !S.answers[S.stage].replace(/\s/g, "");
  var go = function () {
    var cur = S.stage;
    // 저장은 goStage()가 화면을 그린 뒤에 한 번만 한다 (쓰기 호출을 줄인다).
    if (cur < 3) spirit(cur, function () { goStage(cur + 1); });
    else goStage(cur + 1);
  };
  if (empty) {
    ask("아직 아무것도 쓰지 않았어요",
        "이대로 다음으로 넘어가도 괜찮을까요? 나중에 검토 화면에서 다시 쓸 수 있습니다.", go);
  } else go();
}

function submit() {
  syncFromUI();
  var blanks = [];
  for (var i = 0; i < 5; i++) if (!S.answers[i].replace(/\s/g, "")) blanks.push(ANSWER_LABELS[i]);
  var body = blanks.length
    ? blanks.join(", ") + " 답안이 비어 있습니다. 이대로 제출할까요?"
    : (CFG.PREVIEW ? "둘러보기라 답안은 선생님께 가지 않고 이 컴퓨터에만 남습니다. 제출한 뒤에도 다시 열 수 있습니다."
                   : "다섯 기록을 모두 기지에 보냅니다. 제출한 뒤에도 필요하면 다시 열 수 있습니다.");
  ask("최종 제출할까요?", body, function () {
    var b = $("btn-submit");
    b.disabled = true; b.textContent = "제출 중…";
    save(true, function (ok) {
      b.disabled = false; b.textContent = "최종 제출";
      if (ok) renderEnd();
      else $("rv-err").textContent = "제출하지 못했습니다. 다시 눌러 주세요. 그래도 안 되면 선생님을 부르세요.";
    });
  });
}

function bind() {
  $("btn-talk").onclick = function () { if (storyPage < STORY[S.stage].length - 1) { storyPage++; renderStory(); } else openNotebook(); };
  $("btn-story-prev").onclick = function () { if (storyPage > 0) { storyPage--; renderStory(); } };
  $("btn-story-skip").onclick = openNotebook;
  $("btn-dialogue").onclick = function () { syncFromUI(); hide("writing"); show("dialogue"); $("sc-quest").classList.add("talking"); storyPage = 0; renderStory(); $("btn-talk").focus(); };
  $("material-graph").onclick=function(){materialPage=0;renderData();};
  $("material-life").onclick=function(){materialPage=1;renderData();};
  $("btn-start").onclick = start;
  $("in-num").onkeydown = function (e) { if (e.keyCode === 13) start(); };
  $("in-ban").onkeydown = function (e) { if (e.keyCode === 13) $("in-num").focus(); };
  $("btn-brief").onclick = function () { S.maxStage = 0; goStage(0); };
  $("btn-next").onclick = next;
  $("btn-prev").onclick = function () { if (S.stage > 0) goStage(S.stage - 1); };
  $("btn-rv-back").onclick = function () { goStage(4); };
  $("btn-submit").onclick = submit;
  // 최종 제출이 실패한 뒤 누르면 다시 '제출'로 보낸다 (작성중으로 저장되고 띠만 사라지면 안 된다)
  $("banner-retry").onclick = function () {
    if (S.finalPending) save(true, function (ok) { if (ok) renderEnd(); });
    else save(false);
  };
  $("ov-zoom").onclick = closeZoom;

  var ta = $("q-answer");
  ta.oninput = function () { S.dirty = true; syncFromUI(); updateCount(); };
  ta.onblur = function () { if (S.dirty && !S.saving) save(false); };

  document.onkeydown = function (e) {
    if (e.keyCode === 27) { closeZoom(); }
  };

  window.setInterval(function () {
    if (S.dirty && !S.saving && S.row) save(false);
  }, 60000);

  window.onbeforeunload = function () {
    if (S.row && !S.submitted) return "아직 최종 제출을 하지 않았습니다.";
    if (S.row && (S.dirty || S.saving)) return "아직 저장하지 않은 글이 있습니다.";
  };
  // 창을 닫거나 다른 곳으로 갈 때 저장 안 된 글을 한 번 보낸다 (응답은 못 받지만 서버는 쓴다)
  if (window.MutationObserver) {
    var mo = new MutationObserver(updBand);
    ["sc-start", "sc-end", "pledge"].forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ["class"] }); });
  }
  window.addEventListener("pagehide", function () {
    syncFromUI();
    if (!S.dirty || S.saving || !S.row || !CFG.API_URL || !navigator.sendBeacon) return;   // 오가는 저장(제출 포함)이 있으면 그걸 믿는다
    try {
      navigator.sendBeacon(CFG.API_URL, new Blob([JSON.stringify({
        action: "save", row: S.row, ban: S.ban, num: S.num, answers: S.answers.slice(), isFinal: false,
        seq: SESSION + ":" + (++saveSeq), base: S.base
      })], { type: "text/plain;charset=utf-8" }));
    } catch (e) {}
  });

  $("brandmark").innerHTML =
    '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">' +
    '<circle cx="8" cy="8" r="6.6" fill="none" stroke="#fff" stroke-width="1.6"/>' +
    '<path d="M8 2.6 L8 13.4 M2.6 8 L13.4 8" stroke="#fff" stroke-width="1.2" opacity=".65"/></svg>';
}

document.addEventListener("DOMContentLoaded", function () {
  bind();
  renderWorld(0, true);
  renderTabs();
  renderData();
  renderSaveState();
  renderPreviewBand();
});

// 둘러보기 띠: 반 서버(?s=)에 연결되지 않았거나 주소가 잘렸을 때만 보인다.
function renderPreviewBand() {
  if (CFG.BAD_SID) {
    $("preview-msg").textContent = "주소가 잘린 것 같아요 — 선생님이 준 주소를 다시 확인해 주세요";
    $("preview-band").classList.add("bad");
    hide("preview-link");
    show("preview-band");
  } else if (CFG.PREVIEW) {
    $("preview-msg").textContent = CFG.STUB ? "미리 보기 — 답안이 저장되지 않아요" : "둘러보기 — 답안이 저장되지 않아요";
    show("preview-band");
  }
  if (CFG.SETUP && !CFG.BAD_SID) show("teacher-link");
  else { hide("teacher-link"); hide("preview-link"); }
}

// 테스트용 훅 (로컬 미리보기에서만 쓴다)
window.__app = { S: S, CFG: CFG, QUESTIONS: QUESTIONS, REGIONS: REGIONS,
                 RESOURCE_TITLE: RESOURCE_TITLE, RESOURCE_LEAD: RESOURCE_LEAD,
                 goStage: goStage, renderEnd: renderEnd };

})();
