// テスト：キーボードのショートカット（入力中・シート表示中は反応しない）
// 実行方法：npm test（すべて）／ node tests/keyboard.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1200,height:800}});
  await p.clock.install({time: new Date('2026-12-20T12:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.locator('body').click({position:{x:5,y:300}});
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); console.log('right x2:', await p.evaluate(()=>cur));
  await p.keyboard.press('t'); console.log('t:', await p.evaluate(()=>cur));
  await p.keyboard.press('3'); console.log('3:', await p.evaluate(()=>document.querySelector('main').dataset.tab));
  await p.keyboard.press('1'); await p.keyboard.press('n'); console.log('n open:', await p.evaluate(()=>$("dlg").open));
  await p.keyboard.type('t1'); console.log('typed:', await p.inputValue('#title'), 'cur:', await p.evaluate(()=>cur), 'tab:', await p.evaluate(()=>document.querySelector('main').dataset.tab));
  console.log('errors', errs); await b.close();
})();
