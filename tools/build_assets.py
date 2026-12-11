# 받은 AI 아틀라스 → 게임용 작은 픽셀 스프라이트 + 배경 만들기
# 사용법: python3 tools/build_assets.py <받은_PNG_폴더>
#   폴더 안에 a00.png ~ a30.png (Downloads.zip을 압축 목록 순서대로 번호 붙인 것)가 있어야 해요.
#   필요: pip install pillow numpy scipy
import os, sys, json, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from seg import load_alpha, segment
SRC = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'assets_in', 'a%02d.png')
OUT = os.path.join(HERE, '..', 'game', 'assets')
JS_OUT = os.path.join(HERE, '..', 'game', 'js', 'sprites.js')

def quant(im, n):
    a = np.array(im); alpha = a[..., 3]
    rgb = Image.fromarray(a[..., :3]).quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    b = np.dstack([np.array(rgb), alpha])
    return Image.fromarray(b.astype(np.uint8), 'RGBA')

def shrink(crop, maxw, maxh, colors=40, athr=110):
    w, h = crop.size; k = min(maxw / w, maxh / h)
    size = (max(1, round(w * k)), max(1, round(h * k)))
    im = crop.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
    a = np.array(im); a[..., 3] = np.where(a[..., 3] > athr, 255, 0)
    im = Image.fromarray(a, 'RGBA')
    return quant(im, colors)

cache = {}
def src_path(i): return SRC % i if isinstance(i, int) else os.path.join(os.path.dirname(SRC), i + '.png')
def atlas(i, key=None):
    if (i, key) not in cache:
        a = load_alpha(src_path(i), key)
        if key == 'soft': a[..., 3] = np.where(a[..., 3] > 150, 255, 0)  # 번진 테두리 빛 잘라내기
        boxes, lab, m = segment(a, dil=8, minarea=800) if key == 'soft' else segment(a)
        cache[(i, key)] = (a, boxes, lab, m)
    return cache[(i, key)]

def piece(i, idxs, key=None):
    a, boxes, lab, m = atlas(i, key)
    if isinstance(idxs, int): idxs = [idxs]
    bs = [boxes[j] for j in idxs]
    x0 = min(b[0] for b in bs); y0 = min(b[1] for b in bs); x1 = max(b[2] for b in bs); y1 = max(b[3] for b in bs)
    sub = a[y0:y1, x0:x1].copy(); L = lab[y0:y1, x0:x1]
    keep = np.isin(L, [b[4] for b in bs]) & (sub[..., 3] > 40)
    sub[..., 3] = np.where(keep, sub[..., 3], 0)
    return Image.fromarray(sub, 'RGBA')

