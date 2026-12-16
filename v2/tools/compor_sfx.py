#!/usr/bin/env python3
"""Gera todos os efeitos sonoros do jogo do zero (síntese própria, sem samples de terceiros).

Uso: python3 tools/compor_sfx.py            -> grava assets/sfx/*.wav (mono, 16 bits, 32 kHz)
     python3 tools/compor_sfx.py --lista    -> só lista os nomes

Cada som é uma receita curta: ruído filtrado, osciladores com envelope de tom,
parciais inarmônicos (metais e sinos) e corda dedilhada (Karplus-Strong).
A semente é fixa, então o resultado é sempre o mesmo.
"""
import sys, wave
from pathlib import Path
import numpy as np

SR = 32000
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'sfx'
rng = np.random.default_rng(7)


# ------------------------------------------------------------------ blocos básicos
def t_(d): return np.arange(int(SR * d)) / SR
def noise(d): return rng.uniform(-1, 1, int(SR * d))
def env(d, a=0.005, r=None, curve=4.0):
    """ataque linear curto e queda exponencial até o fim"""
    n = int(SR * d); t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    rel = r if r is not None else d - a
    e *= np.exp(-curve * np.maximum(0, t - a) / max(rel, 1e-4))
    fade = min(n, int(SR * 0.004)); e[-fade:] *= np.linspace(1, 0, fade)
    return e
def bell(d, peak=0.4):
    """envelope em forma de sino (sobe e desce), bom para rajadas de vento"""
    t = np.linspace(0, 1, int(SR * d))
    return np.where(t < peak, np.sin(np.pi / 2 * t / peak) ** 2, np.cos(np.pi / 2 * (t - peak) / (1 - peak)) ** 2)
def sweep(d, f0, f1, kind='exp'):
    n = int(SR * d)
    return np.geomspace(f0, f1, n) if kind == 'exp' else np.linspace(f0, f1, n)
def osc(freq, shape='sin'):
    """oscilador de frequência variável (freq pode ser vetor)"""
    ph = 2 * np.pi * np.cumsum(freq) / SR
    if shape == 'sin': return np.sin(ph)
    if shape == 'tri': return 2 / np.pi * np.arcsin(np.sin(ph))
    if shape == 'saw': return 2 * ((ph / (2 * np.pi)) % 1) - 1
    if shape == 'sq': return np.sign(np.sin(ph))
def biquad(x, f, q=0.7, kind='bp'):
    """filtro biquad (RBJ) com frequência fixa ou variando por amostra"""
    x = np.asarray(x, float); y = np.zeros_like(x)
    fv = np.broadcast_to(np.asarray(f, float), x.shape)
    x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        w = 2 * np.pi * min(fv[i], SR * 0.45) / SR; c = np.cos(w); al = np.sin(w) / (2 * q)
        if kind == 'bp': b0, b1, b2 = al, 0, -al
        elif kind == 'lp': b0 = b2 = (1 - c) / 2; b1 = 1 - c
        else: b0 = b2 = (1 + c) / 2; b1 = -(1 + c)
        a0, a1, a2 = 1 + al, -2 * c, 1 - al
        yi = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, x[i], y1, yi; y[i] = yi
    return y
def lp1(x, f):
    """passa-baixa de um polo (rápido)"""
    a = np.exp(-2 * np.pi * f / SR); y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y
def partials(d, base, ratios, decays, amps=None):
    """parciais inarmônicos: metal, sino, cristal"""
    t = t_(d); out = np.zeros_like(t)
    for k, (r, dc) in enumerate(zip(ratios, decays)):
        a = amps[k] if amps else 1 / (k + 1)
        out += a * np.sin(2 * np.pi * base * r * t + rng.uniform(0, 6)) * np.exp(-t / dc)
    return out
def pluck(freq, d, bright=0.5, damp=0.996):
    """corda dedilhada Karplus-Strong"""
    n = int(SR * d); p = max(2, int(SR / freq))
    buf = rng.uniform(-1, 1, p); buf = lp1(buf, 1500 + 9000 * bright)
    out = np.zeros(n)
    for i in range(n):
        j = i % p; out[i] = buf[j]
        buf[j] = damp * 0.5 * (buf[j] + buf[(j + 1) % p])
    return out
def pad(x, d):
    n = int(SR * d); y = np.zeros(max(n, len(x))); y[:len(x)] = x; return y
def mix(*parts):
    n = max(len(p) for p in parts); y = np.zeros(n)
    for p in parts: y[:len(p)] += p
    return y
