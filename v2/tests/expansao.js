const { chromium } = require('playwright');
require('fs').mkdirSync(__dirname + '/out', { recursive: true });
const OUT = __dirname + '/out/';
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME});
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.V2 && V2.ready());
  await p.evaluate(() => { V2.save.heroes = V2.HEROES.map((h) => h.key); });
  await p.evaluate(() => { window.__manual = true; V2.step(30); });
  await p.screenshot({ path: OUT + 'title.png' });
  // bot simples: anda e ataca
  const play = async (stage, frames, shotsAt, team) => {
    await p.evaluate(([s, t]) => { if (t) V2.save.team = t; V2.start(s); }, [stage, team]);
    for (let f = 0; f < frames; f += 6) {
      const info = await p.evaluate((f) => {
        const g = V2.game, h = g.hero, K = V2.K, KP = V2.KP;
        const en = g.enemies.filter((e) => !e.dead);
        K.left = K.right = K.up = K.down = false;
        if (en.length) {
          const t = en.reduce((a, e) => Math.abs(e.x - h.x) < Math.abs(a.x - h.x) ? e : a);
          if (Math.abs(t.x - h.x) > 50) { if (t.x > h.x) K.right = true; else K.left = true; }
          else { if (t.x > h.x !== (h.face > 0)) { if (t.x > h.x) K.right = true; else K.left = true; } KP.atk = true; }
          if (f % 120 === 0) KP.sp = true;
          if (h.sp >= 100) KP.ult = true;
          if (f % 600 === 300) KP.tag = true;
          if (f % 90 === 45) { K.up = true; KP.atk = true; }
        } else K.right = true;
        if (g.pick) KP.ok = true; // escolhe a bênção destacada
        for (const t of g.team) if (t.hp < 30) t.hp = 60; // bot imortal-ish para percorrer a fase
        V2.tick(6);
        return { sc: V2.scene === V2.scenes.stageScene ? 'stage' : 'other', zone: g.zone, done: g.done, x: h.x | 0, en: en.length };
      }, f);
      if (shotsAt.includes(f)) { await p.evaluate(() => { window.__manual = false; }); await p.waitForTimeout(60); await p.evaluate(() => { window.__manual = true; }); await p.screenshot({ path: OUT + `s${stage}_${f}.png` }); }
      if (info.sc !== 'stage') { console.log('stage', stage, 'ended at', f, JSON.stringify(info)); break; }
      if (f % 1200 === 0) console.log(stage, f, JSON.stringify(info));
    }
  };
  await play(6, 15000, [1500, 4200, 7800], ['akira', 'sakura', 'touya']);
  await play(1, 9000, [1200, 3000], ['raiden', 'hana', 'jun']);
  await play(4, 12000, [1800], ['goro', 'tsubaki', 'hayate']);
  await play(99, 3000, [1200], ['daichi', 'shiro', 'nami']);
  await p.evaluate(() => { V2.setScene(V2.scenes.mapScene); V2.step(2); });
  await p.screenshot({ path: OUT + 'map.png' });
  console.log(errs.slice(0, 10).join('\n') || 'sem erros');
  await b.close();
})();
