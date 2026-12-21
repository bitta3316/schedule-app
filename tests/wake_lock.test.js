// テスト：タイマー中は画面を消さない（Wake Lock を取る）・止めたら返す・画面を戻したら取り直す
// 実行方法：npm test（すべて）／ node tests/wake_lock.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ window.wl={req:0,rel:0,cur:null};
    Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{ wl.req++; const t=new EventTarget();
      t.release=async()=>{ wl.rel++; wl.cur=null; t.dispatchEvent(new Event('release')); }; wl.cur=t; return t; }}}); });
  await p.goto(URL);
  const st=()=>p.evaluate(()=>`req${wl.req} rel${wl.rel} held${!!wl.cur}`);
  await p.evaluate(()=>openTimer()); console.log('open:', await st());
  await p.click('#tmGo'); await p.waitForTimeout(100); console.log('start:', await st());
  await p.waitForTimeout(1200); console.log('ticks:', await st());
  await p.evaluate(()=>wl.cur.release()); await p.evaluate(()=>tmTick()); await p.waitForTimeout(50); console.log('reacquire:', await st());
  await p.click('#tmGo'); await p.waitForTimeout(100); console.log('pause:', await st());
  console.log('errors', errs); await b.close();
})();
