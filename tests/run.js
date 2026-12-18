// すべてのテストを順番に実行する。各テストの最後の行が「errors []」で終われば合格
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const files = fs.readdirSync(__dirname).filter(f => f.endsWith(".test.js")).sort();
let failed = 0;
for (const f of files) {
  let out = "", ok = false;
  try {
    out = execFileSync(process.execPath, [path.join(__dirname, f)], { encoding: "utf8", timeout: 180000, stdio: ["ignore", "pipe", "pipe"] });
    ok = /errors \[\]\s*$/.test(out);
  } catch (e) { out = (e.stdout || "") + (e.stderr || ""); }
  console.log(`${ok ? "合格" : "失敗"}  ${f}`);
  if (!ok) { failed++; console.log(out.split("\n").slice(-15).join("\n")); }
}
console.log(`\n${files.length - failed}/${files.length} 合格`);
process.exit(failed ? 1 : 0);
