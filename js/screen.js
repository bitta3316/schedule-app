// 分刻み予定表：長期の記録・画面を描く・入力シート・お知らせ・リスト操作・テンプレートの見本
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

// ===== 長期の記録（達成カレンダー用） =====
// 予定そのものは7日で消えるが、{ 日付: [完了数, 予定数, XP] } だけは1年分残す
const ARC_KEY = "schedule-archive";
let archive = get(ARC_KEY, {});
function archiveDay(k) {
  if (k > today) return;
  const a = days[k] || [], xp = game.daily[k] || 0;
  // [完了数, 予定数, XP, カテゴリごとの完了した分数（PALETTE と同じ数）]
  const cm = Array(PALETTE.length).fill(0);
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
function show(key) { applyReps(key); cur = key; items = days[cur] || []; render(); }
function render() { items.sort((a, b) => a.start - b.start); save(); refresh(); }
// ホーム画面のアイコンに、今日の残りの予定の数を出す（対応している端末だけ。iPhone は通知の許可が必要）
function drawBadge() {
  if (!navigator.setAppBadge) return;
  const n = (days[today] || []).filter(x => !x.done).length;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
// この週（月〜日）の予定を、1日1本の横棒（0〜24時）で並べる
function drawWkPlan() {
  const ws = shift(cur, -((dow(cur) + 6) % 7));
  let h = `<div class="wkrow axis"><span></span><div class="ticks"><i>0</i><i>6</i><i>12</i><i>18</i><i>24</i></div><span></span></div>`;
  for (let i = 0; i < 7; i++) {
    const k = shift(ws, i), a = k === cur ? items : days[k] || [];
    const segs = a.map(x => `<rect x="${x.start}" width="${x.end - x.start}" height="20" fill="${x.color}" opacity="${x.done ? 1 : .55}"/>`).join("");
    h += `<button class="wkrow ${k === cur ? "cur" : ""} ${k === today ? "today" : ""}" data-wk="${k}">
      <span>${dayLabel(k)}</span><svg viewBox="0 0 1440 20" preserveAspectRatio="none" aria-hidden="true">${segs}</svg>
      <span class="sub">${a.length ? a.length + "件" : ""}</span></button>`;
  }
  $("wkPlan").innerHTML = h;
}
$("wkPlan").addEventListener("click", e => { const b = e.target.closest("[data-wk]"); if (b) { show(b.dataset.wk); scrollTo(0, 0); } });
function refresh() { drawWkPlan(); drawBadge(); checkMissions(); checkGoals(); drawGame(); drawReward(); drawCats(); drawAcc(); drawMood(); drawTree(); drawCal(); drawDot(); drawMissions(); drawHabits(); drawHead(); drawNow(); drawChart(); drawList(); drawWeek(); drawTodo(); drawNote(); }
function dow(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).getDay(); }

function drawHead() {
  const [y, m, d] = cur.split("-").map(Number);
  $("dayLabel").textContent = `${m}月${d}日(${WEEK[new Date(y, m - 1, d).getDay()]})`;
  $("dayTag").textContent = { [today]: "今日", [shift(today, 1)]: "明日", [shift(today, -1)]: "昨日" }[cur] || "";
  $("day").value = cur;
  $("toToday").hidden = cur === today;
}

// 初めて使う人か（予定・テンプレート・XP がどれもない）
// （XP ではなく「予定を立てたことがあるか」で判断する。ログインボーナスで XP は最初から増えるため）
function isFirst() {
  return !Object.keys(days).length && !Object.keys(templates).length && !habits.length && !todos.length
    && !Object.values(archive).some(r => r[1] > 0);
}
function welcomeHtml() {
  return `<div class="welcome"><b>はじめまして！</b><br>
      分刻みで1日の予定を立てて、終わったらチェックしていくアプリです。完了するたびに XP がたまり、レベルや木が育ちます。<br>
      まずは見本で1日を作ってみましょう（あとで自由に直せます）。
      <div class="acts">${Object.keys(PRESETS).map(n => `<button data-start="${esc(n)}">${esc(n)}</button>`).join("")}</div>
      <div class="acts"><button data-bulk>まとめて入力</button><button data-new>自分で1つ追加</button></div></div>`;
}
// 明日の最初の予定（今日の予定がもうないときに、心の準備用に出す）
function tmrText() {
  const t = (days[shift(today, 1)] || []).slice().sort((a, b) => a.start - b.start)[0];
  return t ? `<br>明日の最初：<b style="color:var(--ink)">${toHHMM(t.start)} ${esc(t.title)}</b>` : "";
}
function drawNow() {
  const box = $("nowBox");
  box.hidden = cur !== today;
  if (box.hidden) return;
  if (isFirst()) {
    box.innerHTML = welcomeHtml() + `<div class="nowacts"><button id="tmOpen">⏱ 集中タイマー <span id="tmBadge" hidden></span></button></div>`;
    $("tmOpen").onclick = openTimer;
    return;
  }
  const n = nowMin();
  const c = items.find(it => it.start <= n && n < it.end);
  const nx = items.find(it => it.start > n);
  let html = "";
  if (c) {
    const pct = (n - c.start) / (c.end - c.start) * 100;
    html += `<div class="sub">今の予定</div><b>${esc(c.title)}</b>
      <div class="meter"><i style="width:${pct}%;background:${c.color}"></i></div>
      <div class="sub">${toHHMM(c.start)}〜${toHHMM(c.end)}・あと ${dur(c.end - n)}${c.as != null ? `・${toHHMM(c.as)}に開始` : ""}</div>`;
    if (!c.done) html += `<div class="nowacts">${c.as == null ? `<button data-act="start" data-aid="${c.id}">▶ 始めた</button>` : ""}
      <button data-act="done" data-aid="${c.id}" style="flex:1">✓ 終わった</button></div>
      <div class="chips" style="margin-top:6px">${[5, 15, 30].map(m => `<button data-ext="${m}" data-aid="${c.id}" aria-label="${m}分のばす">＋${m}分</button>`).join("")}
        <button id="tmOpen" style="margin-left:auto" aria-label="集中タイマー">⏱ タイマー <span id="tmBadge" hidden></span></button></div>`;
  } else {
    html += `<div class="sub">今の予定</div><b>予定なし</b>`;
  }
  html += nx ? `<div class="sub" style="margin-top:8px">次：<b style="font-size:15px;color:var(--ink)">${esc(nx.title)}</b> ${toHHMM(nx.start)}〜（あと ${dur(nx.start - n)}）</div>`
             : `<div class="sub" style="margin-top:8px">このあとの予定はありません${tmrText()}</div>`;
  if (!c && nx && nx.as == null) html += `<div class="nowacts"><button data-act="start" data-aid="${nx.id}">▶「${esc(nx.title)}」を今から始めた</button></div>`;
  if (!html.includes('id="tmOpen"')) html += `<div class="nowacts"><button id="tmOpen">⏱ 集中タイマー <span id="tmBadge" hidden></span></button></div>`;
  if (!c) { // 今は予定がない → よく使う名前で「今から始める」
    const cnt = {};
    for (const k of Object.keys(days)) for (const x of days[k]) cnt[x.title] = (cnt[x.title] || 0) + 1;
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4);
    if (top.length) html += `<div class="sub" style="margin-top:10px">今から始める</div>
      <div class="chips">${top.map(t => `<button data-now="${esc(t)}">${esc(t)}</button>`).join("")}<button data-now="">ほか…</button></div>`;
  }
  // チェック忘れ：終わった時刻を過ぎたのに未完了の予定（タップで完了）
  const late = cur === today ? items.filter(x => !x.done && x.end <= nowMin()) : [];
  if (late.length) html += `<div class="sub" style="margin-top:10px">チェック忘れはありませんか？（タップで完了）</div>
    <div class="chips" id="lateChips">${late.map(x => `<button data-late="${x.id}">✓ ${esc(x.title)}</button>`).join("")}</div>`;
  // 今日の予定が全部終わったら、1日のまとめを出す
  if (items.length && !c && !nx) {
    const done = items.filter(x => x.done).length, got = (game.missions[today] || []).length;
    html += `<div class="sum"><b>今日のおつかれさま</b>
      <div class="big3"><div><b>${done}/${items.length}</b><span class="sub">完了</span></div>
        <div><b>+${game.daily[today] || 0}</b><span class="sub">XP</span></div>
        <div><b>${got}/3</b><span class="sub">ミッション</span></div></div>
      <div class="sub">時間内に完了：${items.filter(x => x.done && x.ontime).length}/${items.length}（見積もりの正確さの目安）</div>
      ${moods[today] ? "" : `<div class="sub">下の「この日の満足度」も付けておきましょう（+5 XP）</div>`}
      <div class="nowacts"><button id="toTomorrow" style="flex:1">明日の予定を立てる ▶</button></div></div>`;
  }
  box.innerHTML = cdHtml() + html;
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

// ずれを文字にする（+ は予定より遅い・長い、− は早い・短い）
function fmtDiff(d) { return d === 0 ? "ぴったり" : (d > 0 ? "+" : "−") + dur(Math.abs(d)); }
// 実際の時刻：as＝始めた時刻、doneAt＝終わった（チェックした）時刻
function actualText(it) {
  if (it.as == null && it.doneAt == null) return "";
  const a = it.as != null ? toHHMM(it.as) : "", e = it.doneAt != null ? toHHMM(it.doneAt) : "";
  return `<span class="nt">実際 ${a}〜${e}${it.doneAt != null ? `（終わり ${fmtDiff(it.doneAt - (it.pe ?? it.end))}）` : ""}</span>`;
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
        <span class="ti">${esc(it.title)}${it.note ? `<span class="nt">${esc(it.note)}</span>` : ""}${actualText(it)}</span>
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
  const H = pastTitles();
  $("top").innerHTML = top.length ? top.map(([t, m]) => `<li><span class="ti" style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t)}</span>
      <div class="meter"><i style="width:${m / top[0][1] * 100}%;background:${H[t] ? H[t].color : "var(--pri)"}"></i></div>
      <span class="r">${dur(m)}</span></li>`).join("") : `<li class="sub" style="display:block">まだデータがありません</li>`;
}

// 過去に使った予定名 → 最後に使ったときの色と長さ
function pastTitles() {
  const h = {};
  for (const n of Object.keys(templates)) for (const x of templates[n]) h[x.title] = { color: x.color, len: x.end - x.start };
  for (const k of Object.keys(days).sort()) for (const x of days[k]) h[x.title] = { color: x.color, len: x.end - x.start, n: (h[x.title]?.n || 0) + 1 };
  return h;
}
let H = {};
let colorTouched = false; // 自分で色を選んだら、名前からの推測で上書きしない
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
  colorTouched = false;
  $("dlgTitle").textContent = it ? "予定を編集" : "予定を追加";
  $("del").hidden = !it;
  $("shiftBox").hidden = !it;
  $("moveBtn").hidden = !it || it.done;
  if (it) $("repBtn").textContent = repOf(it) ? `毎週${WEEK[dow(cur)]}曜日のくり返しをやめる` : `毎週${WEEK[dow(cur)]}曜日にくり返す`;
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
  $("itemNote").value = it && it.note || "";
  $("start").value = toInput(s);
  $("end").value = toInput(e);
  pickColor(it ? it.color : PALETTE[7]); // 名前が決まるまでは「その他」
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
function repOf(it) { return (settings.reps || []).find(r => r.title === it.title && r.start === it.start && r.dow === dow(cur)); }
$("repBtn").addEventListener("click", () => {
  const it = items.find(x => x.id === editId), r = repOf(it);
  if (r) settings.reps = settings.reps.filter(x => x !== r);
  else {
    (settings.reps ||= []).push({ title: it.title, start: it.start, end: it.end, color: it.color, dow: dow(cur) });
    // これから先の同じ曜日（もう開いた日も含めて）に入れ直せるよう、記録を消す
    for (const d of Object.keys(repDone)) if (d > cur && dow(d) === dow(cur)) delete repDone[d];
    put(REP_KEY, repDone);
    for (let i = 1; i <= 7; i++) applyReps(shift(today, i));
  }
  put(SET_KEY, settings);
  $("dlg").close();
  render();
  toast(r ? `「${it.title}」のくり返しをやめました（入っている予定はそのまま）` : `「${it.title}」を毎週${WEEK[dow(cur)]}曜日 ${toHHMM(it.start)} にくり返します`, false);
});

// 次の日に移す：同じ時刻があいていればそこ、なければその後（それもなければ朝から）の空きへ
$("moveBtn").addEventListener("click", () => {
  const it = items.find(x => x.id === editId), len = it.end - it.start, t = shift(cur, 1), tm = days[t] || [];
  const s = freeSlot(it.start, len, tm) ?? freeSlot(0, len, tm);
  if (s === null) { $("msg").textContent = "次の日にあいている時間がありません"; return; }
  snap();
  undo.other = { key: t, items: tm.map(x => ({ ...x })) };
  items = items.filter(x => x !== it);
  days[t] = [...tm, { id: newId(), title: it.title, start: s, end: s + len, color: it.color, note: it.note, done: false }];
  $("dlg").close();
  render();
  toast(`「${it.title}」を ${dayLabel(t)} ${toHHMM(s)} に移しました`);
});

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
  const s = toMin($("start").value);
  let en = toMin($("end").value);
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
    if (undo.other) { if (undo.other.items.length) days[undo.other.key] = undo.other.items; else delete days[undo.other.key]; } // 次の日に移したとき
    undo = null;
    render();
  }
  $("toast").hidden = true;
});

