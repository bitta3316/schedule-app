// 分刻み予定表：動き
"use strict";
// ===== 設定 =====
// 保存形式：{ "2026-12-18": [予定, 予定], ... }
// 予定1件 = { id, title, start, end, color, done }　start/end は 0:00 からの経過分
const KEY = "schedule-days";
const OLD_KEY = "schedule-items"; // 最初の版の保存場所
const TPL_KEY = "schedule-templates"; // テンプレート：{ "平日": [{title,start,end,color}, ...] }
const KEEP_DAYS = 7;              // 今日を含めて残す日数
const PALETTE = ["#2f6fec", "#e5484d", "#f08c00", "#2b9a66", "#8e4ec6", "#0b9ab5", "#d6409f", "#6b7280"];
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
function get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const NOTE_KEY = "schedule-notes", TODO_KEY = "schedule-todos", TDAY_KEY = "schedule-tpl-days", AUTO_KEY = "schedule-auto";
let notes = get(NOTE_KEY, {});     // { "2026-12-18": "メモ" }
let todos = get(TODO_KEY, []);     // [{ id, title }]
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
function saveHabits() { for (const h of habits) h.log = h.log.slice(-400); put(HABIT_KEY, habits); }
function hStreak(h) {
  let k = h.log.includes(today) ? today : shift(today, -1), n = 0;
  while (h.log.includes(k)) { n++; k = shift(k, -1); }
  return n;
}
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
    const pool = MISSIONS.filter(m => m[0] !== "habit" || habits.length); // 習慣がないなら習慣ミッションは出さない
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
    habitAll: habits.length, habitDone: habits.filter(h => h.log.includes(today)).length,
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
  }).join("");
}
// テーマ色：[名前, 解放されるレベル, 色]
const THEMES = [["青", 1, "#2f6fec"], ["緑", 3, "#2b9a66"], ["オレンジ", 5, "#e8590c"], ["紫", 8, "#7048e8"], ["ピンク", 12, "#d6336c"], ["黒", 16, "#212529"]];
const SET_KEY = "schedule-settings";
let settings = Object.assign({ alerts: true, sound: true, theme: "#2f6fec", pre: 0,
  cats: ["勉強", "大事なこと", "食事", "運動", "趣味", "身の回り", "遊び", "その他"], // PALETTE と同じ順番
  goals: [0, 0, 0, 0, 0, 0, 0, 0] // 週の目標（時間）
}, get(SET_KEY, {}));
const MOOD_KEY = "schedule-moods";
let moods = get(MOOD_KEY, {}); // { "2026-12-18": 4 }
// 予定の色 → カテゴリ番号（パレットにない色は「その他」）
function catOf(it) { const i = PALETTE.indexOf(it.color); return i < 0 ? 7 : i; }
// 今週の月曜日
function weekStart() { return shift(today, -((dow(today) + 6) % 7)); }
function applyTheme() {
  const t = THEMES.find(x => x[2] === settings.theme) || THEMES[0];
  document.documentElement.style.setProperty("--pri", t[2]);
  document.querySelector('meta[name="theme-color"]').content = t[2];
}
applyTheme();
let templates = {};
try { templates = JSON.parse(localStorage.getItem(TPL_KEY)) || {}; } catch {}
function saveTpl() { try { localStorage.setItem(TPL_KEY, JSON.stringify(templates)); } catch {} }
// 変更する前の状態を覚えておく（「元に戻す」で使う）
function snap() { undo = { key: cur, items: items.map(x => ({ ...x })) }; }
let seq = 0;
// 重ならない id を作る（同じミリ秒に2件作っても別の番号になる）
function newId() { return seq = Math.max(seq + 1, Date.now()); }

function load() {
  let data = {};
  try {
    data = JSON.parse(localStorage.getItem(KEY)) || {};
    const old = JSON.parse(localStorage.getItem(OLD_KEY));
    if (Array.isArray(old) && old.length && !data[today]) data[today] = old;
    localStorage.removeItem(OLD_KEY);
  } catch {}
  const limit = shift(today, -(KEEP_DAYS - 1)); // "YYYY-MM-DD" は文字列のまま大小比較できる
  for (const k of Object.keys(data)) if (k < limit) delete data[k];
  return data;
}
// ===== 長期の記録（達成カレンダー用） =====
// 予定そのものは7日で消えるが、{ 日付: [完了数, 予定数, XP] } だけは1年分残す
const ARC_KEY = "schedule-archive";
let archive = get(ARC_KEY, {});
// 前の版から使っている人のために、今ある日のデータを記録に入れておく
setTimeout(() => { for (const k of Object.keys(days)) archiveDay(k); drawCal(); });
function archiveDay(k) {
  if (k > today) return;
  const a = days[k] || [], xp = game.daily[k] || 0;
  // [完了数, 予定数, XP, カテゴリごとの完了した分数（8個）]
  const cm = Array(8).fill(0);
  for (const it of a) if (it.done) cm[catOf(it)] += it.end - it.start;
  if (a.length || xp) archive[k] = [a.filter(x => x.done).length, a.length, xp, cm];
  else if (k >= shift(today, -(KEEP_DAYS - 1))) delete archive[k]; // 7日以内で空になった日は消す
  const limit = shift(today, -400);
  for (const d of Object.keys(archive)) if (d < limit) delete archive[d];
  put(ARC_KEY, archive);
}
function save() {
  if (items.length) days[cur] = items; else delete days[cur];
  try { localStorage.setItem(KEY, JSON.stringify(days)); } catch {}
  archiveDay(cur);
}

// ===== 画面を描く =====
function show(key) { cur = key; items = days[cur] || []; render(); }
function render() { items.sort((a, b) => a.start - b.start); save(); refresh(); }
function refresh() { checkMissions(); checkGoals(); drawGame(); drawCats(); drawMood(); drawTree(); drawCal(); drawDot(); drawMissions(); drawHabits(); drawHead(); drawNow(); drawChart(); drawList(); drawWeek(); drawTodo(); drawNote(); }
function dow(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).getDay(); }

function drawHead() {
  const [y, m, d] = cur.split("-").map(Number);
  $("dayLabel").textContent = `${m}月${d}日(${WEEK[new Date(y, m - 1, d).getDay()]})`;
  $("dayTag").textContent = { [today]: "今日", [shift(today, 1)]: "明日", [shift(today, -1)]: "昨日" }[cur] || "";
  $("day").value = cur;
  $("toToday").hidden = cur === today;
}

// 初めて使う人か（予定・テンプレート・XP がどれもない）
function isFirst() { return !Object.keys(days).length && !Object.keys(templates).length && game.xp === 0; }
function welcomeHtml() {
  return `<div class="welcome"><b>はじめまして！</b><br>
      分刻みで1日の予定を立てて、終わったらチェックしていくアプリです。完了するたびに XP がたまり、レベルや木が育ちます。<br>
      まずは見本で1日を作ってみましょう（あとで自由に直せます）。
      <div class="acts">${Object.keys(PRESETS).map(n => `<button data-start="${esc(n)}">${esc(n)}</button>`).join("")}</div>
      <div class="acts"><button data-bulk>まとめて入力</button><button data-new>自分で1つ追加</button></div></div>`;
}
function drawNow() {
  const box = $("nowBox");
  box.hidden = cur !== today;
  if (box.hidden) return;
  if (isFirst()) { box.innerHTML = welcomeHtml(); return; }
  const n = nowMin();
  const c = items.find(it => it.start <= n && n < it.end);
  const nx = items.find(it => it.start > n);
  let html = "";
  if (c) {
    const pct = (n - c.start) / (c.end - c.start) * 100;
    html += `<div class="sub">今の予定</div><b>${esc(c.title)}</b>
      <div class="meter"><i style="width:${pct}%;background:${c.color}"></i></div>
      <div class="sub">${toHHMM(c.start)}〜${toHHMM(c.end)}・あと ${dur(c.end - n)}</div>`;
  } else {
    html += `<div class="sub">今の予定</div><b>予定なし</b>`;
  }
  html += nx ? `<div class="sub" style="margin-top:8px">次：<b style="font-size:15px;color:var(--ink)">${esc(nx.title)}</b> ${toHHMM(nx.start)}〜（あと ${dur(nx.start - n)}）</div>`
             : `<div class="sub" style="margin-top:8px">このあとの予定はありません</div>`;
  html += `<div class="nowacts"><button id="tmOpen">⏱ 集中タイマー <span id="tmBadge" hidden></span></button></div>`;
  if (!c) { // 今は予定がない → よく使う名前で「今から始める」
    const cnt = {};
    for (const k of Object.keys(days)) for (const x of days[k]) cnt[x.title] = (cnt[x.title] || 0) + 1;
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4);
    if (top.length) html += `<div class="sub" style="margin-top:10px">今から始める</div>
      <div class="chips">${top.map(t => `<button data-now="${esc(t)}">${esc(t)}</button>`).join("")}<button data-now="">ほか…</button></div>`;
  }
  // 今日の予定が全部終わったら、1日のまとめを出す
  if (items.length && !c && !nx) {
    const done = items.filter(x => x.done).length, got = (game.missions[today] || []).length;
    html += `<div class="sum"><b>今日のおつかれさま</b>
      <div class="big3"><div><b>${done}/${items.length}</b><span class="sub">完了</span></div>
        <div><b>+${game.daily[today] || 0}</b><span class="sub">XP</span></div>
        <div><b>${got}/3</b><span class="sub">ミッション</span></div></div>
      ${moods[today] ? "" : `<div class="sub">下の「この日の満足度」も付けておきましょう（+5 XP）</div>`}
      <div class="nowacts"><button id="toTomorrow" style="flex:1">明日の予定を立てる ▶</button></div></div>`;
  }
  box.innerHTML = html;
  $("tmOpen").onclick = openTimer;
  if ($("toTomorrow")) $("toTomorrow").onclick = () => { show(shift(today, 1)); scrollTo(0, 0); };
  tmTick();
}

