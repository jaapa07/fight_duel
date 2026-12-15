// Testa os 17 heróis: combo, lançador, aéreo, especial e golpe máximo causam dano e não geram erros.
const { chromium } = require('playwright');
const OUT = __dirname + '/out/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME});
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.V2 && V2.ready());
  await p.evaluate(() => { V2.save.heroes = V2.HEROES.map((h) => h.key); });
  await p.evaluate(() => { window.__manual = true; });
  const keys = await p.evaluate(() => V2.HEROES.map((h) => h.key));
  let fails = 0;
  for (const k of keys) {
    const r = await p.evaluate((k) => {
      V2.save.team = [k]; V2.start(99);
      const g = V2.game, h = g.hero, K = V2.K, KP = V2.KP;
      g.waveDelay = 1e9;
      const mk = () => { const e = new V2.Enemy('ogre', h.x + 50); e.spawnT = 0; e.maxHp = e.hp = 1e6; g.enemies.push(e); return e; };
      const e = mk();
      const hp0 = () => 1e6 - e.hp;
      const reset = () => { Object.assign(e, { x: h.x + 60, y: 318, air: false, vx: 0, vy: 0, state: 'walk', stun: 0, freeze: 1e6, cd: 1e6 });
        Object.assign(h, { face: 1, state: 'idle', move: null, air: false, y: 318, vy: 0 }); };
      reset();
      const res = {};
      const run = (n) => V2.step(n);
      // combo
      for (let i = 0; i < 6; i++) { KP.atk = true; run(16); }
      res.combo = hp0(); let base = hp0();
      reset(); K.up = true; KP.atk = true; run(30); K.up = false; res.launcher = hp0() - base; base = hp0();
      reset(); h.sp = 100; KP.sp = true; run(80); res.especial = hp0() - base; base = hp0();
      reset(); h.sp = 100; KP.ult = true; run(200); res.maximo = hp0() - base;
      e.x = h.x + 40; KP.jump = true; run(8); KP.atk = true; run(20); run(40);
      res.frame = h.frame(); res.state = h.state; res.semDano = ['heal', 'fury'].includes(h.d.special.kind);
      return res;
    }, k);
    const bad = Object.entries(r).filter(([n, v]) => typeof v === 'number' && v <= 0 && !(n === 'especial' && r.semDano)).map(([n]) => n);
    if (bad.length) fails++;
    console.log(k.padEnd(8), JSON.stringify(r), bad.length ? 'SEM DANO: ' + bad.join(',') : 'ok');
  }
  // tela de equipe
  await p.evaluate(() => { V2.setScene(V2.scenes.teamScene); V2.step(3); });
  await p.screenshot({ path: OUT + 'equipe.png' });
  console.log(errs.slice(0, 8).join('\n') || 'sem erros', '| heróis com falha:', fails);
  await b.close();
})();