# name: (atlas, idx, key, maxw, maxh, colors)
SPRITES = {
  # UI 아이콘
  'ic_food': (19, 2, None, 30, 26, 24), 'ic_spray': (22, [4, 5], None, 28, 30, 24), 'ic_drop': (22, 1, None, 22, 26, 16),
  'ic_heart': (22, 3, None, 26, 24, 16), 'ic_list': (22, 6, None, 26, 28, 20), 'ic_dex': (22, 8, None, 26, 28, 24),
  'ic_coin': (22, 9, None, 24, 24, 16), 'ic_ooth': (22, 10, None, 26, 28, 20), 'ic_trophy': (22, 12, None, 26, 28, 20),
  'ic_shop': (23, 1, None, 30, 28, 32), 'ic_tank': (23, 0, None, 30, 28, 32), 'ic_star': (23, 7, None, 26, 26, 20),
  'ic_gear': (23, 3, None, 26, 26, 16), 'ic_camera': None, 'ic_fern': (25, 8, None, 28, 26, 24), 'ic_mister': (24, 9, None, 24, 28, 24),
  'ic_bowl': (19, 9, None, 30, 22, 20), 'ic_tweezers': (19, 10, None, 30, 26, 16), 'ic_sack': (20, 11, None, 28, 28, 24),
  # 먹이 (UI용 큰 그림 + 장면용 작은 그림)
  'pr_fruitfly': (19, 0, None, 30, 22, 24), 'pr_mealworm': (19, 5, None, 30, 16, 20), 'pr_cricket': (19, 2, None, 30, 22, 24),
  'pr_housefly': (19, 3, None, 30, 22, 24), 'pr_moth': (19, 6, None, 30, 22, 24), 'pr_hopper': (19, 7, None, 30, 22, 24),
  'ps_mealworm': (19, 5, None, 13, 6, 12), 'ps_cricket': (19, 2, None, 14, 9, 14), 'ps_hopper': (19, 7, None, 18, 11, 16),
  'ps_moth': (19, 6, None, 14, 10, 14),
  # 장식
  'd_fern': (25, 8, None, 52, 40, 32), 'd_pond': (29, 0, 'white', 44, 22, 28), 'd_rocks': (13, 7, None, 30, 18, 20),
  'd_mushroom': (25, 11, None, 30, 24, 24), 'd_moss': (29, 5, 'white', 30, 14, 20), 'd_succulent': (30, 4, None, 24, 18, 24),
  'd_stump': (29, 4, 'white', 40, 40, 32), 'd_waterfall': (29, 1, 'white', 44, 34, 32), 'd_bridge': (29, 8, 'white', 44, 26, 28),
  'd_coconut': (29, 9, 'white', 30, 22, 24), 'd_corkhide': (24, 1, None, 34, 36, 28), 'd_slatecave': (24, 3, None, 40, 22, 20),
  'd_ivy': (30, 3, None, 40, 56, 28), 'd_bromeliad': (30, 0, None, 34, 26, 28), 'd_orchidcork': (30, 1, None, 34, 44, 32),
  'd_airplant': (30, 2, None, 32, 24, 24), 'd_cactus': (30, 6, None, 30, 24, 24), 'd_fossil': (30, 7, None, 32, 22, 24),
  'd_agate': (30, 10, None, 28, 18, 28), 'd_driftwood': (30, 11, None, 44, 40, 20), 'd_pampas': (30, 5, None, 36, 42, 28),
  'd_leafpile': (13, 6, None, 30, 14, 20), 'd_lichen': (13, 4, None, 26, 14, 20), 'd_clover': (29, 7, 'white', 34, 14, 20),
  'd_logbridge': (13, 11, None, 44, 24, 24), 'd_pothos': (25, 10, None, 30, 34, 24), 'd_mosspond': (29, 2, 'white', 40, 22, 28),
  # 2차로 받은 효과 시트(b01): 빗자루·허물·반짝이
  'ic_broom': ('b01', 0, 'soft', 28, 30, 20), 'ic_skin': ('b01', 11, 'soft', 28, 28, 16), 'ic_clean': ('b01', [15, 16, 22], 'soft', 26, 26, 12),
  'ic_sprout': ('b01', [5, 6], 'soft', 26, 26, 16),
  # 알집·성장(도감/연출)
  'm_ooth': (26, 0, None, 22, 28, 24), 'm_hatch': (26, 1, None, 26, 30, 24),
}
sprites = {}
for name, spec in SPRITES.items():
    if spec is None: continue
    i, idx, key, mw, mh, nc = spec
    sprites[name] = shrink(piece(i, idx, key), mw, mh, nc)

# ---- 손그림 사마귀 동작 시트 (b00: 5칸×2줄, 10프레임) ----
# 모든 프레임을 같은 배율로 줄이고, 칸마다 같은 기준점(발끝 줄·칸 가운데)을 써서 프레임이 흔들리지 않게 해요.
HAND_K = 66 / 292  # 0번 프레임 몸길이 292px → 66px
def hand_frames():
    a = load_alpha(src_path('b00')); a[..., 3] = np.where(a[..., 3] > 150, 255, 0)
    boxes, lab, m = segment(a, dil=8, minarea=800)
    H0, W0 = a.shape[:2]; cw = W0 / 5
    rows = [max(b[3] for b in boxes[:5]), max(b[3] for b in boxes[5:])]  # 줄마다 발끝 y
    out = []
    for k, b in enumerate(boxes):
        row = 0 if k < 5 else 1
        cx = (k % 5) * cw + cw * 0.5; base = rows[row]
        sub = a[b[1]:b[3], b[0]:b[2]].copy(); L = lab[b[1]:b[3], b[0]:b[2]]
        sub[..., 3] = np.where(L == b[4], sub[..., 3], 0)
        im = Image.fromarray(sub, 'RGBA')
        w, h = im.size; size = (max(1, round(w * HAND_K)), max(1, round(h * HAND_K)))
        sm = im.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
        arr = np.array(sm); arr[..., 3] = np.where(arr[..., 3] > 120, 255, 0)
        sm = quant(Image.fromarray(arr, 'RGBA'), 40)
        oy = round((b[1] - base) * HAND_K)
        # 가로 기준: 배 끝(꼬리)을 모든 프레임에서 같은 자리(-32)에 맞춰요 → 걸을 때 몸이 덜덜 떨리지 않음
        band = arr[int(size[1] * 0.4):int(size[1] * 0.8), :, 3] > 0
        cols = np.nonzero(band.any(0))[0]; tail = cols.min() if len(cols) else 0
        ox = -32 - int(tail)
        # 기준점(발끝 줄, 칸 가운데)에서 본 왼쪽 위 위치
        # 머리(눈) 찾기: 위쪽 절반에서 노란 갈색 눈 색
        al = arr[..., 3] > 0; r, g, bb = [arr[..., i].astype(int) for i in range(3)]
        top = np.zeros_like(al); top[:int(size[1] * 0.55)] = True
        eye = al & top & (r > 170) & (g > 120) & (bb < 120) & (r - bb > 80)
        ys, xs = np.nonzero(eye)
        if len(xs): hx, hy = xs.mean(), ys.mean()
        else: ys2, xs2 = np.nonzero(al & top); hx, hy = np.percentile(xs2, 85), np.percentile(ys2, 30)
        # 앞다리 끝: 머리보다 아래에서 가장 오른쪽 픽셀
        below = al.copy(); below[:int(hy) + 2] = False
        ys3, xs3 = np.nonzero(below); j = np.argmax(xs3); clx, cly = xs3[j], ys3[j]
        ys4, xs4 = np.nonzero(al); bx_, by_ = xs4.mean(), ys4.mean()
        out.append({'img': sm, 'ox': ox, 'oy': oy, 'head': [round(hx + ox, 1), round(hy + oy, 1)], 'claw': [int(clx + ox), int(cly + oy)], 'body': [round(bx_ + ox, 1), round(by_ + oy, 1)]})
    return out
