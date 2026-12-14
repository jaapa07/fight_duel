/* Ronin do Véu 2D — v2 em canvas 2D com o pack pixel-art.
   Lógica a 60 Hz fixos, resolução lógica 640x360. */
(() => {
'use strict';
const W = 640, H = 360, GROUND = 318;
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
// atlas 0 = pack conceito (heróis/cenário), atlas 1 = pack Universo (monstros/chefes)
const META = {};
for (const [k, v] of Object.entries(window.ATLAS_META)) META[k] = v.concat(0);
for (const [k, v] of Object.entries(window.ATLAS2_META || {})) META[k] = v.concat(1);
for (const [k, v] of Object.entries(window.ATLAS3_META || {})) META[k] = v.concat(2); // pacote de expansão
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = (a) => a[(Math.random() * a.length) | 0];

// ------------------------------------------------------------ assets
const SRCS = { atlas: 'assets/atlas.png', atlas2: 'assets/atlas2.png', bg: 'assets/bg_town.png',
  band1: 'assets/bg_band1.png', band2: 'assets/bg_band2.png', band3: 'assets/bg_band3.png',
  atlas3: 'assets/atlas3.png', pano_lake: 'assets/pano_lake.png', pano_moon: 'assets/pano_moon.png',
  pano_a: 'assets/pano_a.png', pano_b: 'assets/pano_b.png', pano_c: 'assets/pano_c.png', pano_d: 'assets/pano_d.png' };
const IMG = {}, NIMG = Object.keys(SRCS).length;
let loaded = 0, ATL = [], whites = [], tintCache = {};
for (const [k, src] of Object.entries(SRCS)) {
  IMG[k] = new Image();
  IMG[k].onload = () => { if (++loaded === NIMG) onLoaded(); };
  IMG[k].src = src;
}
const isReady = () => loaded >= NIMG;
function onLoaded() {
  ATL = [IMG.atlas, IMG.atlas2, IMG.atlas3];
  whites = ATL.map((a) => {
    const c = document.createElement('canvas');
    c.width = a.width; c.height = a.height;
    const w = c.getContext('2d');
    w.drawImage(a, 0, 0);
    w.globalCompositeOperation = 'source-in';
    w.fillStyle = '#fff'; w.fillRect(0, 0, c.width, c.height);
    return c;
  });
  // cor média da borda de cima de cada faixa de parallax, para emendar com o céu
  for (const k of ['band1', 'band2', 'band3', 'pano_lake', 'pano_moon', 'pano_a', 'pano_b', 'pano_c', 'pano_d']) {
    const c = document.createElement('canvas'), im = IMG[k];
    c.width = im.width; c.height = 3;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    let r = 0, gg = 0, b = 0;
    try {
      const d = g.getImageData(0, 0, im.width, 3).data;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4; BAND_TOP[k] = [r / n | 0, gg / n | 0, b / n | 0];
    } catch (e) { BAND_TOP[k] = [40, 30, 90]; }
  }
}
const BAND_TOP = {};
// versão tingida de um sprite (para variantes de inimigos/elite)
function tinted(name, color) {
  const k = name + color;
  if (tintCache[k]) return tintCache[k];
  const m = META[name], c = document.createElement('canvas');
  c.width = m[2]; c.height = m[3];
  const g = c.getContext('2d');
  g.drawImage(ATL[m[6]], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color; g.fillRect(0, 0, m[2], m[3]);
  return (tintCache[k] = c);
}

let camX = 0, shakeT = 0, shakeA = 0;
function spr(name, x, y, o = {}) {
  const m = META[name]; if (!m) return;
  const sc = o.sc || 1, sy = o.sy || sc;
  ctx.save();
  ctx.translate(Math.round(x - (o.screen ? 0 : camX)), Math.round(y));
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  if (o.alpha != null) ctx.globalAlpha = clamp(o.alpha, 0, 1);
  if (o.add) ctx.globalCompositeOperation = 'lighter';
  const dx = -m[4] * sc, dy = -m[5] * sy, dw = m[2] * sc, dh = m[3] * sy;
  if (o.tint) ctx.drawImage(tinted(name, o.tint), 0, 0, m[2], m[3], dx, dy, dw, dh);
  else ctx.drawImage(ATL[m[6]], m[0], m[1], m[2], m[3], dx, dy, dw, dh);
  if (o.flash && whites[m[6]]) {
    ctx.globalAlpha = clamp(o.flash, 0, 1) * (o.alpha != null ? o.alpha : 1);
    ctx.drawImage(whites[m[6]], m[0], m[1], m[2], m[3], dx, dy, dw, dh);
  }
  ctx.restore();
}

// ------------------------------------------------------------ áudio
let AC = null, master = null;
// efeitos gravados (Combat SFX Pack): grupos com variantes, tom aleatório 0,94–1,06 e limitador no fim do mix
const SFXF = {
  swing: ['sword_swing_01', 'sword_swing_02', 'sword_swing_03'], swingH: ['sword_swing_heavy'],
  light: ['hit_light_01', 'hit_light_02', 'hit_light_03', 'hit_light_04'], heavy: ['hit_heavy_01', 'hit_heavy_02', 'hit_heavy_03'],
  crit: ['hit_critical'], armor: ['hit_armor'], defeat: ['enemy_defeat'], dash: ['dash'], charge: ['magic_charge'], impact: ['magic_impact'],
};
const SVOL = { swing: 0.42, swingH: 0.5, light: 0.72, heavy: 0.88, crit: 0.9, armor: 0.75, defeat: 0.6, dash: 0.5, charge: 0.55, impact: 0.7 };
const BUF = {}, lastPlay = {}, playCount = {};
let sfxLoading = false;
function audioOut() {
  if (!master) {
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.15;
    master = AC.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(AC.destination);
  }
  return master;
}
function loadSamples() {
  if (sfxLoading || !AC) return; sfxLoading = true;
  for (const list of Object.values(SFXF)) for (const n of list) {
    fetch('assets/sfx/' + n + '.wav').then((r) => r.arrayBuffer())
      .then((b) => new Promise((res, rej) => AC.decodeAudioData(b, res, rej))).then((buf) => { BUF[n] = buf; }).catch(() => {});
  }
}
// toca um efeito gravado; devolve false se ainda não carregou (aí o chamador usa o sintetizado)
function play(group, vol = 1, rate) {
  try {
    if (!AC || save.mute) return !!AC;
    const list = SFXF[group], n = list[(Math.random() * list.length) | 0], buf = BUF[n];
    if (!buf) return false;
    const now = AC.currentTime;
    if (lastPlay[group] && now - lastPlay[group] < 0.035) return true; // sem empilhar o mesmo som no mesmo instante
    lastPlay[group] = now; playCount[group] = (playCount[group] || 0) + 1;
    const src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = buf; src.playbackRate.value = rate || 0.94 + Math.random() * 0.12;
    g.gain.value = SVOL[group] * vol; src.connect(g); g.connect(audioOut()); src.start();
    return true;
  } catch (e) { return false; }
}
function sfx(type) {
  try {
    if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); loadSamples(); }
    if (AC.state === 'suspended') AC.resume();
    if (save.mute || type === 'none') return;
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    const P = {
      hit: ['square', 220, 90, 0.08, 0.10], slash: ['sawtooth', 600, 200, 0.06, 0.05],
      big: ['square', 120, 40, 0.25, 0.14], coin: ['triangle', 880, 1320, 0.10, 0.07],
      jump: ['triangle', 300, 520, 0.08, 0.05], ult: ['sawtooth', 90, 600, 0.6, 0.12],
      hurt: ['square', 160, 60, 0.18, 0.10], magic: ['sine', 500, 1200, 0.2, 0.08],
      ui: ['triangle', 660, 660, 0.05, 0.05],
    }[type] || ['sine', 440, 440, 0.05, 0.05];
    o.type = P[0]; o.frequency.setValueAtTime(P[1], t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, P[2]), t + P[3]);
    g.gain.setValueAtTime(P[4], t); g.gain.exponentialRampToValueAtTime(0.001, t + P[3]);
    o.connect(g); g.connect(audioOut()); o.start(t); o.stop(t + P[3] + 0.02);
  } catch (e) { /* sem áudio */ }
}

// ------------------------------------------------------------ save
const SAVE_KEY = 'ronin2d_v1';
let save = { unlocked: 1, best: {}, gold: 0, mute: false, team: ['ren', 'yuki', 'kuro'], up: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
const UPG = () => Object.assign({ hp: 0, atk: 0, def: 0, sp: 0 }, save.up || {});
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

// ------------------------------------------------------------ input
const K = {}, KP = {};
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down', KeyZ: 'atk', KeyJ: 'atk', KeyX: 'sp', KeyK: 'sp',
  KeyC: 'ult', KeyL: 'ult', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyV: 'dash',
  KeyQ: 'tag', KeyT: 'tag', Escape: 'pause', KeyP: 'pause', Enter: 'ok', KeyM: 'mute',
};
addEventListener('keydown', (e) => {
  const a = KEYMAP[e.code]; if (!a) return;
  e.preventDefault(); if (!K[a]) KP[a] = true; K[a] = true; touchMode = false;
  if (!AC || AC.state === 'suspended') sfx('none'); // áudio precisa nascer dentro do gesto do jogador
});
addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) K[a] = false; });

// toque: joystick à esquerda, botões à direita (coordenadas lógicas)
let touchMode = 'ontouchstart' in window;
const TB0 = [
  { a: 'atk', x: 560, y: 300, r: 30, label: 'Z' },
  { a: 'jump', x: 612, y: 250, r: 24, label: '▲' },
  { a: 'sp', x: 500, y: 318, r: 22, label: 'X' },
  { a: 'ult', x: 556, y: 236, r: 20, label: 'C' },
  { a: 'dash', x: 498, y: 262, r: 18, label: '»' },
  { a: 'tag', x: 610, y: 190, r: 16, label: '⇄' },
  { a: 'pause', x: 620, y: 20, r: 14, label: 'II' },
];
const STICK0 = { x: 76, y: 290, r: 44 };
// layout da tela: CW×CH é o canvas lógico; o jogo (W×H) fica em OX,OY. Em pé: HUD em cima, jogo, controles embaixo.
let CW = W, CH = H, OX = 0, OY = 0, PIX = 1, PORT = false, ZT = H;
const viewY = () => (PORT && scene !== stageScene && scene !== overScene ? Math.round((CH - H) / 2) : OY);
let TB = TB0.map((b) => Object.assign({}, b)), STICK = Object.assign({}, STICK0);
function layoutTouch() {
  if (PORT) {
    ZT = OY + H + 8; const zh = CH - ZT - 16;
    const sc = clamp(Math.min(zh / 185, (CW - 60) / 330), 1.1, 2.1), cy = ZT + zh / 2 + 10;
    TB = TB0.map((b) => b.a === 'pause' ? Object.assign({}, b, { x: CW / 2, y: ZT + 26, r: 20 })
      : Object.assign({}, b, { x: CW - 12 - 36 * sc + (b.x - 600) * sc, y: cy + (b.y - 262) * sc, r: b.r * sc }));
    STICK = { x: 24 + 44 * sc, y: cy, r: 44 * sc };
  } else {
    const sh = Math.min(OX * 0.8, 70);
    TB = TB0.map((b) => Object.assign({}, b, { x: b.x + OX + (b.x > W / 2 ? sh : -sh), y: b.y + OY }));
    STICK = { x: STICK0.x + OX - sh, y: STICK0.y + OY, r: 44 };
  }
}
const touches = new Map();
let stickVec = null;
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) * CW / r.width, (e.clientY - r.top) * CH / r.height];
}
function refreshTouch() {
  const want = {};
  stickVec = null;
  for (const t of touches.values()) {
    if (t.stick) {
      const dx = t.x - STICK.x, dy = t.y - STICK.y;
      stickVec = [dx, dy];
      const q = STICK.r;
      if (dx < -q * 0.27) want.left = 1; if (dx > q * 0.27) want.right = 1;
      if (dy < -q * 0.4) want.up = 1; if (dy > q * 0.4) want.down = 1;
    } else if (t.btn) want[t.btn] = 1;
  }
  for (const a of ['left', 'right', 'up', 'down', 'atk', 'jump', 'sp', 'ult', 'dash', 'tag', 'pause']) {
    if (want[a] && !K['t_' + a]) { KP[a] = true; K[a] = true; }
    if (!want[a] && K['t_' + a]) K[a] = false;
    K['t_' + a] = !!want[a];
  }
}
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (e.pointerType !== 'mouse') touchMode = true;
  if (!AC || AC.state === 'suspended') sfx('none');
  const [x, y] = toLogical(e);
  KP.tap = [x - OX, y - viewY()]; KP.tapC = [x, y];
  if (!touchMode || scene !== stageScene) return;
  const t = { x, y };
  if (PORT ? x < CW * 0.42 && y > ZT : x < OX + W * 0.4 && y > OY + 150) t.stick = true;
  else {
    let best = null, bd = 1e9;
    for (const b of TB) { const d = Math.hypot(x - b.x, y - b.y); if (d < b.r + 14 && d < bd) { bd = d; best = b; } }
    if (best) t.btn = best.a;
  }
  touches.set(e.pointerId, t); refreshTouch();
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
});
cv.addEventListener('pointermove', (e) => {
  const t = touches.get(e.pointerId); if (!t) return;
  [t.x, t.y] = toLogical(e); refreshTouch();
});
const endTouch = (e) => { if (touches.delete(e.pointerId)) refreshTouch(); };
cv.addEventListener('pointerup', endTouch);
cv.addEventListener('pointercancel', endTouch);

