import sys
from PIL import Image
import numpy as np
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
bg = np.array([20, 23, 45])
d = np.abs(im - bg).sum(2)
fg = d > 40
def segs(x0, y0, x1, y1, gap=3, minw=6):
    m = fg[y0:y1, x0:x1].any(0)
    out = []; s = None; g = 0
    for i, v in enumerate(m):
        if v:
            if s is None: s = i
            g = 0; e = i
        elif s is not None:
            g += 1
            if g > gap: 
                if e - s >= minw: out.append((x0 + s, x0 + e + 1))
                s = None
    if s is not None and e - s >= minw: out.append((x0 + s, x0 + e + 1))
    res = []
    for a, b in out:
        r = fg[y0:y1, a:b].any(1); ys = np.where(r)[0]
        res.append((a, y0 + ys[0], b, y0 + ys[-1] + 1))
    return res
for name, box in [('hero1', (180, 305, 935, 415)), ('hero2', (180, 440, 935, 550)), ('hero3', (180, 575, 935, 690)),
                  ('vfx1', (965, 300, 1520, 400)), ('vfx2', (965, 400, 1520, 505)), ('vfx3', (965, 505, 1520, 590)), ('vfx4', (965, 590, 1520, 680)), ('vfx5', (965, 680, 1520, 745)),
                  ('enemies', (20, 760, 730, 905)), ('tiles', (20, 915, 730, 995)), ('props', (760, 765, 1320, 925)), ('props2', (760, 925, 1320, 995)),
                  ('items1', (1340, 770, 1520, 830)), ('items2', (1340, 830, 1520, 885)), ('items3', (1340, 885, 1520, 940)), ('items4', (1340, 940, 1520, 995))]:
    print(name, segs(*box))