// 経過分 → 円周上の座標（0:00 が真上、時計回り）
function pt(min, r) {
  const a = min / 1440 * 2 * Math.PI - Math.PI / 2;
  return [(100 + r * Math.cos(a)).toFixed(2), (100 + r * Math.sin(a)).toFixed(2)];
}
// ドーナツ形の扇（外側の半径 R、内側の半径 r）
function arc(s, e, R, r) {
  e = Math.min(e, s + 1439.9);
  const big = e - s > 720 ? 1 : 0;
  const [x1, y1] = pt(s, R), [x2, y2] = pt(e, R), [x3, y3] = pt(e, r), [x4, y4] = pt(s, r);
  return `M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${big} 0 ${x4} ${y4}Z`;
}
function drawChart() {
  const R = 98, r = 60;
  let s = `<path d="${arc(0, 1440, R, r)}" fill="var(--track)"/>`;
  for (const it of items) {
    s += `<path data-id="${it.id}" d="${arc(it.start, it.end, R, r)}" fill="${it.color}" opacity="${it.done ? 0.35 : 1}" stroke="var(--card)" stroke-width="0.8"/>`;
    if (it.end - it.start >= 50) { // 長い予定には名前を書く
      const [x, y] = pt((it.start + it.end) / 2, (R + r) / 2);
      s += `<text x="${x}" y="${y}" font-size="8" fill="#fff" text-anchor="middle" dominant-baseline="middle" pointer-events="none">${esc(it.title.slice(0, 5))}</text>`;
    }
  }
  for (let h = 0; h < 24; h += 3) {
    const [x, y] = pt(h * 60, 107);
    s += `<text x="${x}" y="${y}" font-size="8" fill="var(--sub)" text-anchor="middle" dominant-baseline="middle">${h}</text>`;
  }
  const done = items.filter(it => it.done).length;
  const total = items.reduce((a, it) => a + it.end - it.start, 0);
  if (cur === today) {
    const n = nowMin();
    const [x1, y1] = pt(n, r - 4), [x2, y2] = pt(n, R + 3);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--red)" stroke-width="2.5" stroke-linecap="round"/>`;
    s += `<text x="100" y="94" font-size="20" font-weight="700" fill="var(--ink)" text-anchor="middle">${toHHMM(n)}</text>`;
  } else {
    s += `<text x="100" y="94" font-size="18" font-weight="700" fill="var(--ink)" text-anchor="middle">${done}/${items.length}</text>`;
  }
  s += `<text x="100" y="110" font-size="8" fill="var(--sub)" text-anchor="middle">予定 ${dur(total)}</text>`;
  s += `<text x="100" y="121" font-size="8" fill="var(--sub)" text-anchor="middle">空き ${dur(1440 - total)}</text>`;
  $("chart").innerHTML = s;
}

function drawList() {
  const n = nowMin();
  const done = items.filter(it => it.done).length;
  $("progress").textContent = items.length ? `${done}/${items.length} 完了` : "";
  $("progBar").style.width = items.length ? (done / items.length * 100) + "%" : "0";
  if (!items.length) {
    const prev = days[shift(cur, -1)];
    $("list").innerHTML = `<li class="empty" style="display:block;border:0">予定はまだありません。右下の ＋ から追加できます。
      ${tplFor(cur) ? `<br><button data-tpl="${esc(tplFor(cur))}">「${esc(tplFor(cur))}」を入れる</button>` : ""}
      ${prev && prev.length ? `<br><button data-copy>前日の予定（${prev.length}件）をコピー</button>` : ""}</li>`;
    return;
  }
  let html = "", last = 0;
  for (const it of items) {
    if (it.start - last >= 5) html += `<li class="gap"><button data-gap="${last}">空き ${dur(it.start - last)}　＋</button></li>`;
    const isNow = cur === today && it.start <= n && n < it.end;
    html += `<li data-li="${it.id}" class="${it.done ? "done" : ""} ${isNow ? "now" : ""}">
      <label class="chk"><input type="checkbox" data-chk="${it.id}" ${it.done ? "checked" : ""} aria-label="完了"></label>
      <button class="item" data-edit="${it.id}">
        <span class="bar" style="background:${it.color}"></span>
        <span class="tm">${toHHMM(it.start)}〜${toHHMM(it.end)}</span>
        <span class="ti">${esc(it.title)}${it.note ? `<span class="nt">${esc(it.note)}</span>` : ""}</span>
        <span class="d">${dur(it.end - it.start)}</span>
      </button></li>`;
    last = it.end;
  }
  if (1440 - last >= 5) html += `<li class="gap"><button data-gap="${last}">空き ${dur(1440 - last)}　＋</button></li>`;
  $("list").innerHTML = html;
}

function dayLabel(k) {
  const [y, m, d] = k.split("-").map(Number);
  return `${m}/${d}(${WEEK[new Date(y, m - 1, d).getDay()]})`;
}
function drawWeek() {
  let rows = "", all = 0, done = 0;
  const tot = {}; // 予定名 → 合計時間（分）
  for (let i = 6; i >= 0; i--) {
    const k = shift(today, -i), a = days[k] || [];
    const d = a.filter(x => x.done).length;
    all += a.length; done += d;
    for (const x of a) tot[x.title] = (tot[x.title] || 0) + x.end - x.start;
    rows += `<li class="${k === today ? "today" : ""}"><button class="wk" data-day="${k}">${dayLabel(k)}</button>
      <div class="meter"><i style="width:${a.length ? d / a.length * 100 : 0}%"></i></div>
      <span class="r">${a.length ? d + "/" + a.length : "—"}</span><span class="xp">${game.daily[k] ? "+" + game.daily[k] : ""}</span></li>`;
  }
  $("week").innerHTML = rows;
  $("weekSum").textContent = all ? `達成率 ${Math.round(done / all * 100)}%` : "";
  const top = Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const H = history();
  $("top").innerHTML = top.length ? top.map(([t, m]) => `<li><span class="ti" style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t)}</span>
      <div class="meter"><i style="width:${m / top[0][1] * 100}%;background:${H[t] ? H[t].color : "var(--pri)"}"></i></div>
      <span class="r">${dur(m)}</span></li>`).join("") : `<li class="sub" style="display:block">まだデータがありません</li>`;
}

// 過去に使った予定名 → 最後に使ったときの色と長さ
function history() {
  const h = {};
  for (const n of Object.keys(templates)) for (const x of templates[n]) h[x.title] = { color: x.color, len: x.end - x.start };
  for (const k of Object.keys(days).sort()) for (const x of days[k]) h[x.title] = { color: x.color, len: x.end - x.start };
  return h;
}
let H = {};
let planTodo = null; // 「時間を決める」で開いたやることの id

// ===== 入力シート =====
function pickColor(c) {
  color = c;
  $("catName").textContent = "カテゴリ：" + settings.cats[catOf({ color: c })];
  for (const b of $("colors").children) b.setAttribute("aria-pressed", b.dataset.c === c);
}
function openSheet(it, start) {
  editId = it ? it.id : null;
  planTodo = null;
  $("dlgTitle").textContent = it ? "予定を編集" : "予定を追加";
  $("del").hidden = !it;
  $("shiftBox").hidden = !it;
  H = history();
  $("hist").innerHTML = Object.keys(H).map(t => `<option value="${esc(t)}">`).join("");
  $("msg").textContent = "";
  let s, e;
  if (it) { s = it.start; e = it.end; }
  else {
    // 開始時刻のおすすめ：空き枠 → 最後の予定の終わり → 今（5分単位で切り上げ）→ 9:00
    const lastEnd = items.length ? items[items.length - 1].end : null;
    s = start ?? (lastEnd !== null && lastEnd < 1440 ? lastEnd : cur === today ? Math.ceil(nowMin() / 5) * 5 : 540);
    s = Math.min(s, 1435);
    const nx = items.find(x => x.start >= s + 5);
    e = Math.min(s + 30, nx ? nx.start : 1440); // 次の予定とぶつからない長さにする
  }
  $("title").value = it ? it.title : "";
  $("itemNote").value = it && it.note || "";
  $("start").value = toInput(s);
  $("end").value = toInput(e);
  pickColor(it ? it.color : PALETTE[items.length % PALETTE.length]);
  $("dlg").showModal();
  if (!it) $("title").focus();
}