// ------------------------------------------------------------ efeitos
let fx = [], parts = [], pops = [], projs = [], items = [], props = [];
let hitstop = 0, flashScreen = 0, flashColor = '#fff', banner = null;
function addFx(name, x, y, o = {}) {
  const f = Object.assign({ name, x, y, t: 0, life: 24, sc: 1, flip: false, add: true, vx: 0, vy: 0, grow: 0 }, o);
  fx.push(f); return f;
}
function burst(x, y, color, n = 8, sp = 3) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), s = rnd(0.5, sp);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, t: 0, life: rnd(14, 28), c: color, g: 0.12, sz: rnd(1, 3) | 0 || 1 });
  }
}
function pop(x, y, txt, color = '#fff', big = false) {
  pops.push({ x, y, txt: String(txt), c: color, t: 0, big });
}
function shake(a, t) { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
function showBanner(txt, sub, color = '#ffd24a', life = 110) { banner = { txt, sub, c: color, t: 0, life }; }

// ------------------------------------------------------------ heróis
const ELEM = { fogo: '#ff7a2a', gelo: '#7fd4ff', sombra: '#b06bff', vento: '#9ff0c0', raio: '#ffe86a', luz: '#fff2a0',
  espirito: '#9fd0ff', fatuo: '#6fa8ff', petala: '#ff9ad0', terra: '#d0a070', dragao: '#ffb040', alquimia: '#b0ff60', oni: '#ff4040', sangue: '#ff3060' };
const ELEM_NOME = { fogo: 'Fogo', gelo: 'Gelo', sombra: 'Sombra', vento: 'Vento', raio: 'Raio', luz: 'Luz', espirito: 'Espírito', fatuo: 'Fogo-fátuo',
  petala: 'Pétala', terra: 'Terra', dragao: 'Dragão', alquimia: 'Alquimia', oni: 'Oni', sangue: 'Sangue' };
// sprites de efeito por elemento: faísca, projétil (+escala, rotação), erupção no chão
const EFX = {
  fogo: { spark: 'v_burst_f', proj: 'v_slash_f', ps: 0.42, ground: 'v_explo', gs: 0.6 },
  gelo: { spark: 'v_burst_b', proj: 'v_moon_i', ps: 0.38, ground: 'v_crys1', gs: 0.7 },
  sombra: { spark: 'v_spark1', proj: 'v_dflame', ps: 0.4, ground: 'v_pillars', gs: 0.5 },
  vento: { spark: 'v_spark2', proj: 'v_tornado', ps: 1.0, ground: 'v_tornado', gs: 1.6 },
  raio: { spark: 'v_burst_b', proj: 'v_bolt3', ps: 0.42, ground: 'v_pillar_b', gs: 0.7 },
  luz: { spark: 'v_spark2', proj: 'v_plus_s', ps: 0.6, ground: 'v_aura2', gs: 0.7 },
  espirito: { spark: 'v_spark1', proj: 'f_spirit', ps: 1.0, ground: 'v_circle', gs: 0.6 },
  fatuo: { spark: 'v_burst_b', proj: 'f_flame_b', ps: 1.0, ground: 'v_pillar_b', gs: 0.7 },
  petala: { spark: 'v_spark2', proj: 'f_petal', ps: 0.9, ground: 'v_aura1', gs: 0.7 },
  terra: { spark: 'v_burst_f', proj: 'v_crys1', ps: 0.4, ground: 'v_crys2', gs: 0.6, tint: 'rgba(200,140,70,.75)' },
  dragao: { spark: 'v_burst_f', proj: 'v_comet', ps: 0.45, ground: 'v_explo', gs: 0.6 },
  alquimia: { spark: 'v_burst_f', proj: 'f_bomb', ps: 0.9, ground: 'v_explo', gs: 0.55 },
  oni: { spark: 'v_burst_f', proj: 'v_slash_f', ps: 0.5, ground: 'v_explo', gs: 0.7, tint: 'rgba(255,40,40,.5)' },
  sangue: { spark: 'v_burst_f', proj: 'v_moon_i', ps: 0.4, ground: 'v_pillars', gs: 0.5, tint: 'rgba(255,30,70,.7)' },
};
const HEROES = [
  {
    key: 'ren', nome: 'Ren', titulo: 'Lâmina Rubra', s: 'h1', port: 'p1', elem: 'fogo',
    hp: 120, atk: 1.0, speed: 2.3,
    combo: [
      { f: 'atk0', dur: 15, act: [4, 8], box: [4, -56, 44, 50], dmg: 10, kb: 2 },
      { f: 'atk1', dur: 18, act: [5, 10], box: [0, -78, 74, 76], dmg: 12, kb: 2.5 },
      { f: 'atk2', dur: 26, act: [6, 12], box: [0, -88, 74, 92], dmg: 20, kb: 6, up: -3, big: 1 },
    ],
    launcher: { f: 'atk2', dur: 24, act: [5, 11], box: [0, -96, 66, 96], dmg: 14, kb: 1, up: -8.5 },
    sweep: { f: 'atk0', dur: 20, act: [5, 10], box: [0, -30, 60, 30], dmg: 12, kb: 3, up: -3 },
    air: { f: 'atk1', dur: 16, act: [3, 9], box: [-6, -80, 72, 80], dmg: 10, kb: 2, up: -2.5 },
    special: { nome: 'Corte Flamejante', cost: 25 },
    ult: { nome: 'CHUVA DE COMETAS' },
  },
  {
    key: 'yuki', nome: 'Yuki', titulo: 'Maga da Geada', s: 'h2', port: 'p2', elem: 'gelo',
    hp: 95, atk: 1.1, speed: 2.1,
    combo: [
      { f: 'atk0', dur: 16, act: [4, 8], box: [4, -58, 46, 56], dmg: 8, kb: 2 },
      { f: 'atk1', dur: 18, act: [6, 7], dmg: 0, shot: 'bolt' },
      { f: 'atk2', dur: 28, act: [8, 9], dmg: 0, shot: 'crystal' },
    ],
    launcher: { f: 'atk2', dur: 24, act: [6, 7], dmg: 0, shot: 'pillar' },
    sweep: { f: 'atk0', dur: 20, act: [5, 10], box: [0, -30, 56, 30], dmg: 11, kb: 3, up: -3, elem: 1 },
    air: { f: 'atk1', dur: 18, act: [5, 6], dmg: 0, shot: 'boltdown' },
    special: { nome: 'Lança de Gelo', cost: 25 },
    ult: { nome: 'ZERO ABSOLUTO' },
  },
  {
    key: 'kuro', nome: 'Kuro', titulo: 'Víbora Sombria', s: 'h3', port: 'p3', elem: 'sombra',
    hp: 105, atk: 0.95, speed: 2.6,
    combo: [
      { f: 'atk0', dur: 12, act: [3, 7], box: [0, -64, 60, 60], dmg: 8, kb: 1.5 },
      { f: 'atk1', dur: 13, act: [3, 8], box: [0, -70, 70, 68], dmg: 8, kb: 1.5 },
      { f: 'atk2', dur: 22, act: [4, 11], box: [0, -84, 76, 84], dmg: 16, kb: 5, up: -3.5, big: 1, hits: 2 },
    ],
    launcher: { f: 'atk1', dur: 22, act: [4, 10], box: [0, -96, 66, 96], dmg: 12, kb: 1, up: -8.5 },
    sweep: { f: 'atk0', dur: 18, act: [4, 9], box: [0, -30, 64, 30], dmg: 11, kb: 3, up: -3 },
    air: { f: 'atk2', dur: 16, act: [3, 10], box: [-6, -84, 76, 84], dmg: 9, kb: 2, up: -2.5, hits: 2 },
    special: { nome: 'Chamas do Vazio', cost: 25 },
    ult: { nome: 'DRAGÃO SOMBRIO' },
  },
];

// ---- heróis do pacote de expansão: poucas poses por herói, o resto da animação é procedural
const KITS = {
  blade: {
    combo: [{ dur: 14, act: [3, 8], box: [0, -62, 60, 60], dmg: 9, kb: 1.6 }, { dur: 15, act: [3, 9], box: [0, -68, 66, 66], dmg: 10, kb: 1.8 },
      { dur: 24, act: [5, 12], box: [0, -82, 76, 82], dmg: 18, kb: 5, up: -3, big: 1 }],
    launcher: { dur: 22, act: [4, 10], box: [0, -96, 64, 96], dmg: 12, kb: 1, up: -8.5 },
    sweep: { dur: 18, act: [4, 9], box: [0, -30, 62, 30], dmg: 11, kb: 3, up: -3 },
    air: { dur: 16, act: [3, 9], box: [-6, -80, 72, 80], dmg: 9, kb: 2, up: -2.5 },
  },
  heavy: {
    combo: [{ dur: 20, act: [6, 11], box: [0, -72, 74, 72], dmg: 15, kb: 3 }, { dur: 22, act: [7, 12], box: [0, -78, 80, 78], dmg: 17, kb: 3.5 },
      { dur: 32, act: [9, 15], box: [-10, -96, 100, 96], dmg: 30, kb: 7, up: -4, big: 1 }],
    launcher: { dur: 26, act: [7, 12], box: [0, -100, 72, 100], dmg: 16, kb: 1, up: -8.5, big: 1 },
    sweep: { dur: 24, act: [6, 12], box: [-20, -34, 110, 34], dmg: 16, kb: 4, up: -3.5, big: 1 },
    air: { dur: 20, act: [5, 12], box: [-8, -84, 84, 84], dmg: 14, kb: 3, up: -2.5 },
  },
  brawler: {
    combo: [{ dur: 10, act: [2, 6], box: [0, -60, 46, 50], dmg: 7, kb: 1 }, { dur: 10, act: [2, 6], box: [0, -60, 48, 50], dmg: 7, kb: 1 },
      { dur: 22, act: [4, 10], box: [0, -72, 62, 70], dmg: 17, kb: 6, up: -3, big: 1 }],
    launcher: { dur: 20, act: [4, 10], box: [0, -96, 56, 96], dmg: 13, kb: 1, up: -9 },
    sweep: { dur: 16, act: [3, 8], box: [0, -28, 58, 28], dmg: 11, kb: 3, up: -3 },
    air: { dur: 14, act: [3, 9], box: [-4, -74, 60, 74], dmg: 9, kb: 2, up: -2.5 },
  },
  caster: {
    combo: [{ dur: 15, act: [4, 8], box: [4, -58, 46, 56], dmg: 8, kb: 2 }, { dur: 18, act: [6, 7], shot: 'g_orb' }, { dur: 26, act: [8, 9], shot: 'g_ground' }],
    launcher: { dur: 22, act: [6, 7], shot: 'g_pillar' },
    sweep: { dur: 18, act: [5, 10], box: [0, -30, 56, 30], dmg: 11, kb: 3, up: -3, elem: 1 },
    air: { dur: 18, act: [5, 6], shot: 'g_orbdown' },
  },
  archer: {
    combo: [{ dur: 12, act: [4, 5], shot: 'g_arrow' }, { dur: 12, act: [4, 5], shot: 'g_arrow' }, { dur: 22, act: [6, 7], shot: 'g_arrow3' }],
    launcher: { dur: 20, act: [5, 10], box: [0, -90, 50, 90], dmg: 11, kb: 1, up: -8.5 },
    sweep: { dur: 16, act: [4, 9], box: [0, -30, 56, 30], dmg: 10, kb: 3, up: -3 },
    air: { dur: 16, act: [4, 5], shot: 'g_arrowdown' },
  },
  bomber: {
    combo: [{ dur: 16, act: [5, 6], shot: 'g_bomb' }, { dur: 16, act: [5, 6], shot: 'g_bomb' }, { dur: 26, act: [8, 9], shot: 'g_bigbomb' }],
    launcher: { dur: 20, act: [5, 10], box: [0, -90, 50, 90], dmg: 11, kb: 1, up: -8.5 },
    sweep: { dur: 16, act: [4, 9], box: [0, -30, 56, 30], dmg: 10, kb: 3, up: -3 },
    air: { dur: 18, act: [5, 6], shot: 'g_bombdown' },
  },
};
// especiais: proj | dash | ground | heal | fury | spirits | bombs ; máximos: rain | wave | beast | nova
const NEW_HEROES = [
  ['akira', 'Akira', 'Samurai Carmesim', 'fogo', 'blade', 115, 1.05, 2.3, { kind: 'dash', nome: 'Investida Flamejante' }, { kind: 'wave', nome: 'INFERNO ESCARLATE' }],
  ['hotaru', 'Hotaru', 'Orbe da Nevasca', 'gelo', 'caster', 92, 1.1, 2.1, { kind: 'proj', nome: 'Lua Congelante' }, { kind: 'rain', nome: 'NEVASCA ETERNA', sprite: 'v_crys1', sc: 0.45 }],
  ['nami', 'Nami', 'Lâmina do Eclipse', 'sombra', 'blade', 100, 1.0, 2.7, { kind: 'dash', nome: 'Passo Sombrio' }, { kind: 'nova', nome: 'ECLIPSE' }],
  ['hayate', 'Hayate', 'Arqueiro do Vendaval', 'vento', 'archer', 98, 1.0, 2.4, { kind: 'proj', nome: 'Tornado' }, { kind: 'rain', nome: 'CHUVA DE FLECHAS', sprite: 'v_beam_i', sc: 0.35, rot: 1.57 }],
  ['raiden', 'Raiden', 'Espada do Trovão', 'raio', 'blade', 105, 1.05, 2.5, { kind: 'proj', nome: 'Raio Cortante' }, { kind: 'rain', nome: 'MIL TROVÕES', sprite: 'v_pillar_b', sc: 0.8, ground: 1 }],
  ['hana', 'Hana', 'Sacerdotisa da Aurora', 'luz', 'caster', 95, 0.95, 2.2, { kind: 'heal', nome: 'Bênção', cost: 35 }, { kind: 'nova', nome: 'LÓTUS SAGRADA', heal: 1 }],
  ['tsubaki', 'Tsubaki', 'Invocadora de Almas', 'espirito', 'caster', 90, 1.1, 2.2, { kind: 'spirits', nome: 'Almas Guardiãs' }, { kind: 'beast', nome: 'DESFILE DOS ESPÍRITOS', sprite: 'f_wisp_b', sc: 2.4 }],
  ['shiro', 'Shiro', 'Chama Fantasma', 'fatuo', 'blade', 100, 1.05, 2.4, { kind: 'spirits', nome: 'Fogos-fátuos' }, { kind: 'wave', nome: 'PIRA AZUL' }],
  ['sakura', 'Sakura', 'Dança das Pétalas', 'petala', 'blade', 96, 1.0, 2.7, { kind: 'proj', nome: 'Leque de Pétalas' }, { kind: 'rain', nome: 'MIL PÉTALAS', sprite: 'f_petal', sc: 1.1 }],
  ['daichi', 'Daichi', 'Punho da Montanha', 'terra', 'heavy', 140, 1.1, 1.9, { kind: 'ground', nome: 'Muralha de Pedra' }, { kind: 'wave', nome: 'FÚRIA DA MONTANHA' }],
  ['rin', 'Rin', 'Lua de Sangue', 'sangue', 'blade', 100, 1.05, 2.6, { kind: 'dash', nome: 'Corte Lunar' }, { kind: 'nova', nome: 'LUA DE SANGUE' }],
  ['jun', 'Jun', 'Monge do Dragão', 'dragao', 'brawler', 120, 1.0, 2.5, { kind: 'dash', nome: 'Punho do Dragão' }, { kind: 'beast', nome: 'SOPRO DO DRAGÃO', sprite: 'v_dragon', sc: 1.5, tint: 'rgba(255,150,30,.55)' }],
  ['touya', 'Touya', 'Alquimista Explosivo', 'alquimia', 'bomber', 95, 1.1, 2.2, { kind: 'bombs', nome: 'Saraivada de Bombas' }, { kind: 'rain', nome: 'BOMBARDEIO', sprite: 'f_bomb', sc: 1.0 }],
  ['goro', 'Goro', 'Berserker Oni', 'oni', 'heavy', 150, 1.2, 1.9, { kind: 'fury', nome: 'Fúria Oni', cost: 30 }, { kind: 'wave', nome: 'TERREMOTO ONI' }],
];
for (const [key, nome, titulo, elem, kit, hp, atk, speed, sp, ul] of NEW_HEROES) {
  const K2 = KITS[kit];
  HEROES.push({ key, nome, titulo, elem, kit, hp, atk, speed, fr: (window.HERO_FRAMES || {})[key],
    combo: K2.combo, launcher: K2.launcher, sweep: K2.sweep, air: K2.air,
    special: Object.assign({ cost: 25 }, sp), ult: ul });
}
// movimentos comuns a todos: investida na corrida, golpe carregado, mergulho
const RUSH = { f: 'atk1', dur: 24, act: [3, 13], box: [0, -64, 66, 62], dmg: 14, kb: 5, up: -3, big: 1, lunge: 6.5, rush: 1 };
const CHARGED = [
  { f: 'atk2', dur: 30, act: [6, 13], box: [-8, -96, 104, 96], dmg: 26, kb: 7, up: -5, big: 1, lunge: 4, breaker: 1, charged: 1 },
  { f: 'atk2', dur: 36, act: [7, 15], box: [-16, -110, 128, 110], dmg: 44, kb: 9, up: -6.5, big: 1, lunge: 5, breaker: 1, charged: 2, elem: 1 },
];
const DIVE = { f: 'atk2', dur: 90, act: [2, 90], box: [-14, -44, 28, 48], dmg: 12, kb: 2, up: -2, dive: 1 };
let slowmo = 0;
const heroIdle = (d) => d.fr ? d.fr.idle[0] : d.s + '_idle0';
// ---- progresso: estatísticas, desafios e heróis desbloqueáveis
const BASE_HEROES = ['ren', 'yuki', 'kuro'];
const ST = () => save.stats || (save.stats = {});
const stat = (k, v = 1) => { const S = ST(); S[k] = (S[k] || 0) + v; };
const statMax = (k, v) => { const S = ST(); if (v > (S[k] || 0)) S[k] = v; };
const cleared = (id) => (save.best[id] ? 1 : 0);
const ranksS = () => Object.entries(save.best).filter(([k, b]) => k !== '99' && b.rank === 'S').length;
const CHALLENGES = [
  { hero: 'akira', txt: 'Conclua a Fase 1 (Vila das Lanternas)', p: () => [cleared(1), 1], stage: 1 },
  { hero: 'hotaru', txt: 'Conclua a Fase 2 (Portal Torii)', p: () => [cleared(2), 1], stage: 2 },
  { hero: 'nami', txt: 'Faça um combo de 30 golpes', p: () => [ST().combo || 0, 30] },
  { hero: 'hayate', txt: 'Apare 10 golpes (segure ↓ no instante do golpe)', p: () => [ST().parry || 0, 10] },
  { hero: 'raiden', txt: 'Conclua a Fase 3 (Bosque de Sakura)', p: () => [cleared(3), 1], stage: 3 },
  { hero: 'hana', txt: 'Conclua uma fase sofrendo menos de 60 de dano', p: () => [ST().clean || 0, 1] },
  { hero: 'shiro', txt: 'Faça 10 esquivas perfeitas', p: () => [ST().pdodge || 0, 10] },
  { hero: 'tsubaki', txt: 'Derrote 300 inimigos', p: () => [ST().kills || 0, 300] },
  { hero: 'daichi', txt: 'Conclua a Fase 4 (Templo Dourado)', p: () => [cleared(4), 1], stage: 4 },
  { hero: 'sakura', txt: 'Tire rank S em uma fase', p: () => [ranksS(), 1] },
  { hero: 'touya', txt: 'Solte 15 golpes carregados no nível máximo', p: () => [ST().charged || 0, 15] },
  { hero: 'rin', txt: 'Faça um combo de 60 golpes', p: () => [ST().combo || 0, 60] },
  { hero: 'jun', txt: 'Chegue à onda 10 da Arena do Véu', p: () => [ST().wave || 0, 10] },
  { hero: 'goro', txt: 'Conclua a Fase 6 (Céu do Dragão Lunar)', p: () => [cleared(6), 1], stage: 6 },
  { gold: 150, txt: 'Chame 20 assistências', p: () => [ST().assists || 0, 20] },
  { gold: 150, txt: 'Use o mergulho 30 vezes', p: () => [ST().dives || 0, 30] },
  { gold: 200, txt: 'Compre 5 melhorias no Dojo', p: () => [Object.values(UPG()).reduce((a, b) => a + b, 0), 5] },
  { gold: 250, txt: 'Derrote 10 chefes', p: () => [ST().bosses || 0, 10] },
  { gold: 300, txt: 'Tire rank S em 4 fases', p: () => [ranksS(), 4] },
  { gold: 400, txt: 'Conclua a Fase 7 (Lago das Lanternas)', p: () => [cleared(7), 1], stage: 7 },
  { gold: 500, txt: 'Chegue à onda 20 da Arena do Véu', p: () => [ST().wave || 0, 20] },
  { gold: 600, txt: 'Derrote 1500 inimigos', p: () => [ST().kills || 0, 1500] },
];
const heroOpen = (k) => (save.heroes || BASE_HEROES).includes(k);
const chDone = (c, i) => (c.hero ? heroOpen(c.hero) : (save.claimed || []).includes(i));
let toasts = [];
function toast(txt, sub, color = '#ffd24a') { toasts.push({ txt, sub, c: color, t: 0 }); }
function checkUnlocks() {
  let changed = false;
  CHALLENGES.forEach((c, i) => {
    if (chDone(c, i)) return;
    const [cur, goal] = c.p(); if (cur < goal) return;
    changed = true;
    if (c.hero) {
      save.heroes.push(c.hero); const d = HEROES.find((h) => h.key === c.hero);
      toast('NOVO HERÓI: ' + d.nome.toUpperCase(), d.titulo + ' — escolha em Equipe', ELEM[d.elem]);
    } else {
      (save.claimed = save.claimed || []).push(i); save.gold += c.gold;
      toast('DESAFIO CUMPRIDO  +' + c.gold + ' ouro', c.txt, '#ffd24a');
    }
    sfx('ult');
  });
  if (changed) persist();
}
function drawToasts() {
  if (!toasts.length) return;
  const T = toasts[0], k = T.t / 200, a = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
  const sc = PORT ? 1.4 : 1, w = 330 * sc, h = 44 * sc, x = CW / 2 - w / 2, y = (PORT ? 8 : OY + 64) + (1 - Math.min(1, k * 8)) * -20;
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(10,8,24,.92)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = T.c; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  text(T.txt, CW / 2, y + 15 * sc, 13 * sc, T.c, '#000'); text(T.sub, CW / 2, y + 32 * sc, 9 * sc, '#dde', null);
  ctx.globalAlpha = 1;
  if (++T.t >= 200) toasts.shift();
}
const heroCast = (d) => d.fr ? (d.fr.cast || d.fr.atk || d.fr.idle)[0] : d.s + '_cast';

class Hero {
  constructor(def) {
    this.d = def; this.maxHp = def.hp; this.hp = def.hp; this.sp = 0;
    this.x = 80; this.y = GROUND; this.vx = 0; this.vy = 0; this.face = 1;
    this.state = 'idle'; this.t = 0; this.anim = 0; this.air = false; this.jumps = 0;
    this.combo = 0; this.comboT = 0; this.move = null; this.hitSet = null; this.inv = 0;
    this.dashT = 0; this.dashCd = 0; this.flash = 0; this.buff = 0; this.dead = false; this.hitN = 0;
    const U = UPG(); this.maxHp = this.hp = Math.round(def.hp * (1 + U.hp * 0.08)); this.sp = U.sp * 10;
    this.holdAtk = 0; this.chargeT = 0; this.guardT = 0; this.sprint = false; this.tapDir = 0; this.tapT = 0; this.counter = 0; this.pdCd = 0;
  }
  get on() { return game && game.hero === this; }
  frame() {
    const F = this.d.fr;
    if (F) {
      const idle = F.idle, atk = F.atk || idle, cast = F.cast || atk;
      if (this.state === 'dead' || this.state === 'hurt') return idle[0];
      if (this.state === 'atk' && this.move) return atk[(this.moveN || 0) % atk.length];
      if (this.state === 'cast' || this.state === 'charge') return cast[0];
      if (this.state === 'run') return idle[(this.anim / 10 | 0) % idle.length];
      return idle[(this.anim / 24 | 0) % idle.length];
    }
    const s = this.d.s;
    if (this.state === 'dead') return s + '_dead';
    if (this.state === 'hurt') return s + '_hurt';
    if (this.state === 'atk' && this.move) return s + '_' + this.move.f;
    if (this.state === 'cast' || this.state === 'charge') return s + '_cast';
    if (this.state === 'guard') return s + '_idle0';
    if (this.air) return s + '_jump';
    if (this.state === 'run') return s + '_idle' + ((this.anim / 5 | 0) % 4);
    return s + '_idle' + ((this.anim / 9 | 0) % 4);
  }
  hurt(dmg, dir, kb = 2, up = -2) {
    if (this.dead) return false;
    if (this.state === 'dash' && this.t <= 7 && this.pdCd === 0) { this.perfectDodge(); return false; }
    if (this.inv > 0) return false;
    dmg = Math.round(dmg * DIFF().dmgIn * (1 - UPG().def * 0.05));
    if (this.state === 'guard' && this.face === -dir) {
      if (this.guardT <= 10) { this.parry(); return true; }
      const chip = Math.max(1, Math.round(dmg * 0.25));
      this.hp = Math.max(1, this.hp - chip); game.dmgTaken += chip; this.vx = dir * 1.8; this.inv = 14;
      pop(this.x, this.y - 70, chip, '#9fc8ff'); if (!play('armor')) sfx('hit'); shake(1, 4);
      addFx('v_spark2', this.x + this.face * 16, this.y - 40, { sc: 0.35, life: 12 });
      this.sp = Math.min(100, this.sp + 2);
      return true;
    }
    this.hp -= dmg; game.dmgTaken += dmg; this.flash = 8;
    pop(this.x, this.y - 70, dmg, '#ff5a5a');
    sfx('hurt'); play('heavy', 0.6, 0.8); shake(3, 8); burst(this.x, this.y - 40, '#ff4040', 6);
    game.combo = 0;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.state = 'dead'; this.t = 0;
      this.vx = -dir * -2; this.vy = -4; this.air = true; this.inv = 999;
      return true;
    }
    this.state = 'hurt'; this.t = 0; this.move = null;
    this.vx = dir * kb; this.vy = up; if (up < 0) this.air = true;
    this.inv = 40;
    return true;
  }
  parry() {
    this.inv = 24; this.sp = Math.min(100, this.sp + 15); this.lastParry = game.frame; stat('parry');
    pop(this.x, this.y - 92, 'APARADO!', '#ffffff', true); if (!play('armor', 1, 1.12)) sfx('big'); play('crit', 0.7, 1.2); flashScreen = 6; flashColor = '#cfe8ff';
    addFx('v_circle', this.x + this.face * 14, this.y - 36, { sc: 0.5, life: 18, grow: 0.8 });
    addFx('v_spark2', this.x + this.face * 18, this.y - 40, { sc: 0.6, life: 16 });
    slowmo = Math.max(slowmo, 30); hitstop = Math.max(hitstop, 6);
    for (const e of game.enemies) {
      if (e.dead || Math.abs(e.x - this.x) > 110) continue;
      if (e.state === 'attack' || e.state === 'wind') { e.state = 'walk'; e.atkUpdate = null; e.cd = 60; }
      e.stun = Math.max(e.stun, e.T.boss ? 30 : e.T.elite ? 45 : 70); e.vx = this.face * 2; e.flash = 8;
    }
    this.counter = 90;
  }
  perfectDodge() {
    this.pdCd = 60; stat('pdodge'); this.inv = Math.max(this.inv, 30); this.counter = 90; this.sp = Math.min(100, this.sp + 10);
    pop(this.x, this.y - 92, 'ESQUIVA PERFEITA!', '#9ff0ff', true); sfx('magic'); play('impact', 0.5, 1.4);
    slowmo = Math.max(slowmo, 50);
  }
  startMove(m) {
    this.moveN = (this.moveN || 0) + 1;
    this.state = 'atk'; this.move = m; this.t = 0; this.hitSet = new Set(); this.hitN = 0;
    if (m.shot) sfx('magic');
    else if (!play(m.big || m.charged || m.dive ? 'swingH' : 'swing', m.charged ? 1.2 : 1, m.charged ? 0.88 : undefined)) sfx('slash');
    if (m.rush) play('dash');
  }
  update() {
    const d = this.d;
    this.anim++; this.t++;
    if (this.inv > 0) this.inv--;
    if (this.flash > 0) this.flash--;
    if (this.dashCd > 0) this.dashCd--;
    if (this.buff > 0) this.buff--;
    if (this.pdCd > 0) this.pdCd--;
    if (this.counter > 0) this.counter--;
    this.holdAtk = K.atk ? this.holdAtk + 1 : 0;
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;
    // corrida: toque duplo na direção (ou joystick no fundo)
    for (const [kk, dd] of [['left', -1], ['right', 1]]) if (KP[kk]) {
      if (this.tapDir === dd && game.frame - this.tapT < 15) this.sprint = true;
      this.tapDir = dd; this.tapT = game.frame;
    }
    if (touchMode && stickVec && Math.abs(stickVec[0]) > STICK.r * 0.82) this.sprint = true;
    if (!(K.left || K.right) || (K.left && K.right)) this.sprint = false;
    if (!this.dead && this.sp < 100 && game.frame % 20 === 0) this.sp += 1;
    let can = this.state === 'idle' || this.state === 'run' || this.state === 'jump';
    if (this.dead) {
      this.physics(); return;
    }
    if (this.state === 'hurt') {
      if (this.t > 18 && !this.air) this.state = 'idle';
      this.physics(); return;
    }
    if (this.state === 'dash') {
      this.vx = this.face * 7; this.vy = 0;
      if (this.t > 10) { this.state = 'idle'; this.vx = this.face * 2; }
      this.x += this.vx; this.clampX();
      if (game.frame % 2 === 0) addFx(this.frame(), this.x, this.y, { life: 12, flip: this.face < 0, add: false, ghost: 1 });
      return;
    }
    // entradas
    let mv = 0;
    if (K.left) mv -= 1; if (K.right) mv += 1;
    if (this.state === 'guard') {
      this.guardT++; this.vx *= 0.7; if (mv) this.face = mv;
      if (KP.atk) this.startMove(d.sweep);
      else if (KP.sp) { if (this.sp >= 40 && this.hp < this.maxHp) this.meditate(); else if (this.sp >= d.special.cost) this.special(); else pop(this.x, this.y - 80, 'SP!', '#7fb2ff'); }
      else if (KP.jump) { this.state = 'idle'; }
      else if (KP.dash && this.dashCd === 0) { this.state = 'idle'; }
      else if (!K.down) this.state = 'idle';
      if (this.state === 'guard') { this.physics(); return; }
    }
    if (this.state === 'charge') {
      this.chargeT++; this.vx *= 0.6; if (mv) this.face = mv;
      const lv = this.chargeT >= 70 ? 2 : this.chargeT >= 28 ? 1 : 0;
      if (this.chargeT === 28 || this.chargeT === 70) { if (!play('charge', 0.5, this.chargeT > 30 ? 1.25 : 1.05)) sfx('ui'); this.flash = 6; burst(this.x, this.y - 40, ELEM[d.elem], 10, 2.5); }
      if (game.frame % 3 === 0) { const a = rnd(0, 6.28), r = 34;
        parts.push({ x: this.x + Math.cos(a) * r, y: this.y - 36 + Math.sin(a) * r, vx: -Math.cos(a) * 1.6, vy: -Math.sin(a) * 1.6, t: 0, life: 18, c: lv ? ELEM[d.elem] : '#ffffff', g: 0, sz: 2 }); }
      if (KP.dash && this.dashCd === 0) { this.state = 'idle'; this.chargeT = 0; }
      else if (!K.atk) {
        if (lv) { this.startMove(CHARGED[lv - 1]); if (lv > 1) stat('charged'); pop(this.x, this.y - 92, lv > 1 ? 'GOLPE CARREGADO MÁX!' : 'Golpe carregado', ELEM[d.elem]); }
        else this.state = 'idle';
        this.chargeT = 0;
      }
      if (this.state === 'charge') { this.physics(); return; }
    }
    can = this.state === 'idle' || this.state === 'run' || this.state === 'jump';
    if (can || (this.state === 'atk' && this.air)) {
      if (mv) this.face = mv;
    }
    if (can) {
      this.vx = mv * d.speed * (this.sprint && !this.air ? 1.75 : 1);
      if (!this.air) this.state = mv ? 'run' : 'idle';
      if (this.sprint && mv && !this.air && game.frame % 5 === 0) parts.push({ x: this.x - mv * 8, y: GROUND - 2, vx: -mv * 0.8, vy: -0.6, t: 0, life: 16, c: '#c8c0d8', g: 0.02, sz: 2 });
      if (KP.jump && this.jumps < 2) {
        this.vy = this.jumps === 0 ? -7.4 : -6.4; this.air = true; this.jumps++;
        sfx('jump'); if (this.jumps === 2) burst(this.x, this.y, '#cfe8ff', 6, 2);
      }
      if (KP.dash && this.dashCd === 0) {
        this.state = 'dash'; this.t = 0; this.inv = 14; this.dashCd = 36; if (mv) this.face = mv; play('dash');
        burst(this.x, this.y - 10, '#ffffff', 5, 2);
      } else if (KP.atk) {
        if (this.air && K.down) { this.startMove(DIVE); stat('dives'); }
        else if (this.air) this.startMove(d.air);
        else if (this.sprint && mv) { this.startMove(RUSH); this.sprint = false; }
        else if (K.up) this.startMove(d.launcher);
        else if (K.down) this.startMove(d.sweep);
        else {
          const m = d.combo[this.combo % d.combo.length];
          this.combo = (this.combo + 1) % d.combo.length; this.comboT = 40;
          this.startMove(m);
        }
      } else if (KP.sp) {
        if (K.down && this.sp >= 40 && this.hp < this.maxHp) this.meditate();
        else if (this.sp >= d.special.cost) this.special();
        else pop(this.x, this.y - 80, 'SP!', '#7fb2ff');
      } else if (KP.ult) {
        if (this.sp >= 100) this.ultimate(); else pop(this.x, this.y - 80, 'SP 100', '#ffd24a');
      } else if (!this.air && K.atk && this.holdAtk >= 16) {
        this.state = 'charge'; this.chargeT = 0; this.vx = 0; play('charge', 0.5, 0.8);
      } else if (!this.air && K.down && !mv) {
        this.state = 'guard'; this.guardT = 0; this.vx = 0;
      }
    } else if (this.state === 'atk') {
      const m = this.move;
      // cancelamento em combo: aceita o próximo golpe após metade
      if (KP.atk && this.t > m.dur * 0.5 && !this.air && d.combo.includes(m)) {
        const nm = d.combo[this.combo % d.combo.length];
        this.combo = (this.combo + 1) % d.combo.length; this.comboT = 40;
        this.startMove(nm);
      } else if (KP.jump && this.t > m.dur * 0.6 && this.jumps < 2) {
        this.state = 'jump'; this.move = null; this.vy = -7; this.air = true; this.jumps++;
      }
      if (this.move) this.doMove();
      if (this.move && this.t >= this.move.dur) { this.state = this.air ? 'jump' : 'idle'; this.move = null; }
      if (!this.air) this.vx *= 0.7;
    } else if (this.state === 'cast') {
      if (this.castFn && this.t === this.castAt) { this.castFn(); if (this.castSfx) play('impact', this.castSfx); }
      if (this.t >= this.castDur) { this.state = 'idle'; this.castFn = null; }
      this.vx *= 0.7;
    }
    this.physics();
  }
  clampX() {
    this.x = clamp(this.x, game.minX + 12, game.maxX - 12);
  }
  physics() {
    if (this.air) {
      const dive = this.state === 'atk' && this.move && this.move.dive;
      const g = dive ? 0.9 : this.state === 'atk' ? 0.22 : 0.36;
      this.vy += g; if (this.state === 'atk' && !dive && this.vy > 2) this.vy = 2;
      if (dive) this.vy = Math.max(this.vy, 6);
      this.y += this.vy;
      if (this.y >= GROUND) {
        this.y = GROUND; this.air = false; this.vy = 0; this.jumps = 0;
        if (this.state === 'jump') this.state = 'idle';
        if (this.state === 'atk' && this.move === this.d.air) { this.state = 'idle'; this.move = null; }
        if (this.state === 'atk' && this.move && this.move.dive) this.slam();
      }
    }
    this.x += this.vx; this.clampX();
    if (!this.air && (this.state === 'hurt' || this.state === 'dead')) this.vx *= 0.8;
  }
  doMove() {
    const m = this.move;
    if (this.t === 1 && !this.air) this.vx = this.face * (m.lunge || (m.big ? 2.5 : 1.4));
    if (m.dive) this.vx = this.face * 1.2;
    if (m.rush && this.t % 2 === 0 && this.t < 12) addFx(this.frame(), this.x, this.y, { life: 10, flip: this.face < 0, add: false, ghost: 1 });
    if (m.charged && this.t === m.act[0]) {
      const E = EFX[this.d.elem] || EFX.fogo; shake(m.charged * 3, 10);
      addFx(E.ground, this.x + this.face * 50, GROUND + 4, { sc: E.gs * (m.charged > 1 ? 1.4 : 1), life: 28, anchorBottom: 1, tint: E.tint });
      if (m.charged > 1) addFx(E.ground, this.x + this.face * 100, GROUND + 4, { sc: E.gs, life: 28, anchorBottom: 1, tint: E.tint });
    }
    if (this.t < m.act[0] || this.t > m.act[1]) return;
    if (m.shot) { if (this.t === m.act[0]) this.shoot(m.shot); return; }
    const hits = m.hits || 1;
    if (hits > 1 && this.t === ((m.act[0] + m.act[1]) >> 1)) this.hitSet = new Set();
    const bx = this.face > 0 ? this.x + m.box[0] : this.x - m.box[0] - m.box[2];
    const box = [bx, this.y + m.box[1], m.box[2], m.box[3]];
    hitEnemies(box, this, m, this.hitSet);
  }
  power() { return this.d.atk * (this.buff > 0 ? 1.6 : 1) * (1 + game.level * 0.04) * (1 + UPG().atk * 0.06) * (this.counter > 0 ? 1.5 : 1); }
  slam() {
    const E = EFX[this.d.elem] || EFX.fogo;
    this.state = 'atk'; this.move = { f: 'atk0', dur: 14, act: [99, 99], box: [0, 0, 1, 1] }; this.t = 0; this.vx = 0;
    addFx(E.ground, this.x - 34, GROUND + 4, { sc: E.gs, life: 26, anchorBottom: 1, tint: E.tint, flip: true });
    addFx(E.ground, this.x + 34, GROUND + 4, { sc: E.gs, life: 26, anchorBottom: 1, tint: E.tint });
    burst(this.x, GROUND - 4, '#d8c8b0', 12, 3);
    hitEnemies([this.x - 80, GROUND - 60, 160, 60], this, { dmg: 18, kb: 3, up: -6, elem: 1, big: 1 }, new Set());
    shake(4, 10); sfx('big'); play('heavy', 1, 0.85);
  }
  shoot(kind) {
    const f = this.face, e = this.d.elem;
    if (kind === 'bolt') projs.push(new Proj(this, 'v_bolt2', this.x + f * 20, this.y - 44, f * 7, 0, { dmg: 10, sc: 0.45, life: 50, elem: e }));
    if (kind === 'boltdown') projs.push(new Proj(this, 'v_bolt2', this.x + f * 14, this.y - 30, f * 5, 4, { dmg: 9, sc: 0.4, life: 40, elem: e, rot: f * 0.65 }));
    if (kind === 'crystal') {
      const tx = this.x + f * 78;
      addFx('v_crys1', tx, GROUND, { sc: 0.7, life: 30, anchorBottom: 1 });
      hitEnemies([tx - 26, GROUND - 60, 52, 60], this, { dmg: 18, kb: 2, up: -5.5, elem: 1, big: 1 }, new Set());
      sfx('magic');
    }
    const E = EFX[e] || EFX.fogo;
    const gproj = (x, y, vx, vy, o) => projs.push(new Proj(this, E.proj, x, y, vx, vy, Object.assign({ sc: E.ps, elem: e, tint: E.tint }, o)));
    const gground = (tx, dmg, up, w = 52) => {
      addFx(E.ground, tx, GROUND + 2, { sc: E.gs, life: 28, anchorBottom: 1, tint: E.tint });
      hitEnemies([tx - w / 2, GROUND - 80, w, 80], this, { dmg, kb: 1.5, up, elem: 1, big: 1 }, new Set());
    };
    if (kind === 'g_orb') { gproj(this.x + f * 22, this.y - 44, f * 6.5, 0, { dmg: 10, life: 55 }); sfx('magic'); }
    if (kind === 'g_orbdown') gproj(this.x + f * 14, this.y - 30, f * 4.5, 4, { dmg: 9, life: 40, rot: f * 0.6 });
    if (kind === 'g_ground') { gground(this.x + f * 78, 17, -5.5); sfx('magic'); }
    if (kind === 'g_pillar') gground(this.x + f * 50, 12, -8.5, 44);
    if (kind === 'g_arrow' || kind === 'g_arrow3') {
      const n = kind === 'g_arrow3' ? 3 : 1;
      for (let i = 0; i < n; i++) projs.push(new Proj(this, 'v_beam_i', this.x + f * 20, this.y - 40 + (i - (n - 1) / 2) * 8, f * 9, (i - (n - 1) / 2) * 0.5,
        { dmg: n > 1 ? 9 : 8, sc: 0.22, life: 45, elem: e, kb: 1.5, tint: 'rgba(160,255,200,.5)' }));
      sfx('slash');
    }
    if (kind === 'g_arrowdown') projs.push(new Proj(this, 'v_beam_i', this.x + f * 10, this.y - 30, f * 6, 5, { dmg: 9, sc: 0.22, life: 40, elem: e, rot: f * 0.7, tint: 'rgba(160,255,200,.5)' }));
    if (kind === 'g_bomb' || kind === 'g_bigbomb' || kind === 'g_bombdown') {
      const big = kind === 'g_bigbomb';
      const p = new Proj(this, 'f_bomb', this.x + f * 16, this.y - 46, f * (big ? 3.2 : 4.2), kind === 'g_bombdown' ? 2 : -4.2,
        { dmg: 0, sc: big ? 1.3 : 0.9, life: 120, grav: 0.25, spin: f * 0.3, bomb: big ? 2 : 1 });
      projs.push(p); sfx('jump');
    }
    if (kind === 'pillar') {
      const tx = this.x + f * 50;
      addFx('v_spike_b', tx, GROUND, { sc: 0.6, life: 26, anchorBottom: 1 });
      hitEnemies([tx - 22, GROUND - 90, 44, 90], this, { dmg: 13, kb: 0.5, up: -8.5, elem: 1 }, new Set());
    }
  }
  cast(dur, at, fn) { this.castSfx = this.impactNext; this.impactNext = 0; this.state = 'cast'; this.t = 0; this.castDur = dur; this.castAt = at; this.castFn = fn; this.vx = 0; }
  meditate() {
    this.sp -= 40;
    this.cast(30, 6, () => {
      const h = Math.min(this.maxHp - this.hp, 35); this.hp += h;
      addFx('v_aura1', this.x, this.y + 4, { sc: 0.8, life: 40, anchorBottom: 1 });
      addFx('v_plus', this.x, this.y - 70, { sc: 0.45, life: 36, vy: -0.6 });
      pop(this.x, this.y - 84, '+' + h, '#7dff8a'); sfx('magic');
    });
  }
  special() {
    const d = this.d, f = this.face;
    this.sp -= d.special.cost; play('charge'); this.impactNext = 1;
    pop(this.x, this.y - 96, d.special.nome, ELEM[d.elem]);
    if (d.key === 'ren') this.cast(22, 6, () => {
      projs.push(new Proj(this, 'v_slash_f', this.x + f * 30, this.y - 46, f * 6.5, 0, { dmg: 22, sc: 0.55, life: 60, pierce: 1, elem: 'fogo', kb: 4, up: -2 }));
      sfx('big');
    });
    if (d.key === 'yuki') this.cast(24, 8, () => {
      projs.push(new Proj(this, 'v_beam_i', this.x + f * 40, this.y - 40, f * 9, 0, { dmg: 20, sc: 0.6, life: 45, pierce: 1, elem: 'gelo', kb: 2 }));
      sfx('magic');
    });
    if (d.fr) return this.specialGeneric();
    if (d.key === 'kuro') this.cast(22, 6, () => {
      projs.push(new Proj(this, 'v_dflame', this.x + f * 36, GROUND - 2, f * 4.2, 0, { dmg: 7, sc: 0.55, life: 70, pierce: 1, elem: 'sombra', multi: 10, anchorBottom: 1, kb: 1 }));
      sfx('big');
    });
  }
  ultimate() {
    const d = this.d, f = this.face;
    this.sp = 0; this.inv = 80; play('charge', 1.1, 0.85); this.impactNext = 1.3;
    showBanner(d.ult.nome, d.nome + ' — Golpe Máximo', ELEM[d.elem], 90);
    flashScreen = 10; flashColor = ELEM[d.elem]; sfx('ult'); hitstop = 6;
    addFx('v_circle', this.x, this.y + 6, { sc: 1, life: 50, anchorBottom: 1 });
    if (d.fr) return this.ultGeneric();
    if (d.key === 'ren') this.cast(40, 10, () => {
      for (let i = 0; i < 9; i++) {
        later(i * 6, () => {
          const tx = camX + 50 + i * 68 + rnd(-14, 14);
          const c = addFx('v_comet', tx - 120, -40, { sc: 0.9, life: 26, vx: 4.6, vy: 13.4, add: true });
          c.onEnd = () => {
            addFx('v_explo', tx, GROUND + 4, { sc: 0.8, life: 28, anchorBottom: 1 });
            hitEnemies([tx - 44, GROUND - 90, 88, 90], this, { dmg: 34, kb: 3, up: -6, elem: 1, big: 1, ult: 1 }, new Set());
            shake(4, 8); sfx('big');
          };
        });
      }
    });
    if (d.key === 'yuki') this.cast(46, 10, () => {
      addFx('v_moon_i', this.x, this.y - 120, { sc: 1.2, life: 70 });
      for (let i = 0; i < 6; i++) {
        later(8 + i * 7, () => {
          const tx = this.x + f * (60 + i * 80);
          addFx(i % 2 ? 'v_crys2' : 'v_crys3', tx, GROUND + 4, { sc: 0.9, life: 50, anchorBottom: 1 });
          hitEnemies([tx - 50, GROUND - 110, 100, 110], this, { dmg: 28, kb: 1, up: -7, elem: 1, freeze: 90, big: 1, ult: 1 }, new Set());
          shake(3, 6); sfx('magic');
        });
      }
    });
    if (d.key === 'kuro') this.cast(40, 10, () => {
      const startX = f > 0 ? camX - 120 : camX + W + 120;
      const dr = addFx('v_dragon', startX, this.y - 70, { sc: 1.5, life: 90, vx: f * 9, flip: f < 0, add: true });
      const seen = new Map();
      dr.onTick = () => {
        if (dr.t % 4) return;
        const box = [dr.x - 90, dr.y - 60, 180, 130];
        for (const e of game.enemies) {
          const n = seen.get(e) || 0;
          if (n < 4 && !e.dead && overlap(box, e.box())) {
            seen.set(e, n + 1);
            damageEnemy(e, this, { dmg: 14, kb: 2 * f, up: -4, elem: 1, ult: 1 }, f);
          }
        }
        if (dr.t % 12 === 0) addFx('v_dflame', dr.x, GROUND + 2, { sc: 0.4, life: 30, anchorBottom: 1 });
      };
      sfx('big'); shake(5, 30);
    });
  }
  specialGeneric() {
    const d = this.d, sp = d.special, f = this.face, e = d.elem, E = EFX[e] || EFX.fogo, col = ELEM[e];
    if (sp.kind === 'proj') this.cast(22, 6, () => {
      const big = e === 'vento';
      projs.push(new Proj(this, E.proj, this.x + f * 34, big ? GROUND : this.y - 44, f * (big ? 3.6 : 6.5), 0,
        { dmg: big ? 8 : 22, sc: E.ps * 1.6, life: big ? 80 : 60, pierce: 1, elem: e, kb: big ? 1 : 4, up: big ? -3 : -2, multi: big ? 8 : 0, anchorBottom: big ? 1 : 0, tint: E.tint }));
      sfx('big');
    });
    if (sp.kind === 'dash') this.cast(26, 4, () => {
      const set = new Set(); let n = 0;
      const tick = () => {
        if (++n > 12 || this.dead) return;
        this.x = clamp(this.x + f * 11, game.minX + 12, game.maxX - 12); this.inv = Math.max(this.inv, 4);
        addFx(this.frame(), this.x, this.y, { life: 12, flip: f < 0, add: false, ghost: 1 });
        hitEnemies([this.x - 30, this.y - 70, 60, 70], this, { dmg: 16, kb: 3 * f, up: -4, elem: 1, big: 1 }, set, f);
        later(1, tick);
      };
      tick(); sfx('slash');
      addFx(E.spark, this.x, this.y - 30, { sc: 0.5, life: 16 });
    });
    if (sp.kind === 'ground') this.cast(24, 8, () => {
      for (let i = 0; i < 3; i++) later(i * 6, () => {
        const tx = this.x + f * (50 + i * 44);
        addFx(E.ground, tx, GROUND + 2, { sc: E.gs * 1.2, life: 30, anchorBottom: 1, tint: E.tint });
        hitEnemies([tx - 28, GROUND - 90, 56, 90], this, { dmg: 16, kb: 2 * f, up: -6, elem: 1, big: 1 }, new Set(), f); shake(2, 5);
      });
      sfx('big');
    });
    if (sp.kind === 'heal') this.cast(30, 8, () => {
      for (const h of game.team) if (!h.dead) { const v = Math.min(h.maxHp - h.hp, 25); h.hp += v; }
      addFx('v_aura1', this.x, this.y + 4, { sc: 1, life: 44, anchorBottom: 1 });
      addFx('v_plus', this.x, this.y - 72, { sc: 0.5, life: 40, vy: -0.6 });
      pop(this.x, this.y - 90, '+25 equipe', '#7dff8a'); sfx('magic');
    });
    if (sp.kind === 'fury') this.cast(24, 6, () => {
      this.buff = 420; this.hp = Math.min(this.maxHp, this.hp + 12);
      addFx('v_burst_f', this.x, this.y - 40, { sc: 0.9, life: 24, tint: E.tint }); shake(4, 10);
      pop(this.x, this.y - 90, 'FÚRIA!', col); sfx('big');
    });
    if (sp.kind === 'spirits') this.cast(26, 8, () => {
      for (let i = 0; i < 3; i++) {
        const p = new Proj(this, E.proj, this.x, this.y - 60 - i * 12, f * 2, -1.5 + i, { dmg: 12, sc: E.ps, life: 150, elem: e, homing: 1, kb: 2 });
        projs.push(p);
      }
      sfx('magic');
    });
    if (sp.kind === 'bombs') this.cast(24, 8, () => {
      for (let i = 0; i < 3; i++) projs.push(new Proj(this, 'f_bomb', this.x + f * 16, this.y - 50, f * (2.6 + i * 1.3), -5, { dmg: 0, sc: 1, life: 120, grav: 0.25, spin: f * 0.3, bomb: 1 }));
      sfx('jump');
    });
  }
  ultGeneric() {
    const d = this.d, ul = d.ult, f = this.face, e = d.elem, E = EFX[e] || EFX.fogo, col = ELEM[e];
    const U = { dmg: 30, kb: 3, up: -6, elem: 1, big: 1, ult: 1, freeze: e === 'gelo' ? 80 : 0 };
    if (ul.kind === 'rain') this.cast(40, 10, () => {
      for (let i = 0; i < 12; i++) later(i * 4, () => {
        const tx = camX + 30 + ((i * 53) % 580) + rnd(-10, 10);
        if (ul.ground) {
          addFx(ul.sprite, tx, GROUND + 4, { sc: ul.sc, life: 22, anchorBottom: 1 });
          hitEnemies([tx - 30, GROUND - 120, 60, 120], this, U, new Set()); shake(2, 4); sfx('hit');
          return;
        }
        const c = addFx(ul.sprite, tx - 30, -30, { sc: ul.sc, life: 22, vx: 1.4, vy: 15, rot: ul.rot || 0, add: e !== 'alquimia' });
        c.onEnd = () => {
          addFx(E.ground, tx, GROUND + 4, { sc: E.gs, life: 24, anchorBottom: 1, tint: E.tint });
          hitEnemies([tx - 36, GROUND - 90, 72, 90], this, U, new Set()); shake(2, 4); sfx('hit');
        };
      });
    });
    if (ul.kind === 'wave') this.cast(44, 10, () => {
      for (let i = 0; i < 7; i++) later(i * 6, () => {
        const tx = this.x + f * (50 + i * 72);
        addFx(E.ground, tx, GROUND + 6, { sc: E.gs * 1.5, life: 34, anchorBottom: 1, tint: E.tint });
        hitEnemies([tx - 50, GROUND - 120, 100, 120], this, U, new Set()); shake(4, 6); sfx('big');
      });
    });
    if (ul.kind === 'beast') this.cast(40, 10, () => {
      const startX = f > 0 ? camX - 120 : camX + W + 120;
      const b = addFx(ul.sprite, startX, this.y - 60, { sc: ul.sc, life: 90, vx: f * 9, flip: f < 0, add: true, tint: ul.tint });
      const seen = new Map();
      b.onTick = () => {
        if (b.t % 4) return;
        const box = [b.x - 90, b.y - 70, 180, 140];
        for (const en of game.enemies) {
          const n = seen.get(en) || 0;
          if (n < 4 && !en.dead && overlap(box, en.box())) { seen.set(en, n + 1); damageEnemy(en, this, { dmg: 14, kb: 2 * f, up: -4, elem: 1, ult: 1 }, f); }
        }
      };
      shake(5, 30); sfx('big');
    });
    if (ul.kind === 'nova') this.cast(44, 14, () => {
      for (let i = 0; i < 3; i++) later(i * 8, () => {
        addFx(i === 1 ? 'v_circle' : E.ground, this.x, this.y + 6, { sc: 1.2 + i * 0.4, life: 36, anchorBottom: 1, tint: E.tint });
        hitEnemies([this.x - 170, this.y - 140, 340, 150], this, Object.assign({}, U, { dmg: 22 }), new Set()); shake(4, 8); sfx('big');
      });
      if (ul.heal) for (const h of game.team) if (!h.dead) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.4);
      flashScreen = 14; flashColor = col;
    });
  }
  drawExtras() {
    const col = ELEM[this.d.elem], X = this.x - camX;
    if (this.state === 'guard') {
      const fresh = this.guardT <= 10;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = fresh ? '#ffffff' : col; ctx.globalAlpha = fresh ? 0.9 : 0.55; ctx.lineWidth = fresh ? 4 : 3;
      const c = this.face > 0 ? 0 : Math.PI;
      ctx.beginPath(); ctx.arc(X + this.face * 4, this.y - 32, 30, c - 1.1, c + 1.1); ctx.stroke(); ctx.restore();
    }
    if (this.state === 'charge') {
      const lv = this.chargeT >= 70 ? 2 : this.chargeT >= 28 ? 1 : 0;
      spr('v_aura2', this.x, this.y + 6, { sc: 0.4 + lv * 0.12, alpha: 0.3 + lv * 0.25 + 0.1 * Math.sin(game.frame / 2), add: true, anchor: 1 });
      bar(X - 16, this.y - 84, 32, 3, Math.min(1, this.chargeT / 70), lv > 1 ? '#ffd24a' : col);
    }
    if (this.counter > 0 && (game.frame >> 2) % 2) spr('v_spark2', this.x, this.y - 70, { sc: 0.18, add: true, alpha: 0.8 });
  }
  draw() {
    let alpha = 1;
    if (this.inv > 0 && this.inv < 60 && !this.dead && (this.inv >> 2) % 2) alpha = 0.55;
    const ox = this.state === 'hurt' ? rnd(-1, 1) : 0;
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    const sw = 18 * (1 - clamp((GROUND - this.y) / 200, 0, 0.6));
    ctx.beginPath(); ctx.ellipse(this.x - camX, GROUND + 1, sw, 4, 0, 0, 7); ctx.fill();
    if (this.buff > 0) spr('v_aura2', this.x, this.y + 6, { sc: 0.55, alpha: 0.5 + 0.2 * Math.sin(game.frame / 5), add: true, anchor: 1 });
    this.drawExtras();
    if (!this.d.fr) {
      const gs = this.state === 'guard' ? 0.92 : 1, cx = this.state === 'charge' ? rnd(-0.6, 0.6) : 0;
      spr(this.frame(), this.x + ox + cx, this.y, { flip: this.face < 0, alpha, flash: this.flash / 8, sy: gs, sc: 1 }); return;
    }
    // animação procedural para heróis de poucas poses
    const f = this.face, a = this.anim;
    let rot = 0, sx = 1, sy = 1, dx = ox, dy = 0;
    if (this.state === 'idle') sy = 1 + Math.sin(a / 12) * 0.02;
    if (this.state === 'run') { dy = -Math.abs(Math.sin(a / 4)) * 2.5; rot = f * 0.07; sy = 1 - Math.abs(Math.sin(a / 4)) * 0.03; }
    if (this.air && this.state !== 'atk') { rot = f * clamp(this.vy * 0.04, -0.25, 0.3); sy = this.vy < 0 ? 1.05 : 0.97; }
    if (this.state === 'atk' && this.move) {
      const k = clamp(this.t / this.move.dur, 0, 1), punch = Math.sin(k * Math.PI);
      rot = f * (k < 0.25 ? -0.12 * (k / 0.25) : 0.2 * punch); dx += f * 6 * punch; sx = 1 + 0.05 * punch;
    }
    if (this.state === 'cast') { sy = 1.04 + Math.sin(a / 3) * 0.02; spr('v_circle', this.x, this.y + 4, { sc: 0.45, add: true, alpha: 0.7 }); }
    if (this.state === 'hurt') rot = -f * 0.3;
    if (this.state === 'dead') { rot = -f * 1.45; dy = -6; }
    if (this.state === 'dash') rot = f * 0.25;
    if (this.state === 'guard') { sy = 0.9; rot = -f * 0.06; }
    if (this.state === 'charge') { dx += rnd(-0.7, 0.7); sy = 0.95; rot = -f * 0.1; }
    spr(this.frame(), this.x + dx, this.y + dy, { flip: f < 0, alpha, flash: this.flash / 8, rot, sc: sx, sy });
    // rastro do golpe na cor do elemento
    const m = this.move;
    if (this.state === 'atk' && m && m.box && this.t >= m.act[0] - 1 && this.t <= m.act[1] + 2) {
      const k = (this.t - m.act[0] + 1) / (m.act[1] - m.act[0] + 3);
      const cx = this.x - camX + f * (m.box[0] + m.box[2] * 0.35), cy = this.y + m.box[1] + m.box[3] * 0.5, r = Math.max(m.box[2], m.box[3]) * 0.55;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const a0 = f > 0 ? -1.6 + k * 0.4 : Math.PI + 1.6 - k * 0.4, a1 = f > 0 ? a0 + 2.6 * Math.min(1, k * 2) : a0 - 2.6 * Math.min(1, k * 2);
      ctx.strokeStyle = ELEM[this.d.elem]; ctx.globalAlpha = 0.85 * (1 - k * 0.6); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------ projéteis
class Proj {
  constructor(owner, name, x, y, vx, vy, o) {
    Object.assign(this, { owner, name, x, y, vx, vy, t: 0, sc: 1, life: 60, pierce: 0, hitSet: new Set(), multi: 0 }, o);
    this.enemy = !(owner instanceof Hero);
  }
  update() {
    this.t++;
    if (this.homing && !this.enemy && this.t > 10) {
      let best = null, bd = 1e9;
      for (const e of game.enemies) { if (e.dead) continue; const dd = Math.abs(e.x - this.x) + Math.abs(e.y - 30 - this.y); if (dd < bd) { bd = dd; best = e; } }
      if (best) { const ax = best.x - this.x, ay = best.y - 30 * best.sc - this.y, L = Math.hypot(ax, ay) || 1;
        this.vx += ax / L * 0.5; this.vy += ay / L * 0.5; const v = Math.hypot(this.vx, this.vy); if (v > 5) { this.vx *= 5 / v; this.vy *= 5 / v; } }
    }
    if (this.spin) this.rot = (this.rot || 0) + this.spin;
    this.x += this.vx; this.y += this.vy;
    if (this.grav) this.vy += this.grav;
    if (this.bomb && (this.y >= GROUND - 6 || (this.t > 4 && game.enemies.some((e) => !e.dead && overlap([this.x - 8, this.y - 8, 16, 16], e.box()))))) {
      const r = this.bomb > 1 ? 70 : 44;
      addFx('v_explo', this.x, GROUND + 4, { sc: this.bomb > 1 ? 0.8 : 0.5, life: 24, anchorBottom: 1 });
      hitEnemies([this.x - r, this.y - r - 30, r * 2, r * 2 + 30], this.owner, { dmg: this.bomb > 1 ? 24 : 13, kb: 3, up: -5, elem: 1, big: 1 }, new Set());
      shake(this.bomb > 1 ? 4 : 2, 6); sfx('big'); this.dead = true; return;
    }
    if (this.y > GROUND && this.vy > 0 && !this.anchorBottom && !this.bomb) { this.dead = true; burst(this.x, GROUND, this.color || '#9cf', 6); }
    if (this.t > this.life || this.x < camX - 200 || this.x > camX + W + 200) this.dead = true;
    const m = META[this.name] || [0, 0, 20, 20, 10, 10];
    const w = this.r ? this.r * 2 : m[2] * this.sc * 0.8, h = this.r ? this.r * 2 : m[3] * this.sc * 0.8;
    const box = this.anchorBottom ? [this.x - w / 2, this.y - h, w, h] : [this.x - w / 2, this.y - h / 2, w, h];
    if (this.enemy) {
      const hr = game.hero;
      if (!hr.dead && overlap(box, hr.box())) {
        if (hr.hurt(this.dmg, Math.sign(this.vx) || 1, 2.5, -2)) {
          if (hr.lastParry === game.frame) { // aparar devolve o projétil
            this.enemy = false; this.owner = hr; this.vx = -this.vx * 1.6; this.vy = 0; this.t = 0; this.life = 70;
            this.dmg = Math.max(14, this.dmg); this.kb = 3; this.up = -3; this.hitSet = new Set(); this.pierce = 0;
          } else this.dead = true;
        }
      }
    } else if (!this.bomb) {
      if (this.multi && this.t % this.multi === 0) this.hitSet.clear();
      const ok = hitEnemies(box, this.owner, this, this.hitSet, Math.sign(this.vx) || 1);
      if (ok && !this.pierce) this.dead = true;
    }
  }
  draw() {
    if (this.r) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(this.x - camX, this.y, 1, this.x - camX, this.y, this.r * 2);
      g.addColorStop(0, '#fff'); g.addColorStop(0.35, this.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.x - camX, this.y, this.r * 2, 0, 7); ctx.fill(); ctx.restore();
      return;
    }
    const m = META[this.name];
    const yy = this.anchorBottom ? this.y - (m[3] - m[5]) * this.sc : this.y;
    spr(this.name, this.x, yy, { sc: this.sc, flip: this.vx < 0, add: !this.bomb, rot: this.rot, tint: this.tint, alpha: Math.min(1, (this.life - this.t) / 10) });
  }
}

// ------------------------------------------------------------ inimigos
const ETYPES = {
  ninja: { s: 'e_ninja', hp: 40, spd: 1.6, dmg: 8, range: 44, wind: 16, cd: 60, score: 100, gold: 2 },
  ronin: { s: 'e_ronin', hp: 70, spd: 1.1, dmg: 14, range: 56, wind: 26, cd: 80, score: 180, gold: 4, armor: 1 },
  oni_red: { s: 'e_oni_red', hp: 95, spd: 1.0, dmg: 16, range: 50, wind: 30, cd: 90, score: 220, gold: 5, charge: 1, armor: 1 },
  oni_purple: { s: 'e_oni_purple', hp: 60, spd: 0.9, dmg: 10, range: 220, wind: 34, cd: 110, score: 200, gold: 4, caster: '#c070ff' },
  imp: { s: 'e_imp', hp: 22, spd: 2.2, dmg: 12, range: 22, wind: 30, cd: 50, score: 80, gold: 1, fly: 1, bomb: 1 },
  ghost: { s: 'e_ghost', hp: 35, spd: 1.2, dmg: 9, range: 30, wind: 20, cd: 70, score: 140, gold: 3, fly: 1, phase: 1 },
  kitsune: { s: 'e_kitsune', hp: 65, spd: 1.4, dmg: 11, range: 200, wind: 26, cd: 90, score: 240, gold: 5, caster: '#ff8a3a', blink: 1 },
  // chefes
  ronin_boss: { s: 'e_ronin', hp: 520, spd: 1.5, dmg: 18, range: 64, wind: 22, cd: 60, score: 2000, gold: 40, boss: 'Kagero, o Ronin Errante', sc: 1.35, armor: 3, tint: 'rgba(255,60,40,.18)' },
  shadow: { s: 'e_shadow', hp: 680, spd: 1.6, dmg: 16, range: 60, wind: 22, cd: 60, score: 3000, gold: 60, boss: 'Umbra, a Sombra Faminta', sc: 1.4, armor: 3 },
  // ---- pack Universo: monstros (sprites pequenos, desenhados ampliados)
  slime_g: { s: 'm_slime_g', sc: 1.4, hp: 30, spd: 1.3, dmg: 7, range: 30, wind: 14, cd: 50, score: 60, gold: 1, hop: 1 },
  slime_b: { s: 'm_slime_b', sc: 1.4, hp: 40, spd: 1.2, dmg: 8, range: 30, wind: 14, cd: 55, score: 70, gold: 1, hop: 1, chill: 1 },
  slime_p: { s: 'm_slime_p', sc: 1.6, hp: 60, spd: 1.0, dmg: 9, range: 34, wind: 16, cd: 60, score: 90, gold: 2, hop: 1, split: 'slime_g' },
  goblin: { s: 'm_goblin', sc: 1.3, hp: 45, spd: 1.8, dmg: 9, range: 44, wind: 15, cd: 55, score: 110, gold: 2 },
  mush: { s: 'm_mush', sc: 1.3, hp: 30, spd: 1.5, dmg: 16, range: 24, wind: 26, cd: 40, score: 90, gold: 1, bomb: 1 },
  monk: { s: 'm_monk', sc: 1.15, hp: 120, spd: 0.9, dmg: 17, range: 54, wind: 28, cd: 85, score: 260, gold: 5, armor: 1, charge: 1 },
  oni_g: { s: 'm_oni_g', sc: 1.25, hp: 120, spd: 1.0, dmg: 18, range: 54, wind: 26, cd: 80, score: 260, gold: 5, armor: 1 },
  skel: { s: 'm_skel', sc: 1.35, hp: 45, spd: 1.0, dmg: 9, range: 210, wind: 28, cd: 90, score: 140, gold: 2, caster: '#e8ecff' },
  skel_y: { s: 'm_skel_y', sc: 1.3, hp: 55, spd: 1.4, dmg: 10, range: 46, wind: 18, cd: 60, score: 140, gold: 2 },
  zombie: { s: 'm_zombie', sc: 1.35, hp: 130, spd: 0.6, dmg: 15, range: 46, wind: 30, cd: 80, score: 180, gold: 3 },
  knight_w: { s: 'm_knight_w', sc: 1.15, hp: 150, spd: 1.0, dmg: 18, range: 60, wind: 24, cd: 75, score: 320, gold: 6, armor: 2 },
  knight_b: { s: 'm_knight_b', sc: 1.2, hp: 170, spd: 1.1, dmg: 19, range: 58, wind: 26, cd: 80, score: 340, gold: 6, armor: 2, charge: 1 },
  skull_k: { s: 'm_skull_k', sc: 1.25, hp: 130, spd: 1.1, dmg: 17, range: 56, wind: 22, cd: 70, score: 300, gold: 5, armor: 2 },
  wisp: { s: 'm_wisp', sc: 1.1, hp: 40, spd: 1.2, dmg: 10, range: 200, wind: 26, cd: 95, score: 150, gold: 3, fly: 1, phase: 1, caster: '#7dff8a' },
  cult: { s: 'm_cult', sc: 1.2, hp: 75, spd: 1.0, dmg: 12, range: 220, wind: 28, cd: 90, score: 230, gold: 4, caster: '#c070ff', blink: 1 },
  fire: { s: 'm_fire', sc: 1.0, hp: 45, spd: 1.3, dmg: 11, range: 200, wind: 24, cd: 85, score: 160, gold: 3, fly: 1, caster: '#ff8a3a' },
  demon: { s: 'm_demon', sc: 1.35, hp: 120, spd: 1.2, dmg: 18, range: 52, wind: 24, cd: 75, score: 280, gold: 5, charge: 1, armor: 1 },
  imp_p: { s: 'm_imp_p', sc: 1.15, hp: 85, spd: 1.2, dmg: 13, range: 210, wind: 24, cd: 85, score: 260, gold: 5, caster: '#ff60ff', blink: 1 },
  wyvern: { s: 'm_wyvern', sc: 1.0, hp: 70, spd: 1.6, dmg: 14, range: 120, wind: 22, cd: 70, score: 240, gold: 4, fly: 1, charge: 1 },
  eye: { s: 'm_eye', sc: 1.0, hp: 55, spd: 1.0, dmg: 11, range: 220, wind: 26, cd: 80, score: 180, gold: 3, fly: 1, caster: '#ff5050' },
  eye_t: { s: 'm_eye_t', sc: 1.1, hp: 95, spd: 0.8, dmg: 13, range: 230, wind: 28, cd: 85, score: 240, gold: 4, caster: '#ff70a0' },
  troll: { s: 'm_troll', sc: 1.45, hp: 160, spd: 0.9, dmg: 18, range: 54, wind: 28, cd: 85, score: 300, gold: 5, regen: 1, armor: 1 },
  wolf: { s: 'm_wolf', sc: 1.15, hp: 60, spd: 2.4, dmg: 12, range: 40, wind: 14, cd: 55, score: 150, gold: 3, charge: 1 },
  beast: { s: 'm_beast', sc: 1.2, hp: 95, spd: 1.4, dmg: 14, range: 46, wind: 20, cd: 65, score: 200, gold: 4, charge: 1 },
  golem_w: { s: 'm_golem_w', sc: 1.1, hp: 210, spd: 0.7, dmg: 20, range: 62, wind: 32, cd: 90, score: 360, gold: 6, armor: 3 },
  golem_d: { s: 'm_golem_d', sc: 1.2, hp: 190, spd: 0.8, dmg: 19, range: 60, wind: 30, cd: 85, score: 340, gold: 6, armor: 3 },
  // elites (meio-chefes com barra própria)
  golem_y: { s: 'm_golem_y', sc: 1.0, hp: 420, spd: 0.8, dmg: 22, range: 76, wind: 30, cd: 75, score: 900, gold: 15, armor: 3, elite: 1, moves: { smash: 3, stomp: 2 } },
  bat_g: { s: 'm_bat_g', sc: 1.05, hp: 400, spd: 1.2, dmg: 20, range: 70, wind: 26, cd: 70, score: 900, gold: 15, armor: 3, elite: 1, ranged: 260, moves: { smash: 2, dash: 2 } },
  dragon_s: { s: 'm_dragon_s', sc: 1.0, hp: 360, spd: 1.3, dmg: 18, range: 70, wind: 26, cd: 75, score: 900, gold: 15, fly: 1, elite: 1, ranged: 280, caster: '#c070ff', moves: { breath: 2, volley: 2, dash: 1 } },
  // ---- chefes do pack Universo
  golem_boss: { s: 'b_golem', sc: 1.15, hp: 1500, spd: 0.8, dmg: 26, range: 90, ranged: 300, wind: 32, cd: 65, score: 6000, gold: 110, boss: 'Colosso de Pedra Ancestral', armor: 5, summon: ['golem_w', 1], moves: { smash: 3, stomp: 3, meteor: 2, summon: 1 }, rock: 1 },
  lich: { s: 'b_lich', sc: 1.0, hp: 1300, spd: 1.0, dmg: 20, range: 70, ranged: 320, wind: 28, cd: 60, score: 6500, gold: 120, boss: 'Lich do Véu Eterno', armor: 4, fly: 1, caster: '#c070ff', summon: ['skel', 2], moves: { volley: 3, pillars: 2, blink: 2, summon: 1 } },
  shogun: { s: 'b_shogun', sc: 1.0, hp: 1800, spd: 1.4, dmg: 24, range: 80, ranged: 300, wind: 24, cd: 55, score: 8000, gold: 140, boss: 'Shogun Kurogane', armor: 5, summon: ['knight_b', 2], moves: { triple: 3, dash: 3, wave: 2, summon: 1 } },
  demon_boss: { s: 'b_demon', sc: 1.1, hp: 1600, spd: 1.3, dmg: 22, range: 80, ranged: 320, wind: 26, cd: 55, score: 8000, gold: 140, boss: 'Asmor, Demônio Alado', armor: 4, fly: 1, caster: '#ff6a3a', summon: ['imp', 3], moves: { dash: 3, meteor: 3, volley: 2, summon: 1 } },
  dragon_boss: { s: 'b_dragon', sc: 1.15, hp: 2400, spd: 1.1, dmg: 26, range: 90, ranged: 340, wind: 28, cd: 55, score: 12000, gold: 200, boss: 'Dragão Lunar', armor: 6, fly: 1, caster: '#b080ff', summon: ['wyvern', 2], moves: { breath: 3, meteor: 2, pillars: 2, dash: 2, summon: 1 } },
  // ---- pacote de expansão
  golem_g: { s: 'm_golem_g', sc: 1.0, hp: 440, spd: 0.8, dmg: 22, range: 70, wind: 30, cd: 75, score: 950, gold: 16, armor: 3, elite: 1, moves: { smash: 3, stomp: 2 } },
  turtle: { s: 'm_turtle', sc: 0.9, hp: 260, spd: 0.5, dmg: 18, range: 70, wind: 34, cd: 90, score: 500, gold: 8, armor: 4, charge: 1 },
  gargoyle: { s: 'b_gargoyle', sc: 0.95, hp: 520, spd: 1.3, dmg: 21, range: 80, ranged: 280, wind: 24, cd: 60, score: 1500, gold: 25, armor: 3, elite: 1, summon: ['imp', 2], moves: { smash: 3, dash: 3, summon: 1 } },
  wyvern_boss: { s: 'b_wyvern', sc: 1.0, hp: 1400, spd: 1.4, dmg: 22, range: 80, ranged: 330, wind: 24, cd: 55, score: 8000, gold: 140, boss: 'Wyvern Escarlate', armor: 4, fly: 1, caster: '#ff6a3a', summon: ['fire', 2], moves: { breath: 3, dash: 3, meteor: 2, summon: 1 } },
  serpent: { s: 'b_serpent', sc: 1.25, hp: 2600, spd: 0.9, dmg: 26, range: 90, ranged: 340, wind: 28, cd: 55, score: 14000, gold: 220, boss: 'Mizuchi, Serpente do Lago', armor: 6, caster: '#6fd0ff', summon: ['slime_b', 3], moves: { wave: 3, volley: 3, pillars: 2, smash: 2, summon: 1 } },
  ogre: { s: 'e_ogre', hp: 1100, spd: 0.9, dmg: 24, range: 80, wind: 34, cd: 70, score: 5000, gold: 100, boss: 'Gorramu, Ogro do Véu', sc: 1.35, armor: 5 },
};
class Enemy {
  constructor(type, x, o = {}) {
    const T = ETYPES[type]; this.T = T; this.type = type;
    const D = DIFF();
    this.maxHp = Math.round(T.hp * D.hp * (1 + game.level * 0.06) * (o.hpMul || 1)); this.hp = this.maxHp;
    this.x = x; this.y = T.fly ? GROUND - (T.boss || T.elite ? 26 : type === 'imp' || type === 'wyvern' ? rnd(50, 70) : rnd(14, 28)) : GROUND; this.baseY = this.y;
    this.vx = 0; this.vy = 0; this.face = -1; this.t = 0; this.state = 'enter'; this.st = 0; this.anim = rnd(0, 100);
    this.cd = rnd(30, 80); this.flash = 0; this.stun = 0; this.air = false; this.bounced = false;
    this.sc = T.sc || 1; this.dead = false; this.fade = 1; this.burn = 0; this.poison = 0; this.freeze = 0;
    this.phase2 = false; this.spawnT = 24; this.juggle = 0;
  }
  box() {
    const m = META[this.T.s];
    const w = m[2] * this.sc * 0.6, h = m[3] * this.sc * 0.85;
    return [this.x - w / 2, this.y - h, w, h];
  }
  update() {
    const T = this.T, hr = game.hero;
    this.t++; this.anim++; if (this.flash > 0) this.flash--;
    if (this.spawnT > 0) { this.spawnT--; }
    // DoTs
    if (this.burn > 0) { this.burn--; if (this.burn % 20 === 0) this.tick(3, '#ff8a3a'); if (this.t % 5 === 0) parts.push({ x: this.x + rnd(-8, 8), y: this.y - rnd(10, 50), vx: 0, vy: -1, t: 0, life: 16, c: '#ff9a3a', g: -0.02, sz: 2 }); }
    if (this.poison > 0) { this.poison--; if (this.poison % 24 === 0) this.tick(3, '#c070ff'); if (this.t % 6 === 0) parts.push({ x: this.x + rnd(-8, 8), y: this.y - rnd(10, 50), vx: 0, vy: -0.6, t: 0, life: 20, c: '#b06bff', g: -0.01, sz: 2 }); }
    if (this.dead) {
      this.vy += 0.3; this.y = Math.min(GROUND, this.y + this.vy); this.x += this.vx; this.vx *= 0.94;
      this.fade -= 0.02; return;
    }
    if (this.freeze > 0) { this.freeze--; if (!this.air) return; }
    // física do arremesso
    if (this.air) {
      this.vy += T.fly && !this.juggle ? 0.12 : 0.3; this.y += this.vy; this.x += this.vx; this.vx *= 0.98;
      if (this.y >= GROUND) {
        this.y = GROUND;
        if (!this.bounced && this.vy > 3) { this.vy = -this.vy * 0.35; this.bounced = true; shake(1, 3); burst(this.x, GROUND, '#a89', 4, 1.5); }
        else { this.air = false; this.vy = 0; this.state = 'down'; this.st = T.boss ? 20 : 34; this.juggle = 0; }
      }
      this.x = clamp(this.x, game.minX + 6, game.maxX - 6);
      return;
    }
    if (this.stun > 0) { this.stun--; this.x += this.vx; this.vx *= 0.85; this.x = clamp(this.x, game.minX + 6, game.maxX - 6); return; }
    if (this.state === 'down') { if (--this.st <= 0) { this.state = 'walk'; if (T.fly) { this.y = GROUND; this.state = 'rise'; } } return; }
    if (this.state === 'rise') { this.y -= 2; if (this.y <= this.baseY) { this.y = this.baseY; this.state = 'walk'; } return; }
    if (T.boss && !this.phase2 && this.hp < this.maxHp / 2) {
      this.phase2 = true; showBanner('FÚRIA!', T.boss, '#ff5050', 80); this.cd = 20;
      flashScreen = 8; flashColor = '#ff3030'; shake(6, 20);
    }
    const dx = hr.x - this.x, adx = Math.abs(dx);
    if (this.state === 'enter') { this.state = 'walk'; }
    if (T.regen && this.t % 30 === 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 3);
    if (this.state === 'walk') {
      this.face = dx < 0 ? -1 : 1;
      if (T.hop && Math.sin(this.anim / 8) < 0) { if (this.cd > 0) this.cd--; return; }
      if (this.cd > 0) this.cd--;
      const spd = T.spd * (this.phase2 ? 1.35 : 1);
      if (T.fly) this.y = this.baseY + Math.sin(this.anim / 14) * 8;
      if (T.caster && adx < 90) this.x -= this.face * spd * 0.8;             // mantém distância
      else if (adx > T.range * 0.8 && !(T.fly && T.boss && adx < 160)) this.x += this.face * spd;
      else if (game.enemies.length > 2) this.x += Math.sin(this.anim / 30 + this.t) * 0.3;
      if (this.cd <= 0 && (adx < T.range + 10 || (T.ranged && adx < T.ranged)) && !hr.dead) { this.state = 'wind'; this.st = Math.round(T.wind * DIFF().wind * (this.phase2 ? 0.7 : 1)); this.pickAttack(adx); }
      this.x = clamp(this.x, game.minX + 6, game.maxX - 6);
    } else if (this.state === 'wind') {
      if (--this.st <= 0) { this.state = 'attack'; this.st = 0; this.atk(); }
    } else if (this.state === 'attack') {
      this.st++;
      if (this.atkUpdate) this.atkUpdate();
      if (this.st > (this.atkDur || 20)) { this.state = 'walk'; this.cd = T.cd * DIFF().cd * (this.phase2 ? 0.6 : 1) * rnd(0.8, 1.3); this.atkUpdate = null; this.vx = 0; }
    }
  }
  tick(d, c) { this.hp -= d; pop(this.x, this.y - 60, d, c); if (this.hp <= 0) this.die(1); }
  pickAttack(adx) {
    const T = this.T;
    this.move = 'basic';
    if (this.type === 'ronin_boss') this.move = adx > 80 || Math.random() < 0.35 ? 'dash' : 'triple';
    if (this.type === 'shadow') this.move = Math.random() < (this.phase2 ? 0.45 : 0.3) ? 'pillars' : Math.random() < 0.5 ? 'blink' : 'basic';
    if (this.type === 'ogre') this.move = Math.random() < 0.35 ? 'stomp' : (Math.random() < (this.phase2 ? 0.3 : 0.15) && game.enemies.length < 5) ? 'summon' : 'smash';
    if (T.moves) {
      const MELEE = { smash: 1, triple: 1, basic: 1 };
      const opts = Object.entries(T.moves).filter(([k]) => (!MELEE[k] || adx < T.range + 40) && (k !== 'summon' || game.enemies.filter((e) => !e.dead).length < 5));
      let tot = opts.reduce((a, o) => a + o[1], 0), r = Math.random() * tot;
      for (const [k, w] of opts) { if ((r -= w) <= 0) { this.move = k; break; } }
      if (!opts.length) this.move = 'dash';
    }
    if (T.charge && adx > 60 && Math.random() < 0.5) this.move = 'charge';
    if (this.move === 'dash' || this.move === 'charge') this.st += 10;
  }
  atk() {
    const T = this.T, hr = game.hero, f = this.face, mv = this.move;
    const dmg = T.dmg * DIFF().dmg;
    const melee = (w, h, d = dmg, kb = 3, up = -2) => {
      const bx = f > 0 ? this.x : this.x - w;
      const b = [bx, this.y - h, w, h];
      enemySwing(this, b);
      if (overlap(b, hr.box())) hr.hurt(d, f, kb, up);
    };
    this.atkDur = 22;
    if (T.caster && !T.moves) {
      if (this.type === 'kitsune' && Math.random() < 0.4) { // teleporte
        this.x = clamp(hr.x - f * 150, game.minX + 20, game.maxX - 20); burst(this.x, this.y - 30, '#ffb070', 10);
        return;
      }
      const p = new Proj(this, null, this.x + f * 16, this.y - 40, f * 3.6, 0, { dmg, r: 7, color: T.caster, life: 120 });
      if (this.type === 'kitsune') { p.name = 'v_flame'; p.sc = 0.32; p.r = 0; p.vy = 0; }
      projs.push(p); sfx('magic'); return;
    }
    if (T.bomb) { // diabrete: mergulha e explode
      this.atkDur = 30; this.vx = f * 3;
      this.atkUpdate = () => {
        this.x += this.vx; this.y = Math.min(GROUND - 10, this.y + 3);
        if (overlap(this.box(), hr.box()) || this.st > 28) {
          addFx('v_burst_f', this.x, this.y - 10, { sc: 0.45, life: 18 });
          if (Math.hypot(hr.x - this.x, hr.y - 30 - this.y) < 50) hr.hurt(dmg, f, 3, -3);
          this.hp = 0; this.die(0); sfx('big');
        }
      };
      return;
    }
    if (mv === 'basic') {
      if (this.type === 'shadow') { melee(90, 80, dmg, 4, -3); addFx('v_dflame', this.x + f * 50, GROUND, { sc: 0.5, life: 22, anchorBottom: 1, flip: f < 0 }); }
      else melee(T.range + 10, Math.max(60, META[T.s][3] * this.sc * 0.8));
      sfx('slash');
    }
    if (mv === 'charge' || mv === 'dash') {
      this.atkDur = mv === 'dash' ? 28 : 34; this.vx = f * (mv === 'dash' ? 8 : 5.2); const hitOnce = new Set();
      this.atkUpdate = () => {
        this.x = clamp(this.x + this.vx, game.minX + 6, game.maxX - 6); this.vx *= 0.97;
        if (T.fly) this.y += ((this.st < this.atkDur - 8 ? GROUND - 6 : this.baseY) - this.y) * 0.25;
        if (this.st % 3 === 0) addFx(this.T.s, this.x, this.y, { life: 10, flip: this.face > 0, add: false, ghost: 1, sc: this.sc });
        if (!hitOnce.size && overlap(this.box(), hr.box())) { hitOnce.add(1); hr.hurt(dmg * 1.2, f, 5, -4); }
      };
      sfx('slash');
    }
    if (mv === 'triple') {
      this.atkDur = 40;
      this.atkUpdate = () => { if (this.st === 1 || this.st === 14 || this.st === 27) { this.x += f * 10; melee(84, 80, dmg * 0.7, 2, -1); sfx('slash'); } };
    }
    if (mv === 'blink') {
      this.x = clamp(hr.x - hr.face * 50, game.minX + 20, game.maxX - 20); this.face = hr.x < this.x ? -1 : 1;
      burst(this.x, this.y - 40, '#8040c0', 14, 3); this.state = 'wind'; this.st = 16; this.move = 'basic';
    }
    if (mv === 'pillars') {
      this.atkDur = 60;
      const xs = [hr.x, hr.x + rnd(60, 120), hr.x - rnd(60, 120)].concat(this.phase2 ? [hr.x + rnd(160, 220), hr.x - rnd(160, 220)] : []);
      for (const px of xs) hazard(px, 46, 40, () => {
        addFx('v_pillars', px, GROUND + 4, { sc: 0.55, life: 30, anchorBottom: 1, add: true });
        if (Math.abs(hr.x - px) < 34 && hr.y > GROUND - 80) hr.hurt(dmg, hr.x < px ? -1 : 1, 3, -5);
      }, '#b060ff');
    }
    if (mv === 'smash') { this.atkDur = 26; melee(110, 100, dmg, 6, -5); shake(5, 10); burst(this.x + f * 70, GROUND, '#c9a27a', 12, 3); sfx('big'); }
    if (mv === 'stomp') {
      this.atkDur = 50; shake(7, 14); sfx('big');
      for (const dir of [-1, 1]) {
        const p = new Proj(this, 'v_crys1', this.x + dir * 40, GROUND + 2, dir * 4.2, 0, { dmg: dmg * 0.8, sc: 0.35, life: 80, anchorBottom: 1, tint: '#c98a4a' });
        p.r = 0; projs.push(p);
      }
    }
    if (mv === 'summon') {
      this.atkDur = 30;
      const [st, n] = T.summon || ['imp', 2];
      showBanner('Reforços!', '', '#ff8060', 50);
      addFx('v_summon', this.x, this.y - 40, { sc: 0.7, life: 40 });
      for (let i = 0; i < n; i++) game.enemies.push(new Enemy(st, clamp(this.x + (i % 2 ? 70 : -70) * (1 + (i >> 1)), game.minX + 20, game.maxX - 20)));
    }
    if (mv === 'volley') {
      this.atkDur = 34; sfx('magic');
      const n = this.phase2 ? 5 : 3, top = this.y - META[T.s][3] * this.sc * 0.6;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.22;
        projs.push(new Proj(this, null, this.x + f * 30, top, f * 3.4 * Math.cos(a), 3.4 * Math.sin(a) + 0.6, { dmg: dmg * 0.7, r: 7, color: T.caster || '#c070ff', life: 140 }));
      }
    }
    if (mv === 'meteor') {
      this.atkDur = 50;
      const xs = [hr.x, hr.x + rnd(70, 130), hr.x - rnd(70, 130)].concat(this.phase2 ? [hr.x + rnd(170, 230)] : []);
      xs.forEach((px, i) => hazard(px, 44, 46 + i * 8, () => {
        addFx(T.rock ? 'v_burst_b' : 'v_explo', px, GROUND + 4, { sc: T.rock ? 0.5 : 0.7, life: 26, anchorBottom: 1 });
        if (T.rock) burst(px, GROUND - 10, '#b89a6a', 14, 4);
        shake(3, 6); sfx('big');
        if (Math.abs(hr.x - px) < 36 && hr.y > GROUND - 90) hr.hurt(dmg, hr.x < px ? -1 : 1, 3, -5);
      }, T.rock ? '#c9a27a' : '#ff6a3a'));
    }
    if (mv === 'breath') {
      this.atkDur = 44;
      const top = this.y - META[T.s][3] * this.sc * 0.62;
      this.atkUpdate = () => {
        if (this.st === 2 || this.st === 14 || this.st === 26) {
          projs.push(new Proj(this, 'v_beam_f', this.x + f * 50, top, f * 6.5, 1.1, { dmg: dmg * 0.6, sc: 0.6, life: 70, rot: f * 0.17 }));
          sfx('big'); shake(2, 4);
        }
      };
    }
    if (mv === 'wave') {
      this.atkDur = 30; sfx('slash'); shake(3, 6);
      for (const dir of this.phase2 ? [-1, 1] : [f]) {
        const p = new Proj(this, 'v_dflame', this.x + dir * 40, GROUND + 2, dir * 4.6, 0, { dmg: dmg * 0.8, sc: 0.5, life: 90, anchorBottom: 1 });
        projs.push(p);
      }
    }
  }
  die(fromDot) {
    if (this.dead) return;
    this.dead = true; this.vx = this.face * -2; this.vy = -4;
    play('defeat', this.T.boss ? 1.4 : 1, this.T.boss ? 0.75 : undefined);
    game.kills++; stat('kills'); if (this.T.boss) stat('bosses'); game.score += this.T.score * (1 + Math.min(game.combo, 50) / 50 | 0);
    const T = this.T;
    for (let i = 0; i < T.gold; i++) items.push(new Item('coin', this.x + rnd(-10, 10), this.y - 30, rnd(-2, 2), rnd(-5, -3)));
    const r = Math.random();
    if (T.split) for (let i = 0; i < 2; i++) { const c = new Enemy(T.split, this.x + (i ? 16 : -16)); c.spawnT = 0; c.air = true; c.vy = -4; c.vx = i ? 2 : -2; game.enemies.push(c); }
    if (T.boss) { items.push(new Item('chest', this.x, this.y - 30, 0, -4)); }
    else if (T.elite) { items.push(new Item(pick(['pot_r', 'star', 'scroll']), this.x, this.y - 30, 0, -5)); }
    else if (r < 0.08) items.push(new Item('heart', this.x, this.y - 30, 0, -4));
    else if (r < 0.13) items.push(new Item('pot_b', this.x, this.y - 30, 0, -4));
    else if (r < 0.16) items.push(new Item('gem_b', this.x, this.y - 30, 0, -4));
    burst(this.x, this.y - 30, '#ffffff', 12, 3);
    if (T.boss || T.elite) { hitstop = 16; shake(8, 30); flashScreen = 14; flashColor = '#fff'; sfx('big'); }
  }
  draw() {
    if (this.fade <= 0) return;
    const T = this.T;
    let sx = this.sc, sy = this.sc, rot = 0, ox = 0;
    if (this.spawnT > 0) { sy *= 1 - this.spawnT / 24; }
    if (T.hop && this.state === 'walk') { const h = Math.max(0, Math.sin(this.anim / 8)); ox = 0; sy *= 1 + h * 0.15; sx *= 1 - h * 0.08; }
    else if (this.state === 'walk' && !T.fly) { const b = Math.abs(Math.sin(this.anim / 6)); sy *= 1 - b * 0.04; sx *= 1 + b * 0.02; rot = Math.sin(this.anim / 6) * 0.04; }
    if (this.state === 'wind') { ox = rnd(-1.5, 1.5); rot = -0.12 * this.face; sy *= 0.96; }
    if (this.state === 'attack') { rot = 0.18 * this.face; sx *= 1.06; }
    if (this.stun > 0) { rot = -0.1 * this.face; }
    if (this.air) rot = -this.face * (0.4 + this.vy * 0.05);
    if (this.state === 'down') { rot = -this.face * 1.4; }
    if (this.dead) rot = -this.face * Math.min(1.5, (1 - this.fade) * 6);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(this.x - camX, GROUND + 1, 16 * this.sc, 4, 0, 0, 7); ctx.fill();
    // ninguém olha para trás: sprites originais olham para a direita
    const o = { flip: this.face < 0, sc: sx, sy, rot, alpha: this.fade * (T.phase && this.state === 'walk' ? 0.65 + 0.3 * Math.sin(this.anim / 10) : 1), flash: this.flash / 6 };
    if (this.freeze > 0) o.tint = 'rgba(140,210,255,.55)';
    else if (T.tint) o.tint = T.tint;
    if (this.phase2) o.tint = 'rgba(255,40,40,' + (0.15 + 0.1 * Math.sin(this.anim / 4)) + ')';
    spr(T.s, this.x + ox, this.y, o);
    if (this.state === 'wind') {
      ctx.fillStyle = '#ff4040'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
      const m = META[T.s];
      ctx.fillText('!', this.x - camX, this.y - m[3] * this.sc - 4);
    }
    if (!T.boss && this.hp < this.maxHp && !this.dead) {
      const m = META[T.s], w = 30, y = this.y - m[3] * this.sc - 8;
      ctx.fillStyle = '#000a'; ctx.fillRect(this.x - camX - w / 2 - 1, y - 1, w + 2, 4);
      ctx.fillStyle = '#ff5050'; ctx.fillRect(this.x - camX - w / 2, y, w * clamp(this.hp / this.maxHp, 0, 1), 2);
    }
  }
}
let swings = [];
function enemySwing(e, b) { swings.push({ b, t: 0, f: e.face }); }

