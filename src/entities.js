// Ronin do Véu — entidades de jogo.
'use strict';

// ------------------------------------------------------------- atributos
G.expNext = (lv) => 20 + lv * lv * 6;

G.boardLinks = function (board) {
  const found = [];
  const at = (r, c) => (r >= 0 && r < 3 && c >= 0 && c < 3 ? board[r * 3 + c] : null);
  for (const L of G.LINKS) {
    let ok = false;
    for (let r = 0; r < 3 && !ok; r++) {
      for (let c = 0; c < 3 && !ok; c++) {
        const s = at(r, c);
        if (s !== L.a && s !== L.b) continue;
        const want = s === L.a ? L.b : L.a;
        if (at(r, c + 1) === want || at(r + 1, c) === want) ok = true;
      }
    }
    if (ok) found.push(L);
  }
  return found;
};

// Bordas: [cima, direita, baixo, esquerda]. O centro usa as cores do herói.
G.cellColors = function (board, i, heroKey) {
  const k = board[i];
  if (!k) return null;
  return k === 'HERO' ? G.HEROES[heroKey].core : G.SIGILS[k].colors;
};
G.colorLinks = function (board, heroKey) {
  const count = {};
  const pairs = [];
  for (let i = 0; i < 9; i++) {
    const a = G.cellColors(board, i, heroKey);
    if (!a) continue;
    if (i % 3 < 2) { const b = G.cellColors(board, i + 1, heroKey); if (b && a[1] === b[3]) { count[a[1]] = (count[a[1]] || 0) + 1; pairs.push([i, i + 1, a[1]]); } }
    if (i < 6) { const b = G.cellColors(board, i + 3, heroKey); if (b && a[2] === b[0]) { count[a[2]] = (count[a[2]] || 0) + 1; pairs.push([i, i + 3, a[2]]); } }
  }
  return { count, pairs };
};

G.calcStats = function (state, key) {
  const H = G.HEROES[key];
  const lv = state.heroes[key].lv;
  const st = {
    hp: Math.round(H.hp * (1 + 0.09 * (lv - 1))),
    sp: Math.round(H.sp * (1 + 0.03 * (lv - 1))),
    atk: Math.round(H.atk * (1 + 0.08 * (lv - 1))),
    esp: Math.round(H.esp * (1 + 0.08 * (lv - 1))),
    def: Math.round(H.def * (1 + 0.06 * (lv - 1))),
    crit: 5, gold: 0, exp: 0, specMul: 0, auraMul: 0, regen: 0, spRegen: 0, poise: 0, cdMul: 0,
  };
  for (const s of state.board) {
    if (!s || s === 'HERO') continue;
    const S = G.SIGILS[s];
    st[S.stat] += S.per * (state.owned[s] || 1);
  }
  for (const L of G.boardLinks(state.board)) {
    for (const [k, v] of Object.entries(L.fx)) st[k] = (st[k] || 0) + v;
  }
  const cl = G.colorLinks(state.board, key);
  for (const [c, n] of Object.entries(cl.count)) {
    const stat = G.COLORS[c].stat;
    st[stat] = Math.round(st[stat] * (1 + 0.05 * n));
  }
  // sinergia de dupla (só para o herói em campo)
  if (state === G.state && key === state.hero && G.partnerOf) {
    const syn = G.synergy(key, G.partnerOf());
    if (syn) for (const [k, v] of Object.entries(syn.fx)) st[k] = v < 1 ? Math.round(st[k] * (1 + v)) : (st[k] || 0) + v;
  }
  return st;
};

G.calcDamage = function (atk, mult, def, critChance) {
  let d = atk * mult * G.rand(0.9, 1.1) - def * 0.5;
  const crit = Math.random() * 100 < (critChance || 0);
  if (crit) d *= 1.6;
  return { dmg: Math.max(1, Math.round(d)), crit };
};

// --------------------------------------------------------------- efeitos
G.FX = class {
  constructor(sheet, x, y, opt = {}) {
    this.anim = new G.Anim(sheet);
    this.anim.play('play');
    this.anim.loop = false;
    this.x = x; this.y = y;
    this.flip = !!opt.flip;
    this.vx = opt.vx || 0; this.vy = opt.vy || 0;
    this.life = opt.life || 0;
    this.alpha = opt.alpha;
    this.dead = false;
    this.layer = opt.layer || 1;
  }
  update(dt) {
    this.anim.update(dt);
    this.x += this.vx; this.y += this.vy;
    if (this.life) { if (--this.life <= 0) this.dead = true; }
    else if (this.anim.done) this.dead = true;
  }
  draw(ctx, R) { R.sprite(this, this.anim, this.x, this.y, this.flip, { unlit: true, z: 6, alpha: this.alpha }); }
};

G.Popup = class {
  constructor(text, x, y, color, size) {
    Object.assign(this, { text, x, y, color: color || '#f6f1e7', size: size || 8, t: 0, dead: false, layer: 2 });
  }
  update() { this.t++; this.y -= this.t < 20 ? 0.8 : 0.1; if (this.t > 45) this.dead = true; }
  draw(ctx, R) {
    const p = R.project(this.x, this.y);
    G.text(ctx, this.text, p.x, p.y, { color: this.color, size: this.size, align: 'center' });
  }
};

G.Ring = class { // onda de choque / brilho circular
  constructor(x, y, color, max, speed) {
    Object.assign(this, { x, y, color, r: 2, max: max || 40, speed: speed || 3, dead: false, layer: 1 });
  }
  update() { this.r += this.speed; if (this.r > this.max) this.dead = true; }
  draw(ctx, R) { R.ring(this.x, this.y, this.r, this.color, 1 - this.r / this.max); }
};

G.Pillar = class { // pilar de luz (suporte / despertar)
  constructor(x, color, life, w) {
    Object.assign(this, { x, color, life: life || 30, t: 0, w: w || 18, dead: false, layer: 0 });
  }
  update() { if (++this.t > this.life) this.dead = true; }
  draw(ctx, R) {
    const k = 1 - this.t / this.life;
    const w = this.w * (0.4 + 0.6 * Math.sin(Math.min(1, this.t / 6) * Math.PI / 2)) * k + 2;
    R.pillar(this.x, w, this.color, 0.75 * k + 0.1);
  }
};

// --------------------------------------------------------------- coletáveis
G.Pickup = class {
  constructor(kind, x, y, value) {
    this.kind = kind; // coin | orb | heart
    this.x = x; this.y = y; this.value = value;
    this.vx = G.rand(-1.2, 1.2); this.vy = G.rand(-3.5, -2);
    this.t = 0; this.dead = false;
    this.anim = new G.Anim(kind === 'coin' ? 'coin' : kind === 'orb' ? 'orb' : 'heart');
    this.anim.play('play');
  }
  update(dt, scene) {
    this.t++;
    this.anim.update(dt);
    this.vy += 0.2; this.x += this.vx; this.y += this.vy;
    if (this.y > G.GROUND - 2) { this.y = G.GROUND - 2; this.vy *= -0.4; this.vx *= 0.7; }
    const p = scene.player;
    const dx = p.x - this.x, dy = (p.y - 14) - this.y;
    const d = Math.hypot(dx, dy);
    if (this.t > 20 && d < 50) { this.x += dx / d * 2.5; this.y += dy / d * 2.5; }
    if (this.t > 15 && d < 12) { scene.collect(this); this.dead = true; }
    if (this.t > 720) this.dead = true;
  }
  draw(ctx, R) {
    R.sprite(this, this.anim, this.x, this.y, false, { unlit: true, z: 4, hidden: this.t > 600 && this.t % 8 < 4 });
  }
};

