// ===== 사마귀 테라리움 : 게임 =====
'use strict';
{
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAVE_KEY = 'mantis-terrarium-v1';
// 받침에 따라 조사 고르기: j('조약돌', '을/를') → '조약돌을'
function j(w, pair) {
  const [a, b] = pair.split('/');
  const c = String(w).charCodeAt(String(w).length - 1);
  const has = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 !== 0 : false;
  return w + (has ? a : b);
}

// 지역 그룹 (data.js 순서 기준)
const GROUPS = [['all', '전체'], ['korea', '한국'], ['asia', '아시아'], ['africa', '아프리카·유럽'], ['america', '아메리카'], ['oceania', '오세아니아']];
SPECIES.forEach((sp, i) => { sp.grp = i < 6 ? 'korea' : i < 22 ? 'asia' : i < 40 ? 'africa' : i < 49 ? 'america' : 'oceania'; });

// ---------- 저장 ----------
let S = null;
function freshState() {
  return { v: 1, coins: 40, tickets: 0, owned: {}, active: null, theme: 'forest', themes: ['forest'], decor: {}, decorOwned: {},
    objs: [], missions: [], counters: {}, skins: 0, sound: true, music: true, tut: 0, lastSeen: Date.now(), layT: 0, totalHearts: 0, seenFacts: 0, decorX: {}, photos: [], feedMode: 'drop', twHint: 0 };
}
function load() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return Object.assign(freshState(), s); } } catch (e) { /* 저장소 없음 */ }
  return null;
}
let saveT = 0;
function save() { try { S.lastSeen = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } }
function rec() { return S.owned[S.active]; }
function spec() { return SPECIES_BY_ID[S.active]; }
function newRec(id, shiny) {
  const sp = SPECIES_BY_ID[id];
  return { stars: 0, shiny: !!shiny, showShiny: !!shiny, stage: 0, xp: 0, name: sp.ko, full: 70, hyd: 70, clean: 100, joy: 10 };
}

// ---------- 소리 ----------
const AU = {
  ctx: null, master: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
      this.startMusic();
    } catch (e) { this.ctx = null; }
  },
  tone(f, d = 0.1, type = 'square', v = 0.08, delay = 0, slide = 0) {
    if (!this.ctx || !S || !S.sound) return;
    const t0 = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t0 + d);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + d + 0.02);
  },
  noise(d = 0.1, v = 0.08, hp = 1000, delay = 0) {
    if (!this.ctx || !S || !S.sound) return;
    const t0 = this.ctx.currentTime + delay, n = Math.floor(this.ctx.sampleRate * d);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v;
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(this.master); src.start(t0);
  },
  sfx(name) {
    switch (name) {
      case 'coin': this.tone(988, 0.06, 'square', 0.05); this.tone(1319, 0.14, 'square', 0.05, 0.06); break;
      case 'pop': this.tone(660, 0.08, 'triangle', 0.1, 0, 300); break;
      case 'click': this.tone(520, 0.04, 'square', 0.04); break;
      case 'strike': this.noise(0.08, 0.12, 2500); this.tone(220, 0.08, 'sawtooth', 0.05, 0, -120); break;
      case 'miss': this.tone(330, 0.18, 'triangle', 0.08, 0, -160); break;
      case 'munch': for (let i = 0; i < 3; i++) this.noise(0.04, 0.06, 1800, i * 0.13); break;
      case 'spray': this.noise(0.18, 0.05, 4000); break;
      case 'drink': this.tone(880, 0.05, 'sine', 0.08); this.tone(1100, 0.06, 'sine', 0.06, 0.07); break;
      case 'heart': this.tone(784, 0.08, 'triangle', 0.08); this.tone(1046, 0.12, 'triangle', 0.08, 0.08); break;
      case 'molt': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.08, i * 0.09)); break;
      case 'crack': this.noise(0.06, 0.14, 1200); this.tone(200, 0.06, 'square', 0.05); break;
      case 'hatch': [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'square', 0.05, i * 0.07)); this.noise(0.3, 0.06, 3000, 0.05); break;
      case 'legend': [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.25, 'square', 0.05, i * 0.09)); break;
      case 'buy': this.tone(700, 0.06, 'square', 0.05); this.tone(1050, 0.1, 'square', 0.05, 0.06); break;
      case 'no': this.tone(200, 0.15, 'square', 0.05); break;
      case 'wow': this.tone(300, 0.3, 'sawtooth', 0.04, 0, 500); this.tone(90, 0.2, 'sine', 0.12, 0, -30); break;
      case 'shutter': this.noise(0.04, 0.12, 3000); this.noise(0.06, 0.08, 1500, 0.07); this.tone(1800, 0.03, 'square', 0.03, 0.07); break;
      case 'ready': this.tone(988, 0.06, 'triangle', 0.07); this.tone(1319, 0.09, 'triangle', 0.06, 0.06); break;
      case 'tick': this.tone(1568 + Math.random() * 200, 0.03, 'square', 0.022); break;
      case 'thud': this.tone(110, 0.12, 'sine', 0.16, 0, -50); this.noise(0.05, 0.07, 700); break;
    }
  },
  startMusic() {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    let idx = 4, beat = 0;
    const step = () => {
      if (this.ctx && S && S.sound && S.music && document.visibilityState === 'visible') {
        const night = isNight();
        const base = night ? 196 : 262;
        if (Math.random() < 0.7) {
          idx = clamp(idx + Math.floor(rand(-2, 3)), 0, scale.length - 1);
          this.tone(base * Math.pow(2, scale[idx] / 12), 0.5, 'triangle', 0.028);
        }
        if (beat % 4 === 0) this.tone(base / 2 * Math.pow(2, pick([0, 5, 7, -3]) / 12), 0.9, 'sine', 0.035);
        beat++;
      }
      setTimeout(step, isNight() ? 620 : 460);
    };
    setTimeout(step, 600);
  },
};

// ---------- 아이콘 ----------
const ICON = {};
// 받은 픽셀 아이콘이 있으면 그걸 쓰고, 없으면 코드로 그린 아이콘
const ICON_SPR = { clean: 'ic_broom', sparkle: 'ic_clean', skin: 'ic_skin', full: null, food: 'ic_food', spray: 'ic_spray', decor: 'ic_fern', egg: 'ic_ooth', book: 'ic_dex', mission: 'ic_list', coin: 'ic_coin', drop: 'ic_drop', smile: 'ic_heart', camera: null, tweezers: 'ic_tweezers' };
function sprURL(name) {
  const r = sprRect(name); if (!r) return null;
  try { const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(ART.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); return c.toDataURL(); } catch (e) { return null; }
}
function icon(name) {
  if (ICON[name]) return ICON[name];
  const u = ICON_SPR[name] && sprURL(ICON_SPR[name]);
  return u ? (ICON[name] = u) : ART.ready || !ICON_SPR[name] ? (ICON[name] = iconURL(name, 20)) : iconURL(name, 20);
}
function applyIcons() { for (const el of $$('img[data-icon]')) el.src = icon(el.dataset.icon); }
const PREY_IMG = {};
function preyImg(id) {
  if (!PREY_IMG[id] && sprRect('pr_' + id)) PREY_IMG[id] = sprURL('pr_' + id);
  if (!PREY_IMG[id]) { const B = new PixBuf(30, 20); drawPrey(B, id, 15, 12, 0.3, 1, 2); B.outline(); PREY_IMG[id] = B.toCanvas().toDataURL(); }
  return PREY_IMG[id];
}
const EGG_IMG = {};
function eggImg(e, size = 48) {
  const k = e.id + size;
  if (!EGG_IMG[k]) { const B = new PixBuf(size, size); drawOotheca(B, size / 2, size / 2, size * 0.42, e.shell, 0); EGG_IMG[k] = B.toCanvas().toDataURL(); }
  return EGG_IMG[k];
}

// ---------- 캔버스 ----------
const cv = $('#scene'), ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
const dyn = new PixBuf(SW, SH);
const dynCv = document.createElement('canvas'); dynCv.width = SW; dynCv.height = SH;
const dynCtx = dynCv.getContext('2d');
const FONT = "11px 'Galmuri11', sans-serif";

// 작은 스프라이트
function mkSprite(w, h, fn) { const B = new PixBuf(w, h); fn(B); B.outline(); return B.toCanvas(); }
const SPR = {
  heart: mkSprite(11, 10, B => { const c = u32('#ff5a8a'); B.circle(3, 3.5, 2.6, c); B.circle(7, 3.5, 2.6, c); B.poly([[0.6, 4], [9.4, 4], [5, 9]], c); B.px(2, 2, u32('#ffd0e0')); }),
  coin: mkSprite(10, 10, B => { B.circle(5, 5, 4, u32('#c8901a')); B.circle(5, 4.6, 3.4, u32('#ffd23a')); B.px(4, 3, u32('#fff4b0')); B.px(4, 4, u32('#fff4b0')); }),
  drop: mkSprite(5, 6, B => { B.circle(2.5, 3.5, 2, u32('#8ad0ff')); B.px(2, 1, u32('#8ad0ff')); B.px(2, 3, u32('#ffffff')); }),
};

let night = false;
function isNight() { const h = new Date().getHours(); return h >= 20 || h < 6; }

// ---------- 런타임 ----------
const G = { t: 0, prey: [], fx: [], hearts: [], drops: [], glassDrops: [], mode: null, foodSel: null, spraying: false, sprayPos: null, sprayT: 0, heartT: 0, factT: 60, shake: 0, hitstop: 0, flash: 0, amb: null };
let M = null; // 사마귀 런타임
function resetMantis() {
  M = { surf: 1, t: 110, flip: 1, state: 'idle', st: 0, walk: 0, walking: false, strike: 0, hold: 0, groom: 0, drink: 0, display: 0, headTurn: 0, headAng: 0,
    held: null, eatDur: 0, wanderT: 2, goal: null, taps: [], restT: 0, say: null, head: { x: 0, y: 0 }, claw: { x: 0, y: 0 }, body: { x: 0, y: 0 }, plan: null, planT: 0, misses: 0, petCd: 0, fullSaid: 0 };
}
function mSize() { return Math.max(22, adultPx(spec()) * STAGES[rec().stage].scale); }
function mPos() { return surfPos(M.surf, M.t); }
function reachPx() { const P = shapeOf(spec()); return (P.cox * 0.5 + P.fem + P.tib) * mSize() / 100 * 0.95; }
function coinMult() {
  const r = rec(), sp = spec();
  let m = RARITY[sp.r].mult * (1 + 0.1 * r.stars) * (r.shiny ? 1.5 : 1) * (r.stage === 4 ? 1.3 : 1);
  if (THEMES.find(t => t.id === S.theme).hab === (sp.hab === 'grass' ? 'forest' : sp.hab)) m *= 1.2;
  return m;
}
function decorCount() { return Object.keys(S.decor).filter(k => S.decor[k]).length; }
function mood() {
  const r = rec(), sp = spec();
  const hab = THEMES.find(t => t.id === S.theme).hab === sp.hab ? 8 : 0;
  return clamp(r.full * 0.32 + r.hyd * 0.28 + r.clean * 0.2 + Math.min(12, decorCount() * 2) + hab + r.joy * 0.35, 0, 100);
}