$("lens").innerHTML = LENGTHS.map(m => `<button type="button" data-len="${m}">${dur(m)}</button>`).join("");
function drawColors() {
  $("colors").innerHTML = PALETTE.map((c, i) => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${esc(settings.cats[i])}"></button>`).join("");
}
drawColors();

$("lens").addEventListener("click", e => {
  const m = e.target.dataset.len;
  if (!m || !$("start").value) return;
  $("end").value = toInput(Math.min(toMin($("start").value) + Number(m), 1440));
});
$("shifts").innerHTML = [-10, -5, 5, 10, 15, 30].map(m => `<button type="button" data-sh="${m}">${m > 0 ? "+" : "−"}${Math.abs(m)}分</button>`).join("");

// 名前を選んだら、前回の色と長さを入れる（追加のときだけ）
$("title").addEventListener("input", () => {
  const h = H[$("title").value.trim()];
  if (editId || !h || !$("start").value) return;
  pickColor(h.color);
  $("end").value = toInput(Math.min(toMin($("start").value) + h.len, 1440));
});

// 複製：同じ長さで、この予定のすぐ後に入れる
$("dupBtn").addEventListener("click", () => {
  const it = items.find(x => x.id === editId), len = it.end - it.start, s = it.end, e = s + len;
  if (e > 1440 || items.some(x => s < x.end && x.start < e)) { $("msg").textContent = "すぐ後があいていないので、複製できません"; return; }
  snap();
  items.push({ ...it, id: newId(), start: s, end: e, done: false, xp: undefined, ontime: undefined, doneAt: undefined });
  $("dlg").close();
  render();
  toast(`「${it.title}」を ${toHHMM(s)} に複製しました`);
});

// 遅れたとき：この予定と、それより後の予定をまとめて後ろへずらす
$("shifts").addEventListener("click", e => {
  const d = Number(e.target.dataset.sh);
  if (!d) return;
  const it = items.find(x => x.id === editId);
  const later = items.filter(x => x.start >= it.start);
  if (Math.max(...later.map(x => x.end)) + d > 1440) { $("msg").textContent = "24:00 を超えてしまうので、ずらせません"; return; }
  // 前にずらすとき：直前の予定の終わり（なければ 0:00）より前には行けない
  const prevEnd = Math.max(0, ...items.filter(x => x.start < it.start).map(x => x.end));
  if (it.start + d < prevEnd) { $("msg").textContent = "前の予定と重なるので、これ以上前にずらせません"; return; }
  snap();
  for (const x of later) { x.start += d; x.end += d; }
  $("dlg").close();
  render();
  toast(`${later.length}件を${Math.abs(d)}分${d > 0 ? "後ろ" : "前"}にずらしました`);
});
$("colors").addEventListener("click", e => { if (e.target.dataset.c) pickColor(e.target.dataset.c); });
$("cancel").addEventListener("click", () => $("dlg").close());
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) $("dlg").close(); }); // 外側をタップで閉じる

$("form").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("title").value.trim();
  const s = toMin($("start").value);
  let en = toMin($("end").value);
  if (en === 0 && s > 0) en = 1440; // 終了 0:00 は「24:00」とみなす
  if (!title) { $("msg").textContent = "予定の名前を入れてください"; return; }
  if (en <= s) { $("msg").textContent = "終了は開始より後にしてください"; return; }
  const hit = items.find(it => it.id !== editId && s < it.end && it.start < en);
  if (hit) { $("msg").textContent = `「${hit.title}」（${toHHMM(hit.start)}〜${toHHMM(hit.end)}）と重なっています`; return; }
  const note = $("itemNote").value.trim().slice(0, 200);
  const ed = editId && items.find(it => it.id === editId);
  if (ed && ed.done && ed.xp) { // 完了済みなら、新しい長さで XP を計算し直して差を反映
    const x = Math.round(Math.max(1, Math.round((en - s) / 5)) * (ed.ontime ? 1.5 : 1));
    if (x !== ed.xp) { gain(x - ed.xp); ed.xp = x; }
  }
  if (ed) Object.assign(ed, { title, start: s, end: en, color, note });
  else items.push({ id: newId(), title, start: s, end: en, color, note, done: false });
  if (!editId && planTodo) { todos = todos.filter(t => t.id !== planTodo); put(TODO_KEY, todos); }
  $("dlg").close();
  render();
});

$("del").addEventListener("click", () => {
  const it = items.find(x => x.id === editId);
  snap();
  items = items.filter(x => x.id !== editId);
  $("dlg").close();
  render();
  toast(`「${it.title}」を削除しました`);
});

// ===== お知らせ =====
let toastTimer;
function toast(text, canUndo = true) {
  $("toastText").textContent = text;
  $("toastBtn").hidden = !canUndo;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; undo = null; }, 5000);
}
$("toastBtn").addEventListener("click", () => {
  if (undo) {
    if (undo.key === cur) items = undo.items;
    else days[undo.key] = undo.items;
    undo = null;
    render();
  }
  $("toast").hidden = true;
});

// ===== リストと円グラフの操作 =====
$("nowBox").addEventListener("click", e => {
  const t = e.target.closest("[data-start],[data-bulk],[data-new],[data-now]");
  if (!t) return;
  if (t.dataset.now !== undefined) return startNow(t.dataset.now);
  if (t.dataset.start) { addPreset(t.dataset.start); applyTpl(t.dataset.start); }
  else if (t.dataset.bulk !== undefined) openBulk();
  else openSheet(null);
});
$("list").addEventListener("click", e => {
  const t = e.target.closest("[data-chk],[data-edit],[data-gap],[data-copy],[data-tpl]");
  if (!t) return;
  if (t.dataset.chk) onCheck(t);
  else if (t.dataset.edit) openSheet(items.find(it => it.id === Number(t.dataset.edit)));
  else if (t.dataset.gap) openSheet(null, Number(t.dataset.gap));
  else if (t.dataset.tpl) applyTpl(t.dataset.tpl);
  else if (t.dataset.copy !== undefined) {
    snap();
    items = days[shift(cur, -1)].map(({ title, start, end, color, note }) => ({ id: newId(), title, start, end, color, note, done: false }));
    render();
  }
});
$("chart").addEventListener("click", e => {
  const p = e.target.closest("[data-id]");
  if (!p) return addAtChart(e);
  const li = document.querySelector(`[data-li="${p.dataset.id}"]`);
  li.scrollIntoView({ behavior: "smooth", block: "center" });
  li.classList.remove("flash"); void li.offsetWidth; li.classList.add("flash");
});

$("week").addEventListener("click", e => {
  const k = e.target.dataset.day;
  if (k) { show(k); scrollTo({ top: 0, behavior: "smooth" }); }
});

