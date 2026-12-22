// ===== 픽셀 래스터라이저 + 사마귀/먹이 그리기 =====
'use strict';

// ---------- 색 ----------
function hex2rgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgb2hex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mix(a, b, t) {
  const A = hex2rgb(a), B = hex2rgb(b);
  return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
// 색상환 이동 램프 (Codixel hueRamp 아이디어, MIT): 어두울수록 파랑·보라 쪽으로, 밝을수록 따뜻한 노랑 쪽으로,
// 양 끝에선 채도를 조금 낮춰요. 그냥 검정/흰색을 섞는 것보다 훨씬 '그림' 같은 그림자가 나와요.
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function hsl2hex(h, s, l) {
  h = (((h % 360) + 360) % 360) / 60;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return rgb2hex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}
function toward(h, target, amt) { const d = ((target - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); }
const SHIFT = new Map();
function hueStep(hx, f, up) {
  const k = hx + (up ? '+' : '-') + f;
  let v = SHIFT.get(k);
  if (v !== undefined) return v;
  const [h, s, l] = rgb2hsl(...hex2rgb(hx));
  const amt = (s < 0.08 ? 0 : 38) * f; // 회색은 색상 이동 안 함
  if (up) v = hsl2hex(toward(h, 55, amt), s * (1 - 0.25 * f), l + (0.97 - l) * f * 0.95);
  else v = hsl2hex(toward(h, 250, amt), Math.min(1, s * (1 - 0.2 * f) + 0.06 * f), l * (1 - f * 0.92) + 0.05 * f);
  SHIFT.set(k, v);
  return v;
}
function dark(h, f) { return hueStep(h, f, false); }
function light(h, f) { return hueStep(h, f, true); }
const U32 = new Map();
function u32(h, a = 255) {
  const k = h + a;
  let v = U32.get(k);
  if (v === undefined) {
    const [r, g, b] = hex2rgb(h);
    v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    U32.set(k, v);
  }
  return v;
}
const OUTC = new Map();
function outlineOf(c, lit) {
  // 셀아웃(selout, Codixel 아이디어): 그림자 쪽은 짙은 보랏빛, 빛 받는 쪽(왼쪽 위)은 이웃 색의 덜 어두운 톤
  const k = c * 2 + (lit ? 1 : 0);
  let v = OUTC.get(k);
  if (v !== undefined) return v;
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
  const R = lit ? r * 0.55 + 10 : r * 0.3 + 14, G = lit ? g * 0.52 + 8 : g * 0.28 + 10, B = lit ? b * 0.5 + 22 : b * 0.34 + 26;
  v = ((255 << 24) | ((B | 0) << 16) | ((G | 0) << 8) | (R | 0)) >>> 0;
  if (OUTC.size > 4000) OUTC.clear();
  OUTC.set(k, v);
  return v;
}
// 테두리 빛(rim light): 빛 쪽 가장자리 픽셀을 한 단계 밝게
const RIMC = new Map();
function rimOf(c) {
  let v = RIMC.get(c);
  if (v !== undefined) return v;
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
  v = u32(light(rgb2hex(r, g, b), 0.22));
  if (RIMC.size > 4000) RIMC.clear();
  RIMC.set(c, v);
  return v;
}

// ---------- 버퍼 ----------
class PixBuf {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.img = new ImageData(w, h);
    this.d = new Uint32Array(this.img.data.buffer);
  }
  clear() { this.d.fill(0); }
  px(x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
  }
  bbox(x0, y0, x1, y1) {
    return [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0)), Math.min(this.w - 1, Math.ceil(x1)), Math.min(this.h - 1, Math.ceil(y1))];
  }
  circle(cx, cy, r, c) {
    if (r < 0.5) { this.px(cx, cy, c); return; }
    const [x0, y0, x1, y1] = this.bbox(cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1);
    const rr = r * r, w = this.w, d = this.d;
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        if (dx * dx + dy * dy <= rr) d[y * w + x] = c;
      }
    }
  }
  capsule(ax, ay, bx, by, ra, rb, c) {
    ra = Math.max(ra, 0.6); rb = Math.max(rb, 0.6);
    const R = Math.max(ra, rb);
    const [x0, y0, x1, y1] = this.bbox(Math.min(ax, bx) - R - 1, Math.min(ay, by) - R - 1, Math.max(ax, bx) + R + 1, Math.max(ay, by) + R + 1);
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1e-6, w = this.w, d = this.d;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - ay;
      for (let x = x0; x <= x1; x++) {
        const pxx = x + 0.5 - ax;
        let t = (pxx * vx + py * vy) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const r = ra + (rb - ra) * t;
        const ex = pxx - vx * t, ey = py - vy * t;
        if (ex * ex + ey * ey <= r * r) d[y * w + x] = c;
      }
    }
  }
  ellipse(cx, cy, rx, ry, ang, c) {
    rx = Math.max(rx, 0.6); ry = Math.max(ry, 0.6);
    const R = Math.max(rx, ry);
    const [x0, y0, x1, y1] = this.bbox(cx - R - 1, cy - R - 1, cx + R + 1, cy + R + 1);
    const co = Math.cos(ang), si = Math.sin(ang), w = this.w, d = this.d;
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const u = (dx * co + dy * si) / rx, v = (-dx * si + dy * co) / ry;
        if (u * u + v * v <= 1) d[y * w + x] = c;
      }
    }
  }
  poly(pts, c) {
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    for (const p of pts) { mnx = Math.min(mnx, p[0]); mny = Math.min(mny, p[1]); mxx = Math.max(mxx, p[0]); mxy = Math.max(mxy, p[1]); }
    const [x0, y0, x1, y1] = this.bbox(mnx, mny, mxx, mxy);
    const n = pts.length, w = this.w, d = this.d;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const pxx = x + 0.5;
        let inside = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
          if ((yi > py) !== (yj > py) && pxx < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) d[y * w + x] = c;
      }
    }
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.floor(x1); y1 = Math.floor(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, guard = 0;
    while (guard++ < 600) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // 투명 픽셀 중 불투명 이웃이 있으면 어두운 외곽선
  outline(x0 = 0, y0 = 0, x1 = this.w - 1, y1 = this.h - 1) {
    const w = this.w, h = this.h, s = this.d.slice(), d = this.d;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w - 1, x1); y1 = Math.min(h - 1, y1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        if (s[i] !== 0) continue;
        // 오른쪽/아래에 몸이 있으면 이 픽셀은 빛 쪽(왼쪽 위) 테두리
        const R = x < w - 1 ? s[i + 1] : 0, D = y < h - 1 ? s[i + w] : 0, L = x > 0 ? s[i - 1] : 0, U = y > 0 ? s[i - w] : 0;
        const n = R || D || L || U;
        if (n && (n >>> 24) > 200) d[i] = outlineOf(n, (R || D) && !L && !U);
      }
    }
  }
  // 빛이 왼쪽 위에서 올 때, 위·왼쪽이 비어 있고 오른쪽·아래가 차 있는 가장자리 픽셀을 밝게 (두께 1px 선은 건너뜀)
  rim(x0 = 0, y0 = 0, x1 = this.w - 1, y1 = this.h - 1) {
    const w = this.w, s = this.d.slice(), d = this.d;
    x0 = Math.max(1, x0); y0 = Math.max(1, y0); x1 = Math.min(w - 2, x1); y1 = Math.min(this.h - 2, y1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x, c = s[i];
      if (!c || (c >>> 24) < 250) continue;
      if ((!s[i - w] || !s[i - 1]) && s[i + 1] && s[i + w] && s[i + w + 1]) d[i] = rimOf(c);
    }
  }
  toCanvas(cv) {
    cv = cv || document.createElement('canvas');
    cv.width = this.w; cv.height = this.h;
    cv.getContext('2d').putImageData(this.img, 0, 0);
    return cv;
  }
}

