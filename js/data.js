// 分刻み予定表：設定・変換・データの読み書き・ゲームの状態・今日のミッション
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

// ===== 設定 =====
// 保存形式：{ "2026-12-18": [予定, 予定], ... }
// 予定1件 = { id, title, start, end, color, done }　start/end は 0:00 からの経過分
const KEY = "schedule-days";
const OLD_KEY = "schedule-items"; // 最初の版の保存場所
const TPL_KEY = "schedule-templates"; // テンプレート：{ "平日": [{title,start,end,color}, ...] }
const KEEP_DAYS = 7;              // 今日を含めて残す日数
const PALETTE = ["#2f6fec", "#e5484d", "#f08c00", "#2b9a66", "#8e4ec6", "#0b9ab5", "#d6409f", "#6b7280", "#34418e", "#a0612b"]; // 9番目以降はあとから追加（前の番号は変えない）
const LENGTHS = [15, 30, 45, 60, 90, 120]; // 長さボタン（分）
const WEEK = "日月火水木金土";

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");

// ===== 変換 =====
function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function shift(key, n) { const [y, m, d] = key.split("-").map(Number); return dateKey(new Date(y, m - 1, d + n)); }
function toMin(v) { const [h, m] = v.split(":").map(Number); return h * 60 + m; }
function toHHMM(min) { return Math.floor(min / 60) + ":" + pad(min % 60); }          // 555 → "9:15"
function toInput(min) { return pad(Math.floor(min / 60) % 24) + ":" + pad(min % 60); } // 555 → "09:15"（入力欄用）
function dur(min) { const h = Math.floor(min / 60), m = min % 60; return (h ? h + "時間" : "") + (m || !h ? m + "分" : ""); }
function nowMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

// ===== データ =====
let today = dateKey(new Date());
let days = load();
let cur = today;   // 表示中の日付
let items = [];    // 表示中の日の予定
let editId = null; // 編集中の予定の id（追加のときは null）
let color = PALETTE[0];
let undo = null;   // 取り消し用：{ key: 日付, items: 変更前の予定 }
// 小さな保存ヘルパー（get と put は下で定義。関数宣言は先に使える）
// 保存したデータを読む。壊れていたり、思っていた種類（配列・オブジェクト・文字・数）と違ったりしたら、初めの値 d を使う
// ※ function で書く（const だと、この行より前で呼ばれる load() から使えず、予定が読み込めなくなる）
function kind(v) { return Array.isArray(v) ? "array" : v === null ? "null" : typeof v; }
function get(k, d) {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v == null || (d !== undefined && kind(v) !== kind(d)) ? d : v;
  } catch { return d; }
}
function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
// くり返し予定：settings.reps = [{ title, start, end, color, dow }]。入れた日は REP_KEY に記録（消した予定が戻ってこないように）
const REP_KEY = "schedule-rep-done";
let repDone = get(REP_KEY, {});
function applyReps(k) {
  if (k < today || repDone[k] || !(settings.reps || []).length) return;
  const a = days[k] || [];
  const off = holOff() && holiday(k) && dow(k) >= 1 && dow(k) <= 5; // 祝日の平日は、くり返し予定を入れない（設定でオンのとき）
  for (const r of settings.reps) if ((!off || r.hol) && r.dow === dow(k) && !a.some(x => r.start < x.end && x.start < r.end))
    a.push({ id: newId(), title: r.title, start: r.start, end: r.end, color: r.color, note: "", done: false });
  if (a.length) days[k] = a;
  repDone[k] = 1;
  for (const d of Object.keys(repDone)) if (d < today) delete repDone[d];
  put(REP_KEY, repDone);
}
const NOTE_KEY = "schedule-notes", TODO_KEY = "schedule-todos", TDAY_KEY = "schedule-tpl-days", AUTO_KEY = "schedule-auto";
let notes = get(NOTE_KEY, {});     // { "2026-12-18": "メモ" }
let todos = get(TODO_KEY, []);     // [{ id, title }]
// 形のおかしいデータは使わない（手で書きかえた・古い版のデータなどで止まらないように）
for (const k of Object.keys(notes)) if (typeof notes[k] !== "string") delete notes[k];
todos = todos.filter(t => t && typeof t === "object" && typeof t.title === "string");
let tplDays = get(TDAY_KEY, {});   // { "1": "平日", ... }（曜日番号 0=日 → テンプレート名）
function pruneNotes() {
  const limit = shift(today, -(KEEP_DAYS - 1));
  for (const k of Object.keys(notes)) if (k < limit) delete notes[k];
  put(NOTE_KEY, notes);
}
pruneNotes();
// ===== ゲームの状態 =====
const GAME_KEY = "schedule-game";
let game = Object.assign({ xp: 0, good: [], perfect: [], badges: {}, daily: {}, todoDone: 0, timers: 0, early: false,
  stats: {}, mset: {}, missions: {}, mCount: 0, goalDone: {}, goalCount: 0, tickets: 0, ticketDay: "" }, get(GAME_KEY, {}));
