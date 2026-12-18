// 打字防衛戰 Typing Defense — p5.js
// 單字從上方掉落，完整拼出後爆炸消失；速度與同屏單字數隨等級增加。
// 排行榜存在 localStorage（p5.js Web Editor 沒有後端）。

// 每個單字：[英文, 中文]
const WORDS = [
  ["cat","貓"], ["dog","狗"], ["sun","太陽"], ["moon","月亮"], ["star","星星"], ["fish","魚"], ["bird","鳥"], ["tree","樹"], ["book","書"], ["key","鑰匙"],
  ["apple","蘋果"], ["banana","香蕉"], ["orange","柳橙"], ["grape","葡萄"], ["lemon","檸檬"], ["peach","桃子"], ["melon","甜瓜"], ["berry","莓果"],
  ["happy","快樂的"], ["smile","微笑"], ["music","音樂"], ["dance","跳舞"], ["river","河流"], ["ocean","海洋"], ["cloud","雲"], ["rain","雨"], ["snow","雪"], ["wind","風"],
  ["tiger","老虎"], ["panda","貓熊"], ["zebra","斑馬"], ["horse","馬"], ["sheep","綿羊"], ["mouse","老鼠"], ["snake","蛇"], ["whale","鯨魚"], ["shark","鯊魚"], ["eagle","老鷹"],
  ["school","學校"], ["friend","朋友"], ["family","家庭"], ["garden","花園"], ["window","窗戶"], ["bridge","橋"], ["castle","城堡"], ["rocket","火箭"], ["planet","行星"], ["island","島嶼"],
  ["morning","早晨"], ["evening","傍晚"], ["journey","旅程"], ["rainbow","彩虹"], ["thunder","雷"], ["crystal","水晶"], ["diamond","鑽石"], ["emerald","祖母綠"], ["sapphire","藍寶石"],
  ["computer","電腦"], ["keyboard","鍵盤"], ["elephant","大象"], ["butterfly","蝴蝶"], ["adventure","冒險"], ["chocolate","巧克力"], ["pineapple","鳳梨"], ["strawberry","草莓"],
  ["velocity","速度"], ["gravity","重力"], ["galaxy","星系"], ["nebula","星雲"], ["comet","彗星"], ["orbit","軌道"], ["lunar","月球的"], ["solar","太陽的"], ["cosmic","宇宙的"], ["space","太空"],
  ["quick","快速的"], ["bright","明亮的"], ["silent","安靜的"], ["gentle","溫柔的"], ["brave","勇敢的"], ["clever","聰明的"], ["golden","金色的"], ["silver","銀色的"], ["velvet","天鵝絨"], ["amber","琥珀"],
  ["forest","森林"], ["desert","沙漠"], ["valley","山谷"], ["harbor","港口"], ["meadow","草地"], ["canyon","峽谷"], ["glacier","冰河"], ["volcano","火山"], ["lagoon","潟湖"], ["oasis","綠洲"],
  ["pencil","鉛筆"], ["paper","紙"], ["ruler","尺"], ["eraser","橡皮擦"], ["notebook","筆記本"], ["backpack","背包"], ["umbrella","雨傘"], ["bicycle","腳踏車"], ["airplane","飛機"], ["train","火車"],
  ["winter","冬天"], ["summer","夏天"], ["spring","春天"], ["autumn","秋天"], ["season","季節"], ["weather","天氣"], ["breeze","微風"], ["storm","暴風雨"], ["frost","霜"], ["flame","火焰"]
];

const DIFFICULTY = {
  easy:   { baseSpeed: 0.55, spawnMs: 2400, maxWords: 3, speedUp: 0.10 },
  normal: { baseSpeed: 0.85, spawnMs: 1900, maxWords: 4, speedUp: 0.15 },
  hard:   { baseSpeed: 1.25, spawnMs: 1400, maxWords: 5, speedUp: 0.22 }
};

const EN_FONT = "Consolas, monospace";
const ZH_FONT = "PingFang TC, Microsoft JhengHei, sans-serif";

