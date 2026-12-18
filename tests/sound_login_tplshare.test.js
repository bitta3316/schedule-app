// テスト：完了の音・ログインボーナス・テンプレートを文字で送る・時間内に完了の数
// 実行方法：npm test（すべて）／ node tests/sound_login_tplshare.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1, permissions:['clipboard-read','clipboard-write']});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-18T20:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); await p.evaluate(()=>{ delete navigator.share; });
  await p.waitForTimeout(1200);
  console.log('login:', await p.evaluate(()=>[game.xp, game.login].join(' ')));
  await p.reload(); await p.waitForTimeout(1200); console.log('login again (same day):', await p.evaluate(()=>game.xp));
  // 音：完了で ding が呼ばれる
  await p.evaluate(()=>{ window.__ding=0; const o=ding; ding=()=>{ window.__ding++; o(); }; });
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','19:30','20:30');
  await p.click('[data-chk]'); await p.click('[data-chk]:not(:checked)');
  console.log('ding calls:', await p.evaluate(()=>window.__ding));
  await p.clock.setSystemTime(new Date('2026-12-18T21:00:00')); await p.evaluate(()=>refresh());
  console.log('summary:', (await p.textContent('.sum')).replace(/\s+/g,' ').match(/時間内に完了：\d+\/\d+/)[0]);
  // テンプレートを文字で送る → まとめて入力に貼る
  await p.click('#menuBtn'); await p.fill('#tplName','私の日'); await p.click('#tplSave'); await p.click('[data-tsend="私の日"]');
  const text = await p.evaluate(()=>navigator.clipboard.readText()); console.log('sent:', JSON.stringify(text));
  await p.click('#menuClose'); await p.click('#next'); await p.click('#bulkBtn'); await p.fill('#bulkText', text); await p.click('#bulkAdd');
  console.log('pasted:', await p.$$eval('#list .tm', a=>a.map(x=>x.textContent).join(',')));
  console.log('errors', errs); await b.close();
})();
