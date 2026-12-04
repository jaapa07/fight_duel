// Ronin do Véu — chefes do Capítulo 2 e da Torre.
// Usam os modelos KayKit (esqueletos) e Quaternius (monstros) em tamanho gigante,
// cada um com sua lista de ataques. Fase 2 (metade da vida): mais rápido e com ataques extras.
'use strict';

G.BOSSES = {
  garrak: { weak: 'terra', title: 'Garrak, o Rei Ossudo', model: 'sk_warrior', scale: 2.4, color: '#ff6a2a', speed: 0.7,
    moves: ['slam', 'charge', 'summon', 'jump'], moves2: ['slam', 'charge', 'jump', 'rain', 'summon'],
    summon: ['imp', 'brute'], rain: 'bone', rage: 'Garrak ergue o machado em chamas!',
    hello: 'Ossos de mil reis… e agora os seus.', bye: 'O Tecelão… prometeu… descanso…' },
  hyoga: { weak: 'fogo', title: 'Hyōga, o Yeti Ancestral', model: 'q_Yeti', scale: 2.5, color: '#8ae8ff', speed: 0.6,
    moves: ['slam', 'charge', 'rain'], moves2: ['slam', 'charge', 'rain', 'pillars', 'jump'],
    summon: ['yeti'], rain: 'ice', rage: 'O frio do pico desperta!',
    hello: 'GRRRAAAH! (os fios negros apertam o seu peito)', bye: 'Os fios se partem… Hyōga volta a dormir na neve.' },
  morvath: { weak: 'luz', title: 'Morvath, o Lich', model: 'sk_mage', scale: 2.2, color: '#b070ff', speed: 0.5, alt: 26,
    moves: ['volley', 'teleport', 'pillars', 'summon'], moves2: ['volley', 'teleport', 'pillars', 'summon', 'rain'],
    summon: ['gskull', 'ghost'], rain: 'arcane', rage: 'Morvath rasga as páginas proibidas!',
    hello: 'Eu ensinei Sōen a tecer. Vou ensinar vocês a desfiar.', bye: 'Yuzuha… nunca voltou. Ele sabe disso…' },
  vaalor: { weak: 'gelo', title: 'Vaalor, Dragão do Véu', model: 'q_Dragon', scale: 4.6, color: '#ff7020', speed: 0.9, alt: 72,
    moves: ['breath', 'dive', 'volley', 'rain'], moves2: ['breath', 'dive', 'rain', 'volley', 'summon'],
    summon: ['dragon'], rain: 'fire', rage: 'Vaalor ruge e o ninho pega fogo!',
    hello: '(o dragão se debate, preso por fios negros que brilham)', bye: 'Livre… Guardiões, o Tecelão subiu a Torre.' },
  soen: { weak: 'luz', title: 'Sōen, o Tecelão do Véu', model: 'sk_rogue', scale: 2.1, color: '#e070ff', speed: 1.0,
    moves: ['teleport', 'spin', 'volley', 'pillars'], moves2: ['teleport', 'spin', 'pillars', 'rain', 'summon', 'charge'],
    summon: ['gskull', 'demon'], rain: 'arcane', rage: 'Sōen desfaz a própria costura!',
    hello: 'Vocês fecham o Véu. Eu só quero a minha irmã de volta.', bye: 'Yuzuha… era só uma lembrança costurada…' },
};