// --------------------------------------------------------------- projéteis
G.Shot = class {
  // dono: 'player' ou 'enemy'
  constructor(o) {
    Object.assign(this, { vx: 0, vy: 0, w: 14, h: 12, life: 90, pierce: false, hits: new Set(),
      launch: 0, kb: 2, dead: false, sheet: null, color: null, grav: 0 }, o);
    if (this.sheet) { this.anim = new G.Anim(this.sheet); this.anim.play('play'); this.anim.loop = true; }
  }
  box() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }
  update(dt, scene) {
    this.x += this.vx; this.y += this.vy; this.vy += this.grav;
    if (this.boomerang && this.life === this.boomerang) { this.vx = -this.vx; this.vy = -this.vy; this.hits = new Set(); }
    if (this.anim) this.anim.update(dt);
    if (--this.life <= 0) this.dead = true;
    if (this.owner === 'player') {
      for (const e of scene.enemies) {
        if (e.dead || e.dying || this.hits.has(e)) continue;
        if (G.overlap(this.box(), e.hurtbox())) {
          this.hits.add(e);
          scene.damageEnemy(e, this.mult, { partner: this.partner, kb: this.kb * Math.sign(this.vx || 1), launch: this.launch, special: true, x: this.x, y: this.y });
          if (this.onHit) this.onHit(e, scene);
          if (!this.pierce) { this.dead = true; break; }
        }
      }
    } else if (!this.dead) {
      const p = scene.player;
      if (G.overlap(this.box(), p.hurtbox())) {
        if (scene.hurtPlayer(this.dmg, Math.sign(this.vx || 1))) this.dead = true;
      }
      if (this.y > G.GROUND) { this.dead = true; scene.fx.push(new G.FX('spark', this.x, this.y - 4)); }
    }
  }
  draw(ctx, R) {
    if (this.anim) R.sprite(this, this.anim, this.x, this.y + this.anim.meta.origin[1] - this.anim.meta.cell[1] / 2, this.vx < 0, { unlit: true, z: 5 });
    if (this.color) R.box(this.x, this.y, this.w, this.h, this.color, 0.45 * Math.min(1, this.life / 15));
  }
};