// stats：日ごとの回数 { "2026-12-18": { timers, todos } }
// mset：日ごとのミッション { 日付: [id, id, id] }　missions：クリア済み { 日付: [id] }
const HABIT_KEY = "schedule-habits";
let habits = get(HABIT_KEY, []); // [{ id, title, log: ["2026-12-18", ...] }]
habits = habits.filter(h => h && typeof h === "object" && typeof h.title === "string");
for (const h of habits) { if (!Array.isArray(h.log)) h.log = []; if (h.dw && !Array.isArray(h.dw)) delete h.dw; }
function saveHabits() { for (const h of habits) h.log = h.log.slice(-400); put(HABIT_KEY, habits); }
// 習慣をやる日か（h.dw：やる曜日の配列 0=日〜6=土。ないときは毎日）
function hOn(h, k) {
  if (!h.dw) return true;
  const [y, m, d] = k.split("-").map(Number);
  // 平日だけの習慣（土日を含まない）は、祝日を休みにする（設定でオンのとき）
  if (holOff() && !h.dw.includes(0) && !h.dw.includes(6) && holiday(k)) return false;
  return h.dw.includes(new Date(y, m - 1, d).getDay());
}
// 祝日をお休みとして扱うか（はじめはオン）
function holOff() { return settings.holOff !== false; }
// 連続日数：やらない曜日は飛ばして数える（今日がまだなら昨日から数える）
function hStreak(h) {
  const L = new Set(h.log); // 何度も探すので、配列より速い Set にする
  let k = L.has(today) ? today : shift(today, -1), n = 0;
  for (let i = 0; i < 400; i++, k = shift(k, -1)) {
    if (L.has(k)) n++;
    else if (hOn(h, k)) break;
  }
  return n;
}
// 今日やることになっている習慣（やらない曜日でも、やった分は数に入れる）
const habitsToday = () => habits.filter(h => hOn(h, today) || h.log.includes(today));
function stat() { return game.stats[today] = game.stats[today] || {}; }
function saveGame() {
  game.good = game.good.slice(-400);
  game.perfect = game.perfect.slice(-400);
  const limit = shift(today, -(KEEP_DAYS - 1));
  for (const o of [game.daily, game.stats, game.mset, game.missions, game.goalDone]) for (const k of Object.keys(o)) if (k < limit) delete o[k];
  put(GAME_KEY, game);
  archiveDay(today);
}
// レベル：必要な XP が 50, 200, 450, 800 … と増えていく（50 × (レベル-1)²）
function lvl(xp) { return Math.floor(Math.sqrt(xp / 50)) + 1; }
function lvXp(l) { return 50 * (l - 1) ** 2; }
function lvTitle(l) { return l >= 16 ? "時間マスター" : l >= 12 ? "時間の達人" : l >= 8 ? "時間の職人" : l >= 5 ? "段取り上手" : l >= 3 ? "駆け出し" : "見習い"; }
// 連続記録：達成率80%以上の日が何日続いているか（今日がまだなら昨日から数える）
function streak() {
  let k = game.good.includes(today) ? today : shift(today, -1), n = 0;
  while (game.good.includes(k)) { n++; k = shift(k, -1); }
  return n;
}
const BADGES = [
  ["first", "はじめの一歩", "予定を1つ完了する", g => g.xp > 0],
  ["perfect", "パーフェクト", "1日の予定を全部完了する", g => g.perfect.length > 0],
  ["s3", "3日連続", "達成率80%以上を3日続ける", () => streak() >= 3],
  ["s7", "1週間連続", "達成率80%以上を7日続ける", () => streak() >= 7],
  ["lv5", "段取り上手", "レベル5になる", g => lvl(g.xp) >= 5],
  ["lv10", "時間の職人", "レベル10になる", g => lvl(g.xp) >= 10],
  ["early", "早起き", "6時より前に始まる予定を完了する", g => g.early],
  ["focus", "集中の人", "集中タイマーを最後までやり切る", g => g.timers > 0],
  ["todo10", "片付け名人", "やることを10件完了する", g => g.todoDone >= 10],
  ["habit7", "習慣の鬼", "同じ習慣を7日続ける", () => habits.some(h => hStreak(h) >= 7)],
  ["goal1", "目標達成", "カテゴリの週の目標を達成する", g => g.goalCount > 0],
  ["mood7", "ふりかえり上手", "満足度を7日記録する", () => Object.keys(moods).length >= 7],
  ["combo5", "コンボの達人", "時間内の完了を5つ続けてコンボ×5", g => (g.maxCombo || 0) >= 5],
  ["m10", "ミッション達成10回", "今日のミッションを合計10回クリアする", g => g.mCount >= 10],
];

