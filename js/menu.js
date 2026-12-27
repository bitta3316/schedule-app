// 分刻み予定表：メニュー（テンプレート・バックアップ）
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

// ===== メニュー（テンプレート・バックアップ） =====
function menuMsg(t) { $("menuMsg").textContent = t; }
// その日に使うテンプレート。祝日はお休み（設定）なら、平日の祝日は日曜日のテンプレートを使う
function tplFor(k) {
  const w = holOff() && holiday(k) && dow(k) >= 1 && dow(k) <= 5 ? 0 : dow(k);
  const n = tplDays[w]; return n && templates[n] ? n : null;
}
function applyTpl(n) {
  snap();
  items = templates[n].map(x => ({ ...x, note: unchk(x.note), id: newId(), done: false }));
  render();
  toast(`「${n}」を入れました`);
}
function drawTpl() {
  const names = Object.keys(templates);
  $("tplList").innerHTML = names.length ? names.map(n => `<li><span class="n">${esc(n)}（${templates[n].length}件）</span>
    <button type="button" data-apply="${esc(n)}">この日に入れる</button>
    <button type="button" data-tsend="${esc(n)}">送る</button>
    <button type="button" class="del" data-tdel="${esc(n)}">削除</button>
    <div class="wdays">${[...WEEK].map((w, i) => `<button type="button" data-wd="${i}" data-name="${esc(n)}" aria-pressed="${tplDays[i] === n}">${w}</button>`).join("")}</div></li>`).join("")
    : `<li class="sub" style="display:block;border:0">まだありません</li>`;
}
$("menuBtn").addEventListener("click", () => { drawTpl(); drawSettings(); drawCatEdit(); drawCd(); drawReps(); menuMsg(""); $("menu").showModal(); });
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
  const { wd, name, tsend } = e.target.dataset;
  if (tsend) {
    // 「まとめて入力」でそのまま読める形の文にする
    const text = templates[tsend].map(x => `${toHHMM(x.start)}-${toHHMM(x.end)} ${x.title}`).join("\n");
    if (navigator.share) navigator.share({ title: tsend, text }).catch(() => {});
    else navigator.clipboard.writeText(text).then(() => menuMsg(`「${tsend}」を文字でコピーしました。相手は「まとめて入力」に貼り付けると使えます`)).catch(() => menuMsg("コピーできませんでした"));
    return;
  }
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
      note: typeof x.note === "string" ? x.note.slice(0, 200) : "",
      // 実際の記録・XP（あるときだけ）
      ...Object.fromEntries(["as", "doneAt", "pe", "xp"].filter(k => Number.isInteger(x[k]) && x[k] >= 0 && x[k] <= 1440).map(k => [k, x[k]])),
      ...(x.ontime === true ? { ontime: true } : {}) })) : [];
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
  if (Array.isArray(d.todos)) for (const t of d.todos) if (t && typeof t.title === "string" && !todos.some(x => x.title === t.title)) todos.push({ id: newId(), title: t.title.slice(0, 100), ...(/^\d{4}-\d{2}-\d{2}$/.test(t.due) ? { due: t.due } : {}), ...(Number.isInteger(t.len) && t.len >= 5 && t.len <= 720 ? { len: t.len } : {}) });
  for (const w of Object.keys(d.tplDays || {})) if (/^[0-6]$/.test(w) && templates[d.tplDays[w]]) tplDays[w] = d.tplDays[w];
  if (d.game && Number.isInteger(d.game.xp) && d.game.xp > game.xp) { // XP が多いほうを残す
    const g = d.game, dates = a => Array.isArray(a) ? a.filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)) : [];
    game = { ...game, mCount: Number(g.mCount) || 0, xp: g.xp, good: dates(g.good), perfect: dates(g.perfect), todoDone: Number(g.todoDone) || 0, timers: Number(g.timers) || 0, early: g.early === true, badges: {},
      maxCombo: Number(g.maxCombo) || 0,
      rewards: Array.isArray(g.rewards) ? g.rewards.filter(r => r && typeof r.text === "string" && Number.isInteger(r.lv)).map(r => ({ lv: r.lv, text: r.text.slice(0, 30), got: typeof r.got === "string" ? r.got : false })) : [] };
    for (const [id] of BADGES) if (g.badges && /^\d{4}-\d{2}-\d{2}$/.test(g.badges[id])) game.badges[id] = g.badges[id];
    saveGame();
  }
  if (Array.isArray(d.habits)) for (const h of d.habits) if (h && typeof h.title === "string" && !habits.some(x => x.title === h.title))
    habits.push({ id: newId(), title: h.title.slice(0, 100), log: Array.isArray(h.log) ? h.log.filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)) : [],
      ...(Array.isArray(h.dw) && h.dw.length && h.dw.every(x => Number.isInteger(x) && x >= 0 && x <= 6) ? { dw: h.dw } : {}) });
  saveHabits();
  for (const k of Object.keys(d.archive || {})) {
    const r = d.archive[k];
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(r) && r.length >= 3 && r.slice(0, 3).every(Number.isInteger) && !archive[k])
      archive[k] = r.slice(0, 3).concat(Array.isArray(r[3]) && r[3].length <= PALETTE.length && r[3].every(Number.isInteger) ? [r[3]] : []);
  }
  put(ARC_KEY, archive);
  for (const k of Object.keys(d.moods || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && [1, 2, 3, 4, 5].includes(d.moods[k])) moods[k] = d.moods[k];
  put(MOOD_KEY, moods);
  const ds = d.settings || {};
  if (Array.isArray(ds.cats) && ds.cats.length <= PALETTE.length && ds.cats.every(x => typeof x === "string")) ds.cats.forEach((x, i) => settings.cats[i] = x.slice(0, 10));
  if (Array.isArray(ds.goals) && ds.goals.length <= PALETTE.length && ds.goals.every(Number.isInteger)) ds.goals.forEach((x, i) => settings.goals[i] = Math.max(0, Math.min(100, x)));
  if (Array.isArray(ds.cd)) settings.cd = ds.cd.filter(x => x && typeof x.name === "string" && /^\d{4}-\d\d-\d\d$/.test(x.date)).map(x => ({ name: x.name.slice(0, 20), date: x.date,
    ...(Number.isInteger(x.hours) && x.hours > 0 && x.hours <= 500 && /^\d{4}-\d\d-\d\d$/.test(x.from) ? { hours: x.hours, from: x.from } : {}) }));
  if (Array.isArray(ds.reps)) settings.reps = ds.reps.filter(r => r && typeof r.title === "string" && [r.start, r.end, r.dow].every(Number.isInteger)
    && 0 <= r.start && r.start < r.end && r.end <= 1440 && 0 <= r.dow && r.dow <= 6)
    .map(r => ({ title: r.title.slice(0, 100), start: r.start, end: r.end, dow: r.dow, color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : PALETTE[7], ...(r.hol === true ? { hol: true } : {}) }));
  if (ds.ws === 0 || ds.ws === 1) settings.ws = ds.ws;
  if (ds.mode === "light" || ds.mode === "dark") settings.mode = ds.mode;
  if (typeof ds.holOff === "boolean") settings.holOff = ds.holOff;
  put(SET_KEY, settings); drawColors();
  pruneNotes(); put(TODO_KEY, todos); put(TDAY_KEY, tplDays);
  try { localStorage.setItem(KEY, JSON.stringify(days)); } catch {}
  saveTpl();
  days = load(); // 7日より古い日はここで消える
  $("bkText").value = "";
  drawTpl(); show(cur);
  menuMsg(`読み込みました（${n}日分）`);
});