// ------------------------------------------------------------------ jogador
G.Player = class {
  constructor(scene, key) {
    this.scene = scene;
    this.key = key;
    this.H = G.HEROES[key];
    this.st = G.calcStats(G.state, key);
    this.anim = new G.Anim(this.H.sheet);
    this.anim.play('idle');
    this.x = 60; this.y = G.GROUND; this.vx = 0; this.vy = 0;
    this.face = 1; this.ground = true;
    this.hp = this.st.hp; this.sp = this.st.sp;
    this.aura = 0; this.awakenT = 0;
    this.state = 'idle'; this.stateT = 0;
    this.combo = 0; this.queued = false;
    this.inv = 0; this.dashCd = 0; this.airDashed = false;
    this.supportCd = [0, 0, 0];
    this.jumps = 0;
    this.shieldT = 0;
    this.attackHits = new Set();
    this.dmgTaken = 0;
    this.partner = G.partnerOf ? G.partnerOf() : null;
    this.pmeter = 0; // golpe em dupla: enche batendo e apanhando
  }
  gainPartner(n) { if (this.partner && !this.scene.partnerActive) this.pmeter = Math.min(100, this.pmeter + n); }
  get atk() { return this.st.atk * (this.awakenT > 0 ? 1.5 : 1); }
  hurtbox() { return { x: this.x - 6, y: this.y - 26, w: 12, h: 26 }; }
  set(state, anim) {
    this.state = state; this.stateT = 0;
    if (anim) this.anim.play(anim, true);
    this.attackHits = new Set();
  }
  supports() { return G.state.board.slice(0, 3); }
  supportMax(key) { return Math.round(G.SIGILS[key].cd * 60 * (1 - Math.min(0.6, this.st.cdMul))); }

  update(dt) {
    const sc = this.scene;
    this.stateT++;
    if (this.inv > 0) this.inv--;
    if (this.dashCd > 0) this.dashCd--;
    for (let i = 0; i < 3; i++) if (this.supportCd[i] > 0) this.supportCd[i]--;
    if (this.shieldT > 0) this.shieldT--;
    // regeneração
    const spRate = 0.035 * (1 + this.st.spRegen);
    this.sp = Math.min(this.st.sp, this.sp + spRate);
    if (this.st.regen && sc.t % 60 === 0) this.hp = Math.min(this.st.hp, this.hp + Math.ceil(this.st.hp * 0.01));
    if (this.awakenT > 0) {
      this.awakenT--;
      this.aura = this.awakenT / 6;
      this.sp = this.st.sp; // SP infinito durante o despertar
      if (sc.t % 5 === 0) sc.fx.push(new G.FX('dust', this.x + G.rand(-8, 8), this.y - G.rand(0, 20), { vy: -0.6, alpha: 0.6 }));
    }

    const L = G.held('left'), R = G.held('right');
    const free = ['idle', 'run', 'air'].includes(this.state);
    const speed = this.H.speed * (this.awakenT > 0 ? 1.2 : 1);

    if (this.state === 'ko') {
      this.vx *= 0.9;
    } else if (this.state === 'hurt') {
      this.vx *= 0.85;
      if (!this.ground && this.stateT > 6 && G.hit('jump')) {
        // recuperação no ar
        this.set('air', 'jump'); this.vy = -3; this.inv = Math.max(this.inv, 24); this.jumps = 1;
        this.scene.fx.push(new G.Ring(this.x, this.y - 12, '#ffffff', 24, 2));
        G.audio.sfx('jump');
      }
      if (this.stateT > 18 && this.ground) this.set('idle', 'idle');
    } else if (free) {
      this.vx = (R - L) * speed;
      if (R && !L) this.face = 1;
      if (L && !R) this.face = -1;
      if (this.ground && this.y < G.GROUND - 1 && G.held('down') && G.hit('jump')) {
        this.dropT = 14; this.ground = false; this.y += 1; // desce da plataforma
      } else if (G.hit('jump') && (this.ground || this.jumps < 2)) {
        const second = !this.ground;
        this.vy = -this.H.jump * (second ? 0.88 : 1); this.ground = false; this.jumps = second ? 2 : 1;
        G.audio.sfx('jump');
        sc.fx.push(second ? new G.Ring(this.x, this.y, '#c9c2d6', 16, 1.5) : new G.FX('dust', this.x, this.y - 2));
        if (second) this.anim.play('jump', true);
      }
      if (G.hit('attack')) this.startAttack();
      else if (G.hit('special')) this.startSpecial();
      else if (G.hit('dash')) this.startDash();
      else if (G.hit('support')) this.callSupport();
      else if (G.hit('awaken')) this.startAwaken();
      else if (G.hit('partner')) this.callPartner();
      if (this.state === 'idle' || this.state === 'run' || this.state === 'air') {
        if (!this.ground) this.anim.play(this.vy < 0 ? 'jump' : 'fall');
        else if (this.vx) { this.state = 'run'; this.anim.play('run'); }
        else { this.state = 'idle'; this.anim.play('idle'); }
        // planar (Mika)
        if (this.H.glide && !this.ground && this.vy > 0.6 && G.held('jump')) this.vy = 0.6;
      }
    } else if (this.state === 'atk') {
      this.updateAttack();
    } else if (this.state === 'airatk') {
      this.vx = (R - L) * speed * 0.8;
      this.hitbox(this.stateT >= 3 && this.stateT <= 16, 0.95, 30, 56, -30, 1.5, 0); // desce até o chão: pega quem está embaixo
      if (this.ground || this.anim.done && this.stateT > 18) this.set(this.ground ? 'idle' : 'air', this.ground ? 'idle' : 'fall');
    } else if (this.state === 'launch' || this.state === 'sweep' || this.state === 'airup' || this.state === 'meteor') {
      this.updateDirAttack();
    } else if (this.state === 'spup') {
      this.updateSpUp();
    } else if (this.state === 'spdown') {
      this.updateSpDown();
    } else if (this.state === 'spdive') {
      this.updateDive();
    } else if (this.state === 'tech') {
      if (this.tech.update(this, this.stateT, this.techData)) this.set(this.ground ? 'idle' : 'air', this.ground ? 'idle' : 'fall');
    } else if (this.state === 'dash' && this.dashDir !== 'h') {
      // passo relâmpago vertical (↑ ou ↓ + dash)
      if (this.dashDir === 'up') { this.vy = this.stateT < 8 ? -5.5 : this.vy; this.vx = this.face * 1.2; }
      else { this.vy = 8; this.vx = this.face * 0.6; }
      if (this.stateT % 2 === 0) sc.fx.push(new G.FX('dust', this.x, this.y - 10, { alpha: 0.6 }));
      if (this.stateT > 10 || (this.dashDir === 'down' && this.ground)) this.set(this.ground ? 'idle' : 'air', this.ground ? 'idle' : 'fall');
    } else if (this.state === 'dash') {
      const len = this.H.airDash ? 16 : 12;
      this.vx = this.face * (this.H.airDash ? 5.2 : 4.4);
      if (!this.ground) this.vy = Math.min(this.vy, 0.2);
      if (this.stateT % 3 === 0) sc.fx.push(new G.FX('dust', this.x - this.face * 6, this.y - 4, { alpha: 0.7 }));
      if (this.H.shadowDash) { // ninja: atravessa cortando e deixa sombras
        this.hitbox(true, 0.55, 22, 26, -26, 1, -1);
        if (this.stateT % 2 === 0) G.VFX.energySmoke(this.x - this.face * 8, this.y - 6, 0x9a5aff, 1, 8);
      }
      if (this.stateT > len) this.set(this.ground ? 'idle' : 'air', this.ground ? 'idle' : 'fall');
    } else if (this.state === 'call' || this.state === 'awaken') {
      this.vx = 0;
      if (this.anim.done && this.stateT > 20) this.set('idle', 'idle');
    }

    // física (chão com buracos e plataformas de mão única)
    this.vy += 0.28;
    if (this.state === 'dash' && this.dashDir === 'h' && this.H.airDash && !this.ground) this.vy = Math.min(this.vy, 0);
    if (this.dropT > 0) this.dropT--;
    const px = this.x, py = this.y;
    this.x += this.vx;
    this.y += this.vy;
    // dentro de um buraco: as paredes seguram o herói
    if (this.y > G.GROUND + 1 && sc.pitAt) {
      const pit = sc.pitAt(px);
      if (pit) this.x = G.clamp(this.x, pit[0] + 4, pit[1] - 4);
    }
    const floor = sc.supportY ? sc.supportY(this.x, py, this.dropT > 0) : G.GROUND;
    if (floor === Infinity && this.y > G.GROUND + 70) { this.fallOut(); return; }
    if (this.y >= floor && this.vy >= 0) {
      if (!this.ground && this.vy > 2) sc.fx.push(new G.FX('dust', this.x, floor - 2));
      this.y = floor; this.vy = 0;
      if (floor === G.GROUND && !(sc.pitAt && sc.pitAt(this.x, -40))) this.safeX = this.x;
      if (!this.ground) {
        this.ground = true; this.airDashed = false; this.jumps = 0;
        if (this.state === 'air') this.set('idle', 'idle');
        if (this.state === 'spdive') this.diveLand();
      }
    } else this.ground = false;
    this.x = G.clamp(this.x, sc.minX + 8, sc.maxX - 8);
    this.anim.update(dt);
    if (this.H.fast && this.state === 'atk') this.anim.update(dt * 0.6); // golpes mais rápidos
  }

  // caiu no buraco: perde um pouco de vida e volta para a beirada
  fallOut() {
    const sc = this.scene;
    sc.falls = (sc.falls || 0) + 1;
    const dmg = Math.round(this.st.hp * 0.08);
    this.hp = Math.max(1, this.hp - dmg);
    sc.popup('-' + dmg, this.x, G.GROUND - 30, '#ff6a6a', 9);
    this.x = this.safeX || 60; this.y = G.GROUND - 6; this.vx = 0; this.vy = 0; // volta quase no chão: não dá tempo de escorregar de novo pro buraco
    this.ground = false; this.jumps = 1; this.inv = Math.max(this.inv, 90);
    this.set('air', 'fall');
    sc.shake(6);
    sc.fx.push(new G.Ring(this.x, this.y - 12, '#ffffff', 24, 2));
    G.audio.sfx('hurt');
    this.anim.update(1 / 60);
  }

  // ---- ataques básicos: combo de 3 golpes
  startAttack() {
    const up = G.held('up'), down = G.held('down');
    if (!this.ground) {
      if (down) { this.set('meteor', 'air'); this.vy = 7.5; this.vx = this.face * 1.4; G.audio.sfx('swing'); return; }
      if (up) { this.set('airup', 'atk2'); this.vy = Math.min(this.vy, -1.6); G.audio.sfx('swing'); return; }
      this.set('airatk', 'air'); G.audio.sfx('swing'); return;
    }
    if (up) { this.set('launch', 'atk2'); G.audio.sfx('swing'); return; }
    if (down) { this.set('sweep', 'spdown'); G.audio.sfx('swing'); return; }
    this.combo = 0;
    this.set('atk', 'atk1');
    this.queued = false;
    G.audio.sfx('swing');
  }
  updateAttack() {
    const n = this.combo;
    const strikeFrame = n === 2 ? 2 : 1;
    const f = this.anim.frame;
    this.vx *= 0.7;
    if (this.stateT === 3) this.vx = this.face * (n === 2 ? 2.4 : 1.2);
    if (G.hit('attack')) this.queued = true;
    if (G.hit('special')) { this.startSpecial(); return; }
    if (G.hit('dash')) { this.startDash(); return; }
    const H = this.H;
    const reach = H.reach[n];
    if (f === strikeFrame && !this._swung) {
      this._swung = true;
      if (H.shockwave && n === 2) G.TL.shock(this);
      if (H.wide) this.scene.fx.push(new G.FX('slash', this.x - this.face * (reach * 0.3), this.y - 16, { flip: this.face > 0 }));
      if (H.ranged) this.shootArrows(n);
      else if (H.magic) G.TL.iceBolt(this, n);
      else this.scene.fx.push(new G.FX('slash', this.x + this.face * (reach / 2 + 2), this.y - 16, { flip: this.face < 0 }));
    }
    // altura do golpe: pega voadores baixos; o 3º golpe sobe mais (voadores médios)
    const gh = n === 2 ? 58 : 46;
    this.hitbox(f === strikeFrame, H.dmg[n], reach, gh, -gh, n === 2 ? 3.5 : 1.2, n === 2 ? -2.6 : 0);
    if (this.anim.done) {
      if (this.queued && n < 2) {
        this.combo++;
        this.queued = false;
        this._swung = false;
        this.anim.play('atk' + (this.combo + 1), true);
        this.attackHits = new Set();
        this.stateT = 0;
        G.audio.sfx('swing');
        const L = G.held('left'), R = G.held('right');
        if (R && !L) this.face = 1;
        if (L && !R) this.face = -1;
      } else if (this.stateT > 8) {
        this._swung = false;
        this.set('idle', 'idle');
      }
    }
  }
  // ---- golpes direcionais: ↑+ataque lança para cima, ↓+ataque rasteira,
  // no ar ↑+ataque corte alto e ↓+ataque golpe meteoro (crava no chão)
  dirShot(vx, vy, y, o = {}) {
    const H = this.H, f = this.face;
    const base = { owner: 'player', x: this.x + f * 10, y, vx, vy, w: 12, h: 10, life: 34, mult: 0.9, kb: 1, launch: o.launch || 0 };
    if (H.ranged) this.scene.shots.push(new G.Shot(Object.assign(base, { kind: 'arrow' })));
    else if (H.magic) this.scene.shots.push(new G.Shot(Object.assign(base, { kind: 'ice', col: 0x6ad8ff, onHit: (e) => G.TL.slow(e, 90) })));
  }
  updateDirAttack() {
    const t = this.stateT, f = this.face, H = this.H, sc = this.scene;
    const reach = H.reach[2];
    const shooter = H.ranged || H.magic;
    if (this.state === 'launch') { // lançador: joga o inimigo para o alto e dá um pulinho
      this.vx = t < 8 ? f * 1.2 : this.vx * 0.8;
      if (t === 4) { this.vy = -2.6; this.ground = false; sc.fx.push(new G.FX('slash', this.x + f * 14, this.y - 26, { flip: f < 0 })); if (shooter) this.dirShot(f * 4.2, -4.6, this.y - 20, { launch: -4 }); }
      if (t >= 4 && t <= 12) this.hitbox(true, 1.1, reach + 4, 46, -46, 0.6, -6.2);
      if (t > 10 && this.ground || t > 34) this.set(this.ground ? 'idle' : 'air', this.ground ? 'idle' : 'fall');
    } else if (this.state === 'sweep') { // rasteira: baixa, larga, derruba
      this.vx = t < 6 ? f * 2 : this.vx * 0.75;
      if (t === 5) { sc.fx.push(new G.FX('dust', this.x + f * 12, this.y - 2)); if (shooter) this.dirShot(f * 6, 0, this.y - 5); }
      if (t >= 5 && t <= 12) this.hitbox(true, 0.9, reach + 12, 14, -14, 2.4, -1.8);
      if (t > 20) this.set('idle', 'idle');
    } else if (this.state === 'airup') { // corte alto no ar
      this.vx *= 0.9;
      if (t === 3 && shooter) this.dirShot(f * 1.5, -6, this.y - 24, { launch: -3 });
      if (t >= 3 && t <= 12) { const box = { x: this.x - 18, y: this.y - 58, w: 50 + reach * 0.6, h: 80 };
        if (f < 0) box.x = this.x - box.w + 18;
        for (const e of sc.enemies) if (!e.dead && !e.dying && !this.attackHits.has(e) && G.overlap(box, e.hurtbox())) { this.attackHits.add(e); sc.damageEnemy(e, 1.0, { kb: f * 0.5, launch: -4, x: e.x, y: e.y - e.h / 2 }); } }
      if (this.ground || t > 20) this.set(this.ground ? 'idle' : 'air', this.ground ? 'idle' : 'fall');
    } else { // meteoro: desce cravando, onda ao tocar o chão
      this.vy = Math.max(this.vy, 7.5);
      if (shooter && t % 5 === 1) this.dirShot(f * 1, 6.5, this.y - 6);
      const box = { x: this.x - 14, y: this.y - 20, w: 28, h: 30 };
      for (const e of sc.enemies) if (!e.dead && !e.dying && !this.attackHits.has(e) && G.overlap(box, e.hurtbox())) { this.attackHits.add(e); sc.damageEnemy(e, 1.2, { kb: f * 0.5, launch: 3, x: e.x, y: e.y - e.h / 2 }); }
      if (t % 2 === 0) G.VFX.energySmoke(this.x, this.y - 10, parseInt(H.color.slice(1), 16), 1, 7);
      if (this.ground) {
        sc.shake(6); G.audio.sfx('stomp');
        sc.fx.push(new G.Ring(this.x, this.y, H.color, 34, 3));
        for (const e of sc.enemies) if (!e.dead && !e.dying && Math.abs(e.x - this.x) < 36 && e.y > G.GROUND - 30) sc.damageEnemy(e, 0.7, { kb: Math.sign(e.x - this.x) * 2.5, launch: -2.5 });
        this.set('idle', 'idle');
      }
    }
  }

  // arqueira: flechas no combo (o 3º golpe solta três em leque)
  shootArrows(n) {
    const sc = this.scene, f = this.face;
    const list = n === 2 ? [-0.18, 0, 0.18] : [0];
    for (const a of list) {
      sc.shots.push(new G.Shot({ owner: 'player', kind: 'arrow', x: this.x + f * 12, y: this.y - 17, vx: f * 6.2 * Math.cos(a), vy: 6.2 * Math.sin(a),
        w: 14, h: 6, life: 34, mult: this.H.dmg[n], kb: n === 2 ? 2.4 : 1, launch: n === 2 ? -1.5 : 0 }));
    }
  }
  hitbox(active, mult, w, h, oy, kb, launch) {
    if (!active) return;
    const back = this.H.wide && this.state === 'atk' ? w * 0.6 : 0; // foice: acerta atrás também
    const box = { x: this.face > 0 ? this.x - back : this.x - w, y: this.y + oy, w: w + back, h };
    for (const e of this.scene.enemies) {
      if (e.dead || e.dying || this.attackHits.has(e)) continue;
      if (G.overlap(box, e.hurtbox())) {
        this.attackHits.add(e);
        this.scene.damageEnemy(e, mult, { kb: kb * this.face, launch, x: e.x, y: e.y - e.h / 2 });
      }
    }
  }

  // ---- técnicas especiais (4 por herói, custam SP, sobem de nível com o uso)
  techLevel(slot) {
    const uses = (G.state.heroes[this.key].tech || {})[slot] || 0;
    return uses >= 40 ? 3 : uses >= 15 ? 2 : 1;
  }
  useTech(slot) {
    const h = G.state.heroes[this.key];
    h.tech = h.tech || { up: 0, down: 0, air: 0, dive: 0 };
    const before = this.techLevel(slot);
    h.tech[slot]++;
    const after = this.techLevel(slot);
    if (after > before) {
      this.scene.banner(`${G.HEROES[this.key].techs[slot]} Nv${after}!`, this.H.color);
      G.audio.sfx('levelup');
    }
    this.lvMul = [1, 1.25, 1.6][after - 1];
    this.techLv = after;
  }
  startSpecial() {
    const up = G.held('up');
    const air = !this.ground;
    const slot = air ? (up ? 'air' : 'dive') : (up ? 'up' : 'down');
    const cost = { up: 10, down: 14, air: 10, dive: 12 }[slot];
    if (this.sp < cost) { G.audio.sfx('deny'); this.scene.popup('SP!', this.x, this.y - 40, '#5ac8ff'); return; }
    this.sp -= cost;
    this.useTech(slot);
    G.audio.sfx('special');
    const tech = G.TECH && G.TECH[this.key] && slot !== 'dive' && G.TECH[this.key][slot];
    if (tech) {
      this.set('tech', slot === 'down' ? 'spdown' : 'spup');
      this.tech = tech; this.techData = {};
      if (tech.start) tech.start(this, this.techData);
      this.inv = Math.max(this.inv, 12);
      return;
    }
    if (slot === 'up' || slot === 'air') {
      this.set('spup', 'spup');
      this.vy = slot === 'air' ? -4 : this.key === 'bram' ? -3.5 : -5.4;
      this.ground = false;
    } else if (slot === 'down') this.set('spdown', 'spdown');
    else { this.set('spdive', 'air'); this.vy = 6.5; this.vx = this.face * 2; }
    this.inv = Math.max(this.inv, 10);
  }
  specMult(base) { return base * (this.st.esp / this.st.atk) * (1 + this.st.specMul) * (this.lvMul || 1); }
  updateDive() {
    this.vy = Math.max(this.vy, 6.5);
    this.hitbox(true, this.specMult(1.2), 26, 30, -26, 2, 0);
  }
  diveLand() {
    const sc = this.scene;
    sc.shake(8);
    G.audio.sfx('stomp');
    const r = this.techLv === 3 ? 70 : 46;
    sc.fx.push(new G.Ring(this.x, this.y, this.H.color, r, 4));
    for (const e of sc.enemies) {
      if (e.dead || e.dying || Math.abs(e.x - this.x) > r || e.y < G.GROUND - 30) continue;
      sc.damageEnemy(e, this.specMult(1.3), { kb: Math.sign(e.x - this.x) * 3, launch: -3, special: true });
    }
    const T = G.TECH && G.TECH[this.key];
    if (T && T.land) T.land(this);
    this.set('idle', 'idle');
  }
  updateSpUp() {
    this.vx = this.face * (this.key === 'mika' ? 1.4 : 0.8);
    const sc = this.scene;
    if (this.key === 'mika' && this.stateT % 4 === 0) sc.fx.push(new G.Ring(this.x, this.y - 12, '#8be3d3', 26, 2));
    if (this.key === 'bram' && this.stateT === 1) {
      for (let i = -1; i <= 1; i++) sc.fx.push(new G.Pillar(this.x + i * 22, '#f2a03a', 26, 12));
      sc.shake(6);
    }
    const w = this.key === 'bram' ? 70 : this.key === 'tetsu' ? 64 : 34;
    const box = { x: this.x - w / 2, y: this.y - 40, w, h: 44 };
    if (this.key === 'aiko' && this.stateT % 9 === 3) { // flechas para o alto e à frente
      const f = this.face;
      for (const a of [-0.9, -0.5]) sc.shots.push(new G.Shot({ owner: 'player', kind: 'arrow', x: this.x + f * 8, y: this.y - 20, vx: f * 5.6 * Math.cos(a), vy: 5.6 * Math.sin(a),
        w: 12, h: 8, life: 30, mult: this.specMult(0.6), kb: 1, launch: -2 }));
    }
    if (this.stateT % 8 === 1) this.attackHits = new Set();
    for (const e of sc.enemies) {
      if (e.dead || e.dying || this.attackHits.has(e)) continue;
      if (G.overlap(box, e.hurtbox())) {
        this.attackHits.add(e);
        sc.damageEnemy(e, this.specMult(1.1), { kb: this.face, launch: -4.6, special: true, x: e.x, y: e.y - 10 });
      }
    }
    if (this.stateT > 6 && this.ground) this.set('idle', 'idle');
    if (this.stateT > 50) this.set('air', 'fall');
  }
  updateSpDown() {
    const sc = this.scene;
    if (this.lungeT > 0) { // investida do lanceiro
      this.lungeT--;
      this.vx = this.face * 7;
      if (this.stateT % 4 === 0) this.attackHits = new Set();
      this.hitbox(true, this.specMult(0.9), 46, 26, -26, 3, -2.2);
      if (this.stateT % 2 === 0) sc.fx.push(new G.FX('dust', this.x - this.face * 8, this.y - 4, { alpha: 0.6 }));
    } else this.vx = 0;
    if (this.stateT === 16) {
      const f = this.face;
      if (this.key === 'ren') {
        const big = this.techLv === 3;
        sc.shots.push(new G.Shot({ owner: 'player', x: this.x + f * 18, y: this.y - 16, vx: f * 4.6, w: big ? 40 : 26, h: big ? 40 : 24,
          life: big ? 90 : 70, pierce: true, mult: this.specMult(1.7), kb: 3, sheet: 'slash' }));
        if (big) sc.shots.push(new G.Shot({ owner: 'player', x: this.x + f * 6, y: this.y - 26, vx: f * 3.8, w: 26, h: 24, life: 80, pierce: true, mult: this.specMult(1), kb: 2, sheet: 'slash' }));
      } else if (this.key === 'aiko') { // flecha perfurante gigante
        const big = this.techLv === 3;
        sc.shots.push(new G.Shot({ owner: 'player', kind: 'arrow', big: true, x: this.x + f * 14, y: this.y - 17, vx: f * 7.5, w: big ? 30 : 22, h: big ? 16 : 12,
          life: 70, pierce: true, mult: this.specMult(big ? 2.2 : 1.7), kb: 3, launch: -2 }));
        sc.shake(4);
      } else if (this.key === 'tetsu') { // investida: avança atravessando os inimigos
        this.vx = f * 7; this.lungeT = 14;
        sc.shake(5);
      } else if (this.key === 'mika') {
        for (let i = 0; i < (this.techLv === 3 ? 5 : 3); i++) {
          sc.shots.push(new G.Shot({ owner: 'player', x: this.x + f * 14, y: this.y - 8 - i * 8, vx: f * (4 + i * 0.6),
            vy: (i - 1) * 0.3, w: 18, h: 10, life: 60, pierce: true, mult: this.specMult(0.8), kb: 2, sheet: 'slash' }));
        }
      } else {
        sc.shake(8);
        G.audio.sfx('stomp');
        for (const dir of [-1, 1]) {
          for (let i = 0; i < (this.techLv === 3 ? 8 : 5); i++) {
            sc.shots.push(new G.Shot({ owner: 'player', x: this.x + dir * (20 + i * 22), y: this.y - 8, vx: 0, w: 22, h: 18,
              life: 10 + i * 5, pierce: true, mult: this.specMult(1.4), kb: 3 * dir, launch: -3, sheet: 'dust' }));
          }
        }
        sc.fx.push(new G.Ring(this.x, this.y, '#f2a03a', 70, 4));
      }
    }
    if (this.anim.done && this.stateT > 30) this.set('idle', 'idle');
  }

  startDash() {
    if (this.dashCd > 0) return;
    this.dashDir = G.held('up') ? 'up' : (G.held('down') && !this.ground) ? 'down' : 'h';
    if (!this.ground && this.dashDir === 'h' && (!this.H.airDash || this.airDashed)) return;
    if (!this.ground && this.dashDir === 'h') this.airDashed = true;
    const L = G.held('left'), R = G.held('right');
    if (R && !L) this.face = 1;
    if (L && !R) this.face = -1;
    this.set('dash', this.dashDir === 'h' ? 'dash' : this.dashDir === 'up' ? 'jump' : 'fall');
    if (this.dashDir === 'up') this.ground = false;
    this.inv = Math.max(this.inv, 14);
    this.dashCd = 24;
    G.audio.sfx('dash');
  }

  // ---- suportes: V, ↑+V e ↓+V usam os 3 selos da linha de cima do tabuleiro
  callSupport() {
    const slot = G.held('up') ? 1 : G.held('down') ? 2 : 0;
    const key = this.supports()[slot];
    const label = ['V', '↑V', '↓V'][slot];
    if (!key) { this.scene.popup(`${label}: vazio`, this.x, this.y - 44, '#c9c2d6'); G.audio.sfx('deny'); return; }
    if (this.supportCd[slot] > 0) { G.audio.sfx('deny'); return; }
    this.supportCd[slot] = this.supportMax(key);
    this.set('call', 'call');
    G.audio.sfx('support');
    this.scene.runSupport(key, this);
  }

  callPartner() {
    const sc = this.scene;
    if (!this.partner) { sc.popup('Sem parceiro ainda', this.x, this.y - 44, '#c9c2d6'); G.audio.sfx('deny'); return; }
    if (this.pmeter < 100 || sc.partnerActive) { G.audio.sfx('deny'); return; }
    this.pmeter = 0;
    this.inv = Math.max(this.inv, 90);
    this.set('call', 'call');
    sc.partnerActive = new G.Partner(sc, this.partner, this);
  }

  startAwaken() {
    if (this.aura < 100 || this.awakenT > 0) {
      if (this.aura < 100) G.audio.sfx('deny');
      return;
    }
    this.awakenT = 600;
    this.inv = 60;
    this.set('awaken', 'awaken');
    G.audio.sfx('awaken');
    const sc = this.scene;
    sc.flash = 14; sc.shake(10);
    sc.fx.push(new G.Pillar(this.x, this.H.color, 18, 14)); // curto: o destaque é o golpe máximo de cada herói
    sc.fx.push(new G.Ring(this.x, this.y - 10, this.H.color, 140, 5));
    sc.banner('DESPERTAR!', this.H.color);
    for (const e of sc.enemies) {
      if (!e.dead && !e.dying && Math.abs(e.x - this.x) < 200) sc.damageEnemy(e, this.specMult(2.2), { kb: Math.sign(e.x - this.x) * 4, launch: -3, special: true, x: e.x, y: e.y - 10 });
    }
  }

  gainAura(n) {
    if (this.awakenT > 0) return;
    const was = this.aura < 100;
    this.aura = Math.min(100, this.aura + n * (1 + this.st.auraMul));
    if (was && this.aura >= 100) { this.scene.popup('AURA CHEIA! [Espaço]', this.x, this.y - 48, this.H.color); G.audio.sfx('orb'); }
  }

  draw(ctx, R) {
    const blink = this.inv > 0 && !['dash', 'awaken', 'spup', 'spdown'].includes(this.state) && Math.floor(this.inv / 3) % 2 === 0;
    R.sprite(this, this.anim, this.x, this.y, this.face < 0, { z: 2, shadow: 9, hidden: blink,
      emissive: this.awakenT > 0 ? 0xd0d0ff : undefined });
    if (this.awakenT > 0) {
      R.setHeroLight(this.x, this.y, this.H.color, 2.2 + Math.sin(this.scene.t * 0.3) * 0.6);
      R.ring(this.x, this.y, 14 + Math.sin(this.scene.t * 0.25) * 3, this.H.color, 0.6);
    } else R.setHeroLight(this.x, this.y, this.H.color, 0);
    if (this.shieldT > 0) R.ring(this.x, this.y - 1, 17, '#8fd0ff', 0.5 + 0.3 * Math.sin(this.scene.t * 0.4));
  }
};