let difficulty = "normal";
let wordMode = "en"; // en：看英文打英文（附中文） | zh：看中文打英文
let gameState = "menu"; // menu | playing | paused | over
let words = [];
let particles = [];
let rings = [];
let floaters = [];
let stars = [];
let score = 0, combo = 0, bestCombo = 0, lives = 3, level = 1;
let destroyed = 0, totalKeys = 0, correctKeys = 0;
let startTime = 0, lastSpawn = 0, lastLevelUp = 0, elapsedBeforePause = 0;
let typed = "";
let target = null;
let soundOn = true;
let audioCtx = null;
let shake = 0;
let lastSubmittedName = "";

const $ = (id) => document.getElementById(id);

function setup() {
  const holder = $("canvas-holder");
  const c = createCanvas(holder.clientWidth, stageHeight());
  c.parent("canvas-holder");
  textFont(EN_FONT);
  for (let i = 0; i < 90; i++) {
    stars.push({ x: random(1), y: random(1), r: random(1, 2.6), tw: random(TWO_PI) });
  }
  wireUI();
  updateHUD();
  renderLeaderboard();
}

function stageHeight() {
  return Math.max(420, Math.min(640, window.innerHeight - 230));
}

function windowResized() {
  const holder = $("canvas-holder");
  resizeCanvas(holder.clientWidth, stageHeight());
}

function draw() {
  background(13, 20, 48);
  drawStars();
  drawDefenseLine();

  if (shake > 0) {
    translate(random(-shake, shake), random(-shake, shake));
    shake *= 0.85;
    if (shake < 0.3) shake = 0;
  }

  if (gameState === "playing") updateGame();
  drawWords();
  drawEffects();

  if (gameState === "paused") {
    fill(5, 8, 24, 170);
    rect(0, 0, width, height);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(42);
    text("⏸ 已暫停", width / 2, height / 2);
  }
}

function drawStars() {
  noStroke();
  for (const s of stars) {
    const a = 90 + 70 * sin(frameCount * 0.03 + s.tw);
    fill(200, 215, 255, a);
    circle(s.x * width, s.y * height, s.r);
  }
}

function defenseY() { return height - 46; }

function drawDefenseLine() {
  const y = defenseY();
  stroke(255, 84, 104, 200);
  strokeWeight(2);
  drawingContext.setLineDash([10, 8]);
  line(0, y, width, y);
  drawingContext.setLineDash([]);
  noStroke();
  fill(255, 120, 140, 160);
  textAlign(LEFT, BOTTOM);
  textSize(12);
  text("防線", 8, y - 4);
}

function updateGame() {
  const now = millis();
  const cfg = DIFFICULTY[difficulty];

  if (now - lastLevelUp > 18000) {
    level++;
    lastLevelUp = now;
    addFloater(width / 2, 70, "LEVEL " + level + "!", color(255, 200, 80), 30);
    playTone(660, 0.12, "triangle");
    setTimeout(() => playTone(880, 0.14, "triangle"), 110);
  }

  const maxWords = cfg.maxWords + Math.floor((level - 1) / 2);
  const spawnMs = Math.max(650, cfg.spawnMs - (level - 1) * 140);
  if (words.length < maxWords && now - lastSpawn > spawnMs) {
    spawnWord();
    lastSpawn = now;
  }

  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i];
    w.y += w.speed;
    w.wobble += 0.04;
    if (w.y > defenseY()) {
      explode(w.x, defenseY(), color(255, 84, 104), 26);
      addFloater(w.x, defenseY() - 30, w.text + " " + w.zh, color(255, 140, 155), 20); // 漏掉時顯示答案
      words.splice(i, 1);
      if (target === w) { target = null; typed = ""; syncInput(); }
      lives--;
      combo = 0;
      shake = 9;
      playTone(140, 0.25, "sawtooth");
      updateHUD();
      if (lives <= 0) gameOver();
    }
  }
  updateHUD();
}

