// テスト：サービスワーカー（一度開いたら、オフラインでも開ける）
// 実行方法：npm test（すべて）／ node tests/offline_sw.test.js（これだけ）
// サービスワーカーは file:// では動かないので、小さな http サーバーを立てて確かめる
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
srv.listen(0, async () => {
  const URL = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  const errs=[]; let stage='online'; p.on('pageerror',e=>errs.push(stage+': '+e.message));
  await p.goto(URL); await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForTimeout(500); await p.reload(); // サービスワーカーの管理下で読み込み直す
  await ctx.setOffline(true); stage='offline'; await p.reload();
  console.log('offline title:', await p.textContent('#dlgTitle'), '| fab:', await p.isVisible('#fab'));
  await ctx.setOffline(false);
  console.log('errors', errs); await b.close(); srv.close();
});
