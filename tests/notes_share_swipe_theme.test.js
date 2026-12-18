// テスト：notes_share_swipe_theme
// 実行方法：npm test（すべて）／ node tests/notes_share_swipe_theme.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1, permissions:['clipboard-read','clipboard-write']});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-18T09:30:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(()=>{ delete navigator.share; });
  await p.click('#fab'); await p.fill('#title','数学'); await p.fill('#itemNote','教科書 p.30〜'); await p.fill('#start','09:00'); await p.fill('#end','10:00'); await p.click('.save');
  console.log('note in list:', await p.textContent('.item .nt'));
  await p.click('.ti'); console.log('note in sheet:', await p.inputValue('#itemNote')); await p.click('#cancel');
  await p.click('[data-chk]');
  await p.click('#shareBtn'); console.log('share text:', JSON.stringify(await p.evaluate(()=>navigator.clipboard.readText())));
  // スワイプ（左へ → 次の日）
  const sw = async (x1,x2)=>{ await p.dispatchEvent('main section:nth-of-type(4)', 'touchstart', {touches:[{identifier:1,clientX:x1,clientY:500}], changedTouches:[{identifier:1,clientX:x1,clientY:500}]}).catch(e=>console.log(e.message)); };
  await p.evaluate(()=>{
    const m=document.querySelector('main'); const t=(type,x)=>{const ev=new Event(type,{bubbles:true}); ev.touches=[{clientX:x,clientY:500}]; ev.changedTouches=[{clientX:x,clientY:500}]; return ev;};
    const target=document.querySelector('#week'); target.dispatchEvent(t('touchstart',300)); target.dispatchEvent(t('touchend',150));
  });
  console.log('after swipe:', await p.inputValue('#day'));
  // テーマ：Lv1 は青だけ使える
  await p.click('#menuBtn'); console.log('themes:', (await p.$$eval('#themes button', a=>a.map(x=>x.textContent+(x.disabled?'(×)':'')))).join(','));
  await p.evaluate(()=>{ game.xp = 900; saveGame(); }); await p.click('#menuClose'); await p.click('#menuBtn');
  await p.click('[data-theme="#e8590c"]'); console.log('pri:', await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri')));
  await p.reload(); console.log('pri after reload:', await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pri')), 'errors', errs);
  
  await b.close();
})();
