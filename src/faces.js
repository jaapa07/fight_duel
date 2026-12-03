// Ronin do Véu — rostos estilo anime pintados em canvas (texturas com
// várias expressões lado a lado: normal, piscar, raiva, dor, grito).
'use strict';

G.Faces = {
  F: 256,
  RES: 2, // pinta em resolução dobrada (rosto nítido de perto)
  N: 5, // número de expressões no atlas
  EXPR: { normal: 0, blink: 1, angry: 2, hurt: 3, shout: 4 },
  cache: {},

  // mapa: função (phi, hy) -> [x, y] em pixels do quadro (phi = ângulo
  // horizontal na cabeça, hy = altura na cabeça em raios)
  atlas(key, map, style) {
    if (this.cache[key]) return this.cache[key];
    const F = this.F;
    const cv = document.createElement('canvas');
    const RS = this.RES;
    cv.width = F * this.N * RS; cv.height = F * RS;
    const c = cv.getContext('2d');
    c.scale(RS, RS);
    for (let i = 0; i < this.N; i++) {
      c.save();
      c.translate(i * F, 0);
      c.beginPath(); c.rect(0, 0, F, F); c.clip();
      this.paint(c, map, style, i);
      c.restore();
    }
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    this.cache[key] = t;
    return t;
  },
  // textura por modelo (offset próprio, imagem compartilhada)
  instance(key, map, style) {
    const base = this.atlas(key, map, style);
    const t = base.clone();
    t.needsUpdate = true;
    t.repeat.set(1 / this.N, 1);
    return t;
  },

  // olhos grandes de anime: íris em camadas, anel, pupila, 3 brilhos,
  // cílio grosso com pontas, dobra da pálpebra e cílio inferior
  animeEyes(c, P, s, ex, ink, angry) {
    for (const sx of [-1, 1]) {
      const [x, y] = P(sx * s.eyeX * 0.86, s.eyeY - 0.1);
      const ew = s.eyeW * 1.22, eh = s.eyeH * 1.42;
      c.save();
      c.translate(x, y);
      c.scale(sx, 1);
      if (ex === 1) {
        c.strokeStyle = ink; c.lineWidth = 4.5;
        c.beginPath(); c.moveTo(-ew * 0.5, 0); c.quadraticCurveTo(0, eh * 0.16, ew * 0.55, -2); c.stroke();
        c.lineWidth = 2.5; c.beginPath(); c.moveTo(ew * 0.5, -2); c.lineTo(ew * 0.7, -6); c.stroke();
      } else if (ex === 3) {
        c.strokeStyle = ink; c.lineWidth = 5;
        c.beginPath(); c.moveTo(ew * 0.45, -eh * 0.24); c.lineTo(-ew * 0.35, 0); c.lineTo(ew * 0.45, eh * 0.24); c.stroke();
      } else {
        const k = angry ? 0.7 : 1;
        const top = -eh * 0.5 * k, bot = eh * 0.46;
        const shape = () => {
          c.beginPath();
          c.moveTo(-ew * 0.5, top * 0.2);
          c.bezierCurveTo(-ew * 0.35, top * 1.08, ew * 0.25, top * 1.12, ew * 0.56, angry ? top * 0.45 : top * 0.7);
          c.bezierCurveTo(ew * 0.62, bot * 0.3, ew * 0.4, bot, 0, bot);
          c.bezierCurveTo(-ew * 0.35, bot, -ew * 0.52, bot * 0.5, -ew * 0.5, top * 0.2);
          c.closePath();
        };
        c.fillStyle = s.sclera || '#fbf8ff'; shape(); c.fill();
        c.save(); shape(); c.clip();
        // íris grande
        const iw = ew * 0.42, ih = eh * 0.56, ix = ew * 0.04, iy = eh * 0.06;
        const g = c.createLinearGradient(0, iy - ih, 0, iy + ih);
        g.addColorStop(0, s.iris2 || ink); g.addColorStop(0.35, s.iris2 || ink); g.addColorStop(0.6, s.iris); g.addColorStop(1, s.iris3 || '#ffffff');
        c.fillStyle = g; c.beginPath(); c.ellipse(ix, iy, iw, ih, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = s.iris2 || ink; c.lineWidth = 2.4; c.stroke();
        // anel interno claro (metade de baixo)
        c.strokeStyle = s.iris3 || '#ffffff'; c.globalAlpha = 0.55; c.lineWidth = 2;
        c.beginPath(); c.ellipse(ix, iy, iw * 0.7, ih * 0.72, 0, 0.25, Math.PI - 0.25); c.stroke();
        c.globalAlpha = 1;
        // pupila
        c.fillStyle = ink; c.beginPath(); c.ellipse(ix, iy - ih * 0.05, iw * 0.4, ih * 0.44, 0, 0, Math.PI * 2); c.fill();
        // sombra da pálpebra superior
        const sh = c.createLinearGradient(0, top, 0, top + eh * 0.4);
        sh.addColorStop(0, 'rgba(30,10,50,0.55)'); sh.addColorStop(1, 'rgba(30,10,50,0)');
        c.fillStyle = sh; c.fillRect(-ew, top - 4, ew * 2, eh * 0.45);
        // brilhos
        c.fillStyle = '#ffffff';
        c.beginPath(); c.ellipse(ix + iw * 0.38, iy - ih * 0.42, iw * 0.34, ih * 0.24, -0.5, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(ix - iw * 0.42, iy + ih * 0.45, iw * 0.16, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 0.8; c.beginPath(); c.arc(ix + iw * 0.05, iy + ih * 0.2, iw * 0.08, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
        c.restore();
        // cílio superior grosso + pontas
        c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = (s.lash || 4.5) + 1.5;
        c.beginPath();
        c.moveTo(-ew * 0.56, top * 0.15);
        c.bezierCurveTo(-ew * 0.38, top * 1.12, ew * 0.25, top * 1.16, ew * 0.6, angry ? top * 0.42 : top * 0.68);
        c.stroke();
        c.beginPath(); c.moveTo(ew * 0.5, top * 0.8); c.lineTo(ew * 0.8, top * (angry ? 0.75 : 1.05)); c.lineTo(ew * 0.58, top * 0.55); c.closePath(); c.fill();
        if (s.lash) { c.lineWidth = 2; c.beginPath(); c.moveTo(ew * 0.3, top * 1.05); c.lineTo(ew * 0.42, top * 1.35); c.stroke(); }
        // dobra da pálpebra
        if (!angry) { c.lineWidth = 1.4; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(-ew * 0.3, top * 1.25); c.quadraticCurveTo(ew * 0.15, top * 1.42, ew * 0.48, top * 1.0); c.stroke(); c.globalAlpha = 1; }
        // cílio inferior (só o canto de fora)
        c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(ew * 0.05, bot * 0.98); c.quadraticCurveTo(ew * 0.38, bot * 0.9, ew * 0.5, bot * 0.45); c.stroke();
      }
      // sobrancelha fina e alta
      c.strokeStyle = s.brow || ink; c.lineWidth = (s.browW || 4) * 0.85;
      const by = -eh * (angry ? 0.55 : 0.78) - 5;
      c.beginPath();
      if (angry) { c.moveTo(-ew * 0.45, by + 2); c.lineTo(ew * 0.55, by - eh * 0.28); }
      else if (ex === 3) { c.moveTo(-ew * 0.45, by - eh * 0.22); c.lineTo(ew * 0.55, by); }
      else { c.moveTo(-ew * 0.42, by + 1); c.quadraticCurveTo(ew * 0.1, by - eh * 0.16, ew * 0.6, by - eh * 0.02); }
      c.stroke();
      c.restore();
    }
  },

  // boca de anime: aberta em "D" com língua, dentes no grito, "o" na dor
  animeMouth(c, P, s, ex, ink) {
    const [x, y] = P(0, s.mouthY + 0.07);
    const mw = s.mouthW * 1.65;
    const inside = s.mouthCol || '#7a1830', tongue = '#ff8a9a';
    c.lineJoin = 'round';
    const fillMouth = (w, h, topCurve) => {
      c.fillStyle = inside;
      c.beginPath();
      c.moveTo(x - w / 2, y);
      c.quadraticCurveTo(x, y + topCurve, x + w / 2, y);
      c.quadraticCurveTo(x + w * 0.35, y + h, x, y + h);
      c.quadraticCurveTo(x - w * 0.35, y + h, x - w / 2, y);
      c.closePath(); c.fill();
      c.save(); c.clip();
      c.fillStyle = tongue; c.beginPath(); c.ellipse(x + w * 0.05, y + h * 0.95, w * 0.32, h * 0.45, 0, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = ink; c.lineWidth = 2.6; c.stroke();
    };
    if (ex === 4) { // grito
      fillMouth(mw * 0.7, mw * 0.62, -2);
      c.fillStyle = '#fffaf0'; c.fillRect(x - mw * 0.22, y - 0.5, mw * 0.44, 3);
    } else if (ex === 2) { // raiva: dentes cerrados
      c.fillStyle = '#fffaf0';
      c.beginPath(); c.moveTo(x - mw * 0.36, y); c.lineTo(x + mw * 0.36, y - 2); c.lineTo(x + mw * 0.3, y + 6); c.lineTo(x - mw * 0.3, y + 6); c.closePath(); c.fill();
      c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
      c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - mw * 0.33, y + 3); c.lineTo(x + mw * 0.33, y + 2); c.stroke();
    } else if (ex === 3) { // dor
      c.fillStyle = inside; c.beginPath(); c.ellipse(x, y + 4, mw * 0.16, mw * 0.2, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = ink; c.lineWidth = 2.4; c.stroke();
    } else if (s.smile || ex === 1) { // sorriso aberto
      fillMouth(mw * 0.5, mw * 0.32, 1.5);
    } else if (s.smirk) { // meio sorriso de lado
      c.strokeStyle = ink; c.lineWidth = 2.8;
      c.beginPath(); c.moveTo(x - mw * 0.32, y + 1); c.quadraticCurveTo(x + mw * 0.05, y + 5, x + mw * 0.36, y - 3); c.stroke();
      c.fillStyle = inside; c.beginPath(); c.moveTo(x + mw * 0.02, y + 3.5); c.quadraticCurveTo(x + mw * 0.2, y + 5, x + mw * 0.3, y - 1); c.closePath(); c.fill();
    } else { // neutra, pequena e aberta
      fillMouth(mw * 0.36, mw * 0.2, 1);
    }
    // sombra do lábio inferior
    c.strokeStyle = 'rgba(190,90,90,0.4)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x - mw * 0.14, y + mw * 0.36 + 3); c.lineTo(x + mw * 0.14, y + mw * 0.36 + 3); c.stroke();
  },

  paint(c, map, s, ex) {
    const P = (phi, hy) => map(phi, hy);
    const ink = s.ink || '#1a1020';
    c.lineCap = 'round'; c.lineJoin = 'round';
    const angry = ex === 2 || ex === 4 || s.alwaysAngry;
    // ------------------------------------------------ blush / sombras
    if (s.blush) {
      for (const sx of [-1, 1]) {
        const [x, y] = P(sx * 0.52, -0.3);
        const g = c.createRadialGradient(x, y, 0, x, y, 18);
        g.addColorStop(0, s.blush); g.addColorStop(1, 'rgba(255,150,150,0)');
        c.fillStyle = g; c.fillRect(x - 20, y - 20, 40, 40);
        c.strokeStyle = 'rgba(220,90,110,0.55)'; c.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 8 + k * 6, y + 3); c.lineTo(x - 5 + k * 6, y - 3); c.stroke(); }
      }
    }
    // ------------------------------------------------------- olhos
    const hero = !s.alwaysAngry;
    if (hero) { this.animeEyes(c, P, s, ex, ink, angry); }
    else for (const sx of [-1, 1]) {
      const [x, y] = P(sx * s.eyeX, s.eyeY);
      const ew = s.eyeW, eh = s.eyeH;
      c.save();
      c.translate(x, y);
      c.scale(sx, 1); // espelha: lado de fora = +x
      if (ex === 1) {
        // piscando: arco fechado
        c.strokeStyle = ink; c.lineWidth = 4;
        c.beginPath(); c.moveTo(-ew * 0.5, -1); c.quadraticCurveTo(0, eh * 0.18, ew * 0.55, -3); c.stroke();
        c.lineWidth = 2.5; c.beginPath(); c.moveTo(ew * 0.5, -3); c.lineTo(ew * 0.68, -7); c.stroke();
      } else if (ex === 3) {
        // dor: olhos em "><"
        c.strokeStyle = ink; c.lineWidth = 4.5;
        c.beginPath(); c.moveTo(ew * 0.45, -eh * 0.28); c.lineTo(-ew * 0.35, 0); c.lineTo(ew * 0.45, eh * 0.28); c.stroke();
      } else {
        const narrow = angry ? 0.72 : 1;
        const top = -eh * 0.5 * narrow;
        // esclera
        c.fillStyle = s.sclera || '#ffffff';
        c.beginPath();
        c.moveTo(-ew * 0.5, top * 0.35);
        c.quadraticCurveTo(-ew * 0.1, top * 1.15, ew * 0.55, angry ? top * 0.55 : top * 0.85);
        c.quadraticCurveTo(ew * 0.62, eh * 0.15, ew * 0.38, eh * 0.42);
        c.quadraticCurveTo(-ew * 0.05, eh * 0.55, -ew * 0.48, eh * 0.22);
        c.closePath();
        c.fill();
        c.save(); c.clip();
        // íris com degradê vertical
        const ix = ew * 0.02, iw = ew * (s.irisW || 0.36), ih = eh * 0.48;
        if (s.slit) {
          c.fillStyle = s.iris; c.beginPath(); c.ellipse(ix, eh * 0.02, iw * 1.15, ih * 1.05, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = ink; c.beginPath(); c.ellipse(ix, eh * 0.02, iw * 0.2, ih * 0.9, 0, 0, Math.PI * 2); c.fill();
        } else {
          const g = c.createLinearGradient(0, -ih, 0, ih);
          g.addColorStop(0, s.iris2 || ink); g.addColorStop(0.45, s.iris); g.addColorStop(1, s.iris3 || '#ffffff');
          c.fillStyle = g;
          c.beginPath(); c.ellipse(ix, eh * 0.04, iw, ih, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.5; c.stroke();
          c.fillStyle = ink; c.beginPath(); c.ellipse(ix, eh * 0.06, iw * 0.42, ih * 0.5, 0, 0, Math.PI * 2); c.fill();
          // brilhos
          c.fillStyle = '#ffffff';
          c.beginPath(); c.ellipse(ix + iw * 0.35, -ih * 0.38, iw * 0.32, ih * 0.24, -0.4, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(ix - iw * 0.4, ih * 0.42, iw * 0.15, 0, Math.PI * 2); c.fill();
        }
        // sombra da pálpebra
        c.fillStyle = 'rgba(40,20,60,0.25)'; c.fillRect(-ew, top * 1.4, ew * 2, eh * 0.22);
        c.restore();
        // cílio superior grosso com "asa" na ponta
        c.strokeStyle = ink; c.lineWidth = s.lash || 4.5;
        c.beginPath();
        c.moveTo(-ew * 0.55, top * 0.3);
        c.quadraticCurveTo(-ew * 0.1, top * 1.2, ew * 0.58, angry ? top * 0.5 : top * 0.82);
        c.lineTo(ew * 0.74, angry ? top * 0.8 : top * 1.05);
        c.stroke();
        c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(-ew * 0.35, eh * 0.38); c.quadraticCurveTo(0, eh * 0.52, ew * 0.36, eh * 0.4); c.stroke();
      }
      // sobrancelha
      c.strokeStyle = s.brow || ink; c.lineWidth = s.browW || 4;
      const by = -eh * (angry ? 0.62 : 0.85) - 4;
      c.beginPath();
      if (angry) { c.moveTo(-ew * 0.45, by - 2); c.lineTo(ew * 0.55, by - eh * 0.32); }
      else if (ex === 3) { c.moveTo(-ew * 0.45, by - eh * 0.25); c.lineTo(ew * 0.55, by); }
      else { c.moveTo(-ew * 0.45, by); c.quadraticCurveTo(ew * 0.1, by - eh * 0.2, ew * 0.6, by - eh * 0.05); }
      c.stroke();
      c.restore();
    }
    // --------------------------------------------------------- nariz
    if (hero) {
      const [x, y] = P(0, s.noseY + 0.04);
      c.fillStyle = 'rgba(190,100,100,0.35)';
      c.beginPath(); c.moveTo(x + 1, y - 7); c.lineTo(x + 4, y + 1); c.lineTo(x - 1, y + 1.5); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(x - 1.5, y - 3, 1.2, 0, Math.PI * 2); c.fill();
    } else {
      const [x, y] = P(0, s.noseY);
      c.strokeStyle = 'rgba(120,60,60,0.7)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x + 1, y - 6); c.lineTo(x + 3, y); c.lineTo(x - 1, y + 1); c.stroke();
    }
    // --------------------------------------------------------- boca
    if (hero) this.animeMouth(c, P, s, ex, ink);
    else {
      const [x, y] = P(0, s.mouthY);
      const mw = s.mouthW;
      c.strokeStyle = ink; c.lineWidth = 2.5;
      if (s.fangs || ex === 2 || ex === 4) {
        const open = ex === 4 ? 1.4 : ex === 2 ? 0.75 : s.fangs ? 0.7 : 0;
        c.fillStyle = s.mouthCol || '#5a1020';
        c.beginPath();
        c.moveTo(x - mw * 0.55, y - 2);
        c.quadraticCurveTo(x, y - 6 + (s.grin ? 6 : 0), x + mw * 0.55, y - 2);
        c.quadraticCurveTo(x + mw * 0.3, y + mw * 0.45 * open, x, y + mw * 0.5 * open);
        c.quadraticCurveTo(x - mw * 0.3, y + mw * 0.45 * open, x - mw * 0.55, y - 2);
        c.fill(); c.stroke();
        // dentes / presas
        c.fillStyle = '#fffaf0';
        if (s.fangs) {
          for (const fx of [-0.32, 0.32]) {
            c.beginPath(); c.moveTo(x + mw * fx - 4, y - 3); c.lineTo(x + mw * fx + 4, y - 3); c.lineTo(x + mw * fx, y + 8); c.closePath(); c.fill();
          }
        } else {
          c.fillRect(x - mw * 0.4, y - 3, mw * 0.8, 3.5);
        }
      } else if (ex === 3) {
        c.fillStyle = s.mouthCol || '#5a1020';
        c.beginPath(); c.ellipse(x, y + 2, mw * 0.22, mw * 0.28, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      } else {
        c.beginPath(); c.moveTo(x - mw * 0.35, y); c.quadraticCurveTo(x, y + (s.smile ? 5 : 1), x + mw * 0.35, y - (s.smirk ? 2 : 0)); c.stroke();
      }
    }
    // ------------------------------------------------- cicatriz/corte
    for (const sc of s.scars || []) {
      const [x1, y1] = P(sc[0], sc[1]);
      const [x2, y2] = P(sc[2], sc[3]);
      c.strokeStyle = sc[4] || '#b03a4a'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.strokeStyle = 'rgba(255,200,200,0.6)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      // pontos de sutura
      c.strokeStyle = sc[4] || '#8a2a3a'; c.lineWidth = 2;
      const n = 4;
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1);
        const mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t;
        const ang = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
        c.beginPath(); c.moveTo(mx - Math.cos(ang) * 5, my - Math.sin(ang) * 5); c.lineTo(mx + Math.cos(ang) * 5, my + Math.sin(ang) * 5); c.stroke();
      }
    }
    // marcas / pintura de guerra
    for (const m of s.marks || []) {
      const [x, y] = P(m[0], m[1]);
      c.fillStyle = m[2];
      c.beginPath(); c.moveTo(x - 10 * Math.sign(m[0] || 1), y - 2); c.lineTo(x + 8 * Math.sign(m[0] || 1), y - 5); c.lineTo(x + 8 * Math.sign(m[0] || 1), y + 1); c.closePath(); c.fill();
    }
  },
};

// Estilos de rosto
G.FACE_STYLES = {
  ren: { eyeX: 0.36, eyeY: -0.02, eyeW: 34, eyeH: 34, iris: '#3ad0ff', iris2: '#0a3a6a', iris3: '#c8f4ff', noseY: -0.3, mouthY: -0.55, mouthW: 22, smirk: true, browW: 4.5 },
  mika: { eyeX: 0.37, eyeY: -0.04, eyeW: 36, eyeH: 40, iris: '#e86aa0', iris2: '#5a1a40', iris3: '#ffd0ea', noseY: -0.32, mouthY: -0.56, mouthW: 18, smile: true, blush: 'rgba(255,140,160,0.5)', lash: 5, browW: 3 },
  bram: { eyeX: 0.36, eyeY: 0.0, eyeW: 28, eyeH: 26, iris: '#f2c040', iris2: '#5a3a0a', iris3: '#fff2b0', noseY: -0.3, mouthY: -0.58, mouthW: 24, browW: 6, brow: '#5a3010',
    scars: [[0.5, 0.32, 0.26, -0.28, '#a03a3a']] },
  aiko: { eyeX: 0.37, eyeY: -0.03, eyeW: 34, eyeH: 36, iris: '#ffb030', iris2: '#6a2a0a', iris3: '#fff0b0', noseY: -0.32, mouthY: -0.56, mouthW: 18, smirk: true, lash: 4, browW: 3.5, brow: '#8a1028' },
  tetsu: { eyeX: 0.35, eyeY: 0.0, eyeW: 30, eyeH: 28, iris: '#ff6a3a', iris2: '#5a1a0a', iris3: '#ffd0b0', noseY: -0.3, mouthY: -0.57, mouthW: 22, browW: 5.5, brow: '#9098a8',
    scars: [[-0.2, 0.25, -0.5, -0.05, '#c05050']] },
  kaito: { eyeX: 0.36, eyeY: 0.0, eyeW: 32, eyeH: 28, iris: '#b88aff', iris2: '#2a0a5a', iris3: '#f0e0ff', noseY: -0.3, mouthY: -0.56, mouthW: 18, browW: 5, brow: '#2a1e3a' },
  yuki: { eyeX: 0.37, eyeY: -0.04, eyeW: 36, eyeH: 40, iris: '#6ad8ff', iris2: '#0a3a6a', iris3: '#ffffff', noseY: -0.32, mouthY: -0.56, mouthW: 16, smile: true, blush: 'rgba(180,200,255,0.45)', lash: 5, browW: 3, brow: '#9ab0d0' },
  goro: { eyeX: 0.36, eyeY: 0.0, eyeW: 30, eyeH: 26, iris: '#ffc040', iris2: '#6a2a0a', iris3: '#fff2b0', noseY: -0.3, mouthY: -0.58, mouthW: 26, smile: true, browW: 7, brow: '#a8400a',
    scars: [[0.45, 0.3, 0.6, -0.1, '#a04030']] },
  rin: { eyeX: 0.37, eyeY: -0.03, eyeW: 34, eyeH: 34, iris: '#ff5ad8', iris2: '#4a0a3a', iris3: '#ffe0f6', noseY: -0.32, mouthY: -0.56, mouthW: 16, smirk: true, lash: 5, browW: 3, brow: '#1a1424' },
  haru: { eyeX: 0.36, eyeY: -0.02, eyeW: 34, eyeH: 34, iris: '#5ab8ff', iris2: '#0a2a6a', iris3: '#e0f4ff', noseY: -0.3, mouthY: -0.56, mouthW: 22, smile: true, browW: 4.5, brow: '#c8a030' },
  akira: { eyeX: 0.36, eyeY: -0.01, eyeW: 33, eyeH: 31, iris: '#ffe23a', iris2: '#5a4a0a', iris3: '#fff8c0', noseY: -0.3, mouthY: -0.56, mouthW: 21, smirk: true, browW: 5, brow: '#a08010' },
  hotaru: { eyeX: 0.37, eyeY: -0.03, eyeW: 35, eyeH: 38, iris: '#ff8a3a', iris2: '#6a1a0a', iris3: '#ffe0b0', noseY: -0.32, mouthY: -0.56, mouthW: 17, smile: true, lash: 5, browW: 3, brow: '#a02010', blush: 'rgba(255,150,170,0.45)' },
  nami: { eyeX: 0.37, eyeY: -0.03, eyeW: 35, eyeH: 38, iris: '#3a9aff', iris2: '#0a2a5a', iris3: '#d0eaff', noseY: -0.32, mouthY: -0.56, mouthW: 17, smile: true, lash: 5, browW: 3, brow: '#123a7a', blush: 'rgba(255,150,170,0.45)' },
  hayate: { eyeX: 0.36, eyeY: -0.01, eyeW: 33, eyeH: 31, iris: '#5affb0', iris2: '#0a4a2a', iris3: '#d0ffe8', noseY: -0.3, mouthY: -0.56, mouthW: 21, smirk: true, browW: 5, brow: '#1a4a30' },
  kuro: { eyeX: 0.36, eyeY: -0.01, eyeW: 33, eyeH: 31, iris: '#8aff3a', iris2: '#2a5a0a', iris3: '#e8ffc0', noseY: -0.3, mouthY: -0.56, mouthW: 21, browW: 5, brow: '#101018' },
  hana: { eyeX: 0.37, eyeY: -0.03, eyeW: 35, eyeH: 38, iris: '#ff8ad0', iris2: '#6a1a4a', iris3: '#ffe8f6', noseY: -0.32, mouthY: -0.56, mouthW: 17, smile: true, lash: 5, browW: 3, brow: '#c87aa0', blush: 'rgba(255,150,170,0.45)' },
  daichi: { eyeX: 0.36, eyeY: -0.01, eyeW: 33, eyeH: 31, iris: '#e8b050', iris2: '#5a3a0a', iris3: '#fff0c0', noseY: -0.3, mouthY: -0.56, mouthW: 21, browW: 5, brow: '#3a2010' },
  tsubaki: { eyeX: 0.37, eyeY: -0.03, eyeW: 35, eyeH: 38, iris: '#ff3a5a', iris2: '#5a0a1a', iris3: '#ffd0d8', noseY: -0.32, mouthY: -0.56, mouthW: 17, smirk: true, lash: 5, browW: 3, brow: '#6a0a18', blush: 'rgba(255,150,170,0.45)' },
  sakura: { eyeX: 0.37, eyeY: -0.03, eyeW: 35, eyeH: 38, iris: '#ff7ab8', iris2: '#6a0a3a', iris3: '#ffe0f0', noseY: -0.32, mouthY: -0.56, mouthW: 17, smile: true, lash: 5, browW: 3, brow: '#c8508a', blush: 'rgba(255,150,170,0.45)' },
  jun: { eyeX: 0.36, eyeY: -0.01, eyeW: 33, eyeH: 31, iris: '#b08aff', iris2: '#2a1a6a', iris3: '#ece0ff', noseY: -0.3, mouthY: -0.56, mouthW: 21, smirk: true, browW: 5, brow: '#3a2a8a' },
  touya: { eyeX: 0.36, eyeY: -0.01, eyeW: 33, eyeH: 31, iris: '#8ae8ff', iris2: '#0a3a6a', iris3: '#ffffff', noseY: -0.3, mouthY: -0.56, mouthW: 21, browW: 5, brow: '#9ab8d8' },
  brute: { eyeX: 0.34, eyeY: 0.02, eyeW: 30, eyeH: 26, iris: '#ff3a4a', sclera: '#ffe9a0', slit: true, irisW: 0.3, noseY: -0.28, mouthY: -0.56, mouthW: 30, fangs: true, alwaysAngry: true, browW: 7,
    scars: [[-0.55, 0.38, -0.2, -0.36], [0.12, 0.5, 0.42, 0.2]], marks: [[0.55, -0.25, '#e8e0d0'], [-0.55, -0.25, '#e8e0d0']] },
  elite: { eyeX: 0.34, eyeY: 0.02, eyeW: 30, eyeH: 26, iris: '#7affc8', sclera: '#1a1a20', slit: true, irisW: 0.34, noseY: -0.28, mouthY: -0.56, mouthW: 30, fangs: true, alwaysAngry: true, browW: 7,
    scars: [[0.6, 0.45, 0.15, -0.45, '#d04050'], [-0.1, 0.55, -0.5, 0.1, '#d04050']], marks: [[0.55, -0.25, '#ff4a6a'], [-0.55, -0.25, '#ff4a6a']] },
  imp: { eyeX: 0.4, eyeY: 0.12, eyeW: 40, eyeH: 40, iris: '#ffe14a', sclera: '#2a0a20', slit: true, irisW: 0.42, noseY: -0.05, mouthY: -0.35, mouthW: 46, fangs: true, grin: true, alwaysAngry: true, browW: 6,
    scars: [[-0.35, 0.62, 0.1, 0.35, '#ff6a8a'], [0.1, 0.62, -0.35, 0.35, '#ff6a8a']] },
};
