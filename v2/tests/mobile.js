// Toque simulado no celular deitado e em pé: título → mapa → JOGAR → joystick e botão Z.
const { chromium, devices } = require('playwright');
require('fs').mkdirSync(__dirname + '/out', { recursive: true });
const OUT = __dirname + '/out/';
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME});
  let fail = 0;
  for (const [nome, dev] of [['deitado', devices['iPhone 13 landscape']], ['em_pe', devices['iPhone 13']], ['android', devices['Pixel 7']], ['android_deitado', {...devices['Pixel 7'], viewport:{width:915,height:412}}]]) {
    const ctx = await b.newContext({ ...dev });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/index.html');
    await p.waitForFunction(() => window.V2 && V2.ready());
    await p.waitForTimeout(300);
    const L = await p.evaluate(() => V2.layout());
    const box = await p.locator('#cv').boundingBox();
    const tap = async (cx, cy) => p.touchscreen.tap(box.x + cx * box.width / L.CW, box.y + cy * box.height / L.CH);
    const vy = L.PORT ? Math.round((L.CH - 360) / 2) : L.OY;
    await p.locator('[data-id=map]').tap(); await p.waitForTimeout(300);
    const map = await p.evaluate(() => V2.scene === V2.scenes.mapScene);
    const btn = await p.evaluate(() => { const [px, py, pw, ph] = V2.scenes.mapScene.L().panel, k = V2.scenes.mapScene.L().k;
      return [px + pw - 68 * k, py + ph - 23 * k]; });
    await tap(btn[0], btn[1]); await p.waitForTimeout(500);                // JOGAR
    const stage = await p.evaluate(() => V2.scene === V2.scenes.stageScene);
    // a história abre a fase: um toque completa a fala e o botão Pular fecha a conversa
    const falou = await p.evaluate(() => !!V2.game.talk);
    const pular = await p.evaluate(() => (V2.layout().PORT ? V2.toCanvas(150 + 340 - 73, 206 + 126 - 16) : V2.toCanvas(24 + 592 - 73, 252 + 88 - 16)));
    await p.screenshot({ path: OUT + 'historia_' + nome + '.png' }); await tap(pular[0], pular[1]); await p.waitForTimeout(200);
    const pulou = falou && await p.evaluate(() => !V2.game.talk);
    const L2 = await p.evaluate(() => V2.layout());
    const S = L2.STICK, Z = L2.TB.find((t) => t.a === 'atk');
    await p.evaluate(([S, CW, CH]) => {
      const cv = document.getElementById('cv'), r = cv.getBoundingClientRect();
      const ev = (t, x, y, id) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: r.left + x * r.width / CW, clientY: r.top + y * r.height / CH, bubbles: true }));
      ev('pointerdown', S.x, S.y, 5); ev('pointermove', S.x + S.r * 0.7, S.y, 5); window.__ev = ev; window.__x0 = V2.game.hero.x;
    }, [S, L2.CW, L2.CH]);
    await p.waitForTimeout(2000);
    await p.evaluate(([Z]) => { window.__seen = new Set(); __ev('pointerdown', Z.x, Z.y, 6);
      const t0 = performance.now(); const tick = () => { __seen.add(V2.game.hero.state); if (performance.now() - t0 < 400) requestAnimationFrame(tick); }; tick(); }, [Z]);
    await p.waitForTimeout(450);
    await p.screenshot({ path: OUT + 'mobile_' + nome + '.png' });
    const r = await p.evaluate(() => ({ andou: Math.round(V2.game.hero.x - window.__x0), estado: [...window.__seen].find((s) => s === 'atk' || s === 'charge') || [...window.__seen].join('/') }));
    const ok = map && stage && pulou && r.andou > 60 && ['atk', 'charge'].includes(r.estado) && !errs.length;
    if (!ok) fail++;
    console.log(nome, JSON.stringify({ CW: L.CW, CH: L.CH, PIX: L.PIX, mapa: map, fase: stage, historia: pulou, ...r }), ok ? 'ok' : 'FALHOU', errs.join('\n'));
    await ctx.close();
  }
  console.log(fail ? 'FALHOU' : 'sem erros');
  await b.close(); process.exit(fail ? 1 : 0);
})();
