// テスト：保存データが壊れていても・形がおかしくても、エラーなく起動して3つのタブを開ける・予定を追加して開き直しても残る
// 実行方法：npm test（すべて）／ node tests/corrupt_data.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
const KEYS = ['schedule-days','schedule-settings','schedule-game','schedule-habits','schedule-todos','schedule-archive','schedule-moods','schedule-templates','schedule-notes'];
const cases = [
  ...['{broken', '"text"', '123', 'null', '[]', '{"x":1}'].map(v => Object.fromEntries(KEYS.map(k => [k, v]))), // 全部のキーが同じ壊れ方
  {'schedule-habits':'[{"title":"a"},null,5]','schedule-todos':'[{"x":1},null,"s"]','schedule-game':'{"xp":"abc"}','schedule-settings':'{"cats":5,"goals":null,"reps":3}'},
  {'schedule-days':'{"2026-12-24":[{"title":"a","start":"x","end":5},null],"bad":[1]}','schedule-archive':'{"2026-12-20":[1],"2026-12-21":5}','schedule-moods':'{"2026-12-20":"x"}','schedule-notes':'{"2026-12-24":5}'},
];
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [i, c] of cases.entries()) {
    const p = await b.newPage(); p.on('pageerror', e => errs.push(`case${i}: ${e.message}`));
    await p.clock.install({time: new Date('2026-12-24T09:00:00')});
    await p.goto(URL);
    await p.evaluate(c => { for (const [k, v] of Object.entries(c)) localStorage.setItem(k, v); }, c);
    await p.reload(); await p.waitForTimeout(200);
    for (const t of [1, 2, 3]) await p.click(`#tabs button:nth-child(${t})`);
    await p.click('#tabs button:nth-child(1)'); await p.click('#fab'); await p.fill('#title', 'テスト'); await p.click('.save');
    const n = await p.evaluate(() => items.length);
    console.log(`case${i}:`, n >= 1 ? '追加できた' : '追加できない');
    if (n < 1) errs.push(`case${i}: 予定を追加できない`);
    // 開き直しても、追加した予定が残っている（読み込みの処理が壊れていないこと）
    await p.reload(); const kept = await p.evaluate(() => items.some(x => x.title === 'テスト'));
    if (!kept) errs.push(`case${i}: 開き直すと予定が消える`);
    await p.close();
  }
  console.log('errors', errs); await b.close();
})();