// ---------- 알림 ----------
function toast(msg, cls = '', ms = 2600) {
  const box = $('#toast');
  while (box.children.length > 1) box.firstChild.remove();
  const el = document.createElement('div'); el.className = 't ' + cls; el.innerHTML = msg;
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}
function say(text, dur = 1.8) { M.say = { text, t: dur }; }
function fxText(x, y, text, color = '#ffd23a') { G.fx.push({ k: 'text', x, y, vy: -14, life: 1.2, text, color }); }
function fxBurst(x, y, n, colors, spd = 40) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(spd * 0.3, spd); G.fx.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: rand(0.4, 0.9), c: pick(colors), g: 40 }); }
}
// --- pixelfx 아이디어(MIT)로 만든 연출: 빛 입자, 퍼지는 고리, 물결, 색종이, 빛기둥, 느낌표, 멈칫(hit-stop) ---
function fxGlow(x, y, n, colors, spd = 30, life = 0.8, up = -10) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(spd * 0.2, spd); G.fx.push({ k: 'glow', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + up, life: rand(life * 0.5, life), max: life, c: pick(colors), g: 0, drag: 0.94 }); }
}
function fxRing(x, y, c = '#ffffff', r1 = 16, life = 0.35) { G.fx.push({ k: 'ring', x, y, r: 1, r1, life, max: life, c }); }
function fxRipple(x, y, w = 10, c = '#d8f4ff') { G.fx.push({ k: 'ripple', x, y, w, life: 0.9, max: 0.9, c }); }
function fxConfetti(x, y, n = 30) {
  const cols = ['#ff6a8a', '#ffd23a', '#6ad0ff', '#8af06a', '#c08aff', '#ffffff'];
  for (let i = 0; i < n; i++) { const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), v = rand(50, 110); G.fx.push({ k: 'confetti', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1.4, 2.4), c: pick(cols), g: 90, drag: 0.97, spin: rand(0, 6), w: rand(8, 16) }); }
}
function fxPillar(x, y, c = '#fff6c0') { G.fx.push({ k: 'pillar', x, y, life: 1.6, max: 1.6, c }); }
function fxBang(x, y) { G.fx.push({ k: 'bang', x, y, life: 1.1, max: 1.1 }); }
function hitStop(t = 0.08, shake = 1.5) { G.hitstop = Math.max(G.hitstop, t); if (!RM) G.shake = Math.max(G.shake, shake); }
function coinFly(x, y, n) {
  const rc = cv.getBoundingClientRect(), pr = $('#coinPill').getBoundingClientRect();
  const tx = clamp((pr.left + pr.width * 0.25 - rc.left) / rc.width * SW, 0, SW), ty = (pr.top + pr.height / 2 - rc.top) / rc.height * SH;
  for (let i = 0; i < Math.min(5, n); i++) G.fx.push({ k: 'coinfly', x: x + rand(-4, 4), y: y + rand(-4, 4), sx: x, sy: y, tx, ty, life: 0.75 + i * 0.07, max: 0.75 + i * 0.07, vx: rand(-40, 40), vy: rand(-50, -20) });
}
function bumpPill(id) { const el = $(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

// ---------- 하트/동전 ----------
function spawnHearts(n, total, x, y) {
  n = Math.max(1, n); const each = Math.max(1, Math.round(total / n));
  for (let i = 0; i < n; i++) G.hearts.push({ x: x + rand(-6, 6), y: y - 4 - i * 3, vx: rand(-6, 6), vy: rand(-18, -10), v: each, age: -i * 0.15, sway: rand(0, 6) });
}
function collectHeart(h) {
  h.dead = true; addCoins(h.v, h.x, h.y); AU.sfx('coin');
  S.totalHearts++; mission('hearts', 1);
  fxBurst(h.x, h.y, 6, ['#ff8ab0', '#ffd23a', '#ffffff'], 30);
  fxRing(h.x, h.y, '#ffd0e0', 9, 0.25); coinFly(h.x, h.y, Math.max(1, h.v));
}
function addCoins(n, x, y) {
  S.coins += n; if (x !== undefined) fxText(x, y, '+' + n);
  hud(); bumpPill('#coinPill');
}
function spend(n) { if (S.coins < n) { toast('동전이 부족해요! 하트를 모아 보세요.', '', 1800); AU.sfx('no'); return false; } S.coins -= n; hud(); return true; }

// ---------- 미션 ----------
function newMission(exclude = []) {
  const pool = MISSION_POOL.filter(m => !exclude.includes(m.id));
  const m = pick(pool), n = pick(m.n);
  return { id: m.id, n, prog: 0, reward: Math.round(m.reward * (1 + (n - m.n[0]) / Math.max(1, m.n[0]) * 0.6)), text: m.text.replace('{n}', n) };
}
function fillMissions() { while (S.missions.length < 3) S.missions.push(newMission(S.missions.map(m => m.id))); }
function mission(id, k = 1) {
  S.counters[id] = (S.counters[id] || 0) + k;
  let done = false;
  for (const m of S.missions) if (m.id === id && m.prog < m.n) { m.prog = Math.min(m.n, m.prog + k); if (m.prog >= m.n) done = true; }
  if (done) { toast('미션 완료! <b>미션</b> 버튼에서 보상을 받아요', 'tip', 2400); AU.sfx('heart'); }
  hudDots();
}

// ---------- 먹이 ----------
function canEat(pid) { return PREY_BY_ID[pid].minStage <= rec().stage; }
function dropPrey(pid, x, y) {
  const p = PREY_BY_ID[pid];
  if (!canEat(pid)) { toast(`${j(p.ko, '은/는')} ${STAGES[p.minStage].short}부터 먹을 수 있어요`, '', 1800); return; }
  if (G.prey.length >= 8) { toast('먹이가 너무 많아요! 먼저 다 먹을 때까지 기다려요', '', 1800); return; }
  if (!spend(p.price)) return;
  AU.sfx('pop');
  for (let i = 0; i < p.count; i++) {
    G.prey.push({ type: pid, x: x + rand(-5, 5), y: Math.min(y, FLOOR - 2) + rand(-3, 3), vx: rand(-20, 20), vy: 0, move: p.move, t: rand(0, 5), age: 0, flip: 1,
      onFloor: false, jumpT: rand(1, 3), lure: 0, wx: rand(-1, 1), wy: rand(-1, 1) });
  }
  mission('feed', 1);
  if (S.tut === 0) { S.tut = 1; setTimeout(() => toast('사마귀가 먹이를 노려보고 있어요... 잡을 때까지 지켜봐요!', 'tip', 3200), 600); }
}
function updatePrey(dt) {
  for (const p of G.prey) {
    p.t += dt; p.age += dt;
    if (p.move === 'held') { // 핀셋에서 막 놓은 먹이: 잠깐 그 자리에 (사마귀가 못 잡으면 평소 먹이로 돌아감)
      p.heldT += dt;
      if (p.heldT > 3) { p.move = PREY_BY_ID[p.type].move; p.tw = false; }
      continue;
    }
    if (p.move === 'fly' || p.move === 'flutter') {
      const spd = p.type === 'fruitfly' ? 22 : p.move === 'flutter' ? 20 : 42;
      if (Math.random() < dt * 1.5) { p.wx = rand(-1, 1); p.wy = rand(-1, 1); }
      p.lure = Math.min(1, p.lure + dt * 0.04);
      const tx = M.head.x + M.flip * 14, ty = M.head.y - 4;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
      const k = 0.25 + p.lure * 0.9;
      const ax = p.wx + dx / d * k, ay = p.wy + dy / d * k + (p.move === 'flutter' ? Math.sin(p.t * 6) * 0.8 : 0);
      p.vx += (ax * spd - p.vx) * dt * 2.5; p.vy += (ay * spd - p.vy) * dt * 2.5;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 12) p.vx = Math.abs(p.vx); if (p.x > SW - 12) p.vx = -Math.abs(p.vx);
      if (p.y < 22) p.vy = Math.abs(p.vy); if (p.y > FLOOR - 4) p.vy = -Math.abs(p.vy);
      p.x = clamp(p.x, 10, SW - 10); p.y = clamp(p.y, 20, FLOOR - 3);
      p.flip = p.vx >= 0 ? 1 : -1;
    } else {
      // 바닥 생물
      if (!p.onFloor) { p.vy += 220 * dt; p.y += p.vy * dt; p.x += p.vx * dt * 0.3; if (p.y >= FLOOR - 1) { p.y = FLOOR - 1; p.vy = 0; p.onFloor = true; p.vx = 0; } }
      else {
        const spd = p.move === 'crawl' ? 5 : 9;
        if (Math.random() < dt * 0.6) p.wx = rand(-1, 1);
        // 사마귀 쪽으로 천천히
        p.lure = Math.min(1, p.lure + dt * 0.03);
        const toward = Math.sign(M.body.x - p.x) * p.lure * 0.7;
        p.vx = (p.wx + toward) * spd;
        p.x += p.vx * dt;
        if (p.move === 'hop') {
          p.jumpT -= dt;
          if (p.jumpT <= 0) { p.jumpT = rand(1.5, 4); p.onFloor = false; p.vy = rand(-90, -60); p.vx = rand(-60, 60); }
        }
        p.flip = p.vx >= 0 ? 1 : -1;
      }
      p.x = clamp(p.x, 12, SW - 12);
      if (!p.onFloor) p.x += p.vx * dt * 0.7;
    }
  }
}

// ---------- 핀셋 먹이주기 (v3.2) ----------
// 흐름: 핀셋 들기(돈 안 냄) → 끌거나 탭해서 옮기기 → 사마귀가 따라봄 → 가까우면 '준비' 신호
//       → 손 떼기/놓기 버튼/스페이스 → 이때 딱 한 번 돈을 내고 기존 사냥(strike)→먹기→하트 흐름으로.
//       취소·엉뚱한 곳에 떼기·배부름·쉬는 중이면 돈을 쓰지 않아요.
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); // 움직임 줄이기 설정
const TW = {
  READY_GRACE: 0.7,   // 준비 신호가 뜬 뒤 살짝 벗어나도 이만큼은 '준비'로 봐 줘요 (관대한 타이밍)
  AUTO_STRIKE: 2.4,   // 준비 상태로 이만큼 가만히 있으면 사마귀가 알아서 낚아채요
  REACH_K: 1.45,      // 준비 거리 = 앞다리 길이 × 이 값 + 8px
  ART_TOOL: 'ic_tweezers', // 교체 접점: 핀셋 그림(30×26 안팎, 집게 끝이 왼쪽 아래)
};
function twOn() { return G.mode === 'food' && S.feedMode === 'tweez'; }
function twBlocked(pid) { // 핀셋을 들 수 없는 이유 (없으면 null). 돈은 '확인만' 하고 아직 안 내요
  const p = PREY_BY_ID[pid], r = rec();
  if (!canEat(pid)) return `${j(p.ko, '은/는')} ${STAGES[p.minStage].short}부터 먹을 수 있어요`;
  if (r.full >= 95) return '사마귀가 배불러요. 조금 있다가 줘요';
  if (S.coins < p.price) return '동전이 부족해요! 하트를 모아 보세요.';
  if (['molt', 'lay'].includes(M.state)) return '지금은 사마귀가 바빠요. 잠깐만 기다려요';
  return null;
}
function twStart(x, y) {
  const why = twBlocked(G.foodSel);
  if (why) { toast(why, '', 1800); AU.sfx('no'); return false; }
  G.tw = { pid: G.foodSel, x, y, tx: x, ty: y, down: false, drag: false, ready: false, readyT: 0, t: 0 };
  AU.sfx('pop');
  if (!S.twHint) { S.twHint = 1; toast('핀셋으로 먹이를 사마귀 <b>앞까지</b> 옮기고, 반짝! 하면 손을 떼요', 'tip', 4200); save(); }
  if (M.restT > 0) toast('탈피한 지 얼마 안 돼서 쉬는 중이에요. 조금 뒤에 반응해요', '', 2200);
  renderTray();
  return true;
}
function twCancel(msg) {
  if (!G.tw) return;
  G.tw = null;
  if (msg) toast(msg, '', 1800);
  AU.sfx('click');
  if (M.state === 'watch') setState('idle');
  if (G.mode === 'food') renderTray();
}
function twClampPos(t) { t.x = clamp(t.x, 12, SW - 12); t.y = clamp(t.y, 22, FLOOR - 2); t.tx = clamp(t.tx, 12, SW - 12); t.ty = clamp(t.ty, 22, FLOOR - 2); }
// 놓기: 준비됐을 때만 먹이를 넘겨줘요. 아니면 핀셋은 그 자리에 그대로 (돈 안 냄)
function twRelease(auto = false) {
  const tw = G.tw; if (!tw) return false;
  if (!tw.ready && !auto) { toast('조금 더 사마귀 <b>바로 앞</b>까지 가져가요. 반짝이면 놓아요!', 'tip', 1800); AU.sfx('no'); return false; }
  const why = twBlocked(tw.pid);
  if (why) { twCancel(why + ' (동전은 그대로예요)'); return false; }
  if (!spend(PREY_BY_ID[tw.pid].price)) { twCancel(); return false; } // 여기서 딱 한 번 차감
  const pr = PREY_BY_ID[tw.pid];
  G.tw = null;
  // 핀셋 끝의 한 마리는 '붙잡힌' 먹이로 → 바로 낚아채요. 초파리처럼 여러 마리 묶음이면 나머지는 평소처럼 풀어 줘요
  const held = { type: pr.id, x: tw.x, y: tw.y, vx: 0, vy: 0, move: 'held', heldT: 0, t: 0, age: 0, flip: M.flip, onFloor: false, jumpT: 2, lure: 1, wx: 0, wy: 0, tw: true };
  G.prey.push(held);
  for (let i = 1; i < pr.count; i++) G.prey.push({ type: pr.id, x: tw.x + rand(-6, 6), y: tw.y + rand(-4, 4), vx: rand(-20, 20), vy: 0, move: pr.move, t: rand(0, 5), age: 0, flip: 1, onFloor: false, jumpT: rand(1, 3), lure: 0.5, wx: rand(-1, 1), wy: rand(-1, 1) });
  M.prey = held; M.resolved = false;
  setState('strike'); AU.sfx('strike');
  mission('feed', 1);
  if (G.mode === 'food') renderTray();
  return true;
}
function twUpdate(dt) {
  const tw = G.tw; if (!tw) return;
  tw.t += dt;
  if (!twOn() || !modal.hidden) { twCancel(); return; }
  if (!tw.drag) { const k = RM ? 1 : Math.min(1, dt * 10); tw.x += (tw.tx - tw.x) * k; tw.y += (tw.ty - tw.y) * k; }
  twClampPos(tw);
  // 준비 판정: 사마귀가 지켜보는 중 + 머리 앞 + 앞다리 닿는 거리 (넉넉하게)
  const dx = tw.x - M.head.x, dy = tw.y - M.head.y, d = Math.hypot(dx, dy);
  const front = Math.sign(dx) === M.flip || Math.abs(dx) < 6;
  const near = M.state === 'watch' && front && d < reachPx() * TW.REACH_K + 8;
  if (near) { if (!tw.ready) { tw.ready = true; tw.readyT = 0; AU.sfx('ready'); if (!RM) fxRing(tw.x, tw.y, '#ffe680', 10, 0.3); renderTray(); } tw.lastNear = G.t; }
  else if (tw.ready && G.t - (tw.lastNear || 0) > TW.READY_GRACE) { tw.ready = false; tw.readyT = 0; renderTray(); }
  if (tw.ready) tw.readyT += dt;
  if (tw.ready && tw.readyT > TW.AUTO_STRIKE && !tw.down) { twRelease(true); return; }
  $('#modeHint').textContent = tw.ready ? '지금! 손을 떼거나 [놓기]·스페이스' : M.state === 'watch' ? '사마귀 앞까지 끌고 가요' : '먹이를 사마귀 쪽으로 옮겨요';
}
// 입력 (캔버스). 핀셋 모드에선 하트·물건 터치보다 먼저 처리해서 서로 엉키지 않게 해요
function twDown(p) {
  if (!G.tw) { if (!twStart(p.x, p.y)) return; Object.assign(G.tw, { down: true, drag: true, downX: p.x, downY: p.y, tapTip: false }); return; }
  const tw = G.tw, onTip = Math.hypot(p.x - tw.x, p.y - tw.y) < 14;
  Object.assign(tw, { down: true, downX: p.x, downY: p.y, tapTip: onTip, drag: onTip });
  if (!onTip) { tw.tx = p.x; tw.ty = p.y; } // 다른 곳을 톡 → 그쪽으로 스르륵
}
function twMove(p) {
  const tw = G.tw; if (!tw || !tw.down) return;
  if (!tw.drag && Math.hypot(p.x - tw.downX, p.y - tw.downY) > 6) tw.drag = true;
  if (tw.drag) { tw.x = tw.tx = p.x; tw.y = tw.ty = p.y; twClampPos(tw); }
}
function twUp(p) {
  const tw = G.tw; if (!tw || !tw.down) return;
  tw.down = false;
  const moved = Math.hypot(p.x - tw.downX, p.y - tw.downY) > 6, wasDrag = tw.drag;
  tw.drag = false;
  if (wasDrag && moved) { if (tw.ready) twRelease(); } // 끌다가 손을 뗌: 준비됐으면 놓기, 아니면 그 자리에 들고 있기
  else if (tw.tapTip) twRelease(); // 들고 있는 핀셋을 톡 = 놓기 시도
}
const TW_PREY = {};
function drawTweezers() {
  const tw = G.tw; if (!tw) return;
  const wig = RM ? 0 : Math.round(Math.sin(tw.t * 9) * 0.6);
  if (tw.ready) { // 준비 신호: 노란 고리(움직임 줄이기면 고정) + 위쪽 작은 화살표
    const r = RM ? 9 : 8 + Math.sin(G.t * 10) * 1.5;
    ctx.fillStyle = '#2b2118'; pxRing(tw.x, tw.y, r + 1, r + 1); ctx.fillStyle = '#ffe680'; pxRing(tw.x, tw.y, r, r);
    const ay = Math.round(tw.y - r - 7 - (RM ? 0 : Math.abs(Math.sin(G.t * 6)) * 2)), ax = Math.round(tw.x);
    ctx.fillStyle = '#2b2118'; ctx.fillRect(ax - 3, ay - 1, 7, 4); ctx.fillStyle = '#ffe680'; ctx.fillRect(ax - 2, ay, 5, 2); ctx.fillRect(ax - 1, ay + 2, 3, 1);
  } else { ctx.fillStyle = 'rgba(255,255,255,0.4)'; pxRing(tw.x, tw.y, 7, 7); }
  // 집힌 먹이: 테두리 있는 작은 그림을 UI 층에 (밤에도 보이게). 모양은 게임 속 먹이와 같은 drawPrey
  const fl = M.head.x < tw.x ? -1 : 1, key = tw.pid + fl;
  if (!TW_PREY[key]) { const B = new PixBuf(28, 20); drawPrey(B, tw.pid, 14, 11, 0.3, fl, 1.6); B.outline(); TW_PREY[key] = B.toCanvas(); }
  const rr = sprRect(TW.ART_TOOL);
  if (rr) drawSpr(ctx, TW.ART_TOOL, tw.x - 3, tw.y - rr[3] + 4 + wig);
  else { ctx.fillStyle = '#b8c0c8'; for (let i = 0; i < 18; i++) { ctx.fillRect(Math.round(tw.x + 2 + i), Math.round(tw.y - 3 - i * 1.1) + wig, 1, 1); ctx.fillRect(Math.round(tw.x + 4 + i), Math.round(tw.y - 1 - i * 1.1) + wig, 1, 1); } }
  ctx.drawImage(TW_PREY[key], Math.round(tw.x) - 15, Math.round(tw.y) - 9 + wig); // 집게 끝에 물린 모습 (핀셋 위에)
}

