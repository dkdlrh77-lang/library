/* 게부장 타임 — 알림 등록 지키기 (모든 페이지 공통) 2026-12-24
   앱을 열 때마다 이 기기의 알림 등록이 살아 있는지 보고, 풀렸으면 다시 등록해요.
   저절로 안 되면 아래에 '알림이 꺼져 있어요 [다시 켜기]' 띠를 보여 줘요. */
(function(){
'use strict';
var URL0 = 'https://synnujkimpfnyhknnpjl.supabase.co', KEY = 'sb_publishable_KP_w0F5TwVuAGBuVZ2_DpQ_gXEc1_R2';
var VAPID = 'BNUrPWrLC-Xsmb-KnbPEdW6W0X8otnznKntCG_9VK7B1QUmsQclBohAQHg1I248GFIYtlpttqQH2KZuMjAwVQ7Y';
var FLAG = 'gbj-push-on';   // '1' 켜 둠 · '0' 일부러 끔(또는 띠를 닫음) · 없음 = 아직 모름
var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (location.protocol !== 'https:' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
if (isIOS && !standalone) return;

function get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
function set(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
function bytes(s){ s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
var changedAt = 0;
// 각 페이지의 켜기·끄기 버튼이 눌린 걸 알아채요
var sub0 = PushManager.prototype.subscribe, un0 = PushSubscription.prototype.unsubscribe;
PushManager.prototype.subscribe = function(){ return sub0.apply(this, arguments).then(function(s){ changedAt = Date.now(); set(FLAG, '1'); hide(); return s; }); };
PushSubscription.prototype.unsubscribe = function(){ changedAt = Date.now(); set(FLAG, '0'); return un0.apply(this, arguments); };

function session(){ try { var s = JSON.parse(get('gebujang-auth') || 'null'); return s && s.access_token && s.user && s.expires_at * 1000 > Date.now() + 5000 ? s : null; } catch (e) { return null; } }
function api(s, path, opt){
  opt = opt || {};
  opt.headers = Object.assign({ apikey: KEY, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, opt.headers);
  return fetch(URL0 + '/rest/v1/push_subs' + path, opt).then(function(r){ if (!r.ok) throw new Error('api ' + r.status); return r; });
}
function save(s, sub){
  var j = sub.toJSON();
  return api(s, '?on_conflict=endpoint', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ endpoint: j.endpoint, user_id: s.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth }) });
}
function subscribe(reg){ return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(VAPID) }); }

var busy = false, lastAt = 0;
async function check(){
  if (busy || Date.now() - lastAt < 60000 || Date.now() - changedAt < 60000 || document.visibilityState !== 'visible') return;
  var s = session(); if (!s) return;
  busy = true;
  try {
    var reg = await navigator.serviceWorker.register('sw.js'); reg = await navigator.serviceWorker.ready;
    var perm = Notification.permission, flag = get(FLAG), sub = await reg.pushManager.getSubscription();
    if (perm === 'granted' && sub) {
      var rows = await (await api(s, '?select=endpoint&endpoint=eq.' + encodeURIComponent(sub.endpoint))).json();
      if (Date.now() - changedAt < 60000) return;
      // 전에 등록했는데 서버 목록에서 사라졌으면 = 이 등록은 죽었다는 뜻 → 새로 등록
      if (!rows.length && flag === '1') { await un0.call(sub); set(FLAG, '1'); sub = null; }
      else { if (!rows.length) await save(s, sub); set(FLAG, '1'); hide(); }
    }
    if (perm === 'granted' && !sub && flag === '1') {
      try { sub = await subscribe(reg); await save(s, sub); } catch (e) { show(); }
    } else if (flag !== '0' && ((perm === 'granted' && !sub) || (perm === 'default' && isIOS) || (perm === 'denied' && flag === '1'))) show();
    lastAt = Date.now();
  } catch (e) {} finally { busy = false; }
}

/* ---------- 띠 ---------- */
var bar = null;
function hide(){ if (bar) { bar.remove(); bar = null; } }
function show(){
  if (bar || !document.body) return;
  var denied = Notification.permission === 'denied';
  bar = document.createElement('div'); bar.setAttribute('role', 'status');
  bar.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top,0px));z-index:150;max-width:420px;margin:0 auto;display:flex;align-items:center;gap:8px;padding:8px 8px 8px 16px;border-radius:16px;background:#1c1c1c;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.35);font:500 14px/1.45 -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var t = document.createElement('span'); t.style.cssText = 'flex:1;min-width:0;word-break:keep-all';
  t.textContent = denied ? '알림이 막혀 있어요. 폰 설정 → 알림 → 게부장 타임에서 켜 주세요' : '이 기기 알림이 꺼져 있어요';
  bar.appendChild(t);
  var css = 'flex:none;min-height:44px;border:0;border-radius:12px;font:inherit;font-weight:700;';
  if (!denied) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = '다시 켜기'; b.style.cssText = css + 'padding:0 14px;background:#fff;color:#111';
    b.onclick = function(){
      var ask = Notification.requestPermission();   // 누른 순간 바로 물어봐야 해요 (아이폰)
      b.disabled = true; b.textContent = '켜는 중…';
      (async function(){
        try {
          if (await ask !== 'granted') { hide(); return; }
          var reg = await navigator.serviceWorker.ready, s = session(); if (!s) throw new Error('login');
          var sub = (await reg.pushManager.getSubscription()) || await subscribe(reg);
          await save(s, sub); set(FLAG, '1'); hide();
        } catch (e) { t.textContent = '켜지 못했어요. 앱을 껐다 다시 열어 주세요'; if (b) b.remove(); }
      })();
    };
    bar.appendChild(b);
  }
  var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', '닫기'); x.style.cssText = css + 'width:44px;background:none;color:#bbb';
  x.onclick = function(){ set(FLAG, '0'); hide(); };
  bar.appendChild(x);
  document.body.appendChild(bar);
}
setTimeout(check, 3000);
document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') setTimeout(check, 3000); });
})();
