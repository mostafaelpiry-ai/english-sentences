#!/usr/bin/env python3
"""قصّ شخصية من صورة عالية الجودة + إزالة الخلفية + (اختياري) تفريغ كروت.
الاستخدام:
  python3 tools/import-cast.py <src.jpg> <id> [--blank x0,y0,x1,y1 ...]
ينتج: img/cast/<id>.png  ويحدّث data/cast-assets.json
"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def cutout(im):
    im = im.convert('RGB')
    w, h = im.size
    f = im.copy()
    for seed in [(1, 1), (w - 2, 1), (1, h - 2), (w - 2, h - 2)]:
        ImageDraw.floodfill(f, seed, (255, 0, 255), thresh=26)
    a = np.array(f)
    bg = (a[:, :, 0] > 250) & (a[:, :, 1] < 8) & (a[:, :, 2] > 250)
    arr = np.array(im).astype(np.int16)
    sat = arr.max(2) - arr.min(2)
    lum = arr.mean(2)
    band = np.zeros_like(bg, dtype=bool)
    band[int(h * 0.78):, :] = True
    edges = np.array(im.convert('L').filter(ImageFilter.FIND_EDGES)).astype(np.int16)
    near_edge = np.array(Image.fromarray((edges > 20).astype('uint8') * 255)
                         .filter(ImageFilter.MaxFilter(15))) > 0
    shadow = band & (sat < 20) & (lum > 188) & ~near_edge
    # ظل الأرض: تعبئة من نقاط تحت القدمين لو المنطقة فاتحة فعلاً
    shadow2 = np.zeros_like(bg)
    for sx in (w // 2, w // 4, 3 * w // 4, w // 6, 5 * w // 6):
        g = im.copy()
        try:
            ImageDraw.floodfill(g, (sx, h - 4), (255, 0, 255), thresh=22)
        except Exception:
            continue
        a2 = np.array(g)
        got = (a2[:, :, 0] > 250) & (a2[:, :, 1] < 8) & (a2[:, :, 2] > 250)
        if got.mean() < 0.25 and arr[:, :, :3][got].mean() > 195:
            shadow2 |= got
    m = bg | shadow | shadow2
    alpha = np.where(m, 0, 255).astype('uint8')
    al = Image.fromarray(alpha, 'L').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
    out = im.convert('RGBA')
    out.putalpha(al)
    return out


def blank_cards(im, rects):
    """يمسح النص المكسور من كارت/شاشة: يعبي المنطقة بلون الخلفية المحلي."""
    for (x0, y0, x1, y1) in rects:
        patch = im.crop((x0, y0, x1, y1))
        a = np.array(patch)
        opaque = a[:, :, 3] > 40
        if opaque.sum() < 50:
            continue
        # أكثر لون متكرر تقريبًا = خلفية الكارت
        cols = a[:, :, :3][opaque].reshape(-1, 3)
        q = (cols // 12 * 12)
        uniq, cnt = np.unique(q, axis=0, return_counts=True)
        base = uniq[cnt.argmax()]
        fill = Image.new('RGBA', patch.size, (int(base[0]), int(base[1]), int(base[2]), 255))
        fill = fill.filter(ImageFilter.GaussianBlur(2))
        keep = Image.composite(fill, patch, Image.fromarray((opaque * 255).astype('uint8'), 'L'))
        im.paste(keep, (x0, y0))
    return im


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        print(__doc__)
        return 1
    src, cid = args[0], args[1]
    rects = []
    if '--blank' in args:
        i = args.index('--blank')
        for spec in args[i + 1:]:
            if spec.startswith('--'):
                break
            rects.append(tuple(int(v) for v in spec.split(',')))
    im = cutout(Image.open(src))
    bbox = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bbox:
        bbox = (max(0, bbox[0] - 2), max(0, bbox[1] - 2),
                min(im.size[0], bbox[2] + 2), min(im.size[1], bbox[3] + 2))
        im = im.crop(bbox)
    if rects:
        im = blank_cards(im, rects)
    os.makedirs(os.path.join(ROOT, 'img/cast'), exist_ok=True)
    dst = os.path.join(ROOT, 'img/cast', cid + '.png')
    im.save(dst)
    man_path = os.path.join(ROOT, 'data/cast-assets.json')
    man = {}
    if os.path.exists(man_path):
        man = json.load(open(man_path, encoding='utf-8'))
    prev = man.get(cid, {})
    oldw, oldh = prev.get('w'), prev.get('h')
    man[cid] = dict(prev, base='img/cast/%s.png' % cid,
                    w=im.size[0], h=im.size[1], src=os.path.basename(src))
    if bbox and oldw and oldh:
        ox, oy = bbox[0], bbox[1]
        nw, nh = im.size
        mo = man[cid].get('mouth')
        if mo:
            mo['cx'] = (mo['cx'] * oldw - ox) / nw
            mo['cy'] = (mo['cy'] * oldh - oy) / nh
            mo['rx'] = mo['rx'] * oldw / nw
            mo['ry'] = mo['ry'] * oldh / nh
        ey = man[cid].get('eyes')
        if ey:
            for k in ('l', 'r'):
                ey[k] = [(ey[k][0] * oldw - ox) / nw, (ey[k][1] * oldh - oy) / nh]
            ey['rx'] = ey['rx'] * oldw / nw
            ey['ry'] = ey['ry'] * oldh / nh
    man[cid].setdefault('mouth', None)
    man[cid].setdefault('eyes', None)
    json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('saved', dst, im.size, 'assets:', len(man))
    return 0


if __name__ == '__main__':
    sys.exit(main())
