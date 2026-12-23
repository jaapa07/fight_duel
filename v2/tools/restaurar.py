"""Devolve o corpo sólido às criaturas dos atlas (o recorte por cor apagava as partes escuras).
Uso: python3 restaurar.py <concept_sheet.png> <full_universe_atlas_concept.png> <expanded_atlas_concept_1.png> <expanded_atlas_concept_2.png> [previa.png]
Lê e regrava assets/atlas*.png no mesmo lugar: tamanho, posição e pivô dos sprites não mudam."""
import json, re, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'assets'
SHEETS = [np.array(Image.open(p).convert('RGB')).astype(int) for p in sys.argv[1:5]]
ATLAS = [('atlas', [0]), ('atlas2', [1]), ('atlas3', [3, 2])]
CACHE = Path(__file__).with_name('restaurar_pos.json')                            # posição de cada sprite na prancha (a busca é lenta)
POS = json.loads(CACHE.read_text()) if CACHE.exists() else {}
CLARO = {'m_slime_b': 120, 'm_slime_p': 120, 'm_fire': 120, 'm_demon': 80, 'm_eye': 80}
OPEN = {'b_serpent', 'b_dragon', 'b_wyvern', 'm_wyvern', 'm_dragon_s'}      # vãos grandes de verdade (curvas, asas)
RAIO = {'ogro': 4, 'e_ghost': 1, 'm_wisp': 2, 'm_fire': 1, 'b_lich': 2, 'm_bat_g': 2, 'b_demon': 3, 'e_shadow': 2}
SOLTO = {'b_lich': 5, 'e_ghost': 5, 'm_wisp': 5, 'm_fire': 5}                 # brasas e faíscas soltas ficam