hands = hand_frames()
for k, f in enumerate(hands): sprites['hand%d' % k] = f['img']

# 아틀라스 포장 (선반식)
W = 320; x = y = rowh = 0; rects = {}
order = sorted(sprites, key=lambda n: -sprites[n].size[1])
for n in order:
    w, h = sprites[n].size
    if x + w + 1 > W: x = 0; y += rowh + 1; rowh = 0
    rects[n] = [x, y, w, h]; x += w + 1; rowh = max(rowh, h)
H = y + rowh
sheet = Image.new('RGBA', (W, H))
for n, (x, y, w, h) in rects.items(): sheet.paste(sprites[n], (x, y))
sheet.save(OUT + '/sprites.png', optimize=True)
hand_meta = [{k: f[k] for k in ('ox', 'oy', 'head', 'claw', 'body')} for f in hands]
open(JS_OUT, 'w').write(
  "// 자동 생성: tools/build_assets.py — 받은 픽셀 아틀라스에서 잘라 줄인 스프라이트 위치표\n'use strict';\nconst SPRITE_RECTS = " + json.dumps(rects, separators=(',', ':')) + ";\n"
  + "// 손그림 사마귀 프레임: ox,oy = 기준점(발끝 가운데)에서 본 왼쪽 위, head/claw/body = 기준점에서 본 위치 (오른쪽을 봄)\nconst HAND_FRAMES = " + json.dumps(hand_meta, separators=(',', ':')) + ";\n")
print('sheet', sheet.size, len(rects))

# 배경: (atlas, panel grid, panel index, bottom offset frac)
BGS = {
  'moss': (21, 2, 0, 0.04), 'savanna': (21, 2, 1, 0.04), 'orchidwood': (21, 2, 2, 0.04), 'moonlit': (21, 2, 3, 0.04),
  'spring': (15, 2, 0, 0.05), 'summer': (15, 2, 1, 0.05), 'autumn': (15, 2, 2, 0.05), 'winter': (15, 2, 3, 0.05),
  'cave': (12, 2, 0, 0.03), 'stream': (12, 2, 1, 0.03), 'bamboo': (12, 2, 2, 0.03), 'rainforest': (12, 2, 3, 0.03),
}
os.makedirs(OUT + '/bg', exist_ok=True)
for name, (i, g, k, off) in BGS.items():
    im = Image.open(SRC % i).convert('RGB'); W0, H0 = im.size
    pw, ph = W0 // g, H0 // g; px, py = (k % g) * pw, (k // g) * ph
    ins = 4
    p = im.crop((px + ins, py + ins, px + pw - ins, py + ph - ins)); pw2, ph2 = p.size
    ch = round(pw2 * 216 / 384); bo = round(ph2 * off)
    c = p.crop((0, ph2 - ch - bo, pw2, ph2 - bo)).resize((384, 216), Image.BOX)
    # 사마귀가 잘 보이게 배경을 살짝 뒤로 (채도·밝기·대비 조금 낮추기)
    from PIL import ImageEnhance
    c = ImageEnhance.Color(c).enhance(0.82); c = ImageEnhance.Contrast(c).enhance(0.9); c = ImageEnhance.Brightness(c).enhance(0.95)
    c = c.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    c.save(f'{OUT}/bg/{name}.png', optimize=True)
print('bgs done')