// ---------- 사마귀 AI ----------
function stepMove(gs, gt, dt, speedMul = 1) {
  const speed = (11 + rec().stage * 2.5) * speedMul;
  let targetT = gt;
  if (M.surf !== gs) targetT = SURF.junction[M.surf];
  targetT = clamp(targetT, 0, SURF[M.surf].len);
  const d = targetT - M.t;
  if (Math.abs(d) < 0.8) {
    M.t = targetT;
    if (M.surf !== gs) { M.surf = gs; M.t = SURF.junction[gs]; return false; }
    M.walking = false; return true;
  }
  M.t += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
  M.walking = true; M.walk += dt * (6 + speed * 0.15);
  M.flip = d >= 0 ? 1 : -1;
  return false;
}
function targetPrey() {
  let best = null, bd = 1e9;
  for (const p of G.prey) { if (!canEat(p.type)) continue; const d = Math.hypot(p.x - M.head.x, p.y - M.head.y); if (d < bd) { bd = d; best = p; } }
  return best;
}
function planFor(p) {
  const reach = reachPx();
  let best = null;
  for (const i of [0, 1]) { const n = nearestOnSurf(i, p.x, p.y); n.i = i; if (!best || n.d < best.d - 4) best = n; }
  const side = p.x >= mPos().x ? 1 : -1;
  return { s: best.i, t: clamp(best.t - side * reach * 0.75, 0, SURF[best.i].len), side };
}
function lookAt(x, y, dt) {
  const pos = mPos(), rot = pos.ang;
  const rx = x - M.head.x, ry = y - M.head.y;
  let lx = rx * Math.cos(-rot) - ry * Math.sin(-rot); const ly = rx * Math.sin(-rot) + ry * Math.cos(-rot);
  lx *= M.flip;
  const want = clamp(Math.atan2(ly, Math.max(lx, 2)) - 0.25, -0.7, 0.9);
  M.headAng += (want - M.headAng) * Math.min(1, dt * 6);
}
function setState(s) { M.state = s; M.st = 0; }

function updateMantis(dt) {
  const r = rec();
  M.st += dt;
  // 핀셋이 들려 있으면 하던 일을 멈추고 지켜봐요 (사냥·먹기·탈피 같은 중요한 일은 그대로)
  if (G.tw && ['idle', 'walk', 'groom', 'look', 'toDrop', 'hunt'].includes(M.state) && r.full < 95 && M.restT <= 0) { M.planT = 0; M.plan = null; setState('watch'); }
  M.petCd -= dt; M.restT -= dt;
  if (M.say) { M.say.t -= dt; if (M.say.t <= 0) M.say = null; }
  const ease = (cur, tgt, k = 8) => cur + (tgt - cur) * Math.min(1, dt * k);
  let wantGroom = 0, wantDrink = 0, wantHold = 0, wantDisp = 0, wantTurn = 0;

  switch (M.state) {
    case 'idle': {
      M.walking = false;
      M.headAng = ease(M.headAng, Math.sin(G.t * 0.4) * 0.25, 2);
      M.wanderT -= dt;
      // 우선순위: 탈피 > 사냥 > 물 > 산책
      if (r.stage < 4 && r.xp >= STAGES[r.stage].need && r.full >= 35) { setState('molt'); say('으쌰...!'); break; }
      if (S.tut >= 1 && r.stage === 4 && S.layT > 210 && r.full >= 50) { setState('lay'); break; }
      const p = targetPrey();
      if (p && M.restT <= 0) {
        if (r.full >= 95) { if (G.t - M.fullSaid > 8) { say('배불러~'); M.fullSaid = G.t; } }
        else { M.prey = p; setState('hunt'); break; }
      }
      if (G.drops.length && r.hyd < 92) { const d = G.drops.reduce((a, b) => (Math.abs(b.t - M.t) + (b.s !== M.surf) * 80 < Math.abs(a.t - M.t) + (a.s !== M.surf) * 80 ? b : a)); M.dropT = d; setState('toDrop'); break; }
      if (M.wanderT <= 0) {
        M.wanderT = rand(5, 11);
        if (Math.random() < 0.25) { setState('groom'); break; }
        const s = Math.random() < 0.6 ? 1 : 0;
        M.goal = { s, t: rand(10, SURF[s].len - 10) };
        setState('walk');
      }
      break;
    }
    case 'walk':
      if (targetPrey() && r.full < 95 && M.restT <= 0) { setState('idle'); break; }
      if (stepMove(M.goal.s, M.goal.t, dt) || M.st > 25) setState('idle');
      break;
    case 'hunt': {
      const p = M.prey;
      if (!p || !G.prey.includes(p)) { setState('idle'); break; }
      M.planT -= dt;
      if (!M.plan || M.planT <= 0) { M.plan = planFor(p); M.planT = 0.6; }
      const dist = Math.hypot(p.x - M.head.x, p.y - M.head.y);
      const front = Math.sign(p.x - M.head.x) === M.flip || Math.abs(p.x - M.head.x) < 4;
      if (dist < reachPx() && front) { setState('strike'); AU.sfx('strike'); break; }
      const arrived = stepMove(M.plan.s, M.plan.t, dt, 1.25);
      if (arrived) { M.walking = false; M.flip = M.plan.side; }
      lookAt(p.x, p.y, dt);
      if (M.st > 40) setState('idle');
      break;
    }
    case 'strike': {
      M.walking = false;
      const st = M.st;
      // 웅크렸다가(예비동작) → 순식간에 뻗고 → 잠깐 멈췄다가 → 천천히 거둬요 (pixelfx act.js 타이밍 아이디어)
      M.strike = st < 0.1 ? -0.35 * Math.sin(st / 0.1 * Math.PI / 2) : st < 0.15 ? -0.35 + 1.35 * (st - 0.1) / 0.05 : st < 0.27 ? 1 : Math.max(0, 1 - (st - 0.27) / 0.22);
      if (st >= 0.15 && !M.resolved) {
        M.resolved = true;
        const p = M.prey;
        const ok = p && G.prey.includes(p) && (p.tw || (Math.hypot(p.x - M.claw.x, p.y - M.claw.y) < 9 + reachPx() * 0.35 && (Math.random() < 0.78 || M.misses >= 2))); // 핀셋 먹이는 항상 성공
        if (ok) {
          G.prey.splice(G.prey.indexOf(p), 1);
          M.held = p.type; M.misses = 0;
          const pr = PREY_BY_ID[p.type];
          M.eatDur = 2.6 + pr.full / 12; fxBurst(M.claw.x, M.claw.y, 8, ['#ffffff', '#ffe070'], 36);
          hitStop(0.07 + pr.full / 300, 1 + pr.full / 12); AU.sfx('thud'); if (!RM) G.flash = 0.12; fxRing(M.claw.x, M.claw.y, '#fffbe0', 10 + pr.full, 0.22);
          fxGlow(M.claw.x, M.claw.y, 5, ['#fff6b0', '#ffffff'], 26, 0.5, 0);
          if (pr.id === 'moth' || pr.id === 'hopper') mission('catchBig', 1);
          if (p.tw) { say(pick(['잡았다!', '핀셋 최고!', '냠!']), 1.2); if (!S.twHint2) { S.twHint2 = 1; setTimeout(() => toast('잘했어요! 먹는 동안 위쪽 <b>사진기</b>로 찰칵 찍을 수도 있어요', 'tip', 3200), 500); } }
        } else {
          M.misses++; AU.sfx('miss');
          if (p) { p.vx = rand(-60, 60); p.vy = rand(-60, -20); if (p.move === 'hop' || p.move === 'crawl') { p.onFloor = false; p.vy = -70; } }
          if (Math.random() < 0.6) say(pick(['놓쳤다!', '앗!', '다시!']), 1.2);
        }
      }
      if (st > 0.52) { M.resolved = false; M.strike = 0; setState(M.held ? 'eat' : 'hunt'); if (M.held) AU.sfx('munch'); }
      break;
    }
    case 'watch': { // 핀셋 먹이를 따라보며 다가가기
      const tw = G.tw;
      if (!tw) { setState('idle'); break; }
      if (r.full >= 95) { say('배불러~', 1.4); setState('idle'); break; }
      M.planT -= dt;
      if (!M.plan || M.planT <= 0) { M.plan = planFor(tw); M.planT = 0.35; }
      const arrived = stepMove(M.plan.s, M.plan.t, dt, 1.3);
      if (arrived) { M.walking = false; M.flip = Math.sign(tw.x - M.head.x) || M.flip; }
      lookAt(tw.x, tw.y, dt);
      if (tw.ready && !M.walking) M.strike = ease(M.strike, -0.22, 6); // 웅크리며 노리기
      else M.strike = ease(M.strike, 0, 8);
      if (tw.ready && !M.saidReady) { M.saidReady = true; if (!RM) fxBang(M.head.x, M.head.y - mSize() * 0.2 - 8); }
      if (!tw.ready) M.saidReady = false;
      break;
    }
    case 'eat': {
      wantHold = 1; M.walking = false;
      M.headAng = ease(M.headAng, 0.35, 4);
      if (Math.floor(M.st * 2.5) !== Math.floor((M.st - dt) * 2.5)) AU.sfx('munch');
      if (M.st > M.eatDur) {
        const pr = PREY_BY_ID[M.held];
        r.full = clamp(r.full + pr.full, 0, 100); r.xp += pr.xp; r.joy = clamp(r.joy + 18, 0, 40);
        const val = Math.round(pr.reward * coinMult());
        spawnHearts(clamp(Math.round(pr.reward / 5), 1, 6), val, M.head.x, M.head.y);
        AU.sfx('heart'); say(pick(['냠냠!', '맛있다!', '최고야!', '또 줘!']), 1.4);
        M.held = null;
        G.frassQ = (G.frassQ || []); G.frassQ.push(rand(4, 9));
        if (S.tut === 1) { S.tut = 2; setTimeout(() => toast('하트가 나왔어요! 하트를 <b>톡</b> 눌러서 동전을 모아요', 'tip', 3400), 400); }
        setState('groom');
      }
      break;
    }
    case 'groom':
      wantGroom = 1; M.walking = false;
      if (M.st > 2.2) setState('idle');
      break;
    case 'toDrop': {
      const d = M.dropT;
      if (!d || !G.drops.includes(d)) { setState('idle'); break; }
      const off = mSize() * 0.32;
      const gt = clamp(d.t - off * (d.t >= M.t ? 1 : -1), 0, SURF[d.s].len);
      if (stepMove(d.s, gt, dt)) { M.flip = d.t >= M.t ? 1 : -1; setState('drink'); AU.sfx('drink'); }
      if (M.st > 30) setState('idle');
      break;
    }
    case 'drink': {
      wantDrink = 1;
      const d = M.dropT;
      if (d) d.size = Math.max(0, d.size - dt * 0.5);
      if (M.st > 1.8) {
        if (d) G.drops.splice(G.drops.indexOf(d), 1);
        r.hyd = clamp(r.hyd + 24, 0, 100); r.joy = clamp(r.joy + 8, 0, 40); r.xp += 1;
        spawnHearts(1, Math.round(2 * coinMult()), M.head.x, M.head.y);
        mission('drink', 1); say('꿀꺽!', 1);
        setState('idle');
      }
      break;
    }
    case 'look':
      wantTurn = 1; M.walking = false;
      if (M.st > 1.6) setState('idle');
      break;
    case 'display':
      wantDisp = 1; M.walking = false;
      if (M.st > 2.4) setState('idle');
      break;
    case 'molt': {
      M.walking = false;
      if (M.st > 3.2) doMolt();
      break;
    }
    case 'lay':
      M.walking = false;
      if (M.st > 2.6) {
        S.layT = 0;
        const pos = mPos();
        S.objs.push({ k: 'ooth', x: Math.round(M.body.x - M.flip * mSize() * 0.3), y: Math.round(pos.y + 1), s: M.surf });
        toast('알집을 낳았어요! 알집을 <b>톡</b> 눌러서 받아요', 'big', 3000); AU.sfx('molt');
        setState('idle');
      }
      break;
  }
  M.hold = ease(M.hold, wantHold, 10);
  M.groom = ease(M.groom, wantGroom, 6);
  M.drink = ease(M.drink, wantDrink, 6);
  M.display = ease(M.display, wantDisp, wantDisp ? 9 : 4);
  M.headTurn = wantTurn;
  if (M.state !== 'strike' && M.state !== 'watch') M.strike = ease(M.strike, 0, 12);
}

function doMolt() {
  const r = rec(), sp = spec();
  const pos = mPos();
  S.objs.push({ k: 'skin', sp: sp.id, stage: r.stage, s: M.surf, t: M.t, flip: M.flip, shiny: false });
  if (S.objs.filter(o => o.k === 'skin').length > 4) S.objs.splice(S.objs.findIndex(o => o.k === 'skin'), 1);
  r.xp = 0; r.stage++;
  r.joy = 40;
  M.restT = 12;
  M.t = clamp(M.t + (M.surf === 1 ? 14 : 10) * M.flip, 4, SURF[M.surf].len - 4);
  const bonus = 15 * r.stage;
  addCoins(bonus, pos.x, pos.y - 30);
  fxBurst(pos.x, pos.y - 14, 30, ['#ffffff', '#fff0a0', '#a8f080', '#9ae0ff'], 70);
  fxPillar(pos.x, pos.y); fxRing(pos.x, pos.y - 12, '#fff6c0', 40, 0.6); fxGlow(pos.x, pos.y - 8, 24, ['#fff6b0', '#b0ffd0', '#ffffff'], 24, 1.6, -24);
  if (r.stage === 4) fxConfetti(pos.x, pos.y - 30, 50);
  hitStop(0.12, 2);
  AU.sfx('molt');
  if (r.stage === 4) toast(`<b>${esc(j(r.name, '이/가'))}</b> 어른이 됐어요! 날개가 생겼어요!`, 'big', 4200);
  else toast(`탈피 성공! <b>${esc(j(r.name, '이/가'))}</b> <b>${j(STAGES[r.stage].name, '이/가')}</b> 되었어요`, 'big', 3600);
  setTimeout(() => toast('탈피한 직후엔 몸이 말랑해서 잠깐 쉬어야 해요. 벗은 허물을 눌러 모아 보세요!', 'tip', 3600), 1400);
  setState('idle');
  hud(); save();
}

