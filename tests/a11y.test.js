// テスト：見やすさ・使いやすさの自動チェック（axe-core、WCAG 2 A/AA）。3つのタブ・入力シート・メニュー（検索結果つき）、ライト・ダーク・アプリでダーク
// 実行方法：npm test（すべて）／ node tests/a11y.test.js（これだけ）
// 指摘があれば errors に入るので、テストは失敗になる
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const scheme of ['light', 'dark', 'force-dark']) { // force-dark：端末はライト、アプリの設定でダーク
    // bypassCSP：チェック用のスクリプトを入れるため（アプリの CSP はふだんはこれを止める）
    const ctx = await b.newContext({...devices['Galaxy S9+'], deviceScaleFactor:1, colorScheme:scheme === 'dark' ? 'dark' : 'light', bypassCSP:true});
    const p = await ctx.newPage(); await p.clock.install({time: new Date('2026-12-21T12:10:00')});
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL);
    const add=async(t,s,e)=>{await p.click('#fab');await p.fill('#title',t);await p.fill('#start',s);await p.fill('#end',e);await p.click('.save');};
    await add('数学','09:00','10:00'); await add('昼ごはん','12:00','12:45');
    await p.evaluate(f=>{ settings.cd=[{name:'模試',date:'2026-12-31',hours:20,from:today}];
      if (f) { settings.mode='dark'; applyTheme(); }
      items[0].note='p.30 □教科書 ☑ノート'; // チェック項目
      todos.push({id:901,title:'レポート',due:shift(today,1)},{id:902,title:'年賀状',due:shift(today,9)});
      habits.push({id:903,title:'読書',log:[shift(today,-1)]}); save(); refresh(); drawTodo(); drawHabits(); }, scheme === 'force-dark');
    await p.locator('[data-chk]').first().click();
    await p.addScriptTag({path: require.resolve('axe-core')});
    const run = async (label, sel) => {
      const v = await p.evaluate(async s => (await axe.run(s ? document.querySelector(s) : document, { runOnly: ['wcag2a', 'wcag2aa'] }))
        .violations.map(v => v.id + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')), sel);
      console.log(scheme, label, v.length ? v : 'OK');
      errs.push(...v.map(x => `${scheme} ${label} ${x}`));
    };
    for (const t of [1, 2, 3]) { await p.click(`#tabs button:nth-child(${t})`); await run('tab' + t); }
    await p.click('#tabs button:nth-child(1)'); await p.click('#fab'); await p.click('#start'); await run('sheet', '#dlg'); await p.keyboard.press('Escape');
    await p.click('#menuBtn'); await p.fill('#find','数'); await run('menu', '#menu');
    await ctx.close();
  }
  console.log('errors', errs); await b.close();
})();
