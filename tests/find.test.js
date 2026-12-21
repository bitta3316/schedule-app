// テスト：☰ の「予定を探す」で名前・メモから探せる・タップでその日を開いて予定を光らせる
// 実行方法：npm test（すべて）／ node tests/find.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:844}});
  await p.clock.install({time:new Date('2026-12-21T08:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ days[shift(today,-2)]=[{id:11,title:'英語',start:540,end:600,color:'#2f6fec',note:'単語テスト',done:true}];
    days[today]=[{id:12,title:'数学',start:600,end:660,color:'#2f6fec',note:'',done:false}]; show(today); });
  await p.click('#menuBtn'); await p.fill('#find','テスト');
  const res=()=>p.$$eval('#findList li',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | '));
  console.log('memo:', await res());
  await p.fill('#find','ない言葉'); console.log('none:', await res());
  await p.fill('#find','英'); await p.click('#findList [data-fk]');
  console.log('open:', await p.evaluate(()=>cur===shift(today,-2)), await p.$eval('#menu',d=>d.open), await p.$eval('[data-li="11"]',l=>l.classList.contains('flash')));
  await p.screenshot({path:'/tmp/claude-0/s/667414991230/scratchpad/find.png'});
  console.log('errors', errs); await b.close();
})();
