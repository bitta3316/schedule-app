// テスト：オフライン用にサービスワーカーが保存するファイル（sw.js の FILES）に、画面が使うファイルがもれなく入っている・ファイルが実在する
// 実行方法：npm test（すべて）／ node tests/sw_files.test.js（これだけ）
// （新しいファイルを足して FILES に書き忘れると、電波がないときに開けなくなるため）
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const errs = [];
const files = JSON.parse(read('sw.js').match(/const FILES = (\[[^\]]*\])/)[1]).map(f => f.replace(/^\.\//, '')).filter(Boolean);
// index.html の src= / href=（外部のアドレスとページ内リンクは除く）と、manifest のアイコン
const used = new Set([...read('index.html').matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]));
for (const i of JSON.parse(read('manifest.json')).icons || []) used.add(i.src);
used.add('index.html');
for (const u of used) if (!files.includes(u)) errs.push(`FILES に入っていない：${u}`);
for (const f of files) if (!fs.existsSync(path.join(root, f))) errs.push(`ファイルがない：${f}`);
// js/ のファイルは全部 index.html で読み込んでいること（読み込み忘れ）
for (const f of fs.readdirSync(path.join(root, 'js'))) if (f.endsWith('.js') && !used.has('js/' + f)) errs.push(`index.html で読み込んでいない：js/${f}`);
console.log('FILES:', files.length, '件 / 画面が使うファイル:', used.size, '件');
console.log('errors', errs);
