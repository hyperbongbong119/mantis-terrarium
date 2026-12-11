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

// 배경(정적) 만들기 → canvas
function buildBackground(theme, decor) {
  const P = THEME_PAL[theme] || THEME_PAL.forest;
  const B = new PixBuf(SW, SH);
  const r = rng(hashStr(theme + 'bg'));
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

  // ---- 장식(뒤쪽) ----
  const D = decor || {};
  if (D.fern) drawFern(B, 30, top, P);
  if (D.pond) drawPond(B, 236, top + 4);
  if (D.succulent) drawSucculent(B, 196, top + 1);
  if (D.rocks) drawRocks(B, 300, top + 2);
  if (D.moss) drawMoss(B, P);
  if (D.flowers) drawFlowers(B, 340, top);

  // ---- 나뭇가지 ----
  drawBranch(B, P);
  if (D.orchidplant) drawOrchidPlant(B);
  if (D.mushroom) drawMushrooms(B, 84, top + 1);

  // ---- 뚜껑(망) + 테두리 ----
  const frame = u32('#2b2118'), frame2 = u32('#4a3626'), frameL = u32('#6e5238');
  for (let y = 0; y < 12; y++) for (let x = 0; x < SW; x++) {
    const mesh = (x + y) % 3 === 0 || (x - y + 300) % 3 === 0;
    B.d[y * SW + x] = y < 2 || y > 9 ? frame : mesh ? u32('#5a5660') : u32('#2a2830');
  }
  for (let x = 0; x < SW; x++) { B.d[10 * SW + x] = frame2; B.d[11 * SW + x] = frameL; }
  for (let y = 205; y < SH; y++) for (let x = 0; x < SW; x++) B.d[y * SW + x] = y === 205 ? frameL : y < 208 ? frame2 : frame;
  for (let y = 0; y < SH; y++) for (let x = 0; x < 6; x++) { B.d[y * SW + x] = x === 5 ? frameL : x > 2 ? frame2 : frame; B.d[y * SW + SW - 1 - x] = x === 5 ? frameL : x > 2 ? frame2 : frame; }
  const cv = B.toCanvas();
  return cv;
}

function drawBranch(B, P) {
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
  const leafy = (x, y, a2) => { B.ellipse(x, y, 5, 2.2, a2, u32(P.leaf)); B.ellipse(x - 0.5, y - 0.6, 3.6, 1.2, a2, u32(P.leaf2)); };
  leafy(m[0] - 36, m[1] - 56, -0.6); leafy(m[0] - 28, m[1] - 44, 0.5); leafy(m[0] - 7, m[1] - 66, -1.0); leafy(m[0] - 14, m[1] - 52, 0.9);
  leafy(s.x1 + 6, s.y1 - 2, -0.3); leafy(s.x1 + 2, s.y1 + 6, 0.7);
  // 본가지
  B.capsule(a[0], a[1], b[0], b[1], R + 0.6, R - 0.6, u32(dark(bark, 0.35)));
  B.capsule(a[0], a[1] - 0.8, b[0], b[1] - 0.8, R - 0.4, R - 1.4, u32(bark));
  B.capsule(a[0] - perp[0] * 2.4, a[1] - perp[1] * 2.4 - 0.5, b[0] - perp[0] * 2, b[1] - perp[1] * 2 - 0.5, 1.2, 0.8, u32(light(bark, 0.3)));
  const r = rng(77);
  for (let i = 0; i < 40; i++) {
    const t = r(), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, off = (r() - 0.3) * 3;
    B.line(x + perp[0] * off, y + perp[1] * off, x + perp[0] * off + s.dx * (2 + r() * 4), y + perp[1] * off + s.dy * (2 + r() * 4), u32(dark(bark, 0.3)));
  }
  // 옹이
  B.circle(a[0] + (b[0] - a[0]) * 0.42, a[1] + (b[1] - a[1]) * 0.42, 1.6, u32(dark(bark, 0.45)));
}

