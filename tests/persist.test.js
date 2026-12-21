// テスト：開いたときに保存データを消さないよう頼む（navigator.storage.persist）・無い環境でもエラーにならない
// 実行方法：npm test（すべて）／ node tests/persist.test.js（これだけ）
const URL = 'file://' + require('path').resolve(__dirname, '..', 'index.html');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs=[];
  for (const mode of ['ok','none']) {
    const p = await b.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(m=>{ window.pc=0; Object.defineProperty(navigator,'storage',{value: m==='ok'?{persist:async()=>{pc++;return true;}}:undefined}); }, mode);
    await p.goto(URL); console.log(mode, await p.evaluate(()=>pc)); await p.close();
  }
  console.log('errors', errs); await b.close();
})();