// ===== 今日のミッション =====
// [id, 内容, XP, 今日の状況 c から [今の数, 目標] を返す関数]
const MISSIONS = [
  ["ontime3", "時間内に予定を3つ完了", 30, c => [c.ontime, 3]],
  ["morning2", "12時までに予定を2つ完了", 25, c => [c.morning, 2]],
  ["timer1", "集中タイマーを1回やり切る", 20, c => [c.timers, 1]],
  ["todo1", "やることを1つ片付ける", 15, c => [c.todos, 1]],
  ["rate80", "達成率80%以上（%）", 30, c => [Math.round(c.rate * 100), 80]],
  ["habit", "習慣を全部チェック", 25, c => [c.habitDone, Math.max(c.habitAll, 1)]],
  ["plan5", "予定を5つ以上立てる", 15, c => [c.planned, 5]],
  ["memo", "この日のメモを書く", 10, c => [c.memo, 1]],
];
// 日付の文字列から毎回同じ乱数を作る（同じ日なら同じミッションになる）
function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function todaysMissions() {
  if (!game.mset[today]) {
    const r = seeded(today);
    const pool = MISSIONS.filter(m => m[0] !== "habit" || habitsToday().length); // 今日やる習慣がないなら習慣ミッションは出さない
    game.mset[today] = pool.map(m => [r(), m[0]]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]);
    saveGame();
  }
  return game.mset[today].map(id => MISSIONS.find(m => m[0] === id)).filter(Boolean);
}
function mctx() {
  const a = days[today] || [], done = a.filter(x => x.done), st = game.stats[today] || {};
  return {
    ontime: done.filter(x => x.ontime).length,
    morning: done.filter(x => x.doneAt != null && x.doneAt < 720).length,
    timers: st.timers || 0, todos: st.todos || 0,
    rate: a.length ? done.length / a.length : 0, planned: a.length,
    memo: (notes[today] || "").trim() ? 1 : 0,
    habitAll: habitsToday().length, habitDone: habits.filter(h => h.log.includes(today)).length,
  };
}
function checkMissions() {
  const c = mctx(), got = game.missions[today] = game.missions[today] || [];
  for (const [id, label, xp, f] of todaysMissions()) {
    const [v, goal] = f(c);
    if (v >= goal && !got.includes(id)) {
      got.push(id); game.mCount++;
      toast(`ミッションクリア：${label.replace("（%）", "")} +${xp} XP`, false);
      gain(xp);
    }
  }
  checkWch();
  // 3つ全部クリアした日は、おやすみ券を1枚（2枚まで）
  if (got.length >= 3 && game.ticketDay !== today) {
    game.ticketDay = today;
    if (game.tickets < 2) { game.tickets++; setTimeout(() => toast("おやすみ券をもらいました（休んだ日の連続記録を守ります）", false), 1500); }
    saveGame();
  }
}
function drawMissions() {
  const c = mctx(), got = game.missions[today] || [];
  $("missions").innerHTML = todaysMissions().map(([id, label, xp, f]) => {
    const [v, goal] = f(c), ok = got.includes(id);
    return `<li class="${ok ? "ok" : ""}"><span class="mk">${ok ? "✓" : "○"}</span><span class="n">${label.replace("（%）", "")}</span>
      <span class="r">${Math.min(v, goal)}/${goal}${id === "rate80" ? "%" : ""}</span><span class="xp">+${xp}</span></li>`;
  }).join("") + wchHtml();
}

