// Ronin do Véu — laço principal.
'use strict';
(function () {
  G.initCanvas();
  G.initInput();
  G.initOrientation();
  G.Touch.init();
  const ctx = G.ctx;
  ctx.fillStyle = '#0e0a1e';
  ctx.fillRect(0, 0, G.W, G.H);
  const start = () => {
    G.Models.init();
    G.R3.init();
    G.VFX.init(G.R3.scene);
    G.state = G.fixState(Object.assign(G.newState(), G.load() || {}));
    G.go(new G.TitleScene());
    let last = performance.now();
    let acc = 0;
    const STEP = 1000 / 60;
    function frame(now) {
      G.Perf.tick(now - last);
      acc += Math.min(100, now - last);
      last = now;
      while (acc >= STEP) {
        G.pollInput();
        G.scene.update(1 / 60);
        acc -= STEP;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, G.W, G.H);
      G.Touch.update();
      G.R3.begin();
      G.scene.draw(ctx);
      G.R3.end();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
  const fontsReady = document.fonts ? document.fonts.load(`8px ${G.FONT}`).catch(() => {}) : Promise.resolve();
  G.loadAssets(() => Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(() => G.Kit.load()).then(start));
})();