let hazards = [];
function hazard(x, w, delay, fn, color) { hazards.push({ x, w, t: 0, delay, fn, color }); }
let timers = [];
function later(n, fn) { timers.push({ n, fn }); }

function overlap(a, b) { return a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1]; }
Hero.prototype.box = function () { return [this.x - 10, this.y - 56, 20, 56]; };

function hitEnemies(box, hero, m, set, dirOverride) {
  let any = false;
  for (const e of game.enemies) {
    if (e.dead || set.has(e) || e.spawnT > 10) continue;
    if (!overlap(box, e.box())) continue;
    set.add(e); any = true;
    const dir = dirOverride || (e.x >= hero.x ? 1 : -1);
    damageEnemy(e, hero, m, dir);
  }
  for (const p of props) {
    if (p.broken || !p.breakable || set.has(p)) continue;
    if (overlap(box, [p.x - 14, GROUND - 40, 28, 40])) { set.add(p); breakProp(p); any = true; }
  }
  return any;
}
function damageEnemy(e, hero, m, dir) {
  const el = hero.d.elem;
  const crit = Math.random() < (el === 'petala' ? 0.22 : 0.08);
  let dmg = Math.round((m.dmg || 0) * hero.power() * (crit ? 1.8 : 1) * rnd(0.92, 1.08));
  if (el === 'terra' && e.T.armor) dmg = Math.round(dmg * 1.3);
  if (e.T.armor && !m.ult && e.state === 'attack' && el !== 'espirito') dmg = Math.round(dmg * 0.8);
  if ((el === 'oni' || el === 'sangue') && !hero.dead) hero.hp = Math.min(hero.maxHp, hero.hp + (el === 'sangue' ? 2 : 1));
  if (el === 'luz' && !hero.dead && Math.random() < 0.3) hero.hp = Math.min(hero.maxHp, hero.hp + 1);
  e.hp -= dmg; e.flash = 6;
  pop(e.x + rnd(-6, 6), e.y - META[e.T.s][3] * e.sc - 4, dmg + (crit ? '!' : ''), crit ? '#ffd24a' : '#ffffff', crit || dmg > 25);
  game.combo++; game.comboT = 120; game.maxCombo = Math.max(game.maxCombo, game.combo); statMax('combo', game.combo);
  hero.sp = Math.min(100, hero.sp + (m.ult ? 0 : 3));
  const sparkName = (EFX[el] || EFX.fogo).spark;
  addFx(sparkName, e.x - dir * 4, e.y - 34 * e.sc, { sc: m.big ? 0.42 : 0.28, life: 12, rot: rnd(-1, 1) });
  if (m.elem || m.ult) {
    if (el === 'fogo') e.burn = 120;
    if (el === 'sombra') e.poison = 150;
    if (el === 'gelo' && m.freeze) e.freeze = m.freeze;
    else if (el === 'gelo' && !e.T.boss && Math.random() < 0.3) e.freeze = 40;
    if (el === 'fatuo' || el === 'dragao') e.burn = 120;
    if (el === 'alquimia') e.poison = 150;
    if (el === 'raio' && !e.T.boss) e.stun = Math.max(e.stun, 22);
  }
  const heavy = e.T.boss ? 0.25 : e.T.elite ? 0.45 : e.T.armor && e.state === 'attack' ? 0.4 : 1;
  const hs = (m.big ? 5 : 3) + (crit ? 2 : 0);
  hitstop = Math.max(hitstop, Math.min(10, hs));
  if (m.big) shake(2, 6);
  const armored = e.T.armor && !m.ult && e.state === 'attack' && el !== 'espirito';
  if (!play(crit ? 'crit' : armored ? 'armor' : m.big ? 'heavy' : 'light')) sfx(m.big ? 'big' : 'hit');
  if (e.state === 'attack' && (e.T.boss || e.T.elite)) { /* superarmor */ }
  else {
    if (e.state === 'wind' || e.state === 'attack') { e.state = 'walk'; e.atkUpdate = null; e.cd = 30; }
    e.vx = dir * (m.kb || 1) * heavy * (el === 'vento' ? 1.6 : 1);
    const up = (m.up || 0) * (e.T.boss ? 0.3 : e.T.elite ? 0.55 : 1);
    if (up < -2.5 || e.air) {
      e.air = true; e.bounced = false; e.juggle = 1;
      e.vy = e.air && up > -2.5 ? Math.min(e.vy, -2.2) : up;
    } else e.stun = e.T.boss ? 6 : 16;
  }
  if (e.hp <= 0) e.die();
}

