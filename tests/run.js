// すべてのテストを順番に実行する。各テストの最後の行が「errors []」で終われば合格
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const files = fs.readdirSync(__dirname).filter(f => f.endsWith(".test.js")).sort();
let failed = 0;
function runOnce(f) {
  try {
    const out = execFileSync(process.execPath, [path.join(__dirname, f)], { encoding: "utf8", timeout: 180000, stdio: ["ignore", "pipe", "pipe"] });
    return { ok: /errors \[\]\s*$/.test(out), out };
  } catch (e) { return { ok: false, out: (e.stdout || "") + (e.stderr || "") }; }
}
let flaky = 0;
for (const f of files) {
  let r = runOnce(f), retried = false;
  // まれにタイミングで失敗するテストがあるため、失敗したら1回だけやり直す（やり直したことは表示する）
  if (!r.ok) { retried = true; var first = r.out; r = runOnce(f); }
  console.log(`${r.ok ? (retried ? "合格（再実行で）" : "合格") : "失敗"}  ${f}`);
  if (r.ok && retried) { flaky++; console.log("  1回目の出力（要点）：\n  " + first.split("\n").filter(l => /^\S/.test(l) && !/^[\]}]/.test(l) && !/^Node\.js/.test(l)).slice(-8).join("\n  ")); }
  if (!r.ok) { failed++; console.log(r.out.split("\n").slice(-15).join("\n")); }
}
if (flaky) console.log(`※ ${flaky}件は1回目に失敗し、再実行で合格しました（タイミングが不安定なテスト）`);
console.log(`\n${files.length - failed}/${files.length} 合格`);
process.exit(failed ? 1 : 0);
