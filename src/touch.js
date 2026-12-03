// Ronin do Véu — controles de toque (celular/tablet): analógico flutuante à
// esquerda, botões de ação à direita, botões de menu no topo.
'use strict';

G.Touch = {
  init() {
    if (this.root) return;
    if (!G.hasTouch) {
      // aparelho não se declarou de toque: liga os botões no primeiro toque na tela
      addEventListener('touchstart', () => { G.hasTouch = true; G.Touch.init(); }, { once: true, passive: true });
      return;
    }
    const root = document.createElement('div');
    root.id = 'touch';
    root.innerHTML = `
      <div class="tz-left"><div class="stick-base"><div class="stick-knob"></div></div></div>
      <div class="tz-actions">
        <button data-k="attack" class="b-big b-atk">⚔</button>
        <button data-k="jump" class="b-jump">⤒</button>
        <button data-k="special" class="b-spec">✦</button>
        <button data-k="dash" class="b-dash">»</button>
        <button data-k="support" class="b-sup">❖</button>
        <button data-k="awaken" class="b-awk">龍</button>
        <button data-k="partner" class="b-par">友</button>
      </div>
      <div class="tz-top">
        <button data-k="prev" class="b-menu m-only">◀</button>
        <button data-k="next" class="b-menu m-only">▶</button>
        <button data-k="back" class="b-menu m-only">✕</button>
        <button data-k="start" class="b-menu">☰</button>
      </div>`;
    document.body.appendChild(root);
    this.root = root;
    this.knob = root.querySelector('.stick-knob');
    this.base = root.querySelector('.stick-base');
    this.awk = root.querySelector('.b-awk');
    this.par = root.querySelector('.b-par');
    const raw = G.input._raw;
    const press = (k) => { if (!raw[k]) G.input._queue = (G.input._queue || []).concat(k); raw[k] = true; G.audio.unlock(); };
    const release = (k) => { raw[k] = false; };
    // botões (multitoque: cada dedo segura seu botão)
    for (const b of root.querySelectorAll('button')) {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); press(k); if (navigator.vibrate) navigator.vibrate(8); });
      const up = (e) => { b.classList.remove('on'); release(k); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    // analógico flutuante
    const zone = root.querySelector('.tz-left');
    let id = null, ox = 0, oy = 0;
    const R = () => this.base.offsetWidth / 2;
    const setDir = (dx, dy) => {
      const r = R();
      const m = Math.hypot(dx, dy);
      const k = m > r ? r / m : 1;
      this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const nx = dx / r, ny = dy / r;
      const was = { left: raw.left, right: raw.right, up: raw.up, down: raw.down };
      raw.left = nx < -0.35; raw.right = nx > 0.35; raw.up = ny < -0.5; raw.down = ny > 0.5;
      for (const d of ['left', 'right', 'up', 'down']) if (raw[d] && !was[d]) G.input._queue = (G.input._queue || []).concat(d);
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId; zone.setPointerCapture(id);
      const zr = zone.getBoundingClientRect();
      ox = e.clientX; oy = e.clientY;
      this.base.style.left = (ox - zr.left) + 'px';
      this.base.style.top = (oy - zr.top) + 'px';
      this.base.classList.add('on');
      setDir(0, 0);
      G.audio.unlock();
      G.Touch.fullscreen();
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) setDir(e.clientX - ox, e.clientY - oy); });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.base.classList.remove('on');
      this.knob.style.transform = '';
      raw.left = raw.right = raw.up = raw.down = false;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    document.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS: sem zoom de pinça
  },
  fullscreen() {
    if (this.fsTried || !G.isMobile) return;
    this.fsTried = true;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(el, { navigationUI: 'hide' })).then(() => {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    }).catch(() => {});
  },
  // mostra os botões certos para a cena atual
  update() {
    if (!this.root) return;
    const stage = !!(G.scene && G.scene.player);
    this.root.classList.toggle('menu', !stage);
    if (stage && this.awk) this.awk.classList.toggle('ready', G.scene.player.aura >= 100);
    if (stage && this.par) {
      const p = G.scene.player;
      this.par.classList.toggle('none', !p.partner);
      this.par.classList.toggle('ready', p.pmeter >= 100);
    }
  },
};