// ----------------------------------------------------------------- inimigos
G.Enemy = class {
  constructor(scene, type, x, y) {
    this.scene = scene;
    this.type = type;
    this.D = G.ENEMIES[type];
    const lvl = scene.difficulty;
    // chefes gigantes crescem mais devagar com a fase (senão viram esponjas de dano)
    const hpl = G.BOSSES && G.BOSSES[type] ? 1 + (lvl - 1) * 0.5 : lvl;
    this.maxhp = Math.round(this.D.hp * hpl);
    this.hp = this.maxhp;
    this.atk = Math.round(this.D.atk * (0.85 + 0.15 * Math.min(lvl, 4)) * (scene.atkMul || 1));
    this.def = this.D.boss ? 8 : this.D.mini ? 6 : 2;
    this.w = this.D.w; this.h = this.D.h;
    this.anim = new G.Anim(this.D.sheet);
    this.anim.play('idle');
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.face = -1;
    this.state = 'idle'; this.t = 0; this.stateT = 0;
    this.cool = G.irand(30, 90);
    this.hitT = 0; this.flashT = 0;
    this.poise = this.D.poise || 0;
    this.slowT = 0;
    this.dead = false; this.dying = 0;
    this.baseY = y;
    this.contactCd = 0;
  }
  hurtbox() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  set(s, a) { this.state = s; this.stateT = 0; if (a) this.anim.play(a, true); }
  get spd() { return this.D.speed * (this.slowT > 0 ? 0.4 : 1); }

  update(dt) {
    const sc = this.scene;
    const p = sc.player;
    this.t++; this.stateT++;
    if (this.flashT > 0) this.flashT--;
    if (this.slowT > 0) this.slowT--;
    this.tickStatus();
    if (this.contactCd > 0) this.contactCd--;
    if (this.dying) {
      this.dying++;
      this.vy += 0.25; this.x += this.vx; this.y = Math.min(G.GROUND, this.y + this.vy);
      this.vx *= 0.92;
      if (this.dying > 50) this.dead = true;
      this.anim.update(dt);
      return;
    }
    const dx = p.x - this.x;
    const dist = Math.abs(dx);
    if (this.state !== 'hurt' && this.state !== 'attack') this.face = Math.sign(dx) || this.face;

    if (this.stunT > 0 && this.state !== 'hurt') {
      this.vx *= 0.8; // paralisado / atordoado
    } else if (this.state === 'hurt') {
      this.vx *= 0.88;
      if (this.stateT > 20 && this.onGround()) this.set('idle', 'idle');
    } else if ((this.D.ai || this.type) === 'imp') this.aiImp(dist, dx);
    else if ((this.D.ai || this.type) === 'wisp') this.aiWisp(dist, dx);
    else this.aiBrute(dist, dx);

    // física
    if (!this.D.fly || this.state === 'hurt' && this.launched) {
      this.vy += 0.28;
      this.y += this.vy;
      if (this.y >= G.GROUND) { this.y = G.GROUND; this.vy = 0; this.launched = false; }
    } else {
      this.y += this.vy;
    }
    this.x += this.vx;
    this.x = G.clamp(this.x, sc.minX - 30, sc.maxX + 30);
    // voadores não fogem para fora da arena (senão ficam inalcançáveis)
    if (this.D.fly && this.t > 90) this.x = G.clamp(this.x, Math.max(sc.minX, sc.cam) + 14, Math.min(sc.maxX, sc.cam + G.W) - 14);
    // dano por contato
    if (this.state !== 'hurt' && this.contactCd === 0 && G.overlap(this.hurtbox(), p.hurtbox()) && (this.type === 'imp')) {
      if (sc.hurtPlayer(this.atk, Math.sign(dx) || 1)) this.contactCd = 50;
    }
    this.anim.update(dt);
  }
  onGround() { return this.D.fly || this.y >= G.GROUND; }
  // efeitos de elemento: queimar/veneno/corrosão tiram vida aos poucos; paralisia trava
  tickStatus() {
    if (this.dying || this.dead) return;
    const sc = this.scene;
    if (this.stunT > 0) { this.stunT--; if (sc.t % 5 === 0) G.VFX.sparks(this.x + G.rand(-6, 6), this.y - this.h - 2, this.stunCol || 0xffe23a, 1, 1.5); }
    for (const [k, every, col, css] of [['burn', 20, 0xff6a1a, '#ff9a4a'], ['poison', 30, 0x8aff3a, '#aaff6a'], ['rot', 25, 0x9a5aff, '#c89aff']]) {
      const T = k + 'T';
      if (!(this[T] > 0)) continue;
      this[T]--;
      if (sc.t % 4 === 0) G.VFX.energySmoke(this.x + G.rand(-5, 5), this.y - this.h * 0.6, col, 1, 6);
      if (this[T] % every === 0) {
        const n = Math.max(1, Math.round(this[k + 'D'] || 1));
        this.hp -= n; this.flashT = 2;
        sc.popup(String(n), this.x + G.rand(-6, 6), this.y - this.h - 4, css, 7);
        if (this.hp <= 0) { sc.kill(this); return; }
      }
    }
  }

  aiImp(dist, dx) {
    if (this.onGround()) {
      this.vx *= 0.8;
      this.anim.play('idle');
      if (--this.cool <= 0) {
        this.cool = G.irand(25, 60);
        this.vy = -G.rand(2.5, 3.6);
        this.vx = Math.sign(dx) * this.spd * G.rand(1.2, 1.9);
        this.y -= 1;
        this.anim.play('hop', true);
      }
    }
  }
  aiWisp(dist, dx) {
    const sc = this.scene;
    const want = dist < 80 ? -1 : dist > 130 ? 1 : 0;
    this.vx += (Math.sign(dx) * want * this.spd - this.vx) * 0.05;
    const ty = G.GROUND - (this.D.alt || 34) + Math.sin(this.t * 0.05) * 7; // altura de voo (cada voador tem a sua)
    this.vy = (ty - this.y) * 0.05;
    if (--this.cool <= 0) {
      this.cool = G.irand(130, 190);
      const p = sc.player;
      const ang = Math.atan2(p.y - 14 - this.y + 8, p.x - this.x);
      const big = this.D.shot === 'big';
      sc.shots.push(new G.Shot({ owner: 'enemy', x: this.x, y: this.y - 8, vx: Math.cos(ang) * (big ? 2.3 : 1.9), vy: Math.sin(ang) * (big ? 2.3 : 1.9),
        w: big ? 12 : 8, h: big ? 12 : 8, life: 200, dmg: this.atk, sheet: 'fireball' }));
      G.audio.sfx('shoot');
    }
  }
  aiBrute(dist, dx) {
    const sc = this.scene;
    const elite = this.D.mini;
    if (this.state === 'idle' || this.state === 'walk') {
      if (dist > 26) {
        this.vx = Math.sign(dx) * this.spd;
        this.set('walk'); this.anim.play('run');
      } else {
        this.vx = 0; this.anim.play('idle');
      }
      if (--this.cool <= 0 && dist < 40) this.set('windup', 'windup');
      if ((elite || this.D.lunge) && this.cool < -20 && dist > 70 && dist < 160) this.set('lunge', 'windup');
    } else if (this.state === 'windup') {
      this.vx = 0;
      if (this.stateT > (elite ? 22 : 34)) { this.set('attack', 'attack'); G.audio.sfx('swing'); }
    } else if (this.state === 'lunge') {
      if (this.stateT < 20) this.vx = 0;
      else if (this.stateT === 20) { this.vx = this.face * 4.2; this.anim.play('attack', true); G.audio.sfx('dash'); }
      if (this.stateT > 20) this.strike(1.2);
      if (this.stateT > 44) { this.vx = 0; this.cool = 80; this.set('idle', 'idle'); }
    } else if (this.state === 'attack') {
      this.vx = this.stateT < 6 ? this.face * 2 : 0;
      if (this.stateT >= 2 && this.stateT <= 10) this.strike(1);
      if (this.stateT > 30) { this.cool = elite ? G.irand(30, 60) : G.irand(60, 110); this.set('idle', 'idle'); }
    }
  }
  strike(mult) {
    const box = { x: this.face > 0 ? this.x : this.x - 30, y: this.y - 26, w: 30, h: 24 };
    if (!this.struck && G.overlap(box, this.scene.player.hurtbox())) {
      if (this.scene.hurtPlayer(Math.round(this.atk * mult), this.face)) this.struck = true;
    }
    if (this.stateT === 1) this.struck = false;
  }

  takeHit(o) {
    this.flashT = 6;
    if (this.poise > 0 && !o.launch && !o.special) {
      this.poise--;
      if (this.poise > 0) return;
    }
    this.poise = this.D.poise || 0;
    this.set('hurt', 'hurt');
    this.vx = o.kb || 0;
    if (o.launch && !this.D.mini) { this.vy = o.launch; this.launched = true; }
  }
  die() {
    this.dying = 1;
    this.vx = Math.sign(this.x - this.scene.player.x) * 2.5;
    this.vy = -2.5;
    if (this.anim.meta.anims.ko) this.anim.play('ko', true);
    else this.anim.play('hurt', true);
  }

  draw(ctx, R) {
    const hidden = this.dying && this.dying > 30 && this.dying % 4 < 2;
    R.sprite(this, this.anim, this.x, this.y, this.face < 0, {
      z: 0, shadow: this.D.fly ? 0 : this.w / 2 + 2, hidden,
      flash: this.flashT > 0 && this.flashT % 2 === 0,
      tint: this.D.tint ? 0x70ffb0 : this.slowT > 0 ? 0x9090ff : 0xffffff,
    });
    if (this.D.fly && !hidden) R.shadow(this.x, 6, 0);
    const top = R.project(this.x, this.y - this.h);
    if (this.state === 'windup' || this.state === 'lunge' && this.stateT < 20) {
      G.text(ctx, '!', top.x, top.y - 14, { color: '#ff4a6a', align: 'center' });
    }
    if (!this.D.boss && !this.dying && this.hp < this.maxhp) {
      G.bar(ctx, Math.round(top.x - 10), Math.round(top.y - 6), 20, 2, this.hp, this.maxhp, '#ff4a6a');
    }
  }
};