def shift(m, dx, dy):
    o = np.zeros_like(m); h, w = m.shape
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    return o
def disk(r): return [(x, y) for x in range(-r, r + 1) for y in range(-r, r + 1) if x * x + y * y <= r * r + 1]
def dil(m, r): return np.any([shift(m, x, y) for x, y in disk(r)], 0)
def ero(m, r): return ~dil(~m, r)
def comps(m, gap=1):
    h, w = m.shape; seen = np.zeros_like(m); out = []
    for y, x in zip(*np.nonzero(m)):
        if seen[y, x]: continue
        st, pts = [(y, x)], []; seen[y, x] = True
        while st:
            cy, cx = st.pop(); pts.append((cy, cx))
            for ny in range(max(0, cy - gap), min(h, cy + gap + 1)):
                for nx in range(max(0, cx - gap), min(w, cx + gap + 1)):
                    if m[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; st.append((ny, nx))
        out.append(np.array(pts))
    return out

def locate(rgb, op, sheet):
    """posição exata do sprite na prancha: compara só os pixels opacos"""
    h, w = op.shape; ys, xs = np.nonzero(op); k = max(1, len(ys) // 24); ys, xs = ys[::k], xs[::k]
    ref = rgb[ys, xs]; H, W = sheet.shape[:2]; cost = np.zeros((H - h + 1, W - w + 1))
    for (y, x), c in zip(zip(ys, xs), ref):
        cost += np.minimum(60, np.abs(sheet[y:y + H - h + 1, x:x + W - w + 1] - c).sum(2))
    i = np.unravel_index(cost.argmin(), cost.shape); return cost[i] / len(ys), i

def find(job):
    n, a, ids = job; rgb, al = a[..., :3].astype(int), a[..., 3]
    err, (y, x), k = min(((*locate(rgb, al > 250, SHEETS[k]), k) for k in ids), key=lambda t: t[0])
    return n, [k, int(y), int(x)], err

def restore(name, a, sheets):
    rgb, al = a[..., :3].astype(int), a[..., 3]
    if name not in POS: return None, 99
    k, sy, sx = POS[name]; err, sh = 0, SHEETS[k]
    h, w = al.shape; src = sh[sy:sy + h, sx:sx + w]
    base = al > 70
    cs = comps(base, 2); big = max(len(c) for c in cs); keep = np.zeros_like(base)
    for c in cs:
        if len(c) >= (SOLTO.get(name) or max(12, big * .045)): keep[c[:, 0], c[:, 1]] = True
    P = 8; m = np.pad(keep, P); r = RAIO.get(name, 4)
    m = ero(dil(m, r), r) | m
    # fundo = o que se alcança a partir da borda; o resto é buraco
    st, bg = [(0, 0)], np.zeros_like(m); bg[0, 0] = True; H, W = m.shape
    while st:
        y, x = st.pop()
        for ny, nx in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
            if 0 <= ny < H and 0 <= nx < W and not bg[ny, nx] and not m[ny, nx]: bg[ny, nx] = True; st.append((ny, nx))
    hole = ~bg & ~m
    for c in comps(hole):
        if len(c) < (30 if name in OPEN else 400): m[c[:, 0], c[:, 1]] = True
    m = m[P:-P, P:-P]
    # sobra escura do painel em volta das criaturas: fica só um contorno de 2 px
    lum = src.max(2); near = dil(np.pad(lum > CLARO.get(name, 62), 3), 2)[3:-3, 3:-3]; loose = m & ~near
    if name == 'b_shogun': loose[:-7] = False
    elif not name.startswith('m_'): loose[:] = False
    if loose.any():
        q = np.pad(~m, 1, constant_values=True)
        while True:
            e = (shift(q, 1, 0) | shift(q, -1, 0) | shift(q, 0, 1) | shift(q, 0, -1))[1:-1, 1:-1] & loose & m
            if not e.any(): break
            m = m & ~e; q[1:-1, 1:-1] |= e
    res = np.zeros_like(a); res[..., :3] = np.where(m[..., None], src, 0)
    fill = m & ~keep; res[fill, :3] = (res[fill, :3] * .6).astype(np.uint8)        # o que veio do painel vira sombra do corpo
    res[..., 3] = np.where(m, 255, 0)
    if name == 'b_shogun': res[-5:][res[-5:, :, :3].max(2) < 110] = 0                 # chão da prancha grudado nos pés
    if name in ('b_golem', 'm_golem_y'):                                         # painel roxo entre as pernas vira sombra
        lo = res[int(h * .72):]; lo[(lo[..., 2].astype(int) > lo[..., 0].astype(int) + 6) & (lo[..., 3] > 0), :3] = (20, 12, 30)
        if name == 'b_golem': res[-18:, :13] = 0
    if name in ('e_ghost', 'm_wisp', 'm_fire'):                                 # chamas mantêm o brilho suave da borda
        soft = (al > 0) & ~m; res[soft] = a[soft]
    return res, err

def ogre():
    """o ogro inteiro, com o martelo que o recorte antigo tinha separado (virava outro inimigo)"""
    x0, y0, x1, y1 = 379, 768, 518, 897; src = SHEETS[0][y0:y1, x0:x1]
    bg = np.median(np.concatenate([src[0], src[-1]]), 0); d = np.sqrt(((src - bg) ** 2).sum(2))
    a = np.zeros(src.shape[:2] + (4,), np.uint8); a[..., :3] = src; a[..., 3] = np.clip((d - 20) * 7.5, 0, 255)
    POS['ogro'] = [0, y0, x0]; r, _ = restore('ogro', a, None); POS.pop('ogro')
    ys, xs = np.nonzero(r[..., 3]); return r[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 466 - x0 - xs.min()

def lantern():
    """lanterna assombrada, desenhada aqui: papel rasgado, costelas de bambu, olhos bravos e língua de fogo"""
    W, H = 38, 54; g = np.zeros((H, W, 4), np.uint8); cx = 18.5
    def px(x, y, c):
        if 0 <= x < W and 0 <= y < H: g[int(y), int(x)] = [int(c[i:i + 2], 16) for i in (0, 2, 4)] + [255]
    def rect(x, y, w, h, c): [px(i, j, c) for i in range(x, x + w) for j in range(y, y + h)]
    for y in range(7, 45):
        t = (y - 26) / 20; hw = 15.5 * (1 - abs(t) ** 2.6) ** .5 + 1
        for x in range(W):
            u = (x - cx) / hw
            if abs(u) > 1: continue
            c = '1a0a16' if abs(u) > 1 - 1.3 / hw else ['7c1230', 'b81f34', 'e23c34', 'f7683a', 'ffa04a'][min(4, max(0, int(4.6 - abs(u + .22) * 4.6)))]
            if y % 6 == 1 and abs(u) < .94: c = {'ffa04a': 'e23c34', 'f7683a': 'c02a34', 'e23c34': '94182f', 'b81f34': '6c0f2a', '7c1230': '4c0a22'}.get(c, c)
            px(x, y, c)
    rect(11, 4, 16, 4, '1a0a16'); rect(12, 5, 14, 2, '5a3a2a'); rect(13, 5, 12, 1, 'c08a4a')
    rect(11, 44, 16, 4, '1a0a16'); rect(12, 45, 14, 2, '5a3a2a'); rect(13, 45, 12, 1, 'c08a4a')
    for x in range(14, 25): px(x, 1 + round(3 * abs((x - 19) / 5) ** 2), '1a0a16')
    [(rect(x, 48, 1, 4 + (x % 2), 'e23c34'), px(x, 52, 'ffcf64')) for x in (12, 13, 25, 26)]
    K, E = '1a0a16', 'fff3b8'
    eye = ['KK......', 'KKKK....', 'KEEKKK..', 'KEEEEKKK', 'KEEKKEEK', '.KEKKEEK', '..KEEEK.', '...KKK..']          # olho direito; o esquerdo é o espelho
    for j, row in enumerate(eye):
        for i, q in enumerate(row):
            if q != '.':
                for x in (21 + 7 - i, 16 - 7 + i): px(x, 14 + j, K if q == 'K' else E)
    for x in range(6, 32):                                                        # boca rasgada, brasa e presas
        d = abs(x - cx); top = round(28 - d * .22); bot = round(39 - d * d * .055)
        for y in range(top, bot + 1): px(x, y, K if y in (top, bot) or d > 11.5 else 'ffb84a' if d < 5 and y > top + 3 else 'd8431f' if d < 9 and y > top + 2 else '4a0a1c')
    for x in (9, 14, 22, 27):
        t = round(28 - abs(x - cx) * .22) + 1
        for j, w in enumerate((3, 3, 1)): rect(x + (w == 1), t + j, w, 1, 'fff6d8')
    for y in range(34, 48):                                                       # língua para fora
        w = 6 if y < 44 else 4 if y < 46 else 2; x = round(19 + 1.4 * np.sin((y - 34) * .45)); rect(x - w // 2 - 1, y, w + 2, 1, '5a0a2a'); rect(x - w // 2, y, w, 1, 'ff4f7c'); rect(x - w // 2, y, 1, 1, 'ff9ab4')
    rect(16, 48, 6, 1, '5a0a2a')
    return g, 18

def seal():
    """selo do Véu: marco de pedra rachado com um talismã preso por corda"""
    W, H = 40, 62; g = np.zeros((H, W, 4), np.uint8)
    def px(x, y, c):
        if 0 <= x < W and 0 <= y < H: g[int(y), int(x)] = [int(c[i:i + 2], 16) for i in (0, 2, 4)] + [255]
    def rect(x, y, w, h, c): [px(i, j, c) for i in range(x, x + w) for j in range(y, y + h)]
    K, S = '120c1e', ['3a3550', '565072', '7c76a0', 'a9a4cc']
    def stone(x, y, w, h):
        rect(x - 1, y - 1, w + 2, h + 2, K)
        for j in range(h):
            for i in range(w):
                t = i / max(1, w - 1); n = ((i * 7 + j * 13 + i * j) % 11) / 11
                px(x + i, y + j, S[3] if j == 0 else S[0] if j == h - 1 or t > .84 else S[1] if t > .6 or n > .86 else S[2] if n < .9 and t > .12 else S[3])
    stone(4, 55, 32, 6); stone(8, 50, 24, 5); stone(11, 13, 18, 37); stone(7, 8, 26, 5); stone(12, 3, 16, 5)
    for x, y in [(13, 20), (14, 21), (14, 22), (15, 23), (14, 24), (14, 25), (13, 26), (26, 40), (25, 41), (25, 42), (24, 43), (24, 44), (25, 45), (25, 46), (16, 46), (17, 47), (17, 48)]:
        px(x, y, 'e08bff'); px(x + 1, y, '6a2a9a')
    rect(9, 17, 22, 3, K); [px(x, 17 + (x // 2) % 2, 'e8c87a' if x % 4 < 2 else 'b08a4a') for x in range(9, 31)]; [px(x, 18, 'd0a85e') for x in range(10, 30)]
    rect(14, 20, 12, 25, K); rect(15, 20, 10, 24, 'f6ecd0'); rect(23, 20, 2, 24, 'd8c8a0'); rect(15, 43, 10, 1, 'c8b48c')
    glyph = ['..##..', '######', '..##..', '.####.', '#.##.#', '..##..', '.#..#.', '#....#', '......', '.####.', '.#..#.', '.####.', '..##..', '######', '..##..', '.#..#.']
    for j, r in enumerate(glyph): [px(17 + i, 24 + j, 'd02a4a') for i, q in enumerate(r) if q == '#']
    return g, 20

def append(f, items):
    """grava sprites novos numa faixa no fim do atlas e aponta o nome para lá"""
    js = ROOT / (f + '.js'); txt = js.read_text(); meta = json.loads(re.search(r'META=(\{.*?\});', txt).group(1)); im = np.array(Image.open(ROOT / (f + '.png')).convert('RGBA'))
    y0 = min([meta[n][1] - 1 for n, *_ in items if n in meta and meta[n][1] + meta[n][3] > SIZE0.get(f, 1e9)] or [im.shape[0]]); im = im[:y0]; x = 1
    band = np.zeros((max(a.shape[0] for _, a, _ in items) + 2, im.shape[1], 4), np.uint8)
    for n, a, ax in items:
        h, w = a.shape[:2]; band[1:1 + h, x:x + w] = a; meta[n] = [x, y0 + 1, w, h, int(ax), h]; x += w + 1
    Image.fromarray(np.concatenate([im, band])).save(ROOT / (f + '.png'), optimize=True)
    new = json.dumps(meta, separators=(',', ':')); js.write_text(re.sub(r'META=\{.*?\};', lambda _: 'META=' + new + ';', txt, count=1))
    if (ROOT / (f + '.json')).exists(): (ROOT / (f + '.json')).write_text(new)

SIZE0 = {'atlas': 700}                                                            # altura original: acima disso é a faixa acrescentada
if __name__ == '__main__':
    used = set(re.findall(r"\bs: '([emb]_\w+)'", (ROOT.parent / 'src/game.js').read_text(encoding='utf8')))
    ok = lambda n: n in used or re.match(r'(h[123]|x_[a-z]+)_idle\d$|p[123]$', n)
    prev, jobs = [], []
    for f, ids in ATLAS:
        meta = json.loads(re.search(r'META=(\{.*?\});', (ROOT / (f + '.js')).read_text()).group(1)); im = np.array(Image.open(ROOT / (f + '.png')).convert('RGBA'))
        jobs += [(n, im[y:y + h, x:x + w].copy(), ids) for n, (x, y, w, h, *_) in meta.items() if ok(n) and n not in POS and n not in ('e_ogre', 'e_imp', 'e_selo')]
    if jobs:
        with Pool() as pool:
            for n, pos, err in pool.imap_unordered(find, jobs):
                if err < 14: POS[n] = pos
        CACHE.write_text(json.dumps(POS, separators=(',', ':')))
    for f, ids in ATLAS:
        meta = json.loads(re.search(r'META=(\{.*?\});', (ROOT / (f + '.js')).read_text()).group(1))
        im = np.array(Image.open(ROOT / (f + '.png')).convert('RGBA'))
        for n, (x, y, w, h, *_ ) in meta.items():
            if not ok(n) or (f == 'atlas' and n in ('e_ogre', 'e_imp', 'e_selo')): continue
            a = im[y:y + h, x:x + w].copy(); r, err = restore(n, a, ids)
            if r is None: print('não achei na prancha:', n, round(err, 1)); continue
            im[y:y + h, x:x + w] = r; prev.append((n, a, r))
        if '--ver' not in sys.argv: Image.fromarray(im).save(ROOT / (f + '.png'), optimize=True)
    novos = [('e_ogre', *ogre()), ('e_imp', *lantern()), ('e_selo', *seal())]; prev += [(n, a, a) for n, a, _ in novos]
    if '--ver' not in sys.argv: append('atlas', novos)
    if len(sys.argv) > 5:
        C = 12; cell = 160; sheet = Image.new('RGB', (C * cell, -(-len(prev) // C) * cell), (74, 90, 120))
        for i, (n, a, r) in enumerate(prev):
            im = Image.fromarray(r); k = min(3, (cell - 8) / im.width, (cell - 8) / im.height); im = im.resize((int(im.width * k), int(im.height * k)), 0)
            sheet.paste(im, (i % C * cell + 4, i // C * cell + 4), im)
        sheet.save(sys.argv[5]); print([n for n, *_ in prev])
