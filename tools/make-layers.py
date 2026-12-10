#!/usr/bin/env python3
"""يبني طبقات التحريك (بق مقفول + رمشة) من صورة الشخصية الواحدة.
الاستخدام: python3 tools/make-layers.py <id>
يقرأ الإحداثيات من data/cast-assets.json (نِسَب من عرض/طول الصورة)
وينتج img/cast/<id>-mouth.png و img/cast/<id>-eyes.png
"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def med(A, x0, y0, x1, y1):
    r = A[max(0, y0):y1, max(0, x0):x1, :3].reshape(-1, 3)
    return tuple(int(v) for v in np.median(r, axis=0))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def main():
    cid = sys.argv[1]
    man = json.load(open(os.path.join(ROOT, 'data/cast-assets.json'), encoding='utf-8'))
    e = man[cid]
    base = Image.open(os.path.join(ROOT, e['base'])).convert('RGBA')
    W, H = base.size
    A = np.array(base)
    S = 2  # نرسم بدقة أعلى ثم نصغّر
    out = {}

    if e.get('mouth'):
        m = e['mouth']
        cx, cy = m['cx'] * W, m['cy'] * H
        rx, ry = m['rx'] * W, m['ry'] * H
        lip = m.get('color') and tuple(m['color']) or med(A, int(cx - rx * .5), int(cy + ry * 1.2),
                                                             int(cx + rx * .5), int(cy + ry * 2.0))
        lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        # شفة مقفولة: بيضاوي بلون الشفة + خط الفم + لمعة صغيرة
        d.ellipse([cx - rx, cy - ry * .78, cx + rx, cy + ry * .78], fill=lip + (255,))
        d.arc([cx - rx * .96, cy - ry * .30, cx + rx * .96, cy + ry * .95],
              start=8, end=172, fill=shade(lip, .55) + (255,), width=max(2, int(ry * .22)))
        d.ellipse([cx - rx * .30, cy - ry * .62, cx + rx * .22, cy - ry * .30],
                  fill=shade(lip, 1.22) + (110,))
        lay = lay.filter(ImageFilter.GaussianBlur(max(1.0, rx * .05)))
        lay.save(os.path.join(ROOT, 'img/cast/%s-mouth.png' % cid))
        out['mouthImg'] = 'img/cast/%s-mouth.png' % cid

    if e.get('eyes'):
        ey = e['eyes']
        skin = ey.get('color') and tuple(ey['color']) or med(A, int((ey['l'][0] + ey['r'][0]) / 2 * W) - 6,
                                                            int(ey['l'][1] * H - ey['ry'] * H * 2.6),
                                                            int((ey['l'][0] + ey['r'][0]) / 2 * W) + 6,
                                                            int(ey['l'][1] * H - ey['ry'] * H * 1.9))
        lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        rx, ry = ey['rx'] * W, ey['ry'] * H
        for side in ('l', 'r'):
            cx, cy = ey[side][0] * W, ey[side][1] * H
            d.ellipse([cx - rx * 1.06, cy - ry * 1.06, cx + rx * 1.06, cy + ry * 1.06], fill=skin + (255,))
            # خط الرمش
            d.arc([cx - rx * 1.02, cy - ry * .95, cx + rx * 1.02, cy + ry * .75],
                  start=6, end=174, fill=shade(skin, .32) + (255,), width=max(2, int(ry * .20)))
            d.arc([cx - rx * .9, cy + ry * .10, cx + rx * .9, cy + ry * 1.1],
                  start=190, end=350, fill=shade(skin, .78) + (200,), width=max(1, int(ry * .10)))
        lay = lay.filter(ImageFilter.GaussianBlur(max(1.0, rx * .06)))
        lay.save(os.path.join(ROOT, 'img/cast/%s-eyes.png' % cid))
        out['eyesImg'] = 'img/cast/%s-eyes.png' % cid

    if out:
        e.update(out)
        json.dump(man, open(os.path.join(ROOT, 'data/cast-assets.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, indent=1)
    print(cid, out or 'no layers (need coords in data/cast-assets.json)')


if __name__ == '__main__':
    main()
