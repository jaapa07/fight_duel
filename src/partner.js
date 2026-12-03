// Ronin do Véu — Golpe em Dupla.
// O parceiro (um herói desbloqueado que não é o principal) entra em cena,
// solta o seu super e some. O medidor enche batendo e apanhando.
'use strict';

(function () {
  const V3 = THREE.Vector3;
  const HUMAN = () => G.HERO_YAW;

  G.Partner = class {
    constructor(sc, key, p) {
      this.sc = sc; this.key = key; this.p = p;
      this.H = G.HEROES[key];
      this.S = G.Models.HERO_SPECS[key] || G.Models.HERO_SPECS.ren;
      this.face = p.face;
      this.x = p.x - p.face * 26; this.y = p.y; this.y0 = p.y;
      this.t = 0; this.done = false;
      this.pose = 'call'; this.prog = 0; this.loop = false; this.trail = false;
      this.hits = new Set();
      const lv = (G.state.heroes[key] || { lv: 1 }).lv;
      this.pow = 1 + lv * 0.06;
      const first = this.H.name.split(' ')[0];
      sc.banner(`${first}: ${this.H.super}!`, this.H.color);
      sc.flash = Math.max(sc.flash, 10);
      sc.shake(8);
      G.audio.sfx('awaken');
      G.VFX.energySmoke(this.x, this.y, this.S.energy, 12, 12);
      G.VFX.smoke(this.x, this.y, 0x5a5070, 5, 12);
      G.VFX.flash(this.x, this.y - 18, this.S.energy, 40);
    }

    // acerta todo inimigo dentro da caixa (uma vez por "golpe" — reset() libera de novo)
    strike(x0, x1, y0, y1, mult, kb, launch) {
      const box = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
      let n = 0;
      for (const e of this.sc.enemies) {
        if (e.dead || e.dying || this.hits.has(e)) continue;
        if (G.overlap(box, e.hurtbox())) {
          this.hits.add(e);
          this.sc.damageEnemy(e, mult * this.pow, { partner: true, special: true, kb: kb * this.face, launch, x: e.x, y: e.y - e.h / 2 });
          n++;
        }
      }
      return n;
    }
    reset() { this.hits = new Set(); }
    shot(o) {
      this.sc.shots.push(new G.Shot(Object.assign({ owner: 'player', partner: true, col: this.S.energy, col2: this.S.energy2, mika: false }, o)));
    }
    set(pose, prog, loop) { this.pose = pose; this.prog = prog; this.loop = !!loop; }

    update() {
      const sc = this.sc, t = ++this.t, f = this.face, c = this.S.energy;
      for (const e of sc.enemies) e.slowT = Math.max(e.slowT || 0, 3); // o tempo pesa para os inimigos
      if (t <= 14) { this.set('call', t / 14); this.trail = false; return; }
      const k = t - 14;
      const end = this[this.key] ? this[this.key](k, f, c) : this.elem(k, f, c);
      this.x = G.clamp(this.x, 8, sc.S.length - 8);
      if (end) {
        G.VFX.energySmoke(this.x, this.y, c, 10, 11);
        G.VFX.smoke(this.x, this.y, 0x5a5070, 4, 10);
        this.done = true;
      }
    }

    // super genérico de elemento: salta, cai sobre o grupo e explode no elemento
    elem(k, f, c) {
      const sc = this.sc, el = this.H.el, C = G.ELEM[el].col;
      if (k < 10) { this.set('spup', k / 10); this.trail = true; this.y = this.y0 - k * 6; return; }
      if (k === 10) {
        let tgt = null;
        for (const e of sc.enemies) if (!e.dead && !e.dying && Math.abs(e.x - this.x) < 220 && (!tgt || Math.abs(e.x - this.x) < Math.abs(tgt.x - this.x))) tgt = e;
        if (tgt) { this.x = tgt.x - f * 8; this.face = f = Math.sign(tgt.x - this.p.x) || f; }
      }
      if (k < 18) { this.set('spdown', (k - 10) / 8); this.y = Math.min(this.y0, this.y + 8); return; }
      if (k === 18) {
        this.y = this.y0; sc.shake(14); sc.flash = Math.max(sc.flash, 6); G.audio.sfx('stomp');
        sc.fx.push(new G.Ring(this.x, this.y, C, 110, 4));
        for (const dx of [-90, -45, 0, 45, 90]) sc.fx.push(new G.Pillar(this.x + dx, C, 26, 14));
        this.reset(); this.strike(this.x - 110, this.x + 110, this.y - 90, this.y + 4, 2.4, 2.5, -4);
      }
      if (k < 44) {
        this.set('atk3', Math.min(1, (k - 18) / 12)); this.trail = false;
        if (k === 28 || k === 38) {
          this.reset();
          for (const d of [-1, 1]) this.shot({ x: this.x + d * 14, y: this.y - 16, vx: d * 5, w: 30, h: 30, life: 50, pierce: true, huge: k === 38, mult: 1.3 * this.pow, kb: 2.5, launch: -2.5, col: G.elemHex(el) });
        }
        return false;
      }
      return true;
    }

    // Ren: avanço relâmpago atravessando tudo + meia-lua gigante
    ren(k, f, c) {
      if (k < 8) { this.set('atk3', 0.1); return; }
      if (k < 26) {
        this.set('dash', 0); this.trail = true;
        this.x += f * 13;
        this.strike(this.x - f * 20, this.x + f * 18, this.y - 40, this.y + 2, 1.3, 1.5, -2.5);
        if (k % 2 === 0) G.VFX.energySmoke(this.x - f * 10, this.y - 10, c, 2, 8);
        return;
      }
      if (k < 40) {
        this.set('atk3', (k - 26) / 14);
        if (k === 30) {
          this.face = f = -f;
          this.shot({ sheet: 'slash', x: this.x + f * 20, y: this.y - 26, vx: f * 6.5, w: 56, h: 70, life: 60, pierce: true, mult: 2.2 * this.pow, kb: 3, launch: -3 });
          this.sc.shake(10); G.audio.sfx('heavy');
        }
        return;
      }
      this.trail = false;
      this.set('win', Math.min(1, (k - 40) / 20));
      return k > 62;
    }

    // Mika: sobe girando, puxa os inimigos com um tufão e os lança
    mika(k, f, c) {
      const R = 100;
      if (k < 18) { this.set('spup', k / 18); this.y = this.y0 - k * 2.4; return; }
      if (k < 62) {
        this.set('spup', 0.55); this.trail = true;
        this.face = (k >> 2) % 2 ? 1 : -1;
        for (const e of this.sc.enemies) {
          if (e.dead || e.dying || e.D.boss) continue;
          const dx = this.x - e.x;
          if (Math.abs(dx) < R + 40) e.x += Math.sign(dx) * Math.min(2.2, Math.abs(dx) * 0.08);
        }
        if (k % 10 === 0) {
          this.reset();
          this.strike(this.x - R, this.x + R, this.y - 40, this.y0 + 4, 0.5, 0, 0);
          G.VFX.ring(this.x, this.y - 10, c, R, 'v');
          G.VFX.ring(this.x, this.y0, this.S.energy2, R * 0.8, 'h');
        }
        if (k % 2 === 0) G.VFX.particle({ tex: 'smoke', additive: true, color: k % 4 ? c : this.S.energy2,
          pos: new V3(this.x + Math.cos(k * 0.6) * 40, G.GROUND - this.y0 + (k % 30) * 1.4, Math.sin(k * 0.6) * 30), vel: new V3(0, 0.8, 0), life: 22, size: 6, size1: 12, alpha: 0.6 });
        return;
      }
      if (k === 62) {
        this.reset();
        this.strike(this.x - R - 10, this.x + R + 10, this.y - 60, this.y0 + 4, 1.6, 2, -5);
        G.VFX.flash(this.x, this.y, this.S.energy2, 70);
        this.sc.shake(12); G.audio.sfx('heavy');
      }
      this.trail = false;
      this.set('fall', 0.5);
      this.y = Math.min(this.y0, this.y + 3);
      return k > 82;
    }

    // Bram: salto enorme e martelada que racha o chão inteiro
    bram(k, f, c) {
      if (k < 22) {
        this.set('jump', k / 22);
        this.x += f * 3.2;
        this.y = this.y0 - Math.sin(k / 22 * Math.PI / 2) * 70;
        return;
      }
      if (k < 30) {
        this.set('spdown', 0.5); this.trail = true;
        this.y = Math.min(this.y0, this.y + 10);
        return;
      }
      if (k === 30) {
        this.y = this.y0;
        const sc = this.sc;
        this.strike(this.x - 210, this.x + 210, G.GROUND - 70, G.GROUND + 40, 2.4, 2.5, -4.5);
        sc.shake(26); sc.flash = Math.max(sc.flash, 12);
        G.audio.sfx('heavy');
        G.VFX.flash(this.x, this.y, c, 80);
        G.VFX.ring(this.x, this.y, c, 160, 'h');
        for (const d of [0, 45, 95, 150]) for (const s of d ? [-1, 1] : [1]) {
          const px = this.x + s * d;
          if (d < 100) sc.fx.push(new G.Pillar(px, c, 28, 16));
          G.VFX.spikes(px, c);
        }
      }
      this.trail = false;
      this.set('spdown', Math.min(1, 0.6 + (k - 30) / 40));
      if (k % 6 === 0 && k < 50) G.VFX.sparks(this.x + f * 14, this.y - 4, this.S.energy2, 4, 3);
      return k > 64;
    }

    // Aiko: dispara para o céu e cai uma chuva de flechas à frente
    aiko(k, f, c) {
      if (k < 16) {
        this.set('spup', 0.35 + k / 40);
        if (k % 3 === 0) this.shot({ kind: 'arrow', x: this.x + f * 4, y: this.y - 30, vx: f * 0.6, vy: -8, w: 6, h: 10, life: 26, mult: 0.15, pierce: true });
        return;
      }
      if (k < 70) {
        this.set('idle', (k % 30) / 30, true);
        if (k % 2 === 0) {
          const ax = this.x + f * G.rand(24, 220);
          this.shot({ kind: 'arrow', x: ax - f * 8, y: -10, vx: f * 1.1, vy: 7.5, w: 10, h: 16, life: Math.ceil((G.GROUND + 14) / 7.5), mult: 0.42 * this.pow, kb: 0.4, launch: -0.4 });
        }
        if (k % 8 === 0) G.VFX.dust(this.x + f * G.rand(30, 220), this.y0);
        return;
      }
      this.set('win', Math.min(1, (k - 70) / 16));
      return k > 86;
    }

    // Tetsu: investida, mil estocadas e um golpe final que lança
    tetsu(k, f, c) {
      if (k < 12) {
        this.set('dash', 0); this.trail = true;
        this.x += f * 9;
        this.strike(this.x - f * 10, this.x + f * 44, this.y - 30, this.y + 2, 0.6, 1, 0);
        return;
      }
      if (k < 50) {
        const ph = (k - 12) % 6;
        this.set(ph < 3 ? 'atk1' : 'atk2', 0.35 + (ph % 3) * 0.12);
        if (ph === 0 || ph === 3) {
          this.reset();
          this.strike(this.x, this.x + f * 66, this.y - 32, this.y - 4, 0.32, 0.25, 0);
          const tx = this.x + f * G.rand(30, 62), ty = this.y - G.rand(10, 28);
          G.VFX.particle({ tex: 'streak', color: c, pos: new V3(tx, G.GROUND - ty, 6), life: 6, size: 26, size1: 4, rot: 0, additive: true });
          G.VFX.sparks(tx, ty, this.S.energy2, 2, 2.5);
        }
        return;
      }
      if (k < 66) {
        this.set('atk3', (k - 50) / 16);
        if (k === 54) {
          this.reset();
          this.strike(this.x, this.x + f * 80, this.y - 50, this.y + 2, 1.7, 4, -5);
          G.VFX.flash(this.x + f * 50, this.y - 20, c, 50);
          this.sc.shake(14); G.audio.sfx('heavy');
        }
        return;
      }
      this.trail = false;
      this.set('win', Math.min(1, (k - 66) / 16));
      return k > 82;
    }

    // Kaito: some e corta todo mundo várias vezes deixando sombras
    kaito(k, f, c) {
      if (k < 6) { this.set('atk3', 0.1); return; }
      if (k < 54) {
        this.trail = true;
        if (k % 6 === 0) {
          const live = this.sc.enemies.filter((e) => !e.dead && !e.dying && Math.abs(e.x - this.p.x) < 220);
          const e = live.length ? live[(k / 6) % live.length | 0] : null;
          G.VFX.energySmoke(this.x, this.y, c, 4, 8);
          if (e) { this.x = e.x - Math.sign(e.x - this.p.x || 1) * 18; this.face = Math.sign(e.x - this.x) || 1; this.y = Math.min(this.y0, e.y); }
          else this.x += f * 30;
          G.VFX.energySmoke(this.x, this.y, c, 4, 8);
          this.reset();
          this.strike(this.x - 30, this.x + 30, this.y - 40, this.y + 4, 0.55, 1, -1.5);
          this.sc.fx.push(new G.FX('slash', this.x + this.face * 12, this.y - 16, { flip: this.face < 0 }));
        }
        this.set(k % 12 < 6 ? 'atk1' : 'atk2', 0.5);
        return;
      }
      if (k === 54) { this.reset(); this.strike(this.p.x - 200, this.p.x + 200, G.GROUND - 80, G.GROUND + 20, 1.2, 2, -4); G.VFX.flash(this.x, this.y - 20, c, 80); this.sc.shake(12); G.audio.sfx('heavy'); }
      this.trail = false; this.y = this.y0;
      this.set('win', Math.min(1, (k - 54) / 16));
      return k > 72;
    }

    // Yuki: congela a tela inteira e estilhaça
    yuki(k, f, c) {
      if (k < 20) { this.set('spup', k / 20); this.y = this.y0 - k * 1.2; if (k % 4 === 0) G.VFX.ring(this.x, this.y - 14, c, 30 + k * 3, 'v'); return; }
      if (k === 20) {
        for (const e of this.sc.enemies) if (!e.dead && !e.dying && Math.abs(e.x - this.p.x) < 240) { e.slowT = Math.max(e.slowT || 0, 300); G.VFX.flash(e.x, e.y - e.h / 2, 0xcff4ff, 30); }
        G.VFX.flash(this.x, this.y, 0xcff4ff, 120); this.sc.flash = Math.max(this.sc.flash, 14);
      }
      if (k < 60) {
        this.set('spup', 0.6);
        if (k % 3 === 0) this.shot({ kind: 'ice', x: this.p.x + G.rand(-200, 200), y: -10, vx: G.rand(-0.5, 0.5), vy: 7, w: 12, h: 12, life: Math.ceil((G.GROUND + 14) / 7), mult: 0.35 * this.pow, kb: 0.3, col: 0x8ae8ff });
        return;
      }
      if (k === 60) { this.reset(); this.strike(this.p.x - 240, this.p.x + 240, G.GROUND - 90, G.GROUND + 20, 1.8, 1, -3); this.sc.shake(14); G.audio.sfx('heavy'); }
      this.set('fall', 0.5); this.y = Math.min(this.y0, this.y + 2);
      return k > 78;
    }

    // Goro: avanço com rajada de socos e gancho vulcânico
    goro(k, f, c) {
      if (k < 10) { this.set('dash', 0); this.x += f * 8; this.trail = true; return; }
      if (k < 42) {
        this.set(k % 4 < 2 ? 'atk1' : 'atk2', 0.45);
        if (k % 3 === 0) { this.reset(); this.strike(this.x, this.x + f * 36, this.y - 34, this.y + 2, 0.3, 0.2, 0); G.VFX.sparks(this.x + f * G.rand(14, 30), this.y - G.rand(10, 28), this.S.energy2, 3, 3); }
        return;
      }
      if (k === 44) {
        this.reset(); this.strike(this.x - 10, this.x + f * 60, this.y - 70, this.y + 4, 2.2, 2, -7);
        for (const dx of [10, 40, 70]) this.sc.fx.push(new G.Pillar(this.x + f * dx, c, 30, 18));
        this.sc.shake(20); G.audio.sfx('heavy');
      }
      this.trail = false;
      this.set('spup', Math.min(1, (k - 42) / 20));
      return k > 70;
    }

    // Rin: eclipse que puxa, ceifa e cura o herói
    rin(k, f, c) {
      const R = 110;
      if (k < 14) { this.set('spup', k / 14); this.y = this.y0 - k * 2; return; }
      if (k < 60) {
        this.set('spup', 0.55); this.trail = true;
        this.face = (k >> 2) % 2 ? 1 : -1;
        for (const e of this.sc.enemies) if (!e.dead && !e.dying && !e.D.boss && Math.abs(e.x - this.x) < R + 40) e.x += Math.sign(this.x - e.x) * 1.4;
        if (k % 8 === 0) {
          this.reset();
          const n = this.strike(this.x - R, this.x + R, this.y - 40, this.y0 + 4, 0.55, 0, -0.5);
          if (n) { this.p.hp = Math.min(this.p.st.hp, this.p.hp + Math.round(this.p.st.hp * 0.015 * n)); }
          G.VFX.ring(this.x, this.y - 6, c, R, 'v');
        }
        return;
      }
      if (k === 60) { this.reset(); this.strike(this.x - R, this.x + R, this.y - 60, this.y0 + 4, 1.6, 3, -4); G.VFX.flash(this.x, this.y, 0xff2a6a, 90); this.sc.shake(12); G.audio.sfx('heavy'); }
      this.trail = false; this.set('fall', 0.5); this.y = Math.min(this.y0, this.y + 3);
      return k > 80;
    }

    // Haru: aurora — cura o herói e pilares de luz por toda a tela
    haru(k, f, c) {
      if (k < 16) { this.set('call', k / 16); return; }
      if (k === 16) {
        const n = Math.round(this.p.st.hp * 0.25);
        this.p.hp = Math.min(this.p.st.hp, this.p.hp + n);
        this.p.shieldT = Math.max(this.p.shieldT || 0, 180);
        this.sc.popup('+' + n, this.p.x, this.p.y - 46, '#7affa0', 10);
        G.VFX.flash(this.p.x, this.p.y - 14, 0xffffff, 70);
      }
      if (k < 56) {
        this.set('spup', 0.4);
        if (k % 5 === 0) {
          const x = this.p.x + ((k / 5) % 2 ? 1 : -1) * (20 + (k - 16) * 4.5);
          this.sc.fx.push(new G.Pillar(x, c, 26, 16));
          this.reset();
          this.strike(x - 14, x + 14, G.GROUND - 80, G.GROUND + 10, 0.9, 1.5, -3);
        }
        return;
      }
      this.set('win', Math.min(1, (k - 56) / 16));
      return k > 74;
    }

    draw(ctx, R) {
      const S = this.S, sc = this.sc;
      const v = R.model(this, this.key, Object.assign({ x: this.x, y: this.y, face: this.face, z: -6, glow: S.energy }, HUMAN()));
      const J = v.J;
      G.applyPose(J, G.samplePose(this.pose, this.prog, this.loop));
      G.lookCam(J, this.face);
      if (!this.px0) this.px0 = this.x; G.hairSway(J, this.x - (this.lx ?? this.x), (this.y - (this.ly ?? this.y)), this.face, sc.t, this.trail); this.lx = this.x; this.ly = this.y;
      if (J.scarf) R.scarf(J, this.face, false);
      J.face.set(this.t < 14 ? 4 : 2);
      if (J.pony) J.pony.forEach((sj, i) => { sj.rotation.x = (i ? 0.12 : 0.7) + Math.sin(sc.t * 0.2 + i) * 0.12; });
      const wu = J.weapon.userData;
      if (wu.update) wu.update(sc.t, 1);
      if (wu.edgeMat) wu.edgeMat.opacity = 0.9 + Math.sin(sc.t * 0.3) * 0.1;
      G.VFX.trail(this, wu.tip.getWorldPosition(new V3()), wu.base.getWorldPosition(new V3()), S.energy2, this.trail);
      R.shadow(this.x, 9, -6, this.y);
      if (sc.t % 3 === 0) G.VFX.particle({ tex: 'smoke', color: S.energy, pos: new V3(this.x + G.rand(-8, 8), G.GROUND - this.y + G.rand(0, 20), -10),
        vel: new V3(0, G.rand(0.6, 1.2), 0), life: 26, size: 8, size1: 16, alpha: 0.35, rot: G.rand(0, 6) });
    }
  };
})();
