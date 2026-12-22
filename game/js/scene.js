// ===== 테라리움 배경/장식 그리기 =====
'use strict';

const SW = 384, SH = 216, FLOOR = 194;
// 걷는 면: 0 바닥, 1 나뭇가지(윗면)
const SURF = [
  { x0: 16, y0: FLOOR, x1: 368, y1: FLOOR },
  { x0: 52, y0: FLOOR, x1: 318, y1: 86 },
];
for (const s of SURF) { s.len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0); s.ang = Math.atan2(s.y1 - s.y0, s.x1 - s.x0); s.dx = (s.x1 - s.x0) / s.len; s.dy = (s.y1 - s.y0) / s.len; }
SURF.junction = [52 - 16, 0]; // 바닥 t, 가지 t
function surfPos(i, t) { const s = SURF[i]; return { x: s.x0 + s.dx * t, y: s.y0 + s.dy * t, ang: s.ang }; }
function nearestOnSurf(i, x, y) {
  const s = SURF[i];
  let t = (x - s.x0) * s.dx + (y - s.y0) * s.dy;
  t = Math.max(0, Math.min(s.len, t));
  const p = surfPos(i, t);
  return { t, d: Math.hypot(p.x - x, p.y - y), x: p.x, y: p.y };
}

const THEME_PAL = {
  forest: { top: '#c4e6b4', bot: '#6aa47a', far: '#7fb88a', mid: '#4d8a5e', near: '#3a7048', soil: '#6b4a32', soil2: '#4e3424', soilTop: '#8a6440', leaf: '#4f9a44', leaf2: '#7cc25c', ray: 'rgba(255,250,210,0.13)', bark: '#7a5236' },
  tropic: { top: '#a2dcc4', bot: '#2e7660', far: '#4a9a7a', mid: '#2a6e50', near: '#1e5a3e', soil: '#4a3426', soil2: '#33231a', soilTop: '#5e4230', leaf: '#2f8a3a', leaf2: '#5ab84a', ray: 'rgba(230,255,230,0.12)', bark: '#5e3e2a' },
  flower: { top: '#ffe4ee', bot: '#c6a6e0', far: '#d8b8e8', mid: '#a888c8', near: '#7e9a5a', soil: '#7a5a3a', soil2: '#5a3e28', soilTop: '#94704a', leaf: '#6ab04a', leaf2: '#98d070', ray: 'rgba(255,240,250,0.16)', bark: '#86603e' },
  desert: { top: '#ffeab4', bot: '#f2a868', far: '#eab47a', mid: '#d4925a', near: '#b87a48', soil: '#e2c282', soil2: '#c8a062', soilTop: '#f0d8a0', leaf: '#6e9a4a', leaf2: '#94bc64', ray: 'rgba(255,255,220,0.16)', bark: '#9a7650' },
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// 띠 그라데이션 (Codixel band 아이디어, MIT): 색 띠는 평평하게 칠하고,
// 두 띠가 만나는 얇은 줄(edge px)에만 디더를 넣어요. 화면 전체에 체크무늬가 깔리지 않아 훨씬 깔끔해요.
function ditherGrad(B, x0, y0, x1, y1, cA, cB, steps = 6, edge = 3) {
  const cols = Array.from({ length: steps + 1 }, (_, i) => u32(mix(cA, cB, i / steps)));
  const bandH = (y1 - y0) / steps;
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / bandH, lo = Math.min(steps - 1, Math.floor(t));
    const intoNext = (lo + 1) * bandH - (y - y0); // 다음 띠까지 남은 줄 수
    const fr = intoNext <= edge ? 1 - (intoNext - 0.5) / (edge + 1) : 0; // 경계 근처에서만 0→1
    for (let x = x0; x < x1; x++) {
      const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      B.d[y * B.w + x] = cols[fr > th ? lo + 1 : lo];
    }
  }
}

// 흔들리는 풀 (Codixel grass 아이디어): 자리·높이는 정해 두고, 끝만 바람에 흔들어요
function grassTufts(theme) {
  const r = rng(hashStr(theme + 'grass')), P = THEME_PAL[theme] || THEME_PAL.forest, out = [];
  const base = theme === 'desert' ? '#b8a060' : P.leaf, tip = theme === 'desert' ? '#e8d090' : P.leaf2;
  for (let i = 0; i < 26; i++) {
    const x = 10 + r() * (SW - 20);
    if (x > 226 && x < 250) continue; // 연못 자리 비우기
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) out.push({ x: x + (k - n / 2) * 1.6, h: 4 + r() * 6, lean: (r() - 0.5) * 3, ph: r() * 6.28, base: u32(dark(base, 0.12)), mid: u32(base), tip: u32(tip) });
  }
  return out;
}

