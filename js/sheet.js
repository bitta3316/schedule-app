// 分刻み予定表：予定の入力シート（追加・編集・ずらす・複製・くり返し・次の日へ）
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

// 過去に使った予定名 → 最後に使ったときの色と長さ・チェック項目（「□教科書 □ノート」の形。メモの部分は入れない）
function pastTitles() {
  const h = {};
  const subs = x => subOf(x.note).list.map(y => "□" + y.t).join(" ");
  for (const n of Object.keys(templates)) for (const x of templates[n]) h[x.title] = { color: x.color, len: x.end - x.start, sub: subs(x) };
  for (const k of Object.keys(days).sort()) for (const x of days[k]) {
    // 実際にかかった時間（始めた時刻か予定の開始 〜 チェックした時刻）。おかしな値は使わない
    const act = x.done && x.doneAt != null ? x.doneAt - (x.as ?? x.start) : null;
    const acts = [...(h[x.title]?.acts || []), ...(act > 0 && act < 1440 ? [act] : [])].slice(-5); // 新しい5回分
    h[x.title] = { color: x.color, len: x.end - x.start, n: (h[x.title]?.n || 0) + 1, sub: subs(x) || h[x.title]?.sub || "", acts };
  }
  return h;
}
let autoNote = ""; // 名前から自動で入れたメモ（名前を変えたら入れ直してよい）
let H = {};
let colorTouched = false; // 自分で色を選んだら、名前からの推測で上書きしない
let planTodo = null; // 「時間を決める」で開いたやることの id

// ===== 入力シート =====
function pickColor(c) {
  color = c;
  $("catName").textContent = "カテゴリ：" + settings.cats[catOf({ color: c })];
  for (const b of $("colors").children) b.setAttribute("aria-pressed", b.dataset.c === c);
}
// ===== 時刻ピッカー =====
// 「9:5」「0930」「930」「9」などを "09:30" の形に直す。読めなければ ""
function normTime(v) {
  const t = String(v).replace(/[０-９：]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).trim();
  let m = t.match(/^(\d{1,2})[:時](\d{1,2})分?$/) || t.match(/^(\d{1,2})(\d{2})$/) || t.match(/^(\d{1,2})時?$/);
  if (!m) return "";
  const h = Number(m[1]), mi = Number(m[2] || 0);
  return h < 24 && mi < 60 ? pad(h) + ":" + pad(mi) : "";
}
let tpFor = null; // ピッカーで変えている入力欄の id
function drawTp() {
  const v = normTime($(tpFor).value) || "09:00", [h, m] = v.split(":").map(Number);
  $("tp").innerHTML = `<div class="sub">${tpFor === "start" ? "開始" : "終了"}：時</div>
    <div class="tpg h">${Array.from({ length: 24 }, (_, i) => `<button type="button" data-pkh="${i}" aria-pressed="${i === h}">${i}</button>`).join("")}</div>
    <div class="sub">分</div>
    <div class="tpg m">${Array.from({ length: 12 }, (_, i) => `<button type="button" data-pkm="${i * 5}" aria-pressed="${i * 5 === m}">${pad(i * 5)}</button>`).join("")}</div>
    <div class="tpa"><button type="button" data-pkd="-1">−1分</button><button type="button" data-pkd="1">＋1分</button><button type="button" data-pkclose>決定</button></div>`;
}
for (const id of ["start", "end"]) {
  $(id).addEventListener("focus", () => { tpFor = id; drawTp(); $("tp").hidden = false; });
  $(id).addEventListener("change", () => { const v = normTime($(id).value); if (v) $(id).value = v; });
}
$("title").addEventListener("focus", () => { $("tp").hidden = true; });
$("tp").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || !tpFor) return;
  if (b.dataset.pkclose !== undefined) { $("tp").hidden = true; return; }
  let [h, m] = (normTime($(tpFor).value) || "09:00").split(":").map(Number);
  if (b.dataset.pkh) h = Number(b.dataset.pkh);
  if (b.dataset.pkm) m = Number(b.dataset.pkm);
  if (b.dataset.pkd) { const t = (h * 60 + m + Number(b.dataset.pkd) + 1440) % 1440; h = Math.floor(t / 60); m = t % 60; }
  $(tpFor).value = pad(h) + ":" + pad(m);
  drawTp();
});