// ===== 週のチャレンジ：週ごとに1つ。先週の記録をもとに、少しだけ上の目標にする =====
const WCH_XP = 150;
function weekChallenge() {
  const ws = weekStart(), last = weekSum(shift(ws, -7)), r = seeded(ws + "wch")();
  const wk = []; for (let i = 0; i < 7; i++) { const k = shift(ws, i); if (k <= today) wk.push(...(days[k] || [])); }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  if (r < 0.4) { // いちばん時間を使ったカテゴリ（睡眠・その他を除く）
    const c = last.cm.map((v, i) => [v, i]).filter(([, i]) => i !== 7 && i !== 8).sort((a, b) => b[0] - a[0])[0];
    const i = c[0] ? c[1] : 0, goal = clamp(Math.round(c[0] * 1.1 / 60), 3, 40);
    const v = Math.floor(wk.filter(x => x.done && catOf(x) === i).reduce((a, x) => a + x.end - x.start, 0) / 60);
    return { label: `今週「${settings.cats[i]}」を${goal}時間`, v, goal };
  }
  if (r < 0.7) { const goal = clamp(Math.round(last.done * 1.1), 10, 100); return { label: `今週 予定を${goal}件完了`, v: wk.filter(x => x.done).length, goal }; }
  if (r < 0.9) { const goal = clamp(Math.round(last.done * 0.5), 5, 50); return { label: `今週 時間内に完了を${goal}件`, v: wk.filter(x => x.done && x.ontime).length, goal }; }
  return { label: "今週 パーフェクトの日を2日", v: game.perfect.filter(k => k >= ws).length, goal: 2 };
}
function wchHtml() {
  const c = weekChallenge(), ok = (game.wch || {})[weekStart()];
  return `<li class="wch ${ok ? "ok" : ""}"><span class="mk">${ok ? "🏆" : "🎯"}</span><span class="n">${c.label}</span>
    <span class="r">${Math.min(c.v, c.goal)}/${c.goal}</span><span class="xp">+${WCH_XP}</span></li>`;
}
function checkWch() {
  const ws = weekStart(), c = weekChallenge();
  game.wch ||= {};
  if (game.wch[ws] || c.v < c.goal) return;
  game.wch = { [ws]: 1 }; // 今週の分だけ覚えておけばよい
  game.wchCount = (game.wchCount || 0) + 1;
  setTimeout(() => { toast(`週のチャレンジ達成！ +${WCH_XP} XP`, false); gain(WCH_XP); confetti(); }, 600);
}
// テーマ色：[名前, 解放されるレベル, 色]
const THEMES = [["青", 1, "#2f6fec"], ["緑", 3, "#2b9a66"], ["オレンジ", 5, "#e8590c"], ["紫", 8, "#7048e8"], ["ピンク", 12, "#d6336c"], ["黒", 16, "#212529"]];
const SET_KEY = "schedule-settings";
let settings = Object.assign({ alerts: true, sound: true, theme: "#2f6fec", pre: 0,
  cats: ["勉強", "大事なこと", "食事", "運動", "趣味", "身の回り", "遊び", "その他", "睡眠", "バイト"], // PALETTE と同じ順番
  goals: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] // 週の目標（時間）
}, get(SET_KEY, {}));
for (const k of ["cats", "goals"]) if (!Array.isArray(settings[k])) settings[k] = k === "cats" ? ["勉強", "大事なこと", "食事", "運動", "趣味", "身の回り", "遊び", "その他"] : Array(8).fill(0);
if (settings.reps && !Array.isArray(settings.reps)) delete settings.reps;
// 前の版で保存した設定（8個）に、増えたカテゴリを足す
for (const [k, d] of [["cats", ["睡眠", "バイト"]], ["goals", [0, 0]]])
  while (settings[k].length < PALETTE.length) settings[k].push(d[settings[k].length - 8]);
