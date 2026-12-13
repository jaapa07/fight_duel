const { chromium, devices } = require('playwright');
require('fs').mkdirSync(__dirname + '/out', { recursive: true });
const OUT = __dirname + '/out/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.V2 && V2.ready());
  // toca em "Modo História" e depois na fase 1 via toque real
  const box = await p.locator('canvas').boundingBox();
  const tap = async (lx, ly) => p.touchscreen.tap(box.x + lx * box.width / 640, box.y + ly * box.height / 360);
  await p.waitForTimeout(300);
  await tap(320, 206); await p.waitForTimeout(300);
  await tap(130, 180); await p.waitForTimeout(500);
  console.log('scene stage?', await p.evaluate(() => V2.scene === V2.scenes.stageScene));
  // segura o joystick para a direita via pointer events sintetizados
  await p.evaluate(() => {
    const cv = document.getElementById('cv'), r = cv.getBoundingClientRect();
    const ev = (t, x, y, id) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: r.left + x * r.width / 640, clientY: r.top + y * r.height / 360, bubbles: true }));
    ev('pointerdown', 76, 290, 5); ev('pointermove', 110, 290, 5);
    window.__ev = ev;
  });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { __ev('pointerdown', 560, 300, 6); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: OUT + 'mobile.png' });
  console.log('hero x', await p.evaluate(() => V2.game.hero.x | 0), 'state', await p.evaluate(() => V2.game.hero.state));
  console.log(errs.join('\n') || 'sem erros');
  await b.close();
})();
