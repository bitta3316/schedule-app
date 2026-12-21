// テスト：「今の予定」にもチェック項目が出て押せる・次の予定の準備（残りがあるときだけ）が出る
// 実行方法：npm test（すべて）／ node tests/subcheck_now.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time: new Date('2026-12-21T09:30:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ items=[{id:1,title:'学校',start:540,end:600,color:'#2f6fec',note:'□教科書 □ノート',done:false},
    {id:2,title:'部活',start:660,end:720,color:'#2f6fec',note:'□体操服',done:false}]; render(); });
  const now=()=>p.$$eval('#nowBox [data-sub]',a=>a.map(x=>x.textContent).join(' '));
  console.log('now:', await now(), '|', await p.textContent('#nowBox'));
  await p.click('#nowBox [data-sub] >> nth=0');
  console.log('tap:', await now(), '| list:', await p.$$eval('#list [data-sub]',a=>a.map(x=>x.textContent).join(' ')));
  await p.click('#nowBox [data-sub] >> nth=2');
  console.log('next done:', await now(), (await p.textContent('#nowBox')).includes('次の予定の準備'));
  console.log('errors', errs); await b.close();
})();
