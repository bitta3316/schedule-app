// テスト：祝日はお休み（オン）→ 平日のくり返し予定を入れない・平日の習慣は休み（連続が切れない）・祝日の月曜は日曜のテンプレート／オフなら今までどおり
// 実行方法：npm test（すべて）／ node tests/holiday_off.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs=[];
  for (const on of [true, false]) {
    const p = await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>errs.push(e.message));
    await p.clock.install({time:new Date('2027-01-08T20:00:00')}); // 金曜。1/11(月)は成人の日
    await p.goto(URL);
    const r = await p.evaluate(on=>{ settings.holOff = on; settings.reps=[1,2].map(d=>({title:'学校',start:510,end:930,dow:d,color:PALETTE[0]})).concat([{title:'ピアノ',start:1080,end:1140,dow:1,color:PALETTE[4]}]);
      for (const k of ['2027-01-11','2027-01-12']) applyReps(k);
      // 平日の習慣：1/4〜1/8 にやった。1/11（祝日）はやらず、1/12 にやったとき連続は？
      habits.push({id:1,title:'朝練',dw:[1,2,3,4,5],log:['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-12']});
      const t = today; today='2027-01-12'; const st = hStreak(habits[0]); today = t;
      return `1/11: ${(days['2027-01-11']||[]).map(x=>x.title).join(',')||'なし'} | 1/12: ${(days['2027-01-12']||[]).map(x=>x.title).join(',')} | 連続 ${st}日`; }, on);
    console.log(on ? 'オン:' : 'オフ:', r);
    // この予定だけ「祝日にも入れる」：ピアノ（月）に hol を付けると、祝日の月曜にも入る
    console.log('  祝日にも:', await p.evaluate(()=>{ settings.reps.find(r=>r.title==='ピアノ').hol=true; delete days['2027-01-18']; delete repDone['2027-01-18'];
      days['2027-01-11']=[]; delete repDone['2027-01-11']; applyReps('2027-01-11'); return (days['2027-01-11']||[]).map(x=>x.title).join(',')||'なし'; }));
    // 曜日のテンプレート：月曜＝平日用、日曜＝休日用。祝日の月曜（1/11）にどちらを使うか
    console.log('  テンプレート:', await p.evaluate(()=>{ templates={平日:[{title:'学校',start:510,end:930,color:PALETTE[0]}],休日:[{title:'のんびり',start:600,end:660,color:PALETTE[4]}]};
      tplDays={1:'平日',0:'休日'}; return `1/11→${tplFor('2027-01-11')} 1/12→${tplFor('2027-01-12')}`; }));
    // 入力シートから切りかえる：1/12 の「学校」を開いて「祝日にも入れる」
    await p.evaluate(()=>{ show('2027-01-12'); });
    const li = await p.$('[data-edit]'); if (li) { await li.click();
      const t = await p.$('[data-rep="hol"]'); if (t) { await t.click(); console.log('  シート:', await p.evaluate(()=>settings.reps.filter(r=>r.title==='学校').map(r=>!!r.hol).join(','))); } else console.log('  シート: （ボタンなし）'); await p.keyboard.press('Escape'); }
    await p.click('#menuBtn'); console.log('  設定:', await p.textContent('#setHol'));
    await p.close();
  }
  console.log('errors', errs); await b.close();
})();
