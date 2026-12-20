// サービスワーカー：まずネットから最新を取り、つながらないときだけ保存済みのファイルを使う
const CACHE = "schedule-v29";
const FILES = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-180.png", "./style.css", "./js/data.js", "./js/screen.js", "./js/menu.js", "./js/game.js", "./js/lists.js", "./js/tools.js", "./js/growth.js", "./js/main.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
));
self.addEventListener("fetch", e => e.respondWith(
  fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request))
));