// ---------- 입력 ----------
function scenePt(e) { const rc = cv.getBoundingClientRect(); return { x: (e.clientX - rc.left) / rc.width * SW, y: (e.clientY - rc.top) / rc.height * SH }; }
cv.addEventListener('pointerdown', e => {
  AU.init();
  const p = scenePt(e);
  cv.setPointerCapture(e.pointerId);
  if (G.mode === 'arrange') { // 장식 끌어서 옮기기
    const ids = Object.keys(S.decor).filter(k => S.decor[k] && decorRect(k, S.decorX));
    let best = null;
    for (const id of ids) { const r = decorRect(id, S.decorX); if (p.x >= r.x - 3 && p.x <= r.x + r.w + 3 && p.y >= r.y - 3 && p.y <= r.y + r.h + 3) { const area = r.w * r.h; if (!best || area < best.area) best = { id, area, off: p.x - r.cx }; } }
    if (best) { G.drag = best; AU.sfx('pop'); }
    return;
  }
  if (twOn()) { e.preventDefault(); twDown(p); return; } // 핀셋 모드: 하트·물건·사마귀 터치보다 먼저 (서로 엉키지 않게)
  // 하트
  for (const h of G.hearts) if (!h.dead && Math.hypot(h.x - p.x, h.y - p.y) < 11) { collectHeart(h); return; }
  // 알집 / 허물 / 똥
  for (let i = S.objs.length - 1; i >= 0; i--) {
    const o = S.objs[i];
    const op = objPos(o);
    const rad = o.k === 'frass' ? 8 : o.k === 'ooth' ? 10 : 12;
    if (Math.hypot(op.x - p.x, op.y - 4 - p.y) < rad) {
      S.objs.splice(i, 1);
      if (o.k === 'frass') { rec().clean = clamp(rec().clean + 7, 0, 100); addCoins(1, op.x, op.y - 6); mission('clean', 1); AU.sfx('pop'); fxBurst(op.x, op.y, 5, ['#f4e07a', '#ffffff'], 25); }
      if (o.k === 'skin') { S.skins++; addCoins(8, op.x, op.y - 10); toast(`허물을 모았어요! (모은 허물 ${S.skins}개)`, '', 1800); AU.sfx('buy'); }
      if (o.k === 'ooth') { S.tickets++; hud(); bumpPill('#ticketPill'); toast('무료 알집을 받았어요! <b>알집</b> 버튼에서 열어 보세요', 'big', 2800); AU.sfx('hatch'); fxBurst(op.x, op.y, 18, ['#ffd23a', '#ffffff', '#ff9ad0'], 50); }
      hudDots(); save(); return;
    }
  }
  // 사마귀
  const ms = mSize();
  const onM = Math.hypot(p.x - M.head.x, p.y - M.head.y) < Math.max(9, ms * 0.18) || Math.hypot(p.x - M.body.x, p.y - M.body.y) < Math.max(10, ms * 0.28);
  if (onM && !G.mode) { petMantis(); return; }
  if (G.mode === 'food' && G.foodSel && S.feedMode !== 'tweez') { dropPrey(G.foodSel, p.x, p.y); return; }
  if (G.mode === 'spray') { G.spraying = true; G.sprayPos = p; G.sprayT = 0; return; }
  if (onM) { petMantis(); return; }
});
cv.addEventListener('pointermove', e => {
  if (G.tw) twMove(scenePt(e));
  if (G.spraying) G.sprayPos = scenePt(e);
  if (G.drag) { const p = scenePt(e), r = decorRect(G.drag.id, S.decorX); S.decorX[G.drag.id] = Math.round(clamp(p.x - G.drag.off, 8 + r.w / 2, SW - 8 - r.w / 2)); }
});
const endSpray = e => { if (G.tw && e && e.type !== 'pointerleave') twUp(scenePt(e)); G.spraying = false; if (G.drag) { G.drag = null; AU.sfx('click'); save(); } };
cv.addEventListener('pointerup', endSpray); cv.addEventListener('pointercancel', endSpray); cv.addEventListener('pointerleave', endSpray);

function petMantis() {
  const r = rec();
  M.taps = M.taps.filter(t => G.t - t < 1.6); M.taps.push(G.t);
  if (['strike', 'eat', 'molt', 'lay'].includes(M.state)) return;
  if (M.taps.length >= 3 && r.stage === 4) {
    M.taps = []; setState('display'); AU.sfx('wow');
    fxBang(M.head.x, M.head.y - mSize() * 0.2 - 8); hitStop(0.06, 2.5);
    say('깜짝!', 1.6);
    toast('깜짝! <b>위협 자세</b>예요. 날개를 펼쳐서 몸을 크게 보이게 해요', 'tip', 3000);
    return;
  }
  setState('look');
  if (M.petCd <= 0) {
    M.petCd = 4; r.joy = clamp(r.joy + 6, 0, 40);
    spawnHearts(1, Math.round(2 * coinMult()), M.head.x, M.head.y - 4);
    AU.sfx('heart'); mission('pet', 1); fxRing(M.head.x, M.head.y, '#ffd0e0', 12, 0.3);
    say(pick(['안녕?', '나 불렀어?', '헤헤', '빤히...', '좋아!']), 1.4);
  } else AU.sfx('click');
}

function updateSpray(dt) {
  if (!G.spraying || G.mode !== 'spray') return;
  G.sprayT -= dt;
  const p = G.sprayPos;
  for (let i = 0; i < 3; i++) G.fx.push({ k: 'mist', splash: true, x: p.x + rand(-6, 6), y: p.y + rand(-6, 6), vx: rand(-14, 14), vy: rand(-6, 14), life: rand(0.4, 0.8), c: '#d8f0ff' });
  if (G.sprayT <= 0) {
    G.sprayT = 0.16;
    AU.sfx('spray');
    rec().hyd = clamp(rec().hyd + 0.6, 0, 100);
    G.sprayCount = (G.sprayCount || 0) + 1;
    if (G.sprayCount % 4 === 0) mission('spray', 1);
    // 가까운 면에 물방울
    let best = null;
    for (const i of [0, 1]) { const n = nearestOnSurf(i, p.x, p.y); n.s = i; if (!best || n.d < best.d) best = n; }
    if (best.d < 26 && G.drops.length < 10 && Math.random() < 0.55) { const dt2 = best.t + rand(-4, 4); G.drops.push({ s: best.s, t: dt2, size: 1, life: 45 }); const dp = surfPos(best.s, dt2); fxRipple(dp.x, dp.y, 6); }
    if (G.glassDrops.length < 40) G.glassDrops.push({ x: p.x + rand(-10, 10), y: p.y + rand(-8, 8), vy: 0, life: rand(6, 12), sz: Math.random() < 0.3 ? 2 : 1 });
    if (S.tut === 2 && G.drops.length) { S.tut = 3; setTimeout(() => toast('나뭇가지나 바닥에 맺힌 물방울을 사마귀가 핥아 마셔요!', 'tip', 3200), 300); }
  }
}

// ---------- 갱신 ----------
function update(dt) {
  G.t += dt;
  const r = rec();
  if (!['molt'].includes(M.state)) {
    r.full = clamp(r.full - dt * 0.16, 0, 100);
    r.hyd = clamp(r.hyd - dt * 0.2, 0, 100);
    r.clean = clamp(r.clean - dt * 0.025, 0, 100);
  }
  r.joy = clamp(r.joy - dt * 0.4, 0, 40);
  if (r.stage === 4) S.layT += dt;
  twUpdate(dt);
  updateMantis(dt);
  updatePrey(dt);
  updateSpray(dt);
  // 똥 떨어뜨리기
  if (G.frassQ) for (let i = G.frassQ.length - 1; i >= 0; i--) {
    G.frassQ[i] -= dt;
    if (G.frassQ[i] <= 0) {
      G.frassQ.splice(i, 1);
      G.fx.push({ k: 'frass', x: M.body.x - M.flip * mSize() * 0.4, y: M.body.y, vy: 0 });
    }
  }
  // 물방울
  for (const d of G.drops) d.life -= dt;
  G.drops = G.drops.filter(d => d.life > 0 && d.size > 0.05);
  for (const g of G.glassDrops) { g.life -= dt; if (Math.random() < dt * 0.6) g.vy = rand(4, 16); g.vy *= 0.97; g.y += g.vy * dt; }
  G.glassDrops = G.glassDrops.filter(g => g.life > 0 && g.y < FLOOR);
  // 하트
  for (const h of G.hearts) {
    h.age += dt; if (h.age < 0) continue;
    h.vy = Math.max(h.vy + 10 * dt, -14); if (h.age > 1.2) h.vy = Math.min(h.vy, -2);
    h.x += (h.vx + Math.sin(h.age * 3 + h.sway) * 6) * dt; h.y += h.vy * dt;
    h.y = Math.max(h.y, 20); h.vx *= 0.97;
    if (h.age > 7) collectHeart(h);
  }
  G.hearts = G.hearts.filter(h => !h.dead);
  // 자동 하트(기분이 좋을 때)
  const md = mood();
  G.heartT += dt * (md / 100);
  if (md >= 55 && G.heartT > 13 && M.state !== 'molt') { G.heartT = 0; spawnHearts(1, Math.max(1, Math.round(2 * coinMult())), M.head.x, M.head.y); }
  // 이펙트
  for (const f of G.fx) {
    if (f.k === 'frass') { f.vy += 200 * dt; f.y += f.vy * dt; const fl = FLOOR + 1; if (f.y >= fl) { f.dead = true; S.objs.push({ k: 'frass', x: Math.round(f.x), y: fl }); rec().clean = clamp(rec().clean - 6, 0, 100); hudDots(); } continue; }
    f.life -= dt;
    if (f.k === 'text') f.y += f.vy * dt;
    else if (f.k === 'coinfly') { const k = 1 - f.life / f.max; if (k < 0.3) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 160 * dt; f.sx = f.x; f.sy = f.y; } else { const e = (k - 0.3) / 0.7, ee = e * e; f.x = f.sx + (f.tx - f.sx) * ee; f.y = f.sy + (f.ty - f.sy) * ee; } }
    else if (f.vx !== undefined) {
      f.vy += (f.g || 0) * dt; if (f.drag) { const d = Math.pow(f.drag, dt * 60); f.vx *= d; f.vy *= d; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.splash && f.y >= FLOOR) { f.dead = true; if (Math.random() < 0.25) fxRipple(f.x, FLOOR + 1, 4); }
      if (f.k === 'confetti') f.spin += dt * 10;
    }
    if (f.life <= 0) { f.dead = true; if (f.k === 'coinfly') { bumpPill('#coinPill'); if (Math.random() < 0.5) AU.sfx('tick'); } }
  }
  G.fx = G.fx.filter(f => !f.dead);
  // 재미있는 사실
  G.factT -= dt;
  if (G.factT <= 0) { G.factT = rand(80, 130); toast('알고 있었나요? ' + FACTS[S.seenFacts++ % FACTS.length], 'tip', 6000); }
  // 밤
  if (Math.floor(G.t) % 30 === 0 && Math.floor(G.t - dt) % 30 !== 0) night = isNight();
  updateAmbient(dt);
  saveT += dt; if (saveT > 5) { saveT = 0; save(); }
  hudBars(md);
}

// ---------- 그리기 ----------
function objPos(o) {
  if (o.k === 'skin') { const p = surfPos(o.s, o.t); return { x: p.x, y: p.y }; }
  return { x: o.x, y: o.y };
}
// ---------- 손그림 사마귀 (받은 동작 시트 10프레임) ----------
// 0~3 걷기, 4 웅크려 노리기, 5 앞다리 뻗기, 6 거두기, 7 손질·먹기, 8 먹기·마시기, 9 위협(날개)
const HAND_SPECIES = ['neolj', 'wang'];
function useHand() {
  const r = rec();
  return r.stage === 4 && HAND_SPECIES.includes(S.active) && r.hand !== false && !(r.shiny && r.showShiny) && ART.pix && typeof HAND_FRAMES !== 'undefined';
}
function handFrame() {
  if (M.state === 'display' && M.display > 0.3) return 9;
  if (M.state === 'strike') return M.strike < -0.05 ? 4 : M.strike > 0.6 ? 5 : M.strike > 0.05 ? 6 : 4;
  if (M.hold > 0.5) return Math.floor(G.t * 3) % 2 ? 7 : 8;
  if (M.groom > 0.5) return 7;
  if (M.drink > 0.5) return 8;
  if (M.walking) return [0, 1, 2, 3][Math.floor(M.walk * 0.9) % 4];
  if (M.state === 'hunt' || (M.state === 'watch' && G.tw && G.tw.ready)) return 4;
  return 0;
}
function drawHandMantis(x, y, ang) {
  const k = handFrame(), f = HAND_FRAMES[k], fl = M.flip;
  blitSprXf(dyn, 'hand' + k, x, y, f.ox, f.oy, fl, ang);
  const head = xfPt(x, y, f.head, fl, ang), claw = xfPt(x, y, f.claw, fl, ang), body = xfPt(x, y, f.body, fl, ang);
  if (M.held) drawPrey(dyn, M.held, claw.x - fl * 2, claw.y - 1, G.t, -fl, Math.max(0.35, 1 - M.st / (M.eatDur || 1) * 0.7));
  return { head, claw, body };
}

