// テスト：夜9時以降に1回、明日の最初の予定と準備（まだの□項目・重複なし）を知らせる・予定がなくテンプレートがあればその名前
// 実行方法：npm test（すべて）／ node tests/eve_alert.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs=[];
  const page = async (seed) => {
    const p = await b.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.clock.install({time:new Date('2026-12-24T20:50:00')}); await p.goto(URL); await p.clock.runFor(1000);
    await p.evaluate(seed); await p.evaluate(()=>{ window.cnt=0; const t=toast; window.toast=(m,...a)=>{ if(/明日/.test(m)) cnt++; t(m,...a); }; });
    return p;
  };
  const p = await page(()=>{ settings.alerts=true; settings.sound=false; const c=PALETTE[0];
    days[shift(today,1)]=[{id:2,title:'部活',start:960,end:1080,color:c,note:'□体操服 □水筒'},{id:1,title:'学校',start:510,end:930,color:c,note:'□教科書 ☑筆箱 □水筒'}]; });
  await p.clock.runFor(5*60000); console.log('20:55:', await p.evaluate(()=>cnt));
  await p.clock.runFor(10*60000); console.log('21:05:', await p.evaluate(()=>cnt), JSON.stringify(await p.textContent('#toastText')));
  await p.clock.runFor(60*60000); console.log('once:', await p.evaluate(()=>cnt));
  const q = await page(()=>{ settings.alerts=true; settings.sound=false; templates={平日:[{title:'学校',start:510,end:930,color:PALETTE[0]}]}; tplDays={[dow(shift(today,1))]:'平日'}; });
  await q.clock.runFor(16*60000); console.log('template:', JSON.stringify(await q.textContent('#toastText')));
  console.log('errors', errs); await b.close();
})();
