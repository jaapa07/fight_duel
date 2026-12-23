// Animação das criaturas: cada sprite do atlas vira quadros de parado, andar, preparar, golpear e apanhar.
// Nada de girar a imagem inteira: fileiras e colunas de 1 px são deslocadas conforme o tipo de corpo
// (pernas alternam, asas batem, serpente ondula, chama tremula), então o pixel continua nítido.
window.RoninMonstros = (atlas, meta) => {
  const PI2 = Math.PI * 2, R = Math.round, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
  // sprites desenhados olhando para a esquerda; aqui saem todos olhando para a direita
  const LEFT = new Set(['m_wyvern', 'm_dragon_s', 'b_dragon', 'b_wyvern', 'b_serpent', 'b_gargoyle', 'm_turtle', 'm_golem_g', 'b_demon', 'm_bat_g', 'e_oni_red', 'e_oni_purple', 'e_kitsune', 'm_knight_w', 'e_ogre']);
  // tipo de corpo: [forma, altura das pernas (fração), passada, balanço]
  const BODY = {
    e_ghost: ['chama', 0, 7, 1], e_shadow: ['sombra', 0.24, 5, 1], m_wisp: ['chama', 0, 5, 1], m_fire: ['chama', 0, 6, 1], e_imp: ['pendulo', 0, 5, 1],
    e_selo: ['fixo', 0, 0, 0], m_slime_g: ['gosma', 0, 3, 1], m_slime_b: ['gosma', 0, 3, 1], m_slime_p: ['gosma', 0, 3, 1], m_eye: ['flutua', 0, 3, 1], m_eye_t: ['flutua', 0, 2, 1], b_lich: ['flutua', 0, 4, 1],
    m_wolf: ['quatro', 0.42, 6, 3], m_beast: ['quatro', 0.36, 5, 2], m_demon: ['quatro', 0.34, 4, 2], m_golem_d: ['quatro', 0.36, 5, 2], m_turtle: ['quatro', 0.24, 3, 1], b_gargoyle: ['quatro', 0.24, 4, 2],
    m_wyvern: ['asas', 0, 0, 11], m_dragon_s: ['asas', 0, 0, 12], b_dragon: ['asas', 0, 0, 17], b_wyvern: ['asas', 0, 0, 20], b_demon: ['asas', 0, 0, 14], m_bat_g: ['asas', 0.2, 3, 4],
    b_serpent: ['onda', 0, 0, 7], m_monk: ['pesado', 0.16, 2, 1], m_golem_w: ['pesado', 0.28, 4, 2], m_golem_y: ['pesado', 0.3, 6, 2], m_golem_g: ['pesado', 0.26, 5, 2], b_golem: ['pesado', 0.3, 7, 2], b_shogun: ['pesado', 0.3, 6, 2], e_ogre: ['pesado', 0.26, 6, 2],
    m_knight_w: ['pesado', 0.26, 4, 1], m_knight_b: ['pesado', 0.27, 4, 1],
  };
  const FR = { idle: 8, walk: 8, wind: 4, atk: 6, hurt: 3 }, PAD = 26;
  const cache = new Map(), base = new Map();
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
  function source(name) {
    if (base.has(name)) return base.get(name);
    const m = meta[name], [c, g] = mk(m[2], m[3]), l = LEFT.has(name);
    if (l) { g.translate(m[2], 0); g.scale(-1, 1); }
    g.drawImage(atlas[m[6]], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]);
    const s = { c, w: m[2], h: m[3], ax: l ? m[2] - m[4] : m[4], ay: m[5] }; base.set(name, s); return s;
  }
  function build(name, st, i) {
    const s = source(name), { w, h, ax } = s, [kind, legs, step, sway] = BODY[name] || ['bipede', 0.27, 4, 1];
    const a = i / FR[st] * PI2, big = max(1, h / 70), walk = st === 'walk', idle = st === 'idle';
    const W = w + PAD * 2, H = h + PAD * 2, [t1, g1] = mk(W, H), legY = R(h * (1 - legs));
    // força do golpe: recua na preparação, estica no impacto e volta
    const k = kind === 'fixo' ? 0 : st === 'wind' ? -[0.35, 0.75, 1, 0.9][i] : st === 'atk' ? [1, 1.25, 1, 0.7, 0.4, 0.15][i] : st === 'hurt' ? -[1.3, 0.9, 0.5][i] : 0;
    const lean = (kind === 'pesado' ? 9 : kind === 'asas' || kind === 'onda' ? 6 : 11) * big * k, crouch = st === 'wind' && kind !== 'fixo' ? R([1, 2, 3, 3][i] * big) : 0;
    const bob = walk ? R(abs(sin(a)) * -min(2, 1 + sway * 0.5)) : idle && legs ? R((sin(a) + 1) * 0.5) : 0;
    const rowDx = (r) => {
      const u = 1 - r / h; let d = lean * (kind === 'pendulo' ? -u : u * u * 0.5 + u * 0.5);
      if (kind === 'chama' || kind === 'sombra') d += sin(a * (walk ? 1 : 1) + r * 0.13) * step * u * u * (kind === 'sombra' ? 0.8 : 1);
      if (kind === 'pendulo') d += sin(a) * step * (r / h) - sin(a) * step * 0.3;
      if (kind === 'flutua') d += sin(a + r * 0.05) * step * 0.4;
      if (legs && walk && kind !== 'quatro') d += sin(a) * sway * u;
      if (kind === 'gosma') d += sin(a) * 2 * u;
      return R(d);
    };
    // golpe: a metade da frente estica (braço, focinho ou arma avançam)
    const ext = st === 'atk' && k > 0.3 && kind !== 'chama' && kind !== 'gosma' ? R((kind === 'asas' || kind === 'onda' ? 5 : 8) * big * (k - 0.2)) : 0, cx = R(w * 0.56);
    const top = legs ? legY : h;
    for (let r = 0; r < top; r++) {
      const y = PAD + r + bob + (legs ? crouch : R(crouch * (1 - r / h))), x = PAD + rowDx(r);
      if (ext) { g1.drawImage(s.c, 0, r, cx, 1, x, y, cx, 1); g1.drawImage(s.c, cx, r, w - cx, 1, x + cx, y, w - cx + ext, 1); }
      else g1.drawImage(s.c, 0, r, w, 1, x, y, w, 1);
    }
    if (legs) { // duas pernas (ou pares de patas) em fases opostas; o pé anda, o quadril não
      const mid = kind === 'quatro' ? R(w * 0.5) : max(4, min(w - 4, ax)), L = h - legY, split = [[0, mid, 0], [mid, w - mid, Math.PI]];
      for (const [x0, lw, ph] of (sin(a) > 0 ? split : split.slice().reverse())) {
        const fx = walk ? sin(a + ph) * step : kind === 'pesado' ? (st === 'atk' && x0 ? 3 * big * max(0, k) : 0) : st === 'atk' ? (x0 ? 5 : -2) * big * max(0, k) : st === 'wind' ? (x0 ? 1 : -3) * big : 0, up = walk ? max(0, cos(a + ph)) * step * 0.7 : 0;
        for (let r = -2; r < L; r++) {
          const t = max(0, r / L), y = PAD + legY + r + R(bob * (1 - t)) + R(crouch * (1 - t)) - R(up * t);
          g1.drawImage(s.c, x0, legY + r, lw, r < L - 1 ? 2 : 1, PAD + x0 + R(fx * t + rowDx(legY) * (1 - t)), y, lw, r < L - 1 ? 2 : 1);
        }
      }
    }
    let out = t1;
    const colDy = kind === 'asas' ? (x) => { const u = abs(x - ax) / (w * 0.5), q = x < ax || name === 'b_demon' ? 1 : 0.3; return R(q * sin(a - u * 0.9) * sway * (walk || idle ? 1 : 0.5) * Math.pow(u, 1.6) - (st === 'wind' ? sway * u * 0.8 : 0)); }
      : kind === 'onda' ? (x) => R(sin(a - x * 0.055) * sway)
      : kind === 'quatro' && walk ? (x) => R(sin(a + x / w * 2.6) * sway) : null;
    if (colDy) { const [t2, g2] = mk(W, H); for (let x = 0; x < W; x++) g2.drawImage(t1, x, 0, 1, H, x, colDy(x - PAD), 1, H); out = t2; }
    if (kind === 'gosma') { // a gosma achata e estica
      const q = walk ? 1 + 0.16 * sin(a) : idle ? 1 + 0.06 * sin(a) : st === 'wind' ? 0.78 : st === 'atk' ? 1.18 : 0.85, [t2, g2] = mk(W, H), nh = R(h * q), nw = R(w * (2 - q) * 0.5 + w * 0.5);
      g2.drawImage(t1, PAD - 6, PAD, w + 12, h, R(PAD - 6 + (w - nw) / 2), PAD + h - nh, nw + 12, nh); out = t2;
    }
    return { c: out, ox: PAD + ax, oy: PAD + s.ay, w: W, h: H };
  }
  // cor: tinta translúcida por cima; silhueta: cor cheia (contorno, brilho de dano)
  function frame(name, st, i, cor, silhueta) {
    const n = FR[st] || 8, key = name + '|' + st + '|' + (i = ((i % n) + n) % n) + '|' + (cor || '') + (silhueta ? '#' : '');
    let f = cache.get(key); if (f) { cache.delete(key); cache.set(key, f); return f; }
    if (cor) {
      const b = frame(name, st, i), [c, g] = mk(b.w, b.h); g.drawImage(b.c, 0, 0);
      g.globalCompositeOperation = silhueta ? 'source-in' : 'source-atop'; g.fillStyle = cor; g.fillRect(0, 0, b.w, b.h);
      f = { c, ox: b.ox, oy: b.oy, w: b.w, h: b.h };
    } else f = build(name, st, i);
    if (cache.size > 520) cache.delete(cache.keys().next().value);
    cache.set(key, f); return f;
  }
  return { frame, LEFT, FR, BODY, size: () => cache.size };
};
