"""Recorta a prancha 'full_universe_atlas_concept.png' (pack Universo) em atlas2.
Uso: python3 cut_universe.py <full_universe_atlas_concept.png> <saida_dir>
Cada caixa guarda só os componentes conectados cujo centro cai dentro dela,
para não trazer pedaços dos vizinhos (a prancha é muito apertada)."""
import sys, json
from collections import deque
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
im = Image.open(SRC).convert('RGB'); px = im.load()

MON = {  # nome: caixa (x0,y0,x1,y1) na prancha
 'm_slime_g': (22, 278, 56, 310), 'm_slime_b': (63, 279, 95, 308), 'm_slime_p': (102, 279, 133, 307),
 'm_goblin': (336, 268, 378, 314), 'm_skel_y': (64, 325, 97, 372), 'm_skel': (128, 384, 159, 434),
 'm_mush': (401, 383, 439, 434), 'm_mush2': (310, 445, 343, 488), 'm_oni_r': (64, 495, 104, 560),
 'm_oni_g': (246, 496, 288, 560), 'm_monk': (295, 495, 345, 560), 'm_fire': (352, 496, 396, 562),
 'm_wisp': (453, 495, 496, 560), 'm_skull_k': (561, 490, 603, 560), 'm_beast': (931, 268, 976, 314),
 'm_wolf': (984, 268, 1040, 314), 'm_troll': (1047, 268, 1085, 314), 'm_golem_d': (1070, 322, 1127, 368),
 'm_demon': (1135, 321, 1178, 363), 'm_golem_w': (727, 378, 785, 434), 'm_oni_w': (881, 381, 929, 452),
 'm_eye_t': (972, 378, 1027, 434), 'm_cult': (1038, 380, 1092, 433), 'm_wyvern': (940, 441, 1018, 485),
 'm_eye': (1072, 441, 1119, 485), 'm_eye2': (1141, 443, 1188, 482), 'm_imp_p': (617, 490, 664, 560),
 'm_knight_w': (678, 490, 730, 561), 'm_zombie': (737, 490, 776, 554), 'm_golem_y': (836, 458, 934, 561),
 'm_dragon_s': (941, 490, 1039, 560), 'm_knight_b': (1046, 488, 1101, 560), 'm_bat_g': (1105, 460, 1188, 560),
}
BOSS = {
 'b_shogun': (1206, 272, 1336, 394), 'b_dragon': (1354, 262, 1522, 383), 'b_lich': (1390, 378, 1513, 468),
 'b_demon': (1210, 400, 1328, 497), 'b_golem': (1299, 442, 1412, 561), 'v_summon': (1417, 464, 1520, 565),
}
VFX = {  # efeitos extras da faixa "poderes"
 'v_tornado': (420, 598, 462, 640), 'v_ring_r': (588, 730, 650, 770), 'v_bubble': (450, 730, 500, 780),
 'v_beam_f': (200, 685, 334, 712),
}

def bgcol(b):
    x0, y0, x1, y1 = b
    cs = [px[x, y0] for x in range(x0, x1)] + [px[x, y1 - 1] for x in range(x0, x1)]
    cs.sort(key=sum); return cs[len(cs) // 2]

OVR = {  # ajustes finos: limiar menor p/ sprites escuros, áreas a limpar (coords da prancha)
 'b_shogun': {'on': 16, 'lo': 6, 'rng': 22},
 'm_knight_b': {'on': 24, 'lo': 10, 'rng': 26},
 'b_demon': {'clear': [(1298, 440, 1340, 500)]},
 'm_bat_g': {'clear': [(1102, 455, 1116, 560), (1136, 440, 1192, 476)]},
}

def cut(name, b, soft=False, pad=3):
    o = OVR.get(name, {})
    x0, y0, x1, y1 = b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad
    bg = bgcol((x0, y0, x1, y1))
    W, H = x1 - x0, y1 - y0
    dist = [[0.0] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            c = px[x0 + x, y0 + y]
            dist[y][x] = ((c[0]-bg[0])**2 + (c[1]-bg[1])**2 + (c[2]-bg[2])**2) ** .5
    for (cx0, cy0, cx1, cy1) in o.get('clear', []):
        for y in range(max(0, cy0 - y0), min(H, cy1 - y0)):
            for x in range(max(0, cx0 - x0), min(W, cx1 - x0)): dist[y][x] = 0
    on = [[dist[y][x] > o.get('on', 40) for x in range(W)] for y in range(H)]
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
                inside = pad <= mx < W - pad and pad <= my < H - pad
                if inside and (len(pts) > 6 or soft):
                    for p in pts: keep[p[1]][p[0]] = True
    # alpha suave perto dos componentes mantidos (dilatação 1)
    out = Image.new('RGBA', (W, H)); op = out.load()
    lo, rng = (14, 60) if soft else (o.get('lo', 18), o.get('rng', 40))
    for y in range(H):
        for x in range(W):
            near = any(keep[yy][xx] for yy in range(max(0, y-1), min(H, y+2)) for xx in range(max(0, x-1), min(W, x+2)))
            if not near: continue
            c = px[x0 + x, y0 + y]
            a = max(0.0, min(1.0, (dist[y][x] - lo) / rng))
            if a <= 0: continue
            col = [max(0, min(255, int((c[i] - bg[i] * (1 - a)) / a))) for i in range(3)]
            op[x, y] = (col[0], col[1], col[2], int(a * 255))
    bb = out.getbbox()
    return out.crop(bb) if bb else None

sprites = {}
for n, b in list(MON.items()) + list(BOSS.items()):
    img = cut(n, b, soft=n.startswith('v_'))
    if img is None: print('vazio', n); continue
    # pivô: centro na base
    sprites[n] = {'img': img, 'ax': img.width // 2, 'ay': img.height - (1 if n.startswith('v_') else 0)}
    if n.startswith('v_'): sprites[n]['ay'] = img.height // 2
for n, b in VFX.items():
    img = cut(n, b, soft=True)
    if img is None: print('vazio', n); continue
    sprites[n] = {'img': img, 'ax': img.width // 2, 'ay': img.height // 2}

# fundos de parallax (3 faixas)
for i, (y0, y1) in enumerate([(822, 882), (889, 946), (953, 1002)]):
    im.crop((653, y0, 991, y1)).save(f'{OUT}/bg_band{i + 1}.png')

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
atlas.save(f'{OUT}/atlas2.png', optimize=True)
open(f'{OUT}/atlas2.js', 'w').write('window.ATLAS2_META=' + json.dumps(meta, separators=(',', ':')) + ';\n')
print('sprites', len(meta), atlas.size)
