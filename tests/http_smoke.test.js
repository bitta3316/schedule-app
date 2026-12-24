// テスト：http 経由で一通り操作してもエラーが出ない（読み込み順の不具合を見つけるため）
// 実行方法：npm test（すべて）／ node tests/http_smoke.test.js（これだけ）
const srv = require('./server');
const { chromium, devices } = require('playwright');
srv.listen(0, async () => {
  const URL = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch(); const errs=[];
  for (let round = 0; round < 3; round++) { // タイミングで変わる不具合もあるので3回
    const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1}); const p = await ctx.newPage();
    p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if (m.type()==='error') errs.push('console: '+m.text()); });
    await p.goto(URL);
    await p.click('#fab'); await p.fill('#title','数学'); await p.fill('#start','09:00'); await p.fill('#end','10:00'); await p.click('.save');
    await p.locator('[data-chk]').first().click();
    for (const t of [3, 2, 1]) await p.click(`#tabs button:nth-child(${t})`);
    await p.click('#menuBtn'); await p.keyboard.press('Escape');
    await p.click('#bulkBtn'); await p.keyboard.press('Escape');
    await p.click('#tmOpen'); await p.keyboard.press('Escape');
    await p.click('#tabs button:nth-child(3)'); await p.click('#reportBtn'); await p.keyboard.press('Escape');
    await p.reload(); await p.waitForTimeout(800);
    await ctx.close();
  }
  // ショートカット（?add=1 で追加シート、?timer=1 でタイマー、?todo=1 でやることの入力欄）
  const ctx = await b.newContext(); const p = await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL + 'index.html?add=1'); console.log('add:', await p.evaluate(()=>$("dlg").open), 'url:', new globalThis.URL(p.url()).search);
  // CSP：文字として入った <img onerror> のようなスクリプトは動かない
  await p.goto(URL); await p.evaluate(()=>{ window.__pwn=0; const d=document.createElement('div'); d.innerHTML='<img src="x" onerror="window.__pwn=1">'; document.body.append(d); });
  await p.waitForTimeout(300); console.log('inline blocked:', await p.evaluate(()=>window.__pwn===0));
  await p.goto(URL + 'index.html?timer=1'); console.log('timer:', await p.evaluate(()=>$("timer").open));
  await p.goto(URL + 'index.html?todo=1'); console.log('todo:', await p.evaluate(()=>document.activeElement.id + ' ' + document.querySelector('[data-tab="habit"]').hidden));
  // manifest のショートカットが3つ（追加・タイマー・やること）
  console.log('shortcuts:', await p.evaluate(async()=>(await (await fetch('manifest.json')).json()).shortcuts.map(s=>s.short_name).join(',')));
  console.log('errors', errs); await b.close(); srv.close();
});
