// 分刻み予定表：日付の切り替え・起動時の処理（最後に読み込む）
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

// くり返し予定を、今日から1週間分入れておく（「この週の予定」に出るように）
for (let i = 0; i < 7; i++) applyReps(shift(today, i));

// 前の版から使っている人のために、今ある日のデータを記録に入れておく
// （main.js は最後に読み込まれるので、ほかのファイルの関数はすべて使える）
for (const k of Object.keys(days)) archiveDay(k);

// ===== 日付の切り替え =====
$("prev").addEventListener("click", () => show(shift(cur, -1)));
$("next").addEventListener("click", () => show(shift(cur, 1)));
$("toToday").addEventListener("click", () => show(today));
$("day").addEventListener("change", e => { if (e.target.value) show(e.target.value); });
$("fab").addEventListener("click", () => openSheet(null));

// キーボードのショートカット（パソコン用）。文字を入力中やシートを開いているときは何もしない
const KEYS = {
  ArrowLeft: () => show(shift(cur, -1)), ArrowRight: () => show(shift(cur, 1)),
  t: () => show(today), n: () => openSheet(null), f: () => openTimer(),
  1: () => setTab("plan"), 2: () => setTab("habit"), 3: () => setTab("grow"),
};
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.target.closest("input, textarea, select") || document.querySelector("dialog[open]")) return;
  const f = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (f) { e.preventDefault(); f(); }
});

// 30秒ごとに「今」を更新。日付が変わっていたら今日に合わせる
setInterval(() => {
  const t = dateKey(new Date());
  if (t !== today) { const wasToday = cur === today; today = t; days = load(); pruneNotes(); if (wasToday) cur = today; show(cur); }
  else if (!document.hidden) refresh(); // 見えていないときは描き直さない（電池の節約）
  checkAlerts();
}, 15000);
// アプリに戻ってきたら、すぐ最新の状態に描き直す
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

// ログインボーナス：その日はじめて開いたら +5 XP
// （最初に画面を描く前に足しておく。あとから描き直すと、そのときのタップが効かなくなるため）
if (game.login !== today) {
  game.login = today;
  game.xp += 5; game.daily[today] = (game.daily[today] || 0) + 5; saveGame();
  setTimeout(() => toast("ログインボーナス +5 XP", false), 800);
}
show(today);
// 保存したデータを、容量が足りないときもブラウザが勝手に消さないように頼む（だめでも何も起きない）
navigator.storage?.persist?.().catch(() => {});
// バックアップを2週間していなければ、週に1回まで知らせる
if (Object.keys(archive).length >= 3 && (settings.lastBackup || "") < shift(today, -14) && get("schedule-bkremind", "") < shift(today, -6)) {
  put("schedule-bkremind", today);
  setTimeout(() => toast("しばらくバックアップしていません（☰ → バックアップ）", false), 2500);
}
// 昨日の達成率が足りず、おととい以前は続いていたなら、おやすみ券で連続記録を守る
{
  const y = shift(today, -1);
  if (game.tickets > 0 && !game.good.includes(y) && game.good.includes(shift(y, -1))) {
    game.tickets--; game.good.push(y); saveGame(); refresh();
    setTimeout(() => toast(`おやすみ券を使って、${dayLabel(y)}の連続記録を守りました`, false), 1200);
  }
}
if (get("schedule-report", "") !== weekStart()) {
  put("schedule-report", weekStart());
  const s = weekSum(shift(weekStart(), -7));
  if (s.total || s.xp) setTimeout(openReport, 600);
}
if (!items.length && tplFor(today) && get(AUTO_KEY, "") !== today) {
  put(AUTO_KEY, today);
  applyTpl(tplFor(today));
  toast(`${holOff() && holiday(today) ? `祝日（${holiday(today)}）` : WEEK[dow(today)] + "曜日"}なので「${tplFor(today)}」を入れました`);
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// ホーム画面のアイコンを長押ししたときのショートカット（Android など）：?add=1 → 追加、?timer=1 → タイマー
{
  const q = new URLSearchParams(location.search);
  if (q.has("add") || q.has("timer") || q.has("todo")) {
    history.replaceState(null, "", location.pathname); // 読み込み直しで、また開かないように
    if (q.has("add")) openSheet(null);
    else if (q.has("todo")) { setTab("habit"); $("todoIn").focus(); $("todoIn").scrollIntoView({ block: "center" }); } // やることの入力欄へ
    else openTimer();
  }
}
