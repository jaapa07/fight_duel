// Ronin do Véu — golpes máximos únicos de cada herói.
// Usados no DESPERTAR (herói) e no GOLPE EM DUPLA dos heróis de elemento (parceiro).
// Cada golpe tem forma, movimento e efeito próprios — não só a cor.
//   G.ULT[key](s)   s = fonte: { sc, x, y, face, c1, c2, el, hit(e, mult, o), mult(m), heal(frac), p }
'use strict';

(function () {
  const V3 = THREE.Vector3, VX = G.VFX;
  const W = (x, y, z = 0) => new V3(x, G.GROUND - y, z);
  const glow = (c, o = 0.85) => G.Models.glow(c, o);
  const toon = (c, o) => G.Models.toon(c, o);
  const R = G.rand;

  // linha do tempo dentro da cena (roda junto com o jogo e respeita o hitstop)
  class Seq {
    constructor(fn) { this.fn = fn; this.t = 0; this.dead = false; this.layer = 1; }
    update() { if (this.fn(++this.t)) this.dead = true; }
    draw() {}
  }
  const run = (s, fn) => s.sc.fx.push(new Seq(fn));
  // malha 3D com vida e animação própria
  const mesh = (obj, life, tick, mats) => VX.addMesh(obj, { kind: 'custom', life, tick, mats: mats || [] });
  const fadeMats = (e, k) => { for (const m of e.mats) m.opacity = (m.userData.op ?? (m.userData.op = m.opacity)) * Math.min(1, k * 3); };

  const live = (sc) => sc.enemies.filter((e) => !e.dead && !e.dying);
  const onScreen = (sc) => live(sc).filter((e) => e.x > sc.cam - 10 && e.x < sc.cam + G.W + 10);
  // acerta todo inimigo na caixa (uma vez por set)
  const box = (s, x0, x1, y0, y1, mult, kb, launch, set, extra) => {
    const b = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
    let n = 0;
    for (const e of live(s.sc)) {
      if (set && set.has(e)) continue;
      if (!G.overlap(b, e.hurtbox())) continue;
      if (set) set.add(e);
      s.hit(e, mult, { kb: kb * (Math.sign(e.x - s.x) || s.face), launch, x: e.x, y: e.y - e.h / 2 });
      if (extra) extra(e);
      n++;
    }
    return n;
  };
  const elem = (s, e, k = 1) => G.applyElem(e, s.el, s.p, k);
  const shake = (s, n) => s.sc.shake(n);

  G.ULT_NAMES = {
    ren: 'Dragão Azul', mika: 'Tufão de Pétalas', bram: 'Martelo Titânico', aiko: 'Chuva Celeste', tetsu: 'Lança do Cometa',
    kaito: 'Dança das Sombras', yuki: 'Geleira Eterna', goro: 'Punho do Vulcão', rin: 'Lua Sangrenta', haru: 'Domo da Aurora',
    akira: 'Mil Trovões', hotaru: 'Fênix', nami: 'Fúria do Oceano', hayate: 'Olho do Furacão', kuro: 'Ninho de Víboras',
    hana: 'Lótus Sagrada', daichi: 'Fúria da Montanha', tsubaki: 'Jardim de Chamas', sakura: 'Mil Pétalas', jun: 'Tempestade Final',
    touya: 'Zero Absoluto',
  };
  G.ULT = {
    // ----------------------------------------------------------- REN: Dragão Azul
    ren(s) {
      VX.dragon(s.x, s.y, s.face, s.c1, s.c2);
      s.sc.shots.push(new G.Shot({ owner: 'player', partner: s.partner, x: s.x - s.face * 220, y: s.y - 40, vx: s.face * 5.2, w: 60, h: 70,
        life: 120, pierce: true, mult: s.mult(2.2), kb: 3 * s.face, launch: -3 }));
    },

    // ----------------------------------------------------------- MIKA: Tufão de Pétalas (tornado que anda e puxa)
    mika(s) {
      const g = new THREE.Group(), mats = [];
      for (let i = 0; i < 9; i++) {
        const m = glow(i % 2 ? s.c2 : s.c1, 0.55); mats.push(m);
        const r = new THREE.Mesh(new THREE.TorusGeometry(10 + i * 4, 1.6, 4, 24), m);
        r.rotation.x = Math.PI / 2; r.position.y = i * 12; g.add(r);
      }
      let cx = s.x + s.face * 30;
      g.position.copy(W(cx, s.y, 4));
      mesh(g, 100, (e, k) => { g.rotation.y += 0.35; g.position.x = cx; g.children.forEach((r, i) => { r.scale.setScalar(1 + Math.sin(e.t * 0.2 + i) * 0.08); }); fadeMats(e, k); }, mats);
      const set = new Set();
      run(s, (t) => {
        cx += s.face * 2.2;
        if (t % 3 === 0) VX.particle({ color: t % 2 ? s.c1 : s.c2, pos: W(cx + R(-20, 20), s.y - R(0, 90), 6), vel: new V3(R(-1, 1), R(0.5, 1.5), 0), life: 30, size: 3, size1: 1 });
        for (const e of live(s.sc)) if (Math.abs(e.x - cx) < 70 && !e.D.boss) e.x += (cx - e.x) * 0.12;
        if (t % 8 === 0) { set.clear(); box(s, cx - 30, cx + 30, s.y - 110, s.y + 4, 0.32, 0.3, -1.5, set); }
        if (t === 96) { box(s, cx - 50, cx + 50, s.y - 140, s.y + 4, 1.4, 3, -7); VX.hit(cx, s.y - 40, s.c1, true); shake(s, 10); }
        return t >= 96;
      });
    },

    // ----------------------------------------------------------- BRAM: Martelo Titânico (cai do céu)
    bram(s) {
      const g = new THREE.Group(), pivot = new THREE.Group();
      const metal = toon(0x6a5a50, { emissive: s.c1, emissiveIntensity: 0.35 });
      const head = new THREE.Mesh(new THREE.BoxGeometry(46, 30, 30), metal); head.position.y = 70;
      const band = new THREE.Mesh(new THREE.BoxGeometry(48, 6, 32), glow(s.c2, 0.9)); band.position.y = 70;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 74, 8), toon(0x4a2e1c)); handle.position.y = 34;
      pivot.add(head, band, handle); g.add(pivot);
      const hx = s.x + s.face * 70;
      g.position.copy(W(hx - s.face * 40, s.y, 10));
      pivot.rotation.z = s.face * 1.6;
      mesh(g, 60, (e) => {
        const t = e.t;
        if (t < 16) pivot.rotation.z = s.face * (1.6 + t * 0.03);
        else if (t < 24) pivot.rotation.z = s.face * (2.08 - (t - 16) / 8 * 3.65);
        else pivot.rotation.z = -s.face * 1.57;
        if (t > 44) g.position.y -= 3;
      });
      run(s, (t) => {
        if (t < 16 && t % 3 === 0) VX.energySmoke(hx, s.y - 60, s.c1, 2, 9);
        if (t === 24) {
          shake(s, 22); s.sc.flash = Math.max(s.sc.flash, 10); G.audio.sfx('stomp');
          VX.ring(hx, s.y, s.c1, 130); VX.smoke(hx, s.y, 0x7a6050, 8, 14);
          for (const dx of [-80, -40, 0, 40, 80]) VX.spikes(hx + dx, s.c1);
          box(s, hx - 100, hx + 100, s.y - 70, s.y + 4, 3.0, 4, -6);
        }
        return t > 30;
      });
    },

    // ----------------------------------------------------------- AIKO: Chuva de Flechas Celestes
    aiko(s) {
      const arrows = [];
      for (let i = 0; i < 28; i++) {
        const g = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 22, 5), glow(s.c2, 0.9));
        const tip = new THREE.Mesh(new THREE.ConeGeometry(2, 6, 4), glow(s.c1, 0.95)); tip.position.y = -14; tip.rotation.x = Math.PI;
        g.add(shaft, tip);
        const x = s.x + s.face * (20 + i * 9 + R(-6, 6)), delay = i * 2 + R(0, 4) | 0;
        g.position.copy(W(x - s.face * 30, s.y - 200, R(-10, 10))); g.rotation.z = s.face * 0.25; g.visible = false;
        arrows.push({ g, x, delay });
        mesh(g, delay + 40, (e) => {
          const tt = e.t - delay; if (tt < 0) return; g.visible = true;
          const f = Math.min(1, tt / 12);
          g.position.x = x - s.face * 30 * (1 - f); g.position.y = (G.GROUND - s.y + 200) * (1 - f) + (G.GROUND - s.y);
        });
      }
      run(s, (t) => {
        for (const a of arrows) if (t === a.delay + 12) {
          VX.sparks(a.x, s.y - 2, s.c1, 4, 2); VX.dust(a.x, s.y);
          box(s, a.x - 12, a.x + 12, s.y - 60, s.y + 4, 0.5, 0.5, -1.5);
        }
        return t > 80;
      });
    },

    // ----------------------------------------------------------- TETSU: Lança do Cometa (atravessa a tela)
    tetsu(s) {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 150, 10), toon(0xc0c4d0, { emissive: s.c1, emissiveIntensity: 0.4 }));
      shaft.rotation.z = Math.PI / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(11, 34, 6), glow(s.c2, 0.95)); tip.rotation.z = -Math.PI / 2 * s.face; tip.position.x = s.face * 92;
      const aura = new THREE.Mesh(new THREE.CylinderGeometry(9, 2, 190, 10, 1, true), glow(s.c1, 0.4)); aura.rotation.z = Math.PI / 2 * s.face;
      g.add(shaft, tip, aura);
      let x = s.x - s.face * 160;
      g.position.copy(W(x, s.y - 26, 8));
      mesh(g, 70, () => { g.position.x = x; aura.rotation.x += 0.3; });
      const set = new Set();
      run(s, (t) => {
        if (t < 8) return false;
        x += s.face * 10;
        VX.particle({ tex: 'smoke', color: s.c1, pos: W(x - s.face * 70, s.y - 26 + R(-6, 6), 6), vel: new V3(-s.face * 0.5, R(-0.3, 0.3), 0), life: 24, size: 8, size1: 18, alpha: 0.6 });
        if (box(s, x, x + s.face * 100, s.y - 50, s.y + 4, 2.5, 4, -4, set)) shake(s, 6);
        return t > 66;
      });
    },

    // ----------------------------------------------------------- KAITO: Dança das Sombras (cortes em X em todos)
    kaito(s) {
      const tg = onScreen(s.sc);
      run(s, (t) => {
        if (t === 1) VX.smoke(s.x, s.y, 0x2a2040, 10, 14);
        for (let i = 0; i < Math.max(6, tg.length * 2); i++) {
          if (t !== 6 + i * 4) continue;
          const e = tg.length ? tg[i % tg.length] : null;
          const x = e ? e.x : s.x + s.face * (30 + i * 14), y = e ? e.y - e.h / 2 : s.y - 20;
          VX.slash(x, y, i % 2 ? 1 : -1, s.c1, { r: 26, tilt: i % 2 ? 0.8 : -0.8, life: 10 });
          VX.smoke(x, y + 10, 0x1a1428, 2, 8);
          if (e && !e.dead) s.hit(e, 0.45, { kb: 0.5, launch: -1, x, y });
        }
        const last = 10 + Math.max(6, tg.length * 2) * 4;
        if (t === last) {
          for (const e of onScreen(s.sc)) { VX.slash(e.x, e.y - e.h / 2, 1, s.c2, { r: 40, tilt: 0.8 }); VX.slash(e.x, e.y - e.h / 2, -1, s.c2, { r: 40, tilt: -0.8 }); s.hit(e, 1.2, { kb: 3, launch: -4, x: e.x, y: e.y }); }
          shake(s, 12); s.sc.flash = Math.max(s.sc.flash, 8);
        }
        return t > last;
      });
    },

    // ----------------------------------------------------------- YUKI: Geleira Eterna (cristais brotam em fila)
    yuki(s) {
      const iceM = toon(0xbfe8ff, { emissive: 0x3a80c0, emissiveIntensity: 0.45, transparent: true, opacity: 0.92 });
      run(s, (t) => {
        for (let i = 0; i < 10; i++) if (t === 4 + i * 4) {
          const x = s.x + s.face * (30 + i * 24);
          const g = new THREE.Group();
          for (let j = 0; j < 3; j++) {
            const c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), iceM);
            const h = 24 + i * 3 + j * 8; c.scale.set(6, h, 6); c.position.set(R(-6, 6), h * 0.5, R(-6, 6)); c.rotation.z = R(-0.35, 0.35); g.add(c);
          }
          g.position.copy(W(x, s.y, 2)); g.scale.y = 0.05;
          mesh(g, 70 - i * 2, (e) => { g.scale.y = Math.min(1, e.t / 5); if (e.t > e.life - 8) { g.scale.multiplyScalar(0.85); } });
          VX.sparks(x, s.y - 10, 0xdff8ff, 5, 2.5);
          box(s, x - 16, x + 16, s.y - 70, s.y + 4, 0.5, 0.5, -3, null, (e) => { e.slowT = Math.max(e.slowT || 0, 300); });
        }
        if (t === 66) { for (let i = 0; i < 10; i++) VX.sparks(s.x + s.face * (30 + i * 24), s.y - 20, 0xdff8ff, 8, 3.5); box(s, s.x, s.x + s.face * 270, s.y - 80, s.y + 4, 0.8, 2, -2); G.audio.sfx('heavy'); }
        return t > 66;
      });
    },

    // ----------------------------------------------------------- GORO: Punho do Vulcão (punho de pedra sai do chão)
    goro(s) {
      const g = new THREE.Group();
      const rock = toon(0x5a4030, { emissive: s.c1, emissiveIntensity: 0.3, flatShading: true });
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(26, 0), rock); fist.scale.set(1, 1.15, 0.9); g.add(fist);
      for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(9, 14, 10), rock); f.position.set(-13 + i * 9, 22, 12); g.add(f); }
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(16, 22, 90, 7), rock); arm.position.y = -60; g.add(arm);
      const cracks = new THREE.Mesh(new THREE.DodecahedronGeometry(27, 0), glow(s.c1, 0.35)); g.add(cracks);
      const near = live(s.sc).filter((e) => Math.abs(e.x - s.x) < 230).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
      const fx = near ? near.x : s.x + s.face * 55;
      g.position.copy(W(fx, s.y + 90, 0));
      mesh(g, 60, (e) => {
        const t = e.t;
        g.position.y = (G.GROUND - s.y) + (t < 14 ? -90 + t * 13 : t < 40 ? 92 : 92 - (t - 40) * 9);
        g.rotation.y += 0.04;
      });
      run(s, (t) => {
        if (t === 2) { shake(s, 12); VX.smoke(fx, s.y, 0x6a5040, 6, 12); }
        if (t < 14 && t % 2 === 0) VX.embers(fx, s.y, s.c1, 3);
        if (t === 10) { box(s, fx - 60, fx + 60, s.y - 130, s.y + 4, 3.0, 1, -8); VX.hit(fx, s.y - 40, s.c1, true); G.audio.sfx('stomp'); s.sc.flash = Math.max(s.sc.flash, 8); }
        // o punho afunda e solta lava em volta
        if (t === 40) { shake(s, 14); G.audio.sfx('stomp'); VX.ring(fx, s.y, s.c1, 110); for (const dx of [-70, -35, 35, 70]) VX.pillar(fx + dx, s.c1, 18, 12);
          box(s, fx - 100, fx + 100, s.y - 80, s.y + 4, 1.6, 3, -4, null, (e) => G.applyElem(e, 'fogo', s.p, 1.5)); }
        return t > 42;
      });
    },

    // ----------------------------------------------------------- RIN: Lua Sangrenta (foice gigante girando)
    rin(s) {
      const g = new THREE.Group();
      const moon = VX.crescentMesh(s.c1, 50); VX.group.remove(moon); g.add(moon);
      const moon2 = VX.crescentMesh(s.c2, 50); VX.group.remove(moon2); moon2.rotation.z = Math.PI; g.add(moon2);
      let x = s.x + s.face * 20;
      g.position.copy(W(x, s.y - 40, 10));
      mesh(g, 90, (e, k) => { g.rotation.z -= s.face * 0.32; g.position.x = x; const sc = Math.min(1, e.t / 10); g.scale.setScalar(sc); });
      const set = new Set();
      run(s, (t) => {
        x += s.face * 2.6;
        if (t % 6 === 0) { set.clear(); const n = box(s, x - 55, x + 55, s.y - 100, s.y + 4, 0.4, 0.4, -1.5, set); if (n) s.heal(0.012 * n); }
        if (t === 86) { VX.hit(x, s.y - 40, s.c1, true); box(s, x - 70, x + 70, s.y - 110, s.y + 4, 1.2, 3, -4); }
        return t >= 86;
      });
    },

    // ----------------------------------------------------------- HARU: Domo da Aurora (cura, escudo e empurra)
    haru(s) {
      const m = glow(s.c1, 0.35), m2 = glow(0xffffff, 0.25);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 4, 40), m2); rim.rotation.x = Math.PI / 2;
      dome.add(rim);
      dome.position.copy(W(s.x, s.y, 0));
      mesh(dome, 70, (e, k) => { const r = Math.min(150, e.t * 9); dome.scale.set(r, r * 0.8, r * 0.6); fadeMats(e, k); }, [m, m2]);
      s.heal(0.2); if (s.p) s.p.shieldT = Math.max(s.p.shieldT || 0, 240);
      const set = new Set();
      run(s, (t) => {
        const r = Math.min(150, t * 9);
        for (const e of live(s.sc)) if (!set.has(e) && Math.abs(e.x - s.x) < r) { set.add(e); s.hit(e, 1.8, { kb: Math.sign(e.x - s.x) * 6, launch: -3, x: e.x, y: e.y }); VX.sparks(e.x, e.y - 10, s.c1, 5, 3); }
        if (t % 6 === 0) VX.particle({ color: 0xffffff, pos: W(s.x + R(-r, r), s.y - R(0, r * 0.6), 4), vel: new V3(0, 0.6, 0), life: 30, size: 3, size1: 0.5 });
        return t > 30;
      });
    },

    // ----------------------------------------------------------- AKIRA: Mil Trovões (raios em todos)
    akira(s) {
      run(s, (t) => {
        if (t % 4 === 0 && t <= 56) {
          const tg = onScreen(s.sc);
          const e = tg.length ? tg[(t / 4) % tg.length | 0] : null;
          const x = e ? e.x : s.sc.cam + R(20, G.W - 20);
          VX.pillar(x, s.c1, 12, 7); VX.sparks(x, s.y - 4, 0xffffff, 6, 3);
          // zigue-zague do raio
          for (let i = 0; i < 6; i++) VX.particle({ tex: 'streak', color: s.c1, pos: W(x + R(-8, 8), s.y - 20 - i * 26, 8), life: 8, size: 20, size1: 6, rot: Math.PI / 2 + R(-0.6, 0.6) });
          if (e) { s.hit(e, 0.75, { kb: 0, launch: -1.5, x, y: e.y - e.h / 2 }); elem(s, e, 1); }
          if (t % 12 === 0) { shake(s, 5); G.audio.sfx('heavy'); s.sc.flash = Math.max(s.sc.flash, 3); }
        }
        return t > 60;
      });
    },

    // ----------------------------------------------------------- HOTARU: Fênix (ave de fogo atravessa a tela)
    hotaru(s) {
      const g = new THREE.Group(), mats = [glow(s.c1, 0.8), glow(s.c2, 0.9)];
      const body = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), mats[1]); body.scale.set(1.8, 0.8, 0.8); g.add(body);
      const headM = new THREE.Mesh(new THREE.SphereGeometry(6, 10, 8), mats[1]); headM.position.x = 18; g.add(headM);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(2.5, 8, 5), mats[0]); beak.rotation.z = -Math.PI / 2; beak.position.x = 26; g.add(beak);
      const wsh = new THREE.Shape(); wsh.moveTo(0, 0); wsh.quadraticCurveTo(20, 30, 10, 60); wsh.quadraticCurveTo(-4, 40, -16, 46); wsh.quadraticCurveTo(-6, 20, -20, 18); wsh.quadraticCurveTo(-6, 6, 0, 0);
      const wgeo = new THREE.ShapeGeometry(wsh);
      mats[0].side = THREE.DoubleSide;
      const wings = [1, -1].map((sz) => { const w = new THREE.Mesh(wgeo, mats[0]); w.rotation.x = sz * Math.PI / 2; g.add(w); return w; });
      for (let i = 0; i < 4; i++) { const tl = new THREE.Mesh(new THREE.ConeGeometry(3, 34, 4), mats[0]); tl.rotation.z = Math.PI / 2 + (i - 1.5) * 0.25; tl.position.x = -26; g.add(tl); }
      g.scale.set(s.face * 1.5, 1.5, 1.5);
      let x = s.x - s.face * 140, y = s.y - 90;
      g.position.copy(W(x, y, 14));
      mesh(g, 76, (e) => {
        g.position.set(x, G.GROUND - y, 14);
        const fl = Math.sin(e.t * 0.5) * 0.9;
        wings[0].rotation.x = Math.PI / 2 - 0.4 + fl; wings[1].rotation.x = -Math.PI / 2 + 0.4 - fl;
      }, mats);
      const set = new Set();
      run(s, (t) => {
        x += s.face * 6.5; y = s.y - 90 + Math.min(70, t * 3) - Math.max(0, t - 40) * 2.5;
        VX.embers(x - s.face * 20, y, s.c1, 3);
        if (t % 2 === 0) VX.particle({ tex: 'smoke', color: s.c1, pos: W(x - s.face * 30, y, 10), vel: new V3(0, 0.5, 0), life: 26, size: 10, size1: 22, alpha: 0.5 });
        box(s, x - 40, x + 40, y - 30, y + 50, 2.2, 3, -4, set, (e) => elem(s, e, 1.5));
        return t > 72;
      });
    },

    // ----------------------------------------------------------- NAMI: Fúria do Oceano (onda gigante)
    nami(s) {
      const m = glow(s.c1, 0.6), m2 = glow(0xe8f8ff, 0.7);
      const g = new THREE.Group();
      const wave = new THREE.Mesh(new THREE.CylinderGeometry(55, 55, 160, 18, 1, true, 0, Math.PI), m); wave.rotation.x = Math.PI / 2; wave.rotation.z = s.face > 0 ? 0 : Math.PI;
      const foam = new THREE.Mesh(new THREE.TorusGeometry(55, 4, 4, 18, Math.PI), m2); foam.rotation.z = wave.rotation.z;
      g.add(wave, foam);
      let x = s.x - s.face * 40;
      g.position.copy(W(x, s.y - 20, -20));
      mesh(g, 90, (e, k) => { g.position.x = x; const h = Math.min(1, e.t / 12); g.scale.set(1, h, 1); fadeMats(e, k); }, [m, m2]);
      const set = new Set();
      run(s, (t) => {
        x += s.face * 3.8;
        if (t % 2 === 0) VX.particle({ color: 0xe8f8ff, pos: W(x + s.face * 40 + R(-6, 6), s.y - R(20, 100), 4), vel: new V3(s.face * R(0.5, 2), R(0.5, 1.5), 0), life: 24, size: 4, size1: 1, grav: -0.05 });
        for (const e of live(s.sc)) if (Math.abs(e.x - (x + s.face * 30)) < 34 && !e.D.boss) e.x += s.face * 3.8;
        if (t % 10 === 0) { set.clear(); box(s, x, x + s.face * 70, s.y - 100, s.y + 4, 0.5, 1, -1, set, (e) => elem(s, e, 0.7)); }
        if (t === 84) { box(s, x, x + s.face * 90, s.y - 110, s.y + 4, 1.4, 5, -5); VX.smoke(x + s.face * 40, s.y, 0xc0e8ff, 8, 14); shake(s, 10); }
        return t >= 84;
      });
    },

    // ----------------------------------------------------------- HAYATE: Olho do Furacão (tornado fixo que suga)
    hayate(s) {
      const g = new THREE.Group(), mats = [];
      for (let i = 0; i < 3; i++) {
        const m = glow(i === 1 ? 0xffffff : s.c1, 0.3 + i * 0.08); mats.push(m);
        const c = new THREE.Mesh(new THREE.CylinderGeometry(50 - i * 12, 6 + i * 2, 190, 16, 6, true), m); c.position.y = 95; g.add(c);
      }
      const cx = s.x + s.face * 90;
      g.position.copy(W(cx, s.y, -4));
      mesh(g, 96, (e, k) => { g.children.forEach((c, i) => { c.rotation.y += 0.25 + i * 0.1; }); g.scale.x = g.scale.z = Math.min(1, e.t / 10); fadeMats(e, k); }, mats);
      const set = new Set();
      run(s, (t) => {
        for (const e of live(s.sc)) if (Math.abs(e.x - cx) < 170 && !e.D.boss) { e.x += Math.sign(cx - e.x) * Math.min(2.5, Math.abs(cx - e.x) * 0.05); }
        if (t % 4 === 0) VX.particle({ tex: 'streak', color: s.c1, pos: W(cx + R(-60, 60), s.y - R(0, 180), 6), vel: new V3(R(-2, 2), 1.5, 0), life: 18, size: 14, size1: 4, rot: R(0, 3) });
        if (t % 6 === 0) { set.clear(); box(s, cx - 40, cx + 40, s.y - 180, s.y + 4, 0.3, 0, -2.5, set); }
        if (t === 90) { box(s, cx - 60, cx + 60, s.y - 200, s.y + 4, 1.5, 3, -9); shake(s, 10); }
        return t >= 90;
      });
    },

    // ----------------------------------------------------------- KURO: Ninho de Víboras (serpentes saem do chão)
    kuro(s) {
      const tg = onScreen(s.sc).slice(0, 6);
      const n = Math.max(4, tg.length);
      for (let i = 0; i < n; i++) {
        const e0 = tg[i] || null;
        const tx = e0 ? e0.x : s.x + s.face * (40 + i * 40), sx = tx - s.face * 40 + R(-10, 10);
        const g = new THREE.Group(), m = glow(s.c1, 0.85), mh = glow(s.c2, 0.95);
        const segs = [];
        for (let j = 0; j < 10; j++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(4.5 - j * 0.3, 8, 6), j === 0 ? mh : m); g.add(sp); segs.push(sp); }
        for (const z of [-2, 2]) { const fang = new THREE.Mesh(new THREE.ConeGeometry(0.8, 5, 4), mh); fang.position.set(4, -3, z); fang.rotation.z = Math.PI; segs[0].add(fang); }
        g.position.set(0, 0, R(-8, 8));
        const delay = i * 5;
        mesh(g, delay + 50, (e) => {
          const tt = Math.max(0, e.t - delay);
          segs.forEach((sp, j) => {
            const u = Math.max(0, Math.min(1, (tt - j * 1.2) / 18));
            const x = sx + (tx - sx) * u, y = Math.sin(u * Math.PI) * 50;
            sp.position.set(x, G.GROUND - s.y + y + Math.sin(tt * 0.4 + j) * 2, 0);
            sp.visible = tt > j * 1.2;
          });
        }, [m, mh]);
        run(s, (t) => {
          if (t === delay + 1) VX.smoke(sx, s.y, 0x2a3a20, 3, 8);
          if (t === delay + 18) { box(s, tx - 16, tx + 16, s.y - 60, s.y + 4, 0.7, 1, -2, null, (e) => { elem(s, e, 2); }); VX.sparks(tx, s.y - 14, s.c1, 6, 2.5); }
          return t > delay + 20;
        });
      }
    },

    // ----------------------------------------------------------- HANA: Lótus Sagrada (flor gigante que cura)
    hana(s) {
      const g = new THREE.Group(), mats = [glow(s.c1, 0.75), glow(0xffffff, 0.8), glow(s.c2, 0.6)];
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + ring * 0.3;
        const p = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mats[ring]);
        p.scale.set(8 - ring * 2, 2, 22 - ring * 6);
        const piv = new THREE.Group(); piv.rotation.y = a; p.position.z = 18 - ring * 6; p.rotation.x = -0.3 - ring * 0.5; piv.add(p); g.add(piv);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), mats[1]); core.position.y = 3; g.add(core);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(20, 30, 300, 16, 1, true), mats[2]); beam.position.y = 150; g.add(beam);
      g.position.copy(W(s.x, s.y, 0));
      mesh(g, 80, (e, k) => { const sc = Math.min(1, e.t / 14); g.scale.setScalar(sc * 1.6); g.rotation.y += 0.03; beam.scale.x = beam.scale.z = 0.4 + Math.sin(e.t * 0.2) * 0.1; fadeMats(e, k); }, mats);
      s.heal(0.3);
      run(s, (t) => {
        if (t % 3 === 0) VX.particle({ color: t % 2 ? s.c1 : 0xffffff, pos: W(s.x + R(-60, 60), s.y - R(0, 120), 4), vel: new V3(R(-0.3, 0.3), 0.8, 0), life: 40, size: 3.5, size1: 1 });
        if (t === 20 || t === 44) for (const e of onScreen(s.sc)) { VX.pillar(e.x, s.c2, 18, 10); s.hit(e, 0.9, { kb: 0, launch: -3, x: e.x, y: e.y }); }
        return t > 50;
      });
    },

    // ----------------------------------------------------------- DAICHI: Fúria da Montanha (picos de rocha em onda)
    daichi(s) {
      const rock = toon(0x7a5a3a, { emissive: s.c1, emissiveIntensity: 0.2, flatShading: true });
      run(s, (t) => {
        for (let i = 0; i < 10; i++) if (t === 4 + i * 4) {
          const x = s.x + s.face * (30 + i * 30), h = 50 + i * 7;
          const g = new THREE.Group();
          const c = new THREE.Mesh(new THREE.ConeGeometry(14 + i, h, 6), rock); c.position.y = h / 2; g.add(c);
          for (const dx of [-14, 14]) { const c2 = new THREE.Mesh(new THREE.ConeGeometry(7, h * 0.5, 5), rock); c2.position.set(dx, h * 0.25, R(-6, 6)); c2.rotation.z = -dx * 0.02; g.add(c2); }
          g.position.copy(W(x, s.y + h, 0));
          mesh(g, 54 - i * 3, (e) => { g.position.y = (G.GROUND - s.y) - h * Math.max(0, 1 - e.t / 5); if (e.t > e.life - 10) g.position.y -= (e.t - e.life + 10) * 3; });
          shake(s, 5); VX.smoke(x, s.y, 0x7a6050, 3, 10); G.audio.sfx('stomp');
          box(s, x - 22, x + 22, s.y - h, s.y + 4, 0.8, 0.3, -5.5, null, (e) => elem(s, e, 1));
        }
        return t > 44;
      });
    },

    // ----------------------------------------------------------- TSUBAKI: Jardim de Chamas (flores de fogo explodem em volta)
    tsubaki(s) {
      const flowers = [];
      for (let i = 0; i < 8; i++) {
        const x = s.x + (i - 3.5) * 28, g = new THREE.Group(), mats = [glow(s.c1, 0.85), glow(s.c2, 0.9)];
        for (let j = 0; j < 6; j++) { const p = new THREE.Mesh(new THREE.ConeGeometry(3.5, 12, 4), mats[0]); const pv = new THREE.Group(); pv.rotation.y = j / 6 * Math.PI * 2; p.position.z = 5; p.rotation.x = 1.0; pv.add(p); g.add(pv); }
        const c = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), mats[1]); g.add(c);
        g.position.copy(W(x, s.y - 2, R(-6, 6))); g.scale.setScalar(0.01);
        flowers.push({ x, g, at: 30 + i * 4 });
        mesh(g, 36 + i * 4, (e) => { g.scale.setScalar(Math.min(1.4, e.t / 10)); g.rotation.y += 0.08; }, mats);
      }
      run(s, (t) => {
        if (t < 30 && t % 3 === 0) VX.embers(s.x + R(-110, 110), s.y, s.c1, 2);
        for (const f of flowers) if (t === f.at) {
          VX.hit(f.x, s.y - 10, s.c1, true); VX.ring(f.x, s.y, s.c1, 40); G.audio.sfx('heavy');
          box(s, f.x - 26, f.x + 26, s.y - 60, s.y + 4, 0.6, 2, -3.5, null, (e) => elem(s, e, 1.2));
        }
        return t > 62;
      });
    },

    // ----------------------------------------------------------- SAKURA: Mil Pétalas (rajada de cortes de katana)
    sakura(s) {
      run(s, (t) => {
        if (t % 2 === 0) for (let i = 0; i < 3; i++) VX.particle({ color: i % 2 ? s.c1 : 0xffffff, pos: W(s.x + s.face * R(0, 170), s.y - R(0, 70), 6), vel: new V3(s.face * R(1, 3), R(-0.5, 0.8), 0), life: 30, size: 3, size1: 1, rot: R(0, 6) });
        if (t >= 4 && t <= 46 && t % 3 === 0) {
          const x = s.x + s.face * R(20, 160), y = s.y - R(10, 50);
          VX.slash(x, y, Math.random() < 0.5 ? 1 : -1, t % 2 ? s.c1 : 0xffffff, { r: R(18, 30), tilt: R(-1.2, 1.2), life: 8 });
          box(s, x - 22, x + 22, y - 26, y + 26, 0.22, 0.2, -0.8);
        }
        if (t === 54) {
          VX.slash(s.x + s.face * 90, s.y - 26, s.face, 0xffffff, { r: 90, tilt: 0, len: 2.8, life: 16 });
          box(s, s.x, s.x + s.face * 180, s.y - 70, s.y + 4, 1.5, 4, -4);
          shake(s, 12); s.sc.flash = Math.max(s.sc.flash, 8); G.audio.sfx('heavy');
        }
        return t > 56;
      });
    },

    // ----------------------------------------------------------- JUN: Tempestade Final (nuvem que dispara raios em cadeia)
    jun(s) {
      const g = new THREE.Group(), m = toon(0x3a3450, { transparent: true, opacity: 0.95 }), mg = glow(s.c1, 0.5);
      for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(R(12, 20), 10, 8), m); c.position.set((i - 4) * 16, R(-6, 6), R(-8, 8)); g.add(c); }
      const glowIn = new THREE.Mesh(new THREE.SphereGeometry(40, 10, 8), mg); glowIn.scale.set(2.2, 0.6, 0.8); g.add(glowIn);
      let cx = s.x + s.face * 60;
      g.position.copy(W(cx, s.y - 130, -10));
      mesh(g, 84, (e) => { g.position.x = cx; mg.opacity = 0.2 + (e.t % 8 < 2 ? 0.6 : 0); }, [mg]);
      run(s, (t) => {
        cx += s.face * 1.2;
        if (t >= 10 && t <= 74 && t % 8 === 2) {
          const tg = live(s.sc).filter((e) => Math.abs(e.x - cx) < 170);
          const e = tg.length ? tg[(t / 8 | 0) % tg.length] : null;
          const x = e ? e.x : cx + R(-80, 80);
          VX.pillar(x, s.c1, 10, 6); s.sc.flash = Math.max(s.sc.flash, 3); G.audio.sfx('heavy');
          if (e) { s.hit(e, 0.6, { kb: 0, launch: -2, x, y: e.y - e.h / 2 }); elem(s, e, 1);
            // salta para os vizinhos
            let cur = e; const hit = new Set([e]);
            for (let i = 0; i < 3; i++) {
              const nb = live(s.sc).find((o) => !hit.has(o) && Math.abs(o.x - cur.x) < 70);
              if (!nb) break; hit.add(nb);
              VX.particle({ tex: 'streak', color: s.c1, pos: W((cur.x + nb.x) / 2, nb.y - nb.h / 2, 8), life: 8, size: Math.abs(nb.x - cur.x), size1: 10, rot: 0 });
              s.hit(nb, 0.35, { kb: 0, launch: 0, x: nb.x, y: nb.y - nb.h / 2 }); cur = nb;
            }
          }
        }
        return t > 76;
      });
    },

    // ----------------------------------------------------------- TOUYA: Zero Absoluto (congela tudo e estilhaça)
    touya(s) {
      const tg = onScreen(s.sc);
      const iceM = toon(0xcff4ff, { emissive: 0x4aa0e0, emissiveIntensity: 0.5, transparent: true, opacity: 0.8 });
      s.sc.flash = Math.max(s.sc.flash, 16);
      for (const e of tg) {
        const blk = new THREE.Mesh(new THREE.OctahedronGeometry(1, 1), iceM);
        blk.scale.set(e.w * 0.9 + 8, e.h * 0.75 + 8, 14);
        mesh(blk, 56, (m) => { blk.position.copy(W(e.x, e.y - e.h / 2, 4)); if (m.t > 48) blk.scale.multiplyScalar(1.12); });
        e.slowT = Math.max(e.slowT || 0, 60);
        if (!e.D.boss) { e.stunT = Math.max(e.stunT || 0, 50); e.stunCol = 0x8ae8ff; }
      }
      // chão congelado
      const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 32), glow(0xdff8ff, 0.4)); floor.rotation.x = -Math.PI / 2;
      floor.position.copy(W(s.x, s.y - 0.5, 0));
      mesh(floor, 60, (e, k) => { const r = Math.min(260, e.t * 18); floor.scale.set(r, r * 0.5, 1); floor.material.opacity = 0.4 * k; });
      run(s, (t) => {
        if (t % 3 === 0) VX.particle({ color: 0xffffff, pos: W(s.sc.cam + R(0, G.W), s.y - R(0, 150), 10), vel: new V3(R(-0.5, 0.5), -0.6, 0), life: 40, size: 2.5, size1: 1 });
        if (t === 50) {
          G.audio.sfx('heavy'); shake(s, 16); s.sc.flash = Math.max(s.sc.flash, 10);
          for (const e of tg) if (!e.dead && !e.dying) { VX.sparks(e.x, e.y - e.h / 2, 0xdff8ff, 14, 4.5); s.hit(e, 2.6, { kb: 2, launch: -4, x: e.x, y: e.y - e.h / 2 }); }
        }
        return t > 52;
      });
    },
  };

  // fonte de dano para o herói (Despertar) e para o parceiro (Golpe em Dupla)
  G.ultFromPlayer = (p, c1, c2) => {
    const form = G.formOf(p.key), pw = form >= 2 ? 1.85 : form >= 1 ? 1.35 : 1, sc = p.scene;
    // golpe máximo: usa o melhor entre força (ATK) e magia (ESP) — heróis físicos também têm um Despertar forte
    const um = (m) => m * pw * Math.max(p.st.esp, p.st.atk * 0.85) / p.st.atk * (1 + p.st.specMul) * (p.lvMul || 1);
    return { sc, x: p.x, y: p.y, face: p.face, c1, c2, el: p.H.el, p, partner: false,
      mult: um,
      hit: (e, m, o) => sc.damageEnemy(e, um(m), Object.assign({ special: true }, o)),
      heal: (f) => { const n = Math.round(p.st.hp * f); p.hp = Math.min(p.st.hp, p.hp + n); sc.popup('+' + n, p.x, p.y - 44, '#7affa0', 9); } };
  };
  G.ultFromPartner = (pt) => {
    const sc = pt.sc, p = pt.p, el = pt.H.el;
    return { sc, x: pt.x, y: pt.y, face: pt.face, c1: pt.S.energy, c2: pt.S.energy2, el, p, partner: true,
      mult: (m) => m * pt.pow * 0.8,
      hit: (e, m, o) => sc.damageEnemy(e, m * pt.pow * 0.8, Object.assign({ special: true, partner: true, el }, o)),
      heal: (f) => { const n = Math.round(p.st.hp * f); p.hp = Math.min(p.st.hp, p.hp + n); sc.popup('+' + n, p.x, p.y - 44, '#7affa0', 9); } };
  };

  // Golpe em Dupla dos heróis sem super próprio: o parceiro posa e solta o golpe máximo dele
  G.Partner.prototype.ult = function (k, f) {
    if (k < 12) { this.set('spup', k / 12); this.trail = true; this.y = this.y0 - Math.sin(k / 12 * Math.PI) * 14; return; }
    if (k === 12) { this.y = this.y0; G.ULT[this.key](G.ultFromPartner(this)); this.sc.shake(8); G.audio.sfx('heavy'); }
    if (k < 70) { this.set('atk3', Math.min(1, (k - 12) / 10)); this.trail = false; return; }
    this.set('win', Math.min(1, (k - 70) / 12));
    return k > 84;
  };
  const pUpdate = G.Partner.prototype.update;
  G.Partner.prototype.update = function () {
    // heróis de elemento (sem super próprio): troca o super genérico pelo golpe máximo deles
    if (!G.Partner.prototype.hasOwnProperty(this.key) && G.ULT[this.key]) {
      const sc = this.sc, t = ++this.t;
      for (const e of sc.enemies) e.slowT = Math.max(e.slowT || 0, 3);
      if (t <= 14) { this.set('call', t / 14); this.trail = false; return; }
      if (this.ult(t - 14, this.face)) { G.VFX.energySmoke(this.x, this.y, this.S.energy, 10, 11); G.VFX.smoke(this.x, this.y, 0x5a5070, 4, 10); this.done = true; }
      return;
    }
    return pUpdate.call(this);
  };
})();
