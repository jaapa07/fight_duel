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
let poses, monstros;
let loaded = 0, ATL = [], whites = [], tintCache = {};
for (const [k, src] of Object.entries(SRCS)) {
  IMG[k] = new Image();
  IMG[k].onload = () => { if (++loaded === NIMG) onLoaded(); };
  IMG[k].src = src;
}
const isReady = () => loaded >= NIMG;
function onLoaded() {
  menuArt();home.hidden=scene!==titleScene;
  ATL = [IMG.atlas, IMG.atlas2, IMG.atlas3];
  poses=RoninPoses(HEROES,ATL,META);monstros=RoninMonstros(ATL,META);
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

let camX = 0, shakeT = 0, shakeA = 0, zoomP = 0;
const zoomTo = (v) => { zoomP = Math.max(zoomP, v); };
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

// criatura animada: st = idle | walk | wind | atk | hurt; sempre olhando para a direita antes do espelho
function beast(name, st, i, x, y, o = {}) {
  const sx = o.sc || 1, sy = o.sy || sx, a = o.alpha == null ? 1 : clamp(o.alpha, 0, 1);
  ctx.save(); ctx.translate(Math.round(x - (o.screen ? 0 : camX)), Math.round(y));
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  const put = (f, dx = 0, dy = 0) => ctx.drawImage(f.c, -f.ox * sx + dx, -f.oy * sy + dy, f.w * sx, f.h * sy);
  if (o.rim) { ctx.globalAlpha = a * (o.rimA || 1); const f = monstros.frame(name, st, i, o.rim, 1); for (const [p, q] of [[-1, 0], [1, 0], [0, -1]]) put(f, p, q); }
  ctx.globalAlpha = a; put(monstros.frame(name, st, i, o.tint));
  if (o.flash > 0) { ctx.globalAlpha = a * clamp(o.flash, 0, 1); put(monstros.frame(name, st, i, '#fff', 1)); }
  ctx.restore();
}

// ------------------------------------------------------------ áudio
let AC = null, master = null;
// efeitos autorais (gerados por tools/compor_sfx.py): grupos com variantes, tom aleatório 0,94–1,06 e limitador no fim do mix
const SFXF = {
  swing: ['sword_swing_01', 'sword_swing_02', 'sword_swing_03'], swingH: ['sword_swing_heavy'],
  light: ['hit_light_01', 'hit_light_02', 'hit_light_03', 'hit_light_04'], heavy: ['hit_heavy_01', 'hit_heavy_02', 'hit_heavy_03'],
  crit: ['hit_critical'], armor: ['hit_armor'], defeat: ['enemy_defeat'], dash: ['dash'], charge: ['magic_charge'], impact: ['magic_impact'],
  boom: ['boom_01', 'boom_02'], jump: ['jump'], hurt: ['hurt_01', 'hurt_02'], ult: ['ult'], coin: ['coin_01', 'coin_02'], spark: ['spark'],
  ui: ['ui_move'], ok: ['ui_ok'], deny: ['ui_deny'], parry: ['parry'], toss: ['toss'],
};
// disparos: um timbre por família de elemento
const SHOT = { fogo: 'fogo', dragao: 'fogo', oni: 'fogo', sangue: 'fogo', fatuo: 'sombra', sombra: 'sombra', gelo: 'gelo', espirito: 'gelo',
  raio: 'raio', vento: 'vento', petala: 'vento', luz: 'luz', alquimia: 'luz', terra: 'terra' };
for (const k of new Set([...Object.values(SHOT), 'orb'])) SFXF['shot_' + k] = ['shot_' + k + '_01', 'shot_' + k + '_02'];
const SVOL = { swing: 0.42, swingH: 0.5, light: 0.72, heavy: 0.88, crit: 0.9, armor: 0.75, defeat: 0.6, dash: 0.5, charge: 0.55, impact: 0.7,
  boom: 0.78, jump: 0.32, hurt: 0.75, ult: 0.85, coin: 0.5, spark: 0.36, ui: 0.32, ok: 0.42, deny: 0.5, parry: 0.85, toss: 0.45 };
// apelidos dos sons antigos sintetizados -> grupos novos
const SALIAS = { hit: 'light', slash: 'swing', big: 'boom', coin: 'coin', jump: 'jump', ult: 'ult', hurt: 'hurt', magic: 'spark', ui: 'ui', ok: 'ok', deny: 'deny' };
let lastShot = -1;
function shotSfx(p) {
  if (p.bomb) { play('toss', 0.8); return; }
  const e = typeof p.elem === 'string' ? p.elem : p.owner && p.owner.d && p.owner.d.elem;
  if (play('shot_' + (SHOT[e] || 'orb'), p.enemy ? 0.62 : 0.9) && AC) lastShot = AC.currentTime;
}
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
    fetch(window.RONIN_AUDIO?.[n] || 'assets/sfx/' + n + '.wav').then((r) => r.arrayBuffer())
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
    if (lastPlay[group] && now - lastPlay[group] < (group.startsWith('shot') ? 0.07 : 0.035)) return true; // sem empilhar o mesmo som no mesmo instante
    lastPlay[group] = now; playCount[group] = (playCount[group] || 0) + 1;
    const src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = buf; src.playbackRate.value = rate || 0.94 + Math.random() * 0.12;
    g.gain.value = (SVOL[group] ?? 0.5) * vol; src.connect(g); g.connect(audioOut()); src.start();
    return true;
  } catch (e) { return false; }
}
function sfx(type) {
  try {
    if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); loadSamples(); window.RoninMusica?.init(AC, audioOut()); }
    if (AC.state === 'suspended') AC.resume();
    if (save.mute || type === 'none') return;
    if (type === 'magic' && AC.currentTime - lastShot < 0.08) return; // o disparo já soou neste instante
    if (SALIAS[type] && play(SALIAS[type])) return;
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
  KeyE: 'tech', KeyQ: 'tag', KeyT: 'tag', Escape: 'pause', KeyP: 'pause', Enter: 'ok', KeyM: 'mute',
};
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'TEXTAREA') { if (e.code === 'Escape') { e.preventDefault(); KP.pause = true; } return; } // digitando o código do progresso
  const a = KEYMAP[e.code]; if (!a || e.ctrlKey || e.metaKey) return;
  e.preventDefault(); if (!K[a]) KP[a] = true; K[a] = true; touchMode = false; padMode = false;
  if (!AC || AC.state === 'suspended') sfx('none'); // áudio precisa nascer dentro do gesto do jogador
});
addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) K[a] = false; });

// ------------------------------------------------------------ controle de videogame (padrão Xbox/PlayStation)
let padMode = false, pad = null, padOff = false, padMenu = null, padRep = 0;
const PADF = { 0: 'jump', 1: 'dash', 2: 'atk', 3: 'sp', 4: 'tag', 5: 'tech', 7: 'ult', 9: 'pause' };          // na luta
const PADM = { 0: 'ok', 1: 'pause', 2: 'tag', 3: 'tag', 4: 'sp', 5: 'ult', 9: 'ok' };                          // nos menus
const PADT = Object.assign({}, PADM, { 0: 'atk' });                                                             // equipe: A marca, Start confirma
const DIRS = ['left', 'right', 'up', 'down'];
function padPoll() {
  if (padOff || !navigator.getGamepads) return;
  let g = null;
  try { for (const q of navigator.getGamepads()) if (q && q.connected && q.buttons.length >= 10 && (!g || q.mapping === 'standard')) g = q; } catch (e) { padOff = true; return; }
  const menu = scene !== stageScene || stageScene.paused || !!game.pick || !!game.talk;
  if (!g) { if (pad) { pad = null; for (const k in K) if (k.startsWith('p_') && K[k]) { K[k.slice(2)] = false; K[k] = false; } if (!menu) stageScene.paused = true; } return; }
  pad = g;
  const on = (i) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > 0.4); }, ax = g.axes[0] || 0, ay = g.axes[1] || 0, want = {};
  if (on(14) || ax < -0.38) want.left = 1; if (on(15) || ax > 0.38) want.right = 1;
  if (on(12) || ay < -0.55) want.up = 1; if (on(13) || ay > 0.55 || (!menu && on(6))) want.down = 1; // LT também defende
  const map = menu ? (scene === teamScene ? PADT : PADM) : PADF; for (const i in map) if (on(i)) want[map[i]] = 1;
  if (Object.keys(want).length && !padMode) { padMode = true; touchMode = false; }
  // ao trocar de luta para menu, o botão que já estava apertado não vale como toque novo
  const swap = padMenu !== menu; padMenu = menu;
  for (const a of ['left', 'right', 'up', 'down', 'atk', 'jump', 'sp', 'ult', 'dash', 'tag', 'tech', 'pause', 'ok']) {
    if (want[a] && !K['p_' + a]) { if (!swap) KP[a] = true; K[a] = true; }
    if (!want[a] && K['p_' + a]) K[a] = false;
    K['p_' + a] = !!want[a];
  }
  padRep = menu && DIRS.some((a) => want[a]) ? padRep + 1 : 0;
  if (padRep > 22 && padRep % 7 === 0) for (const a of DIRS) if (want[a]) KP[a] = true;
}
// nos avisos, troca o nome da tecla pelo botão do controle
const PADN = { Enter: 'A', Esc: 'B', 'Espaço': 'A', Shift: 'B', Z: 'X', X: 'Y', C: 'RT', E: 'RB', Q: 'LB', Setas: 'Direcional' };
const kn = (t) => (padMode ? String(t).replace(/(^|[^A-Za-zÀ-ú])(Enter|Espaço|Esc|Shift|Setas|[ZXCEQ])(?![A-Za-zÀ-ú])/g, (m, a, k) => a + PADN[k]) : t);
// tremor no controle ou no celular, só em golpes que importam
function buzz(ms, a = 0.5) {
  if (save.vib === false) return;
  try {
    if (padMode && pad) { const v = pad.vibrationActuator; if (v && v.playEffect) { const r = v.playEffect('dual-rumble', { duration: ms * 1.6, strongMagnitude: a, weakMagnitude: a * 0.6 }); if (r && r.catch) r.catch(() => {}); } }
    else if (touchMode && navigator.vibrate) navigator.vibrate(ms);
  } catch (e) { /* sem vibração */ }
}

// ------------------------------------------------------------ código do progresso: leva o save para outro aparelho
const soma = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
function saveCode() {
  const b = new TextEncoder().encode(JSON.stringify(save)); let t = ''; for (const c of b) t += String.fromCharCode(c);
  const d = btoa(t).replace(/=+$/, ''); return 'RV1-' + soma(d) + '-' + d;
}
// só entram números, textos curtos, listas e objetos simples; o resto é descartado
function limpa(v, n = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? clamp(v, -1e9, 1e9) : 0;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.slice(0, 40);
  if (n > 6 || !v || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) return v.slice(0, 200).map((q) => limpa(q, n + 1)).filter((q) => q !== undefined);
  const o = {}; for (const k of Object.keys(v).slice(0, 400)) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue; const q = limpa(v[k], n + 1); if (q !== undefined) o[k] = q; } return o;
}
function readCode(txt) {
  const m = /^RV1-([0-9a-z]+)-([A-Za-z0-9+/]+)$/.exec(String(txt).replace(/\s+/g, '')); if (!m || soma(m[2]) !== m[1]) return null;
  try {
    const o = limpa(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))))), obj = (q) => q && typeof q === 'object' && !Array.isArray(q);
    if (!obj(o) || typeof o.unlocked !== 'number' || !Array.isArray(o.heroes) || !obj(o.journey)) return null;
    const known = (l) => [...new Set(Array.isArray(l) ? l : [])].filter((k) => HEROES.some((h) => h.key === k));
    o.unlocked = clamp(Math.floor(o.unlocked), 1, STAGES.length); o.gold = clamp(Math.floor(o.gold) || 0, 0, 9999999);
    o.heroes = known(BASE_HEROES.concat(o.heroes)); o.team = known(o.team).filter((k) => o.heroes.includes(k)).slice(0, 3); if (!o.team.length) o.team = BASE_HEROES.slice(0, 3);
    for (const k of ['best', 'up', 'xp', 'stats', 'hist']) if (k in o && !obj(o[k])) delete o[k];
    for (const k in o.up || {}) o.up[k] = clamp(Math.floor(o.up[k]) || 0, 0, DOJO_MAX);
    for (const k in o.best || {}) if (!obj(o.best[k])) delete o.best[k];
    if (Array.isArray(o.claimed) === false) delete o.claimed;
    const J = o.journey; for (const k of ['bag', 'secrets', 'badges', 'visits', 'seals']) if (!Array.isArray(J[k])) J[k] = k === 'bag' ? [0] : []; if (!obj(J.builds)) J.builds = {}; if (J.daily && !(obj(J.daily) && obj(J.daily.counts) && Array.isArray(J.daily.paid))) delete J.daily;
    return o;
  } catch (e) { return null; }
}
function useCode(o) {
  try { localStorage.setItem(SAVE_KEY + '_antes', JSON.stringify(save)); } catch (e) {} // cópia de segurança do que havia aqui
  const J = o.journey; for (const k in journey) delete journey[k]; Object.assign(journey, J);
  for (const k in save) delete save[k]; Object.assign(save, o); save.journey = journey; persist(); checkUnlocks();
}

// toque: joystick à esquerda, botões à direita (coordenadas lógicas)
let touchMode = 'ontouchstart' in window;
const TB0 = [
  { a: 'atk', x: 560, y: 300, r: 30, label: 'Z' },
  { a: 'jump', x: 612, y: 250, r: 24, label: '▲' },
  { a: 'sp', x: 500, y: 318, r: 22, label: 'X' },
  { a: 'tech', x:503, y:214, r:19, label:'E' },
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
  for (const a of ['left', 'right', 'up', 'down', 'atk', 'jump', 'sp', 'ult', 'dash', 'tag', 'tech', 'pause']) {
    if (want[a] && !K['t_' + a]) { KP[a] = true; K[a] = true; }
    if (!want[a] && K['t_' + a]) K[a] = false;
    K['t_' + a] = !!want[a];
  }
}
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (e.pointerType !== 'mouse') touchMode = true;
  padMode = false;
  if (!AC || AC.state === 'suspended') sfx('none');
  const [x, y] = toLogical(e);
  KP.tap = [x - OX, y - viewY()]; KP.tapC = [x, y];
  if (portMap) { const q = portTap(x, y); if (q) KP.tap = q; else delete KP.tap; }
  if (!touchMode || scene !== stageScene || stageScene.paused || game.pick || game.talk) return;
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
function shake(a, t) { if (a >= 5) buzz(Math.min(80, a * 7), Math.min(1, a / 10)); shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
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
// Combo de 4 golpes: corte, retorno, estocada e um arremate exclusivo de cada herói.
// No ar: 3 golpes em sequência; o último crava o inimigo no chão.
const FIN = {
  ren: { nome: 'Trilha de Brasas', k: 'wave', n: 3, dmg: 9 }, yuki: { nome: 'Pico de Gelo', k: 'rise', dmg: 12, freeze: 70 }, kuro: { nome: 'Bote da Víbora', k: 'step', dmg: 12 },
  akira: { nome: 'Cruz Carmesim', k: 'cross', dmg: 11 }, hotaru: { nome: 'Estilhaços de Neve', k: 'fan', n: 4, dmg: 6 }, nami: { nome: 'Maré Negra', k: 'pull', dmg: 12 }, hayate: { nome: 'Roda do Vendaval', k: 'spin', dmg: 10, kb: 8 },
  raiden: { nome: 'Corrente de Raios', k: 'chain', n: 3, dmg: 11 }, hana: { nome: 'Flor da Aurora', k: 'rise', dmg: 9, heal: 3 }, tsubaki: { nome: 'Almas Gêmeas', k: 'fan', n: 2, dmg: 10, homing: 1 }, shiro: { nome: 'Três Chamas', k: 'fan', n: 3, dmg: 7, homing: 1 },
  sakura: { nome: 'Ciranda de Pétalas', k: 'spin', dmg: 6, n: 3 }, daichi: { nome: 'Fenda da Montanha', k: 'wave', n: 2, dmg: 13, w: 74 }, rin: { nome: 'Cruz de Sangue', k: 'cross', dmg: 9, heal: 3 }, jun: { nome: 'Dragão Ascendente', k: 'rise', dmg: 14, up: -9.5 },
  touya: { nome: 'Trio Explosivo', k: 'bombs', n: 3 }, goro: { nome: 'Abalo Oni', k: 'wave', n: 2, dmg: 12, w: 70, both: 1 },
};
for (const d of HEROES) {
  const [a, b, c] = d.combo.map((m) => Object.assign({}, m)), heavy = d.kit === 'heavy';
  const mid = Object.assign({}, b, { pose: heavy ? 'sweep' : 'rush', lunge: heavy ? 2 : 3.6 });
  if (mid.box && !heavy) { mid.box = [0, -58, mid.box[2] + 16, 40]; mid.dur = Math.max(10, mid.dur - 2); }
  d.combo = [Object.assign(a, { pose: 'cut' }), Object.assign(b, { pose: 'back' }), mid, Object.assign(c, { pose: 'finish', fin: FIN[d.key], elem: 1 })];
  const air = Object.assign({}, d.air, { pose: 'air', airborne: 1 }), dm = air.dmg || 9;
  d.air = air;
  d.airCombo = [air, Object.assign({}, air, { pose: 'back' }),
    { f: 'atk2', dur: 22, act: [5, 11], box: [-12, -78, 84, 100], dmg: Math.round(dm * 1.6), kb: 2, up: -2, big: 1, smash: 1, pose: 'finish', airborne: 1 }];
  d.launcher = Object.assign({}, d.launcher, { lift: 1 });
}
// Golpes por seta: valem soltos ou no meio do combo. Depois de um deles, o próximo Z já é o arremate.
const ARROW = {
  fwd: { nome: 'Avanço', a: '→', f: 'atk1', dur: 20, act: [4, 10], box: [0, -60, 84, 46], dmg: 14, kb: 5, up: -2, big: 1, lunge: 8, pose: 'rush', chain: 1 },
  back: { nome: 'Recuo cortante', a: '←', f: 'atk1', dur: 19, act: [3, 9], box: [-4, -70, 88, 70], dmg: 12, kb: 4, up: -2, lunge: -7, pose: 'back', chain: 1, safe: 10 },
  airUp: { nome: 'Lua crescente', a: '↑', f: 'atk2', dur: 18, act: [3, 9], box: [-10, -100, 78, 104], dmg: 11, kb: 1, up: -6.5, pose: 'lift', airborne: 1, hop: -4.2 },
  airFwd: { nome: 'Corte rasante', a: '→', f: 'atk1', dur: 18, act: [3, 10], box: [0, -62, 80, 50], dmg: 12, kb: 3, up: -3, pose: 'rush', airborne: 1, push: 5.5 },
};
for (const d of HEROES) { d.sweep = Object.assign({}, d.sweep, { chain: 1, nome: 'Rasteira', a: '↓' }); Object.assign(d.launcher, { nome: 'Lançador', a: '↑' }); }
// lista mostrada em Pausa → Golpes: [setas, botão, nome]
const moveList = (d) => [
  ['', 'ZZZZ', 'Combo · ' + d.combo[3].fin.nome], ['↑', 'Z', 'Lançador (▲ para seguir)'], ['→', 'Z', 'Avanço (toque a seta e Z)'], ['←', 'Z', 'Recuo cortante (no combo)'], ['↓', 'Z', 'Rasteira'],
  ['→→', 'Z', 'Investida (correndo)'], ['', 'Z…', 'Golpe carregado (segure)'],
  ['▲', 'ZZZ', 'Combo aéreo e cravada'], ['▲↑', 'Z', 'Lua crescente'], ['▲→', 'Z', 'Corte rasante'], ['▲↓', 'Z', 'Mergulho'],
  ['', 'X', d.special.nome], ['↑', 'X', 'Pilar · ' + ELEM_NOME[d.elem]], ['▲', 'X', ['heal', 'fury'].includes(d.special.kind) ? d.special.nome : 'Rajada aérea'], ['↓', 'X', 'Meditar (40 SP)'],
  ['', 'E', techniques[d.key][0]], ['', 'C', d.ult.nome],
];
// efeito extra do arremate, no instante em que ele conecta
function finisher(h, F) {
  const f = h.face, x = h.x, E = EFX[h.d.elem] || EFX.fogo;
  const M = (o) => Object.assign({ dmg: F.dmg, kb: 3, up: F.up || -5, elem: 1, big: 1, freeze: F.freeze }, o);
  const erupt = (px, w, m, set = new Set(), k = 1) => { addFx(E.ground, px, GROUND + 3, { sc: E.gs * k, life: 24, anchorBottom: 1, tint: E.tint }); return hitEnemies([px - w / 2, GROUND - 96, w, 96], h, m, set, 0, x); };
  const front = (r) => game.enemies.filter((e) => !e.dead && (e.x - x) * f > -16 && Math.abs(e.x - x) < r).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  if (F.k === 'wave') for (let i = 0; i < F.n; i++) later(3 + i * 5, () => { for (const s of F.both ? [f, -f] : [f]) erupt(x + s * (76 + i * 46), F.w || 52, M(), new Set(), F.w ? 1.25 : 1); shake(F.w ? 4 : 2, 6); });
  if (F.k === 'rise') { const t = front(120)[0]; if (erupt(t ? t.x : x + f * 56, 70, M({ kb: 0.5, up: F.up || -8 }), new Set(), 1.3) && F.heal) mend(h, F.heal); }
  if (F.k === 'step') { // surge do outro lado do alvo e corta pelas costas
    const t = front(130)[0]; if (t) { addFx(null, x, h.y, { life: 16, flip: f < 0, ghost: 1, echo: [h.d, ...poseFrame(h)] }); burst(x, h.y - 30, ELEM[h.d.elem], 10, 3); h.x = clamp(t.x + f * 34, game.minX + 12, game.maxX - 12); h.face = -f; h.inv = Math.max(h.inv, 12); addFx(E.spark, t.x, t.y - 34, { sc: 0.6, life: 14 }); hitEnemies([h.x - 60, h.y - 90, 120, 92], h, M({ up: -4 }), new Set(), -f); }
  }
  if (F.k === 'cross') for (let i = 0; i < 2; i++) later(2 + i * 5, () => { const px = h.x + h.face * 48; slash(px, h.y - 40, i ? 0.8 : -0.8, 96, h.d.elem); if (hitEnemies([px - 50, h.y - 90, 100, 92], h, M({ up: -2.6, kb: 1.5 + i * 3 }), new Set(), h.face) && F.heal) mend(h, F.heal); });
  if (F.k === 'fan') for (let i = 0; i < F.n; i++) projs.push(new Proj(h, E.proj, x + f * 22, h.y - 44, f * 6, (i - (F.n - 1) / 2) * 1.5, { dmg: F.dmg, sc: E.ps * 0.8, life: F.homing ? 90 : 34, elem: h.d.elem, homing: F.homing, kb: 2, tint: E.tint, silent: i > 0 }));
  if (F.k === 'pull') { for (const e of front(170)) if (!e.T.boss && !e.T.elite) { e.x += (x + f * 52 - e.x) * 0.7; e.stun = Math.max(e.stun, 12); } addFx('v_summon', x + f * 52, h.y - 36, { sc: 0.5, life: 20 }); later(7, () => erupt(x + f * 52, 100, M(), new Set(), 1.2)); }
  if (F.k === 'spin') for (let i = 0; i < (F.n || 1); i++) later(2 + i * 6, () => { for (const s of [-1, 1]) slash(h.x + s * 34, h.y - 36, s * 0.35, 86, h.d.elem); hitEnemies([h.x - 92, h.y - 84, 184, 86], h, M({ kb: F.kb || 1.4, up: F.kb ? -4 : -2.6 }), new Set()); });
  if (F.k === 'chain') { let px = x, py = h.y - 44; front(260).slice(0, F.n).forEach((e, i) => later(2 + i * 4, () => { if (e.dead) return; bolts.push({ a: [px, py], b: [e.x, e.y - 30], t: 0, c: ELEM[h.d.elem] }); px = e.x; py = e.y - 30; damageEnemy(e, h, M({ up: -3 }), f); })); }
  if (F.k === 'bombs') for (let i = 0; i < F.n; i++) projs.push(new Proj(h, 'f_bomb', x + f * 16, h.y - 46, f * (2 + i * 1.5), -4.6, { dmg: 0, sc: 0.8, life: 120, grav: 0.25, spin: f * 0.3, bomb: 1, silent: i > 0 }));
}
function mend(h, n) { if (h.dead) return; h.hp = Math.min(h.maxHp, h.hp + n); pop(h.x, h.y - 80, '+' + n, '#7dff8a'); }
// marcas de corte no ponto do impacto e raios entre alvos
let cuts = [], bolts = [];
function slash(x, y, rot, len, el, long = 1) { cuts.push({ x, y, rot, len, el, long, st: (Math.random() * 4) | 0, t: 0 }); }
function drawCuts() {
  for (const q of cuts) {
    const u = q.t / 9;
    RoninGolpes.draw(ctx, q.el, 'impacto', u, q.x - camX, q.y, q.len * 0.36, q.len * 0.36, { st: q.st });
    if (q.long) RoninGolpes.draw(ctx, q.el, 'estocada', u, q.x - camX, q.y, q.len * 0.62, 8, { rot: q.rot });
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const b of bolts) {
    const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1];
    for (const [c, w] of [[b.c, 5], ['#ffffff', 1.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = 1 - b.t / 12; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const j = i % 8 ? Math.sin(i * 12.9 + b.t * 3) * 9 : 0; ctx.lineTo(b.a[0] - camX + dx * i / 8, b.a[1] + dy * i / 8 + j); } ctx.stroke(); }
  }
  ctx.restore();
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
  { gold: 300, txt: 'Cumpra 10 objetivos de área', p: () => [ST().objs || 0, 10] },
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
  const T = toasts[0], k = T.t / 200;
  if (scene === stageScene) { // na luta: pequeno e no topo, sem tampar a ação
    if (game.pick || stageScene.paused) return;
    const x = PORT ? CW / 2 : OX + 420, y = PORT ? OY + 6 : 5;
    ctx.save(); ctx.globalAlpha = Math.min(1, T.t / 10, (200 - T.t) / 20); card(x - 105, y, 210, 32, { dim: true, border: T.c + '99', r: 7 });
    text(T.txt, x, y + 11, 10, T.c, null); text(T.sub.length > 44 ? T.sub.slice(0, 42) + '…' : T.sub, x, y + 23, 7.5, '#dde', null); ctx.restore();
    if (++T.t >= 200) toasts.shift(); return;
  }
  const a = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
  // no resultado, na derrota e no mapa há folga no topo; nas outras telas o aviso fica embaixo, longe do título
  const up = PORT || scene === resultScene || scene === overScene || scene === mapScene, sc = PORT ? 1.5 : 1, w = 300 * sc, h = 34 * sc, x = CW / 2 - w / 2, y = (PORT ? 8 : up ? 4 : OY + H - 38) + (1 - Math.min(1, k * 8)) * (up ? -20 : 20);
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#0a0818'; rr(x, y, w, h, 9 * sc); ctx.fill(); card(x, y, w, h, { border: T.c, r: 9 * sc });
  text(T.txt, CW / 2, y + 12 * sc, 12 * sc, T.c, null); text(T.sub, CW / 2, y + 25 * sc, 9 * sc, '#dde', null); ctx.restore();
  ctx.globalAlpha = 1;
  if (++T.t >= 200) toasts.shift();
}
const heroCast = (d) => d.fr ? (d.fr.cast || d.fr.atk || d.fr.idle)[0] : d.s + '_cast';

function poseFrame(h){
  const {state,t,move:m,d,anim}=h;
  let key=state,i=Math.floor(anim/8)%8;
  if(state==='atk'&&m){
    key=m.pose?m.pose:m.dive?'dive':m.rush?'rush':m===d.sweep?'sweep':m===d.launcher?'lift':m===d.air?'air':m.charged?'finish':['cut','back','finish'][d.combo.indexOf(m)]||'sweep';
    const [a,b]=m.act;
    i=m.dive?Math.min(7,t>>1):a>m.dur?Math.floor(t*8/m.dur):
      t<a?Math.floor(4*t/a):t<=b?4+Math.floor(2*(t-a)/(b-a+1)):6+Math.floor(2*(t-b)/(m.dur-b));
  }else if(state==='cast'){
    key=h.powerCast?'power':'cast';
    i=t<h.castAt?Math.floor(4*t/h.castAt):4+Math.floor(4*(t-h.castAt)/(h.castDur-h.castAt));
  }else if(state==='hurt'||state==='dead') i=t>>2;
  else if(state==='dash')i=Math.floor(t*.8);
  else if(h.air){key='jump';i=Math.floor((h.vy+7)*.55)}
  else if(state==='run')i=Math.floor(anim/(h.sprint?2:3))%8;
  return [key,clamp(i,0,7)];
}
function paintHero(d,key,i,x,y,sc=1,face=1,alpha=1,flash=0,lv=progress(d).lv){
  const c=poses.make(d,key,i,lv,build(d).wear);
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(face*sc,sc);ctx.globalAlpha=alpha;
  ctx.drawImage(c,-poses.X,-poses.Y);
  if(flash>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=flash;ctx.drawImage(c,-poses.X,-poses.Y)}
  ctx.restore();
}
function signature(h,key){
  const d=h.d,m=h.move, t=h.t, col=ELEM[d.elem], id=HEROES.indexOf(d);
  const cast=h.state==='cast',charging=h.state==='charge';
  if(!cast&&!charging&&h.state!=='atk')return;
  ctx.save();ctx.translate(Math.round(h.x-camX),Math.round(h.y));ctx.scale(h.face,1);
  ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  const stroke=(c,w,opacity,path)=>{
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.globalAlpha=opacity;ctx.beginPath();path();ctx.stroke();
  };
  const ring=(x,y,r,z,ang,n,alpha)=>{
    stroke(col,1.4,alpha,()=>{
      for(let l=0;l<=n;l++){const a=l*2*Math.PI/n+ang;ctx.lineTo(x+r*Math.cos(a),y+z*Math.sin(a))}
    });
  };
  if(cast||charging){
    const u=cast?t/h.castDur:Math.min(1,h.chargeT/70),big=key==='power',r=16+u*(big?57:24);
    const fade=cast?Math.min(1,(1-u)*4):.8;
    for(let i=0;i<(big?3:2);i++)ring(0,-3,r+i*4,r*.24+i*2,t*.05*(i%2?-1:1),4+id%6,fade*.68);
    for(let l=0;l<5+id%4;l++){
      const a=l*2.4+id+t*.08,x=r*Math.cos(a),y=-((l*31+t*2)%78);
      ctx.globalAlpha=fade*.8;ctx.fillStyle=col;ctx.fillRect(x,y,2,4);
      if(big)ring(x,y,4,5,a,4,fade*.7);
    }
    if(cast&&t>=h.castAt)ring(24,-35,r,r,t*.12,3+id%7,fade*.5);
  }else if(m){
    const [start,end]=m.act;
    const u=(t-start+2)/(end-start+6);
    if(u>=0&&u<1){
      const box=m.box||[6,-56,46,42], w=box[2],height=box[3],x=box[0]+w*.23,y=box[1]+height*.5;
      const fade=Math.min(1,(1-u)*2.8),up=key==='back'||key==='lift';
      if(m.shot||m.dive||m.rush){
        for(let l=0;l<(m.dive?2:1);l++){
          const path=()=>{for(let i=0;i<=26;i++){
            if(m.shot)ctx.lineTo(18+i*1.6,-36+Math.sin(i*.4+u*9)*4);
            else if(m.dive)ctx.lineTo((l?1:-1)*(13-i*.35),-52+i*2);
            else ctx.lineTo(-16+i*3,-30-i*.4);
          }};
          stroke(col,10,fade*.17,path);stroke(col,4,fade*.75,path);stroke('#fff5db',1.25,fade*.9,path);
        }
      }else{
        const shape=m.smash||m.charged?'queda':key==='rush'?'estocada':key==='lift'?'subida':key==='sweep'?'giro':key==='back'?'retorno':FIN[d.key].k==='spin'&&m.fin?'giro':'arco';
        const big=m.big?1.1:1,G=RoninGolpes;
        if(shape==='estocada')G.draw(ctx,d.elem,shape,u,w*.62,-36,w*.66,17*big,{st:id%5});
        else if(shape==='giro')G.draw(ctx,d.elem,shape,u,m.fin?0:x*.5,-20,w*(m.fin?1.05:.95),m.fin?26:15,{st:id%5});
        else G.draw(ctx,d.elem,shape,u,x,y,w*.74*big,height*.52*big,{st:id%5});
        if(m.fin&&shape!=='giro')G.draw(ctx,d.elem,'retorno',Math.max(0,u-.15),x+4,y,w*.5,height*.36,{st:(id+2)%5,alpha:.8});
      }
    }
  }
  ctx.restore();
}

// Progressão individual. A dificuldade por onda continua independente.
save.xp=save.xp||{};
const XP=[0,0];
for(let lv=2;lv<=20;lv++) XP.push(XP[lv-1]+40+(lv-2)*10);
function progress(d){
  const total=clamp(Number(save.xp[d.key])||0,0,XP[20]);
  let lv=1;while(lv<20&&total>=XP[lv+1])lv++;
  const need=lv<20?XP[lv+1]-XP[lv]:0, now=total-XP[lv];
  return {lv,total,need,now,frac:need?now/need:1};
}
const maxLife=(d,lv)=>Math.round(d.hp*(1+bonus(d,1)/100+(has(d,1)?.1:0)+UPG().hp*.08+.02*(lv-1)));
const techniques={
 ren:['Sol nascente','Três colunas de fogo avançam em sequência.'],
 yuki:['Prisão polar','Congela os inimigos próximos por até 2 s.'],
 kuro:['Corte fantasma','Corta duas vezes e fica intocável por 1 s.'],
 akira:['Passo da fênix','Avança e incendeia o caminho percorrido.'],
 hotaru:['Estrela de neve','Quatro estilhaços atingem os dois lados.'],
 nami:['Véu noturno','Atrai os inimigos e detona uma sombra.'],
 hayate:['Vendaval','Cinco rajadas empurram os inimigos.'],
 raiden:['Arco celeste','O raio salta entre até quatro inimigos.'],
 hana:['Jardim solar','Restaura 20 de vida e 10 SP aos aliados vivos.'],
 tsubaki:['Pacto das almas','Invoca quatro espíritos que perseguem alvos.'],
 shiro:['Pira errante','Deixa uma chama que pulsa quatro vezes.'],
 sakura:['Dança das flores','Seis leques de pétalas giram ao redor de Sakura.'],
 daichi:['Falha sísmica','Ergue rochas dos dois lados e lança os rivais.'],
 rin:['Lua voraz','Recupera 6 de vida por inimigo atingido.'],
 jun:['Rugido do dragão','Três impactos seguidos lançam os rivais.'],
 touya:['Reação em cadeia','Espalha cinco explosões alternadas.'],
 goro:['Ritual oni','Ganha fúria por 5 s e bate no chão.']
};
const milestones=d=>[[2,'Fôlego','Derrotar um inimigo recupera 4 SP.'],
 [3,techniques[d.key][0],techniques[d.key][1]],
 [5,'Revanche','Aparar ou esquivar no instante certo cura 6 de vida.'],
 [10,'Guarda ancestral','Anula o primeiro dano de cada partida.'],
 [15,'Transcendência','O golpe máximo causa 25% mais dano.'],
 [20,'Ascensão','A recarga da técnica cai de 9 para 5 segundos.']];
function grantXp(e){
  const owner=e.credit||game.hero,base=e.T.boss?100:e.T.elite||e.af?50:20;
  const raised=[];
  for(const h of game.team){
    if(h.dead&&h!==owner)continue;
    const before=progress(h.d), amount=h===owner?base:base/2;
    save.xp[h.d.key]=Math.min(XP[20],before.total+amount);
    const p=progress(h.d);
    h.gained+=p.total-before.total;
    if(h===owner&&h.lv>=2&&!h.dead)h.sp=Math.min(100,h.sp+4);
    if(p.lv===before.lv)continue;
    const max=Math.round(maxLife(h.d,p.lv)*(1+.15*bl('raiz')));
    if(!h.dead)h.hp+=max-h.maxHp;
    h.maxHp=max;h.lv=p.lv;
    if(before.lv<10&&p.lv>=10)h.ward=true;
    const skill=milestones(h.d).filter(([n])=>n>before.lv&&n<=p.lv).map(r=>r[1]);
    raised.push(h.d.nome+' Nv. '+p.lv+(skill.length?' · '+skill.join(' + '):''));
    if(h===game.hero){burst(h.x,h.y-36,ELEM[h.d.elem],20,4);addFx('v_aura1',h.x,h.y,{life:32,sc:1,anchorBottom:1});}
  }
  if(raised.length){
    game.notice={lines:raised,t:155};sfx('coin');
  }
  if(owner.lv<20)pop(e.x,e.y-24,'+'+base+' XP','#ffd888');
  persist();
}
function technique(h){
  if(h.lv<3||h.techCd>0){
    pop(h.x,h.y-85,h.lv<3?'Libera no nível 3':Math.ceil(h.techCd/60)+' s','#ffd383');return;
  }
  const d=h.d,k=d.key,f=h.face,x=h.x,el=d.elem,col=ELEM[el],v=EFX[el]||EFX.fogo;
  h.techCd=Math.round((h.lv===20?300:540)*(1-bonus(d,2)/100-(has(d,8)?.2:0)));h.powerCast=true;h.inv=Math.max(h.inv,21);
  pop(x,h.y-94,techniques[k][0],col,true);play('charge');
  h.cast(26,6,()=>{
    play('impact',.85);
    function pulse(px,r,amount,extra={},sprite=v.ground,py=GROUND){
      addFx(sprite,px,py,{life:22,sc:Math.max(.38,v.gs||.55),anchorBottom:1,tint:v.tint});
      burst(px,py-26,col,8,3);
      hitEnemies([px-r,py-125,r*2,136],h,{dmg:amount,elem:1,kb:2,big:1,...extra},new Set());
    }
    function seq(n,gap,action){for(let i=0;i<n;i++)later(1+i*gap,()=>{if(!h.dead)action(i)});}
    switch(k){
      case 'ren':seq(3,7,i=>pulse(x+f*(38+i*52),42,24));break;
      case 'yuki':pulse(x,154,24,{freeze:120});break;
      case 'kuro':h.inv=60;seq(2,12,i=>pulse(x+f*(32+i*30),76,21,{},'v_moon_i'));break;
      case 'akira':{
        const set=new Set();seq(10,1,i=>{
          h.x=clamp(h.x+f*14,game.minX+12,game.maxX-12);
          if(i%2===0)addFx(v.ground,h.x,GROUND,{life:22,sc:.52,anchorBottom:1});
          hitEnemies([h.x-34,h.y-90,68,92],h,{dmg:41,elem:1,kb:4},set,f);
        });break;}
      case 'hotaru':for(const s of [-1,1])for(const vy of [-1,.5])
        projs.push(new Proj(h,v.proj,x,h.y-42,s*6,vy,{life:60,sc:.44,elem:el,dmg:17,pierce:1,freeze:48}));break;
      case 'nami':for(const e of game.enemies)if(!e.dead&&!e.T.boss&&Math.abs(e.x-x)<210)e.x=x+(e.x<x?-40:40);
        pulse(x,98,37,{up:-5});break;
      case 'hayate':seq(5,4,i=>pulse(x+f*(32+i*44),44,13,{kb:5},v.spark));break;
      case 'raiden':game.enemies.filter(e=>!e.dead&&e.spawnT<=10).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x)).slice(0,4).forEach((e,i)=>later(1+i*6,()=>{
        if(e.dead||h.dead)return;addFx('v_pillar_b',e.x,e.y,{sc:.65,life:20,anchorBottom:1});
        damageEnemy(e,h,{dmg:30,elem:1,big:1},e.x>x?1:-1);
      }));break;
      case 'hana':for(const a of game.team)if(!a.dead){a.hp=Math.min(a.maxHp,a.hp+20);a.sp=Math.min(100,a.sp+10)}
        addFx('v_aura1',x,h.y,{sc:1,life:45,anchorBottom:1});break;
      case 'tsubaki':for(let i=0;i<4;i++)projs.push(new Proj(h,v.proj,x,h.y-46,f*2,i-2,{life:130,homing:1,dmg:13,elem:el,sc:.75}));break;
      case 'shiro':seq(4,20,i=>pulse(x+f*60,66,14));break;
      case 'sakura':seq(6,4,i=>pulse(h.x+75*Math.cos(i*Math.PI/3),46,12,{},'f_petal',h.y));break;
      case 'daichi':for(const s of [-1,1])seq(2,7,i=>pulse(x+s*(42+i*72),48,30,{up:-8}));break;
      case 'rin':{
        const set=new Set();hitEnemies([x-104,h.y-110,208,118],h,{dmg:34,elem:1,big:1},set);
        h.hp=Math.min(h.maxHp,h.hp+6*[...set].filter(e=>e instanceof Enemy).length);
        addFx('v_moon_i',x,h.y-42,{sc:1.2,life:24});break;}
      case 'jun':seq(3,5,i=>pulse(x+f*(35+i*12),54,16,{up:i===2?-9:-1},v.spark));break;
      case 'touya':seq(5,7,i=>pulse(x+f*[0,72,-72,144,-144][i],50,24,{},'v_explo'));break;
      case 'goro':h.buff=Math.max(300,h.buff);pulse(x,100,19,{up:-6});break;
    }
  });
}