// ===== テンプレートの見本 =====
// [開始, 終了, 名前, 色の番号（PALETTE の何番目か）]
const PRESETS = {
  "平日（学校）": [
    ["06:30", "07:00", "起床・身支度", 7], ["07:00", "07:30", "朝食", 2], ["07:30", "08:15", "登校", 7],
    ["08:30", "15:30", "授業", 0], ["15:30", "17:30", "部活", 3], ["17:30", "18:15", "帰宅", 7],
    ["18:30", "19:15", "夕食", 2], ["19:30", "21:00", "宿題・勉強", 4], ["21:00", "21:30", "入浴", 5],
    ["21:30", "22:30", "自由時間", 6], ["23:00", "24:00", "睡眠", 7]],
  "休日": [
    ["08:00", "08:30", "起床・身支度", 7], ["08:30", "09:00", "朝食", 2], ["09:00", "11:00", "勉強", 4],
    ["11:00", "12:00", "家事・片付け", 7], ["12:00", "13:00", "昼食", 2], ["13:00", "17:00", "外出・趣味", 6],
    ["18:30", "19:30", "夕食", 2], ["19:30", "20:00", "入浴", 5], ["20:00", "22:00", "自由時間", 6],
    ["22:00", "22:30", "明日の準備", 3], ["23:00", "24:00", "睡眠", 7]],
  "テスト期間": [
    ["06:30", "07:00", "起床・朝の暗記", 4], ["07:00", "07:30", "朝食", 2], ["08:30", "15:30", "学校", 0],
    ["16:00", "17:30", "勉強（苦手科目）", 1], ["17:30", "17:45", "休憩", 7], ["17:45", "18:45", "勉強（暗記）", 4],
    ["19:00", "19:45", "夕食", 2], ["20:00", "21:30", "勉強（問題演習）", 1], ["21:30", "22:00", "入浴", 5],
    ["22:00", "22:30", "見直し・明日の準備", 3], ["23:00", "24:00", "睡眠", 7]],
  "在宅で作業する日": [
    ["07:30", "08:00", "起床・身支度", 7], ["08:00", "08:30", "朝食", 2], ["09:00", "10:30", "集中作業", 0],
    ["10:30", "10:45", "休憩", 7], ["10:45", "12:00", "作業", 0], ["12:00", "13:00", "昼食", 2],
    ["13:00", "15:00", "作業", 0], ["15:00", "15:15", "休憩", 7], ["15:15", "17:00", "作業・まとめ", 0],
    ["17:00", "18:00", "運動・散歩", 3], ["19:00", "20:00", "夕食", 2], ["20:00", "22:00", "自由時間", 6],
    ["23:00", "24:00", "睡眠", 7]],
};
function addPreset(n) {
  // "24:00" は toMin で 1440 になる
  if (!templates[n]) templates[n] = PRESETS[n].map(([a, b, title, c]) => ({ title, start: toMin(a), end: toMin(b), color: PALETTE[c] }));
  saveTpl();
}
$("presets").innerHTML = Object.keys(PRESETS).map(n => `<button type="button" data-preset="${esc(n)}">＋ ${esc(n)}</button>`).join("");
$("presets").addEventListener("click", e => {
  const n = e.target.dataset.preset;
  if (!n) return;
  if (templates[n]) return menuMsg(`「${n}」はもうあります`);
  addPreset(n); drawTpl();
  menuMsg(`「${n}」を追加しました。「この日に入れる」で使えます`);
});

// ===== メニュー（テンプレート・バックアップ） =====
function menuMsg(t) { $("menuMsg").textContent = t; }
function tplFor(k) { const n = tplDays[dow(k)]; return n && templates[n] ? n : null; }
function applyTpl(n) {
  snap();
  items = templates[n].map(x => ({ ...x, id: newId(), done: false }));
  render();
  toast(`「${n}」を入れました`);
}
function drawTpl() {
  const names = Object.keys(templates);
  $("tplList").innerHTML = names.length ? names.map(n => `<li><span class="n">${esc(n)}（${templates[n].length}件）</span>
    <button type="button" data-apply="${esc(n)}">この日に入れる</button>
    <button type="button" class="del" data-tdel="${esc(n)}">削除</button>
    <div class="wdays">${[...WEEK].map((w, i) => `<button type="button" data-wd="${i}" data-name="${esc(n)}" aria-pressed="${tplDays[i] === n}">${w}</button>`).join("")}</div></li>`).join("")
    : `<li class="sub" style="display:block;border:0">まだありません</li>`;
}
$("menuBtn").addEventListener("click", () => { drawTpl(); drawSettings(); drawCatEdit(); menuMsg(""); $("menu").showModal(); });
$("menuClose").addEventListener("click", () => $("menu").close());
$("menu").addEventListener("click", e => { if (e.target === $("menu")) $("menu").close(); });

$("tplSave").addEventListener("click", () => {
  const n = $("tplName").value.trim();
  if (!n) return menuMsg("テンプレートの名前を入れてください");
  if (!items.length) return menuMsg("表示中の日に予定がありません");
  templates[n] = items.map(({ title, start, end, color, note }) => ({ title, start, end, color, note }));
  saveTpl(); drawTpl();
  $("tplName").value = "";
  menuMsg(`「${n}」を保存しました`);
});
$("tplList").addEventListener("click", e => {
  const { apply, tdel } = e.target.dataset;
  const { wd, name } = e.target.dataset;
  if (apply) { $("menu").close(); applyTpl(apply); }
  else if (tdel) {
    delete templates[tdel];
    for (const w of Object.keys(tplDays)) if (tplDays[w] === tdel) delete tplDays[w];
    saveTpl(); put(TDAY_KEY, tplDays); drawTpl();
  } else if (wd) {
    if (tplDays[wd] === name) delete tplDays[wd]; else tplDays[wd] = name;
    put(TDAY_KEY, tplDays); drawTpl();
  }
});

// 読み込んだデータは信用せず、形を確かめてから使う
function clean(a) {
  return Array.isArray(a) ? a.filter(x => x && typeof x.title === "string" && Number.isInteger(x.start) && Number.isInteger(x.end)
      && 0 <= x.start && x.start < x.end && x.end <= 1440)
    .map(x => ({ id: newId(), title: x.title.slice(0, 100), start: x.start, end: x.end,
      color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : PALETTE[0], done: x.done === true,
      note: typeof x.note === "string" ? x.note.slice(0, 200) : "" })) : [];
}
$("bkCopy").addEventListener("click", () => {
  save();
  settings.lastBackup = today; put(SET_KEY, settings);
  const txt = JSON.stringify({ days, templates, notes, todos, tplDays, game, habits, archive, moods, settings });
  navigator.clipboard.writeText(txt)
    .then(() => menuMsg("コピーしました。メモなどに貼り付けて保存してください"))
    .catch(() => { $("bkText").value = txt; $("bkText").select(); menuMsg("自動でコピーできませんでした。下の欄の文字を全部選んでコピーしてください"); });
});
$("bkLoad").addEventListener("click", () => {
  let d;
  try { d = JSON.parse($("bkText").value); } catch { return menuMsg("データの形式が正しくありません"); }
  if (!d || typeof d.days !== "object") return menuMsg("データの形式が正しくありません");
  let n = 0;
  for (const k of Object.keys(d.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) { const a = clean(d.days[k]); if (a.length) { days[k] = a; n++; } }
  for (const t of Object.keys(d.templates || {})) { const a = clean(d.templates[t]); if (a.length) templates[t] = a.map(({ title, start, end, color, note }) => ({ title, start, end, color, note })); }
  for (const k of Object.keys(d.notes || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof d.notes[k] === "string") notes[k] = d.notes[k].slice(0, 5000);
  if (Array.isArray(d.todos)) for (const t of d.todos) if (t && typeof t.title === "string" && !todos.some(x => x.title === t.title)) todos.push({ id: newId(), title: t.title.slice(0, 100) });
  for (const w of Object.keys(d.tplDays || {})) if (/^[0-6]$/.test(w) && templates[d.tplDays[w]]) tplDays[w] = d.tplDays[w];
  if (d.game && Number.isInteger(d.game.xp) && d.game.xp > game.xp) { // XP が多いほうを残す
    const g = d.game, dates = a => Array.isArray(a) ? a.filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)) : [];
    game = { ...game, mCount: Number(g.mCount) || 0, xp: g.xp, good: dates(g.good), perfect: dates(g.perfect), todoDone: Number(g.todoDone) || 0, timers: Number(g.timers) || 0, early: g.early === true, badges: {} };
    for (const [id] of BADGES) if (g.badges && /^\d{4}-\d{2}-\d{2}$/.test(g.badges[id])) game.badges[id] = g.badges[id];
    saveGame();
  }
  if (Array.isArray(d.habits)) for (const h of d.habits) if (h && typeof h.title === "string" && !habits.some(x => x.title === h.title))
    habits.push({ id: newId(), title: h.title.slice(0, 100), log: Array.isArray(h.log) ? h.log.filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)) : [] });
  saveHabits();
  for (const k of Object.keys(d.archive || {})) {
    const r = d.archive[k];
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(r) && r.length >= 3 && r.slice(0, 3).every(Number.isInteger) && !archive[k])
      archive[k] = r.slice(0, 3).concat(Array.isArray(r[3]) && r[3].length === 8 && r[3].every(Number.isInteger) ? [r[3]] : []);
  }
  put(ARC_KEY, archive);
  for (const k of Object.keys(d.moods || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && [1, 2, 3, 4, 5].includes(d.moods[k])) moods[k] = d.moods[k];
  put(MOOD_KEY, moods);
  const ds = d.settings || {};
  if (Array.isArray(ds.cats) && ds.cats.length === 8 && ds.cats.every(x => typeof x === "string")) settings.cats = ds.cats.map(x => x.slice(0, 10));
  if (Array.isArray(ds.goals) && ds.goals.length === 8 && ds.goals.every(Number.isInteger)) settings.goals = ds.goals.map(x => Math.max(0, Math.min(100, x)));
  put(SET_KEY, settings); drawColors();
  pruneNotes(); put(TODO_KEY, todos); put(TDAY_KEY, tplDays);
  try { localStorage.setItem(KEY, JSON.stringify(days)); } catch {}
  saveTpl();
  days = load(); // 7日より古い日はここで消える
  $("bkText").value = "";
  drawTpl(); show(cur);
  menuMsg(`読み込みました（${n}日分）`);
});