G.KitBoss = class extends G.Enemy {
  constructor(scene, type, x) {
    super(scene, type, x, G.GROUND);
    this.B = G.BOSSES[type];
    this.phase = 1;
    this.face = -1;
    this.alt0 = this.B.alt || 0; this.alt = this.alt0 + 80;
    this.y = G.GROUND - this.alt;
    this.state = 'intro'; this.stateT = 0;
    this.a3 = 'idle'; this.vanish = false;
    this.pend = [];
    this.next = 0;
  }
  get spd() { return this.B.speed * (this.slowT > 0 ? 0.5 : 1) * (this.phase === 2 ? 1.3 : 1); }
  hurtbox() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  takeHit(o) {
    this.flashT = 4;
    this.stagger = (this.stagger || 0) + (o.special ? 3 : 1);
    if (this.stagger > 30 && this.state === 'walk') { this.stagger = 0; this.go('hurt'); }
  }
  die() { this.dying = 1; this.a3 = 'hurt'; G.audio.sfx('roar'); this.scene.shake(20); if (this.B.bye) this.scene.banner(this.B.bye, this.B.color); }
  go(state, move) { this.state = state; this.stateT = 0; this.move = move || null; this.a3 = 'idle'; }
  hit(dmg, x0, x1, y0, y1) { // dano ao herói numa caixa
    const p = this.scene.player;
    if (G.overlap({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }, p.hurtbox())) return this.scene.hurtPlayer(dmg, Math.sign(p.x - this.x) || 1);
    return false;
  }
  shot(o) { this.scene.shots.push(new G.Shot(Object.assign({ owner: 'enemy', dmg: Math.round(this.atk * 0.7), life: 200, w: 10, h: 10, sheet: 'fireball' }, o))); }

  update(dt) {
    const sc = this.scene, p = sc.player, B = this.B;
    this.t++; this.stateT++;
    if (this.flashT > 0) this.flashT--;
    if (this.slowT > 0) this.slowT--;
    this.tickStatus();
    if (this.dying) {
      this.dying++;
      this.vanish = false;
      if (this.alt > 0) { this.alt = Math.max(0, this.alt - 1.5); this.y = G.GROUND - this.alt; }
      if (this.dying % 6 === 0) { sc.fx.push(new G.FX('spark', this.x + G.rand(-this.w / 2, this.w / 2), this.y - G.rand(10, this.h))); G.audio.sfx('hit'); }
      if (this.dying > 140) this.dead = true;
      return;
    }
    if (this.phase === 1 && this.hp < this.maxhp * 0.5) {
      this.phase = 2; this.go('roar');
      sc.banner(B.rage, B.color);
    }
    // golpes atrasados (pilares avisados no chão)
    for (const q of this.pend) {
      if (--q.t === 0) {
        sc.fx.push(new G.Pillar(q.x, B.color, 24, 16)); sc.shake(5); G.audio.sfx('heavy');
        this.hit(Math.round(this.atk * 0.9), q.x - 15, q.x + 15, G.GROUND - 90, G.GROUND + 2);
      } else if (q.t % 6 === 0) G.VFX.ring(q.x, G.GROUND, parseInt(B.color.slice(1), 16), 16, 'h');
    }
    this.pend = this.pend.filter((q) => q.t > 0);

    const dx = p.x - this.x, dist = Math.abs(dx);
    const k = this.stateT;
    switch (this.state) {
      case 'intro':
        this.vx = 0; this.a3 = 'idle';
        this.alt += (this.alt0 - this.alt) * 0.06;
        if (k === 10) { G.audio.sfx('roar'); sc.shake(12); if (B.hello) sc.banner(B.hello, B.color); }
        if (k > 80) this.go('walk');
        break;
      case 'roar':
        this.vx = 0; this.a3 = 'windup';
        if (k === 10) { G.audio.sfx('roar'); sc.shake(14); sc.fx.push(new G.Ring(this.x, G.GROUND, B.color, 90, 4)); }
        if (k > 50) this.go('walk');
        break;
      case 'hurt':
        this.vx = 0; this.a3 = 'hurt';
        if (k > 16) this.go('walk');
        break;
      case 'walk': {
        this.face = Math.sign(dx) || this.face;
        this.vx = dist > 70 ? this.face * this.spd : 0;
        this.a3 = this.vx ? 'walk' : 'idle';
        this.alt += (this.alt0 + Math.sin(this.t * 0.04) * (this.alt0 ? 6 : 0) - this.alt) * 0.08;
        if (k > (this.phase === 2 ? 50 : 80)) {
          const list = this.phase === 2 ? B.moves2 : B.moves;
          let m = list[this.next++ % list.length];
          if (m === 'summon' && sc.enemies.filter((e) => !e.dead && !e.dying).length > 4) m = list[this.next++ % list.length];
          if (Math.random() < 0.3) this.next++;
          this.go('move', m);
        }
        break;
      }
      case 'move':
        if (this[this.move](p, k, dx, dist)) this.go('walk');
        break;
    }
    // física
    this.x += this.vx;
    if (this.state !== 'move' || !this.air) this.y = G.GROUND - Math.max(0, this.alt);
    this.x = G.clamp(this.x, sc.minX + this.w / 2, sc.maxX - this.w / 2);
    // contato
    if (!this.vanish && this.contactCd-- <= 0 && G.overlap(this.hurtbox(), p.hurtbox())) {
      if (sc.hurtPlayer(Math.round(this.atk * 0.6), Math.sign(dx) || 1)) this.contactCd = 50;
    }
  }

  // ------------------------------------------------------------ ataques
  // cada um recebe (p, k) e devolve true quando termina
  slam(p, k) {
    this.vx = 0; this.a3 = k < 30 ? 'windup' : 'attack';
    const sc = this.scene;
    if (k === 30 || (this.phase === 2 && k === 48)) {
      sc.shake(14); G.audio.sfx('stomp');
      sc.fx.push(new G.Ring(this.x, G.GROUND, this.B.color, 120, 5));
      this.hit(this.atk, this.x - 50, this.x + 50, G.GROUND - 40, G.GROUND + 2);
      for (const d of [-1, 1]) this.shot({ x: this.x + d * 40, y: G.GROUND - 6, vx: d * 3.4, w: 16, h: 12, life: 90, dmg: this.atk, sheet: 'dust', pierce: true });
    }
    return k > 70;
  }
  charge(p, k, dx) {
    const sc = this.scene;
    if (k < 36) { this.vx = 0; this.a3 = 'windup'; this.face = Math.sign(dx) || this.face; if (k === 1) G.audio.sfx('roar'); return false; }
    this.a3 = 'walk';
    this.vx = this.face * (this.phase === 2 ? 5.4 : 4.4);
    if (k % 4 === 0) sc.fx.push(new G.FX('dust', this.x - this.face * this.w / 2, G.GROUND - 4));
    this.hit(Math.round(this.atk * 1.2), this.x - this.w / 2, this.x + this.w / 2, this.y - this.h, this.y);
    if ((this.x <= sc.minX + this.w / 2 + 2 && this.face < 0) || (this.x >= sc.maxX - this.w / 2 - 2 && this.face > 0) || k > 150) {
      this.vx = 0; sc.shake(8); G.audio.sfx('stomp'); return true;
    }
    return false;
  }
  jump(p, k, dx) {
    const sc = this.scene;
    if (k === 1) { this.air = true; this.vy = -7.5; this.vx = G.clamp(dx / 46, -4, 4); this.a3 = 'windup'; }
    if (this.air) {
      this.vy += 0.32; this.y += this.vy; this.a3 = this.vy < 0 ? 'windup' : 'attack';
      if (this.y >= G.GROUND && this.vy > 0) {
        this.y = G.GROUND; this.air = false; this.vx = 0; this.landK = k;
        sc.shake(18); G.audio.sfx('stomp');
        sc.fx.push(new G.Ring(this.x, G.GROUND, this.B.color, 130, 5));
        this.hit(Math.round(this.atk * 1.3), this.x - 60, this.x + 60, G.GROUND - 30, G.GROUND + 2);
        for (const d of [-1, 1]) this.shot({ x: this.x + d * 50, y: G.GROUND - 6, vx: d * 3, w: 16, h: 12, life: 80, dmg: this.atk, sheet: 'dust', pierce: true });
      }
      return false;
    }
    this.a3 = 'idle';
    return k > (this.landK || 0) + 26;
  }
  summon(p, k) {
    this.vx = 0; this.a3 = 'windup';
    if (k === 20) {
      G.audio.sfx('roar');
      for (const [i, t] of this.B.summon.entries()) if (i < 2) this.scene.spawn(t, i % 2 ? 1 : -1);
      if (this.phase === 2) this.scene.spawn(this.B.summon[0], 1);
    }
    return k > 50;
  }
  rain(p, k) {
    this.vx = 0; this.a3 = k % 20 < 10 ? 'windup' : 'attack';
    const kind = this.B.rain, c = parseInt(this.B.color.slice(1), 16);
    if (k >= 20 && k <= 90 && k % (this.phase === 2 ? 6 : 9) === 0) {
      const x = p.x + G.rand(-70, 70);
      G.VFX.ring(x, G.GROUND, c, 14, 'h');
      this.shot({ x, y: G.GROUND - 190, vy: 3.6, vx: 0, w: 12, h: 12, life: 120, sheet: kind === 'ice' || kind === 'bone' ? null : 'fireball', kind: kind === 'ice' ? 'ice' : undefined, col: c, big: true });
    }
    return k > 100;
  }
  pillars(p, k) {
    this.vx = 0; this.a3 = 'windup';
    if (k === 16 || k === 34 || k === 52 || (this.phase === 2 && k === 70)) this.pend.push({ x: p.x, t: 24 });
    return k > (this.phase === 2 ? 96 : 80);
  }
  volley(p, k) {
    this.vx = 0; this.a3 = k % 10 < 5 ? 'attack' : 'windup';
    this.face = Math.sign(p.x - this.x) || this.face;
    if (k >= 14 && k <= 64 && k % 12 === 2) {
      const sx = this.x + this.face * this.w * 0.4, sy = this.y - this.h * 0.6;
      const a = Math.atan2(p.y - 14 - sy, p.x - sx);
      const n = this.phase === 2 ? 3 : 1;
      for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * 0.25; this.shot({ x: sx, y: sy, vx: Math.cos(aa) * 2.8, vy: Math.sin(aa) * 2.8 }); }
      G.audio.sfx('shoot');
    }
    return k > 76;
  }
  teleport(p, k) {
    const sc = this.scene;
    this.vx = 0;
    if (k === 1) { this.vanish = true; G.VFX.smoke(this.x, this.y, 0x3a2a50, 8, 14); G.VFX.energySmoke(this.x, this.y, parseInt(this.B.color.slice(1), 16), 10, 12); }
    if (k === 22) {
      this.x = G.clamp(p.x - p.face * 54, sc.minX + this.w / 2, sc.maxX - this.w / 2);
      this.face = Math.sign(p.x - this.x) || 1; this.vanish = false;
      G.VFX.energySmoke(this.x, this.y, parseInt(this.B.color.slice(1), 16), 10, 12);
    }
    if (k > 22 && k < 38) this.a3 = 'windup';
    if (k === 38) {
      this.a3 = 'attack';
      G.VFX.slash(this.x + this.face * 20, this.y - this.h * 0.5, this.face, parseInt(this.B.color.slice(1), 16), { r: 60, start: -1.4, len: 2.8, tilt: 0 });
      this.hit(Math.round(this.atk * 1.2), this.x, this.x + this.face * 80, this.y - this.h, this.y + 2);
      G.audio.sfx('heavy');
    }
    return k > 56;
  }
  spin(p, k, dx) {
    this.a3 = k % 8 < 4 ? 'attack' : 'windup';
    if (k < 16) { this.vx = 0; this.face = Math.sign(dx) || this.face; return false; }
    this.vx = this.face * (this.phase === 2 ? 3.6 : 2.8);
    if (k % 6 === 0) G.VFX.ring(this.x, this.y - this.h / 2, parseInt(this.B.color.slice(1), 16), this.w, 'v');
    if (k % 12 === 0) this.contactCd = 0;
    this.hit(Math.round(this.atk * 0.8), this.x - this.w * 0.7, this.x + this.w * 0.7, this.y - this.h, this.y);
    return k > 86 || this.x <= this.scene.minX + this.w / 2 + 2 || this.x >= this.scene.maxX - this.w / 2 - 2;
  }
  // voador: rajada de fogo varrendo o chão
  breath(p, k) {
    this.vx = 0; this.a3 = k < 20 ? 'windup' : 'attack';
    this.face = k < 20 ? Math.sign(p.x - this.x) || this.face : this.face;
    if (k >= 20 && k <= 74 && k % 3 === 0) {
      const a = 0.4 + (k - 20) / 54 * 0.9; // de perto para longe
      const sx = this.x + this.face * this.w * 0.4, sy = this.y - this.h * 0.4;
      this.shot({ x: sx, y: sy, vx: Math.cos(a) * 3.8 * this.face, vy: Math.sin(Math.PI / 2 - a) * 3.8, w: 12, h: 12, life: 70, dmg: Math.round(this.atk * 0.6) });
    }
    return k > 84;
  }
  // voador: mergulha até o chão e fica um tempo vulnerável
  dive(p, k) {
    const sc = this.scene;
    if (k < 24) { this.vx = 0; this.a3 = 'windup'; this.alt += 1.2; this.tx = p.x; return false; }
    if (k < 54) {
      this.a3 = 'attack';
      const f = (k - 24) / 30;
      this.x += (this.tx - this.x) * 0.12;
      this.alt = (this.alt0 + 28) * (1 - f);
      this.hit(Math.round(this.atk * 1.2), this.x - this.w / 2, this.x + this.w / 2, this.y - this.h, this.y);
      if (k === 53) { sc.shake(16); G.audio.sfx('stomp'); sc.fx.push(new G.Ring(this.x, G.GROUND, this.B.color, 110, 5)); }
      return false;
    }
    this.alt = 0; this.a3 = 'idle';
    if (k < 54 + (this.phase === 2 ? 60 : 90)) { if (k % 20 === 0) sc.popup('!', this.x, this.y - this.h - 8, '#7affa0', 10); return false; }
    return true;
  }
};

