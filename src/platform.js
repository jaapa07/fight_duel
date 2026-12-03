// Ronin do Véu — plataforma: detecção de celular/PC, níveis de qualidade
// gráfica (ajuste automático pelo FPS), app instalável (PWA) e orientação.
'use strict';

G.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)); // iPadOS
G.hasTouch = /[?&]touch=1/.test(location.search) || G.isMobile || (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;

G.QUALITY = {
  alta:  { name: 'alta',  dpr: 2,   shadows: true,  shadowMap: 2048, bloom: true,  msaa: 4, particles: 1 },
  media: { name: 'media', dpr: 1.5, shadows: true,  shadowMap: 1024, bloom: true,  msaa: 0, particles: 0.7 },
  baixa: { name: 'baixa', dpr: 1,   shadows: false, shadowMap: 512,  bloom: false, msaa: 0, particles: 0.4 },
};
(function () {
  const q = new URLSearchParams(location.search).get('q');
  let saved = null;
  try { saved = localStorage.getItem('ronin-quality'); } catch (e) { /* sem armazenamento */ }
  const pick = q && G.QUALITY[q] ? q : saved && G.QUALITY[saved] ? saved : G.isMobile ? 'media' : 'alta';
  G.Quality = Object.assign({}, G.QUALITY[pick]);
})();
G.setQuality = function (name, persist) {
  G.Quality = Object.assign({}, G.QUALITY[name]);
  if (persist) try { localStorage.setItem('ronin-quality', name); } catch (e) { /* ok */ }
  if (G.R3 && G.R3.applyQuality) G.R3.applyQuality();
};

// Monitor de FPS: se ficar lento por alguns segundos, baixa a qualidade.
G.Perf = {
  frames: 0, acc: 0, slow: 0, fps: 60, started: performance.now(),
  tick(dtMs) {
    this.frames++; this.acc += dtMs;
    if (this.acc < 1000) return;
    this.fps = this.frames * 1000 / this.acc;
    this.frames = 0; this.acc = 0;
    if (performance.now() - this.started < 4000 || document.hidden) return;
    this.slow = this.fps < 42 ? this.slow + 1 : 0;
    if (this.slow >= 3) {
      this.slow = 0;
      const next = G.Quality.name === 'alta' ? 'media' : G.Quality.name === 'media' ? 'baixa' : null;
      if (next) G.setQuality(next);
    }
  },
};

// App instalável: service worker só funciona em http(s)
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// Aviso para girar o celular
G.initOrientation = function () {
  const el = document.getElementById('rotate');
  if (!el) return;
  const check = () => { el.style.display = G.isMobile && innerHeight > innerWidth ? 'flex' : 'none'; };
  addEventListener('resize', check);
  addEventListener('orientationchange', () => setTimeout(check, 200));
  check();
};
