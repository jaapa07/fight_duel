"""Recorta sprites do concept sheet (pack pixel-art) para um atlas PNG + JSON.
Uso: python3 cut_v2.py <concept_sheet.png> <saida_dir>
Fundo dos painéis é removido por distância de cor à cor de borda de cada caixa.
"""
import sys, json
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
im = Image.open(SRC).convert('RGB')
W, H = im.size
px = im.load()

S = {}  # nome -> (x0,y0,x1,y1, ax, ay, opts)

def add(name, box, ax=None, ay=None, **o):
    S[name] = (box, ax, ay, o)

# ---------------- heróis (janela de linha + baseline) ----------------
ROWS = {1: (310, 404, 400), 2: (448, 541, 537), 3: (580, 674, 671)}
HERO = {
 1: [('idle0',193,229),('idle1',245,290),('idle2',297,344),('idle3',347,392),
     ('atk0',405,463),('atk1',470,579),('atk2',583,671),('cast',677,730),
     ('jump',741,788),('hurt',800,854),('dead',868,928)],
 2: [('idle0',188,240),('idle1',246,295),('idle2',298,346),('idle3',347,398),
     ('atk0',412,469),('atk1',479,542),('atk2',548,664),('cast',673,732),
     ('jump',742,790),('hurt',800,852),('dead',862,928)],
 3: [('idle0',190,242),('idle1',244,295),('idle2',297,346),('idle3',347,398),
     ('atk0',417,497),('atk1',502,585),('atk2',590,668),('cast',677,729),
     ('jump',740,789),('hurt',802,854),('dead',862,928)],
}
for r, frames in HERO.items():
    y0, y1, base = ROWS[r]
    for n, x0, x1 in frames:
        add(f'h{r}_{n}', (x0, y0, x1, y1), 'body', base, tight=True)
# retratos
add('p1', (18, 303, 150, 420), tight=True)
add('p2', (18, 440, 150, 557), tight=True)
add('p3', (18, 575, 150, 692), tight=True)

# ---------------- inimigos ----------------
EN = [('ninja',18,102),('ronin',114,199),('oni_red',208,283),('oni_purple',295,374),
      ('imp',378,419),('ogre',417,517),('ghost',523,580),('kitsune',581,645),('shadow',657,727)]
for n, x0, x1 in EN:
    add('e_' + n, (x0, 768, x1, 900), 'mid', 898 if n != 'ghost' else 896, tight=True)

# ---------------- VFX ----------------
V = {
 'v_bolt1':(965,298,1047,395),'v_bolt2':(1046,298,1120,395),'v_bolt3':(1122,298,1234,395),
 'v_burst_b':(1240,298,1362,395),'v_spike_b':(1365,298,1440,395),'v_pillar_b':(1452,298,1510,395),
 'v_burst_f':(962,405,1046,502),'v_slash_f':(1050,405,1236,502),'v_flame':(1258,405,1337,500),
 'v_comet':(1338,404,1424,478),'v_explo':(1414,415,1512,502),
 'v_moon_i':(968,508,1040,585),'v_crys1':(1048,508,1123,585),'v_crys2':(1136,508,1242,585),
 'v_crys3':(1248,508,1362,585),'v_beam_i':(1366,508,1512,585),
 'v_dragon':(968,592,1090,676),'v_dflame':(1098,592,1242,676),'v_circle':(1252,592,1337,676),
 'v_pillars':(1352,592,1512,676),
 'v_plus':(976,680,1040,748),'v_plus_s':(1062,680,1108,748),'v_aura1':(1132,680,1228,748),
 'v_aura2':(1244,680,1336,748),'v_spark1':(1348,680,1410,748),'v_spark2':(1434,680,1508,748),
}
for n, b in V.items():
    add(n, b, 'mid', 'mid', tight=True, soft=True)

# ---------------- cenário ----------------
T = {
 't_wall':(26,918,322,986),'t_grass1':(340,918,442,986),'t_grass2':(458,918,550,986),
 't_rocks':(560,918,610,986),'t_sign':(615,918,670,986),'t_gate':(678,915,726,986),
 'house1':(758,770,907,912),'house2':(913,772,1014,912),'torii':(1020,770,1142,902),
 'lantern':(1143,768,1187,832),'banner':(1143,832,1187,902),'sakura':(1188,763,1318,880),
 'plat':(1080,900,1219,927),'bench':(1220,885,1304,927),
 'wall2':(765,925,912,990),'grass3':(928,928,1087,990),'crate1':(1125,938,1159,990),
 'crate2':(1165,945,1207,990),'fence':(1223,935,1304,990),
}
for n, b in T.items():
    add(n, b, 'mid', 'bottom', tight=True)