// ---------- 분위기 (pixelfx weather: god-rays, fireflies, falling-leaves 아이디어) ----------
function ambient() {
  if (G.amb && G.amb.theme === S.theme) return G.amb;
  const a = G.amb = { theme: S.theme, grass: themeInfo(S.theme).painted ? [] : grassTufts(S.theme), flakes: [], motes: [], flies: [], leaves: [], leafT: rand(2, 6), pondT: 1 };
  for (let i = 0; i < 22; i++) a.motes.push({ x: rand(20, SW - 20), y: rand(16, 190), ph: rand(0, 6.28), sp: rand(2, 5) });
  for (let i = 0; i < 9; i++) a.flies.push({ x: rand(30, SW - 30), y: rand(40, 180), ph: rand(0, 6.28), f: rand(0.3, 0.7), bl: rand(0, 6.28) });
  return a;
}
function updateAmbient(dt) {
  const a = ambient();
  for (const m of a.motes) { m.y -= m.sp * dt * 0.6; m.x += Math.sin(G.t * 0.7 + m.ph) * dt * 3; if (m.y < 14) { m.y = 190; m.x = rand(20, SW - 20); } }
  for (const f of a.flies) { f.x += Math.cos(G.t * f.f + f.ph) * 9 * dt + Math.sin(G.t * 1.7 + f.ph) * 3 * dt; f.y += Math.sin(G.t * f.f * 1.3 + f.ph * 2) * 7 * dt; f.x = clamp(f.x, 14, SW - 14); f.y = clamp(f.y, 24, 186); }
  if (S.theme !== 'desert' && !themeInfo(S.theme).snow) {
    a.leafT -= dt;
    if (a.leafT <= 0 && a.leaves.length < 4) {
      a.leafT = rand(7, 16);
      const P = themePal(S.theme), lv = themeInfo(S.theme).leaves, petal = S.theme === 'flower' || S.decor.flowers && Math.random() < 0.5;
      a.leaves.push({ x: rand(30, SW - 60), y: 14, vx: rand(4, 10), ph: rand(0, 6.28), c: petal ? pick(['#ffb0d0', '#ffd8e8', '#ffffff']) : pick(lv || [P.leaf2, P.leaf, '#d8b040']), c2: petal ? '#ff8ab8' : dark(P.leaf, 0.3), land: 0 });
    }
  }
  for (const l of a.leaves) {
    if (l.land) { l.land += dt; continue; }
    l.y += 11 * dt; l.x += (Math.sin(G.t * 2 + l.ph) * 16 + l.vx) * dt;
    if (l.y >= FLOOR) { l.y = FLOOR; l.land = 0.01; }
  }
  a.leaves = a.leaves.filter(l => l.land < 6 && l.x < SW - 8);
  if (S.decor.pond) { a.pondT -= dt; if (a.pondT <= 0) { a.pondT = rand(1.8, 3.5); const pr = decorRect('pond', S.decorX); fxRipple(pr.cx + rand(-6, 6), pr.y + pr.h * 0.5 + rand(-1, 1), rand(4, 7), '#c8ecff'); } }
  if (S.decor.waterfall && Math.random() < dt * 6) { const wr = decorRect('waterfall', S.decorX); G.fx.push({ k: 'mist', x: wr.cx + rand(2, 10), y: wr.y + wr.h - 4, vx: rand(-6, 6), vy: rand(-8, -2), life: rand(0.3, 0.6), c: '#e8f8ff' }); }
  // 날씨: 겨울엔 눈, 비 오는 밀림엔 비
  const ti = themeInfo(S.theme);
  if (ti.snow && Math.random() < dt * 8) a.flakes.push({ x: rand(8, SW - 8), y: 12, vy: rand(6, 12), ph: rand(0, 6) });
  if (ti.rain && Math.random() < dt * 30) a.flakes.push({ x: rand(8, SW - 8), y: 12, vy: rand(140, 190), rain: true });
  for (const f of a.flakes) { f.y += f.vy * dt; if (!f.rain) f.x += Math.sin(G.t * 1.5 + f.ph) * 6 * dt; if (f.rain && f.y >= FLOOR && !f.hit) { f.hit = true; if (Math.random() < 0.3) fxRipple(f.x, FLOOR + 1, 3, '#c8e8ff'); } }
  a.flakes = a.flakes.filter(f => f.y < FLOOR + 2);
}
const grassB = new PixBuf(SW, 16), grassCv = document.createElement('canvas'); grassCv.width = SW; grassCv.height = 16;
function drawAmbientBack() {
  const a = ambient();
  // 바람에 흔들리는 풀 (사마귀 뒤)
  grassB.clear();
  const off = FLOOR - 13; // 버퍼 원점 맞추기
  for (const g of a.grass) {
    const sway = Math.sin(G.t * 1.6 + g.ph + g.x * 0.05) * 1.4 + Math.sin(G.t * 3.1 + g.ph) * 0.4;
    const tx = g.x + g.lean + sway, ty = 14 - g.h, mx = g.x + (g.lean + sway) * 0.35, my = 14 - g.h * 0.55;
    grassB.line(g.x, 14, mx, my, g.base); grassB.line(mx, my, tx, ty, g.mid); grassB.px(tx, ty, g.tip);
  }
  grassCv.getContext('2d').putImageData(grassB.img, 0, 0);
  ctx.drawImage(grassCv, 0, off);
}
function drawWeather() {
  for (const f of ambient().flakes) {
    if (f.rain) { ctx.fillStyle = 'rgba(200,230,255,0.45)'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 4); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); }
  }
}
function drawGodRays() {
  if (night || themeInfo(S.theme).dark || themeInfo(S.theme).rain) return;
  const a = ambient();
  // 위에서 비스듬히 내려오는 빛줄기: 그라데이션 대신 2단계 띠 (픽셀 느낌)
  const rays = [[70, 26], [150, 18], [262, 30]];
  for (let i = 0; i < rays.length; i++) {
    const [x, w] = rays[i], pul = 0.6 + 0.4 * Math.sin(G.t * 0.4 + i * 1.7);
    for (const [ww, al] of [[w, 0.05], [w * 0.55, 0.06]]) {
      ctx.fillStyle = `rgba(255,248,214,${al * pul})`;
      ctx.beginPath(); ctx.moveTo(x - ww / 2, 12); ctx.lineTo(x + ww / 2, 12); ctx.lineTo(x + ww / 2 + 70, 205); ctx.lineTo(x - ww / 2 + 50, 205); ctx.fill();
    }
  }
  // 빛 속의 먼지
  for (const m of a.motes) {
    const tw = Math.sin(G.t * 2 + m.ph);
    if (tw < 0.1) continue;
    ctx.fillStyle = `rgba(255,250,220,${tw * 0.55})`; ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
  }
}
function drawLeaves() {
  for (const l of ambient().leaves) {
    const fade = l.land ? clamp(1 - (l.land - 4) / 2, 0, 1) : 1, flip = Math.cos(G.t * 3 + l.ph);
    ctx.globalAlpha = fade; const x = Math.round(l.x), y = Math.round(l.y) - 1;
    const w = l.land ? 2 : Math.max(1, Math.round(Math.abs(flip) * 2));
    ctx.fillStyle = l.c2; ctx.fillRect(x - w, y, w * 2 + 1, 2);
    ctx.fillStyle = l.c; ctx.fillRect(x - w + 1, y, Math.max(1, w * 2 - 1), 1);
  }
  ctx.globalAlpha = 1;
}
function drawFireflies() {
  ctx.globalCompositeOperation = 'lighter';
  for (const f of ambient().flies) {
    const b = Math.max(0, Math.sin(G.t * 1.8 + f.bl)), x = Math.round(f.x), y = Math.round(f.y);
    if (b < 0.05) continue;
    ctx.fillStyle = `rgba(200,255,110,${b * 0.12})`; ctx.fillRect(x - 3, y - 1, 7, 3); ctx.fillRect(x - 1, y - 3, 3, 7);
    ctx.fillStyle = `rgba(210,255,120,${b * 0.3})`; ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = `rgba(250,255,200,${b})`; ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalCompositeOperation = 'source-over';
}
function drawArrange() {
  const blink = Math.floor(G.t * 3) % 2;
  for (const id of Object.keys(S.decor)) {
    if (!S.decor[id]) continue; const r = decorRect(id, S.decorX); if (!r) continue;
    const on = G.drag && G.drag.id === id;
    ctx.strokeStyle = on ? '#ffd23a' : blink ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)';
    ctx.setLineDash(on ? [] : [2, 2]); ctx.strokeRect(r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3); ctx.setLineDash([]);
  }
}
function pxRing(cx, cy, rx, ry) {
  const n = Math.max(10, Math.round(Math.PI * 2 * Math.max(rx, ry)));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1); }
}
function drawFxFancy() {
  for (const f of G.fx) {
    const k = f.max ? 1 - f.life / f.max : 0;
    if (f.k === 'ring') { ctx.globalAlpha = clamp(f.life / f.max * 1.4, 0, 1); ctx.fillStyle = f.c; const r = 1 + (f.r1 - 1) * (1 - Math.pow(1 - k, 3)); pxRing(f.x, f.y, r, r); }
    else if (f.k === 'ripple') { ctx.globalAlpha = clamp(f.life / f.max, 0, 0.8); ctx.fillStyle = f.c; const r = 1 + f.w * k; pxRing(f.x, f.y, r, r * 0.3); }
    else if (f.k === 'confetti') { ctx.globalAlpha = clamp(f.life * 2, 0, 1); ctx.fillStyle = f.c; const w = Math.abs(Math.cos(f.spin)) > 0.4 ? 2 : 1; ctx.fillRect(Math.round(f.x), Math.round(f.y), w, 3 - w); }
    else if (f.k === 'coinfly') { ctx.globalAlpha = 1; const fr = Math.floor(G.t * 12 + f.max * 10) % 4; const w = [10, 6, 2, 6][fr]; ctx.drawImage(SPR.coin, 0, 0, 10, 10, Math.round(f.x - w / 2), Math.round(f.y) - 5, w, 10); }
    else if (f.k === 'bang') {
      const pop = k < 0.15 ? k / 0.15 * 1.3 : k < 0.25 ? 1.3 - (k - 0.15) * 3 : 1;
      ctx.globalAlpha = clamp(f.life * 3, 0, 1);
      const x = Math.round(f.x), y = Math.round(f.y - k * 4), h = Math.round(9 * pop);
      ctx.fillStyle = '#2b2118'; ctx.fillRect(x - 2, y - h - 1, 5, h + 2); ctx.fillRect(x - 2, y + 2, 5, 4);
      ctx.fillStyle = '#ff5a3a'; ctx.fillRect(x - 1, y - h, 3, h); ctx.fillRect(x - 1, y + 3, 3, 2);
      ctx.fillStyle = '#ffd0a0'; ctx.fillRect(x - 1, y - h, 1, Math.max(1, h - 3));
    }
  }
  ctx.globalAlpha = 1;
  // 빛 레이어: 더하기 합성 (pixelfx light buffer 아이디어)
  ctx.globalCompositeOperation = 'lighter';
  for (const f of G.fx) {
    if (f.k === 'glow') {
      const a = clamp(f.life / f.max * 1.5, 0, 1), x = Math.round(f.x), y = Math.round(f.y);
      ctx.fillStyle = f.c; ctx.globalAlpha = a * 0.25; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.globalAlpha = a; ctx.fillRect(x, y, 1, 1);
    } else if (f.k === 'pillar') {
      const k = 1 - f.life / f.max, a = Math.sin(clamp(k, 0, 1) * Math.PI), x = Math.round(f.x), w = Math.round(6 + 10 * a);
      ctx.fillStyle = f.c;
      ctx.globalAlpha = a * 0.22; ctx.fillRect(x - w, 12, w * 2, f.y - 12);
      ctx.globalAlpha = a * 0.3; ctx.fillRect(x - Math.round(w / 2), 12, w, f.y - 12);
      ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.ellipse(x, f.y, w * 1.6, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function render() {
  const sp = spec(), r = rec();
  ctx.save();
  if (G.shake > 0.05) ctx.translate(Math.round(rand(-G.shake, G.shake)), Math.round(rand(-G.shake, G.shake) * 0.6));
  ctx.drawImage(bgFor(S.theme, S.decor, S.decorX), 0, 0);
  drawAmbientBack();
  // 그림자
  const pos = mPos();
  if (M.surf === 0) { ctx.fillStyle = 'rgba(30,20,10,0.22)'; ctx.beginPath(); ctx.ellipse(Math.round(M.body.x || pos.x), FLOOR + 1, mSize() * 0.34, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
  dyn.clear();
  // 바닥 물건
  for (const o of S.objs) {
    if (o.k === 'frass') { dyn.circle(o.x, o.y - 1, 1.3, u32('#4a3424')); dyn.px(o.x - 1, o.y - 2, u32('#6a4a34')); }
    else if (o.k === 'skin') { const p = surfPos(o.s, o.t); drawMantis(dyn, SPECIES_BY_ID[o.sp], { ox: p.x, oy: p.y, size: Math.max(20, adultPx(SPECIES_BY_ID[o.sp]) * STAGES[o.stage].scale), flip: o.flip, rot: p.ang, stage: o.stage, t: 0, noAnim: true, ghost: true }); }
    else if (o.k === 'ooth') { const wob = Math.sin(G.t * 3) * 0.5; drawOothecaSmall(dyn, o.x, o.y - 5 + wob); }
  }
  // 물방울
  for (const d of G.drops) { const p = surfPos(d.s, d.t); const rr = 1.2 + d.size * 0.9; dyn.circle(p.x, p.y - rr, rr, u32('#8ad0ff')); dyn.px(p.x - 0.5, p.y - rr * 1.5, u32('#ffffff')); }
  // 사마귀
  const jit = M.state === 'molt' ? Math.sin(G.t * 50) * 0.8 : M.state === 'lay' ? Math.sin(G.t * 20) * 0.5 : 0;
  const res = useHand() ? drawHandMantis(pos.x + jit, pos.y, pos.ang) : drawMantis(dyn, sp, {
    ox: pos.x + jit, oy: pos.y, size: mSize(), flip: M.flip, rot: pos.ang, stage: r.stage, t: G.t,
    walk: M.walk, walking: M.walking, strike: M.strike, hold: M.hold, groom: M.groom, drink: M.drink, display: M.display,
    headTurn: M.headTurn, headAng: M.headAng, shiny: r.shiny && r.showShiny, night, metalT: G.t * 2,
    preyHold: M.held ? (x, y) => drawPrey(dyn, M.held, x, y, G.t, -M.flip, Math.max(0.35, 1 - M.st / (M.eatDur || 1) * 0.7)) : null,
  });
  M.head = res.head; M.claw = res.claw; M.body = res.body;
  // 먹이
  for (const p of G.prey) {
    const sn = 'ps_' + p.type, r = (p.type === 'mealworm' || p.type === 'cricket' || p.type === 'hopper') && ART.pix && SPRITE_RECTS[sn];
    if (r) { // 받은 픽셀 스프라이트 (밀웜은 꿈틀, 귀뚜라미·메뚜기는 폴짝)
      const wig = p.type === 'mealworm' ? Math.round(Math.sin(p.t * 6)) * 0.5 : 0;
      blitSpr(dyn, sn, p.x - r[2] / 2 + wig, p.y + 2 - r[3], p.flip < 0);
    } else drawPrey(dyn, p.type, p.x, p.y, p.t, p.flip);
  }
  dyn.rim(6, 12, SW - 7, 204);
  dyn.outline(6, 12, SW - 7, 204);
  dynCtx.putImageData(dyn.img, 0, 0);
  ctx.drawImage(dynCv, 0, 0);

  // 이펙트
  for (const f of G.fx) {
    if (f.k === 'spark') { ctx.globalAlpha = clamp(f.life * 2, 0, 1); ctx.fillStyle = f.c; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); if (f.life > 0.5) ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y), 3, 1); }
    else if (f.k === 'mist') { ctx.globalAlpha = clamp(f.life, 0, 0.7); ctx.fillStyle = f.c; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); }
    else if (f.k === 'frass') { ctx.fillStyle = '#4a3424'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); }
  }
  ctx.globalAlpha = 1;
  drawLeaves();
  drawFxFancy();
  // 사진 미션 중이고 먹는 중이면 사진기 버튼을 살짝 반짝 (새 경제·강제 없음)
  const camHint = M.state === 'eat' && S.missions.some(m => m.id === 'photo' && m.prog < m.n);
  if (camHint !== G.camHint) { G.camHint = camHint; $('#camBtn').classList.toggle('pulse', camHint); }
  // 반짝/금속 반짝이
  if ((r.shiny && r.showShiny) || sp.f.includes('metallic')) {
    if (Math.random() < 0.25) G.fx.push({ k: 'spark', x: M.body.x + rand(-mSize() * 0.4, mSize() * 0.3), y: M.body.y + rand(-mSize() * 0.3, 6), vx: 0, vy: -4, life: 0.5, c: r.shiny ? '#fff4a0' : '#b0fff0' });
  }
  // 유리 물방울
  for (const g of G.glassDrops) { ctx.globalAlpha = clamp(g.life / 3, 0, 0.8); ctx.drawImage(SPR.drop, Math.round(g.x) - 2, Math.round(g.y) - 3); }
  ctx.globalAlpha = 1;
  // 하트
  for (const h of G.hearts) { if (h.age < 0) continue; const b = Math.sin(h.age * 6) > 0.6 ? 1 : 0; ctx.drawImage(SPR.heart, Math.round(h.x) - 5, Math.round(h.y) - 5 - b); }
  // 글자
  ctx.font = FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.fx) if (f.k === 'text') { ctx.globalAlpha = clamp(f.life * 1.5, 0, 1); ctx.fillStyle = '#2b2118'; ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1); ctx.fillStyle = f.color; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y)); }
  ctx.globalAlpha = 1;
  if (M.say) drawBubble(M.say.text, M.head.x, M.head.y - mSize() * 0.12 - 10);
  if (M.state === 'molt') { ctx.fillStyle = `rgba(255,255,240,${clamp((M.st - 2.6) * 1.6, 0, 0.9)})`; ctx.fillRect(0, 0, SW, SH); }

  drawGodRays();
  drawWeather();
  if (themeInfo(S.theme).dark && !night) drawFireflies();
  if (G.mode === 'arrange') drawArrange();
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,240,${G.flash * 1.6})`; ctx.fillRect(0, 0, SW, SH); }
  // 전경: 유리 반사 + 더러움
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.moveTo(40, 12); ctx.lineTo(70, 12); ctx.lineTo(20, 205); ctx.lineTo(6, 205); ctx.lineTo(6, 140); ctx.fill();
  ctx.beginPath(); ctx.moveTo(84, 12); ctx.lineTo(92, 12); ctx.lineTo(44, 205); ctx.lineTo(36, 205); ctx.fill();
  const dirt = clamp((60 - r.clean) / 60, 0, 1);
  if (dirt > 0) { ctx.fillStyle = `rgba(110,90,50,${dirt * 0.22})`; ctx.fillRect(6, 12, SW - 12, 193); for (let i = 0; i < 8; i++) { ctx.fillStyle = `rgba(90,70,40,${dirt * 0.25})`; ctx.beginPath(); ctx.ellipse(40 + i * 45, 40 + (i * 37) % 140, 14, 8, 0.5, 0, Math.PI * 2); ctx.fill(); } }
  // 밤
  if (night) {
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#4a5aa0'; ctx.fillRect(0, 0, SW, SH);
    ctx.globalCompositeOperation = 'lighter';
    if (S.decor.mushroom) { const mr = decorRect('mushroom', S.decorX), mx = mr.cx, my = mr.y + mr.h * 0.4; const a = 0.2 + Math.sin(G.t * 2) * 0.06; const gr = ctx.createRadialGradient(mx, my, 1, mx, my, 26); gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.fillRect(mx - 28, my - 28, 56, 56); }
    ctx.globalCompositeOperation = 'source-over';
    drawFireflies();
  }
  if (S.decor.lights) {
    ctx.globalCompositeOperation = night ? 'lighter' : 'source-over';
    for (let i = 0; i < 16; i++) { const x = 18 + i * 22, y = 15 + Math.sin(i * 1.3) * 2 + 2; const on = Math.sin(G.t * 2.5 + i * 1.1) > -0.3; ctx.fillStyle = '#3a3430'; ctx.fillRect(x - 11, y - 1, 22, 1); ctx.fillStyle = on ? ['#ffe070', '#ff9ad0', '#9ae0ff'][i % 3] : '#7a7060'; ctx.fillRect(x - 1, y, 3, 3); if (on && night) { ctx.fillStyle = 'rgba(255,230,140,0.15)'; ctx.fillRect(x - 3, y - 2, 7, 7); } }
    ctx.globalCompositeOperation = 'source-over';
  }
  drawTweezers(); // 핀셋·준비 신호는 밤 어둡기 위(UI 층)에 그려서 잘 보이게
  // 분무기 커서
  if (G.mode === 'spray' && G.sprayPos && G.spraying) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.strokeRect(Math.round(G.sprayPos.x) - 6.5, Math.round(G.sprayPos.y) - 6.5, 13, 13); }
  ctx.restore();
}
function drawOothecaSmall(B, x, y) {
  B.ellipse(x, y, 4, 5.5, 0, u32('#8a6440')); B.ellipse(x - 0.5, y - 0.5, 3.4, 4.8, 0, u32('#c8a070'));
  for (let i = -2; i <= 2; i++) B.line(x - 3, y + i * 2, x + 3, y + i * 2, u32('#9a7450'));
  B.px(x - 1.5, y - 3, u32('#f0d8a8'));
}
function drawBubble(text, x, y) {
  ctx.font = FONT;
  const w = Math.ceil(ctx.measureText(text).width) + 10, h = 15;
  x = clamp(Math.round(x - w / 2), 8, SW - 8 - w); y = clamp(Math.round(y - h), 14, SH - 30);
  ctx.fillStyle = '#2b2118'; ctx.fillRect(x - 1, y, w + 2, h); ctx.fillRect(x, y - 1, w, h + 2);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2b2118'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 5, y + h / 2 + 1);
}

// ---------- HUD ----------
const barCol = v => v > 60 ? 'linear-gradient(#9af070,#4aa838)' : v > 30 ? 'linear-gradient(#ffe070,#e0a020)' : 'linear-gradient(#ff9a8a,#d8402a)';
let lastBars = '';
function hudBars(md) {
  const r = rec();
  const vals = { full: r.full, hyd: r.hyd, mood: md, clean: r.clean };
  const key = Object.values(vals).map(v => Math.round(v)).join(',');
  if (key === lastBars) return; lastBars = key;
  for (const k of Object.keys(vals)) {
    const el = $('#bar-' + k), v = vals[k];
    const i = el.querySelector('i'); i.style.width = v + '%'; i.style.background = barCol(v);
    el.classList.toggle('low', v < 25);
  }
  const need = STAGES[r.stage].need;
  $('#xpBar').style.width = (r.stage === 4 ? 100 : clamp(r.xp / need * 100, 0, 100)) + '%';
}
function hud() {
  const r = rec(), sp = spec();
  $('#coinTxt').textContent = S.coins;
  $('#ticketTxt').textContent = S.tickets;
  $('#meName').textContent = r.name;
  $('#meSpecies').textContent = sp.ko + (r.shiny ? ' (반짝)' : '');
  $('#meStage').textContent = STAGES[r.stage].name + (r.stage < 4 ? ` · 다음 탈피까지 ${Math.max(0, STAGES[r.stage].need - r.xp)}` : ' · 다 자랐어요');
  $('#mePortrait').src = (useHand() && sprURL('hand0')) || portrait(sp, { stage: r.stage, shiny: r.shiny && r.showShiny });
  $('#soundBtn img').src = icon(S.sound ? 'sound' : 'mute');
  lastBars = ''; hudBars(mood()); hudDots();
}
function hudDots() {
  const frass = S.objs.filter(o => o.k === 'frass').length;
  $('#dotClean').textContent = frass ? frass : '';
  $('#dotEgg').textContent = S.tickets ? S.tickets : '';
  const done = S.missions.filter(m => m.prog >= m.n).length;
  $('#dotMission').textContent = done ? done : '';
}

// ---------- 도구 ----------
function setMode(m) {
  G.mode = G.mode === m ? null : m;
  if (G.tw && G.mode !== 'food') twCancel();
  $$('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === G.mode));
  cv.className = G.mode || '';
  $('#foodTray').hidden = G.mode !== 'food' && G.mode !== 'arrange';
  $('.tools').hidden = G.mode === 'food' || G.mode === 'arrange';
  $('#modeHint').textContent = G.mode === 'food' ? (G.foodSel ? foodHint() : '먹이를 고르세요') : G.mode === 'spray' ? '누른 채로 움직이면 물을 뿌려요' : G.mode === 'arrange' ? '장식을 꾹 눌러 옆으로 끌어서 옮겨요' : '';
  if (G.mode === 'food') renderTray();
  if (G.mode === 'arrange') $('#foodTray').innerHTML = `<button class="prey back" data-back-tray="1"><img class="px" src="${icon('decor')}" alt=""><b>완료</b><small>저장</small></button><button class="prey" data-arrange-reset="1"><b>되돌리기</b><small>처음 자리</small></button><div class="arr-tip">반짝이는 상자가 옮길 수 있는 장식이에요. 손가락으로 끌어서 원하는 곳에 놓아 보세요!</div>`;
}
function renderTray() {
  const st = rec().stage;
  if (!G.foodSel || PREY_BY_ID[G.foodSel].minStage > st) G.foodSel = PREY.filter(p => p.minStage <= st).slice(-1)[0].id;
  $('#foodTray').innerHTML = `<button class="prey back" data-back-tray="1"><img class="px" src="${icon('food')}" alt=""><b>닫기</b><small>도구로</small></button>` + PREY.map(p => {
    const lock = p.minStage > st;
    return `<button class="prey ${G.foodSel === p.id ? 'sel' : ''}" data-prey="${p.id}" ${lock ? 'disabled' : ''} title="${esc(p.desc)}">
      <img class="px" src="${preyImg(p.id)}" alt=""><b>${p.ko}</b>
      ${lock ? `<small>${STAGES[p.minStage].short}부터</small>` : `<span class="pr"><img class="px" src="${icon('coin')}" alt="">${p.price}</span>`}</button>`;
  }).join('');
  // 먹이 주는 방법: 간편(떨어뜨리기) / 핀셋(직접 먹여 주기)
  const tw = S.feedMode === 'tweez';
  let side = `<div class="feedmode" role="group" aria-label="먹이 주는 방법">
    <button class="fm ${tw ? '' : 'on'}" data-feedmode="drop" aria-pressed="${!tw}"><b>간편</b><small>톡 떨어뜨리기</small></button>
    <button class="fm ${tw ? 'on' : ''}" data-feedmode="tweez" aria-pressed="${tw}"><img class="px" src="${icon('tweezers')}" alt=""><b>핀셋</b><small>직접 먹여 주기</small></button></div>`;
  if (G.tw) side += `<div class="twbtns"><button class="twgo ${G.tw.ready ? 'ready' : ''}" data-twgo="1"><b>놓기</b><small class="kbd">스페이스</small></button><button class="twno" data-twno="1"><b>취소</b><small class="kbd">Esc</small></button></div>`;
  $('#foodTray .back').insertAdjacentHTML('afterend', side); // 휴대폰에서도 스크롤 없이 보이게 맨 앞쪽에
  $('#modeHint').textContent = foodHint();
}
function foodHint() {
  const n = PREY_BY_ID[G.foodSel].ko;
  return S.feedMode === 'tweez' ? `${n}: 테라리움을 눌러 핀셋으로 집어요 (키보드: Enter)` : `${n}: 테라리움을 눌러서 넣어요`;
}
$('#foodTray').addEventListener('click', e => {
  if (e.target.closest('[data-back-tray]')) { AU.sfx('click'); const m = G.mode; setMode(m); if (m === 'arrange') { save(); toast('장식 자리를 저장했어요!', '', 1600); } return; }
  if (e.target.closest('[data-arrange-reset]')) { S.decorX = {}; AU.sfx('click'); save(); return; } const fm = e.target.closest('[data-feedmode]');
  if (fm) { if (S.feedMode !== fm.dataset.feedmode) { twCancel(); S.feedMode = fm.dataset.feedmode; save(); } AU.sfx('click'); renderTray(); return; }
  if (e.target.closest('[data-twgo]')) { twRelease(); return; }
  if (e.target.closest('[data-twno]')) { twCancel('먹이를 내려놓았어요. 동전은 그대로예요'); return; }
  const b = e.target.closest('[data-prey]'); if (!b || b.disabled) return; G.foodSel = b.dataset.prey; AU.sfx('click');
  if (G.tw) { const why = twBlocked(G.foodSel); if (why) { toast(why, '', 1600); twCancel(); } else G.tw.pid = G.foodSel; } // 들고 있는 먹이만 바꿔요
  renderTray(); });
$('.tools').addEventListener('click', e => {
  const b = e.target.closest('[data-tool]'); if (!b) return;
  AU.init(); AU.sfx('click');
  const t = b.dataset.tool;
  if (t === 'food' || t === 'spray') { setMode(t); return; }
  if (G.mode) setMode(G.mode);
  if (t === 'clean') return doClean();
  openModal(t);
});
function doClean() {
  const fr = S.objs.filter(o => o.k === 'frass');
  for (const o of fr) { fxBurst(o.x, o.y - 2, 5, ['#f4e07a', '#ffffff'], 25); }
  S.objs = S.objs.filter(o => o.k !== 'frass');
  const r = rec();
  const before = r.clean; r.clean = 100;
  for (let i = 0; i < 26; i++) G.fx.push({ k: 'spark', x: rand(10, SW - 10), y: rand(16, 200), vx: 0, vy: -6, life: rand(0.3, 0.9), c: pick(['#ffffff', '#fff4b0', '#c8f0ff']) });
  if (fr.length) { addCoins(fr.length, SW / 2, 100); mission('clean', fr.length); }
  AU.sfx('buy');
  toast(fr.length ? `깨끗해졌어요! 똥 ${fr.length}개를 치웠어요` : before < 95 ? '유리를 반짝반짝 닦았어요!' : '이미 깨끗해요!', '', 1800);
  r.joy = clamp(r.joy + (before < 80 ? 10 : 2), 0, 40);
  hudDots(); save();
}
$('#coinPill').addEventListener('click', () => toast('사마귀가 기분 좋을 때 나오는 하트를 누르면 동전이 생겨요', '', 2400));
$('#ticketPill').addEventListener('click', () => openModal('gacha'));
$('#soundBtn').addEventListener('click', () => { AU.init(); S.sound = !S.sound; hud(); save(); });
$('#helpBtn').addEventListener('click', () => openModal('help'));
$('#meCard').addEventListener('click', () => openModal('detail', S.active));

// ---------- 모달 ----------
const modal = $('#modal'), body = $('#modalBody');
let modalKind = null;
function closeModal() { modal.hidden = true; modalKind = null; G.paused = false; }
$('#closeBtn').addEventListener('click', () => { AU.sfx('click'); if (modalKind === 'opening') return; closeModal(); });
modal.addEventListener('click', e => { if (e.target === modal && modalKind !== 'opening') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden && modalKind !== 'opening') closeModal(); });
// 핀셋 키보드 조작: Enter/스페이스 = 집기·놓기, 화살표 = 옮기기, Esc = 취소 (한 번 더 누르면 먹이 선반 닫기)
document.addEventListener('keydown', e => {
  if (!twOn() || !modal.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  const k = e.key;
  if (k === 'Escape') { e.preventDefault(); if (G.tw) twCancel('먹이를 내려놓았어요. 동전은 그대로예요'); else setMode('food'); return; }
  if (k === 'Enter' || k === ' ') {
    if (!G.tw && /^(BUTTON|INPUT|TEXTAREA|SELECT|A)$/.test(tag)) return; // 버튼 위에선 버튼 동작 그대로
    e.preventDefault(); AU.init();
    if (!G.tw) { if (twStart(192, 100)) G.tw.kb = true; } else twRelease();
    return;
  }
  const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[k];
  if (d && G.tw) { e.preventDefault(); G.tw.tx += d[0]; G.tw.ty += d[1]; twClampPos(G.tw); }
});
function openModal(kind, arg) {
  if (G.tw) twCancel();
  modalKind = kind; modal.hidden = false;
  $('#closeBtn').style.visibility = kind === 'opening' ? 'hidden' : 'visible';
  const fn = { shop: viewShop, gacha: viewGacha, dex: viewDex, detail: viewDetail, mission: viewMission, help: viewHelp }[kind];
  if (fn) fn(arg);
  modal.querySelector('.sheet').scrollTop = 0;
}

// --- 꾸미기 ---
let shopTab = 'theme';
function viewShop() {
  const coinImg = `<img class="px" src="${icon('coin')}" alt="">`;
  let html = `<h2>테라리움 꾸미기</h2><p class="sub">사마귀가 좋아하는 곳으로 꾸미면 기분이 좋아져요. 사마귀가 사는 곳과 같은 테마면 동전이 더 많이 나와요!</p>
    <div class="tabs"><button data-tab="theme" class="${shopTab === 'theme' ? 'on' : ''}">테마</button><button data-tab="decor" class="${shopTab === 'decor' ? 'on' : ''}">장식</button></div><div class="grid">`;
  if (shopTab === 'theme') {
    html += THEMES.map(t => {
      const own = S.themes.includes(t.id), on = S.theme === t.id;
      return `<div class="card ${on ? 'act' : ''}"><img class="pic px" src="${themePreview(t.id)}" alt=""><b>${t.ko}</b>
        <small>${spec().hab === t.hab ? '내 사마귀가 좋아하는 곳!' : '&nbsp;'}</small>
        ${on ? '<button class="btn small" disabled>사용 중</button>' : own ? `<button class="btn small" data-theme="${t.id}">바꾸기</button>` : `<button class="btn small" style="--c:#ffd23a" data-buytheme="${t.id}">${coinImg}${t.price}</button>`}</div>`;
    }).join('');
  } else {
    const placed = Object.keys(S.decor).filter(k => S.decor[k] && decorRect(k)).length;
    html = html.replace('<div class="grid">', `<div class="row" style="margin-bottom:10px"><button class="btn" style="--c:#9ae07a" data-arrange="1" ${placed ? '' : 'disabled'}>${sprHTML('ic_fern', 1)}장식 자리 옮기기</button><small class="sub" style="margin:0">놓은 장식을 끌어서 원하는 곳에 둘 수 있어요</small></div><div class="grid">`);
    html += DECOR.map(d => {
      const own = S.decorOwned[d.id], on = S.decor[d.id];
      return `<div class="card ${on ? 'act' : ''}">${decorPreviewHTML(d.id, S.theme)}<b>${d.ko}</b>
        ${own ? `<button class="btn small" style="--c:${on ? '#f8d8a0' : '#9ae07a'}" data-toggle="${d.id}">${on ? '치우기' : '놓기'}</button>` : `<button class="btn small" style="--c:#ffd23a" data-buydecor="${d.id}">${coinImg}${d.price}</button>`}</div>`;
    }).join('');
  }
  body.innerHTML = html + '</div>';
}
body.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { shopTab = d.tab; AU.sfx('click'); viewShop(); }
  else if (d.theme) { S.theme = d.theme; AU.sfx('buy'); save(); viewShop(); }
  else if (d.buytheme) { const t = THEMES.find(x => x.id === d.buytheme); if (spend(t.price)) { S.themes.push(t.id); S.theme = t.id; AU.sfx('buy'); toast(`${t.ko} 테마로 바꿨어요!`, '', 1800); save(); viewShop(); } }
  else if (d.toggle) { S.decor[d.toggle] = !S.decor[d.toggle]; AU.sfx('click'); save(); viewShop(); }
  else if (d.buydecor) { const x = DECOR.find(y => y.id === d.buydecor); if (spend(x.price)) { S.decorOwned[x.id] = true; S.decor[x.id] = true; rec().joy = 40; AU.sfx('buy'); toast(`${j(x.ko, '을/를')} 놓았어요! 사마귀 기분이 좋아졌어요`, '', 2000); save(); viewShop(); } }
  else if (d.arrange) { closeModal(); G.mode = null; setMode('arrange'); AU.sfx('click'); }
  else if (d.album) { AU.sfx('click'); viewAlbum(); }
  else if (d.photo !== undefined && d.photo !== '') { AU.sfx('click'); viewPhoto(+d.photo); }
  else if (d.delphoto !== undefined) { S.photos.splice(+d.delphoto, 1); save(); AU.sfx('click'); viewAlbum(); }
  else if (d.egg) startOpen(d.egg, d.free === '1');
  else if (d.grp) { dexGrp = d.grp; AU.sfx('click'); viewDex(); }
  else if (d.sp) { AU.sfx('click'); viewDetail(d.sp); }
  else if (d.back) { AU.sfx('click'); viewDex(); }
  else if (d.activate) { activate(d.activate); closeModal(); }
  else if (d.handtog) { const r = S.owned[d.handtog]; r.hand = r.hand === false; AU.sfx('click'); hud(); save(); viewDetail(d.handtog); }
  else if (d.shinytog) { const r = S.owned[d.shinytog]; r.showShiny = !r.showShiny; hud(); save(); viewDetail(d.shinytog); }
  else if (d.rename) { const v = $('#renameIn').value.trim().slice(0, 10); if (v) { S.owned[d.rename].name = v; hud(); save(); toast('이름을 바꿨어요!', '', 1400); } }
  else if (d.claim) { claimMission(+d.claim); }
  else if (d.sound) { S.sound = !S.sound; hud(); save(); viewHelp(); }
  else if (d.music) { S.music = !S.music; save(); viewHelp(); }
  else if (d.reset === '1') { b.dataset.reset = '2'; b.textContent = '정말요? 한 번 더 누르면 지워져요'; }
  else if (d.reset === '2') { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } location.reload(); }
  else if (d.done) { closeModal(); }
  else if (d.openmore) { viewGacha(); }
});

// --- 알집 뽑기 ---
function viewGacha() {
  modalKind = 'gacha';
  $('#closeBtn').style.visibility = 'visible';
  const coinImg = `<img class="px" src="${icon('coin')}" alt="">`;
  const legend = RARITY.slice(1).map(r => `<span style="--rc:${r.color}">${r.name}</span>`).join('');
  body.innerHTML = `<h2>알집 열기</h2><p class="sub">사마귀는 알집에서 태어나요. 알집을 열면 새로운 사마귀를 만날 수 있어요! 이미 있는 사마귀가 나오면 별(★)이 늘고 동전을 돌려받아요.</p>
    ${S.tickets ? `<div class="row" style="margin-bottom:12px"><button class="btn" style="--c:#ffa8c8" data-egg="basic" data-free="1"><img class="px" src="${icon('egg')}" alt="">무료 알집 열기 (${S.tickets}개)</button></div>` : ''}
    <div class="eggs">${EGGS.map(e => `<div class="egg"><img class="px" src="${eggImg(e, 48)}" alt=""><b>${e.ko}</b><small>${e.desc}</small>
      <div class="odds">${e.odds.slice(1).map((o, i) => o ? `<i style="width:${o}%;background:${RARITY[i + 1].color}" title="${RARITY[i + 1].name} ${o}%"></i>` : '').join('')}</div>
      <small>${e.odds.slice(1).map((o, i) => o ? `${RARITY[i + 1].name} ${o}%` : '').filter(Boolean).join(' · ')}</small>
      <button class="btn" style="--c:#ffd23a" data-egg="${e.id}" ${S.coins < e.price ? 'disabled' : ''}>${coinImg}${e.price} 열기</button></div>`).join('')}</div>
    <div class="legend">${legend}<span style="--rc:linear-gradient(90deg,#ffd23a,#ff8ad0)">반짝 변이 ${Math.round(SHINY_CHANCE * 100)}%</span></div>`;
}
function rollSpecies(egg) {
  const tot = egg.odds.reduce((a, b) => a + b, 0);
  let x = Math.random() * tot, r = 1;
  for (let i = 1; i < egg.odds.length; i++) { x -= egg.odds[i]; if (x <= 0) { r = i; break; } }
  const pool = SPECIES.filter(s => s.r === r);
  const w = pool.map(s => S.owned[s.id] ? 1 : 1.6);
  let y = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { y -= w[i]; if (y <= 0) return pool[i]; }
  return pool[0];
}
let opening = null;
function startOpen(eggId, free) {
  const egg = EGGS.find(e => e.id === eggId);
  if (free) { if (S.tickets <= 0) return; S.tickets--; }
  else if (!spend(egg.price)) return;
  hud();
  const sp = rollSpecies(egg), shiny = Math.random() < SHINY_CHANCE;
  opening = { egg, sp, shiny, taps: 0, t: 0, shake: 0, raf: 0, parts: [] };
  mission('egg', 1);
  modalKind = 'opening'; $('#closeBtn').style.visibility = 'hidden';
  body.innerHTML = `<div class="open"><h2>${egg.ko}</h2><p class="sub">알집을 <b>톡톡톡</b> 세 번 두드려서 열어요!</p><canvas id="eggCv" width="96" height="96"></canvas><p id="tapHint" class="sub">0 / 3</p></div>`;
  const ec = $('#eggCv'), ectx = ec.getContext('2d');
  const B = new PixBuf(96, 96);
  const glowCol = RARITY[sp.r].color;
  const drawEgg = () => {
    opening.t += 1 / 60; opening.shake *= 0.86;
    B.clear();
    const ox = Math.sin(opening.t * 40) * opening.shake * 3;
    const cr = opening.taps;
    drawOotheca(B, 48 + ox, 50, 34, egg.shell, cr * 2, cr >= 2 ? glowCol : '#ffffff');
    ectx.clearRect(0, 0, 96, 96);
    if (cr >= 1) {
      const a = 0.25 + 0.15 * Math.sin(opening.t * 6) + cr * 0.1;
      const g = ectx.createRadialGradient(48, 50, 4, 48, 50, 48); g.addColorStop(0, cr >= 2 ? glowCol : '#ffffff'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ectx.globalAlpha = a; ectx.fillStyle = g; ectx.fillRect(0, 0, 96, 96); ectx.globalAlpha = 1;
    }
    ectx.putImageData(B.img, 0, 0); // 배경 위에 덮지 않도록 다시 그림
    // 금 사이로 새어 나오는 빛 조각 (pixelfx spawn/egg-hatch 아이디어)
    for (const q of opening.parts) { q.vy += 0.12; q.x += q.vx; q.y += q.vy; q.l -= 1 / 60; }
    opening.parts = opening.parts.filter(q => q.l > 0);
    for (const q of opening.parts) { ectx.globalAlpha = Math.min(1, q.l * 2); ectx.fillStyle = q.c; ectx.fillRect(Math.round(q.x), Math.round(q.y), q.s, q.s); }
    ectx.globalAlpha = 1;
    if (opening.taps >= 2) { // 위로 솟는 빛줄기
      const a = 0.2 + 0.15 * Math.sin(opening.t * 10);
      ectx.globalCompositeOperation = 'lighter'; ectx.fillStyle = glowCol; ectx.globalAlpha = a; ectx.fillRect(45, 0, 6, 40); ectx.globalAlpha = a * 0.5; ectx.fillRect(41, 0, 14, 36);
      ectx.globalAlpha = 1; ectx.globalCompositeOperation = 'source-over';
    }
    if (cr >= 1) { ectx.globalCompositeOperation = 'destination-over'; const g = ectx.createRadialGradient(48, 50, 4, 48, 50, 48); g.addColorStop(0, cr >= 2 ? glowCol : '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)'); ectx.globalAlpha = 0.5; ectx.fillStyle = g; ectx.fillRect(0, 0, 96, 96); ectx.globalAlpha = 1; ectx.globalCompositeOperation = 'source-over'; }
    if (modalKind === 'opening') opening.raf = requestAnimationFrame(drawEgg);
  };
  drawEgg();
  ec.addEventListener('pointerdown', () => {
    if (opening.taps >= 3) return;
    opening.taps++; opening.shake = 1;
    for (let i = 0; i < 6 + opening.taps * 5; i++) { const a = rand(-Math.PI, 0); opening.parts.push({ x: 48, y: 44, vx: Math.cos(a) * rand(0.6, 2), vy: Math.sin(a) * rand(1, 2.6), l: rand(0.5, 1), c: pick(['#ffffff', glowCol, '#fff0a0']), s: pick([1, 1, 2]) }); }
    AU.sfx('crack');
    $('#tapHint').textContent = `${opening.taps} / 3`;
    if (opening.taps >= 3) setTimeout(reveal, 450);
  });
}
function reveal() {
  const { sp, shiny } = opening;
  cancelAnimationFrame(opening.raf);
  const isNew = !S.owned[sp.id];
  let extra = '';
  if (isNew) { S.owned[sp.id] = newRec(sp.id, shiny); }
  else {
    const r = S.owned[sp.id];
    if (shiny && !r.shiny) { r.shiny = true; r.showShiny = true; extra = '<span class="badge shiny">반짝 변이를 얻었어요!</span>'; }
    else { r.stars = Math.min(5, r.stars + 1); const refund = 12 * sp.r; S.coins += refund; extra = `<span class="badge" style="background:#ffb52e">★ 별 +1 · 동전 ${refund} 돌려받기</span>`; }
  }
  const R = RARITY[sp.r];
  AU.sfx(sp.r >= 4 || shiny ? 'legend' : 'hatch');
  modalKind = 'reveal'; $('#closeBtn').style.visibility = 'visible';
  const isActive = S.active === sp.id;
  body.innerHTML = `<div class="reveal">
    ${isNew ? '<span class="badge">NEW! 새로운 사마귀</span>' : ''}${shiny ? '<span class="badge shiny">반짝 변이!</span>' : ''}${extra}
    <div class="rays" style="--rg:${shiny ? '#ffe9a0' : R.glow}"><div class="rcard" style="--rc:${R.color};--rg:${R.glow}"><div class="in">
      <img class="px" src="${portrait(sp, { shiny, w: 160, h: 110 })}" alt="${esc(sp.ko)}">
      <h2 style="margin-top:8px">${esc(sp.ko)}</h2>
      <p class="sub" style="margin:0"><i>${esc(sp.sci)}</i></p>
      <p class="sub" style="margin:4px 0 0"><b style="color:${R.color}">${'★'.repeat(sp.r)} ${R.name}</b> · ${esc(sp.region)} · ${esc(sp.cm)}cm</p>
    </div></div></div>
    <div class="fact">${esc(sp.fact)}</div>
    <p class="sub" style="margin:0">알집에서 막 태어난 <b>1령 아기</b>예요. 키우면 그림처럼 자라요!</p>
    <div class="row" style="justify-content:center">
      ${isActive ? '' : `<button class="btn" data-activate="${sp.id}">테라리움에서 키우기</button>`}
      <button class="btn" style="--c:#c0a8f8" data-openmore="1">알집 더 열기</button>
      <button class="btn" style="--c:#f8d8a0" data-done="1">좋아요</button>
    </div></div>`;
  if (isNew || shiny || sp.r >= 3) domConfetti(sp.r >= 4 || shiny ? 90 : 50);
  hud(); save();
}
// 화면 위에서 쏟아지는 색종이 (pixelfx ui/confetti 아이디어를 DOM으로)
function domConfetti(n) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti';
  const cols = ['#ff6a8a', '#ffd23a', '#6ad0ff', '#8af06a', '#c08aff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.style.cssText = `left:${rand(0, 100)}%;background:${pick(cols)};--x:${rand(-80, 80)}px;--r:${rand(-720, 720)}deg;--d:${rand(1.6, 3.2)}s;animation-delay:${rand(0, 0.5)}s;width:${pick([4, 6, 8])}px`;
    box.appendChild(el);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4000);
}
function activate(id) {
  if (!S.owned[id]) return;
  S.active = id; resetMantis(); G.prey.length = 0; G.hearts.length = 0;
  hud(); save();
  toast(`<b>${esc(j(rec().name, '이/가'))}</b> 테라리움에 들어왔어요!`, 'big', 2400);
  AU.sfx('hatch');
}

// --- 도감 ---
let dexGrp = 'all';
// --- 사진첩 ---
function viewAlbum() {
  modalKind = 'dex';
  const ph = S.photos || [];
  body.innerHTML = `<h2>사진첩</h2><p class="sub">위쪽 <b>사진기</b> 버튼으로 테라리움을 찍어요. 최근 ${MAX_PHOTOS}장까지 남아요.</p>
    <div class="tabs"><button data-back="1">← 도감으로</button></div>
    ${ph.length ? `<div class="grid photos">${ph.map((p, i) => `<button class="card photo" data-photo="${i}"><img class="pic px" src="${p.src}" alt=""><b>${esc(p.name)}</b><small>${esc(p.date)}</small></button>`).join('')}</div>`
      : '<div class="fact">아직 사진이 없어요. 사마귀가 멋진 자세를 할 때 찰칵!</div>'}`;
}
function viewPhoto(i) {
  const p = S.photos[i]; if (!p) return viewAlbum();
  body.innerHTML = `<div class="polaroid"><img class="px" src="${p.src}" alt=""><b>${esc(p.name)}</b><small>${esc(p.date)}</small></div>
    <div class="row" style="justify-content:center"><a class="btn" style="--c:#9ae0ff" href="${p.src}" download="mantis-${i + 1}.jpg">내려받기</a>
    <button class="btn" style="--c:#f8d8a0" data-album="1">사진첩으로</button><button class="btn" style="--c:#ff9a8a" data-delphoto="${i}">지우기</button></div>`;
}
const MAX_PHOTOS = 12;
function takePhoto() {
  AU.init();
  let src;
  try { src = cv.toDataURL('image/jpeg', 0.85); } catch (e) { toast('이 방법으로 열면 사진을 찍을 수 없어요', '', 2000); return; }
  const d = new Date();
  S.photos = S.photos || [];
  S.photos.unshift({ src, name: rec().name + ' · ' + STAGES[rec().stage].short, date: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` });
  if (S.photos.length > MAX_PHOTOS) S.photos.length = MAX_PHOTOS;
  G.flash = 0.35; AU.sfx('shutter');
  try { save(); } catch (e) { /* 저장 공간 */ }
  if (M.state === 'display' || M.state === 'eat' || M.state === 'molt') { mission('photo', 1); }
  toast('찰칵! <b>도감 → 사진첩</b>에 저장했어요', '', 2000);
}
$('#camBtn').addEventListener('click', takePhoto);