// ------------------------------------------------------------ itens e cenário
class Item {
  constructor(kind, x, y, vx = 0, vy = -3) { Object.assign(this, { kind, x, y, vx, vy, t: 0, rest: false }); }
  update() {
    this.t++;
    if (!this.rest) {
      this.vy += 0.3; this.x += this.vx; this.y += this.vy; this.vx *= 0.97;
      if (this.y >= GROUND - 6) { this.y = GROUND - 6; if (Math.abs(this.vy) > 1.5) this.vy *= -0.4; else this.rest = true; }
    }
    const hr = game.hero;
    const d = Math.hypot(hr.x - this.x, hr.y - 24 - this.y);
    if (this.kind === 'coin' && d < 70 && this.t > 20) { this.x += (hr.x - this.x) * 0.15; this.y += (hr.y - 24 - this.y) * 0.15; }
    if (d < 22 && this.t > 12) this.collect(hr);
    if (this.t > 900) this.dead = true;
  }
  collect(hr) {
    this.dead = true;
    const k = this.kind;
    if (k === 'coin') { game.gold++; game.score += 10; sfx('coin'); return; }
    sfx('coin'); burst(this.x, this.y, '#fff7a0', 8, 2);
    if (k === 'heart') { const h = Math.min(30, hr.maxHp - hr.hp); hr.hp += h; pop(hr.x, hr.y - 80, '+' + h, '#7dff8a'); }
    if (k === 'pot_r') { const h = Math.min(70, hr.maxHp - hr.hp); hr.hp += h; pop(hr.x, hr.y - 80, '+' + h, '#7dff8a'); }
    if (k === 'pot_b') { hr.sp = Math.min(100, hr.sp + 50); pop(hr.x, hr.y - 80, '+50 SP', '#7fb2ff'); }
    if (k === 'gem_b' || k === 'gem_p') { game.score += k === 'gem_b' ? 500 : 1500; pop(hr.x, hr.y - 80, k === 'gem_b' ? '+500' : '+1500', '#9fe3ff'); }
    if (k === 'star') { hr.buff = 600; pop(hr.x, hr.y - 80, 'PODER x1.6!', '#ffd24a'); showBanner('Estrela do Véu', 'dano aumentado por 10 s', '#ffd24a', 70); }
    if (k === 'scroll') { for (const h of game.team) if (!h.dead) h.sp = 100; pop(hr.x, hr.y - 80, 'SP MÁXIMO (equipe)', '#ffd24a'); }
    if (k === 'chest') {
      game.score += 1000;
      for (let i = 0; i < 12; i++) items.push(new Item('coin', this.x, this.y - 10, rnd(-3, 3), rnd(-6, -3)));
      items.push(new Item(pick(['gem_p', 'pot_r', 'star']), this.x, this.y - 10, rnd(-1, 1), -6));
    }
  }
  draw() {
    const bob = this.rest ? Math.sin(this.t / 10) * 2 : 0;
    const blink = this.t > 780 && (this.t >> 3) % 2;
    if (blink) return;
    const sc = { coin: 0.4, chest: 0.6 }[this.kind] || 0.5;
    if (this.kind === 'star' || this.kind === 'gem_p') spr('i_sparkle', this.x, this.y + bob, { sc: 0.4, add: true, alpha: 0.6 });
    spr('i_' + this.kind, this.x, this.y + bob, { sc });
  }
}
function breakProp(p) {
  p.broken = true; sfx('big'); shake(2, 6);
  for (let i = 0; i < 14; i++) parts.push({ x: p.x + rnd(-10, 10), y: GROUND - rnd(5, 35), vx: rnd(-3, 3), vy: rnd(-5, -1), t: 0, life: 40, c: pick(['#8a5a3a', '#6b4228', '#b07a50']), g: 0.25, sz: 3 });
  const r = Math.random();
  const kind = r < 0.35 ? 'heart' : r < 0.55 ? 'pot_b' : r < 0.7 ? 'pot_r' : r < 0.8 ? 'star' : r < 0.88 ? 'scroll' : 'gem_p';
  items.push(new Item(kind, p.x, GROUND - 30, 0, -5));
  for (let i = 0; i < 4; i++) items.push(new Item('coin', p.x, GROUND - 30, rnd(-2, 2), rnd(-5, -3)));
}

