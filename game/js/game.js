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
    objs: [], missions: [], counters: {}, skins: 0, sound: true, music: true, tut: 0, lastSeen: Date.now(), layT: 0, totalHearts: 0, seenFacts: 0, decorX: {}, photos: [], feedMode: 'drop', twHint: 0, volMusic: 0.6, volSfx: 0.8, dayMode: 'auto', obs: {} };
}
function load() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return Object.assign(freshState(), s); } } catch (e) { /* 저장소 없음 */ }
  return null;
}
let saveT = 0;
function save() { if (noSave40) return; try { S.lastSeen = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } }
function rec() { return S.owned[S.active]; }
function spec() { return shade39(SPECIES_BY_ID[S.active],rec()); }
function newRec(id, shiny) {
  const sp = SPECIES_BY_ID[id];
  return { bond:0, stars: 0, shiny: !!shiny, showShiny: !!shiny, stage: 0, xp: 0, name: sp.ko, full: 70, hyd: 70, clean: 100, joy: 10, pers: pick(Object.keys(PERS)) };
}

// ---------- v3.7: 성격 ----------
// 사마귀마다 하나. 처음엔 몰라요 → 사냥과 행동을 3번 지켜보면 '관찰 노트'로 알게 돼요
const PERS = {
  bold: { ko: '대담함', desc: '겁이 없어요. 먹이를 보면 금방 달려들고, 손가락에도 장난을 잘 쳐요.', notice: 0.7, walk: 1.25, rest: 0.75, gaze: 120, swat: 0.7, cap: 95, eat: 1, wander: 1, lines: ['덤벼라!', '내가 최고야', '뭐든 잡을 수 있어'] },
  shy: { ko: '수줍음', desc: '단골 자리를 좋아하고, 낯선 움직임에는 천천히 다가가요.', notice: 1.3, walk: 0.9, rest: 1.2, gaze: 90, swat: 1.6, cap: 95, eat: 1.1, wander: 1.3, lines: ['...', '(빼꼼)', '조용한 게 좋아'] },
  glutton: { ko: '먹보', desc: '배가 불러도 먹이를 또 노려요. 먹는 속도도 빨라요.', notice: 0.9, walk: 1.1, rest: 1, gaze: 110, swat: 1, cap: 100, eat: 0.75, wander: 1, lines: ['배고파...', '간식 없나?', '냠냠 생각 중'] },
  curious: { ko: '호기심', desc: '손가락을 멀리서도 졸졸 따라보고, 여기저기 구경을 잘 다녀요.', notice: 1, walk: 1.05, rest: 0.85, gaze: 170, swat: 0.8, cap: 95, eat: 1, wander: 0.7, lines: ['저건 뭐지?', '궁금해!', '저기 가 볼까?'] },
  lazy: { ko: '느긋함', desc: '꾸벅꾸벅 조는 걸 좋아해요. 그래도 사냥할 땐 한 번에 끝내요.', notice: 1.2, walk: 0.8, rest: 1.5, gaze: 100, swat: 1.3, cap: 95, eat: 1.15, wander: 1.4, lines: ['졸려~', '하암...', '오늘은 쉬는 날'] },
};
function pers() { const r = S && S.active && S.owned[S.active]; if (!r) return PERS.bold; if (!PERS[r.pers]) r.pers = pick(Object.keys(PERS)); return PERS[r.pers]; }
function fullCap() { return pers().cap; }
function persObserve(n = 1) {
  const r = rec(); if (r.persKnown) return;
  r.persObs = (r.persObs || 0) + n;
  if (r.persObs >= 3) { r.persKnown = 1; const P = pers(); setTimeout(() => { if(rec()!==r) return; toast(`<b>관찰 노트</b> · ${esc(j(r.name, '은/는'))} <b>${P.ko}</b> 성격이에요! ${P.desc}`, 'big', 5200); say(pick(P.lines), 1.8); }, 2400); save(); }
}

// ---------- v3.7: 종마다 다른 고유 행동 ----------
const TRAITS = {
  flower: { ko: '꽃 흉내', desc: '꽃인 척 가만히 흔들리면 속은 벌레가 날아와요. 가끔 공짜 먹이가 생겨요!' },
  eyes: { ko: '눈알 무늬 겁주기', desc: '날개나 다리의 커다란 눈알 무늬를 펼쳐 보여요.' },
  leaf: { ko: '낙엽인 척', desc: '낙엽처럼 몸을 기울이고 꼼짝도 하지 않아요.' },
  sway: { ko: '나뭇가지 흔들기', desc: '바람에 흔들리는 가지처럼 몸을 앞뒤로 흔들흔들해요.' },
  ant: { ko: '개미 흉내', desc: '개미처럼 종종종 빠르게 왔다 갔다 해요.' },
  boxer: { ko: '권투 연습', desc: '앞다리를 휙휙 내밀며 펀치 연습을 해요.' },
  flat: { ko: '납작 숨기', desc: '나무껍질에 납작 엎드려 그림자를 없애요.' },
  shine: { ko: '금속 빛 뽐내기', desc: '빛을 받으면 몸이 무지갯빛으로 반짝여요.' },
  dash: { ko: '모래 달리기', desc: '땅 위를 쏜살같이 달렸다가 딱 멈춰요.' },
  coxa: { ko: '앞다리 무늬 보여 주기', desc: '앞다리를 번쩍 들어 안쪽 무늬를 보여 줘요.' },
  survey: { ko:'높이 망보기', desc:'몸을 길게 세우고 왼쪽과 오른쪽을 번갈아 살펴요.' },
  peek: { ko: '빤히 쳐다보기', desc: '고개를 돌려 나를 똑바로 쳐다봐요.' },
};
function traitOf(sp) {
  const f = sp.f || [];
  if (f.includes('metallic')) return 'shine';
  if (sp.id==='idolomantis' || f.includes('eyespot')) return 'eyes';
  if (sp.id==='phyllocrania') return 'sway';
  if (sp.id==='wang') return 'survey';
  if ((f.includes('hwEyes') || f.includes('eyespot')) && sp.shape !== 'flower') return 'eyes';
  if (sp.shape === 'flower') return 'flower';
  if (sp.shape === 'boxer') return 'boxer';
  if (sp.shape === 'ant') return 'ant';
  if (sp.shape === 'leaf' || sp.shape === 'ghost') return 'leaf';
  if (['stick', 'violin', 'cone'].includes(sp.shape)) return 'sway';
  if (sp.shape === 'bark') return 'flat';
  if (sp.shape === 'ground') return 'dash';
  if (f.includes('coxaSpot')) return 'coxa';
  return 'peek';
}

// ---------- v3.7: 첫날 목표 (처음 5분) ----------
const GOALS = [
  { id: 'catch', text: '초파리를 넣고 첫 사냥 지켜보기', reward: 5 },
  { id: 'heart', text: '하트 모으기 · 톡 누르면 바로 받아요', reward: 5 },
  { id: 'water', text: '분무기로 사마귀 발밑 가지에 물 주기', reward: 10 },
  { id: 'pet', text: '도구를 내려놓고 사마귀를 톡 쓰다듬기', reward: 5 },
  { id: 'molt', text: '먹이를 더 주고 첫 탈피 지켜보기', reward: 0, ticket: 1 },
  { id: 'egg', text: '알집 버튼에서 무료 알집 열어 새 친구 만나기', reward: 20 },
  { id: 'decor', text: '꾸미기에서 장식을 놓고 사마귀가 노는 모습 보기', reward: 30 },
];
function goal(id) {
  if (!S || S.goals == null || S.goals >= GOALS.length) return;
  const idx=GOALS.findIndex(g=>g.id===id); if(idx<S.goals) return;
  const done=S.dayOneDone ||= {};
  if(idx>S.goals){if(!done[id] && id!=='egg'){done[id]=true;save();}return;}
  const g=GOALS[S.goals++]; delete done[id];
  if (g.reward) addCoins(g.reward, M ? M.head.x : SW / 2, M ? M.head.y - 12 : 60);
  if (g.ticket) { S.tickets += g.ticket; bumpPill('#ticketPill'); }
  const last = S.goals >= GOALS.length;
  setTimeout(() => { AU.sfx('buy'); toast(last ? '<b>첫날 목표 완료!</b> 이제 마음껏 키우고 모아 보세요' : `<b>목표 달성!</b> ${g.reward ? `동전 +${g.reward}` : '무료 알집 +1'}`, 'big', 2600); }, 500);
  hud(); goalUI(); save();
  if(!last && done[GOALS[S.goals].id]) goal(GOALS[S.goals].id);
}
function goalUI() {
  const el = $('#goal'); if (!el) return;
  const on = !!(S && S.active && S.goals != null && S.goals < GOALS.length);
  const was = !el.hidden;
  el.hidden = !on;
  if(on) el.setAttribute('aria-label','첫날 목표 '+(S.goals+1)+' · '+GOALS[S.goals].text);
  if (on) el.innerHTML = `<small>첫날 목표 ${S.goals + 1}/${GOALS.length}</small><b>${GOALS[S.goals].text}</b>`;
  if (was !== on) fit();
}
$('#goal').onclick=()=>{
  if(!S || !modal.hidden || RP.playing || !M) return;
  const id=GOALS[S.goals]?.id;
  if(id==='egg'){openModal('gacha');return;}
  if(id==='decor'){if(decorCount())toast('장식을 놓았으니 조금만 기다려 보세요. 곧 구경하러 가요!');else{shopTab='decor';openModal('shop');}return;}
  if(id==='heart'){toast('분홍색 하트를 누르면 동전이 돼요. 놓쳐도 잠시 뒤 자동으로 모여요.');return;}
  if(id==='molt' && (['molt','premolt'].includes(M.state) || rec().xp>=STAGES[rec().stage].need && rec().full>=35)){toast('조용히 지켜보면 보너스 하트를 받아요!');return;}
  if(id==='pet'){if(G.mode)setMode(G.mode);toast('사마귀의 머리나 등을 톡 눌러 보세요.');return;}
  const mode=id==='water'?'spray':'food';if(G.mode!==mode)setMode(mode);
};

// ---------- 소리 ----------
const AU = {
  // 소리 길: 효과(sfxBus)·음악(musBus) → master(전체 음소거) → 스피커. 모든 음량 변화는 부드럽게(setTargetAtTime)
  ctx: null, master: null, sfxBus: null, musBus: null, buf: {}, src: {},
  FILES: ['strike', 'munch', 'miss', 'notice', 'perfect', 'wake'],
  OGG: ['strike', 'munch', 'miss'], // OGG 판이 있는 소리만 먼저 OGG로 찾아요 (나머지는 바로 WAV, 콘솔 404 없음) // 교체 접점: assets/sfx/<이름>.ogg (+ .wav 예비). 못 읽으면 합성 소리
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && document.visibilityState === 'visible') this.ctx.resume().catch(() => {}); return; }
    try {
      const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = c.createGain(); this.master.gain.value = S && S.sound ? 0.5 : 0; this.master.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.vol('sfx'); this.sfxBus.connect(this.master);
      this.musBus = c.createGain(); this.musBus.gain.value = 0; this.musBus.connect(this.master);
      this.load();
      MUS.start();
    } catch (e) { this.ctx = null; }
  },
  vol(k) { const v = S && (k === 'sfx' ? S.volSfx : S.volMusic); return typeof v === 'number' ? clamp(v, 0, 1) : (k === 'sfx' ? 0.8 : 0.6); },
  apply() { // 설정이 바뀌면 호출: 튀지 않게 0.03~0.25초에 걸쳐 바뀜
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(S.sound ? 0.5 : 0, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(this.vol('sfx'), t, 0.03);
    MUS.tick();
  },
  load() {
    const c = this.ctx, au = document.createElement('audio'), ogg = !!(au.canPlayType && au.canPlayType('audio/ogg; codecs="vorbis"'));
    const dec = ab => new Promise((res, rej) => { try { const pr = c.decodeAudioData(ab, res, rej); if (pr && pr.then) pr.then(res, rej); } catch (e) { rej(e); } });
    const get = (n, ext) => fetch(`assets/sfx/${n}.${ext}`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(dec);
    for (const n of this.FILES) {
      this.src[n] = 'synth';
      (ogg && this.OGG.includes(n) ? get(n, 'ogg').then(b => [b, 'ogg']).catch(() => get(n, 'wav').then(b => [b, 'wav'])) : get(n, 'wav').then(b => [b, 'wav']))
        .then(([b, k]) => { this.buf[n] = b; this.src[n] = k; }).catch(() => { this.src[n] = 'synth'; });
    }
  },
  play(name, v = 1) { // 받은 소리 재생. 아직 없으면 false → 합성으로 대체
    const b = this.buf[name]; if (!this.ctx || !S || !S.sound || !b) return false;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); // 4ms 페이드인: 시작 '틱' 방지
    s.buffer = b; s.connect(g); g.connect(this.sfxBus); s.start(t);
    return true;
  },
  tone(f, d = 0.1, type = 'square', v = 0.08, delay = 0, slide = 0) {
    if (!this.ctx || !S || !S.sound) return;
    const t0 = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t0 + d);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    o.connect(g); g.connect(this.sfxBus); o.start(t0); o.stop(t0 + d + 0.02);
  },
  noise(d = 0.1, v = 0.08, hp = 1000, delay = 0) {
    if (!this.ctx || !S || !S.sound) return;
    const t0 = this.ctx.currentTime + delay, n = Math.floor(this.ctx.sampleRate * d);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n) * Math.min(1, i / 60);
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v;
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(this.sfxBus); src.start(t0);
  },
  sfx(name) {
    switch (name) {
      case 'coin': this.tone(988, 0.06, 'square', 0.05); this.tone(1319, 0.14, 'square', 0.05, 0.06); break;
      case 'pop': this.tone(660, 0.08, 'triangle', 0.1, 0, 300); break;
      case 'click': this.tone(520, 0.04, 'square', 0.04); break;
      case 'strike': if (!this.play('strike', 0.5)) { this.noise(0.08, 0.12, 2500); this.tone(220, 0.08, 'sawtooth', 0.05, 0, -120); } break; // 휙! (받은 OGG → 없으면 합성)
      case 'miss': if (!this.play('miss', 0.55)) this.tone(330, 0.18, 'triangle', 0.08, 0, -160); break;
      case 'munch': if (!this.play('munch', 0.9)) for (let i = 0; i < 3; i++) this.noise(0.04, 0.06, 1800, i * 0.13); break; // 냠·냠·냠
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
      case 'ready': this.tone(988, 0.08, 'sine', 0.14); this.tone(1319, 0.18, 'sine', 0.12, 0.09); this.tone(2637, 0.05, 'sine', 0.02, 0.09); break; // 띵-딩 (맑은 두 음, 올라감)
      case 'notice': if (!this.play('notice', 0.6)) this.tone(1175, 0.045, 'triangle', 0.07); break; // 알아챘다 '틱' (받은 WAV → 없으면 합성)
      case 'tick': this.tone(1568 + Math.random() * 200, 0.03, 'square', 0.022); break;
      case 'perfect': if (!this.play('perfect', 0.7)) [1319, 1568, 1976].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.06, i * 0.055)); break; // 완벽한 매복 (받은 WAV → 없으면 합성)
      case 'wake': if (!this.play('wake', 0.6)) this.tone(420, 0.24, 'sine', 0.07, 0, 480); break; // 하암~ 깨어남
      case 'swat': if (!this.play('strike', 0.32)) this.noise(0.06, 0.08, 2600); break; // 손가락에 장난 낚아채기 (작게)
      case 'glass': this.tone(1760, 0.035, 'sine', 0.035); this.tone(2640, 0.02, 'sine', 0.015, 0.01); break; // 유리 톡
      case 'thud': this.tone(110, 0.12, 'sine', 0.16, 0, -50); this.noise(0.05, 0.07, 700); break;
      case 'gold': [1568, 2093, 2637, 3136, 2637, 3520].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.035, i * 0.07)); break; // 황금 나방 반짝
      case 'chirp': for (let i = 0; i < 3; i++) this.tone(4300, 0.03, 'sine', 0.012, i * 0.06); break; // 귀뚤 (밤, 아주 작게)
      case 'replay': this.tone(660, 0.08, 'triangle', 0.05); this.tone(990, 0.12, 'triangle', 0.05, 0.08); break;
    }
  },
  vis() { // 탭 숨김: 음악을 부드럽게 줄이고 잠깐 뒤 멈춤. 다시 보이면 이어서
    if (!this.ctx) return;
    if (document.visibilityState === 'hidden') { MUS.tick(); clearTimeout(this.susT); this.susT = setTimeout(() => { if (document.visibilityState === 'hidden') this.ctx.suspend().catch(() => {}); }, 400); }
    else { clearTimeout(this.susT); this.ctx.resume().catch(() => {}); MUS.tick(); }
  },
};

