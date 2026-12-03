// Ronin do Véu — técnicas e passivas próprias de cada herói.
// Cada técnica: { start(p, d), update(p, t, d) -> true quando acaba }.
// d.pose / d.prog trocam a pose 3D. land(p) roda quando o mergulho (↓C no ar) toca o chão.
'use strict';

(function () {
  const hexOf = (p) => parseInt(p.H.color.slice(1), 16);
  const L = G.TL = {
    // dano em área (técnica): cada inimigo uma vez por "set"
    area(p, x0, x1, y0, y1, mult, kb, launch, set, extra) {
      const box = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
      let n = 0;
      for (const e of p.scene.enemies) {
        if (e.dead || e.dying || (set && set.has(e))) continue;
        if (!G.overlap(box, e.hurtbox())) continue;
        if (set) set.add(e);
        p.scene.damageEnemy(e, p.specMult(mult), { kb: kb * (Math.sign(e.x - p.x) || p.face), launch, special: true, x: e.x, y: e.y - e.h / 2 });
        if (extra) extra(e);
        n++;
      }
      return n;
    },
    // no ar a área desce até o chão (acerta quem está embaixo)
    around(p, r, mult, kb, launch, set, extra) { return L.area(p, p.x - r, p.x + r, p.y - 44, p.y + (p.ground ? 6 : 46), mult, kb, launch, set, extra); },
    front(p, w, mult, kb, launch, set, extra, h = 30) { return L.area(p, p.x, p.x + p.face * w, p.y - h, p.y + (p.ground ? 4 : 46), mult, kb, launch, set, extra); },
    shot(p, o) { const s = new G.Shot(Object.assign({ owner: 'player' }, o)); p.scene.shots.push(s); return s; },
    slow(e, t = 180) { e.slowT = Math.max(e.slowT || 0, t); },
    ring(p, r, col) { p.scene.fx.push(new G.Ring(p.x, p.y - 1, col || p.H.color, r, 3)); },
    pillar(x, col, life, w) { G.scene.fx.push(new G.Pillar(x, col, life || 26, w || 14)); },
    heal(p, frac) {
      const n = Math.round(p.st.hp * frac);
      p.hp = Math.min(p.st.hp, p.hp + n);
      p.scene.popup('+' + n, p.x, p.y - 44, '#7affa0', 9);
    },
    nearest(p, max) {
      let best = null;
      for (const e of p.scene.enemies) if (!e.dead && !e.dying && Math.abs(e.x - p.x) < max && (!best || Math.abs(e.x - p.x) < Math.abs(best.x - p.x))) best = e;
      return best;
    },
    // giro subindo (várias batidas)
    riseSpin(o) {
      return {
        start(p, d) { p.vy = o.vy || -5.4; p.ground = false; d.hits = new Set(); },
        update(p, t, d) {
          p.vx = p.face * (o.vx || 0.8);
          if (t % (o.every || 6) === 1) d.hits = new Set();
          L.around(p, o.r || 26, o.mult || 0.7, 1, o.launch || -4, d.hits, o.extra && ((e) => o.extra(p, e)));
          if (o.tick) o.tick(p, t, d);
          return (t > 6 && p.ground) || t > 46;
        },
      };
    },
    // rajada no ar: fica parado no ar disparando
    hover(o) {
      return {
        start(p, d) { p.vy = -1.5; d.hits = new Set(); d.pose = o.pose; },
        update(p, t, d) {
          p.vx = 0; p.vy = Math.min(p.vy, 0.15);
          o.tick(p, t, d);
          return t > (o.len || 30);
        },
      };
    },
  };

  // ------------------------------------------------- efeitos de elemento
  G.applyElem = (e, el, p, k = 1) => {
    if (e.dead || e.dying) return;
    const boss = e.D.boss;
    const base = Math.max(1, (p ? p.atk : 10) * 0.22 * k);
    if (el === 'fogo') { e.burnT = Math.max(e.burnT || 0, Math.round(100 * k) + 1); e.burnD = base; }
    else if (el === 'veneno') { e.poisonT = Math.min(360, (e.poisonT || 0) + Math.round(120 * k)); e.poisonD = Math.min(base * 3, (e.poisonD || 0) * 0.8 + base * 0.6); }
    else if (el === 'sombra') { e.rotT = Math.max(e.rotT || 0, Math.round(90 * k) + 1); e.rotD = base * 0.9; }
    else if (el === 'gelo') L.slow(e, Math.round(140 * k));
    else if (el === 'agua') { L.slow(e, Math.round(80 * k)); if (!boss) e.vx += Math.sign(e.x - (p ? p.x : e.x)) * 1.2 * k; }
    else if (el === 'raio') { if (!boss) { e.stunT = Math.max(e.stunT || 0, Math.round(34 * k)); e.stunCol = 0xffe23a; } }
    else if (el === 'terra') { if (!boss) { e.stunT = Math.max(e.stunT || 0, Math.round(22 * k)); e.stunCol = 0xd8b070; } }
    else if (el === 'vento') { if (!boss && !e.D.mini && e.onGround()) { e.vy = -2.2 * k; e.launched = true; } }
    else if (el === 'luz' && p) { if (Math.random() < 0.5 * k) p.hp = Math.min(p.st.hp, p.hp + Math.max(1, Math.round(p.st.hp * 0.006))); }
  };
  G.elemHex = (el) => parseInt(((G.ELEM[el] || {}).col || '#ffffff').slice(1), 16);

  // --------------------------------------------- disparos de cada arma
  L.iceBolt = (p, n) => {
    const f = p.face;
    if (p.H.el && p.H.el !== 'gelo') { // cajado de outro elemento: orbe da cor dele
      const big = n === 2, c = G.elemHex(p.H.el);
      L.shot(p, { big, x: p.x + f * 14, y: p.y - 18, vx: f * (big ? 4.6 : 5.6), w: big ? 18 : 12, h: big ? 16 : 10, life: big ? 46 : 36,
        pierce: big, mult: p.H.dmg[n], kb: big ? 2 : 0.8, launch: big ? -1.5 : 0, col: c, col2: 0xffffff,
        onHit: (e) => { if (p.H.healer) L.heal(p, 0.01); if (p.H.el === 'raio') L.chain(p, e, 2); } });
      return;
    }
    const big = n === 2;
    L.shot(p, { kind: 'ice', big, x: p.x + f * 14, y: p.y - 18, vx: f * (big ? 4.6 : 5.6), w: big ? 18 : 12, h: big ? 16 : 10, life: big ? 46 : 36,
      pierce: big, mult: p.H.dmg[n], kb: big ? 2 : 0.8, launch: big ? -1.5 : 0, col: 0x6ad8ff, onHit: (e) => L.slow(e, big ? 150 : 90) });
  };
  L.shock = (p) => {
    for (let i = 0; i < 4; i++) {
      L.shot(p, { sheet: 'dust', x: p.x + p.face * (26 + i * 20), y: p.y - 8, vx: 0, w: 22, h: 18, life: 8 + i * 5, pierce: true,
        mult: 0.6, kb: 2.5 * p.face, launch: -2.2, col: hexOf(p) });
    }
    p.scene.shake(4);
  };

  const COL = (p) => hexOf(p);

  G.TECH = {
    // ---------------------------------------------------------- Ren
    ren: {
      air: L.riseSpin({ vy: -3.8, r: 30, mult: 0.75, every: 5, vx: 1.6, tick(p, t) { if (t % 5 === 0) G.VFX.ring(p.x, p.y - 14, COL(p), 26, 'v'); } }),
      land(p) { // duas meias-luas, uma para cada lado
        for (const dir of [-1, 1]) L.shot(p, { sheet: 'slash', x: p.x + dir * 14, y: p.y - 14, vx: dir * 4.2, w: 26, h: 24, life: 50, pierce: true, mult: p.specMult(1.1), kb: 3 });
      },
    },
    // ---------------------------------------------------------- Mika
    mika: {
      air: {
        start(p, d) { p.vy = -2.5; d.hits = new Set(); },
        update(p, t, d) { // ciclone: gira planando e puxa os inimigos
          p.vy = Math.min(p.vy, 0.5); p.vx = p.face * 1.2;
          for (const e of p.scene.enemies) if (!e.dead && !e.dying && !e.D.boss && Math.abs(e.x - p.x) < 70) e.x += Math.sign(p.x - e.x) * 1.2;
          if (t % 8 === 1) d.hits = new Set();
          L.around(p, 34, 0.5, 0, -1.5, d.hits);
          if (t % 6 === 0) p.scene.fx.push(new G.Ring(p.x, p.y - 12, '#8be3d3', 34, 2));
          return t > 40;
        },
      },
      land(p) { // leque de penas
        for (let i = -2; i <= 2; i++) L.shot(p, { sheet: 'slash', x: p.x, y: p.y - 10, vx: p.face * 4 * Math.cos(i * 0.35), vy: -Math.abs(i) * 0.6, w: 16, h: 10, life: 40, pierce: true, mult: p.specMult(0.6), kb: 2 });
      },
    },
    // ---------------------------------------------------------- Bram
    bram: {
      air: L.riseSpin({ vy: -2.6, r: 40, mult: 0.9, every: 7, vx: 1.2, tick(p, t) { if (t % 4 === 0) G.VFX.embers(p.x, p.y - 14, 0xff8a2a, 3); } }),
      land(p) { for (const dx of [-60, -30, 30, 60]) L.pillar(p.x + dx, '#f2a03a', 26, 14); L.around(p, 80, 1.0, 3, -3.5, new Set()); p.scene.shake(14); },
    },
    // ---------------------------------------------------------- Aiko
    aiko: {
      air: L.hover({ len: 24, pose: 'spup', tick(p, t) { // leque de flechas para baixo
        if (t === 6 || t === 16) for (const a of [0.3, 0.6, 0.9, 1.2]) L.shot(p, { kind: 'arrow', x: p.x + p.face * 6, y: p.y - 16, vx: p.face * 6 * Math.cos(a), vy: 6 * Math.sin(a), w: 12, h: 8, life: 30, mult: p.specMult(0.55), kb: 1 });
      } }),
      land(p) { L.shot(p, { kind: 'arrow', big: true, x: p.x + p.face * 10, y: p.y - 12, vx: p.face * 7, w: 26, h: 14, life: 60, pierce: true, mult: p.specMult(1.3), kb: 3, launch: -2 }); },
    },
    // --------------------------------------------------------- Tetsu
    tetsu: {
      air: {
        start(p, d) { p.vy = -2; d.hits = new Set(); d.pose = 'dash'; },
        update(p, t, d) { // hélice: avança girando a lança
          p.vx = p.face * 3.6; p.vy = Math.min(p.vy, 0.4);
          if (t % 5 === 1) d.hits = new Set();
          L.around(p, 36, 0.55, 1.5, -1, d.hits);
          if (t % 4 === 0) G.VFX.ring(p.x, p.y - 14, COL(p), 30, 'v');
          return t > 30;
        },
      },
      land(p) { for (const dir of [-1, 1]) for (let i = 0; i < 4; i++) L.shot(p, { sheet: 'dust', x: p.x + dir * (20 + i * 18), y: p.y - 8, w: 18, h: 16, life: 6 + i * 4, pierce: true, mult: p.specMult(0.8), kb: 2 * dir, launch: -3, col: COL(p) }); },
    },
    // --------------------------------------------------------- Kaito
    kaito: {
      up: L.riseSpin({ vy: -6, r: 24, mult: 0.45, every: 3, vx: 0.6, tick(p, t) { if (t % 3 === 0) G.VFX.energySmoke(p.x, p.y - 10, COL(p), 2, 7); } }),
      down: {
        start(p, d) { d.pose = 'atk3'; d.prog = 0.3; },
        update(p, t, d) { // leque de kunais (2 rajadas)
          p.vx = 0;
          if (t === 6 || t === 14) {
            const n = p.techLv === 3 ? 7 : 5;
            for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.12; L.shot(p, { kind: 'arrow', x: p.x + p.face * 10, y: p.y - 16, vx: p.face * 7 * Math.cos(a), vy: 7 * Math.sin(a), w: 10, h: 6, life: 30, mult: p.specMult(0.45), kb: 1, col: COL(p) }); }
          }
          d.prog = 0.3 + t / 40;
          return t > 22;
        },
      },
      air: {
        start(p, d) { // passo fantasma: some e reaparece atrás do inimigo mais próximo
          const e = L.nearest(p, 180);
          G.VFX.energySmoke(p.x, p.y, COL(p), 8, 10);
          if (e) { p.x = e.x - Math.sign(e.x - p.x || 1) * -22; p.face = Math.sign(e.x - p.x) || p.face; p.y = e.y - 2; }
          G.VFX.energySmoke(p.x, p.y, COL(p), 8, 10);
          d.hits = new Set(); d.pose = 'atk3'; p.vy = -1;
        },
        update(p, t, d) {
          p.vx = 0; p.vy = Math.min(p.vy, 0.3);
          d.prog = Math.min(1, t / 14);
          if (t === 4) { L.front(p, 40, 1.6, 2.5, -3, d.hits); p.scene.fx.push(new G.FX('slash', p.x + p.face * 18, p.y - 16, { flip: p.face < 0 })); }
          return t > 16;
        },
      },
      land(p) { L.ring(p, 60, '#9a5aff'); L.around(p, 60, 0.9, 2, -3, new Set(), (e) => L.slow(e, 60)); G.VFX.energySmoke(p.x, p.y, COL(p), 10, 12); },
    },
    // ---------------------------------------------------------- Yuki
    yuki: {
      up: {
        start(p, d) { d.pose = 'spup'; d.prog = 0.4; },
        update(p, t, d) { // pilares de gelo surgindo à frente
          p.vx = 0;
          for (const [k, dx] of [[4, 26], [10, 52], [16, 78]]) if (t === k) {
            const x = p.x + p.face * dx;
            L.pillar(x, '#8ae8ff', 24, 14);
            L.area(p, x - 12, x + 12, p.y - 60, p.y + 4, 0.9, 1, -4.5, null, (e) => L.slow(e, 180));
          }
          return t > 24;
        },
      },
      down: {
        start(p, d) { d.pose = 'atk3'; d.prog = 0.4; },
        update(p, t) { // lança glacial: cristal enorme que atravessa e congela
          p.vx = 0;
          if (t === 10) L.shot(p, { kind: 'ice', big: true, huge: true, x: p.x + p.face * 16, y: p.y - 18, vx: p.face * 5, w: 34, h: 22, life: 70, pierce: true, mult: p.specMult(p.techLv === 3 ? 2.1 : 1.6), kb: 3, col: 0x6ad8ff, onHit: (e) => L.slow(e, 240) });
          return t > 22;
        },
      },
      air: L.hover({ len: 22, pose: 'spup', tick(p, t) { // nevasca: estilhaços em círculo
        if (t === 8) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; L.shot(p, { kind: 'ice', x: p.x, y: p.y - 18, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, w: 10, h: 10, life: 32, mult: p.specMult(0.5), kb: 1, col: 0x8ae8ff, onHit: (e) => L.slow(e, 120) }); }
      } }),
      land(p) { L.ring(p, 80, '#8ae8ff'); L.around(p, 80, 1.0, 1, -2, new Set(), (e) => L.slow(e, 240)); G.VFX.flash(p.x, p.y - 6, 0x8ae8ff, 60); },
    },
    // ---------------------------------------------------------- Goro
    goro: {
      up: L.riseSpin({ vy: -5.8, r: 22, mult: 1.3, every: 99, vx: 1.0, launch: -6, tick(p, t) { if (t === 2) L.pillar(p.x + p.face * 10, '#ff8a2a', 22, 16); } }),
      down: {
        start(p, d) { d.pose = 'atk3'; d.prog = 0.5; },
        update(p, t) { // punho sísmico: onda de rachaduras para frente
          p.vx = 0;
          if (t === 8) {
            p.scene.shake(10); G.audio.sfx('stomp');
            const n = p.techLv === 3 ? 9 : 6;
            for (let i = 0; i < n; i++) L.shot(p, { sheet: 'dust', x: p.x + p.face * (20 + i * 22), y: p.y - 8, w: 24, h: 20, life: 6 + i * 4, pierce: true, mult: p.specMult(1.1), kb: 3 * p.face, launch: -3.5, col: COL(p) });
          }
          return t > 26;
        },
      },
      air: L.hover({ len: 30, pose: 'atk1', tick(p, t, d) { // chuva de socos no ar
        d.pose = t % 6 < 3 ? 'atk1' : 'atk2'; d.prog = 0.4;
        if (t % 3 === 0) { d.hits = new Set(); L.front(p, 30, 0.35, 0.4, -0.3, d.hits); G.VFX.sparks(p.x + p.face * 18, p.y - 18, 0xffe080, 2, 2); }
      } }),
      land(p) { p.scene.shake(18); L.ring(p, 90, '#ff8a2a'); L.around(p, 90, 1.4, 3, -4, new Set()); for (const dx of [-50, 50]) L.pillar(p.x + dx, '#ff8a2a', 22, 12); },
    },
    // ----------------------------------------------------------- Rin
    rin: {
      up: L.riseSpin({ vy: -4.6, r: 40, mult: 0.8, every: 7, vx: 0.4, tick(p, t) { if (t % 6 === 0) G.VFX.ring(p.x, p.y - 14, COL(p), 40, 'v'); } }),
      down: {
        start(p, d) { d.pose = 'atk3'; d.prog = 0.3; },
        update(p, t) { // ceifa fantasma: meia-lua que vai e volta
          p.vx = 0;
          if (t === 10) L.shot(p, { sheet: 'slash', x: p.x + p.face * 16, y: p.y - 16, vx: p.face * 5, w: 34, h: 34, life: 80, boomerang: 40, pierce: true, mult: p.specMult(1.2), kb: 2 });
          return t > 22;
        },
      },
      air: {
        start(p, d) { p.vy = -2; d.hits = new Set(); },
        update(p, t, d) { // roda lunar
          p.vx = p.face * 2.6; p.vy = Math.min(p.vy, 0.5);
          if (t % 5 === 1) d.hits = new Set();
          L.around(p, 34, 0.55, 1, -1.5, d.hits);
          if (t % 4 === 0) G.VFX.ring(p.x, p.y - 14, COL(p), 34, 'v');
          return t > 32;
        },
      },
      land(p) { for (const dir of [-1, 1]) L.shot(p, { sheet: 'slash', x: p.x + dir * 12, y: p.y - 14, vx: dir * 3.6, w: 30, h: 28, life: 45, pierce: true, mult: p.specMult(1.2), kb: 3 }); },
    },
    // ---------------------------------------------------------- Haru
    haru: {
      up: L.riseSpin({ vy: -5.2, r: 26, mult: 1.0, every: 99, vx: 0.6, tick(p, t) { if (t === 1) { p.shieldT = Math.max(p.shieldT || 0, 150); p.scene.popup('ESCUDO!', p.x, p.y - 44, '#ffe060'); } } }),
      down: {
        start(p, d) { d.pose = 'atk3'; d.prog = 0.4; },
        update(p, t) { // lâmina da aurora: pilares de luz marchando + cura
          p.vx = 0;
          for (const [k, dx] of [[6, 30], [12, 60], [18, 90], [24, 120]]) if (t === k) {
            const x = p.x + p.face * dx;
            L.pillar(x, '#ffe060', 22, 14);
            L.area(p, x - 13, x + 13, p.y - 60, p.y + 4, 0.9, 1.5, -3, null);
          }
          if (t === 6) L.heal(p, p.techLv === 3 ? 0.08 : 0.05);
          return t > 28;
        },
      },
      air: L.hover({ len: 20, pose: 'spup', tick(p, t) { // cruz de luz
        if (t === 8) for (const [vx, vy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7]]) L.shot(p, { sheet: 'slash', x: p.x, y: p.y - 18, vx: vx * 4.5, vy: vy * 4.5, w: 18, h: 18, life: 30, pierce: true, mult: p.specMult(0.7), kb: 2, col: 0xffe060, col2: 0xffffff });
      } }),
      land(p) { for (const dx of [-80, -40, 0, 40, 80]) L.pillar(p.x + dx, '#ffe060', 26, 12); L.around(p, 90, 1.2, 2, -3.5, new Set()); L.heal(p, 0.04); },
    },
  };

  // ------------------------------------------- raio que salta entre inimigos
  L.chain = (p, e0, n) => {
    let cur = e0; const hit = new Set([e0]);
    for (let i = 0; i < n; i++) {
      let best = null;
      for (const e of p.scene.enemies) if (!e.dead && !e.dying && !hit.has(e) && Math.abs(e.x - cur.x) < 80 && (!best || Math.abs(e.x - cur.x) < Math.abs(best.x - cur.x))) best = e;
      if (!best) break;
      hit.add(best);
      L.pillar(best.x, '#ffe23a', 10, 6);
      p.scene.damageEnemy(best, p.specMult(0.4), { special: true, kb: 0, x: best.x, y: best.y - best.h / 2 });
      cur = best;
    }
  };

  // ------------------------------------------- kit de técnicas por elemento
  // (heróis sem técnicas próprias usam o do seu elemento)
  L.elemKit = (el) => {
    const C = G.ELEM[el].col, X = G.elemHex(el);
    const fx = (p, e) => G.applyElem(e, el, p, 1);
    const march = (n, step, w, mult, launch, after) => ({
      start(p, d) { d.pose = 'atk3'; d.prog = 0.4; },
      update(p, t) {
        p.vx = 0;
        for (let i = 0; i < n; i++) if (t === 6 + i * 5) {
          const x = p.x + p.face * (28 + i * step);
          L.pillar(x, C, 22, w);
          L.area(p, x - w, x + w, p.y - 60, p.y + 4, mult, 1.5, launch, null, (e) => fx(p, e));
        }
        if (t === 6 && after) after(p);
        return t > 10 + n * 5;
      },
    });
    const throwShot = (o) => ({
      start(p, d) { d.pose = 'atk3'; d.prog = 0.3; },
      update(p, t) {
        p.vx = 0;
        if (t === 8) for (const vy of (o.multi || [0])) L.shot(p, Object.assign({ x: p.x + p.face * 16, y: p.y - (o.y || 16), vx: p.face * (o.vx || 5), vy,
          w: o.w || 20, h: o.h || 18, life: o.life || 50, pierce: true, mult: p.specMult(o.mult || 1), kb: o.kb || 2, launch: o.launch === undefined ? -1.5 : o.launch,
          col: X, col2: 0xffffff, onHit: (e) => fx(p, e) }, o.extra || {}));
        return t > 20;
      },
    });
    const strikes = { // raios caem sobre os inimigos mais próximos
      start(p, d) { d.pose = 'spup'; d.prog = 0.6; d.done = new Set(); },
      update(p, t, d) {
        p.vx = 0;
        if (t === 6 || t === 12 || t === 18) {
          let tgt = null;
          for (const e of p.scene.enemies) if (!e.dead && !e.dying && !d.done.has(e) && Math.abs(e.x - p.x) < 170 && (!tgt || Math.abs(e.x - p.x) < Math.abs(tgt.x - p.x))) tgt = e;
          const x = tgt ? tgt.x : p.x + p.face * (30 + t * 3);
          if (tgt) d.done.add(tgt);
          L.pillar(x, C, 16, 10); p.scene.shake(4); G.audio.sfx('heavy');
          L.area(p, x - 16, x + 16, p.y - 90, p.y + 4, 1.0, 0.5, -2.5, null, (e) => fx(p, e));
        }
        return t > 24;
      },
    };
    const quake = {
      start(p, d) { d.pose = 'atk3'; d.prog = 0.5; },
      update(p, t) {
        p.vx = 0;
        if (t === 8) {
          p.scene.shake(10); G.audio.sfx('stomp');
          for (let i = 0; i < 6; i++) L.shot(p, { sheet: 'dust', x: p.x + p.face * (20 + i * 22), y: p.y - 8, w: 24, h: 20, life: 6 + i * 4, pierce: true,
            mult: p.specMult(1.0), kb: 3 * p.face, launch: -3.5, col: X, onHit: (e) => fx(p, e) });
        }
        return t > 24;
      },
    };
    const DOWN = {
      fogo: throwShot({ multi: [-0.6, 0, 0.6], vx: 4.5, extra: { big: true } }),
      gelo: march(5, 22, 12, 0.8, -2.5),
      raio: strikes,
      vento: throwShot({ w: 34, h: 34, life: 80, vx: 5, extra: { sheet: 'slash', boomerang: 40 } }),
      terra: quake,
      agua: throwShot({ w: 40, h: 40, vx: 4, life: 60, kb: 3.5, mult: 1.3, extra: { huge: true } }),
      luz: march(4, 30, 14, 0.9, -3, (p) => L.heal(p, 0.05)),
      sombra: throwShot({ w: 30, h: 30, life: 80, vx: 5.5, mult: 1.1, extra: { sheet: 'slash', boomerang: 40 } }),
      veneno: throwShot({ multi: [-0.3, 0, 0.3], vx: 1.4, life: 110, w: 26, h: 24, mult: 0.5, kb: 0.3, launch: 0, extra: { big: true } }),
    };
    const volley = L.hover({ len: 26, pose: 'spup', tick(p, t) {
      if (t % 6 === 2) L.shot(p, { kind: el === 'gelo' ? 'ice' : undefined, x: p.x + p.face * 8, y: p.y - 14, vx: p.face * 3.6, vy: 2.6, w: 14, h: 12, life: 40,
        mult: p.specMult(0.6), kb: 1, launch: -1, col: X, col2: 0xffffff, onHit: (e) => fx(p, e) });
    } });
    const airDash = {
      start(p, d) { p.vy = -1.5; d.hits = new Set(); d.pose = 'dash'; },
      update(p, t, d) {
        p.vx = p.face * 4; p.vy = Math.min(p.vy, 0.3);
        if (t % 5 === 1) d.hits = new Set();
        L.around(p, 30, 0.55, 1, -1.5, d.hits, (e) => fx(p, e));
        if (t % 2 === 0) G.VFX.energySmoke(p.x, p.y - 12, X, 1, 7);
        return t > 24;
      },
    };
    return {
      up: L.riseSpin({ vy: el === 'vento' ? -6 : -5, r: el === 'terra' ? 34 : 28, mult: 0.75, every: 6, vx: 0.6, launch: el === 'vento' ? -6 : -4, extra: fx,
        tick(p, t) { if (t % 3 === 0) G.VFX.energySmoke(p.x, p.y - 12, X, 2, 8); if (t === 1 && el === 'terra') L.pillar(p.x, C, 24, 16); if (t === 1 && el === 'luz') L.heal(p, 0.04); } }),
      down: DOWN[el],
      air: (el === 'vento' || el === 'raio' || el === 'sombra') ? airDash : volley,
      land(p) {
        p.scene.shake(10); L.ring(p, 70, C);
        L.around(p, 70, 1.1, 2.5, -3.5, new Set(), (e) => fx(p, e));
        for (const dx of [-40, 40]) L.pillar(p.x + dx, C, 20, 10);
        if (el === 'luz') L.heal(p, 0.04);
      },
    };
  };
  for (const k of Object.keys(G.HEROES)) if (!G.TECH[k]) G.TECH[k] = L.elemKit(G.HEROES[k].el);
})();
