// テスト：リストの予定をなぞる（右＝完了、左＝次の日へ、日は切り替わらない）
// 実行方法：npm test（すべて）／ node tests/swipe_item.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T09:30:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','11:00','12:00');
  // 指でなぞる動きを作る（touchstart → touchmove → touchend）
  const swipe=(title,dx)=>p.evaluate(([title,dx])=>{
    const li=[...document.querySelectorAll('#list li[data-li]')].find(l=>l.textContent.includes(title)), r=li.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    const t=(X)=>new Touch({identifier:1,target:li,clientX:X,clientY:y});
    li.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(x)],changedTouches:[t(x)]}));
    li.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[t(x+dx)],changedTouches:[t(x+dx)]}));
    li.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(x+dx)]}));
  },[title,dx]);
  await swipe('数学', 120); console.log('right:', await p.evaluate(()=>items.find(x=>x.title==='数学').done), 'cur:', await p.evaluate(()=>cur));
  await swipe('英語', -120); console.log('left:', await p.textContent('#toastText'), '| today:', await p.evaluate(()=>items.map(x=>x.title).join()), '| cur:', await p.evaluate(()=>cur));
  console.log('errors', errs); await b.close();
})();
