// Ronin do Véu — núcleo: tela, entrada, assets, áudio, save.
'use strict';
const G = window.G = {};

G.W = 384;
G.H = 216;
G.GROUND = 168;
G.FPS = 60;

// ------------------------------------------------------------ utilidades
G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
G.rand = (a, b) => a + Math.random() * (b - a);
G.irand = (a, b) => Math.floor(G.rand(a, b + 1));
G.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
G.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ----------------------------------------------------------------- tela
G.initCanvas = function () {
  const c = document.getElementById('game');
  c.width = G.W;
  c.height = G.H;
  G.canvas = c;
  G.ctx = c.getContext('2d');
  G.ctx.imageSmoothingEnabled = false;
  const fit = () => {
    const k = Math.min(innerWidth / G.W, innerHeight / G.H);
    // PC: escala inteira (pixel art nítida); celular: ocupa a tela toda
    const s = k >= 1 && !G.isMobile && k - Math.floor(k) < 0.5 ? Math.floor(k) : k;
    for (const el of [c, document.getElementById('world')]) {
      el.style.width = G.W * s + 'px';
      el.style.height = G.H * s + 'px';
    }
  };
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 250));
  fit();
};

// --------------------------------------------------------------- entrada
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'attack', KeyJ: 'attack', KeyX: 'jump', KeyK: 'jump',
  KeyC: 'special', KeyL: 'special', KeyV: 'support', KeyI: 'support',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyU: 'dash',
  Space: 'awaken', KeyO: 'awaken', KeyF: 'partner', KeyP: 'partner',
  Enter: 'start', Escape: 'back', Backspace: 'back', Tab: 'tab', KeyQ: 'prev', KeyE: 'next',
};
G.input = { down: {}, pressed: {}, _raw: {} };
G.initInput = function () {
  addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (!G.input._raw[k]) G.input._queue = (G.input._queue || []).concat(k);
    G.input._raw[k] = true;
    G.audio.unlock();
  });
  addEventListener('keyup', (e) => {
    const k = KEYMAP[e.code];
    if (k) G.input._raw[k] = false;
  });
  addEventListener('pointerdown', () => G.audio.unlock());
};
const PAD = { 0: 'jump', 1: 'dash', 2: 'attack', 3: 'special', 4: 'awaken', 5: 'support',
  6: 'partner', 7: 'partner', 9: 'start', 8: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
G.pollInput = function () {
  const inp = G.input;
  const now = Object.assign({}, inp._raw);
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    for (const [i, name] of Object.entries(PAD)) if (p.buttons[i] && p.buttons[i].pressed) now[name] = true;
    if (p.axes[0] < -0.4) now.left = true;
    if (p.axes[0] > 0.4) now.right = true;
    if (p.axes[1] < -0.5) now.up = true;
    if (p.axes[1] > 0.5) now.down = true;
  }
  inp.pressed = {};
  for (const k of Object.keys(now)) if (now[k] && !inp.down[k]) inp.pressed[k] = true;
  for (const k of inp._queue || []) inp.pressed[k] = true; // toques muito rápidos
  inp._queue = [];
  inp.down = now;
};
G.hit = (k) => !!G.input.pressed[k];
G.held = (k) => !!G.input.down[k];
G.confirm = () => G.hit('attack') || G.hit('start');
G.cancel = () => G.hit('back') || G.hit('jump');

// ---------------------------------------------------------------- assets
G.img = {};
G.loadAssets = function (done) {
  const names = Object.keys(window.IMAGES);
  let left = names.length;
  for (const n of names) {
    const im = new Image();
    im.onload = im.onerror = () => { if (--left === 0) done(); };
    im.src = window.IMAGES[n];
    G.img[n] = im;
  }
};