// ---------- 받은 픽셀 에셋 (sprites.png 아틀라스 + 그림 배경) ----------
const ART = { img: new Image(), ready: false, pix: null, onready: [] };
ART.load = new Promise(res => {
  ART.img.onload = () => {
    ART.ready = true;
    try { // 픽셀 데이터(장면 속 먹이용). file:// 로 열면 브라우저가 막을 수 있어서 실패해도 괜찮게
      const c = document.createElement('canvas'); c.width = ART.img.width; c.height = ART.img.height;
      const x = c.getContext('2d'); x.drawImage(ART.img, 0, 0);
      ART.pix = new Uint32Array(x.getImageData(0, 0, c.width, c.height).data.buffer); ART.w = c.width;
    } catch (e) { ART.pix = null; }
    BG_CACHE.clear(); ART.onready.forEach(f => f()); res(true);
  };
  ART.img.onerror = () => res(false);
  ART.img.src = 'assets/sprites.png';
});
function sprRect(name) { return ART.ready && SPRITE_RECTS[name]; }
function drawSpr(c, name, x, y, flip = false) {
  const r = sprRect(name); if (!r) return;
  if (flip) { c.save(); c.translate(Math.round(x) + r[2], Math.round(y)); c.scale(-1, 1); c.drawImage(ART.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.restore(); }
  else c.drawImage(ART.img, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]);
}
// HTML에 넣는 스프라이트 (배경 이미지 위치로 잘라서 보여줌: 캔버스 변환 없이 어디서나 동작)
function sprHTML(name, scale = 2, cls = '') {
  const r = SPRITE_RECTS[name]; if (!r) return '';
  return `<i class="spr ${cls}" style="width:${r[2] * scale}px;height:${r[3] * scale}px;background-position:-${r[0] * scale}px -${r[1] * scale}px;background-size:${SPRITE_SHEET_W * scale}px auto"></i>`;
}
const SPRITE_SHEET_W = 320;
// 픽셀 버퍼에 스프라이트 찍기 (사마귀와 같은 외곽선·테두리 빛을 받게)
function blitSpr(B, name, x, y, flip = false) {
  const r = SPRITE_RECTS[name]; if (!r || !ART.pix) return false;
  const [sx, sy, w, h] = r, X = Math.round(x), Y = Math.round(y);
  for (let j = 0; j < h; j++) {
    const yy = Y + j; if (yy < 0 || yy >= B.h) continue;
    for (let i = 0; i < w; i++) {
      const c = ART.pix[(sy + j) * ART.w + sx + (flip ? w - 1 - i : i)];
      if (!(c >>> 24)) continue;
      const xx = X + i; if (xx >= 0 && xx < B.w) B.d[yy * B.w + xx] = c;
    }
  }
  return true;
}
// 기준점(ax,ay) 둘레로 뒤집기·회전해서 찍기 (나뭇가지 위에서 기울어진 손그림 사마귀용)
function blitSprXf(B, name, ax, ay, ox, oy, flip, ang) {
  const r = SPRITE_RECTS[name]; if (!r || !ART.pix) return false;
  const [sx, sy, w, h] = r, c = Math.cos(ang), s = Math.sin(ang), f = flip < 0 ? -1 : 1;
  const R = Math.hypot(Math.max(-ox, ox + w), Math.max(-oy, oy + h)) + 1;
  const x0 = Math.max(0, Math.floor(ax - R)), x1 = Math.min(B.w - 1, Math.ceil(ax + R)), y0 = Math.max(0, Math.floor(ay - R)), y1 = Math.min(B.h - 1, Math.ceil(ay + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - ax, dy = y + 0.5 - ay;
    const lx = (dx * c + dy * s) * f, ly = -dx * s + dy * c; // 회전을 되돌린 뒤 좌우 뒤집기 되돌리기
    const u = Math.floor(lx - ox), v = Math.floor(ly - oy);
    if (u < 0 || v < 0 || u >= w || v >= h) continue;
    const col = ART.pix[(sy + v) * ART.w + sx + u];
    if (col >>> 24) B.d[y * B.w + x] = col;
  }
  return true;
}
function xfPt(ax, ay, p, flip, ang) { const c = Math.cos(ang), s = Math.sin(ang), x = p[0] * (flip < 0 ? -1 : 1), y = p[1]; return { x: ax + x * c - y * s, y: ay + x * s + y * c }; }

// 그림 배경 테마 (받은 테라리움 풍경을 384×216로 줄인 것)
const PAINTED = {};
function paintedImg(theme, onload) {
  let p = PAINTED[theme];
  if (!p) {
    p = PAINTED[theme] = { img: new Image(), ready: false, cbs: [] };
    p.img.onload = () => { p.ready = true; for (const k of [...BG_CACHE.keys()]) if (k.startsWith(theme + '|')) BG_CACHE.delete(k); p.cbs.forEach(f => f()); };
    p.img.src = `assets/bg/${theme}.png`;
  }
  if (onload && !p.ready) p.cbs.push(onload);
  return p;
}

// ---------- 장식 정의: 위치(x)는 꾸미기 > 자리 옮기기로 바꿀 수 있어요 ----------
// at: floor(바닥에 세움) / top(뚜껑에 매달림) / wall(뒤 유리에 붙임, y=아랫변)
const DECOR_DEF = {
  moss: { spr: 'd_moss', x: 112, at: 'floor', dy: 2 }, rocks: { spr: 'd_rocks', x: 300, at: 'floor', dy: 3 },
  fern: { spr: 'd_fern', x: 32, at: 'floor', dy: 2 }, succulent: { spr: 'd_succulent', x: 196, at: 'floor', dy: 2 },
  flowers: { proc: true, x: 340, w: 44, h: 30 }, pond: { spr: 'd_pond', x: 236, at: 'floor', dy: 6 },
  mushroom: { spr: 'd_mushroom', x: 84, at: 'floor', dy: 2, glow: true }, orchidplant: { proc: true, fixed: true }, lights: { proc: true, fixed: true },
  stump: { spr: 'd_stump', x: 348, at: 'floor', dy: 2 }, waterfall: { spr: 'd_waterfall', x: 144, at: 'floor', dy: 4 },
  bridge: { spr: 'd_bridge', x: 268, at: 'floor', dy: 3 }, coconut: { spr: 'd_coconut', x: 176, at: 'floor', dy: 3 },
  corkhide: { spr: 'd_corkhide', x: 62, at: 'floor', dy: 3 }, slatecave: { spr: 'd_slatecave', x: 318, at: 'floor', dy: 3 },
  ivy: { spr: 'd_ivy', x: 352, at: 'top', front: true }, pothos: { spr: 'd_pothos', x: 196, at: 'top' },
  orchidcork: { spr: 'd_orchidcork', x: 26, at: 'wall', y: 128 }, airplant: { spr: 'd_airplant', x: 152, at: 'floor', dy: 2 },
  bromeliad: { spr: 'd_bromeliad', x: 214, at: 'floor', dy: 3 }, cactus: { spr: 'd_cactus', x: 252, at: 'floor', dy: 3 },
  fossil: { spr: 'd_fossil', x: 104, at: 'floor', dy: 3 }, agate: { spr: 'd_agate', x: 330, at: 'floor', dy: 3 },
  driftwood: { spr: 'd_driftwood', x: 44, at: 'floor', dy: 3 }, pampas: { spr: 'd_pampas', x: 300, at: 'floor', dy: 2 },
  leafpile: { spr: 'd_leafpile', x: 190, at: 'floor', dy: 3, front: true }, lichen: { spr: 'd_lichen', x: 232, at: 'floor', dy: 3, front: true },
  clover: { spr: 'd_clover', x: 160, at: 'floor', dy: 3, front: true }, logbridge: { spr: 'd_logbridge', x: 122, at: 'floor', dy: 3 },
  mosspond: { spr: 'd_mosspond', x: 262, at: 'floor', dy: 4 },
};
// 장식이 놓인 사각형 (그리기·끌어서 옮기기·미리보기에 같이 씀)
function decorRect(id, pos) {
  const d = DECOR_DEF[id]; if (!d || d.fixed) return null;
  const cx = (pos && pos[id] !== undefined) ? pos[id] : d.x;
  if (d.proc) return { x: Math.round(cx - d.w / 2), y: FLOOR + 2 - d.h, w: d.w, h: d.h, cx };
  const r = SPRITE_RECTS[d.spr]; if (!r) return null;
  const w = r[2], h = r[3], x = Math.round(cx - w / 2);
  const y = d.at === 'top' ? 11 : d.at === 'wall' ? d.y - h : FLOOR + (d.dy || 2) - h;
  return { x, y, w, h, cx };
}

// ---------- v4.0: 깊이 있는 숲 ----------
// 먼 안개 숲 → 중간 나무 → 가까운 나무 → 덤불 → 흙. 가운데는 옅고 가장자리는 짙어서 사마귀가 또렷해요.
let SEASON = 'summer'; // spring / summer / autumn / winter (game.js가 날짜나 설정으로 정해요. 기본 숲에만 적용)
const DEEP_PAL = {
  summer: { sky: '#e6f3c4', sky2: '#8fc08a', far: '#a9d0a0', mid: '#6fa873', near: '#3f7a48', deep: '#24502f', hi: '#a6d863', trunk: '#6b5138', soil: '#6b4a32', soil2: '#38251a', soilTop: '#8a6440', moss: '#6fa83e' },
  spring: { sky: '#f7f1d8', sky2: '#a6cf9a', far: '#c3dcae', mid: '#8cc07e', near: '#579a52', deep: '#2f6638', hi: '#c4e87a', trunk: '#74573f', soil: '#6f4e36', soil2: '#3b281c', soilTop: '#8f6a46', moss: '#86bd4c', bloom: ['#ffd3e2', '#ffb4cf', '#fff0f5'] },
  autumn: { sky: '#fbeec6', sky2: '#c9b27a', far: '#dcc48c', mid: '#c99a52', near: '#a8622e', deep: '#5e3420', hi: '#f0b43e', trunk: '#5f4430', soil: '#6a4630', soil2: '#352218', soilTop: '#8e5f3a', moss: '#a08c3a', bloom: ['#e8582a', '#f0a030', '#d8402a'] },
  winter: { sky: '#eaf3f4', sky2: '#9fc2c0', far: '#bdd6d2', mid: '#82aaa2', near: '#4a7a70', deep: '#294f4c', hi: '#dff0ee', trunk: '#5f5044', soil: '#665044', soil2: '#33271f', soilTop: '#8a7464', moss: '#8fb09a', snow: true },
  tropic: { sky: '#d6f3d6', sky2: '#4f9a80', far: '#7cbf9e', mid: '#3f8f6c', near: '#1f6a48', deep: '#103f30', hi: '#7fd05a', trunk: '#4f3a2a', soil: '#4a3426', soil2: '#271a13', soilTop: '#654632', moss: '#4f9a3c', big: true, bloom: ['#ff7a5a', '#ffc83a', '#ff9ad0'] },
  flower: { sky: '#fff0ea', sky2: '#cfb4e2', far: '#e6cfec', mid: '#bfa0d6', near: '#7fa064', deep: '#4c6e4a', hi: '#b8dc84', trunk: '#8a6a58', soil: '#7a5a3a', soil2: '#46301f', soilTop: '#9a7650', moss: '#86b850', bloom: ['#ff9ac4', '#ffe27a', '#ffffff', '#cfa4ff'] },
};
function deepKey(theme) { return theme === 'forest' ? SEASON : theme; }
// 잎 뭉치: 어두운 덩어리 위에 낱잎을 얹어요. 위·왼쪽일수록 밝게
function leafClump(B, x, y, rx, ry, cols, r, dens = 1) {
  const n = Math.round(rx * ry * 0.16 * dens), c = cols.map(h => u32(h));
  for (let i = 0; i < 5; i++) B.ellipse(x + (r() - 0.5) * rx, y + (r() - 0.35) * ry * 0.7, rx * 0.62, ry * 0.6, 0, c[0]);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()), px = x + Math.cos(a) * q * rx, py = y + Math.sin(a) * q * ry;
    const lit = -(py - y) / ry * 0.6 - (px - x) / rx * 0.3 + (r() - 0.5) * 0.7;
    B.ellipse(px, py, 1.5 + r() * 1.3, 0.8 + r() * 0.5, r() * 3.14, lit > 0.42 ? c[3] : lit > 0.05 ? c[2] : lit > -0.35 ? c[1] : c[0]);
  }
}
// 나무줄기: 왼쪽에서 빛, 세로 껍질 골, 이끼
function barkTrunk(B, x, w, y0, y1, col, r, o = {}) {
  const ramp = [light(col, 0.3), light(col, 0.12), col, dark(col, 0.18), dark(col, 0.36)].map(h => u32(h)), crack = u32(dark(col, 0.5)), moss = o.moss && [u32(dark(o.moss, 0.22)), u32(o.moss)];
  const ph = r() * 9, lean = (o.lean || 0);
  for (let y = Math.round(y0); y < y1; y++) {
    const k = (y - y0) / Math.max(1, y1 - y0), flare = Math.max(0, k - 0.82) * 2.4, ww = w * (1 + flare * flare * 1.6), cx = x + lean * (1 - k) + Math.sin(y * 0.03 + ph) * w * 0.08;
    for (let i = Math.floor(cx - ww / 2); i <= cx + ww / 2; i++) {
      if (i < 0 || i >= B.w || y < 0 || y >= B.h) continue;
      const u = (i - (cx - ww / 2)) / ww, n = Math.sin(i * 1.9 + Math.sin(y * 0.11 + i * 0.7) * 1.6 + ph);
      let c = ramp[Math.max(0, Math.min(4, Math.floor(u * 4.2 + n * 0.55 + 0.2)))];
      if (o.tex && n > 0.86 && Math.sin(y * 0.23 + i * 2.1) > -0.3) c = crack;
      if (moss && u < 0.42 + Math.sin(y * 0.09 + ph) * 0.2 && Math.sin(y * 0.6 + i * 1.7) + Math.sin(y * 0.17 + ph) > 0.35 + u) c = moss[(i + y) & 1];
      B.d[y * B.w + i] = c;
    }
  }
}
function fernFrond(B, x, y, len, ang, c1, c2, c3) { // 고사리 잎: 휘어지는 줄기 + 양쪽 작은 잎
  let px = x, py = y, a = ang; const n = Math.round(len / 2), d = Math.cos(ang) >= 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const nx = px + Math.cos(a) * 2, ny = py + Math.sin(a) * 2, w = Math.sin(Math.PI * Math.min(1, (i + 2) / n)) * len * 0.2 + 0.8;
    B.line(px, py, nx, ny, c1);
    if (i % 2 === 0) { B.line(nx, ny, nx + Math.cos(a - 1.1) * w, ny + Math.sin(a - 1.1) * w, d > 0 ? c3 : c2); B.line(nx, ny, nx + Math.cos(a + 1.1) * w, ny + Math.sin(a + 1.1) * w, d > 0 ? c2 : c3); }
    px = nx; py = ny; a += d * 0.085;
  }
}
function drawDeepForest(B, key, r) {
  const Q = DEEP_PAL[key], top = FLOOR;
  ditherGrad(B, 0, 0, SW, SH, Q.sky, Q.sky2, 9, 4);
  // 왼쪽 위에서 번지는 햇살 웅덩이
  const g1 = light(Q.sky, 0.45);
  for (let y = 12; y < 130; y++) for (let x = 0; x < 230; x++) { const d = Math.hypot((x - 96) / 1.5, y - 26) / 86 + ((BAYER[(y & 3) * 4 + (x & 3)] / 16) - 0.5) * 0.13; if (d < 0.42) B.d[y * SW + x] = u32(g1); else if (d < 0.72) B.d[y * SW + x] = u32(mix(g1, mix(Q.sky, Q.sky2, y / SH), 0.55)); }
  const tone = (a, k) => [mix(a, Q.deep, 0.16 * k), a, mix(a, Q.hi, 0.22 * k), mix(a, Q.hi, 0.5 * k)];
  // 1) 안개 속 먼 나무
  const farC = mix(Q.far, Q.sky, 0.35);
  for (let i = 0; i < 13; i++) { const x = 10 + i * 30 + (r() - 0.5) * 18, w = 3 + r() * 3; barkTrunk(B, x, w, 12, 172, mix(farC, Q.trunk, 0.1), r, { lean: (r() - 0.5) * 10 }); }
  for (let i = 0; i < 12; i++) leafClump(B, i * 34 + (r() - 0.5) * 16, 16 + r() * 26, 24, 13 + r() * 6, tone(farC, 0.5), r, 0.7);
  for (let i = 0; i < 13; i++) leafClump(B, i * 32 + (r() - 0.5) * 14, 160 + r() * 10, 22, 16, tone(mix(Q.far, Q.mid, 0.25), 0.5), r, 0.7);
  // 2) 중간 나무 (가운데는 비워 둬요)
  const midC = mix(Q.mid, Q.far, 0.35);
  for (const [x0, w, l] of [[58, 10, 8], [112, 6, -6], [286, 7, 6], [330, 11, -9]]) {
    const x = x0 + (r() - 0.5) * 8; barkTrunk(B, x, w, 12, 186, mix(midC, Q.trunk, 0.36), r, { lean: l, tex: w > 8 });
    const by = 58 + r() * 34, s = l > 0 ? 1 : -1; B.capsule(x + l * 0.6, by, x + s * 24, by - 20, w * 0.24, 1, u32(mix(midC, Q.trunk, 0.4)));
    leafClump(B, x + s * 26, by - 23, 13, 8, tone(midC, 0.8), r);
  }
  for (const [x, y, rx, ry] of [[36, 20, 38, 17], [104, 14, 28, 10], [286, 14, 30, 11], [350, 22, 36, 18]]) leafClump(B, x, y, rx, ry, tone(midC, 0.85), r);
  for (let i = 0; i < 10; i++) { const x = i * 42 + (r() - 0.5) * 18, e = Math.abs(x - 192) / 192; leafClump(B, x, 183 - e * 9, 24, 11 + e * 9, tone(mix(midC, Q.near, 0.2 + e * 0.3), 0.8), r); }
  if (Q.big) for (let i = 0; i < 8; i++) { // 열대: 커다란 잎
    const x = i < 4 ? 14 + i * 24 : 292 + (i - 4) * 26, y = 124 + r() * 40, a = (i < 4 ? -0.9 : -2.2) + (r() - 0.5) * 0.7, c = mix(Q.near, Q.mid, 0.3 + r() * 0.4), ca = Math.cos(a), sa = Math.sin(a);
    B.ellipse(x, y, 25, 9, a, u32(dark(c, 0.2))); B.ellipse(x - 0.6, y - 1.2, 23, 7.2, a, u32(c)); B.line(x - ca * 23, y - sa * 23, x + ca * 23, y + sa * 23, u32(light(c, 0.3)));
    for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) { const w = 6.6 * (1 - Math.abs(k) / 4.4), px = x + ca * k * 6, py = y + sa * k * 6; B.line(px, py, px + ca * w * 0.6 - sa * sd * w, py + sa * w * 0.6 + ca * sd * w, u32(dark(c, 0.18))); }
  }
  // 3) 가까운 큰 나무: 양쪽 가장자리만
  barkTrunk(B, 13, 27, 12, top + 3, mix(Q.trunk, Q.deep, 0.18), r, { tex: true, moss: Q.moss, lean: -5 });
  barkTrunk(B, 372, 30, 12, top + 3, mix(Q.trunk, Q.deep, 0.24), r, { tex: true, moss: Q.moss, lean: 6 });
  for (const [x, y, rx, ry] of [[10, 18, 32, 14], [374, 20, 34, 15], [60, 12, 20, 7], [328, 12, 22, 7]]) leafClump(B, x, y, rx, ry, tone(Q.near, 0.95), r);
  // 4) 앞 덤불·고사리·꽃
  for (let i = 0; i < 14; i++) { const x = i * 30 + (r() - 0.5) * 16, e = Math.pow(Math.abs(x - 192) / 192, 1.5); leafClump(B, x, 193 - e * 9, 17, 6 + e * 11, tone(mix(Q.near, Q.mid, 0.45 - e * 0.4), 0.95), r); }
  const fc = [dark(Q.near, 0.3), Q.near, mix(Q.near, Q.hi, 0.42)].map(h => u32(h));
  for (const x of [34, 48, 338, 354, 92, 300]) for (let k = 0; k < 5; k++) fernFrond(B, x, top + 1, 15 + r() * 10, -Math.PI / 2 + (k - 2) * 0.42 + (r() - 0.5) * 0.2, fc[0], fc[1], fc[2]);
  if (Q.bloom) for (let i = 0; i < 46; i++) {
    const up = i < 20 && key !== 'flower', x = up ? (i % 2 ? r() * 90 : SW - r() * 90) : 12 + r() * (SW - 24), y = up ? 14 + r() * 24 : 176 + r() * 17, c = u32(Q.bloom[i % Q.bloom.length]);
    if (key === 'flower' && !up) B.line(x, y, x, top, fc[1]);
    B.px(x, y, c); B.px(x + 1, y, c); B.px(x, y + 1, c); B.px(x + 1, y + 1, u32(dark(Q.bloom[i % Q.bloom.length], 0.15))); if (r() < 0.5) { B.px(x - 1, y, c); B.px(x, y - 1, c); }
  }
  // 5) 흙: 층, 뿌리, 돌, 낙엽, 이끼 띠
  ditherGrad(B, 0, top, SW, SH, Q.soilTop, Q.soil2, 5, 2);
  for (let i = 0; i < 230; i++) { const x = r() * SW, y = top + 2 + r() * 11; B.px(x, y, u32(r() < 0.55 ? dark(Q.soil, 0.24) : light(Q.soil, 0.22))); }
  for (let i = 0; i < 17; i++) { const x = r() * SW, y = top + 4 + r() * 6, w = 1.4 + r() * 2.2, c = ['#8d8478', '#a59a88', '#756c66'][i % 3]; B.ellipse(x, y, w, w * 0.6, 0, u32(dark(c, 0.3))); B.ellipse(x - 0.3, y - 0.5, w * 0.8, w * 0.4, 0, u32(c)); }
  for (let i = 0; i < 24; i++) { const c = (Q.bloom && key !== 'flower' ? Q.bloom : ['#b07a3a', '#8d6a34', '#a88c3e'])[i % 3]; B.ellipse(r() * SW, top + 1.5 + r() * 5, 2.1, 0.9, r() * 3, u32(dark(c, 0.12))); }
  for (let x = 6; x < SW - 6; x++) { const h = 1.4 + Math.sin(x * 0.21) + Math.sin(x * 0.067 + 2) * 1.3 + r() * 0.8; for (let y = 0; y < h; y++) B.d[(top + y | 0) * SW + x] = u32(y < 1 ? mix(Q.moss, Q.hi, 0.35) : y < 2 ? Q.moss : dark(Q.moss, 0.25)); }
  if (Q.snow) { // 겨울: 잎과 줄기 윗면에만 얇은 눈
    const s = B.d.slice(), w1 = u32('#ffffff'), w2 = u32('#dcebf2'), lum = c => (c & 255) + (c >> 8 & 255) + (c >> 16 & 255);
    for (let y = 14; y < top + 1; y++) for (let x = 1; x < SW - 1; x++) { const i = y * SW + x; if (((x > 30 && x < 354) || y > 172) && lum(s[i]) < lum(s[i - SW]) - 74 && r() < 0.5) { B.d[i] = w1; if (r() < 0.5) B.d[i + SW] = w2; } }
    for (let x = 6; x < SW - 6; x++) { B.d[top * SW + x] = w1; if (r() < 0.75) B.d[(top + 1) * SW + x] = w2; }
  }
}
// 화면 맨 앞: 초점이 나간 듯한 짙은 잎. 양쪽 아래 구석과 맨 아랫줄만 (사마귀가 다니는 곳은 가리지 않아요)
const FRONT_CACHE = new Map();
function frontLayer(theme, isNight) {
  if (!DEEP_PAL[deepKey(theme)]) return null;
  const k = deepKey(theme) + (isNight ? 'n' : 'd'); if (FRONT_CACHE.has(k)) return FRONT_CACHE.get(k);
  const Q = DEEP_PAL[deepKey(theme)], B = new PixBuf(SW + 24, SH), r = rng(hashStr(k.slice(0, -1) + 'front')), W = SW + 24;
  const base = isNight ? mix(Q.deep, '#0c1430', 0.62) : mix(Q.deep, '#10241a', 0.25), c = [dark(base, 0.2), base, light(base, isNight ? 0.06 : 0.16)].map(h => u32(h));
  for (const [x, s] of [[4, 1], [W - 4, -1]]) for (let i = 0; i < 6; i++) fernFrond(B, x + s * i * 4, 208, 26 - i * 2.4 + r() * 5, -Math.PI / 2 + s * (0.12 + i * 0.15), c[0], c[1], c[2]);
  for (let i = 0; i < 74; i++) { const x = r() * W, e = Math.abs(x - W / 2) / (W / 2), h = 3 + r() * 3 + e * e * 8; B.line(x, 208, x + (r() - 0.5) * 5, 208 - h, c[r() < 0.3 ? 2 : 1]); }
  const cv2 = B.toCanvas(); FRONT_CACHE.set(k, cv2); return cv2;
}

