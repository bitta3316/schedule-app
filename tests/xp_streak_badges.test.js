// テスト：xp_streak_badges
// 実行方法：npm test（すべて）／ node tests/xp_streak_badges.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({...devices['iPhone 13'], deviceScaleFactor:1});
  await ctx.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='main[data-tab] section:not([hidden]){display:block!important}';document.head.append(s)})); const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-16T12:00:00')});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  // 保存はフォームの送信で行う（このテストは全部の欄を表示した縦長の画面なので、フォントによっては保存ボタンの位置がずれて押せないことがあるため）
  const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.$eval('#form',f=>f.requestSubmit());};
  const g=async()=>[await p.textContent('#lv'),await p.textContent('#lvName'),await p.textContent('#streak'),await p.textContent('#xpText'),await p.textContent('#badgeBtn')].join(' / ');
  for (const day of ['16','17','18']) {
    await p.clock.setSystemTime(new Date(`2026-12-${day}T12:00:00`)); await p.reload();
    await add('朝勉','05:30','06:30'); await add('昼','11:30','12:05'); await add('午後','13:00','14:00');
    // locator は押す直前に探し直すので、描き直しで要素が入れかわっても押せる
    const n = await p.locator('[data-chk]').count();
    for (let i = 0; i < n; i++) { await p.locator('[data-chk]:not(:checked)').first().click(); await p.waitForTimeout(450); }
    console.log(day, '|', await g());
  }
  // チェックを外すと XP が戻る
  await p.locator('[data-chk]:checked').first().click(); console.log('uncheck |', await g());
  await p.click('#badgeBtn'); console.log('badges:', (await p.$$eval('.badge:not(.off) b', a=>a.map(x=>x.textContent))).join(','));
  // バッジの画面を閉じられること（キーボードの Escape。結果を確かめてから errors を出す）
  await p.keyboard.press('Escape'); if (await p.$eval('#badgeDlg', d => d.open)) errs.push('バッジの画面が閉じない');
  console.log('errors', errs);
  await b.close();
})();
