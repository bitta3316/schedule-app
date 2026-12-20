// テスト：記録の CSV 書き出し（見出し・1日1行・数式の無効化・カンマのくくり）
// 実行方法：npm test（すべて）／ node tests/csv_export.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true });
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T12:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ archive['2026-12-19']=[3,4,40,[60,0,0,30,0,0,0,0,420,0]]; moods['2026-12-19']=4; settings.cats[1]='=危ない,名前'; });
  await p.click('#menuBtn');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csvBtn')]);
  const txt = require('fs').readFileSync(await dl.path(), 'utf8');
  console.log('name:', dl.suggestedFilename(), '| bom:', txt.charCodeAt(0) === 0xFEFF);
  console.log(txt.slice(1).split('\r\n').slice(0, 3).join('\n'));
  console.log('errors', errs); await b.close();
})();