// ===== カウントダウン：settings.cd = [{ name, date, hours?, from? }] =====
// hours があれば、from（追加した日）から今日までに「勉強」（カテゴリ0）で完了した時間を数えて、残りと1日あたりを出す
function cdStudy(x) {
  if (!x.hours) return "";
  let done = 0;
  for (let k = x.from; k <= today; k = shift(k, 1)) done += ((archive[k] || [])[3] || [])[0] || 0;
  const rest = x.hours * 60 - done, d = Math.max(1, daysTo(x.date));
  return rest <= 0 ? `・${esc(settings.cats[0])}の目標達成！` : `・${esc(settings.cats[0])} あと${dur(rest)}（1日${dur(Math.ceil(rest / d / 5) * 5)}）`;
}
function daysTo(k) { const [a, b] = [k, today].map(x => new Date(x + "T00:00")); return Math.round((a - b) / 86400000); }
function cdHtml() {
  const up = (settings.cd || []).filter(x => daysTo(x.date) >= 0).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 2);
  return up.map(x => { const d = daysTo(x.date);
    return `<div class="cd">📅 ${esc(x.name)}${d ? `まで <b>あと${d}日</b>` : ` <b>今日です！</b>`}${cdStudy(x)}</div>`; }).join("");
}
function drawCd() {
  settings.cd = (settings.cd || []).filter(x => daysTo(x.date) >= 0); // 過ぎた日は消す
  $("cdList").innerHTML = settings.cd.map((x, i) => `<li><span class="n">${esc(x.name)}（${dayLabel(x.date)}・あと${daysTo(x.date)}日${x.hours ? `・目標${x.hours}時間` : ""}）</span>
    <button class="x" data-cdel="${i}" aria-label="削除">×</button></li>`).join("");
}
$("cdAdd").addEventListener("click", () => {
  const name = $("cdName").value.trim(), date = $("cdDate").value;
  if (!name || !date) { toast("名前と日付を入れてください", false); return; }
  if (daysTo(date) < 0) { toast("今日より後の日にしてください", false); return; }
  const hours = Math.max(0, Math.min(500, Math.round(Number($("cdHours").value) || 0)));
  (settings.cd ||= []).push({ name, date, ...(hours ? { hours, from: today } : {}) });
  put(SET_KEY, settings); $("cdName").value = ""; $("cdHours").value = ""; drawCd(); refresh();
});
$("cdList").addEventListener("click", e => {
  const i = e.target.dataset.cdel;
  if (i === undefined) return;
  settings.cd.splice(Number(i), 1);
  put(SET_KEY, settings); drawCd(); refresh();
});