// ---------- 결정적 난수 ----------
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- 체형 프리셋 (단위: 성충 몸길이 ≈ 100) ----------
const SHAPES = {
  slim:   { thLen: 30, thW: 2.6, thAng: 46, abdLen: 50, abdW: 5.6, headR: 5, eyeR: 2.7, cox: 12, fem: 15, femW: 2.4, tib: 10, leg: 25, legW: 1.1, wing: 1.06, ant: 24, bodyH: 12 },
  broad:  { thLen: 24, thW: 3.3, thAng: 48, abdLen: 44, abdW: 8.4, headR: 5.6, eyeR: 2.9, cox: 11, fem: 14, femW: 2.9, tib: 9, leg: 24, legW: 1.2, wing: 1.0, ant: 22, bodyH: 12 },
  small:  { thLen: 19, thW: 3.0, thAng: 50, abdLen: 36, abdW: 7.4, headR: 6.4, eyeR: 3.4, cox: 9, fem: 11.5, femW: 2.6, tib: 7.5, leg: 21, legW: 1.2, wing: 1.0, ant: 20, bodyH: 10 },
  flower: { thLen: 18, thW: 3.2, thAng: 52, abdLen: 34, abdW: 10, headR: 6.2, eyeR: 3.2, cox: 9, fem: 11, femW: 2.6, tib: 7, leg: 22, legW: 1.2, wing: 0.95, ant: 18, bodyH: 11, petal: 4 },
  leaf:   { thLen: 22, thW: 3.0, thAng: 44, abdLen: 40, abdW: 9, headR: 5.4, eyeR: 2.8, cox: 10, fem: 13, femW: 2.6, tib: 8.5, leg: 24, legW: 1.1, wing: 1.08, ant: 20, bodyH: 11, shieldW: 10, shieldType: 'diamond' },
  ghost:  { thLen: 20, thW: 2.8, thAng: 50, abdLen: 36, abdW: 8, headR: 5.4, eyeR: 2.8, cox: 9.5, fem: 12, femW: 2.3, tib: 8, leg: 24, legW: 1.0, wing: 1.08, ant: 16, bodyH: 12, crest: 11 },
  violin: { thLen: 44, thW: 1.7, thAng: 52, abdLen: 40, abdW: 6, headR: 4.6, eyeR: 2.4, cox: 10, fem: 13, femW: 2.0, tib: 8, leg: 30, legW: 0.9, wing: 1.02, ant: 16, bodyH: 14, coneLen: 9 },
  stick:  { thLen: 40, thW: 1.8, thAng: 40, abdLen: 58, abdW: 3.6, headR: 4.2, eyeR: 2.3, cox: 11, fem: 14, femW: 1.9, tib: 9, leg: 32, legW: 0.85, wing: 0.95, ant: 18, bodyH: 13 },
  cone:   { thLen: 30, thW: 2.1, thAng: 50, abdLen: 42, abdW: 6, headR: 4.8, eyeR: 2.5, cox: 10.5, fem: 13.5, femW: 2.2, tib: 8.5, leg: 27, legW: 1.0, wing: 1.04, ant: 16, bodyH: 13, coneLen: 8 },
  shield: { thLen: 24, thW: 3.0, thAng: 44, abdLen: 42, abdW: 9, headR: 5.4, eyeR: 2.9, cox: 11, fem: 14, femW: 2.8, tib: 9, leg: 24, legW: 1.2, wing: 1.04, ant: 22, bodyH: 12, shieldW: 10, shieldType: 'round' },
  ground: { thLen: 16, thW: 3.0, thAng: 40, abdLen: 30, abdW: 7.2, headR: 6.0, eyeR: 3.2, cox: 9, fem: 11, femW: 2.4, tib: 7, leg: 30, legW: 1.1, wing: 1.0, ant: 18, bodyH: 13 },
  ant:    { thLen: 16, thW: 2.6, thAng: 42, abdLen: 30, abdW: 7.6, headR: 6.2, eyeR: 3.2, cox: 8.5, fem: 10.5, femW: 2.3, tib: 7, leg: 24, legW: 1.1, wing: 0.95, ant: 22, bodyH: 11 },
  bark:   { thLen: 18, thW: 3.6, thAng: 34, abdLen: 38, abdW: 9, headR: 5.8, eyeR: 3.2, cox: 9.5, fem: 12, femW: 2.6, tib: 8, leg: 27, legW: 1.2, wing: 1.02, ant: 22, bodyH: 9 },
  boxer:  { thLen: 16, thW: 3.1, thAng: 52, abdLen: 32, abdW: 7.6, headR: 6.6, eyeR: 3.4, cox: 9, fem: 11, femW: 3.4, tib: 7, leg: 21, legW: 1.2, wing: 1.0, ant: 18, bodyH: 10 },
};
const SHAPE_CACHE = new Map();
function shapeOf(sp) {
  let P = SHAPE_CACHE.get(sp.id);
  if (!P) {
    P = Object.assign({}, SHAPES[sp.shape] || SHAPES.slim, sp.o || {});
    P.f = new Set(sp.f || []);
    const r = rng(hashStr(sp.id));
    P.mot = Array.from({ length: 16 }, () => [r(), r() * 2 - 1, r()]);
    SHAPE_CACHE.set(sp.id, P);
  }
  return P;
}
// 화면 몸길이(px): 실제 크기를 적당히 압축
function adultPx(sp) { return Math.max(48, Math.min(96, 44 + sp.len * 4.4)); }

// 팔레트 계산 (단계별 색 변화, 반짝이, 실루엣, 허물)
function paletteOf(sp, o) {
  let c = Object.assign({}, sp.c);
  const st = o.stage;
  const over = sp['n' + st];
  if (over) c = Object.assign(c, over);
  else if (sp.n0 && st < 3) { // 아기 때 다른 색 → 점점 어른 색
    const k = st / 3;
    for (const key of Object.keys(sp.n0)) c[key] = mix(sp.n0[key], sp.c[key] || sp.c.b, k);
  }
  c.w = c.w || c.b; c.e = c.e || light(c.b, 0.4);
  if (o.shiny) {
    for (const k of ['b', 'w', 'a', 's', 'l']) if (c[k]) c[k] = mix(c[k], '#ffd23a', 0.5);
    c.e = '#ff7ab8';
  }
  if (o.metalT !== undefined && sp.f && sp.f.includes('metallic')) {
    const k = 0.5 + 0.5 * Math.sin(o.metalT);
    c.b = mix(sp.c.b, sp.c.l, k * 0.55); c.w = mix(sp.c.w, '#8a5ad8', k * 0.5);
  }
  if (o.night) c.e = mix(c.e, '#1e1428', 0.75);
  const P = {
    b: c.b, s: c.s || dark(c.b, 0.32), l: c.l || light(c.b, 0.38),
    w: c.w, ws: dark(c.w, 0.3), wl: light(c.w, 0.35),
    e: c.e, el: light(c.e, 0.7), pupil: dark(c.e, 0.8),
    a: c.a || dark(c.b, 0.2), far: dark(c.b, 0.42), farS: dark(c.b, 0.58),
    raw: c,
  };
  if (o.ghost) { // 허물: 연한 반투명 느낌
    for (const k of Object.keys(P)) if (typeof P[k] === 'string') P[k] = mix(P[k], '#efe2bc', 0.72);
  }
  if (o.silhouette) {
    for (const k of Object.keys(P)) if (typeof P[k] === 'string') P[k] = o.silhouette;
  }
  return P;
}