// -------------------------------------------------------------------- chefe
G.Boss = class extends G.Enemy {
  constructor(scene, x) {
    super(scene, 'boss', x, G.GROUND);
    this.set('intro', 'roar');
    this.phase = 1;
    this.face = -1;
  }
  hurtbox() { return { x: this.x - 50, y: this.y - 56, w: 100, h: 50 }; }
  update(dt) {
    const sc = this.scene;
    const p = sc.player;
    this.t++; this.stateT++;
    if (this.flashT > 0) this.flashT--;
    if (this.slowT > 0) this.slowT--;
    this.tickStatus();
    if (this.dying) {
      this.dying++;
      if (this.dying % 6 === 0) {
        sc.fx.push(new G.FX('spark', this.x + G.rand(-50, 50), this.y - G.rand(10, 60)));
        G.audio.sfx('hit');
      }
      if (this.dying > 140) this.dead = true;
      this.anim.update(dt);
      return;
    }
    if (this.phase === 1 && this.hp < this.maxhp * 0.5) {
      this.phase = 2;
      this.set('roar', 'roar');
      sc.banner('A Carapaça se enfurece!', '#ff4a6a');
    }
    const dx = p.x - this.x;
    const dist = Math.abs(dx);
    const spd = this.spd * (this.phase === 2 ? 1.4 : 1);
    switch (this.state) {
      case 'intro':
        if (this.stateT === 10) { G.audio.sfx('roar'); sc.shake(12); }
        if (this.stateT > 70) this.set('walk', 'walk');
        break;
      case 'walk':
        this.face = Math.sign(dx) || this.face;
        this.vx = dist > 60 ? this.face * spd : 0;
        this.anim.play(this.vx ? 'walk' : 'idle');
        if (this.stateT > (this.phase === 2 ? 70 : 110)) {
          const r = Math.random();
          if (dist > 110 || r < 0.35) this.set('charge', 'charge');
          else if (r < 0.65) this.set('stomp', 'stomp');
          else if (r < 0.82 || this.phase === 1) this.set('roar', 'roar');
          else this.set('spit', 'roar');
        }
        break;
      case 'charge':
        this.vx = 0;
        if (this.stateT === 1) G.audio.sfx('roar');
        if (this.stateT > 40) { this.set('dash', 'dash'); this.vx = this.face * (this.phase === 2 ? 5.2 : 4.2); }
        break;
      case 'dash':
        if (this.stateT % 4 === 0) sc.fx.push(new G.FX('dust', this.x - this.face * 40, this.y - 4));
        if (G.overlap(this.hurtbox(), p.hurtbox())) sc.hurtPlayer(Math.round(this.atk * 1.2), this.face);
        if (this.x < sc.minX + 60 && this.face < 0 || this.x > sc.maxX - 60 && this.face > 0 || this.stateT > 110) {
          this.vx = 0; sc.shake(8); G.audio.sfx('stomp');
          this.set('walk', 'idle');
        }
        break;
      case 'stomp':
        this.vx = 0;
        if (this.stateT === 26) {
          sc.shake(14); G.audio.sfx('stomp');
          sc.fx.push(new G.Ring(this.x, this.y, '#e070a0', 120, 5));
          for (const dir of [-1, 1]) {
            sc.shots.push(new G.Shot({ owner: 'enemy', x: this.x + dir * 40, y: G.GROUND - 6, vx: dir * 3.2, w: 16, h: 12,
              life: 90, dmg: this.atk, sheet: 'dust', pierce: true }));
          }
        }
        if (this.stateT > 60) this.set('walk', 'walk');
        break;
      case 'roar':
        this.vx = 0;
        if (this.stateT === 10) {
          G.audio.sfx('roar'); sc.shake(10);
          if (sc.enemies.filter((e) => !e.dead && !e.dying).length < 5) {
            sc.spawn('imp', -1); sc.spawn('imp', 1);
            if (this.phase === 2) sc.spawn('wisp', 1);
          }
        }
        if (this.stateT > 60) this.set('walk', 'walk');
        break;
      case 'spit':
        this.vx = 0;
        if (this.stateT % 14 === 0 && this.stateT <= 56) {
          const ang = Math.atan2(p.y - 14 - (this.y - 40), p.x - (this.x + this.face * 50));
          sc.shots.push(new G.Shot({ owner: 'enemy', x: this.x + this.face * 50, y: this.y - 40, vx: Math.cos(ang) * 2.6,
            vy: Math.sin(ang) * 2.6, w: 8, h: 8, life: 200, dmg: Math.round(this.atk * 0.7), sheet: 'fireball' }));
          G.audio.sfx('shoot');
        }
        if (this.stateT > 80) this.set('walk', 'walk');
        break;
      case 'hurt':
        this.vx = 0;
        if (this.stateT > 14) this.set('walk', 'walk');
        break;
    }
    this.x += this.vx;
    this.x = G.clamp(this.x, sc.minX + 40, sc.maxX - 40);
    if (this.state !== 'dash' && this.state !== 'hurt' && G.overlap(this.hurtbox(), p.hurtbox()) && this.contactCd-- <= 0) {
      if (sc.hurtPlayer(Math.round(this.atk * 0.6), Math.sign(dx) || 1)) this.contactCd = 40;
    }
    this.anim.update(dt);
  }
  takeHit(o) {
    this.flashT = 4;
    // só recua com golpes pesados acumulados
    this.stagger = (this.stagger || 0) + (o.special ? 3 : 1);
    if (this.stagger > 24 && this.state === 'walk') { this.stagger = 0; this.set('hurt', 'hurt'); }
  }
  die() {
    this.dying = 1;
    this.anim.play('hurt', true);
    G.audio.sfx('roar');
    this.scene.shake(20);
  }
  draw(ctx, R) {
    R.sprite(this, this.anim, this.x, this.y + 2, this.face < 0, {
      z: -8, shadow: 54, hidden: this.dying > 100 && this.dying % 4 < 2,
      flash: this.flashT > 0 && this.flashT % 2 === 0,
      tint: this.phase === 2 ? 0xffa0a0 : 0xffffff,
    });
    if (this.state === 'charge' || this.state === 'stomp' && this.stateT < 26) {
      const p = R.project(this.x, this.y - 100);
      G.text(ctx, '!!', p.x, p.y, { color: '#ff4a6a', align: 'center', size: 10 });
    }
  }
};