function spawnWord() {
  const cfg = DIFFICULTY[difficulty];
  const maxLen = Math.min(10, 4 + level);
  const pool = WORDS.filter(([en]) => en.length <= maxLen && !words.some((o) => o.text === en));
  const [text, zh] = random(pool.length ? pool : WORDS);
  const wWidth = bubbleWidth(text, zh);
  let x = random(wWidth / 2 + 10, width - wWidth / 2 - 10);
  for (let tries = 0; tries < 8; tries++) {
    if (!words.some((o) => o.y < 70 && Math.abs(o.x - x) < (o.w + wWidth) / 2 + 12)) break;
    x = random(wWidth / 2 + 10, width - wWidth / 2 - 10);
  }
  words.push({
    text, zh, x, y: -30, w: wWidth,
    speed: (cfg.baseSpeed + (level - 1) * cfg.speedUp) * random(0.85, 1.2),
    wobble: random(TWO_PI),
    hue: random([45, 160, 200, 275, 330])
  });
}

function drawWords() {
  textAlign(CENTER, CENTER);
  for (const w of words) {
    const x = w.x + sin(w.wobble) * 4;
    const isTarget = target === w;
    const matched = isTarget ? typed.length : 0;

    push();
    translate(x, w.y);
    rectMode(CENTER);
    stroke(isTarget ? color(255, 200, 80) : color(70, 85, 160));
    strokeWeight(isTarget ? 3 : 1.5);
    fill(20, 28, 66, 235);
    rect(0, 0, w.w, 56, 18);
    noStroke();

    if (wordMode === "zh") {
      // 看中文打英文：上面大字中文，下面用底線提示字母數與已打的字母
      textFont(ZH_FONT);
      textAlign(CENTER, CENTER);
      textSize(24);
      fill(238, 241, 255);
      text(w.zh, 0, -9);
      const hint = [...w.text].map((ch, i) => (i < matched ? ch : "_"));
      drawLetters(hint, matched, 17, 15, 4);
    } else {
      // 看英文打英文：上面英文，下面小字中文
      drawLetters([...w.text], matched, 24, -9, 0);
      textFont(ZH_FONT);
      textAlign(CENTER, CENTER);
      textSize(15);
      fill(147, 160, 212);
      text(w.zh, 0, 15);
    }
    textFont(EN_FONT);
    pop();
  }
  textAlign(CENTER, CENTER);
}

// 逐字畫出字母：前 matched 個是綠色（已打對），其餘白色
function drawLetters(chars, matched, size, y, gap) {
  textFont(EN_FONT);
  textSize(size);
  textAlign(LEFT, CENTER);
  const totalW = chars.reduce((sum, ch) => sum + textWidth(ch), 0) + gap * (chars.length - 1);
  let cx = -totalW / 2;
  chars.forEach((ch, i) => {
    fill(i < matched ? color(125, 255, 178) : color(238, 241, 255));
    text(ch, cx, y + 1);
    cx += textWidth(ch) + gap;
  });
}

// 泡泡寬度：取英文、中文、底線提示三者最寬的
function bubbleWidth(en, zh) {
  textFont(EN_FONT);
  textSize(24);
  const enW = textWidth(en);
  textSize(17);
  const hintW = textWidth("_") * en.length + 4 * (en.length - 1);
  textFont(ZH_FONT);
  textSize(24);
  const zhW = textWidth(zh);
  textFont(EN_FONT);
  return Math.max(enW, hintW, zhW) + 30;
}

function drawEffects() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.life -= 0.025;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    noStroke();
    const c = color(p.col);
    c.setAlpha(255 * p.life);
    fill(c);
    circle(p.x, p.y, p.r * p.life + 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += 4.2; r.life -= 0.05;
    if (r.life <= 0) { rings.splice(i, 1); continue; }
    noFill();
    const c = color(r.col);
    c.setAlpha(220 * r.life);
    stroke(c);
    strokeWeight(3);
    circle(r.x, r.y, r.r * 2);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 0.9; f.life -= 0.02;
    if (f.life <= 0) { floaters.splice(i, 1); continue; }
    noStroke();
    const c = color(f.col);
    c.setAlpha(255 * f.life);
    fill(c);
    textAlign(CENTER, CENTER);
    textSize(f.size);
    textStyle(BOLD);
    text(f.text, f.x, f.y);
    textStyle(NORMAL);
  }
}

