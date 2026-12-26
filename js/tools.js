// 分刻み予定表：集中タイマー・まとめて入力・送る・カレンダーへ書き出し・スワイプ・開始時刻のお知らせ
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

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
// タイマー中は画面を消さない（Wake Lock。対応していないブラウザでは何もしない）
// 画面を切りかえると自動で解除されるので、tmTick のたびに「必要なら取り直す」
let wake = null, wakeAsk = false;
function tmWake() {
  const need = !!tmEnd && !document.hidden;
  if (need && !wake && !wakeAsk && navigator.wakeLock) {
    wakeAsk = true;
    navigator.wakeLock.request("screen").then(l => {
      wake = l; l.addEventListener("release", () => { wake = null; });
      if (!tmEnd) l.release(); // 取れる前にタイマーが止まっていたら、すぐ返す
    }).catch(() => {}).finally(() => { wakeAsk = false; });
  } else if (!tmEnd && wake) wake.release();
}
function tmTick() {
  tmWake();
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
// 完了したときの短い音（2つの音を続けて鳴らす）
function ding() {
  if (!settings.sound || !ac) return;
  try {
    [660, 990].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
      o.type = "triangle"; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.start(t); o.stop(t + 0.2);
    });
  } catch {}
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
  const H2 = pastTitles(), taken = [...items];
  for (const r of rows) {
    if (!r.it) { r.err = "読み取れません"; continue; }
    const it = r.it;
    if (it.start >= 1440 || it.end <= it.start) r.err = "時刻がおかしい";
    else if (taken.some(x => it.start < x.end && x.start < it.end)) r.err = "ほかの予定と重なる";
    else {
      const g = guessCat(it.title);
      it.color = H2[it.title] ? H2[it.title].color : PALETTE[g >= 0 ? g : 7];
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
  saveFile(file, "ファイルを保存しました。開くとカレンダーに追加できます");
});
// スマホなら共有メニューへ。できなければファイルとして保存
function saveFile(file, msg) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(() => {});
  else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(msg, false);
  }
}
// ===== CSV（表計算ソフト用）：1日1行の記録 =====
// 先頭が = + - @ の文字は、表計算ソフトが数式として動かしてしまうので ' を付ける。カンマや " を含むときは " で囲む
function csvCell(v) {
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function makeCsv() {
  const rows = [["日付", "完了", "予定数", "達成率(%)", "XP", "満足度", ...settings.cats.map(c => c + "(分)")]];
  for (const k of Object.keys(archive).sort()) {
    const r = archive[k];
    rows.push([k, r[0], r[1], r[1] ? Math.round(r[0] / r[1] * 100) : "", r[2], moods[k] || "", ...settings.cats.map((_, i) => (r[3] || [])[i] || 0)]);
  }
  return "\uFEFF" + rows.map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n"; // 先頭の BOM で、Excel でも文字化けしない
}
$("csvBtn").addEventListener("click", () => {
  save();
  saveFile(new File([makeCsv()], `schedule-records-${today}.csv`, { type: "text/csv" }), "CSV ファイルを保存しました（Excel やスプレッドシートで開けます）");
});

// ===== スワイプで日付を切り替え =====
let sx = null, sy = 0;
// リストの予定を横になぞる：右へ＝完了、左へ＝次の日に移す（日の切り替えより優先）
let swLi = null;
document.querySelector("main").addEventListener("touchstart", e => {
  if (tab !== "plan" || e.target.closest("input, textarea, svg")) { sx = null; return; } // 入力中や円グラフの上では切り替えない
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  swLi = e.target.closest("#list li[data-li]");
}, { passive: true });
document.querySelector("main").addEventListener("touchmove", e => {
  if (!swLi || sx === null) return;
  const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
  if (Math.abs(dy) > Math.abs(dx)) { swLi.style.transform = ""; swLi.className = swLi.className.replace(/ ?sw-\w+/g, ""); return; } // 縦のスクロール
  swLi.style.transform = `translateX(${Math.max(-120, Math.min(120, dx))}px)`;
  swLi.classList.toggle("sw-done", dx > 30); swLi.classList.toggle("sw-move", dx < -30);
}, { passive: true });
document.querySelector("main").addEventListener("touchend", e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  sx = null;
  if (swLi) {
    const li = swLi, it = items.find(x => x.id === Number(li.dataset.li));
    swLi = null; li.style.transform = ""; li.classList.remove("sw-done", "sw-move");
    if (Math.abs(dx) > 90 && Math.abs(dy) < 50 && it) {
      if (dx > 0 && !it.done) li.querySelector("[data-chk]").click();
      else if (dx < 0 && !it.done) { const m = moveToNext(it); if (m) toast(m, false); }
    }
    return;
  }
  if (Math.abs(dx) > 70 && Math.abs(dy) < 50) show(shift(cur, dx < 0 ? 1 : -1)); // 左へなぞる＝次の日
}, { passive: true });

// ===== 実際の時刻に合わせる =====
$("fitBtn").addEventListener("click", () => {
  const it = items.find(x => x.id === editId), s = it.as, e = it.doneAt;
  if (items.some(x => x !== it && s < x.end && x.start < e)) { $("msg").textContent = "ほかの予定と重なるので直せません"; return; }
  snap();
  if (it.pe == null) it.pe = it.end; // もとの予定の終わり（見積もりのずれを残すため）
  it.start = s; it.end = e;
  $("dlg").close();
  render();
  toast(`「${it.title}」を ${toHHMM(s)}〜${toHHMM(e)} に直しました`);
});

