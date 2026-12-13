"""Recorta as pranchas do pacote de expansão (expanded_atlas_concept_1/2.png) em atlas3.
Uso: python3 cut_expansion.py <expanded_atlas_concept_1.png> <expanded_atlas_concept_2.png> <saida_dir>
Heróis (2 a 4 poses cada), efeitos, 5 criaturas grandes e 6 panoramas de fundo.
Mesma técnica do cut_universe.py: chave de cor + só os componentes cujo centro cai na caixa."""
import sys, json
from collections import deque
from PIL import Image

S1, S2, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
IM = {1: Image.open(S1).convert('RGB'), 2: Image.open(S2).convert('RGB')}

# prancha 2 — heróis (caixas medidas por segmentação)
HEROES = {
 'akira': {'idle': [(94, 13, 148, 66)], 'atk': [(10, 9, 84, 83)]},
 'hotaru': {'idle': [(160, 25, 193, 83), (241, 28, 279, 84), (297, 24, 333, 83)], 'atk': [(196, 17, 235, 83)], 'cast': [(343, 22, 372, 83)]},
 'nami': {'idle': [(531, 24, 567, 79)], 'atk': [(475, 24, 524, 81)]},
 'hayate': {'idle': [(13, 94, 67, 160)], 'atk': [(78, 97, 140, 162)], 'cast': [(13, 170, 83, 237)]},
 'raiden': {'idle': [(286, 101, 354, 160)], 'atk': [(164, 96, 228, 160)]},
 'hana': {'idle': [(416, 96, 474, 160)], 'atk': [(547, 102, 596, 157)], 'cast': [(484, 101, 533, 159)]},
 'tsubaki': {'idle': [(167, 187, 201, 242)], 'cast': [(206, 190, 240, 241)]},
 'shiro': {'idle': [(292, 257, 336, 319)], 'atk': [(173, 250, 243, 319)], 'cast': [(291, 179, 356, 242)]},
 'sakura': {'idle': [(414, 182, 451, 242), (540, 185, 576, 243)], 'atk': [(466, 186, 525, 244), (470, 260, 528, 318)], 'cast': [(547, 261, 629, 318)]},
 'daichi': {'idle': [(11, 249, 90, 318)]},
 'rin': {'idle': [(103, 249, 154, 317)], 'atk': [(417, 338, 462, 406)]},
 'jun': {'idle': [(8, 329, 84, 408)], 'atk': [(94, 334, 153, 406)]},
 'touya': {'idle': [(167, 338, 235, 405)], 'atk': [(371, 351, 403, 395)]},
 'goro': {'idle': [(476, 331, 621, 406)]},
}
FX = {  # (prancha, caixa)
 'f_volt': (2, (234, 118, 270, 159)), 'f_spirit': (2, (253, 196, 279, 237)), 'f_flame_b': (2, (366, 197, 389, 240)),
 'f_wisp_b': (2, (355, 253, 384, 314)), 'f_petal': (2, (582, 113, 622, 156)), 'f_bomb': (2, (235, 364, 263, 401)),
 'f_potion': (2, (277, 359, 305, 403)),
}
BIG = {
 'b_wyvern': (2, (1206, 249, 1374, 352)), 'b_serpent': (2, (1276, 330, 1383, 408)), 'b_gargoyle': (2, (1391, 326, 1530, 406)),
 'm_golem_g': (2, (1102, 246, 1191, 319)), 'm_turtle': (2, (1116, 340, 1245, 404)),
}
PANO = {  # fundos largos (prancha, caixa)
 'pano_lake': (1, (12, 737, 503, 910)), 'pano_moon': (1, (513, 737, 825, 910)),
 'pano_a': (2, (11, 926, 463, 1011)), 'pano_b': (2, (474, 926, 770, 1011)),
 'pano_c': (2, (781, 926, 1132, 1011)), 'pano_d': (2, (1142, 926, 1527, 1011)),
}

CLEAR = {'b_wyvern': [(1268, 326, 1390, 360)]}

