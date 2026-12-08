/* 배포 설정 — 꼬꼬(sahoe-seonsul) game/src/config.js 를 본떴다. ES5 (학교 PC 브라우저를 모른다).
   주소 끝 ?s=<배포 ID>가 있을 때만 그 반의 서버(사본 시트의 Apps Script 웹 앱)에 답안을 저장한다.
   ?s가 없으면 '둘러보기': 어느 서버에도 연결하지 않고 이 브라우저(localStorage) 스텁으로 끝까지 플레이된다.
     우리 반 주소는 사본 시트에서 웹 앱을 배포한 뒤 그 웹 앱 URL을 열면 나온다(server/Code.js doGet).
   ?stub 은 ?s가 있어도 강제로 스텁(자동 검사·미리 보기가 실제 시트에 쓰지 않게).
   개발용: localhost·127.0.0.1에서만 ?api=<http://localhost:...> 로 서버 주소를 덮어쓸 수 있다. */
var CFG = (function () {
  var q = {};
  var parts = (location.search || "").replace(/^\?/, "").split("&");
  for (var i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    var kv = parts[i].split("=");
    var k = kv[0].replace(/\+/g, " ");
    try { k = decodeURIComponent(k); } catch (e) {}   // &%=1 같은 깨진 이름 하나로 게임이 멈추지 않게
    var v = kv.length > 1 ? kv.slice(1).join("=") : "";
    try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) {}
    if (!(k in q)) q[k] = v;
  }
  var has = function (k) { return Object.prototype.hasOwnProperty.call(q, k); };
  var STUB = has("stub");
  var SID = /^[A-Za-z0-9_-]{20,120}$/.test(q.s || "") ? q.s : "";
  var API_URL = !STUB && SID ? "https://script.google.com/macros/s/" + SID + "/exec" : "";
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (!STUB && local && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(q.api || "")) API_URL = q.api;   // ?api=http://localhost:8787 처럼 경로가 없어도 된다
  return {
    STUB: STUB,
    SID: SID,
    API_URL: API_URL,                          // 비면 스텁
    BAD_SID: !STUB && has("s") && !SID,        // 주소가 잘려 온 경우 — 답이 갈 곳이 없다
    PREVIEW: !API_URL,                         // 둘러보기(또는 ?stub): 답안이 어디에도 저장되지 않는다
    SETUP: !STUB && !has("s") && !API_URL,     // 선생님용 '우리 반 게임 만들기' 길을 보여 준다 (?s가 잘려 온 학생 화면에는 안 보이게)
    SID_SHORT: !!SID && !(/^AKfycb/.test(SID) && SID.length >= 70),   // 실제 배포 ID는 AKfycb로 시작하는 74자 안팎. 형식은 맞아도 잘렸을 수 있다
    TIMEOUT_MS: 20000                          // 20초 넘게 답이 없으면 끊고 다시 보낸다(꼬꼬 11/28 부하 시험)
  };
})();