ITEMS = [['coin','gem_b','gem_p'],['pot_r','pot_b','scroll'],['chest','shuriken','star'],['key','heart','sparkle']]
cols = [(1343,1382),(1403,1452),(1468,1512)]
rowsy = [(773,812),(825,874),(888,932),(945,990)]
for ri, row in enumerate(ITEMS):
    for ci, n in enumerate(row):
        add('i_' + n, (cols[ci][0], rowsy[ri][0], cols[ci][1], rowsy[ri][1]), 'mid', 'mid', tight=True)

def border_bg(x0, y0, x1, y1):
    cs = []
    for x in range(x0, x1):
        cs.append(px[x, y0]); cs.append(px[x, y1 - 1])
    for y in range(y0, y1):
        cs.append(px[x0, y]); cs.append(px[x1 - 1, y])
    cs.sort(key=lambda c: sum(c))
    return cs[len(cs) // 2]

def cut(box, soft):
    x0, y0, x1, y1 = box
    bg = border_bg(*box)
    out = Image.new('RGBA', (x1 - x0, y1 - y0))
    op = out.load()
    lo, rng = (14, 60) if soft else (20, 34)
    for y in range(y0, y1):
        for x in range(x0, x1):
            c = px[x, y]
            d = ((c[0]-bg[0])**2 + (c[1]-bg[1])**2 + (c[2]-bg[2])**2) ** 0.5
            a = max(0.0, min(1.0, (d - lo) / rng))
            if a <= 0:
                continue
            col = [max(0, min(255, int((c[i] - bg[i] * (1 - a)) / a))) for i in range(3)]
            op[x - x0, y - y0] = (col[0], col[1], col[2], int(a * 255))
    return out

def body_anchor(img, base_rel):
    # coluna central do maior "tronco" na faixa do torso
    w, h = img.size
    a = img.load()
    band = range(max(0, base_rel - 45), max(1, base_rel - 18))
    cnt = [sum(1 for y in band if y < h and a[x, y][3] > 128) for x in range(w)]
    runs, s = [], None
    for x in range(w + 1):
        on = x < w and cnt[x] >= 6
        if on and s is None: s = x
        if not on and s is not None:
            runs.append((s, x)); s = None
    runs = [r for r in runs if r[1] - r[0] >= 9] or runs
    if not runs:
        return w // 2
    r = runs[0]
    return (r[0] + r[1]) // 2

sprites = {}
for name, (box, ax, ay, o) in S.items():
    img = cut(box, o.get('soft'))
    bb = img.getbbox() if o.get('tight') else (0, 0, img.width, img.height)
    if not bb:
        print('vazio', name); continue
    if isinstance(ay, int):
        base_rel_full = ay - box[1]
    if ax == 'body':
        axv = body_anchor(img, base_rel_full)
    img = img.crop(bb)
    w, h = img.size
    if ax == 'body':
        axr = axv - bb[0]
    elif ax == 'mid' or ax is None:
        axr = w // 2
    if isinstance(ay, int):
        ayr = (ay - box[1]) - bb[1]
    elif ay == 'bottom':
        ayr = h
    else:
        ayr = h // 2
    sprites[name] = {'img': img, 'ax': axr, 'ay': ayr}

# fundo panorâmico (banner do topo, só a faixa de prédios)
bgimg = im.crop((16, 16, 1520, 168)).convert('RGBA')
bgimg.save(f'{OUT}/bg_town.png')

# empacotamento em prateleiras
order = sorted(sprites, key=lambda n: -sprites[n]['img'].height)
AW, x, y, sh = 1024, 1, 1, 0
for n in order:
    w, h = sprites[n]['img'].size
    if x + w + 1 > AW:
        x, y, sh = 1, y + sh + 1, 0
    sprites[n]['x'], sprites[n]['y'] = x, y
    x += w + 1; sh = max(sh, h)
AH = y + sh + 1
atlas = Image.new('RGBA', (AW, AH))
meta = {}
for n, s in sprites.items():
    atlas.paste(s['img'], (s['x'], s['y']))
    meta[n] = [s['x'], s['y'], s['img'].width, s['img'].height, s['ax'], s['ay']]
atlas.save(f'{OUT}/atlas.png', optimize=True)
json.dump(meta, open(f'{OUT}/atlas.json', 'w'), separators=(',', ':'))
print('sprites', len(meta), 'atlas', AW, AH)
open(f'{OUT}/atlas.js', 'w').write('window.ATLAS_META=' + json.dumps(meta, separators=(',', ':')) + ';\n')