function explode(x, y, col, count) {
  for (let i = 0; i < count; i++) {
    const a = random(TWO_PI), sp = random(1, 5.2);
    particles.push({ x, y, vx: cos(a) * sp, vy: sin(a) * sp - 1, r: random(3, 8), life: 1, col });
  }
  rings.push({ x, y, r: 8, life: 1, col });
}

function addFloater(x, y, text, col, size) {
  floaters.push({ x, y, text, col, size: size || 22, life: 1 });
}

// ---- 打字處理 ----
function handleTyping(value) {
  if (gameState !== "playing") return;
  value = value.toLowerCase().replace(/[^a-z]/g, "");

  if (value.length > typed.length) {
    const ch = value[value.length - 1];
    totalKeys++;
    if (!target) {
      const candidates = words.filter((w) => w.text.startsWith(value));
      target = candidates.sort((a, b) => b.y - a.y)[0] || null;
    }
    if (target && target.text.startsWith(value)) {
      correctKeys++;
      typed = value;
      playTone(520 + typed.length * 40, 0.05, "sine");
      if (typed === target.text) destroyTarget();
    } else {
      combo = 0;
      flashError();
      playTone(180, 0.09, "square");
      typed = target ? typed : "";
    }
  } else {
    typed = value;
    if (typed === "") target = null;
  }
  syncInput();
  updateHUD();
}

function destroyTarget() {
  const w = target;
  const heightBonus = Math.max(0, Math.round((defenseY() - w.y) / 12));
  combo++;
  bestCombo = Math.max(bestCombo, combo);
  const gained = w.text.length * 10 + heightBonus + (combo - 1) * 5;
  score += gained;
  destroyed++;
  explode(w.x, w.y, color(255, 190, 70), 34);
  addFloater(w.x, w.y - 26, "+" + gained, color(255, 220, 120), 24);
  addFloater(w.x, w.y + 6, w.text + " " + w.zh, color(200, 215, 255), 18); // 擊破時顯示中英對照
  if (combo >= 3) addFloater(w.x, w.y - 52, "連擊 ×" + combo, color(125, 255, 178), 18);
  playTone(880, 0.1, "triangle");
  setTimeout(() => playTone(1320, 0.14, "triangle"), 70);
  words = words.filter((o) => o !== w);
  target = null;
  typed = "";
}

function flashError() {
  const input = $("typing-input");
  input.classList.add("error");
  setTimeout(() => input.classList.remove("error"), 160);
}

function syncInput() {
  const input = $("typing-input");
  if (input.value !== typed) input.value = typed;
}

// ---- 遊戲流程 ----
function startGame() {
  words = []; particles = []; rings = []; floaters = [];
  score = 0; combo = 0; bestCombo = 0; lives = 3; level = 1;
  destroyed = 0; totalKeys = 0; correctKeys = 0;
  typed = ""; target = null; lastSubmittedName = "";
  startTime = millis(); lastSpawn = 0; lastLevelUp = millis();
  gameState = "playing";
  $("overlay").classList.add("hidden");
  $("score-form").classList.add("hidden");
  $("leaderboard").classList.add("hidden");
  const input = $("typing-input");
  input.disabled = false;
  input.value = "";
  input.focus();
  $("pause-btn").disabled = false;
  $("pause-btn").textContent = "暫停";
  spawnWord();
  updateHUD();
}

function togglePause() {
  if (gameState === "playing") {
    gameState = "paused";
    elapsedBeforePause = millis() - startTime;
    $("pause-btn").textContent = "繼續";
  } else if (gameState === "paused") {
    gameState = "playing";
    startTime = millis() - elapsedBeforePause;
    lastLevelUp = millis() - (18000 - 18000); // 重置升級計時，避免暫停後立刻升級
    lastSpawn = millis();
    $("pause-btn").textContent = "暫停";
    $("typing-input").focus();
  }
}

