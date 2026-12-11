# 아틀라스에서 개별 스프라이트 잘라내기: 알파(또는 배경색 키잉) → 연결요소 → 행 정렬
import sys, numpy as np
from PIL import Image
from scipy import ndimage
def load_alpha(path, key=None):
    im = Image.open(path).convert('RGBA'); a = np.array(im)
    if key == 'white':  # 반투명 흰 배경(가짜 투명) 키잉
        r,g,b = [a[...,i].astype(int) for i in range(3)]
        sat = np.max(a[...,:3],-1).astype(int) - np.min(a[...,:3],-1)
        bg = (a[...,3] < 232) | ((r > 225) & (g > 225) & (b > 225) & (sat < 18))
        a[...,3] = np.where(bg, 0, 255)
    return a
def segment(a, dil=6, minarea=1500):
    m = a[...,3] > 40
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=dil))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        ys, xs = sl
        area = (m[sl] & (lab[sl] == i + 1)).sum()
        if area >= minarea: boxes.append([xs.start, ys.start, xs.stop, ys.stop, i + 1])
    # 행 정렬
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, cur = [], []
    for b in boxes:
        if cur and (b[1] + b[3]) / 2 - (cur[-1][1] + cur[-1][3]) / 2 > (b[3] - b[1]) * 0.5: rows.append(cur); cur = []
        cur.append(b)
    if cur: rows.append(cur)
    out = []
    for r in rows: out += sorted(r, key=lambda b: b[0])
    return out, lab, m
if __name__ == '__main__':
    path, key = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
    a = load_alpha(path, key); boxes, _, _ = segment(a)
    for k, b in enumerate(boxes): print(k, b[:4], b[2]-b[0], b[3]-b[1])