const MOOD_KEY = "schedule-moods";
let moods = get(MOOD_KEY, {}); // { "2026-12-18": 4 }
for (const k of Object.keys(moods)) if (typeof moods[k] !== "number") delete moods[k];
// 予定の色 → カテゴリ番号（パレットにない色は「その他」）
function catOf(it) { const i = PALETTE.indexOf(it.color); return i < 0 ? 7 : i; }
// 名前からカテゴリを推測する（はじめて使う名前のとき）。見つからなければ -1
const CAT_WORDS = [
  [0, /勉強|宿題|数学|英語|国語|理科|社会|算数|物理|化学|生物|歴史|地理|読書|復習|予習|課題|塾|授業|講義|学校|テスト|試験|レポート|プログラミング|python|c言語/i],
  [8, /睡眠|寝る|就寝|昼寝|仮眠|起床/],
  [9, /バイト|アルバイト|仕事|勤務|シフト/],
  [2, /ご飯|ごはん|食事|朝食|昼食|夕食|ランチ|弁当|おやつ|料理/],
  [3, /運動|ランニング|ジョギング|筋トレ|散歩|ジム|部活|練習|ストレッチ|ヨガ|サッカー|野球|テニス|バスケ|水泳/],
  [5, /風呂|シャワー|準備|片付け|掃除|洗濯|身支度|歯磨き|着替え|買い物|家事/],
  [6, /ゲーム|動画|youtube|テレビ|漫画|マンガ|遊び|友達/i],
  [4, /趣味|音楽|ギター|ピアノ|絵|イラスト|映画/],
];
function guessCat(t) { const f = CAT_WORDS.find(([, re]) => re.test(t)); return f ? f[0] : -1; }
// 週の始まりからの日数（settings.ws：1＝月曜始まり〈初期値〉、0＝日曜始まり）
function wkOff(k) { return (dow(k) - (settings.ws ?? 1) + 7) % 7; }
// 今週の始まりの日
function weekStart() { return shift(today, -wkOff(today)); }
function applyTheme() {
  const t = THEMES.find(x => x[2] === settings.theme) || THEMES[0];
  document.documentElement.style.setProperty("--pri", t[2]);
  document.querySelector('meta[name="theme-color"]').content = t[2];
  // 画面の明るさ：settings.mode が "light" / "dark"、なければ端末に合わせる
  if (settings.mode) document.documentElement.dataset.mode = settings.mode;
  else delete document.documentElement.dataset.mode;
}
applyTheme();
let templates = {};
templates = get(TPL_KEY, {});
for (const n of Object.keys(templates)) if (!Array.isArray(templates[n])) delete templates[n];
function saveTpl() { try { localStorage.setItem(TPL_KEY, JSON.stringify(templates)); } catch {} }
// 変更する前の状態を覚えておく（「元に戻す」で使う）
function snap() { undo = { key: cur, items: items.map(x => ({ ...x })) }; }
let seq = 0;
// 重ならない id を作る（同じミリ秒に2件作っても別の番号になる）
function newId() { return seq = Math.max(seq + 1, Date.now()); }