function openSheet(it, start) {
  $("tp").hidden = true;
  editId = it ? it.id : null;
  planTodo = null;
  colorTouched = false;
  $("dlgTitle").textContent = it ? "予定を編集" : "予定を追加";
  $("del").hidden = !it;
  $("shiftBox").hidden = !it;
  $("moveBtn").hidden = !it || it.done;
  if (it) drawRepBox(it);
  $("fitBtn").hidden = !(it && it.as != null && it.doneAt != null && it.doneAt > it.as);
  H = pastTitles();
  $("hist").innerHTML = Object.keys(H).map(t => `<option value="${esc(t)}">`).join("");
  // よく使う予定（使った回数の多い順に6つ）：タップで名前・色・長さが入る
  const fav = Object.keys(H).filter(t => H[t].n).sort((a, b) => H[b].n - H[a].n).slice(0, 6);
  $("favs").hidden = !!it || !fav.length;
  $("favs").innerHTML = fav.map(t => `<button type="button" data-fav="${esc(t)}"><span class="dot" style="background:${H[t].color}"></span>${esc(t)}</button>`).join("");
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
  $("itemNote").value = it && it.note || ""; autoNote = "";
  $("start").value = toInput(s);
  $("end").value = toInput(e);
  pickColor(it ? it.color : PALETTE[7]); // 名前が決まるまでは「その他」
  drawActHint(H[$("title").value]);
  $("dlg").showModal();
  if (!it) $("title").focus();
}

$("lens").innerHTML = LENGTHS.map(m => `<button type="button" data-len="${m}">${dur(m)}</button>`).join("");
function drawColors() {
  // 色とカテゴリ名を並べて、どの色が何のカテゴリか分かるようにする
  $("colors").innerHTML = PALETTE.map((c, i) => `<button type="button" data-c="${c}"><i style="background:${c}"></i>${esc(settings.cats[i])}</button>`).join("");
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
  const t = $("title").value.trim(), h = H[t];
  if (editId) return;
  // メモが空か、前に自動で入れたままなら、前回のチェック項目（持ち物など）を入れる
  const nt = $("itemNote");
  if (nt.value === autoNote) { nt.value = autoNote = h?.sub || ""; }
  if (!h) { if (colorTouched) return; const g = guessCat(t); pickColor(PALETTE[g >= 0 ? g : 7]); return; }
  if (!$("start").value) return;
  pickColor(h.color);
  $("end").value = toInput(Math.min(toMin($("start").value) + h.len, 1440));
});

$("favs").addEventListener("click", e => {
  const b = e.target.closest("[data-fav]");
  if (!b) return;
  $("title").value = b.dataset.fav;
  $("title").dispatchEvent(new Event("input"));
});

// くり返し：この予定（名前・時刻・曜日が同じ）を毎週入れる／やめる
function repsOf(it) { return (settings.reps || []).filter(r => r.title === it.title && r.start === it.start); }
function drawRepBox(it) {
  const rs = repsOf(it), w = dow(cur);
  $("repBox").innerHTML = rs.length
    ? `<button type="button" data-rep="stop" style="width:100%">くり返しをやめる（毎週${rs.map(r => WEEK[r.dow]).join("・")}）</button>`
      + (holOff() && rs.some(r => r.dow >= 1 && r.dow <= 5) // 祝日はお休みのとき：この予定だけ祝日にも入れるか
        ? `<div class="toggle"><span>祝日にも入れる</span><button type="button" data-rep="hol" aria-pressed="${rs.every(r => r.hol)}">${rs.every(r => r.hol) ? "オン" : "オフ"}</button></div>` : "")
    : `<div class="sub">くり返す</div><div class="chips"><button type="button" data-rep="${w}">毎週${WEEK[w]}曜日</button>
       <button type="button" data-rep="1,2,3,4,5">平日（月〜金）</button><button type="button" data-rep="0,1,2,3,4,5,6">毎日</button></div>`;
}
$("repBox").addEventListener("click", e => {
  const v = e.target.closest("[data-rep]")?.dataset.rep;
  if (!v) return;
  const it = items.find(x => x.id === editId), rs = repsOf(it);
  let msg;
  if (v === "hol") { // この予定のくり返しだけ、祝日にも入れる・入れない
    const on = !rs.every(r => r.hol);
    for (const r of rs) if (on) r.hol = true; else delete r.hol;
    put(SET_KEY, settings); drawRepBox(it);
    toast(`「${it.title}」を祝日に${on ? "も入れます" : "は入れません"}`, false);
    return;
  }
  if (v === "stop") {
    settings.reps = settings.reps.filter(r => !rs.includes(r));
    msg = `「${it.title}」のくり返しをやめました（入っている予定はそのまま）`;
  } else {
    const ds = v.split(",").map(Number);
    for (const d of ds) (settings.reps ||= []).push({ title: it.title, start: it.start, end: it.end, color: it.color, dow: d });
    // これから先の同じ曜日（もう開いた日も含めて）に入れ直せるよう、記録を消す
    for (const d of Object.keys(repDone)) if (d > cur && ds.includes(dow(d))) delete repDone[d];
    put(REP_KEY, repDone);
    for (let i = 1; i <= 7; i++) applyReps(shift(today, i));
    msg = `「${it.title}」を${ds.length === 7 ? "毎日" : ds.length === 5 ? "平日（月〜金）" : `毎週${WEEK[ds[0]]}曜日`} ${toHHMM(it.start)} にくり返します`;
  }
  put(SET_KEY, settings);
  $("dlg").close();
  render();
  toast(msg, false);
});

