// 分刻み予定表：タブ・カテゴリと週の目標・先週のまとめ・満足度・達成カレンダー
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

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
  const m = Array(PALETTE.length).fill(0);
  for (let k = weekStart(); k <= today; k = shift(k, 1))
    for (const it of days[k] || []) if (it.done) m[catOf(it)] += it.end - it.start;
  return m;
}
// ===== 見積もりの正確さ =====
// 終わった時刻（チェックした時刻）と予定の終わりのずれを、この1週間ぶん集める
function drawAcc() {
  const list = [];
  for (let k = shift(today, -6); k <= today; k = shift(k, 1))
    for (const it of days[k] || []) if (it.done && it.doneAt != null) list.push({ t: it.title, d: it.doneAt - (it.pe ?? it.end) }); // pe：直す前の予定の終わり
  if (list.length < 3) { $("acc").innerHTML = `<p class="sub">予定を時間どおりに完了していくと、ここに見積もりのずれが出ます（3件から）。</p>`; return; }
  const within = list.filter(x => Math.abs(x.d) <= 5).length;
  const avg = Math.round(list.reduce((a, x) => a + x.d, 0) / list.length);
  const by = {};
  for (const x of list) (by[x.t] = by[x.t] || []).push(x.d);
  const over = Object.entries(by).map(([t, a]) => [t, Math.round(a.reduce((p, q) => p + q, 0) / a.length)])
    .filter(x => x[1] > 5).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $("acc").innerHTML = `<div class="big3">
      <div><b>${Math.round(within / list.length * 100)}%</b><span class="sub">±5分以内</span></div>
      <div><b>${fmtDiff(avg)}</b><span class="sub">平均のずれ</span></div>
      <div><b>${list.length}</b><span class="sub">件</span></div></div>
    <div class="sub">${avg > 5 ? "長引きがちです。予定を少し長めに取ってみましょう。" : avg < -5 ? "早く終わりがちです。予定を短めにすると、空き時間を活かせます。" : "見積もりはほぼ正確です。"}</div>
    ${over.length ? `<div class="sub" style="margin-top:6px">長引きやすい予定：${over.map(([t, d]) => `${esc(t)}（平均 ${fmtDiff(d)}）`).join("、")}</div>` : ""}
    ${diffBars(by)}`;
}
// 予定ごとの平均のずれを、真ん中から左右にのびる棒で（右＝長引いた、左＝早く終わった）
function diffBars(by) {
  const rows = Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 6)
    .map(([t, a]) => [t, Math.round(a.reduce((p, q) => p + q, 0) / a.length), a.length]);
  const max = Math.max(15, ...rows.map(r => Math.abs(r[1])));
  return `<div class="sub" style="font-weight:600;margin-top:10px">予定ごとの平均のずれ（右＝長引いた・左＝早く終わった）</div>
    <ul class="dbars">${rows.map(([t, d, n]) => `<li><span class="ti">${esc(t)}<small class="sub">（${n}回）</small></span>
      <div class="dtrack"><i class="${d > 0 ? "over" : "early"}" style="width:${Math.abs(d) / max * 50}%"></i></div>
      <span class="r">${fmtDiff(d)}</span></li>`).join("")}</ul>`;
}
// 睡眠のリズム：残っている日の「睡眠」の予定から、寝る時刻・起きる時刻・長さの平均を出す
// 1晩ずつ見る：前の日の18時以降に始まる睡眠（なければ、その日の0〜6時に始まる睡眠＝0時を過ぎてから寝た）〜その日の昼12時までの終わり
function sleepRhythm() {
  const bed = [], wake = [], len = [];
  const sl = k => (days[k] || []).filter(x => catOf(x) === 8);
  for (const k of Object.keys(days)) {
    const ev = sl(shift(k, -1)).filter(x => x.start >= 1080), mo = sl(k).filter(x => x.start < 360 && x.end <= 720);
    // 寝る時刻は「前の日の0時」から数えた分で持つ（0:30 に寝たら 1470）。平均を取っても0時の前後でおかしくならない
    const b = ev.length ? Math.min(...ev.map(x => x.start)) : mo.some(x => x.start > 0) ? 1440 + Math.min(...mo.map(x => x.start)) : null;
    const w = mo.length ? Math.max(...mo.map(x => x.end)) : null;
    if (b != null && (ev.length || days[shift(k, -1)])) bed.push(b); // 前の日が残っていないとき 0:00 始まりは寝た時刻が分からない
    if (w != null) wake.push(w);
    if (b != null && w != null) len.push(1440 + w - b);
  }
  if (bed.length < 2 && wake.length < 2) return "";
  const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length / 5) * 5;
  const parts = [];
  if (bed.length >= 2) parts.push(`寝る ${toHHMM(avg(bed) % 1440)}`);
  if (wake.length >= 2) parts.push(`起きる ${toHHMM(avg(wake))}`);
  return `睡眠のリズム（予定から）：${parts.join(" → ")}${len.length >= 2 ? `（平均 ${dur(avg(len))}）` : ""}`;
}
function drawCats() {
  $("sleepAvg").textContent = sleepRhythm();
  const m = weekMinutes(), max = Math.max(60, ...m);
  // 1日平均は「昨日まで」で出す（今日はまだ途中なので、入れると低めに出てしまう）
  const nd = wkOff(today), t = Array(PALETTE.length).fill(0); // nd：今週、昨日までに何日あったか
  for (const it of days[today] || []) if (it.done) t[catOf(it)] += it.end - it.start;
  $("weekRange").textContent = dayLabel(weekStart()) + "〜";
  $("catStats").innerHTML = settings.cats.map((n, i) => {
    const g = settings.goals[i] * 60;
    if (!m[i] && !g) return "";
    const pct = g ? Math.min(m[i] / g, 1) * 100 : m[i] / max * 100;
    return `<li class="${g && m[i] >= g ? "ok" : ""}"><span class="ti" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(n)}</span>
      <div class="meter"><i style="width:${pct}%;background:${PALETTE[i]}"></i></div>
      <span class="r">${dur(m[i])}${g ? " / " + settings.goals[i] + "時間" : ""}${nd >= 1 && m[i] - t[i] > 0 ? `<br><small>1日平均 ${dur(Math.round((m[i] - t[i]) / nd))}（昨日まで）</small>` : ""}</span></li>`;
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
// ws から n 日分の記録を合計する（週のまとめ・月のまとめで使う）
function weekSum(ws, n = 7) {
  const s = { done: 0, total: 0, xp: 0, days: 0, cm: Array(PALETTE.length).fill(0), best: null, moods: [] };
  for (let i = 0; i < n; i++) {
    const k = shift(ws, i), r = archive[k];
    if (moods[k]) s.moods.push(moods[k]);
    if (!r) continue;
    s.done += r[0]; s.total += r[1]; s.xp += r[2];
    if (r[1]) s.days++;
    if (r[3]) r[3].forEach((m, j) => s.cm[j] += m);
    const score = r[1] ? r[0] / r[1] * 1000 + r[2] : -1; // 達成率が高い日、同じなら XP が多い日
    if (r[1] && (!s.best || score > s.best[1])) s.best = [k, score, r[0], r[1]];
  }
  // 習慣ごと：やる日のうち何日やったか（作った日より前と、今日より後は数えない）
  s.hab = habits.map(h => {
    const from = [dateKey(new Date(h.id)), ...h.log].sort()[0]; // id は作った時刻（バックアップから戻したときは最初の記録の日）
    let done = 0, plan = 0;
    for (let i = 0; i < n; i++) {
      const k = shift(ws, i);
      if (k < from || k > today) continue;
      if (h.log.includes(k)) { done++; plan++; } else if (hOn(h, k)) plan++;
    }
    return [h.title, done, plan];
  }).filter(x => x[2]);
  return s;
}
function diff(a, b, unit = "", vs = "先々週") {
  if (!b) return "";
  const d = a - b;
  return d ? `<span class="${d > 0 ? "up" : "down"}">${vs}より ${d > 0 ? "+" : "−"}${Math.abs(d)}${unit}</span>` : `<span class="sub" style="font-size:12px">${vs}と同じ</span>`;
}
function openReport() {
  const ws = shift(weekStart(), -7);
  $("repTitle").textContent = `先週のまとめ（${dayLabel(ws)}〜${dayLabel(shift(ws, 6))}）`;
  repBody(weekSum(ws), weekSum(shift(ws, -7)), "先々週", "先週の記録はまだありません。今週の分は、来週ここで見られます。");
  $("report").showModal();
}
// 月のまとめ：mo は「今月から何か月前か」（0＝今月）
function openMonth(mo = 0) {
  const [y, m] = today.split("-").map(Number), d = new Date(y, m - 1 - mo, 1);
  const first = dateKey(d), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const pd = new Date(d.getFullYear(), d.getMonth() - 1, 1), pn = new Date(pd.getFullYear(), pd.getMonth() + 1, 0).getDate();
  $("repTitle").textContent = `${d.getFullYear()}年${d.getMonth() + 1}月のまとめ`;
  repBody(weekSum(first, n), weekSum(dateKey(pd), pn), "前の月", "この月の記録はありません。");
  $("repBody").insertAdjacentHTML("beforeend", `<div class="acts" style="margin-top:10px">
    <button data-mo="${mo + 1}" style="flex:1">◀ 前の月</button>${mo ? `<button data-mo="${mo - 1}" style="flex:1">次の月 ▶</button>` : ""}</div>`);
  if (!$("report").open) $("report").showModal();
}
$("repBody").addEventListener("click", e => { const b = e.target.closest("[data-mo]"); if (b) openMonth(Number(b.dataset.mo)); });
function repBody(s, p, vs, empty) {
  if (!s.total && !s.xp) {
    $("repBody").innerHTML = `<p class="sub">${empty}</p>`;
  } else {
    const rate = s.total ? Math.round(s.done / s.total * 100) : 0, pr = p.total ? Math.round(p.done / p.total * 100) : 0;
    const max = Math.max(60, ...s.cm);
    const cats = settings.cats.map((n, i) => s.cm[i] ? `<li><span>${esc(n)}</span>
      <div class="meter"><i style="width:${s.cm[i] / max * 100}%;background:${PALETTE[i]}"></i></div><span class="r">${dur(s.cm[i])}</span></li>` : "").join("");
    const mood = s.moods.length ? (s.moods.reduce((a, b) => a + b, 0) / s.moods.length).toFixed(1) : "—";
    $("repBody").innerHTML = `<div class="big3">
        <div><b>${s.done}</b><span class="sub">完了した予定</span>${diff(s.done, p.done, "件", vs)}</div>
        <div><b>${rate}%</b><span class="sub">達成率</span>${diff(rate, pr, "%", vs)}</div>
        <div><b>+${s.xp}</b><span class="sub">XP</span>${diff(s.xp, p.xp, "", vs)}</div></div>
      <div class="sub">記録した日 ${s.days}日・平均満足度 ${mood}</div>
      ${s.best ? `<p style="margin:8px 0">いちばん良かった日：<b>${dayLabel(s.best[0])}</b>（${s.best[2]}/${s.best[3]} 完了）</p>` : ""}
      ${cats ? `<div class="sub" style="font-weight:600">カテゴリ別の時間</div><ul class="cats">${cats}</ul>` : ""}
      ${s.hab.length ? `<div class="sub" style="font-weight:600;margin-top:8px">習慣</div><ul class="cats">${s.hab.map(([t, d, pl]) => `<li><span>${esc(t)}</span>
        <div class="meter"><i style="width:${d / pl * 100}%;background:#2b9a66"></i></div><span class="r">${d}/${pl}日</span></li>`).join("")}</ul>` : ""}`;
  }
}
$("reportBtn").addEventListener("click", openReport);
$("monthBtn").addEventListener("click", () => openMonth(0));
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
  const start = shift(first, -wkOff(first)); // 週の始まりの曜日から（縦が1週間）
  let html = "", k = start;
  while (k <= today) {
    const r = archive[k], rate = r && r[1] ? r[0] / r[1] : 0;
    const lv = !r || !r[1] ? 0 : rate >= 1 ? 4 : rate >= 0.8 ? 3 : rate >= 0.5 ? 2 : 1;
    html += `<button class="${lv ? "l" + lv : ""} ${k === today ? "today" : ""}" data-cal="${k}" aria-label="${dayLabel(k)}${holiday(k) ? " " + holiday(k) : ""}"></button>`;
    k = shift(k, 1);
  }
  // 前と同じなら作り直さない（15秒ごとの描き直しで、毎回レイアウトを計算し直さないため）
  if (html !== drawCal.last) { drawCal.last = html; $("cal").innerHTML = html; $("cal").scrollLeft = $("cal").scrollWidth; }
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
  // その日いちばん時間を使ったカテゴリ（上位3つ）
  const top = r && r[3] ? r[3].map((m, i) => [m, i]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 3)
    .map(([m, i]) => `${esc(settings.cats[i])} ${dur(m)}`).join("、") : "";
  const hn = holiday(k) ? `（${holiday(k)}）` : "";
  $("calInfo").innerHTML = esc((r ? `${dayLabel(k)}${hn}：${r[0]}/${r[1]} 完了・+${r[2]} XP` : `${dayLabel(k)}${hn}：記録なし`) + (moods[k] ? `・満足度 ${moods[k]}` : ""))
    + (top ? `<br>${top}` : "")
    + (days[k] && days[k].length ? ` <button type="button" class="mini" data-calopen="${k}">この日の予定を見る ▶</button>` : ""); // 予定が残っている7日分だけ
});
$("calInfo").addEventListener("click", e => {
  const k = e.target.closest("[data-calopen]")?.dataset.calopen;
  if (k) { setTab("plan"); show(k); scrollTo(0, 0); }
});

// どのフォームも、送信でページを読み込み直さない（Enter キー対策）
document.addEventListener("submit", e => e.preventDefault());

// 今から始める：今（5分単位で切り捨て）から、前回と同じ長さで入れる（次の予定の手前まで）
function startNow(title) {
  const n = nowMin();
  // 5分単位で切り捨て。ただし、もう終わった予定の終わりより前にはしない（重なり防止）
  const s = Math.max(Math.floor(n / 5) * 5, ...items.filter(x => x.start <= n).map(x => x.end));
  if (!title) return openSheet(null, s);
  const h = pastTitles()[title] || { color: PALETTE[0], len: 30 };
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