function viewDex() {
  modalKind = 'dex';
  const owned = Object.keys(S.owned).length;
  const list = SPECIES.filter(s => dexGrp === 'all' || s.grp === dexGrp);
  body.innerHTML = `<h2>사마귀 도감</h2><p class="sub">발견한 사마귀 <b>${owned}</b> / ${SPECIES.length}종 · 모은 허물 ${S.skins}개 · 모은 하트 ${S.totalHearts}개</p>
    <div class="tabs">${GROUPS.map(([k, n]) => `<button data-grp="${k}" class="${dexGrp === k ? 'on' : ''}">${n}</button>`).join('')}<button data-album="1">사진첩 (${(S.photos || []).length})</button></div>
    <div class="grid">${list.map(sp => {
      const r = S.owned[sp.id], R = RARITY[sp.r];
      if (!r) return `<button class="card unk" data-sp="${sp.id}"><span class="rar" style="--rc:${R.color}">${R.name}</span><img class="pic px" src="${portrait(sp, { silhouette: true })}" alt=""><b>???</b><small>${esc(sp.region)}</small></button>`;
      return `<button class="card ${S.active === sp.id ? 'act' : ''}" data-sp="${sp.id}"><span class="rar" style="--rc:${R.color}">${R.name}</span>${r.stars ? `<span class="stars">${'★'.repeat(r.stars)}</span>` : ''}
        <img class="pic px" src="${portrait(sp, { shiny: r.shiny && r.showShiny })}" alt=""><b>${esc(sp.ko)}</b><small>${S.active === sp.id ? '키우는 중 · ' : ''}${STAGES[r.stage].short}</small></button>`;
    }).join('')}</div>`;
}
function viewDetail(id) {
  modalKind = 'detail';
  const sp = SPECIES_BY_ID[id], r = S.owned[id], R = RARITY[sp.r];
  if (!r) {
    body.innerHTML = `<button class="btn small" style="--c:#f8d8a0" data-back="1">← 도감</button>
      <div class="info" style="margin-top:12px"><img class="big px" src="${portrait(sp, { silhouette: true, w: 160, h: 110 })}" alt="">
      <div><h2>???</h2><p class="sub">아직 만나지 못한 사마귀예요.</p><dl class="facts"><dt>등급</dt><dd style="color:${R.color};font-weight:700">${R.name}</dd><dt>사는 곳</dt><dd>${esc(sp.region)}</dd><dt>힌트</dt><dd>${HABITAT[sp.hab]}에 살아요</dd></dl>
      <div class="fact">알집을 열어서 찾아보세요!</div></div></div>`;
    return;
  }
  const show = r.shiny && r.showShiny;
  body.innerHTML = `${modalKind === 'detail' && dexGrp ? '<button class="btn small" style="--c:#f8d8a0" data-back="1">← 도감</button>' : ''}
    <div class="info" style="margin-top:12px">
      <div><img class="big px" src="${portrait(sp, { shiny: show, w: 160, h: 110 })}" alt="${esc(sp.ko)}">
        <div class="row" style="margin-top:8px;justify-content:center">${[0, 1, 2, 3, 4].map(st => `<img class="px" style="width:64px;height:48px;background:${st <= r.stage ? '#dbe8c8' : '#c8c0a8'};border:2px solid var(--ink);border-radius:4px" src="${portrait(sp, { stage: st, shiny: show, silhouette: st > r.stage })}" alt="${STAGES[st].short}" title="${STAGES[st].name}">`).join('')}</div>
      </div>
      <div><h2>${esc(sp.ko)} ${r.stars ? `<span style="color:#ffb52e;font-size:18px">${'★'.repeat(r.stars)}</span>` : ''}</h2>
        <p class="sub"><i>${esc(sp.sci)}</i></p>
        <dl class="facts"><dt>등급</dt><dd style="color:${R.color};font-weight:700">${R.name}${r.shiny ? ' · 반짝 변이 보유' : ''}</dd>
          <dt>사는 곳</dt><dd>${esc(sp.region)}</dd><dt>좋아하는 곳</dt><dd>${HABITAT[sp.hab]}</dd><dt>몸길이</dt><dd>${esc(sp.cm)}cm</dd>
          <dt>내 사마귀</dt><dd>${esc(r.name)} · ${STAGES[r.stage].name}</dd><dt>동전 보너스</dt><dd>×${(RARITY[sp.r].mult * (1 + 0.1 * r.stars) * (r.shiny ? 1.5 : 1)).toFixed(2)}</dd></dl>
        <div class="fact">${esc(sp.fact)}</div>
        <div class="namebox"><input type="text" id="renameIn" maxlength="10" value="${esc(r.name)}" aria-label="이름"><button class="btn small" style="--c:#f8d8a0" data-rename="${id}">이름 바꾸기</button></div>
        <div class="row" style="margin-top:10px">
          ${S.active === id ? '<button class="btn" disabled>지금 키우는 중</button>' : `<button class="btn" data-activate="${id}">테라리움에서 키우기</button>`}
          ${HAND_SPECIES.includes(id) && r.stage === 4 ? `<button class="btn" style="--c:#9ae07a" data-handtog="${id}">${r.hand === false ? '손그림 모습으로' : '코드 그림 모습으로'}</button>` : ''}
          ${r.shiny ? `<button class="btn" style="--c:#ffd23a" data-shinytog="${id}">${r.showShiny ? '원래 색 보기' : '반짝 색 보기'}</button>` : ''}
        </div></div></div>`;
}