class Hero {
  constructor(def) {
    this.d = def; this.maxHp = def.hp; this.hp = def.hp; this.sp = 0;
    this.x = 80; this.y = GROUND; this.vx = 0; this.vy = 0; this.face = 1;
    this.state = 'idle'; this.t = 0; this.anim = 0; this.air = false; this.jumps = 0;
    this.combo = 0; this.comboT = 0; this.move = null; this.hitSet = null; this.inv = 0;
    this.dashT = 0; this.dashCd = 0; this.flash = 0; this.buff = 0; this.dead = false; this.hitN = 0;
    this.lv=progress(def).lv; this.gained=0;this.techCd=0;this.ward=this.lv>=10;
    const U = UPG(); this.maxHp = this.hp = maxLife(def,this.lv); this.sp = U.sp * 10+(has(def,2)?15:0);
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
    if(this.ward&&!(this.state==='guard'&&this.face===-dir&&this.guardT<=10+4*bl('espelho'))){
      this.ward=false;this.inv=32;pop(this.x,this.y-82,'GUARDA ANCESTRAL','#ffe195');play('armor');return true;
    }
    if (this.state === 'guard' && this.face === -dir) {
      if (this.guardT <= 10 + 4 * bl('espelho')) { this.parry(); return true; }
      const chip = Math.max(1, Math.round(dmg * 0.25));
      this.hp = Math.max(1, this.hp - chip); game.dmgTaken += chip; this.vx = dir * 1.8; this.inv = 14;
      pop(this.x, this.y - 70, chip, '#9fc8ff'); if (!play('armor')) sfx('hit'); shake(1, 4);
      addFx('v_spark2', this.x + this.face * 16, this.y - 40, { sc: 0.35, life: 12 });
      this.sp = Math.min(100, this.sp + 2);
      return true;
    }
    this.hp -= dmg; game.dmgTaken += dmg; this.flash = 8;
    pop(this.x, this.y - 70, dmg, '#ff5a5a');
    sfx('hurt'); play('heavy', 0.6, 0.8); shake(3, 8); buzz(45, 0.7); burst(this.x, this.y - 40, '#ff4040', 6);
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
    if(this.lv>=5)this.hp=Math.min(this.maxHp,this.hp+6);
    this.inv = 24; this.sp = Math.min(100, this.sp + 15); this.lastParry = game.frame; stat('parry');
    pop(this.x, this.y - 92, 'APARADO!', '#ffffff', true); if (!play('parry')) sfx('big'); play('light', 0.6, 1.3); buzz(25, 0.45); flashScreen = 6; flashColor = '#cfe8ff';
    addFx('v_circle', this.x + this.face * 14, this.y - 36, { sc: 0.5, life: 18, grow: 0.8 });
    addFx('v_spark2', this.x + this.face * 18, this.y - 40, { sc: 0.6, life: 16 });
    slowmo = Math.max(slowmo, 30); hitstop = Math.max(hitstop, 6);
    for (const e of game.enemies) {
      if (e.dead || Math.abs(e.x - this.x) > 110) continue;
      if (e.state === 'attack' || e.state === 'wind') { e.state = 'walk'; e.atkUpdate = null; e.cd = 60; }
      e.stun = Math.max(e.stun, e.T.boss ? 30 : e.T.elite ? 45 : 70); e.vx = this.face * 2; e.flash = 8;
    }
    this.counter = 90;
    if (bl('espelho')) { addFx('v_circle', this.x, this.y + 4, { sc: 1.1, life: 26, anchorBottom: 1 }); hitEnemies([this.x - 120, this.y - 100, 240, 104], this, { dmg: 26 * bl('espelho') / 1.5, kb: 4, up: -5, big: 1 }, new Set()); }
  }
  perfectDodge() {
    if(this.lv>=5)this.hp=Math.min(this.maxHp,this.hp+6);
    this.pdCd = 60; stat('pdodge'); this.inv = Math.max(this.inv, 30); this.counter = 90; this.sp = Math.min(100, this.sp + 10);
    pop(this.x, this.y - 92, 'ESQUIVA PERFEITA!', '#9ff0ff', true); sfx('magic'); play('impact', 0.5, 1.4);
    slowmo = Math.max(slowmo, 50);
  }
  // setas: ↑ lança, ↓ rasteira, → (toque recente) avança, ← no meio do combo recua cortando
  branch() {
    const d = this.d, inCombo = this.state === 'atk', back = this.face > 0 ? K.left : K.right, fresh = this.fwdD === this.face && game.time - (this.fwdT ?? -99) < 14;
    const m = K.up ? d.launcher : K.down ? d.sweep : inCombo && back ? ARROW.back : fresh && !back ? ARROW.fwd : null;
    if (!m) return false;
    this.startMove(m); this.fwdT = -99; this.combo = m.chain ? 3 : 0; this.comboT = 40; if (m.safe) this.inv = Math.max(this.inv, m.safe);
    if (inCombo || m === ARROW.fwd) pop(this.x - this.face * 10, this.y - 86, m.a + ' ' + m.nome, ELEM[d.elem]);
    return true;
  }
  airStrike() {
    const i = Math.min(2, this.airN || 0), side = this.face > 0 ? K.right : K.left; this.airN = i + 1;
    const m = i < 2 && K.up ? ARROW.airUp : i < 2 && side ? ARROW.airFwd : this.d.airCombo[i];
    if (m.a) pop(this.x, this.y - 86, m.a + ' ' + m.nome, ELEM[this.d.elem]);
    this.startMove(m); if (m.hop) this.vy = m.hop; if (m.push) { this.vx = this.face * m.push; this.vy = Math.min(this.vy, -1); }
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
      this.tapDir = dd; this.tapT = game.frame; this.fwdT = game.time; this.fwdD = dd;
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
      if (bl('passo')) { if (this.t <= 1) this.dashSet = new Set(); hitEnemies([this.x - 26, this.y - 62, 52, 62], this, { dmg: 12 * bl('passo'), kb: 1, up: -3 }, this.dashSet || (this.dashSet = new Set()), this.face); }
      if (this.t > 10) { this.state = 'idle'; this.vx = this.face * 2; }
      this.x += this.vx; this.clampX();
      if (game.frame % 2 === 0) addFx(this.frame(), this.x, this.y, { life: 12, flip: this.face < 0, add: false, ghost: 1, echo:[this.d,...poseFrame(this)] });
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
    // Depois que o golpe passa, a esquiva já cancela a recuperação.
    if (this.state === 'atk' && KP.dash && this.dashCd === 0 && this.move && this.t > this.move.act[1] && !this.move.dive) { this.state = this.air ? 'jump' : 'idle'; this.move = null; this.nextStrike = 0; can = true; }
    // Guarda a esquiva até a recuperação do golpe atual.
    if(this.state==='atk' && KP.dash && this.dashCd===0){
      this.dashUntil=game.time+Math.min(24,this.move.dur-this.t+2);
      this.nextStrike=0;
    }
    if(can && this.dashUntil>=game.time){
      KP.dash=true;this.dashUntil=0;
    }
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
        this.state = 'dash'; this.t = 0; this.inv = 14; event6('dodge');this.dashCd = has(d,4)?26:36; if (mv) this.face = mv; play('dash');
        burst(this.x, this.y - 10, '#ffffff', 5, 2);
      } else if (KP.atk) {
        if (this.air && K.down) { this.startMove(DIVE); stat('dives'); }
        else if (this.air) this.airStrike();
        else if (this.sprint && mv) { this.startMove(RUSH); this.sprint = false; }
        else if (this.branch()) { /* golpe por seta */ }
        else {
          const m = d.combo[this.combo % d.combo.length];
          this.combo = (this.combo + 1) % d.combo.length; this.comboT = 40;
          this.startMove(m);
        }
      } else if(KP.tech){
        technique(this);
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
      const link = !this.air && (m.chain || d.combo.includes(m));
      if(KP.atk && link) this.nextStrike=game.time+5;
      if ((KP.atk || this.nextStrike>=game.time) && this.t > m.dur * 0.5 && link) {
        this.nextStrike=0;
        if (m.chain || !this.branch()) { // sem seta: segue o combo; depois de um golpe por seta: arremate
          const nm = d.combo[this.combo % d.combo.length];
          this.combo = (this.combo + 1) % d.combo.length; this.comboT = 40;
          this.startMove(nm);
        }
      } else if (KP.jump && this.t > m.dur * (m.lift ? 0.45 : 0.6) && this.jumps < 2) {
        // depois do lançador, o pulo sobe mais para seguir o inimigo
        this.state = 'jump'; this.airN = 0; this.vy = m.lift ? -8.6 : -7; this.move = null; this.air = true; this.jumps++;
      }
      // no ar: emenda até 3 golpes; o herói flutua um pouco a cada um
      if (KP.atk && this.air && this.move === m && m.airborne) this.nextStrike = game.time + 8;
      if (this.nextStrike >= game.time && this.air && this.move === m && m.airborne && this.t > m.dur * 0.55 && this.airN < 3) {
        this.nextStrike = 0; this.vy = Math.min(this.vy, -1.8); this.airStrike();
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
        this.y = GROUND; this.air = false; this.vy = 0; this.jumps = 0; this.airN = 0;
        if (this.state === 'jump') this.state = 'idle';
        if (this.state === 'atk' && this.move && this.move.airborne) { this.state = 'idle'; this.move = null; }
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
    if (m.rush && this.t % 2 === 0 && this.t < 12) addFx(this.frame(), this.x, this.y, { life: 10, flip: this.face < 0, add: false, ghost: 1, echo:[this.d,...poseFrame(this)] });
    if (m.charged && this.t === m.act[0]) {
      const E = EFX[this.d.elem] || EFX.fogo; shake(m.charged * 3, 10);
      addFx(E.ground, this.x + this.face * 50, GROUND + 4, { sc: E.gs * (m.charged > 1 ? 1.4 : 1), life: 28, anchorBottom: 1, tint: E.tint });
      if (m.charged > 1) addFx(E.ground, this.x + this.face * 100, GROUND + 4, { sc: E.gs, life: 28, anchorBottom: 1, tint: E.tint });
    }
    if (bl('eco') && m === this.d.combo[3] && this.t === m.act[0]) {
      projs.push(new Proj(this, 'v_moon_i', this.x + this.face * 34, this.y - 40, this.face * 7, 0, { dmg: 12 * bl('eco'), sc: 0.42, life: 42, pierce: 1, elem: this.d.elem, kb: 2, tint: ELEM[this.d.elem] + '99' }));
    }
    if (m.fin && this.t === m.act[0]) { finisher(this, m.fin); shake(2, 6); }
    if (this.t < m.act[0] || this.t > m.act[1]) return;
    if (m.shot) { if (this.t === m.act[0]) this.shoot(m.shot); return; }
    const hits = m.hits || 1;
    if (hits > 1 && this.t === ((m.act[0] + m.act[1]) >> 1)) this.hitSet = new Set();
    const bx = this.face > 0 ? this.x + m.box[0] : this.x - m.box[0] - m.box[2];
    const box = [bx, this.y + m.box[1], m.box[2], m.box[3]];
    hitEnemies(box, this, m, this.hitSet);
  }
  power() { return this.d.atk * (1+bonus(this.d,0)/100+(has(this.d,0)?.05:0)) * (1+.02*(this.lv-1)) * (this.buff > 0 ? 1.6 : 1) * (1 + game.level * 0.04) * (1 + UPG().atk * 0.06) * (this.counter > 0 ? 1.5 : 1) * (1 + 0.12 * bl('lamina')) * (1 + 0.005 * Math.min(50, game.combo) * bl('ritmo')); }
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
    this.powerCast=false;
    this.sp -= 40;
    this.cast(30, 6, () => {
      const h = Math.min(this.maxHp - this.hp, 35); this.hp += h;
      addFx('v_aura1', this.x, this.y + 4, { sc: 0.8, life: 40, anchorBottom: 1 });
      addFx('v_plus', this.x, this.y - 70, { sc: 0.45, life: 36, vy: -0.6 });
      pop(this.x, this.y - 84, '+' + h, '#7dff8a'); sfx('magic');
    });
  }
  special() {
    this.powerCast=false;event6('casts');
    const d = this.d, f = this.face;
    const up = K.up && !this.air, sky = this.air && !['heal', 'fury'].includes(d.special.kind);
    if (up || sky) { // ↑X pilar do elemento · X no ar: rajada para baixo
      const E = EFX[d.elem] || EFX.fogo; this.sp -= d.special.cost; play('charge'); this.impactNext = 1;
      pop(this.x, this.y - 96, up ? '↑ Pilar · ' + ELEM_NOME[d.elem] : 'Rajada aérea', ELEM[d.elem]);
      if (up) this.cast(26, 8, () => { for (let i = 0; i < 3; i++) later(1 + i * 4, () => { const tx = this.x + f * 46, y = GROUND + 3 - i * 34; addFx(E.ground, tx, y, { sc: E.gs * (1.25 - i * 0.15), life: 24, anchorBottom: 1, tint: E.tint }); hitEnemies([tx - 38, GROUND - 60 - i * 40, 76, 60], this, { dmg: 13, kb: 0.4, up: -7.5, elem: 1, big: 1 }, new Set(), f); shake(2, 5); }); sfx('big'); });
      else { this.vy = -3.4; this.cast(22, 5, () => { for (let i = 0; i < 4; i++) projs.push(new Proj(this, E.proj, this.x + f * 12, this.y - 34, f * (2 + i * 1.7), 5.6 - i * 0.5, { dmg: 11, sc: E.ps * 0.85, life: 46, elem: d.elem, kb: 2, up: -3, tint: E.tint, rot: d.elem === 'vento' ? 0 : f * 0.7, silent: i > 0 })); sfx('magic'); }); }
      return;
    }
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
    this.powerCast=true;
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
        addFx(this.frame(), this.x, this.y, { life: 12, flip: f < 0, add: false, ghost: 1, echo:[this.d,...poseFrame(this)] });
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
      const fresh = this.guardT <= 10 + 4 * bl('espelho');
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
    if (save.arrows !== false && this.state === 'atk' && this.move && !this.air && (this.d.combo.indexOf(this.move) + 1 || 9) < 4) {
      const f = this.face, y = this.y - 34, ok = this.t > this.move.dur * 0.3;
      for (const [k, ax, ay, r] of [['up', 0, -58, 0], ['down', 0, 46, 2], ['left', -44, 0, 3], ['right', 44, 0, 1]]) if (ay || (k === 'left') === (f > 0)) arrowIcon(X + ax, y + ay, r, K[k] ? 1 : ok ? 0.6 : 0.28, K[k] ? '#ffffff' : col);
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
    const [key,i]=poseFrame(this);
    paintHero(this.d,key,i,this.x-camX+ox,this.y,1,this.face,alpha,this.flash/8);
    signature(this,key);
  }
}

// ------------------------------------------------------------ projéteis
class Proj {
  constructor(owner, name, x, y, vx, vy, o) {
    Object.assign(this, { owner, name, x, y, vx, vy, t: 0, sc: 1, life: 60, pierce: 0, hitSet: new Set(), multi: 0 }, o);
    this.enemy = !(owner instanceof Hero);
    if (!this.silent) shotSfx(this);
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
    if(!this.enemy && this.owner?.d && !save.calm && (this.vx||this.vy)){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=ELEM[this.owner.d.elem];
      for(let i=1;i<9;i++){
        ctx.globalAlpha=(9-i)*.075;
        ctx.fillRect(this.x-camX-i*this.vx*.7,this.y-i*this.vy*.7+Math.sin(i+this.t*.4)*3,10-i,6-i*.5);
      }
      ctx.restore();
    }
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
  selo: { s: 'e_selo', hp: 75, spd: 0, dmg: 0, range: 0, wind: 0, cd: 1e9, score: 300, gold: 3, fixo: 1 },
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
  ogre: { s: 'e_ogre', bw: 98, hp: 1100, spd: 0.9, dmg: 24, range: 80, wind: 34, cd: 70, score: 5000, gold: 100, boss: 'Gorramu, Ogro do Véu', sc: 1.35, armor: 5 },
};
function drawEnemyAura(e){
  if(e.dead||e.spawnT>0)return;
  const t=e.anim*.04,charge=e.state==='wind',T=e.T;
  if(!T.boss&&!charge&&!e.freeze&&!e.burn&&!e.poison)return;
  const caps={ronin_boss:[3,'#ff7357'],shadow:[5,'#be6cff'],ogre:[4,'#ffb34b'],golem_boss:[6,'#f9ae65'],lich:[7,'#69ffbc'],shogun:[8,'#ff4a5f'],demon_boss:[5,'#ff6438'],dragon_boss:[9,'#76beff'],wyvern_boss:[6,'#ff846f'],serpent:[8,'#40ffeb']};
  const [n,c]=caps[e.type]||[4,'#ff5f56'],r=clamp(META[T.s][3]*e.sc*.46,28,78);
  ctx.save();ctx.translate(e.x-camX,e.y-r);ctx.globalCompositeOperation='lighter';
  if(T.boss){
    ctx.strokeStyle=c;ctx.fillStyle=c;
    for(let j=0;j<(e.phase2?2:1);j++){
      ctx.beginPath();ctx.globalAlpha=charge?.74:.32;
      for(let i=0;i<=n;i++){
        const a=t*(j?-1:1)+i*6.283185/n,x=(r+12*j)*Math.cos(a),y=(r+12*j)*Math.sin(a);
        ctx.lineTo(x,y);ctx.fillRect(x-2,y-2,4,4);
      }
      ctx.lineWidth=1.2;ctx.stroke();
    }
  }
  if(charge){
    ctx.globalAlpha=.84;ctx.strokeStyle='#ff6040';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,r,25+4*Math.sin(t*6),5,0,0,7);ctx.stroke();
  }
  if(e.freeze||e.burn||e.poison){
    ctx.fillStyle=e.freeze?'#8affff':e.burn?'#ffa02c':'#b26cff';
    ctx.globalAlpha=.85;
    for(let j=0;j<9;j++)ctx.fillRect(Math.cos(j*9+t)*r*.61,r-(j*21+t*28)%(2*r),2,4);
  }
  ctx.restore();
}

class Enemy {
  constructor(type, x, o = {}) {
    const T = ETYPES[type]; this.T = T; this.type = type;
    const D = DIFF();
    this.maxHp = Math.round(T.hp * D.hp * (1 + game.level * 0.06) * (o.hpMul || 1)); this.hp = this.maxHp;
    this.x = x; this.y = T.fly ? GROUND - (T.boss || T.elite ? 26 : type === 'imp' || type === 'wyvern' ? rnd(50, 70) : rnd(14, 28)) : GROUND; this.baseY = this.y;
    this.vx = 0; this.vy = 0; this.face = -1; this.t = 0; this.state = 'enter'; this.st = 0; this.anim = rnd(0, 100);
    this.cd = rnd(30, 80); this.flash = 0; this.stun = 0; this.air = false; this.bounced = false;
    this.sc = T.sc || 1; this.dead = false; this.fade = 1; this.burn = 0; this.poison = 0; this.freeze = 0;
    this.phase2 = false; this.spawnT = 24; this.juggle = 0; this.moved = 0; this.walkT = rnd(0, 30);
  }
  box() {
    const m = META[this.T.s];
    const w = (this.T.bw || m[2]) * this.sc * 0.6, h = m[3] * this.sc * 0.85;
    return [this.x - w / 2, this.y - h, w, h];
  }
  // quadro da animação conforme o que a criatura está fazendo
  pose() {
    const S = this.state;
    if (this.stun > 0 || this.air || this.dead || S === 'down' || this.freeze > 0) return ['hurt', this.air || this.dead || S === 'down' ? 1 : this.stun > 8 ? 0 : this.stun > 4 ? 1 : 2];
    if (S === 'wind') return ['wind', Math.min(3, Math.floor((1 - this.st / (this.wind0 || 24)) * 5))];
    if (S === 'attack') return ['atk', this.atkUpdate ? Math.min(3, this.st >> 2) : Math.min(5, this.st >> 2)];
    const sp = this.T.spd * (this.af === 'veloz' ? 1.45 : 1);
    if (this.moved > 0.25 && !this.T.fly) return ['walk', Math.floor(this.walkT / (META[this.T.s][3] * this.sc > 95 ? 6 : 4.2))];
    return [this.T.fly && this.moved > 0.25 ? 'walk' : 'idle', Math.floor(this.anim / (this.T.fly ? 5 : 8 / Math.max(0.8, Math.min(1.4, sp))))];
  }
  update() {
    const T = this.T, hr = game.hero, px = this.x;
    this.think();
    this.moved = this.moved * 0.7 + Math.abs(this.x - px) * 0.3; if (this.moved > 0.25) this.walkT += Math.min(2.4, this.moved);
    if (this.state === 'wind' && this.state0 !== 'wind') this.wind0 = this.st; this.state0 = this.state;
  }
  foe() { const p = this.prey; return p && !p.dead && !p.safe ? p : game.hero; }
  think() {
    const T = this.T, hr = this.foe();
    this.t++; this.anim++; if (this.flash > 0) this.flash--;
    if (this.spawnT > 0) { this.spawnT--; }
    // DoTs
    if (this.burn > 0) { this.burn--; if (this.burn % 20 === 0) this.tick(3, '#ff8a3a'); if (this.t % 5 === 0) parts.push({ x: this.x + rnd(-8, 8), y: this.y - rnd(10, 50), vx: 0, vy: -1, t: 0, life: 16, c: '#ff9a3a', g: -0.02, sz: 2 }); }
    if (this.poison > 0) { this.poison--; if (this.poison % 24 === 0) this.tick(3, '#c070ff'); if (this.t % 6 === 0) parts.push({ x: this.x + rnd(-8, 8), y: this.y - rnd(10, 50), vx: 0, vy: -0.6, t: 0, life: 20, c: '#b06bff', g: -0.01, sz: 2 }); }
    if (this.dead) {
      this.vy += 0.3; this.y = Math.min(GROUND, this.y + this.vy); this.x += this.vx; this.vx *= 0.94;
      this.fade -= 0.02; return;
    }
    if (T.fixo) { this.x = this.x0 ?? (this.x0 = this.x); this.y = GROUND; this.stun = this.freeze = 0; this.air = false; if (this.t % 12 === 0) parts.push({ x: this.x + rnd(-12, 12), y: this.y - rnd(6, 50), vx: 0, vy: -0.7, t: 0, life: 26, c: '#e08bff', g: -0.01, sz: 2 }); return; }
    if(T.boss&&bossTurn(this))return;
    if (this.freeze > 0) { this.freeze--; if (!this.air) return; }
    // física do arremesso
    if (this.air) {
      this.vy += T.fly && !this.juggle ? 0.12 : 0.3; this.y += this.vy; this.x += this.vx; this.vx *= 0.98;
      if (this.y >= GROUND) {
        this.y = GROUND;
        if (this.smashed) { // cravado no chão: racha o piso e atinge quem está perto
          const h = this.smashed; this.smashed = null; shake(4, 8); play('heavy', 0.9, 0.8); burst(this.x, GROUND - 4, '#d8c8b0', 14, 4);
          addFx('v_burst_b', this.x, GROUND - 8, { sc: 0.55, life: 14 }); hitEnemies([this.x - 58, GROUND - 46, 116, 48], h, { dmg: 9, kb: 3, up: -4 }, new Set([this]), 0, this.x);
        }
        if (!this.bounced && this.vy > 3) { this.vy = -this.vy * 0.35; this.bounced = true; shake(1, 3); burst(this.x, GROUND, '#a89', 4, 1.5); }
        else { this.air = false; this.vy = 0; this.state = 'down'; this.st = T.boss ? 20 : 34; this.juggle = 0; }
      }
      this.x = clamp(this.x, game.minX + 6, game.maxX - 6);
      return;
    }
    if (this.stun > 0) { this.stun--; this.x += this.vx; this.vx *= 0.85; this.x = clamp(this.x, game.minX + 6, game.maxX - 6); return; }
    if (this.state === 'down') { if (--this.st <= 0) { this.state = 'walk'; if (T.fly) { this.y = GROUND; this.state = 'rise'; } } return; }
    if (this.state === 'rise') { this.y -= 2; if (this.y <= this.baseY) { this.y = this.baseY; this.state = 'walk'; } return; }
    const dx = hr.x - this.x, adx = Math.abs(dx);
    if (this.state === 'enter') { this.state = 'walk'; }
    if (T.regen && this.t % 30 === 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 3);
    if (this.state === 'walk') {
      this.face = dx < 0 ? -1 : 1;
      if (T.hop && Math.sin(this.anim / 8) < 0) { if (this.cd > 0) this.cd--; return; }
      if (this.cd > 0) this.cd--;
      const spd = T.spd * (this.phase2 ? 1.35 : 1) * (this.af === 'veloz' ? 1.45 : 1);
      // revezamento: poucos atacam ao mesmo tempo, os outros abrem espaço e esperam a vez
      const free = T.boss || T.elite || game.enemies.reduce((n, e) => n + (e !== this && !e.dead && (e.state === 'wind' || e.state === 'attack') ? 1 : 0), 0) < DIFF().atk;
      if (!T.boss) for (const e of game.enemies) if (e !== this && !e.dead && !e.T.boss && Math.abs(e.x - this.x) < 26 && Math.abs(e.y - this.y) < 40) this.x += (e.x > this.x || (e.x === this.x && e.anim > this.anim) ? -1 : 1) * 0.45;
      if (T.fly) this.y = this.baseY + Math.sin(this.anim / 14) * 8;
      if (T.caster && adx < 90) this.x -= this.face * spd * 0.8;             // mantém distância
      else if (!free && !T.caster && this.cd <= 0 && adx < 100 + this.anim % 30) this.x -= this.face * spd * 0.6;
      else if (adx > T.range * 0.8 && !(T.fly && T.boss && adx < 160)) this.x += this.face * spd;
      else if (game.enemies.length > 2) this.x += Math.sin(this.anim / 30 + this.t) * 0.3;
      if (free && this.cd <= 0 && (adx < T.range + 10 || (T.ranged && adx < T.ranged)) && !hr.dead) { this.state = 'wind'; this.st = Math.round(T.wind * DIFF().wind * (this.phase2 ? 0.7 : 1) * (this.af === 'veloz' ? 0.8 : 1)); this.pickAttack(adx); }
      this.x = clamp(this.x, game.minX + 6, game.maxX - 6);
    } else if (this.state === 'wind') {
      if (--this.st <= 0) { this.state = 'attack'; this.st = 0; this.atk(); }
    } else if (this.state === 'attack') {
      this.st++;
      if (this.atkUpdate) this.atkUpdate();
      if (this.st > (this.atkDur || 20)) { if (this.move === 'sig') endSig(this); this.state = 'walk'; this.cd = T.cd * DIFF().cd * (this.phase2 ? 0.6 : 1) * (this.af === 'veloz' ? 0.6 : 1) * rnd(0.8, 1.3); this.atkUpdate = null; this.vx = 0; }
    }
  }
  ghost(life) { const f = addFx(this.T.s, this.x, this.y, { life, flip: this.face < 0, add: false, ghost: 1, sc: this.sc }); f.pose = this.pose(); }
  tick(d, c) { this.hp -= d; pops.push({ x: this.x + rnd(-14, 14), y: this.y - 50, txt: String(d), c, t: 14, sz: 8 }); if (this.hp <= 0) this.die(1); }
  pickAttack(adx) {
    const T = this.T;
    this.move = 'basic';
    if (T.boss && SIG[this.type]) { this.sigN = (this.sigN || 0) + 1; if (this.sigN >= (this.phase2 ? 5 : 4)) { this.sigN = 0; this.move = 'sig'; this.st += 16; const S = SIG[this.type]; callout(S.nome, S.dica, S.c); play('charge', 0.9, 0.7); return; } }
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
    const T = this.T, hr = this.foe(), f = this.face, mv = this.move;
    const dmg = T.dmg * DIFF().dmg;
    const melee = (w, h, d = dmg, kb = 3, up = -2) => {
      const bx = f > 0 ? this.x : this.x - w;
      const b = [bx, this.y - h, w, h];
      enemySwing(this, b);
      if (overlap(b, hr.box())) hr.hurt(d, f, kb, up);
    };
    this.atkDur = 22;
    if (mv === 'sig') { SIG[this.type].go(this); return; }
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
        if (this.st % 3 === 0) this.ghost(10);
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
    if (this.T.boss) { this.hide = false; this.sink = 0; game.darkTo = 0; game.call = null; warns = []; hazards = []; }
    play('defeat', this.T.boss ? 1.4 : 1, this.T.boss ? 0.75 : undefined);
    if(this.credit){
      event6('kills');bossPrize(this);
      if(has(this.credit.d,7)&&!this.credit.dead)this.credit.hp=Math.min(this.credit.maxHp,this.credit.hp+4);
      grantXp(this);
    }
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
    if (this.af) {
      for (let i = 0; i < 6; i++) items.push(new Item('coin', this.x, this.y - 30, rnd(-3, 3), rnd(-6, -3)));
      items.push(new Item(pick(['heart', 'pot_b', 'gem_b', 'gem_b', 'star']), this.x, this.y - 30, 0, -5)); hitstop = Math.max(hitstop, 8);
      if (this.af === 'explosivo') { const x = this.x; hazard(x, 120, 55, () => blast(x, 66, 30, 18), '#ff5030'); }
    }
    if (bl('trovao')) { const x = this.x, y = this.y, h = game.hero; later(5, () => { addFx('v_burst_f', x, y - 26, { sc: 0.7, life: 18 }); play('boom', 0.5, 1.3); hitEnemies([x - 62, y - 96, 124, 110], h, { dmg: 14 * bl('trovao'), kb: 2, up: -3 }, new Set(), 0, x); }); }
    if (T.boss || T.elite) { hitstop = 16; zoomTo(1); slowmo = Math.max(slowmo, 40); shake(8, 30); flashScreen = 14; flashColor = '#fff'; sfx('big'); }
  }
  draw() {
    if (this.fade <= 0 || this.hide) return;
    if (this.sink > 0) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, GROUND + 2); ctx.clip(); const y = this.y, s = this.sink; this.sink = 0; this.y += META[this.T.s][3] * this.sc * s; this.draw(); this.y = y; this.sink = s; ctx.restore(); return; }
    const T = this.T;
    let sx = this.sc, sy = this.sc, rot = 0, ox = 0, lift = 0; const [ps, pi] = this.pose();
    if (this.spawnT > 0) { sy *= 1 - this.spawnT / 24; }
    if (T.hop && this.state === 'walk') { const h = Math.max(0, Math.sin(this.anim / 8)); lift = h * 9; }
    if (this.state === 'wind') { ox = rnd(-1.2, 1.2); }
    if (this.state === 'attack' && !this.atkUpdate) { ox = this.face * Math.max(0, 8 - Math.abs(this.st - 4)) * 0.9; }
    if (this.air) rot = -this.face * (0.4 + this.vy * 0.05);
    if (this.state === 'down') { rot = -this.face * 1.4; }
    if (this.dead) rot = -this.face * Math.min(1.5, (1 - this.fade) * 6);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    { const w = clamp((T.bw || META[T.s][2]) * this.sc * 0.36, 12, 58), k = clamp(1 - (GROUND - this.y) / 220, 0.45, 1); ctx.beginPath(); ctx.ellipse(this.x - camX, GROUND + 1, w * k, clamp(w * 0.14, 3, 6) * k, 0, 0, 7); ctx.fill(); }
    // ninguém olha para trás: sprites originais olham para a direita
    const o = { flip: this.face < 0, sc: sx, sy, rot, alpha: this.fade * (T.phase && this.state === 'walk' ? 0.65 + 0.3 * Math.sin(this.anim / 10) : 1), flash: this.flash / 13 };
    if (this.freeze > 0) o.tint = 'rgba(140,210,255,.55)';
    else if (T.tint) o.tint = T.tint;
    if(this.form)o.tint=forms[this.type][1]+(this.form===3?'57':'30');
    drawEnemyAura(this);bossArt(this);
    // contorno: separa o inimigo do fundo, mostra o poder da elite e pisca em vermelho antes do ataque
    if (!this.dead) {
      const hot = this.state === 'wind' && (this.anim >> 2) % 2, c = hot ? '#ff3b3b' : this.af ? AFFIX[this.af].c : '#a99be0';
      o.rim = c; o.rimA = hot ? 1 : this.af ? 0.85 : 0.4;
      if (this.af === 'veloz' && this.t % 6 === 0 && this.state !== 'down') this.ghost(12);
    }
    beast(T.s, ps, pi, this.x + ox, this.y - lift, o);
    if (this.shield > 0) {
      const r = META[T.s][3] * this.sc * 0.55;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#7fc4ff'; ctx.lineWidth = 2; ctx.globalAlpha = 0.35 + 0.35 * this.shield / this.maxShield;
      ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + this.anim * 0.01; ctx.lineTo(this.x - camX + Math.cos(a) * r, this.y - r * 0.9 + Math.sin(a) * r); } ctx.stroke(); ctx.restore();
    }
    if (this.af && !this.dead && this.spawnT <= 0) text(AFFIX[this.af].nome, this.x - camX, this.y - META[T.s][3] * this.sc - 16, 8, AFFIX[this.af].c, '#0a0818');
    if (this.state === 'wind') {
      ctx.fillStyle = '#ff4040'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
      const m = META[T.s];
      ctx.fillText('!', this.x - camX, this.y - m[3] * this.sc - 4);
    }
    if (!T.boss && (this.hp < this.maxHp || this.shield > 0) && !this.dead) {
      const m = META[T.s], w = 30, y = this.y - m[3] * this.sc - 8;
      ctx.fillStyle = '#000a'; ctx.fillRect(this.x - camX - w / 2 - 1, y - 1, w + 2, 4);
      ctx.fillStyle = '#ff5050'; ctx.fillRect(this.x - camX - w / 2, y, w * clamp(this.hp / this.maxHp, 0, 1), 2);
      if (this.shield > 0) { ctx.fillStyle = '#7fc4ff'; ctx.fillRect(this.x - camX - w / 2, y, w * this.shield / this.maxShield, 2); }
    }
  }
}
// ---- golpe-assinatura de cada chefe: aviso na tela, dica curta e um jeito certo de escapar
let warns = [];
const warn = (o) => { warns.push(Object.assign({ t: 0, life: 36, c: '#ff5a4a' }, o)); };
const callout = (txt, sub, c, hold) => { game.call = { txt, sub, c, t: 0, hold }; if (!hold) banner = null; };
const edges = () => [Math.max(game.minX, camX), Math.min(game.maxX, camX + W)];
const grounded = (h, m = 34) => h.y > GROUND - m;
const foeHit = (e, k, dir, kb = 4, up = -4) => game.hero.hurt(e.T.dmg * DIFF().dmg * k, dir || (game.hero.x < e.x ? -1 : 1), kb, up);
const SIG = {
  ronin_boss: { nome: 'Corte do Sol Poente', dica: 'Pule quando a linha acender', c: '#ff8a4a', go(e) {
    const n = e.form || 1, P = 58; e.atkDur = n * P + 8; let side = e.x < game.hero.x ? 1 : -1;
    e.atkUpdate = () => {
      const q = (e.st - 1) % P, [L, Q] = edges(); if (e.st > n * P) { e.hide = false; return; }
      if (q === 0) { burst(e.x, e.y - 40, '#ff8a4a', 16, 3); e.hide = true; e.x = side > 0 ? L + 24 : Q - 24; e.face = side; warn({ x: L, y: GROUND - 40, w: Q - L, h: 26, life: 40, c: '#ff8a4a', line: 1 }); play('charge', 0.7); }
      if (q === 40) {
        for (let i = 0; i < 9; i++) { const f = addFx(e.T.s, L + (Q - L) * (i + 0.5) / 9, GROUND, { life: 16 + (side > 0 ? i : 8 - i), flip: side < 0, add: false, ghost: 1, sc: e.sc }); f.pose = ['atk', 1]; }
        warn({ kind: 'corte', x: L, y: GROUND - 28, w: Q - L, life: 18, c: '#ff8a4a' }); for (let i = 0; i < 7; i++) burst(L + (Q - L) * (i + 0.5) / 7, GROUND - 28, '#ffd09a', 5, 5); shake(5, 10); play('swingH', 1.2); play('heavy', 0.6);
        if (grounded(game.hero, 40)) foeHit(e, 1.1, side, 3, -5);
        e.x = side > 0 ? Q - 40 : L + 40; side = -side; e.face = side; e.hide = false;
      }
    };
  } },
  shadow: { nome: 'Noite Faminta', dica: 'Não pare de andar', c: '#c478ff', go(e) {
    const n = 4 + (e.form || 1) * 2; e.atkDur = n * 24 + 56; game.darkTo = 1; e.hide = true; burst(e.x, e.y - 40, '#8040c0', 20, 3);
    e.atkUpdate = () => {
      const h = game.hero;
      if (e.st % 24 === 8 && e.st < n * 24) { const x = h.x + h.vx * 6; hazard(x, 44, 32, () => { if (e.dead) return; addFx('v_pillars', x, GROUND + 4, { sc: 0.5, life: 26, anchorBottom: 1, add: true }); burst(x, GROUND - 20, '#c478ff', 10, 4); if (Math.abs(h.x - x) < 28 && h.y > GROUND - 70) foeHit(e, 0.75, 0, 2, -5); }, '#c478ff'); play('spark', 0.6, 0.7); }
      if (e.st === n * 24 + 20) { game.darkTo = 0; e.hide = false; e.x = clamp(h.x - h.face * 60, game.minX + 20, game.maxX - 20); e.face = h.x < e.x ? -1 : 1; burst(e.x, e.y - 40, '#c478ff', 20, 4); }
      if (e.st === n * 24 + 40) { enemySwing(e, [e.face > 0 ? e.x : e.x - 90, e.y - 80, 90, 80]); play('swingH'); if (overlap([e.face > 0 ? e.x : e.x - 90, e.y - 80, 90, 80], h.box())) foeHit(e, 1, e.face); }
    };
  } },
  ogre: { nome: 'Martelo-meteoro', dica: 'Saia da sombra e pule a onda', c: '#ffa336', go(e) {
    const n = e.form === 3 ? 2 : 1, P = 118; e.atkDur = n * P + 26; let tx = e.x;
    e.atkUpdate = () => {
      const q = (e.st - 1) % P, h = game.hero; if (e.st > n * P) return;
      if (q === 12) { play('jump', 1.4, 0.6); shake(4, 8); burst(e.x, GROUND, '#d8b890', 16, 4); }
      if (q >= 12 && q < 34) e.y -= 18;
      if (q === 34) { e.hide = true; tx = e.x; warn({ kind: 'sombra', get x() { return tx; }, r: 74, life: 66, c: '#ffa336' }); }
      if (q > 34 && q < 86) tx += clamp(h.x - tx, -4.2, 4.2);
      if (q === 94) { e.hide = false; e.x = clamp(tx, game.minX + 20, game.maxX - 20); }
      if (q >= 94 && q < 100) e.y = GROUND - 300 * (1 - (q - 93) / 6);
      if (q === 100) {
        e.y = GROUND; shake(10, 22); play('boom', 1.2, 0.8); zoomTo(0.8); burst(e.x, GROUND, '#ffce8a', 28, 6); addFx('v_burst_f', e.x, GROUND - 10, { sc: 1.2, life: 20 });
        if (Math.abs(h.x - e.x) < 74 && grounded(h, 60)) foeHit(e, 1.35, 0, 6, -7);
        for (const d of [-1, 1]) { const p = new Proj(e, 'v_crys1', e.x + d * 50, GROUND + 2, d * 4.4, 0, { dmg: e.T.dmg * DIFF().dmg * 0.7, sc: 0.4, life: 90, anchorBottom: 1, tint: '#c98a4a' }); projs.push(p); }
      }
    };
  } },
  golem_boss: { nome: 'Avalanche', dica: 'Fique no espaço sem marca', c: '#ffcb59', go(e) {
    const n = Math.min(3, e.form || 1); e.atkDur = n * 86 + 30;
    e.atkUpdate = () => {
      if ((e.st - 1) % 86 || e.st > n * 86) return;
      const [L, Q] = edges(), cols = 8, w = (Q - L) / cols, me = clamp(((game.hero.x - L) / w) | 0, 0, cols - 1), safe = clamp(me + pick([-2, -1, 1, 2]), 0, cols - 1), dir = Math.random() < 0.5;
      shake(4, 30); play('boom', 0.5, 0.6);
      for (let i = 0; i < cols; i++) {
        if (i === safe) { warn({ x: L + i * w, y: GROUND - 60, w, h: 60, life: 60, c: '#7dffb0', safe: 1 }); continue; }
        const x = L + (i + 0.5) * w, d = 50 + (dir ? i : cols - 1 - i) * 4;
        later(d - 16, () => { if (!e.dead) addFx('t_rocks', x, -30, { life: 17, vy: (GROUND + 20) / 16, add: false, sc: 1.2, rot: rnd(-1, 1) }); });
        hazard(x, w * 0.86, d, () => { if (e.dead) return; burst(x, GROUND - 8, '#d8b070', 12, 5); addFx('v_burst_f', x, GROUND - 8, { sc: 0.5, life: 12 }); shake(3, 5); play('heavy', 0.5, 0.7); if (Math.abs(game.hero.x - x) < w * 0.46 && game.hero.y > GROUND - 110) foeHit(e, 0.8, game.hero.x < x ? -1 : 1, 3, -5); }, '#ffcb59');
      }
    };
  } },
  lich: { nome: 'Coroa de Crânios', dica: 'Esquive assim que fecharem', c: '#64ffbf', go(e) {
    const n = e.form || 1, P = 92; e.atkDur = n * P + 10; let O = [];
    e.atkUpdate = () => {
      const q = (e.st - 1) % P, h = game.hero; if (e.st > n * P) return;
      if (q === 0) { O = []; play('charge', 0.8, 1.2); for (let i = 0; i < 7; i++) { const p = new Proj(e, null, h.x, h.y - 200, 0, 0, { dmg: e.T.dmg * DIFF().dmg * 0.6, r: 8, color: '#64ffbf', life: 160, silent: 1, sig: 1 }); O.push([p, -Math.PI * i / 6]); projs.push(p); } }
      if (q < 48) for (const [p, a] of O) { const r = 128 - Math.min(18, q * 0.5), b = a + Math.sin(e.st * 0.05) * 0.12; p.x = h.x + Math.cos(b) * r; p.y = Math.min(GROUND - 12, h.y - 34 + Math.sin(b) * r); }
      if (q === 48) { for (const [p] of O) { if (p.dead || !p.enemy) continue; const dx = h.x - p.x, dy = h.y - 34 - p.y, l = Math.hypot(dx, dy) || 1; p.vx = dx / l * 5; p.vy = dy / l * 5; p.life = p.t + 44; } play('shot_sombra', 1); }
    };
  } },
  shogun: { nome: 'Mil Lâminas', dica: 'Troque de vão a cada salva', c: '#ff4559', go(e) {
    const n = 1 + (e.form || 1), P = 54; e.atkDur = n * P + 34;
    e.atkUpdate = () => {
      const q = e.st - 1; if (q % P || q >= n * P) return;
      const [L, Q] = edges(), odd = (q / P) % 2; play('toss', 0.8, 0.7);
      for (let x = L + 20 + odd * 40; x < Q; x += 80) {
        const px = x;
        later(36, () => { if (!e.dead) addFx('v_beam_i', px, -40, { life: 11, vy: 34, rot: 1.57, sc: 0.4, tint: 'rgba(255,40,70,.9)' }); });
        hazard(px, 40, 46, () => { if (e.dead) return; slash(px, GROUND - 40, 1.57, 90, 'sangue', 1); burst(px, GROUND - 4, '#ff8a96', 6, 3); if (Math.abs(game.hero.x - px) < 23 && game.hero.y > GROUND - 120) foeHit(e, 0.8, 0, 2, -4); }, '#ff4559');
      }
      later(46, () => { play('armor', 0.8, 1.2); shake(3, 6); });
    };
  } },
  demon_boss: { nome: 'Rastro Infernal', dica: 'Corra para um vão do fogo', c: '#ff783e', go(e) {
    const D = e.x < game.hero.x ? 1 : -1, [L, Q] = edges(), n = e.form === 3 ? 2 : 1; e.atkDur = 16 + n * 78 + 20; let d = D, i = 0;
    e.atkUpdate = () => {
      if (e.st < 16) { e.x += ((d > 0 ? L + 20 : Q - 20) - e.x) * 0.25; e.y += (GROUND - 150 - e.y) * 0.2; e.face = d; return; }
      const q = (e.st - 16) % 78;
      if (e.st >= 16 + n * 78) { e.y += (e.baseY - e.y) * 0.2; return; }
      if (q === 0) { e.face = d; play('shot_fogo', 1); }
      if (q < 70) { e.x = d > 0 ? L + 20 + (Q - L - 40) * q / 70 : Q - 20 - (Q - L - 40) * q / 70; if (q % 5 === 0) e.ghost(12);
        if (q % 5 === 2 && ++i % 5) { const x = e.x; hazard(x, 40, 34, () => { if (e.dead) return; addFx('v_explo', x, GROUND + 4, { sc: 0.55, life: 24, anchorBottom: 1 }); if (Math.abs(game.hero.x - x) < 26 && game.hero.y > GROUND - 70) foeHit(e, 0.7, d, 2, -5); if (i % 2) play('boom', 0.35, 1.3); }, '#ff783e'); } }
      if (q === 77) d = -d;
    };
  } },
  dragon_boss: { nome: 'Eclipse Lunar', dica: 'Entre na sombra da lua', c: '#9fdcff', go(e) {
    const n = 1 + (e.form || 1), P = 88; e.atkDur = n * P + 20; game.darkTo = 0.5;
    e.atkUpdate = () => {
      const q = (e.st - 1) % P, k = ((e.st - 1) / P) | 0; if (e.st > n * P) { game.darkTo = 0; return; }
      if (q) return;
      const [L, Q] = edges(), w = (Q - L) / 3, me = clamp(((game.hero.x - L) / w) | 0, 0, 2), safe = me === 1 ? pick([0, 2]) : k % 2 ? me : 1; play('charge', 0.8, 0.8);
      for (let i = 0; i < 3; i++) {
        warn({ x: L + i * w, y: 0, w, h: GROUND, life: 66, c: i === safe ? '#7dffb0' : '#9fdcff', safe: i === safe, beam: i !== safe });
        if (i !== safe) later(66, () => { if (e.dead) return; const x0 = L + i * w; warn({ x: x0, y: 0, w, h: GROUND, life: 14, c: '#ffffff', flash: 1 }); for (let j = 0; j < 5; j++) burst(x0 + rnd(10, w - 10), GROUND - 6, '#bfe8ff', 6, 5); if (game.hero.x > x0 && game.hero.x < x0 + w) foeHit(e, 1, 0, 3, -6); });
      }
      later(66, () => { if (!e.dead) { shake(8, 16); play('boom', 1, 0.7); play('ult', 0.4); } });
    };
  } },
  wyvern_boss: { nome: 'Rasante Escarlate', dica: 'Saia do trajeto pontilhado', c: '#ff648e', go(e) {
    const n = 2 + ((e.form || 1) > 1), P = 66; e.atkDur = n * P + 26; let A, B, d = e.x < game.hero.x ? 1 : -1, tx = 0;
    const path = (u) => [A + (B - A) * u, GROUND - 24 - Math.pow(Math.abs((A + (B - A) * u) - tx) / 320, 1.5) * 190];
    e.atkUpdate = () => {
      const q = (e.st - 1) % P, [L, Q] = edges();
      if (e.st > n * P) { e.hide = false; e.x = clamp(e.x, L + 60, Q - 60); e.y += (e.baseY - e.y) * 0.2; return; }
      if (q === 0) { e.hide = true; A = d > 0 ? L - 40 : Q + 40; B = d > 0 ? Q + 40 : L - 40; tx = clamp(game.hero.x, L + 60, Q - 60); warn({ kind: 'rota', path, life: 38, c: '#ff648e' }); }
      if (q === 38) { e.hide = false; e.face = d; play('dash', 1.4, 0.7); play('swingH', 0.8); }
      if (q >= 38 && q < 60) { const [x, y] = path((q - 38) / 21); e.x = x; e.y = y + 40; if (q % 2) e.ghost(12); const h = game.hero; if (Math.hypot(h.x - x, h.y - 32 - y) < 50) foeHit(e, 0.95, d, 5, -5); if (q % 4 === 0) burst(x, y, '#ff8a6a', 5, 2); }
      if (q === 60) { e.hide = true; d = -d; }
    };
  } },
  serpent: { nome: 'Maré de Mizuchi', dica: 'Bolhas: saia. Onda: pule', c: '#4fffdc', go(e) {
    const n = 2 + ((e.form || 1) > 1), P = 74; e.atkDur = 24 + n * P + 70; let tx = e.x;
    e.atkUpdate = () => {
      if (e.st <= 24) { e.sink = e.st / 24; if (e.st % 4 === 0) burst(e.x + rnd(-30, 30), GROUND, '#8fe8ff', 5, 3); if (e.st === 24) { e.hide = true; e.sink = 0; } return; }
      const q = (e.st - 25) % P, k = ((e.st - 25) / P) | 0, h = game.hero;
      if (k < n) {
        if (q === 0) { tx = h.x; warn({ kind: 'bolhas', get x() { return tx; }, r: 40, life: 48, c: '#4fffdc' }); }
        if (q < 32) tx += clamp(h.x - tx, -3.4, 3.4);
        if (q === 48) { e.hide = false; e.x = clamp(tx, game.minX + 30, game.maxX - 30); e.face = h.x < e.x ? -1 : 1; e.sink = 0.7; addFx('v_pillar_b', e.x, GROUND + 4, { sc: 0.9, life: 26, anchorBottom: 1, tint: 'rgba(80,220,255,.5)' }); burst(e.x, GROUND - 10, '#bff4ff', 26, 6); shake(6, 12); play('boom', 0.8, 1.1); if (Math.abs(h.x - e.x) < 46 && h.y > GROUND - 120) foeHit(e, 1, 0, 3, -8); }
        if (q > 48) e.sink = q < 54 ? Math.max(0, 0.7 - (q - 48) * 0.14) : q > 64 ? (q - 64) / 10 : 0;
        if (q === P - 1) { e.hide = true; e.sink = 0; }
      } else {
        const r = e.st - 25 - n * P, [L, Q] = edges(), d = h.x < (L + Q) / 2 ? -1 : 1;
        if (r === 0) { e.waveD = d; warn({ x: L, y: GROUND - 30, w: Q - L, h: 30, life: 34, c: '#4fffdc', line: 1 }); play('charge', 0.7, 0.8); }
        if (r === 34) { e.hide = false; e.x = e.waveD > 0 ? L + 50 : Q - 50; e.face = e.waveD; const w = new Proj(e, 'v_dflame', e.waveD > 0 ? L - 10 : Q + 10, GROUND + 2, e.waveD * 6, 0, { dmg: e.T.dmg * DIFF().dmg * 0.9, sc: 0.62, life: 130, anchorBottom: 1, tint: 'rgba(70,220,255,.85)' }); projs.push(w); play('boom', 0.8, 0.9); shake(5, 14); }
      }
    };
  } },
};
function endSig(e) { e.hide = false; e.sink = 0; e.y = e.baseY; if (game.darkTo) game.darkTo = 0; }
function drawWarns() {
  for (const w of warns) {
    const k = w.t / w.life, a = Math.min(1, w.t / 6), blink = 0.55 + 0.45 * Math.sin(w.t * (0.25 + k * 0.6));
    ctx.save(); ctx.fillStyle = w.c; ctx.strokeStyle = w.c; ctx.lineWidth = 2;
    if (w.kind === 'sombra') {
      const x = w.x - camX; ctx.globalAlpha = 0.5 * a; ctx.fillStyle = '#05030c'; ctx.beginPath(); ctx.ellipse(x, GROUND + 1, w.r * (0.35 + 0.65 * k), 9, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = blink; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -w.t; ctx.beginPath(); ctx.ellipse(x, GROUND + 1, w.r, 10, 0, 0, 7); ctx.stroke();
    } else if (w.kind === 'bolhas') {
      const x = w.x - camX; ctx.globalAlpha = 0.25 + 0.3 * k; ctx.beginPath(); ctx.ellipse(x, GROUND + 1, w.r, 8, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.9; for (let i = 0; i < 10; i++) { const y = (i * 17 + w.t * (1 + i % 3 * 0.4)) % (30 + 50 * k), r = 1.5 + i % 3; ctx.beginPath(); ctx.arc(x + Math.sin(i * 7) * w.r * 0.8, GROUND - y, r, 0, 7); ctx.stroke(); }
    } else if (w.kind === 'rota') { // faixa do voo, com pontos correndo no sentido do ataque
      ctx.globalAlpha = 0.13 + 0.12 * k; ctx.lineWidth = 46; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = w.path(i / 40); ctx.lineTo(x - camX, y); } ctx.stroke();
      for (let i = 0; i <= 60; i++) { const [x, y] = w.path(i / 60), on = ((i - (w.t >> 1)) % 6 + 6) % 6 < 2; ctx.globalAlpha = a * (on ? 1 : 0.35); ctx.fillStyle = on ? '#fff0f4' : w.c; ctx.fillRect(Math.round(x - camX) - 2, Math.round(y) - 2, on ? 6 : 4, on ? 6 : 4); }
    } else if (w.kind === 'corte') { // lâmina atravessando a tela
      const x = w.x - camX, h = 26 * (1 - k); ctx.globalCompositeOperation = 'lighter';
      for (const [c, m] of [[w.c, 1], ['#ffd9a0', 0.55], ['#ffffff', 0.25]]) { ctx.fillStyle = c; ctx.globalAlpha = 1 - k * 0.7; ctx.beginPath(); ctx.moveTo(x - 10, w.y); ctx.lineTo(x + w.w * 0.5, w.y - h * m / 2); ctx.lineTo(x + w.w + 10, w.y); ctx.lineTo(x + w.w * 0.5, w.y + h * m / 2); ctx.fill(); }
    } else {
      const x = w.x - camX;
      if (w.flash) { ctx.globalAlpha = 0.85 * (1 - k); const g = ctx.createLinearGradient(x, 0, x + w.w, 0); g.addColorStop(0, '#9fdcff'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#9fdcff'); ctx.fillStyle = g; ctx.fillRect(x, 0, w.w, w.h); }
      else if (w.line) { ctx.globalAlpha = 0.16 * a; ctx.fillRect(x, w.y, w.w, w.h); ctx.globalAlpha = blink; ctx.fillRect(x, w.y + w.h / 2 - 1, w.w * Math.min(1, k * 1.6), 2); }
      else {
        ctx.globalAlpha = (w.safe ? 0.16 : 0.08 + 0.2 * k) * a; ctx.fillRect(x + 2, w.y, w.w - 4, w.h); ctx.globalAlpha = blink * 0.9; ctx.fillRect(x + 2, GROUND - 3, w.w - 4, 4);
        if (w.safe) { ctx.globalAlpha = a; arrowIcon(x + w.w / 2, GROUND - 78 + Math.sin(w.t * 0.2) * 4, 2, 1, w.c, 2); }
      }
    }
    ctx.restore();
  }
}
// escuridão com um círculo de luz em volta do herói
function drawDark() {
  const k = game.dark || 0; if (k < 0.02) return;
  const h = game.hero, x = h.x - camX, y = h.y - 36, g = ctx.createRadialGradient(x, y, 40, x, y, 210);
  g.addColorStop(0, 'rgba(6,2,18,0)'); g.addColorStop(1, 'rgba(6,2,18,' + 0.93 * k + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (k > 0.8) for (let i = 0; i < 3; i++) { const ex = W * (0.18 + 0.32 * i) + Math.sin(game.frame * 0.02 + i * 2) * 40, ey = 120 + Math.sin(game.frame * 0.03 + i) * 26; if (Math.abs(ex - x) < 120 || (game.frame + i * 37) % 130 < 8) continue; ctx.fillStyle = '#ff3048'; ctx.fillRect(ex - 9, ey, 7, 3); ctx.fillRect(ex + 3, ey, 7, 3); }
}
function drawCall() {
  const c = game.call; if (!c) return; const a = Math.min(1, c.t / 8, (110 - c.t) / 16); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif'; let w = Math.max(190, ctx.measureText(c.txt).width + 60); ctx.font = 'bold 10px "Trebuchet MS", Verdana, sans-serif'; w = Math.max(w, ctx.measureText(c.sub).width + 34); const y = 96 - (1 - Math.min(1, c.t / 8)) * 10;
  card(W / 2 - w / 2, y, w, 38, { dim: true, border: c.c, r: 8 }); text(c.txt, W / 2, y + 13, 14, c.c, '#0a0614'); text(c.sub, W / 2, y + 28, 10, '#fff4dc', null); ctx.restore();
}
let swings = [];
function enemySwing(e, b) { swings.push({ b, t: 0, f: e.face }); }

let hazards = [];
function hazard(x, w, delay, fn, color) { hazards.push({ x, w, t: 0, delay, fn, color }); }
let timers = [];
function later(n, fn) { timers.push({ n, fn }); }

function overlap(a, b) { return a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1]; }
Hero.prototype.box = function () { return [this.x - 10, this.y - 56, 20, 56]; };

function hitEnemies(box, hero, m, set, dirOverride, from = hero.x) {
  let any = false;
  for (const e of game.enemies) {
    if (e.dead || e.hide || set.has(e) || e.spawnT > 10) continue;
    if (!overlap(box, e.box())) continue;
    set.add(e); any = true;
    const dir = dirOverride || (e.x >= from ? 1 : -1);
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
  const crit = Math.random() < (has(hero.d,3)?.06:0)+(el === 'petala' ? 0.22 : 0.08) + 0.08 * bl('olho');
  let dmg = Math.round((m.dmg || 0) * (m.ult&&hero.lv>=15?1.25:1) * hero.power() * (crit ? 1.8 : 1) * rnd(0.92, 1.08));
  if (el === 'terra' && e.T.armor) dmg = Math.round(dmg * 1.3);
  if (e.T.armor && !m.ult && e.state === 'attack' && el !== 'espirito') dmg = Math.round(dmg * 0.8);
  if ((el === 'oni' || el === 'sangue') && !hero.dead) hero.hp = Math.min(hero.maxHp, hero.hp + (el === 'sangue' ? 2 : 1));
  if (el === 'luz' && !hero.dead && Math.random() < 0.3) hero.hp = Math.min(hero.maxHp, hero.hp + 1);
  if(has(hero.d,6)&&e.hp<e.maxHp*.3)dmg=Math.round(dmg*1.2);
  e.credit=hero;e.prey=null;
  let guarded = false;
  if (e.shield > 0) { // elite blindado: golpe máximo e carregado quebram o escudo mais rápido
    guarded = true; e.shield -= dmg * (m.ult || m.charged ? 2.5 : 1);
    if (e.shield <= 0) { e.shield = 0; guarded = false; e.stun = 70; pop(e.x, e.y - 96, 'ESCUDO QUEBRADO!', '#9fd8ff', true); burst(e.x, e.y - 34, '#9fd8ff', 22, 4); play('armor'); hitstop = Math.max(hitstop, 9); }
  } else e.hp -= dmg;
  e.flash = 6;
  pop(e.x + rnd(-6, 6), e.y - META[e.T.s][3] * e.sc - 4, dmg + (crit ? '!' : ''), guarded ? '#8fc8ff' : crit ? '#ffd24a' : '#ffffff', crit || dmg > 25);
  game.combo++;event6('hits');event6('combo',game.combo); game.comboT = 120; game.maxCombo = Math.max(game.maxCombo, game.combo); statMax('combo', game.combo);
  hero.sp = Math.min(100, hero.sp + (m.ult ? 0 : (has(hero.d,5)?5:3) + 2 * bl('fonte')));
  if (bl('sede') && !hero.dead && ++game.leech % 6 === 0) hero.hp = Math.min(hero.maxHp, hero.hp + 3 * bl('sede'));
  if (cuts.length < 24) slash(e.x - dir * 4, e.y - 34 * e.sc, rnd(-0.9, 0.9), m.big || crit ? 84 : 54, crit ? 'critico' : el, m.big || crit);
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
  const heavy = e.T.boss ? 0.25 : e.T.elite || e.af === 'colosso' ? 0.45 : e.T.armor && e.state === 'attack' ? 0.4 : 1;
  const hs = (m.big ? 5 : 3) + (crit ? 2 : 0);
  hitstop = Math.max(hitstop, Math.min(10, hs));
  if (m.big) shake(2, 6);
  const armored = e.T.armor && !m.ult && e.state === 'attack' && el !== 'espirito';
  if (!play(crit ? 'crit' : armored ? 'armor' : m.big ? 'heavy' : 'light')) sfx(m.big ? 'big' : 'hit');
  if (guarded || e.T.fixo || (e.state === 'attack' && (e.T.boss || e.T.elite || e.af === 'colosso'))) { /* superarmor */ }
  else {
    if (e.state === 'wind' || e.state === 'attack') { e.state = 'walk'; e.atkUpdate = null; e.cd = 30; }
    e.vx = dir * (m.kb || 1) * heavy * (el === 'vento' ? 1.6 : 1);
    const up = (m.up || 0) * (e.T.boss ? 0.3 : e.T.elite || e.af === 'colosso' ? 0.55 : 1);
    if (up < -2.5 || e.air) {
      e.air = true; e.bounced = false; e.juggle = 1;
      e.vy = e.air && up > -2.5 ? Math.min(e.vy, -2.2) : up;
      if (m.smash && !e.T.boss) { e.vy = 9; e.vx = dir * 1.5; e.smashed = hero; }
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
    if (this.kind === 'coin' && (d < 70 || this.mag) && this.t > 20) { this.x += (hr.x - this.x) * 0.15; this.y += (hr.y - 24 - this.y) * 0.15; }
    if (d < 22 && this.t > 12) this.collect(hr);
    if (this.t > 900) this.dead = true;
  }
  collect(hr) {
    this.dead = true;
    const k = this.kind;
    if (k === 'coin') { game.gold++; event6('coins'); game.score += 10; sfx('coin'); return; }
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
  if (p.keg) { if (!p.fuse) { p.fuse = 1; later(16, () => { p.broken = true; blast(p.x, 84, 46, 14); }); } return; }
  p.broken = true; sfx('big'); shake(2, 6);
  for (let i = 0; i < 14; i++) parts.push({ x: p.x + rnd(-10, 10), y: GROUND - rnd(5, 35), vx: rnd(-3, 3), vy: rnd(-5, -1), t: 0, life: 40, c: pick(['#8a5a3a', '#6b4228', '#b07a50']), g: 0.25, sz: 3 });
  const r = Math.random();
  const kind = r < 0.35 ? 'heart' : r < 0.55 ? 'pot_b' : r < 0.7 ? 'pot_r' : r < 0.8 ? 'star' : r < 0.88 ? 'scroll' : 'gem_p';
  items.push(new Item(kind, p.x, GROUND - 30, 0, -5));
  for (let i = 0; i < 4; i++) items.push(new Item('coin', p.x, GROUND - 30, rnd(-2, 2), rnd(-5, -3)));
}

// ------------------------------------------------------------ bênçãos do véu (escolhas que valem só para a partida)
const BOONS = {
  lamina: { nome: 'Lâmina Faminta', icon: 'v_slash_f', c: '#ff8a4a', d: (l) => `+${12 * l}% de dano em tudo.` },
  raiz: { nome: 'Raiz Antiga', icon: 'i_heart', c: '#ff7a9a', d: (l) => `+${15 * l}% de vida máxima. Cura 25% da equipe agora.` },
  olho: { nome: 'Olho do Corvo', icon: 'i_shuriken', c: '#ffd24a', d: (l) => `+${8 * l}% de chance de crítico.` },
  sede: { nome: 'Sede Rubra', icon: 'i_pot_r', c: '#ff5a6a', d: (l) => `Cure ${3 * l} de vida a cada 6 acertos.` },
  fonte: { nome: 'Fonte Clara', icon: 'i_pot_b', c: '#7fb2ff', d: (l) => `+${2 * l} SP por acerto.` },
  eco: { nome: 'Eco do Véu', icon: 'v_moon_i', c: '#9fe3ff', d: (l) => `O último golpe do combo dispara uma onda de ${12 * l} de dano.` },
  trovao: { nome: 'Último Trovão', icon: 'f_volt', c: '#ffe86a', d: (l) => `Inimigos derrotados explodem e causam ${14 * l} de dano em volta.` },
  passo: { nome: 'Passo Cortante', icon: 'v_spark2', c: '#9ff0c0', d: (l) => `A esquiva corta quem estiver no caminho: ${12 * l} de dano.` },
  espelho: { nome: 'Espelho d’Água', icon: 'v_circle', c: '#cfe8ff', d: (l) => `Aparar fica mais fácil e solta uma onda de ${26 * l} de dano.` },
  jade: { nome: 'Casca de Jade', icon: 'i_gem_b', c: '#6fe0c0', d: (l) => `Um escudo anula um golpe. Volta a cada ${24 - 6 * l} s.` },
  ritmo: { nome: 'Ritmo de Guerra', icon: 'i_star', c: '#ffcf6a', d: (l) => `O combo aumenta o dano: até +${25 * l}% com 50 acertos.` },
  jura: { nome: 'Juramento', icon: 'i_scroll', c: '#d7a8ff', d: (l) => `Troca 2x mais rápida, com dano extra na entrada. Assistência recarrega ${25 * l}% antes.` },
};
const BOON_MAX = 3;
const bl = (k) => (game && game.boons[k]) || 0;
function openPick() {
  const pool = Object.keys(BOONS).filter((k) => bl(k) < BOON_MAX && (k !== 'jura' || game.team.length > 1)), opts = [];
  while (opts.length < 3 && pool.length) opts.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  if (!opts.length) return;
  game.pick = { opts, sel: 0, t: 0 }; banner = null; touches.clear(); refreshTouch(); play('charge', 0.7, 1.2);
}
function takeBoon(k) {
  const hr = game.hero; game.boons[k] = bl(k) + 1; game.pick = null;
  if (k === 'raiz') for (const h of game.team) if (!h.dead) { const m = Math.round(maxLife(h.d, h.lv) * (1 + 0.15 * bl('raiz'))); h.hp = Math.min(m, h.hp + (m - h.maxHp) + m * 0.25); h.maxHp = m; }
  if (k === 'jade') hr.ward = true;
  sfx('ult'); burst(hr.x, hr.y - 36, BOONS[k].c, 26, 4); addFx('v_aura1', hr.x, hr.y, { life: 36, sc: 1, anchorBottom: 1 });
  hr.inv = Math.max(hr.inv, 40);
  showBanner(BOONS[k].nome, game.stage.endless ? 'A próxima onda se aproxima' : 'AVANCE  ►', BOONS[k].c, 80);
}
const pickX = (i, n) => 320 - (n * 188 - 8) / 2 + i * 188;
function updatePick() {
  const p = game.pick, n = p.opts.length; p.t++;
  if (KP.left || KP.up) { p.sel = (p.sel + n - 1) % n; sfx('ui'); }
  if (KP.right || KP.down) { p.sel = (p.sel + 1) % n; sfx('ui'); }
  if (KP.tap && p.t > 20) { const [x, y] = KP.tap; for (let i = 0; i < n; i++) if (x >= pickX(i, n) && x < pickX(i, n) + 180 && y >= 92 && y < 262) return takeBoon(p.opts[i]); }
  // espera um instante para o último golpe não escolher sem querer
  if (p.t > 30 && (KP.ok || KP.atk || KP.jump)) takeBoon(p.opts[p.sel]);
}
function iconFit(name, cx, cy, size, alpha = 1) {
  const m = META[name], k = size / Math.max(m[2], m[3]);
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(ATL[m[6]], m[0], m[1], m[2], m[3], Math.round(cx - m[2] * k / 2), Math.round(cy - m[3] * k / 2), m[2] * k, m[3] * k); ctx.restore();
}
const pickView = {
  port: () => [[[150, 34, 340, 48, 1.8]], ...game.pick.opts.map((k, i) => [[pickX(i, game.pick.opts.length) - 4, 88, 188, 178, 2]])],
  draw() {
    const p = game.pick, n = p.opts.length;
    title('ESCOLHA UMA BÊNÇÃO', 320, 50, 20, '#ffe2ab'); text('Vale até o fim desta partida', 320, 72, 10, '#d1cbff', null);
    p.opts.forEach((k, i) => {
      const B = BOONS[k], lv = bl(k), x = pickX(i, n), y = 92 + (PORT ? 0 : Math.max(0, 14 - p.t + i * 3)), sel = i === p.sel && !touchMode;
      card(x, y, 180, 170, { sel, border: B.c + '88', r: 10 });
      halo(x + 90, y + 42, 44, B.c, sel ? 0.5 : 0.28); iconFit(B.icon, x + 90, y + 42, 44);
      text(B.nome, x + 90, y + 82, 13, B.c, null);
      for (let j = 0; j < BOON_MAX; j++) { ctx.fillStyle = j < lv ? B.c : j === lv ? '#ffffff' : '#ffffff2a'; ctx.fillRect(x + 71 + j * 14, y + 94, 10, 3); }
      wrapText(B.d(lv + 1), x + 14, y + 130, 154, 10.5, '#ece7ff', 14);
    });
    if (!PORT) hint(touchMode ? 'Toque para escolher' : '← →  escolher      Z ou Enter  confirmar', 320, 284);
  },
};

// ------------------------------------------------------------ objetivos de área: mudam o ritmo no meio da fase
const OBJ = {
  selos: { nome: 'Quebre os 3 selos', dica: 'Reforços não param enquanto houver selo', c: '#e08bff' },
  resistir: { nome: 'Resista até o Véu fechar', dica: 'Fique vivo até o tempo acabar', c: '#ffb04a' },
  proteger: { nome: 'Proteja a lanterna', dica: 'Bata em quem for atrás dela', c: '#ffe28a' },
};
class Lamp {
  constructor(x) { this.x = x; this.y = GROUND; this.maxHp = this.hp = 130; this.face = 1; this.vx = 0; this.dead = false; this.flash = 0; this.t = 0; }
  box() { return [this.x - 17, GROUND - 66, 34, 66]; }
  hurt(d) {
    if (this.dead || this.safe) return false;
    this.hp -= d * 0.7 / DIFF().dmg; this.flash = 8; burst(this.x, GROUND - 40, '#ffd27c', 6, 3); play('armor', 0.6, 1.3);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; burst(this.x, GROUND - 40, '#ff9a4a', 26, 5); play('boom', 0.6, 1.2); endObj(false); }
    return true;
  }
  draw() {
    this.t++; if (this.flash > 0) this.flash--;
    if (!this.dead) halo(this.x - camX, GROUND - 44, 74 + Math.sin(this.t / 12) * 6, '#ffb04a', 0.55);
    spr('lantern', this.x + (this.flash ? rnd(-2, 2) : 0), GROUND, { sc: 1.25, flash: this.flash / 10, tint: this.dead ? 'rgba(10,8,30,.7)' : null });
    if (!this.dead && !this.safe) { ctx.save(); ctx.strokeStyle = '#ffe28a'; ctx.globalAlpha = 0.4 + 0.2 * Math.sin(this.t / 8); ctx.setLineDash([4, 5]); ctx.lineDashOffset = -this.t / 3; ctx.beginPath(); ctx.ellipse(this.x - camX, GROUND + 1, 34, 6, 0, 0, 7); ctx.stroke(); ctx.restore(); }
  }
}
function startObj(z) {
  const L = game.minX, O = game.obj = { k: z.obj, t: 0, extra: 0, done: false }, D = OBJ[z.obj];
  if (O.k === 'selos') for (let i = 0; i < 3; i++) game.enemies.push(new Enemy('selo', L + 120 + i * 200));
  if (O.k === 'resistir') O.left = O.max = 60 * 20;
  if (O.k === 'proteger') { game.lamp = new Lamp(L + W * 0.5); aim(); }
  callout(D.nome, D.dica, D.c, 1); play('ok', 0.8, 0.8);
}
// metade dos inimigos corpo a corpo vai atrás da lanterna até apanhar do herói
function aim() { if (game.lamp && !game.lamp.dead && !game.lamp.safe) game.enemies.forEach((e, i) => { if (!e.aimed) { e.aimed = 1; if (i % 2 === 0 && !e.T.caster && !e.T.boss) e.prey = game.lamp; } }); }
function endObj(ok) {
  const O = game.obj; if (!O || O.done) return; O.done = true; O.ok = ok;
  if (game.lamp) game.lamp.safe = true;
  if (!ok) { callout('A lanterna se apagou', 'Sem recompensa desta vez', '#b0a8c8'); return; }
  const gold = 30 + 10 * game.stage.id; game.gold += gold; game.score += 1500; stat('objs');
  for (const h of game.team) if (!h.dead) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.18);
  const hr = game.hero; callout('Objetivo cumprido!', '+' + gold + ' ouro e vida para a equipe', '#8dfdb0'); play('ult', 0.5, 1.2); addFx('v_aura1', hr.x, hr.y, { life: 36, sc: 1, anchorBottom: 1 }); hitstop = Math.max(hitstop, 6);
}
const extra = (z, n) => { const L = [].concat(...z.waves).filter((k) => !ETYPES[k].bomb || Math.random() < 0.5); if (L.length) spawnWave(Array.from({ length: n }, () => pick(L)), null); };
// devolve true enquanto o objetivo segura a passagem para a próxima onda
function objTick(z) {
  const O = game.obj, foes = game.enemies.filter((e) => !e.dead && !e.T.fixo).length; O.t++;
  if (O.k === 'selos') {
    O.n = game.enemies.filter((e) => !e.dead && e.T.fixo).length;
    if (!O.n) { endObj(true); game.wave = z.waves.length - 1; return false; }
    if (O.t % 170 === 0 && foes < 2 + DIFF().atk && O.extra < 8) { O.extra++; extra(z, 1); }
    return true;
  }
  if (O.k === 'resistir') {
    if (--O.left <= 0) {
      flashScreen = 10; flashColor = '#ffe2ab'; shake(5, 14);
      for (const e of game.enemies) if (!e.dead) { burst(e.x, e.y - 30, '#ffe2ab', 12, 4); e.hp = 0; e.die(1); }
      endObj(true); game.wave = z.waves.length - 1; return false;
    }
    if (O.t % 110 === 0 && foes < 2 + DIFF().atk) extra(z, foes < 2 ? 2 : 1);
    return true;
  }
  return false;
}
function drawObj() {
  const O = game.obj; if (!O || O.done) return; const D = OBJ[O.k], x = 288, w = 226;
  card(x, 5, w, 32, { dim: true, border: D.c + 'aa', r: 8 }); text(D.nome, x + 12, 15, 10, D.c, null, 'left');
  if (O.k === 'selos') for (let i = 0; i < 3; i++) { ctx.fillStyle = i < (O.n ?? 3) ? D.c : '#ffffff2a'; ctx.save(); ctx.translate(x + w - 52 + i * 16, 21); ctx.rotate(Math.PI / 4); ctx.fillRect(-4.5, -4.5, 9, 9); ctx.restore(); }
  else { const v = O.k === 'resistir' ? 1 - O.left / O.max : game.lamp.hp / game.lamp.maxHp; bar(x + 12, 26, w - (O.k === 'resistir' ? 54 : 24), 5, v, O.k === 'proteger' && v < 0.35 ? '#ff5a4a' : D.c); if (O.k === 'resistir') text(Math.ceil(O.left / 60) + ' s', x + w - 10, 27, 11, '#fff4dc', null, 'right'); }
  if (O.k === 'selos') text('Restam ' + (O.n ?? 3), x + 12, 28, 9, '#cfc6e8', null, 'left');
}

// ------------------------------------------------------------ conversas da história
const ELENCO = { itsu: ['jun', 'Mestre Itsu'], mei: ['sakura', 'Mei'] };
function who(w) {
  if (w === '*') return null;
  if (w === '@' || w === '@2') { const o = w === '@2' && game.team.find((h) => h !== game.hero && !h.dead); const d = (o || game.hero).d; return { d, nome: d.nome, c: ELEM[d.elem], side: -1 }; }
  if (ELENCO[w]) { const d = HEROES.find((h) => h.key === ELENCO[w][0]); return { d, nome: ELENCO[w][1], c: '#ffdb90', side: 1 }; }
  return { b: ETYPES[w].s, nome: ETYPES[w].boss.split(',')[0], c: '#ff9a8a', side: 1 };
}
function startTalk(key) {
  const L = window.RoninHistoria && (RoninHistoria[game.stage.id] || {})[key]; save.hist = save.hist || {};
  if (!game.story || !L || (save.hist[game.stage.id + key] && !game.replay)) return false;
  save.hist[game.stage.id + key] = 1; persist();
  const cast = L.map(([w]) => who(w));
  game.talk = { L, cast, key, i: 0, t: 0, a: 0 }; banner = null; touches.clear(); refreshTouch(); for (const k in K) K[k] = false; return true;
}
const talkEnd = () => { const first = game.talk.key === 'ini', st = game.stage; game.talk = null; if (first) stageBanner(st); game.hero.inv = Math.max(game.hero.inv, 30); sfx('ui'); };
function updateTalk() {
  const T = game.talk, line = T.L[T.i][1], full = T.t * 1.3 >= line.length; T.t++; T.a++;
  if (!full && T.t % 4 === 0) play('ui', 0.16, T.cast[T.i] ? (T.cast[T.i].b ? 0.55 : 1.3) : 0.9);
  if (KP.pause) return talkEnd();
  if (KP.tap) { const [x, y] = KP.tap, P = talkBox(); if (x > P.x + P.w - 116 && x < P.x + P.w - 30 && y > P.y + P.h - 32) return talkEnd(); }
  if (T.a > 12 && (KP.ok || KP.atk || KP.jump || KP.tap || KP.tapC)) { if (!full) T.t = 9999; else if (++T.i >= T.L.length) talkEnd(); else { T.t = 0; sfx('ui'); } }
}
const talkBox = () => (PORT ? { x: 150, y: 206, w: 340, h: 126 } : { x: 24, y: 252, w: 592, h: 88 });
const talkView = {
  port: () => [[[142, 44, 356, 296]]],
  draw() {
    const T = game.talk; if (!T) return; const P = talkBox(), S = T.cast[T.i], inn = Math.min(1, T.a / 14), base = P.y + 6;
    // personagem de cada lado: quem fala fica aceso
    for (const side of [-1, 1]) {
      let c = null; for (let j = T.i; j >= 0; j--) if (T.cast[j] && T.cast[j].side === side) { c = T.cast[j]; break; }
      if (!c) c = T.cast.find((q) => q && q.side === side); if (!c) continue;
      const on = S === c || (S && S.nome === c.nome), a = (on ? 1 : 0.42) * inn, x = (side < 0 ? P.x + (PORT ? 74 : 104) : P.x + P.w - (PORT ? 84 : 116)) + side * (1 - inn) * 60, up = on ? Math.abs(Math.sin(T.t / 9)) * Math.max(0, 1 - T.t / 40) * 5 : 0;
      ctx.save(); ctx.beginPath(); ctx.rect(P.x - 24, 0, P.w + 48, P.y + 4); ctx.clip();
      halo(x, base - 70, 96, c.c, on ? 0.34 : 0.1);
      if (c.d) paintHero(c.d, 'idle', Math.floor(T.a / 8) % 8, x, base + 26 - up, 2, -side, a);
      else { const m = META[c.b], k = Math.min(2, (PORT ? 140 : 178) / m[3], (PORT ? 170 : 250) / m[2]); beast(c.b, 'idle', Math.floor(T.a / 8), x, base + 4 - up, { screen: 1, sc: k, flip: true, alpha: a }); }
      ctx.restore();
    }
    card(P.x, P.y, P.w, P.h, { dim: true, border: (S ? S.c : '#ffd27c') + '99', r: 10 });
    if (S) { ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif'; const w = ctx.measureText(S.nome).width + 26, x = S.side < 0 ? P.x + 14 : P.x + P.w - 14 - w; card(x, P.y - 13, w, 25, { r: 9, border: S.c }); text(S.nome, x + w / 2, P.y, 13, S.c, null); }
    const line = T.L[T.i][1], n = Math.floor(T.t * 1.3), sz = PORT ? 14.5 : 14;
    talkText(line, n, P.x + 20, P.y + (PORT ? 32 : 32), P.w - 40, sz, S ? '#f6f0ff' : '#ffe9c0');
    if (n >= line.length && (T.a >> 4) % 2) { ctx.fillStyle = '#ffdb85'; const x = P.x + P.w - 22, y = P.y + P.h - 16; ctx.beginPath(); ctx.moveTo(x - 6, y - 3); ctx.lineTo(x + 6, y - 3); ctx.lineTo(x, y + 5); ctx.fill(); }
    card(P.x + P.w - 108, P.y + P.h - 26, 70, 19, { r: 9 }); text(touchMode ? 'Pular' : kn('Esc pula'), P.x + P.w - 73, P.y + P.h - 16, 9.5, '#d8d0ee', null);
    for (let i = 0; i < T.L.length; i++) { ctx.fillStyle = i <= T.i ? '#ffdb85' : '#ffffff30'; ctx.fillRect(P.x + 20 + i * 12, P.y + P.h - 14, 8, 3); }
  },
};
// texto que aparece letra a letra, já quebrado em linhas pelo tamanho final
function talkText(s, n, x, y, w, size, color) {
  ctx.font = 'bold ' + size + 'px "Trebuchet MS", Verdana, sans-serif'; const lines = []; let l = '';
  for (const q of s.split(' ')) { if (ctx.measureText(l + q).width > w) { lines.push(l); l = ''; } l += q + ' '; } lines.push(l);
  lines.forEach((t, i) => { const k = Math.max(0, Math.min(t.length, n)); n -= t.length; if (k) text(t.slice(0, k), x, y + i * size * 1.45, size, color, null, 'left'); });
}

// ------------------------------------------------------------ elites: um inimigo comum com um poder a mais
const AFFIX = {
  veloz: { nome: 'VELOZ', c: '#5affc8' }, colosso: { nome: 'COLOSSO', c: '#ffb04a' },
  blindado: { nome: 'BLINDADO', c: '#7fc4ff' }, explosivo: { nome: 'EXPLOSIVO', c: '#ff6a4a' },
};
function makeElite(e, k = pick(Object.keys(AFFIX))) {
  e.af = k;
  if (k === 'colosso') { e.sc *= 1.3; e.hp = e.maxHp = Math.round(e.maxHp * 2); }
  else e.hp = e.maxHp = Math.round(e.maxHp * 1.35);
  if (k === 'blindado') e.shield = e.maxShield = Math.round(e.maxHp * 0.6);
  return e;
}
// explosão que fere os dois lados: barris e elites explosivos
function blast(x, r, dmg, self) {
  addFx('v_explo', x, GROUND + 4, { sc: r / 80, life: 28, anchorBottom: 1 }); burst(x, GROUND - 24, '#ffb04a', 18, 5);
  shake(5, 12); sfx('big');
  hitEnemies([x - r, GROUND - r * 1.4, r * 2, r * 1.4], game.hero, { dmg, kb: 4, up: -7, big: 1 }, new Set(), 0, x);
  const hr = game.hero;
  if (Math.abs(hr.x - x) < r * 0.75 && hr.y > GROUND - r) hr.hurt(self * DIFF().dmg, hr.x < x ? -1 : 1, 4, -5);
}
function addKeg(x) { props.push({ name: 'crate1', x, layer: 1, breakable: true, keg: 1 }); }
function drawKeg(p) {
  const x = Math.round(p.x - camX), y = GROUND; if (x < -30 || x > W + 30) return;
  if (p.fuse) { p.fuse++; if ((p.fuse >> 1) % 2) halo(x, y - 18, 40, '#ff5030', 0.8); }
  else halo(x, y - 18, 26, '#ff5030', 0.22 + 0.08 * Math.sin(game.frame / 12 + p.x));
  for (const [c, a, b, w, h] of [['#1c0f1c', -12, -31, 24, 32], ['#8e2430', -11, -30, 22, 30], ['#c23c3a', -8, -30, 9, 30], ['#e2664a', -6, -30, 3, 30], ['#5e1626', 7, -30, 4, 30],
    ['#d79a4a', -12, -26, 24, 3], ['#d79a4a', -12, -8, 24, 3], ['#ffd98a', -8, -26, 6, 1], ['#ffd98a', -8, -8, 6, 1], ['#ffe6a0', -4, -20, 8, 8], ['#b52a2a', -2, -18, 4, 4], ['#2a1a1a', -1, -35, 2, 5]]) { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); }
  ctx.fillStyle = (game.frame >> 2) % 2 ? '#fff2a0' : '#ff9a3a'; ctx.fillRect(x - 1, y - 37, 3, 3);
}

// ------------------------------------------------------------ dicas da primeira partida (uma por vez, somem ao fazer o movimento)
const TIPS = [
  ['← →  para andar', 'Arraste o direcional para andar', () => K.left || K.right],
  ['Z  ataca. Aperte 4 vezes para o combo', 'Z ataca. Toque 4 vezes para o combo', (h) => h.state === 'atk'],
  ['Espaço  pula. De novo no ar: pulo duplo', '▲ pula. De novo no ar: pulo duplo', (h) => h.air && h.jumps > 0],
  ['Shift  esquiva sem levar dano', '» esquiva sem levar dano', (h) => h.state === 'dash'],
  ['Segure ↓ para defender. Na hora certa, apara o golpe', 'Direcional para baixo defende. Na hora certa, apara', (h) => h.state === 'guard'],
  ['X  usa o especial', 'X usa o especial', (h) => h.state === 'cast', (h) => h.sp >= 25],
  ['Q  troca de herói', '⇄ troca de herói', () => game.tagCd > 0, () => game.team.length > 1],
];
function tipTick() {
  if (game.stage.id !== 1 || (save.tip || 0) >= TIPS.length) { game.tip = null; return; }
  if (!save.tip && save.best[1]) { save.tip = TIPS.length; return; }
  const i = save.tip || 0, T = TIPS[i], h = game.hero;
  if (!game.tip) { if (!T[3] || T[3](h)) game.tip = { i, t: 0, ok: 0 }; return; }
  const q = game.tip; q.t++;
  if (!q.ok && q.t > 20 && T[2](h)) { q.ok = 1; sfx('ui'); }
  if (q.ok && ++q.ok > 40) { save.tip = i + 1; game.tip = null; persist(); }
}
function drawTip() {
  const q = game.tip; if (!q || (game.bossRef && !game.bossRef.dead)) return;
  const T = TIPS[q.i], label = (q.ok ? '✓  ' : '') + (touchMode ? T[1] : kn(T[0]));
  ctx.save(); ctx.globalAlpha = q.ok > 25 ? (40 - q.ok) / 15 : Math.min(1, q.t / 12); pill(W / 2, H - 22, label, q.ok ? '#8dfdd9' : '#ffe2ab', 12); ctx.restore();
}

// ------------------------------------------------------------ fases
const DIFFS = {
  facil: { nome: 'Fácil', hp: 0.75, dmg: 0.6, dmgIn: 1, wind: 1.3, atk: 1, cd: 1.3 },
  normal: { nome: 'Normal', hp: 1, dmg: 1, dmgIn: 1, wind: 1, atk: 2, cd: 1 },
  dificil: { nome: 'Difícil', hp: 1.35, dmg: 1.35, dmgIn: 1, wind: 0.8, atk: 3, cd: 0.75 },
};
const DIFF = () => DIFFS[game ? game.diff : 'normal'];

const STAGES = [
  {
    id: 1, nome: 'Vila das Lanternas', sub: 'O véu se rasga sobre a vila', tint: null, len: 2700,
    props: ['house1', 'lantern', 'house2', 'sakura', 'banner', 'house1', 'torii', 'house2'],
    zones: [
      { x: 640, waves: [['ninja', 'ninja'], ['ninja', 'ninja', 'imp']] },
      { x: 1300, waves: [['ninja', 'ronin'], ['ninja', 'ninja', 'oni_red']] },
      { obj: 'proteger', x: 2000, waves: [['ronin', 'imp', 'imp'], ['ninja', 'ronin', 'oni_red']] },
      { x: 2700, boss: 'ronin_boss', waves: [['ninja', 'ninja']] },
    ],
  },
  {
    id: 2, nome: 'Portal Torii', sub: 'Espíritos atravessam o portal', tint: 'rgba(90,30,160,.12)', len: 2900, bg: 'pano_a',
    props: ['torii', 'lantern', 'sakura', 'banner', 'torii', 'house2', 'lantern', 'torii'],
    zones: [
      { x: 650, waves: [['ghost', 'ghost', 'ninja'], ['oni_purple', 'ninja', 'ghost']] },
      { obj: 'selos', x: 1350, waves: [['kitsune', 'ghost', 'ghost'], ['oni_purple', 'oni_red', 'imp']] },
      { x: 2100, waves: [['kitsune', 'ronin', 'ghost', 'ghost'], ['oni_purple', 'oni_purple', 'oni_red']] },
      { x: 2900, boss: 'shadow', waves: [['ghost', 'ghost']] },
    ],
  },
  {
    id: 3, nome: 'Bosque de Sakura', sub: 'O ogro guarda a raiz do véu', tint: 'rgba(170,30,60,.10)', len: 3100, bg: 'pano_b',
    props: ['sakura', 'sakura', 'banner', 'house1', 'sakura', 'torii', 'sakura', 'lantern'],
    zones: [
      { x: 700, waves: [['oni_red', 'ninja', 'ninja'], ['kitsune', 'imp', 'imp', 'ninja']] },
      { obj: 'resistir', x: 1450, waves: [['ronin', 'ronin', 'oni_purple'], ['oni_red', 'oni_red', 'ghost']] },
      { x: 2250, waves: [['kitsune', 'kitsune', 'ronin', 'imp'], ['oni_red', 'oni_purple', 'ronin', 'ghost']] },
      { x: 3100, boss: 'ogre', waves: [['imp', 'imp']] },
    ],
  },
  {
    id: 4, nome: 'Templo Dourado', sub: 'Golens despertam ao pôr do sol', tint: 'rgba(255,120,40,.10)', len: 3000, bg: 'band3',
    props: ['torii', 'house2', 'lantern', 'sakura', 'house1', 'banner', 'torii'],
    zones: [
      { x: 650, waves: [['slime_g', 'slime_g', 'goblin'], ['slime_b', 'goblin', 'goblin', 'mush']] },
      { obj: 'selos', x: 1350, waves: [['monk', 'goblin', 'slime_p'], ['oni_g', 'mush', 'mush', 'goblin']] },
      { x: 2150, boss: 'golem_y', waves: [['golem_w', 'goblin'], ['oni_g', 'monk', 'slime_p']] },
      { x: 3000, boss: 'golem_boss', waves: [['goblin', 'goblin', 'mush']] },
    ],
  },
  {
    id: 5, nome: 'Cemitério do Shogun', sub: 'Os mortos marcham de armadura', tint: 'rgba(60,40,140,.14)', len: 3200, bg: 'pano_c',
    props: ['house1', 'banner', 'lantern', 'torii', 'house2', 'banner', 'sakura'],
    zones: [
      { x: 650, waves: [['skel_y', 'skel_y', 'zombie'], ['skel', 'skel_y', 'wisp', 'zombie']] },
      { obj: 'proteger', x: 1400, waves: [['skull_k', 'skel', 'wisp'], ['knight_w', 'zombie', 'cult']] },
      { x: 2250, boss: 'lich', waves: [['skel', 'skel', 'wisp']] },
      { x: 3200, boss: 'shogun', waves: [['knight_w', 'skull_k', 'skel']] },
    ],
  },
  {
    id: 6, nome: 'Céu do Dragão Lunar', sub: 'A origem do véu', tint: 'rgba(120,60,200,.10)', len: 3400, bg: 'pano_moon',
    props: ['sakura', 'torii', 'house2', 'lantern', 'sakura', 'house1', 'banner'],
    zones: [
      { x: 650, waves: [['demon', 'fire', 'imp', 'imp'], ['wolf', 'wolf', 'beast', 'eye']] },
      { obj: 'resistir', x: 1450, waves: [['imp_p', 'wyvern', 'demon'], ['eye_t', 'troll', 'fire', 'wyvern']] },
      { x: 2300, boss: 'bat_g', waves: [['golem_d', 'imp_p', 'eye'], ['dragon_s', 'wyvern']] },
      { x: 2900, boss: 'demon_boss', waves: [['fire', 'imp', 'imp']] },
      { x: 3400, boss: 'dragon_boss', waves: [['wyvern', 'eye']] },
    ],
  },
  {
    id: 7, nome: 'Lago das Lanternas', sub: 'Algo enorme se move sob a água', tint: 'rgba(30,60,160,.10)', len: 3500, bg: 'pano_lake',
    props: ['house1', 'lantern', 'sakura', 'house2', 'torii', 'banner', 'sakura'],
    zones: [
      { obj: 'selos', x: 650, waves: [['wisp', 'eye', 'slime_b', 'slime_b'], ['goblin', 'cult', 'fire', 'wolf']] },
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
    stage, diff, bossDone: false, frame: 0, level: 0, score: 0, gold: 0, kills: 0, combo: 0, comboT: 0, maxCombo: 0, dmgTaken: 0,
    team: teamDefs().map((d) => new Hero(d)), heroIdx: 0, tagCd: 0, assistCd: 0, enemies: [], zone: 0, wave: 0, locked: false,
    minX: 0, maxX: stage.len, waveDelay: 0, bossRef: null, done: false, endT: 0, time: 0, boons: {}, pick: null, pickIn: 0, leech: 0, jadeT: 0,
  };
  if (old && old.keepTeam) { /* reservado */ }
  game.hero = game.team[0];
  fx = []; parts = []; pops = []; projs = []; items = []; swings = []; hazards = []; warns = []; timers = []; cuts = []; bolts = [];
  camX = 0; banner = null; zoomP = 0; slowmo = hitstop = flashScreen = shakeT = shakeA = 0;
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
  if (stage.endless) addKeg(stage.len * 0.7);
  stage.zones.forEach((z, i) => { addKeg(Math.max(430, z.x - W + rnd(130, 260))); if (i % 2) addKeg(z.x - rnd(120, 220)); });
  stageBanner(stage);
}
function stageBanner(st) { showBanner(st.nome, st.sub, '#ffd24a', 130); }

function tagSwap(dirn = 1) {
  if (game.tagCd > 0) return;
  const n = game.team.length;
  for (let k = 1; k < n; k++) {
    const idx = (game.heroIdx + k * dirn + n) % n, h = game.team[idx];
    if (h.dead) continue;
    const old = game.hero;
    h.x = old.x; h.y = Math.min(old.y, GROUND); h.face = old.face; h.air = old.y < GROUND; h.vy = 0; h.vx = 0;
    h.state = 'idle'; h.move = null; h.inv = 30; h.jumps = 0;
    if(!old.dead)event6('tag');game.heroIdx = idx; game.hero = h; game.tagCd = bl('jura') ? 45 : 90; if (bl('jura')) h.counter = 60;
    addFx('v_burst_b', h.x, h.y - 36, { sc: 0.5, life: 16 });
    // golpe de entrada
    h.startMove(h.d.combo[3]); h.combo = 0;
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
  game.assistCd = Math.round(420 * (1 - 0.25 * bl('jura'))); stat('assists');
  const sx = hr.x - f * 30, fr = d.fr ? (d.fr.atk || d.fr.idle)[0] : d.s + '_atk2';
  const a = addFx(fr, sx, GROUND, { life: 34, flip: f < 0, add: false, vx: f * 3.2 });
  a.solid = 1; a.assistHero=d;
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
  // elites: na última onda de cada área e, na arena, a partir da onda 3
  const st = game.stage, z = st.zones[game.zone];
  const n = st.endless ? (game.wave >= 3 && Math.random() < 0.75 ? Math.min(3, 1 + (game.wave / 8 | 0)) : 0)
    : z && !z.boss && game.wave === z.waves.length - 1 && !(st.id === 1 && game.zone === 0) ? 1 : 0;
  const fresh = game.enemies.slice(-list.length).filter((e) => !e.T.elite && !e.T.bomb && !e.T.split);
  for (let i = 0; i < n && fresh.length && list.length; i++) makeElite(fresh.splice((Math.random() * fresh.length) | 0, 1)[0]);
  if (boss) {
    const b = new Enemy(boss, ETYPES[boss].fly ? game.maxX - 120 : game.maxX - 80);
    game.enemies.push(b); game.bossRef = b;
    showBanner(ETYPES[boss].boss, 'CHEFE', '#ff5050', 120); sfx('ult');
    if (z && !st.endless && game.zone === st.zones.length - 1 && game.story) { game.talkIn = 66; game.talkKey = 'chefe'; b.cd = 100; }
  }
}

function stageLogic() {
  const st = game.stage, hr = game.hero;
  game.enemies = game.enemies.filter((e) => !(e.dead && e.fade <= 0));
  const alive = game.enemies.filter((e) => !e.dead).length;
  if (st.endless) {
    game.minX = 0; game.maxX = st.len;
    if (alive === 0 && game.waveDelay-- <= 0) {
      if (game.wave && game.wave % 3 === 0 && game.boonWave !== game.wave) { game.boonWave = game.wave; if (!props.some((p) => p.keg && !p.broken)) addKeg(rnd(200, 700)); openPick(); if (game.pick) return; }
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
      game.locked = true; game.wave = 0; game.minX = z.x - W; spawnWave(z.waves[0], null); game.waveDelay = 40; game.obj = null; if (z.obj) startObj(z);
    }
  } else {
    game.minX = z.x - W; game.maxX = z.x;
    if (game.obj && !game.obj.done && objTick(z)) return;
    if (alive === 0 && game.waveDelay-- <= 0) {
      game.wave++;
      if (game.wave < z.waves.length) { spawnWave(z.waves[game.wave], null); game.waveDelay = 40; if (game.obj) aim(); }
      else if (z.boss && !game.bossDone) { game.bossDone = true; spawnWave([], z.boss); game.wave = z.waves.length - 1; game.waveDelay = 40; }
      else {
        if (game.obj && !game.obj.done) endObj(true);
        game.locked = false; game.zone++; game.bossDone = false;
        zoomTo(0.6); for (const it of items) if (it.kind === 'coin') it.mag = 1;
        if (game.zone < st.zones.length) { game.pickIn = 50; if (!game.call) showBanner('ÁREA LIMPA', '', '#ffffff', 48); }
      }
    }
  }
}

// ------------------------------------------------------------ cenas
let scene = null;
function shade(x,y,w,h,from,to,vertical=false) {
  const g=ctx.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
  g.addColorStop(0,from); g.addColorStop(1,to);
  ctx.fillStyle=g; ctx.fillRect(x,y,w,h);
}
function drift(t,cx,id) {
  const col=['','#ffd284','#b7acef','#ff9abb','#ffbe56','#99eaff','#c6bcff','#ffafaa'][id] || '#ffadd8';
  ctx.save();
  for(let i=0;i<44;i++){
    const z=1+i%3, a=t*.024+i*5, petal=id===3||!id;
    const x=Math.floor(((i*179+t*z*.15-cx*z*.21+Math.sin(a)*8)%680+680)%680)-20;
    const y=Math.floor(((i*107+(petal?1:-1)*t*z*.22)%340+340)%340)-10;
    ctx.globalAlpha=.48+.3*Math.sin(a);
    ctx.fillStyle=col;
    ctx.fillRect(x,y,z,petal?1:Math.ceil(z/2));
    if(petal) ctx.fillRect(x+Math.round(Math.cos(a)*2),y+1,z,1);
    else if(z===3){ctx.globalAlpha*=.2;ctx.fillRect(x-2,y-2,7,6);}
  }
  ctx.restore();
}
// Dados permanentes da jornada. O save da v5 continua válido.
const journey=save.journey ||= {builds:{},bag:[0],secrets:[],badges:[],visits:[],seals:[]};
const rarity=['Comum','Raro','Épico','Lendário'], jewels=['#d5d8e9','#62caff','#d788fe','#ffd574'];
const slots=['Braçadeira','Manto','Talismã'], gearNames=[
 ['Brasa','Rio azul','Espinho','Sol poente'],['Linho','Neve','Ameixeira','Imperador'],['Vento','Orvalho','Crepúsculo','Lua cheia']
];
const gear=gearNames.flatMap((names,s)=>names.map((name,r)=>({s,r,name,price:[35,100,230,480][r],value:[[3,6,10,15],[5,9,14,20],[5,10,15,20]][s][r]})));
const gearDesc=g=>['+'+g.value+'% de dano','+'+g.value+'% de vida','−'+g.value+'% de recarga de E'][g.s];
const build=d=>journey.builds[d.key] ||= {tree:[],wear:[-1,-1,-1]};
const has=(d,i)=>build(d).tree.includes(i);
const bonus=(d,s)=>gear[build(d).wear[s]]?.value||0;
const points=d=>[1,3,6,10,15].filter(n=>progress(d).lv>=n).length-build(d).tree.length;
const tree=[
 ['Ímpeto','+5% de dano em todos os golpes.'],['Fortaleza','+10% de vida máxima.'],['Centelha','Comece cada fase com mais 15 SP.'],
 ['Precisão','+6 pontos percentuais de chance crítica.'],['Passo leve','Esquiva recarrega 10 quadros antes.'],['Fluxo','Ganhe mais 2 SP por acerto comum.'],
 ['Execução','+20% de dano contra alvos abaixo de 30% de vida.'],['Raízes','Recupere 4 de vida por inimigo derrotado.'],['Sintonia','Reduza a recarga da técnica E em 20%.']
];
function learn(d,i){
 const a=build(d).tree;
 if(a.includes(i)){
   if(a.includes(i+3))return 'Retire primeiro o talento abaixo.';
   a.splice(a.indexOf(i),1);
 }else{
   if(i>=3&&!a.includes(i-3))return 'Aprenda primeiro o talento acima.';
   if(points(d)<=0)return 'Sem pontos. Retire outro talento para trocar.';
   a.push(i);
 }
 persist();sfx('ui');return a.includes(i)?'Talento aprendido.':'Ponto devolvido.';
}
function giveItem(i){
 if(journey.bag.includes(i))return false;
 journey.bag.push(i);return true;
}
function buyWear(d,i){
 const g=gear[i],b=build(d);
 if(!journey.bag.includes(i)){
   if(i===11)return 'Procure a gruta atrás das lanternas.';
   if(save.gold<g.price)return 'Faltam '+(g.price-save.gold)+' de ouro.';
   save.gold-=g.price;giveItem(i);sfx('coin');
 }
 b.wear[g.s]=b.wear[g.s]===i?-1:i;
 persist();return b.wear[g.s]===i?'Equipado em '+d.nome+'.':'Peça removida.';
}
const taskPool=[
 ['kills',8,'Derrote 8 inimigos',40],['casts',3,'Use 3 especiais com X',35],['phase',1,'Conclua uma fase',75],
 ['coins',15,'Recolha 15 moedas',30],['combo',10,'Consiga 10 acertos em sequência',45],['tag',2,'Faça 2 trocas de herói',35],
 ['boss',1,'Vença um chefe',80],['dodge',6,'Use 6 esquivas',35],['hits',25,'Acerte 25 golpes',40]
];
function today(date=new Date()){
 const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
 if(journey.daily?.day!==day)journey.daily={day,counts:{},paid:[]};
 return journey.daily;
}
function missions(){
 const a=today();return [0,1,2].map(i=>taskPool[i+3*((a.day+i)%3)]);
}
function event6(k,n=1){
 const a=today(),v=a.counts[k]||0;
 a.counts[k]=k==='combo'?Math.max(n,v):v+n;
 const row=missions().find(r=>r[0]===k);
 if(row&&v<row[1]&&a.counts[k]>=row[1]){toast('MISSÃO CUMPRIDA',row[2]+' · Receba o ouro na vila');persist();}
}
function tasks(permanent){
 if(!permanent)return missions().map(([k,num,name,gold])=>[name,today().counts[k]||0,num,gold]);
 return [
  ['Visite as duas vilas',journey.visits.length,2,40],
  ['Encontre os dois tesouros secretos',journey.secrets.length,2,120],
  ['Desbloqueie 6 equipamentos',journey.bag.length,6,120],
  ['Aprenda 3 talentos no mesmo herói',Math.max(...HEROES.map(d=>build(d).tree.length)),3,80],
  ['Vença 3 chefes diferentes',journey.bosses?.length||0,3,180],
  ['Leve um herói ao nível 20',Math.max(...HEROES.map(d=>progress(d).lv)),20,350]
 ];
}
function claim(permanent,i){
 const paid=permanent?journey.badges:today().paid,[name,v,n,gold]=tasks(permanent)[i];
 if(paid.includes(i))return 'Recompensa já recebida.';
 if(v<n)return 'Objetivo em andamento.';
 paid.push(i);save.gold+=gold;persist();sfx('coin');return '+'+gold+' de ouro!';
}
function bossPrize(e){
 if(!e.credit||!e.T.boss)return;
 event6('boss');
 const beaten=journey.bosses ||= [];
 if(!beaten.includes(e.type)){
   beaten.push(e.type);
   const i=[1,5,9,2,6,10,3,7,4,8].find(n=>!journey.bag.includes(n));
   if(i!=null){giveItem(i);toast('EQUIPAMENTO NOVO',slots[gear[i].s]+' · '+gear[i].name,jewels[gear[i].r]);}
 }
}
// Janelas da vila. Coordenadas de toque e de desenho usam o mesmo espaço.
// ---- kit visual dos menus: a mesma linguagem do menu inicial (cartões arredondados, borda dourada, vermelho de destaque)
function rr(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,Math.max(0,Math.min(r,w/2,h/2)));else ctx.rect(x,y,w,h);}
function card(x,y,w,h,o={}){
 const r=o.r??Math.min(7,h/4);
 ctx.fillStyle='#05041299';rr(x,y+2,w,h,r);ctx.fill();
 const g=ctx.createLinearGradient(x,y,x+w*.35,y+h);
 const c=o.primary?['#cf3d38','#7c1834']:o.gold?['#ffd884','#e09b3c']:o.done?['#1d3b39','#112325']:o.dim?['#1a1729e8','#100e1ee8']:o.sel?['#3e3052','#221a3a']:['#29243cf2','#151329f2'];
 g.addColorStop(0,c[0]);g.addColorStop(1,c[1]);ctx.fillStyle=g;rr(x,y,w,h,r);ctx.fill();
 if(!o.flat){ctx.fillStyle='#ffffff10';ctx.fillRect(x+r,y+1,w-2*r,1);}
 ctx.lineWidth=1;ctx.strokeStyle=o.sel?'#ffd27c':o.primary?'#f6b069':o.border||'#bfb0c64d';rr(x+.5,y+.5,w-1,h-1,r);ctx.stroke();
 if(o.sel){ctx.strokeStyle='#ffdb8538';ctx.lineWidth=3;rr(x-2,y-2,w+4,h+4,r+2);ctx.stroke();ctx.lineWidth=1;}
 if(o.accent){ctx.fillStyle=o.accent;rr(x+3,y+h*.22,3,h*.56,2);ctx.fill();}
}
function chip(x,y,w,h,label,selected=false,size=11){
 card(x,y,w,h,{primary:selected,sel:selected});
 if(label)text(label,x+w/2,y+h/2+1,size,selected?'#fff4dc':'#e9e3f8',null);
}
// título em serifa, como no menu inicial
function title(t,x,y,size=17,color='#fff1cf'){
 ctx.font='bold '+size+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#4f172d';ctx.fillText(t,x,y+2);ctx.fillStyle=color;ctx.fillText(t,x,y);
}
// cabeçalho padrão: botão de voltar (8,8,76,29) e título no centro. As cenas tratam o toque em x<100, y<45.
function menuHead(t,back='‹ Menu'){
 shade(0,0,W,50,'#06071acc','#06071a00',true);
 card(8,8,76,29,{r:14});text(back,46,23,11,'#fff1da',null);
 title(t,W/2,23,18);
}
function pill(x,y,label,color='#ffdb85',size=10){
 ctx.font='bold '+size+'px "Trebuchet MS", Verdana, sans-serif';
 const w=ctx.measureText(label).width+14;
 ctx.fillStyle='#0c0a1fdc';rr(x-w/2,y-size*.85,w,size*1.7,size);ctx.fill();
 ctx.strokeStyle=color+'66';ctx.stroke();text(label,x,y+1,size,color,null);return w;
}
function coins(x,y,n,align='right',size=11){
 const s=String(n.toLocaleString?n.toLocaleString('pt-BR'):n);
 ctx.font='bold '+size+'px "Trebuchet MS", Verdana, sans-serif';
 const w=ctx.measureText(s).width,ix=align==='right'?x-w-10:x+6;
 iconFit('i_coin',ix-1,y,size*1.35);
 text(s,align==='right'?x:x+14,y+1,size,'#ffdb85',null,align==='right'?'right':'left');
}
function wrapText(t,x,y,maxW,size,color,lh=size*1.3){
 ctx.font='bold '+size+'px "Trebuchet MS", Verdana, sans-serif';
 const words=String(t).split(' '),lines=[''];
 for(const w of words){const tryL=lines[lines.length-1]?lines[lines.length-1]+' '+w:w;if(ctx.measureText(tryL).width>maxW&&lines[lines.length-1])lines.push(w);else lines[lines.length-1]=tryL;}
 const y0=y-(lines.length-1)*lh/2;
 lines.forEach((l,i)=>text(l,x,y0+i*lh,size,color,null,'left'));
}
// dica de controles no rodapé
function hint(t,x=W/2,y=347){text(kn(t),x,y,9,'#a9a2c4',null);}
// Fundo dos menus: desenhado uma vez cobrindo o canvas inteiro (sem faixas laterais nem emendas).
let MENUBG=false;
function veil(c){if(!MENUBG){ctx.fillStyle=c;ctx.fillRect(0,0,W,H);}}
function coverBackdrop(args,dark='rgba(7,6,20,.74)'){
 const cs=Math.max(CW/W,CH/H);
 ctx.save();ctx.translate((CW-W*cs)/2,(CH-H*cs)/2);ctx.scale(cs,cs);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
 drawBackdrop(...args);ctx.restore();
 const g=ctx.createLinearGradient(0,0,0,CH);g.addColorStop(0,dark);g.addColorStop(1,'rgba(5,4,15,.9)');
 ctx.fillStyle=g;ctx.fillRect(0,0,CW,CH);
}
// Celular em pé: cada menu recorta blocos (sx,sy,sw,sh[,escala máx.]) da tela 640×360 e empilha em linhas ampliadas.
let portMap=null;
function portLayout(rows){
 const gap=12,pad=14,avail=CW-2*pad;
 const R=rows.filter(r=>r&&r.length).map(row=>{
   const sum=row.reduce((a,r)=>a+r[2],0),s=Math.min(avail/(sum+gap*(row.length-1)/2),...row.map(r=>r[4]||2.2));
   return {row,s,h:Math.max(...row.map(r=>r[3]))*s};
 });
 const total=R.reduce((a,r)=>a+r.h,0),f=Math.min(1,(CH-2*pad-gap*(R.length-1))/total);
 let y=Math.max(pad,(CH-total*f-gap*(R.length-1))/2);
 const out=[];
 for(const r of R){
   const s=r.s*f,w=r.row.reduce((a,q)=>a+q[2]*s,0)+gap*(r.row.length-1);
   let x=(CW-w)/2;
   for(const [sx,sy,sw,sh] of r.row){out.push({sx,sy,sw,sh,s,dx:x,dy:y+(r.h*f-sh*s)/2});x+=sw*s+gap;}
   y+=r.h*f+gap;
 }
 return out;
}
function portTap(x,y){
 for(const m of portMap||[])
   if(x>=m.dx&&x<m.dx+m.sw*m.s&&y>=m.dy&&y<m.dy+m.sh*m.s)return [m.sx+(x-m.dx)/m.s,m.sy+(y-m.dy)/m.s];
 return null;
}
function drawPort(s,rows){
 portMap=portLayout(rows);
 for(const m of portMap){
   ctx.save();ctx.translate(m.dx,m.dy);ctx.scale(m.s,m.s);
   rr(0,0,m.sw,m.sh,10/m.s);ctx.fillStyle='#0b0a1dd0';ctx.fill();ctx.strokeStyle='#bfb0c62e';ctx.lineWidth=1/m.s;ctx.stroke();
   ctx.clip();ctx.translate(-m.sx,-m.sy);s.reg=m;s.draw();s.reg=null;ctx.restore();
 }
}
const HEAD=[[0,3,92,40],[190,3,260,40]];
const panels=['Talentos','Equipamento','Missões','Conquistas'];
const lodge={
 open(tab){this.origin=scene===titleScene?titleScene:village;this.tab=tab;this.i=0;this.d=teamDefs()[0];this.t=0;this.msg='';setScene(this);},
 select(tab){this.tab=(tab+4)%4;this.i=0;this.msg='';},
 update(){
   this.t++;
   const [x,y]=KP.tap||[-1,-1],a=this.tab;
   if(KP.pause||(x>=0&&x<90&&y>=0&&y<43))return setScene(this.origin);
   if(y>=5&&y<41&&x>=91&&x<627)return this.select(Math.floor((x-91)/134));
   if(KP.sp||KP.ult)return this.select(a+(KP.sp?-1:1));
   if(a<2&&(KP.tag||(y>=64&&y<217&&x>=0&&x<185))){
     const list=HEROES.filter(d=>heroOpen(d.key));
     this.d=list[(list.indexOf(this.d)+(x>=0&&x<90?-1:1)+list.length)%list.length];this.msg='';return;
   }
   const cols=a===0?3:a===1?4:1,n=a===0?9:a===1?12:tasks(a===3).length;
   const delta=KP.left?-1:KP.right?1:KP.up?-cols:KP.down?cols:0;
   if(delta){this.i=(this.i+delta+n)%n;this.msg='';}
   if(a<2&&x>=190&&x<622&&y>=79&&y<244){
     this.i=Math.floor((x-190)/(432/cols))+cols*Math.floor((y-79)/55);this.msg='';
   }
   if(a>=2&&PORT&&x>20&&x<404&&y>=76&&y<76+50*n){
     this.i=Math.floor((y-76)/50);this.msg='';if(x>290)KP.ok=true;
   }else if(a>=2&&!PORT&&x>25&&x<615&&y>=80&&y<80+36*n){
     this.i=Math.floor((y-80)/36);this.msg='';if(x>496)KP.ok=true;
   }
   if(KP.ok||KP.atk||(a<2&&x>=462&&y>=286&&y<328)){
     this.msg=a===0?learn(this.d,this.i):a===1?buyWear(this.d,this.i):claim(a===3,this.i);
   }
 },
 menu:true,
 bg(){return [this.t*.2,null,'pano_lake'];},
 port(){
   const tabs=[[[0,3,356,40,1.7]],[[356,3,274,40,1.7]]];
   if(this.tab>=2)return [...tabs,[[0,44,420,50*tasks(this.tab===3).length+60]]];
   return [...tabs,[[0,44,186,200,1.9]],[[186,44,446,206]],[[0,250,450,48]],[[0,298,460,26]],[[456,284,168,42,2]]];
 },
 draw(){
   const a=this.tab,i=this.i,d=this.d;
   drawBackdrop(this.t*.2,null,'pano_lake');veil('#09091beb');
   shade(0,0,W,50,'#06071acc','#06071a00',true);
   card(8,8,76,29,{r:14});text(this.origin===titleScene?'‹ Menu':'‹ Vila',46,23,11,'#fff1da',null);
   panels.forEach((l,j)=>chip(91+134*j,8,129,29,l,j===a));
   coins(PORT&&a>=2?400:612,57,save.gold);
   if(a<2){
     card(6,48,176,194,{dim:true,border:ELEM[d.elem]+'66'});
     halo(95,150,62,ELEM[d.elem],.3);
     text(d.nome+' · Nv. '+progress(d).lv,94,64,13,'#ffdb8e',null);
     paintHero(d,'idle',Math.floor(this.t/8)%8,95,198,1.52);
     for(const [ax,l] of [[20,'‹'],[170,'›']]){ctx.fillStyle='#0c0a1fcc';ctx.beginPath();ctx.arc(ax,138,11,0,7);ctx.fill();ctx.strokeStyle='#bfb0c666';ctx.stroke();text(l,ax,137,16,'#fff1da',null);}
     const b=build(d);
     text('Vida '+maxLife(d,progress(d).lv)+'  ·  Dano +'+(bonus(d,0)+(has(d,0)?5:0))+'%',94,218,10,'#eee',null);
     text('Bônus de talento e traje',94,232,9,'#b7a9ce',null);
     if(a===0){
       text(points(d)+' ponto(s) livre(s)  ·  Níveis 1, 3, 6, 10 e 15',190,57,11,'#d3caef',null,'left');
       tree.forEach(([name],j)=>{
         const x=190+j%3*144,y=80+Math.floor(j/3)*55;
         if(j>2){ctx.fillStyle=has(d,j-3)?'#eec072':'#514164';ctx.fillRect(x+69,y-12,2,12);}
         chip(x,y,138,43,name,j===i,12);
         ctx.fillStyle=has(d,j)?'#78e6bd':j>=3&&!has(d,j-3)?'#50485d':'#ffcd72';ctx.fillRect(x+8,y+7,6,6);
       });
       wrapText(tree[i][1],22,266,PORT?420:600,12,'#fff0c4');
       chip(463,289,154,33,has(d,i)?'Retirar talento':'Aprender',true);
     }else{
       text('Uma peça por tipo  ·  Coleção compartilhada',190,57,11,'#d3caef',null,'left');
       gear.forEach((g,j)=>{
         const x=190+j%4*108,y=80+g.s*55;
         chip(x,y,103,47,'',i===j);
         text(g.name,x+52,y+15,10,jewels[g.r],null);
         text(b.wear[g.s]===j?'Equipado':journey.bag.includes(j)?'Na bolsa':j===11?'Secreto':g.price+' ouro',x+52,y+33,9,'#ebdeed',null);
       });
       const g=gear[i];
       wrapText(slots[g.s]+' · '+rarity[g.r]+' · '+gearDesc(g),22,266,PORT?420:600,12,jewels[g.r]);
       chip(463,289,154,33,b.wear[g.s]===i?'Remover':journey.bag.includes(i)?'Equipar':i===11?'Ver pista':'Comprar e equipar',true);
     }
   }else{
     const perm=a===3,paid=perm?journey.badges:today().paid;
     text(perm?'Marcos permanentes':PORT?'Missões diárias · renovam à meia-noite':'Missões diárias  ·  Renovação à meia-noite local',25,58,12,'#ffe5ae',null,'left');
     tasks(perm).forEach(([name,v,n,g],j)=>{
       const got=paid.includes(j),ready=v>=n&&!got,sel=j===i;
       const status=got?'Recebido':ready?'RESGATAR':'Em curso';
       if(PORT){ // duas linhas por missão: nome em cima, barra e recompensa embaixo
         const y=76+j*50;
         card(20,y,384,44,{sel,done:got,accent:ready?'#7dffc4':got?'#4f8d78':null});
         text(name,32,y+14,11,got?'#a9d8c6':'#f3eefc',null,'left');
         bar(32,y+30,150,5,Math.min(v,n)/n,ready||got?'#6fe3b0':'#f6bf62');
         text(Math.min(v,n)+' / '+n,190,y+31,10,'#cbc3ed',null,'left');
         coins(296,y+31,'+'+g,'right',10);
         if(ready)card(304,y+9,92,26,{gold:true,r:13});
         text(status,350,y+22,10,ready?'#3b1420':got?'#7fd4b0':'#b9afcf',null);
         return;
       }
       const y=80+j*36;
       card(24,y,590,32,{sel,done:got,accent:ready?'#7dffc4':got?'#4f8d78':null});
       text(name,36,y+16,11,got?'#a9d8c6':'#eee',null,'left');
       bar(300,y+14,70,5,Math.min(v,n)/n,ready||got?'#6fe3b0':'#f6bf62');
       text(Math.min(v,n)+' / '+n,400,y+16,10,'#cbc3ed',null);
       coins(478,y+16,'+'+g,'right',10);
       if(ready)card(503,y+5,104,22,{gold:true,r:11});
       text(status,555,y+16,10,ready?'#3b1420':got?'#7fd4b0':'#b9afcf',null);
     });
   }
   const note=this.msg||(['Verde indica talento ativo. Retirar devolve o ponto.','A braçadeira Brasa já está na bolsa.','Toque em RESGATAR para receber o ouro.','Cada recompensa pode ser coletada uma vez.'][a]);
   if(PORT&&a>=2)text(note,24,76+50*tasks(a===3).length+14,10,'#fae0a5',null,'left');
   else text(note,20,310,10,'#fae0a5',null,'left');
   if(!PORT)hint(touchMode?'Toque nas abas e escolha uma opção':'Setas  Selecionar     Enter  Confirmar     Q  Herói     X / C  Abas     Esc  Voltar',320,345);
 }
};
// Posições das estações ao longo das margens do vale.
const regions=[
 ['Vila da Seda',1450,1,[[100,'Campanha','map'],[300,'Mestre Itsu','talent'],[530,'Mercado de Mei','store'],[755,'Mural de missões','quest'],[973,'Sino de jade','seal0'],[1188,'Dojo','dojo'],[1370,'Trilha →','east']]],
 ['Trilha da Névoa',1220,3,[[85,'← Seda','west'],[325,'Marco da serra','hint'],[620,'','secret0'],[885,'Sino de âmbar','seal1'],[1145,'Porto →','east']]],
 ['Porto da Lua',1200,7,[[85,'← Trilha','west'],[310,'Mercado de Kai','store'],[543,'Cronista','badge'],[752,'','secret1'],[960,'Arena','arena'],[1120,'Campanha','map']]],
 ['Jardim escondido',730,4,[[90,'← Trilha','return0'],[552,'Baú solar','treasure0']]],
 ['Gruta das marés',840,6,[[95,'← Porto','return1'],[668,'Baú lunar','treasure1']]]
];
const village={
 region:0,x:204,t:0,f:1,msg:'',life:0,target:null,
 enter(){this.target=null;this.walk=false;this.visit();},
 visit(){if([0,2].includes(this.region)&&!journey.visits.includes(this.region)){journey.visits.push(this.region);persist();}},
 travel(n,x){this.region=n;this.x=x;this.target=null;this.life=0;this.visit();sfx('ui');},
 say(m){this.msg=m;this.life=230;},
 interact(id){
   const r=this.region;
   if(id==='east')return this.travel(r+1,131);
   if(id==='west')return this.travel(r-1,regions[r-1][1]-138);
   if(id==='map')return setScene(mapScene);
   if(id==='dojo')return setScene(dojoScene);
   if(id==='arena'){mapScene.sel=STAGES.length;return setScene(mapScene);}
   if(id==='hint')return this.say('Toque os dois sinos. Procure o brilho junto à cerejeira e às lanternas do porto.');
   const page=['talent','store','quest','badge'].indexOf(id);
   if(page>=0)return lodge.open(page);
   const n=Number(id.slice(-1));
   if(id.startsWith('seal')){
     if(!journey.seals.includes(n)){journey.seals.push(n);persist();}
     sfx('coin');this.say(journey.seals.length===2?'Os dois sinos ressoam. O jardim e a gruta estão abertos.':'Um sino ressoou. Procure o outro na Vila da Seda ou na trilha.');return;
   }
   if(id.startsWith('secret')){
     if(journey.seals.length<2)return this.say('Passagem selada. Toque os sinos da Vila da Seda e da trilha.');
     return this.travel(3+n,158);
   }
   if(id.startsWith('return'))return this.travel(1+n,n?752:620);
   if(id.startsWith('treasure')){
     if(journey.secrets.includes(n))return this.say('Você já recebeu este tesouro.');
     journey.secrets.push(n);save.gold+=125;giveItem(n?11:7);persist();sfx('coin');
     this.say('+125 ouro · '+(n?'Talismã Lua cheia':'Manto Imperador')+' disponível no mercado.');
   }
 },
 update(){
   this.t++;if(this.life)this.life--;
   const [,len,,list]=regions[this.region],cam=clamp(this.x-320,0,len-W);
   if(KP.pause)return setScene(titleScene);
   if(KP.tap){
     const [x,y]=KP.tap;
     if(y<46&&x>=0&&x<86)return setScene(titleScene);
     if(y<46&&x>=340&&x<628)return lodge.open(Math.floor((x-340)/72));
     if(y>=306&&x>220&&x<420)KP.ok=true;
     else if(y>45&&x>=0&&x<W){
       const side=PORT&&y>268&&y<303&&this.edges().find(q=>x>=q[1]-4&&x<=q[1]+q[2]+4);
       const stop=side?side[3]:list.find(s=>Math.abs(s[0]-x-cam)<55);
       this.target=stop?stop[0]:clamp(x+cam,38,len-38);this.action=stop?.[2];
     }
   }
   const key=Number(!!K.right)-Number(!!K.left);
   if(key)this.target=null;
   const diff=this.target==null?0:this.target-this.x,dx=key*3.6||clamp(diff,-4,4);
   this.walk=!!dx;if(dx)this.f=Math.sign(dx);
   this.x=clamp(this.x+dx,36,len-36);
   if(this.target!==null&&Math.abs(this.target-this.x)<1){
     this.target=null;if(this.action)return this.interact(this.action);
   }
   if(KP.ok||KP.atk||KP.jump){
     this.target=null;const near=list.find(s=>Math.abs(s[0]-this.x)<=68);
     if(near)return this.interact(near[2]);this.say('Aproxime-se de uma placa ou toque no destino.');
   }
 },
 // em pé, a câmera chega perto de quem anda e as barras viram botões grandes
 port(){const len=regions[this.region][1],cam=clamp(this.x-320,0,len-W),x=clamp(this.x-cam-150,0,W-300);return [[[0,2,86,44,2.2],[92,2,216,44,2]],[[336,2,296,44,2.2]],[[x,49,300,254]],[[222,306,196,36,2.2]],[[0,310,200,28,1.5],[470,310,166,28,1.5]]];},
 // destinos logo depois das bordas da vista ampliada: [placa, x, largura, destino]
 edges(){
   const [,len,,list]=regions[this.region],cam=clamp(this.x-320,0,len-W),sx=clamp(this.x-cam-150,0,W-300),out=[],named=list.filter(s=>s[1]);
   const r=named.find(s=>s[0]-cam>sx+286),l=named.filter(s=>s[0]-cam<sx+14).pop(),w=s=>s[1].replace(' →','').length*5.9+30;
   if(l)out.push(['‹  '+l[1],sx+6,w(l),l]);if(r)out.push([r[1].replace(' →','')+'  ›',sx+294-w(r),w(r),r]);return out;
 },
 draw(){
   const [name,len,id,list]=regions[this.region],cam=clamp(this.x-320,0,len-W),t=this.t,big=!this.reg||this.reg.sh>100;
   if(big){
   drawBackdrop(cam,null,STAGES[id-1].bg);
   scenery(id,t,cam);
   ctx.save();ctx.translate(0,-22);
   for(let x=0;x<len+90;x+=80)spr('fence',x-cam,GROUND,{screen:1,sc:1,alpha:.62});
   for(let x=0;x<len+90;x+=META.t_wall[2])spr('t_wall',x-cam,GROUND+META.t_wall[3]-6,{screen:1});
   for(const [wx,label,type] of list){
     const x=wx-cam,near=Math.abs(this.x-wx)<=68;
     if(x< -130||x>770)continue;
     const hidden=type.startsWith('secret'),chest=type.startsWith('treasure'),seal=type.startsWith('seal');
     const art=hidden?(this.region===1?'sakura':'lantern'):chest?'i_chest':seal?'banner':type==='store'?'house1':type==='talent'||type==='dojo'?'house2':type==='badge'||type==='quest'||type==='hint'?'t_sign':'torii';
     spr(art,x,GROUND-(chest?22:5),{screen:1,sc:chest?1.3:hidden||seal?1.4:1.05});
     if(seal||hidden||chest){
       const y=GROUND-83+4*Math.sin(t*.06);
       halo(x,y,36,'#efb66d',.56);
       spr(seal?'i_gem_b':'i_sparkle',x,y,{screen:1,sc:.48});
     }
     const npc={store:this.region===2?7:11,talent:14,badge:10,quest:8}[type];
     if(npc!=null)paintHero(HEROES[npc],'idle',Math.floor(t/9)%8,x+31,GROUND-3,.92,-1);
     if(!hidden||near){
       const textLabel=label||'Passagem secreta',w=Math.max(72,textLabel.length*6.5+16),y=near?131:136;
       ctx.fillStyle=near?'#a12948':'#100e21e8';ctx.fillRect(x-w/2,y,w,22);
       text(textLabel,x,y+12,11,near?'#ffe098':'#eee',null);
     }
   }
   paintHero(teamDefs()[0],this.walk?'run':'idle',Math.floor(t/(this.walk?3:9))%8,this.x-cam,GROUND,1,this.f);
   ctx.restore();
   drift(t,cam,id);
   if(this.reg){if(this.life){const cx=this.reg.sx+150;card(cx-142,56,284,46,{dim:true,border:'#ffdb9066',r:8});wrapText(this.msg,cx-132,74,264,11,'#ffdf9e',14);}
     for(const [n,x,w] of this.edges()){card(x,274,w,24,{r:12,border:'#ffdb9088'});text(n,x+w/2,287,10,'#ffe3a6',null);}return;}
   }
   ctx.fillStyle='#0b0919ee';ctx.fillRect(0,0,640,48);ctx.fillRect(0,305,640,55);
   chip(8,8,72,30,'‹ Menu');text(name,93,23,14,'#ffdb90',null,'left');
   ['Talentos','Itens','Missões','Feitos'].forEach((s,i)=>chip(340+72*i,8,69,30,s,false,10));
   const near=list.find(s=>Math.abs(this.x-s[0])<=68);
   if(near)chip(228,311,184,27,(touchMode?'':kn('Enter · '))+(near[1]||'Investigar'),true);
   else text(touchMode?'Toque no chão ou em um destino':kn('← →  Caminhar     Enter  Interagir'),320,325,11,'#eee',null);
   text(save.gold+' ouro',20,324,11,'#ffcf79',null,'left');
   text(journey.seals.length+'/2 sinos',620,324,11,'#92e9e0',null,'right');
   bar(20,345,600,2,this.x/len,'#e6a350');
   list.filter(s=>s[1]).forEach(([wx])=>{ctx.fillStyle='#ffe6ac';ctx.fillRect(20+600*wx/len-1,343,3,6);});
   if(this.life&&!this.reg){ctx.fillStyle='#110d24ed';ctx.fillRect(39,62,562,34);text(this.msg,320,80,12,'#ffdf9e',null);}
 }
};

function halo(x,y,r,c,alpha){
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
 const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c);grad.addColorStop(1,c+'00');
 ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
function paperLamp(x,y,t,s=1){
 x=Math.round(x);y=Math.round(y);
 halo(x,y,41*s,'#ff6232',.28+.04*Math.sin(t/11+x));
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);
 for(const [c,a,b,w,h] of [['#2f1528',-6,-12,12,24],['#991831',-8,-8,16,17],['#ff6338',-6,-8,12,16],['#ffd476',-4,-8,8,16],['#fff2ab',-2,-7,4,14],['#e79951',-5,9,10,1],['#be2941',-1,12,2,7]]){
   ctx.fillStyle=c;ctx.fillRect(a,b,w,h);
 }
 ctx.fillStyle='#9e2e354d';for(let j=-6;j<8;j+=4)ctx.fillRect(-7,j,14,1);
 ctx.restore();
}
const lake=document.createElement('canvas');lake.width=640;lake.height=90;
const water=lake.getContext('2d');
// Silhueta do templo em pixel art, desenhada uma única vez.
const temple=document.createElement('canvas');temple.width=240;temple.height=262;
{
 const g=temple.getContext('2d');
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.floor(120+x),y,w,h)};
 const ink='#170f24',wood='#541b2d',brass='#dc8043',sun='#ffd684';
 rect(-2,1,4,48,brass);
 for(let i=0;i<5;i++)rect(-i-2,9+i*5,4+i*2,2,sun);
 for(let i=4;i>=0;i--){
   const w=39+i*13,y=43+i*42;
   rect(-w,y+10,2*w,45,ink);rect(-w+4,y+17,2*w-8,24,wood);
   for(let j=-w+7;j<w-10;j+=12){
     rect(j,y+20,7,16,brass);rect(j+1,y+20,5,11,sun);
     rect(j+3,y+20,1,16,wood);rect(j,y+26,7,1,wood);rect(j-4,y+12,2,27,brass);
   }
   rect(-w-6,y+37,2*w+12,3,brass);rect(-w-5,y+39,2*w+10,3,ink);
   for(let x=-w-20;x<=w+20;x++){
     const u=Math.abs(x)/(w+20),h=Math.floor(22*Math.sqrt(u)-17*Math.pow(u,8));
     rect(x,y+h-13,1,16,ink);rect(x,y+h-12,1,2,brass);
     rect(x,y+h-9,1,8,x%4===0?'#703039':'#371831');
     rect(x,y+h-1,1,2,brass);rect(x,y+h,1,1,sun);
   }
   for(const s of [-1,1]){
     rect(s*(w+16)-1,y+9,2,14,brass);rect(s*(w+16)-3,y+19,6,8,'#fa6532');rect(s*(w+16)-1,y+20,2,5,sun);
   }
 }
 rect(-98,250,196,12,ink);rect(-105,252,210,3,brass);
}
function dusk(cam){
 const x=435-((cam*.088)%435);
 shade(0,0,640,255,'#2a15425c','#ff794459',true);
 halo(x,127,138,'#ff9938',.75);
 ctx.fillStyle='#ffe096';ctx.beginPath();ctx.arc(x,127,49,0,Math.PI*2);ctx.fill();
 for(let j=0;j<3;j++){
   ctx.fillStyle=['#6f354e','#49203c','#24172f'][j];ctx.beginPath();ctx.moveTo(0,323);
   for(let i=0;i<=640;i+=4){
     const u=i+cam*(.11+j*.045);
     ctx.lineTo(i,Math.floor(155+j*39+Math.sin(u*.025+j)*23+Math.sin(u*.07)*7+Math.sin(u*.203)*2));
   }
   ctx.lineTo(640,323);ctx.fill();
 }
 for(let i=0;i<4;i++){
   const x=(i*438+183-cam*.39+1752)%1752-220,scale=i%2?.65:.91;
   ctx.drawImage(temple,Math.floor(x),Math.floor(315-262*scale),240*scale,262*scale);
 }
}

function scenery(id,t,cam){
 if(save.calm)t=0;
 const wave=Math.sin,wrap=(x,w)=>((x%w)+w)%w;
 ctx.save();
 if(id===4)dusk(cam);
 if(id===1||id===4||id===99){
   for(let i=-1;i<4;i++){
     const x=i*297-(cam*.72)%297,base=id===4?4:19;
     ctx.strokeStyle='#1b1329';ctx.lineWidth=2;
     ctx.beginPath();ctx.moveTo(x,base);ctx.quadraticCurveTo(x+149,base+132,x+297,base);ctx.stroke();
     for(let j=1;j<=4;j++){
       const u=j/5,xx=x+297*u,yy=base+264*u*(1-u);
       ctx.fillStyle='#211321';ctx.fillRect(xx,yy,1,16);
       paperLamp(xx,yy+20+2*wave(t*.03+i+j),t,.8);
     }
   }
 }
 if(id===4){
   halo(430,110,193,'#ffae44',.42);
   for(let i=0;i<9;i++){
     const x=i*110-70+22*wave(t/180+i);
     ctx.fillStyle='#fff2a20a';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+32,0);ctx.lineTo(x-110,285);ctx.lineTo(x-180,285);ctx.fill();
   }
 }
 if(id===2){
   for(let j=0;j<3;j++){
     const x=wrap(370*j-cam*.56+80,1110)-130;
     spr('torii',x,307,{screen:1,sc:1.82,alpha:.86});
     halo(x,205,110,'#be53ff',.42);
     for(let i=0;i<6;i++)spr('f_wisp_b',x+50*wave(t/60+i*3),200+42*wave(t/44+i*2),{screen:1,sc:.45,add:true,alpha:.76});
   }
 }
 if(id===3){
   for(let i=0;i<5;i++){
     const x=wrap(i*226-cam*.6,1130)-156;
     spr('sakura',x,312,{screen:1,sc:[2.45,1.66,2.12,1.55,2.32][i],alpha:i%2?.58:.9,flip:i%2});
     halo(x,113,92,'#ed4a95',.19);
   }
   for(let i=0;i<52;i++){
     const x=wrap(i*79+t*.39-cam*.86+Math.sin(t*.04+i)*18,654);
     const y=wrap(i*137+t*(.22+i%4*.09),298);
     ctx.fillStyle=i%2?'#ffbada':'#f06fba';ctx.fillRect(x,y,3,1);ctx.fillRect(x+2,y-1,2,2);
   }
 }
 if(id===5){
   for(let j=0;j<18;j++){
     const x=wrap(j*59-cam*.64,1062)-52,h=32+(j*17)%50;
     ctx.fillStyle='#16162d';ctx.fillRect(x-13,291-h,26,h);ctx.fillRect(x-21,285,42,8);
     ctx.fillStyle='#43416a';ctx.fillRect(x-10,291-h,17,h-8);ctx.fillRect(x-15,291-h,29,3);
     ctx.fillStyle='#232244';for(let n=0;n<3;n++)ctx.fillRect(x-4,297-h+n*6,6,3);
     if(j%2===0){const y=263-h+9*wave(t*.04+j);halo(x,y,31,'#51eddd',.47);spr('f_wisp_b',x,y,{screen:1,add:true,sc:.46});}
   }
   for(let i=0;i<8;i++){
     ctx.save();ctx.translate(wrap(185*i+t*.32-cam*.42,1080)-204,240+22*wave(i+t*.012));ctx.scale(1,.21);
     halo(0,0,212,'#a1d6f5',.27);ctx.restore();
   }
 }
 if(id===6||id===99){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let j=0;j<2;j++)for(let x=0;x<640;x+=4){
     const y=80+j*45+35*wave((x+cam*.13)*.014+t*.012+j*2)+16*wave(x*.023+t*.02);
     const g=ctx.createLinearGradient(x,y-104,x,y+4);g.addColorStop(0,'#34699800');g.addColorStop(.92,j?'#d251b934':'#42eccb50');g.addColorStop(1,'#37729900');
     ctx.fillStyle=g;ctx.fillRect(x,y-104,4,108);
   }
   for(let i=0;i<4;i++){
     const a=wrap(t*2.6+224*i,920),x=740-a,y=22+i*21+a*.24;
     ctx.fillStyle='#ccffff';ctx.fillRect(x,y,3,2);
     for(let j=0;j<18;j++){ctx.globalAlpha=(18-j)/24;ctx.fillRect(x+j*3,y-j*.72,3,1);}
   }
   ctx.restore();
 }
 if(id===7){
   const tr=ctx.getTransform();
   water.drawImage(cv,tr.e,tr.f+tr.d*128,W*tr.a,90*tr.d,0,0,640,90);
   ctx.fillStyle='#15234b';ctx.fillRect(0,218,W,106);
   ctx.globalAlpha=.53;
   for(let j=0;j<90;j+=2){
     const dx=Math.round((1+j*.085)*wave(t*.044+j*.43));
     ctx.drawImage(lake,0,88-j,W,2,dx,219+j,W,2);
   }
   ctx.globalAlpha=1;shade(0,218,640,94,'#645cc42a','#14284bce',true);
   for(let i=0;i<10;i++){
     const x=wrap(i*95-cam*.51+t*.11,950)-55,y=225+i%3*15+wave(t*.04+i)*2;
     paperLamp(x,y,t,.52);
     for(let j=0;j<11;j++){ctx.fillStyle=j%3?'#ffbb654f':'#fff6b072';ctx.fillRect(x+wave(j*8+t*.07)*4-5,y+10+j*3,12-j,1);}
   }
   for(let i=0;i<70;i++){ctx.fillStyle='#97d2fe6b';ctx.fillRect(wrap(123*i-t*.19,640),220+i*23%87,5+i%14,1);}
 }
 ctx.restore();
}
// Novos estágios dos chefes, com preparação visível antes dos impactos.
const forms={
 ronin_boss:['Ronin solar','#ff6636',3],shadow:['Umbra astral','#c478ff',5],ogre:['Corpo de lava','#ffa336',4],
 golem_boss:['Núcleo aberto','#ffcb59',6],lich:['Coroa espectral','#64ffbf',7],shogun:['Estandarte rubro','#ff4559',8],
 demon_boss:['Asas do abismo','#ff783e',5],dragon_boss:['Eclipse lunar','#7cdaff',9],wyvern_boss:['Voo escarlate','#ff648e',6],serpent:['Maré eterna','#4fffdc',8]
};
function transformBoss(e,phase){
 const [name,c,n]=forms[e.type];e.form=phase;e.change=44;e.phase2=true;
 if(e.move==='sig')endSig(e);e.state='walk';e.atkUpdate=null;e.vx=0;e.cd=40;e.sigN=99;
 showBanner(phase===2?name:'RUPTURA',phase===2?'Forma II · '+e.T.boss:'Forma III · Saia das marcas no chão',c,70);
 burst(e.x,e.y-54,c,24,5);play('charge');shake(4,12);
 if(phase===3)e.pulse=1;
}
function bossTurn(e){
 if(!forms[e.type])return false;
 if(!e.form&&e.hp<=e.maxHp*.58)transformBoss(e,2);
 else if(e.form===2&&!e.change&&e.hp<=e.maxHp*.24)transformBoss(e,3);
 if(e.change>0){e.change--;return true}
 if(e.form===3&&--e.pulse<=0){
   e.pulse=290;
   const [,color,n]=forms[e.type],x=game.hero.x,count=2+n%3;
   for(let j=0;j<count;j++){
     const p=clamp(x+(j%2?1:-1)*Math.ceil(j/2)*100,game.minX+20,game.maxX-20);
     hazard(p,46,58+j*13,()=>{
       if(e.dead)return;
       addFx('v_pillar_b',p,GROUND,{life:22,sc:.76,anchorBottom:1});burst(p,GROUND-32,color,12,4);
       if(Math.abs(game.hero.x-p)<24&&game.hero.y>GROUND-86)game.hero.hurt(e.T.dmg*.7*DIFF().dmg,e.face,3,-4);
     },color);
   }
 }
 return false;
}
function bossArt(e){
 if(!e.form||e.dead)return;
 const [,color,n]=forms[e.type],r=clamp(META[e.T.s][3]*e.sc*.45,26,68),t=e.anim*.045;
 const u=e.change>0?(44-e.change)/44:1;
 ctx.save();ctx.translate(e.x-camX,e.y-r);ctx.scale(.2+.8*u,.2+.8*u);ctx.globalCompositeOperation='lighter';
 halo(0,0,r*1.7,color,.25);
 for(const f of [-1,1]){
   ctx.save();ctx.scale(f,1);
   for(let i=0;i<Math.ceil(n/2);i++){
     const l=r*(1.7-i*.22),a=-1+i*.39+.13*Math.sin(t+i);
     ctx.save();ctx.rotate(a);
     ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(l*.69,-9);ctx.lineTo(l,0);ctx.lineTo(l*.66,6);ctx.closePath();
     ctx.fillStyle=color+'52';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=color;ctx.stroke();ctx.restore();
   }
   ctx.restore();
 }
 if(e.form===3)for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n+t;ctx.save();ctx.translate(Math.cos(a)*r*1.38,Math.sin(a)*r*1.28);ctx.rotate(a+.8);
   ctx.fillStyle=color;ctx.fillRect(-3,-3,7,7);ctx.fillStyle='#fff';ctx.fillRect(-1,-1,3,3);ctx.restore();
 }
 ctx.restore();
}