// ------------------------------------------------------------ fases
const DIFFS = {
  facil: { nome: 'Fácil', hp: 0.75, dmg: 0.6, dmgIn: 1, wind: 1.3, cd: 1.3 },
  normal: { nome: 'Normal', hp: 1, dmg: 1, dmgIn: 1, wind: 1, cd: 1 },
  dificil: { nome: 'Difícil', hp: 1.35, dmg: 1.35, dmgIn: 1, wind: 0.8, cd: 0.75 },
};
const DIFF = () => DIFFS[game ? game.diff : 'normal'];

const STAGES = [
  {
    id: 1, nome: 'Vila das Lanternas', sub: 'O véu se rasga sobre a vila', tint: null, len: 2700,
    props: ['house1', 'lantern', 'house2', 'sakura', 'banner', 'house1', 'torii', 'house2'],
    zones: [
      { x: 640, waves: [['ninja', 'ninja'], ['ninja', 'ninja', 'imp']] },
      { x: 1300, waves: [['ninja', 'ronin'], ['ninja', 'ninja', 'oni_red']] },
      { x: 2000, waves: [['ronin', 'imp', 'imp'], ['ninja', 'ronin', 'oni_red']] },
      { x: 2700, boss: 'ronin_boss', waves: [['ninja', 'ninja']] },
    ],
  },
  {
    id: 2, nome: 'Portal Torii', sub: 'Espíritos atravessam o portal', tint: 'rgba(90,30,160,.12)', len: 2900, bg: 'pano_a',
    props: ['torii', 'lantern', 'sakura', 'banner', 'torii', 'house2', 'lantern', 'torii'],
    zones: [
      { x: 650, waves: [['ghost', 'ghost', 'ninja'], ['oni_purple', 'ninja', 'ghost']] },
      { x: 1350, waves: [['kitsune', 'ghost', 'ghost'], ['oni_purple', 'oni_red', 'imp']] },
      { x: 2100, waves: [['kitsune', 'ronin', 'ghost', 'ghost'], ['oni_purple', 'oni_purple', 'oni_red']] },
      { x: 2900, boss: 'shadow', waves: [['ghost', 'ghost']] },
    ],
  },
  {
    id: 3, nome: 'Bosque de Sakura', sub: 'O ogro guarda a raiz do véu', tint: 'rgba(170,30,60,.10)', len: 3100, bg: 'pano_b',
    props: ['sakura', 'sakura', 'banner', 'house1', 'sakura', 'torii', 'sakura', 'lantern'],
    zones: [
      { x: 700, waves: [['oni_red', 'ninja', 'ninja'], ['kitsune', 'imp', 'imp', 'ninja']] },
      { x: 1450, waves: [['ronin', 'ronin', 'oni_purple'], ['oni_red', 'oni_red', 'ghost']] },
      { x: 2250, waves: [['kitsune', 'kitsune', 'ronin', 'imp'], ['oni_red', 'oni_purple', 'ronin', 'ghost']] },
      { x: 3100, boss: 'ogre', waves: [['imp', 'imp']] },
    ],
  },
  {
    id: 4, nome: 'Templo Dourado', sub: 'Golens despertam ao pôr do sol', tint: 'rgba(255,120,40,.10)', len: 3000, bg: 'band3',
    props: ['torii', 'house2', 'lantern', 'sakura', 'house1', 'banner', 'torii'],
    zones: [
      { x: 650, waves: [['slime_g', 'slime_g', 'goblin'], ['slime_b', 'goblin', 'goblin', 'mush']] },
      { x: 1350, waves: [['monk', 'goblin', 'slime_p'], ['oni_g', 'mush', 'mush', 'goblin']] },
      { x: 2150, boss: 'golem_y', waves: [['golem_w', 'goblin'], ['oni_g', 'monk', 'slime_p']] },
      { x: 3000, boss: 'golem_boss', waves: [['goblin', 'goblin', 'mush']] },
    ],
  },
  {
    id: 5, nome: 'Cemitério do Shogun', sub: 'Os mortos marcham de armadura', tint: 'rgba(60,40,140,.14)', len: 3200, bg: 'pano_c',
    props: ['house1', 'banner', 'lantern', 'torii', 'house2', 'banner', 'sakura'],
    zones: [
      { x: 650, waves: [['skel_y', 'skel_y', 'zombie'], ['skel', 'skel_y', 'wisp', 'zombie']] },
      { x: 1400, waves: [['skull_k', 'skel', 'wisp'], ['knight_w', 'zombie', 'cult']] },
      { x: 2250, boss: 'lich', waves: [['skel', 'skel', 'wisp']] },
      { x: 3200, boss: 'shogun', waves: [['knight_w', 'skull_k', 'skel']] },
    ],
  },
  {
    id: 6, nome: 'Céu do Dragão Lunar', sub: 'A origem do véu', tint: 'rgba(120,60,200,.10)', len: 3400, bg: 'pano_moon',
    props: ['sakura', 'torii', 'house2', 'lantern', 'sakura', 'house1', 'banner'],
    zones: [
      { x: 650, waves: [['demon', 'fire', 'imp', 'imp'], ['wolf', 'wolf', 'beast', 'eye']] },
      { x: 1450, waves: [['imp_p', 'wyvern', 'demon'], ['eye_t', 'troll', 'fire', 'wyvern']] },
      { x: 2300, boss: 'bat_g', waves: [['golem_d', 'imp_p', 'eye'], ['dragon_s', 'wyvern']] },
      { x: 2900, boss: 'demon_boss', waves: [['fire', 'imp', 'imp']] },
      { x: 3400, boss: 'dragon_boss', waves: [['wyvern', 'eye']] },
    ],
  },
  {
    id: 7, nome: 'Lago das Lanternas', sub: 'Algo enorme se move sob a água', tint: 'rgba(30,60,160,.10)', len: 3500, bg: 'pano_lake',
    props: ['house1', 'lantern', 'sakura', 'house2', 'torii', 'banner', 'sakura'],
    zones: [
      { x: 650, waves: [['wisp', 'eye', 'slime_b', 'slime_b'], ['goblin', 'cult', 'fire', 'wolf']] },
      { x: 1450, boss: 'golem_g', waves: [['troll', 'knight_w', 'eye_t']] },
      { x: 2250, boss: 'gargoyle', waves: [['imp_p', 'demon', 'wyvern'], ['skull_k', 'cult', 'fire']] },
      { x: 2900, boss: 'wyvern_boss', waves: [['wyvern', 'eye']] },
      { x: 3500, boss: 'serpent', waves: [['turtle', 'slime_p']] },
    ],
  },
];
const ENDLESS = { id: 99, nome: 'Arena do Véu', sub: 'Sobreviva o quanto puder', tint: 'rgba(30,60,140,.1)', bg: 'pano_d', len: 900, endless: true, props: ['torii', 'lantern', 'sakura'], zones: [] };