// 배경(정적) 만들기 → canvas
function themeInfo(theme) { return (typeof THEMES !== 'undefined' && THEMES.find(t => t.id === theme)) || { id: theme }; }
function themePal(theme) { return THEME_PAL[theme] || THEME_PAL[themeInfo(theme).base] || THEME_PAL.forest; }
function buildBackground(theme, decor, pos) {
  const P = themePal(theme), info = themeInfo(theme);
  const B = new PixBuf(SW, SH);
  const r = rng(hashStr(theme + 'bg'));
  const D = decor || {};
  const painted = info.painted ? paintedImg(theme) : null;
  const deep = DEEP_PAL[deepKey(theme)];
  if (deep && !painted) drawDeepForest(B, deepKey(theme), rng(hashStr(deepKey(theme) + 'deep')));
  else if (!painted || !painted.ready) {
  ditherGrad(B, 0, 0, SW, SH, P.top, P.bot, 7);

  // 먼 배경 숲 덩어리
  const blobRow = (baseY, amp, col, n, rad) => {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * (SW + 40) - 20 + (r() - 0.5) * 20;
      const y = baseY - r() * amp;
      B.circle(x, y, rad * (0.7 + r() * 0.6), u32(col));
      B.capsule(x, y, x, SH, rad * 0.6, rad * 0.6, u32(col));
    }
  };
  if (theme === 'desert') {
    // 모래 언덕 + 선인장 실루엣
    for (let x = 0; x < SW; x++) {
      const h1 = 150 + Math.sin(x * 0.018) * 14 + Math.sin(x * 0.05) * 4;
      const h2 = 168 + Math.sin(x * 0.026 + 2) * 10;
      for (let y = Math.floor(h1); y < SH; y++) B.d[y * SW + x] = u32(y < h2 ? P.far : P.mid);
    }
    for (const cx of [70, 250, 340]) {
      const hh = 30 + r() * 20, col = u32(dark(P.mid, 0.15));
      B.capsule(cx, 165, cx, 165 - hh, 4, 4, col);
      B.capsule(cx - 9, 150 - r() * 10, cx - 9, 140 - r() * 10, 2.5, 2.5, col); B.capsule(cx - 9, 152, cx, 152, 2.5, 2.5, col);
      B.capsule(cx + 9, 145, cx + 9, 132, 2.5, 2.5, col); B.capsule(cx + 9, 147, cx, 147, 2.5, 2.5, col);
    }
  } else {
    blobRow(120, 30, P.far, 14, 22);
    blobRow(150, 24, P.mid, 16, 18);
  }
  if (theme === 'tropic') {
    // 큰 열대 잎
    for (let i = 0; i < 7; i++) {
      const x = 20 + i * 55 + r() * 20, y = 110 + r() * 40, a = -1.2 + r() * 0.8;
      const col = u32(i % 2 ? P.near : dark(P.leaf, 0.2));
      B.ellipse(x, y, 30, 11, a, col);
      const vein = u32(dark(P.near, 0.3)), ca = Math.cos(a), sa = Math.sin(a);
      B.line(x - ca * 28, y - sa * 28, x + ca * 28, y + sa * 28, vein);
      // 곁맥: 가운데 잎맥에서 비스듬히 뻗는 잎맥 (Codixel leaf 아이디어)
      for (let k = -3; k <= 3; k++) {
        const px = x + ca * k * 7, py = y + sa * k * 7, w = 9 * (1 - Math.abs(k) / 4.2);
        for (const sd of [-1, 1]) B.line(px, py, px + ca * w * 0.6 - sa * sd * w, py + sa * w * 0.6 + ca * sd * w, vein);
      }
    }
  }
  if (theme === 'flower') {
    for (let i = 0; i < 40; i++) {
      const x = r() * SW, y = 130 + r() * 50;
      B.capsule(x, y, x, SH, 0.6, 0.6, u32(P.near));
      const c = ['#ffb0d0', '#fff0a0', '#ffffff', '#d8b0ff'][i % 4];
      B.circle(x, y, 2.4, u32(c)); B.px(x, y, u32('#ffd23a'));
    }
  }

  // 빛줄기는 전경에서 처리. 바닥
  const top = FLOOR;
  ditherGrad(B, 0, top, SW, SH, P.soilTop, P.soil2, 4);
  for (let i = 0; i < 160; i++) {
    const x = r() * SW, y = top + 2 + r() * (SH - top - 2);
    const c = r() < 0.5 ? dark(P.soil, 0.2) : light(P.soil, 0.25);
    B.px(x, y, u32(c)); if (r() < 0.3) B.px(x + 1, y, u32(c));
  }
  for (let i = 0; i < 14; i++) { // 자갈
    const x = r() * SW, y = top + 4 + r() * 8;
    B.ellipse(x, y, 1.8 + r() * 1.5, 1.2 + r(), 0, u32(theme === 'desert' ? '#c8a878' : '#9a8a7a'));
  }
  // 풀 / 건초
  const grass = theme === 'desert' ? '#b8a060' : P.leaf;
  for (let i = 0; i < 46; i++) {
    const x = 8 + r() * (SW - 16), h = 3 + r() * 7;
    const c = u32(r() < 0.5 ? grass : (theme === 'desert' ? '#d8c080' : P.leaf2));
    B.line(x, top + 1, x + (r() - 0.5) * 4, top - h, c);
  }

  } // (그림 배경이 아닐 때만)
  if (D.flowers) { const fr = decorRect('flowers', pos); drawFlowers(B, fr.cx, FLOOR); }
  // ---- 층 나누기: 바탕 → 뒤 장식 → 나뭇가지 → 앞 장식 → 테두리 ----
  const out = document.createElement('canvas'); out.width = SW; out.height = SH;
  const oc = out.getContext('2d'); oc.imageSmoothingEnabled = false;
  if (painted && painted.ready) oc.drawImage(painted.img, 0, 0);
  oc.drawImage(B.toCanvas(), 0, 0);
  const ids = Object.keys(DECOR_DEF).filter(id => D[id] && DECOR_DEF[id].spr);
  const drawLayer = front => {
    const list = ids.filter(id => !!DECOR_DEF[id].front === front).map(id => [id, decorRect(id, pos)]).filter(a => a[1]);
    list.sort((a, b) => (a[1].y + a[1].h) - (b[1].y + b[1].h)); // 아래쪽(앞쪽)일수록 나중에
    for (const [id, rc] of list) drawSpr(oc, DECOR_DEF[id].spr, rc.x, rc.y);
  };
  drawLayer(false);
  const M = new PixBuf(SW, SH);
  drawBranch(M, P, theme);
  if (D.orchidplant) drawOrchidPlant(M);
  oc.drawImage(M.toCanvas(), 0, 0);
  drawLayer(true);

  // ---- 뚜껑(망) + 테두리 ----
  B.clear();
  const frame = u32('#2b2118'), frame2 = u32('#4a3626'), frameL = u32('#6e5238');
  for (let y = 0; y < 12; y++) for (let x = 0; x < SW; x++) {
    const mesh = (x + y) % 3 === 0 || (x - y + 300) % 3 === 0;
    B.d[y * SW + x] = y < 2 || y > 9 ? frame : mesh ? u32('#5a5660') : u32('#2a2830');
  }
  for (let x = 0; x < SW; x++) { B.d[10 * SW + x] = frame2; B.d[11 * SW + x] = frameL; }
  for (let y = 205; y < SH; y++) for (let x = 0; x < SW; x++) B.d[y * SW + x] = y === 205 ? frameL : y < 208 ? frame2 : frame;
  for (let y = 0; y < SH; y++) for (let x = 0; x < 6; x++) { B.d[y * SW + x] = x === 5 ? frameL : x > 2 ? frame2 : frame; B.d[y * SW + SW - 1 - x] = x === 5 ? frameL : x > 2 ? frame2 : frame; }
  oc.drawImage(B.toCanvas(), 0, 0);
  return out;
}

