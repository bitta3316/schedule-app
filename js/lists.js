// 分刻み予定表：毎日の習慣・やること・この日のメモ
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

// ===== 毎日の習慣 =====
let sureDel = null; // 削除ボタンを1回押した習慣の id（もう1回で削除）
function drawDot() {
  const n = habitsToday().filter(h => !h.log.includes(today)).length + todos.length;
  $("habitDot").textContent = n || "";
}
function drawHabits() {
  const n = habits.filter(h => h.log.includes(today)).length, all = habitsToday().length;
  $("habitCount").textContent = habits.length ? `今日 ${n}/${all}` : "";
  if (hEdit && document.activeElement?.id === "hEditIn") return; // 名前を直している間は描き直さない
  $("habitList").innerHTML = habits.map(h => {
    const st = hStreak(h);
    return `<li><label class="chk"><input type="checkbox" data-h="${h.id}" ${h.log.includes(today) ? "checked" : ""} aria-label="今日やった"></label>
      <span class="n">${hEdit === h.id ? `<input type="text" id="hEditIn" value="${esc(h.title)}" aria-label="習慣の名前を直す" autocomplete="off">`
        : `<button class="hname" data-hren="${h.id}" aria-label="${esc(h.title)}（タップで名前を直す）">${esc(h.title)}</button>`}${h7(h)}</span><span class="r">${st ? st + "日連続" : ""}${hOn(h, today) ? "" : "<br><small>今日は休み</small>"}</span>
      <button class="dw" data-hdw="${h.id}" aria-expanded="${dwOpen === h.id}" aria-label="やる曜日（今：${dwName(h)}）">${dwName(h)}</button>
      <button class="x ${sureDel === h.id ? "sure" : ""}" data-hdel="${h.id}">${sureDel === h.id ? "削除する" : "×"}</button>
      ${dwOpen === h.id ? `<div class="dwp" role="group" aria-label="やる曜日">
        ${DW_SETS.map(([d, n]) => `<button data-dset="${d || ""}" aria-pressed="${dwName(h) === n}">${n}</button>`).join("")}<span class="sep"></span>
        ${[...WEEK].map((w, i) => `<button data-dday="${i}" aria-pressed="${!h.dw || h.dw.includes(i)}">${w}</button>`).join("")}</div>` : ""}</li>`;
  }).join("") || `<li class="sub" style="border:0;display:block">毎日続けたいことを追加しましょう（今日の分をチェックします）。例をタップで追加：
    <div class="chips" style="margin-top:6px">${HABIT_EX.map(t => `<button data-hex="${t}">＋ ${t}</button>`).join("")}</div></li>`;
}
// この7日間（6日前〜今日）にやった日を ● 、やっていない日を ○ で並べる
function h7(h) {
  let dots = "", cnt = 0;
  const L = new Set(h.log);
  for (let i = 6; i >= 0; i--) {
    const k = shift(today, -i), on = L.has(k); cnt += on;
    dots += `<i class="${on ? "on" : hOn(h, k) ? "" : "off"}" title="${dayLabel(k)}"></i>`; // off：やらない曜日
  }
  return `<span class="h7" role="img" aria-label="この7日間で${cnt}日">${dots}</span>`;
}
// やる曜日：押すたびに 毎日 → 平日 → 土日 → 毎日 …
const DW_SETS = [[null, "毎日"], [[1, 2, 3, 4, 5], "平日"], [[0, 6], "土日"]];
// 名前：決まった組み合わせならその名前、ほかは「月水金」のように曜日を並べる
const dwName = h => (DW_SETS.find(([d]) => String(d) === String(h.dw || null)) || [0, h.dw.map(i => WEEK[i]).join("")])[1];
let hEdit = null; // 名前を直している習慣の id
let dwOpen = null; // 曜日を選ぶ欄を開いている習慣の id
const HABIT_EX = ["水を飲む", "ストレッチ", "読書10分", "日記", "12時までに寝る"];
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
  const { h, hdel, hex, hdw, dset, dday, hren } = e.target.closest("button,input")?.dataset || {};
  if (hren) { hEdit = Number(hren); drawHabits(); $("hEditIn").focus(); $("hEditIn").select(); return; }
  if (hdw) { dwOpen = dwOpen === Number(hdw) ? null : Number(hdw); drawHabits(); return; } // 曜日を選ぶ欄を開く・閉じる
  if (dset !== undefined || dday !== undefined) {
    const hb = habits.find(x => x.id === dwOpen);
    let dw = dset !== undefined ? (dset ? dset.split(",").map(Number) : null)
      : (() => { const s = new Set(hb.dw || [0, 1, 2, 3, 4, 5, 6]), d = Number(dday); s.has(d) ? s.delete(d) : s.add(d); return [...s].sort((a, b) => a - b); })();
    if (dw && (dw.length === 7 || !dw.length)) dw = null; // 全部・ゼロ → 毎日
    if (dw) hb.dw = dw; else delete hb.dw;
    saveHabits(); refresh(); return;
  }
  if (hex) { $("habitIn").value = hex; $("habitForm").requestSubmit(); return; }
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
// 終わりに「12/25」「12/25まで」と書いたら、しめきりとして読み取る
// 年は書かないので、今日より30日以上前になる日付は来年とみなす（12月に「1/10まで」と書いたとき）
// やることの書き方：「名前 60分 12/25まで」のように、終わりに かかる時間（○分・○時間・○時間○分）と しめきり を書ける（順番は自由）
function parseTodo(text) {
  let rest = text.trim(), due, len;
  for (let i = 0; i < 2; i++) {
    const m = rest.match(/\s+(?:(\d{1,2})時間(?:(\d{1,2})分)?|(\d{1,3})分)$/);
    if (m && len == null) {
      const v = m[3] ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2] || 0);
      if (v >= 5 && v <= 720) { len = Math.round(v / 5) * 5; rest = rest.slice(0, m.index).trim(); continue; }
    }
    const d = parseDue(rest);
    if (d.due && !due) { due = d.due; rest = d.title; continue; }
    break;
  }
  return { title: rest || text, ...(due ? { due } : {}), ...(len ? { len } : {}) };
}
function parseDue(text) {
  const m = text.match(/\s*(\d{1,2})\/(\d{1,2})\s*(まで)?$/);
  if (!m) return { title: text };
  const mo = Number(m[1]), d = Number(m[2]), y = Number(today.slice(0, 4));
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return { title: text };
  let due = `${y}-${pad(mo)}-${pad(d)}`;
  if (due < shift(today, -30)) due = `${y + 1}-${pad(mo)}-${pad(d)}`;
  const title = text.slice(0, m.index).trim();
  return title ? { title, due } : { title: text };
}
// しめきりまでの日数の表示（過ぎた・今日・明日は赤）
function dueText(due, len) {
  if (!due) return len ? `<span class="due">${dur(len)}</span>` : ""; // かかる時間だけ
  const n = Math.round((new Date(due) - new Date(today)) / 86400000);
  const t = n < 0 ? `${-n}日過ぎ` : n === 0 ? "今日まで" : n === 1 ? "明日まで" : `あと${n}日`;
  return `<span class="due ${n <= 1 ? "soon" : ""}">${len ? dur(len) + "・" : ""}${Number(due.slice(5, 7))}/${Number(due.slice(8))} ${t}</span>`;
}
// しめきりの近い順（しめきりなしは後ろ、その中は入れた順）
const sortTodos = () => todos.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
// 今日の今から24時までの空き時間（分）。予定の重なりは1回だけ数える
function freeLeft() {
  const from = Math.ceil(nowMin() / 5) * 5;
  let busy = 0, at = from;
  for (const it of [...(days[today] || [])].sort((a, b) => a.start - b.start)) {
    const s = Math.max(it.start, at), e = it.end;
    if (e > s) { busy += e - s; at = e; }
  }
  return Math.max(0, 1440 - from - busy);
}
let tEdit = null; // 直している途中のやることの id
// しめきりを「名前 M/D」の形の文字に戻す（直すときの入力欄用）
const todoText = t => t.title + (t.len ? ` ${t.len}分` : "") + (t.due ? ` ${Number(t.due.slice(5, 7))}/${Number(t.due.slice(8))}` : "");
function drawTodo() {
  const sum = todos.reduce((a, t) => a + (t.len || 0), 0); // 時間を書いたやることの合計
  $("todoCount").textContent = todos.length ? todos.length + "件" + (sum ? `・${dur(sum)}` : "") : "";
  if (tEdit && document.activeElement?.id === "tEditIn") return; // 入力中は描き直さない
  $("todoList").innerHTML = todos.map(t => t.id === tEdit
    ? `<li class="tedit"><input type="text" id="tEditIn" value="${esc(todoText(t))}" aria-label="やることを直す（終わりに ○分 でかかる時間、M/D でしめきり）" autocomplete="off">
      <button data-tsave="${t.id}">保存</button><button data-tdel="${t.id}" class="del">削除</button></li>`
    : `<li><button class="n tname" data-tedit="${t.id}" aria-label="${esc(t.title)}（タップで直す）">${esc(t.title)}${dueText(t.due, t.len)}</button>
    <button data-plan="${t.id}">時間を決める</button>
    <button data-tdone="${t.id}" aria-label="完了">✓</button></li>`).join("")
    + (todos.length ? `<li style="border:0"><button id="todoAuto" style="width:100%">今日の空き時間に全部入れる（時間を書いていないものは30分）</button>
      <div class="sub" style="text-align:center">今日これからの空き：${dur(freeLeft())}</div></li>` : "");
}
// やることを、今からの空き時間に順番に入れる（名前から色とカテゴリを決める・取り消せる）
function autoTodos() {
  if (cur !== today) show(today);
  const H = pastTitles(), from = Math.ceil(nowMin() / 5) * 5;
  snap();
  undo.todos = todos.map(t => ({ ...t }));
  let n = 0;
  for (const t of [...todos]) {
    const len = t.len || H[t.title]?.len || 30, s = freeSlot(from, len, items); // 毎回「今」から探すので、前のすき間も使える
    if (s === null) continue; // 入らないものは残して、次の（短い）ものを試す
    const g = guessCat(t.title);
    items.push({ id: newId(), title: t.title, start: s, end: s + len, color: H[t.title]?.color || PALETTE[g >= 0 ? g : 7], note: "", done: false });
    todos = todos.filter(x => x !== t);
    n++;
  }
  put(TODO_KEY, todos);
  render();
  toast(n ? `やること${n}件を今日の空き時間に入れました${todos.length ? `（入りきらない${todos.length}件は残しています）` : ""}` : "今日はもう空き時間がありません", !!n);
}
$("todoList").addEventListener("click", e => { if (e.target.id === "todoAuto") autoTodos(); });
$("todoForm").addEventListener("submit", e => {
  e.preventDefault();
  const t = $("todoIn").value.trim();
  if (!t) return;
  todos.push({ id: newId(), ...parseTodo(t.slice(0, 100)) });
  sortTodos(); put(TODO_KEY, todos);
  $("todoIn").value = "";
  drawTodo(); drawNow(); // しめきりが近ければ「今の予定」の欄にも出す
});
$("todoList").addEventListener("click", e => {
  const { plan, tdone, tedit, tsave, tdel } = e.target.closest("button")?.dataset || {};
  if (tedit) { tEdit = Number(tedit); drawTodo(); $("tEditIn").focus(); return; }
  if (tsave) return saveTodoEdit();
  if (tdel) { // 完了にせずに消す（XP なし・取り消せる）
    const t = todos.find(x => x.id === Number(tdel));
    snap(); undo.todos = todos.map(x => ({ ...x }));
    todos = todos.filter(x => x !== t); tEdit = null; put(TODO_KEY, todos); render();
    toast(`「${t.title}」を消しました`);
    return;
  }
  if (tdone) {
    const t = todos.find(x => x.id === Number(tdone));
    todos = todos.filter(x => x !== t); put(TODO_KEY, todos); drawTodo();
    toast(`「${t.title}」を完了にしました`, false);
    game.todoDone++; stat().todos = (stat().todos || 0) + 1; gain(5, e.target); refresh();
  } else if (plan) planTodoAt(Number(plan));
});
// やることの「時間を決める」：今からの空き時間で入力シートを開く
function planTodoAt(id) {
  const t = todos.find(x => x.id === id);
  if (!t) return;
  const base = cur === today ? Math.ceil(nowMin() / 5) * 5 : 540;
  const len = t.len || pastTitles()[t.title]?.len || 30;
  const s = firstGap(base, len) ?? firstGap(0, 5) ?? 0;
  openSheet(null, s);
  planTodo = t.id;
  $("title").value = t.title;
  $("title").dispatchEvent(new Event("input")); // 名前の候補から色と長さを入れる
  if (t.len) { $("end").value = toInput(Math.min(s + t.len, 1440)); drawActHint(H[t.title]); } // 書いておいた時間を優先
}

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