const evolutionScene={
  menu:true,
  bg(){return [this.t*.24,null,'pano_moon'];},
  port(){return [HEAD,[[0,44,258,288,1.7]],[[258,44,382,284]],[[244,332,396,22]]];},
  enter(){this.i=HEROES.indexOf(teamDefs()[0]);this.t=0;this.preview=false;},
  update(){
    this.t++;
    let delta=KP.right?1:KP.left?-1:0;
    if(KP.pause)return setScene(titleScene);
    if(KP.ok||KP.atk||KP.sp)this.preview=!this.preview;
    if(KP.tap){
      const [x,y]=KP.tap;
      if(y<47&&x<100)return setScene(titleScene);
      if(y>=280&&x<=258)this.preview=!this.preview;
      else if(x<256&&y>44)delta=x<128?-1:1;
    }
    if(delta){this.i=(this.i+delta+HEROES.length)%HEROES.length;this.preview=false;sfx('ui');}
  },
  draw(){
    const d=HEROES[this.i],p=progress(d),color=ELEM[d.elem],open=heroOpen(d.key);
    const lv=this.preview?20:p.lv;
    drawBackdrop(this.t*.24,null,'pano_moon');
    veil('#09091bbd');
    menuHead('EVOLUÇÃO');
    pill(604,23,(this.i+1)+' / '+HEROES.length,'#dad3ee');
    card(8,46,240,282,{dim:true,border:color+'55'});
    title(d.nome,127,68,24,'#fff4db');
    text(d.titulo,127,90,11,color);
    halo(128,190,92,color,.34);
    ctx.fillStyle='#060718b3';ctx.beginPath();ctx.ellipse(126,257,78,9,0,0,7);ctx.fill();
    paintHero(d,'idle',Math.floor(this.t/8)%8,129,257,1.94,1,1,0,lv);
    for(const [ax,l] of [[24,'‹'],[230,'›']]){ctx.fillStyle='#0c0a1fcc';ctx.beginPath();ctx.arc(ax,177,14,0,7);ctx.fill();ctx.strokeStyle='#bfb0c666';ctx.stroke();text(l,ax,176,20,'#fff1da',null);}
    pill(127,274,this.preview?'PRÉVIA  ·  NV. 20':open?'NV. '+p.lv+'  ·  '+ELEM_NOME[d.elem]:'BLOQUEADO',color,10);
    card(32,290,190,31,{primary:true});
    text(this.preview?'Voltar à forma atual':'Ver forma final',127,306,12,'#fff',null);
    hint(touchMode?'Toque nas setas para trocar':'← →  Herói     Enter  Prévia     Esc  Voltar',128,345);
    text(open?'Nível '+p.lv+' de 20':'Herói bloqueado',265,57,14,'#fff',null,'left');
    text(p.need?p.now+' / '+p.need+' XP':'NÍVEL MÁXIMO',616,57,11,'#ffcf76',null,'right');
    bar(265,71,350,6,p.frac,'#f6bf62');
    const next=milestones(d).find(([n])=>n>p.lv);
    text('Vida '+maxLife(d,p.lv)+'   ·   Dano +'+((p.lv-1)*2+bonus(d,0)+(has(d,0)?5:0))+'%   ·   '+(next?'Faltam '+(XP[next[0]]-p.total)+' XP para o bônus do Nv. '+next[0]:'Todos os bônus ativos'),265,92,10,'#d3cde8',null,'left');
    milestones(d).forEach(([n,title,desc],j)=>{
      const y=110+36*j,ok=open&&n<=p.lv;
      card(264,y,352,33,{done:ok,accent:ok?'#6ee1ac':'#605171',r:6});
      text('Nv. '+n,292,y+17,10,ok?'#81eab5':'#c5badb',null);
      text(title+(n===3?'  ·  E':' '),321,y+10,11,ok?'#fff0be':'#e2dbea',null,'left');
      text(desc,321,y+24,9.2,'#c6c1da',null,'left');
    });
    text('Inimigo +20 XP   ·   Elite +50   ·   Chefe +100   ·   Aliados vivos ganham 50%',440,342,9,'#e4d3b9',null);
  }
};