function load() {
  let data = {};
  try {
    data = get(KEY, {});
    const old = JSON.parse(localStorage.getItem(OLD_KEY));
    if (Array.isArray(old) && old.length && !data[today]) data[today] = old;
    localStorage.removeItem(OLD_KEY);
  } catch {}
  const limit = shift(today, -(KEEP_DAYS - 1)); // "YYYY-MM-DD" は文字列のまま大小比較できる
  for (const k of Object.keys(data)) {
    // 古い日と、形のおかしいデータ（日付でないキー・配列でない日・時刻が数でない予定）は使わない
    if (k < limit || !/^\d{4}-\d{2}-\d{2}$/.test(k) || !Array.isArray(data[k])) { delete data[k]; continue; }
    data[k] = data[k].filter(x => x && typeof x === "object" && typeof x.title === "string" && Number.isFinite(x.start) && Number.isFinite(x.end));
  }
  return data;
}

// ===== 予定の中の小さなチェックリスト =====
// メモに「□教科書 □ノート」のように書くと、□ のあとが1つずつチェック項目になる（済みは ☑）
// メモの文字のまま保存するので、コピー・テンプレート・バックアップでもそのまま引き継がれる
function subOf(note) {
  const parts = (note || "").split(/([□☑])/);
  const memo = parts[0].trim(), list = [];
  for (let i = 1; i < parts.length; i += 2) { const t = parts[i + 1].trim(); if (t) list.push({ t, d: parts[i] === "☑", i }); }
  return { memo, list };
}
// i 番目（split した位置）の □ と ☑ を入れかえる
function subToggle(note, i) {
  const parts = note.split(/([□☑])/);
  parts[i] = parts[i] === "☑" ? "□" : "☑";
  return parts.join("");
}
// コピーしたときは全部「まだ」に戻す
const unchk = note => (note || "").replace(/☑/g, "□");

// ===== 日本の祝日（計算で求める。1980〜2099年に使える式） =====
// 決まった日・「第○月曜」・春分/秋分（天文計算の近似式）に、振替休日と国民の休日を足す
const holCache = {};
function holidays(y) {
  if (holCache[y]) return holCache[y];
  const h = {}, key = (m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const nthMon = (m, n) => { const w = new Date(y, m - 1, 1).getDay(); return 1 + ((8 - w) % 7) + (n - 1) * 7; }; // その月の第n月曜の日
  const eq = c => Math.floor(c + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)); // 春分 20.8431・秋分 23.2488
  for (const [m, d, n] of [[1, 1, "元日"], [2, 11, "建国記念の日"], [2, 23, "天皇誕生日"], [4, 29, "昭和の日"], [5, 3, "憲法記念日"], [5, 4, "みどりの日"],
    [5, 5, "こどもの日"], [8, 11, "山の日"], [11, 3, "文化の日"], [11, 23, "勤労感謝の日"]]) h[key(m, d)] = n;
  h[key(1, nthMon(1, 2))] = "成人の日"; h[key(7, nthMon(7, 3))] = "海の日";
  h[key(9, nthMon(9, 3))] = "敬老の日"; h[key(10, nthMon(10, 2))] = "スポーツの日";
  h[key(3, eq(20.8431))] = "春分の日"; h[key(9, eq(23.2488))] = "秋分の日";
  // 国民の休日：祝日と祝日にはさまれた平日（9月の敬老の日と秋分の日の間など）
  for (const k of Object.keys(h)) { const m = shift(k, 1), n = shift(k, 2); if (!h[m] && h[n] && new Date(m).getUTCDay() !== 0) h[m] = "国民の休日"; }
  // 振替休日：祝日が日曜なら、そのあとの最初の祝日でない日
  for (const k of Object.keys(h).sort()) {
    if (new Date(k).getUTCDay() !== 0) continue;
    let t = shift(k, 1); while (h[t]) t = shift(t, 1);
    h[t] = "振替休日";
  }
  return holCache[y] = h;
}
function holiday(k) { return holidays(Number(k.slice(0, 4)))[k] || ""; }