function drawBranch(B, P, theme) {
  const s = SURF[1];
  const px = s.dy * -1, py = s.dx; // 아래쪽 수직 (dy<0이므로)
  const nx = -s.dy, ny = s.dx; // 회전
  void px; void py;
  const perp = [-s.dy, s.dx]; // (0.376, 0.927) 아래쪽
  const R = 4.6;
  const a = [s.x0 - s.dx * 24 + perp[0] * R, s.y0 - s.dy * 24 + perp[1] * R + 2];
  const b = [s.x1 + s.dx * 8 + perp[0] * R, s.y1 + s.dy * 8 + perp[1] * R];
  const bark = P.bark;
  // 곁가지
  const m = [s.x0 + s.dx * 190 + perp[0] * 3, s.y0 + s.dy * 190 + perp[1] * 3];
  B.capsule(m[0], m[1], m[0] - 34, m[1] - 52, 2.4, 1.2, u32(dark(bark, 0.15)));
  B.capsule(m[0] - 20, m[1] - 30, m[0] - 6, m[1] - 62, 1.4, 0.8, u32(dark(bark, 0.15)));
  const SL = theme === 'forest' && { spring: ['#e88fb0', '#ffd3e2'], autumn: ['#c8502a', '#f0a030'], winter: ['#7a6a4a', '#ffffff'] }[SEASON]; if (SL) P = { ...P, leaf: SL[0], leaf2: SL[1] };
  const leafy = (x, y, a2) => { B.ellipse(x, y, 5, 2.2, a2, u32(P.leaf)); B.ellipse(x - 0.5, y - 0.6, 3.6, 1.2, a2, u32(P.leaf2)); };
  leafy(m[0] - 36, m[1] - 56, -0.6); leafy(m[0] - 28, m[1] - 44, 0.5); leafy(m[0] - 7, m[1] - 66, -1.0); leafy(m[0] - 14, m[1] - 52, 0.9);
  leafy(s.x1 + 6, s.y1 - 2, -0.3); leafy(s.x1 + 2, s.y1 + 6, 0.7);
  // 본가지 (v4.0: 둥근 음영 6단계 + 결 + 윗면 이끼)
  const Q = DEEP_PAL[deepKey(theme)], ramp = [light(bark, 0.42), light(bark, 0.2), bark, dark(bark, 0.16), dark(bark, 0.32), dark(bark, 0.48)].map(h => u32(h)), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mossG = Q ? Q.moss : P.leaf, mossC = theme !== 'desert' && [u32(Q && Q.snow ? '#ffffff' : mix(mossG, '#e8f090', 0.4)), u32(Q && Q.snow ? '#dcebf2' : mossG), u32(dark(mossG, 0.3))];
  for (let y = Math.floor(b[1] - 10); y < a[1] + 10 && y < SH; y++) for (let x = Math.floor(a[0] - 8); x < b[0] + 8; x++) {
    if (x < 0 || x >= SW || y < 0) continue;
    const vx = x + 0.5 - a[0], vy = y + 0.5 - a[1], t = vx * s.dx + vy * s.dy, o = vx * perp[0] + vy * perp[1], k = t / L;
    const rr = (R + 0.6 - k * 1.2) + Math.sin(t * 0.13) * 0.35, tc = Math.max(0, Math.min(L, t));
    if (Math.hypot(t - tc, o) > rr) continue;
    const v = (o / rr + 1) / 2, n = Math.sin(t * 0.16 + Math.sin(o * 1.3) * 2.2) + Math.sin(t * 0.55 + o * 2.4) * 0.6;
    let c = ramp[Math.max(0, Math.min(5, Math.floor(v * 5.2 + n * 0.42)))];
    if (n < -1.12 && v > 0.22) c = ramp[5];
    const mk = Math.sin(t * 0.043 + 1) + Math.sin(t * 0.11) * 0.6;
    if (mossC && mk > 0.72 && v < 0.2 + (mk - 0.72) * 0.42 + Math.sin(t * 1.7) * 0.06) c = mossC[v < 0.12 ? 0 : v < 0.26 ? 1 : 2];
    B.d[y * B.w + x] = c;
  }
  // 옹이
  B.circle(a[0] + (b[0] - a[0]) * 0.42, a[1] + (b[1] - a[1]) * 0.42, 1.6, u32(dark(bark, 0.45)));
}