// 2관절 IK (무릎이 위로)
function ik(hx, hy, fx, fy, a, b) {
  const dx = fx - hx, dy = fy - hy;
  let d = Math.hypot(dx, dy);
  d = Math.min(d, a + b - 0.01);
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d || 1)));
  const off = Math.acos(cosA);
  const k1 = [hx + a * Math.cos(base - off), hy + a * Math.sin(base - off)];
  const k2 = [hx + a * Math.cos(base + off), hy + a * Math.sin(base + off)];
  return k1[1] < k2[1] ? k1 : k2;
}
const D2R = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 사마귀 그리기
 * o: { ox, oy (발 기준점), size(px), flip(1/-1), rot, stage, t, walk, walking, strike, hold, groom, drink, display, headTurn, headAng, shiny, night, ghost, silhouette, noAnim, preyHold }
 */
function drawMantis(B, sp, o) {
  const P = shapeOf(sp), F = P.f;
  const st = o.stage, adult = st === 4, sub = st === 3;
  const C = paletteOf(sp, o);
  const s = o.size / 100;
  const t = o.noAnim ? 0 : o.t;
  const fl = o.flip || 1, rot = o.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
  const OX = o.ox, OY = o.oy;
  const T = (x, y) => { const X = x * fl; return [OX + (X * cr - y * sr) * s, OY + (X * sr + y * cr) * s]; };
  const A = a => fl * a + rot; // 각도 변환
  const col = h => u32(h);
  const cap = (a, b, ra, rb, c) => { const p = T(a[0], a[1]), q = T(b[0], b[1]); B.capsule(p[0], p[1], q[0], q[1], ra * s, rb * s, col(c)); };
  const ell = (p, rx, ry, ang, c) => { const q = T(p[0], p[1]); B.ellipse(q[0], q[1], rx * s, ry * s, A(ang), col(c)); };
  const cir = (p, r, c) => { const q = T(p[0], p[1]); B.circle(q[0], q[1], r * s, col(c)); };
  const dot = (p, c) => { const q = T(p[0], p[1]); B.px(q[0], q[1], col(c)); };
  const ln = (a, b, c) => { const p = T(a[0], a[1]), q = T(b[0], b[1]); B.line(p[0], p[1], q[0], q[1], col(c)); };
  const poly = (pts, c) => B.poly(pts.map(p => T(p[0], p[1])), col(c));
  const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
  const dirv = a => [Math.cos(a), Math.sin(a)];
  const OL = 0.95 / Math.max(s, 0.2); // 1px 외곽선 (단위)
  const capO = (a, b, ra, rb, c) => { cap(a, b, ra + OL, rb + OL, dark(c, 0.62)); cap(a, b, ra, rb, c); };
  // 음영 튜브: 그림자 → 본색 → 하이라이트
  const tube = (a, b, ra, rb, base, sh, li, outl) => {
    if (outl) cap(a, b, ra + OL, rb + OL, dark(base, 0.62));
    cap(a, b, ra, rb, sh);
    const up = 0.5 / Math.max(s, 0.3);
    cap([a[0], a[1] - up], [b[0], b[1] - up], ra * 0.82, rb * 0.82, base);
    if (li && Math.min(ra, rb) * s > 1.6) cap([a[0], a[1] - ra * 0.45], [b[0], b[1] - rb * 0.45], ra * 0.3, rb * 0.3, li);
  };

  // 나이에 따른 비율
  const young = (4 - st) / 4; // 1 → 아기
  const headR = P.headR * (1.34 + young * 0.32), eyeR = P.eyeR * (1.16 + young * 0.79), femW = P.femW * (1.26 - young * 0.26), detail = s > 0.42;
  const legK = 1.22 + young * 0.1;
  const breath = o.noAnim ? 0 : Math.sin(t * 2.2) * 0.04;
  const sway = o.noAnim ? 0 : Math.sin(t * 1.15) * 1.1 * (o.walking ? 0.4 : 1) * (1 - (o.strike || 0));

  // ----- 자세 -----
  const strike = o.strike || 0, hold = o.hold || 0, groom = o.groom || 0, drink = o.drink || 0, disp = adult ? (o.display || 0) : 0;
  const alert = o.alertPose || 0, rest = o.restPose || 0;
  let thA = lerp(lerp(P.thAng, 68, alert), 19, rest);
  thA = lerp(thA, 24, strike); thA = lerp(thA, 62, hold); thA = lerp(thA, 18, drink); thA = lerp(thA, 64, disp);
  thA = thA * D2R;
  const bodyH = P.bodyH * legK * (adult ? 1.34 : sub ? 1.14 : 1) * (1 + alert * 0.07 - rest * 0.17);
  const M = [sway * 0.3, -bodyH + (o.walking ? Math.sin(o.walk * 2) * 0.4 : 0)];
  const thD = [Math.cos(-thA), Math.sin(-thA)];
  const thPerpDn = [-thD[1], thD[0]]; // 아래쪽 수직
  const thLen = P.thLen * (1 - young * 0.05);
  const Pend = add(add(M, thD, thLen), [sway, 0]);

  // 다리 발 위치
  const legL = P.leg * legK;
  const w = o.walk || 0, walking = !!o.walking;
  const foot = (bx, ph) => {
    if (!walking) return [bx, 0];
    const sn = Math.sin(w + ph);
    return [bx + sn * 3.2, -Math.max(0, Math.cos(w + ph)) * 2.2];
  };
  const legW = P.legW * 0.85, thighK = 1.7 - young * 0.5;
  const drawLeg = (hip, ft, nom, cBase, cSh, lobe, near) => {
    const d0 = Math.hypot(nom[0] - hip[0], nom[1] - hip[1]);
    const a = d0 * 0.58, b = d0 * 0.6;
    const k = ik(hip[0], hip[1], ft[0], ft[1], a, b);
    if (near) { cap(hip, k, legW * thighK + OL, legW + OL, dark(cBase, 0.6)); cap(k, ft, legW + OL, legW * 0.75 + OL, dark(cBase, 0.6)); }
    cap(hip, k, legW * thighK, legW, cBase);
    cap(k, ft, legW, legW * 0.75, near ? cSh : cBase);
    if (near && detail) { ln([hip[0], hip[1] - legW * 0.8], [k[0], k[1] - legW * 0.4], C.l); dot(k, C.l); }
    const tar = [ft[0] + (ft[0] > hip[0] ? 2.2 : -2.2), ft[1]];
    ln(ft, tar, cSh);
    if (lobe) {
      const mid = [(hip[0] + k[0]) / 2, (hip[1] + k[1]) / 2 - lobe * 0.35];
      const ang = Math.atan2(k[1] - hip[1], k[0] - hip[0]);
      const rim = near ? (C.raw.pr || C.s) : cBase;
      if (near) ell(mid, lobe * 1.05 + OL, lobe * 0.62 + OL, ang, dark(cBase, 0.6));
      ell(mid, lobe * 1.05, lobe * 0.62, ang, rim);
      ell([mid[0], mid[1] - 0.4], lobe * 0.85, lobe * 0.45, ang, cBase);
      if (lobe > 3) { ell([mid[0] - Math.cos(ang) * lobe * 0.45, mid[1] - lobe * 0.3], lobe * 0.62, lobe * 0.5, ang, rim); ell([mid[0] - Math.cos(ang) * lobe * 0.45, mid[1] - lobe * 0.42], lobe * 0.45, lobe * 0.34, ang, near ? C.l : cBase); }
    }
  };
  const petal = F.has('petals') ? (P.petal || 4) : F.has('legLobes') ? 2.2 : 0;
  const hipM = add(M, [2.5, 1.2]), hipH = add(M, [-3.5, 1.6]);
  const fa = legL * 0.52, fb = legL * 0.6;

  // ----- 위협 자세: 뒷날개 펼침 (몸 뒤) -----
  const wingBase = add(M, [-0.5, -1.5]);
  if (disp > 0.05) {
    const hwC = C.raw.hw || C.wl;
    const r1 = P.abdLen * 0.62 * disp, r2 = P.abdLen * 0.5 * disp;
    const ang = -112 * D2R;
    const ctr = add(wingBase, dirv(ang), r1 * 0.55);
    ell(ctr, r1, r2, ang, dark(hwC, 0.25));
    ell(add(ctr, [0, -0.6]), r1 * 0.9, r2 * 0.86, ang, hwC);
    if (F.has('hwEyes') || F.has('eyespot')) {
      const e1 = C.raw.eye1 || '#2a2438', e2 = C.raw.eye2 || '#e8a030', e3 = C.raw.eye3 || '#fff';
      const spots = F.has('hwEyes') && sp.id === 'pseudempusa' ? [[0.2, -0.3], [0.5, 0.25], [0.65, -0.3], [0.85, 0.1]] : [[0.55, 0]];
      for (const [u, v] of spots) {
        const p = add(add(wingBase, dirv(ang), r1 * (0.3 + u * 1.1)), dirv(ang + Math.PI / 2), v * r2);
        cir(p, 3.6 * disp, e2); cir(p, 2.4 * disp, e1); cir(add(p, [-0.6, -0.6]), 0.9 * disp, e3);
      }
    } else {
      for (let i = 0; i < 5; i++) ln(wingBase, add(wingBase, dirv(ang + (i - 2) * 0.3), r1 * 1.6), dark(hwC, 0.35));
    }
    // 앞날개도 들림
    ell(add(wingBase, dirv(-130 * D2R), P.abdLen * 0.45), P.abdLen * 0.48, P.abdW * 0.7, -130 * D2R, C.w);
  }

  // ----- 먼 쪽 다리 -----
  const fM = (adult ? 17 : 15) * legK * legL / 25 / 1.22, fH = (adult ? -27 : -23) * legK * legL / 25 / 1.22;
  drawLeg(add(hipM, [-0.8, -0.6]), foot(fM * 0.62, Math.PI), [fM * 0.62, 0], C.far, C.farS, petal * 0.85);
  drawLeg(add(hipH, [-0.8, -0.6]), foot(fH * 0.68, 0), [fH * 0.68, 0], C.far, C.farS, petal * 0.85);

  // ----- 앞다리(낫) 계산 -----
  const poseAng = (rest, sk, hd, gr, dk, dp) => {
    let a = rest; a = lerp(a, sk, strike); a = lerp(a, hd, hold); a = lerp(a, gr, groom); a = lerp(a, dk, drink); a = lerp(a, dp, disp); return a * D2R;
  };
  const groomWig = groom ? Math.sin(t * 9) * 8 : 0;
  const basePose = (base, up, folded) => lerp(lerp(base, up, alert), folded, rest);
  const cxA = poseAng(basePose(66, 40, 73), 8, 38, 29 + groomWig, 60, -40);
  const fmA = poseAng(basePose(-52, -35, -106), -14, -96, -116, -70, -78);
  const tbA = poseAng(basePose(108, 100, 153), 22, 158, 150, 115, -140);
  const coxaBase = add(add(M, thD, thLen * 0.8), thPerpDn, P.thW * 0.35);
  const foreLeg = (base, dA, cBase, cSh, cLi, near) => {
    const K1 = add(base, dirv(cxA + dA), P.cox);
    const K2 = add(K1, dirv(fmA + dA), P.fem);
    const K3 = add(K2, dirv(tbA + dA), P.tib);
    const box = F.has('boxing') ? C.raw.box : null;
    // 코사(밑마디)
    tube(base, K1, femW * 0.85, femW * 0.7, cBase, cSh, near ? cLi : null, near);
    if (near && F.has('coxaSpot') && C.raw.coxa) {
      const m = [(base[0] + K1[0]) / 2, (base[1] + K1[1]) / 2];
      cir(m, femW * 0.75, C.raw.coxa);
      if (C.raw.coxa2) cir(m, femW * 0.32, C.raw.coxa2);
    }
    if (petal && near && sp.shape === 'flower') ell(add(K1, [0, 0]), petal * 0.5, petal * 0.35, cxA, cBase);
    // 넓적다리 (가시 포함)
    tube(K1, K2, femW * 0.85, femW, box || (near ? light(cBase, 0.12) : cBase), box ? dark(box, 0.3) : cSh, near ? (box ? light(box, 0.3) : cLi) : null, near);
    if (near && s > 0.35) {
      const pd = dirv(fmA + Math.PI / 2);
      const ns = s > 0.6 ? 5 : 3; for (let i = 1; i <= ns; i++) { const q = add(K1, [K2[0] - K1[0], K2[1] - K1[1]], i / (ns + 0.7)); ln(add(q, pd, femW * 0.8), add(q, pd, femW + 1.3 + (i % 2) * 0.8), i % 2 ? C.l : light(cBase, 0.25)); }
      if (detail) { const q = add(K1, [K2[0] - K1[0], K2[1] - K1[1]], 0.3); ln(q, add(q, [K2[0] - K1[0], K2[1] - K1[1]], 0.5), cSh); }
    }
    // 종아리 + 발톱
    if (near) cap(K2, K3, femW * 0.55 + OL, femW * 0.35 + OL, dark(cBase, 0.62));
    cap(K2, K3, femW * 0.55, femW * 0.35, box || cBase);
    const hook = add(K3, dirv(tbA + 2.1), 1.6);
    ln(K3, hook, cSh);
    return { K1, K2, K3 };
  };
  foreLeg(add(coxaBase, [-1.4, -0.4]), -6 * D2R, C.far, C.farS, null, false);

  // ----- 배 -----
  const nSeg = 6;
  const curl = adult ? -0.01 : sub ? 0.05 : 0.22 + young * 0.06;
  let ang = Math.PI - 0.08 + (adult ? 0.24 - rest * 0.1 : 0.1);
  const abdLen = P.abdLen * (1 - young * 0.12), segL = abdLen / nSeg;
  const prof = [0.62, 0.86, 1, 0.98, 0.82, 0.5];
  const abdPts = [add(M, [0.5, 0.3])];
  for (let i = 0; i < nSeg; i++) {
    ang += curl;
    abdPts.push(add(abdPts[i], dirv(ang), segL));
  }
  const abdW = P.abdW * (adult ? (P.abdW < 7 ? 1.26 : 1.1) : 1) * (1 + breath) * (sp.shape === 'ant' && !adult ? 1.15 : 1);
  if (F.has('lobes')) {
    for (let i = 1; i < nSeg; i++) {
      const p = abdPts[i], q = abdPts[i + 1];
      const a2 = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const pd = dirv(a2 + Math.PI / 2);
      const m = add([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], pd, abdW * prof[i] * 0.85);
      ell(m, segL * 0.55, abdW * 0.45, a2 + 0.3, i % 2 ? C.s : C.b);
    }
  }
  for (let i = 0; i < nSeg; i++) cap(abdPts[i], abdPts[i + 1], abdW * prof[i], abdW * prof[i + 1], C.s);
  for (let i = 0; i < nSeg; i++) cap([abdPts[i][0], abdPts[i][1] - 0.6], [abdPts[i + 1][0], abdPts[i + 1][1] - 0.6], abdW * prof[i] * 0.8, abdW * prof[i + 1] * 0.8, C.b);
  if (abdW * s > 2.2) for (let i = 0; i < nSeg; i++) cap([abdPts[i][0], abdPts[i][1] - abdW * prof[i] * 0.5], [abdPts[i + 1][0], abdPts[i + 1][1] - abdW * prof[i + 1] * 0.5], abdW * prof[i] * 0.22, abdW * prof[i + 1] * 0.22, C.l);
  // 마디 줄무늬 (날개 없을 때)
  if (!adult) {
    for (let i = 1; i < nSeg; i++) {
      const p = abdPts[i], q = abdPts[i + 1];
      const a2 = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2;
      const r = abdW * prof[i] * 0.7;
      ln(add(p, dirv(a2), -r), add(p, dirv(a2), r * 0.4), C.s);
    }
  }
  const abdEnd = abdPts[nSeg];
  if (adult && detail) for (let i = 1; i < nSeg; i++) { const p = abdPts[i], q = abdPts[i + 1], a2 = Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2, rr = abdW * prof[i]; ln(add(p, dirv(a2), rr * 0.3), add(p, dirv(a2), rr * 0.92), dark(C.b, 0.42)); }
  if (F.has('mottle') && !adult) for (let i = 0; i < 6; i++) { const m = P.mot[i]; const k = Math.floor(m[0] * nSeg); dot(add(abdPts[k], [0, m[1] * abdW * 0.5]), C.raw.mot || C.s); }

  // ----- 날개 -----
  if ((adult || sub) && !F.has('noWings')) {
    const short = F.has('shortWings');
    let wl = sub ? abdLen * 0.22 : abdLen * (P.wing || 1) * (short ? 0.5 : 1);
    const wa = Math.atan2(abdEnd[1] - abdPts[0][1], abdEnd[0] - abdPts[0][0]) - 0.03;
    const wd = dirv(wa), wpUp = dirv(wa - Math.PI / 2);
    const wr = abdW * (sub ? 0.6 : 0.82) * (sp.shape === 'leaf' || sp.shape === 'shield' ? 1.12 : 1);
    const ctr = add(add(wingBase, wd, wl * 0.5), wpUp, abdW * 0.3);
    if (disp < 0.5) {
      ell(ctr, wl * 0.52, wr, wa, C.ws);
      ell(add(ctr, [0, -0.55]), wl * 0.5 - 0.5, wr * 0.86, wa, C.w);
      if (wl * s > 14) {
        // 하이라이트와 맥
        ell(add(add(ctr, wpUp, wr * 0.45), [0, -0.3]), wl * 0.4, wr * 0.22, wa, C.wl);
        ln(add(wingBase, wd, 3), add(ctr, wd, wl * 0.44), C.ws);
        if (adult && detail && wl * s > 20) {
          ln(add(add(wingBase, wd, wl * 0.08), wpUp, wr * 0.95), add(add(wingBase, wd, wl * 0.78), wpUp, wr * 0.86), dark(C.w, 0.18));
          ln(add(add(wingBase, wd, wl * 0.2), wpUp, -wr * 0.22), add(add(wingBase, wd, wl * 0.93), wpUp, -wr * 0.02), C.ws);
          for (let i = 0; i < 6; i++) { const b = add(add(wingBase, wd, wl * (0.24 + i * 0.115)), wpUp, wr * 0.42); ln(b, add(add(b, wd, wl * 0.05), wpUp, -wr * 0.4), i % 2 ? C.ws : C.wl); }
        }
        if (F.has('wingVeins')) for (let i = 1; i < 5; i++) { const b = add(wingBase, wd, wl * i / 5.2); ln(b, add(add(b, wd, wl * 0.12), wpUp, -wr * 0.8), C.ws); }
        if (F.has('wingEdge')) cap(add(add(wingBase, wd, 2), wpUp, -wr * 0.55), add(add(wingBase, wd, wl * 0.92), wpUp, -wr * 0.25), 0.9, 0.6, C.a);
        if (F.has('stigma')) cir(add(add(wingBase, wd, wl * 0.36), wpUp, wr * 0.2), 1.3, '#fbfbf2');
        if (F.has('wingBand')) for (const u of [0.35, 0.62, 0.85]) { const b = add(wingBase, wd, wl * u); cap(add(b, wpUp, wr * 0.8), add(b, wpUp, -wr * 0.8), 1.1, 1.1, C.a); }
        if (F.has('eyespot')) {
          const p = add(add(wingBase, wd, wl * 0.45), wpUp, wr * 0.05);
          cir(p, wr * 0.62, C.raw.eye1); cir(p, wr * 0.38, C.raw.eye2); cir(add(p, [-0.5, -0.5]), wr * 0.16, C.raw.eye3);
        }
        if (F.has('stripe')) ln(add(add(wingBase, wd, 2), wpUp, wr * 0.55), add(add(wingBase, wd, wl * 0.9), wpUp, wr * 0.35), C.a);
        if (F.has('mottle')) for (const m of P.mot) dot(add(add(wingBase, wd, wl * (0.12 + m[0] * 0.8)), wpUp, m[1] * wr * 0.75), m[2] > 0.5 && C.raw.mot2 ? C.raw.mot2 : (C.raw.mot || C.ws));
      }
    }
  }

  // ----- 번식 무늬 (v4.0) -----
  if (sp.pat && !o.silhouette) {
    const a0 = add(M, [-2, -1]), e0 = abdEnd, wa = Math.atan2(e0[1] - a0[1], e0[0] - a0[0]), wd = dirv(wa), up = dirv(wa - Math.PI / 2), LL = Math.hypot(e0[0] - a0[0], e0[1] - a0[1]), rr = abdW * 0.75;
    const at = (u, v) => add(add(a0, wd, LL * u), up, v * rr), hi = '#fff7c8', dk = dark(C.w, 0.62);
    if (sp.pat === 1) for (const [u, v] of [[0.26, 0.42], [0.5, 0.1], [0.73, 0.4], [0.88, 0]]) { const q = at(u, v); cir(q, 1.7, '#ffd84a'); dot(q, hi); if (detail) { const k = 2.6; ln(add(q, [-k, 0]), add(q, [k, 0]), '#ffd84a'); ln(add(q, [0, -k]), add(q, [0, k]), '#ffd84a'); dot(q, '#ffffff'); } }
    else if (sp.pat === 2) for (let i = 0; i < 6; i++) { const u = 0.14 + i * 0.145; poly([at(u, 1), at(u + 0.065, 1), at(u + 0.03, i % 2 ? -0.55 : -0.2)], dk); }
    else if (sp.pat === 3) { const q = at(0.5, 0.18); cir(q, rr * 0.62, '#f4f0ff'); cir(add(q, [rr * 0.3, -rr * 0.18]), rr * 0.5, dark(C.w, 0.35)); for (const [u, v] of [[0.24, 0.3], [0.78, 0.25]]) dot(at(u, v), '#ffffff'); }
    else if (sp.pat === 4) { const g = ['#6a4ae0', '#3a78f0', '#e05ad0', '#ffffff', '#8ae8ff']; for (let i = 0; i < 5; i++) ell(at(0.2 + i * 0.16, 0.15 + Math.sin(i * 2) * 0.3), LL * 0.1, rr * 0.42, wa, g[i % 3]); for (let i = 0; i < 12; i++) { const m = P.mot[i]; dot(at(0.12 + m[0] * 0.8, m[1] * 0.8), g[3 + (i & 1)]); } }
  }

  // ----- 가까운 쪽 다리 -----
  drawLeg(hipH, foot(fH, Math.PI), [fH, 0], C.b, C.s, petal, true);
  drawLeg(hipM, foot(fM, 0), [fM, 0], C.b, C.s, petal, true);

  // ----- 가슴(앞가슴) + 방패 -----
  if (P.shieldW && (adult || sub || P.shieldW > 6)) {
    const sw = P.shieldW * (adult ? 1 : 0.55 + st * 0.1);
    const sc = add(M, thD, thLen * 0.5);
    if (P.shieldType === 'diamond') {
      const pu = [-thPerpDn[0], -thPerpDn[1]];
      const b0 = add(M, thD, thLen * 0.12), b1 = add(M, thD, thLen * 0.98);
      const m1 = add(add(M, thD, thLen * 0.45), pu, sw), m2 = add(add(M, thD, thLen * 0.5), thPerpDn, sw * 0.8);
      poly([b0, m1, b1, m2], C.s);
      poly([add(b0, [0, -0.6]), add(m1, [0, -0.3]), add(b1, [0, -0.6]), add(m2, [0, -1.2])], C.b);
      ln(add(M, thD, thLen * 0.2), add(M, thD, thLen * 0.9), C.l);
    } else {
      ell(sc, thLen * 0.52, sw, -thA, C.s);
      ell(add(sc, [0, -0.6]), thLen * 0.5 - 0.6, sw * 0.88, -thA, C.b);
      ell(add(sc, thPerpDn, -sw * 0.45), thLen * 0.36, sw * 0.25, -thA, C.l);
    }
  }
  if (detail) { const q = add(M, thD, thLen * 0.74); ell(q, thLen * 0.2, P.thW * 1.42 + OL, -thA, dark(C.b, 0.62)); }
  tube(M, Pend, P.thW * 1.15, P.thW * 0.85, C.b, C.s, C.l, true);
  if (detail) { const q = add(M, thD, thLen * 0.74); ell(q, thLen * 0.19, P.thW * 1.36, -thA, C.s); ell(add(q, [0, -0.7]), thLen * 0.17, P.thW * 1.08, -thA, C.b); ln(add(add(M, thD, thLen * 0.12), thPerpDn, -P.thW * 0.3), add(add(M, thD, thLen * 0.94), thPerpDn, -P.thW * 0.3), C.l); }
  if (F.has('stripe')) ln(add(M, thPerpDn, -P.thW * 0.4), add(Pend, thPerpDn, -P.thW * 0.3), C.a);
  if (F.has('spikes') && s > 0.4) for (let i = 1; i <= 4; i++) dot(add(add(M, thD, thLen * i / 5), thPerpDn, -P.thW - 1.1), C.l);
  if (F.has('chest') && C.raw.chest) cir(add(coxaBase, thPerpDn, P.thW * 0.6), femW * 0.6, C.raw.chest);
  if (F.has('mottle') && thLen * s > 12) for (let i = 0; i < 4; i++) dot(add(M, thD, thLen * (0.2 + P.mot[i][0] * 0.7)), C.raw.mot || C.s);

  // ----- 머리 -----
  const headTurn = o.headTurn || 0;
  let hA = (o.headAng || 0) + 18 * D2R; // 살짝 아래를 봄
  hA = lerp(hA, 55 * D2R, drink); hA = lerp(hA, 40 * D2R, hold);
  const Hc = add(Pend, thD, headR * 0.5);
  const hd = dirv(hA), hp = dirv(hA + Math.PI / 2); // 머리 앞 방향, 아래 방향
  const HH = (u, v) => [Hc[0] + hd[0] * u + hp[0] * v, Hc[1] + hd[1] * u + hp[1] * v];
  const eyeC = C.e;

  // 볏/뿔 (머리 뒤쪽에 먼저)
  const top = HH(-headR * 0.2, -headR * 0.75);
  if (F.has('cone') || P.coneLen && F.has('cone')) {
    const cl = (P.coneLen || 8) * (0.5 + st * 0.125);
    const ca = hA - 100 * D2R;
    const tip = add(top, dirv(ca), cl);
    poly([add(top, dirv(hA), -1.6), add(top, dirv(hA), 1.6), tip], C.s);
    poly([add(top, dirv(hA), -1.0), add(top, dirv(hA), 0.9), add(tip, [0, 0.6])], C.b);
    if (F.has('coneLeaf')) ell(add(top, dirv(ca), cl * 0.75), cl * 0.35, 1.8, ca, C.b);
    if (sp.id === 'phyllovates' || sp.id === 'empusa') { ln(tip, add(tip, dirv(ca - 0.6), 2), C.s); ln(tip, add(tip, dirv(ca + 0.6), 2), C.s); }
  }
  if (F.has('crest')) {
    const cl = (P.crest || 10) * (0.45 + st * 0.14);
    const ca = hA - 118 * D2R;
    const c1 = add(top, dirv(ca), cl * 0.5);
    ell(c1, cl * 0.6, cl * 0.24, ca, C.s);
    ell(add(c1, dirv(ca), cl * 0.2), cl * 0.42, cl * 0.3, ca + 0.4, C.b);
    ell(add(c1, dirv(ca), -cl * 0.15), cl * 0.3, cl * 0.22, ca - 0.5, C.b);
    ln(top, add(top, dirv(ca), cl * 0.95), C.s);
  }
  if (F.has('crown')) for (let i = -1; i <= 1; i++) { const b = add(top, dirv(hA), i * 1.4); poly([add(b, dirv(hA), -0.9), add(b, dirv(hA), 0.9), add(b, dirv(hA - Math.PI / 2 + i * 0.3), 3.2)], C.s); }

  // 더듬이
  const antL = P.ant * (0.72 + st * 0.13);
  const antSw = o.noAnim ? 0 : Math.sin(t * 1.7) * 0.12;
  const antBase = HH(headR * 0.15, -headR * 0.55);
  for (const k of [0, 1]) {
    const a0 = hA - (headTurn > 0.5 ? (k ? 55 : 125) : (k ? 68 : 80)) * D2R + antSw * (k ? 1 : -1);
    const m1 = add(antBase, dirv(a0), antL * 0.5);
    const m2 = add(m1, dirv(a0 + (headTurn > 0.5 ? (k ? 0.5 : -0.5) : 0.45)), antL * 0.5);
    const cc = k ? C.s : C.far;
    ln(antBase, m1, cc); ln(m1, m2, cc);
    if (sp.id === 'empusa' && adult && s > 0.5) for (let i = 1; i < 4; i++) dot(add(add(antBase, dirv(a0), antL * i / 5), dirv(a0 + 1.4), 1), cc);
  }

  if (headTurn > 0.5) {
    // 정면: 역삼각형 머리 + 두 눈 (나를 봐요!)
    const hw = headR * 1.25;
    poly([HH(-1, -hw), HH(-1, hw), HH(headR * 1.25, 0)].map(p => p), C.s);
    // 정면 머리는 화면 기준 삼각형으로 직접
    const c0 = T(Hc[0], Hc[1]);
    const R = headR * s;
    B.poly([[c0[0] - R * 1.3, c0[1] - R * 0.55], [c0[0] + R * 1.3, c0[1] - R * 0.55], [c0[0], c0[1] + R * 1.25]], col(C.s));
    B.poly([[c0[0] - R * 1.15, c0[1] - R * 0.7], [c0[0] + R * 1.15, c0[1] - R * 0.7], [c0[0], c0[1] + R * 1.0]], col(C.b));
    const er = eyeR * s * 0.95;
    for (const sx of [-1, 1]) {
      const ex = c0[0] + sx * R * 1.0, ey = c0[1] - R * 0.55;
      B.circle(ex, ey, er, col(eyeC));
      B.px(ex - er * 0.35, ey - er * 0.45, col(C.el));
      B.circle(ex + sx * -0.3, ey + 0.2, Math.max(0.6, er * 0.28), col(C.pupil));
    }
    B.px(c0[0], c0[1] + R * 0.8, col(C.s));
  } else {
    // 옆모습 (v4.0: 정수리-눈-뾰족한 입으로 이어지는 쐐기꼴. 어릴수록 둥글게)
    const wg = (k, dy) => [[-0.86, -0.42], [-0.35, -0.86], [0.42, -0.92], [0.98, -0.42], [0.9, 0.28], [0.52, 1.2 + (hold ? Math.sin(t * 14) * 0.15 : 0)], [0.08, 1.16], [-0.5, 0.42]].map(([u, v]) => { const q = HH(headR * u * k, headR * v * k); return [q[0], q[1] + dy]; });
    if (young > 0.4 || !detail) {
      ell(Hc, headR * 0.95 + OL, headR * 0.78 + OL, hA, dark(C.b, 0.62));
      ell(Hc, headR * 0.95, headR * 0.78, hA, C.s);
      ell(add(Hc, [0, -0.5]), headR * 0.86, headR * 0.68, hA, C.b);
      poly([HH(-headR * 0.2, headR * 0.35), HH(headR * 0.55, headR * 0.25), HH(headR * 0.25, headR * (1.25 + (hold ? Math.sin(t * 14) * 0.15 : 0)))], C.s);
    } else {
      poly(wg(1 + OL / headR, 0), dark(C.b, 0.62)); poly(wg(1, 0), C.s); poly(wg(0.86, -0.5), C.b);
      ln(HH(-headR * 0.5, -headR * 0.55), HH(headR * 0.3, -headR * 0.74), C.l);
      ln(HH(headR * 0.12, headR * 0.86), HH(headR * 0.62, headR * 0.8), dark(C.b, 0.5));
    }
    // 눈
    const ep = HH(headR * 0.4, -headR * 0.38);
    if (F.has('hornEyes') || F.has('coneEyes')) {
      const hornL = F.has('hornEyes') ? eyeR * 1.6 : eyeR * 1.0;
      poly([add(ep, dirv(hA), -eyeR * 0.8), add(ep, dirv(hA), eyeR * 0.8), add(ep, dirv(hA - Math.PI / 2 - 0.2), eyeR + hornL)], F.has('hornEyes') ? C.s : eyeC);
    }
    const tall = young > 0.4 ? 1 : 1.18;
    ell(ep, eyeR + OL, eyeR * tall + OL, hA, dark(eyeC, 0.6));
    ell(ep, eyeR, eyeR * tall, hA, dark(eyeC, 0.16)); ell(add(ep, [-0.2, -0.5]), eyeR * 0.86, eyeR * tall * 0.8, hA, eyeC);
    if (eyeR * s > 2.2) cir(add(ep, [-eyeR * 0.3, -eyeR * 0.35]), eyeR * 0.3, C.el); else dot(add(ep, [-eyeR * 0.35, -eyeR * 0.45]), C.el);
    if (eyeR * s > 1.4) cir(add(ep, dirv(hA), eyeR * 0.25), Math.max(0.55 / s, eyeR * 0.22), C.pupil);
  }

  // ----- 잡은 먹이 -----
  // ----- 가까운 앞다리 -----
  const fl2 = foreLeg(coxaBase, 0, C.b, C.s, C.l, true);
  if (o.preyHold) {
    const q = T(fl2.K2[0], fl2.K2[1]);
    o.preyHold(q[0], q[1]);
  }
  // 반짝이 / 금속광택은 바깥에서 파티클로
  const pt = q => { const v = T(q[0], q[1]); return { x: v[0], y: v[1] }; };
  return { head: pt(Hc), claw: pt(fl2.K3), body: pt(M) };
}