// Animação a partir do atlas.
G.Anim = class {
  constructor(sheet) {
    this.sheet = sheet;
    this.meta = ATLAS.sheets[sheet];
    this.name = null;
    this.t = 0;
    this.frame = 0;
    this.done = false;
  }
  play(name, restart) {
    if (this.name === name && !restart) return;
    this.name = name;
    this.t = 0;
    this.frame = 0;
    this.done = false;
  }
  update(dt) {
    const a = this.meta.anims[this.name];
    this.t += dt * a.fps;
    let f = Math.floor(this.t);
    if (f >= a.n) {
      if (this.loop !== undefined ? this.loop : a.loop) f %= a.n;
      else { f = a.n - 1; this.done = true; }
    }
    this.frame = f;
  }
  draw(ctx, x, y, flip, alpha) {
    const m = this.meta;
    const a = m.anims[this.name];
    const [w, h] = m.cell;
    const [ox, oy] = m.origin;
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    x = Math.round(x);
    y = Math.round(y);
    if (flip) {
      ctx.translate(x, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(G.img[this.sheet], this.frame * w, a.row * h, w, h, -ox, y - oy, w, h);
    } else {
      ctx.drawImage(G.img[this.sheet], this.frame * w, a.row * h, w, h, x - ox, y - oy, w, h);
    }
    ctx.restore();
  }
};

G.drawSigil = function (ctx, key, x, y) {
  const i = ATLAS.sigilOrder.indexOf(key);
  ctx.drawImage(G.img.sigils, i * 16, 0, 16, 16, Math.round(x), Math.round(y), 16, 16);
};

// ------------------------------------------------------------------ texto
G.FONT = '"Press Start 2P", monospace';
G.text = function (ctx, s, x, y, opt = {}) {
  const size = opt.size || 8;
  if (opt.maxW) {
    ctx.save();
    ctx.font = `${size}px ${G.FONT}`;
    const lines = [];
    let cur = '';
    for (const w of String(s).split(' ')) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > opt.maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    ctx.restore();
    const o = Object.assign({}, opt, { maxW: 0 });
    lines.forEach((l, i) => G.text(ctx, l, x, y + i * (size + 4), o));
    return lines.length;
  }
  ctx.save();
  ctx.font = `${size}px ${G.FONT}`;
  ctx.textAlign = opt.align || 'left';
  ctx.textBaseline = 'top';
  if (opt.fit) { // espreme na horizontal para caber
    const w = ctx.measureText(s).width;
    if (w > opt.fit) { ctx.translate(Math.round(x), Math.round(y)); ctx.scale(opt.fit / w, 1); x = 0; y = 0; }
  }
  if (opt.shadow !== false) {
    ctx.fillStyle = opt.shadowColor || '#120e1c';
    ctx.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
  }
  ctx.fillStyle = opt.color || '#f6f1e7';
  ctx.fillText(s, Math.round(x), Math.round(y));
  ctx.restore();
};

// estrelas de selo desenhadas em pixel (5x5)
const STAR = ['..#..', '.###.', '#####', '.###.', '#.#.#'];
G.stars = function (ctx, x, y, n, max = 5) {
  for (let i = 0; i < max; i++) {
    ctx.fillStyle = i < n ? '#f2c040' : '#4a3e6c';
    STAR.forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '#') ctx.fillRect(x + i * 6 + c, y + r, 1, 1); });
  }
};

G.panel = function (ctx, x, y, w, h, opt = {}) {
  ctx.fillStyle = '#120e1c';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = opt.fill || '#2a2040';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = opt.border || '#c8a050';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
};

G.bar = function (ctx, x, y, w, h, v, max, col, back = '#120e1c') {
  ctx.fillStyle = back;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#3a2f4a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col;
  ctx.fillRect(x, y, Math.round(w * G.clamp(v / max, 0, 1)), h);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, Math.round(w * G.clamp(v / max, 0, 1)), 1);
};

