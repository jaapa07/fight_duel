// Golpes: combo de 4 com arremate de cada herói, combo aéreo com cravada, lançador + pulo e esquiva que cancela.
const { chromium } = require('playwright');
const OUT = __dirname + '/out/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const ok = (c, m, x = '') => { if (!c) errs.push('FALHOU: ' + m + ' ' + JSON.stringify(x)); else console.log('ok', m); };
  await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.V2 && V2.ready());
  await p.evaluate(() => { window.__manual = true; V2.save.heroes = V2.HEROES.map((h) => h.key);
    window.arena = (k, type = 'ninja') => { V2.save.team = [k]; V2.start(99); const g = V2.game, h = g.hero; g.waveDelay = 1e9; g.enemies.length = 0; V2.props.length = 0; for (const q in V2.K) V2.K[q] = false; h.x = 300; h.face = 1;
      const e = new V2.Enemy(type, 345); e.spawnT = 0; e.maxHp = e.hp = 1e5; e.cd = 1e6; g.enemies.push(e); V2.tick(1); return { g, h, e }; }; });
  const keys = await p.evaluate(() => V2.HEROES.map((h) => h.key));
  const semFin = [], curtos = [], nada = [];
  for (const k of keys) {
    const r = await p.evaluate((k) => {
      let { h, e } = arena(k); const seen = new Set();
      for (let i = 0; i < 150; i++) { V2.KP.atk = i % 4 === 0; if (!V2.KP.atk) delete V2.KP.atk; V2.tick(1); if (h.move) seen.add(h.d.combo.indexOf(h.move)); }
      // o arremate sozinho, com e sem o efeito extra
      const dano = (fin) => { let s = 0; for (let n = 0; n < 3; n++) { const q = arena(k, 'ogre'); q.e.x = 350; q.h.startMove(Object.assign({}, q.h.d.combo[3], { fin })); V2.step(60); s += 1e5 - q.e.hp; } return s / 3; };
      return { golpes: [0, 1, 2, 3].every((i) => seen.has(i)), com: dano(h.d.combo[3].fin), sem: dano(null), fin: !!h.d.combo[3].fin };
    }, k);
    if (!r.golpes) curtos.push(k); if (!r.fin) semFin.push(k); if (r.com <= r.sem) nada.push([k, r]);
    console.log(' ', k.padEnd(8), 'arremate', r.sem.toFixed(0), '→', r.com.toFixed(0));
    await p.evaluate((k) => { const { h } = arena(k); V2.step(2); h.startMove(h.d.combo[3]); V2.step(h.d.combo[3].act[0] + 4); }, k);
    await p.screenshot({ path: OUT + 'golpe_' + k + '.png' });
  }
  ok(!curtos.length, 'os 17 heróis completam o combo de 4', curtos); ok(!semFin.length && !nada.length, 'todo arremate tem efeito próprio que acerta', [semFin, nada]);
  const r = await p.evaluate(() => {
    const o = {}; let { g, h, e } = arena('ren'); const viz = new V2.Enemy('ninja', 390); viz.spawnT = 0; viz.maxHp = viz.hp = 1e5; viz.cd = 1e6; g.enemies.push(viz);
    V2.K.up = true; V2.KP.atk = true; V2.tick(1); V2.K.up = false; let lift = false, jump = false, n = new Set(), smash = false, cravou = false;
    for (let i = 0; i < 160; i++) { if (e.air) lift = true; if (lift && !jump && h.state === 'atk') V2.KP.jump = true; if (h.air) { jump = true; if (i % 3 === 0) V2.KP.atk = true; } viz.x = e.x + 40;
      V2.tick(1); if (h.move && h.move.airborne) n.add(h.d.airCombo.indexOf(h.move)); if (e.smashed) smash = true; if (smash && !e.smashed) cravou = true; }
    Object.assign(o, { lift, jump, n: [...n], smash, cravou, viz: 1e5 - viz.hp, chao: h.y === 318 });
    ({ g, h, e } = arena('ren')); e.x = 800; V2.KP.atk = true; V2.tick(1); const m = h.move; V2.step(m.act[1] + 1); V2.KP.dash = true; V2.tick(1); o.cancel = h.state === 'dash' && m.act[1] + 3 < m.dur;
    // no ar o combo acaba: não dá para flutuar para sempre
    ({ g, h, e } = arena('ren')); V2.KP.jump = true; V2.step(6); let t = 0; while (h.air && t < 400) { V2.KP.atk = true; V2.tick(1); t++; } o.ar = t; return o;
  });
  ok(r.lift && r.jump && r.n.length === 3, 'lançador, pulo e 3 golpes no ar', r); ok(r.smash && r.cravou && r.viz > 0, 'o 3º golpe crava no chão e atinge vizinhos', r);
  ok(r.cancel, 'esquiva cancela a recuperação', r); ok(r.chao && r.ar < 160, 'o herói sempre volta ao chão', r);
  // golpes por seta
  const s = await p.evaluate(() => {
    const o = {}, A = V2.ARROW; const run = (keys, first, air) => { const q = arena('ren', 'ogre'), { h, e } = q; if (air) { V2.KP.jump = true; V2.step(8); }
      if (first) { V2.KP.atk = true; V2.step(9); } for (const k of keys) V2.K[k] = V2.KP[k] = true; V2.KP.atk = true; const hp = e.hp; let m = null; for (let i = 0; i < 14 && !(m && m.a); i++) { V2.tick(1); m = h.move; } const x0 = h.x; V2.step(12); for (const k of keys) V2.K[k] = false; return { n: m && m.nome, dano: hp - e.hp, dx: h.x - x0, q }; };
    o.fwd = run(['right']).n; o.up = run(['up'], 1).n; o.down = run(['down'], 1).n; const bk = run(['left'], 1); o.back = bk.n; o.recuou = bk.dx < -8 && bk.q.h.face === 1; o.airUp = run(['up'], 0, 1).n; o.airFwd = run(['right'], 0, 1).n;
    // depois de um golpe por seta, o próximo Z é o arremate
    const r = run(['down'], 1); let fin = false; for (let i = 0; i < 40; i++) { V2.KP.atk = true; V2.tick(1); if (r.q.h.move === r.q.h.d.combo[3]) fin = true; } o.fin = fin;
    o.semDano = []; for (const d of V2.HEROES) { for (const mode of ['pilar', 'rajada']) { const { h, e } = arena(d.key, 'ogre'); e.x = 350; h.sp = 60; if (mode === 'pilar') V2.K.up = true; else { V2.KP.jump = true; V2.step(14); } V2.KP.sp = true; V2.step(70); V2.K.up = false; if (e.hp >= 1e5 && !(mode === 'rajada' && ['heal', 'fury'].includes(d.special.kind))) o.semDano.push(d.key + ' ' + mode); } }
    return o; });
  ok(s.fwd === 'Avanço' && s.up === 'Lançador' && s.down === 'Rasteira' && s.back === 'Recuo cortante' && s.recuou, 'setas mudam o golpe, solto e no combo', s);
  ok(s.airUp === 'Lua crescente' && s.airFwd === 'Corte rasante' && s.fin, 'setas no ar e arremate depois da seta', s); ok(!s.semDano.length, 'Pilar e Rajada aérea acertam com os 17 heróis', s.semDano);
  // lista de golpes na pausa
  const l = await p.evaluate(() => { arena('raiden'); V2.KP.pause = true; V2.tick(1); V2.KP.down = true; V2.tick(1); V2.KP.ok = true; V2.tick(1); const a = V2.scenes.stageScene.moves; V2.KP.down = true; V2.tick(1); const off = V2.save.arrows === false; V2.KP.down = true; V2.tick(1); return { a, off, on: V2.save.arrows, n: V2.moveList(V2.game.hero.d).length }; });
  await p.screenshot({ path: OUT + 'lista.png' }); ok(l.a && l.off && l.on && l.n === 17, 'Pausa → Golpes abre a lista e liga/desliga as setas', l);
  const v = await p.evaluate(() => { V2.KP.pause = true; V2.tick(1); const a = V2.scenes.stageScene.paused && !V2.scenes.stageScene.moves; return a; }); ok(v, 'Esc volta da lista para a pausa');
  // sprites: todas as formas e elementos têm pixels em todos os quadros iniciais e não encostam na borda
  const sp = await p.evaluate(() => { const G = RoninGolpes, bad = []; const sheet = document.createElement('canvas'); sheet.width = 8 * 110; sheet.height = 7 * 100; const sg = sheet.getContext('2d'); sg.fillStyle = '#1a1533'; sg.fillRect(0, 0, 9e3, 9e3); const els = ['fogo', 'gelo', 'raio', 'sombra', 'vento', 'petala', 'dragao'];
    for (const el in G.EL) for (const sh of G.SHAPES) for (let f = 0; f < 8; f++) { const c = G.make(el, sh, f, 40, 36, 1), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, edge = 0; for (let i = 0; i < c.width * c.height; i++) if (d[i * 4 + 3]) { n++; const x = i % c.width, y = i / c.width | 0; if (!x || !y || x === c.width - 1 || y === c.height - 1) edge++; } if ((f < 5 && n < 12) || edge) bad.push([el, sh, f, n, edge]); }
    G.SHAPES.forEach((sh, r) => { for (let f = 0; f < 8; f++) { const c = G.make(els[r], sh, f, 40, 36, 1); sg.drawImage(c, f * 110 + 55 - c.ox, r * 100 + 50 - c.oy); } }); return { bad, url: sheet.toDataURL() }; });
  require('fs').writeFileSync(OUT + 'folha_golpes.png', Buffer.from(sp.url.split(',')[1], 'base64')); ok(!sp.bad.length, 'folhas de golpe completas (16 paletas × 7 formas × 8 quadros)', sp.bad.slice(0, 5));
  console.log(errs.length ? errs.join('\n') : 'sem erros — tudo OK'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
