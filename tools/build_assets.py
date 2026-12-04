#!/usr/bin/env python3
"""Gera as folhas de sprite de Ronin do Véu a partir da arte em art_parts.py.

Os quadros de animação são poses escritas à mão (POSES abaixo): para cada
quadro dizemos qual variante de braço/perna/arma usar e onde. O script só
compõe as peças, desenha e grava PNGs + assets/atlas.js.

Uso:  python3 tools/build_assets.py
"""
import json
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import art_parts as A  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'sprites')
DOCS = os.path.join(ROOT, 'docs', 'img')
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOCS, exist_ok=True)


# ------------------------------------------------------------ utilidades
def hex2rgba(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def grid(s):
    rows = [r for r in s.strip('\n').split('\n')]
    w = max(len(r) for r in rows)
    return [r.ljust(w, '.') for r in rows]


def render(s, pal, shade=1.0, size=None):
    g = grid(s)
    if size:
        g = [r[:size[0]].ljust(size[0], '.') for r in g[:size[1]]]
        while len(g) < size[1]:
            g.append('.' * size[0])
    img = Image.new('RGBA', (len(g[0]), len(g)), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(g):
        for x, ch in enumerate(row):
            if ch == '.' or ch == ' ':
                continue
            if ch not in pal:
                raise KeyError(f'cor {ch!r} sem paleta')
            r, gg, b, a = hex2rgba(pal[ch])
            if shade != 1.0 and ch not in 'kK':
                r, gg, b = int(r * shade), int(gg * shade), int(b * shade)
            px[x, y] = (r, gg, b, a)
    return img


def tf_point(p, w, h, op):
    x, y = p
    if op == 'hflip':
        return (w - 1 - x, y)
    if op == 'vflip':
        return (x, h - 1 - y)
    if op == 'ccw':  # rot 90 anti-horário: (x,y)->(y, w-1-x)
        return (y, w - 1 - x)
    if op == 'cw':
        return (h - 1 - y, x)
    raise ValueError(op)


def tf_img(img, op):
    return {
        'hflip': lambda i: i.transpose(Image.FLIP_LEFT_RIGHT),
        'vflip': lambda i: i.transpose(Image.FLIP_TOP_BOTTOM),
        'ccw': lambda i: i.transpose(Image.ROTATE_90),
        'cw': lambda i: i.transpose(Image.ROTATE_270),
    }[op](img)


def weapon_set(wdef, pal):
    """Cria as 8 direções da arma a partir de 'fwd' e 'diag' desenhados."""
    out = {}
    for base in ('fwd', 'diag'):
        s, grip = wdef[base]
        out[base] = (render(s, pal), grip)
    recipes = {
        'up': ('fwd', ['ccw']), 'down': ('fwd', ['cw']),
        'back': ('fwd', ['hflip']), 'ddiag': ('diag', ['vflip']),
        'bdiag': ('diag', ['hflip']), 'bddiag': ('diag', ['hflip', 'vflip']),
    }
    for name, (base, ops) in recipes.items():
        img, grip = out[base]
        for op in ops:
            grip = tf_point(grip, img.width, img.height, op)
            img = tf_img(img, op)
        out[name] = (img, grip)
    return out


# ----------------------------------------------------------------- rig
class Rig:
    def __init__(self, pal, head, torso, arms, legs, weapon, cell, origin,
                 head_off=(0, 0), wfront=True):
        self.pal = pal
        self.head = render(head, pal)
        self.torso = render(torso, pal)
        self.arms = {k: (render(s, pal), sh, hd) for k, (s, sh, hd) in arms.items()}
        self.arms_b = {k: (render(s, pal, 0.72), sh, hd) for k, (s, sh, hd) in arms.items()}
        self.legs = {k: (render(s, pal), hp) for k, (s, hp) in legs.items()}
        self.legs_b = {k: (render(s, pal, 0.72), hp) for k, (s, hp) in legs.items()}
        self.weapon = weapon_set(weapon, pal) if weapon else None
        self.cell = cell
        self.origin = origin
        self.head_off = head_off
        legh = max(i.height for i, _ in self.legs.values() if True)
        self.legh = self.legs['stand'][0].height

    def frame(self, P):
        W, H = self.cell
        ox, oy = self.origin
        img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        tdx, tdy = P.get('t', (0, 0))
        tw, th = self.torso.size
        hip_y = oy - self.legh + tdy
        t_left = ox - tw // 2 + tdx
        t_top = hip_y - th + 2
        # pontos de articulação
        sh_b = (t_left + 2, t_top + 2)
        sh_f = (t_left + tw - 5, t_top + 2)
        hip_b = (t_left + 2, hip_y)
        hip_f = (t_left + tw - 6, hip_y)

        def paste(im, x, y):
            img.alpha_composite(im, (int(x), int(y)))

        def leg(dic, spec, hip):
            name, dx, dy = (spec + (0, 0))[:3] if isinstance(spec, tuple) else (spec, 0, 0)
            im, hp = dic[name]
            paste(im, hip[0] - hp[0] + dx, hip[1] - hp[1] + dy)

        def arm(dic, spec, sh):
            name, dx, dy = (spec + (0, 0))[:3] if isinstance(spec, tuple) else (spec, 0, 0)
            im, s, hd = dic[name]
            x, y = sh[0] - s[0] + dx, sh[1] - s[1] + dy
            paste(im, x, y)
            return (x + hd[0], y + hd[1])

        arm(self.arms_b, P.get('ba', 'down'), sh_b)
        leg(self.legs_b, P.get('bl', 'stand'), hip_b)
        paste(self.torso, t_left, t_top)
        leg(self.legs, P.get('fl', 'stand'), hip_f)
        hdx, hdy = P.get('h', (0, 0))
        hx = ox - self.head.width // 2 + 1 + tdx + hdx + self.head_off[0]
        hy = t_top - self.head.height + 3 + hdy + self.head_off[1]
        paste(self.head, hx, hy)
        # mão da frente (a arma fica por baixo do braço da frente)
        fa = P.get('fa', 'down')
        name = fa[0] if isinstance(fa, tuple) else fa
        im, s, hd = self.arms[name]
        dx, dy = (fa[1], fa[2]) if isinstance(fa, tuple) else (0, 0)
        ax, ay = sh_f[0] - s[0] + dx, sh_f[1] - s[1] + dy
        hand = (ax + hd[0], ay + hd[1])
        if self.weapon and P.get('w'):
            wim, grip = self.weapon[P['w']]
            paste(wim, hand[0] - grip[0], hand[1] - grip[1])
        paste(im, ax, ay)
        if P.get('rot'):
            img = img.rotate(P['rot'], resample=Image.NEAREST, center=(ox, oy - 8))
            sh = P.get('rotdy', 0)
            if sh:
                moved = Image.new('RGBA', img.size, (0, 0, 0, 0))
                moved.alpha_composite(img, (0, sh))
                img = moved
        return img


# ---------------------------------------------------------------- poses
# t=(dx,dy) tronco | h=(dx,dy) cabeça | bl/fl pernas | ba/fa braços | w arma
def P(**k):
    return k


FIGHTER_ANIMS = {
    'idle': (6, True, [
        P(fa='bent', w='ddiag', ba='down'),
        P(fa='bent', w='ddiag', ba='down', h=(0, 0)),
        P(fa=('bent', 0, 1), w='ddiag', ba=('down', 0, 1), t=(0, 1), h=(0, 0)),
        P(fa=('bent', 0, 1), w='ddiag', ba=('down', 0, 1), t=(0, 1), h=(0, 0)),
    ]),
    'run': (12, True, [
        P(t=(1, 0), bl='stepb', fl='stepf', ba='fwd', fa='bent', w='back'),
        P(t=(1, -1), bl='stand', fl='stand', ba='down', fa='bent', w='back'),
        P(t=(1, 0), bl='stepf', fl='stepb', ba='diag', fa='down', w='bddiag'),
        P(t=(1, 0), bl='stepb', fl='stepf', ba='fwd', fa='bent', w='back'),
        P(t=(1, -1), bl='stand', fl='stand', ba='down', fa='bent', w='back'),
        P(t=(1, 0), bl='stepf', fl='stepb', ba='diag', fa='down', w='bddiag'),
    ]),
    'jump': (8, False, [
        P(t=(0, -2), bl='tuck', fl='tuck', ba='diag', fa='up', w='up'),
    ]),
    'fall': (8, False, [
        P(t=(0, -1), bl='stepb', fl='stepf', ba='up', fa='diag', w='diag'),
    ]),
    'atk1': (18, False, [
        P(t=(-1, 0), bl='stand', fl='stepf', ba='down', fa='up', w='up'),
        P(t=(2, 0), bl='stepb', fl='stepf', ba='bent', fa='fwd', w='fwd'),
        P(t=(2, 0), bl='stepb', fl='stepf', ba='bent', fa='fwd', w='ddiag'),
    ]),
    'atk2': (18, False, [
        P(t=(0, 1), bl='stepb', fl='stand', ba='down', fa='down', w='down'),
        P(t=(2, -1), bl='stepb', fl='stepf', ba='bent', fa='diag', w='diag'),
        P(t=(2, -1), bl='stepb', fl='stepf', ba='bent', fa='up', w='up'),
    ]),
    'atk3': (16, False, [
        P(t=(-2, 0), h=(-1, 0), bl='stepb', fl='stand', ba='up', fa='up', w='bdiag'),
        P(t=(-1, -1), bl='stepb', fl='stand', ba='up', fa='up', w='up'),
        P(t=(4, 1), bl='stepb', fl='stepf', ba='fwd', fa='fwd', w='fwd'),
        P(t=(4, 2), bl='stepb', fl='stepf', ba='down', fa='down', w='down'),
    ]),
    'air': (16, False, [
        P(t=(0, -2), bl='tuck', fl='tuck', ba='down', fa='up', w='up'),
        P(t=(1, -2), bl='tuck', fl='kick', ba='diag', fa='fwd', w='ddiag'),
    ]),
    'spup': (14, False, [
        P(t=(0, 2), bl='stepb', fl='stand', ba='down', fa='down', w='down'),
        P(t=(1, -1), bl='tuck', fl='tuck', ba='diag', fa='diag', w='diag'),
        P(t=(1, -2), bl='tuck', fl='tuck', ba='up', fa='up', w='up'),
        P(t=(1, -2), bl='stepb', fl='stepf', ba='up', fa='diag', w='diag'),
    ]),
    'spdown': (14, False, [
        P(t=(0, -1), bl='stand', fl='stand', ba='up', fa='up', w='up'),
        P(t=(1, -2), bl='stepb', fl='stand', ba='up', fa='up', w='bdiag'),
        P(t=(3, 2), bl='stepb', fl='stepf', ba='fwd', fa='down', w='down'),
        P(t=(3, 2), bl='stepb', fl='stepf', ba='down', fa='down', w='down'),
    ]),
    'dash': (12, True, [
        P(t=(3, 1), h=(1, 1), bl='kick', fl='stepf', ba='fwd', fa='bent', w='back'),
        P(t=(3, 1), h=(1, 1), bl='stepb', fl='kick', ba='fwd', fa='bent', w='back'),
    ]),
    'hurt': (10, False, [
        P(t=(-2, 0), h=(-2, 1), bl='stepf', fl='stepb', ba='diag', fa='down', w='down'),
    ]),
    'ko': (6, False, [
        P(t=(-2, 0), h=(-2, 1), bl='stepf', fl='stepb', ba='diag', fa='down', w='down', rot=40, rotdy=3),
        P(t=(-2, 0), h=(-2, 1), bl='stand', fl='stand', ba='up', fa='up', w=None, rot=90, rotdy=10),
    ]),
    'call': (10, False, [
        P(ba='up', fa='bent', w='ddiag', h=(0, -1)),
        P(ba=('up', 0, -1), fa='bent', w='ddiag', h=(0, -1)),
    ]),
    'awaken': (8, False, [
        P(t=(0, 1), bl='stepb', fl='stepf', ba='down', fa='down', w='down'),
        P(t=(0, -1), bl='stand', fl='stand', ba='up', fa='up', w='up', h=(0, -1)),
        P(t=(0, -2), bl='stand', fl='stand', ba='up', fa='up', w='up', h=(0, -2)),
    ]),
    'win': (6, True, [
        P(ba='down', fa='up', w='up'),
        P(ba='down', fa=('up', 0, -1), w='up', h=(0, -1)),
    ]),
}

BRUTE_ANIMS = {
    'idle': (5, True, [
        P(ba='down', fa='bent', w='fwd'),
        P(ba=('down', 0, 1), fa=('bent', 0, 1), t=(0, 1), w='fwd'),
    ]),
    'run': (8, True, [
        P(bl='stepb', fl='stepf', ba='fwd', fa='bent', w='fwd'),
        P(t=(0, -1), bl='stand', fl='stand', ba='down', fa='bent', w='fwd'),
        P(bl='stepf', fl='stepb', ba='diag', fa='down', w='down'),
        P(t=(0, -1), bl='stand', fl='stand', ba='down', fa='bent', w='fwd'),
    ]),
    'windup': (6, False, [
        P(t=(-2, 0), h=(-1, 0), bl='stepb', fl='stand', ba='up', fa='up', w='up'),
    ]),
    'attack': (10, False, [
        P(t=(4, 2), bl='stepb', fl='stepf', ba='fwd', fa='fwd', w='fwd'),
        P(t=(4, 3), bl='stepb', fl='stepf', ba='down', fa='down', w='down'),
    ]),
    'hurt': (10, False, [
        P(t=(-3, 0), h=(-2, 1), bl='stepf', fl='stepb', ba='diag', fa='diag', w='diag'),
    ]),
    'ko': (6, False, [
        P(t=(-3, 0), h=(-2, 1), bl='stepf', fl='stepb', ba='diag', fa='diag', w=None, rot=40, rotdy=4),
        P(bl='stand', fl='stand', ba='up', fa='up', w=None, rot=90, rotdy=14),
    ]),
}


# ---------------------------------------------------------------- chefe
def boss_frames():
    pal = A.BOSS_PAL
    body = render(A.BOSS_BODY, pal)
    head = render(A.BOSS_HEAD, pal)
    jaw = render(A.BOSS_JAW, pal)
    legs = {k: render(v, pal) for k, v in A.BOSS_LEG.items()}
    legs_b = {k: render(v, pal, 0.7) for k, v in A.BOSS_LEG.items()}
    W, H = 112, 72
    ox, oy = 52, 70

    def F(by=0, bx=0, hx=0, hy=0, jaw_open=0, fl=('stand', 0, 0), fr=('stand', 0, 0),
          bl=('stand', 0, 0), br=('stand', 0, 0), flash=False):
        img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        bx0 = ox - body.width // 2 + bx
        by0 = oy - 10 - body.height + 3 + by
        legy = by0 + body.height - 4

        def lg(dic, spec, x):
            name, dx, dy = spec
            im = dic[name]
            img.alpha_composite(im, (x + dx, legy + dy))
        # pernas de trás
        lg(legs_b, bl, bx0 + 6)
        lg(legs_b, br, bx0 + 26)
        img.alpha_composite(body, (bx0, by0))
        lg(legs, fl, bx0 + 12)
        lg(legs, fr, bx0 + 32)
        hx0 = bx0 + body.width - 12 + hx
        hy0 = by0 + 4 + hy
        img.alpha_composite(jaw, (hx0 + 4, hy0 + head.height - 3 + jaw_open))
        img.alpha_composite(head, (hx0, hy0))
        if flash:
            px = img.load()
            for y in range(H):
                for x in range(W):
                    r, g, b, a = px[x, y]
                    if a:
                        px[x, y] = (255, 255, 255, a)
        return img

    anims = {
        'idle': (4, True, [F(), F(by=1, hy=1), F(by=1, hy=1), F()]),
        'walk': (8, True, [
            F(fl=('lift', 0, -2), br=('lift', 0, -2)),
            F(by=-1),
            F(fr=('lift', 0, -2), bl=('lift', 0, -2)),
            F(by=-1),
        ]),
        'charge': (6, False, [F(by=2, hy=4, hx=-2), F(by=3, hy=6, hx=-3, jaw_open=1)]),
        'dash': (14, True, [
            F(bx=2, hy=6, fl=('lift', 2, -3), br=('lift', 0, -2)),
            F(bx=2, hy=5, fr=('lift', 2, -3), bl=('lift', 0, -2)),
        ]),
        'roar': (6, False, [F(hy=-2, jaw_open=2), F(hy=-4, jaw_open=4, by=-1), F(hy=-4, jaw_open=5, by=-1)]),
        'stomp': (8, False, [
            F(by=-3, hy=-3, fl=('lift', 0, -6), fr=('lift', 0, -6)),
            F(by=-4, hy=-4, fl=('lift', 0, -8), fr=('lift', 0, -8)),
            F(by=2, hy=2),
        ]),
        'hurt': (10, False, [F(bx=-3, hy=-2, jaw_open=2), F(bx=-3, hy=-2, jaw_open=2, flash=True)]),
    }
    # o chefe é exibido em 2x para ganhar presença em cena
    big = {k: (fps, loop, [f.resize((W * 2, H * 2), Image.NEAREST) for f in fr])
           for k, (fps, loop, fr) in anims.items()}
    return big, (W * 2, H * 2), (ox * 2, oy * 2)


# -------------------------------------------------------------- sheets
ATLAS = {'sheets': {}, 'frames': {}}


def save_sheet(name, anims, cell, origin):
    rows = list(anims.items())
    cols = max(len(fr) for _, (_, _, fr) in rows)
    W, H = cell
    sheet = Image.new('RGBA', (cols * W, len(rows) * H), (0, 0, 0, 0))
    meta = {'cell': [W, H], 'origin': list(origin), 'anims': {}}
    for r, (aname, (fps, loop, frames)) in enumerate(rows):
        for c, im in enumerate(frames):
            sheet.alpha_composite(im, (c * W, r * H))
        meta['anims'][aname] = {'row': r, 'n': len(frames), 'fps': fps, 'loop': loop}
    sheet.save(os.path.join(OUT, f'{name}.png'))
    ATLAS['sheets'][name] = meta
    return sheet


def build_fighter(name, rig, anims):
    built = {k: (fps, loop, [rig.frame(p) for p in frames]) for k, (fps, loop, frames) in anims.items()}
    return save_sheet(name, built, rig.cell, rig.origin)


def save_strip(name, imgs, fps=12):
    W = max(i.width for i in imgs)
    H = max(i.height for i in imgs)
    frames = []
    for im in imgs:
        f = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        f.alpha_composite(im, ((W - im.width) // 2, (H - im.height) // 2))
        frames.append(f)
    return save_sheet(name, {'play': (fps, True, frames)}, (W, H), (W // 2, H // 2))


def build_all():
    sheets = {}
    # heróis
    sheets['ren'] = build_fighter('ren', Rig(A.PALETTES['ren'], A.HEAD_REN, A.TORSO_REN,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_KATANA, (64, 56), (24, 52)), FIGHTER_ANIMS)
    sheets['mika'] = build_fighter('mika', Rig(A.PALETTES['mika'], A.HEAD_MIKA, A.TORSO_MIKA,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_FAN, (64, 56), (24, 52), head_off=(-1, 0)), FIGHTER_ANIMS)
    sheets['bram'] = build_fighter('bram', Rig(A.PALETTES['bram'], A.HEAD_BRAM, A.TORSO_BRAM,
        A.ARMS_BIG, A.LEGS_BIG, A.WEAPON_HAMMER, (72, 60), (28, 56)), FIGHTER_ANIMS)
    sheets['aiko'] = build_fighter('aiko', Rig(A.PALETTES['aiko'], A.HEAD_MIKA, A.TORSO_MIKA,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_BOW, (64, 56), (24, 52), head_off=(-1, 0)), FIGHTER_ANIMS)
    sheets['tetsu'] = build_fighter('tetsu', Rig(A.PALETTES['tetsu'], A.HEAD_REN, A.TORSO_REN,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_SPEAR, (72, 56), (28, 52)), FIGHTER_ANIMS)
    sheets['kaito'] = build_fighter('kaito', Rig(A.PALETTES['kaito'], A.HEAD_REN, A.TORSO_REN,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_DAGGER, (64, 56), (24, 52)), FIGHTER_ANIMS)
    sheets['yuki'] = build_fighter('yuki', Rig(A.PALETTES['yuki'], A.HEAD_MIKA, A.TORSO_MIKA,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_STAFF, (72, 56), (28, 52), head_off=(-1, 0)), FIGHTER_ANIMS)
    sheets['goro'] = build_fighter('goro', Rig(A.PALETTES['goro'], A.HEAD_BRAM, A.TORSO_BRAM,
        A.ARMS_BIG, A.LEGS_BIG, A.WEAPON_FIST, (72, 60), (28, 56)), FIGHTER_ANIMS)
    sheets['rin'] = build_fighter('rin', Rig(A.PALETTES['rin'], A.HEAD_MIKA, A.TORSO_MIKA,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_SCYTHE, (72, 56), (28, 52), head_off=(-1, 0)), FIGHTER_ANIMS)
    sheets['haru'] = build_fighter('haru', Rig(A.PALETTES['haru'], A.HEAD_REN, A.TORSO_REN,
        A.ARMS_STD, A.LEGS_STD, A.WEAPON_SWORD, (64, 56), (24, 52)), FIGHTER_ANIMS)
    # heróis de elemento (rodada 3)
    for k, (hd, ts, ar, lg, wp, cell, orig) in A.NEW_HEROES.items():
        sheets[k] = build_fighter(k, Rig(A.PALETTES[k], getattr(A, 'HEAD_' + hd), getattr(A, 'TORSO_' + ts), getattr(A, 'ARMS_' + ar),
            getattr(A, 'LEGS_' + lg), getattr(A, 'WEAPON_' + wp), cell, orig, head_off=(-1, 0) if hd == 'MIKA' else (0, 0)), FIGHTER_ANIMS)
    # inimigos
    sheets['brute'] = build_fighter('brute', Rig(A.PALETTES['brute'], A.HEAD_BRUTE, A.TORSO_BRUTE,
        A.ARMS_BIG, A.LEGS_BIG, A.WEAPON_CLAW, (64, 60), (26, 56)), BRUTE_ANIMS)
    imp = [render(f, A.IMP_PAL) for f in A.IMP_FRAMES]
    sheets['imp'] = save_sheet('imp', {
        'idle': (6, True, [_pad(imp[0], 20, 18), _pad(imp[1], 20, 18)]),
        'hop': (8, False, [_pad(imp[2], 20, 18)]),
        'hurt': (8, False, [_pad(imp[3], 20, 18)]),
    }, (20, 18), (10, 17))
    wisp = [render(f, A.WISP_PAL) for f in A.WISP_FRAMES]
    sheets['wisp'] = save_sheet('wisp', {'idle': (8, True, [_pad(w, 16, 18) for w in wisp]),
                                         'hurt': (8, False, [_flash(_pad(wisp[0], 16, 18))])},
                                (16, 18), (8, 17))
    banims, bcell, borig = boss_frames()
    sheets['boss'] = save_sheet('boss', banims, bcell, borig)
    # efeitos
    pal = {**A.BASE}
    sheets['slash'] = save_strip('slash', [render(s, pal) for s in A.SLASH_ARCS], 20)
    sheets['spark'] = save_strip('spark', [render(s, pal) for s in A.HIT_SPARK], 20)
    sheets['dust'] = save_strip('dust', [render(s, pal) for s in A.DUST], 12)
    sheets['coin'] = save_strip('coin', [render(s, pal) for s in A.COIN], 10)
    sheets['fireball'] = save_strip('fireball', [render(s, pal) for s in A.FIREBALL], 10)
    orb_pal = {**A.BASE, 'h': '#5ac8ff', 'H': '#2a7ac8'}
    sheets['orb'] = save_strip('orb', [render(A.SOUL_ORB, orb_pal)], 1)
    sheets['heart'] = save_strip('heart', [render(A.HEART, pal)], 1)
    # selos (ícones)
    icons = []
    for key, (s, extra) in A.SIGILS.items():
        icons.append(render(s, {**A.BASE, **extra}, size=(16, 16)))
    sheets['sigils'] = save_sheet('sigils', {'icons': (1, False, icons)}, (16, 16), (8, 8))
    ATLAS['sigilOrder'] = list(A.SIGILS.keys())
    # retratos (cabeças 2x)
    for who, head in (('ren', A.HEAD_REN), ('mika', A.HEAD_MIKA), ('bram', A.HEAD_BRAM), ('aiko', A.HEAD_MIKA), ('tetsu', A.HEAD_REN),
                      ('kaito', A.HEAD_REN), ('yuki', A.HEAD_MIKA), ('goro', A.HEAD_BRAM), ('rin', A.HEAD_MIKA), ('haru', A.HEAD_REN)) + tuple((k, getattr(A, 'HEAD_' + v[0])) for k, v in A.NEW_HEROES.items()):
        im = render(head, A.PALETTES[who])
        im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
        f = Image.new('RGBA', (40, 34), (0, 0, 0, 0))
        f.alpha_composite(im, ((40 - im.width) // 2, 34 - im.height))
        f.save(os.path.join(OUT, f'portrait_{who}.png'))
    build_backgrounds()
    with open(os.path.join(ROOT, 'assets', 'atlas.js'), 'w') as fh:
        fh.write('// gerado por tools/build_assets.py\nwindow.ATLAS = ')
        json.dump(ATLAS, fh, indent=1)
        fh.write(';\n')
    previews(sheets)
    embed_images()


def embed_images():
    """Embute os PNGs como data URI: WebGL não aceita imagens de file:// no Chrome."""
    import base64
    out = {}
    for fn in sorted(os.listdir(OUT)):
        if fn.endswith('.png'):
            with open(os.path.join(OUT, fn), 'rb') as fh:
                out[fn[:-4]] = 'data:image/png;base64,' + base64.b64encode(fh.read()).decode()
    with open(os.path.join(ROOT, 'assets', 'images.js'), 'w') as fh:
        fh.write('// gerado por tools/build_assets.py\nwindow.IMAGES = ')
        json.dump(out, fh)
        fh.write(';\n')


def _pad(im, w, h):
    f = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    f.alpha_composite(im, ((w - im.width) // 2, h - im.height))
    return f


def _flash(im):
    im = im.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3]:
                px[x, y] = (255, 255, 255, px[x, y][3])
    return im


# ------------------------------------------------------------ cenários
SW, SH = 384, 216
GROUND_Y = 168  # topo da faixa de chão na tela

STAGE_STYLES = {
    'rua': {'sky': ['#0e0a1e', '#1a1436', '#2a2050', '#3a2c66'], 'ground': {},
            'mid': 'city', 'tint': None},
    'telhado': {'sky': ['#0a0c22', '#121a3a', '#1c2a56', '#2a3c70'], 'ground': 'roof',
                'mid': 'roofs', 'tint': None},
    'bosque': {'sky': ['#081410', '#0e2018', '#163026', '#1e4032'],
               'ground': {'S': '#2e4a3a', 's': '#3e6a4a', 'n': '#2a3a2a', 'N': '#3a5038',
                          'b': '#4a6a44'}, 'mid': 'forest', 'tint': None},
    'portao': {'sky': ['#14081e', '#24102e', '#3a1440', '#521a50'],
               'ground': {'S': '#4a3488', 's': '#7a5ac8', 'n': '#2c2050', 'N': '#3c2c66',
                          'b': '#5a4490'}, 'mid': 'gate', 'tint': None},
    'cripta': {'sky': ['#060a0a', '#0c1614', '#12201c', '#1a2c26'],
               'ground': {'S': '#3a4a44', 's': '#5a6a62', 'n': '#26302c', 'N': '#34403a', 'b': '#4a5a52'}, 'mid': 'gate', 'tint': None},
    'neve': {'sky': ['#0e1830', '#1a2a44', '#2a4060', '#3a5880'],
             'ground': {'S': '#a8bcd8', 's': '#e8f0fa', 'n': '#8aa0c0', 'N': '#c0d0e8', 'b': '#d8e4f4'}, 'mid': 'forest', 'tint': None},
    'biblio': {'sky': ['#060c16', '#0e1a2a', '#16283e', '#203650'],
               'ground': {'S': '#2a3a4a', 's': '#4a6a7a', 'n': '#1a2630', 'N': '#26343e', 'b': '#3a5060'}, 'mid': 'city', 'tint': None},
    'ninho': {'sky': ['#140604', '#2a0e08', '#4a1a0c', '#6a2a10'],
              'ground': {'S': '#2a1a16', 's': '#4a2a20', 'n': '#1a100c', 'N': '#3a1a10', 'b': '#ff5a10'}, 'mid': 'gate', 'tint': None},
}

STAR_MAP = """
..........w.........................y...............................................w.........
...y..............................................w.......................y...................
.................................w..........................................................w..
.......w...........y.........................y.............w...................................
.....................................................................................y.........
..w..........................w...........w.......................y.............................
..............y.............................................................w..................
.......................................y...........w....................................y......
...w........................w...................................................................
"""


def sky_layer(style, with_moon):
    cols = style['sky']
    img = Image.new('RGBA', (SW, SH), hex2rgba(cols[0]))
    px = img.load()
    band = SH // len(cols)
    for y in range(SH):
        i = min(len(cols) - 1, y // band)
        c = hex2rgba(cols[i])
        # dithering de 2px na transição entre faixas
        if i + 1 < len(cols) and (y % band) >= band - 4:
            for x in range(SW):
                px[x, y] = hex2rgba(cols[i + 1]) if (x + y) % 2 == 0 else c
        else:
            for x in range(SW):
                px[x, y] = c
    stars = grid(STAR_MAP)
    for y, row in enumerate(stars):
        for x, ch in enumerate(row):
            if ch != '.':
                X, Y = x * 4 + (y % 2) * 2, y * 9 + 4
                if X < SW:
                    px[X, Y] = hex2rgba('#f6e6b0' if ch == 'w' else '#ffe98a')
    if with_moon:
        moon = render(A.PROP_MOON, A.CITY_PAL)
        img.alpha_composite(moon, (176, 22))
    return img


def tile(name, recolor=None):
    pal = dict(A.CITY_PAL)
    if recolor:
        pal.update(recolor)
    return render(getattr(A, name), pal, size=(16, 16) if name.startswith('TILE') else None)


def silhouette(im, color, alpha=255):
    im = im.copy()
    px = im.load()
    c = hex2rgba(color, alpha)
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3]:
                px[x, y] = c
    return im


def house(cols, floors, dark=1.0):
    """Monta uma casa (fachada) a partir dos tiles desenhados."""
    W = cols * 16
    H = floors * 16 + 11
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    roof = tile('TILE_ROOF')
    wall = tile('TILE_WALL')
    win = tile('TILE_WINDOW')
    for c in range(cols):
        im.alpha_composite(roof, (c * 16, 0))
        for f in range(floors):
            t = win if (c + f) % 2 == 0 and 0 < c < cols - 1 else wall
            im.alpha_composite(t, (c * 16, 11 + f * 16))
    if dark != 1.0:
        px = im.load()
        for y in range(H):
            for x in range(W):
                r, g, b, a = px[x, y]
                if a:
                    px[x, y] = (int(r * dark), int(g * dark), int(b * dark), a)
    return im


# Layouts escritos à mão: (objeto, x, y_base) — y_base é onde o pé do objeto encosta.
MID_LAYOUTS = {
    'city': [('house', 3, 3, 0), ('house', 4, 2, 64), ('lantern', 0, 0, 132), ('house', 3, 4, 150),
             ('tree', 0, 0, 205), ('house', 5, 2, 235), ('lantern', 0, 0, 318), ('house', 3, 3, 338),
             ('house', 4, 4, 392), ('tree', 0, 0, 460), ('house', 3, 2, 490), ('lantern', 0, 0, 545),
             ('house', 4, 3, 565), ('house', 3, 2, 635), ('tree', 0, 0, 690), ('house', 2, 3, 724)],
    'roofs': [('house', 5, 1, 0), ('house', 3, 2, 90), ('house', 6, 1, 150), ('house', 4, 2, 260),
              ('house', 5, 1, 330), ('house', 3, 3, 420), ('house', 6, 1, 480), ('house', 4, 2, 590),
              ('house', 5, 1, 660)],
    'forest': [('tree', 0, 0, x) for x in range(0, 768, 34)] + [('lantern', 0, 0, x) for x in (90, 330, 600)],
    'gate': [('crystal', 0, 0, 30), ('tree', 0, 0, 70), ('crystal', 0, 0, 140), ('gate', 0, 0, 220),
             ('crystal', 0, 0, 330), ('tree', 0, 0, 400), ('crystal', 0, 0, 470), ('gate', 0, 0, 520),
             ('crystal', 0, 0, 640), ('tree', 0, 0, 700)],
}


def mid_layer(kind, style):
    W, H = 768, GROUND_Y + 4
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    far = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for obj, a, b, x in MID_LAYOUTS[kind]:
        if obj == 'house':
            im = house(a, b, 0.85)
            # camada de trás: silhueta mais alta e escura
            sil = silhouette(house(a, b + 1), style['sky'][1])
            far.alpha_composite(sil, ((x + 30) % W, H - sil.height - 4))
        elif obj == 'lantern':
            pole = render(A.PROP_POLE, A.CITY_PAL)
            lan = render(A.PROP_LANTERN, A.CITY_PAL)
            im = Image.new('RGBA', (12, 48), (0, 0, 0, 0))
            for yy in range(0, 34, 16):
                im.alpha_composite(pole, (4, 14 + yy))
            im.alpha_composite(lan, (0, 0))
        elif obj == 'tree':
            im = render(A.PROP_TREE, A.CITY_PAL)
            if kind == 'forest':
                sil = silhouette(im, style['sky'][1])
                far.alpha_composite(sil, ((x + 17) % W, H - sil.height - 14))
        elif obj == 'crystal':
            im = render(A.PROP_CRYSTAL, A.CITY_PAL)
        elif obj == 'gate':
            im = render(A.PROP_GATE, A.CITY_PAL)
        else:
            continue
        img.alpha_composite(im, (x, H - im.height))
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(far)
    out.alpha_composite(img)
    return out


def build_backgrounds():
    ATLAS['stages'] = {}
    for key, style in STAGE_STYLES.items():
        sky_layer(style, False).save(os.path.join(OUT, f'bg_{key}_sky.png'))
        mid_layer(style['mid'], style).save(os.path.join(OUT, f'bg_{key}_mid.png'))
        if style['ground'] == 'roof':
            g = Image.new('RGBA', (16, 48), (0, 0, 0, 0))
            roof = tile('TILE_ROOF')
            for yy in range(0, 48, 10):
                g.alpha_composite(roof, (0, yy - 1))
        else:
            gt = tile('TILE_GROUND', style['ground'] or None)
            g = Image.new('RGBA', (16, 48), (0, 0, 0, 0))
            for yy in range(0, 48, 16):
                g.alpha_composite(gt, (0, yy))
        g.save(os.path.join(OUT, f'bg_{key}_ground.png'))
        ATLAS['stages'][key] = {'groundY': GROUND_Y}
    # objetos de cena soltos para o primeiro plano
    render(A.PROP_FENCE, A.CITY_PAL).save(os.path.join(OUT, 'prop_fence.png'))
    lan = render(A.PROP_LANTERN, A.CITY_PAL)
    lan.save(os.path.join(OUT, 'prop_lantern.png'))
    render(A.PROP_CRYSTAL, A.CITY_PAL).save(os.path.join(OUT, 'prop_crystal.png'))
    # texturas soltas para o cenário 3D (three.js)
    for name in ('TILE_WALL', 'TILE_WINDOW', 'TILE_ROOF'):
        tile(name).save(os.path.join(OUT, name.lower() + '.png'))
    for name in ('PROP_TREE', 'PROP_MOON', 'PROP_GATE', 'PROP_POLE'):
        render(getattr(A, name), A.CITY_PAL).save(os.path.join(OUT, name.lower() + '.png'))


# ------------------------------------------------------------ previews
def previews(sheets):
    for name, im in sheets.items():
        s = 3 if im.width < 400 else 2
        bg = Image.new('RGBA', im.size, (40, 34, 58, 255))
        bg.alpha_composite(im)
        bg.resize((im.width * s, im.height * s), Image.NEAREST).save(os.path.join(DOCS, f'{name}.png'))
    for key in STAGE_STYLES:
        sky = Image.open(os.path.join(OUT, f'bg_{key}_sky.png')).convert('RGBA')
        mid = Image.open(os.path.join(OUT, f'bg_{key}_mid.png')).convert('RGBA')
        gnd = Image.open(os.path.join(OUT, f'bg_{key}_ground.png')).convert('RGBA')
        scene = sky.copy()
        scene.alpha_composite(mid.crop((0, 0, SW, mid.height)), (0, 0))
        for x in range(0, SW, 16):
            scene.alpha_composite(gnd, (x, GROUND_Y))
        scene.resize((SW * 2, SH * 2), Image.NEAREST).save(os.path.join(DOCS, f'stage_{key}.png'))
    for who in ('ren', 'mika', 'bram'):
        im = Image.open(os.path.join(OUT, f'portrait_{who}.png'))
        im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(os.path.join(DOCS, f'portrait_{who}.png'))


if __name__ == '__main__':
    build_all()
    print('ok:', ', '.join(sorted(ATLAS['sheets'])))