// ---------- 배경 음악 (직접 편곡, 공통 모티프) ----------
// 모티프(C 펜타토닉): 미-솔-라-솔-미-레-도. 낮은 나무 건반 8분음 + 가벼운 화음, 밤은 같은 모티프를 반으로 느리게·한 옥타브 아래 종소리 + 넓은 여백 + 풀벌레.
// 8마디(64스텝) 루프. Web Audio 시계로 0.35초 앞까지 미리 예약 → 반복 이음새·전환에서 끊김/튐 없음. 한 번에 하나의 스케줄러만.
const MUS = {
  // 멜로디: 반음 단위(C5=0), null=쉼표. 마디당 8스텝
  MEL: [4, null, 7, 9, 7, null, 4, 2, 0, null, null, 2, 4, null, null, null,
        4, null, 7, 9, 12, null, 9, 7, 9, null, null, 7, 4, null, null, null,
        4, null, 7, 9, 7, null, 4, 2, 0, null, 2, 4, 2, null, null, null,
        -3, null, 0, 2, 4, null, 7, null, 0, null, null, null, null, null, null, null],
  CH_DAY: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [0, 4, 7], [9, 12, 16], [2, 5, 9], [7, 11, 14]],   // C Am F G C Am Dm G
  CH_NIGHT: [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12], [2, 5, 9], [4, 7, 11]], // Am F C G Am F Dm Em
  GAIN: 1.4, // 음악 전체 크기 (효과음보다 약 9dB 작게)
  STEP: { day: 0.3, night: 0.5 }, // 8분음 길이(초): 낮 100bpm, 밤 60bpm
  mode: null, step: 0, next: 0, timer: null, gains: {}, forced: null, live: 0, notes: 0, ticks: 0,
  hz(semi, base = 523.25) { return base * Math.pow(2, semi / 12); },
  // 받은 음악(CC0). 곡이 끝나면 환경음만 흐르는 쉼(10~22초)을 두고 다음 곡으로 → 오래 켜 둬도 덜 질려요. 못 읽으면 아래 합성 음악으로 대체
  X: {
    tracks: { day: ['komiku_tournesol'], night: ['cynic_vaporware', 'cynic_newtown'] },
    amb: { day: { f: 'amb_forest', a: 0.25, b: 43.485986 }, night: { f: 'amb_crickets', a: 0.25, b: 10.902063 } }, // 이음매 없는 루프 구간(초)
    TGAIN: 0.21, AGAIN: 0.4, // 곡·환경음 크기: 곡은 예전 합성 음악보다 약 2dB 크게, 환경음은 곡보다 약 9dB 작게 (RMS 측정으로 맞춤)
    buf: {}, fail: {}, cur: null, idx: { day: 0, night: 0 }, nextAt: 0, loading: false,
  },
  xLoad() {
    const X = this.X, c = AU.ctx; if (X.loading || !c) return; X.loading = true;
    const dec = ab => new Promise((res, rej) => { try { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); } });
    const get = n => fetch(`assets/music/${n}.mp3`).then(r => { if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) throw new Error('no ' + n); return r.arrayBuffer(); }).then(dec);
    const m = this.want(), o = m === 'day' ? 'night' : 'day';
    const order = [X.amb[m].f, X.tracks[m][0], X.amb[o].f, X.tracks[o][0], ...X.tracks[m].slice(1), ...X.tracks[o].slice(1)];
    (async () => { for (const n of order) { try { X.buf[n] = await get(n); } catch (e) { X.fail[n] = 1; } this.tick(); } })(); // 하나씩 차례로 (작은 기기 배려)
  },
  xReady(m) { return this.X.tracks[m].some(n => this.X.buf[n]); },
  xStop(t, fade) {
    const cur = this.X.cur; if (!cur) return; this.X.cur = null;
    try { cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + fade); cur.s.stop(t + fade + 0.05); } catch (e) { /* 이미 멈춤 */ }
  },
  xTrack(c, t, m) {
    const X = this.X;
    if (X.cur && X.cur.mode !== m) { this.xStop(t, 2.5); X.nextAt = t + 3.5; } // 낮↔밤: 천천히 물러났다가 새 곡
    if (X.cur && t >= X.cur.end - 0.05) { X.cur = null; X.nextAt = t + rand(10, 22); } // 곡 끝 → 환경음만 흐르는 쉼
    if (X.cur || t < X.nextAt) return;
    const list = X.tracks[m];
    for (let k = 0; k < list.length; k++) {
      const n = list[X.idx[m] % list.length]; X.idx[m]++;
      const b = X.buf[n]; if (!b) continue;
      const s = c.createBufferSource(), g = c.createGain(), t0 = t + 0.05;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(X.TGAIN, t0 + 1.2);
      s.buffer = b; s.connect(g); g.connect(this.trackBus); s.start(t0);
      X.cur = { s, g, mode: m, name: n, end: t0 + b.duration };
      return;
    }
  },
  xAmb(c, t, m) {
    const X = this.X, A = X.amb[m], b = X.buf[A.f];
    if (!b || (X.amb.cur && X.amb.cur.mode === m)) return;
    const old = X.amb.cur;
    if (old) { try { old.g.gain.setTargetAtTime(0, t, 1.0); old.s.stop(t + 6); } catch (e) { /* 무시 */ } }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.loop = true; s.loopStart = A.a; s.loopEnd = Math.min(A.b, b.duration - 0.01);
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(X.AGAIN, t, 1.0);
    s.connect(g); g.connect(AU.musBus); s.start(t, A.a); // 환경음은 사냥 때도 줄이지 않아요 (세계는 계속 살아 있게)
    X.amb.cur = { s, g, mode: m };
  },
  start() { // 여러 번 불러도 스케줄러는 하나
    if (this.timer || !AU.ctx) return;
    const c = AU.ctx;
    this.trackBus = c.createGain(); this.trackBus.connect(AU.musBus); // 곡(받은 음악·합성 음악)만 지나는 길: 사냥 때 여기만 줄여요
    for (const m of ['day', 'night']) { const g = this.gains[m] = c.createGain(); g.gain.value = 0; g.connect(this.trackBus); }
    this.xLoad();
    this.timer = setInterval(() => this.tick(), 90);
    this.tick();
  },
  wanted() { return !!(AU.ctx && S && S.sound && S.music && document.visibilityState === 'visible'); },
  want() { return this.forced || (night ? 'night' : 'day'); },
  tick() {
    const c = AU.ctx; if (!c || !this.timer) return;
    this.ticks++;
    const t = c.currentTime, on = this.wanted();
    // 사냥에 집중하는 순간엔 음악이 한발 물러나요 (준비·낚아채기 40%, 먹기 70%)
    const duck = M && ['notice', 'aim', 'strike', 'swat'].includes(M.state) ? 0.4 : M && M.state === 'eat' ? 0.7 : 1;
    this.duck = duck;
    AU.musBus.gain.setTargetAtTime(on ? AU.vol('music') * MUS.GAIN : 0, t, on ? 0.6 : 0.12);
    this.trackBus.gain.setTargetAtTime(duck, t, duck < 1 ? 0.15 : 0.6);
    if (!on) { this.next = 0; return; }
    const m = this.want();
    this.xAmb(c, t, m);
    if (this.xReady(m)) { // 받은 음악이 있으면 합성 음악은 물러나요
      if (this.mode) { this.gains[this.mode].gain.setTargetAtTime(0, t, 0.5); this.mode = null; }
      this.xTrack(c, t, m); return;
    }
    if (this.X.cur) this.xStop(t, 1.5);
    if (m !== this.mode) { // 낮↔밤: 2초 크로스페이드, 새 곡은 첫 마디부터
      if (this.mode) this.gains[this.mode].gain.setTargetAtTime(0, t, 0.7);
      this.gains[m].gain.cancelScheduledValues(t); this.gains[m].gain.setValueAtTime(this.gains[m].gain.value, t);
      this.gains[m].gain.setTargetAtTime(1, t, 0.7);
      this.mode = m; this.step = 0; this.next = t + 0.08;
    }
    if (this.next < t) this.next = t + 0.05; // 탭이 잠깐 멈췄다 와도 밀린 음을 몰아 치지 않음
    while (this.next < t + 0.35) { this.sched(c, this.gains[m], m, this.step, this.next); this.next += this.STEP[m]; this.step = (this.step + 1) % 64; }
  },
  // 한 스텝 예약 (오프라인 렌더에서도 그대로 씀)
  sched(c, d, m, i, t) {
    const bar = i >> 3, k = i & 7, mel = this.MEL[i];
    if (m === 'day') {
      if (mel !== null) this.wood(c, d, this.hz(mel), t, 0.05);
      const ch = this.CH_DAY[bar];
      if (k === 0 || k === 4) this.bass(c, d, this.hz(ch[0] - 24), t, 0.06);
      if (k === 2 || k === 6) ch.forEach((n, j) => this.pluck(c, d, this.hz(n - 12), t + j * 0.012, 0.012));
    } else {
      if (mel !== null && (k % 2 === 0 || k === 3)) this.bell(c, d, this.hz(mel - 12), t, 0.045);
      const ch = this.CH_NIGHT[bar];
      if (k === 0) ch.forEach((n, j) => this.pad(c, d, this.hz(n - 24), t, this.STEP.night * 8, 0.0075 - j * 0.0012));
      if (k === 5 && (bar % 2 === 1)) this.cricket(c, d, t);
    }
  },
  osc(c, d, type, f, t, a, peak, dec, stop) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0003, t + dec);
    o.connect(g); g.connect(d); o.start(t); o.stop(t + stop);
    this.live++; this.notes++; o.onended = () => { this.live--; o.disconnect(); g.disconnect(); };
  },
  wood(c, d, f, t, v) { this.osc(c, d, 'sine', f, t, 0.004, v, 0.42, 0.45); this.osc(c, d, 'sine', f * 3.97, t, 0.002, v * 0.3, 0.06, 0.08); }, // 따뜻한 나무 건반
  bass(c, d, f, t, v) { this.osc(c, d, 'triangle', f, t, 0.01, v, 0.5, 0.55); },
  pluck(c, d, f, t, v) { this.osc(c, d, 'triangle', f, t, 0.005, v, 0.28, 0.3); },
  bell(c, d, f, t, v) { this.osc(c, d, 'sine', f, t, 0.02, v, 1.9, 2.0); this.osc(c, d, 'sine', f * 2.76, t, 0.01, v * 0.12, 0.7, 0.75); },
  pad(c, d, f, t, len, v) { // 느리게 부풀었다 사라지는 화음 (끝은 다음 마디와 겹쳐 이어짐)
    for (const det of [1, 1.004]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * det;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.35); g.gain.setValueAtTime(v, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len + 0.6);
      o.connect(g); g.connect(d); o.start(t); o.stop(t + len + 0.7);
      this.live++; this.notes++; o.onended = () => { this.live--; o.disconnect(); g.disconnect(); };
    }
  },
  cricket(c, d, t) { for (let j = 0; j < 3; j++) this.osc(c, d, 'sine', 4300, t + j * 0.07, 0.006, 0.006, 0.04, 0.05); },
  // 들어 보기·테스트용: 루프를 오프라인으로 그려서 Float32 배열로
  async render(m, bars = 8, rate = 22050) {
    const len = bars * 8 * this.STEP[m] + 2.5, oc = new OfflineAudioContext(1, Math.ceil(len * rate), rate), g = oc.createGain();
    g.gain.value = this.GAIN * 0.6 * 0.5; g.connect(oc.destination);
    for (let i = 0; i < bars * 8; i++) this.sched(oc, g, m, i % 64, 0.05 + i * this.STEP[m]);
    return (await oc.startRendering()).getChannelData(0);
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
function sceneNight() { return S && S.dayMode === 'day' ? false : S && S.dayMode === 'night' ? true : isNight(); } // 설정: 시간대 따라/낮/밤

// ---------- 런타임 ----------
const G = { t: 0, vis: [], prey: [], fx: [], hearts: [], drops: [], glassDrops: [], mode: null, foodSel: null, spraying: false, sprayPos: null, sprayT: 0, heartT: 0, factT: 60, shake: 0, hitstop: 0, flash: 0, amb: null, ptr: null, ptrT: -9 };
let M = null; // 사마귀 런타임
function resetMantis() {
  M = { surf: 1, t: 110, flip: 1, state: 'idle', st: 0, walk: 0, walking: false, strike: 0, hold: 0, groom: 0, drink: 0, display: 0, headTurn: 0, headAng: 0, alertPose: 0, restPose: 0, quietTurn: 0,
    held: null, eatDur: 0, wanderT: 2.8, goal: null, taps: [], restT: 0, say: null, head: { x: 0, y: 0 }, claw: { x: 0, y: 0 }, body: { x: 0, y: 0 }, plan: null, planT: 0, misses: 0, petCd: 0, fullSaid: 0,
    sleepy: false, sleepT: 0, ambush: false, perfect: false, fromRest: false, wiggle: 0, swatCd: 4, behindT: 0,
    hang: 0, emerge: 0, sway: 0, tilt: 0, trait: null, traitT: rand(28, 45), persT: rand(40, 70), moltTouched: false, gift: 0 };
}
// 손가락·커서: 최근에 움직였고 사마귀 가까이 있을 때만 시선이 따라가요 (사마귀는 움직이는 것에 반응해요)
function gazePtr() {
  if (!G.ptr || G.t - G.ptrT > 2.2 || !modal.hidden || (G.mode && G.mode !== 'food')) return null;
  return Math.hypot(G.ptr.x - M.head.x, G.ptr.y - M.head.y) < pers().gaze ? G.ptr : null;
}
function wakeUp(quiet) {
  if (!M.sleepy) return;
  M.sleepy = false; M.st = 0;
  if (M.gift) { spawnHearts(M.gift, Math.round(M.gift * 3 * coinMult()), M.head.x, M.head.y - 4); M.gift = 0; }
  $('#diary').hidden=true;
  if (quiet) return;
  M.wokeT = G.t;feel('반가움',5);
  AU.sfx('wake'); say('하암~', 1.4);
  fxText(M.head.x + M.flip * 3, M.head.y - mSize() * 0.2 - 6, '!', '#fff2c0');
  setState('groom'); // 깨어나서 얼굴부터 닦아요
}
// ---------- v3.10: 혼자서도 볼 만한 테라리움 ----------
// 아무것도 안 해도: 사마귀가 스스로 여러 행동을 하고, 손님 벌레가 들렀다 가요. 처음 본 행동은 관찰 노트에 적혀요(보상은 작게, 압박 없음).
const OBS = [
  ['stretch', '쭈욱~ 기지개', '앞다리를 천천히 뻗었다 접어요. 낫 관절이 굳지 않게 풀어 주는 거예요.'],
  ['bask', '햇볕 쬐기', '사마귀는 스스로 몸을 데우지 못해요. 따뜻한 햇빛 자리에서 몸을 데워요.'],
  ['moon', '달 구경', '밤에는 눈이 까맣게 변해서 어두운 곳에서도 더 잘 봐요.'],
  ['skin', '벗은 허물 구경', '허물에는 다리 털 하나하나까지 그대로 남아 있어요.'],
  ['startle', '깜짝 놀람', '갑자기 떨어지는 것에 몸을 세우고 놀라요. 어른은 날개를 펼쳐 몸을 크게 보여요.'],
  ['track', '눈으로 쫓기', '움직이는 것이 보이면 고개만 돌려 계속 따라봐요. 사냥 준비의 첫 단계예요.'],
  ['ladybug', '무당벌레는 퉤!', '무당벌레는 몸에서 쓴 물이 나와서, 사마귀도 톡 건드려 보고는 안 먹어요.'],
  ['airswat', '날아가는 나비 휙!', '날아다니는 벌레는 잡기 어려워요. 놓치는 일도 많아요.'],
  ['ant', '청소부 개미', '개미는 부스러기를 찾아 물어 가요. 사마귀 똥을 치워 주기도 해요!'],
  ['firefly', '반딧불이 손님', '반딧불이는 배 끝에서 빛을 내요. 사마귀는 반짝이는 빛을 신기한 듯 따라봐요.'],
  ['dew', '아침 이슬 마시기', '야생 사마귀는 잎에 맺힌 이슬을 마셔요. 분무기 물도 같은 거예요.'],
];
const OBS_HINT = { stretch: '가만히 지켜보면…', bask: '낮에 햇빛이 드는 가지에서', moon: '밤에', skin: '탈피한 뒤에', startle: '잎이 떨어질 때', track: '손님 벌레가 오면', ladybug: '무당벌레가 가지로 오면', airswat: '나비나 나방이 앞을 지나가면', ant: '똥을 그대로 두면 누가 와요', firefly: '밤에 반짝이는 손님', dew: '가끔 저절로 맺히는 물방울' };
const OBS_BY = Object.fromEntries(OBS.map(([id, name, fact]) => [id, { id, name, fact }]));
function discover(id) {
  if (!S.obs) S.obs = {};
  const o = OBS_BY[id]; if (!o) return;
  S.obs[id] = (S.obs[id] || 0) + 1;
  if (S.obs[id] > 1) return;
  const n = Object.keys(S.obs).filter(k => OBS_BY[k]).length;
  setTimeout(() => toast(`<b>관찰 노트 ${n}/${OBS.length}</b> · 「${o.name}」<br>${o.fact}`, 'big', 5200), 600);
  addCoins(5, M.head.x, M.head.y - 12);
  save();
}
// 지금 하는 일 (화면 아래 작은 글씨)
function activityText() {
  const vis = M.trackV && G.vis.includes(M.trackV) ? VIS_NAME[M.trackV.k] : null;
  switch (M.state) {
    case 'idle': return M.sleepy ? '꾸벅꾸벅 조는 중' : vis ? `${j(vis, "을/를")} 눈으로 쫓는 중` : M.restPose > 0.6 ? '다리를 접고 쉬는 중' : '두리번두리번 살피는 중';
    case 'walk': return '어슬렁어슬렁 산책 중';
    case 'groom': return '앞다리를 핥아 손질하는 중';
    case 'trait': return M.trait && TRAITS[M.trait] ? TRAITS[M.trait].ko + ' 중' : '';
    case 'premolt': return '탈피 준비 중... 건드리지 말아요';
    case 'stretch': return '쭈욱~ 기지개';
    case 'look': return '유리 밖을 쳐다보는 중';
    case 'bask': return M.walking ? '햇볕 자리로 가는 중' : '햇볕 쬐는 중';
    case 'moon': return '달을 올려다보는 중';
    case 'decor40': return M.d40 ? (M.arrived ? KIND40[M.d40.kind][0] : DECOR.find(d => d.id === M.d40.id).ko + ' 쪽으로 가는 중') : '';
    case 'inspect': return M.walking ? '벗은 허물 쪽으로 가는 중' : '벗은 허물을 구경하는 중';
    case 'startle': return '깜짝 놀랐어요!';
    case 'poke': return '무당벌레를 톡 건드려 보는 중';
    case 'airswat': return '날아가는 벌레를 휙!';
    case 'notice': case 'hunt': case 'aim': case 'watch': return '먹이를 노리는 중';
    case 'strike': return '휙!';
    case 'eat': return '냠냠 먹는 중';
    case 'toDrop': return M.dropT && M.dropT.dew ? '이슬 쪽으로 가는 중' : '물방울 쪽으로 가는 중';
    case 'drink': return '꿀꺽꿀꺽 물 마시는 중';
    case 'display': return '위협 자세!';
    case 'molt': return '허물 벗는 중...';
    case 'lay': return '알집 낳는 중';
    case 'swat': return '손가락을 휙! (먹이인 줄)';
  }
  return '';
}
let capT = 0, capTxt = '';
function obsCaption(dt) {
  capT -= dt; if (capT > 0) return; capT = 0.3;
  const el = $('#obsCap'); if (!el) return;
  const t = !modal.hidden || G.mode === 'arrange' ? '' : activityText(); // 도구 안내가 떠 있으면 CSS로 숨겨요
  if (t !== capTxt) { capTxt = t; el.textContent = t; }
}
// 손님 벌레: 먹이가 아니에요(잡아먹지 않아요). 들렀다가 떠나요
const VIS_NAME = { ladybug: '무당벌레', ant: '개미', butterfly: '나비', moth: '나방', firefly: '반딧불이' };
function spawnVisitor(kind) {
  const nightNow = night;
  const k = kind || (nightNow ? pick(['moth', 'firefly', 'firefly', 'ant']) : pick(['ladybug', 'ladybug', 'ant', 'butterfly', 'butterfly']));
  const v = { k, t0: G.t, life: 0, ph: rand(0, 6.28) };
  if (k === 'ladybug') {
    const s = M.surf === 1 || Math.random() < 0.7 ? 1 : 0, L = SURF[s].len, fromTop = M.t < L / 2;
    Object.assign(v, { s, t: fromTop ? L - 3 : 4, dir: fromTop ? -1 : 1, sp: rand(5, 7), pause: 0 });
  } else if (k === 'ant') {
    const fromL = Math.random() < 0.5, L = SURF[0].len;
    Object.assign(v, { s: 0, t: fromL ? 2 : L - 2, dir: fromL ? 1 : -1, sp: rand(10, 13), pause: 0, carry: null, n: 0 });
    // 두세 마리가 줄지어 와요
    const extra = Math.random() < 0.6 ? 1 + (Math.random() < 0.4) : 0;
    for (let i = 1; i <= extra; i++) G.vis.push({ ...v, t: v.t - v.dir * 9 * i, sp: v.sp, ph: rand(0, 6.28), follower: true });
  } else { // 날아다니는 손님
    Object.assign(v, { x: Math.random() < 0.5 ? 10 : SW - 10, y: rand(30, 90), wx: 0, wy: 0, wT: 0, land: 0, max: rand(28, 40) });
  }
  G.vis.push(v);
  return v;
}
function visPos(v) { if (v.s === undefined) return { x: v.x, y: v.y }; const p = surfPos(v.s, v.t); return { x: p.x, y: p.y - 1 }; }
function updateVisitors(dt) {
  if (!G.vis) G.vis = [];
  G.visT = (G.visT ?? 9) - dt;
  if (G.visT <= 0 && M.state !== 'molt') { G.visT = rand(18, 36); if (G.vis.filter(v => !v.follower).length < 2) spawnVisitor(); }
  for (const v of G.vis) {
    v.life += dt;
    if (v.fly) { // 날아서 떠나기
      v.x += v.vx * dt; v.y += v.vy * dt; v.vy -= 6 * dt;
      if (v.x < -10 || v.x > SW + 10 || v.y < 4) v.dead = true; continue;
    }
    if (v.k === 'ladybug') {
      if (v.pause > 0) { v.pause -= dt; continue; }
      if (Math.random() < dt * 0.15) v.pause = rand(1, 3);
      v.t += v.dir * v.sp * dt;
      const p = visPos(v);
      if (v.t < 0 || v.t > SURF[v.s].len || v.life > 70) { // 끝까지 가면 날개를 펴고 날아가요
        Object.assign(v, { fly: 1, x: p.x, y: p.y, vx: v.dir * rand(14, 22), vy: -rand(14, 22) }); delete v.s;
      } else if (M.state !== 'idle' && M.state !== 'poke' && Math.hypot(p.x - M.body.x, p.y - M.body.y) < 9) {
        Object.assign(v, { fly: 1, x: p.x, y: p.y, vx: v.dir * 18, vy: -20 }); delete v.s; // 사마귀가 다가오면 피해요
      }
    } else if (v.k === 'ant') {
      if (v.pause > 0) { v.pause -= dt; continue; }
      v.t += v.dir * v.sp * dt;
      const p = visPos(v);
      if (!v.carry && !v.follower) { // 똥(부스러기)을 찾으면 물고 가요
        const f = S.objs.find(o => o.k === 'frass' && Math.abs(o.x - p.x) < 2);
        if (f) { S.objs.splice(S.objs.indexOf(f), 1); v.carry = '#4a3424'; v.pause = 1.2; rec().clean = clamp(rec().clean + 4, 0, 100); hudDots(); if (Math.hypot(p.x - M.head.x, p.y - M.head.y) < 160) discover('ant'); }
      }
      if (v.t < -4 || v.t > SURF[0].len + 4) v.dead = true;
    } else { // 나비·나방·반딧불이
      if (v.land > 0) { v.land -= dt; if (v.land <= 0) v.wT = 0; continue; }
      v.wT -= dt;
      const leaving = v.life > v.max;
      if (v.wT <= 0) {
        v.wT = rand(2.5, 5);
        if (leaving) { v.wx = v.x < SW / 2 ? -20 : SW + 20; v.wy = rand(20, 60); }
        else if (Math.random() < (v.k === 'firefly' ? 0.6 : 0.4)) { v.wx = M.head.x + M.flip * rand(8, 26); v.wy = M.head.y + rand(-18, 6); } // 사마귀 앞을 지나가요
        else if (v.k !== 'firefly' && Math.random() < 0.3) { const t = rand(30, SURF[1].len - 20), q = surfPos(1, t); v.wx = q.x; v.wy = q.y - 3; v.toLand = true; }
        else { v.wx = rand(30, SW - 30); v.wy = rand(28, 170); v.toLand = false; }
      }
      const dx = v.wx - v.x, dy = v.wy - v.y, d = Math.hypot(dx, dy) || 1, sp = v.k === 'firefly' ? 9 : 22;
      v.x += (dx / d * sp + Math.sin(G.t * 3 + v.ph) * 8) * dt; v.y += (dy / d * sp + Math.sin(G.t * 7 + v.ph) * 10) * dt;
      if (v.toLand && d < 3) { v.land = rand(3, 6); v.toLand = false; v.y = v.wy; }
      if (leaving && (v.x < -8 || v.x > SW + 8)) v.dead = true;
      v.x = clamp(v.x, -12, SW + 12); v.y = clamp(v.y, 18, 186);
    }
  }
  G.vis = G.vis.filter(v => !v.dead);
}
function nearVisitor() {
  let best = null, bd = 110;
  for (const v of G.vis) { if (v.fly) continue; const p = visPos(v), d = Math.hypot(p.x - M.head.x, p.y - M.head.y); if (d < bd) { bd = d; best = v; } }
  return best;
}
function visFlee(v, dir) { const p = visPos(v); Object.assign(v, { fly: 1, x: p.x, y: p.y, vx: dir * rand(26, 40), vy: -rand(26, 40) }); delete v.s; v.land = 0; }
function drawVisitors() {
  for (const v of G.vis) {
    if (v.k === 'firefly') continue; // 빛은 밤 처리 뒤에 그려요 (drawVisitorGlow)
    const p = visPos(v), x = Math.round(p.x), y = Math.round(p.y) + (v.k === 'ant' ? 2 : 0), fl = v.k === 'butterfly' || v.k === 'moth';
    // 작은 손님도 휴대폰에서 보이게 옅은 빛 (먹이와 같은 방식, 개미는 빼고)
    ctx.fillStyle = night ? 'rgba(220,230,255,0.16)' : 'rgba(255,255,235,0.22)';
    if (fl) { ctx.fillRect(x - 6, y - 5, 13, 7); ctx.fillRect(x - 4, y - 7, 9, 11); } else if (v.k === 'ladybug') { ctx.fillRect(x - 4, y - 5, 9, 5); ctx.fillRect(x - 3, y - 6, 7, 7); }
    if (v.k === 'ladybug') {
      if (v.fly) { const o = Math.floor(G.t * 20) % 2; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - 4, y - 4 - o, 3, 1); ctx.fillRect(x + 2, y - 4 - o, 3, 1); }
      const hx = v.dir > 0 || (v.vx || 0) > 0 ? 3 : -4;
      ctx.fillStyle = '#1a1210'; ctx.fillRect(x - 3, y - 1, 7, 1); ctx.fillRect(x + hx, y - 3, 2, 2);
      ctx.fillStyle = '#e8321e'; ctx.fillRect(x - 3, y - 3, 6, 2); ctx.fillRect(x - 2, y - 4, 4, 1);
      ctx.fillStyle = '#1a1210'; ctx.fillRect(x - 2, y - 3, 1, 1); ctx.fillRect(x + 1, y - 2, 1, 1); ctx.fillRect(x, y - 4, 1, 2);
      ctx.fillStyle = '#ffc0b0'; ctx.fillRect(x - 2, y - 4, 1, 1);
    } else if (v.k === 'ant') { // 옆모습: 배-허리-가슴-머리, 다리 세 쌍이 번갈아
      const leg = Math.floor(G.t * 12 + v.ph) % 2, d = v.dir, X = k => x + k * d - (d < 0 ? 1 : 0);
      ctx.fillStyle = '#140a06';
      ctx.fillRect(X(-4), y - 3, 3, 2); ctx.fillRect(X(-1), y - 3, 1, 1); ctx.fillRect(X(0), y - 3, 2, 1); ctx.fillRect(X(2), y - 4, 2, 2); ctx.fillRect(X(4), y - 5, 1, 1);
      for (const k of [-2, 0, 2]) ctx.fillRect(X(k + ((k / 2 + leg) % 2 ? 1 : 0)), y - 1, 1, 1);
      ctx.fillStyle = '#5a3a2a'; ctx.fillRect(X(-3), y - 3, 1, 1);
      if (v.carry) { ctx.fillStyle = v.carry; ctx.fillRect(X(4), y - 6, 3, 2); ctx.fillStyle = '#6a4a34'; ctx.fillRect(X(4), y - 6, 1, 1); }
    } else {
      const open = v.land > 0 ? Math.sin(G.t * 2 + v.ph) > -0.2 : Math.floor(G.t * (v.k === 'moth' ? 14 : 9) + v.ph) % 2;
      const c1 = v.k === 'moth' ? '#e0d4b8' : ['#ffcf30', '#8ccfff', '#ffffff'][Math.floor(v.ph) % 3], c2 = v.k === 'moth' ? '#9a8a6c' : '#2a2018', c3 = v.k === 'moth' ? '#c4b496' : ['#ff9a30', '#3a8ad8', '#ffb0d0'][Math.floor(v.ph) % 3];
      ctx.fillStyle = c2; ctx.fillRect(x, y - 4, 1, 5); ctx.fillRect(x - 1, y - 6, 1, 2); ctx.fillRect(x + 1, y - 6, 1, 2);
      if (open) {
        ctx.fillStyle = c1; ctx.fillRect(x - 4, y - 5, 4, 3); ctx.fillRect(x + 1, y - 5, 4, 3); ctx.fillRect(x - 3, y - 2, 3, 2); ctx.fillRect(x + 1, y - 2, 3, 2);
        ctx.fillStyle = c3; ctx.fillRect(x - 4, y - 5, 1, 1); ctx.fillRect(x + 4, y - 5, 1, 1); ctx.fillRect(x - 2, y - 4, 1, 1); ctx.fillRect(x + 2, y - 4, 1, 1);
      } else { ctx.fillStyle = c1; ctx.fillRect(x - 2, y - 7, 2, 4); ctx.fillRect(x + 1, y - 7, 2, 4); ctx.fillStyle = c3; ctx.fillRect(x - 2, y - 7, 1, 1); ctx.fillRect(x + 2, y - 7, 1, 1); }
    }
  }
}
function drawVisitorGlow() {
  ctx.globalCompositeOperation = 'lighter';
  for (const v of G.vis) {
    if (v.k !== 'firefly') continue;
    const b = 0.35 + 0.65 * Math.max(0, Math.sin(G.t * 2.4 + v.ph)), x = Math.round(v.x), y = Math.round(v.y);
    ctx.fillStyle = `rgba(200,255,110,${b * 0.16})`; ctx.fillRect(x - 4, y - 2, 9, 5); ctx.fillRect(x - 2, y - 4, 5, 9);
    ctx.fillStyle = `rgba(220,255,130,${b * 0.45})`; ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = `rgba(255,255,210,${b})`; ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalCompositeOperation = 'source-over';
}
// 아침 이슬: 가끔 저절로 맺혀요 (사마귀가 알아서 마셔요 → 물 주기 압박이 줄어요)
function updateDew(dt) {
  G.dewT = (G.dewT ?? 40) - dt;
  if (G.dewT > 0) return;
  G.dewT = rand(70, 130);
  if (G.drops.length >= 3 || (S.goals != null && S.goals < GOALS.length)) return; // 첫날 목표(분무기 물 주기) 중엔 쉬어요
  const s = Math.random() < 0.7 ? 1 : 0, t = rand(20, SURF[s].len - 20);
  G.drops.push({ s, t, size: 0.7, life: 70, dew: true });
  const p = surfPos(s, t); fxRipple(p.x, p.y, 4, '#e8f8ff');
}
// 조용한 시간에 고르는 행동 (같은 것만 반복하지 않게)
function quietPick(onFloor) {
  const r = rec(), opts = [['groom', 2], ['stretch', 1.4], ['walk', 2.6]];
  if (!night && !onFloor) opts.push(['bask', 1.4]);
  if (night) opts.push(['moon', 1.6]);
  if (S.objs.some(o => o.k === 'skin')) opts.push(['inspect', 0.8]);
  if (decors40().length) opts.push(['decor40', 3.4]);
  const pool = opts.filter(o => o[0] !== M.lastQuiet);
  let w = pool.reduce((a, o) => a + o[1], 0) * Math.random();
  for (const [s, k] of pool) { w -= k; if (w <= 0) { M.lastQuiet = s; return s; } }
  return 'walk';
}
function mSize() { return Math.max(22, adultPx(spec()) * STAGES[rec().stage].scale); }
function mPos() { const p = surfPos(M.surf, M.t); p.y -= M.lift40 || 0; return p; }
function reachPx() { const P = shapeOf(spec()); return (P.cox * 0.5 + P.fem + P.tib) * mSize() / 100 * 0.95; }
function coinMult() {
  const r = rec(), sp = spec();
  let m = RARITY[sp.r].mult * (1 + 0.1 * r.stars) * (r.shiny ? 1.5 : 1) * (r.stage === 4 ? 1.3 : 1);
  m *= 1 + favOn40() * 0.05;
  if (THEMES.find(t => t.id === S.theme).hab === (sp.hab === 'grass' ? 'forest' : sp.hab)) m *= 1.2;
  return m;
}
function decorCount() { return Object.keys(S.decor).filter(k => S.decor[k]).length; }
function mood() {
  const r = rec(), sp = spec();
  const hab = THEMES.find(t => t.id === S.theme).hab === sp.hab ? 8 : 0;
  return clamp(r.full * 0.32 + r.hyd * 0.28 + r.clean * 0.2 + Math.min(12, decorCount() * 2) + favOn40() * 3 + hab + r.joy * 0.35, 0, 100);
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
function fxSnap(x, y, dir) { if (!RM) G.fx.push({ k: 'snap', x, y, dir, life: 0.14, max: 0.14 }); } // 낚아채기: 짧은 속도선
function fxCrumb(x, y, c) { if (RM) return; for (let i = 0; i < 2; i++) G.fx.push({ k: 'crumb', x: x + rand(-1.5, 1.5), y, vx: rand(-8, 8), vy: rand(-12, -4), g: 70, life: 0.55, c }); } // 냠냠: 부스러기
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
  if(h.dead) return;
  h.dead = true; addCoins(h.v, h.x, h.y); AU.sfx('coin');
  S.totalHearts++; mission('hearts', 1); goal('heart');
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
  const pool = MISSION_POOL.filter(m => !exclude.includes(m.id) && (m.id !== 'decor' || decorCount()));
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
  if (['premolt','molt'].includes(M.state)) { toast('탈피가 끝난 뒤에 주세요'); return; }
  if (G.prey.length + p.count > 9) { toast('먹이가 너무 많아요! 먼저 다 먹을 때까지 기다려요', '', 1800); return; }
  if (!spend(p.price)) return;
  AU.sfx('pop');
  const first = pid === 'fruitfly' && S.tut < 2;
  const initial = G.prey.length === 0 && first;
  for (let i = 0; i < p.count; i++) {
    G.prey.push({ type: pid, x: x + rand(-5, 5), y: Math.min(y, FLOOR - 2) + rand(-3, 3), vx: rand(-20, 20), vy: 0, move: p.move, t: rand(0, 5), age: 0, flip: 1,
      onFloor: false, jumpT: rand(1, 3), lure: 0, guide: initial && i === 0, first, wx: rand(-1, 1), wy: rand(-1, 1), rest: 0 });
  }
  if (initial && G.mode === 'food' && S.goals === 0) setMode('food');
  mission('feed', 1);
  S.preySeen = S.preySeen || {};
  if (PREY_TIP[pid] && !S.preySeen[pid]) { S.preySeen[pid] = 1; setTimeout(() => toast(PREY_TIP[pid], 'tip', 4400), 700); }
  if (S.tut === 0) { S.tut = 1; save(); }
}
// v3.7: 먹이마다 다른 움직임. 멈춰 있을 때(앉음·착지) 잡기 쉽고, 뛰거나 휙 나는 중엔 어려워요
function branchY(x) { const s = SURF[1]; if (x < s.x0 + 8 || x > s.x1 - 6) return null; return s.y0 + (x - s.x0) / (s.x1 - s.x0) * (s.y1 - s.y0); }
function mothLight() { return S.decor.lights ? [SW * 0.5, 24] : night ? LIGHT.moon : null; } // 나방이 맴도는 빛
function preyLand(p, a, b) { p.rest = rand(a, b); p.vx = 0; p.vy = 0; p.flyT = 0; }
function hitChance(p) {
  if (p.rest > 0) return 0.93;
  const v = Math.hypot(p.vx || 0, p.vy || 0);
  return v > 60 ? 0.5 : v > 28 ? 0.68 : 0.8;
}
function updatePrey(dt) {
  for (const p of G.prey) {
    p.t += dt; p.age += dt;
    if (p.move === 'held') { // 핀셋에서 막 놓은 먹이: 잠깐 그 자리에 (사마귀가 못 잡으면 평소 먹이로 돌아감)
      p.heldT += dt;
      if (p.heldT > 3) { p.move = PREY_BY_ID[p.type].move; p.tw = false; }
      continue;
    }
    if (p.move === 'gold') { updateGold(p, dt); continue; }
    // 첫 먹이는 손끝에서 앞다리 쪽으로 천천히 접근. 오래 놓친 파리도 다시 사냥 기회를 준다.
    if ((p.guide && S.tut < 2 || (p.move==='fly' || p.move==='flutter') && p.age>17 && M.prey===p) && !M.held) {
      const dx=M.head.x+M.flip*reachPx()*.58-p.x, dy=M.head.y-2-p.y, d=Math.hypot(dx,dy)||1;
      const step=Math.min(1,dt*(p.guide?64:36)/d);
      p.x+=dx*step; p.y+=dy*step; p.vx=dx*step/dt; p.vy=dy*step/dt; p.flip=Math.sign(dx)||1; continue;
    }
    const aimed = M.prey === p && M.state === 'aim';
    if (p.move === 'fly' || p.move === 'flutter') {
      if (p.rest > 0) { // 유리·바닥에 앉아 쉬는 중
        p.rest -= dt;
        if (p.type === 'housefly' && aimed && Math.random() < dt * 1.2) p.rest = 0; // 파리는 노려지면 가끔 먼저 눈치채요
        if (p.rest <= 0) { p.rest = 0; p.vx = rand(-1, 1) * 50; p.vy = -rand(20, 45); p.dash = p.type === 'housefly' ? 0.3 : 0; }
        continue;
      }
      p.flyT = (p.flyT || 0) + dt;
      p.lure = Math.min(1, p.lure + dt * 0.04);
      const hx = M.head.x + M.flip * 14, hy = M.head.y - 4;
      if (p.type === 'housefly') { // 휙! 직선으로 날았다 → 멈칫 → 유리에 앉아 손 비비기
        if ((p.dash || 0) > 0) p.dash -= dt;
        else {
          p.vx *= Math.pow(0.03, dt); p.vy *= Math.pow(0.03, dt);
          if (Math.random() < dt * 1.7) { const ang = Math.atan2(hy - p.y, hx - p.x) + rand(-1.7, 1.7) * (1 - p.lure * 0.55), v = rand(85, 125); p.vx = Math.cos(ang) * v; p.vy = Math.sin(ang) * v; p.dash = rand(0.16, 0.36); }
          if (p.flyT > 1.3 && Math.random() < dt * 0.8) preyLand(p, 0.9, 2.6);
        }
      } else if (p.type === 'moth') { // 빛이 있으면 빙글빙글 맴돌다가 → 내려와 팔랑팔랑 → 유리에 날개 펴고 앉기
        const L = mothLight();
        if (L && p.age < (p.orbitFor || (p.orbitFor = rand(7, 11)))) {
          p.orb = (p.orb ?? rand(0, 6)) + dt * 2.3;
          const R = 14 + Math.sin(p.t * 1.3) * 5, tx = L[0] + Math.cos(p.orb) * R, ty = L[1] + 8 + Math.sin(p.orb) * R * 0.55;
          p.vx += ((tx - p.x) * 2.4 - p.vx) * dt * 3; p.vy += ((ty - p.y) * 2.4 - p.vy) * dt * 3;
        } else {
          if (Math.random() < dt * 1.5) { p.wx = rand(-1, 1); p.wy = rand(-1, 1); }
          const dx = hx - p.x, dy = hy - p.y, d = Math.hypot(dx, dy) || 1, k = 0.25 + p.lure * 0.9;
          p.vx += ((p.wx + dx / d * k) * 20 - p.vx) * dt * 2.5; p.vy += ((p.wy + dy / d * k + Math.sin(p.t * 6) * 0.8) * 20 - p.vy) * dt * 2.5;
          if (p.flyT > 4 && Math.random() < dt * 0.3) preyLand(p, 2, 4.5);
        }
      } else { // 초파리: 무리 지어 둥둥, 가끔 잠깐 앉아요
        if (Math.random() < dt * 1.5) { p.wx = rand(-1, 1); p.wy = rand(-1, 1); }
        const dx = hx - p.x, dy = hy - p.y, d = Math.hypot(dx, dy) || 1, k = 0.25 + p.lure * 0.9;
        p.vx += ((p.wx + dx / d * k) * 22 - p.vx) * dt * 2.5; p.vy += ((p.wy + dy / d * k) * 22 - p.vy) * dt * 2.5;
        if (!p.first && p.flyT > 2.5 && Math.random() < dt * 0.22) preyLand(p, 0.6, 1.6);
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 12) p.vx = Math.abs(p.vx); if (p.x > SW - 12) p.vx = -Math.abs(p.vx);
      if (p.y < 22) p.vy = Math.abs(p.vy); if (p.y > FLOOR - 4) p.vy = -Math.abs(p.vy);
      p.x = clamp(p.x, 10, SW - 10); p.y = clamp(p.y, 20, FLOOR - 3);
      if (Math.abs(p.vx) > 2) p.flip = p.vx >= 0 ? 1 : -1;
      continue;
    }
    // ----- 바닥 생물 (밀웜·귀뚜라미·메뚜기) -----
    if (p.buried > 0) { // 밀웜: 흙 속에 숨어 있어요
      p.buried -= dt;
      if (p.buried <= 0) { p.buried = 0; p.x = clamp(p.x + rand(-16, 16), 14, SW - 14); fxCrumb(p.x, FLOOR - 1, '#7a5a3a'); fxCrumb(p.x, FLOOR - 1, '#9a7a50'); }
      continue;
    }
    if (!p.onFloor) {
      const glide = p.wing > 0 && p.vy > 0; // 메뚜기: 날개를 펴고 활공
      const py = p.y;
      p.vy += (glide ? 80 : 220) * dt; p.y += p.vy * dt; p.x += p.vx * dt * (p.vy === 0 ? 0.3 : 1);
      if (p.wing > 0) p.wing -= dt;
      if (p.x < 12 || p.x > SW - 12) p.vx = -p.vx * 0.5;
      const by = p.move === 'hop' ? branchY(p.x) : null;
      if (by !== null && p.vy > 0 && py < by - 1 && p.y >= by - 1) { p.y = by - 1; p.onFloor = true; p.onBranch = true; p.vy = 0; p.vx = 0; p.rest = rand(1.2, 2.6); }
      else if (p.y >= FLOOR - 1) { p.y = FLOOR - 1; p.vy = 0; p.vx = 0; p.onFloor = true; p.onBranch = false; p.rest = p.move === 'hop' ? rand(0.9, 2.2) : 0; }
    } else {
      if (p.onBranch) { const by = branchY(p.x); if (by === null) { p.onFloor = false; p.onBranch = false; continue; } p.y = by - 1; }
      p.escCd = (p.escCd || 0) - dt;
      if (p.rest > 0) { // 착지해서 멈춤 (잡기 좋은 순간)
        p.rest -= dt; p.vx = 0;
        if (p.type === 'cricket' && night && (G.chirpT || 0) < G.t && Math.random() < dt * 0.6) { G.chirpT = G.t + 4; AU.sfx('chirp'); }
      } else {
        const spd = p.move === 'crawl' ? 5 : 9;
        if (Math.random() < dt * 0.6) p.wx = rand(-1, 1);
        p.lure = Math.min(1, p.lure + dt * 0.03);
        p.vx = (p.wx + Math.sign(M.body.x - p.x) * p.lure * 0.7) * spd;
        p.x += p.vx * dt;
        if (p.onBranch) p.y = (branchY(p.x) ?? p.y + 1) - 1;
        // 밀웜: 가끔 흙 속으로 쏙 (최대 2번)
        if (p.move === 'crawl' && !p.onBranch && p.age > 5 && (p.dug || 0) < 2 && !aimed && Math.random() < dt * 0.08) { p.dug = (p.dug || 0) + 1; p.buried = rand(2.5, 4.5); fxCrumb(p.x, FLOOR - 1, '#7a5a3a'); }
      }
      if (p.move === 'hop') {
        p.jumpT -= dt;
        const near = M.walking && Math.hypot(M.head.x - p.x, M.head.y - p.y) < 26 && p.escCd <= 0; // 사마귀가 다가오면 깜짝 도망
        p.crouch = p.jumpT < 0.3 ? 1 : 0; // 뛰기 직전 움츠리기
        if ((p.jumpT <= 0 && p.rest <= 0) || (near && Math.random() < dt * 2.5)) {
          const big = p.type === 'hopper', away = near ? (Math.sign(p.x - M.head.x) || 1) : (Math.random() < 0.5 ? -1 : 1);
          p.jumpT = rand(1.8, 4.2); p.onFloor = false; p.onBranch = false; p.crouch = 0; p.rest = 0;
          p.vy = big ? rand(-140, -105) : rand(-100, -70); p.vx = away * (big ? rand(50, 85) : rand(35, 60));
          if (big && Math.random() < 0.55) p.wing = 0.9;
          if (near) p.escCd = 4;
          fxCrumb(p.x, p.y, '#9a7a50');
        }
      }
      if (Math.abs(p.vx) > 0.5) p.flip = p.vx >= 0 ? 1 : -1;
    }
    p.x = clamp(p.x, 12, SW - 12);
  }
  if (G.prey.some(q => q.dead)) G.prey = G.prey.filter(q => !q.dead);
}
// ---------- 황금 나방 (v3.7) ----------
// 가끔 뚜껑 틈으로 날아 들어와요. 30초 안에 잡으면 큰 보상. 톡 건드리면 사마귀 쪽으로 날아가요
PREY_BY_ID.goldmoth = { id: 'goldmoth', ko: '황금 나방', price: 0, full: 18, xp: 12, reward: 60, move: 'gold', count: 1, minStage: 0, desc: '아주 가끔 나타나는 반짝이는 나방' };
function spawnGold() {
  if (rec().full >= fullCap() || M.restT>0 || G.tw || G.mode==='arrange' || !['idle','walk','groom','trait','look','stretch','bask','moon','inspect','decor40'].includes(M.state) || S.tut < 2 || (S.goals != null && S.goals < 2) || !modal.hidden || ['molt', 'premolt', 'lay'].includes(M.state) || M.sleepy || G.prey.some(q => q.gold) || G.prey.length >= 7 || RP.playing) { G.goldT = 20; return; }
  G.prey.push({ type: 'goldmoth', gold: true, x: clamp(M.head.x+M.flip*48, 28, SW-28), y: Math.max(28,M.head.y-52), dive: 0, vx: rand(-10, 10), vy: 28, move: 'gold', t: 0, age: 0, flip: 1, onFloor: false, jumpT: 0, lure: 0, wx: 0, wy: 0, rest: 0, life: 30 });
  S.goldSeen = (S.goldSeen || 0) + 1; AU.sfx('gold');
  toast(S.goldSeen === 1 ? '<b>반짝이는 나방</b>이 날아들었어요! 30초 안에 잡으면 큰 보상이에요. 나방을 <b>톡</b> 건드리면 사마귀 쪽으로 날아가요' : '<b>황금 나방</b>이 나타났어요! 30초 안에!', 'big', 4400);
  save();
}
function updateGold(p, dt) {
  if (!modal.hidden || document.hidden) return;
  p.life -= dt;
  if (!RM && Math.random() < dt * 9) G.fx.push({ k: 'spark', x: p.x + rand(-2, 2), y: p.y + rand(-2, 2), vx: rand(-3, 3), vy: -6, life: 0.6, c: pick(['#fff4a0', '#ffd23a', '#ffffff']) });
  if (p.life <= 0) { // 시간이 다 되면 위로 날아가 버려요
    p.vy += (-55 - p.vy) * dt * 2; p.vx *= Math.pow(0.5, dt); p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y < 4) { p.dead = true; S.goldMiss = (S.goldMiss || 0) + 1; toast('황금 나방이 날아가 버렸어요... 다음엔 꼭!', '', 2400); }
    return;
  }
  if (p.dive > 0) {
    p.dive-=dt;
    const dx=M.head.x+M.flip*reachPx()*.58-p.x,dy=M.head.y-1-p.y,d=Math.hypot(dx,dy)||1;
    const k=Math.min(1,dt*94/d); p.x+=k*dx; p.y+=k*dy; p.vx=p.vy=0; return;
  }
  if (p.rest > 0) { p.rest -= dt; return; }
  p.orb = (p.orb ?? rand(0, 6)) + dt * 1.5;
  const R = 26 + Math.sin(p.t * 0.7) * 12, tx = M.head.x + Math.cos(p.orb) * R, ty = M.head.y - 10 + Math.sin(p.orb * 1.3) * R * 0.6;
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1, spd = 46;
  p.vx += (dx / d * spd + Math.sin(p.t * 9) * 14 - p.vx) * dt * 3; p.vy += (dy / d * spd + Math.cos(p.t * 7) * 10 - p.vy) * dt * 3;
  p.x = clamp(p.x + p.vx * dt, 12, SW - 12); p.y = clamp(p.y + p.vy * dt, 16, FLOOR - 4);
  if (Math.abs(p.vx) > 2) p.flip = p.vx >= 0 ? 1 : -1;
  if (p.dive <= 0 && p.age > 3 && Math.random() < dt * 0.14) { p.rest = rand(1.2, 2); p.vx = p.vy = 0; } // 가끔 잠깐 내려앉아요 (기회!)
}
const PREY_TIP = {
  mealworm: '<b>밀웜</b>은 가끔 흙 속으로 쏙 숨어요. 다시 나올 때까지 사마귀와 함께 기다려 봐요',
  cricket: '<b>귀뚜라미</b>는 폴짝 뛰어요. 착지해서 <b>멈춘 순간</b>이 잡기 제일 좋아요',
  housefly: '<b>파리</b>는 휙 날다가 유리에 앉아 손을 비벼요. <b>앉아 있을 때</b>가 기회예요',
  moth: '<b>나방</b>은 빛을 좋아해요. 밤에는 달빛 주위를 맴돌다가 내려와요',
  hopper: '<b>메뚜기</b>는 멀리 뛰고, 나뭇가지 위에 앉기도 해요',
};