function drawFlowers(B, x, y) {
  const cols = ['#ff8ab8', '#ffe070', '#ffffff', '#b890ff', '#ff9a5a'];
  for (let i = 0; i < 7; i++) {
    const fx = x + (i - 3) * 5 + (i % 2) * 2, h = 10 + (i * 7) % 12;
    B.line(fx, y, fx + (i % 3 - 1), y - h, u32('#4a8a3a'));
    B.ellipse(fx + 2, y - h * 0.5, 2.5, 1, 0.5, u32('#6ab04a'));
    const c = u32(cols[i % cols.length]);
    for (let k = 0; k < 5; k++) { const a = k * 1.256; B.circle(fx + Math.cos(a) * 2, y - h + Math.sin(a) * 2, 1.4, c); }
    B.px(fx, y - h, u32('#ffd23a'));
  }
}
function drawOrchidPlant(B) {
  const s = SURF[1];
  const t = 205, bx = s.x0 + s.dx * t, by = s.y0 + s.dy * t + 6;
  B.capsule(bx, by, bx + 8, by + 22, 0.8, 0.6, u32('#4a7a3a'));
  B.ellipse(bx - 4, by + 4, 7, 2.6, 0.3, u32('#5a9a4a')); B.ellipse(bx + 6, by + 5, 7, 2.6, -0.3, u32('#6aac54'));
  for (let i = 0; i < 4; i++) {
    const x = bx + 3 + i * 2.4, y = by + 10 + i * 4;
    for (let k = 0; k < 5; k++) { const a = k * 1.256 + 0.3; B.ellipse(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 2, 1.3, a, u32(k === 4 ? '#e870b0' : '#f8d0e8')); }
    B.circle(x, y, 1, u32('#ffe070'));
  }
}
// 장식 미리보기 영역
// 배경 캐시 (테마 + 켜진 장식 + 장식 위치)
const BG_CACHE = new Map();
function bgFor(theme, decor, pos) {
  const on = Object.keys(decor || {}).filter(k => decor[k]).sort();
  const key = theme + '|' + (theme === 'forest' ? SEASON : '') + '|' + on.join(',') + '|' + on.map(k => (pos && pos[k] !== undefined) ? Math.round(pos[k]) : '').join(',');
  if (!BG_CACHE.has(key)) {
    if (BG_CACHE.size > 10) BG_CACHE.delete(BG_CACHE.keys().next().value);
    BG_CACHE.set(key, buildBackground(theme, decor, pos));
  }
  return BG_CACHE.get(key);
}
// 상점 미리보기
function decorPreviewHTML(id, theme) {
  const d = DECOR_DEF[id];
  if (d && d.spr && SPRITE_RECTS[d.spr]) { const r = SPRITE_RECTS[d.spr]; return `<div class="pic sprbox">${sprHTML(d.spr, Math.max(1, Math.min(3, Math.floor(Math.min(84 / r[2], 60 / r[3])))))}</div>`; }
  return `<img class="pic px" src="${decorPreview(id, theme)}" alt="">`;
}
function decorPreview(id, theme) {
  const cv = bgFor(theme, { [id]: true });
  const box = id === 'lights' ? [120, 8, 140, 30] : id === 'orchidplant' ? [236, 92, 50, 50] : (() => { const rc = decorRect(id); return [rc.x - 4, rc.y - 4, rc.w + 8, rc.h + 8]; })();
  const [x, y, w, h] = box;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const c = out.getContext('2d'); c.drawImage(cv, x, y, w, h, 0, 0, w, h);
  if (id === 'lights') { for (let i = 0; i < 10; i++) { c.fillStyle = ['#ffe070', '#ff9ad0', '#9ae0ff'][i % 3]; c.fillRect(6 + i * 13, 6 + (i % 2) * 4, 3, 3); } }
  return out.toDataURL();
}
function themePreview(theme) {
  if (themeInfo(theme).painted) return `assets/bg/${theme}.png`;
  const cv = bgFor(theme, {});
  const out = document.createElement('canvas'); out.width = 128; out.height = 72;
  const c = out.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(cv, 0, 0, SW, SH, 0, 0, 128, 72);
  return out.toDataURL();
}

