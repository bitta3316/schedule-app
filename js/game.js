// 分刻み予定表：XP・レベル・バッジ・育つ木
// ※ ファイルは index.html に書いた順に読み込まれ、すべてのファイルで変数と関数を共有します。
"use strict";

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
    checkRewards(); saveGame();
  }
  checkBadges();
}
// ===== ごほうびの約束：「Lv.○ になったら △△」を自分で決める =====
function drawReward() {
  const l = lvl(game.xp), rw = (game.rewards || []).filter(r => !r.got).sort((a, b) => a.lv - b.lv)[0];
  // 15秒ごとの再描画で、入力中の文字を消さない
  if (!rw && $("rwForm") && ($("reward").contains(document.activeElement) || $("rwText").value)) return;
  $("reward").innerHTML = rw
    ? `🎁 Lv.${rw.lv} になったら「${esc(rw.text)}」<span class="sub">あと ${Math.max(0, lvXp(rw.lv) - game.xp)} XP</span><button data-rw="del" class="x" aria-label="やめる">×</button>`
    : `<form id="rwForm" class="rwf"><span>🎁 Lv.</span><input type="number" id="rwLv" value="${l + 1}" min="${l + 1}" max="99" inputmode="numeric" aria-label="レベル">
       <input type="text" id="rwText" placeholder="ごほうび（例：ケーキ）" maxlength="30" autocomplete="off"><button>決める</button></form>`;
}
$("reward").addEventListener("submit", e => {
  e.preventDefault();
  const t = $("rwText").value.trim(), lv = Math.round(Number($("rwLv").value));
  if (!t) return;
  if (!(lv > lvl(game.xp))) { toast("今より上のレベルにしてください", false); return; }
  (game.rewards ||= []).push({ lv, text: t, got: false });
  saveGame(); drawReward();
});
$("reward").addEventListener("click", e => {
  if (e.target.dataset.rw !== "del") return;
  const rw = game.rewards.filter(r => !r.got).sort((a, b) => a.lv - b.lv)[0];
  game.rewards = game.rewards.filter(r => r !== rw);
  saveGame(); drawReward();
});
// レベルが届いたごほうびを「もらえる」にする
function checkRewards() {
  for (const r of game.rewards || []) if (!r.got && lvl(game.xp) >= r.lv) {
    r.got = today;
    setTimeout(() => toast(`🎁 ごほうび解禁！「${r.text}」を楽しんでください`, false), 1800);
  }
}
function checkBadges() {
  const got = BADGES.filter(([id, , , ok]) => !game.badges[id] && ok(game));
  if (!got.length) return;
  for (const [id] of got) game.badges[id] = today;
  saveGame();
  toast("バッジ獲得：" + got.map(b => b[1]).join("、"), false);
  confetti();
}
// it から開始時刻を前へさかのぼって、時間内に完了した予定がいくつ続いているか
function combo(it) {
  const before = items.filter(x => x.start <= it.start).sort((a, b) => b.start - a.start);
  let c = 0;
  for (const x of before) { if (x === it || (x.done && x.ontime)) c++; else break; }
  return c;
}
// チェックを付けた／外したとき
function onCheck(box) {
  const it = items.find(x => x.id === Number(box.dataset.chk));
  it.done = box.checked;
  if (it.done && cur <= today) { // 未来の日の予定には XP なし
    let x = Math.max(1, Math.round((it.end - it.start) / 5));
    if (cur === today && nowMin() <= it.end + 10) { x = Math.round(x * 1.5); it.ontime = true; } // 時間内ボーナス
    // 終わりの記録：「始めた」を押した予定か、終わりから30分以内のチェックだけ（あとでまとめてチェックしたときの時刻は記録しない）
    if (cur === today && (it.as != null || nowMin() <= it.end + 30)) it.doneAt = nowMin();
    // コンボ：時間内の完了が開始順に続いた数。2つ目から +2, +4 …（最大 +10）
    const c = it.ontime ? combo(it) : 0;
    if (c >= 2) {
      const bonus = Math.min(10, (c - 1) * 2);
      x += bonus;
      game.maxCombo = Math.max(game.maxCombo || 0, c);
      const r = box.getBoundingClientRect();
      floatText(`コンボ ×${c}！`, r.left + 40, r.top - 24);
    }
    it.xp = x;
    if (it.start < 360) game.early = true;
    ding(); navigator.vibrate?.(15);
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