// ===== ゲーム =====
function drawGame() {
  const l = lvl(game.xp), a = lvXp(l), b = lvXp(l + 1), st = streak();
  $("lv").textContent = "Lv." + l;
  $("lvName").textContent = lvTitle(l);
  $("streak").textContent = (st ? `${st}日連続` : "") + (game.tickets ? `・券${game.tickets}` : "");
  $("xpBar").style.width = (game.xp - a) / (b - a) * 100 + "%";
  $("xpText").textContent = `次のレベルまで ${b - game.xp} XP・今日 +${game.daily[today] || 0} XP`;
  $("badgeBtn").textContent = `バッジ ${Object.keys(game.badges).length}/${BADGES.length}`;
}
// ===== 育つ木 =====
// 木の大きさ＝レベル、葉っぱ＝今日完了した数（予定＋習慣）、花＝バッジの数
function drawTree() {
  const l = Math.min(lvl(game.xp), 16);
  const doneToday = (days[today] || []).filter(x => x.done).length + habits.filter(h => h.log.includes(today)).length;
  const nB = Object.keys(game.badges).length;
  const th = 14 + l * 2.2, cr = 12 + l * 1.4;   // 幹の高さ、葉の茂みの半径
  const gy = 96, cy = gy - th - cr * 0.6;        // 地面の高さ、茂みの中心
  const r = seeded(today + "tree");
  let s = `<ellipse cx="60" cy="${gy + 3}" rx="46" ry="6" fill="#8fd19e" opacity=".5"/>
    <path d="M56 ${gy} L57 ${gy - th} L63 ${gy - th} L64 ${gy} Z" fill="#8b5a2b"/>`;
  const green = doneToday ? "#2b9a66" : "#7fbf98";
  for (const [dx, dy, k] of [[0, 0, 1], [-cr * .6, cr * .3, .75], [cr * .6, cr * .3, .75], [0, -cr * .45, .8]])
    s += `<circle cx="${60 + dx}" cy="${cy + dy}" r="${cr * k}" fill="${green}"/>`;
  for (let i = 0; i < Math.min(doneToday, 24); i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * cr * 0.95;
    s += `<ellipse cx="${(60 + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" rx="3.2" ry="2" fill="#5fd38d" transform="rotate(${Math.round(r() * 180)} ${(60 + Math.cos(a) * d).toFixed(1)} ${(cy + Math.sin(a) * d).toFixed(1)})"/>`;
  }
  for (let i = 0; i < nB; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * cr * 0.85, x = (60 + Math.cos(a) * d).toFixed(1), y = (cy + Math.sin(a) * d).toFixed(1);
    s += `<circle cx="${x}" cy="${y}" r="3" fill="#ff7aa8"/><circle cx="${x}" cy="${y}" r="1.2" fill="#ffd166"/>`;
  }
  $("tree").innerHTML = s;
  $("treeText").textContent = `今日の葉っぱ ${doneToday}枚・花 ${nB}輪`;
}
function floatText(text, x, y) {
  const d = document.createElement("div");
  d.className = "float"; d.textContent = text;
  d.style.left = x + "px"; d.style.top = y + "px";
  document.body.append(d);
  setTimeout(() => d.remove(), 1000);
}
function confetti() {
  for (let i = 0; i < 40; i++) {
    const d = document.createElement("div");
    d.className = "conf";
    d.style.left = Math.random() * 100 + "vw";
    d.style.background = PALETTE[i % PALETTE.length];
    d.style.animationDelay = Math.random() * 0.4 + "s";
    document.body.append(d);
    setTimeout(() => d.remove(), 2200);
  }
}
// XP を足す（el を渡すと、その場所に「+○ XP」を浮かべる）
function gain(n, el) {
  const before = lvl(game.xp);
  game.xp = Math.max(0, game.xp + n);
  game.daily[today] = (game.daily[today] || 0) + n;
  if (n > 0) {
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 30, top: innerHeight / 2 };
    floatText(`+${n} XP`, r.left, r.top);
  }
  saveGame();
  if (lvl(game.xp) > before) {
    const l = lvl(game.xp), nt = THEMES.find(t => t[1] > before && t[1] <= l);
    toast(`レベルアップ！ Lv.${l}「${lvTitle(l)}」` + (nt ? `・テーマ「${nt[0]}」解放` : ""), false);
    confetti();
  }
  checkBadges();
}
function checkBadges() {
  const got = BADGES.filter(([id, , , ok]) => !game.badges[id] && ok(game));
  if (!got.length) return;
  for (const [id] of got) game.badges[id] = today;
  saveGame();
  toast("バッジ獲得：" + got.map(b => b[1]).join("、"), false);
  confetti();
}
// チェックを付けた／外したとき
function onCheck(box) {
  const it = items.find(x => x.id === Number(box.dataset.chk));
  it.done = box.checked;
  if (it.done && cur <= today) { // 未来の日の予定には XP なし
    let x = Math.max(1, Math.round((it.end - it.start) / 5));
    if (cur === today && nowMin() <= it.end + 10) { x = Math.round(x * 1.5); it.ontime = true; } // 時間内ボーナス
    if (cur === today) it.doneAt = nowMin();
    it.xp = x;
    if (it.start < 360) game.early = true;
    gain(x, box);
  } else if (!it.done && it.xp) {
    gain(-it.xp);
    delete it.xp; delete it.ontime; delete it.doneAt;
  }
  // 連続記録とパーフェクト
  if (cur <= today) {
    const rate = items.filter(x => x.done).length / items.length;
    game.good = game.good.filter(k => k !== cur);
    if (rate >= 0.8) game.good.push(cur);
    if (rate === 1 && !game.perfect.includes(cur)) {
      game.perfect.push(cur);
      setTimeout(() => { toast("パーフェクト！ +50 XP", false); gain(50); confetti(); }, 400);
    }
    saveGame(); checkBadges();
  }
  render();
}
$("badgeBtn").addEventListener("click", () => {
  $("badgeList").innerHTML = BADGES.map(([id, name, desc]) => `<div class="badge ${game.badges[id] ? "" : "off"}">
    <b>${name}</b><span class="sub">${desc}</span>${game.badges[id] ? `<div class="sub">${dayLabel(game.badges[id])} 獲得</div>` : ""}</div>`).join("");
  $("badgeDlg").showModal();
});
$("badgeClose").addEventListener("click", () => $("badgeDlg").close());

// ===== 毎日の習慣 =====
let sureDel = null; // 削除ボタンを1回押した習慣の id（もう1回で削除）
function drawDot() {
  const n = habits.filter(h => !h.log.includes(today)).length + todos.length;
  $("habitDot").textContent = n || "";
}
function drawHabits() {
  const n = habits.filter(h => h.log.includes(today)).length;
  $("habitCount").textContent = habits.length ? `今日 ${n}/${habits.length}` : "";
  $("habitList").innerHTML = habits.map(h => {
    const st = hStreak(h);
    return `<li><label class="chk"><input type="checkbox" data-h="${h.id}" ${h.log.includes(today) ? "checked" : ""} aria-label="今日やった"></label>
      <span class="n">${esc(h.title)}</span><span class="r">${st ? st + "日連続" : ""}</span>
      <button class="x ${sureDel === h.id ? "sure" : ""}" data-hdel="${h.id}">${sureDel === h.id ? "削除する" : "×"}</button></li>`;
  }).join("") || `<li class="sub" style="border:0">毎日続けたいことを追加しましょう（今日の分をチェックします）</li>`;
}
$("habitForm").addEventListener("submit", e => {
  e.preventDefault();
  const t = $("habitIn").value.trim();
  if (!t) return;
  habits.push({ id: newId(), title: t.slice(0, 100), log: [] });
  saveHabits();
  $("habitIn").value = "";
  drawHabits();
});
$("habitList").addEventListener("click", e => {
  const { h, hdel } = e.target.dataset;
  if (h) {
    const hb = habits.find(x => x.id === Number(h));
    if (e.target.checked) { hb.log.push(today); saveHabits(); gain(3, e.target); }
    else { hb.log = hb.log.filter(k => k !== today); saveHabits(); gain(-3); }
    refresh();
  } else if (hdel) {
    const id = Number(hdel);
    if (sureDel === id) { habits = habits.filter(x => x.id !== id); sureDel = null; saveHabits(); }
    else sureDel = id;
    drawHabits();
  }
});