const home=document.getElementById('home'),sheet=home.querySelector('.sheet');
const shortcuts=[
 ['team','Equipe','h1_idle0',()=>setScene(teamScene)],
 ['evolve','Evolução','i_gem_b',()=>setScene(evolutionScene)],
 ['talent','Talentos','i_star',()=>lodge.open(0)],
 ['gear','Equipamentos','i_chest',()=>lodge.open(1)],
 ['dojo','Dojo','torii',()=>setScene(dojoScene)],
 ['town','Vilas','house1',()=>setScene(village)],
 ['arena','Arena','e_oni_red',()=>{newGame(ENDLESS,mapScene.diff);setScene(stageScene)}],
 ['challenge','Desafios','i_shuriken',()=>setScene(chalScene)],
 ['medals','Conquistas','i_gem_p',()=>lodge.open(3)]
];
for(const [id,label,art] of shortcuts){
 const b=document.createElement('button');b.dataset.id=id;b.dataset.art=art;b.textContent=label;
 home.querySelector('.tiles').appendChild(b);
}
const navButton=id=>home.querySelector('[data-id="'+id+'"]');
function menuArt(){
 for(const el of home.querySelectorAll('[data-art]')){
   const [x,y,w,h]=META[el.dataset.art],c=document.createElement('canvas');
   c.className='art';c.width=w;c.height=h;c.setAttribute('aria-hidden','true');
   c.getContext('2d').drawImage(IMG.atlas,x,y,w,h,0,0,w,h);el.prepend(c);
 }
}
function homeSize(){
 home.style.width=cv.style.width;home.style.height=cv.style.height;
}
const titleScene={
 full:true,sel:'play',t:0,
 enter(){
   this.t=0;this.sel='play';sheet.hidden=true;if(this.code)this.codePage(false);
   if(!this.initialized&&Object.hasOwn(DIFFS,save.difficulty))mapScene.diff=save.difficulty;
   this.initialized=true;homeSize();this.refresh();this.highlight(false);
 },
 refresh(){
   const idx=clamp(save.unlocked-1,0,STAGES.length-1);
   home.querySelector('.play strong').textContent=save.best[7]?'REJOGAR':idx?'JOGAR FASE':'JOGAR';
   home.querySelector('.play small').textContent='Fase '+(idx+1)+' · '+STAGES[idx].nome;
   home.querySelector('.bank span').textContent=save.gold.toLocaleString('pt-BR',save.gold>=10000?{notation:'compact',maximumFractionDigits:0}:{});
   const goals=tasks(false),cnt=goals.filter(([,v,n])=>v>=n).length,ready=cnt-today().paid.length;
   home.querySelector('.quests span').textContent=ready>0?'Resgatar · '+ready:cnt+' / 3';
   home.querySelector('.quests b').style.width=(100*cnt/3)+'%';
   const indicators={talent:points(teamDefs()[0]),medals:tasks(true).filter(([,v,n],i)=>v>=n&&!journey.badges.includes(i)).length};
   for(const [id,n] of Object.entries(indicators)){
     const btn=navButton(id);btn.querySelector('.dotbadge')?.remove();
     if(n>0){const span=document.createElement('span');span.className='dotbadge';span.textContent=n;btn.appendChild(span)}
   }
   home.querySelector('#waves').setAttribute('d',save.mute?'M16 9l6 6m-6 0l6-6':'M16 8q4 4 0 8M19 5q7 7 0 14');
   navButton('mute').setAttribute('aria-label',save.mute?'Ativar som':'Desativar som');
   navButton('difficulty').querySelector('b').textContent=DIFFS[mapScene.diff].nome;
   navButton('sound').querySelector('b').textContent=save.mute?'Desligado':'Ligado';
   navButton('music').querySelector('b').textContent=save.music===false?'Desligada':'Ligada';
   navButton('fx').querySelector('b').textContent=save.calm?'Reduzidos':'Completos';
   navButton('vib').querySelector('b').textContent=save.vib===false?'Desligada':'Ligada';
   home.querySelector('.keyhint').textContent=touchMode?'Toque em Jogar para começar ou escolha um atalho':padMode?'Direcional  Navegar      •      A  Confirmar      •      B  Configurações':'Setas  Navegar      •      Enter  Confirmar      •      Esc  Voltar      •      M  Som';
 },
 highlight(on){
   home.querySelectorAll('.active').forEach(b=>b.classList.remove('active'));
   if(on)navButton(this.sel)?.classList.add('active');
 },
 modal(visible){
   sheet.hidden=!visible;if(this.code)this.codePage(false);this.sel=visible?'difficulty':'prefs';
   for(const el of home.querySelectorAll(':scope > :not(.sheet)'))el.inert=visible;
   this.highlight(false);navButton(this.sel).focus({preventScroll:true});
 },
 // troca entre as configurações e a tela do código
 codePage(on,msg=''){
   const [a,b]=sheet.querySelectorAll('section');a.hidden=on;b.hidden=!on;this.code=on;this.sure=null;
   if(on){const t=b.querySelector('textarea');t.value=saveCode();t.scrollTop=0;}
   b.querySelector('.msg').textContent=msg;this.sel=on?'codecopy':'code';if(!sheet.hidden)navButton(this.sel).focus({preventScroll:true});
 },
 codeAct(id){
   const box=sheet.querySelector('textarea'),msg=sheet.querySelector('.msg');
   if(id==='codeback'){this.codePage(false);return sfx('ui');}
   if(id==='codecopy'){
     box.value=saveCode();box.focus({preventScroll:true});box.select();sfx('ok');this.sure=null;
     const manual=()=>{let ok=false;try{ok=document.execCommand('copy');}catch(e){}msg.textContent=ok?'Código copiado.':'Código selecionado. Use Copiar no seu aparelho.';};
     try{navigator.clipboard.writeText(box.value).then(()=>{msg.textContent='Código copiado.';},manual);}catch(e){manual();}
     return;
   }
   const o=readCode(box.value);
   if(!o){this.sure=null;msg.textContent='Este código não é válido. Copie de novo, inteiro.';return sfx('deny');}
   if(this.sure!==box.value){this.sure=box.value;msg.textContent='Fase '+o.unlocked+', '+o.heroes.length+' heróis, '+o.gold+' de ouro. Isto troca o progresso deste aparelho. Aperte de novo para confirmar.';return sfx('ui');}
   useCode(o);this.sure=null;if(Object.hasOwn(DIFFS,save.difficulty))mapScene.diff=save.difficulty;this.refresh();msg.textContent='Pronto! Progresso carregado.';sfx('ult');
 },
 activate(id){
   if(!isReady()||scene!==this)return;
   this.sel=id;
   if(id==='code'){sfx('ui');return this.codePage(true);}
   if(id.startsWith('code'))return this.codeAct(id);
   if(id==='vib'){save.vib=save.vib===false;touchMode&&buzz(40);}
   const slot=shortcuts.find(a=>a[0]===id);
   if(slot){sfx('ok');return slot[3]();}
   if(id==='map'||id==='play'){
     mapScene.sel=clamp(save.unlocked-1,0,STAGES.length-1);
     if(id==='map'){sfx('ok');setScene(mapScene);}else mapScene.play();
     return;
   }
   if(id==='daily')return lodge.open(2);
   if(id==='prefs')return this.modal(true);
   if(id==='back')return this.modal(false);
   if(id==='fx')save.calm=!save.calm;
   if(id==='music')save.music=save.music===false;
   if(id==='mute'||id==='sound')save.mute=!save.mute;
   if(id==='difficulty')mapScene.cycleDiff();
   persist();this.refresh();sfx('ui');
 },
 update(){
   this.t++;
   if(!this.t||this.t%90===0)this.refresh();
   if(KP.pause){if(this.code)this.codePage(false);else this.modal(sheet.hidden);return;}
   if(KP.mute){save.mute=!save.mute;persist();this.refresh();}
   const rows=sheet.hidden?[['mute','prefs'],['play','map'],['team','evolve','talent'],['gear','dojo','town'],['arena','challenge','medals'],['daily']]:this.code?[['codecopy','codeuse'],['codeback']]:PORT?[['difficulty'],['sound'],['music'],['fx'],['vib'],['code'],['back']]:[['difficulty','sound'],['music','fx'],['vib','code'],['back']];
   let y=rows.findIndex(a=>a.includes(this.sel));if(y<0)y=0;
   let x=rows[y].indexOf(this.sel);
   if(KP.left||KP.right||KP.up||KP.down){
     if(KP.up||KP.down)y=(y+(KP.up?-1:1)+rows.length)%rows.length;
     else if(rows[y].length>1)x=(x+(KP.left?-1:1)+rows[y].length)%rows[y].length;
     else y=(y+(KP.left?-1:1)+rows.length)%rows.length;
     this.sel=rows[y][clamp(x,0,rows[y].length-1)];
     navButton(this.sel).focus({preventScroll:true});this.highlight(true);sfx('ui');
   }
   if(KP.ok||KP.atk||KP.jump)this.activate(this.sel);
 },
 draw(){
   const t=save.calm?0:this.t,team=teamDefs(),cx=Math.round(CW*(PORT?.5:.733));
   const compact=PORT&&CW/CH>.68;
   const floor=PORT?Math.floor(CH*(compact?.313:.355)):249;
   const size=PORT?Math.min(206,(floor-103)*.74):Math.min(131,CW*.177);
   ctx.fillStyle='#09091a';ctx.fillRect(0,0,CW,CH);
   const scale=Math.max((PORT?CW*1.27:CW*.88)/IMG.pano_moon.width,(floor+48)/IMG.pano_moon.height);
   const bw=IMG.pano_moon.width*scale,bh=IMG.pano_moon.height*scale;
   const left=Math.round(cx-bw*.58+4*Math.sin(t*.006));
   ctx.drawImage(IMG.pano_moon,left,0,bw,bh);
   if(!PORT){
     shade(left-1,0,CW*.6-left,H,'#09091a','#09091a00');
     shade(0,0,CW*.54,H,'#09091ae6','#09091a00');
   }
   shade(0,0,CW,PORT?138:76,'#07091bef','#0b0d2100',true);
   shade(0,floor-80,CW,86,'#09091a00','#070816ed',true);
   const m=META.t_wall;
   for(let x=0;x<CW;x+=m[2]*2)ctx.drawImage(IMG.atlas,...m.slice(0,4),x,floor-5,m[2]*2,m[3]*2);
   shade(0,floor,CW,PORT?78:51,'#100a2144','#0b091c',true);
   ctx.fillStyle='#0b091c';ctx.fillRect(0,floor+(PORT?78:51),CW,CH);
   if(!PORT)shade(0,floor-6,CW*.57,58,'#09091aff','#09091a00');
   if(!PORT){
     for(let j=0;j<2;j++){
       const x=CW*(j?.973:.528),y=63+17*j+2*Math.sin(t*.04+j);
       ctx.fillStyle='#1c1135';ctx.fillRect(x,0,1,y);
       paperLamp(x,y,t,1.1+j*.29);
     }
   }
   drift(t,0,0);
   for(const i of [1,2,0]){
     const d=team[i];if(!d)continue;
     const x=cx+(team.length===2?(i?1:-1)*.41:i===0?0:i===1?-.77:.77)*size;
     const y=floor-(i?9:0);
     halo(x,y-size*.41,size*.66,ELEM[d.elem],.44);
     ctx.fillStyle='#050414b8';ctx.beginPath();ctx.ellipse(x,y,size*.32,5,0,0,7);ctx.fill();
     paintHero(d,'idle',(Math.floor(t/9)+i)%8,x,y,size*(i?.83:1)/72,i===2?-1:1);
   }
   if(!compact)text((team.length===3?[team[1],team[0],team[2]]:team).map(d=>d.nome+' '+progress(d).lv).join('   /   '),cx,floor+(PORT?19:12),PORT?15:10,'#ffe1a6','#130e26');
 }
};
home.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse')touchMode=true;padMode=false;
 if(!AC||AC.state==='suspended')sfx('none');
 titleScene.highlight(false);
});
home.addEventListener('focusin',e=>{if(e.target.dataset.id)titleScene.sel=e.target.dataset.id});
home.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(b)titleScene.activate(b.dataset.id);else if(e.target===sheet)titleScene.modal(false);
});
// Dojo: melhorias permanentes para toda a equipe, pagas com o ouro guardado
const DOJO = [
  { k: 'hp', nome: 'Vigor', desc: '+8% de vida máxima por nível', icon: 'i_heart' },
  { k: 'atk', nome: 'Lâmina afiada', desc: '+6% de dano por nível', icon: 'i_star' },
  { k: 'def', nome: 'Couraça', desc: '-5% de dano recebido por nível', icon: 'i_gem_b' },
  { k: 'sp', nome: 'Espírito desperto', desc: 'começa a fase com +10 SP por nível', icon: 'i_scroll' },
];
const DOJO_MAX = 5, dojoCost = (lv) => [60, 120, 200, 320, 480][lv] || 0;
const dojoScene = {
  sel: 0, t: 0, msg: null, menu: true,
  bg() { return [this.t * 0.3, null]; },
  // em pé: linhas mais altas e estreitas (x 20..404), como nas missões
  rowY(i) { return PORT ? 98 + i * 60 : 112 + i * 50; },
  port() { return [HEAD, [[0, 44, 420, 300]]]; },
  enter() { this.t = 0; this.msg = null; },
  buy(i) {
    const o = DOJO[i], U = UPG(), lv = U[o.k];
    if (lv >= DOJO_MAX) { this.msg = ['Já está no máximo', '#aab']; sfx('ui'); return; }
    const c = dojoCost(lv);
    if (save.gold < c) { this.msg = ['Ouro insuficiente (' + save.gold + '/' + c + ')', '#ff7070']; sfx('deny'); return; }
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
      if (x < 100 && y < 45) { setScene(titleScene); return; }
      DOJO.forEach((o, i) => { if (Math.abs(y - this.rowY(i)) < (PORT ? 28 : 22) && (PORT ? x > 20 && x < 404 : Math.abs(x - W / 2) < 230)) { this.sel = i; KP.ok = true; } });
      if (!PORT && Math.abs(y - 322) < 14 && Math.abs(x - W / 2) < 80) { this.sel = DOJO.length; KP.ok = true; }
    }
    if (KP.ok || KP.atk || KP.jump) { if (this.sel === DOJO.length) setScene(titleScene); else this.buy(this.sel); }
  },
  draw() {
    drawBackdrop(this.t * 0.3, null);
    veil('rgba(5,5,18,.75)');
    menuHead('DOJO DO VÉU');
    if (PORT) text('Seu ouro', 24, 58, 11, '#cfc6e6', null, 'left');
    coins(PORT ? 400 : 612, PORT ? 58 : 23, save.gold, 'right', PORT ? 13 : 12);
    if (!PORT) text('Melhorias permanentes para toda a equipe', W / 2, 62, 10, '#cfc6e6');
    const U = UPG();
    DOJO.forEach((o, i) => {
      const y = this.rowY(i), s = i === this.sel, lv = U[o.k], max = lv >= DOJO_MAX, cost = dojoCost(lv), can = !max && save.gold >= cost;
      const x0 = PORT ? 20 : W / 2 - 230, w = PORT ? 384 : 460, h = PORT ? 54 : 44;
      card(x0, y - h / 2, w, h, { sel: s, done: max });
      ctx.fillStyle = '#0c0a1fcc'; ctx.beginPath(); ctx.arc(x0 + 24, y, 15, 0, 7); ctx.fill();
      if (META[o.icon]) iconFit(o.icon, x0 + 24, y, 21);
      text(o.nome, x0 + 50, y - (PORT ? 14 : 8), 12, '#fff', null, 'left');
      text(o.desc, x0 + 50, y + (PORT ? 1 : 9), 9, '#bdb6d4', null, 'left');
      const bx = PORT ? x0 + 50 : W / 2 + 34, by = PORT ? y + 13 : y - 6;
      for (let k = 0; k < DOJO_MAX; k++) { ctx.fillStyle = k < lv ? '#ffd24a' : '#2a2740'; rr(bx + k * 16, by, 12, PORT ? 8 : 12, 3); ctx.fill(); }
      const px = x0 + w - (PORT ? 52 : 56);
      if (max) text('MÁX', px, y, 12, '#7dff8a', null);
      else { card(px - 44, y - 13, 88, 26, { gold: can, dim: !can, r: 13 }); text(cost + ' ouro', px, y + 1, 11, can ? '#3b1420' : '#8e8399', null); }
    });
    const sb = this.sel === DOJO.length;
    if (!PORT) { card(W / 2 - 70, 310, 140, 26, { sel: sb, r: 13 }); text('Voltar', W / 2, 323, 12, sb ? '#ffe3a6' : '#e9e3f8', null); }
    if (this.msg) text(this.msg[0], PORT ? 24 : W / 2, PORT ? this.rowY(DOJO.length) - 12 : 292, 11, this.msg[1], null, PORT ? 'left' : 'center');
    if (!PORT) hint(touchMode ? 'Toque numa melhoria para comprar' : '↑↓ escolher · Z/Enter comprar · Esc voltar');
  },
};