// 直したやることを保存する（「名前 M/D」でしめきりも直せる・日付を消せばしめきりなし）
function saveTodoEdit() {
  const t = todos.find(x => x.id === tEdit), v = $("tEditIn").value.trim();
  tEdit = null;
  if (t && v) {
    const { title, due, len } = parseTodo(v.slice(0, 100));
    t.title = title;
    if (due) t.due = due; else delete t.due;
    if (len) t.len = len; else delete t.len;
    sortTodos(); put(TODO_KEY, todos);
  }
  drawTodo(); drawNow();
}
$("todoList").addEventListener("keydown", e => {
  if (e.target.id !== "tEditIn" || e.isComposing) return; // 日本語の変換中の Enter は使わない
  if (e.key === "Enter") { e.preventDefault(); saveTodoEdit(); }
  else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); tEdit = null; drawTodo(); }
});

// 習慣の名前を直す：Enter かほかの所を押すと保存、Escape でやめる
function saveHabitName(keep) {
  const hb = habits.find(x => x.id === hEdit), v = $("hEditIn")?.value.trim();
  hEdit = null;
  if (keep && hb && v) { hb.title = v.slice(0, 100); saveHabits(); }
  drawHabits();
}
$("habitList").addEventListener("keydown", e => {
  if (e.target.id !== "hEditIn" || e.isComposing) return;
  if (e.key === "Enter") { e.preventDefault(); saveHabitName(true); }
  else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); saveHabitName(false); }
});
$("habitList").addEventListener("focusout", e => { if (e.target.id === "hEditIn" && hEdit) saveHabitName(true); });
