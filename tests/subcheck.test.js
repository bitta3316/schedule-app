// テスト：メモの「□」で予定の中に小さなチェックリストを作る・押すと ☑ になる・コピーでは □ に戻る
// 実行方法：npm test（すべて）／ node tests/subcheck.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.click('#fab');
  await p.fill('#title','学校'); await p.fill('#itemNote','p.30');
  await p.click('#boxBtn'); await p.keyboard.type('教科書'); await p.click('#boxBtn'); await p.keyboard.type('ノート');
  console.log('note:', await p.inputValue('#itemNote'));
  await p.fill('#start','9:00'); await p.fill('#end','10:00');
  await p.click('.save');
  const subs=()=>p.$$eval('[data-sub]',a=>a.map(x=>x.textContent+':'+x.getAttribute('aria-pressed')).join(' '));
  console.log('list:', await subs(), '| memo:', await p.textContent('.item .nt'));
  await p.click('[data-sub] >> nth=0'); console.log('tap1:', await subs(), await p.textContent('.item .d'));
  await p.click('[data-sub] >> nth=1'); console.log('tap2:', await p.textContent('#toast').catch(()=>''));
  console.log('saved:', await p.evaluate(()=>items[0].note));
  console.log('unchk:', await p.evaluate(()=>unchk(items[0].note)));
  await p.screenshot({path:'/tmp/claude-0/s/667414991230/scratchpad/subcheck.png'});
  console.log('errors', errs); await b.close();
})();