// ---------- 핀셋 먹이주기 (v3.2) ----------
// 흐름: 핀셋 들기(돈 안 냄) → 끌거나 탭해서 옮기기 → 사마귀가 따라봄 → 가까우면 '준비' 신호
//       → 손 떼기/놓기 버튼/스페이스 → 이때 딱 한 번 돈을 내고 기존 사냥(strike)→먹기→하트 흐름으로.
//       취소·엉뚱한 곳에 떼기·배부름·쉬는 중이면 돈을 쓰지 않아요.
const PREY_CRUMB = { goldmoth: '#ffd23a', fruitfly: '#d24e42', mealworm: '#e0b060', cricket: '#8a5a30', housefly: '#5a5a6a', moth: '#c8b490', hopper: '#7aa040' };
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
  if (r.full >= fullCap()) return '사마귀가 배불러요. 조금 있다가 줘요';
  if (S.coins < p.price) return '동전이 부족해요! 하트를 모아 보세요.';
  if (['premolt','molt','lay'].includes(M.state)) return '지금은 사마귀가 바빠요. 잠깐만 기다려요';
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
// 받은 초파리 프레임 (RGBA 3×3, 이동 2장 / 먹히는 중 3장). 교체 접점: assets/prey/fruitfly_move.png, fruitfly_eaten.png
// 못 읽으면(file://, 404, 크기 이상) 예전 코드 그림(drawPrey) 그대로
const FLY = { move: null, eaten: null };
// 단골 자리 표시 (받은 픽셀 그림, 칸 24×14 · 2프레임). 없으면 그리지 않아요
const PERCH = { img: null, fw: 24, fh: 14, n: 0 };
// 완벽한 매복 반짝임 (받은 픽셀 그림, 정사각 칸 × n프레임). 없으면 기존 파티클로 대체
const SPARK = { img: null, s: 9, n: 0 };
{ const im = new Image(); im.onload = () => { if (im.height >= 3 && im.width % im.height === 0) { SPARK.s = im.height; SPARK.n = im.width / im.height; SPARK.img = im; } }; im.src = 'assets/fx/ambush_spark.png'; }
function fxSpark(x, y) { if (SPARK.img) G.fx.push({ k: 'spark', x, y, life: 0.42, max: 0.42 }); else fxBurst(x, y, 10, ['#ffffff', '#ffe066', '#f2a33a'], 44); }
{ const im = new Image(); im.onload = () => { if (im.height >= 4 && im.width >= im.height) { PERCH.fh = im.height; PERCH.fw = Math.round(im.height * 24 / 14); PERCH.n = Math.max(1, Math.floor(im.width / PERCH.fw)); PERCH.img = im; } }; im.src = 'assets/decor/perch_tuft.png'; }
for (const k of ['move', 'eaten']) {
  const im = new Image();
  im.onload = () => { try {
    if (im.height < 2 || im.width % im.height) return;
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    FLY[k] = { px: new Uint32Array(x.getImageData(0, 0, c.width, c.height).data.buffer), w: im.width, s: im.height, n: im.width / im.height };
  } catch (e) { FLY[k] = null; } };
  im.src = `assets/prey/fruitfly_${k}.png`;
}
function blitFly(B, k, f, x, y, flip) {
  const F = FLY[k]; if (!F) return false;
  const s = F.s, X = Math.round(x - (s >> 1)), Y = Math.round(y - (s >> 1)); f = Math.max(0, Math.min(F.n - 1, f));
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const c = F.px[j * F.w + f * s + (flip ? s - 1 - i : i)]; if (c >>> 24) B.px(X + i, Y + j, c); }
  return true;
}
function drawHeld(x, y, fl) { // 먹는 중인 먹이: 초파리는 받은 3장 프레임(점점 작아짐), 나머지는 기존처럼 작아지기
  const k = M.st / (M.eatDur || 1);
  if (M.held === 'fruitfly' && blitFly(dyn, 'eaten', Math.floor(k * 3), x, y, fl > 0)) return;
  drawPrey(dyn, M.held, x, y, G.t, fl, Math.max(0.35, 1 - k * 0.7));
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
  const speed = (11 + rec().stage * 2.5) * speedMul * pers().walk;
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
  const special=G.prey.find(p=>p.gold && p.life>0 || p.guide && S.tut<2);
  if (special) return special;
  let best = null, bd = 1e9;
  for (const p of G.prey) { if (p.gold || !canEat(p.type) || p.buried > 0) continue; const d = Math.hypot(p.x - M.head.x, p.y - M.head.y); if (d < bd) { bd = d; best = p; } }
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
function perch() { // 사마귀마다 한 번 정해지는 단골 자리 (저장)
  const r = rec();
  if (!r.perch || !SURF[r.perch.s]) r.perch = { s: 1, t: Math.round(SURF[1].len * (0.6 + Math.random() * 0.14)) };
  return r.perch;
}
// 가까이 보기: 좁은 화면에서 사마귀 주변을 확대해 따라가요. 입력 좌표는 getBoundingClientRect로 자동 보정돼요.
const CAM = { z: 1, x: 0, y: 0 };
function camUpdate(dt) {
  if (!M || !S || !S.active) return;
  const narrow = cv.clientWidth < 560;
  const close = (['strike', 'eat'].includes(M.state) || (M.state === 'molt' && M.st > 0.4)) && !RM;
  if(life.wide && life.wide<=G.t){life.wide=0;zoomBtnSync();}
  const want = narrow && !(life.wide>G.t) && S.camZoom !== 'off' && (!G.mode || G.mode === 'food') && modal.hidden ? (() => { const tl = $('.tools'), tr = $('#foodTray'), room = window.innerHeight - $('#view').getBoundingClientRect().top - (tl.hidden ? 0 : tl.offsetHeight) - (tr.hidden ? 0 : tr.offsetHeight) - 34; const z = clamp(room / (cv.clientHeight || 1), 1.7, 2.35); return close ? Math.max(2.2, z + 0.12) : z; })() : 1;
  const zk = RM ? 1 : Math.min(1, dt * (close ? 3.5 : 2.2));
  CAM.z += (want - CAM.z) * zk;
  let fx = M.body.x || mPos().x, fy = (M.body.y || mPos().y) - 6;
  const tgt = G.tw || (['notice', 'hunt', 'aim', 'strike'].includes(M.state) && M.prey);
  if (tgt) { fx = fx * 0.6 + tgt.x * 0.4; fy = fy * 0.6 + tgt.y * 0.4; }
  // 확대할 때는 화면 아래 빈 공간을 써서 사육장을 세로로 늘려요 (도구 버튼은 항상 보이게)
  const view = $('#view'), cvH = cv.clientHeight || 1;
  if (CAM.z > 1.003) {
    const tools = $('.tools'), tray = $('#foodTray');
    const below = (tools && !tools.hidden ? tools.offsetHeight : 0) + (tray && !tray.hidden ? tray.offsetHeight : 0) + 34;
    const room = window.innerHeight - view.getBoundingClientRect().top - below;
    view.style.height = Math.round(clamp(cvH * CAM.z, cvH, Math.max(cvH, room))) + 'px';
  } else if (view.style.height) view.style.height = '';
  const vw = SW / CAM.z, vh = Math.min(SH, SH * view.clientHeight / (cvH * CAM.z));
  const cx = clamp(fx - vw / 2, 0, SW - vw), cy = clamp(fy - vh / 2, 0, SH - vh);
  const pk = RM ? 1 : Math.min(1, dt * 3);
  CAM.x += (cx - CAM.x) * pk; CAM.y += (cy - CAM.y) * pk;
  CAM.x = clamp(CAM.x, 0, SW - vw); CAM.y = clamp(CAM.y, 0, SH - vh);
  if (want === 1 && CAM.z < 1.003) { CAM.z = 1; CAM.x = CAM.y = 0; if (cv.style.transform) cv.style.transform = ''; return; }
  const k = cv.clientWidth / SW;
  cv.style.transform = `translate(${(-CAM.x * CAM.z * k).toFixed(2)}px, ${(-CAM.y * CAM.z * k).toFixed(2)}px) scale(${CAM.z.toFixed(4)})`;
}
function zoomBtnSync() { const b = $('#zoomBtn'); if (!b || !S) return; const on = S.camZoom !== 'off'; b.setAttribute('aria-pressed', on); b.textContent = on ? '전체 보기' : '가까이'; }
function linedUp(p, extra = 0) {
  const dx = p.x - M.head.x, dy = p.y - M.head.y;
  return (dx * M.flip >= -3) && Math.hypot(dx, dy) < reachPx() + extra + (p.first && S.tut < 2 ? 4 : 0);
}
function setState(s) { M.state = s; M.st = 0; }
function startQuiet(q) {
  M.arrived = 0;
  if (q === 'decor40') { startDecor40(pickDecor40()); return; }
  if (q === 'bask') { const L = SURF[1].len, spots = (S.theme === 'forest' || !LIGHT.forestOnly) ? [0.197, 0.471, 0.745].map(k => k * L) : [clamp(M.surf === 1 ? M.t : L * 0.6, 20, L - 20)]; M.goalT = spots.reduce((a, b) => Math.abs(b - M.t) < Math.abs(a - M.t) ? b : a); }
  if (q === 'inspect') { const sk = S.objs.filter(o => o.k === 'skin'); M.inspO = pick(sk); }
  setState(q);
}
function startTrait() {
  const sp = spec(), k = traitOf(sp), T = TRAITS[k];
  M.trait = k; M.traitDone = false; M.dashGoal = null; setState('trait');
  S.traitSeen = S.traitSeen || {};
  if (!S.traitSeen[sp.id]) {
    S.traitSeen[sp.id] = 1; persObserve(1);
    addCoins(10, M.head.x, M.head.y - 14);
    setTimeout(() => { if (S.active!==sp.id) return; toast(`<b>새 행동 발견!</b> ${esc(sp.ko)}의 <b>${T.ko}</b> · ${T.desc}`, 'big', 4800); AU.sfx('buy'); }, 900);
    save();
  }
}

function updateMantis(dt) {
  const r = rec();
  M.st += dt;
  // 핀셋이 들려 있으면 하던 일을 멈추고 지켜봐요 (사냥·먹기·탈피 같은 중요한 일은 그대로)
  if (G.tw && ['idle', 'walk', 'groom', 'notice', 'aim', 'toDrop', 'hunt', 'trait'].includes(M.state) && r.full < fullCap() && M.restT <= 0) { M.planT = 0; M.plan = null; wakeUp(true); setState('watch'); }
  M.petCd -= dt; M.restT -= dt; M.swatCd -= dt; M.wiggle = Math.max(0, M.wiggle - dt * 0.9);
  if (M.say) { M.say.t -= dt; if (M.say.t <= 0) M.say = null; }
  const ease = (cur, tgt, k = 8) => cur + (tgt - cur) * Math.min(1, dt * k);
  let wantGroom = 0, wantDrink = 0, wantHold = 0, wantDisp = 0, wantTurn = 0, wantAlert = 0, wantRest = 0;

  switch (M.state) {
    case 'idle': {
      M.walking = false;
      // A short lookout leads into a longer, visibly folded pause. Timing varies, the order does not.
      const home = perch(), atHome = M.surf === home.s && Math.abs(M.t - home.t) < 7, onFloor = M.surf === 0;
      // 단골 자리에서는 길게 망을 보고, 바닥에서는 접고 쉬지 않아요(드러난 곳이라 경계).
      // 돌아온 직후: 단골 자리에서 졸고 있어요. 건드리거나 손가락을 가까이 가져가면 깨요
      const ptr = gazePtr();
      if (M.sleepy) { M.sleepT -= dt; M.wanderT = Math.max(M.wanderT, 2); M.st = Math.max(M.st, 5); if (M.sleepT <= 0 || (ptr && !G.mode && Math.hypot(ptr.x - M.head.x, ptr.y - M.head.y) < 60)) { wakeUp(); break; } }
      if (ptr && !M.sleepy && M.restT <= 0 && !G.mode) M.st = Math.min(M.st, 1.0); // 빈손으로 움직이면 고개를 들어요. 먹이를 든 손은 쉬는 사마귀를 깨우지 않아요(기다릴지 판단할 여지)
      const vis = !ptr && !M.sleepy && M.restT <= 0 && (!G.mode || G.mode === 'food') ? nearVisitor() : null; // 손님 벌레가 지나가면 고개를 들고 따라봐요
      if (vis) M.st = Math.min(M.st, 1.0);
      if (vis !== M.trackV) { M.trackV = vis; M.trackT = 0; }
      const scanning = !M.sleepy && M.restT <= 0 && (onFloor || M.st < (atHome ? 3.4 : 2.1) / pers().rest);
      wantAlert = scanning ? (atHome ? 1 : 0.85) : 0; wantRest = scanning ? 0 : 1;
      const sweep = atHome ? 0.34 : 0.20;
      if (ptr && scanning) {
        lookAt(ptr.x, ptr.y, dt); wantAlert = 1;
        if(bondTier(r)>=2 && G.t>(M.greetAt||0) && !targetPrey() && !G.drops.length && M.restT<=0 && r.xp<STAGES[r.stage].need){
          const n=nearestOnSurf(M.surf,ptr.x,ptr.y);if(n.d<45 && Math.abs(n.t-M.t)>22){M.greetAt=G.t+18;M.goal={s:M.surf,t:clamp(n.t,12,SURF[M.surf].len-12)};feel('반가움',4);say('왔어?',1.2);setState('walk');break;}
        }
        M.wanderT = Math.max(M.wanderT, 1.5);
        // 뒤쪽에서 움직이면 몸을 돌려 처다봐요
        M.behindT = (ptr.x - M.head.x) * M.flip < -8 ? M.behindT + dt : 0;
        if (M.behindT > 0.7) { M.flip = -M.flip; M.behindT = 0; }
        // 앞다리 닿는 곳에서 손가락을 꼬물거리면 장난으로 낚아채요 (도구를 들지 않았을 때만)
        if (!G.mode && M.wiggle > 3 && M.swatCd <= 0 && (ptr.x - M.head.x) * M.flip > -2 && Math.hypot(ptr.x - M.head.x, ptr.y - M.head.y) < reachPx() + 12) { M.swatCd = 9 * pers().swat; setState('swat'); break; }
      } else if (vis && scanning) {
        const vp = visPos(vis); lookAt(vp.x, vp.y, dt); wantAlert = 1;
        M.wanderT = Math.max(M.wanderT, 1.5); M.trackT += dt;
        if (M.trackT > 2) discover(vis.k === 'firefly' ? 'firefly' : 'track');
        M.behindT = (vp.x - M.head.x) * M.flip < -8 ? M.behindT + dt : 0;
        if (M.behindT > 1.0) { M.flip = -M.flip; M.behindT = 0; }
        const front = (vp.x - M.head.x) * M.flip > -2, dv = Math.hypot(vp.x - M.head.x, vp.y - M.head.y);
        if (front && dv < reachPx() + 6 && M.trackT > 0.8) {
          if (vis.k === 'ladybug') { M.visT = vis; vis.pause = 9; setState('poke'); break; }
          if ((vis.k === 'butterfly' || vis.k === 'moth') && M.swatCd <= 0) { M.visT = vis; M.swatCd = 12; setState('airswat'); break; }
        }
      } else M.headAng = ease(M.headAng, scanning ? (RM ? -0.32 : -0.30 + Math.sin(M.st * (atHome ? 1.7 : 3.0)) * sweep) : 0.52, 4);
      M.wanderT -= dt;
      if (!scanning && M.restPose > 0.92 && !RM) { M.zT = (M.zT || 0) - dt; if (M.zT <= 0) { M.zT = 2.4; G.fx.push({ k: 'text', x: M.head.x + M.flip * 3, y: M.head.y - 5, vy: -7, life: 1.3, text: 'z', color: '#eef6ff' }); } } else M.zT = 0.9;
      // 우선순위: 탈피 > 사냥 > 물 > 산책
      if (!M.sleepy && r.stage < 4 && r.xp >= STAGES[r.stage].need && r.full >= 35 && !G.tw) { wakeUp(true); setState('premolt'); say('몸이 근질근질...', 2); toast('곧 <b>탈피</b>해요! 가지에 거꾸로 매달려 허물을 벗어요. <b>건드리지 말고</b> 지켜봐요', 'big', 4200); break; }
      if (!M.sleepy && S.tut >= 1 && r.stage === 4 && S.layT > 210 && r.full >= 50) { setState('lay'); break; }
      if (S.goals===2 && G.drops.length && r.hyd<92 && !M.sleepy && !G.prey.some(q=>q.gold)) {M.dropT=G.drops[0];setState('toDrop');break;}
      const p = targetPrey();
      if (p && M.restT <= 0) {
        if (r.full >= fullCap()) { lookAt(p.x, p.y, dt); if (G.t - M.fullSaid > 8) { say('배불러~'); M.fullSaid = G.t; } }
        else {
          // 알아채기: 살피던 중이면 곧바로, 접고 쉬던 중이면 몸을 일으키느라 조금 늦게
          M.prey = p; M.noticeDur = (M.sleepy ? 1.4 : M.restPose > 0.5 ? 1.0 : 0.25) * pers().notice;
          // 매복 후보: 고개를 들고 살피던 중 + 바로 앞에 놓인 먹이 → 걸어가지 않고 곧장 낚아채면 성공
          M.ambush = M.noticeDur < 0.5 && !p.tw; M.fromRest = !M.ambush; wakeUp(true);
          if (!RM) fxBang(M.head.x, M.head.y - mSize() * 0.2 - 8);
          AU.sfx('notice'); setState('notice'); break;
        }
      }
      if (G.drops.length && r.hyd < 92 && !M.sleepy) { const d = G.drops.reduce((a, b) => (Math.abs(b.t - M.t) + (b.s !== M.surf) * 80 < Math.abs(a.t - M.t) + (a.s !== M.surf) * 80 ? b : a)); M.dropT = d; setState('toDrop'); break; }
      // 가끔 그 종만의 고유 행동 · 성격이 드러나는 혼잣말
      M.traitT -= dt / pers().wander;
      if (M.traitT <= 0 && scanning && !M.sleepy && (!G.mode || G.mode==='food') && !p && modal.hidden) { M.traitT = rand(35, 60); startTrait(); break; }
      M.persT -= dt;
      if (M.persT <= 0) { M.persT = rand(45, 80); if (r.persKnown && !M.say && !M.sleepy) say(pick(pers().lines), 1.6); }
      if (M.wantDec40 && !M.sleepy && !p && M.restT <= 0 && (!G.mode || G.mode === 'food') && modal.hidden && M.st > 0.6) { startQuiet('decor40'); break; }
      if (M.wanderT <= 0) {
        M.wanderT = rand(4.6, 7.2) * pers().wander;
        M.quietTurn++;
        if (M.quietTurn % 2 === 0 || M.quietTurn % 3 === 0) { // 조용한 시간: 여러 행동 중 하나 (산책도 그중 하나)
          const q = quietPick(onFloor);
          if (q !== 'walk') { startQuiet(q); break; }
        }
        if (onFloor) M.wanderT = rand(2.6, 4); // 바닥은 오래 머물지 않아요
        if (!atHome && (onFloor || M.quietTurn % 2 === 1)) M.goal = { s: home.s, t: home.t }; // 단골 자리로 돌아가기
        else { // 단골 자리 근처를 잠깐 산책했다가 돌아와요
          const len = SURF[M.surf].len;
          const sign = M.t < len * 0.35 ? 1 : M.t > len * 0.65 ? -1 : M.flip;
          M.goal = { s: M.surf, t: clamp(M.t + sign * rand(22, 43), 12, len - 12) };
        }
        setState('walk');
      }
      break;
    }
    case 'walk':
      if ((targetPrey() && r.full < fullCap() || G.drops.length && r.hyd < 92) && M.restT <= 0) { setState('idle'); break; }
      if (stepMove(M.goal.s, M.goal.t, dt) || M.st > 25) setState('idle');
      break;
    case 'hunt': {
      const p = M.prey;
      if (!p || !G.prey.includes(p) || p.buried > 0) { if (p && p.buried > 0) say('어디 갔지?', 1.4); setState('idle'); break; }
      M.planT -= dt;
      if (!M.plan || M.planT <= 0) { M.plan = planFor(p); M.planT = 0.6; }
      if (linedUp(p)) {
        M.walking = false; M.aimLost = 0; setState('aim'); AU.sfx('ready'); break;
      }
      const arrived = stepMove(M.plan.s, M.plan.t, dt, 1.25);
      if (arrived) { M.walking = false; M.flip = M.plan.side; }
      lookAt(p.x, p.y, dt);
      if (M.st > 40) setState('idle');
      break;
    }
    case 'notice': {
      const p = M.prey;
      if (!p || !G.prey.includes(p)) { setState('idle'); break; }
      M.walking = false; lookAt(p.x, p.y, dt);
      const k = clamp(M.st / M.noticeDur, 0, 1);
      wantAlert = k; wantRest = 1 - k;
      if (M.st >= M.noticeDur) { M.plan = null; setState(linedUp(p) ? 'aim' : 'hunt'); if (M.state === 'aim') { M.aimLost = 0; AU.sfx('ready'); } else M.ambush = false; }
      break;
    }
    case 'aim': {
      const p = M.prey;
      if (!p || !G.prey.includes(p) || p.buried > 0) { if (p && p.buried > 0) say('어디 갔지?', 1.4); setState('idle'); break; }
      wantAlert = 1; wantRest = 0.40; M.walking = false;
      M.strike = ease(M.strike, -0.32, 7); // 낫을 뒤로 당겨 힘을 모으는 예비 동작
      lookAt(p.x, p.y, dt);
      M.aimLost = linedUp(p, 5) ? 0 : M.aimLost + dt;
      if (M.aimLost > 0.14) { M.planT = 0; M.ambush = false; setState('hunt'); break; }
      if (M.st >= (p.first && S.tut < 2 ? 0.53 : 0.36) && linedUp(p, 4)) { setState('strike'); AU.sfx('strike'); }
      else if (M.st > 0.85) { M.planT = 0; M.ambush = false; setState('hunt'); }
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
        const close = p && Math.hypot(p.x - M.claw.x, p.y - M.claw.y) < 9 + reachPx() * 0.35;
        const guided = p && p.first && S.tut < 2 && linedUp(p, 7);
        const ok = p && !(p.buried>0) && (!p.gold || p.life>0) && G.prey.includes(p) && (p.tw || guided || (p.gold && p.dive>0 && linedUp(p,6)) || (M.ambush && (close || linedUp(p, 6))) || (close && (Math.random() < hitChance(p) || M.misses >= 2))); // 매복은 관찰의 보상: 닿으면 반드시 잡아요
        if (ok && S.tut === 0) S.tut = 1; // 핀셋이 첫 성공이어도 같은 관찰 안내
        if (ok) {
          G.prey.splice(G.prey.indexOf(p), 1);
          M.held = p.type; M.misses = 0;
          const pr = PREY_BY_ID[p.type];
          M.eatDur = (2.6 + pr.full / 12) * pers().eat; fxBurst(M.claw.x, M.claw.y, 8, ['#ffffff', '#ffe070'], 36);
          persObserve(1);
          hitStop(0.07 + pr.full / 300, 1 + pr.full / 12); AU.sfx('thud'); fxSnap(M.claw.x, M.claw.y, M.flip); if (!RM) G.flash = 0.12; fxRing(M.claw.x, M.claw.y, '#fffbe0', 10 + pr.full, 0.22);
          fxGlow(M.claw.x, M.claw.y, 5, ['#fff6b0', '#ffffff'], 26, 0.5, 0);
          if (pr.id === 'moth' || pr.id === 'hopper') mission('catchBig', 1);
          M.perfect = M.ambush && !p.tw; M.ambush = false;
          if (M.perfect) mission('ambush', 1);
          if (M.perfect) { // 완벽한 매복: 반짝임 + 차임 + 연속 기록 (보상은 다 먹은 뒤 두 배)
            fxSpark(M.claw.x + M.flip * 2, M.claw.y); hitStop(0.12, 1.5 + pr.full / 12);
            setTimeout(() => AU.sfx('perfect'), 70);
            S.ambushStreak = (S.ambushStreak || 0) + 1; S.ambushBest = Math.max(S.ambushBest || 0, S.ambushStreak); S.ambushTotal = (S.ambushTotal || 0) + 1;
            fxText(M.head.x, M.head.y - mSize() * 0.2 - 10, S.ambushStreak >= 2 ? `완벽한 매복! ×${S.ambushStreak}` : '완벽한 매복!', '#ffe066');
            if (!S.ambushHint) { S.ambushHint = 1; setTimeout(() => toast('<b>완벽한 매복!</b> 고개를 들고 살피는 순간, 바로 앞에 주면 곧장 낚아채요. 하트가 두 배!', 'tip', 4600), 900); }
            else if (S.ambushStreak === S.ambushBest && S.ambushStreak >= 3) setTimeout(() => toast(`매복 연속 <b>${S.ambushStreak}번</b>! 새 기록이에요`, 'big', 2400), 900);
          }
          { const first = !S.rpSeen; rpCatch(p.gold ? '황금 나방을 잡는 순간' : M.perfect ? '완벽한 매복' : p.tw ? '핀셋으로 먹여 주기' : `${pr.ko} 사냥`, p.gold || first); if (first) S.rpSeen = 1; }
          if (p.gold) { say('반짝반짝 잡았다!', 1.6); fxConfetti(M.claw.x, M.claw.y - 6, 24); }
          if (p.tw) { say(pick(['잡았다!', '핀셋 최고!', '냠!']), 1.2); if (!S.twHint2) { S.twHint2 = 1; setTimeout(() => toast('잘했어요! 먹는 동안 위쪽 <b>사진기</b>로 찰칵 찍을 수도 있어요', 'tip', 3200), 500); } }
        } else {
          M.misses++; AU.sfx('miss'); M.ambush = false; S.ambushStreak = 0;
          if (p) { p.rest = 0; p.vx = rand(-60, 60); p.vy = rand(-60, -20); if (p.move === 'hop' || p.move === 'crawl') { p.onFloor = false; p.onBranch = false; p.vy = -70; } if (p.gold) p.dive = 0; }
          if (M.misses === 1 && !close && G.mode === 'food') { $('#modeHint').textContent = '너무 멀었어요. 고개 바로 앞쪽에 놓아 봐요'; }
          if (M.misses <= 2 && !RM) fxRing(M.head.x + M.flip * 2, M.head.y, '#fff6d0', reachPx(), 0.55); // 앞다리가 닿는 범위
        }
      }
      if (st > 0.52) { M.resolved = false; M.strike = 0; setState(M.held ? 'eat' : 'hunt'); if (M.held) AU.sfx('munch'); }
      break;
    }
    case 'watch': { // 핀셋 먹이를 따라보며 다가가기
      const tw = G.tw;
      if (!tw) { setState('idle'); break; }
      if (r.full >= fullCap()) { say('배불러~', 1.4); setState('idle'); break; }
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
      if (Math.floor(M.st / 0.9) !== Math.floor((M.st - dt) / 0.9)) { AU.sfx('munch'); fxCrumb(M.claw.x, M.claw.y, PREY_CRUMB[M.held] || '#c8a060'); fxText(M.head.x + M.flip * 4, M.head.y - mSize() * 0.2 - 6, M.st < 0.1 ? '냠냠' : '냠', '#fff2c0'); } // 냠·냠·냠 … 쉼 (0.9초 리듬)
      if (M.st > M.eatDur) {
        const pr = PREY_BY_ID[M.held];
        r.full = clamp(r.full + pr.full, 0, 100); r.xp += pr.xp; r.joy = clamp(r.joy + 18, 0, 40);
        const val = Math.round(pr.reward * coinMult() * (M.perfect ? 2 : 1));
        spawnHearts(clamp(Math.round(pr.reward / 5), 1, 6) + (M.perfect ? 1 : 0), val, M.head.x, M.head.y);
        // 처음 한 번: 쉬던 중에 준 먹이는 느렸다는 걸 몸짓 다음에 알려줘요 (판단 단서)
        if (!M.perfect && M.fromRest && S.tut >= 2 && !S.restHint) { S.restHint = 1; setTimeout(() => toast('쉬고 있을 땐 일어나느라 느려요. <b>고개를 들고 두리번거릴 때</b> 주면 더 빨리 잡아요', 'tip', 4200), 2600); }
        M.perfect = false; M.fromRest = false;
        if (M.held === 'goldmoth') { S.goldCaught = (S.goldCaught || 0) + 1; addCoins(30, M.head.x, M.head.y - 18); AU.sfx('legend'); toast(`<b>황금 나방</b>을 먹었어요! 동전 +30 · 지금까지 ${S.goldCaught}마리`, 'big', 3600); }
        goal('catch'); hud(); save();
        AU.sfx('heart'); if (S.tut < 2 || Math.random() < 0.3) say(pick(['냠냠!', '맛있다!', '최고야!', '또 줘!']), 1.4);
        bond('meal',3,10); M.held = null;
        G.frassQ = (G.frassQ || []); G.frassQ.push(rand(4, 9));
        if (S.tut === 1) { S.tut = 2; save(); setTimeout(() => toast('하트가 나왔어요! 하트를 <b>톡</b> 눌러서 동전을 모아요', 'tip', 2700), 2400); }
        setState('groom');
      }
      break;
    }
    case 'groom':
      wantGroom = 1; wantRest = 0.24; M.walking = false;
      M.headAng = ease(M.headAng, 0.26, 5);
      if (M.st > 2.2) setState('idle');
      break;
    case 'toDrop': {
      const d = M.dropT;
      if (!d || !G.drops.includes(d)) { setState('idle'); break; }
      const off = mSize() * 0.32;
      const gt = clamp(d.t - off * (d.t >= M.t ? 1 : -1), 0, SURF[d.s].len);
      { const dp = surfPos(d.s, d.t); lookAt(dp.x, dp.y - 2, dt); }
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
        r.hyd = clamp(r.hyd + (d && d.dew ? 14 : 24), 0, 100); r.joy = clamp(r.joy + 8, 0, 40); r.xp += 1;
        if (d && d.dew) discover('dew');
        spawnHearts(1, Math.round(2 * coinMult()), M.head.x, M.head.y);
        bond('drink',4,18);mission('drink', 1); say('꿀꺽!', 1); if(S.goals===2 && G.mode==='spray'){G.spraying=false;setMode('spray');} goal('water'); hud();
        setState('idle');
      }
      break;
    }
    case 'swat': { // 손가락을 먹이인 줄 알고 장난으로 낚아채기 (보상 없음, 기분만 조금)
      M.walking = false; wantAlert = 1; wantRest = 0.3;
      const st = M.st;
      if (G.ptr) lookAt(G.ptr.x, G.ptr.y, dt);
      M.strike = st < 0.35 ? ease(M.strike, -0.32, 7) : st < 0.4 ? -0.32 + 1.32 * (st - 0.35) / 0.05 : st < 0.52 ? 1 : Math.max(0, 1 - (st - 0.52) / 0.22);
      if (st >= 0.36 && !M.swatted) { M.swatted = true; AU.sfx('swat'); fxSnap(M.claw.x, M.claw.y, M.flip); }
      if (st > 0.9) {
        M.swatted = false; M.strike = 0; M.wiggle = 0; r.joy = clamp(r.joy + 5, 0, 40);
        say(pick(['앗, 손가락이네!', '먹이인 줄...', '헤헤', '다음엔 안 속아!']), 1.4);
        if (!S.swatHint) { S.swatHint = 1; setTimeout(() => toast('사마귀는 <b>움직이는 것</b>에 반응해요. 손가락을 천천히 움직여 보세요', 'tip', 3600), 700); }
        setState('groom');
      }
      break;
    }
    case 'stretch': { // 기지개: 앞다리를 천천히 뻗었다 접어요
      M.walking = false; wantAlert = 0.6;
      const k = Math.sin(Math.PI * clamp(M.st / 2.6, 0, 1));
      M.strike = RM ? 0 : 0.75 * k; M.headAng = ease(M.headAng, -0.25, 4);
      if (M.st > 1.3) discover('stretch');
      if (M.st > 2.6) { M.strike = 0; setState('idle'); }
      break;
    }
    case 'bask': { // 햇볕 자리로 가서 몸 데우기
      if (!M.walking && M.st > 0.1 && M.arrived) {
        wantRest = 1; M.headAng = ease(M.headAng, 0.3, 3);
        if (!RM && Math.random() < dt * 3) G.fx.push({ k: 'spark', x: M.body.x + rand(-mSize() * 0.4, mSize() * 0.4), y: M.body.y - rand(2, 10), vx: 0, vy: -5, life: 0.7, c: '#ffe8a0' });
        if (M.st - M.arrived > 2) discover('bask');
        if (M.st - M.arrived > 8) setState('idle');
      } else if (stepMove(1, M.goalT, dt, 0.8)) { M.arrived = M.st; M.walking = false; }
      if (M.st > 30) setState('idle');
      break;
    }
    case 'decor40': { const w = { alert: 0, rest: 0, drink: 0, turn: 0 }; updateDecor40(dt, w); wantAlert = w.alert; wantRest = w.rest; wantDrink = w.drink; wantTurn = w.turn; break; }
    case 'moon': // 밤: 달을 올려다봐요
      M.walking = false; wantAlert = 0.7; M.headAng = ease(M.headAng, -0.7, 2.5);
      if (M.st > 1.5) discover('moon');
      if (M.st > 5) setState('idle');
      break;
    case 'inspect': { // 벗은 허물 구경
      const o = M.inspO;
      if (!o || !S.objs.includes(o)) { setState('idle'); break; }
      const gt = clamp(o.t - mSize() * 0.6 * (o.t >= M.t ? 1 : -1), 0, SURF[o.s].len);
      if (!M.arrived) { if (stepMove(o.s, gt, dt)) { M.arrived = M.st; M.flip = o.t >= M.t ? 1 : -1; say(pick(['내 옛날 옷이다!', '이게 나였어?', '작다...']), 1.8); } }
      else { M.walking = false; const op = surfPos(o.s, o.t); lookAt(op.x, op.y - 3, dt); if (M.st - M.arrived > 1.5) discover('skin'); if (M.st - M.arrived > 4) setState('idle'); }
      if (M.st > 30) setState('idle');
      break;
    }
    case 'startle': { // 떨어지는 것에 깜짝
      M.walking = false; wantAlert = 1; wantRest = 0;
      if (rec().stage === 4) wantDisp = M.st < 1.4 ? 1 : 0;
      M.sway = RM ? 0 : (M.st < 0.4 ? Math.sin(M.st * 60) * 0.7 : 0);
      if (M.st > 0.6) discover('startle');
      if (M.st > 2) { M.sway = 0; setState('idle'); }
      break;
    }
    case 'poke': { // 무당벌레를 톡… 퉤!
      const v = M.visT; M.walking = false; wantAlert = 1;
      if (v && G.vis.includes(v)) { const vp = visPos(v); lookAt(vp.x, vp.y, dt); }
      M.strike = M.st < 0.6 ? ease(M.strike, -0.2, 6) : M.st < 0.9 ? ease(M.strike, 0.45, 10) : ease(M.strike, 0, 4);
      if (M.st > 0.8 && !M.poked) {
        M.poked = true;
        if (v && G.vis.includes(v)) { visFlee(v, M.flip); fxText(M.claw.x, M.claw.y - 4, '톡', '#ffd0c0'); }
        say(pick(['퉤! 맛없어', '으, 써!', '너는 안 먹을래']), 1.6); discover('ladybug');
      }
      if (M.st > 1.8) { M.poked = false; M.strike = 0; setState('groom'); }
      break;
    }
    case 'airswat': { // 날아가는 벌레를 휙! (거의 놓쳐요)
      const v = M.visT; M.walking = false; wantAlert = 1; wantRest = 0.3;
      if (v && G.vis.includes(v)) { const vp = visPos(v); lookAt(vp.x, vp.y, dt); }
      const st = M.st;
      M.strike = st < 0.3 ? ease(M.strike, -0.32, 7) : st < 0.35 ? -0.32 + 1.32 * (st - 0.3) / 0.05 : st < 0.47 ? 1 : Math.max(0, 1 - (st - 0.47) / 0.22);
      if (st >= 0.31 && !M.swatted) { M.swatted = true; AU.sfx('swat'); fxSnap(M.claw.x, M.claw.y, M.flip); if (v && G.vis.includes(v)) visFlee(v, M.flip); }
      if (st > 0.9) { M.swatted = false; M.strike = 0; say(pick(['놓쳤다!', '휙~ 아깝다', '다음엔 꼭!']), 1.4); discover('airswat'); setState('idle'); }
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
    case 'premolt': { // 탈피 준비: 가지 아래 매달릴 자리로 천천히 가요
      wantRest = 0.15;
      if (M.moltT == null) M.moltT = clamp(perch().t - 36, 50, SURF[1].len - 50);
      if (stepMove(1, M.moltT, dt, 0.75) || M.st > 30) { M.walking = false; M.surf = 1; M.t = M.moltT; M.moltT = null; M.moltTouched = false; M.moltCrack = M.moltOut = false; setState('molt'); }
      lookAt(M.head.x + M.flip * 20, M.head.y, dt);
      break;
    }
    case 'molt': { // 거꾸로 매달리기 → 등이 갈라지고 → 새 몸이 빠져나와 → 말리기 → 다시 올라가기 (8초)
      M.walking = false;
      const st = M.st;
      M.hang = st < 0.6 ? st / 0.6 : st > 7.3 ? Math.max(0, 1 - (st - 7.3) / 0.6) : 1;
      M.emerge = st < 2 ? 0 : st < 5.4 ? (st - 2) / 3.4 : 1;
      wantRest = st > 5.4 ? 0.6 : 0.3;
      if (st > 1.9 && !M.moltCrack) { M.moltCrack = true; AU.sfx('crack'); say('끄응...', 1.4); hitStop(0.05, 0.8); }
      if (st > 2 && st < 5.4 && !RM && Math.random() < dt * 6) fxGlow(M.body.x + rand(-4, 4), M.body.y + rand(-4, 4), 1, ['#fffbe0', '#e0ffd8'], 10, 0.7, 4);
      if (st > 5.4 && !M.moltOut) { M.moltOut = true; AU.sfx('molt'); say('후~ 다 벗었다', 1.6); fxGlow(M.body.x, M.body.y, 14, ['#fff6b0', '#b0ffd0', '#ffffff'], 22, 1.2, -10); }
      if (st > 8) { M.moltCrack = M.moltOut = false; M.hang = 0; M.emerge = 0; doMolt(true); }
      break;
    }
    case 'trait': { // 종마다 다른 고유 행동
      M.walking = false;
      const st = M.st, k = M.trait; let dur = 3.2;
      if (st > 0.6 && targetPrey() && r.full < fullCap() && M.restT <= 0) { M.sway = 0; M.tilt = 0; M.traitDone = false; setState('idle'); break; }
      const once = (txt, d = 1.6) => { if (!M.traitDone) { M.traitDone = true; if (txt) say(txt, d); return true; } return false; };
      switch (k) {
        case 'flower':
          dur = 4.6; wantRest = 0.35; M.sway = Math.sin(st * 2.2) * 1.3;
          if (!RM && Math.random() < dt * 3) fxGlow(M.body.x + rand(-7, 7), M.body.y - mSize() * 0.2, 1, ['#ffd0e8', '#ffffff', '#fff2a0'], 8, 0.9, -8);
          if (st > 3) {
            if (once(null)) {
              if (G.prey.length < 6 && G.t - (G.lureT ?? -999) > 150) { // 속은 초파리가 날아와요 (공짜 먹이, 2분 반에 한 번)
                G.lureT = G.t;
                G.prey.push({ type: 'fruitfly', x: clamp(M.head.x + M.flip * 34, 20, SW - 20), y: 18, vx: 0, vy: 20, move: 'fly', t: 0, age: 0, flip: -M.flip, onFloor: false, jumpT: 0, lure: 0.7, first: false, wx: 0, wy: 1, rest: 0 });
                say('꽃인 줄 알았지?', 1.8);
              } else say('(꽃인 척...)', 1.4);
            }
          }
          break;
        case 'survey':
          dur=3.6; wantAlert=1; M.headAng=Math.sin(st*3)*.62; if(st>1.6 && once('저쪽도 볼까?',1.1)) M.flip*=-1; break;
        case 'eyes':
          dur = 2.8; wantAlert = 1;
          if (r.stage === 4) wantDisp = 1; else M.strike = ease(M.strike, -0.32, 6);
          if (st > 0.15 && once('눈알 무늬 공격!', 1.4)) { AU.sfx('wow'); if (!RM) fxBang(M.head.x, M.head.y - mSize() * 0.2 - 8); }
          break;
        case 'leaf':
          dur = 4.2; wantRest = 1; M.tilt = ease(M.tilt, st < dur - 0.6 ? 0.3 : 0, 3); once('(바스락... 낙엽인 척)', 1.8);
          break;
        case 'sway':
          dur = 4.2; wantAlert = 0.4; M.sway = Math.sin(st * 4.4) * 2.4 * Math.min(1, st * 1.5, (dur - st) * 1.5); once('흔들흔들~', 1.4);
          break;
        case 'ant': {
          dur = 2.6; const dir = Math.sin(st * 5) >= 0 ? 1 : -1;
          M.t = clamp(M.t + dir * dt * 26, 6, SURF[M.surf].len - 6); M.flip = dir; M.walking = true; M.walk += dt * 22; once('종종종!', 1.2);
          break;
        }
        case 'boxer':
          dur = 2.4; wantAlert = 1; M.strike = Math.max(0, Math.sin(st * 13)) * 0.75;
          if (Math.sin(st * 13) > 0.97 && G.t - (M.punchT || 0) > 0.3) { M.punchT = G.t; AU.sfx('swat'); }
          once('슉! 슉!', 1.4);
          break;
        case 'flat':
          dur = 3.6; wantRest = 1; wantAlert = 0; M.tilt = ease(M.tilt, st < dur - 0.5 ? -0.12 : 0, 3); once('(납작...)', 1.4);
          break;
        case 'shine':
          dur = 2.6; wantAlert = 0.8;
          if (!RM && Math.random() < dt * 14) G.fx.push({ k: 'spark', x: M.body.x + rand(-mSize() * 0.4, mSize() * 0.3), y: M.body.y + rand(-mSize() * 0.3, 4), vx: 0, vy: -5, life: 0.6, c: pick(['#b0fff0', '#ffffff', '#a0d0ff', '#ffb0f0']) });
          once('반짝!', 1.2);
          break;
        case 'dash':
          if (M.surf !== 0) { M.trait = 'peek'; break; }
          if (M.dashGoal == null) M.dashGoal = clamp(M.t + (M.t < SURF[0].len / 2 ? 1 : -1) * rand(50, 85), 10, SURF[0].len - 10);
          dur = 4; if (stepMove(0, M.dashGoal, dt, 3.6) || st > 3) { M.walking = false; wantAlert = 1; if (once('휙!', 1.2)) M.st = Math.max(M.st, 2.6); }
          break;
        case 'coxa':
          dur = 2.6; wantAlert = 1; M.strike = ease(M.strike, -0.38, 6); once('이 무늬 봤어?', 1.4);
          break;
        default:
          dur = 2.2; wantTurn = 1; once(pick(['빤히...', '뭘 봐?', '(갸웃)']), 1.4);
      }
      if (M.state === 'trait' && M.st > dur) { M.traitDone = false; M.sway = 0; M.tilt = 0; M.dashGoal = null; M.walking = false; setState('idle'); }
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
  if (M.state !== 'decor40') { M.hide40 = null; M.liftTo40 = 0; }
  M.lift40 = ease(M.lift40 || 0, M.liftTo40 || 0, M.liftTo40 ? 5 : 11); if (M.lift40 < 0.2 && !M.liftTo40) M.lift40 = 0;
  M.hold = ease(M.hold, wantHold, 10);
  M.groom = ease(M.groom, wantGroom, 6);
  M.drink = ease(M.drink, wantDrink, 6);
  M.display = ease(M.display, wantDisp, wantDisp ? 9 : 4);
  M.alertPose = ease(M.alertPose, wantAlert, 9);
  M.restPose = ease(M.restPose, wantRest, 8);
  M.headTurn = wantTurn;
  if (!['strike', 'watch', 'aim', 'swat', 'trait', 'stretch', 'poke', 'airswat'].includes(M.state)) M.strike = ease(M.strike, 0, 12);
  // 떨어지는 잎이 머리 가까이 지나가면 깜짝 (가끔)
  if (['idle', 'groom', 'moon', 'bask'].includes(M.state) && !M.sleepy && G.t - (M.startleAt || -99) > 40) {
    for (const l of ambient().leaves) if (!l.land && !l.seen && Math.hypot(l.x - M.head.x, l.y - M.head.y) < 14) { l.seen = true; M.startleAt = G.t; if (Math.random() < 0.7) { say('깜짝!', 1.2); if (!RM) fxBang(M.head.x, M.head.y - mSize() * 0.2 - 8); setState('startle'); } break; }
  }
  if (M.state !== 'trait' && M.state !== 'decor40') { M.sway *= 0.85; M.tilt *= 0.85; }
}

function doMolt(hung) {
  const r = rec(), sp = spec();
  const pos = mPos();
  S.objs.push({ k: 'skin', sp: sp.id, stage: r.stage, s: M.surf, t: M.t, flip: M.flip, shiny: false, hang: !!hung && M.surf === 1 });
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
  if (hung && !M.moltTouched) { spawnHearts(3, Math.round(12 * coinMult()), pos.x, pos.y - 16); setTimeout(() => toast('조용히 지켜봐 줘서 고마워요! <b>보너스 하트</b>를 받았어요', 'tip', 3200), 1500); }
  else setTimeout(() => toast('탈피한 직후엔 몸이 말랑해서 잠깐 쉬어야 해요. 벗은 허물을 눌러 모아 보세요!', 'tip', 3600), 1400);
  if(!M.moltTouched)bond('molt',7,30);persObserve(1); goal('molt');
  setState('idle');
  hud(); save();
}

// ---------- 입력 ----------
function scenePt(e) { const rc = cv.getBoundingClientRect(); return { x: (e.clientX - rc.left) / rc.width * SW, y: (e.clientY - rc.top) / rc.height * SH }; }
cv.addEventListener('pointerdown', e => {
  AU.init();
  const p = scenePt(e);
  G.ptr = p; G.ptrT = G.t;
  cv.setPointerCapture(e.pointerId);
  if (G.mode === 'arrange') { // 장식 끌어서 옮기기
    const ids = Object.keys(S.decor).filter(k => S.decor[k] && decorRect(k, S.decorX));
    let best = null;
    for (const id of ids) { const r = decorRect(id, S.decorX); if (p.x >= r.x - 3 && p.x <= r.x + r.w + 3 && p.y >= r.y - 3 && p.y <= r.y + r.h + 3) { const area = r.w * r.h; if (!best || area < best.area) best = { id, area, off: p.x - r.cx }; } }
    if (best) { G.drag = best; AU.sfx('pop'); }
    return;
  }
  if (twOn() && (G.tw || !G.prey.some(q=>q.gold && Math.hypot(q.x-p.x,q.y-p.y)<14))) { e.preventDefault(); twDown(p); return; } // 핀셋 모드: 하트·물건·사마귀 터치보다 먼저 (서로 엉키지 않게)
  // 하트
  for (const h of G.hearts) if (!h.dead && Math.hypot(h.x - p.x, h.y - p.y) < 11) { collectHeart(h); return; }
  for (const q of G.prey) if (q.gold && q.life > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 14) { q.dive = 2.8; q.rest = 0; if (M.prey!==q && ['hunt','notice','aim'].includes(M.state)) setState('idle'); AU.sfx('tick'); fxRing(q.x, q.y, '#fff2a0', 10, 0.3); return; } // 황금 나방을 톡: 사마귀 쪽으로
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
  if (!G.mode) { // 빈 곳을 톡: 유리를 두드린 것처럼. 사마귀가 그쪽을 처다봐요
    fxRipple(p.x, p.y, 5, '#eef8ff'); AU.sfx('glass');
    if (M.sleepy) wakeUp();
  }
});
cv.addEventListener('pointermove', e => {
  { // 손가락·커서를 눈으로 좌아요. 머리 근처에서 꼬물거리면 장난기가 쌓여요
    const q = scenePt(e);
    if (G.ptr && M && G.t - G.ptrT < 0.5 && Math.hypot(q.x - M.head.x, q.y - M.head.y) < 50) M.wiggle = Math.min(5, M.wiggle + Math.hypot(q.x - G.ptr.x, q.y - G.ptr.y) / 12);
    G.ptr = q; G.ptrT = G.t;
  }
  if (G.tw) twMove(scenePt(e));
  if (G.spraying) G.sprayPos = scenePt(e);
  if (G.drag) { const p = scenePt(e), r = decorRect(G.drag.id, S.decorX); S.decorX[G.drag.id] = Math.round(clamp(p.x - G.drag.off, 8 + r.w / 2, SW - 8 - r.w / 2)); }
});
const endSpray = e => { if (e && e.type === 'pointerleave' && e.pointerType === 'mouse') G.ptrT = -9; if (G.tw && e && e.type !== 'pointerleave') twUp(scenePt(e)); G.spraying = false; if (G.drag) { G.drag = null; AU.sfx('click'); save(); } };
cv.addEventListener('pointerup', endSpray); cv.addEventListener('pointercancel', endSpray); cv.addEventListener('pointerleave', endSpray);

function petMantis() {
  const r = rec();
  M.taps = M.taps.filter(t => G.t - t < 1.6); M.taps.push(G.t);
  if (M.state === 'molt' || M.state === 'premolt') { if (!M.moltTouched) { M.moltTouched = true; toast('쉿! 탈피 중이에요. 몸이 말랑해서 <b>건드리면 안 돼요</b>', '', 2400); } AU.sfx('no'); return; }
  if (['strike', 'eat', 'lay', 'swat'].includes(M.state)) return;
  if (M.sleepy) { wakeUp(); return; }
  if (G.t - (M.wokeT ?? -9) < 1.4) return; // 막 깨어나 하품하는 중
  if (M.taps.length >= 3 && r.stage === 4) {
    M.taps = []; setState('display'); AU.sfx('wow');
    fxBang(M.head.x, M.head.y - mSize() * 0.2 - 8); hitStop(0.06, 2.5);
    feel('경계',5);say('깜짝!', 1.6);
    toast('깜짝! <b>위협 자세</b>예요. 날개를 펼쳐서 몸을 크게 보이게 해요', 'tip', 3000);
    return;
  }
  setState('look');
  if (M.petCd <= 0) {
    M.petCd = 4; r.joy = clamp(r.joy + 6, 0, 40);
    spawnHearts(1, Math.round(2 * coinMult()), M.head.x, M.head.y - 4);
    AU.sfx('heart'); bond('pet',4,14);mission('pet', 1); goal('pet'); fxRing(M.head.x, M.head.y, '#ffd0e0', 12, 0.3);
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
    beds38.forEach(([,x],i)=>{if(Math.abs(x-p.x)<32&&p.y>120)water38(i,12);});
    AU.sfx('spray');
    rec().hyd = clamp(rec().hyd + 0.6, 0, 100);
    G.sprayCount = (G.sprayCount || 0) + 1;
    if (G.sprayCount % 4 === 0) mission('spray', 1);
    if (G.sprayCount >= 6 && rec().hyd >= 92) goal('water'); // 이미 목이 안 마르면 뿌린 것만으로도
    // 가까운 면에 물방울
    let best = null;
    for (const i of [0, 1]) { const n = nearestOnSurf(i, p.x, p.y); n.s = i; if (!best || n.d < best.d) best = n; }
    if (S.goals===2 && !G.drops.length) {best={s:M.surf,t:clamp(M.t+M.flip*9,4,SURF[M.surf].len-4),d:0};}
    if (best.d < 26 && G.drops.length < 10 && (S.goals===2 && !G.drops.length || Math.random() < 0.55)) { const dt2 = best.t + rand(-4, 4); G.drops.push({ s: best.s, t: dt2, size: 1, life: 45 }); const dp = surfPos(best.s, dt2); fxRipple(dp.x, dp.y, 6); }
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
  G.goldT = (G.goldT ?? (S.goldSeen ? rand(150, 260) : 90)) - dt; // 황금 나방: 놀이 시간 2.5~4분마다 (처음은 1분 반쯤)
  if (G.goldT <= 0) { G.goldT = rand(170, 300); spawnGold(); }
  updateSpray(dt);tickGarden(dt);grow39();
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
  if (G.factT <= 0 && S.goals != null && S.goals < GOALS.length) G.factT = 40; // 첫날 목표 중엔 사실 알림을 미뤄요
  if (G.factT <= 0) { G.factT = rand(80, 130); toast('알고 있었나요? ' + FACTS[S.seenFacts++ % FACTS.length], 'tip', 6000); }
  // 밤
  if (Math.floor(G.t) % 30 === 0 && Math.floor(G.t - dt) % 30 !== 0) night = sceneNight();
  updateAmbient(dt);
  updateVisitors(dt); updateDew(dt); obsCaption(dt);
  saveT += dt; if (saveT > 5) { saveT = 0; save(); }
  hudBars(md);
}

// ---------- 그리기 ----------
function objPos(o) {
  if (o.k === 'skin') { const p = surfPos(o.s, o.t); return o.hang ? { x: p.x, y: p.y + Math.max(20, adultPx(SPECIES_BY_ID[o.sp]) * STAGES[o.stage].scale) * 0.4 } : { x: p.x, y: p.y }; }
  return { x: o.x, y: o.y };
}
// ---------- 손그림 사마귀 (받은 동작 시트 10프레임) ----------
// 0~3 걷기, 4 웅크려 노리기, 5 앞다리 뻗기, 6 거두기, 7 손질·먹기, 8 먹기·마시기, 9 위협(날개)
const HAND_SPECIES = ['neolj', 'wang'];
function useHand() {
  const r = rec();
  return !r.dye && !r.pat && r.stage === 4 && HAND_SPECIES.includes(S.active) && r.hand !== false && !(r.shiny && r.showShiny) && ART.pix && typeof HAND_FRAMES !== 'undefined';
}
function handFrame() {
  if (M.state==='trait') return M.trait==='survey'?4:Math.sin(M.st*4)>0?1:0;
  if (M.state === 'display' && M.display > 0.3) return 9;
  if (['stretch', 'poke', 'airswat'].includes(M.state)) return M.strike < -0.05 ? 4 : M.strike > 0.5 ? 5 : M.strike > 0.1 ? 6 : 0;
  if (M.state === 'strike') return M.strike < -0.05 ? 4 : M.strike > 0.6 ? 5 : M.strike > 0.05 ? 6 : 4;
  if (M.hold > 0.5) return Math.floor(G.t * 3) % 2 ? 7 : 8;
  if (M.groom > 0.5) return 7;
  if (M.drink > 0.5) return 8;
  if (M.walking) return [0, 1, 2, 3][Math.floor(M.walk * 0.9) % 4];
  if (M.state === 'hunt' || M.state === 'aim' || (M.state === 'watch' && G.tw && G.tw.ready)) return 4;
  return 0;
}
function drawHandMantis(x, y, ang) {
  const k = handFrame(), f = HAND_FRAMES[k], fl = M.flip;
  blitSprXf(dyn, 'hand' + k, x, y, f.ox, f.oy, fl, ang);
  const head = xfPt(x, y, f.head, fl, ang), claw = xfPt(x, y, f.claw, fl, ang), body = xfPt(x, y, f.body, fl, ang);
  if (M.held) drawHeld(claw.x - fl * 2, claw.y - 1, -fl);
  return { head, claw, body };
}

// ---------- 분위기 (pixelfx weather: god-rays, fireflies, falling-leaves 아이디어) ----------
function ambient() {
  if (G.amb && G.amb.theme === S.theme) return G.amb;
  const a = G.amb = { theme: S.theme, grass: themeInfo(S.theme).painted ? [] : grass40(grassTufts(S.theme)), flakes: [], motes: [], flies: [], leaves: [], leafT: rand(2, 6), pondT: 1 };
  for (let i = 0; i < 22; i++) a.motes.push({ x: rand(20, SW - 20), y: rand(16, 190), ph: rand(0, 6.28), sp: rand(2, 5) });
  for (let i = 0; i < 9; i++) a.flies.push({ x: rand(30, SW - 30), y: rand(40, 180), ph: rand(0, 6.28), f: rand(0.3, 0.7), bl: rand(0, 6.28) });
  return a;
}
function updateAmbient(dt) {
  const a = ambient();
  for (const m of a.motes) { m.y -= m.sp * dt * 0.6; m.x += Math.sin(G.t * 0.7 + m.ph) * dt * 3; if (m.y < 14) { m.y = 190; m.x = rand(20, SW - 20); } }
  for (const f of a.flies) { f.x += Math.cos(G.t * f.f + f.ph) * 9 * dt + Math.sin(G.t * 1.7 + f.ph) * 3 * dt; f.y += Math.sin(G.t * f.f * 1.3 + f.ph * 2) * 7 * dt; f.x = clamp(f.x, 14, SW - 14); f.y = clamp(f.y, 24, 186); }
  if (S.theme !== 'desert' && !air40(S.theme).snow) {
    a.leafT -= dt;
    if (a.leafT <= 0 && a.leaves.length < 4) {
      a.leafT = rand(7, 16);
      const P = themePal(S.theme), lv = air40(S.theme).leaves, petal = S.theme === 'flower' || S.decor.flowers && Math.random() < 0.5;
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
  const ti = air40(S.theme);
  if (ti.snow && Math.random() < dt * 8) a.flakes.push({ x: rand(8, SW - 8), y: 12, vy: rand(6, 12), ph: rand(0, 6) });
  if (ti.rain && Math.random() < dt * 30) a.flakes.push({ x: rand(8, SW - 8), y: 12, vy: rand(140, 190), rain: true });
  for (const f of a.flakes) { f.y += f.vy * dt; if (!f.rain) f.x += Math.sin(G.t * 1.5 + f.ph) * 6 * dt; if (f.rain && f.y >= FLOOR && !f.hit) { f.hit = true; if (Math.random() < 0.3) fxRipple(f.x, FLOOR + 1, 3, '#c8e8ff'); } }
  a.flakes = a.flakes.filter(f => f.y < FLOOR + 2);
}
const grassB = new PixBuf(SW, 16), grassCv = document.createElement('canvas'); grassCv.width = SW; grassCv.height = 16;
// ---------- 빛 (v3.3 살아 있는 테라리움) ----------
// 배경만 따로 보정(캐시) → 사마귀·먹이는 그 위에 또렷하게. 밤엔 배경은 깊게, 주인공은 살짝만 어둡게. 글자·하트는 밤 처리 뒤에 그려 가리지 않음.
const LIGHT = { forestOnly: true, moon: [322, 34] }; // 교체 접점: 달 위치, 숲 전용 보정 여부
const GRADE = new WeakMap();
function gradedBg(src) {
  let m = GRADE.get(src); if (!m) GRADE.set(src, m = {});
  const k = (night ? 'n' : 'd') + S.theme;
  if (m[k]) return m[k];
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0);
  const forest = S.theme === 'forest' || !LIGHT.forestOnly;
  const box = (fill, op, a = 1) => { x.globalCompositeOperation = op; x.globalAlpha = a; x.fillStyle = fill; x.fillRect(6, 12, SW - 12, 194); x.globalAlpha = 1; };
  if (!night) {
    if (forest) {
      x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.16; x.drawImage(src, 0, 0); x.globalAlpha = 1; // 층 사이 대비 ↑ (뿌연 민트빛 걷어 내기)
      let g = x.createLinearGradient(0, 12, 0, 206); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.5, '#f8f8ea'); g.addColorStop(1, '#d2dcc2');
      box(g, 'multiply'); // 아래로 갈수록 깊은 숲 그늘
      g = x.createRadialGradient(70, 4, 6, 70, 4, 250); g.addColorStop(0, 'rgba(255,226,150,0.85)'); g.addColorStop(1, 'rgba(255,226,150,0)');
      box(g, 'soft-light'); // 왼쪽 위 해에서 오는 따뜻한 빛
      g = x.createRadialGradient(192, 120, 120, 192, 120, 260); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,60,30,0.28)');
      box(g, 'source-over'); // 가장자리 살짝 어둡게 → 가운데 사마귀에 눈이 감
    }
  } else {
    box('#808080', 'saturation', 0.4); // 밤: 채도 낮추고
    box('#56649c', 'multiply');       // 배경만 깊은 남색으로
    if (forest) {
      const [mx, my] = LIGHT.moon;
      x.globalCompositeOperation = 'screen';
      let g = x.createRadialGradient(mx, my, 4, mx, my, 70); g.addColorStop(0, 'rgba(170,190,255,0.42)'); g.addColorStop(1, 'rgba(170,190,255,0)');
      x.fillStyle = g; x.fillRect(mx - 70, 12, 140, 110);
      x.globalCompositeOperation = 'source-over';
      const P = new PixBuf(20, 20); P.circle(10, 10, 7, u32('#eef2ff')); P.circle(12.5, 8.5, 6, u32('#cfd8f4')); P.circle(13, 8, 5.2, u32('#eef2ff', 0)); // 하얀 달 + 그늘진 초승 테두리
      P.px(7, 11, u32('#d4dcf4')); P.px(9, 13, u32('#d4dcf4')); P.px(6, 8, u32('#d4dcf4'));
      x.drawImage(P.toCanvas(), mx - 10, my - 10);
      x.fillStyle = 'rgba(160,180,240,0.4)'; // 가지 윗면에 달빛 테두리 1px
      for (let t = 0; t < SURF[1].len; t += 1) { const q = surfPos(1, t); x.fillRect(Math.round(q.x), Math.round(q.y) - 1, 1, 1); }
    }
  }
  x.globalCompositeOperation = 'source-over';
  return (m[k] = c);
}
// 낮: 잎 사이로 내려앉는 햇빛 얼룩(바닥·가지 위를 천천히 움직임). 밤: 비스듬한 달빛 줄기
function drawLightBack() {
  if (S.theme !== 'forest' && LIGHT.forestOnly) return;
  ctx.globalCompositeOperation = 'lighter';
  if (!night) {
    for (let i = 0; i < 8; i++) { // 가지(1)와 바닥(0) 위에만 내려앉는 햇빛 얼룩
      const si = i % 2, L = SURF[si].len, t = clamp((i * 0.137 + 0.06) % 1 * L + Math.sin(G.t * (RM ? 0 : 0.2) + i * 2.1) * 8, 4, L - 4), q = surfPos(si, t);
      const a = 0.06 + 0.035 * Math.sin(G.t * (RM ? 0 : 0.45) + i * 1.3), w = si ? 6 : 10;
      ctx.fillStyle = `rgba(255,228,150,${a})`; ctx.beginPath(); ctx.ellipse(Math.round(q.x), Math.round(q.y) - 1, w, 2.2, q.ang || 0, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,244,200,${a * 1.3})`; ctx.fillRect(Math.round(q.x) - (w >> 1), Math.round(q.y) - 2, w, 1);
    }
  } else {
    const [mx] = LIGHT.moon, sh = RM ? 1 : 0.85 + 0.15 * Math.sin(G.t * 0.3);
    for (const [w, al] of [[34, 0.035], [18, 0.04]]) {
      ctx.fillStyle = `rgba(160,184,255,${al * sh})`;
      ctx.beginPath(); ctx.moveTo(mx - w / 2, 22); ctx.lineTo(mx + w / 2, 22); ctx.lineTo(mx - 60 + w / 2, 205); ctx.lineTo(mx - 60 - w / 2 - 20, 205); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}
// 맨 위 유리 뚜껑 아래로 늘어진 잎 (낮: 초록 잎, 밤: 남색 실루엣). 사마귀가 다니지 않는 위쪽 띠에만
const LEAF = [[1, 0, 2], [0, 1, 4], [1, 2, 3], [2, 3, 1]]; // 작은 잎 모양 [x, y, 너비] 줄들
const CANOPY = (() => { const a = []; let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let x = 6; x < SW - 6; x += 3 + rnd() * 6) { const len = rnd() < 0.35 ? 4 + rnd() * 16 : rnd() * 4; const lv = []; for (let y = 1; y < len + 2; y += 3 + Math.round(rnd() * 2)) lv.push({ y, side: rnd() < 0.5 ? -1 : 1, sh: rnd() < 0.3 }); a.push({ x, len, ph: rnd() * 6.28, lv }); }
  return a; })();
function drawCanopy() { // 위 유리 뚜껑 가장자리를 따라 늘어진 담쟁이 (사마귀가 다니지 않는 위쪽 띠)
  if (S.theme !== 'forest' && LIGHT.forestOnly) return;
  const c1 = night ? '#18203a' : '#264a26', c2 = night ? '#24304e' : { autumn: '#a3552a', winter: '#7fa69c' }[SEASON] || '#3f7a34', c3 = night ? '#34446a' : { autumn: '#d8862e', winter: '#dcecea', spring: '#a4d468' }[SEASON] || '#7ab04c';
  ctx.fillStyle = c1; ctx.fillRect(6, 12, SW - 12, 2);
  for (const v of CANOPY) {
    const sw = RM ? 0 : Math.sin(G.t * 0.8 + v.ph) * 1.3, x = Math.round(v.x);
    if (v.len > 4) { ctx.fillStyle = c1; for (let y = 0; y < v.len; y++) ctx.fillRect(Math.round(x + sw * y / v.len), 13 + y, 1, 1); }
    for (const l of v.lv) {
      if (l.y > v.len + 1) continue;
      const lx = Math.round(x + sw * l.y / Math.max(4, v.len)) + (l.side < 0 ? -4 : 1), ly = 12 + l.y;
      for (const [dx, dy, w] of LEAF) { ctx.fillStyle = dy === 0 || l.sh ? c3 : dy < 3 ? c2 : c1; ctx.fillRect(l.side < 0 ? lx + 4 - dx - w : lx + dx, ly + dy, w, 1); }
    }
  }
}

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
  if (night) ctx.globalAlpha = 0.6; // 밤엔 풀도 어둠에 섞이게
  ctx.drawImage(grassCv, 0, off); ctx.globalAlpha = 1;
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
      ctx.fillStyle = S.theme === 'forest' ? `rgba(255,236,170,${al * 1.35 * pul})` : `rgba(255,248,214,${al * pul})`;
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
    else if (f.k === 'spark') { ctx.globalAlpha = 1; const fr = Math.min(SPARK.n - 1, Math.floor(k * SPARK.n)), s = SPARK.s; ctx.drawImage(SPARK.img, fr * s, 0, s, s, Math.round(f.x - s / 2), Math.round(f.y - s / 2), s, s); }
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
  ctx.drawImage(gradedBg(bgFor(S.theme, S.decor, S.decorX)), 0, 0);
  drawLightBack();
  drawAmbientBack();
  // 그림자
  const pos = mPos();
  if (M.surf === 0 && !M.lift40 && !M.hide40) { ctx.fillStyle = 'rgba(30,20,10,0.22)'; ctx.beginPath(); ctx.ellipse(Math.round(M.body.x || pos.x), FLOOR + 1, mSize() * 0.34, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
  dyn.clear();paintGarden();
  // 바닥 물건
  for (const o of S.objs) {
    if (o.k === 'frass') { dyn.circle(o.x, o.y - 1, 1.3, u32('#4a3424')); dyn.px(o.x - 1, o.y - 2, u32('#6a4a34')); }
    else if (o.k === 'skin') { const p = surfPos(o.s, o.t); drawMantis(dyn, SPECIES_BY_ID[o.sp], { ox: p.x, oy: p.y + (o.hang ? 2.5 : 0), size: Math.max(20, adultPx(SPECIES_BY_ID[o.sp]) * STAGES[o.stage].scale), flip: o.flip, rot: p.ang + (o.hang ? Math.PI : 0), stage: o.stage, t: 0, noAnim: true, ghost: true, restPose: o.hang ? 0.6 : 0 }); }
    else if (o.k === 'ooth') { const wob = Math.sin(G.t * 3) * 0.5; drawOothecaSmall(dyn, o.x, o.y - 5 + wob); }
  }
  // 물방울
  for (const d of G.drops) { const p = surfPos(d.s, d.t); const rr = 1.2 + d.size * 0.9; dyn.circle(p.x, p.y - rr, rr, u32('#8ad0ff')); dyn.px(p.x - 0.5, p.y - rr * 1.5, u32('#ffffff')); }
  // 사마귀
  const jit = (M.state === 'molt' && M.st > 1.2 && M.st < 2.2) ? Math.sin(G.t * 50) * 0.6 : M.state === 'lay' ? Math.sin(G.t * 20) * 0.5 : 0;
  const hang = M.hang || 0, rotM = pos.ang + hang * Math.PI + (M.tilt || 0) * M.flip, oyM = pos.y + hang * 2.5;
  const oxM = pos.x + jit + (M.sway || 0) * Math.cos(pos.ang);
  let mSz = mSize(), mSt = r.stage;
  if (M.state === 'molt' && M.emerge > 0 && r.stage < 4) { // 허물을 남기고 새 몸이 아래로 빠져나와요
    const s1 = Math.max(22, adultPx(sp) * STAGES[r.stage + 1].scale), k = M.emerge;
    drawMantis(dyn, sp, { ox: oxM, oy: oyM, size: mSz, flip: M.flip, rot: rotM, stage: r.stage, t: 0, noAnim: true, ghost: true, restPose: 0.6 });
    mSz = mSz + (s1 - mSz) * k; mSt = r.stage + 1;
  }
  const emergeDrop = M.state === 'molt' && M.emerge > 0 ? mSize() * 0.38 * Math.min(1, M.emerge * 1.5) * hang : 0;
  const res = useHand() && !hang ? drawHandMantis(oxM, pos.y, pos.ang) : drawMantis(dyn, sp, {
    ox: oxM, oy: oyM + emergeDrop, size: mSz, flip: M.flip, rot: rotM, stage: mSt, t: G.t,
    walk: M.walk, walking: M.walking, strike: M.strike, hold: M.hold, groom: M.groom, drink: M.drink, display: M.display,
    headTurn: M.headTurn, headAng: M.headAng, alertPose: M.alertPose, restPose: M.restPose, noAnim: RM, shiny: r.shiny && r.showShiny, night, metalT: G.t * 2,
    preyHold: M.held ? (x, y) => drawHeld(x, y, -M.flip) : null,
  });
  M.head = res.head; M.claw = res.claw; M.body = res.body;
  // 먹이
  for (const p of G.prey) {
    if (p.buried > 0) { // 흙 속: 작은 흙 둔덕만 꿈틀
      const bx = Math.round(p.x), wob = Math.sin(p.t * 7) > 0.6 ? 1 : 0;
      dyn.px(bx - 1, FLOOR - 1 - wob, u32('#6a4a30')); dyn.px(bx, FLOOR - 2 - wob, u32('#8a6a44')); dyn.px(bx + 1, FLOOR - 1, u32('#6a4a30'));
      continue;
    }
    const sn = 'ps_' + p.type, r = (p.type === 'mealworm' || p.type === 'cricket' || p.type === 'hopper') && ART.pix && SPRITE_RECTS[sn];
    const cy = p.crouch && p.onFloor ? 1 : 0; // 뛰기 직전 움츠림
    if (r) { // 받은 픽셀 스프라이트 (밀웜은 꿈틀, 귀뚜라미·메뚜기는 폴짝)
      const wig = p.type === 'mealworm' ? Math.round(Math.sin(p.t * 6)) * 0.5 : 0;
      blitSpr(dyn, sn, p.x - r[2] / 2 + wig, p.y + 2 - r[3] + cy, p.flip < 0);
    } else if (!(p.type === 'fruitfly' && blitFly(dyn, 'move', p.rest > 0 ? 0 : Math.floor(p.t * 14) % 2, p.x, p.y - 1, p.flip < 0))) drawPrey(dyn, p.type, p.x, p.y + cy, p.rest > 0 ? 0.1 : p.t, p.flip);
    if (p.wing > 0 && !p.onFloor) { const f = Math.sin(p.t * 40) > 0 ? 1 : 0; dyn.ellipse(p.x - p.flip * 1, p.y - 4 - f, 4, 1.4 + f, 0, u32('#e8d890')); } // 메뚜기 활공 날개
  }
  dyn.rim(6, 12, SW - 7, 204);
  dyn.outline(6, 12, SW - 7, 204);
  dynCtx.putImageData(dyn.img, 0, 0);
  if (PERCH.img && rec().perch) { const pp = surfPos(rec().perch.s, rec().perch.t), fr = PERCH.n > 1 && !RM ? Math.floor(G.t * 1.2) % PERCH.n : 0;
    ctx.drawImage(PERCH.img, fr * PERCH.fw, 0, PERCH.fw, PERCH.fh, Math.round(pp.x - PERCH.fw / 2), Math.round(pp.y - PERCH.fh + 4), PERCH.fw, PERCH.fh); }
  // 사마귀가 초록 배경에 묻히지 않게: 주변은 아주 살짝 어둡게, 사마귀 둘레는 살짝 밝게
  { const bx = M.body.x || pos.x, by = (M.body.y || pos.y) - mSize() * 0.15, r0 = mSize() * 0.9;
    const gr = ctx.createRadialGradient(bx, by, r0 * 0.25, bx, by, r0 * 4.2);
    gr.addColorStop(0, night ? 'rgba(200,215,255,0.10)' : 'rgba(255,252,225,0.16)'); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(1, night ? 'rgba(4,8,20,0.20)' : 'rgba(12,34,18,0.17)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, SW, SH); }
  // 작은 먹이는 둘레에 옅은 빛을 둘러 휴대폰에서도 보이게
  for (const p of G.prey) if (p.gold) { const a = 0.32 + Math.sin(G.t * 6) * 0.1, gr = ctx.createRadialGradient(p.x, p.y - 1, 1, p.x, p.y - 1, 18); gr.addColorStop(0, `rgba(255,230,120,${a})`); gr.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = gr; ctx.fillRect(p.x - 18, p.y - 19, 36, 36); }
  if (!(FLY.move && FLY.move.s >= 5)) for (const p of G.prey) { if (p.move === 'held' || p.buried > 0 || p.gold) continue; ctx.fillStyle = night ? 'rgba(220,230,255,0.28)' : 'rgba(255,255,235,0.42)'; ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 4, 7, 6); ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 5, 5, 8); }
  ctx.drawImage(dynCv, 0, 0); drawHide40();
  drawVisitors();

  // 이펙트
  for (const f of G.fx) {
    if (f.k === 'snap') { const k = f.life / f.max; ctx.fillStyle = `rgba(255,255,240,${k})`; for (const [dx, dy] of [[1, -1], [1.3, 0], [1, 1]]) { const d = f.dir; for (let j = 3; j < 7 + Math.round(4 * k); j++) ctx.fillRect(Math.round(f.x + d * dx * j), Math.round(f.y + dy * j * 0.8), 1, 1); } continue; }
    if (f.k === 'crumb') { ctx.globalAlpha = clamp(f.life * 2.5, 0, 1); ctx.fillStyle = f.c; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); ctx.globalAlpha = 1; continue; }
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

  drawGodRays();
  drawCanopy();
  drawWeather(); drawFront40();
  if (themeInfo(S.theme).dark && !night) drawFireflies();
  // 전경: 유리 반사 + 더러움
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.moveTo(40, 12); ctx.lineTo(70, 12); ctx.lineTo(20, 205); ctx.lineTo(6, 205); ctx.lineTo(6, 140); ctx.fill();
  ctx.beginPath(); ctx.moveTo(84, 12); ctx.lineTo(92, 12); ctx.lineTo(44, 205); ctx.lineTo(36, 205); ctx.fill();
  const dirt = clamp((60 - r.clean) / 60, 0, 1);
  if (dirt > 0) { ctx.fillStyle = `rgba(110,90,50,${dirt * 0.22})`; ctx.fillRect(6, 12, SW - 12, 193); for (let i = 0; i < 8; i++) { ctx.fillStyle = `rgba(90,70,40,${dirt * 0.25})`; ctx.beginPath(); ctx.ellipse(40 + i * 45, 40 + (i * 37) % 140, 14, 8, 0.5, 0, Math.PI * 2); ctx.fill(); } }
  // 밤
  if (night) {
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#a8b2dc'; ctx.fillRect(0, 0, SW, SH); // 배경은 이미 깊게 보정됨 → 사마귀는 살짝만 어둡게
    ctx.globalCompositeOperation = 'lighter';
    if (S.decor.mushroom) { const mr = decorRect('mushroom', S.decorX), mx = mr.cx, my = mr.y + mr.h * 0.4; const a = 0.2 + Math.sin(G.t * 2) * 0.06; const gr = ctx.createRadialGradient(mx, my, 1, mx, my, 26); gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.fillRect(mx - 28, my - 28, 56, 56); }
    ctx.globalCompositeOperation = 'source-over';
    drawFireflies();
  }
  drawVisitorGlow();
  if (S.decor.lights) {
    ctx.globalCompositeOperation = night ? 'lighter' : 'source-over';
    for (let i = 0; i < 16; i++) { const x = 18 + i * 22, y = 15 + Math.sin(i * 1.3) * 2 + 2; const on = Math.sin(G.t * 2.5 + i * 1.1) > -0.3; ctx.fillStyle = '#3a3430'; ctx.fillRect(x - 11, y - 1, 22, 1); ctx.fillStyle = on ? ['#ffe070', '#ff9ad0', '#9ae0ff'][i % 3] : '#7a7060'; ctx.fillRect(x - 1, y, 3, 3); if (on && night) { ctx.fillStyle = 'rgba(255,230,140,0.15)'; ctx.fillRect(x - 3, y - 2, 7, 7); } }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (G.mode === 'arrange') drawArrange();
  // 글자·하트·말풍선·핀셋은 밤 처리 뒤 (어둡게 가려지지 않게)
  // 하트
  for (const h of G.hearts) { if (h.age < 0) continue; const b = Math.sin(h.age * 6) > 0.6 ? 1 : 0; ctx.drawImage(SPR.heart, Math.round(h.x) - 5, Math.round(h.y) - 5 - b); }
  const gold=G.prey.find(q=>q.gold && q.life>0);
  if(gold){const x=clamp(Math.round(gold.x),22,SW-22),y=gold.y<39?Math.round(gold.y)+12:Math.round(gold.y)-19;
    ctx.fillStyle='#332318'; ctx.fillRect(x-13,y,27,12);ctx.fillStyle=gold.life<6?'#ffa887':'#ffeb87';ctx.font="9px 'Galmuri11',sans-serif";ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(Math.ceil(gold.life)+'초',x,y+6);}
  // 글자
  ctx.font = FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.fx) if (f.k === 'text') { ctx.globalAlpha = clamp(f.life * 1.5, 0, 1); ctx.fillStyle = '#2b2118'; ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1); ctx.fillStyle = f.color; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y)); }
  ctx.globalAlpha = 1;
  if (M.say) drawBubble(M.say.text, M.head.x, M.head.y - mSize() * 0.12 - 10);
  drawTweezers(); // 핀셋·준비 신호는 밤 어둡기 위(UI 층)에 그려서 잘 보이게
  if (S.tut === 0 && G.mode === 'food' && S.feedMode !== 'tweez' && !G.prey.length) { // 처음 먹이: 여기를 톡!
    const gx = Math.round(M.head.x + M.flip * reachPx() * 0.8), gy = Math.round(M.head.y - 3), k = (Math.sin(G.t * 5) + 1) / 2;
    ctx.strokeStyle = `rgba(255,240,150,${0.55 + k * 0.4})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(gx + 0.5, gy + 0.5, 4 + k * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff2a0'; ctx.fillRect(gx, gy, 1, 1);
    ctx.font = FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#2b2118'; ctx.fillText('톡!', gx + 1, gy - 12 - k * 2 + 1); ctx.fillStyle = '#fff2a0'; ctx.fillText('톡!', gx, gy - 12 - k * 2);
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,240,${G.flash * 1.6})`; ctx.fillRect(0, 0, SW, SH); }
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
  $('#meSpecies').textContent = sp.ko + (r.pat?' · '+PATS40[r.pat]:'') + (r.dye?' · '+dyes39[r.dye]:'') + (r.shiny ? ' (반짝)' : '');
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
  fit();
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
  return S.feedMode === 'tweez' ? `${n}: 테라리움을 눌러 핀셋으로 집어요 (키보드: Enter)` : `${n}: 고개가 향한 앞쪽에 놓아 봐요`;
}
$('#foodTray').addEventListener('click', e => {
  if (e.target.closest('[data-back-tray]')) { AU.sfx('click'); const m = G.mode; setMode(m); if (m === 'arrange') { save(); toast('장식 자리를 저장했어요!', '', 1600); } return; }
  if (e.target.closest('[data-arrange-reset]')) { S.decorX = {}; AU.sfx('click'); save(); return; } const fm = e.target.closest('[data-feedmode]');
  if (fm) { if (S.feedMode !== fm.dataset.feedmode) { twCancel(); S.feedMode = fm.dataset.feedmode; if (S.feedMode === 'tweez' && !S.twHint) { S.twHint = 1; toast('핀셋으로 먹이를 사마귀 <b>앞까지</b> 옮기고, 반짝! 하면 손을 떼요', 'tip', 4200); } save(); } AU.sfx('click'); renderTray(); return; }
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
$('#soundBtn').addEventListener('click', () => { AU.init(); S.sound = !S.sound; AU.apply(); hud(); save(); });
$('#helpBtn').addEventListener('click', () => openModal('help'));
$('#meCard').addEventListener('click', () => openModal('detail', S.active));

// ---------- 모달 ----------
const modal = $('#modal'), body = $('#modalBody');
let modalKind = null;
function closeModal() { if(life.hand){life.hand=null;feel('편안함',6);say('또 놀자!',1.5);} modal.hidden = true; modalKind = null; G.paused = false; if (MUS.forced) { MUS.forced = null; MUS.tick(); } } // 듣기용 강제 음악은 창을 닫으면 원래대로
$('#closeBtn').addEventListener('click', () => { AU.sfx('click'); if (modalKind === 'opening') return; closeModal(); });
modal.addEventListener('click', e => { if (e.target === modal && modalKind !== 'opening') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden && modalKind !== 'opening') closeModal(); });
// 핀셋 키보드 조작: Enter/스페이스 = 집기·놓기, 화살표 = 옮기기, Esc = 취소 (한 번 더 누르면 먹이 선반 닫기)
document.addEventListener('keydown', e => {
  if(RP.playing){ if(e.key==='Escape'){e.preventDefault();rpClose();} return; }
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
  if(RP.playing) rpClose();
  if (G.tw) twCancel();
  modalKind = kind; modal.hidden = false;
  $('#closeBtn').style.visibility = kind === 'opening' ? 'hidden' : 'visible';
  const fn = { world:home39, hand:viewHand, garden:viewGarden, shop: viewShop, gacha: viewGacha, dex: viewDex, detail: viewDetail, mission: viewMission, help: viewHelp }[kind];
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
    html = html.replace('<div class="grid">', `<div class="row" style="margin-bottom:10px"><button class="btn" style="--c:#9ae07a" data-arrange="1" ${placed ? '' : 'disabled'}>${sprHTML('ic_fern', 1)}장식 자리 옮기기</button><small class="sub" style="margin:0">놓은 장식을 끌어서 원하는 곳에 둘 수 있어요</small></div><p class="cozy40"><b>${esc(rec().name)}의 방 ${hearts40(comfort40())}</b><span>좋아하는 장식 ${knownFav40(S.active).length}/3 발견 · 장식 관찰 ${Object.keys(S.deco40 || {}).length}/30</span></p><div class="grid">`);
    html += DECOR.map(d => {
      const own = S.decorOwned[d.id], on = S.decor[d.id];
      return `<div class="card ${on ? 'act' : ''}">${decorPreviewHTML(d.id, S.theme)}<b>${d.ko}${knownFav40(S.active).includes(d.id) ? ' <i class="fav40">♥</i>' : ''}</b><small>${S.deco40 && S.deco40[d.id] ? DEC40[d.id][1] : { hide: '숨을 수 있어요', climb: '올라갈 수 있어요', drink: '물을 마실 수 있어요', ambush: '벌레가 모여요', nap: '쉬기 좋아요', sway: '함께 흔들려요', gaze: '구경거리예요' }[DEC40[d.id][0]]}</small>
        ${own ? `<button class="btn small" style="--c:${on ? '#f8d8a0' : '#9ae07a'}" data-toggle="${d.id}">${on ? '치우기' : '놓기'}</button>` : `<button class="btn small" style="--c:#ffd23a" data-buydecor="${d.id}">${coinImg}${d.price}</button>`}</div>`;
    }).join('');
  }
  body.innerHTML = html + '</div>';
}
body.addEventListener('input', e => { // 음량 슬라이더: 바로 반영(부드럽게), 저장은 잠깐 뒤 한 번
  const id = e.target.id; if (id !== 'volMusic' && id !== 'volSfx') return;
  AU.init(); S[id] = clamp(+e.target.value / 100, 0, 1); AU.apply();
  clearTimeout(G.volSaveT); G.volSaveT = setTimeout(save, 300);
});
body.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { shopTab = d.tab; AU.sfx('click'); viewShop(); }
  else if (d.theme) { S.theme = d.theme; AU.sfx('buy'); save(); viewShop(); }
  else if (d.buytheme) { const t = THEMES.find(x => x.id === d.buytheme); if (spend(t.price)) { S.themes.push(t.id); S.theme = t.id; AU.sfx('buy'); toast(`${t.ko} 테마로 바꿨어요!`, '', 1800); save(); viewShop(); } }
  else if (d.toggle) { S.decor[d.toggle] = !S.decor[d.toggle]; M.wantDec40 = S.decor[d.toggle] ? d.toggle : null; AU.sfx('click'); save(); viewShop(); }
  else if (d.buydecor) { const x = DECOR.find(y => y.id === d.buydecor); if (spend(x.price)) { S.decorOwned[x.id] = true; S.decor[x.id] = true; M.wantDec40 = x.id; rec().joy = 40; AU.sfx('buy'); toast(`${j(x.ko, '을/를')} 놓았어요! 사마귀 기분이 좋아졌어요`, '', 2000); save(); viewShop(); } }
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
  else if (d.hear) { AU.init(); if (!S.sound) { toast('소리가 꺼져 있어요. 위의 [소리]를 켜 주세요', '', 1600); return; } if (d.hear === 'strike') { AU.sfx('strike'); setTimeout(() => AU.sfx('thud'), 70); } else AU.sfx(d.hear); }
  else if (d.mus) { AU.init(); MUS.forced = d.mus === 'auto' ? null : d.mus; if (!S.music) { S.music = true; save(); } AU.apply(); viewHelp(); }
  else if (d.daymode) { S.dayMode = d.daymode; night = sceneNight(); AU.sfx('click'); MUS.tick(); save(); viewHelp(); }
  else if (d.sound) { AU.init(); S.sound = !S.sound; AU.apply(); hud(); save(); viewHelp(); }
  else if (d.music) { AU.init(); S.music = !S.music; AU.apply(); save(); viewHelp(); }
  else if (d.reset === '1') { b.dataset.reset = '2'; b.textContent = '정말요? 한 번 더 누르면 지워져요'; }
  else if (d.reset === '2') { noSave40 = true; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } location.reload(); }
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
  let pool = SPECIES.filter(s => s.r === r);
  if (S.goals===5 && egg.id==='basic' && pool.some(sp=>!S.owned[sp.id])) pool=pool.filter(sp=>!S.owned[sp.id]);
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
  if (isNew) { S.owned[sp.id] = wild39(sp.id, shiny); if(S.owned[sp.id].dye)extra=`<span class="badge shiny">${dyes39[S.owned[sp.id].dye]} 변이!</span>`; }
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
      <img class="px" src="${portrait(shade39(sp,S.owned[sp.id]), { shiny, w: 160, h: 110 })}" alt="${esc(sp.ko)}">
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
  goal('egg');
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
function activate(id,other) {
  if (!S.owned[id]) return;
  if(RP.playing) rpClose(); RP.tailEnd=0;rpRecycle(RP.buf);$('#diary').hidden=true; if(G.tw)twCancel();
  room39(id,other); S.active = id; renderTray();resetMantis();initLife();lifeUI(); G.prey.length = 0; G.hearts.length = 0;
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
        <img class="pic px" src="${portrait(shade39(sp,r), { shiny: r.shiny && r.showShiny })}" alt=""><b>${esc(sp.ko)}</b><small>${S.active === sp.id ? '키우는 중 · ' : ''}${STAGES[r.stage].short}</small></button>`;
    }).join('')}</div>`;
}
function viewDetail(id) {
  modalKind = 'detail';
  const r=S.owned[id],sp=shade39(SPECIES_BY_ID[id],r),R=RARITY[sp.r];
  if (!r) {
    body.innerHTML = `<button class="btn small" style="--c:#f8d8a0" data-back="1">← 도감</button>
      <div class="info" style="margin-top:12px"><img class="big px" src="${portrait(sp, { silhouette: true, w: 160, h: 110 })}" alt="">
      <div><h2>???</h2><p class="sub">아직 만나지 못한 사마귀예요.</p><dl class="facts"><dt>등급</dt><dd style="color:${R.color};font-weight:700">${R.name}</dd><dt>사는 곳</dt><dd>${esc(sp.region)}</dd><dt>힌트</dt><dd>${HABITAT[sp.hab]}에 살아요</dd></dl>
      <div class="fact">알집을 열어서 찾아보세요!</div></div></div>`;
    return;
  }
  const journal=(S.journal||[]).filter(e=>e.species?e.species===id:S.active===id);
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
          <dt>내 사마귀</dt><dd>${esc(r.name)} · ${STAGES[r.stage].name}</dd>
          <dt>친밀도</dt><dd>${levels[bondTier(r)]} · ${r.bond||0}/100</dd>
          <dt>성격</dt><dd>${r.persKnown && PERS[r.pers] ? `<b>${PERS[r.pers].ko}</b> · ${PERS[r.pers].desc}` : `아직 몰라요 · 사냥을 지켜볼수록 알게 돼요 (${Math.min(3, r.persObs || 0)}/3)`}</dd>
          <dt>좋아하는 장식</dt><dd>${favs40(sp).map(x => knownFav40(id).includes(x) ? '<b>♥ ' + DECOR.find(d => d.id === x).ko + '</b>' : '???').join(' · ')}</dd><dt>고유 행동</dt><dd>${S.traitSeen && S.traitSeen[id] ? `<b>${TRAITS[traitOf(sp)].ko}</b> · ${TRAITS[traitOf(sp)].desc}` : '??? · 테라리움에서 키우며 지켜보면 볼 수 있어요'}</dd><dt>동전 보너스</dt><dd>×${(RARITY[sp.r].mult * (1 + 0.1 * r.stars) * (r.shiny ? 1.5 : 1)).toFixed(2)}</dd></dl>
        <div class="fact">${esc(sp.fact)}</div>
        ${journal.length ? `<details class="journal"><summary>최근 일기</summary>${journal.slice(-5).reverse().map(e => `<p class="sub">${/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(e.photo)?`<img class="px" src="${e.photo}" alt="귀환 사진">`:''}<b>${new Date(e.t).toLocaleDateString('ko-KR')} · ${esc(e.name || r.name)}</b> · ${esc(e.dur || '')}<br>${(e.lines || [e.text]).map(esc).join('<br>')}</p>`).join('')}</details>` : ''}
        <div class="namebox"><input type="text" id="renameIn" maxlength="10" value="${esc(r.name)}" aria-label="이름"><button class="btn small" style="--c:#f8d8a0" data-rename="${id}">이름 바꾸기</button></div>
        <div class="row" style="margin-top:10px">
          ${S.active === id ? '<button class="btn" disabled>지금 키우는 중</button>' : `<button class="btn" data-activate="${id}">테라리움에서 키우기</button>`}
          ${!r.dye && !r.pat && HAND_SPECIES.includes(id) && r.stage === 4 ? `<button class="btn" style="--c:#9ae07a" data-handtog="${id}">${r.hand === false ? '손그림 모습으로' : '코드 그림 모습으로'}</button>` : ''}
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
    <h3 class="snd-h">손끝과 작은 숲</h3><p class="sub">친밀도 10부터 손바닥 위를 걸어요. 35부터 손을 알아보고 먼저 다가오고, 75부터 손 위에서 편히 쉬어요. 자주 먹이고 물도 주세요.</p><p class="sub">작은 숲에서 물을 주면 새싹이 자라요. 공벌레는 흙을 비옥하게 하고 달팽이는 이슬을 모아요. 특별한 날씨와 손님이 찾아오면 작은 숲에서 함께 보세요.</p>
    <h3 class="snd-h">관찰 노트</h3>
    <p class="sub">사냥과 탈피를 지켜보면 성격이 드러나요. 가끔 도구를 내려놓고 기다려 보세요. 처음 본 행동은 도감에 남고 동전 10개를 받아요.</p>
    <p class="sub">황금 나방을 톡 눌러 사마귀 앞으로 유인해 보세요. 30초 안에 잡아 먹으면 동전 30개와 하트를 받아요. 지금까지 잡은 황금 나방: <b>${S.goldCaught||0}마리</b>.</p>
    <p class="sub">사냥 직후에 다시보기를 눌러 잡는 순간을 사진으로 남겨요. 자리를 비웠다 돌아오면 내 사마귀 정보에서 귀환 사진과 일기도 볼 수 있어요.</p>
    <h3 class="snd-h">혼자서 하는 행동 ${OBS.filter(o => S.obs && S.obs[o[0]]).length}/${OBS.length}</h3>
    <p class="sub">아무것도 안 하고 지켜보기만 해도 돼요. 사마귀가 스스로 하는 행동이나 손님 벌레와의 일을 처음 보면 여기에 적혀요.</p>
    <ul class="obsnote">${OBS.map(([id, name, fact]) => S.obs && S.obs[id] ? `<li><b>${name}</b> — ${fact}</li>` : `<li class="locked">??? <span>${OBS_HINT[id]}</span></li>`).join('')}</ul>
    ${backup40()}
    <h3 class="snd-h">소리 듣기</h3>
    <div class="snd">
      <label>음악 <input type="range" id="volMusic" min="0" max="100" value="${Math.round(AU.vol('music') * 100)}" aria-label="음악 크기"></label>
      <label>효과 <input type="range" id="volSfx" min="0" max="100" value="${Math.round(AU.vol('sfx') * 100)}" aria-label="효과음 크기"></label>
    </div>
    <div class="row snd-row">${[['ready', '준비 띵-딩'], ['strike', '낚아채기 휙'], ['munch', '냠냠'], ['miss', '놓침']].map(([k, t]) => `<button class="btn small" style="--c:#cfe8ff" data-hear="${k}">${t}</button>`).join('')}</div>
    <div class="row snd-row">${[['day', '음악: 낮'], ['night', '음악: 밤'], ['', '음악: 장면 따라']].map(([k, t]) => `<button class="btn small ${(MUS.forced || '') === k ? 'on' : ''}" style="--c:${(MUS.forced || '') === k ? '#9ae07a' : '#fff2b8'}" data-mus="${k || 'auto'}">${t}</button>`).join('')}</div>
    <div class="row snd-row">${[['auto', '장면: 시간대 따라'], ['day', '낮'], ['night', '밤']].map(([k, t]) => `<button class="btn small" style="--c:${S.dayMode === k ? '#9ae07a' : '#f3e3d0'}" data-daymode="${k}">${t}</button>`).join('')}</div>
    <p class="sub">음악은 처음 화면을 누른 뒤부터 나와요. 지금 음악: ${MUS.X.cur ? '받은 음악' : MUS.xReady(MUS.want()) ? '받은 음악(곡 사이 쉼)' : '게임 안 합성'}.</p>
    <h3 class="snd-h">음악·소리 출처</h3>
    <p class="sub credits">모두 CC0(퍼블릭 도메인)이라 자유롭게 쓸 수 있지만, 고마운 마음으로 적어 둬요.<br>
      낮 음악 「Champ de tournesol」 Komiku · 밤 음악 「Vaporware」「A New Town」 The Cynic Project<br>
      숲 환경음 「Forest Ambience」 TinyWorlds · 풀벌레 「Crickets Ambient Noise」 Wolfgang_ (Ted Kerr) — 모두 OpenGameArt.org<br>
      효과음 일부는 GPT, 픽셀 그림 일부는 Gemini와 함께 만들었어요. 글꼴: 갈무리(Galmuri) · SIL Open Font License.</p>`; wireBackup40();
}

// ---------- v3.7: 자리 비운 동안의 일기 ----------
function diaryShot(){
  const shot=document.createElement('canvas');shot.width=120;shot.height=72;
  const x=shot.getContext('2d');x.imageSmoothingEnabled=false;
  const w=clamp(Math.round(mSize()*2.1),65,170),h=Math.round(w*.6);
  x.drawImage(cv,clamp(Math.round(M.body.x-w/2),0,SW-w),clamp(Math.round(M.body.y-h/2),0,SH-h),w,h,0,0,120,72);
  try{return shot.toDataURL('image/jpeg',.82)}catch{return ''}
}
function awayDiary(away, r) {
  const now = Date.now(), from = now - away * 1000, P = pers(), sp = spec(), tr = TRAITS[traitOf(sp)];
  const nightAt = ms => { const h = new Date(ms).getHours(); return h >= 20 || h < 6; };
  const clock = ms => { const d = new Date(ms), h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const PL = { bold: '유리에 비친 자기 모습을 보고 앞다리를 번쩍 들었어요', shy: '잎 뒤에 꼭 숨어서 빼꼼 내다봤어요', glutton: '먹이를 넣어 주던 쪽을 한참 쳐다봤어요', curious: '테라리움 구석구석을 탐험하고 왔어요', lazy: '거의 한 자리에서 움직이지 않고 쉬었어요' };
  const pool = [
    ms => nightAt(ms) ? '풀벌레 소리를 들으며 단골 자리에서 꾸벅꾸벅 졸았어요' : '단골 자리에 앉아 바깥 구경을 했어요',
    () => '유리에 맺힌 물방울을 할짝할짝 핥아 먹었어요',
    () => '앞다리를 입으로 하나하나 꼼꼼하게 닦았어요',
    () => '창밖을 지나가는 그림자를 고개만 돌려 끝까지 지켜봤어요',
    () => '길 잃은 날파리를 노려봤는데, 아깝게 놓쳤어요',
    ms => nightAt(ms) ? '달빛 쪽으로 고개를 들고 한참 가만히 있었어요' : '햇살이 드는 쪽으로 자리를 옮겨 몸을 데웠어요',
  ];
  const picks = pool.sort(() => Math.random() - 0.5);
  const extra = [];
  if (r.persKnown) extra.push(() => PL[r.pers]);
  if (S.traitSeen && S.traitSeen[sp.id]) extra.push(() => `혼자서 ${j(tr.ko, '을/를')} 연습했어요`);
  const n = away < 3600 ? 2 : away < 5 * 3600 ? 3 : 4;
  const chosen = [...extra.slice(0, 1), ...picks].slice(0, n);
  const lines = chosen.map((f, i) => { const ms = from + away * 1000 * (i + 0.6) / (n + 0.4); return { time: clock(ms), text: f(ms) }; });
  const ends = [];
  if (r.full < 40) ends.push('배에서 꼬르륵 소리가 났어요. 먹이가 필요해요!');
  else if (r.stage < 4 && r.xp >= STAGES[r.stage].need * 0.7) ends.push('몸이 근질근질해요. 곧 탈피할 것 같아요');
  if (ends.length) lines.push({ time: clock(now - 60000), text: ends[0] });
  const h = away / 3600;
  return { dur: away < 3600 ? `${Math.max(2, Math.round(away / 60))}분` : h >= 8 ? '한참' : `${Math.floor(h)}시간`, lines, gift: away >= 1800 ? Math.min(3, 1 + Math.floor(away / 7200)) : 0 };
}
function showDiary(D, r) {
  const el = $('#diary'); if (!el || !modal.hidden) { toast(`${esc(r.name)}의 일기 · ${D.lines[0].text}`, 'tip', 4200); return; }
  el.innerHTML = `<div class="dh"><img class="px" src="${D.photo||portrait(spec())}" alt="돌아온 순간"><b>${esc(r.name)}의 일기</b><small>${D.dur} 동안</small></div>
    <ol>${D.lines.map((l, i) => `<li style="animation-delay:${0.25 + i * 0.45}s"><time>${l.time}</time><span>${esc(l.text)}</span></li>`).join('')}</ol>
    <p class="dn" style="animation-delay:${0.35 + D.lines.length * 0.45}s">${D.gift ? `지금은 단골 자리에서 졸고 있어요. <b>톡</b> 깨우면 선물이 있대요!` : '지금은 단골 자리에서 졸고 있어요. <b>톡</b> 건드려 깨워 볼까요?'}</p>
    <div class="row"><button class="btn small" type="button" data-wake>${D.gift?'깨우고 선물 받기':'살짝 깨우기'}</button><button class="btn small" type="button" data-diary-close="1" style="--c:#f8d8a0">더 재우기</button></div>`;
  el.hidden = false;
  el.onclick = e => { if(e.target.closest('[data-wake]')) {wakeUp();return;} if (e.target.closest('[data-diary-close]')) { el.hidden = true; AU.sfx('click'); } };
}

// ---------- v3.7: 사냥 다시보기 (슬로모션) ----------
// 사냥하는 동안 사마귀 둘레를 1/30초마다 작게 찍어 두었다가, 잡으면 '다시보기'로 잡는 순간을 1/4 속도로 보여 줘요
const RP = { W: 192, H: 108, buf: [], pool: [], max: 50, odd: false, cx: 0, cy: 0, clip: null, tailEnd: 0, why: '', auto: false, playing: false, i: 0, acc: 0, hold: 0, btnT: 0 };
function rpGet() { const c = RP.pool.pop() || document.createElement('canvas'); c.width = RP.W; c.height = RP.H; return c; }
function rpRecycle(arr) { for (const f of arr) if (RP.pool.length < 100) RP.pool.push(f.c); arr.length = 0; }
function rpCatch(why, auto) { RP.why = why; RP.auto = !!auto; RP.tailEnd = performance.now() + 850; }
function rpTick(dt) {
  if (RP.btnT > 0) { RP.btnT -= dt; if (RP.btnT <= 0) $('#rpBtn').hidden = true; }
  const p = M.prey && G.prey.includes(M.prey) ? M.prey : null;
  const live = ['notice', 'aim', 'strike'].includes(M.state) || (M.state === 'hunt' && p && Math.hypot(p.x - M.head.x, p.y - M.head.y) < 80);
  if (!live && !RP.tailEnd) { if (RP.buf.length) rpRecycle(RP.buf); return; }
  RP.sample=(RP.sample||0)+dt;RP.odd=RP.sample<1/30;
  if(!RP.odd) RP.sample%=1/30;
  if (!RP.odd || G.hitstop > 0 && !RP.buf.at(-1)?.hit) { // 30장/초 (멈칫 순간은 빠짐없이)
    const fx = p ? (M.head.x + p.x) / 2 : M.claw.x || M.head.x, fy = p ? (M.head.y + p.y) / 2 : M.head.y;
    if (!RP.buf.length) { RP.cx = fx; RP.cy = fy; } else { RP.cx += (fx - RP.cx) * 0.2; RP.cy += (fy - RP.cy) * 0.2; }
    if (!RP.buf.length) RP.cw = Math.round(clamp(mSize() * 4.6, 112, 224) / 16) * 16; // 작은 사마귀일수록 더 크게 확대
    const cw = RP.cw, ch = cw * 9 / 16;
    const sx = clamp(Math.round(RP.cx - cw / 2), 0, SW - cw), sy = clamp(Math.round(RP.cy - ch / 2), 0, SH - ch);
    const c = rpGet(), cx2 = c.getContext('2d'); cx2.imageSmoothingEnabled = false; cx2.drawImage(cv, sx, sy, cw, ch, 0, 0, RP.W, RP.H);
    RP.buf.push({ c, hit: M.state === 'strike' && M.st >= 0.12 && M.st < 0.3 });
    if (RP.buf.length > RP.max + (RP.tailEnd ? 32 : 0)) rpRecycle(RP.buf.splice(0, RP.buf.length - RP.max));
  }
  if (RP.tailEnd && performance.now() >= RP.tailEnd) rpFinish();
}
function rpFinish() {
  RP.tailEnd = 0;
  const frames = RP.buf.splice(0);
  let si = frames.findIndex(f => f.hit); if (si < 0) si = Math.max(0, frames.length - 20);
  const cut = Math.max(0, si - 36); if (cut) rpRecycle(frames.splice(0, cut)); si -= cut;
  if (frames.length < 6) { rpRecycle(frames); return; }
  if (RP.clip) rpRecycle(RP.clip.frames);
  RP.clip = { frames, si, why: RP.why, name: rec().name };
  const b = $('#rpBtn'); b.hidden = false; RP.btnT = 9;
  if (RP.auto && !RM) { RP.auto = false; setTimeout(() => { if (!RP.playing && modal.hidden && RP.clip && RP.clip.frames === frames) rpPlay(); }, 250); }
}
function rpPlay() {
  if (!RP.clip || RP.playing || G.tw || !modal.hidden || !$('#diary').hidden) return;
  G.spraying=false; $('#toast').replaceChildren();
  for(const e of $$('.top,.status,.tools,#foodTray,#goal,#lifeBar')) e.inert=true;
  const saveBtn=$('[data-rp-save]');saveBtn.disabled=!!RP.clip.saved;saveBtn.textContent=RP.clip.saved?'저장 완료':'사진으로 저장';
  RP.playing = true; RP.i = 0; RP.acc = 0; RP.hold = 0;
  $('#rpBtn').hidden = true; RP.btnT = 0;
  const el = $('#replay'); el.hidden = false;
  el.querySelector('.rp-cap').textContent = `${RP.clip.name} · ${RP.clip.why}`;
  AU.sfx('replay'); rpDraw();$('#replay button:last-child').focus({preventScroll:true});
}
function rpDraw() {
  const C = RP.clip, f = C.frames[Math.min(RP.i, C.frames.length - 1)];
  const c = $('#rpCv'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(f.c, 0, 0);
  const slow = RP.i >= C.si - 8 && RP.i <= C.si + 12;
  $('#replay').classList.toggle('slow', slow);
}
function rpStep(dt) {
  const C = RP.clip; if (!C) return rpClose();
  if (RP.i >= C.frames.length - 1) { RP.hold += dt; if (RP.hold > 1.1) rpClose(); return; }
  const slow = RP.i >= C.si - 8 && RP.i <= C.si + 12; // 잡는 순간 앞뒤는 1/4 속도
  RP.acc += dt * (slow ? 7.5 : 30);
  let moved = false; while (RP.acc >= 1 && RP.i < C.frames.length - 1) { RP.acc -= 1; RP.i++; moved = true; }
  if (moved) rpDraw();
}
function rpClose() { for(const e of $$('.top,.status,.tools,#foodTray,#goal,#lifeBar')) e.inert=false; RP.playing = false; if(RP.clip){$('#rpBtn').hidden=false; RP.btnT=10;} $('#replay').hidden = true; last = performance.now(); }
function rpSave() {
  const C = RP.clip; if (!C || C.saved) return;
  const f = C.frames[Math.min(C.frames.length - 1, C.si + 2)].c, t = document.createElement('canvas');
  t.width = RP.W * 2; t.height = RP.H * 2; const x = t.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(f, 0, 0, t.width, t.height);
  let src; try { src = t.toDataURL('image/jpeg', 0.85); } catch (e) { toast('이 방법으로 열면 사진을 저장할 수 없어요', '', 2000); return; }
  const d = new Date();
  S.photos = S.photos || [];
  S.photos.unshift({ src, name: `${C.name} · ${C.why}`, date: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` });
  if (S.photos.length > MAX_PHOTOS) S.photos.length = MAX_PHOTOS;
  C.saved=true; $('[data-rp-save]').disabled=true;$('[data-rp-save]').textContent='저장 완료';
  mission('photo', 1); AU.sfx('shutter'); try { save(); } catch (e) { /* 저장 공간 */ }
  toast('잡는 순간을 <b>사진첩</b>에 저장했어요!', '', 2200);
}
$('#rpBtn').addEventListener('click', () => { AU.init(); rpPlay(); });
$('#replay').addEventListener('click', e => {
  if (e.target.closest('[data-rp-save]')) { rpSave(); return; }
  if (e.target.closest('[data-rp-again]')) { RP.i = 0; RP.acc = 0; RP.hold = 0; rpDraw(); return; }
  rpClose();
});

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
      S.owned[sel].full = 50; S.goals = 0; // 배고픈 아기로 시작 → 첫 먹이가 곧바로 의미 있게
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
  const otherH = $('.top').offsetHeight + $('#hud40').offsetHeight + 4 + $('.tools').offsetHeight + $('#foodTray').offsetHeight + ($('#goal').hidden ? 0 : $('#goal').offsetHeight + 6) + 64;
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
  if(!modal.hidden && (modalKind==='hand'||modalKind==='garden'||modalKind==='world')){if(modalKind==='hand')drawHand38(dt); requestAnimationFrame(frame);return;}
  if (RP.playing) { rpStep(dt); requestAnimationFrame(frame); return; } // 다시보기 중엔 테라리움 시간이 멈춰요
  if (!modal.hidden && (['premolt','molt'].includes(M.state) || G.prey.some(p=>p.gold))) {requestAnimationFrame(frame);return;}
  if (G.hitstop > 0) G.hitstop -= dt; // 멈칫: 잡는 순간 아주 잠깐 시간이 멈춰요
  else if (modal.hidden || !['opening'].includes(modalKind)) update(dt);
  render();
  rpTick(dt);
  camUpdate(dt);
  requestAnimationFrame(frame);
}
// v3.8 · 손끝과 작은 숲. 친밀도는 개체별, 작은 숲은 사육장 전체가 공유한다.
const life={hand:null,cd:{},mood:'',until:0,paintAt:0,visitor:null,bugX:92,bugDir:1,bugTo:null};
const levels=['첫 만남','낯익은 손','친한 친구','단짝'];
const bondTier=r=>r.bond>=75?3:r.bond>=35?2:r.bond>=10?1:0;
function initLife(){init39();
  for(const r of Object.values(S.owned)) r.bond=clamp(Number(r.bond)||0,0,100);
  S.garden ||= {plants:[0,1,2].map(()=>({growth:0,water:0})),soil:0,cleaned:0,visits:{},next:55};
  life.mood='';life.until=0;life.paintAt=0;
}
function feel(name,sec=3){life.mood=name;life.until=G.t+sec;life.paintAt=0;}
function bond(action,amount,delay){
  const r=rec(),key=S.active+':'+action;
  if((life.cd[key]||0)>G.t)return false;
  life.cd[key]=G.t+delay;
  const old=bondTier(r),prev=r.bond||0;r.bond=Math.min(100,prev+amount);
  if(prev<100 && !life.hand)fxText(M.body.x,M.body.y-6,'친밀 +'+(r.bond-prev),'#ffcee1');
  if(old!==bondTier(r)){AU.sfx('perfect');if(!life.hand)toast('<b>'+levels[bondTier(r)]+'</b> · '+['','손바닥까지 걸어와요!','가만히 손을 내밀면 먼저 다가와요!','손 위에서 편히 쉬어요!'][bondTier(r)],'tip',3200);}
  feel('기쁨');save();return true;
}
function emotion(){
  if(M.sleepy)return '졸림';
  if(['molt','premolt'].includes(M.state)||M.restT>0)return '회복 중';
  if(M.state==='display')return '깜짝!';
  if(M.state==='eat')return '행복';
  if(['hunt','notice','aim','watch','strike'].includes(M.state))return '집중';
  if(G.t<life.until)return life.mood;
  if(rec().hyd<32)return '목말라';if(rec().full<32)return '배고파';
  if(M.state==='swat'||M.state==='trait'||gazePtr())return '호기심';
  if(M.restPose>.8)return '졸림';return mood()>70?'편안함':'느긋함';
}
function face38(m){
  const x=$('#face38').getContext('2d'),drowsy=['졸림','회복 중'].includes(m),sad=['목말라','배고파','경계'].includes(m),wow=['깜짝!','호기심','반가움'].includes(m),happy=['기쁨','행복','편안함'].includes(m);
  x.clearRect(0,0,20,20);const p=(a,b,w,h,c='#362b21')=>{x.fillStyle=c;x.fillRect(a,b,w,h)};
  p(5,4,10,12);p(3,6,14,8);p(1,4,6,9);p(13,4,6,9);p(4,3,1,2);p(3,2,1,1);p(15,3,1,2);p(16,2,1,1);
  const c=sad?'#dfbe6a':wow?'#d7ec69':'#9fd567';p(4,6,12,7,c);p(6,5,8,10,c);
  for(const a of [2,14]){p(a,5,4,7,'#faffdd');p(a,7,4,drowsy?1:3);if(!drowsy){p(a+1,6,2,5);p(a+1,7,1,1,'#fff');}if(happy)p(a+1,11,3,1,'#ff928d');}
  if(wow){p(9,11,2,3);p(18,0,2,3,'#b04e22');}else{p(9,sad?11:13,2,1);p(8,12,1,1);p(11,12,1,1);}
}
function lifeUI(){
  if(life.paintAt>G.t)return;life.paintAt=G.t+.24;
  const r=rec(),g=S.garden, v=life.visitor;
  $('#worldStatus').textContent=S.egg39?(Date.now()>=S.egg39.end?'부화 준비!':'알집 성장 중'):'탐험 지도';const mood38=emotion();$('#bondLabel').textContent=mood38+' · 친밀 '+r.bond;
  if(life.icon!==mood38){life.icon=mood38;face38(mood38);}
  $('#greenLabel').textContent=v?events38[v.kind]+' '+Math.ceil(v.ttl)+'초':g.plants.every(p=>p.water<1)?'물을 주세요':g.plants.filter(p=>p.growth>=100).length+'송이 · '+(g.soil?'비옥한 흙':'자라는 중');
  $('#gardenBtn').classList.toggle('guest',!!v);
}
function available38(){
  if(RP.playing||!modal.hidden||G.tw||G.drag||G.spraying)return false;
  if(M.sleepy)wakeUp();
  if(!['walk','idle','look','trait','groom','stretch','bask','moon','inspect','decor40'].includes(M.state)||G.prey.some(p=>p.gold)||M.restT>0){toast('지금은 바빠요. 잠시 뒤 다시 불러 주세요.');return false;}
  if(G.mode)setMode(G.mode);AU.init();return true;
}
function viewHand(){
  const r=rec();const h=life.hand={t:0,x:58,to:58,dir:1,walk:0,stage:0,wait:0,pet:0,cool:0};
  body.innerHTML=`<section class="lifePanel"><h2>${esc(r.name)}와 손 인사</h2><p class="sub" id="trust"></p><canvas id="handScene" width="304" height="166" aria-label="손 위에서 갈 곳을 눌러 주세요"></canvas><p class="lmsg" id="handMsg" aria-live="polite"></p><div class="row"><button class="btn" id="invite">손 내밀기</button><button class="btn" id="rub" disabled>쓰다듬기</button><button class="btn" style="--c:#ffe3af" id="releaseHand">돌려보내기</button></div><p class="sub">밥과 물을 주고 쓰다듬으면 더 친해져요. 친밀도 10부터 손바닥 끝까지 걸어요.</p></section>`;
  function msg(t){$('#handMsg').textContent=t;}
  h.invite=()=>{if(h.stage)return;h.stage=1;h.wait=(RM?.2:1.7-bondTier(r)*.35)*pers().notice;$('#invite').disabled=true;msg('가만히 기다려 봐요. 손끝을 살피고 있어요.');AU.sfx('notice');};
  const move=x=>{if(!h.on)return;h.to=clamp(x,131,bondTier(r)?265:171);msg(x>171&&!bondTier(r)?'아직은 손끝이 편한가 봐요. 살짝 쓰다듬어 주세요.':'손 위의 다른 곳도 톡 눌러 보세요.');};
  function rub(){if(!h.on||h.cool>0)return;h.pet=1.3;h.cool=2;h.to=h.x;AU.sfx('heart');const before=r.bond,ok=bond('hand',5,18);msg(ok&&before<100?'살며시 눈을 맞췄어요. 친밀 +'+(r.bond-before):'앞다리를 접고 편히 쉬어요.');}
  $('#invite').onclick=h.invite;$('#rub').onclick=rub;$('#releaseHand').onclick=closeModal;
  const c=$('#handScene');c.onpointerdown=e=>{const b=c.getBoundingClientRect(),x=(e.clientX-b.left)*304/b.width;if(!h.stage)h.invite();else if(Math.abs(x-h.x)<25)rub();else move(x);};
  c.onpointermove=e=>{if(e.buttons&&h.stage===2&&h.pet<=0){const b=c.getBoundingClientRect();move((e.clientX-b.left)*304/b.width);}};
  msg(bondTier(r)>=2?'손을 알아봤어요! 먼저 다가오려나 봐요.':'손을 내밀고, 스스로 올라올 때까지 기다려 주세요.');
  h.msg=msg;h.b=new PixBuf(304,166);drawHand38(0);
}
function drawHand38(dt){
  const h=life.hand,r=rec(),c=$('#handScene');if(!h||!c)return;
  const x=c.getContext('2d'),b=h.b;h.t+=dt;h.cool-=dt;h.pet-=dt;
  if(!h.stage&&bondTier(r)>=2&&h.t>.9)h.invite();
  if(h.stage===1&&(h.wait-=dt)<=0){h.stage=2;h.to=152;h.msg('한 걸음씩, 손끝으로 올라와요.');}
  const dx=h.to-h.x,walking=Math.abs(dx)>.3;
  if(walking){h.dir=Math.sign(dx);h.x+=h.dir*Math.min(Math.abs(dx),dt*48*pers().walk);h.walk+=dt*10;}
  if(h.stage===2&&h.x>=130&&!h.on){h.on=true;$('#rub').disabled=false;AU.sfx('wake');h.msg('올라왔어요! 손 위를 톡 눌러 걷게 하거나 쓰다듬어 보세요.');}
  $('#trust').textContent=levels[bondTier(r)]+'  ·  친밀도 '+r.bond+' / 100';
  x.imageSmoothingEnabled=false;x.drawImage(gradedBg(bgFor(S.theme,S.decor,S.decorX)),0,0,304,166);x.fillStyle='rgba(10,35,28,.48)';x.fillRect(0,0,304,166);
  b.clear();const poly=(pts,color)=>b.poly(pts,u32(color));
  poly([[0,105],[96,105],[110,110],[101,120],[0,135]],'#68432b');poly([[0,104],[95,104],[104,108],[27,114],[0,114]],'#b4824b');
  for(let i=0;i<6;i++)b.ellipse(7+i*11,103,9,4,0,u32(i%2?'#699346':'#92b953'));
  const offset=Math.round(212*(h.stage?clamp(h.wait/1.9,0,1):1));
  const skin=(pts,k)=>poly(pts.map(([a,y])=>[a+offset,y]),k);
  skin([[94,112],[98,106],[106,104],[221,104],[199,98],[192,91],[193,83],[200,80],[208,84],[244,96],[274,100],[304,93],[304,165],[235,165],[203,156],[170,139],[140,136],[131,130],[131,124],[102,122],[94,118]],'#c97b54');
  skin([[95,112],[100,106],[107,104],[227,104],[197,93],[194,86],[201,82],[244,98],[277,102],[304,96],[304,159],[230,159],[180,136],[139,133],[133,125],[185,122],[103,119],[95,116]],'#f5b483');
  skin([[99,111],[106,105],[215,105],[226,109],[183,108],[113,111]],'#ffddab');
  for(let j=0;j<3;j++)b.line(170+j*21+offset,112,174+j*21+offset,117,u32('#db8862'));
  const y=104; b.ellipse(h.x,y,22,2,0,u32('#895939'));
  drawMantis(b,spec(),{ox:h.x,oy:y,size:74+r.stage*5,stage:r.stage,flip:h.dir,t:h.t,walking,walk:h.walk,alertPose:h.stage===1?1:.32,headTurn:h.pet>0?1:0,restPose:h.pet>0?.62:!walking&&bondTier(r)===3?.48:0,headAng:RM?0:Math.sin(h.t*2)*.25,shiny:r.shiny&&r.showShiny,night,noAnim:RM});
  b.outline();if(!h.layer)h.layer=document.createElement('canvas');x.drawImage(b.toCanvas(h.layer),0,0);if(h.pet>0)x.drawImage(SPR.heart,Math.round(h.x)-3,Math.round(28+h.pet*9));
}
$('#bondBtn').onclick=()=>{if(available38())openModal('hand')};
const beds38=[['별꽃',63,'#fff4bf'],['산호초롱',181,'#ff937e'],['보랏빛 종꽃',309,'#c1a0ff']];
const events38={rain:'여우비',fire:'반딧불이 춤',butter:'나비의 방문',dew:'무지개 이슬'};
const hints38={rain:'빗물을 모아 세 화분을 촉촉하게 해요.',fire:'반딧불이를 불러 사마귀와 함께 구경해요.',butter:'나비가 가져온 꽃가루로 새 잎을 키워요.',dew:'이슬을 모아 사마귀에게 물을 선물해요.'};
function plantName(p){return p.growth>=100?'활짝 핀 꽃':p.growth>=62?'꽃봉오리':p.growth>=28?'새 잎':p.growth>0?'새싹':'씨앗'}
function water38(i,n){const p=S.garden.plants[i];p.water=Math.min(100,p.water+n);if(!p.growth)p.growth=1;life.paintAt=0;}
function grow38(p,i,n){const before=p.growth;p.growth=Math.min(100,before+n);if(before<100&&p.growth>=100){fxGlow(beds38[i][1],145,12,['#fffacd',beds38[i][2]]);AU.sfx('heart');S.garden.next=Math.min(S.garden.next,14);if(modal.hidden)toast(beds38[i][0]+'이 피었어요! 나비가 찾아올 수 있어요.');save();}}
function visit38(){
  const g=S.garden,flowers=g.plants.some(p=>p.growth>=100);
  const pool=['rain','fire','dew'];if(flowers)pool.push('butter');
  const fresh=pool.filter(k=>!g.visits[k]&&k!==g.last);const kind=flowers&&!g.visits.butter&&g.last!=='butter'?'butter':pick(fresh.length?fresh:pool.filter(k=>k!==g.last));
  g.last=kind;life.visitor={kind,ttl:32};g.next=rand(90,165);life.paintAt=0;
  toast('<b>'+events38[kind]+'</b> · 작은 숲을 눌러 만나 보세요.','tip',3200);AU.sfx('wake');feel('호기심',5);save();
}
function welcome38(){
  const v=life.visitor;if(!v)return;const g=S.garden,k=v.kind;life.visitor=null;g.visits[k]=(g.visits[k]||0)+1;
  if(k==='rain')g.plants.forEach((p,i)=>water38(i,65));
  if(k==='dew'){rec().hyd=Math.min(100,rec().hyd+22);bond('dew',3,30);}
  if(k==='fire'){rec().joy=Math.min(40,rec().joy+12);bond('fire',6,30);}
  if(k==='butter'){g.plants.forEach((p,i)=>grow38(p,i,22));g.soil=70;}
  addCoins(8);AU.sfx('buy');life.paintAt=0;save();viewGarden();$('#gardenNote').textContent=events38[k]+' 기록 완료 · 동전 +8';
}
function tickGarden(dt){
  const g=S.garden;if(!g||document.hidden)return;
  if(modal.hidden){
    const wet=g.plants.some(p=>p.water>0),rain=life.visitor?.kind==='rain';
    g.plants.forEach((p,i)=>{if(rain)water38(i,dt*.6);if(p.water>0){p.water=Math.max(0,p.water-dt*.62);if(p.growth<100)grow38(p,i,dt*[1.6,1.25,1][i]*(g.soil>0?1.65:1));}});
    g.soil=Math.max(0,g.soil-dt);
    if(wet){
      g.dew=(g.dew||0)+dt;
      if(g.dew>=28){g.dew=0;const dry=g.plants.findIndex(p=>p.water<=0);if(dry>=0){water38(dry,22);fxText(beds38[dry][1],159,'달팽이 이슬','#a6ecff');}}
      const food=S.objs.find(o=>o.k==='frass');
      const dist=food?food.x-life.bugX:life.bugDir*10;
      life.bugDir=Math.sign(dist)||1;life.bugX=clamp(life.bugX+life.bugDir*Math.min(dt*9,Math.abs(dist)),14,370);
      if(life.bugX<=14||life.bugX>=370)life.bugDir*=-1;
      if(food&&Math.abs(dist)<3){S.objs.splice(S.objs.indexOf(food),1);g.cleaned++;g.soil=55;rec().clean=Math.min(100,rec().clean+6);fxText(life.bugX,183,'흙이 비옥해졌어요','#fff6b0');hudDots();save();}
    }
    const quiet=['walk','idle','groom','look','trait','stretch','bask','moon','inspect','decor40'].includes(M.state)&&!M.sleepy&&!G.tw&&!G.prey.some(p=>p.gold)&&G.mode!=='arrange'&&(S.tut>=2||g.plants.some(p=>p.growth>0));
    if(quiet||life.visitor&&M.state==='eat'){if(life.visitor){if((life.visitor.ttl-=dt)<=0){life.visitor=null;life.paintAt=0;}}else if((g.next-=dt)<=0)visit38();}
  }
  lifeUI();
}
function paintGarden(){
  const g=S.garden;if(!g)return; const t=RM?0:G.t;
  g.plants.forEach((p,i)=>{
    const [,x,color]=beds38[i],y=193,h=Math.round(3+p.growth*.42),tip=x+Math.round(Math.sin(t*1.4+i)*2);
    dyn.ellipse(x,y,11,3,0,u32(p.water>0?'#543525':'#966342'));dyn.ellipse(x-2,y-1,6,1,0,u32('#b98548'));
    if(!p.growth){dyn.ellipse(x,y-3,2,1,-.5,u32('#ffe388'));return;}
    dyn.line(x,y,tip,y-h,u32('#a2c958'));dyn.line(x+1,y,tip+1,y-h,u32('#437d44'));
    for(let j=0;j<Math.min(6,2+Math.floor(p.growth/19));j++){
      const f=j%2?1:-1,ly=y-3-Math.round((h-3)*(.13+j*.115));
      dyn.ellipse(x+f*(3+i),ly,3+i+p.growth*.018,1.8+i*.4,-f*.54,u32(j%2?'#8cca58':'#5cad54'));dyn.px(x+f*4,ly-1,u32('#cdf183'));
    }
    if(p.growth>=62)dyn.ellipse(tip,y-h,3,4,0,u32(color));
    if(p.growth>=100){for(let j=0;j<5+i;j++){const a=6.283*j/(5+i);dyn.ellipse(tip+Math.cos(a)*5,y-h+Math.sin(a)*5,4,2.7,a,u32(color));}dyn.circle(tip,y-h,3,u32('#ffbc39'));dyn.px(tip-1,y-h-1,u32('#fffbd1'));}
  });
  if(g.plants.some(p=>p.water>0)){
    const x=life.bugX; for(let i=-3;i<=3;i++){dyn.ellipse(x+i*1.6,191+Math.abs(i)*.48,1.35,3-Math.abs(i)*.32,0,u32(i%2?'#747e91':'#acb6b7'));dyn.px(x+i*1.6,195+(Math.floor(t*7+i)%2),u32('#342628'));}dyn.px(x+life.bugDir*5,192,u32('#201c21'));
    const z=193+Math.sin(t*.18)*62;dyn.ellipse(z,192,6,1.8,0,u32('#dbba73'));dyn.circle(z-1,188,4,u32('#ba6d3b'));dyn.circle(z-1,188,2,u32('#ffcc76'));dyn.px(z-1,188,u32('#80421b'));for(let k=3;k<=5;k+=2)dyn.line(z+k,192,z+k,188,u32('#dbaa71'));
  }
  const v=life.visitor;if(!v)return;
  if(v.kind==='butter'){const p=g.plants.findIndex(q=>q.growth>=100);const x=beds38[Math.max(0,p)][1]+Math.sin(t*1.7)*18,y=125+Math.cos(t*3)*7;for(const f of [-1,1]){dyn.ellipse(x+f*4,y-4,4+Math.sin(t*14)*2,6,f*.52,u32('#ffae4e'));dyn.circle(x+f*4,y+2,3,u32('#eb7246'));dyn.px(x+f*5,y-6,u32('#fff5c4'));}dyn.line(x,y-3,x,y+3,u32('#352733'));}
  else for(let j=0;j<(v.kind==='rain'?52:15);j++){
    const x=16+(j*67)%346+Math.sin(t+j)*5,y=25+(v.kind==='rain'?(j*41+t*94)%164:(j*39)%135+Math.cos(t*1.8+j)*7);
    if(v.kind==='rain')dyn.line(x,y,x-1,y+5,u32('#b4e7ff'));else{dyn.circle(x,y,1.5,u32(v.kind==='fire'?'#fff55b':['#f6baff','#80e5ff','#fff4a8'][j%3]));dyn.px(x,y-1,u32('#ffffff'));}
  }
}
function viewGarden(){
  const g=S.garden,v=life.visitor;
  body.innerHTML=`<section class="lifePanel"><h2>작은 숲</h2><p class="sub">물을 머금은 동안 자라요. 흙이 마르면 잠시 쉬고, 시들지는 않아요.</p>
    ${v?`<div class="encounter"><b>${events38[v.kind]}</b> · ${hints38[v.kind]} <button class="btn" id="welcome38">함께 보기</button></div>`:''}
    <div id="gardenRows">${g.plants.map((p,i)=>`<div class="bed38"><div><b>${beds38[i][0]} · ${plantName(p)}</b><small>성장 ${Math.floor(p.growth)}% · 물 ${Math.ceil(p.water)}%</small><meter value="${p.growth}" max="100"></meter></div><button class="btn" data-water38="${i}" style="--c:#9edcff" ${p.water>=99?'disabled':''}>${p.water>=99?'촉촉해요':'물 주기'}</button></div>`).join('')}</div>
    <p id="gardenNote" class="lmsg" aria-live="polite">${g.soil>0?'비옥한 흙 · 성장 속도 1.65배':g.plants.some(p=>p.water>0)?'공벌레와 달팽이가 나왔어요!':'씨앗에 물을 주면 작은 이웃이 나와요.'}</p>
    <p class="sub">공벌레가 배설물을 치우면 흙이 비옥해져요. 꽃이 피면 나비도 찾아와요. 분무기로 화단을 적셔도 돼요.</p>
    <b>관찰 기록 · ${Object.keys(g.visits).length}/4</b><p class="sub">${Object.entries(events38).map(([k,n])=>n+' '+(g.visits[k]||0)+'회').join(' · ')}<br>공벌레가 청소한 횟수 ${g.cleaned}회</p><button class="btn" id="gardenBack">숲 관찰하기</button></section>`;
  if(v)$('#welcome38').onclick=welcome38;
  $('#gardenBack').onclick=()=>{closeModal();if(cv.clientWidth<560&&S.camZoom!=='off'){life.wide=G.t+16;$('#zoomBtn').textContent='가까이';}};
  for(const b of $$('[data-water38]'))b.onclick=()=>{const i=+b.dataset.water38;water38(i,100);AU.sfx('spray');save();viewGarden();$('#gardenNote').textContent=beds38[i][0]+'에 물을 줬어요. 숲으로 돌아가면 자라요.';};
}
$('#gardenBtn').onclick=()=>{if(!modal.hidden||RP.playing||G.tw||G.drag||G.spraying)return;if(M.sleepy)wakeUp();if(G.mode)setMode(G.mode);AU.init();openModal('garden');};

// v3.9 : 종 도감의 대표 개체와 같은 종의 추가 개체를 분리한다.
const dyes39=['자연색','알비노','멜라닌','파스텔'];
const all39=()=>[...Object.values(S.owned),...S.kin39];
function mark39(r,id){r.sid=id;r.uid ||= ++S.serial39;r.gen ||= 1;r.dye ||= 0;r.bond ||= 0;return r}
function init39(){S.kin39 ||= [];S.serial39 ||= 0;for(const [id,r] of Object.entries(S.owned))mark39(r,id);S.clock39 ||= Date.now();grow39();}
function shade39(sp,r){if(r?.pat)sp={...sp,pat:r.pat};if(!r?.dye||r.shiny&&r.showShiny)return sp;
 const [b,w,e,a]=[null,['#fff8e0','#f4ded9','#e64963','#ffd7c0'],['#38334b','#484460','#ffd47e','#8777ae'],['#eeaad6','#b1edf0','#765488','#ffe0ab']][r.dye];
 return {...sp,dye:r.dye,c:{...sp.c,b,w,e,a,s:dark(b,.29),l:light(b,.27)},n0:null,n1:null,n2:null,n3:null,n4:null};}
function wild39(id,shiny=false){const r=mark39(newRec(id,shiny),id);if(Math.random()<.09)r.dye=pick([1,2,3]);return r}
function discover39(i){grow39();const group=['korea','asia','africa','america'][i],list=SPECIES.filter(s=>s.grp===group&&[/한국/,/동남아|말레이시아|인도네시아|태국/,/아프리카/,/중남미|남아메리카/][i].test(s.region)&&!S.owned[s.id]);if(!list.length){S.tickets++;return '지역 도감 완성 · 무료 알집 +1'}const sp=pick(list),r=wild39(sp.id);if(i===3&&!r.dye)r.dye=pick([1,2,3]);S.owned[sp.id]=r;return sp.ko+' 발견! '+dyes39[r.dye]+' · 사육장에 입주했어요.'}
function grow39(){const now=Date.now(),n=Math.min(20,Math.floor((now-S.clock39)/15000));if(n<1)return;S.clock39=now-(now-S.clock39)%15000;
 for(const r of all39()){if(r===rec()||r.stage===4)continue;for(let k=0;k<n;k++){if(r.full<15||r.hyd<15)break;r.full-=2;r.hyd-=2;if(r.stage<4){r.xp+=4;if(r.xp>=STAGES[r.stage].need){r.stage++;r.xp=0;if(r.stage===4)break}}}}}
function room39(id,other){grow39();const old=rec(),keys=['theme','decor','decorX','objs','garden','layT'];old.room=Object.fromEntries(keys.map(k=>[k,S[k]]));old.room.visit=life.visitor;
 if(other){const i=S.kin39.indexOf(other);if(i>=0){S.kin39[i]=S.owned[id];S.owned[id]=other}}
 const next=S.owned[id],room=next.room||{theme:'forest',decor:{},decorX:{},objs:[],garden:null,layT:0};for(const k of keys)S[k]=room[k];delete next.room;life.visitor=room.visit||null;life.bugTo=null;G.fx=[];G.drops=[];G.vis=[];G.glassDrops=[];G.frassQ=[];G.amb=null;G.mode=null;G.foodSel=null;}
const tabs39=tab=>`<div class="tabs t39">${[['home','사육장'],['breed','번식실'],['map','탐험 지도']].map(([k,t])=>`<button data-go39="${k}" class="${tab===k?'on':''}">${t}</button>`).join('')}</div>`;
const face39=r=>portrait(shade39(SPECIES_BY_ID[r.sid],r),{stage:r.stage,shiny:r.shiny&&r.showShiny});
const find39=id=>all39().find(r=>r.uid===+id);
function home39(){grow39();const list=all39().sort((a,b)=>(b===rec())-(a===rec())||a.uid-b.uid);
 body.innerHTML=`<div class="lifePanel">${tabs39('home')}<h2>나의 사육장 · ${list.length}</h2><p class="sub">다른 방에서도 15초마다 자라요. 배부름이나 물이 15 미만이면 성장을 쉬어요. 배경과 화단은 방마다 달라요.</p>
 ${list.length===1?'<button class="btn" data-go39="map">탐험으로 두 번째 친구 만나기</button>':''}<div class="rooms39">${list.map(r=>`<article class="room39 ${r===rec()?'here39':''}"><div class="window39" style="background-image:url(${themePreview(r===rec()?S.theme:r.room?.theme||'forest')})"><img class="px" src="${face39(r)}" alt=""><span>${r===rec()?'현재 방':'#'+r.uid}</span></div><b>${esc(r.name)}</b><small>${SPECIES_BY_ID[r.sid].ko} · ${STAGES[r.stage].short}</small><small>${r.gen}세대 · ${look40(r)}${r.shiny?' · 반짝':''}</small>${r.parents?`<small>부모 ${esc(r.parents.join(' × '))}</small>`:''}<small>배 ${Math.ceil(r.full)} · 물 ${Math.ceil(r.hyd)}</small><progress value="${r.stage===4?1:r.xp}" max="${r.stage===4?1:STAGES[r.stage].need}"></progress><button class="btn" data-visit39="${r.uid}">${r===rec()?'돌아가기':'이 방으로'}</button></article>`).join('')}</div></div>`;}
let pair39=[];
function breed39(note=''){const adults=all39().filter(r=>r.stage===4),egg=S.egg39;pair39=pair39.filter(id=>adults.some(r=>r.uid===id));const [a,b]=pair39.map(find39),left=egg?Math.max(0,Math.ceil((egg.end-Date.now())/1000)):0;
 body.innerHTML=`<div class="lifePanel">${tabs39('breed')}<h2>숲속 번식실</h2><div class="lmsg">${note||'성충 둘을 골라 알집을 만들어요. 게임 속 2세는 부모 중 한쪽의 종과 성격을 각각 물려받아요. 색은 부모 중 한쪽을 따르며 12% 확률로 새 변이가 나타나요.'}</div>${egg?`<div class="nest39"><b>${esc(egg.child.parents.join(' × '))}</b><p>나뭇잎 아래에서 알집이 자라고 있어요.</p><button class="btn" id="hatch39" ${left?'disabled':''}>${left?left+'초 뒤 부화':'알집 깨우기'}</button></div>`:`<p class="sub">성충 ${adults.length}마리 · 부화 30초 · 부모마다 배부름과 물 30 이상 필요 (각 15 소모)</p><div class="rooms39">${adults.map(r=>`<button class="room39 ${pair39.includes(r.uid)?'here39':''}" data-pair39="${r.uid}"><img class="px" width="86" src="${face39(r)}" alt=""><b>${pair39.includes(r.uid)?'선택 · ':''}${esc(r.name)} #${r.uid}</b><small>${look40(r)} · ${PERS[r.pers]?.ko||'관찰 중'}</small><small>배 ${Math.floor(r.full)} · 물 ${Math.floor(r.hyd)}</small></button>`).join('')}</div><div class="row"><button class="btn" data-go39="home">사육장 보기</button><button class="btn" id="lay39" ${a&&b?'':'disabled'}>알집 만들기 (${pair39.length}/2)</button></div>`}<p class="cozy40"><b>무늬 도감 ${Object.keys(S.pat40||{}).length}/4</b><span>${[1,2,3,4].map(k=>S.pat40&&S.pat40[k]?PATS40[k]:'???').join(' · ')} · 번식으로만 태어나요. 서로 다른 무늬끼리 만나면 특별한 무늬가 나올 수 있어요.</span></p><p class="sub">희귀색 · 알비노 / 멜라닌 / 파스텔<br>새 종 발견 시 9% 확률. 남미 첫 탐험에서 새로 만나는 친구는 희귀색이에요.</p></div>`;
 if(left){const btn=$('#hatch39');setTimeout(()=>{if(btn.isConnected&&!modal.hidden)breed39()},1000)}
}
function lay39(){const [a,b]=pair39.map(find39);if(!a||!b||a===b||S.egg39||a.stage!==4||b.stage!==4)return;
 if(Math.min(a.full,b.full,a.hyd,b.hyd)<30)return breed39('선택한 부모에게 먹이와 물을 먼저 주세요.');
 const base=pick([a,b]),c=mark39(newRec(base.sid,false),base.sid);c.gen=Math.max(a.gen,b.gen)+1;c.parents=[a,b].map(r=>r.name+' #'+r.uid);c.name='새싹'+c.uid;c.pers=pick([a,b]).pers;c.dye=Math.random()<.12?pick([1,2,3]):pick([a,b]).dye;c.pat=childPat40(a,b,c.gen);
 for(const r of [a,b]){r.full-=15;r.hyd-=15}S.egg39={child:c,end:Date.now()+30000};pair39=[];save();hud();AU.sfx('heart');breed39('알집이 생겼어요! 다른 방을 둘러봐도 괜찮아요.')}
function hatch39(){if(!S.egg39||Date.now()<S.egg39.end)return;grow39();const c=S.egg39.child;S.kin39.push(c);delete S.egg39;if(c.pat)(S.pat40||={})[c.pat]=1;save();AU.sfx('hatch');home39();$('.rooms39').insertAdjacentHTML('beforebegin',`<div class="bed38"><img width="74" class="px" src="${face39(c)}" alt=""><div><b>${c.name} 탄생!</b><small>${c.gen}세대 · ${look40(c)} · ${PERS[c.pers]?.ko}</small></div><button class="btn" data-visit39="${c.uid}">만나기</button></div>`);domConfetti(34)}
body.addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn||btn.disabled||modalKind!=='world')return;const d=btn.dataset;
 if(d.go39){AU.sfx('click');({home:home39,breed:breed39,map:map39})[d.go39]();modal.querySelector('.sheet').scrollTop=0}
 if(d.visit39){const r=find39(d.visit39);if(!r)return;if(r!==rec())activate(r.sid,r);closeModal()}
 if(d.pair39){const i=+d.pair39;pair39=pair39.includes(i)?pair39.filter(x=>x!==i):[...pair39.slice(-1),i];breed39()}
 if(btn.id==='lay39')lay39();if(btn.id==='hatch39')hatch39();});
$('#world39').onclick=()=>{if(!modal.hidden||RP.playing||G.tw||G.drag||G.spraying)return;if(['molt','premolt','eat','lay'].includes(M.state))return toast('지금은 바빠요. 잠시 뒤에 열어 주세요.');if(G.mode)setMode(G.mode);AU.init();openModal('world')};

function map39(){
  const a=atlas40(), n=a.counts;
  const zones=['한국 풀밭','동남아 우림','아프리카 초원','남미 밀림'],bugs=['무당벌레','나비','꿀벌','잠자리'],pins=[[125,24],[115,49],[79,55],[45,65]],colors=['#ff6759','#e999ff','#ffca39','#6feaff'];
  const sprites=[['...##...','..####..','.##11##.','#11##11#','#1####1#','#11##11#','.######.'],['#......#','#1#..#1#','#11##11#','.1####1.','..1##1..','.#1##1#.','..#..#..'],['..22.22.','.222222.','..####..','.#1#1##.','#11#1###','.#####..'],['...##...','22.##.22','.221122.','..1##1..','.22##22.','22.11.22','...##...','...##...']];
  let zone=-1, board=[],found=new Set(),miss=0;
  const open=i=>!i||n[i-1]>0;
  function render(note=''){
    const home=zone<0, count=n.filter(Boolean).length;
    body.innerHTML='<div class="lifePanel">'+tabs39('map')+`<h2>${home?'세계 곤충 탐험':zones[zone]}</h2>
      <p class="lmsg" aria-live="polite" id="atlasNote">${home?(note||(count===4?'지역마다 하루 한 번 사마귀 흔적을 찾을 수 있어요. 흔적 5개면 새 친구를 만나요!':'번호를 눌러 탐험해요. 지역마다 놀이가 달라요. 첫 풀밭 탐험 성공 시 무료 알집 1개!')):bugs[zone]+' 세 마리를 찾아 눌러요 · 0/3'}</p>
      <div style="position:relative;border:3px solid var(--ink);border-radius:9px;overflow:hidden"><canvas width="160" height="96" style="border:0;border-radius:0;touch-action:pan-y;cursor:default" aria-hidden="true"></canvas><div id="atlasKeys" style="position:absolute;inset:0"></div></div>
      ${home?`<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:9px 0">${zones.map((z,i)=>`<button class="btn" style="--c:${n[i]?'#b9ec91':open(i)?'#ffda73':'#ddd5c2'};font-size:13px;padding:4px" data-zone39="${i}" ${open(i)?'':'disabled'}><span style="display:block">${i+1}. ${z}${open(i)?'':' 잠김'}</span><small style="color:#4a3c2c">${!open(i)?'앞 지역을 먼저 탐험해요':n[i]?'★'.repeat(a.best[i]||1)+' 흔적 '+a.trace[i]+'/5'+(a.day[i]===day40()?' · 오늘 완료':''):GAME40[i]}</small></button>`).join('')}</div><b>관찰 기록 · ${count}/4</b><p class="sub">${bugs.map((b,i)=>n[i]?b+' '+n[i]*3+'마리':'미발견').join(' · ')}</p>`:'<div class="row" style="margin-top:8px"><button class="btn" id="back39">지도 보기</button><button class="btn" id="hint39" style="--c:#ffdc8a">힌트</button></div>'}</div>`;
    const keys=body.querySelector('#atlasKeys'), c=keys.previousElementSibling.getContext('2d'), msg=body.querySelector('#atlasNote');
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)}
    function oval(x,y,w,h,col){for(let j=-h;j<=h;j++){let r=Math.round(w*Math.sqrt(1-j*j/(h*h)));rect(x-r,y+j,2*r+1,1,col)}}
    function key(x,y,w,h,label,fn){let b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.style.cssText=`position:absolute;left:${x/1.6}%;top:${y/0.96}%;width:${w/1.6}%;height:${h/0.96}%;background:transparent;border:0;padding:0;min-width:0;min-height:0;cursor:pointer`;b.onclick=fn;keys.appendChild(b);return b}
    let seed=48;const rand=max=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*max);
    if(home){
      for(let y=0;y<96;y++)rect(0,y,160,1,['#529ccc','#68badb','#83d6e0','#68badb','#529ccc'][Math.floor(y/20)]);
      for(let i=0;i<145;i++)rect(rand(160),rand(96),2+rand(5),1,'#bdf6ed');
      const land=[[22,21,20,10],[26,30,12,10],[32,39,6,7],[36,46,4,5],[43,55,12,9],[44,64,8,10],[41,74,4,9],[52,10,7,6],[76,26,11,8],[80,45,16,12],[84,57,9,13],[105,21,30,12],[118,29,10,10],[96,34,15,7],[103,40,5,7],[115,44,4,8],[124,51,6,3],[136,67,12,8],[97,66,2,4],[68,18,3,5]];
      for(const [r,dy,col] of [[2,2,'#317b92'],[2,0,'#fff0ae'],[0,0,'#69b361'],[-2,-1,'#a6d965']])for(const [x,y,w,h] of land)oval(x,y,w+r,h+r,col);
      oval(79,42,13,5,'#f6ca68');
      for(const [x,y] of [[19,19],[23,23],[26,26],[92,24],[99,26],[106,24],[41,60],[41,68]])for(let k=0;k<6;k++)rect(x-k,y+k,k*2+1,1,k<2?'#fff9de':'#a67a5d');
      for(let i=1;i<4;i++){const [x,y]=pins[i-1],[u,v]=pins[i];for(let t=0;t<1;t+=.13)rect(x+(u-x)*t,y+(v-y)*t-5*Math.sin(t*Math.PI),2,2,'#384958')}
      function start(i){if(!open(i)||zone!==-1)return;if(i){zone=i;play40(i,sprites,colors,m=>{const x=finish40(i,m);zone=-1;render(x)},()=>{zone=-1;render()});return}zone=i;found.clear();miss=0;board=Array.from({length:12},(_,k)=>(i+Math.floor(k/3))%4);for(let k=11;k;k--){let j=Math.floor(Math.random()*(k+1));[board[k],board[j]]=[board[j],board[k]]}render()}
      pins.forEach(([x,y],i)=>{let b=key(x-10,y-10,20,20,zones[i],()=>start(i));b.disabled=!open(i);b.textContent=i+1;b.style.cssText+=`;border:2px solid #353425;border-radius:50%;font:bold 15px sans-serif;color:#312819;background:${n[i]?'#baff80':open(i)?'#ffdc62':'#cacac3'};box-shadow:0 3px #374654`});
      body.querySelectorAll('[data-zone39]').forEach(b=>b.onclick=()=>start(+b.dataset.zone39));return;
    }
    c.imageSmoothingEnabled=false;c.drawImage(scenery40(0),0,0,160,96);
    const targets=[];
    board.forEach((id,k)=>{
      const x=k%4*40+20,y=Math.floor(k/4)*32+16;
      oval(x,y+2,14,10,'#1d3a2466');oval(x,y,14,10,'#6fae4a');oval(x-1,y-1,12,8,'#93cc5e');rect(x-12,y,25,1,'#d4f0a0');
      sprites[id].forEach((row,j)=>[...row].forEach((v,l)=>{if(v!=='.')rect(x-8+l*2,y-8+j*2,2,2,v==='#'?'#30293b':v==='1'?colors[id]:'#efffff')}));
      const b=key(x-20,y-16,40,32,bugs[id]+' '+(k+1),()=>{
        if(!keys.isConnected||found.has(k))return;
        if(id!==zone){miss++;msg.textContent=bugs[id]+'예요! '+bugs[zone]+' 찾기 · '+found.size+'/3'+(miss>=2?' (힌트를 눌러 보세요)':'');return}
        found.add(k);b.disabled=true;b.style.background='#fff9';b.textContent='✓';b.style.color='#155638';b.style.fontSize='22px';msg.textContent=bugs[id]+' 발견! · '+found.size+'/3';
        if(found.size!==3)return;
        const i=zone;setTimeout(()=>{if(!keys.isConnected)return;const x=finish40(i,miss);zone=-1;render(x)},700);
      });if(id===zone)targets.push([k,b]);
    });
    body.querySelector('#hint39').onclick=()=>{const t=targets.find(([k])=>!found.has(k));if(t)t[1].style.boxShadow='inset 0 0 0 4px #ffed42'};
    body.querySelector('#back39').onclick=()=>{zone=-1;render()};
  }
  render();
}