// ===== やること（時間未定） =====
// 開始 s から len 分あいている最初の時刻を探す（見つからなければ null）
function firstGap(s, len) {
  for (const it of items) {
    if (it.end <= s) continue;
    if (it.start >= s + len) break;
    s = it.end;
  }
  return s + len <= 1440 ? s : null;
}
function drawTodo() {
  $("todoCount").textContent = todos.length ? todos.length + "件" : "";
  $("todoList").innerHTML = todos.map(t => `<li><span class="n">${esc(t.title)}</span>
    <button data-plan="${t.id}">時間を決める</button>
    <button data-tdone="${t.id}" aria-label="完了">✓</button></li>`).join("");
}
$("todoForm").addEventListener("submit", e => {
  e.preventDefault();
  const t = $("todoIn").value.trim();
  if (!t) return;
  todos.push({ id: newId(), title: t });
  put(TODO_KEY, todos);
  $("todoIn").value = "";
  drawTodo();
});
$("todoList").addEventListener("click", e => {
  const { plan, tdone } = e.target.dataset;
  if (tdone) {
    const t = todos.find(x => x.id === Number(tdone));
    todos = todos.filter(x => x !== t); put(TODO_KEY, todos); drawTodo();
    toast(`「${t.title}」を完了にしました`, false);
    game.todoDone++; stat().todos = (stat().todos || 0) + 1; gain(5, e.target); refresh();
  } else if (plan) {
    const t = todos.find(x => x.id === Number(plan));
    const base = cur === today ? Math.ceil(nowMin() / 5) * 5 : 540;
    const len = H[t.title] ? H[t.title].len : 30;
    const s = firstGap(base, len) ?? firstGap(0, 5) ?? 0;
    openSheet(null, s);
    planTodo = t.id;
    $("title").value = t.title;
    $("title").dispatchEvent(new Event("input")); // 名前の候補から色と長さを入れる
  }
});

// ===== この日のメモ =====
function drawNote() {
  if (document.activeElement !== $("note")) $("note").value = notes[cur] || "";
  $("noteState").textContent = "";
}
$("note").addEventListener("input", () => {
  const v = $("note").value;
  if (v.trim()) notes[cur] = v; else delete notes[cur];
  put(NOTE_KEY, notes);
  $("noteState").textContent = "保存しました";
  if (cur === today) { checkMissions(); drawGame(); drawMissions(); }
});

// ===== 集中タイマー =====
// 終わる時刻（ミリ秒）を覚えておき、表示は「終わる時刻 − 今」で毎回計算する
// （画面を閉じていても時間がずれない）
let tmLen = 25 * 60000, tmEnd = null, tmRest = null, tmLoop = null, ac = null;
let pomo = false, tmBreak = false, pomoCount = 0; // ポモドーロ：休憩中か、集中を何回終えたか
function fmt(ms) { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ":" + pad(t % 60); }
function tmPresets() {
  const n = nowMin(), c = cur === today && items.find(it => it.start <= n && n < it.end);
  const list = [[5, "5分"], [15, "15分"], [25, "25分"], [50, "50分"]];
  if (c) list.unshift([c.end - n, `「${c.title}」の終わりまで`]);
  $("tmPre").innerHTML = list.map(([m, l]) => `<button type="button" data-tm="${m}" aria-pressed="${m * 60000 === tmLen}">${esc(l)}</button>`).join("");
}
function tmTick() {
  const left = tmEnd ? tmEnd - Date.now() : tmRest ?? tmLen;
  $("tmLeft").textContent = fmt(Math.max(left, 0));
  $("tmLeft").classList.toggle("end", left <= 0);
  $("tmGo").textContent = tmEnd ? "一時停止" : tmRest ? "再開" : "スタート";
  $("tmInfo").textContent = tmEnd ? "集中しています…" : left <= 0 ? "時間です！" : "";
  const b = $("tmBadge");
  if (b) { b.hidden = !tmEnd; b.textContent = fmt(Math.max(left, 0)); }
  $("tmPomo").textContent = pomo ? "オン" : "オフ";
  $("tmPomo").setAttribute("aria-pressed", pomo);
  if (pomo && (tmEnd || tmRest !== null || pomoCount)) $("tmInfo").textContent = (tmBreak ? "休憩中" : "集中しています") + `（集中 ${pomoCount} 回）`;
  if (tmEnd && left <= 0) {
    // 先にタイマーの状態を更新する（refresh() の中からまた tmTick() が呼ばれるため、
    // 後回しにすると「終わった」と何度も判定されて止まらなくなる）
    const wasFocus = !tmBreak;
    if (pomo) { // 集中 → 5分休憩 → 集中 … と自動でつなぐ
      tmBreak = !tmBreak;
      tmEnd = Date.now() + (tmBreak ? 5 * 60000 : tmLen);
    } else {
      tmEnd = null; tmRest = 0;
      clearInterval(tmLoop);
    }
    beep(); navigator.vibrate?.([300, 150, 300]);
    if (wasFocus) { game.timers++; stat().timers = (stat().timers || 0) + 1; pomoCount++; gain(10); refresh(); }
    if (pomo) toast(tmBreak ? "おつかれさま！5分休憩しましょう" : "休憩おわり。集中を始めましょう", false);
    tmTick();
  }
}
function beep() {
  try {
    for (let i = 0; i < 3; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.4;
      o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.start(t); o.stop(t + 0.3);
    }
  } catch {}
}
function openTimer() { tmPresets(); tmTick(); $("timer").showModal(); }
$("tmPre").addEventListener("click", e => {
  const m = Number(e.target.dataset.tm);
  if (!m) return;
  tmLen = m * 60000; tmEnd = null; tmRest = null; clearInterval(tmLoop);
  tmPresets(); tmTick();
});
$("tmGo").addEventListener("click", () => {
  // 音はユーザーが押したときでないと準備できない（iPhone の制限）
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
  if (tmEnd) { tmRest = tmEnd - Date.now(); tmEnd = null; clearInterval(tmLoop); }
  else { tmEnd = Date.now() + (tmRest || tmLen); tmRest = null; clearInterval(tmLoop); tmLoop = setInterval(tmTick, 250); }
  tmTick();
});
$("tmReset").addEventListener("click", () => { tmEnd = null; tmRest = null; tmBreak = false; pomoCount = 0; clearInterval(tmLoop); tmTick(); });
$("tmPomo").addEventListener("click", () => { pomo = !pomo; tmTick(); });
$("tmClose").addEventListener("click", () => $("timer").close());

// ===== まとめて入力 =====
// 1行を読み取る：「9:00-10:00 数学」「10:10 英語 45分」「13:00 部活」
function parseLine(line) {
  line = line.replace(/[０-９：]/g, c => c === "：" ? ":" : String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).trim(); // 全角→半角
  const m = line.match(/^(\d{1,2}):(\d{2})(?:\s*[-~〜ー－]\s*(\d{1,2}):(\d{2}))?\s+(.+?)(?:\s+(\d+)\s*分)?$/);
  if (!m) return null;
  const s = Number(m[1]) * 60 + Number(m[2]);
  const e = m[3] ? Number(m[3]) * 60 + Number(m[4]) : m[6] ? s + Number(m[6]) : null;
  return { start: s, end: e === 0 && s > 0 ? 1440 : e, title: m[5].slice(0, 100) };
}
function bulkItems() {
  const lines = $("bulkText").value.split("\n").map(l => l.trim()).filter(Boolean);
  const rows = lines.map(l => ({ line: l, it: parseLine(l) }));
  const ok = rows.filter(r => r.it).map(r => r.it);
  ok.forEach((it, i) => { if (it.end === null) it.end = Math.min(i + 1 < ok.length && ok[i + 1].start > it.start ? ok[i + 1].start : it.start + 30, 1440); });
  const H2 = history(), taken = [...items];
  for (const r of rows) {
    if (!r.it) { r.err = "読み取れません"; continue; }
    const it = r.it;
    if (it.start >= 1440 || it.end <= it.start) r.err = "時刻がおかしい";
    else if (taken.some(x => it.start < x.end && x.start < it.end)) r.err = "ほかの予定と重なる";
    else {
      it.color = H2[it.title] ? H2[it.title].color : PALETTE[(items.length + taken.length) % PALETTE.length];
      taken.push(it);
    }
  }
  return rows;
}
function drawBulk() {
  $("bulkPrev").innerHTML = bulkItems().map(r => r.err
    ? `<li class="bad">× ${esc(r.line)}（${r.err}）</li>`
    : `<li><span class="tm">${toHHMM(r.it.start)}〜${toHHMM(r.it.end)}</span><span>${esc(r.it.title)}</span></li>`).join("");
}
function openBulk() { $("bulkText").value = ""; drawBulk(); $("bulk").showModal(); }
$("bulkBtn").addEventListener("click", openBulk);
$("bulkText").addEventListener("input", drawBulk);
$("bulkCancel").addEventListener("click", () => $("bulk").close());
$("bulkAdd").addEventListener("click", () => {
  const good = bulkItems().filter(r => !r.err).map(r => r.it);
  if (!good.length) return;
  snap();
  for (const it of good) items.push({ id: newId(), title: it.title, start: it.start, end: it.end, color: it.color, note: "", done: false });
  $("bulk").close();
  render();
  toast(`${good.length}件を追加しました`);
});