// ===== くり返し予定の一覧（×でやめる） =====
function drawReps() {
  const r = (settings.reps || []).slice().sort((a, b) => (a.dow - (settings.ws ?? 1) + 7) % 7 - (b.dow - (settings.ws ?? 1) + 7) % 7 || a.start - b.start);
  settings.reps = r;
  $("repList").innerHTML = r.map((x, i) => `<li><span class="n">毎週${WEEK[x.dow]} ${toHHMM(x.start)}〜${toHHMM(x.end)} ${esc(x.title)}${x.hol && holOff() ? "（祝日も）" : ""}</span>
    <button class="x" data-rdel="${i}" aria-label="やめる">×</button></li>`).join("") || `<li class="sub" style="border:0">まだありません</li>`;
}
$("repList").addEventListener("click", e => {
  const i = e.target.dataset.rdel;
  if (i === undefined) return;
  settings.reps.splice(Number(i), 1);
  put(SET_KEY, settings); drawReps();
});

// ===== 予定を探す =====
// 残っている日（7日分）の予定から、名前かメモに言葉を含むものを新しい日から順に出す
function findItems(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const k of Object.keys(days).sort().reverse())
    for (const it of days[k]) if ((it.title + " " + (it.note || "")).toLowerCase().includes(q)) out.push({ k, it });
  return out.slice(0, 30);
}
$("find").addEventListener("input", () => {
  const q = $("find").value, r = findItems(q);
  $("findList").innerHTML = !q.trim() ? "" : r.length ? r.map(({ k, it }) =>
    `<li><button type="button" data-fk="${k}" data-fid="${it.id}"><span class="sub">${dayLabel(k)} ${toHHMM(it.start)}〜${toHHMM(it.end)}</span>
      <b>${it.done ? "✓ " : ""}${esc(it.title)}</b>${it.note ? `<span class="sub">${esc(it.note)}</span>` : ""}</button></li>`).join("")
    : `<li class="sub">見つかりませんでした</li>`;
});
// 結果をタップ → その日を開いて、その予定を光らせる
$("findList").addEventListener("click", e => {
  const b = e.target.closest("[data-fk]");
  if (!b) return;
  $("menu").close(); setTab("plan"); show(b.dataset.fk);
  const li = document.querySelector(`[data-li="${b.dataset.fid}"]`);
  if (li) { li.scrollIntoView({ behavior: "smooth", block: "center" }); li.classList.add("flash"); }
});