// ===== リストと円グラフの操作 =====
// 今の予定を d 分のばす。後ろの予定は、重なる分だけ順番に押し出す（すき間があればそこで止まる）
function extend(id, d) {
  const it = items.find(x => x.id === id), after = items.filter(x => x.start >= it.end).sort((a, b) => a.start - b.start);
  let end = it.end + d;
  const moves = [];
  for (const x of after) {
    if (x.start >= end) break;           // すき間で吸収できた
    const push = end - x.start;
    moves.push([x, push]);
    end = x.end + push;
  }
  if (end > 1440) { toast("24時を過ぎるので、のばせません", false); return; }
  snap();
  it.end += d;
  for (const [x, push] of moves) { x.start += push; x.end += push; }
  render();
  toast(`「${it.title}」を${d}分のばしました` + (moves.length ? `（後ろの${moves.length}件もずらしました）` : ""));
}
$("nowBox").addEventListener("click", e => {
  const t = e.target.closest("[data-start],[data-bulk],[data-new],[data-now],[data-act],[data-late],[data-ext]");
  if (!t) return;
  if (t.dataset.ext) return extend(Number(t.dataset.aid), Number(t.dataset.ext));
  if (t.dataset.late) return document.querySelector(`[data-chk="${t.dataset.late}"]`).click(); // チェック忘れ → リストのチェックと同じ
  if (t.dataset.now !== undefined) return startNow(t.dataset.now);
  if (t.dataset.act) {
    const it = items.find(x => x.id === Number(t.dataset.aid));
    if (t.dataset.act === "start") { it.as = nowMin(); render(); toast(`「${it.title}」を ${toHHMM(it.as)} に始めました`, false); }
    else document.querySelector(`[data-chk="${it.id}"]`).click(); // チェックを付けるのと同じ
    return;
  }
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
