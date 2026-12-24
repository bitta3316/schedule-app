// テスト：円グラフの予定をドラッグして時刻を動かす（5分単位・重なると止まる・取り消し・タップは今までどおり）
// 実行方法：npm test（すべて）／ node tests/chart_drag.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-20T06:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
  await add('数学','09:00','10:00'); await add('英語','12:00','13:00');
  // 時計を止める（お知らせは数秒で消えるので、処理が遅いときに「元に戻す」を押す前に消えないように）。必要な分だけ runFor で進める
  await p.clock.pauseAt(new Date('2026-12-20T06:01:00'));
  await p.evaluate(()=>$('chart').scrollIntoView({block:'center'})); // 下のタブに重ならないよう、真ん中に出す
  // 分 → 画面の座標（輪の真ん中あたり）
  const at=async m=>{ const r=await p.locator('#chart').boundingBox(), a=m/1440*2*Math.PI-Math.PI/2, rad=r.width*(84/228); return [r.x+r.width/2+rad*Math.cos(a), r.y+r.height/2+rad*Math.sin(a)]; };
  const st=()=>p.evaluate(()=>items.map(x=>x.title+toHHMM(x.start)+'-'+toHHMM(x.end)).join(' '));
  const dragTo=async(from,to)=>{ const [x0,y0]=await at(from); await p.mouse.move(x0,y0); await p.mouse.down(); for (let i=1;i<=8;i++){ const [x,y]=await at(from+(to-from)*i/8); await p.mouse.move(x,y);} await p.mouse.up(); await p.clock.runFor(150); }; // ドラッグ直後のタップよけ（100ms）が終わるまで進める
  await dragTo(570, 660); console.log('drag +90:', await st(), '|', await p.textContent('#toastText'));
  await dragTo(690, 760); console.log('blocked by 英語:', await st());
  await p.click('#toastBtn'); console.log('undo:', await st());
  const [x,y]=await at(570); await p.mouse.click(x,y); await p.clock.runFor(300);
  console.log('tap flash:', await p.evaluate(()=>!!document.querySelector('#list li.flash')), '| sheet open:', await p.evaluate(()=>$("dlg").open));
  console.log('errors', errs); await b.close();
})();