// ---------- 먹이 그리기 (장면 좌표, 1px 단위) ----------
function drawPrey(B, type, x, y, t, flip, scale = 1) {
  const f = flip || 1;
  const P = (dx, dy) => [x + dx * f * scale, y + dy * scale];
  const C = (dx, dy, r, c) => { const p = P(dx, dy); B.circle(p[0], p[1], r * scale, u32(c)); };
  const L = (a, b, c) => { const p = P(a[0], a[1]), q = P(b[0], b[1]); B.line(p[0], p[1], q[0], q[1], u32(c)); };
  const E = (dx, dy, rx, ry, a, c) => { const p = P(dx, dy); B.ellipse(p[0], p[1], rx * scale, ry * scale, a * f, u32(c)); };
  const flap = Math.sin(t * 40) > 0;
  switch (type) {
    case 'fruitfly':
      B.px(x, y, u32('#c88a3a')); B.px(x + f, y, u32('#7a4a20')); B.px(x + f, y - 1, u32('#e83a2a'));
      B.px(x - f * 0, y - 1 - (flap ? 1 : 0), u32('#e8f0ff', 220));
      break;
    case 'housefly':
      E(0, 0, 2.6, 1.6, 0, '#3a3a44'); C(2.4, -0.3, 1.3, '#2a2a30'); B.px(P(2.8, -0.8)[0], P(2.8, -0.8)[1], u32('#c83a2a'));
      E(-0.6, -2 - (flap ? 1 : 0), 2.2, 0.9, flap ? -0.5 : -0.2, '#d8e4ff');
      L([-1, 1], [-2, 2.5], '#1a1a20'); L([1, 1], [1.5, 2.5], '#1a1a20');
      break;
    case 'moth': {
      const wv = Math.sin(t * 16);
      E(0, 0, 3.2, 1.3, 0, '#8a6a4a');
      E(-0.5, -1.5 - wv * 1.5, 3.6, 2.2 + wv, -0.3 - wv * 0.3, '#c8a878');
      E(-1, -1.2 - wv * 1.2, 2, 1.2, -0.4, '#a88658');
      C(-0.5, -2 - wv * 1.5, 0.8, '#6a4a2a');
      L([3, -0.5], [5, -2.5], '#5a3a2a');
      break;
    }
    case 'goldmoth': { // 황금 나방 (v3.7)
      const wv = Math.sin(t * 18);
      E(0, 0, 3.2, 1.3, 0, '#b07a1a');
      E(-0.5, -1.5 - wv * 1.5, 3.8, 2.4 + wv, -0.3 - wv * 0.3, '#ffd23a');
      E(-1, -1.2 - wv * 1.2, 2.1, 1.3, -0.4, '#ffeb8a');
      C(-0.5, -2 - wv * 1.5, 0.8, '#fff8d8');
      L([3, -0.5], [5, -2.5], '#8a5a10');
      break;
    }
    case 'mealworm': {
      const wig = Math.sin(t * 5);
      for (let i = 0; i < 5; i++) C(-i * 1.5, Math.sin(t * 5 + i) * 0.5, 1.15, i % 2 ? '#d8a050' : '#e8b860');
      C(1, 0, 1, '#8a5a2a'); void wig;
      break;
    }
    case 'cricket': {
      E(0, 0, 3, 1.6, 0, '#4a3020'); C(2.8, -0.6, 1.4, '#2e1e14');
      E(-0.5, -0.8, 2.8, 0.9, 0.1, '#6a4a2e');
      L([-1, 0.5], [-3, -2], '#3a2618'); L([-3, -2], [-4, 1.8], '#3a2618');
      L([1, 1], [2, 2.5], '#3a2618'); L([3.5, -1], [7, -4], '#2a1a10'); L([-2.5, 0], [-5, 0.5], '#2a1a10');
      break;
    }
    case 'hopper': {
      E(0, 0, 4.2, 1.8, 0, '#7aa83a'); C(4, -0.8, 1.7, '#6a9a30'); B.px(P(4.6, -1.4)[0], P(4.6, -1.4)[1], u32('#2a2a10'));
      E(-0.8, -1, 4, 1.1, 0.05, '#98c050');
      L([-1, 0], [-3.5, -3.5], '#5a8a28'); L([-3.5, -3.5], [-5.5, 1.8], '#5a8a28'); L([-1.2, 0], [-3.2, -3.2], '#5a8a28');
      L([2, 1], [3, 2.5], '#4a7a20'); L([4.5, -2], [7, -5], '#4a6a20');
      break;
    }
  }
}