// ===== この日の予定を送る =====
$("shareBtn").addEventListener("click", () => {
  const text = `${dayLabel(cur)}の予定\n` + (items.map(it => `${it.done ? "✓" : "・"} ${toHHMM(it.start)}〜${toHHMM(it.end)} ${it.title}${it.note ? "（" + it.note + "）" : ""}`).join("\n") || "予定はありません");
  // スマホなら共有メニュー（LINE など）、使えなければコピー
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else navigator.clipboard.writeText(text).then(() => toast("コピーしました", false)).catch(() => toast("コピーできませんでした", false));
});

// ===== カレンダーへ書き出し（.ics ファイル） =====
// iCalendar という決まった形式の文字列を作る。1行ずつ "\r\n" で区切るのが決まり
function icsText(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
function icsTime(key, min) {
  const k = min >= 1440 ? shift(key, 1) : key, m = min % 1440;
  return k.replace(/-/g, "") + "T" + pad(Math.floor(m / 60)) + pad(m % 60) + "00";
}
function makeIcs() {
  const d = new Date(), stamp = d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00Z";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//schedule-app//JP", "CALSCALE:GREGORIAN"];
  for (const it of items) {
    lines.push("BEGIN:VEVENT", `UID:${cur}-${it.id}@schedule-app`, `DTSTAMP:${stamp}`,
      `DTSTART:${icsTime(cur, it.start)}`, `DTEND:${icsTime(cur, it.end)}`, `SUMMARY:${icsText(it.title)}`);
    if (it.note) lines.push(`DESCRIPTION:${icsText(it.note)}`);
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(it.title)}`, `TRIGGER:-PT${settings.pre}M`, "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
$("icsBtn").addEventListener("click", () => {
  if (!items.length) return toast("この日には予定がありません", false);
  const file = new File([makeIcs()], `schedule-${cur}.ics`, { type: "text/calendar" });
  // スマホなら共有メニューからカレンダーへ。できなければファイルとして保存
  if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(() => {});
  else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast("ファイルを保存しました。開くとカレンダーに追加できます", false);
  }
});

// ===== スワイプで日付を切り替え =====
let sx = null, sy = 0;
document.querySelector("main").addEventListener("touchstart", e => {
  if (tab !== "plan" || e.target.closest("input, textarea, svg")) { sx = null; return; } // 入力中や円グラフの上では切り替えない
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
}, { passive: true });
document.querySelector("main").addEventListener("touchend", e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  sx = null;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 50) show(shift(cur, dx < 0 ? 1 : -1)); // 左へなぞる＝次の日
}, { passive: true });

// ===== 開始時刻のお知らせ =====
let lastAlert = nowMin(); // 前回調べた時刻（開いた瞬間より前の予定は知らせない）
function checkAlerts() {
  const n = nowMin();
  if (n < lastAlert) lastAlert = -1; // 日付が変わった
  if (settings.alerts) for (const it of days[today] || []) {
    const at = it.start - settings.pre; // 知らせる時刻
    if (!it.done && at > lastAlert && at <= n) {
      const text = (settings.pre ? `あと${settings.pre}分で「${it.title}」` : `「${it.title}」の時間です`) + `（${toHHMM(it.start)}〜${toHHMM(it.end)}）`;
      toast(text, false);
      if (settings.sound) beep();
      navigator.vibrate?.(200);
      if (window.Notification && Notification.permission === "granted")
        navigator.serviceWorker?.ready.then(r => r.showNotification("予定の時間です", { body: text, icon: "icon-192.png", tag: "start" })).catch(() => {});
    }
  }
  lastAlert = n;
}
function drawThemes() {
  const l = lvl(game.xp);
  $("themes").innerHTML = THEMES.map(([n, need, c]) => `<button type="button" data-theme="${c}" style="background:${c}"
    ${l < need ? "disabled" : ""} aria-pressed="${settings.theme === c}">${l < need ? `Lv.${need}` : n}</button>`).join("");
}
$("themes").addEventListener("click", e => {
  const c = e.target.dataset.theme;
  if (!c || e.target.disabled) return;
  settings.theme = c; put(SET_KEY, settings); applyTheme(); drawThemes();
});
function drawSettings() {
  drawThemes();
  $("setAlert").textContent = settings.alerts ? "オン" : "オフ";
  $("setAlert").setAttribute("aria-pressed", settings.alerts);
  $("setSound").textContent = settings.sound ? "オン" : "オフ";
  $("setSound").setAttribute("aria-pressed", settings.sound);
  $("setPre").innerHTML = [0, 5, 10].map(m => `<button type="button" data-pre="${m}" aria-pressed="${settings.pre === m}">${m ? m + "分前" : "ちょうど"}</button>`).join("");
  const p = window.Notification ? Notification.permission : "none";
  $("notifyBtn").hidden = p !== "default";
}
$("setAlert").addEventListener("click", () => { settings.alerts = !settings.alerts; put(SET_KEY, settings); drawSettings(); });
$("setPre").addEventListener("click", e => {
  const m = e.target.dataset.pre;
  if (m === undefined) return;
  settings.pre = Number(m); put(SET_KEY, settings); drawSettings();
});
$("setSound").addEventListener("click", () => { settings.sound = !settings.sound; put(SET_KEY, settings); drawSettings(); });
$("notifyBtn").addEventListener("click", () => {
  Notification.requestPermission().then(p => { menuMsg(p === "granted" ? "通知を許可しました" : "通知は許可されませんでした"); drawSettings(); });
});
// 音はユーザーが画面に触れたときにしか準備できないので、最初のタッチで準備しておく
addEventListener("pointerdown", () => {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
}, { once: true });

// ===== タブ =====
let tab = "plan";
function setTab(t) {
  tab = t;
  document.querySelector("main").dataset.tab = t;
  for (const b of $("tabs").children) b.setAttribute("aria-selected", b.dataset.t === t);
  $("fab").hidden = t !== "plan";
  scrollTo(0, 0);
}
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (b) setTab(b.dataset.t); });

// ===== カテゴリ別の時間と週の目標 =====
function weekMinutes() {
  const m = Array(8).fill(0);
  for (let k = weekStart(); k <= today; k = shift(k, 1))
    for (const it of days[k] || []) if (it.done) m[catOf(it)] += it.end - it.start;
  return m;
}
function drawCats() {
  const m = weekMinutes(), max = Math.max(60, ...m);
  $("weekRange").textContent = dayLabel(weekStart()) + "〜";
  $("catStats").innerHTML = settings.cats.map((n, i) => {
    const g = settings.goals[i] * 60;
    if (!m[i] && !g) return "";
    const pct = g ? Math.min(m[i] / g, 1) * 100 : m[i] / max * 100;
    return `<li class="${g && m[i] >= g ? "ok" : ""}"><span class="ti" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(n)}</span>
      <div class="meter"><i style="width:${pct}%;background:${PALETTE[i]}"></i></div>
      <span class="r">${dur(m[i])}${g ? " / " + settings.goals[i] + "時間" : ""}</span></li>`;
  }).join("") || `<li class="sub" style="display:block">今週はまだ完了した予定がありません</li>`;
}
function checkGoals() {
  const m = weekMinutes(), wk = weekStart(), got = game.goalDone[wk] = game.goalDone[wk] || [];
  settings.goals.forEach((h, i) => {
    if (h > 0 && m[i] >= h * 60 && !got.includes(i)) {
      got.push(i); game.goalCount++;
      toast(`週の目標達成：${settings.cats[i]} ${h}時間 +100 XP`, false);
      gain(100); confetti();
    }
  });
}
function drawCatEdit() {
  $("catEdit").innerHTML = settings.cats.map((n, i) => `<div class="catEdit"><i style="background:${PALETTE[i]}"></i>
    <input type="text" data-cat="${i}" value="${esc(n)}" maxlength="10" aria-label="カテゴリ名">
    <input type="number" data-goal="${i}" value="${settings.goals[i]}" min="0" max="100" inputmode="numeric" aria-label="週の目標（時間）"></div>`).join("");
}
$("catEdit").addEventListener("change", e => {
  const { cat, goal } = e.target.dataset;
  if (cat) settings.cats[cat] = e.target.value.trim() || settings.cats[cat];
  if (goal) settings.goals[goal] = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
  put(SET_KEY, settings); drawColors(); refresh();
});

// ===== 先週のまとめ =====
function weekSum(ws) {
  const s = { done: 0, total: 0, xp: 0, days: 0, cm: Array(8).fill(0), best: null, moods: [] };
  for (let i = 0; i < 7; i++) {
    const k = shift(ws, i), r = archive[k];
    if (moods[k]) s.moods.push(moods[k]);
    if (!r) continue;
    s.done += r[0]; s.total += r[1]; s.xp += r[2];
    if (r[1]) s.days++;
    if (r[3]) r[3].forEach((m, j) => s.cm[j] += m);
    const score = r[1] ? r[0] / r[1] * 1000 + r[2] : -1; // 達成率が高い日、同じなら XP が多い日
    if (r[1] && (!s.best || score > s.best[1])) s.best = [k, score, r[0], r[1]];
  }
  return s;
}
function diff(a, b, unit = "") {
  if (!b) return "";
  const d = a - b;
  return d ? `<span class="${d > 0 ? "up" : "down"}">先々週より ${d > 0 ? "+" : "−"}${Math.abs(d)}${unit}</span>` : `<span class="sub" style="font-size:12px">先々週と同じ</span>`;
}
function openReport() {
  const ws = shift(weekStart(), -7), s = weekSum(ws), p = weekSum(shift(ws, -7));
  $("repTitle").textContent = `先週のまとめ（${dayLabel(ws)}〜${dayLabel(shift(ws, 6))}）`;
  if (!s.total && !s.xp) {
    $("repBody").innerHTML = `<p class="sub">先週の記録はまだありません。今週の分は、来週ここで見られます。</p>`;
  } else {
    const rate = s.total ? Math.round(s.done / s.total * 100) : 0, pr = p.total ? Math.round(p.done / p.total * 100) : 0;
    const max = Math.max(60, ...s.cm);
    const cats = settings.cats.map((n, i) => s.cm[i] ? `<li><span>${esc(n)}</span>
      <div class="meter"><i style="width:${s.cm[i] / max * 100}%;background:${PALETTE[i]}"></i></div><span class="r">${dur(s.cm[i])}</span></li>` : "").join("");
    const mood = s.moods.length ? (s.moods.reduce((a, b) => a + b, 0) / s.moods.length).toFixed(1) : "—";
    $("repBody").innerHTML = `<div class="big3">
        <div><b>${s.done}</b><span class="sub">完了した予定</span>${diff(s.done, p.done, "件")}</div>
        <div><b>${rate}%</b><span class="sub">達成率</span>${diff(rate, pr, "%")}</div>
        <div><b>+${s.xp}</b><span class="sub">XP</span>${diff(s.xp, p.xp)}</div></div>
      <div class="sub">記録した日 ${s.days}日・平均満足度 ${mood}</div>
      ${s.best ? `<p style="margin:8px 0">いちばん良かった日：<b>${dayLabel(s.best[0])}</b>（${s.best[2]}/${s.best[3]} 完了）</p>` : ""}
      ${cats ? `<div class="sub" style="font-weight:600">カテゴリ別の時間</div><ul class="cats">${cats}</ul>` : ""}`;
  }
  $("report").showModal();
}
$("reportBtn").addEventListener("click", openReport);
$("repClose").addEventListener("click", () => $("report").close());

// ===== 今日の満足度 =====
const MOOD_LABELS = ["1 残念", "2", "3 ふつう", "4", "5 最高"];
function drawMood() {
  $("mood").innerHTML = MOOD_LABELS.map((l, i) => `<button type="button" data-mood="${i + 1}" aria-pressed="${moods[cur] === i + 1}">${l}</button>`).join("");
}
$("mood").addEventListener("click", e => {
  const v = Number(e.target.dataset.mood);
  if (!v || cur > today) return;
  const first = !moods[cur];
  moods[cur] = v;
  const limit = shift(today, -400);
  for (const k of Object.keys(moods)) if (k < limit) delete moods[k];
  put(MOOD_KEY, moods);
  if (first) gain(5, e.target);
  refresh();
});

// ===== 達成カレンダー =====
function drawCal() {
  const weeks = 18, first = shift(today, -(weeks * 7 - 1));
  const start = shift(first, -dow(first)); // 日曜日から始める（縦が日〜土）
  let html = "", k = start;
  while (k <= today) {
    const r = archive[k], rate = r && r[1] ? r[0] / r[1] : 0;
    const lv = !r || !r[1] ? 0 : rate >= 1 ? 4 : rate >= 0.8 ? 3 : rate >= 0.5 ? 2 : 1;
    html += `<button class="${lv ? "l" + lv : ""} ${k === today ? "today" : ""}" data-cal="${k}" aria-label="${dayLabel(k)}"></button>`;
    k = shift(k, 1);
  }
  $("cal").innerHTML = html;
  $("cal").scrollLeft = $("cal").scrollWidth;
  $("calSpan").textContent = `${dayLabel(start)}〜`;
  const ks = Object.keys(archive).filter(d => archive[d][1]).sort();
  $("stDays").textContent = ks.length + "日";
  $("stRate").textContent = ks.length ? Math.round(ks.reduce((a, d) => a + archive[d][0] / archive[d][1], 0) / ks.length * 100) + "%" : "—";
  // 最長連続：達成率80%以上が続いた最長の日数
  let best = 0, run = 0, prev = null;
  for (const d of ks) {
    const ok = archive[d][0] / archive[d][1] >= 0.8;
    run = ok ? (prev && shift(prev, 1) === d ? run + 1 : 1) : 0;
    prev = ok ? d : null;
    best = Math.max(best, run);
  }
  $("stBest").textContent = best + "日";
}
$("cal").addEventListener("click", e => {
  const k = e.target.dataset.cal;
  if (!k) return;
  const r = archive[k];
  $("calInfo").textContent = (r ? `${dayLabel(k)}：${r[0]}/${r[1]} 完了・+${r[2]} XP` : `${dayLabel(k)}：記録なし`) + (moods[k] ? `・満足度 ${moods[k]}` : "");
});

// どのフォームも、送信でページを読み込み直さない（Enter キー対策）
document.addEventListener("submit", e => e.preventDefault());

// 今から始める：今（5分単位で切り捨て）から、前回と同じ長さで入れる（次の予定の手前まで）
function startNow(title) {
  const n = nowMin();
  // 5分単位で切り捨て。ただし、もう終わった予定の終わりより前にはしない（重なり防止）
  const s = Math.max(Math.floor(n / 5) * 5, ...items.filter(x => x.start <= n).map(x => x.end));
  if (!title) return openSheet(null, s);
  const h = history()[title] || { color: PALETTE[0], len: 30 };
  const nx = items.find(x => x.start > s);
  const e = Math.min(s + h.len, nx ? nx.start : 1440);
  if (e <= s) return toast("すぐ後に予定があるので入れられません", false);
  snap();
  items.push({ id: newId(), title, start: s, end: e, color: h.color, note: "", done: false });
  render();
  toast(`「${title}」を ${toHHMM(s)}〜${toHHMM(e)} で始めました`);
}

// 円グラフの空いているところ → その時刻（15分単位）で追加
function addAtChart(e) {
  const r = $("chart").getBoundingClientRect(), k = 228 / r.width; // 画面の座標 → viewBox の座標
  const dx = (e.clientX - r.left) * k - 14 - 100, dy = (e.clientY - r.top) * k - 14 - 100;
  const d = Math.hypot(dx, dy);
  if (d < 55 || d > 104) return; // 輪の上だけ
  let a = Math.atan2(dy, dx) + Math.PI / 2; // 真上を 0 にする
  if (a < 0) a += Math.PI * 2;
  const m = Math.floor(a / (Math.PI * 2) * 1440 / 15) * 15;
  const inside = items.find(it => it.start <= m && m < it.end);
  openSheet(null, inside ? inside.end : m);
}

// ===== 日付の切り替え =====
$("prev").addEventListener("click", () => show(shift(cur, -1)));
$("next").addEventListener("click", () => show(shift(cur, 1)));
$("toToday").addEventListener("click", () => show(today));
$("day").addEventListener("change", e => { if (e.target.value) show(e.target.value); });
$("fab").addEventListener("click", () => openSheet(null));

// 30秒ごとに「今」を更新。日付が変わっていたら今日に合わせる
setInterval(() => {
  const t = dateKey(new Date());
  if (t !== today) { const wasToday = cur === today; today = t; days = load(); pruneNotes(); if (wasToday) cur = today; show(cur); }
  else refresh();
  checkAlerts();
}, 15000);

show(today);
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
  toast(`${WEEK[dow(today)]}曜日なので「${tplFor(today)}」を入れました`);
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
