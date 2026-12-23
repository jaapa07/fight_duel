// Edição v8: bênçãos (oferta, escolha, efeito de cada uma), elites, revezamento, barril, dicas e toque nos cartões.
const { chromium, devices } = require('playwright');
const OUT = __dirname + '/out/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const errs = [], ok = (c, m, x = '') => { if (!c) errs.push('FALHOU: ' + m + ' ' + JSON.stringify(x)); else console.log('ok', m); };
  const open = async (opt) => {
    const p = await (await b.newContext(opt)).newPage(); p.on('pageerror', (e) => errs.push(e.message + (e.stack || '').split('\n')[1]));
    await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.V2 && V2.ready());
    await p.evaluate(() => {
      window.__manual = true; V2.save.heroes = V2.HEROES.map((h) => h.key);
      window.arena = (team = ['ren'], type = 'ogre') => {
        V2.save.team = team; V2.start(99); const g = V2.game, h = g.hero; g.waveDelay = 1e9; g.enemies.length = 0; V2.props.length = 0;
        for (const k in V2.K) V2.K[k] = false; h.x = 300; h.face = 1;
        const e = new V2.Enemy(type, 345); e.spawnT = 0; e.maxHp = e.hp = 1e5; e.cd = 1e6; g.enemies.push(e); V2.tick(1); return { g, h, e };
      };
      window.media = (fn, n = 60) => { let s = 0; for (let i = 0; i < n; i++) s += fn(); return s / n; };
    });
    return p;
  };
  const p = await open({ viewport: { width: 1280, height: 720 } });

  let r = await p.evaluate(() => {
    V2.start(0); const g = V2.game; g.enemies.length = 0; g.locked = true; g.wave = 1; g.waveDelay = 0; V2.step(60);
    const pick = g.pick && g.pick.opts.slice(), frame = g.frame; V2.KP.atk = true; V2.tick(1); const cedo = !!g.pick; V2.step(40); const parado = g.frame === frame;
    V2.KP.right = true; V2.tick(1); const sel = g.pick.sel; V2.KP.atk = true; V2.tick(1);
    return { pick, zona: g.zone, cedo, parado, sel, boons: g.boons, fechou: !g.pick };
  });
  ok(r.pick && new Set(r.pick).size === 3 && r.zona === 1, 'área limpa oferece 3 bênçãos diferentes', r);
  ok(r.cedo && r.parado, 'a luta para e o golpe apressado não escolhe', r);
  ok(r.sel === 1 && r.fechou && r.boons[r.pick[1]] === 1, 'escolher aplica a bênção', r);

  r = await p.evaluate(() => {
    const o = {}; let { g, h, e } = arena(['ren', 'yuki']);
    const p0 = h.power(); g.boons.lamina = 2; o.lamina = h.power() / p0; g.combo = 50; g.boons.ritmo = 1; o.ritmo = h.power() / p0 / o.lamina; g.boons = {}; g.combo = 0;
    const m0 = h.maxHp; V2.takeBoon('raiz'); o.raiz = h.maxHp / m0;
    const hit = () => { e.hp = 1e5; e.state = 'walk'; const s0 = h.sp; h.state = 'idle'; h.move = null; e.x = h.x + 45; e.y = 318; e.air = false; V2.KP.atk = true; V2.step(14); return h.sp - s0; };
    ({ g, h, e } = arena()); h.sp = 0; hit(); const a = h.sp; ({ g, h, e } = arena()); g.boons.fonte = 1; h.sp = 0; hit(); o.fonte = h.sp - a;
    ({ g, h, e } = arena()); g.boons.sede = 1; h.hp = 20; for (let i = 0; i < 6; i++) hit(); o.sede = h.hp - 20;
    ({ g, h, e } = arena()); g.boons.eco = 1; h.combo = 3; h.comboT = 40; V2.KP.atk = true; let n = 0; for (let i = 0; i < 20; i++) { V2.tick(1); n = Math.max(n, V2.projs.length); } o.eco = n;
    ({ g, h, e } = arena()); g.boons.trovao = 1; const k = new V2.Enemy('ninja', e.x - 10); k.spawnT = 0; g.enemies.push(k); k.die(); V2.step(12); o.trovao = 1e5 - e.hp;
    ({ g, h, e } = arena()); g.boons.passo = 1; V2.KP.dash = true; V2.step(20); o.passo = 1e5 - e.hp;
    ({ g, h, e } = arena()); g.boons.espelho = 1; V2.K.down = true; V2.step(13); h.hurt(20, -1); V2.K.down = false; o.espelho = 1e5 - e.hp;
    ({ g, h, e } = arena()); e.x = 800; h.ward = false; g.boons.jade = 3; V2.step(60 * 7); o.jade = h.ward;
    ({ g, h, e } = arena(['ren', 'yuki'])); g.boons.jura = 1; V2.KP.tag = true; V2.tick(1); o.jura = g.tagCd;
    ({ g, h, e } = arena()); g.boons.olho = 3; let c = 0; for (let i = 0; i < 200; i++) { const q = e.hp; V2.KP.atk = true; h.state = 'idle'; h.move = null; e.x = h.x + 45; e.y = 318; e.air = false; V2.step(9); if (q - e.hp > 17 * 1.02 * 1.08) c++; } o.olho = c / 200;
    return o;
  });
  ok(Math.abs(r.lamina - 1.24) < 0.01 && Math.abs(r.ritmo - 1.25) < 0.01 && Math.abs(r.raiz - 1.15) < 0.01, 'Lâmina, Ritmo e Raiz', r);
  ok(r.fonte === 2 && r.sede >= 3 && r.eco >= 1, 'Fonte, Sede e Eco', r);
  ok(r.trovao > 0 && r.passo > 0 && r.espelho > 0, 'Trovão, Passo e Espelho causam dano', r);
  ok(r.jade === true && r.jura <= 45 && r.jura > 30, 'Jade recarrega e Juramento acelera a troca', r);
  ok(r.olho > 0.12, 'Olho do Corvo aumenta críticos', r.olho);

  r = await p.evaluate(() => {
    const o = {}; let { g, h, e } = arena(['ren'], 'ninja'); g.enemies.length = 0;
    const mk = (af, x = 345) => { const q = new V2.Enemy('ninja', x); q.spawnT = 0; q.cd = 1e6; V2.makeElite(q, af); g.enemies.push(q); return q; };
    const bl = mk('blindado'), hp = bl.hp, s0 = bl.shield; V2.KP.atk = true; V2.step(14); o.escudo = [bl.hp === hp, bl.shield < s0]; bl.shield = 1; h.state = 'idle'; h.move = null; V2.KP.atk = true; V2.step(14); o.quebrou = bl.shield === 0 && bl.stun > 0;
    g.enemies.length = 0; o.colosso = mk('colosso').maxHp; g.enemies.length = 0;
    const x = mk('explosivo', 500), v = mk('veloz', 520); v.maxHp = v.hp = 1e4; v.stun = 200; x.die(); V2.step(70); o.explosivo = 1e4 - v.hp;
    // barris em cadeia: um acende o outro e a lista de perigos não perde ninguém
    ({ g, h, e } = arena()); V2.addKeg(345); V2.addKeg(400); h.x = 300; h.inv = 1e6; V2.KP.atk = true; V2.step(80); o.barris = V2.props.filter((q) => q.keg && !q.broken).length; o.dano = 1e5 - e.hp;
    // revezamento: no máximo 2 atacando no Normal
    ({ g, h, e } = arena(['ren'], 'ninja')); g.enemies.length = 0; let mx = 0, ata = 0;
    for (let i = 0; i < 6; i++) { const q = new V2.Enemy('ninja', 200 + i * 40); q.cd = 0; g.enemies.push(q); }
    for (let i = 0; i < 900; i++) { h.hp = 99; V2.tick(1); const n = g.enemies.filter((q) => q.state === 'wind' || q.state === 'attack').length; mx = Math.max(mx, n); if (n) ata++; }
    o.max = mx; o.ata = ata; return o;
  });
  ok(r.escudo[0] && r.escudo[1] && r.quebrou, 'blindado: escudo segura o dano e quebra', r);
  ok(r.explosivo > 0 && r.barris === 0 && r.dano > 60, 'elite explosivo e barris em cadeia', r);
  ok(r.max === 2 && r.ata > 200, 'inimigos se revezam e continuam atacando', r);

  r = await p.evaluate(() => {
    V2.save.tip = 0; V2.save.best = {}; V2.start(0); V2.step(30); const a = V2.game.tip && V2.game.tip.i; V2.K.right = true; V2.step(80); V2.K.right = false; V2.step(5); const n = V2.game.tip && V2.game.tip.i;
    V2.save.tip = 0; V2.save.best = { 1: { rank: 'A', score: 1 } }; V2.start(0); V2.step(5); return { a, n, vet: V2.game.tip };
  });
  ok(r.a === 0 && r.n === 1 && r.vet === null, 'dicas avançam ao fazer o movimento e não incomodam veteranos', r);
  await p.evaluate(() => { V2.start(5); V2.step(40); V2.game.boons = { lamina: 2, eco: 1 }; V2.openPick(); V2.step(25); });
  await p.screenshot({ path: OUT + 'bencao.png' });

  for (const [n, d] of [['em_pe', 'iPhone 13'], ['deitado', 'iPhone 13 landscape']]) {
    const q = await open({ ...devices[d] });
    const pt = await q.evaluate(() => { V2.start(3); V2.step(40); V2.openPick(); V2.step(40); const [x, y] = V2.toCanvas(320, 180), L = V2.layout(), c = document.getElementById('cv').getBoundingClientRect(); return [c.left + x * c.width / L.CW, c.top + y * c.height / L.CH, V2.game.pick.opts[1]]; });
    await q.screenshot({ path: OUT + 'bencao_' + n + '.png' });
    await q.touchscreen.tap(pt[0], pt[1]);
    const g = await q.evaluate(() => { V2.tick(1); return { b: V2.game.boons, k: Object.keys(V2.K).filter((k) => V2.K[k] === true) }; });
    ok(g.b[pt[2]] === 1 && !g.k.length, 'toque escolhe o cartão certo (' + n + ')', [g, pt]);
  }
  console.log(errs.length ? errs.join('\n') : 'sem erros — tudo OK');
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