def at(x, delay):
    return np.concatenate([np.zeros(int(SR * delay)), x])
def drive(x, k=2.0): return np.tanh(k * x) / np.tanh(k)
def norm(x, peak=0.89):
    x = x - lp1(x - np.mean(x), 45) - np.mean(x)  # tira o subgrave que celular não reproduz
    m = np.max(np.abs(x)) or 1
    y = x / m * peak; fade = int(SR * 0.003); y[:fade] *= np.linspace(0, 1, fade); y[-fade:] *= np.linspace(1, 0, fade)
    return y


# ------------------------------------------------------------------ receitas
def swing(d=0.19, lo=700, hi=2700, ring=0.0):
    n = int(SR * d); u = np.linspace(0, 1, n)
    f = np.where(u < .45, lo * (hi / lo) ** (u / .45), hi * (lo * 1.2 / hi) ** ((u - .45) / .55))
    w = biquad(noise(d), f, 1.6) * bell(d, 0.42) + 0.35 * biquad(noise(d), f * 2.1, 3) * bell(d, 0.5)
    return mix(w, ring * at(partials(0.25, 3150, [1, 1.47, 2.1], [0.05, 0.04, 0.03]), d * 0.3)) if ring else w
def thump(d, f0, f1, curve=6):
    return osc(sweep(d, f0, f1)) * env(d, 0.002, curve=curve)
def light(pitch=1.0):
    d = 0.16
    crack = lp1(noise(0.03), 4200) * env(0.03, 0.001, curve=7)
    body = thump(d, 330 * pitch, 140 * pitch)
    skin = biquad(noise(0.07), 950 * pitch, 1.4) * env(0.07, 0.001, curve=5)
    return mix(1.0 * crack, 0.7 * body, 1.1 * skin)
def heavy(pitch=1.0):
    d = 0.34
    crack = lp1(noise(0.06), 2600) * env(0.06, 0.001, curve=6)
    body = drive(thump(d, 210 * pitch, 70 * pitch, 5), 2.5)
    crunch = biquad(noise(0.14), 620 * pitch, 1.1) * env(0.14, 0.001, curve=4)
    snap = biquad(noise(0.02), 3800, 1.5) * env(0.02, 0.001)
    return mix(1.1 * crack, 0.9 * body, 1.3 * crunch, 0.6 * snap)
def boom(d=0.9, pitch=1.0):
    n = noise(d); cut = np.geomspace(3800, 160, len(n))
    rumble = biquad(n, cut, 0.8, 'lp') * env(d, 0.004, curve=4.5)
    sub = osc(sweep(d, 70 * pitch, 28 * pitch)) * env(d, 0.003, curve=4)
    crackle = (rng.random(int(SR * d)) > 0.985) * rng.uniform(-1, 1, int(SR * d)) * env(d, 0.01, curve=6)
    mid = biquad(noise(d), np.geomspace(900, 250, int(SR * d)), 0.9) * env(d, 0.003, curve=5)
    return drive(mix(1.2 * rumble, 0.7 * sub, 1.4 * mid, 0.35 * crackle), 1.8)
def chime(base, d=0.7, notes=(1, 1.5, 2), gap=0.05):
    out = [at(partials(d, base * r, [1, 2.0, 3.01, 4.2], [d * .5, d * .25, d * .15, d * .1], [1, .4, .2, .1]) * env(d, 0.003, curve=3), k * gap)
           for k, r in enumerate(notes)]
    return mix(*out)
def whoosh(d, f0, f1, q=1.2, peak=0.35):
    return biquad(noise(d), sweep(d, f0, f1), q) * bell(d, peak)

def shot_fogo(v):
    d = 0.42
    roar = biquad(noise(d), sweep(d, 500 + 120 * v, 1600), 0.9) * bell(d, 0.2)
    crack = (rng.random(int(SR * d)) > 0.975) * rng.uniform(-1, 1, int(SR * d)) * bell(d, 0.3)
    low = thump(0.25, 160, 70, 5)
    return mix(roar, 0.5 * lp1(crack, 6000), 0.5 * low)
def shot_gelo(v):
    d = 0.5
    sh = mix(*[at(partials(0.35, 1800 * r, [1, 2.76], [0.12, 0.06]) * env(0.35, 0.002, curve=5), 0.025 * k)
               for k, r in enumerate([1, 1.26 + 0.05 * v, 1.5, 1.89])])
    air = whoosh(0.3, 2500, 6000, 1.5, 0.25)
    return mix(0.8 * sh, 0.6 * air)