def cut(im, b, soft=False, pad=3, clear=()):
    px = im.load()
    x0, y0, x1, y1 = b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad
    cs = [px[x, y0] for x in range(x0, x1)] + [px[x, y1 - 1] for x in range(x0, x1)]
    cs.sort(key=sum); bg = cs[len(cs) // 2]
    W, H = x1 - x0, y1 - y0
    dist = [[0.0] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            c = px[x0 + x, y0 + y]
            dist[y][x] = ((c[0]-bg[0])**2 + (c[1]-bg[1])**2 + (c[2]-bg[2])**2) ** .5
    for (cx0, cy0, cx1, cy1) in clear:
        for y in range(max(0, cy0 - y0), min(H, cy1 - y0)):
            for x in range(max(0, cx0 - x0), min(W, cx1 - x0)): dist[y][x] = 0
    on = [[dist[y][x] > 36 for x in range(W)] for y in range(H)]
    keep = [[False] * W for _ in range(H)]; seen = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if on[y][x] and not seen[y][x]:
                q = deque([(x, y)]); seen[y][x] = True; pts = []
                while q:
                    cx, cy = q.popleft(); pts.append((cx, cy))
                    for dx in (-2, -1, 0, 1, 2):
                        for dy in (-2, -1, 0, 1, 2):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < W and 0 <= ny < H and on[ny][nx] and not seen[ny][nx]:
                                seen[ny][nx] = True; q.append((nx, ny))
                mx = sum(p[0] for p in pts) / len(pts); my = sum(p[1] for p in pts) / len(pts)
                if pad <= mx < W - pad and pad <= my < H - pad and (len(pts) > 6 or soft):
                    for p in pts: keep[p[1]][p[0]] = True
    out = Image.new('RGBA', (W, H)); op = out.load()
    lo, rng = (14, 60) if soft else (16, 38)
    for y in range(H):
        for x in range(W):
            if not any(keep[yy][xx] for yy in range(max(0, y-1), min(H, y+2)) for xx in range(max(0, x-1), min(W, x+2))):
                continue
            c = px[x0 + x, y0 + y]
            a = max(0.0, min(1.0, (dist[y][x] - lo) / rng))
            if a <= 0: continue
            col = [max(0, min(255, int((c[i] - bg[i] * (1 - a)) / a))) for i in range(3)]
            op[x, y] = (col[0], col[1], col[2], int(a * 255))
    bb = out.getbbox()
    return out.crop(bb) if bb else None

def body_x(img):
    """coluna do tronco: maior trecho denso na faixa do peito (25%-55% da altura a partir de baixo)"""
    w, h = img.size; a = img.load()
    band = range(int(h * 0.45), int(h * 0.75))
    cnt = [sum(1 for y in band if a[x, y][3] > 128) for x in range(w)]
    best, s = None, None
    for x in range(w + 1):
        on = x < w and cnt[x] >= max(4, len(band) * 0.35)
        if on and s is None: s = x
        if not on and s is not None:
            if best is None or x - s > best[1] - best[0]: best = (s, x)
            s = None
    return (best[0] + best[1]) // 2 if best else w // 2

sprites, heroes = {}, {}
for key, d in HEROES.items():
    heroes[key] = {}
    for act, boxes in d.items():
        names = []
        for i, b in enumerate(boxes):
            img = cut(IM[2], b)
            n = f'x_{key}_{act}{i}'
            sprites[n] = {'img': img, 'ax': body_x(img), 'ay': img.height}
            names.append(n)
        heroes[key][act] = names
for n, (s, b) in FX.items():
    img = cut(IM[s], b, soft=True)
    sprites[n] = {'img': img, 'ax': img.width // 2, 'ay': img.height // 2}
for n, (s, b) in BIG.items():
    img = cut(IM[s], b, clear=CLEAR.get(n, ()))
    sprites[n] = {'img': img, 'ax': img.width // 2, 'ay': img.height}
for n, (s, b) in PANO.items():
    IM[s].crop(b).save(f'{OUT}/{n}.png')

order = sorted(sprites, key=lambda n: -sprites[n]['img'].height)
AW, x, y, sh = 1024, 1, 1, 0
for n in order:
    w, h = sprites[n]['img'].size
    if x + w + 1 > AW: x, y, sh = 1, y + sh + 1, 0
    sprites[n]['x'], sprites[n]['y'] = x, y; x += w + 1; sh = max(sh, h)
atlas = Image.new('RGBA', (AW, y + sh + 1)); meta = {}
for n, s in sprites.items():
    atlas.paste(s['img'], (s['x'], s['y']))
    meta[n] = [s['x'], s['y'], s['img'].width, s['img'].height, s['ax'], s['ay']]
atlas.save(f'{OUT}/atlas3.png', optimize=True)
open(f'{OUT}/atlas3.js', 'w').write('window.ATLAS3_META=' + json.dumps(meta, separators=(',', ':')) +
                                    ';\nwindow.HERO_FRAMES=' + json.dumps(heroes, separators=(',', ':')) + ';\n')
print('sprites', len(meta), atlas.size)
