// テスト：サービスワーカーの通知タップ（開いているアプリを前に出す／なければ開く）
// 実行方法：npm test（すべて）／ node tests/sw_notification.test.js（これだけ）
// ブラウザでは通知のタップを再現できないので、sw.js をまねした環境で動かして確かめる
const vm = require('vm'), fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
(async () => {
  const errs = [];
  for (const open of [true, false]) {
    const log = [], handlers = {};
    const win = { url: 'https://example.com/app/index.html', focus: async () => log.push('focus') };
    const self = { addEventListener: (t, f) => handlers[t] = f, registration: { scope: 'https://example.com/app/' }, skipWaiting() {} };
    const clients = { matchAll: async () => open ? [win] : [], openWindow: async u => log.push('open ' + u) };
    vm.runInNewContext(code, { self, clients, caches: {}, fetch() {}, setTimeout, Promise });
    let wait;
    handlers.notificationclick({ notification: { close: () => log.push('close') }, waitUntil: p => wait = p });
    await wait;
    console.log(open ? 'app open:' : 'app closed:', log.join(', '));
  }
  console.log('errors', errs);
})();
