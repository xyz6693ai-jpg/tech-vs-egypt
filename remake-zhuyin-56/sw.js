// 離線也能玩：第一次打開後把遊戲存在手機裡；有網路時先拿新版，沒網路就用存好的。
const C = 'zhuyin-56-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.add('./index.html'))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => { if (e.request.mode !== 'navigate') return; e.respondWith(fetch(e.request).then(r => { if (!r.ok) return r; const k = r.clone(); caches.open(C).then(c => c.put('./index.html', k)); return r; }).catch(() => caches.match('./index.html'))); });