let game = null;
function teamDefs() {
  const ks = (save.team || []).filter((k) => HEROES.some((h) => h.key === k) && heroOpen(k)).slice(0, 3);
  if (!ks.length) ks.push('ren', 'yuki', 'kuro');
  return ks.map((k) => HEROES.find((h) => h.key === k));
}
function newGame(stage, diff) {
  const old = game;
  game = {
    stage, diff, frame: 0, level: 0, score: 0, gold: 0, kills: 0, combo: 0, comboT: 0, maxCombo: 0, dmgTaken: 0,
    team: teamDefs().map((d) => new Hero(d)), heroIdx: 0, tagCd: 0, assistCd: 0, enemies: [], zone: 0, wave: 0, locked: false,
    minX: 0, maxX: stage.len, waveDelay: 0, bossRef: null, done: false, endT: 0, time: 0,
  };
  if (old && old.keepTeam) { /* reservado */ }
  game.hero = game.team[0];
  fx = []; parts = []; pops = []; projs = []; items = []; swings = []; hazards = []; timers = [];
  camX = 0; banner = null; slowmo = 0;
  // cenário: prédios/árvores e caixas quebráveis
  props = [];
  let x = 60, i = 0;
  while (x < stage.len + 200) {
    const name = stage.props[i++ % stage.props.length];
    props.push({ name, x, layer: 0 });
    x += META[name][2] * 0.9 + rnd(30, 120);
  }
  for (let cx = 420; cx < stage.len - 200; cx += rnd(380, 620)) props.push({ name: pick(['crate1', 'crate2']), x: cx, layer: 1, breakable: true });
  for (let fx2 = 120; fx2 < stage.len + 200; fx2 += rnd(260, 420)) props.push({ name: pick(['fence', 'bench', 't_rocks', 't_sign']), x: fx2, layer: 1 });
  showBanner(stage.nome, stage.sub, '#ffd24a', 130);
}

function tagSwap(dirn = 1) {
  if (game.tagCd > 0) return;
  const n = game.team.length;
  for (let k = 1; k < n; k++) {
    const idx = (game.heroIdx + k * dirn + n) % n, h = game.team[idx];
    if (h.dead) continue;
    const old = game.hero;
    h.x = old.x; h.y = Math.min(old.y, GROUND); h.face = old.face; h.air = old.y < GROUND; h.vy = 0; h.vx = 0;
    h.state = 'idle'; h.move = null; h.inv = 30; h.jumps = 0;
    game.heroIdx = idx; game.hero = h; game.tagCd = 90;
    addFx('v_burst_b', h.x, h.y - 36, { sc: 0.5, life: 16 });
    // golpe de entrada
    h.startMove(h.d.combo[2]); h.combo = 0;
    pop(h.x, h.y - 90, h.d.nome + '!', ELEM[h.d.elem]);
    return;
  }
}

// assistência: um parceiro do banco entra, golpeia e volta (Q durante um ataque)
function callAssist() {
  if (game.assistCd > 0) { pop(game.hero.x, game.hero.y - 80, 'assist ' + Math.ceil(game.assistCd / 60) + 's', '#889'); return; }
  const hr = game.hero, mates = game.team.filter((h) => h !== hr && !h.dead);
  if (!mates.length) return;
  const m = mates[(game.assistN = (game.assistN || 0) + 1) % mates.length], d = m.d, f = hr.face;
  const E = EFX[d.elem] || EFX.fogo, col = ELEM[d.elem];
  game.assistCd = 420; stat('assists');
  const sx = hr.x - f * 30, fr = d.fr ? (d.fr.atk || d.fr.idle)[0] : d.s + '_atk2';
  const a = addFx(fr, sx, GROUND, { life: 34, flip: f < 0, add: false, vx: f * 3.2 });
  a.solid = 1;
  addFx('v_burst_b', sx, GROUND - 36, { sc: 0.45, life: 14 });
  pop(sx, GROUND - 92, d.nome + ' ajuda!', col); if (!play('swingH')) sfx('slash'); play('dash', 0.7);
  m.x = hr.x;
  later(10, () => {
    const tx = a.x + f * 40;
    addFx(E.ground, tx, GROUND + 4, { sc: E.gs, life: 26, anchorBottom: 1, tint: E.tint });
    addFx(E.spark, tx, GROUND - 40, { sc: 0.5, life: 14 });
    hitEnemies([tx - 50, GROUND - 100, 100, 100], m, { dmg: 22, kb: 2 * f, up: -7.5, elem: 1, big: 1 }, new Set(), f);
    shake(3, 6);
  });
}

function spawnWave(list, boss) {
  const hr = game.hero;
  list.forEach((t, i) => {
    const side = i % 2 ? -1 : 1;
    let x = clamp(hr.x + side * rnd(220, 300), game.minX + 30, game.maxX - 30);
    if (Math.abs(x - hr.x) < 120) x = clamp(hr.x - side * 240, game.minX + 30, game.maxX - 30);
    game.enemies.push(new Enemy(t, x));
  });
  if (boss) {
    const b = new Enemy(boss, ETYPES[boss].fly ? game.maxX - 120 : game.maxX - 80);
    game.enemies.push(b); game.bossRef = b;
    showBanner(ETYPES[boss].boss, 'CHEFE', '#ff5050', 120); sfx('ult');
  }
}

function stageLogic() {
  const st = game.stage, hr = game.hero;
  game.enemies = game.enemies.filter((e) => !(e.dead && e.fade <= 0));
  const alive = game.enemies.filter((e) => !e.dead).length;
  if (st.endless) {
    game.minX = 0; game.maxX = st.len;
    if (alive === 0 && game.waveDelay-- <= 0) {
      game.wave++; statMax('wave', game.wave);
      game.level = Math.floor(game.wave / 3);
      const pool = ['slime_g', 'ninja', 'goblin', 'imp', 'slime_b', 'skel_y', 'ronin', 'mush', 'ghost', 'wolf', 'skel', 'oni_red', 'oni_purple', 'wisp', 'zombie', 'kitsune', 'monk',
        'cult', 'fire', 'demon', 'skull_k', 'eye', 'wyvern', 'troll', 'knight_w', 'imp_p', 'eye_t', 'golem_d', 'knight_b', 'golem_w', 'turtle'];
      const n = Math.min(6, 2 + Math.floor(game.wave / 2));
      const list = [];
      for (let i = 0; i < n; i++) list.push(pool[Math.min(pool.length - 1, (Math.random() * (3 + game.wave * 1.5)) | 0)]);
      const BOSSES = ['ronin_boss', 'golem_boss', 'shadow', 'wyvern_boss', 'lich', 'ogre', 'demon_boss', 'shogun', 'serpent', 'dragon_boss'];
      const boss = game.wave % 5 === 0 ? BOSSES[((game.wave / 5) - 1) % BOSSES.length] : null;
      spawnWave(list, boss);
      showBanner('Onda ' + game.wave, boss ? 'Chefe!' : '', '#7fd4ff', 60);
      game.waveDelay = 70;
      if (game.wave > 1 && game.wave % 3 === 1) items.push(new Item(pick(['heart', 'pot_b', 'pot_r']), hr.x, 60, 0, 0));
    }
    return;
  }
  const z = st.zones[game.zone];
  if (!z) {
    if (!game.done) { game.done = true; game.endT = 0; showBanner('VITÓRIA!', st.nome + ' purificada', '#ffd24a', 160); }
    return;
  }
  if (!game.locked) {
    game.minX = Math.max(0, camX); game.maxX = z.x;
    if (hr.x > z.x - W * 0.55) {
      game.locked = true; game.wave = 0; game.minX = z.x - W; spawnWave(z.waves[0], null); game.waveDelay = 40;
    }
  } else {
    game.minX = z.x - W; game.maxX = z.x;
    if (alive === 0 && game.waveDelay-- <= 0) {
      game.wave++;
      if (game.wave < z.waves.length) { spawnWave(z.waves[game.wave], null); game.waveDelay = 40; }
      else if (z.boss && !z.bossDone) { z.bossDone = true; spawnWave([], z.boss); game.wave = z.waves.length - 1; game.waveDelay = 40; }
      else {
        game.locked = false; game.zone++; z.bossDone = false;
        if (game.zone < st.zones.length) showBanner('AVANCE  ►', '', '#ffffff', 70);
      }
    }
  }
}

// ------------------------------------------------------------ cenas
let scene = null;
const titleScene = {
  sel: 0, t: 0,
  enter() { this.t = 0; },
  update() {
    this.t++;
    const opts = this.opts();
    if (KP.up) { this.sel = (this.sel + opts.length - 1) % opts.length; sfx('ui'); }
    if (KP.down) { this.sel = (this.sel + 1) % opts.length; sfx('ui'); }
    if (KP.mute) { save.mute = !save.mute; persist(); }
    if (KP.tap) {
      const [x, y] = KP.tap;
      opts.forEach((o, i) => { if (Math.abs(y - (190 + i * 20)) < 9 && Math.abs(x - W / 2) < 120) { this.sel = i; KP.ok = true; } });
    }
    if (KP.ok || KP.atk || KP.jump) { sfx('ui'); opts[this.sel].go(); }
  },
  opts() {
    return [
      { t: 'Modo História', go: () => setScene(mapScene) },
      { t: 'Equipe: ' + teamDefs().map((d) => d.nome).join(', '), go: () => setScene(teamScene) },
      { t: 'Desafios · heróis ' + HEROES.filter((h) => heroOpen(h.key)).length + '/' + HEROES.length, go: () => setScene(chalScene) },
      { t: 'Dojo (melhorias) · ouro ' + save.gold, go: () => setScene(dojoScene) },
      { t: 'Arena do Véu (sem fim)', go: () => { newGame(ENDLESS, mapScene.diff); setScene(stageScene); } },
      { t: 'Dificuldade: ' + DIFFS[mapScene.diff].nome, go: () => { const k = Object.keys(DIFFS); mapScene.diff = k[(k.indexOf(mapScene.diff) + 1) % k.length]; } },
      { t: 'Som: ' + (save.mute ? 'desligado' : 'ligado'), go: () => { save.mute = !save.mute; persist(); } },
    ];
  },
  draw() {
    drawBackdrop(this.t * 0.4, null);
    ctx.fillStyle = 'rgba(5,5,18,.55)'; ctx.fillRect(0, 0, W, H);
    // heróis em fila
    teamDefs().forEach((d, i) => {
      const n = d.fr ? d.fr.idle[((this.t / 24 | 0) + i) % d.fr.idle.length] : d.s + '_idle' + ((this.t / 9 | 0) + i) % 4;
      spr(n, 250 + i * 70, 170, { screen: 1, sc: 1 });
    });
    text('RONIN DO VÉU', W / 2, 62, 34, '#ffd24a', '#5a1010');
    text('C R Ô N I C A S   2 D', W / 2, 86, 12, '#cfd8ff');
    const opts = this.opts();
    opts.forEach((o, i) => {
      const s = i === this.sel;
      if (s) { ctx.fillStyle = 'rgba(255,210,74,.15)'; ctx.fillRect(W / 2 - 150, 181 + i * 20, 300, 18); }
      text((s ? '» ' : '') + o.t + (s ? ' «' : ''), W / 2, 190 + i * 20, 12, s ? '#ffd24a' : '#d0d4f0');
    });
    text(touchMode ? 'Toque numa opção' : '↑↓ escolher · Enter/Z confirmar', W / 2, 333, 10, '#8f96c0');
    text('Ouro guardado: ' + save.gold + ' (gaste no Dojo)', W / 2, 346, 9, '#6f76a0');
  },
};

// Dojo: melhorias permanentes para toda a equipe, pagas com o ouro guardado
const DOJO = [
  { k: 'hp', nome: 'Vigor', desc: '+8% de vida máxima por nível', icon: 'i_heart' },
  { k: 'atk', nome: 'Lâmina afiada', desc: '+6% de dano por nível', icon: 'i_star' },
  { k: 'def', nome: 'Couraça', desc: '-5% de dano recebido por nível', icon: 'i_gem_b' },
  { k: 'sp', nome: 'Espírito desperto', desc: 'começa a fase com +10 SP por nível', icon: 'i_scroll' },
];
const DOJO_MAX = 5, dojoCost = (lv) => [60, 120, 200, 320, 480][lv] || 0;
const dojoScene = {
  sel: 0, t: 0, msg: null,
  enter() { this.t = 0; this.msg = null; },
  buy(i) {
    const o = DOJO[i], U = UPG(), lv = U[o.k];
    if (lv >= DOJO_MAX) { this.msg = ['Já está no máximo', '#aab']; sfx('ui'); return; }
    const c = dojoCost(lv);
    if (save.gold < c) { this.msg = ['Ouro insuficiente (' + save.gold + '/' + c + ')', '#ff7070']; sfx('hurt'); return; }
    save.gold -= c; U[o.k] = lv + 1; save.up = U; persist();
    this.msg = [o.nome + ' nível ' + (lv + 1) + '!', '#7dff8a']; sfx('coin');
  },
  update() {
    this.t++;
    const n = DOJO.length + 1;
    if (KP.up) { this.sel = (this.sel + n - 1) % n; sfx('ui'); }
    if (KP.down) { this.sel = (this.sel + 1) % n; sfx('ui'); }
    if (KP.pause || KP.sp) { setScene(titleScene); return; }
    if (KP.tap) {
      const [x, y] = KP.tap;
      DOJO.forEach((o, i) => { if (Math.abs(y - (112 + i * 50)) < 22 && Math.abs(x - W / 2) < 230) { this.sel = i; KP.ok = true; } });
      if (Math.abs(y - 322) < 12 && Math.abs(x - W / 2) < 80) { this.sel = DOJO.length; KP.ok = true; }
    }
    if (KP.ok || KP.atk || KP.jump) { if (this.sel === DOJO.length) setScene(titleScene); else this.buy(this.sel); }
  },
  draw() {
    drawBackdrop(this.t * 0.3, null);
    ctx.fillStyle = 'rgba(5,5,18,.75)'; ctx.fillRect(0, 0, W, H);
    text('DOJO DO VÉU', W / 2, 40, 22, '#ffd24a', '#5a1010');
    spr('i_coin', W / 2 - 40, 70, { screen: 1, sc: 0.3 });
    text(String(save.gold), W / 2 - 26, 66, 13, '#ffd24a', null, 'left');
    const U = UPG();
    DOJO.forEach((o, i) => {
      const y = 112 + i * 50, s = i === this.sel, lv = U[o.k];
      ctx.fillStyle = s ? 'rgba(255,210,74,.14)' : 'rgba(255,255,255,.05)'; ctx.fillRect(W / 2 - 230, y - 22, 460, 44);
      if (s) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - 230 + 0.5, y - 22 + 0.5, 459, 43); }
      if (META[o.icon]) spr(o.icon, W / 2 - 206, y + 6, { screen: 1, sc: 0.36 });
      text(o.nome, W / 2 - 180, y - 8, 12, '#fff', null, 'left');
      text(o.desc, W / 2 - 180, y + 9, 9, '#aab', null, 'left');
      for (let k = 0; k < DOJO_MAX; k++) { ctx.fillStyle = k < lv ? '#ffd24a' : '#2a2740'; ctx.fillRect(W / 2 + 40 + k * 16, y - 6, 12, 12); }
      text(lv >= DOJO_MAX ? 'MÁX' : dojoCost(lv) + ' ouro', W / 2 + 222, y, 11, lv >= DOJO_MAX ? '#7dff8a' : save.gold >= dojoCost(lv) ? '#ffd24a' : '#806a60', null, 'right');
    });
    const sb = this.sel === DOJO.length;
    text((sb ? '» ' : '') + 'Voltar' + (sb ? ' «' : ''), W / 2, 322, 12, sb ? '#ffd24a' : '#d0d4f0');
    if (this.msg) text(this.msg[0], W / 2, 300, 11, this.msg[1]);
    text(touchMode ? 'Toque para comprar' : '↑↓ escolher · Z/Enter comprar · Esc voltar', W / 2, 346, 9, '#8f96c0');
  },
};