// 次の日に移す：同じ時刻があいていればそこ、なければその後（それもなければ朝から）の空きへ
$("moveBtn").addEventListener("click", () => {
  const msg = moveToNext(items.find(x => x.id === editId));
  if (msg) $("msg").textContent = msg;
});
// うまくいけば何も返さない。できないときは、その理由を返す
function moveToNext(it) {
  const len = it.end - it.start, t = shift(cur, 1), tm = days[t] || [];
  const s = freeSlot(it.start, len, tm) ?? freeSlot(0, len, tm);
  if (s === null) return "次の日にあいている時間がありません";
  snap();
  undo.other = { key: t, items: tm.map(x => ({ ...x })) };
  items = items.filter(x => x !== it);
  days[t] = [...tm, { id: newId(), title: it.title, start: s, end: s + len, color: it.color, note: it.note, done: false }];
  if ($("dlg").open) $("dlg").close();
  render();
  toast(`「${it.title}」を ${dayLabel(t)} ${toHHMM(s)} に移しました`);
}

// 複製：同じ長さで、この予定のすぐ後に入れる
$("dupBtn").addEventListener("click", () => {
  const it = items.find(x => x.id === editId), len = it.end - it.start, s = it.end, e = s + len;
  if (e > 1440 || items.some(x => s < x.end && x.start < e)) { $("msg").textContent = "すぐ後があいていないので、複製できません"; return; }
  snap();
  items.push({ ...it, id: newId(), start: s, end: e, done: false, xp: undefined, ontime: undefined, doneAt: undefined, as: undefined, pe: undefined });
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
$("colors").addEventListener("click", e => { if (e.target.dataset.c) { pickColor(e.target.dataset.c); colorTouched = true; } });
$("cancel").addEventListener("click", () => $("dlg").close());
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) $("dlg").close(); }); // 外側をタップで閉じる