// desenho: modelo gigante animado pelos mesmos animadores dos inimigos
G.KitBoss.prototype.draw = function (ctx, R) {
  const B = this.B;
  const hidden = this.vanish || (this.dying && this.dying > 100 && this.dying % 4 < 2);
  const flash = this.flashT > 0 && this.flashT % 2 === 0;
  const tint = this.slowT > 0 ? 0x3040a0 : this.phase === 2 ? 0x601020 : 0;
  const v = R.model(this, B.model, { x: this.x, y: this.y, face: this.face, z: 0, hidden, flash, tint, scale: B.scale, yawR: Math.PI / 2 - 0.45, yawL: -Math.PI / 2 + 0.45 });
  const J = v.J;
  // os animadores leem estado/tempo: emprestamos o estado de animação
  const s = this.state, st = this.stateT, vx = this.vx;
  this.state = this.dying ? 'dead' : this.a3 === 'walk' ? 'walk' : this.a3;
  if (this.a3 !== this.lastA3) { this.a3T = 0; this.lastA3 = this.a3; }
  this.stateT = ++this.a3T;
  if (this.a3 !== 'walk') this.vx = 0;
  if (J.mon) G.Kit.animateMonster(J, this, 1 / 60);
  else G.Kit.animateEnemy(J, this, 1 / 60);
  this.state = s; this.stateT = st; this.vx = vx;
  const c = parseInt(B.color.slice(1), 16);
  if (!this.dying && this.t % (this.phase === 2 ? 3 : 6) === 0) G.VFX.energySmoke(this.x + G.rand(-this.w / 2, this.w / 2), this.y - G.rand(0, this.h * 0.6), c, 1, 9);
  if (!hidden) R.shadow(this.x, this.w / 2 + 6, 0);
  if (this.state === 'move' && this.a3 === 'windup' && !this.vanish) {
    const top = R.project(this.x, this.y - this.h - 10);
    G.text(ctx, '!', top.x, top.y - 10, { color: '#ff4a6a', align: 'center', size: 12 });
  }
};