def shot_raio(v):
    d = 0.32
    buzz = osc(sweep(d, 900 + 200 * v, 220), 'saw') * (rng.random(int(SR * d)) > 0.4) * env(d, 0.002, curve=5)
    zap = biquad(noise(d), sweep(d, 6000, 900), 2.5) * env(d, 0.001, curve=4)
    return drive(mix(0.6 * buzz, 0.9 * zap), 2)
def shot_vento(v):
    d = 0.36
    return mix(whoosh(d, 900 + 300 * v, 4200, 2.2, 0.3), 0.6 * whoosh(d, 400, 1800, 1, 0.45))
def shot_sombra(v):
    d = 0.5; t = t_(d)
    wob = osc(180 + 60 * np.sin(2 * np.pi * (9 + v) * t) + sweep(d, 60, -40, 'lin')) * env(d, 0.02, curve=3)
    hiss = biquad(noise(d), sweep(d, 700, 300), 1.2) * bell(d, 0.3)
    return mix(0.8 * wob, 0.6 * hiss)
def shot_luz(v):
    d = 0.55
    beam = osc(sweep(d, 1400 + 150 * v, 2200), 'tri') * env(d, 0.01, curve=3)
    glow = chime(1046 * (1 + 0.12 * v), 0.5, (1, 1.5), 0.04)
    return mix(0.45 * beam, 0.8 * glow, 0.3 * whoosh(0.3, 3000, 7000, 1.5, 0.2))
def shot_terra(v):
    d = 0.4
    grind = lp1(noise(d), 900) * bell(d, 0.25)
    return mix(1.0 * grind, 0.9 * thump(0.3, 110 - 10 * v, 50, 4), 0.4 * whoosh(0.3, 300, 1200, 1, 0.3))
def shot_orb(v):
    d = 0.3
    return mix(0.7 * osc(sweep(d, 520 + 80 * v, 1250), 'tri') * env(d, 0.004, curve=4), 0.5 * whoosh(d, 1200, 3200, 1.5, 0.25))
def toss(v):
    return mix(whoosh(0.22, 500, 1400, 1.4, 0.4), 0.3 * pluck(196, 0.15, 0.2))


SOUNDS = {}
def snd(name):
    def deco(fn): SOUNDS[name] = fn; return fn
    return deco

# --- espada
for i, (lo, hi, ring) in enumerate([(700, 2700, 0.18), (620, 2400, 0.0), (800, 3100, 0.12)]):
    SOUNDS['sword_swing_0%d' % (i + 1)] = (lambda lo=lo, hi=hi, ring=ring, i=i: swing(0.17 + 0.02 * i, lo, hi, ring))
SOUNDS['sword_swing_heavy'] = lambda: mix(swing(0.32, 320, 1500, 0.15), 0.5 * whoosh(0.32, 90, 300, 0.8, 0.45))
# --- acertos
for i, p in enumerate([1.0, 1.12, 0.9, 1.05]): SOUNDS['hit_light_0%d' % (i + 1)] = (lambda p=p: light(p))
for i, p in enumerate([1.0, 0.88, 1.1]): SOUNDS['hit_heavy_0%d' % (i + 1)] = (lambda p=p: heavy(p))
SOUNDS['hit_critical'] = lambda: mix(heavy(1.05), 0.5 * at(partials(0.5, 1760, [1, 1.63, 2.5, 3.3], [0.2, 0.14, 0.1, 0.07]), 0.01),
                                     0.4 * whoosh(0.12, 2000, 6000, 2, 0.8))
SOUNDS['hit_armor'] = lambda: mix(partials(0.55, 523, [1, 2.27, 3.71, 5.1, 6.75], [0.3, 0.2, 0.14, 0.1, 0.07]) * env(0.55, 0.001, curve=2.5),
                                  0.6 * lp1(noise(0.03), 5000) * env(0.03, 0.001))
SOUNDS['parry'] = lambda: mix(partials(0.7, 1318, [1, 2.0, 2.92, 4.1], [0.35, 0.2, 0.12, 0.08]) * env(0.7, 0.001, curve=2),
                              0.8 * light(1.3), 0.3 * whoosh(0.1, 3000, 8000, 2, 0.7))
SOUNDS['enemy_defeat'] = lambda: mix(whoosh(0.45, 1800, 300, 1.0, 0.15), 0.8 * thump(0.3, 140, 50, 5),
                                     0.35 * at(chime(1568, 0.5, (1, 1.33, 1.78), 0.06), 0.12))