function drawLock(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#c8c8e0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -6, 6, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#c8c8e0'; ctx.fillRect(-9, -6, 18, 14); ctx.fillStyle = '#2a2740'; ctx.fillRect(-1.5, -2, 3, 6);
  ctx.restore();
}
const chalScene = {
  t: 0, scroll: 0, sel: 0, menu: true,
  bg() { return [this.t * 0.3, 'rgba(20,10,60,.4)']; },
  // em pé: linhas de duas camadas numa coluna estreita; cabem mais linhas por tela
  vis() { return PORT ? clamp(Math.floor((CH / 1.46 - 150) / 46), 7, 16) : 7; },
  rowY(k) { return PORT ? 80 + k * 46 : 66 + k * 38; },
  port() { return [HEAD, [[0, 44, 420, this.rowY(this.vis()) - 44 + 6]]]; },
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
    const v = this.vis(), half = v >> 1;
    this.scroll = clamp(this.sel - half, 0, n - v);
    if (KP.tap) {
      const [x, y] = KP.tap;
      if (y < 44) { if (x < 100) { setScene(titleScene); return; } }
      else if (y > this.rowY(v) - 22) this.sel = Math.min(n - 1, this.scroll + v - 1 + half);
      else if (y < this.rowY(0) - 16) this.sel = Math.max(0, this.scroll - half);
      else this.sel = clamp(this.scroll + Math.round((y - this.rowY(0)) / (PORT ? 46 : 38)), 0, n - 1);
      this.scroll = clamp(this.sel - half, 0, n - v);
    }
  },
  draw() {
    drawBackdrop(this.t * 0.3, 'rgba(20,10,60,.4)');
    veil('rgba(5,5,18,.8)');
    const rows = this.rows(), done = rows.filter((r) => r.done).length, v = this.vis(), R = PORT ? 404 : W - 20;
    menuHead('DESAFIOS');
    if (PORT) { text(done + ' de ' + rows.length + ' cumpridos', 24, 58, 11, '#ffe5ae', null, 'left'); bar(250, 57, 150, 5, done / rows.length, '#7dff8a'); }
    else pill(W - 66, 23, done + '/' + rows.length + ' cumpridos', '#cfd8ff');
    rows.slice(this.scroll, this.scroll + v).forEach((r, k) => {
      const y = this.rowY(k), i = this.scroll + k, sel = i === this.sel, { c } = r, [cu, go] = r.pr;
      card(20, y - 16, R - 20, PORT ? 42 : 34, { sel, done: r.done, r: 6 });
      if (c.hero) {
        const d = HEROES.find((h) => h.key === c.hero);
        ctx.save(); ctx.beginPath(); ctx.rect(26, y - 13, 28, 28); ctx.clip();
        if (r.done) drawPortrait(d, 26, y - 13, 28); else { ctx.fillStyle = '#1a1830'; ctx.fillRect(26, y - 13, 28, 28); }
        ctx.restore(); if (!r.done) drawLock(40, y + 2, 0.7);
        ctx.strokeStyle = ELEM[d.elem]; ctx.strokeRect(26.5, y - 12.5, 27, 27);
        text(r.done ? 'Herói: ' + d.nome : 'Herói secreto', 62, y - 6, 9, r.done ? ELEM[d.elem] : '#aab', null, 'left');
      } else {
        iconFit('i_coin', 40, y, 20);
        text('+' + c.gold + ' ouro', 62, y - 6, 9, '#ffd24a', null, 'left');
      }
      text(c.txt, 62, y + 8, 10, r.done ? '#9fe0a8' : '#fff', null, 'left');
      const f = Math.min(cu, go) / go;
      if (PORT) {
        if (r.done) pill(R - 40, y - 5, '✔ FEITO', '#7dff8a', 9);
        else { bar(R - 128, y + 19, 108, 4, f, '#5aa0ff'); text(Math.min(cu, go) + '/' + go, R - 12, y - 5, 9, '#cfd8ff', null, 'right'); }
      } else if (r.done) pill(W - 66, y + 1, '✔ FEITO', '#7dff8a');
      else { bar(W - 150, y - 1, 90, 6, f, '#5aa0ff'); text(Math.min(cu, go) + '/' + go, W - 32, y + 2, 9, '#cfd8ff', null, 'right'); }
    });
    const mid = PORT ? 212 : W / 2;
    if (this.scroll > 0) pill(mid, this.rowY(0) - 23, '▲  anteriores', '#c9c1e6', 9);
    if (this.scroll < rows.length - v) pill(mid, this.rowY(v) - 10, '▼  mais desafios', '#c9c1e6', 9);
    if (!PORT) hint(touchMode ? 'Toque num desafio · ▲▼ rolam a lista' : '↑↓ rolar · Esc voltar', W / 2, 350);
  },
};
const teamScene = {
  cur: 0, pick: [], t: 0, menu: true,
  bg() { return [this.t * 0.3, 'rgba(20,10,60,.4)']; },
  // em pé: a grade 6×3 vira duas metades (colunas 1–3 e 4–6) empilhadas e ampliadas
  port() { return [HEAD, [[10, 44, 312, 256]], [[318, 44, 312, 256]], [[0, 300, 500, 36, 1.6]], [[506, 312, 128, 40, 2]]]; },
  enter() { this.t = 0; this.pick = teamDefs().map((d) => d.key); },
  cell(i) { return [62 + (i % 6) * 103, 88 + ((i / 6) | 0) * 85]; },
  toggle(i) {
    const k = HEROES[i].key, j = this.pick.indexOf(k);
    if (!heroOpen(k)) { sfx('deny'); return; }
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
      if ((y > 312 && x > W - 136) || (x < 100 && y < 45)) return this.done();
      HEROES.forEach((h, i) => { const [cx, cy] = this.cell(i); if (Math.abs(x - cx) < 50 && Math.abs(y - cy) < 40) { this.cur = i; this.toggle(i); } });
    }
  },
  draw() {
    drawBackdrop(this.t * 0.3, 'rgba(20,10,60,.4)');
    veil('rgba(5,5,18,.72)');
    menuHead('EQUIPE');
    pill(588, 23, this.pick.length + ' / 3 escolhidos', '#ffdb85');
    HEROES.forEach((d, i) => {
      const [x, y] = this.cell(i), j = this.pick.indexOf(d.key), cur = i === this.cur, open = heroOpen(d.key);
      card(x - 49, y - 38, 98, 78, { sel: cur, dim: !open, border: j >= 0 ? '#ffd27c' : ELEM[d.elem] + '55', r: 8 });
      if (j >= 0) { ctx.fillStyle = '#ffd24a22'; rr(x - 48, y - 37, 96, 76, 8); ctx.fill(); }
      ctx.save(); rr(x - 48, y - 37, 96, 76, 8); ctx.clip();
      if (open) halo(x, y + 2, 40, ELEM[d.elem], .25);
      paintHero(d,'idle',Math.floor(this.t/9)%8,x,y+18,.8,1,open?1:.13);
      ctx.restore();
      if (!open) drawLock(x, y - 8, 1);
      ctx.fillStyle = '#0c0a1fd0'; rr(x - 44, y + 22, 88, 14, 7); ctx.fill();
      text(open ? d.nome + ' · ' + progress(d).lv : '???', x, y + 29, 9, open ? '#fff' : '#778', null);
      ctx.fillStyle = ELEM[d.elem]; ctx.beginPath(); ctx.arc(x - 39, y - 28, 3.5, 0, 7); ctx.fill();
      if (j >= 0) { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(x + 37, y - 26, 8, 0, 7); ctx.fill(); text(String(j + 1), x + 37, y - 25, 10, '#3b1420', null); }
    });
    const d = HEROES[this.cur];
    shade(0, 300, W, 60, '#06051400', '#060514f0', true);
    text(d.nome + ' — ' + d.titulo + ' · ' + (ELEM_NOME[d.elem] || d.elem), 12, 312, 11, ELEM[d.elem], null, 'left');
    if (heroOpen(d.key)) text('Especial: ' + d.special.nome + ' · Máximo: ' + d.ult.nome + ' · Vida ' + d.hp, 12, 328, 9, '#cfd8ff', null, 'left');
    else { const c = CHALLENGES.find((c) => c.hero === d.key), [cu, go] = c.p();
      text('BLOQUEADO — ' + c.txt + ' (' + Math.min(cu, go) + '/' + go + ')', 12, 328, 9, '#ff9a7a', null, 'left'); }
    if (!PORT) text(touchMode ? 'Toque para escolher' : padMode ? 'Direcional · A escolher · Start confirmar' : 'Setas · Z escolher · Enter confirmar', 12, 344, 9, '#a9a2c4', null, 'left');
    card(W - 130, 316, 116, 30, { primary: this.pick.length > 0, dim: !this.pick.length, r: 15 });
    text('PRONTO', W - 72, 332, 12, this.pick.length ? '#fff4dc' : '#777', null);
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
      const P = [[58, 194], [134, 150], [214, 200], [292, 128], [374, 182], [454, 118], [534, 170], [604, 96]];
      return { k: 1, r: 14, nodes: P.map(([x, y]) => [x + OX, y]), panel: [OX + 8, 234, W - 16, 108], top: 22 };
    }
    const k = 1.6, top = 30, py = CH - 250, span = py - 150 - 70, xs = [150, 360, 520, 400, 180, 300, 500, 330];
    return { k, r: 24, nodes: xs.map((x, i) => [x, py - 54 - i * span / 7]), panel: [16, py + 6, CW - 32, 230], top };
  },
  play() {
    const i = this.sel;
    if (!this.open(i)) { sfx('deny'); return; }
    sfx('ui');
    newGame(i >= STAGES.length ? ENDLESS : STAGES[i], this.diff); game.story = i < STAGES.length; game.replay = !!this.replay; game.talkIn = 8; game.talkKey = 'ini'; this.replay = false; setScene(stageScene);
  },
  told(i) { return i < STAGES.length && !!(save.hist || {})[STAGES[i].id + 'ini']; },
  histBtn(L) { const [px, py, pw, ph] = L.panel, k = L.k; return [px + pw - 256 * k, py + ph - 34 * k, 118 * k, 22 * k]; },
  cycleDiff() { const k = Object.keys(DIFFS); this.diff = k[(k.indexOf(this.diff) + 1) % k.length]; save.difficulty=this.diff;persist();sfx('ui'); },
  update() {
    this.t++;
    const n = this.n(), L = this.L();
    if (KP.left) { this.sel = Math.max(0, this.sel - 1); sfx('ui'); }
    if (KP.right) { this.sel = Math.min(n - 1, this.sel + 1); sfx('ui'); }
    if (KP.up || KP.down) this.cycleDiff();
    if (KP.tag && this.told(this.sel)) { this.replay = !this.replay; sfx('ui'); }
    if (KP.pause) { setScene(titleScene); return; }
    if (KP.tapC) {
      const [x, y] = KP.tapC, [px, py, pw, ph] = L.panel;
      let hit = -1;
      L.nodes.forEach(([nx, ny], i) => { if (Math.hypot(x - nx, y - ny) < L.r + 14 * L.k) hit = i; });
      if (hit >= 0) { if (hit === this.sel && this.open(hit)) KP.ok = true; else { this.sel = hit; sfx('ui'); } }
      else if (this.told(this.sel) && (([a, b, c, d]) => x > a && x < a + c && y > b - 6 && y < b + d + 6)(this.histBtn(L))) { this.replay = !this.replay; sfx('ui'); }
      else if (x > px + pw - 130 * L.k && y > py + ph - 40 * L.k && y < py + ph) KP.ok = true;
      else if (y < L.top + 18 * L.k && x < CW * 0.3) { setScene(titleScene); return; }
      else if (y < L.top + 18 * L.k && x > CW * 0.6 && !PORT) this.cycleDiff();
      else if (PORT && y > L.top + 18 * L.k && y < L.top + 50 * L.k && x > CW * 0.5) this.cycleDiff();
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
    shade(0, 0, CW, L.top + 40 * k, '#06071acc', '#06071a00', true);
    title('MAPA DO VÉU', CW / 2, L.top, 18 * k);
    card(8, L.top - 14 * k, 76 * k, 28 * k, { r: 14 * k }); text('‹ Menu', 8 + 38 * k, L.top + 1, 11 * k, '#fff1da', null);
    ctx.font = 'bold ' + 10 * k + 'px "Trebuchet MS", Verdana, sans-serif';
    const dl = 'Dificuldade: ' + DIFFS[this.diff].nome + '  ⟳', dw = ctx.measureText(dl).width + 22 * k;
    const dy = PORT ? L.top + 34 * k : L.top;
    card(CW - 8 - dw, dy - 14 * k, dw, 28 * k, { r: 14 * k }); text(dl, CW - 8 - dw / 2, dy + 1, 10 * k, '#ffdb85', null);
    text('Fases ' + cl + '/' + STAGES.length + ' · Rank S ' + ranksS() + ' · Heróis ' + HEROES.filter((h) => heroOpen(h.key)).length + '/' + HEROES.length,
      PORT ? 12 : CW / 2, L.top + (PORT ? 35 : 24) * k, 9 * k, '#c9c1e6', null, PORT ? 'left' : 'center');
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
    card(px, py, pw, ph, { border: arena ? '#a070ffaa' : '#ffd27c88', r: 10 * k });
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
      if (open) lines.push(['Chefe: ' + boss, 9, '#ffb0b0'], [kinds.size + ' tipos de inimigo · ' + bz.length + (bz.length > 1 ? ' chefes e elites' : ' chefe'), 9, '#d8b0c0'],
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
    card(bx, by, bw, bh, { primary: open, dim: !open, r: bh / 2 });
    text(open ? 'JOGAR  ►' : 'BLOQUEADA', bx + bw / 2, by + bh / 2 + 1, 12 * k, open ? '#fff4dc' : '#888', null);
    if (this.told(i)) { const [a, b, c, d] = this.histBtn(L); card(a, b, c, d, { r: d / 2, sel: this.replay }); text((this.replay ? '✓ ' : '') + 'Rever história' + (touchMode ? '' : kn(' · Q')), a + c / 2, b + d / 2 + 1, 9 * k, this.replay ? '#8dfdb0' : '#d8d0ee', null); }
    if (!PORT) text(touchMode ? 'Toque numa bolinha · toque de novo para jogar' : kn('←→ fase · ↑↓ dificuldade · Enter jogar · Esc voltar'), CW / 2, 352, 8, '#a9a2c4');
  },
};

const stageScene = {
  paused: false,
  enter() { this.paused = this.moves = false; },
  update() {
    if (game.talk && !this.paused) { updateTalk(); return; }
    if (KP.pause) {
      if (this.moves) { this.moves = false; return; }
      this.paused=!this.paused; this.choice=0; sfx('ui'); return;
    }
    if (this.paused && this.moves) {
      const [x, y] = KP.tap || [-1, -1], head = y >= 14 && y < 56;
      if (KP.up || KP.down || (head && x >= 448 && x < 537)) { save.arrows = save.arrows === false; persist(); sfx('ui'); }
      else if (KP.ok || KP.atk || (head && x >= 537)) { this.moves = false; sfx('ui'); }
      return;
    }
    if (this.paused) {
      if(KP.up||KP.down)this.choice=(this.choice+(KP.up?4:1))%5;
      if(KP.tap){
        const [x,y]=KP.tap, i=Math.round((y-98)/29);
        if(Math.abs(x-320)<122 && i>=0 && i<5){this.choice=i;KP.ok=true;}
      }
      if(KP.ok||KP.atk){
        if(this.choice===0)this.paused=false;
        if(this.choice===1)this.moves=true;
        if(this.choice===2){save.calm=!save.calm;persist();}
        if(this.choice===3){save.mute=!save.mute;persist();}
        if(this.choice===4)setScene(titleScene);
        sfx('ui');
      }
      return;
    }
    if (game.pick) { updatePick(); return; }
    game.frame++; zoomP *= 0.94;
    if (shakeT > 0 && --shakeT === 0) shakeA = 0;
    if (flashScreen > 0) flashScreen--;
    // timers rodam mesmo com hitstop congelando os lutadores
    const pending=timers; timers=[];
    for(const t of pending){if(--t.n<=0)t.fn();else timers.push(t);}
    // Conserva o último comando durante a pausa de impacto.
    if (hitstop > 0) {
      for(const key of ['atk','jump','sp','ult','dash','tag','tech']) if(KP[key]) game.queued=key;
      hitstop--; updateFx(); return;
    }
    if(game.queued){
      if(!['atk','jump','sp','ult','dash','tag','tech'].some(key=>KP[key])) KP[game.queued]=true;
      game.queued=null;
    }
    game.time++;
    if(game.notice&&!toasts.length&&--game.notice.t<=0)game.notice=null;
    if (game.talkIn > 0 && !game.hero.dead && --game.talkIn === 0 && startTalk(game.talkKey)) return;
    if (game.pickIn > 0 && !game.hero.dead && --game.pickIn === 0) { openPick(); if (game.pick) return; }
    if (bl('jade') && !game.hero.dead) { if (game.hero.ward) game.jadeT = 0; else if (++game.jadeT > 60 * (24 - 6 * bl('jade'))) { game.hero.ward = true; game.jadeT = 0; play('spark'); } }
    tipTick();
    for(const h of game.team)if(h.techCd>0)h.techCd--;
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
    // a lista é trocada antes de rodar: uma explosão pode criar outra
    if (!slow) { const hz = hazards; hazards = []; for (const h of hz) if (++h.t >= h.delay) h.fn(); else hazards.push(h); }
    if (!slow) warns = warns.filter((w) => ++w.t < w.life);
    if (game.call && !(game.call.hold && banner) && ++game.call.t > 110) game.call = null;
    game.dark = (game.dark || 0) + ((game.darkTo || 0) - (game.dark || 0)) * 0.08;
    swings = swings.filter((s) => ++s.t < 10);
    updateFx();
    stageLogic();
    // câmera
    const hr = game.hero;
    const target = clamp(hr.x - W * 0.42 + hr.face * 30, game.locked ? game.minX : 0, Math.max(0, (game.locked ? game.maxX : game.stage.len) - W));
    camX += (target - camX) * 0.12;
    if (!game.locked) game.minX = Math.max(game.minX, camX);
    if (game.done && ++game.endT === 100 && startTalk('fim')) return;
    if (game.done && game.endT > 150) finishStage();
  },
  draw() {
    const sx = shakeT > 0 && !this.paused && !save.calm ? rnd(-shakeA, shakeA) : 0, sy = shakeT > 0 && !this.paused && !save.calm ? rnd(-shakeA, shakeA) : 0;
    ctx.save(); ctx.translate(sx, sy);
    if (zoomP > 0.02 && !save.calm) { const k = 1 + 0.09 * zoomP, x = clamp(game.hero.x - camX, 0, W), y = GROUND - 40; ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); }
    drawBackdrop(camX, game.stage.tint, game.stage.bg);
    scenery(game.stage.id,game.frame,camX);
    for (const p of props) if (p.layer === 0) drawProp(p, 0.85);
    shade(0,160,W,160,'#09051a00','#09051a99',true);
    drift(game.frame,camX,game.stage.id);
    drawGround();
    ctx.fillStyle=({1:'#e77c302b',2:'#b56af035',3:'#ffadc842',4:'#ffbc3354',5:'#3ac1c033',6:'#6375df38',7:'#58acf537'})[game.stage.id]||'#3c277139';
    ctx.fillRect(0,GROUND-6,W,48);
    for (const p of props) if (p.layer === 1 && !p.broken) p.keg ? drawKeg(p) : drawProp(p, 1);
    for (const h of hazards) {
      const k = h.t / h.delay;
      ctx.save();ctx.fillStyle=h.color;ctx.globalAlpha=.16+.15*k;
      ctx.fillRect(h.x-camX-h.w/2,GROUND-85,h.w,85);
      ctx.globalAlpha=.95;ctx.fillRect(h.x-camX-h.w/2,GROUND-8,h.w*k,3);ctx.restore();
      ctx.fillStyle = h.color; ctx.globalAlpha = 0.25 + 0.35 * k;
      ctx.beginPath(); ctx.ellipse(h.x - camX, GROUND + 2, h.w * (0.4 + 0.6 * k), 6, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    drawWarns();
    if (game.lamp && !game.pick) game.lamp.draw();
    for (const it of items) it.draw();
    const actors = game.enemies.slice().sort((a, b) => (a.T.boss ? -1 : 0) - (b.T.boss ? -1 : 0));
    for (const e of actors) e.draw();
    for (const s of swings) {
      RoninGolpes.draw(ctx, 'inimigo', 'arco', s.t / 10, s.b[0] + s.b[2] / 2 - camX - s.f * 8, s.b[1] + s.b[3] / 2, s.b[2] * 0.55, s.b[3] * 0.5, { flip: s.f < 0, glow: 0.1 });
    }
    for (const f of fx) if (f.ghost) drawFx(f);
    game.hero.draw();
    for (const p of projs) p.draw();
    for (const f of fx) if (!f.ghost) drawFx(f);
    drawCuts();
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
      text(p.txt, p.x - camX, p.y - p.t * 0.6, (p.sz || (p.big ? 15 : 11)) * (p.t < 7 ? 1.45 - p.t * 0.065 : 1), p.c, '#000');
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (slowmo > 0) { ctx.fillStyle = 'rgba(120,180,255,' + Math.min(0.14, slowmo / 200) + ')'; ctx.fillRect(0, 0, W, H); }
    if (flashScreen > 0) { ctx.globalAlpha = flashScreen / (save.calm ? 100 : 24); ctx.fillStyle = flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    const low = game.hero.hp / game.hero.maxHp;
    if (low < 0.3 && !game.hero.dead) { // vida baixa: bordas vermelhas pulsando
      const a = save.calm ? 0.3 : 0.28 + 0.14 * Math.sin(game.frame / 9);
      ctx.save(); ctx.globalAlpha = a; shade(0, 0, 90, H, '#ff1a30', '#ff1a3000'); shade(W - 90, 0, 90, H, '#ff1a3000', '#ff1a30'); ctx.restore();
    }
    drawDark();
    drawHUD();
    if (game.pick && !this.paused) { ctx.fillStyle = 'rgba(4,3,14,.74)'; ctx.fillRect(0, 0, W, H); if (!PORT) pickView.draw(); }
    if (game.talk && !this.paused) { shade(0, 90, W, H - 90, '#04030e00', '#04030ee0', true); if (!PORT) talkView.draw(); }
    if (this.paused) {
      ctx.fillStyle = 'rgba(4,3,14,.74)'; ctx.fillRect(0, 0, W, H);
      if (this.moves) { if (!PORT) movesView.draw(); return; }
      card(186,18,268,228,{dim:true,border:'#ffd27c55',r:12});
      title('PAUSA',320,42,23,'#ffe2ab');
      text(game.stage.nome+'   /   '+DIFFS[game.diff].nome,320,68,11,'#d1cbff');
      ['Continuar','Golpes','Efeitos  ·  '+(save.calm?'Reduzidos':'Completos'),'Som  ·  '+(save.mute?'Desligado':'Ligado'),'Sair para o título'].forEach((label,i)=>{
        const y=98+i*29,sel=i===this.choice;
        card(198,y-13,244,26,{primary:i===0,sel,r:13});
        text(label,320,y+1,13,sel||i===0?'#fff4dc':'#eee',null);
      });
      const ML = [
        'Z golpe · ↑ ↓ → ← com Z mudam o golpe, solto ou no combo · veja todos em Golpes', 'X especial · ↓X meditar · C golpe máximo (SP 100)',
        'Segure Z: golpe carregado · ← ← / → →: correr · correndo+Z: investida', 'Segure ↓: defesa (no tempo certo = APARAR, devolve projéteis)',
        'Shift esquiva (no último instante = câmera lenta) · Q troca · Q no meio do golpe: assistência'];
      if (!PORT) ML.forEach((l, i) => text(l, W / 2, 262 + i * 15, 9, '#a9a2c4'));
      const bs = Object.keys(game.boons); if (!PORT && bs.length) text('Bênçãos: ' + bs.map((k) => BOONS[k].nome + (bl(k) > 1 ? ' ' + 'I'.repeat(bl(k)) : '')).join(' · '), W / 2, 343, 9, '#ffe2ab', null);
    }
  },
};
function updateFx() {
  for (const q of cuts) q.t++; cuts = cuts.filter((q) => q.t < 9);
  for (const q of bolts) q.t++; bolts = bolts.filter((q) => q.t < 12);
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
  if(f.assistHero){paintHero(f.assistHero,'lift',Math.min(7,Math.floor(k*10)),f.x-camX,f.y,1,f.flip?-1:1,Math.min(1,(1-k)*4));return;}
  if(f.echo){paintHero(f.echo[0],f.echo[1],f.echo[2],f.x-camX,f.y,1,f.flip?-1:1,.32*(1-k));return;}
  if (f.pose) { beast(f.name, f.pose[0], f.pose[1], f.x, f.y, { sc: f.sc, flip: f.flip, alpha: 0.35 * (1 - k), tint: 'rgba(120,180,255,.8)' }); return; }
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
  event6('phase');save.gold += g.gold; if (g.dmgTaken < 60) stat('clean');
  persist(); checkUnlocks();
  resultScene.data = { rank, secs, total, st, cleared: true };
  setScene(resultScene);
}
const resultScene = {
  t: 0, data: null, menu: true,
  bg() { return [this.t * 0.3, null]; },
  port() { return [[[150, 34, 340, 64]], [[204, 108, 232, 154], [446, 140, 110, 120]], [[14, 130, 186, 140, 1.6]], [[40, 284, 560, 22]], [[236, 310, 168, 36, 2]]]; },
  enter() { this.t = 0; },
  update() { this.t++; if (this.t > 40 && (KP.ok || KP.atk || KP.tap || KP.tapC)) setScene(mapScene); },
  draw() {
    const d = this.data;
    drawBackdrop(this.t * 0.3, null);
    veil('rgba(5,5,18,.72)');
    title('FASE CONCLUÍDA', W / 2, 58, 24, '#ffe2ab');
    text(d.st.nome, W / 2, 84, 12, '#cfd8ff');
    card(206, 112, 228, 146, { dim: true, border: '#ffd27c55', r: 10 });
    const rows = [['Tempo', (d.secs / 60 | 0) + ':' + String(Math.round(d.secs % 60)).padStart(2, '0')], ['Combo máximo', game.maxCombo], ['Dano sofrido', game.dmgTaken], ['Inimigos', game.kills], ['Ouro', game.gold], ['Pontuação', d.total]];
    rows.forEach((r, i) => { if (this.t > 10 + i * 8) { text(r[0], 230, 130 + i * 22, 12, '#aab', null, 'left'); text(String(r[1]), 410, 130 + i * 22, 12, '#fff', null, 'right'); } });
    if (this.t > 70) {
      const c = { S: '#ffd24a', A: '#7dff8a', B: '#7fd4ff', C: '#ccc' }[d.rank];
      text(d.rank, 500, 210, 60 + Math.max(0, 90 - this.t), c, '#000');
    }
    halo(96,200,90,ELEM[game.hero.d.elem],.35);paintHero(game.hero.d,'power',Math.floor(this.t/8)%8,92,262,1.5);
    game.team.forEach((h,i)=>text(h.d.nome+'    Nv. '+h.lv+'    +'+h.gained+' XP',320+(i-(game.team.length-1)/2)*184,295,11,'#ffe1a2'));
    if (this.t > 40) { card(W / 2 - 80, 314, 160, 28, { primary: true, r: 14 }); text(touchMode ? 'Toque para continuar' : kn('Enter  ·  Continuar'), W / 2, 329, 11, '#fff4dc', null); }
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
      if (this.sel === 0) { const st = game.story; newGame(game.stage, game.diff); game.story = st; setScene(stageScene); } else setScene(titleScene);
    }
  },
  draw() {
    if (!this.reg) stageScene.draw();
    ctx.fillStyle = 'rgba(30,0,0,' + Math.min(0.75, this.t / 60) + ')'; ctx.fillRect(0, 0, W, H);
    if (PORT && this.t >= 40 && !this.reg) return; // em pé, o painel ampliado já mostra tudo
    title(game.stage.endless ? 'FIM DA ARENA' : 'DERROTA', W / 2, 140, 30, '#ff6a5a');
    if (game.stage.endless) text('Ondas sobrevividas: ' + Math.max(0, game.wave - 1) + ' · Pontos ' + game.score, W / 2, 170, 12, '#fff');
    if (this.t < 40) return;
    ['Tentar de novo', 'Voltar ao menu'].forEach((l, i) => {
      const y = i ? 246 : 212, sel = this.sel === i;
      card(W / 2 - 100, y - 14, 200, 28, { primary: i === 0, sel, r: 14 });
      text(l, W / 2, y + 1, 13, sel || i === 0 ? '#fff4dc' : '#ddd', null);
    });
  },
};
function setScene(s) {
  if(scene)persist();
  if(scene===titleScene&&home.contains(document.activeElement))document.activeElement.blur();
  home.hidden=s!==titleScene||!isReady();
  scene=s; s.enter && s.enter(); for (const k in KP) delete KP[k]; touches.clear(); refreshTouch(); }

// ------------------------------------------------------------ desenho do mundo
function drawBackdrop(cx, tint, band) {
  if (MENUBG) return;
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
  if (p.layer === 0) ctx.globalAlpha = game.stage.id===7?.52:game.stage.id===4?.6:.82;
  if(p.name==='lantern')halo(sx,GROUND-46,46,'#ff7c33',.36);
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
// só o preenchimento, por cima de uma barra já desenhada (mostra o dano recente)
function bar2(x, y, w, h, v, c) {
  ctx.fillStyle = c; ctx.fillRect(x, y, Math.round(w * clamp(v, 0, 1)), h);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, Math.round(w * clamp(v, 0, 1)), 1);
}
// seta em pixel art (r = quartos de volta: 0 cima, 1 direita, 2 baixo, 3 esquerda)
function arrowIcon(x, y, r, a = 1, c = '#ffe2ab', s = 1) {
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(r * Math.PI / 2); ctx.scale(s, s); ctx.globalAlpha *= a;
  for (const [q, o] of [['#120a20', 1], [c, 0]]) { ctx.fillStyle = q; for (let i = 0; i < 5; i++) ctx.fillRect(-i - o, -5 + i - o, i * 2 + 1 + o * 2, 1 + o * 2); ctx.fillRect(-1 - o, 0 - o, 3 + o * 2, 5 + o * 2); }
  ctx.restore();
}
// tecla ou botão desenhado (lista de golpes)
function keycap(x, y, t, c = '#ffdb85') {
  ctx.font = 'bold 9px "Trebuchet MS", Verdana, sans-serif'; const w = Math.max(15, ctx.measureText(t).width + 8);
  ctx.fillStyle = '#0a0818'; rr(x, y - 7, w, 15, 4); ctx.fill(); ctx.fillStyle = '#2c2546'; rr(x, y - 8, w, 14, 4); ctx.fill(); ctx.strokeStyle = c + '99'; ctx.lineWidth = 1; ctx.stroke();
  text(t, x + w / 2, y, 9, c, null); return w + 3;
}
const movesView = {
  port: () => [[[20, 14, 600, 42]], [[24, 62, 290, 268]], [[326, 62, 290, 268]]],
  draw() {
    const d = game.hero.d, L = moveList(d), half = 9;
    card(20, 14, 600, 42, { dim: true, border: ELEM[d.elem] + '88', r: 10 }); title('GOLPES DE ' + d.nome.toUpperCase(), 250, 35, 16, '#ffe2ab');
    card(452, 20, 82, 30, { r: 10 }); text('Setas: ' + (save.arrows === false ? 'não' : 'sim'), 493, 36, 10, '#ece7ff', null);
    card(540, 20, 72, 30, { primary: true, r: 10 }); text('Voltar', 576, 36, 11, '#fff4dc', null);
    for (const x of [24, 326]) card(x, 62, 290, 268, { dim: true, r: 10 });
    L.forEach(([a, b, n], i) => {
      const y = 82 + (i % half) * 29; let x = i < half ? 36 : 338; const x0 = x;
      for (const q of a) { if (q === '▲') x += keycap(x, y, touchMode ? '▲' : kn('Espaço'), '#9fe3ff'); else { ctx.fillStyle = '#2c2546'; rr(x, y - 8, 15, 15, 4); ctx.fill(); arrowIcon(x + 7, y, '↑→↓←'.indexOf(q), 1, '#9fe3ff'); x += 18; } }
      x += keycap(x, y, b); text(n, Math.max(x + 5, x0 + 92), y, 10.5, '#ece7ff', null, 'left');
      if (i % half < half - 1) { ctx.fillStyle = '#ffffff12'; ctx.fillRect(x0, y + 14, 266, 1); }
    });
    if (!PORT) hint('Z depois de um golpe por seta faz o arremate' + (touchMode ? '' : '  ·  ↑ ou ↓ liga e desliga as setas na luta  ·  Esc volta'), 320, 346);
  },
};
// recorte do rosto nos retratos grandes: x, y, lado
// rosto recortado do próprio boneco em campo: os 17 heróis têm a cabeça no mesmo lugar, com nível e traje certos
function drawPortrait(d, x, y, size) {
  const c = poses.make(d, 'idle', 0, progress(d).lv, build(d).wear), q = 40;
  ctx.drawImage(c, poses.X - 18, poses.Y - 63, q, q, x, y, size, size);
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
  shade(0,0,270,85,'#090921f5','#09092100');
  // retrato
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(6, 6, 54, 54);
  ctx.strokeStyle = ELEM[hr.d.elem]; ctx.lineWidth = 2; ctx.strokeRect(6, 6, 54, 54);
  ctx.save(); ctx.beginPath(); ctx.rect(7, 7, 52, 52); ctx.clip();
  drawPortrait(hr.d, 7, 7, 52);
  ctx.fillStyle='#09071bd9';ctx.fillRect(7,44,52,16);
  text('Nv. '+hr.lv,33,51,10,'#ffdb86',null);
  ctx.restore();
  text(hr.d.nome + ' · ' + hr.d.titulo, 66, 13, 11, '#fff', null, 'left');
  hr.gh = Math.max(hr.hp, (hr.gh ?? hr.hp) - hr.maxHp * 0.008);
  bar(66, 22, 150, 9, hr.gh / hr.maxHp, '#ff8a6a');
  bar2(66, 22, 150, 9, hr.hp / hr.maxHp, hr.hp / hr.maxHp < 0.3 ? '#ff4040' : '#5fe07a');
  bar(66, 35, 150, 6, hr.sp / 100, hr.sp >= 100 ? (game.frame >> 3) % 2 ? '#ffd24a' : '#fff4b0' : '#5aa0ff');
  if (hr.sp >= 100) text('C: ' + hr.d.ult.nome, 220, 38, 9, '#ffd24a', null, 'left');
  text(Math.ceil(Math.max(0,hr.hp))+'/'+hr.maxHp,222,27,9,'#f0fffb','#090921','left');
  if(hr.sp<100) text(Math.floor(hr.sp)+' SP',222,39,9,'#bce6ff','#090921','left');
  for(let i=1;i<4;i++){ctx.fillStyle='#090921';ctx.fillRect(66+Math.round(37.5*i),35,1,6);}
  bar(7,63,52,4,progress(hr.d).frac,'#ffd375');
  text(kn(hr.lv<3?'E · Nv. 3':hr.techCd?'E · '+Math.ceil(hr.techCd/60)+' s':'E · Pronto'),33,76,9,hr.lv>=3&&!hr.techCd?'#8dfdd9':'#f1ddba');
  if(hr.ward)text('◆',53,13,10,'#ffe682');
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
  else text(touchMode ? '⇄ trocar' : kn('Q: trocar'), 66, 76, 8, '#aab', null, 'left');
  if (game.team.length > 1) {
    const ok = !game.assistCd;
    text(ok ? 'ASSIST pronta (ataque+' + (touchMode ? '⇄' : kn('Q')) + ')' : 'assist ' + Math.ceil(game.assistCd / 60) + 's', 120, 76, 8, ok ? '#7dff8a' : '#889', null, 'left');
  }
}
function hudRight(rx) {
  shade(rx-115,0,120,59,'#09092100','#090921ea');
  if(!game.stage.endless){
    const n=game.stage.zones.length;
    for(let i=0;i<n;i++){
      ctx.fillStyle=i<game.zone?'#81f5ba':i===game.zone?'#ffd47a':'#716385';
      ctx.fillRect(rx-70+i*70/n,46,70/n-3,4);
    }
  }
  text(String(game.score).padStart(7, '0'), rx, 14, 13, '#fff', null, 'right');
  iconFit('i_coin', rx - 52, 27, 14);
  text(String(game.gold), rx, 32, 11, '#ffd24a', null, 'right');
  Object.keys(game.boons).forEach((k, i) => { const x = rx - 7 - i * 16; iconFit(BOONS[k].icon, x, 62, 13); ctx.fillStyle = BOONS[k].c; for (let j = 0; j < bl(k); j++) ctx.fillRect(x - 5 + j * 4, 71, 3, 2); });
  if (game.stage.endless) text('Onda ' + game.wave, rx, 48, 11, '#7fd4ff', null, 'right');
}
function hudGame() {
  if(game.notice&&!toasts.length){
    const a=game.notice.lines,k=Math.min(1,game.notice.t/20);
    ctx.save();ctx.globalAlpha=k;const oy=game.obj&&!game.obj.done?36:0;card(315,5+oy,210,8+a.length*13,{dim:true,border:'#ffd27c55',r:7});
    a.forEach((t,i)=>text(t,420,16+oy+i*13,9,'#ffe28e',null));ctx.restore();
  }
  if(!game.pick&&!game.talk){drawObj();drawTip();drawCall();}
  // inimigos fora da tela
  for(const e of game.enemies){
    const x=e.x-camX;if(e.dead||e.hide||(x>-8&&x<W+8))continue;
    const f=x<0?-1:1,ex=f<0?10:W-10,ey=clamp(e.y-30,120,GROUND-20);
    ctx.fillStyle=e.T.boss?'#ff5050':e.af?AFFIX[e.af].c:'#ffd27c';ctx.beginPath();ctx.moveTo(ex+f*6,ey);ctx.lineTo(ex-f*4,ey-6);ctx.lineTo(ex-f*4,ey+6);ctx.fill();
  }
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
    text(b.T.boss+(b.form===3?' · III':b.form===2?' · II':' · I'), W / 2, H - 33, 10, '#ffb0b0', null);
    b.gh = Math.max(b.hp, (b.gh ?? b.hp) - b.maxHp * 0.004);
    bar(150, H - 24, 340, 6, b.gh / b.maxHp, '#ffe2ab');
    bar2(150, H - 24, 340, 6, b.hp / b.maxHp, b.phase2 ? '#ff3030' : '#d04060');
  }
  // seta de avanço
  if (!game.locked && !game.done && !game.talk && !game.stage.endless && (game.frame >> 4) % 2) text('AVANCE ►', W - 60, 160, 14, '#ffffff');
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
    ctx.fillStyle = b.a==='tech'&&game.hero.lv>=3&&!game.hero.techCd?'#2eafb2':b.a === 'ult' && game.hero.sp >= 100 ? '#ffd24a' : '#000';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = 0.9; text(b.a==="tech"&&game.hero.techCd?String(Math.ceil(game.hero.techCd/60)):b.label, b.x, b.y + 1, Math.round(b.r * 0.7), '#fff', null);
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
  layoutTouch();homeSize();
}
addEventListener('resize', resize); resize();

function loseFocus(){
  touches.clear(); refreshTouch();
  for(const keys of [K,KP]) for(const key in keys) delete keys[key];
  if(scene===stageScene){
    stageScene.paused=true; stageScene.choice=0; game.queued=null;
    game.hero.dashUntil=game.hero.nextStrike=0; game.hero.holdAtk=0;
  }
}
addEventListener('blur',loseFocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();});
addEventListener('pagehide',persist);
// trilha: escolhe a faixa pela cena; na luta, a camada de tambores acompanha a presença de inimigos
function musicTick() {
  const M = window.RoninMusica; if (!M || !AC) return;
  let name = 'titulo', inten = 1;
  if (scene === village || (scene === lodge && lodge.origin === village)) name = 'vila';
  else if (scene === stageScene && game) {
    const b = game.bossRef;
    name = b && !b.dead ? 'chefe' : game.stage.endless || game.stage.id > 3 ? 'batalha2' : 'batalha1';
    inten = game.enemies.some((e) => !e.dead) ? 1 : 0.25;
  } else if (scene === resultScene) name = 'vitoria';
  else if (scene === overScene) name = 'derrota';
  M.play(name); M.intensity(inten);
  M.set(!save.mute && save.music !== false, scene === stageScene && (stageScene.paused || game.pick || game.talk) ? 0.45 : 1);
}
function step() {
  if (!isReady()) return;
  padPoll();
  scene.update();
  musicTick();
  for (const k in KP) delete KP[k];
}
function render() {
  ctx.setTransform(PIX, 0, 0, PIX, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#07070f'; ctx.fillRect(0, 0, CW, CH);
  if (!isReady()) { text('Carregando…', CW / 2, CH / 2, 14, '#fff'); return; }
  portMap = null;
  if (scene.full) scene.draw();
  else if (scene.menu) {
    coverBackdrop(scene.bg());
    MENUBG = true;
    if (PORT && scene.port) drawPort(scene, scene.port());
    else { ctx.save(); ctx.translate(OX, viewY()); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); scene.draw(); ctx.restore(); }
    MENUBG = false;
  }
  else {
    const vy = viewY();
    if (vy > 0 && vy !== OY || (PORT && scene !== stageScene)) { // menus em pé: cenário cobre a tela inteira
      const cs = CH / H; ctx.save(); ctx.translate((CW - W * cs) / 2, 0); ctx.scale(cs, cs);
      drawBackdrop(game ? camX : 0, 'rgba(10,8,30,.5)', game && game.stage.bg); ctx.restore();
      ctx.fillStyle = 'rgba(5,5,18,.72)'; ctx.fillRect(0, 0, CW, CH);
    }
    if (PORT && scene === village) drawPort(scene, scene.port());
    else { ctx.save(); ctx.translate(OX, vy); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); scene.draw(); ctx.restore(); }
    if (OX > 0) { // bordas laterais: continua o cenário escurecido
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(OX - 1, 0, 1, CH); ctx.fillRect(OX + W, 0, 1, CH);
    }
    // em pé, a pausa e a derrota ganham um painel ampliado sobre a tela toda
    if (PORT && ((scene === stageScene && stageScene.paused) || (scene === overScene && overScene.t >= 40))) {
      ctx.fillStyle = 'rgba(4,3,14,.82)'; ctx.fillRect(0, 0, CW, CH);
      stageScene.moves && scene === stageScene ? drawPort(movesView, movesView.port()) : drawPort(scene, scene === stageScene ? [[[184, 16, 272, 234]]] : [[[160, 108, 320, 170]]]);
    }
    else if (PORT && scene === stageScene && game.talk) {
      ctx.fillStyle = 'rgba(4,3,14,.8)'; ctx.fillRect(0, 0, CW, CH); drawPort(talkView, talkView.port());
    }
    else if (PORT && scene === stageScene && game.pick) {
      ctx.fillStyle = 'rgba(4,3,14,.86)'; ctx.fillRect(0, 0, CW, CH); drawPort(pickView, pickView.port());
    }
    else if (scene === stageScene || scene === overScene) {
      if (PORT) drawPortraitHUD();
      if (touchMode && scene === stageScene && !stageScene.paused && !game.pick && !game.talk) drawTouch();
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
  get poses(){return poses;},get game() { return game; }, get scene() { return scene; }, get projs() { return projs; }, K, KP, STAGES, ENDLESS, HEROES, ETYPES,
  step(n = 1) { for (let i = 0; i < n; i++) step(); render(); },
  tick(n = 1) { for (let i = 0; i < n; i++) step(); }, // avança sem desenhar (testes)
  start(i, diff = 'normal') { newGame(i === 99 ? ENDLESS : STAGES[i], diff); setScene(stageScene); },
  scenes: { village,lodge,evolutionScene,titleScene, mapScene, stageScene, resultScene, overScene, teamScene, dojoScene, chalScene }, checkUnlocks, CHALLENGES, setScene, BOONS, FIN, ARROW, moveList, AFFIX, TIPS, SIG, OBJ, saveCode, readCode, useCode, get padMode() { return padMode; }, kn, startTalk, startObj, get warns() { return warns; }, get hazards() { return hazards; }, makeElite, openPick, takeBoon, addKeg, get props() { return props; }, Enemy, Item, Proj, save, get slowmo() { return slowmo; },
  // coordenadas do jogo (640×360) → canvas, já considerando os blocos ampliados dos menus em pé
  toCanvas(x, y) { const m = (portMap || []).find((m) => x >= m.sx && x < m.sx + m.sw && y >= m.sy && y < m.sy + m.sh); return m ? [m.dx + (x - m.sx) * m.s, m.dy + (y - m.sy) * m.s] : [x + OX, y + viewY()]; },
  ready: () => isReady(), get monstros() { return monstros; }, audio: () => ({ ctx: !!AC, loaded: Object.keys(BUF).length, total: Object.values(SFXF).flat().length, plays: Object.assign({}, playCount) }), music: () => window.RoninMusica && window.RoninMusica.state(), layout: () => ({ CW, CH, OX, OY, PIX, PORT, TB, STICK }),
};
})();
