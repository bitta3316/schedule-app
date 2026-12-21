// テスト：画面の明るさ（端末に合わせる／ライト／ダーク）を選べる・再読み込みしても続く
// 実行方法：npm test（すべて）／ node tests/dark_mode.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({colorScheme:'light'});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const bg=()=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  console.log('auto light:', await bg());
  await p.emulateMedia({colorScheme:'dark'}); console.log('auto dark:', await bg());
  await p.click('#menuBtn'); await p.click('[data-mode="light"]'); console.log('force light:', await bg());
  await p.reload(); console.log('after reload:', await bg());
  await p.click('#menuBtn'); await p.click('[data-mode="dark"]'); await p.emulateMedia({colorScheme:'light'}); console.log('force dark:', await bg());
  await p.click('[data-mode=""]'); console.log('back auto:', await bg(), await p.evaluate(()=>JSON.stringify(settings.mode)));
  console.log('errors', errs); await b.close();
})();