SOUNDS['dash'] = lambda: whoosh(0.17, 700, 4200, 1.8, 0.3)
SOUNDS['magic_charge'] = lambda: mix(*[osc(sweep(0.75, 220 * r, 880 * r)) * np.linspace(0, 1, int(SR * .75)) ** 1.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * t_(0.75)))
                                       for r in (1, 1.5, 2.01)], 0.5 * whoosh(0.75, 800, 5000, 2, 0.95))
SOUNDS['magic_impact'] = lambda: mix(boom(0.6, 1.4), 0.5 * chime(880, 0.6, (1, 1.5, 2.25), 0.03))
# --- disparos por elemento (2 variações cada)
for nm, fn in [('fogo', shot_fogo), ('gelo', shot_gelo), ('raio', shot_raio), ('vento', shot_vento), ('sombra', shot_sombra),
               ('luz', shot_luz), ('terra', shot_terra), ('orb', shot_orb)]:
    for v in range(2): SOUNDS['shot_%s_0%d' % (nm, v + 1)] = (lambda fn=fn, v=v: fn(v))
SOUNDS['toss'] = lambda: toss(0)
# --- impacto grande, explosão
SOUNDS['boom_01'] = lambda: boom(0.8, 1.0)
SOUNDS['boom_02'] = lambda: boom(0.65, 1.25)
# --- herói
SOUNDS['jump'] = lambda: mix(whoosh(0.16, 500, 2600, 1.6, 0.35), 0.25 * thump(0.08, 160, 110, 6))
SOUNDS['hurt_01'] = lambda: mix(heavy(0.8), 0.45 * lp1(osc(sweep(0.25, 330, 140), 'sq'), 1400) * env(0.25, 0.003, curve=4))
SOUNDS['hurt_02'] = lambda: mix(heavy(0.9), 0.45 * lp1(osc(sweep(0.22, 370, 160), 'sq'), 1400) * env(0.22, 0.003, curve=4))
SOUNDS['ult'] = lambda: mix(
    np.concatenate([np.linspace(0, 1, int(SR * 0.9)) ** 2 * (biquad(noise(0.9), sweep(0.9, 300, 3000), 1.4)
                    + 0.5 * mix(*[osc(sweep(0.9, 110 * r, 220 * r), 'saw') for r in (1, 1.5, 2)]) / 3), np.zeros(1)]),
    at(boom(1.0, 0.9), 0.85), 0.5 * at(chime(784, 0.9, (1, 1.5, 2, 3), 0.05), 0.9))
# --- interface e recompensas
SOUNDS['coin_01'] = lambda: chime(1318, 0.45, (1, 1.335), 0.07)
SOUNDS['coin_02'] = lambda: chime(1396, 0.45, (1, 1.5), 0.06)
SOUNDS['spark'] = lambda: 0.8 * chime(1760, 0.45, (1, 1.26, 1.5), 0.03)
SOUNDS['ui_move'] = lambda: mix(biquad(noise(0.05), 1700, 6) * env(0.05, 0.001, curve=7), 0.6 * partials(0.06, 1240, [1, 2.7], [0.02, 0.01]))
SOUNDS['ui_ok'] = lambda: mix(pluck(587, 0.35, 0.6), 0.9 * at(pluck(880, 0.45, 0.6), 0.07))
SOUNDS['ui_deny'] = lambda: mix(thump(0.12, 150, 90, 5), at(thump(0.14, 130, 70, 5), 0.1), 0.4 * lp1(noise(0.05), 800) * env(0.05, 0.001))


def write(name, x):
    y = (norm(x) * 32767).astype('<i2')
    with wave.open(str(OUT / (name + '.wav')), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())


if __name__ == '__main__':
    if '--lista' in sys.argv: print('\n'.join(SOUNDS)); sys.exit()
    OUT.mkdir(parents=True, exist_ok=True)
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    for name, fn in SOUNDS.items():
        if only and name not in only: continue
        write(name, fn())
    (OUT / 'LEIA-ME.txt').write_text(
        'Efeitos sonoros autorais do Ronin do Véu, gerados por tools/compor_sfx.py\n'
        '(síntese própria: ruído filtrado, osciladores, parciais inarmônicos e corda Karplus-Strong).\n'
        'Nenhum sample de terceiros. Para regerar: python3 tools/compor_sfx.py\n'
        'WAV mono, 16 bits, 32 kHz. ' + str(len(SOUNDS)) + ' arquivos.\n', encoding='utf-8')
    print(len(SOUNDS), 'efeitos gravados em', OUT)
