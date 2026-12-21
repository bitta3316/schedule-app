// テスト：前に使った予定名を選ぶと、前回のチェック項目（□のみ・メモ部分は除く・まだの状態）がメモに入る
// 実行方法：npm test（すべて）／ node tests/sub_carry.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ days[shift(today,-1)]=[{id:1,title:'学校',start:540,end:600,color:'#2f6fec',note:'p.30 ☑教科書 □ノート',done:true}]; });
  await p.click('#fab'); await p.fill('#title','学校'); await p.dispatchEvent('#title','input');
  console.log('fill:', await p.inputValue('#itemNote'));
  await p.fill('#title','学校の宿題'); await p.dispatchEvent('#title','input');
  console.log('changed:', JSON.stringify(await p.inputValue('#itemNote')));
  await p.fill('#title','学校'); await p.fill('#itemNote','自分で書いた'); await p.fill('#title','学校'); await p.dispatchEvent('#title','input');
  console.log('keep own:', await p.inputValue('#itemNote'));
  console.log('errors', errs); await b.close();
})();