// ------------------------------------------------------------------- áudio
// Efeitos e trilha são sintetizados em tempo real (WebAudio); as melodias
// são sequências escritas à mão em data.js.
G.audio = {
  ctx: null, master: null, music: null, musicOn: true, sfxOn: true,
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    if (this._pending) this.playMusic(this._pending);
  },
  tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0) {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.3, hp = 800) {
    if (!this.ctx || !this.sfxOn) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start();
  },
  sfx(name) {
    const S = {
      swing: () => this.noise(0.08, 0.18, 2500),
      hit: () => { this.noise(0.06, 0.3, 600); this.tone(180, 0.08, 'square', 0.15, -80); },
      heavy: () => { this.noise(0.14, 0.4, 300); this.tone(110, 0.15, 'sawtooth', 0.2, -60); },
      jump: () => this.tone(320, 0.12, 'square', 0.12, 260),
      dash: () => this.noise(0.12, 0.2, 1500),
      coin: () => { this.tone(988, 0.06, 'square', 0.12); this.tone(1319, 0.12, 'square', 0.12, 0, 0.06); },
      orb: () => this.tone(660, 0.1, 'triangle', 0.2, 440),
      hurt: () => this.tone(220, 0.18, 'sawtooth', 0.22, -140),
      special: () => { this.tone(440, 0.25, 'sawtooth', 0.16, 440); this.noise(0.2, 0.2, 1200); },
      support: () => { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.18, 0, i * 0.05)); },
      awaken: () => { [262, 392, 523, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'sawtooth', 0.14, 0, i * 0.07)); },
      select: () => this.tone(880, 0.05, 'square', 0.1),
      confirm: () => { this.tone(660, 0.06, 'square', 0.12); this.tone(990, 0.1, 'square', 0.12, 0, 0.06); },
      deny: () => this.tone(150, 0.12, 'square', 0.15),
      levelup: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.14, 'square', 0.13, 0, i * 0.08)); },
      roar: () => { this.tone(90, 0.6, 'sawtooth', 0.3, -40); this.noise(0.5, 0.25, 200); },
      stomp: () => { this.tone(60, 0.3, 'sine', 0.5, -30); this.noise(0.25, 0.4, 100); },
      kill: () => { this.tone(500, 0.08, 'square', 0.12, -300); this.noise(0.1, 0.15, 900); },
      shoot: () => this.tone(700, 0.12, 'triangle', 0.12, -400),
      roulette: () => this.tone(1200, 0.03, 'square', 0.06),
    };
    if (S[name]) S[name]();
  },
  playMusic(song) {
    if (!this.ctx) { this._pending = song; return; }
    this.stopMusic();
    if (!this.musicOn || !song) return;
    const ctx = this.ctx;
    const step = 60 / song.bpm / 2; // colcheias
    const len = song.lead.length;
    let i = 0;
    let next = ctx.currentTime + 0.05;
    const note = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const tick = () => {
      while (next < ctx.currentTime + 0.25) {
        const l = song.lead[i % len];
        const b = song.bass[i % song.bass.length];
        if (l) this._mnote(note(l), step * 0.9, song.leadType || 'square', 0.06, next);
        if (b) this._mnote(note(b), step * 0.95, 'triangle', 0.12, next);
        if (song.drum && song.drum[i % song.drum.length]) this._mdrum(song.drum[i % song.drum.length], next);
        next += step;
        i++;
      }
    };
    this.music = setInterval(tick, 60);
    tick();
  },
  _mnote(f, d, type, v, t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + d);
  },
  _mdrum(kind, t) {
    if (kind === 1) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.15);
    } else {
      const n = Math.floor(this.ctx.sampleRate * 0.05);
      const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n);
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = kind === 2 ? 0.08 : 0.15;
      s.connect(g);
      g.connect(this.master);
      s.start(t);
    }
  },
  stopMusic() {
    if (this.music) clearInterval(this.music);
    this.music = null;
  },
};

// --------------------------------------------------------------------- save
G.SAVE_KEY = 'ronin-do-veu-save-v1';
G.save = function () {
  try { localStorage.setItem(G.SAVE_KEY, JSON.stringify(G.state)); } catch (e) { /* sem storage */ }
};
G.load = function () {
  try {
    const s = localStorage.getItem(G.SAVE_KEY);
    return s ? JSON.parse(s) : null;
  } catch (e) { return null; }
};
