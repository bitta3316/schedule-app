// すべてのテストを実行する。各テストの最後の行が「errors []」で終われば合格
// 速くするため、いくつかを同時に動かす（数は CPU の数まで・最大4。TEST_JOBS=1 で1つずつ）
const { execFile } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const files = fs.readdirSync(__dirname).filter(f => f.endsWith(".test.js")).sort();
const JOBS = Number(process.env.TEST_JOBS) || Math.min(4, os.cpus().length);

function runOnce(f) {
  return new Promise(resolve => {
    execFile(process.execPath, [path.join(__dirname, f)], { encoding: "utf8", timeout: 180000, maxBuffer: 16 << 20 }, (e, stdout, stderr) => {
      if (e) resolve({ ok: false, out: (stdout || "") + (stderr || ""), err: stderr || "", std: stdout || "" });
      else resolve({ ok: /errors \[\]\s*$/.test(stdout), out: stdout });
    });
  });
}
// まれにタイミングで失敗するテストがあるため、失敗したら1回だけやり直す（やり直したことは表示する）
async function runTest(f) {
  let r = await runOnce(f), first = null;
  if (!r.ok) { first = r.out; r = await runOnce(f); }
  return { f, r, first };
}

(async () => {
  const started = Date.now(), results = new Array(files.length);
  let next = 0;
  // JOBS 個の「作業係」が、まだのテストを順番に取っていく
  await Promise.all(Array.from({ length: JOBS }, async () => {
    while (next < files.length) { const i = next++; results[i] = await runTest(files[i]); }
  }));
  let failed = 0, flaky = 0;
  for (const { f, r, first } of results) { // 表示はファイル名の順
    console.log(`${r.ok ? (first ? "合格（再実行で）" : "合格") : "失敗"}  ${f}`);
    if (r.ok && first) { flaky++; console.log("  1回目の出力（要点）：\n  " + first.split("\n").filter(l => /^\S/.test(l) && !/^[\]}]/.test(l) && !/^Node\.js/.test(l)).slice(-8).join("\n  ")); }
    // 失敗したときは、テストの出力と、エラーの最初の部分（どの操作で止まったか）を出す
    if (!r.ok) { failed++; console.log(r.err ? (r.std.trim() + "\n  --- エラー ---\n" + r.err.split("\n").slice(0, 14).join("\n")) : r.out.split("\n").slice(-15).join("\n")); }
  }
  if (flaky) console.log(`※ ${flaky}件は1回目に失敗し、再実行で合格しました（タイミングが不安定なテスト）`);
  console.log(`\n${files.length - failed}/${files.length} 合格（同時に ${JOBS} 個・${Math.round((Date.now() - started) / 1000)}秒）`);
  process.exit(failed ? 1 : 0);
})();