// s 以降で、長さ len が入るいちばん早い開始時刻（候補：s と、ほかの予定の終わり）。なければ null
// others：調べる日の予定（省略すると、今の日の「編集中以外」の予定）
function freeSlot(s, len, others = items.filter(x => x.id !== editId)) {
  const cands = [s, ...others.map(x => x.end).filter(t => t > s)].sort((a, b) => a - b);
  return cands.find(t => t + len <= 1440 && !others.some(x => t < x.end && x.start < t + len)) ?? null;
}
$("msg").addEventListener("click", e => {
  if (e.target.id !== "toFree") return;
  $("start").value = toInput(Number(e.target.dataset.s));
  $("end").value = toInput(Number(e.target.dataset.e));
  $("form").requestSubmit();
});
// 日をまたぐ予定（例：睡眠 23:00〜7:00）は、この日の 23:00〜24:00 と次の日の 0:00〜7:00 に分けて入れる
function splitOvernight(title, s, en) {
  const t = shift(cur, 1), tm = days[t] || [];
  const a = items.find(x => s < x.end && x.start < 1440), b = tm.find(x => x.start < en);
  if (a || b) { $("msg").textContent = `日をまたぐ予定です。${a ? `この日の「${a.title}」` : `次の日の「${b.title}」`}と重なるので入れられません`; return; }
  snap();
  undo.other = { key: t, items: tm.map(x => ({ ...x })) };
  const note = $("itemNote").value.trim().slice(0, 200);
  items.push({ id: newId(), title, start: s, end: 1440, color, note, done: false });
  days[t] = [...tm, { id: newId(), title, start: 0, end: en, color, note, done: false }];
  $("dlg").close();
  render();
  toast(`日をまたぐので、${toHHMM(s)}〜24:00 と 次の日 0:00〜${toHHMM(en)} に分けて入れました`);
}
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("title").value.trim();
  const sv = normTime($("start").value), ev = normTime($("end").value);
  if (!sv || !ev) { $("msg").textContent = "時刻は「9:30」のように入れてください"; return; }
  $("start").value = sv; $("end").value = ev;
  const s = toMin(sv);
  let en = toMin(ev);
  if (en === 0 && s > 0) en = 1440; // 終了 0:00 は「24:00」とみなす
  if (!title) { $("msg").textContent = "予定の名前を入れてください"; return; }
  if (en < s && !editId) return splitOvernight(title, s, en);
  if (en <= s) { $("msg").textContent = "終了は開始より後にしてください"; return; }
  const hit = items.find(it => it.id !== editId && s < it.end && it.start < en);
  if (hit) {
    const f = freeSlot(s, en - s);
    $("msg").innerHTML = `「${esc(hit.title)}」（${toHHMM(hit.start)}〜${toHHMM(hit.end)}）と重なっています` +
      (f !== null ? `<br><button type="button" id="toFree" data-s="${f}" data-e="${f + en - s}">空いている ${toHHMM(f)}〜${toHHMM(f + en - s)} に入れる</button>` : "");
    return;
  }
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

// メモ欄のカーソル位置に「□」を入れる（スマホで□を打つのは手間なので）
$("boxBtn").addEventListener("click", () => {
  const n = $("itemNote"), p = n.selectionStart ?? n.value.length;
  const add = (p && n.value[p - 1] !== " " ? " " : "") + "□";
  n.value = n.value.slice(0, p) + add + n.value.slice(p);
  n.focus(); n.setSelectionRange(p + add.length, p + add.length);
});

// 前回までに実際にかかった時間（平均）を見せて、その長さにもできるようにする（見積もりの練習）
function drawActHint(h) {
  const a = h?.acts || [];
  if (!a.length) { $("actHint").innerHTML = ""; return; }
  const avg = Math.round(a.reduce((x, y) => x + y, 0) / a.length / 5) * 5 || 5;
  const s = toMin($("start").value), e = toMin($("end").value); // 空欄なら NaN
  const now = e > s ? e - s : null;
  $("actHint").innerHTML = `実際にかかった時間：平均 ${dur(avg)}（最近${a.length}回）` +
    (now !== avg && s >= 0 ? ` <button type="button" class="mini" data-avg="${avg}">${dur(avg)}にする</button>` : "");
}
$("actHint").addEventListener("click", e => {
  const b = e.target.closest("[data-avg]");
  if (!b) return;
  $("end").value = toInput(Math.min(toMin($("start").value) + Number(b.dataset.avg), 1440));
  b.remove();
});
// 名前が変わったら（上の「前回の色と長さを入れる」のあとで）ヒントを出し直す
$("title").addEventListener("input", () => drawActHint(H[$("title").value.trim()]));

// 終わっていない予定をまとめて次の日へ（それぞれ同じ時刻かその後、だめなら0時から空きを探す・1回で取り消せる）
function moveAllToNext(list) {
  const t = shift(cur, 1), tm = (days[t] || []).map(x => ({ ...x }));
  snap();
  undo.other = { key: t, items: tm.map(x => ({ ...x })) };
  let n = 0;
  for (const it of list) {
    const len = it.end - it.start, s = freeSlot(it.start, len, tm) ?? freeSlot(0, len, tm);
    if (s === null) continue; // 入らないものは今日に残す
    tm.push({ id: newId(), title: it.title, start: s, end: s + len, color: it.color, note: unchk(it.note), done: false });
    tm.sort((a, b) => a.start - b.start);
    items = items.filter(x => x !== it); n++;
  }
  days[t] = tm;
  render();
  toast(n ? `${n}件を${dayLabel(t)}に移しました${n < list.length ? `（入りきらない${list.length - n}件は残しています）` : ""}` : "次の日にあいている時間がありません", !!n);
}