// --- 미션 ---
function viewMission() {
  modalKind = 'mission';
  fillMissions();
  body.innerHTML = `<h2>오늘의 미션</h2><p class="sub">미션을 끝내면 동전을 받아요. 받으면 새 미션이 생겨요!</p>
    ${S.missions.map((m, i) => `<div class="mis"><b>${esc(m.text)}</b>
      <button class="btn small" style="--c:#ffd23a" data-claim="${i}" ${m.prog < m.n ? 'disabled' : ''}><img class="px" src="${icon('coin')}" alt="">${m.reward}</button>
      <div class="track"><i style="width:${m.prog / m.n * 100}%;background:${barCol(80)}"></i></div><small>${m.prog} / ${m.n}</small></div>`).join('')}`;
}
function claimMission(i) {
  const m = S.missions[i]; if (!m || m.prog < m.n) return;
  addCoins(m.reward); AU.sfx('buy');
  S.missions.splice(i, 1, newMission(S.missions.map(x => x.id)));
  hudDots(); save(); viewMission();
}

// --- 도움말 ---
function viewHelp() {
  modalKind = 'help';
  body.innerHTML = `<h2>키우는 방법</h2>
    <div class="info"><div>
      <p><b>먹이</b> — 먹이를 고르고 테라리움을 누르면 먹이가 들어가요. 비싼 먹이일수록 배가 더 부르고 하트도 더 많이 나와요. 작은 아기 사마귀는 큰 먹이를 못 먹어요.</p>
      <p><b>분무기</b> — 누른 채로 움직여서 물을 뿌려요(공짜!). 가지나 바닥에 맺힌 물방울을 사마귀가 마셔요.</p>
      <p><b>청소</b> — 사마귀가 밥을 먹으면 똥을 싸요. 똥을 누르거나 청소 버튼을 눌러 치워요.</p>
      <p><b>쓰다듬기</b> — 사마귀를 누르면 고개를 돌려 나를 봐요. 어른 사마귀를 빠르게 세 번 누르면 깜짝 놀라 <b>위협 자세</b>를 해요!</p>
    </div><div>
      <p><b>하트와 동전</b> — 사마귀가 좋아하는 일을 하면 하트가 나와요. 하트를 누르면 동전이 돼요.</p>
      <p><b>탈피</b> — 많이 먹으면 허물을 벗고 커져요. 1령 → 3령 → 5령 → 아성충 → 성충! 어른이 되면 날개가 생기고 가끔 알집을 낳아요.</p>
      <p><b>알집</b> — 동전으로 알집을 열면 새 사마귀가 나와요. 전 세계 ${SPECIES.length}종을 모두 모아 보세요!</p>
      <p><b>밤</b> — 저녁 8시부터 아침 6시까지는 테라리움도 밤이 돼요. 밤에는 사마귀 눈이 까매져요.</p>
    </div></div>
    <div class="row"><button class="btn small" style="--c:#f8d8a0" data-sound="1">소리: ${S.sound ? '켜짐' : '꺼짐'}</button>
      <button class="btn small" style="--c:#f8d8a0" data-music="1">음악: ${S.music ? '켜짐' : '꺼짐'}</button>
      <button class="btn small" style="--c:#ff9a8a" data-reset="1">처음부터 다시 하기</button></div>
    <p class="sub" style="margin-top:12px">글꼴: 갈무리(Galmuri) · SIL Open Font License. 그림과 소리는 모두 게임 안에서 직접 만들어요.</p>`;
}