function drawLock(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#c8c8e0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -6, 6, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#c8c8e0'; ctx.fillRect(-9, -6, 18, 14); ctx.fillStyle = '#2a2740'; ctx.fillRect(-1.5, -2, 3, 6);
  ctx.restore();
}
const chalScene = {
  t: 0, scroll: 0, sel: 0,
  enter() { this.t = 0; checkUnlocks(); },
  rows() { return CHALLENGES.map((c, i) => ({ c, i, done: chDone(c, i), pr: c.p() })); },
  update() {
    this.t++;
    const n = CHALLENGES.length;
    if (KP.up) this.sel = Math.max(0, this.sel - 1);
    if (KP.down) this.sel = Math.min(n - 1, this.sel + 1);
    if (KP.left) this.sel = Math.max(0, this.sel - 6);
    if (KP.right) this.sel = Math.min(n - 1, this.sel + 6);
    if (KP.pause || KP.ok || KP.sp || KP.atk) { setScene(titleScene); return; }
    this.scroll = clamp(this.sel - 3, 0, n - 7);
    if (KP.tap) {
      const [x, y] = KP.tap;
      if (y < 40) { setScene(titleScene); return; }
      if (y > 320) this.sel = Math.min(n - 1, this.sel + 7); else if (y > 60 && y < 80) this.sel = Math.max(0, this.sel - 7);
      this.scroll = clamp(this.sel - 3, 0, n - 7);
    }
  },
  draw() {
    drawBackdrop(this.t * 0.3, 'rgba(20,10,60,.4)');
    ctx.fillStyle = 'rgba(5,5,18,.8)'; ctx.fillRect(0, 0, W, H);
    const rows = this.rows(), done = rows.filter((r) => r.done).length;
    text('DESAFIOS', W / 2, 22, 18, '#ffd24a', '#5a1010');
    text('‹ voltar', 40, 18, 10, '#8f96c0');
    text(done + '/' + rows.length + ' cumpridos', W - 16, 22, 10, '#cfd8ff', null, 'right');
    rows.slice(this.scroll, this.scroll + 7).forEach((r, k) => {
      const y = 62 + k * 38, i = this.scroll + k, sel = i === this.sel, { c } = r, [cu, go] = r.pr;
      ctx.fillStyle = r.done ? 'rgba(125,255,138,.10)' : sel ? 'rgba(255,210,74,.14)' : 'rgba(255,255,255,.05)';
      ctx.fillRect(20, y - 16, W - 40, 34);
      if (sel) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1; ctx.strokeRect(20.5, y - 15.5, W - 41, 33); }
      if (c.hero) {
        const d = HEROES.find((h) => h.key === c.hero);
        ctx.save(); ctx.beginPath(); ctx.rect(26, y - 13, 28, 28); ctx.clip();
        if (r.done) drawPortrait(d, 26, y - 13, 28); else { ctx.fillStyle = '#1a1830'; ctx.fillRect(26, y - 13, 28, 28); }
        ctx.restore(); if (!r.done) drawLock(40, y + 2, 0.7);
        ctx.strokeStyle = ELEM[d.elem]; ctx.strokeRect(26.5, y - 12.5, 27, 27);
        text(r.done ? 'Herói: ' + d.nome : 'Herói secreto', 62, y - 6, 9, r.done ? ELEM[d.elem] : '#aab', null, 'left');
      } else {
        spr('i_coin', 40, y + 12, { screen: 1, sc: 0.36 });
        text('+' + c.gold + ' ouro', 62, y - 6, 9, '#ffd24a', null, 'left');
      }
      text(c.txt, 62, y + 8, 10, r.done ? '#9fe0a8' : '#fff', null, 'left');
      const v = Math.min(cu, go) / go;
      if (r.done) text('✔ FEITO', W - 32, y + 1, 11, '#7dff8a', null, 'right');
      else { bar(W - 150, y - 1, 90, 6, v, '#5aa0ff'); text(Math.min(cu, go) + '/' + go, W - 32, y + 2, 9, '#cfd8ff', null, 'right'); }
    });
    if (this.scroll > 0) text('▲', W / 2, 44, 10, '#8f96c0');
    if (this.scroll < rows.length - 7) text('▼', W / 2, 334, 10, '#8f96c0');
    text(touchMode ? 'Toque em ▲▼ para rolar · topo volta' : '↑↓ rolar · Esc voltar', W / 2, 349, 9, '#8f96c0');
  },
};
const teamScene = {
  cur: 0, pick: [], t: 0,
  enter() { this.t = 0; this.pick = teamDefs().map((d) => d.key); },
  cell(i) { return [62 + (i % 6) * 103, 70 + ((i / 6) | 0) * 92]; },
  toggle(i) {
    const k = HEROES[i].key, j = this.pick.indexOf(k);
    if (!heroOpen(k)) { sfx('hurt'); return; }
    if (j >= 0) this.pick.splice(j, 1);
    else if (this.pick.length < 3) this.pick.push(k);
    else { this.pick.shift(); this.pick.push(k); }
    sfx('ui');
  },
  done() { if (!this.pick.length) return; save.team = this.pick.slice(); persist(); sfx('coin'); setScene(titleScene); },
  update() {
    this.t++;
    const n = HEROES.length;
    if (KP.left) this.cur = (this.cur + n - 1) % n;
    if (KP.right) this.cur = (this.cur + 1) % n;
    if (KP.up) this.cur = Math.max(0, this.cur - 6);
    if (KP.down) this.cur = Math.min(n - 1, this.cur + 6);
    if (KP.atk || KP.jump) this.toggle(this.cur);
    if (KP.ok || KP.pause || KP.sp) this.done();
    if (KP.tap) {
      const [x, y] = KP.tap;
      if (y > 312 && x > W - 136) return this.done();
      HEROES.forEach((h, i) => { const [cx, cy] = this.cell(i); if (Math.abs(x - cx) < 50 && Math.abs(y - cy) < 44) { this.cur = i; this.toggle(i); } });
    }
  },
  draw() {
    drawBackdrop(this.t * 0.3, 'rgba(20,10,60,.4)');
    ctx.fillStyle = 'rgba(5,5,18,.72)'; ctx.fillRect(0, 0, W, H);
    text('MONTE SUA EQUIPE (até 3)', W / 2, 18, 15, '#ffd24a');
    HEROES.forEach((d, i) => {
      const [x, y] = this.cell(i), j = this.pick.indexOf(d.key), cur = i === this.cur;
      ctx.fillStyle = j >= 0 ? 'rgba(255,210,74,.2)' : 'rgba(255,255,255,.05)';
      ctx.fillRect(x - 50, y - 42, 100, 86);
      ctx.strokeStyle = cur ? '#fff' : j >= 0 ? '#ffd24a' : ELEM[d.elem] + '66'; ctx.lineWidth = cur ? 2 : 1;
      ctx.strokeRect(x - 50, y - 42, 100, 86);
      const fr = d.fr ? d.fr.idle[(this.t / 24 | 0) % d.fr.idle.length] : d.s + '_idle' + ((this.t / 9 | 0) % 4);
      const m = META[fr], sc = Math.min(1, 62 / m[3], 90 / m[2]), open = heroOpen(d.key);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 49, y - 41, 98, 84); ctx.clip();
      spr(fr, x, y + 22, { screen: 1, sc, flash: open ? (cur ? 0.08 : 0) : 0, tint: open ? null : 'rgba(10,10,26,.92)' });
      ctx.restore();
      if (!open) drawLock(x, y - 6, 1);
      text(open ? d.nome : '???', x, y + 32, 10, open ? '#fff' : '#778');
      ctx.fillStyle = ELEM[d.elem]; ctx.fillRect(x - 46, y - 38, 6, 6);
      if (j >= 0) text(String(j + 1), x + 40, y - 32, 12, '#ffd24a');
    });
    const d = HEROES[this.cur];
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 300, W, 60);
    text(d.nome + ' — ' + d.titulo + ' · ' + (ELEM_NOME[d.elem] || d.elem), 12, 312, 11, ELEM[d.elem], null, 'left');
    if (heroOpen(d.key)) text('Especial: ' + d.special.nome + ' · Máximo: ' + d.ult.nome + ' · Vida ' + d.hp, 12, 328, 9, '#cfd8ff', null, 'left');
    else { const c = CHALLENGES.find((c) => c.hero === d.key), [cu, go] = c.p();
      text('BLOQUEADO — ' + c.txt + ' (' + Math.min(cu, go) + '/' + go + ')', 12, 328, 9, '#ff9a7a', null, 'left'); }
    text(touchMode ? 'Toque para escolher' : 'Setas · Z escolher · Enter confirmar', 12, 344, 9, '#8f96c0', null, 'left');
    ctx.fillStyle = this.pick.length ? '#ffd24a' : '#555'; ctx.fillRect(W - 130, 318, 116, 28);
    text('PRONTO', W - 72, 332, 12, '#201000', null);
  },
};
const MAP_ICON = ['house2', 'torii', 'sakura', 'm_oni_g', 'm_knight_w', 'm_demon', 'm_turtle'];
const MAP_BOSS = ['e_ronin', 'e_shadow', 'e_ogre', 'b_golem', 'b_shogun', 'b_dragon', 'b_serpent'];
const RANK_COR = { S: '#ffd24a', A: '#7dff8a', B: '#7fd4ff', C: '#c8c8d0' };
// mapa: uma bolinha por fase ligadas por uma trilha; a última é a Arena
const mapScene = {
  sel: 0, diff: 'normal', t: 0, full: true,
  enter() { this.t = 0; this.sel = Math.min(this.sel, STAGES.length); if (this.sel < STAGES.length && this.sel >= save.unlocked) this.sel = save.unlocked - 1; },
  n() { return STAGES.length + 1; },
  open(i) { return i >= STAGES.length || i < save.unlocked; },
  // posições em coordenadas do canvas, conforme a orientação
  L() {
    if (!PORT) {
      const P = [[58, 206], [134, 150], [214, 200], [292, 128], [374, 182], [454, 118], [534, 170], [604, 96]];
      return { k: 1, r: 14, nodes: P.map(([x, y]) => [x + OX, y]), panel: [OX + 8, 234, W - 16, 108], top: 22 };
    }
    const k = 1.6, top = 30, py = CH - 250, span = py - 150 - 70, xs = [150, 360, 520, 400, 180, 300, 500, 330];
    return { k, r: 24, nodes: xs.map((x, i) => [x, py - 40 - i * span / 7]), panel: [16, py + 6, CW - 32, 230], top };
  },
  play() {
    const i = this.sel;
    if (!this.open(i)) { sfx('hurt'); return; }
    sfx('ui');
    newGame(i >= STAGES.length ? ENDLESS : STAGES[i], this.diff); setScene(stageScene);
  },
  cycleDiff() { const k = Object.keys(DIFFS); this.diff = k[(k.indexOf(this.diff) + 1) % k.length]; sfx('ui'); },
  update() {
    this.t++;
    const n = this.n(), L = this.L();
    if (KP.left) { this.sel = Math.max(0, this.sel - 1); sfx('ui'); }
    if (KP.right) { this.sel = Math.min(n - 1, this.sel + 1); sfx('ui'); }
    if (KP.up || KP.down) this.cycleDiff();
    if (KP.pause) { setScene(titleScene); return; }
    if (KP.tapC) {
      const [x, y] = KP.tapC, [px, py, pw, ph] = L.panel;
      let hit = -1;
      L.nodes.forEach(([nx, ny], i) => { if (Math.hypot(x - nx, y - ny) < L.r + 14 * L.k) hit = i; });
      if (hit >= 0) { if (hit === this.sel && this.open(hit)) KP.ok = true; else { this.sel = hit; sfx('ui'); } }
      else if (x > px + pw - 130 * L.k && y > py + ph - 40 * L.k && y < py + ph) KP.ok = true;
      else if (y < L.top + 18 * L.k && x < CW * 0.3) { setScene(titleScene); return; }
      else if (y < L.top + 18 * L.k && x > CW * 0.6) this.cycleDiff();
    }
    if (KP.ok || KP.atk) this.play();
  },
  draw() {
    const L = this.L(), k = L.k, n = this.n(), t = this.t;
    // fundo: o cenário da fase escolhida cobrindo a tela
    const st = STAGES[Math.min(this.sel, STAGES.length - 1)], bgSt = this.sel >= STAGES.length ? ENDLESS : st;
    const cs = Math.max(CW / W, CH / H);
    ctx.save(); ctx.translate((CW - W * cs) / 2, (CH - H * cs) / 2); ctx.scale(cs, cs);
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    drawBackdrop(200 + t * 0.25, bgSt.tint, bgSt.bg); ctx.restore();
    const g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, 'rgba(5,5,18,.55)'); g.addColorStop(1, 'rgba(5,5,18,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
    // cabeçalho
    const cl = STAGES.filter((s) => save.best[s.id]).length;
    text('MAPA DO VÉU', CW / 2, L.top, 18 * k, '#ffd24a', '#5a1010');
    text('‹ voltar', 14 * k + OX * 0, L.top, 10 * k, '#8f96c0', null, 'left');
    text('Dificuldade: ' + DIFFS[this.diff].nome + ' ⟳', CW - 14, L.top, 10 * k, '#cfd8ff', null, 'right');
    text('Fases ' + cl + '/' + STAGES.length + ' · Rank S ' + ranksS() + ' · Heróis ' + HEROES.filter((h) => heroOpen(h.key)).length + '/' + HEROES.length,
      CW / 2, L.top + 20 * k, 9 * k, '#aab');
    // capítulos
    if (!PORT) { text('Capítulo 1', OX + 134, 100, 9, '#8f96c0'); text('Capítulo 2 — Universo do Véu', OX + 420, 66, 9, '#8f96c0'); }
    else { text('Capítulo 1', 20, L.nodes[0][1] - 44, 9 * k, '#8f96c0', null, 'left'); text('Capítulo 2 — Universo do Véu', 20, L.nodes[3][1] + 46, 9 * k, '#8f96c0', null, 'left'); }
    // trilha pontilhada
    for (let i = 0; i < n - 1; i++) {
      const [x0, y0] = L.nodes[i], [x1, y1] = L.nodes[i + 1], done = i < STAGES.length && save.best[STAGES[i].id];
      const mx = (x0 + x1) / 2 + (y1 - y0) * 0.25, my = (y0 + y1) / 2 - (x1 - x0) * 0.25;
      const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(4, Math.round(len / (7 * k)));
      ctx.fillStyle = done ? '#ffd24a' : 'rgba(200,200,230,.35)';
      for (let j = 1; j < steps; j++) {
        const u = j / steps, x = (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * mx + u * u * x1, y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * my + u * u * y1;
        const pulse = done && ((j + (t >> 2)) % 6 === 0);
        ctx.beginPath(); ctx.arc(x, y, (pulse ? 2.4 : 1.6) * k, 0, 7); ctx.fill();
      }
    }
    // bolinhas
    L.nodes.forEach(([x, y], i) => {
      const arena = i >= STAGES.length, s2 = STAGES[i], best = arena ? save.best[99] : save.best[s2.id];
      const open = this.open(i), sel = i === this.sel, r = L.r * (sel ? 1.18 : 1);
      if (sel) { // halo giratório
        ctx.save(); ctx.translate(x, y); ctx.rotate(t / 40); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * k; ctx.setLineDash([5 * k, 4 * k]);
        ctx.beginPath(); ctx.arc(0, 0, r + 7 * k, 0, 7); ctx.stroke(); ctx.restore();
      }
      if (open && !best && !arena) { ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t / 8); ctx.fillStyle = '#9fd0ff'; ctx.beginPath(); ctx.arc(x, y, r + 4 * k, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y + 2 * k, r, 0, 7); ctx.fill();
      ctx.fillStyle = arena ? '#5a2a9a' : best ? RANK_COR[best.rank] || '#c8c8d0' : open ? '#24346e' : '#1a1830';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = sel ? '#fff' : open ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 2 * k; ctx.stroke();
      if (arena) text('∞', x, y + 1, 15 * k, '#fff', null);
      else if (best) text(best.rank, x, y + 1, 13 * k, '#201000', null);
      else if (open) text(String(s2.id), x, y + 1, 12 * k, '#fff', null);
      else drawLock(x, y + 3 * k, 0.75 * k);
      // herói ligado a concluir esta fase
      const ch = !arena && CHALLENGES.find((c) => c.hero && c.stage === s2.id);
      if (ch) {
        const d = HEROES.find((h) => h.key === ch.hero), got = heroOpen(d.key), hs = 18 * k, hx = x - hs / 2, hy = y - r - hs - 5 * k;
        ctx.fillStyle = '#000'; ctx.fillRect(hx - 1, hy - 1, hs + 2, hs + 2);
        ctx.save(); ctx.beginPath(); ctx.rect(hx, hy, hs, hs); ctx.clip();
        if (got) drawPortrait(d, hx, hy, hs); else { ctx.fillStyle = '#1a1830'; ctx.fillRect(hx, hy, hs, hs); text('?', x, hy + hs / 2 + 1, 11 * k, ELEM[d.elem], null); }
        ctx.restore(); ctx.strokeStyle = ELEM[d.elem]; ctx.lineWidth = 1; ctx.strokeRect(hx - 0.5, hy - 0.5, hs + 1, hs + 1);
      }
      if (!PORT || sel) text(arena ? 'Arena' : open ? s2.nome : '???', x, y + r + 9 * k, 8 * k, sel ? '#fff' : '#aab');
    });
    this.drawPanel(L);
  },
  drawPanel(L) {
    const [px, py, pw, ph] = L.panel, k = L.k, i = this.sel, arena = i >= STAGES.length, st = STAGES[i], open = this.open(i);
    ctx.fillStyle = 'rgba(8,8,22,.88)'; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = arena ? '#a070ff' : '#ffd24a'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    // ilustração: à esquerda deitado, à direita (acima do botão) em pé
    const ix = PORT ? px + pw - 110 : px + 50, iy = PORT ? py + ph - 64 : py + ph - 12, tx = PORT ? px + 16 : px + 108;
    const lines = [];
    if (arena) {
      spr('torii', ix, iy, { screen: 1, sc: Math.min(0.5, 80 * k / META.torii[3]) });
      const b = save.best[99];
      lines.push(['Arena do Véu', 14, '#c9a0ff'], ['Ondas sem fim · chefe a cada 5 ondas', 9, '#cfd8ff'], ['10 chefes se revezam', 9, '#ffb0b0'],
        [b ? 'Recorde: ' + b.rank + ' · ' + b.score + ' pts' : 'Ainda sem recorde', 10, '#ffd24a'], ['★ Onda 10 libera um herói · onda 20: +500 ouro', 9, '#9fd0ff']);
    } else {
      const m = META[MAP_ICON[i]];
      if (open) {
        spr(MAP_ICON[i], ix - 16 * k, iy, { screen: 1, sc: Math.min(0.9, 60 * k / m[3], 60 * k / m[2]) });
        const bm = META[MAP_BOSS[i]]; spr(MAP_BOSS[i], ix + 22 * k, iy, { screen: 1, sc: Math.min(0.6, 56 * k / bm[3], 64 * k / bm[2]) });
      } else drawLock(ix, iy - 30 * k, 1.6 * k);
      const bz = st.zones.filter((z) => z.boss), boss = bz.length ? ETYPES[bz[bz.length - 1].boss].boss : '?';
      const kinds = new Set(); st.zones.forEach((z) => z.waves.forEach((w) => w.forEach((e) => kinds.add(e))));
      const b = save.best[st.id];
      lines.push(['Fase ' + st.id + ' — ' + (open ? st.nome : '???'), 14, open ? '#fff' : '#889'], [open ? st.sub : 'Conclua a fase anterior para liberar', 9, '#cfd8ff']);
      if (open) lines.push(['Chefe: ' + boss, 9, '#ffb0b0'], [kinds.size + ' tipos de inimigo · ' + bz.length + ' chefes e elites', 9, '#d8b0c0'],
        [b ? 'Melhor: Rank ' + b.rank + ' · ' + b.score + ' pts' : 'Ainda não concluída', 10, b ? RANK_COR[b.rank] : '#aab']);
      CHALLENGES.map((c, j) => [c, j]).filter(([c]) => c.stage === st.id).forEach(([c, j]) => {
        const ok = chDone(c, j), d = c.hero && HEROES.find((h) => h.key === c.hero);
        lines.push([(ok ? '✔ ' : '★ ') + 'Recompensa: ' + (d ? (ok ? 'herói ' + d.nome : 'herói secreto') : c.gold + ' ouro'), 9, ok ? '#7dff8a' : '#ffd24a']);
      });
    }
    let y = py + 15 * k;
    lines.forEach(([t, sz, c], q) => { text(t, tx, y, sz * k, c, null, 'left'); y += (q === 0 ? 17 : 14) * k; });
    // botão jogar
    const bw = 120 * k, bh = 30 * k, bx = px + pw - bw - 8 * k, by = py + ph - bh - 8 * k;
    ctx.fillStyle = open ? '#ffd24a' : '#444'; ctx.fillRect(bx, by, bw, bh);
    text(open ? 'JOGAR ►' : 'BLOQUEADA', bx + bw / 2, by + bh / 2 + 1, 12 * k, open ? '#201000' : '#999', null);
    if (!PORT) text(touchMode ? 'Toque numa bolinha · toque de novo para jogar' : '←→ fase · ↑↓ dificuldade · Enter jogar · Esc voltar', CW / 2, 352, 8, '#8f96c0');
  },
};

const stageScene = {
  paused: false,
  enter() { this.paused = false; },
  update() {
    if (KP.pause) { this.paused = !this.paused; sfx('ui'); }
    if (this.paused) {
      if (KP.tap) {
        const [x, y] = KP.tap;
        if (Math.abs(y - 190) < 14) this.paused = false;
        if (Math.abs(y - 220) < 14) { setScene(titleScene); }
      }
      if (KP.ok) this.paused = false;
      return;
    }
    game.frame++;
    // timers rodam mesmo com hitstop congelando os lutadores
    timers = timers.filter((t) => { if (--t.n <= 0) { t.fn(); return false; } return true; });
    if (hitstop > 0) { hitstop--; updateFx(); return; }
    game.time++;
    if (game.time % 90 === 0) checkUnlocks();
    if (game.tagCd > 0) game.tagCd--;
    if (game.comboT > 0 && --game.comboT === 0) game.combo = 0;
    if (KP.tag && !game.hero.dead && game.hero.state === 'atk') callAssist();
    else if (KP.tag && !game.hero.dead && game.hero.state !== 'cast') tagSwap(1);
    for (const h of game.team) if (h !== game.hero && !h.dead && h.hp < h.maxHp && game.frame % 30 === 0) h.hp += 1;
    game.hero.update();
    if (game.hero.dead && game.hero.t > 50) {
      const next = game.team.find((h) => !h.dead);
      if (next) { game.tagCd = 0; const old = game.hero; tagSwap(1); if (game.hero === old) { game.hero = next; } showBanner(game.hero.d.nome + ' assume!', '', '#ffffff', 60); }
      else if (!game.over) { game.over = true; setTimeout(() => setScene(overScene), 0); }
    }
    const slow = slowmo > 0 && (slowmo--, game.frame % 2 === 1);
    if (game.assistCd > 0) game.assistCd--;
    if (!slow) for (const e of game.enemies) e.update();
    for (const p of projs) if (!(slow && p.enemy)) p.update();
    projs = projs.filter((p) => !p.dead);
    for (const it of items) it.update();
    items = items.filter((i) => !i.dead);
    if (!slow) hazards = hazards.filter((h) => { if (++h.t === h.delay) { h.fn(); return false; } return true; });
    swings = swings.filter((s) => ++s.t < 10);
    updateFx();
    stageLogic();
    // câmera
    const hr = game.hero;
    const target = clamp(hr.x - W * 0.42 + hr.face * 30, game.locked ? game.minX : 0, Math.max(0, (game.locked ? game.maxX : game.stage.len) - W));
    camX += (target - camX) * 0.12;
    if (!game.locked) game.minX = Math.max(game.minX, camX);
    if (game.done && ++game.endT > 150) finishStage();
  },
  draw() {
    const sx = shakeT > 0 ? rnd(-shakeA, shakeA) : 0, sy = shakeT > 0 ? rnd(-shakeA, shakeA) : 0;
    if (shakeT > 0 && --shakeT === 0) shakeA = 0;
    ctx.save(); ctx.translate(sx, sy);
    drawBackdrop(camX, game.stage.tint, game.stage.bg);
    for (const p of props) if (p.layer === 0) drawProp(p, 0.85);
    drawGround();
    for (const p of props) if (p.layer === 1 && !p.broken) drawProp(p, 1);
    for (const h of hazards) {
      const k = h.t / h.delay;
      ctx.fillStyle = h.color; ctx.globalAlpha = 0.25 + 0.35 * k;
      ctx.beginPath(); ctx.ellipse(h.x - camX, GROUND + 2, h.w * (0.4 + 0.6 * k), 6, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    for (const it of items) it.draw();
    const actors = game.enemies.slice().sort((a, b) => (a.T.boss ? -1 : 0) - (b.T.boss ? -1 : 0));
    for (const e of actors) e.draw();
    for (const s of swings) {
      ctx.save(); ctx.globalAlpha = 0.5 * (1 - s.t / 10); ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = 3;
      ctx.beginPath(); const cx = s.b[0] + s.b[2] / 2 - camX, cy = s.b[1] + s.b[3] / 2;
      ctx.arc(cx - s.f * 10, cy, s.b[2] / 2, s.f > 0 ? -1.2 : Math.PI - 0.6 + 0.6, s.f > 0 ? 0.9 : Math.PI + 1.2); ctx.stroke(); ctx.restore();
    }
    for (const f of fx) if (f.ghost) drawFx(f);
    game.hero.draw();
    for (const p of projs) p.draw();
    for (const f of fx) if (!f.ghost) drawFx(f);
    for (const p of parts) {
      ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), p.sz, p.sz);
    }
    ctx.globalAlpha = 1;
    // primeiro plano
    drawForeground();
    for (const p of pops) {
      const a = 1 - p.t / 50;
      ctx.globalAlpha = clamp(a * 1.5, 0, 1);
      text(p.txt, p.x - camX, p.y - p.t * 0.6, p.big ? 15 : 11, p.c, '#000');
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (slowmo > 0) { ctx.fillStyle = 'rgba(120,180,255,' + Math.min(0.14, slowmo / 200) + ')'; ctx.fillRect(0, 0, W, H); }
    if (flashScreen > 0) { ctx.globalAlpha = flashScreen / 20; ctx.fillStyle = flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; flashScreen--; }
    drawHUD();
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,10,.7)'; ctx.fillRect(0, 0, W, H);
      text('PAUSA', W / 2, 150, 24, '#ffd24a');
      text('Continuar (Esc / Enter)', W / 2, 194, 12, '#fff');
      text('Sair para o título', W / 2, 224, 12, '#aab');
      const ML = [
        'Z golpe · ↑Z lançar · ↓Z rasteira · ar+Z aéreo · ar+↓Z mergulho', 'X especial · ↓X meditar · C golpe máximo (SP 100)',
        'Segure Z: golpe carregado · ← ← / → →: correr · correndo+Z: investida', 'Segure ↓: defesa (no tempo certo = APARAR, devolve projéteis)',
        'Shift esquiva (no último instante = câmera lenta) · Q troca · Q no meio do golpe: assistência'];
      ML.forEach((l, i) => text(l, W / 2, 258 + i * 15, 9, '#8f96c0'));
    }
  },
};
function updateFx() {
  for (const f of fx) { f.t++; f.x += f.vx; f.y += f.vy; if (f.onTick) f.onTick(); if (f.t >= f.life && f.onEnd) { f.onEnd(); f.onEnd = null; } }
  fx = fx.filter((f) => f.t < f.life);
  for (const p of parts) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g; if (p.y > GROUND + 4 && p.g > 0) { p.y = GROUND + 4; p.vy *= -0.3; p.vx *= 0.6; } }
  parts = parts.filter((p) => p.t < p.life);
  for (const p of pops) p.t++;
  pops = pops.filter((p) => p.t < 50);
  if (banner && ++banner.t > banner.life) banner = null;
}
function drawFx(f) {
  const k = f.t / f.life;
  const m = META[f.name]; if (!m) return;
  let alpha = f.ghost ? 0.35 * (1 - k) : k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
  const sc = f.sc * (f.ghost ? 1 : 1 + f.grow * k);
  const y = f.anchorBottom ? f.y - (m[3] - m[5]) * sc : f.y;
  const sy = f.anchorBottom ? sc * (k < 0.2 ? 0.4 + 3 * k : 1) : sc;
  spr(f.name, f.x, f.anchorBottom ? f.y - (m[3] - m[5]) * sy : y, { sc, sy, flip: f.flip, add: f.add && !f.ghost, alpha, rot: f.rot, tint: f.ghost ? 'rgba(120,180,255,.8)' : null });
}

