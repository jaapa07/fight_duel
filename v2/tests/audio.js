// Efeitos autorais (tools/compor_sfx.py): carregam após o primeiro gesto e tocam nos golpes, impactos, esquiva, especial e derrota.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('requestfailed', (r) => { if (r.url().includes('/sfx/')) errs.push('falhou ' + r.url()); });
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.V2 && V2.ready());
  await p.keyboard.press('ArrowDown'); // gesto: cria o áudio
  await p.waitForFunction(() => V2.audio().loaded === V2.audio().total, null, { timeout: 10000 });
  await p.evaluate(() => { window.__manual = true; V2.save.heroes = V2.HEROES.map((h) => h.key); });
  const r = await p.evaluate(() => {
    V2.save.team = ['ren']; V2.start(99); const g = V2.game, h = g.hero; g.waveDelay = 1e9; g.enemies.length = 0;
    const e = new V2.Enemy('ninja', h.x + 40); e.spawnT = 0; e.maxHp = e.hp = 1e5; e.cd = 1e6; g.enemies.push(e);
    for (let i = 0; i < 12; i++) { V2.KP.atk = true; V2.step(12); }
    V2.KP.dash = true; V2.step(30);
    h.sp = 100; h.x = e.x - 40; h.face = 1; V2.KP.sp = true; V2.step(40);
    const k = new V2.Enemy('ninja', h.x + 30); k.spawnT = 0; k.hp = 1; g.enemies.push(k); V2.KP.atk = true; V2.step(20);
    return V2.audio();
  });
  console.log(JSON.stringify(r));
  const need = ['swing', 'light', 'heavy', 'dash', 'charge', 'impact', 'defeat'];
  const miss = need.filter((k) => !r.plays[k]);
  console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'sem erros', miss.length ? '— faltou: ' + miss.join(', ') : '— tudo OK');
  await b.close(); process.exit(errs.length || miss.length ? 1 : 0);
})();