// ---------- 인트로 ----------
const intro = $('#intro'), introBox = $('#introBox');
let introRaf = 0;
function showIntro(hasSave) {
  intro.hidden = false;
  introBox.innerHTML = `<h1>사마귀 테라리움</h1><p>나만의 사마귀를 키우고, 전 세계 사마귀를 모아요!</p><canvas id="introCv" width="384" height="216"></canvas>
    <div class="row" style="justify-content:center">${hasSave ? '<button class="btn" id="contBtn" style="font-size:20px">이어서 하기</button>' : '<button class="btn" id="startBtn" style="font-size:20px">시작하기</button>'}</div>`;
  const ic = $('#introCv'), ix = ic.getContext('2d'); ix.imageSmoothingEnabled = false;
  const B = new PixBuf(384, 216);
  const sps = ['orchid', 'wang', 'phyllocrania', 'neolj', 'idolomantis', 'gongylus'];
  let t = 0;
  const loop = () => {
    t += 1 / 60;
    ix.drawImage(bgFor('flower', { flowers: true, moss: true, fern: true }), 0, 0);
    B.clear();
    sps.forEach((id, i) => {
      const sp = SPECIES_BY_ID[id];
      const p = i < 3 ? surfPos(1, 40 + i * 85) : surfPos(0, 60 + (i - 3) * 110);
      drawMantis(B, sp, { ox: p.x, oy: p.y, size: adultPx(sp) * 0.8, flip: i % 2 ? -1 : 1, rot: p.ang, stage: 4, t: t + i, headTurn: Math.sin(t * 0.7 + i) > 0.85 ? 1 : 0, display: id === 'idolomantis' ? Math.max(0, Math.sin(t * 0.8)) : 0 });
    });
    B.outline(6, 12, 377, 204);
    const tmp = B.toCanvas(); ix.drawImage(tmp, 0, 0);
    if (!intro.hidden) introRaf = requestAnimationFrame(loop);
  };
  loop();
  const go = () => { AU.init(); AU.sfx('hatch'); cancelAnimationFrame(introRaf); if (hasSave) { intro.hidden = true; startGame(); } else showPick(); };
  ($('#contBtn') || $('#startBtn')).addEventListener('click', go);
}
function showPick() {
  let sel = null;
  const starters = ['neolj', 'wang'];
  const render = () => {
    introBox.innerHTML = `<h1 style="font-size:clamp(28px,5vw,40px)">첫 사마귀를 골라요!</h1><p>둘 다 한국에 사는 멋진 사마귀예요.</p>
      <div class="pick">${starters.map(id => { const sp = SPECIES_BY_ID[id]; return `<div class="card ${sel === id ? 'sel' : ''}" data-pickid="${id}" role="button" tabindex="0">
        <img class="pic px" src="${portrait(sp, { w: 160, h: 110 })}" alt=""><b style="font-size:20px">${sp.ko}</b><small><i>${sp.sci}</i> · ${sp.cm}cm</small><p>${sp.fact}</p></div>`; }).join('')}</div>
      ${sel ? `<div style="display:flex;flex-direction:column;gap:8px;align-items:center"><p>이름을 지어 주세요</p>
        <input type="text" id="nameIn" maxlength="10" value="${sel === 'wang' ? '왕이' : '초록이'}" aria-label="사마귀 이름">
        <div class="chips">${['초록이', '왕이', '사마', '낫낫이', '기도맨', '뿅뿅이', '마리'].map(n => `<button data-nm="${n}">${n}</button>`).join('')}</div>
        <button class="btn" id="goBtn" style="font-size:20px">테라리움에 넣기!</button></div>` : ''}`;
  };
  render();
  introBox.onclick = e => {
    const c = e.target.closest('[data-pickid]');
    if (c) { sel = c.dataset.pickid; AU.sfx('pop'); render(); return; }
    const n = e.target.closest('[data-nm]');
    if (n) { $('#nameIn').value = n.dataset.nm; AU.sfx('click'); return; }
    if (e.target.id === 'goBtn') {
      const name = ($('#nameIn').value.trim() || SPECIES_BY_ID[sel].ko).slice(0, 10);
      S = freshState();
      S.owned[sel] = newRec(sel, false); S.owned[sel].name = name; S.active = sel;
      fillMissions();
      intro.hidden = true; introBox.onclick = null;
      startGame(true);
    }
  };
  introBox.onkeydown = e => { if (e.key === 'Enter') { const c = e.target.closest('[data-pickid]'); if (c) c.click(); } };
}

// ---------- 화면 크기 ----------
function fit() {
  const app = $('#app');
  const otherH = $('.top').offsetHeight + $('.status').offsetHeight + $('.tools').offsetHeight + ($('#foodTray').hidden ? 0 : 0) + 64;
  const availW = app.clientWidth - 22;
  const availH = Math.max(200, window.innerHeight - otherH);
  let k = Math.min(availW / SW, availH / SH);
  if (k >= 3) k = Math.floor(k);
  k = Math.max(0.8, k);
  cv.style.width = Math.floor(SW * k) + 'px'; cv.style.height = Math.floor(SH * k) + 'px';
}
window.addEventListener('resize', fit);

// ---------- 시작 ----------
let last = 0, started = false;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
  G.shake = Math.max(0, G.shake - dt * 12); G.flash = Math.max(0, G.flash - dt);
  if (G.hitstop > 0) G.hitstop -= dt; // 멈칫: 잡는 순간 아주 잠깐 시간이 멈춰요
  else if (modal.hidden || !['opening'].includes(modalKind)) update(dt);
  render();
  requestAnimationFrame(frame);
}
function startGame(isNew) {
  night = isNight();
  if (!S.active || !S.owned[S.active]) { const k = Object.keys(S.owned)[0]; S.active = k; }
  fillMissions();
  resetMantis();
  // 떠나 있던 시간 반영 (너무 가혹하지 않게)
  const away = Math.min(8 * 3600, (Date.now() - (S.lastSeen || Date.now())) / 1000);
  if (!isNew && away > 120) {
    const r = rec();
    r.full = Math.max(15, r.full - away * 0.05); r.hyd = Math.max(15, r.hyd - away * 0.06); r.clean = Math.max(30, r.clean - away * 0.01);
    setTimeout(() => toast(`어서 와요! <b>${esc(j(r.name, '이/가'))}</b> 기다리고 있었어요`, 'big', 3000), 500);
  }
  applyIcons(); hud(); fit(); save();
  if (isNew) {
    setTimeout(() => toast(`<b>${esc(j(rec().name, '이/가'))}</b> 태어났어요! 아직 1령 아기예요`, 'big', 3000), 300);
    setTimeout(() => toast('<b>먹이</b> 버튼을 누르고 <b>초파리</b>를 골라서 테라리움을 톡! 눌러 보세요', 'tip', 6000), 3400);
  }
  if (!started) { started = true; requestAnimationFrame(frame); }
}

window.__dbg = { G, get M() { return M; }, get S() { return S; }, setNight: v => { night = v; }, activate, handFrame: () => handFrame(), useHand: () => useHand() };
// 부팅
$('#logoImg').src = portrait(SPECIES_BY_ID.neolj, { w: 48, h: 36 });
applyIcons();
ART.onready.push(() => { applyIcons(); if (S && S.active) hud(); }); // 픽셀 아이콘이 늦게 오면 바꿔 끼우기
const saved = load();
const boot = () => {
  if (saved && saved.active) { S = saved; showIntro(true); }
  else { S = freshState(); showIntro(false); }
};
// 글꼴과 픽셀 아틀라스를 기다렸다가 시작 (너무 오래 걸리면 그냥 시작)
Promise.race([Promise.all([document.fonts && document.fonts.load ? document.fonts.load(FONT) : 0, ART.load]), new Promise(r => setTimeout(r, 2500))]).then(boot, boot);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (G.tw) twCancel(); if (S && S.active) save(); } });
}