function drawFern(B, x, y, P) {
  for (let k = 0; k < 5; k++) {
    const a = -1.9 + k * 0.32, L = 30 + k * 3;
    const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    B.line(x, y, ex, ey, u32(dark(P.leaf, 0.3)));
    for (let i = 2; i < 12; i++) {
      const t = i / 12, px = x + (ex - x) * t, py = y + (ey - y) * t, sz = (1 - t) * 6 + 1.5;
      B.ellipse(px + Math.cos(a - 1.2) * sz * 0.7, py + Math.sin(a - 1.2) * sz * 0.7, sz * 0.7, 1.1, a - 1.2, u32(P.leaf));
      B.ellipse(px + Math.cos(a + 1.2) * sz * 0.7, py + Math.sin(a + 1.2) * sz * 0.7, sz * 0.7, 1.1, a + 1.2, u32(P.leaf2));
    }
    B.line(x, y, ex, ey, u32(light(P.leaf2, 0.25))); // 밝은 가운데 줄기
  }
}
function drawPond(B, x, y) {
  B.ellipse(x, y, 17, 5, 0, u32('#8a8a96')); B.ellipse(x, y - 0.5, 15, 4, 0, u32('#4aa0d8'));
  B.ellipse(x - 3, y - 1.5, 7, 1.2, 0, u32('#a8e0ff')); B.px(x + 6, y - 1, u32('#ffffff'));
}
function drawSucculent(B, x, y) {
  B.ellipse(x, y + 2, 9, 4, 0, u32('#b0703a')); B.ellipse(x, y + 1, 8, 2, 0, u32('#5a3e28'));
  for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI; B.ellipse(x + Math.cos(a) * 5, y - 2 + Math.sin(a) * 4, 3.4, 1.8, a, u32(i % 2 ? '#7ab890' : '#9ad0a8')); }
  B.ellipse(x, y - 4, 2.4, 2.2, 0, u32('#c0e8c8')); B.px(x, y - 9, u32('#ff8a9a'));
}
function drawRocks(B, x, y) {
  B.ellipse(x, y, 10, 6, 0, u32('#7a7a86')); B.ellipse(x - 1, y - 1.5, 8, 4, 0, u32('#9a9aa6')); B.ellipse(x - 3, y - 3, 3, 1.2, 0, u32('#c4c4ce'));
  B.ellipse(x + 14, y + 2, 6, 4, 0, u32('#86766a')); B.ellipse(x + 13, y + 1, 4.5, 2.6, 0, u32('#a8988a'));
  B.ellipse(x - 13, y + 3, 4, 3, 0, u32('#8a8a8a'));
}
function drawMoss(B, P) {
  const r = rng(5);
  for (const cx of [120, 168, 282, 26]) for (let i = 0; i < 14; i++) {
    B.circle(cx + (r() - 0.5) * 26, FLOOR + 1 - r() * 2, 2 + r() * 2.4, u32(r() < 0.5 ? '#5aa040' : '#7cc050'));
  }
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
function drawMushrooms(B, x, y) {
  const m = (mx, h, r, c) => { B.capsule(mx, y, mx, y - h, 1.2, 1, u32('#f0e8d8')); B.ellipse(mx, y - h, r, r * 0.6, 0, u32(c)); B.ellipse(mx, y - h - r * 0.2, r * 0.8, r * 0.36, 0, u32(light(c, 0.25))); B.px(mx - r * 0.4, y - h - r * 0.3, u32('#ffffff')); };
  m(x, 8, 4.5, '#5ad8c8'); m(x + 8, 5, 3, '#7ae8d8'); m(x - 7, 4, 2.5, '#4ac0b8');
}
// 장식 미리보기 영역
const DECOR_BOX = {
  moss: [100, 180, 90, 22], rocks: [280, 178, 60, 26], fern: [0, 150, 70, 50], succulent: [180, 178, 34, 22], flowers: [318, 166, 50, 32],
  pond: [214, 186, 44, 18], mushroom: [68, 178, 34, 22], orchidplant: [236, 92, 50, 50], lights: [120, 8, 140, 30],
};

// 테마 미리보기 (작은 그림)
const BG_CACHE = new Map();
function bgFor(theme, decor) {
  const key = theme + '|' + Object.keys(decor || {}).filter(k => decor[k]).sort().join(',');
  if (!BG_CACHE.has(key)) BG_CACHE.set(key, buildBackground(theme, decor));
  return BG_CACHE.get(key);
}
function decorPreview(id, theme) {
  const cv = bgFor(theme, { [id]: true });
  const [x, y, w, h] = DECOR_BOX[id];
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const c = out.getContext('2d'); c.drawImage(cv, x, y, w, h, 0, 0, w, h);
  if (id === 'lights') { for (let i = 0; i < 10; i++) { c.fillStyle = ['#ffe070', '#ff9ad0', '#9ae0ff'][i % 3]; c.fillRect(6 + i * 13, 6 + (i % 2) * 4, 3, 3); } }
  return out.toDataURL();
}
function themePreview(theme) {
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
