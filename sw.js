// サービスワーカー：まずネットから最新を取り、つながらないときだけ保存済みのファイルを使う
const CACHE = "schedule-v100";
const FILES = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-180.png", "./style.css", "./js/data.js", "./js/screen.js", "./js/sheet.js", "./js/menu.js", "./js/game.js", "./js/lists.js", "./js/tools.js", "./js/growth.js", "./js/main.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
));
// 電波が弱くて3秒たっても返事がないときは、保存済みのファイルで先に表示する（ネットの結果はあとで保存）
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const net = fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const slow = new Promise(res => setTimeout(res, 3000)).then(() => caches.match(e.request)).then(r => r || net);
  e.respondWith(Promise.race([net, slow]).catch(() => caches.match(e.request)));
});
// 通知をタップしたら、開いているアプリを前に出す（なければ開く）
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    return c ? c.focus() : clients.openWindow("./index.html");
  }));
});