// ============ v4.0 · 살아 있는 숲 ============
// ---------- 계절 (기본 숲에만. 보상·기간 한정 없음, 도움말에서 고를 수 있어요) ----------
const SEASONS40 = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
function season40() { if (SEASONS40[S.season40]) return S.season40; const m = new Date().getMonth(); return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'; }
function applySeason40() { const v = season40(); if (SEASON !== v) { SEASON = v; G.amb = null; } }
function air40(theme) { const t = themeInfo(theme); if (theme !== 'forest') return t; return { ...t, snow: SEASON === 'winter', leaves: { autumn: ['#e8582a', '#f0a030', '#c83a1a'], spring: ['#ffd3e2', '#ffb4cf', '#a6d863'] }[SEASON] }; }
function grass40(list) {
  const c = S.theme === 'forest' && { autumn: ['#8a5a28', '#c98a34', '#f0c060'], winter: ['#5f8a7a', '#a8c8c0', '#ffffff'] }[SEASON];
  if (c) for (const g of list) { g.base = u32(c[0]); g.mid = u32(c[1]); g.tip = u32(c[2]); }
  return list;
}

// ---------- 장식마다 하는 행동 ----------
const DEC40 = { // id: [행동, 이름, 한 줄 설명]
  corkhide: ['hide', '코르크 뒤 빼꼼', '은신처에 몸을 숨기고 밖을 살펴요.'], coconut: ['hide', '코코넛 집 낮잠', '둥근 집 안에서는 마음이 놓여요.'], slatecave: ['hide', '동굴 숨바꼭질', '시원한 돌 틈에 쏙 숨어요.'], leafpile: ['hide', '낙엽 이불', '낙엽 속에 숨으면 아무도 못 찾아요.'],
  rocks: ['climb', '조약돌 전망대', '조금만 높아도 멀리까지 보여요.'], stump: ['climb', '그루터기 정상', '높은 곳에서 숲을 내려다봐요.'], bridge: ['climb', '다리 위 산책', '다리 한가운데서 두리번거려요.'], logbridge: ['climb', '통나무 망보기', '통나무 위에서 먹이를 기다려요.'], driftwood: ['climb', '유목 오르기', '울퉁불퉁한 나무는 발톱으로 잡기 좋아요.'], fossil: ['climb', '화석 위 명상', '아주 오래된 친구 위에 올라섰어요.'],
  pond: ['drink', '물그릇 한 모금', '분무기 없이도 스스로 물을 마셔요.'], waterfall: ['drink', '폭포 물맛', '튀는 물방울을 핥아 마셔요.'], bromeliad: ['drink', '잎 우물', '브로멜리아드는 잎 사이에 빗물을 모아요.'],
  flowers: ['ambush', '들꽃 매복', '꽃 옆에서 기다리면 벌레가 찾아와요.'], mosspond: ['ambush', '이끼 꽃밭 매복', '작은 꽃 사이에 꼼짝 않고 숨어요.'], orchidplant: ['ambush', '난초 흉내', '난초 곁에서 꽃인 척해요.'], orchidcork: ['ambush', '착생 난초 매복', '높은 꽃 아래에서 때를 기다려요.'], clover: ['ambush', '클로버 매복', '클로버 꽃에는 작은 벌레가 자주 들러요.'],
  moss: ['nap', '폭신한 낮잠', '촉촉한 이끼는 최고의 침대예요.'], lichen: ['nap', '지의류 쉼터', '알록달록한 바닥에서 쉬어요.'], fern: ['nap', '고사리 그늘', '큰 잎 아래는 시원해요.'],
  pampas: ['sway', '억새 춤', '억새를 따라 흔들흔들해요.'], airplant: ['sway', '틸란드시아 흉내', '가느다란 잎처럼 몸을 흔들어요.'], ivy: ['sway', '아이비 그네', '늘어진 덩굴에 맞춰 흔들려요.'], pothos: ['sway', '덩굴 바람 타기', '잎이 흔들리면 함께 흔들려요.'],
  agate: ['gaze', '무지개 돌 구경', '반짝이는 줄무늬를 한참 들여다봐요.'], mushroom: ['gaze', '버섯 불빛 구경', '은은한 빛이 신기해요.'], lights: ['gaze', '반딧불 조명 구경', '고개를 들어 불빛을 세어 봐요.'], cactus: ['gaze', '가시 탐구', '가까이 가서 가시를 살펴봐요.'], succulent: ['gaze', '통통한 잎 구경', '동글동글한 잎을 들여다봐요.'],
};
const KIND40 = { hide: ['숨는 중', 9], climb: ['높은 곳에서 망보는 중', 9], drink: ['스스로 물 마시는 중', 5], ambush: ['꽃 옆에서 매복 중', 10], nap: ['폭신하게 쉬는 중', 10], sway: ['잎을 따라 흔들흔들', 7], gaze: ['신기하게 구경하는 중', 6] };
const PERS40 = { bold: ['climb', 'gaze'], shy: ['hide', 'nap'], glutton: ['ambush', 'drink'], curious: ['gaze', 'climb'], lazy: ['nap', 'hide'] };
const LIKE40 = { flower: ['flowers', 'orchidplant', 'orchidcork', 'mosspond'], leaf: ['leafpile', 'fern', 'ivy', 'pothos'], ghost: ['leafpile', 'driftwood', 'ivy', 'corkhide'], violin: ['pampas', 'airplant', 'driftwood', 'bridge'], stick: ['pampas', 'airplant', 'logbridge', 'driftwood'], cone: ['airplant', 'pampas', 'bromeliad', 'cactus'], bark: ['stump', 'corkhide', 'lichen', 'logbridge'], ground: ['rocks', 'cactus', 'fossil', 'slatecave'], ant: ['clover', 'moss', 'coconut', 'leafpile'], boxer: ['mushroom', 'stump', 'moss', 'coconut'], shield: ['bromeliad', 'fern', 'pothos', 'waterfall'], slim: ['fern', 'bridge', 'pond', 'flowers'], broad: ['ivy', 'rocks', 'pond', 'agate'], small: ['clover', 'succulent', 'lichen', 'moss'] };
const favs40 = sp => { const a = [...(LIKE40[sp.shape] || LIKE40.slim)], r = rng(hashStr(sp.id + 'like')); for (let i = 3; i; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a.slice(0, 3); };
const knownFav40 = id => (S.fav40 && S.fav40[id]) || [];
const favOn40 = () => favs40(spec()).filter(id => S.decor[id]).length;
function comfort40() { const t = THEMES.find(x => x.id === S.theme), h = spec().hab === 'grass' ? 'forest' : spec().hab; return favOn40() + (t && t.hab === h ? 1 : 0); }
const hearts40 = n => '♥'.repeat(n) + '♡'.repeat(4 - n);
// 장식의 실제 윗면 높이 (투명 칸은 빼고)
const TOP40 = {};
function topOf40(id) {
  if (TOP40[id] !== undefined) return TOP40[id];
  const r = SPRITE_RECTS[DECOR_DEF[id].spr]; if (!r || !ART.pix) return 8;
  const hs = []; for (let i = Math.floor(r[2] * 0.3); i < r[2] * 0.7; i++) for (let j = 0; j < r[3]; j++) if (ART.pix[(r[1] + j) * ART.w + r[0] + i] >>> 24) { hs.push(j); break; }
  hs.sort((a, b) => a - b); return (TOP40[id] = hs.length ? hs[hs.length >> 1] : 0);
}
function spot40(id) {
  const kind = DEC40[id][0], half = mSize() * 0.3;
  if (id === 'orchidplant') return { s: 1, t: 188, x: 246, y: 110 };
  if (id === 'lights') return { s: 1, t: SURF[1].len * 0.55, x: 210, y: 18 };
  const r = decorRect(id, S.decorX); if (!r) return null;
  const at = DECOR_DEF[id].at;
  if (at === 'top' || at === 'wall') { const x = clamp(r.cx, SURF[1].x0 + 30, SURF[1].x1 - 14); return { s: 1, t: (x - SURF[1].x0) / SURF[1].dx, x: r.cx, y: r.y + r.h * 0.6 }; }
  const L = SURF[0].len, lift = kind === 'climb' ? clamp(FLOOR - r.y - topOf40(id) - 1, 0, 34) : 0;
  if (kind === 'hide' || kind === 'climb' || kind === 'nap') return { s: 0, t: clamp(r.cx - 16, 6, L - 6), x: r.cx, y: r.y, lift, w: r.w };
  const side = r.cx > SW - 60 ? -1 : r.cx < 60 ? 1 : (M.surf === 0 && M.t + 16 < r.cx) || (M.surf === 1 && r.cx > 120) ? -1 : 1;
  return { s: 0, t: clamp(r.cx + side * (r.w * 0.42 + half) - 16, 6, L - 6), x: r.cx, y: r.y + r.h * 0.5, face: -side };
}
const decors40 = () => Object.keys(DEC40).filter(id => S.decor[id] && (id !== M.lastDec40));
function pickDecor40() {
  if (M.wantDec40 && S.decor[M.wantDec40]) { const id = M.wantDec40; M.wantDec40 = null; return id; }
  const L = decors40(), fav = favs40(spec()), like = PERS40[rec().pers] || [];
  const w = L.map(id => (fav.includes(id) ? 2.6 : 1) * (like.includes(DEC40[id][0]) ? 2 : 1) * (S.deco40 && S.deco40[id] ? 1 : 2) * (DEC40[id][0] === 'drink' && rec().hyd < 60 ? 3 : 1));
  let k = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < L.length; i++) { k -= w[i]; if (k <= 0) return L[i]; }
  return L[0];
}
function startDecor40(id) {
  const sp = id && spot40(id); if (!sp) { setState('idle'); return; }
  M.lastDec40 = id; M.d40 = { id, sp, kind: DEC40[id][0], noted: false }; M.arrived = 0; setState('decor40');
}
function noteDecor40(id) {
  const r = rec(), sp = spec(), fav = favs40(sp).includes(id); S.deco40 ||= {}; S.fav40 ||= {};
  const first = !S.deco40[id]; S.deco40[id] = (S.deco40[id] || 0) + 1;
  r.joy = clamp(r.joy + (fav ? 20 : 9), 0, 40); mission('decor', 1);
  const newFav = fav && !knownFav40(sp.id).includes(id);
  if (newFav) { (S.fav40[sp.id] ||= []).push(id); fxGlow(M.head.x, M.head.y, 14, ['#ff8ab0', '#ffd0e0', '#ffffff'], 30, 1); spawnHearts(3, Math.round(6 * coinMult()), M.head.x, M.head.y); bond('decor', 3, 20); say('여기 최고야!', 2); }
  else if (fav) { spawnHearts(1, Math.round(3 * coinMult()), M.head.x, M.head.y); }
  if (first) addCoins(8, M.head.x, M.head.y - 12);
  if (first || newFav) { const D = DEC40[id], n = Object.keys(S.deco40).length; AU.sfx('buy'); setTimeout(() => toast(newFav ? `<b>취향 발견 ♥</b> ${esc(sp.ko)}는 ${j(DECOR.find(d => d.id === id).ko, '을/를')} 좋아해요! 놓아두면 동전을 5% 더 받아요` : `<b>장식 관찰 ${n}/30</b> · 「${D[1]}」<br>${D[2]}`, 'big', 4600), 400); }
  goal('decor'); save();
}
function updateDecor40(dt, want) { // 상태 하나로 일곱 가지 행동을 처리해요. want: 자세 목표값
  const D = M.d40, r = rec();
  if (!D || !S.decor[D.id]) { M.wantDec40 = null; setState('idle'); return; }
  if (M.restT <= 0 && ((targetPrey() && r.full < fullCap()) || (G.drops.length && r.hyd < 60)) || G.tw) { setState('idle'); return; }
  if (!M.arrived) {
    if (stepMove(D.sp.s, D.sp.t, dt, 1.1)) { M.arrived = M.st || 0.01; M.walking = false; if (D.sp.face) M.flip = D.sp.face; }
    else if (M.st > 34) setState('idle');
    return;
  }
  M.walking = false;
  const t = M.st - M.arrived, dur = KIND40[D.kind][1];
  if (D.kind === 'hide') { want.rest = t < dur - 2.4 ? 1 : 0; want.alert = t < dur - 2.4 ? 0 : 1; want.turn = t > dur - 2.4 ? 1 : 0; M.hide40 = D.id; if (t > dur - 2.4 && !D.said) { D.said = 1; say(pick(['까꿍!', '(빼꼼)', '못 찾았지?']), 1.8); } }
  else if (D.kind === 'climb') { M.liftTo40 = D.sp.lift; want.alert = 1; M.headAng += ((RM ? -0.3 : -0.3 + Math.sin(t * 1.6) * 0.34) - M.headAng) * Math.min(1, dt * 4); if (t > dur * 0.5 && !D.said) { D.said = 1; if (!RM) M.flip = -M.flip; say(pick(['와, 높다!', '다 보인다!', '내 자리야']), 1.6); } }
  else if (D.kind === 'drink') { want.drink = 1; r.hyd = clamp(r.hyd + dt * 6, 0, 100); if (!RM && Math.random() < dt * 2) fxRipple(M.head.x + M.flip * 3, D.sp.y + 3, 4, '#c8ecff'); }
  else if (D.kind === 'ambush') {
    want.alert = 0.45; want.rest = 0.5; if (!RM) M.sway = Math.sin(t * 1.8) * 0.8;
    if (!D.bug && t > 2) { D.bug = 1; if (!night && G.vis.length < 2) { const v = spawnVisitor('butterfly'); v.wx = D.sp.x; v.wy = D.sp.y - 6; v.wT = 6; v.toLand = true; } }
    if (!D.food && t > dur * 0.75) { D.food = 1; const p = PREY_BY_ID.fruitfly; if (Math.random() < 0.5 && r.full < fullCap() - 8 && G.prey.length < 4) { G.prey.push({ type: p.id, x: clamp(M.head.x + M.flip * 34, 14, SW - 14), y: M.head.y - 16, vx: 0, vy: 6, move: p.move, t: 0, age: 0, flip: -M.flip, onFloor: false, jumpT: 2, lure: 0.5, guide: false, first: false, wx: 0, wy: 0, rest: 0 }); toast('꽃 냄새에 <b>초파리</b>가 날아왔어요. 기다린 보람이 있네요!', 'tip', 2800); } }
  }
  else if (D.kind === 'nap') { want.rest = 1; M.headAng += (0.5 - M.headAng) * Math.min(1, dt * 3); if (!RM && t > 2) { M.zT = (M.zT || 0) - dt; if (M.zT <= 0) { M.zT = 2.2; G.fx.push({ k: 'text', x: M.head.x + M.flip * 3, y: M.head.y - 5, vy: -7, life: 1.3, text: 'z', color: '#eef6ff' }); } } }
  else if (D.kind === 'sway') { want.alert = 0.3; if (!RM) { M.sway = Math.sin(t * 2.4) * 2.2; M.tilt = Math.sin(t * 2.4) * 0.05; } }
  else if (D.kind === 'gaze') { lookAt(D.sp.x, D.sp.y, dt); want.alert = 0.8; if (t > 1.5 && !D.said) { D.said = 1; say(pick(['우와...', '이게 뭐지?', '반짝반짝']), 1.6); } }
  if (!D.noted && t > dur * 0.6) { D.noted = true; noteDecor40(D.id); }
  if (M.state === 'decor40' && t > dur) { M.sway = 0; M.tilt = 0; setState('idle'); }
}
// 은신처 뒤에 숨은 모습: 장식 모양만 다시 위에 덮어요 (밤 색도 그대로)
const HIDE40 = document.createElement('canvas');
function drawHide40() {
  if (!M.hide40 || !S.decor[M.hide40]) return;
  const r = decorRect(M.hide40, S.decorX); if (!r) return;
  HIDE40.width = r.w; HIDE40.height = r.h; const x = HIDE40.getContext('2d'); x.imageSmoothingEnabled = false;
  drawSpr(x, DECOR_DEF[M.hide40].spr, 0, 0); x.globalCompositeOperation = 'source-in'; x.drawImage(gradedBg(bgFor(S.theme, S.decor, S.decorX)), -r.x, -r.y);
  ctx.drawImage(HIDE40, r.x, r.y);
}
function drawFront40() { const f = frontLayer(S.theme, night); if (f) ctx.drawImage(f, Math.round(-12 - (CAM.x - (SW - SW / CAM.z) / 2) * 0.09 * (CAM.z > 1.01 ? 1 : 0)), 0); }

// ---------- 번식으로만 나오는 무늬 ----------
const PATS40 = ['', '별무늬', '범무늬', '달무늬', '은하무늬'];
const look40 = r => (r.pat ? PATS40[r.pat] + ' · ' : '') + dyes39[r.dye || 0];
function childPat40(a, b, gen) {
  if (a.pat && b.pat && a.pat !== b.pat && Math.random() < 0.3 || gen >= 4 && Math.random() < 0.08) return 4;
  const p = pick([a, b]).pat || a.pat || b.pat; if (p && Math.random() < 0.6) return p;
  return Math.random() < 0.28 ? pick([1, 2, 3]) : 0;
}

// ---------- 저장 백업 ----------
let noSave40 = false;
function clean40(v) { if (typeof v === 'string') return v.replace(/[<>"`]/g, ''); if (Array.isArray(v)) return v.map(clean40); if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) if (!/^__proto__$|[<>"`]/.test(k)) o[k] = clean40(x); return o; } return v; }
function check40(text) {
  let s; try { s = JSON.parse(text); } catch (e) { return null; }
  if (!s || s.v !== 1 || !s.owned || typeof s.owned !== 'object') return null;
  s = Object.assign(freshState(), clean40(s));
  for (const id of Object.keys(s.owned)) { const r = s.owned[id]; if (!SPECIES_BY_ID[id] || !r || !(r.stage >= 0 && r.stage <= 4)) delete s.owned[id]; }
  s.kin39 = (Array.isArray(s.kin39) ? s.kin39 : []).filter(r => r && SPECIES_BY_ID[r.sid] && r.stage >= 0 && r.stage <= 4);
  if (s.egg39 && !SPECIES_BY_ID[s.egg39.child?.sid]) delete s.egg39;
  { const seen = new Set(), all = [...Object.values(s.owned), ...s.kin39, ...(s.egg39 ? [s.egg39.child] : [])]; let top = Math.max(0, +s.serial39 || 0, ...all.map(r => +r.uid || 0)); for (const r of all) { if (!(+r.uid > 0) || seen.has(+r.uid)) r.uid = ++top; seen.add(+r.uid); } s.serial39 = top; }
  if (!Object.keys(s.owned).length) return null;
  if (!s.owned[s.active]) s.active = Object.keys(s.owned)[0];
  const okT = t => THEMES.some(x => x.id === t); if (!okT(s.theme)) s.theme = 'forest';
  for (const r of [...Object.values(s.owned), ...s.kin39]) if (r.room && !okT(r.room.theme)) r.room.theme = 'forest';
  s.coins = Math.max(0, Math.floor(+s.coins || 0)); s.tickets = Math.max(0, Math.floor(+s.tickets || 0));
  s.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p.src));
  return s;
}
function backup40() {
  return `<h3 class="snd-h">저장 백업</h3><p class="sub">저장은 이 브라우저에만 있어요. 파일로 받아 두면 휴대폰을 바꾸거나 기록을 지워도 되살릴 수 있어요.</p>
   <div class="row"><button class="btn small" id="out40" style="--c:#b9ec91">백업 파일 받기</button><button class="btn small" id="in40" style="--c:#cfe8ff">백업 불러오기</button><input type="file" id="file40" accept=".json,application/json" hidden></div><div id="msg40" class="sub" aria-live="polite"></div>
   <h3 class="snd-h">숲의 계절</h3><div class="row snd-row">${[['auto', '날짜 따라'], ...Object.entries(SEASONS40)].map(([k, t]) => `<button class="btn small" style="--c:${(S.season40 || 'auto') === k ? '#9ae07a' : '#f3e3d0'}" data-season40="${k}">${t}</button>`).join('')}</div><p class="sub">기본 숲 테마의 잎·바람·바닥이 바뀌어요.</p>`;
}
function wireBackup40() {
  const msg = $('#msg40');
  $('#out40').onclick = () => { save(); const d = new Date(), a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.href = u; a.download = `mantis-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); msg.textContent = '백업 파일을 만들었어요. 다운로드 폴더를 확인해 주세요.'; AU.sfx('buy'); };
  $('#in40').onclick = () => $('#file40').click();
  $('#file40').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const s = f.size < 2e7 && check40(await f.text()); if (!s) { msg.textContent = '사마귀 테라리움 백업 파일이 아니에요. 지금 저장은 그대로예요.'; AU.sfx('no'); return; }
    const n = Object.keys(s.owned).length + s.kin39.length;
    msg.innerHTML = `<div class="lmsg">사마귀 <b>${n}마리</b>, 동전 <b>${s.coins}</b>개가 들어 있어요. 지금 저장을 이 파일로 바꿀까요?<div class="row" style="margin-top:8px"><button class="btn small" id="yes40">바꾸기</button><button class="btn small" id="no40" style="--c:#f8d8a0">그만두기</button></div></div>`;
    $('#no40').onclick = () => { msg.textContent = ''; };
    $('#yes40').onclick = () => { try { save(); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); noSave40 = true; location.reload(); } catch (err) { noSave40 = false; save(); msg.textContent = '저장 공간이 부족해서 불러오지 못했어요. 지금 저장은 그대로예요.'; } };
  };
  for (const b of $$('[data-season40]')) b.onclick = () => { S.season40 = b.dataset.season40; applySeason40(); save(); AU.sfx('click'); viewHelp(); modal.querySelector('.sheet').scrollTop = 1e5; const m = $('#msg40'); m && m.scrollIntoView({ block: 'center' }); };
}
// ---------- v4.0: 지역마다 다른 탐험 ----------
const GAME40 = ['숨은 곤충 찾기', '나비 숨은 꽃 맞히기', '날아가는 꿀벌 찍기', '손전등으로 밤 탐험'];
const HOW40 = ['무당벌레 세 마리를 찾아 눌러요', '나비가 숨은 꽃을 눈으로 쫓아가요', '꿀벌이 네모 안에 들어오면 찰칵!', '불빛을 끌어 잠자리를 찾고, 그 위에서 손을 떼요'];
const day40 = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function atlas40() { const a = S.atlas39 ||= { counts: [0, 0, 0, 0] }; a.counts ||= [0, 0, 0, 0]; a.trace ||= [0, 0, 0, 0]; a.best ||= [0, 0, 0, 0]; a.day ||= ['', '', '', '']; return a; }
function finish40(i, miss) { // 첫 완료 보상은 v3.9 그대로. 그다음부터는 하루 한 번 흔적을 찾아요
  const a = atlas40(), first = !a.counts[i], stars = miss === 0 ? 3 : miss <= 2 ? 2 : 1, today = a.day[i] !== day40();
  a.counts[i]++; a.best[i] = Math.max(a.best[i], stars); mission('explore', 1);
  let t = '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' ';
  if (first) { a.day[i] = day40(); if (i === 0) { S.tickets++; t += '무료 알집 +1! '; } t += discover39(i) + (i < 3 ? ' 다음 지역이 열렸어요!' : ' 세계 탐험 완료!'); }
  else if (today) { a.day[i] = day40(); const c = 10 + i * 4 + stars * 3; addCoins(c); a.trace[i]++; t += `동전 +${c}, 사마귀 흔적 ${a.trace[i]}/5.`; if (a.trace[i] >= 5) { a.trace[i] = 0; t += ' 흔적을 따라가니... ' + discover39(i); } }
  else t += '오늘 흔적은 이미 찾았어요. 연습은 언제든 좋아요!';
  AU.sfx(first ? 'legend' : 'buy'); save(); hud(); return t;
}
const VIEW40 = {};
function scenery40(i) { // 탐험 배경: 게임 숲을 그대로 써요
  if (VIEW40[i]) return VIEW40[i];
  const c = document.createElement('canvas'); c.width = 192; c.height = 112; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  if (i === 2) { const p = paintedImg('savanna', () => { delete VIEW40[2]; }); if (p.ready) x.drawImage(p.img, 60, 60, 264, 154, 0, 0, 192, 112); else { x.fillStyle = '#e3b45a'; x.fillRect(0, 0, 192, 112); return c; } }
  else { const B = new PixBuf(SW, SH); drawDeepForest(B, ['summer', 'tropic', '', 'tropic'][i], rng(40 + i)); x.drawImage(B.toCanvas(), 0, 12, 384, 196, 0, 0, 192, 112); if (i === 3) { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#5a6cb0'; x.fillRect(0, 0, 192, 112); } }
  return (VIEW40[i] = c);
}
function play40(i, sprites, colors, done, back) {
  body.innerHTML = '<div class="lifePanel">' + tabs39('map') + `<h2>${GAME40[i]}</h2><p class="lmsg" id="gm40" aria-live="polite">${HOW40[i]}</p><canvas id="gc40" width="192" height="112" style="touch-action:none" aria-label="${GAME40[i]}"></canvas><div class="row" style="margin-top:8px">${i === 1 ? '<button class="btn" data-pk40="0">왼쪽</button><button class="btn" data-pk40="1">가운데</button><button class="btn" data-pk40="2">오른쪽</button>' : i === 2 ? '<button class="btn" id="snap40" style="--c:#ffda73;min-width:140px">찰칵!</button>' : '<button class="btn" id="hint40" style="--c:#ffdc8a">힌트</button>'}<button class="btn" id="back40" style="--c:#f8d8a0">지도 보기</button></div></div>`;
  const c = $('#gc40'), g = c.getContext('2d'), D = new PixBuf(192, 112), D2 = document.createElement('canvas'), msg = $('#gm40'), dx = D2.getContext('2d'); D2.width = 192; D2.height = 112;
  let hit = 0, miss = 0, t = 0, prev = performance.now(), over = false, st = {};
  const bug = (id, x, y, f = 1) => sprites[id].forEach((row, k) => [...row].forEach((v, l) => { if (v !== '.') for (const a of [0, 1]) for (const b of [0, 1]) D.px(x + (l * 2 - 8 + a) * f, y - 7 + k * 2 + b, u32(v === '#' ? '#30293b' : v === '1' ? colors[id] : '#efffff')); }));
  const pos = e => { const r = c.getBoundingClientRect(), b = c.clientLeft; return [(e.clientX - r.left - b) / (r.width - b * 2) * 192, (e.clientY - r.top - b) / (r.height - b * 2) * 112]; };
  const win = () => { over = true; AU.sfx('heart'); setTimeout(() => { if (c.isConnected) done(miss); }, 900); };
  const good = s => { hit++; AU.sfx('coin'); msg.textContent = `${s} · ${hit}/3`; if (hit >= 3) win(); };
  const bad = s => { miss++; AU.sfx('no'); msg.textContent = s; };
  $('#back40').onclick = back;
  if (i === 1) { // 꽃 섞기
    const X = [38, 96, 154], cols = ['#ff7ab0', '#ffc83a', '#b88aff'];
    const round = () => { st = { ph: 'show', t: 0, fl: [0, 1, 2], at: Math.floor(Math.random() * 3), n: 3 + hit * 2, sw: null }; msg.textContent = `나비가 어느 꽃에 숨는지 잘 봐요 · ${hit}/3`; };
    const choose = k => { if (over || st.ph !== 'pick') return; const ok = st.fl[k] === st.at; st.ph = 'open'; st.t = 0; st.k = k; if (ok) { good('맞았어요!'); st.next = 1; } else { bad('아쉬워요! 다시 한번 잘 봐요'); st.next = 1; } };
    for (const b of $$('[data-pk40]')) b.onclick = () => choose(+b.dataset.pk40);
    c.onpointerdown = e => { const [x, y] = pos(e); const k = X.findIndex(v => Math.abs(v - x) < 26); if (k >= 0 && y > 30) choose(k); };
    st.step = 0; round();
    st.draw = null;
    var step = dt => {
      st.t += dt;
      const slot = k => st.sw && st.sw.includes(k) ? (() => { const [a, b] = st.sw, o = k === a ? b : a, q = Math.min(1, st.t / st.d), e = q * q * (3 - 2 * q); return [X[k] + (X[o] - X[k]) * e, 72 + Math.sin(q * Math.PI) * (k === a ? -13 : 11)]; })() : [X[k], 72];
      const open = st.ph === 'show' ? clamp(1.5 - st.t, 0, 1) : st.ph === 'open' ? clamp(st.t * 3, 0, 1) : 0;
      const order = [0, 1, 2].sort((a, b) => slot(a)[1] - slot(b)[1]);
      for (const k of order) { const [x, y] = slot(k), f = st.fl[k], col = cols[f]; B40(D, x, y, col, open); if (st.fl[k] === st.at && open > 0.05) bug(1, x, y - 12 - open * 9 + Math.sin(t * 9) * 1.5); }
      if (st.ph === 'show' && st.t > 1.7) { st.ph = 'mix'; st.t = 0; st.i = 0; st.sw = null; }
      if (st.ph === 'mix') { if (!st.sw) { if (st.i >= st.n) { st.ph = 'pick'; msg.textContent = `나비는 어디 있을까요? · ${hit}/3`; } else { const a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3; st.sw = [a, b]; st.t = 0; st.d = 0.62 - hit * 0.1; } } else if (st.t >= st.d) { const [a, b] = st.sw; [st.fl[a], st.fl[b]] = [st.fl[b], st.fl[a]]; st.sw = null; st.i++; } }
      if (st.ph === 'open' && st.t > 1.5 && !over) round();
    };
  } else if (i === 2) { // 순간 포착
    const spawn = () => { const L = Math.random() < 0.5; st = { x: L ? -14 : 206, y: rand(38, 74), v: (L ? 1 : -1) * (46 + hit * 14), ph: rand(0, 6), cool: 0 }; }; spawn();
    const shot = () => { if (over || st.cool > 0) return; st.flash = 0.18; AU.sfx('shutter'); if (Math.abs(st.x - 96) < 17 && Math.abs(st.by - 56) < 21) { good('찰칵! 잘 찍었어요'); const f = st.flash; spawn(); st.flash = f; st.cool = 0.5; } else { bad('조금 빗나갔어요. 네모 안에 들어올 때!'); st.cool = 0.7; } };
    $('#snap40').onclick = shot; c.onpointerdown = shot;
    var step = dt => {
      st.cool -= dt; st.x += st.v * dt * (0.7 + 0.5 * Math.sin(t * 2.1 + st.ph)); st.by = 56 + Math.sin(t * 2.6 + st.ph) * 17;
      if (st.x < -20 || st.x > 212) spawn();
      bug(2, st.x, st.by + Math.sin(t * 24), Math.sign(st.v)); st.after = () => { const on = Math.abs(st.x - 96) < 17 && Math.abs(st.by - 56) < 21; g.fillStyle = on ? '#b6ff6a' : '#fffbe8'; for (const [x, y, sx, sy] of [[70, 28, 1, 1], [122, 28, -1, 1], [70, 84, 1, -1], [122, 84, -1, -1]]) { g.fillRect(sx > 0 ? x : x - 9, y, 10, 2); g.fillRect(x, sy > 0 ? y : y - 9, 2, 11); } if (st.flash > 0) { st.flash -= dt; g.fillStyle = `rgba(255,255,255,${st.flash * 4})`; g.fillRect(0, 0, 192, 112); } };
    };
  } else { // 손전등
    const spots = []; for (let k = 0; k < 40 && spots.length < 7; k++) { const p = { x: rand(18, 174), y: rand(20, 96) }; if (spots.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 30)) spots.push(p); }
    spots.forEach((p, k) => { p.id = k < 3 ? 3 : (k % 3); }); st = { x: 96, y: 56 };
    const move = e => { [st.x, st.y] = pos(e); };
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); move(e); }; c.onpointermove = move;
    c.onpointerup = e => { move(e); if (over) return; const p = spots.filter(q => !q.got).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0]; if (!p || Math.hypot(p.x - st.x, p.y - st.y) > 15) return; if (p.id === 3) { p.got = true; good('잠자리 발견!'); } else bad('쉿, 다른 친구가 자고 있어요'); };
    $('#hint40').onclick = () => { st.hint = 1.2; miss++; msg.textContent = '반짝이는 날개가 잠깐 보였어요!'; };
    var step = dt => {
      st.hint = Math.max(0, (st.hint || 0) - dt);
      for (const p of spots) bug(p.id, p.x + (p.got ? 0 : Math.sin(t * 2 + p.x) * 1), p.y);
      st.after = () => { if (st.hint > 0) { for (const p of spots) if (p.id === 3 && !p.got) { g.fillStyle = '#aef4ff'; g.fillRect(p.x - 1, p.y - 4, 3, 9); g.fillRect(p.x - 4, p.y - 1, 9, 3); } } for (const p of spots) if (p.got) { g.strokeStyle = '#ffe680'; g.strokeRect(Math.round(p.x) - 10.5, Math.round(p.y) - 9.5, 21, 19); } };
    };
    st.dark = true;
  }
  const loop = ts => {
    if (!c.isConnected || modal.hidden) return;
    const dt = Math.min(0.05, (ts - prev) / 1000); prev = ts; t += dt;
    D.clear(); g.globalCompositeOperation = 'source-over'; g.drawImage(scenery40(i), 0, 0); st.after = null; step(dt); D.outline(); D.toCanvas(D2); g.drawImage(D2, 0, 0);
    if (i === 3) { const R = 27, G2 = g.createRadialGradient(st.x, st.y, 6, st.x, st.y, R); G2.addColorStop(0, 'rgba(6,8,26,0)'); G2.addColorStop(0.72, 'rgba(6,8,26,0.12)'); G2.addColorStop(1, 'rgba(6,8,26,0.93)'); g.fillStyle = G2; g.fillRect(0, 0, 192, 112); }
    if (st.after) st.after();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function B40(D, x, y, col, open) { // 꽃 한 송이 (open 0 닫힘 ~ 1 활짝)
  D.line(x, y + 10, x, 110, u32('#2f6a34')); D.ellipse(x - 6, y + 24, 6, 2.6, 0.5, u32('#4f9a44')); D.ellipse(x + 6, y + 27, 6, 2.6, -0.5, u32('#4f9a44'));
  const w = 7 + open * 8; for (const k of [-1, 1, -0.5, 0.5, 0]) D.ellipse(x + k * w, y - 2 - (1 - Math.abs(k)) * 4 + open * Math.abs(k) * 5, 7, 12 - open * 2, k * (0.35 + open * 0.55), u32(k === 0 ? light(col, 0.2) : Math.abs(k) < 1 ? col : dark(col, 0.18)));
  D.ellipse(x, y + 8, 8, 4, 0, u32('#3f8a3a'));
}

function startGame(isNew) {
  night = sceneNight(); applySeason40();
  if (!S.active || !S.owned[S.active]) { const k = Object.keys(S.owned)[0]; S.active = k; }
  fillMissions();
  resetMantis();initLife();lifeUI();
  // 떠나 있던 시간 반영 (너무 가혹하지 않게)
  const away = Math.min(8 * 3600, (Date.now() - (S.lastSeen || Date.now())) / 1000);
  if (!isNew && away > 120) {
    const r = rec();
    r.full = Math.max(15, r.full - away * 0.05); r.hyd = Math.max(15, r.hyd - away * 0.06); r.clean = Math.max(30, r.clean - away * 0.01);
    // 귀환 장면: 단골 자리에서 졸고 있는 모습부터. 일지 한 줄만 남기고 막지 않아요
    const home = perch(); M.surf = home.s; M.t = home.t; M.sleepy = true; M.sleepT = 40; M.restPose = 1; M.st = 9; M.wanderT = 6;
    const D = awayDiary(away, r);
    render();render();D.photo=diaryShot();
    M.gift = D.gift;
    S.journal = [...(S.journal || []), { t: Date.now(), species:S.active, photo:D.photo, name: r.name, dur: D.dur, lines: D.lines.map(l => `${l.time} · ${l.text}`) }].slice(-20);
    setTimeout(() => {if(rec()===r && M.sleepy) showDiary(D, r)}, 550);
  }
  if (S.goals == null) S.goals = isNew ? 0 : 99; // 기존 저장은 목표 없이
  applyIcons(); hud(); fit(); save(); zoomBtnSync();
  goalUI();
  if (isNew) {
    setTimeout(() => toast(`<b>${esc(j(rec().name, '이/가'))}</b> 태어났어요! 배가 고파 보여요`, 'big', 2600), 300);
    setTimeout(() => { // 곧바로 먹이 들기: 초파리를 골라 두고, 사마귀 앞에 '톡!' 표시
      if (S.tut !== 0 || G.mode || !modal.hidden) return;
      G.foodSel = 'fruitfly'; S.feedMode = 'drop'; setMode('food');
      $('#modeHint').textContent = '반짝이는 곳을 톡! 사마귀 바로 앞에 초파리를 넣어요';
    }, 1500);
  }
  if (!started) { started = true; requestAnimationFrame(frame); }
}

{ // 안내 문구는 바뀐 직후에만 또렷하고, 3초 뒤 옅어져요 (관찰을 가리지 않게)
  const mh = $('#modeHint'); let lastHint = '', hintT = 0;
  new MutationObserver(() => { const t = mh.textContent; if (t === lastHint) return; lastHint = t; mh.classList.remove('faded'); clearTimeout(hintT); hintT = setTimeout(() => mh.classList.add('faded'), 3200); }).observe(mh, { childList: true, characterData: true, subtree: true });
}
$('#zoomBtn').addEventListener('click', () => { AU.init(); AU.sfx('click'); if(life.wide>G.t){life.wide=0;S.camZoom='auto';}else S.camZoom = S.camZoom === 'off' ? 'auto' : 'off'; zoomBtnSync(); save(); });
window.__dbg = { G, CAM, RP, startDecor40: id => startDecor40(id), favs40: () => favs40(spec()), check40: t => check40(t), childPat40, finish40,  get M() { return M; }, get S() { return S; }, setNight: v => { night = v; }, activate, handFrame: () => handFrame(), useHand: () => useHand(), AU, MUS, FLY, spawnVisitor: k => spawnVisitor(k), startQuiet: q => startQuiet(q), activityText: () => activityText() };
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
document.addEventListener('visibilitychange', () => { AU.vis(); if (document.visibilityState === 'hidden') { if (G.tw) twCancel();   if (started && S && S.active) save(); } });
}