// ---------- 초상화(카드용) 캐시 ----------
const PORTRAITS = new Map();
function portrait(sp, opts = {}) {
  const key = sp.id + ":"+(sp.dye||0)+":"+(sp.pat||0)+":" + (opts.shiny ? '*' : '') + (opts.silhouette ? '?' : '') + (opts.stage ?? 4) + (opts.w || 120);
  if (PORTRAITS.has(key)) return PORTRAITS.get(key);
  const W = opts.w || 120, H = opts.h || 90;
  const o = { ox: 150, oy: 170, size: 80, flip: 1, stage: opts.stage ?? 4, t: 0, noAnim: true, shiny: opts.shiny, silhouette: opts.silhouette ? '#2c2438' : null };
  const T = new PixBuf(300, 200);
  drawMantis(T, sp, o);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) if (T.d[y * T.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const f = Math.min((W - 10) / (x1 - x0 + 1), (H - 10) / (y1 - y0 + 1), 2.4);
  const B = new PixBuf(W, H);
  o.size = 80 * f;
  o.ox = W / 2 + (150 - (x0 + x1) / 2) * f;
  o.oy = H / 2 + (170 - (y0 + y1) / 2) * f;
  drawMantis(B, sp, o);
  if (!o.silhouette) B.rim();
  B.outline();
  const url = B.toCanvas().toDataURL();
  PORTRAITS.set(key, url);
  return url;
}

// ---------- 작은 픽셀 아이콘 ----------
function iconURL(name, size = 20) {
  const B = new PixBuf(size, size);
  const c = (h) => u32(h);
  const m = size / 20;
  const E = (x, y, rx, ry, a, col) => B.ellipse(x * m, y * m, rx * m, ry * m, a, c(col));
  const Ci = (x, y, r, col) => B.circle(x * m, y * m, r * m, c(col));
  const R = (x, y, w, h, col) => { for (let yy = 0; yy < h * m; yy++) for (let xx = 0; xx < w * m; xx++) B.px(x * m + xx, y * m + yy, c(col)); };
  const Ln = (a, b, x2, y2, col) => B.line(a * m, b * m, x2 * m, y2 * m, c(col));
  const Cap = (a, b, x2, y2, r1, r2, col) => B.capsule(a * m, b * m, x2 * m, y2 * m, r1 * m, r2 * m, c(col));
  switch (name) {
    case 'food': drawPrey(B, 'cricket', 9 * m, 11 * m, 0, 1, 1.6 * m); break;
    case 'spray':
      R(6, 8, 8, 10, '#5ab0e8'); R(7, 9, 3, 8, '#a8dcff'); R(8, 4, 4, 4, '#e8eef4'); R(12, 4, 4, 2, '#e8eef4'); R(16, 4, 1, 2, '#c0c8d0');
      Ci(18, 2, 0.8, '#a8dcff'); Ci(18, 6, 0.8, '#a8dcff'); break;
    case 'clean':
      Cap(14, 2, 8, 12, 1, 1, '#a8703a'); E(6, 15, 5, 3, -0.6, '#f0c850'); Ln(3, 14, 6, 19, '#c89a30'); Ln(6, 13, 9, 18, '#c89a30'); break;
    case 'decor':
      Cap(10, 18, 10, 9, 1, 1, '#4a8a3a'); E(6, 10, 4, 2, 0.5, '#6ac04a'); E(14, 8, 4, 2, -0.5, '#6ac04a'); Ci(10, 5, 3, '#f0a0c8'); Ci(10, 5, 1.2, '#ffe070'); R(6, 16, 8, 3, '#b0703a'); break;
    case 'egg':
      E(10, 11, 6, 7.5, 0, '#b08a5a'); for (let i = 0; i < 4; i++) Ln(5, 6 + i * 3.4, 15, 6 + i * 3.4, '#8a6a40'); E(8, 8, 2, 3, 0.3, '#d8b888'); break;
    case 'book':
      R(3, 3, 14, 15, '#3a8a5a'); R(5, 4, 11, 13, '#f4ecd6'); R(3, 3, 2, 15, '#2a6a44'); Cap(8, 13, 13, 8, 0.6, 0.6, '#6ab040'); Ci(13.5, 7.5, 1.4, '#6ab040'); break;
    case 'mission':
      R(4, 2, 12, 16, '#f4ecd6'); R(4, 2, 12, 2, '#c8a870'); for (let i = 0; i < 3; i++) { R(6, 7 + i * 4, 2, 2, '#4ab04a'); R(9, 7 + i * 4, 5, 1, '#8a7a60'); } break;
    case 'coin':
      Ci(10, 10, 8, '#c8901a'); Ci(10, 9.4, 7, '#ffd23a'); Ci(10, 9.4, 4.6, '#f0b42a'); R(9, 6, 2, 7, '#fff0a0'); break;
    case 'heart':
      Ci(6.5, 7.5, 4, '#ff5a8a'); Ci(13.5, 7.5, 4, '#ff5a8a'); B.poly([[2.6 * m, 8.6 * m], [17.4 * m, 8.6 * m], [10 * m, 17.5 * m]], c('#ff5a8a')); Ci(6, 6.5, 1.4, '#ffc0d4'); break;
    case 'drop': E(10, 12, 5, 5.5, 0, '#5ab0e8'); B.poly([[5.5 * m, 11 * m], [14.5 * m, 11 * m], [10 * m, 2 * m]], c('#5ab0e8')); Ci(8, 12, 1.4, '#d8f0ff'); break;
    case 'full': E(10, 12, 7, 5, 0, '#e89a4a'); E(10, 10.5, 6, 3.5, 0, '#f4c070'); Ci(7, 9.5, 1, '#fff0c0'); break;
    case 'smile': Ci(10, 10, 8, '#ffcc4a'); Ci(7, 8, 1.2, '#4a3020'); Ci(13, 8, 1.2, '#4a3020'); Cap(6.5, 12.5, 10, 14.5, 0.8, 0.8, '#4a3020'); Cap(10, 14.5, 13.5, 12.5, 0.8, 0.8, '#4a3020'); break;
    case 'camera': R(2, 6, 16, 11, '#4a4440'); R(6, 4, 6, 3, '#4a4440'); Ci(10, 11.5, 4.2, '#9ae0ff'); Ci(10, 11.5, 2.4, '#2a4a6a'); R(14, 8, 2, 2, '#ffd23a'); Ci(9, 10.5, 0.9, '#ffffff'); break;
    case 'sparkle': R(9, 2, 2, 16, '#9ae0ff'); R(2, 9, 16, 2, '#9ae0ff'); R(8, 8, 4, 4, '#ffffff'); break;
    case 'sound': R(3, 7, 4, 6, '#f4ecd6'); B.poly([[6 * m, 7 * m], [12 * m, 2 * m], [12 * m, 18 * m], [6 * m, 13 * m]], c('#f4ecd6')); Ln(14, 6, 16, 4, '#f4ecd6'); Ln(14, 14, 16, 16, '#f4ecd6'); R(15, 9, 3, 2, '#f4ecd6'); break;
    case 'mute': R(3, 7, 4, 6, '#f4ecd6'); B.poly([[6 * m, 7 * m], [12 * m, 2 * m], [12 * m, 18 * m], [6 * m, 13 * m]], c('#f4ecd6')); Ln(14, 7, 18, 13, '#ff7a7a'); Ln(18, 7, 14, 13, '#ff7a7a'); break;
    case 'skin': {
      const sp = SPECIES_BY_ID.wang; drawMantis(B, sp, { ox: 11 * m, oy: 18 * m, size: 26 * m, stage: 2, t: 0, noAnim: true, ghost: true }); break;
    }
  }
  B.outline();
  return B.toCanvas().toDataURL();
}
