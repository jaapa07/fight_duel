/* Sprites de golpe em pixel art, desenhados por código (arte própria, sem arquivos externos).
   make(elemento, forma, quadro, rx, ry, estilo) → canvas com .ox/.oy (origem no centro do golpe).
   Formas: arco, retorno, estocada, subida, giro, queda, impacto. 8 quadros cada, guardados em memória. */
window.RoninGolpes = (() => {
'use strict';
const N = 8, SHAPES = ['arco', 'retorno', 'estocada', 'subida', 'giro', 'queda', 'impacto'];
// paleta: contorno, corpo, claro, núcleo · textura do elemento
const EL = {
  fogo: ['#7a1420', '#f0501e', '#ffb03a', '#fff3b8', 'chama'], dragao: ['#7a2c08', '#f08a1a', '#ffd04a', '#fff8cc', 'chama'], oni: ['#4a0818', '#d0202c', '#ff7048', '#ffe0b0', 'chama'],
  sangue: ['#3c0420', '#b80f3a', '#ff4a68', '#ffd0d4', 'fumo'], gelo: ['#1c3a8a', '#3c9cf0', '#a4e8ff', '#ffffff', 'caco'], terra: ['#3e2416', '#9a6236', '#dcae6c', '#fff0c8', 'caco'],
  raio: ['#6a4a08', '#f0c020', '#fff070', '#ffffff', 'raio'], vento: ['#14584c', '#3cc890', '#aef8cc', '#ffffff', 'faixa'], espirito: ['#2a3a86', '#6aa0f4', '#c0e4ff', '#ffffff', 'faixa'],
  sombra: ['#260a48', '#7a34d8', '#c890ff', '#f6e8ff', 'fumo'], fatuo: ['#14246e', '#3a6cf0', '#8cc4ff', '#f0faff', 'chama'], luz: ['#8a6416', '#f4cc58', '#fff2a8', '#ffffff', 'brilho'],
  petala: ['#7a1c54', '#f064a8', '#ffb4d8', '#fff2fa', 'brilho'], alquimia: ['#2a4a0a', '#80cc28', '#ccf870', '#fbffe0', 'brilho'],
  inimigo: ['#4a0a14', '#d03038', '#ff9078', '#ffe8e0', 'faixa'], critico: ['#7a3a04', '#ffa818', '#ffe25a', '#ffffff', 'raio'],
};
const cache = new Map();
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
// v: 0 = vazio … 1 = núcleo. Cada forma devolve a intensidade do pixel.
function blade(ang, r, p, a0, span, dir, tex, thick) {
  let g = (ang - a0) * dir; g = ((g % 6.2832) + 6.2832) % 6.2832; const q = g / span;
  const head = cl(p * 2.6 + 0.12), tail = cl(p * 1.7 - 0.62);
  if (q < tail || q > head) return 0;
  const t = (q - tail) / (head - tail + 1e-6);
  let out = 1, th = thick * Math.pow(t, 0.75) * Math.min(1, (1 - t) * 7 + 0.25);
  if (tex === 'chama') out += (0.05 + 0.16 * p) * Math.max(0, Math.sin(g * 11 - p * 9)) * (0.4 + t);
  if (tex === 'caco') out += (Math.floor(g * 6) % 2 ? 0.09 : 0) * (0.5 + t);
  if (tex === 'raio') out += 0.09 * (((g * 5) % 1) < 0.5 ? 1 : -1) * ((g * 5) % 0.5);
  if (tex === 'fumo') { out += 0.07 * Math.sin(g * 7 + p * 6) + 0.05 * Math.sin(g * 17); th *= 1.15; }
  if (tex === 'brilho') out += 0.06 * Math.abs(Math.sin(g * 8));
  if (r > out || r < out - th) return 0;
  const d = (out - r) / th; // 0 na borda de fora, 1 na de dentro
  let v = 1 - Math.abs(d - 0.34) * (d < 0.34 ? 2.2 : 1.35); v *= 0.55 + 0.55 * t;
  if (tex === 'faixa' && Math.abs(((d * 3.2) % 1) - 0.5) < 0.17) v = 0;
  return cl(v, 0.02, 1);
}
// riscos de velocidade que sobem com o lançador, afinando nas pontas
function streak(X, Y, p) {
  for (const [c, off, w] of [[0.3, 0, 0.075], [0.02, 0.22, 0.05], [0.56, 0.3, 0.045]]) {
    const top = 0.7 + off - p * 2.1, q = (Y - top) / 0.95; if (q > 0 && q < 1) { const h = w * Math.sin(Math.PI * Math.pow(q, 0.6)); if (Math.abs(X - c) < h) return 0.45 + 0.5 * (1 - Math.abs(X - c) / h) * (1 - q); }
  }
  return 0;
}
// lascas do chão abrindo em leque na cravada
function shards(X, Y, p) {
  const k = (p - 0.35) / 0.65, dy = 1.02 - Y; if (dy < 0) return 0;
  for (let i = 0; i < 7; i++) { const c = (i - 3) / 3, lean = c * 0.7, H = (0.62 - Math.abs(c) * 0.3) * Math.sin(Math.PI * cl(k * 0.9 + 0.1)), x0 = c * (0.45 + k * 0.5) + lean * dy; if (dy < H) { const h = 0.1 * (1 - dy / H); if (Math.abs(X - x0) < h) return 0.35 + 0.6 * (1 - Math.abs(X - x0) / h); } }
  return 0;
}
function field(shape, x, y, p, rx, ry, tex, st) {
  const X = x / rx, Y = y / ry, r = Math.hypot(X, Y), a = Math.atan2(Y, X);
  const tilt = (st % 5 - 2) * 0.1;
  if (shape === 'arco') return blade(a, r, p, -2.0 + tilt, 3.5, 1, tex, 0.56);
  if (shape === 'retorno') return blade(a, r, p, 1.75 + tilt, 3.4, -1, tex, 0.5);
  if (shape === 'subida') return Math.max(blade(a, r, p, 1.9, 4.1, -1, tex, 0.6), streak(X, Y, p));
  if (shape === 'queda') return Math.max(blade(a, r, p, -2.7 + tilt, 4.3, 1, tex, 0.66), p > 0.35 ? shards(X, Y, p) : 0);
  if (shape === 'giro') { const k = Math.max(blade(a, r, p, 0.4, 6.0, 1, tex, 0.42), blade(a, r * 1.32, Math.max(0, p - 0.1), 3.4, 5.4, 1, tex, 0.34) * 0.8); return Math.sin(a) < -0.15 ? k * 0.7 : k; }
  if (shape === 'estocada') {
    const L = cl(p * 3 + 0.35), u = (X + 1) / 2 / L; if (u < Math.max(0, p * 1.5 - 0.6) || u > 1) return 0;
    let h = (u < 0.72 ? Math.pow(u / 0.72, 1.3) : (1 - u) / 0.28) * (1 - p * 0.55);
    if (tex === 'chama') h *= 1 + 0.35 * Math.sin(u * 16 - p * 12); if (tex === 'raio') h *= (Math.floor(u * 9) % 2 ? 1.25 : 0.7); if (tex === 'caco') h *= 1 + 0.25 * (Math.floor(u * 7) % 2);
    const d = Math.abs(Y) / (h * 0.8 + 1e-6); if (d <= 1) return cl(1.08 - d);
    // anéis de ar que ficam para trás
    for (const c of [0.42, 0.68]) { const e = Math.hypot((u - c * L) * 9, Y * 1.1); if (u < L * 0.95 && Math.abs(e - 0.5 - p * 0.5) < 0.09) return 0.3; } return 0;
  }
  // impacto: estrela de pontas que abre, e se solta em lascas
  // cada ponta tem comprimento próprio; no fim só restam as pontas voando para fora
  const n = 6 + st % 3, sec = ((a + st * 0.7) / 6.2832 + 1) * n, id = Math.floor(sec) % n, off = Math.abs(sec % 1 - 0.5) * 2;
  const R0 = (0.5 + 0.5 * hash(id, st + 1)) * cl(p * 3.2 + 0.45), from = R0 * cl(p * 1.6 - 0.35);
  if (r < from || r > R0) return r < 0.2 * (1 - p * 1.6) ? 1 : 0;
  const w = (1 - (r - from) / (R0 - from + 1e-6)) * 0.62 * (1 - p * 0.4) + 0.05; // fração do setor ocupada
  return off < w ? cl(1.12 - off / w * 0.6 - r * 0.45) : r < 0.22 * (1 - p * 1.5) ? 1 : 0;
}
function make(el, shape, frame, rx, ry, st = 0) {
  rx = Math.max(10, Math.round(rx / 4) * 4); ry = Math.max(8, Math.round(ry / 4) * 4); frame = Math.max(0, Math.min(N - 1, frame | 0));
  const key = [el, shape, frame, rx, ry, st].join(); let c = cache.get(key);
  if (c) { cache.delete(key); cache.set(key, c); return c; } // mantém os mais usados
  const pal = EL[el] || EL.fogo, tex = pal[4], p = (frame + 0.5) / N, w = Math.ceil(rx * 1.35) * 2, h = Math.ceil(ry * 1.35) * 2;
  c = document.createElement('canvas'); c.width = w; c.height = h; c.ox = w / 2; c.oy = h / 2;
  const g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  const rgb = pal.slice(0, 4).map((q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16)));
  const V = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = field(shape, x - c.ox + 0.5, y - c.oy + 0.5, p, rx, ry, tex, st);
    // some em blocos de 2 px, como um sprite animado à mão
    if (v > 0 && p > 0.55 && hash(x >> 1, y >> 1) < (p - 0.55) * 2.1 * (1.15 - v * 0.5)) v = 0;
    V[y * w + x] = v;
  }
  const put = (i, k) => { D[i * 4] = rgb[k][0]; D[i * 4 + 1] = rgb[k][1]; D[i * 4 + 2] = rgb[k][2]; D[i * 4 + 3] = 255; };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = V[i], dither = (x + y) % 2 ? 0.05 : -0.05;
    if (v > 0) put(i, v + dither > 0.8 ? 3 : v + dither > 0.52 ? 2 : v + dither > 0.17 ? 1 : 0);
    else if (V[i - 1] > 0.3 || V[i + 1] > 0.3 || V[i - w] > 0.3 || V[i + w] > 0.3) put(i, 0); // contorno
  }
  // fagulhas do elemento, soltas da ponta
  for (let i = 0; i < 9; i++) {
    const a = hash(i, st + 7) * 6.283, d = 0.55 + 0.6 * p * (0.5 + hash(i, 2)), x = Math.round(c.ox + Math.cos(a) * rx * d), y = Math.round(c.oy + Math.sin(a) * ry * d - (tex === 'chama' ? p * 10 : 0));
    if (p < 0.2 || hash(i, frame) < p * 0.6) continue; const k = i % 3 + 1, s = tex === 'caco' || tex === 'brilho' ? 2 : 1;
    for (let v = -s; v <= s; v++) for (let u = -s; u <= s; u++) if (Math.abs(u) + Math.abs(v) <= s && x + u > 0 && x + u < w && y + v > 0 && y + v < h) put((y + v) * w + x + u, u || v ? k : 3);
  }
  g.putImageData(im, 0, 0); cache.set(key, c);
  if (cache.size > 420) cache.delete(cache.keys().next().value);
  return c;
}
function draw(ctx, el, shape, u, x, y, rx, ry, o = {}) {
  const c = make(el, shape, Math.floor(Math.max(0, Math.min(0.999, u)) * N), rx, ry, o.st || 0);
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (o.rot) ctx.rotate(o.rot); if (o.flip) ctx.scale(-1, 1);
  ctx.globalAlpha = o.alpha ?? 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(c, -c.ox, -c.oy);
  ctx.globalAlpha = (o.alpha ?? 1) * (o.glow ?? 0.22); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(c, -c.ox, -c.oy); ctx.restore();
}
return { make, draw, SHAPES, EL, N, size: () => cache.size };
})();