function finishStage() {
  const g = game, st = g.stage;
  const secs = g.time / 60;
  let pts = 0;
  pts += secs < 240 ? 3 : secs < 360 ? 2 : 1;
  pts += g.dmgTaken < 60 ? 3 : g.dmgTaken < 160 ? 2 : 1;
  pts += g.maxCombo >= 40 ? 3 : g.maxCombo >= 20 ? 2 : 1;
  const rank = pts >= 9 ? 'S' : pts >= 7 ? 'A' : pts >= 5 ? 'B' : 'C';
  const total = g.score + g.gold * 10;
  const prev = save.best[st.id];
  if (!prev || total > prev.score) save.best[st.id] = { rank, score: total };
  save.unlocked = Math.max(save.unlocked, Math.min(STAGES.length, st.id + 1));
  save.gold += g.gold; if (g.dmgTaken < 60) stat('clean');
  persist(); checkUnlocks();
  resultScene.data = { rank, secs, total, st, cleared: true };
  setScene(resultScene);
}
const resultScene = {
  t: 0, data: null,
  enter() { this.t = 0; },
  update() { this.t++; if (this.t > 40 && (KP.ok || KP.atk || KP.tap)) setScene(mapScene); },
  draw() {
    const d = this.data;
    drawBackdrop(this.t * 0.3, null);
    ctx.fillStyle = 'rgba(5,5,18,.72)'; ctx.fillRect(0, 0, W, H);
    text('FASE CONCLUÍDA', W / 2, 60, 22, '#ffd24a');
    text(d.st.nome, W / 2, 84, 12, '#cfd8ff');
    const rows = [['Tempo', (d.secs / 60 | 0) + ':' + String(Math.round(d.secs % 60)).padStart(2, '0')], ['Combo máximo', game.maxCombo], ['Dano sofrido', game.dmgTaken], ['Inimigos', game.kills], ['Ouro', game.gold], ['Pontuação', d.total]];
    rows.forEach((r, i) => { if (this.t > 10 + i * 8) { text(r[0], 230, 130 + i * 22, 12, '#aab', null, 'left'); text(String(r[1]), 410, 130 + i * 22, 12, '#fff', null, 'right'); } });
    if (this.t > 70) {
      const c = { S: '#ffd24a', A: '#7dff8a', B: '#7fd4ff', C: '#ccc' }[d.rank];
      text(d.rank, 500, 210, 60 + Math.max(0, 90 - this.t), c, '#000');
    }
    spr(heroCast(game.hero.d), 140, 260, { screen: 1, sc: 1.6 });
    if (this.t > 40) text('Enter / toque para continuar', W / 2, 330, 10, '#8f96c0');
  },
};
const overScene = {
  t: 0, sel: 0,
  enter() { this.t = 0; },
  update() {
    this.t++;
    if (this.t < 40) return;
    if (KP.tap) { const y = KP.tap[1]; this.sel = y < 230 ? 0 : 1; KP.ok = true; }
    if (KP.up || KP.down) this.sel ^= 1;
    if (KP.ok || KP.atk) {
      if (game.stage.endless) { save.gold += game.gold; save.best[99] = { rank: 'Onda ' + game.wave, score: Math.max(game.score, (save.best[99] || {}).score || 0) }; persist(); }
      if (this.sel === 0) { newGame(game.stage, game.diff); setScene(stageScene); } else setScene(titleScene);
    }
  },
  draw() {
    stageScene.draw();
    ctx.fillStyle = 'rgba(30,0,0,' + Math.min(0.75, this.t / 60) + ')'; ctx.fillRect(0, 0, W, H);
    text(game.stage.endless ? 'FIM DA ARENA' : 'DERROTA', W / 2, 140, 28, '#ff5050', '#000');
    if (game.stage.endless) text('Ondas sobrevividas: ' + Math.max(0, game.wave - 1) + ' · Pontos ' + game.score, W / 2, 168, 12, '#fff');
    text((this.sel === 0 ? '» ' : '') + 'Tentar de novo', W / 2, 210, 13, this.sel === 0 ? '#ffd24a' : '#ccc');
    text((this.sel === 1 ? '» ' : '') + 'Título', W / 2, 240, 13, this.sel === 1 ? '#ffd24a' : '#ccc');
  },
};
function setScene(s) { if (scene) persist(); scene = s; s.enter && s.enter(); for (const k in KP) delete KP[k]; touches.clear(); refreshTouch(); }

// ------------------------------------------------------------ desenho do mundo
function drawBackdrop(cx, tint, band) {
  if (band && IMG[band]) return drawBand(cx, tint, band);
  // céu
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d0f2e'); g.addColorStop(0.6, '#2a2160'); g.addColorStop(1, '#151230');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // panorama do banner (2x), parallax 0.35, espelhado alternadamente para emendar
  const BS = (GROUND + 10) / IMG.bg.height, bw = IMG.bg.width * BS, bh = IMG.bg.height * BS, off = -((cx * 0.35) % (bw * 2));
  for (let i = -1; i < 3; i++) {
    const x = off + i * bw;
    if (x > W || x + bw < 0) continue;
    ctx.save();
    if (((i % 2) + 2) % 2) { ctx.translate(x + bw, 0); ctx.scale(-1, 1); ctx.drawImage(IMG.bg, 0, 0, IMG.bg.width, IMG.bg.height, 0, GROUND - bh + 10, bw, bh); }
    else ctx.drawImage(IMG.bg, 0, 0, IMG.bg.width, IMG.bg.height, x, GROUND - bh + 10, bw, bh);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(12,10,36,.55)'; ctx.fillRect(0, 0, W, H);
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }
}
// fundos de parallax do pack Universo: céu em degradê + faixa ampliada 3x
const BAND_SKY = { band1: ['#0a0c34'], band2: ['#0e0a2a'], band3: ['#160a30'], pano_lake: ['#0c0a2c'], pano_moon: ['#0a0c34'], pano_a: ['#0c0a30'], pano_b: ['#0e0a30'], pano_c: ['#0a0a2c'], pano_d: ['#0c0a32'] };
function drawBand(cx, tint, band) {
  const im = IMG[band], c = BAND_SKY[band];
  const SC = Math.min(3, (GROUND + 14) / im.height), top0 = GROUND - im.height * SC + 14, tc = BAND_TOP[band] || [40, 30, 90];
  const rgb = (a) => `rgba(${tc[0]},${tc[1]},${tc[2]},${a})`;
  const g = ctx.createLinearGradient(0, 0, 0, top0 + 8);
  g.addColorStop(0, c[0]); g.addColorStop(1, rgb(1));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // estrelas fixas
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  for (let i = 0; i < 40; i++) { const x = (i * 97 + 13) % W, y = (i * 53 + 7) % 130; ctx.fillRect(x, y, 1 + (i % 3 === 0), 1); }
  const sc = SC, bw = im.width * sc, bh = im.height * sc, top = GROUND - bh + 14;
  // a borda de cima da faixa se funde no céu
  const off = -((cx * 0.3) % (bw * 2));
  for (let i = -1; i < 3; i++) {
    const x = off + i * bw;
    if (x > W || x + bw < 0) continue;
    ctx.save();
    if (((i % 2) + 2) % 2) { ctx.translate(x + bw, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, im.width, im.height, 0, top, bw, bh); }
    else ctx.drawImage(im, 0, 0, im.width, im.height, x, top, bw, bh);
    ctx.restore();
  }
  const fade = ctx.createLinearGradient(0, top, 0, top + 36);
  fade.addColorStop(0, rgb(1)); fade.addColorStop(1, rgb(0));
  ctx.fillStyle = fade; ctx.fillRect(0, top - 1, W, 37);
  ctx.fillStyle = 'rgba(12,10,36,.35)'; ctx.fillRect(0, 0, W, H);
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }
}
function drawProp(p, par) {
  const m = META[p.name];
  const x = p.x - camX * par + camX * 0; // posição de mundo com parallax
  const sx = p.x - camX * par;
  if (sx < -m[2] - 20 || sx > W + m[2] + 20) return;
  ctx.save();
  if (p.layer === 0) ctx.globalAlpha = 0.95;
  spr(p.name, sx + camX, GROUND - (p.layer === 0 ? 8 : 0), { sc: p.layer === 0 ? 1 : 0.9 });
  ctx.restore();
  void x;
}
function drawGround() {
  const m = META.t_wall, tw = m[2];
  // chão de pedra (tile repetido)
  for (let x = -((camX) % tw) - tw; x < W + tw; x += tw) {
    ctx.drawImage(IMG.atlas, m[0], m[1], m[2], m[3], Math.round(x), GROUND - 6, m[2], m[3]);
  }
  ctx.fillStyle = '#100c24'; ctx.fillRect(0, GROUND - 6 + m[3], W, H);
}
function drawForeground() {
  const m = META.grass3, tw = m[2] * 1.2;
  ctx.globalAlpha = 0.9;
  for (let x = -((camX * 1.25) % (tw * 3)) - tw; x < W + tw; x += tw * 3) {
    ctx.drawImage(IMG.atlas, m[0], m[1], m[2], 18, Math.round(x), H - 14, m[2] * 1.2, 22);
  }
  ctx.globalAlpha = 1;
}
function text(t, x, y, size, color, stroke, align = 'center') {
  ctx.font = 'bold ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke !== null) { ctx.lineWidth = Math.max(2, size / 5); ctx.strokeStyle = stroke || '#000'; ctx.strokeText(t, x, y); }
  ctx.fillStyle = color; ctx.fillText(t, x, y);
}
function bar(x, y, w, h, v, c, bg = '#1a1630') {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c; ctx.fillRect(x, y, Math.round(w * clamp(v, 0, 1)), h);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, Math.round(w * clamp(v, 0, 1)), 1);
}
function drawPortrait(d, x, y, size) {
  if (d.port) {
    const pm = META[d.port];
    ctx.drawImage(IMG.atlas, pm[0] + pm[2] * 0.22, pm[1], pm[2] * 0.56, pm[3] * 0.5, x, y, size, size * (pm[3] * 0.5) / (pm[2] * 0.56));
    return;
  }
  // cabeça do quadro parado, ampliada
  const m = META[heroIdle(d)], hw = Math.min(m[2], 34);
  const sx = clamp(m[4] - hw / 2, 0, m[2] - hw);
  ctx.drawImage(ATL[m[6]], m[0] + sx, m[1], hw, hw, x, y, size, size);
}
function drawHUD() {
  if (!PORT) { hudLeft(); hudRight(touchMode && OX < 24 ? W - 40 : W - 14); }
  hudGame();
}
function drawPortraitHUD() {
  const sc = Math.min(1.55, (OY - 8) / 80);
  ctx.save(); ctx.translate(4, 4); ctx.scale(sc, sc); hudLeft(); ctx.restore();
  ctx.save(); ctx.translate(CW - 8, 6); ctx.scale(sc, sc); hudRight(0); ctx.restore();
}
function hudLeft() {
  const hr = game.hero;
  // retrato
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(6, 6, 54, 54);
  ctx.strokeStyle = ELEM[hr.d.elem]; ctx.lineWidth = 2; ctx.strokeRect(6, 6, 54, 54);
  ctx.save(); ctx.beginPath(); ctx.rect(7, 7, 52, 52); ctx.clip();
  drawPortrait(hr.d, 7, 7, 52);
  ctx.restore();
  text(hr.d.nome + ' · ' + hr.d.titulo, 66, 13, 11, '#fff', null, 'left');
  bar(66, 22, 150, 9, hr.hp / hr.maxHp, hr.hp / hr.maxHp < 0.3 ? '#ff4040' : '#5fe07a');
  bar(66, 35, 150, 6, hr.sp / 100, hr.sp >= 100 ? (game.frame >> 3) % 2 ? '#ffd24a' : '#fff4b0' : '#5aa0ff');
  if (hr.sp >= 100) text('C: ' + hr.d.ult.nome, 220, 38, 9, '#ffd24a', null, 'left');
  // equipe
  game.team.forEach((h, i) => {
    if (h === hr) return;
    const x = 66 + (i - (i > game.heroIdx ? 1 : 0)) * 0 + (game.team.indexOf(h) > game.heroIdx ? 1 : 0) * 78;
    const xx = 66 + (game.team.filter((o) => o !== hr).indexOf(h)) * 78;
    void x;
    spr(heroIdle(h.d), xx + 10, 70, { screen: 1, sc: h.d.fr ? 0.3 : 0.32, alpha: h.dead ? 0.3 : 1 });
    bar(xx + 22, 56, 50, 4, h.hp / h.maxHp, h.dead ? '#444' : '#5fe07a');
    bar(xx + 22, 62, 50, 3, h.sp / 100, '#5aa0ff');
  });
  if (game.tagCd > 0) text('troca ' + Math.ceil(game.tagCd / 60) + 's', 66, 76, 8, '#889', null, 'left');
  else text(touchMode ? '⇄ trocar' : 'Q: trocar', 66, 76, 8, '#aab', null, 'left');
  if (game.team.length > 1) {
    const ok = !game.assistCd;
    text(ok ? 'ASSIST pronta (ataque+' + (touchMode ? '⇄' : 'Q') + ')' : 'assist ' + Math.ceil(game.assistCd / 60) + 's', 120, 76, 8, ok ? '#7dff8a' : '#889', null, 'left');
  }
}
function hudRight(rx) {
  text(String(game.score).padStart(7, '0'), rx, 14, 13, '#fff', null, 'right');
  spr('i_coin', rx - 52, 33, { screen: 1, sc: 0.3 });
  text(String(game.gold), rx, 32, 11, '#ffd24a', null, 'right');
  if (game.stage.endless) text('Onda ' + game.wave, rx, 48, 11, '#7fd4ff', null, 'right');
}
function hudGame() {
  // combo
  if (game.combo >= 2) {
    const s = 14 + Math.min(10, game.combo / 5);
    text(game.combo + ' HITS', W - 18, 92, s, '#ffd24a', '#4a1000', 'right');
    bar(W - 90, 104, 72, 3, game.comboT / 120, '#ffd24a');
  }
  // chefe
  const b = game.bossRef;
  if (b && !b.dead) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(140, H - 40, 360, 26);
    text(b.T.boss, W / 2, H - 33, 10, '#ffb0b0', null);
    bar(150, H - 24, 340, 6, b.hp / b.maxHp, b.phase2 ? '#ff3030' : '#d04060');
  }
  // seta de avanço
  if (!game.locked && !game.done && !game.stage.endless && (game.frame >> 4) % 2) text('AVANCE ►', W - 60, 160, 14, '#ffffff');
  if (banner) {
    const k = banner.t / banner.life, a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 118, W, banner.sub ? 52 : 36);
    text(banner.txt, W / 2, 136, 22, banner.c, '#000');
    if (banner.sub) text(banner.sub, W / 2, 160, 11, '#dde');
    ctx.globalAlpha = 1;
  }
}
function drawTouch() {
  if (PORT) {
    const g = ctx.createLinearGradient(0, ZT - 4, 0, CH);
    g.addColorStop(0, '#14122a'); g.addColorStop(1, '#07070f'); ctx.fillStyle = g; ctx.fillRect(0, ZT - 4, CW, CH - ZT + 4);
    ctx.fillStyle = ELEM[game.hero.d.elem]; ctx.globalAlpha = 0.5; ctx.fillRect(0, ZT - 4, CW, 2); ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = PORT ? 0.55 : 0.35;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(STICK.x, STICK.y, STICK.r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  const v = stickVec ? [clamp(stickVec[0], -STICK.r, STICK.r), clamp(stickVec[1], -STICK.r, STICK.r)] : [0, 0];
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(STICK.x + v[0] * 0.6, STICK.y + v[1] * 0.6, STICK.r * 0.36, 0, 7); ctx.fill();
  for (const b of TB) {
    const on = K[b.a];
    ctx.globalAlpha = on ? 0.75 : PORT ? 0.55 : 0.35;
    ctx.fillStyle = b.a === 'ult' && game.hero.sp >= 100 ? '#ffd24a' : '#000';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = 0.9; text(b.label, b.x, b.y + 1, Math.round(b.r * 0.7), '#fff', null);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------ laço
function resize() {
  const vw = innerWidth, vh = innerHeight, dpr = window.devicePixelRatio || 1;
  PORT = vh > vw * 1.05;
  if (PORT) { CW = W; CH = Math.round(clamp(W * vh / vw, H + 200, 1400)); OX = 0; OY = Math.round(clamp((CH - H) * 0.2, 70, 132)); }
  else { CH = H; CW = Math.round(clamp(H * vw / vh, W, 860)); OX = Math.round((CW - W) / 2); OY = 0; }
  const s = Math.min(vw / CW, vh / CH);
  // resolução real do aparelho (nítido em telas retina), sempre múltiplo inteiro do pixel lógico
  PIX = Math.max(1, Math.min(4, Math.round(s * dpr)));
  cv.width = CW * PIX; cv.height = CH * PIX;
  cv.style.width = Math.round(CW * s) + 'px'; cv.style.height = Math.round(CH * s) + 'px';
  layoutTouch();
}
addEventListener('resize', resize); resize();

function step() {
  if (!isReady()) return;
  scene.update();
  for (const k in KP) delete KP[k];
}
function render() {
  ctx.setTransform(PIX, 0, 0, PIX, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#07070f'; ctx.fillRect(0, 0, CW, CH);
  if (!isReady()) { text('Carregando…', CW / 2, CH / 2, 14, '#fff'); return; }
  if (scene.full) scene.draw();
  else {
    const vy = viewY();
    if (vy > 0 && vy !== OY || (PORT && scene !== stageScene)) { // menus em pé: cenário cobre a tela inteira
      const cs = CH / H; ctx.save(); ctx.translate((CW - W * cs) / 2, 0); ctx.scale(cs, cs);
      drawBackdrop(game ? camX : 0, 'rgba(10,8,30,.5)', game && game.stage.bg); ctx.restore();
      ctx.fillStyle = 'rgba(5,5,18,.72)'; ctx.fillRect(0, 0, CW, CH);
    }
    ctx.save(); ctx.translate(OX, vy); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    scene.draw(); ctx.restore();
    if (OX > 0) { // bordas laterais: continua o cenário escurecido
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(OX - 1, 0, 1, CH); ctx.fillRect(OX + W, 0, 1, CH);
    }
    if (scene === stageScene || scene === overScene) {
      if (PORT) drawPortraitHUD();
      if (touchMode && scene === stageScene && !stageScene.paused) drawTouch();
    }
  }
  drawToasts();
}
let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (window.__manual) return;
  acc += Math.min(100, now - last); last = now;
  let n = 0;
  while (acc >= 1000 / 60 && n < 4) { step(); acc -= 1000 / 60; n++; }
  render();
}
if (!save.heroes) { // saves antigos: mantém quem já estava na equipe
  save.heroes = BASE_HEROES.concat((save.team || []).filter((k) => !BASE_HEROES.includes(k)));
}
checkUnlocks();
setScene(titleScene);
requestAnimationFrame(loop);

// gancho para testes automatizados
window.V2 = {
  get game() { return game; }, get scene() { return scene; }, get projs() { return projs; }, K, KP, STAGES, ENDLESS, HEROES, ETYPES,
  step(n = 1) { for (let i = 0; i < n; i++) step(); render(); },
  start(i, diff = 'normal') { newGame(i === 99 ? ENDLESS : STAGES[i], diff); setScene(stageScene); },
  scenes: { titleScene, mapScene, stageScene, resultScene, overScene, teamScene, dojoScene, chalScene }, checkUnlocks, CHALLENGES, setScene, Enemy, Item, Proj, save, get slowmo() { return slowmo; },
  ready: () => isReady(), audio: () => ({ ctx: !!AC, loaded: Object.keys(BUF).length, plays: Object.assign({}, playCount) }), layout: () => ({ CW, CH, OX, OY, PIX, PORT, TB, STICK }),
};
})();