// 알집 그림 (뽑기용)
function drawOotheca(B, cx, cy, sz, shell, crack, glow) {
  const c1 = u32(shell), c2 = u32(dark(shell, 0.3)), c3 = u32(light(shell, 0.35));
  B.ellipse(cx, cy, sz * 0.62, sz * 0.82, 0, c2);
  B.ellipse(cx - 0.6, cy - 0.8, sz * 0.56, sz * 0.76, 0, c1);
  for (let i = -3; i <= 3; i++) {
    const y = cy + i * sz * 0.2, w = Math.sqrt(Math.max(0, 1 - (i * 0.2 / 0.82) ** 2)) * sz * 0.55;
    B.line(cx - w, y, cx + w, y + 1, c2);
  }
  B.ellipse(cx - sz * 0.22, cy - sz * 0.3, sz * 0.12, sz * 0.25, 0.2, c3);
  B.capsule(cx, cy - sz * 0.82, cx, cy + sz * 0.82, 1.2, 1.2, c2);
  if (crack > 0) {
    const r = rng(9 + crack);
    const gc = u32(glow || '#ffffff');
    for (let k = 0; k < crack; k++) {
      let x = cx + (r() - 0.5) * sz * 0.6, y = cy - sz * 0.6 + r() * sz * 0.4;
      for (let j = 0; j < 6; j++) { const nx = x + (r() - 0.5) * 6, ny = y + 3 + r() * 3; B.line(x, y, nx, ny, gc); x = nx; y = ny; }
    }
  }
  B.outline();
}