// ===== 開始時刻のお知らせ =====
let lastAlert = nowMin(); // 前回調べた時刻（開いた瞬間より前の予定は知らせない）
function checkAlerts() {
  const n = nowMin();
  if (n < lastAlert) lastAlert = -1; // 日付が変わった
  if (settings.alerts) for (const it of days[today] || []) {
    const at = it.start - settings.pre; // 知らせる時刻
    if (!it.done && at > lastAlert && at <= n) {
      const left = subOf(it.note).list.filter(x => !x.d).map(x => x.t);
      const text = (settings.pre ? `あと${settings.pre}分で「${it.title}」` : `「${it.title}」の時間です`) + `（${toHHMM(it.start)}〜${toHHMM(it.end)}）`
        + (left.length ? `\n準備：${left.join("、")}` : ""); // まだのチェック項目（持ち物など）も添える
      toast(text, false);
      if (settings.sound) beep();
      navigator.vibrate?.(200);
      if (window.Notification && Notification.permission === "granted")
        navigator.serviceWorker?.ready.then(r => r.showNotification("予定の時間です", { body: text, icon: "icon-192.png", tag: "start" })).catch(() => {});
    }
  }
  lastAlert = n;
  dueAlert(n);
  eveAlert(n);
}
// しめきりが今日（または過ぎた）やることを、1日1回、朝7時以降に知らせる
function dueAlert(n) {
  if (!settings.alerts || n < 420 || get("schedule-due-alert", "") === today) return;
  const d = todos.filter(t => t.due && t.due <= today);
  if (!d.length) return;
  put("schedule-due-alert", today);
  const text = `しめきり：${d.map(t => t.title + (t.due < today ? "（過ぎています）" : "")).join("、")}`;
  toast(text, false);
  if (window.Notification && Notification.permission === "granted")
    navigator.serviceWorker?.ready.then(r => r.showNotification("今日しめきりのやること", { body: text, icon: "icon-192.png", tag: "due" })).catch(() => {});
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
const MODES = [["", "端末に合わせる"], ["light", "ライト"], ["dark", "ダーク"]];
function drawModes() {
  $("modes").innerHTML = MODES.map(([v, n]) => `<button type="button" data-mode="${v}" aria-pressed="${(settings.mode || "") === v}">${n}</button>`).join("");
}
$("modes").addEventListener("click", e => {
  const b = e.target.closest("[data-mode]");
  if (!b) return;
  settings.mode = b.dataset.mode || undefined; put(SET_KEY, settings); applyTheme(); drawModes();
});
function drawSettings() {
  drawThemes(); drawModes();
  $("setAlert").textContent = settings.alerts ? "オン" : "オフ";
  $("setAlert").setAttribute("aria-pressed", settings.alerts);
  $("setSound").textContent = settings.sound ? "オン" : "オフ";
  $("setSound").setAttribute("aria-pressed", settings.sound);
  $("setWs").textContent = (settings.ws ?? 1) ? "月曜日" : "日曜日";
  $("setHol").textContent = holOff() ? "オン" : "オフ"; $("setHol").setAttribute("aria-pressed", holOff());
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
$("setHol").addEventListener("click", () => { settings.holOff = !holOff(); put(SET_KEY, settings); drawSettings(); refresh(); });
$("setWs").addEventListener("click", () => { settings.ws = (settings.ws ?? 1) ? 0 : 1; put(SET_KEY, settings); drawSettings(); refresh(); });
$("setSound").addEventListener("click", () => { settings.sound = !settings.sound; put(SET_KEY, settings); drawSettings(); });
$("notifyBtn").addEventListener("click", () => {
  Notification.requestPermission().then(p => { menuMsg(p === "granted" ? "通知を許可しました" : "通知は許可されませんでした"); drawSettings(); });
});
// 音はユーザーが画面に触れたときにしか準備できないので、最初のタッチで準備しておく
addEventListener("pointerdown", () => {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
}, { once: true });

// 夜9時以降に1回：明日の最初の予定と、明日の予定のまだのチェック項目（持ち物など）を知らせる
function eveAlert(n) {
  if (!settings.alerts || n < 1260 || get("schedule-eve-alert", "") === today) return;
  const t = shift(today, 1), a = [...(days[t] || [])].sort((x, y) => x.start - y.start);
  const tpl = !a.length && tplFor(t); // 予定はまだないが、曜日のテンプレートが入る日
  if (!a.length && !tpl) return;
  put("schedule-eve-alert", today);
  const prep = a.flatMap(x => subOf(x.note).list.filter(y => !y.d).map(y => y.t));
  const text = (a.length ? `明日の最初の予定：${toHHMM(a[0].start)} ${a[0].title}（全${a.length}件）` : `明日は「${tpl}」のテンプレートが入ります`)
    + (prep.length ? `\n準備：${[...new Set(prep)].join("、")}` : "");
  toast(text, false);
  if (window.Notification && Notification.permission === "granted")
    navigator.serviceWorker?.ready.then(r => r.showNotification("明日の準備", { body: text, icon: "icon-192.png", tag: "eve" })).catch(() => {});
}