function gameOver() {
  gameState = "over";
  $("typing-input").disabled = true;
  $("pause-btn").disabled = true;
  $("overlay").classList.remove("hidden");
  $("overlay-text").textContent =
    "遊戲結束！你擊破了 " + destroyed + " 個單字，最高連擊 ×" + bestCombo +
    "，正確率 " + accuracy() + "%，WPM " + wpm() + "。";
  $("final-score").textContent = "最終分數：" + score;
  $("score-form").classList.remove("hidden");
  $("start-btn").textContent = "再玩一次";
  renderLeaderboard();
  $("leaderboard").classList.remove("hidden");
  setTimeout(() => $("player-name").focus(), 50);
}

function accuracy() {
  return totalKeys === 0 ? 100 : Math.round((correctKeys / totalKeys) * 100);
}

function wpm() {
  const minutes = Math.max(0.1, (millis() - startTime) / 60000);
  return Math.round((correctKeys / 5) / minutes);
}

function updateHUD() {
  $("score").textContent = score;
  $("combo").textContent = "×" + combo;
  $("level").textContent = level;
  $("lives").textContent = "❤️".repeat(Math.max(0, lives)) || "💔";
  $("accuracy").textContent = accuracy() + "%";
  $("wpm").textContent = gameState === "playing" || gameState === "over" ? wpm() : 0;
}

// ---- 排行榜（localStorage）----
const LB_KEY = "typing-defense-leaderboard";

function loadLeaderboard() {
  try { return JSON.parse(localStorage.getItem(LB_KEY)) || []; }
  catch (e) { return []; }
}

function submitScore(name) {
  const list = loadLeaderboard();
  list.push({ name, score, level, date: new Date().toISOString().slice(0, 10) });
  list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 10);
  localStorage.setItem(LB_KEY, JSON.stringify(top));
  lastSubmittedName = name;
  renderLeaderboard();
}

function renderLeaderboard() {
  const list = loadLeaderboard();
  const ol = $("leaderboard-list");
  ol.innerHTML = "";
  if (list.length === 0) {
    ol.innerHTML = "<li>還沒有紀錄，來當第一名！</li>";
    return;
  }
  list.forEach((entry, i) => {
    const li = document.createElement("li");
    if (entry.name === lastSubmittedName && entry.score === score) li.className = "me";
    li.innerHTML = "";
    const nameSpan = document.createElement("span");
    nameSpan.textContent = entry.name;
    const scoreSpan = document.createElement("span");
    scoreSpan.className = "lb-score";
    scoreSpan.textContent = entry.score;
    li.appendChild(nameSpan);
    li.appendChild(scoreSpan);
    ol.appendChild(li);
  });
}

// ---- 音效 ----
function playTone(freq, dur, type) {
  if (!soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (e) { /* 音效失敗不影響遊戲 */ }
}

// ---- UI 綁定 ----
function wireUI() {
  document.querySelectorAll("[data-diff]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-diff]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      difficulty = btn.dataset.diff;
    });
  });
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-mode]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      wordMode = btn.dataset.mode;
    });
  });

  $("start-btn").addEventListener("click", startGame);
  $("pause-btn").addEventListener("click", togglePause);
  $("sound-btn").addEventListener("click", () => {
    soundOn = !soundOn;
    $("sound-btn").textContent = soundOn ? "🔊 音效" : "🔇 靜音";
  });

  const input = $("typing-input");
  input.addEventListener("input", () => handleTyping(input.value));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") togglePause();
  });

  $("score-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("player-name").value.trim() || "無名玩家";
    submitScore(name);
    $("score-form").classList.add("hidden");
    $("leaderboard").classList.remove("hidden");
  });

  document.addEventListener("keydown", (e) => {
    if (gameState === "playing" && document.activeElement !== input && /^[a-zA-Z]$/.test(e.key)) {
      input.focus();
    }
    if (e.key === "Escape" && (gameState === "playing" || gameState === "paused")) togglePause();
  });
}
