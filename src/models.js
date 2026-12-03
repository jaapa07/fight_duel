// Ronin do Véu — modelos 3D (three.js) com esqueleto de juntas e poses
// escritas à mão. Estilo chibi com sombreamento toon e contorno.
'use strict';

const D2R = Math.PI / 180;

G.Models = {
  init() {
    const g = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
    this.grad = new THREE.DataTexture(g, 3, 1, THREE.RGBAFormat);
    this.grad.magFilter = this.grad.minFilter = THREE.NearestFilter;
    this.grad.needsUpdate = true;
    this.outline = new THREE.MeshBasicMaterial({ color: 0x120e1c, side: THREE.BackSide });
  },
  toon(color, o = {}) {
    return new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: this.grad }, o));
  },
  glow(color, opacity = 0.9) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  },
  // malha + contorno (casco invertido)
  part(geo, mat, parent, pos, line = 0.6) {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (line) {
      const o = new THREE.Mesh(geo, this.outline);
      geo.computeBoundingSphere();
      const r = geo.boundingSphere.radius || 1;
      o.scale.setScalar(1 + line / r);
      m.add(o);
    }
    if (parent) parent.add(m);
    return m;
  },
  joint(parent, x, y, z) {
    const j = new THREE.Group();
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  },

  // ------------------------------------------------------------- heróis
  HERO_SPECS: {
    ren: { skin: 0xf5cfa8, hair: 0x2b2f4a, hair2: 0x4f5a8c, cloth: 0x2d3a5c, cloth2: 0x1c2540, accent: 0xd83a3a,
      pants: 0x1c2540, eye: 0x3ad0ff, energy: 0x3ad0ff, energy2: 0xffffff, weapon: 'katana', hairStyle: 'spiky', scale: 1 },
    mika: { skin: 0xf5cfa8, hair: 0x3fb7a8, hair2: 0x8be3d3, cloth: 0xf0eadc, cloth2: 0xc9bfae, accent: 0xe86aa0,
      pants: 0x5a4a7a, eye: 0xe86aa0, energy: 0x7affc8, energy2: 0xff7ac0, weapon: 'fan', hairStyle: 'pony', scale: 0.95 },
    bram: { skin: 0xe2b28a, hair: 0x7a4a2a, hair2: 0xa8703f, cloth: 0x5f7a3a, cloth2: 0x3e5226, accent: 0xf2a03a,
      pants: 0x4a3a30, eye: 0xf2c040, energy: 0xff5a1a, energy2: 0xffd040, weapon: 'hammer', hairStyle: 'band', scale: 1.15, bulky: true },
    brute: { skin: 0x6a3f7a, hair: 0x3a2f4a, hair2: 0x5a4a6e, cloth: 0x4a2a5a, cloth2: 0x2e1a3a, accent: 0xe8e0d0,
      pants: 0x2e1a3a, eye: 0xff4a6a, energy: 0xff4a6a, energy2: 0xffffff, weapon: 'claw', hairStyle: 'mask', scale: 1.35, bulky: true },
    elite: { skin: 0x3f7a5a, hair: 0x2a4a3a, hair2: 0x4a7a5a, cloth: 0x2a5a4a, cloth2: 0x1a3a2e, accent: 0xf0e8c0,
      pants: 0x1a3a2e, eye: 0x7affc8, energy: 0x7affc8, energy2: 0xffffff, weapon: 'claw', hairStyle: 'mask', scale: 1.55, bulky: true, horns: true },
  },

  humanoid(key) {
    const S = this.HERO_SPECS[key];
    const T = (c, o) => this.toon(c, o);
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0); // giro de face/escala
    body.scale.setScalar(S.scale);
    const J = { root, body };
    const hips = J.hips = this.joint(body, 0, 11, 0);
    const bw = S.bulky ? 1.25 : 1;
    // tronco
    const torso = J.torso = this.joint(hips, 0, 0, 0);
    const chest = this.part(new THREE.CapsuleGeometry(4.2 * bw, 4.2, 4, 10), T(S.cloth), torso, [0, 5, 0]);
    chest.scale.set(1, 1, 0.85);
    this.part(new THREE.TorusGeometry(4.3 * bw, 0.9, 6, 16), T(key === 'ren' ? 0xf2c040 : S.accent), torso, [0, 2.2, 0], 0).rotation.x = Math.PI / 2;
    if (key === 'ren') { // abas do casaco
      const tail = this.part(new THREE.BoxGeometry(7, 5, 1.2), T(S.cloth2), torso, [0, -1.5, -3]);
      tail.rotation.x = 0.25;
      J.tail = tail;
    }
    if (S.bulky && key === 'bram') this.part(new THREE.SphereGeometry(3.6, 10, 8), T(S.skin), torso, [0, 7, 2.6], 0.4);
    // cabeça
    const neck = J.neck = this.joint(torso, 0, 10.5, 0);
    const head = J.head = this.joint(neck, 0, 0, 0);
    const hr = key === 'brute' || key === 'elite' ? 5.6 : 7.2;
    this.part(new THREE.SphereGeometry(hr, 18, 14), T(S.skin), head, [0, hr - 1, 0]);
    this.face(S, head, hr, key);
    this.hair(S, head, hr, key);
    // braços
    const arm = (side) => {
      const sh = this.joint(torso, side * (4.8 * bw + 0.6), 8.6, 0);
      const ar = S.bulky ? 2.2 : 1.6;
      const sleeve = key === 'mika' ? T(S.cloth) : key === 'bram' ? T(S.skin) : T(S.cloth);
      this.part(new THREE.CapsuleGeometry(ar, 2.6, 4, 8), sleeve, sh, [0, -2.4, 0]);
      const el = this.joint(sh, 0, -4.8, 0);
      this.part(new THREE.CapsuleGeometry(ar * 0.9, 2.2, 4, 8), T(key === 'mika' ? S.cloth : S.skin), el, [0, -2.2, 0]);
      const hand = this.joint(el, 0, -4.6, 0);
      this.part(new THREE.SphereGeometry(ar * 1.05, 8, 6), T(S.bulky && key !== 'bram' ? S.skin : S.skin), hand, [0, 0, 0], 0.4);
      return { sh, el, hand };
    };
    const R = arm(-1), L = arm(1);
    Object.assign(J, { rSh: R.sh, rEl: R.el, rHand: R.hand, lSh: L.sh, lEl: L.el, lHand: L.hand });
    // pernas
    const leg = (side) => {
      const th = this.joint(hips, side * 2.3 * bw, 0.5, 0);
      const lr = S.bulky ? 2.3 : 1.9;
      this.part(new THREE.CapsuleGeometry(lr, 2.4, 4, 8), T(S.pants), th, [0, -2.6, 0]);
      const kn = this.joint(th, 0, -5.4, 0);
      this.part(new THREE.CapsuleGeometry(lr * 0.9, 2.2, 4, 8), T(S.pants), kn, [0, -2.2, 0]);
      const foot = this.part(new THREE.BoxGeometry(lr * 2, 1.8, lr * 3), T(0x1b1424), kn, [0, -4.8, 0.9], 0.3);
      return { th, kn, foot };
    };
    const RL = leg(-1), LL = leg(1);
    Object.assign(J, { rTh: RL.th, rKn: RL.kn, lTh: LL.th, lKn: LL.kn });
    // arma na mão direita
    J.weapon = this.weapon(S, J.rHand, key);
    // cachecol/faixa com física simples (Ren e Mika)
    if (key === 'ren' || key === 'mika') J.scarf = this.scarf(S, neck, key);
    // formas evoluídas (ligadas no Despertar)
    J.forms = this.forms(S, J, key);
    J.spec = S;
    J.eyeMats = J.eyeMats || [];
    return J;
  },

  face(S, head, hr, key) {
    const z = hr * 0.9;
    if (key === 'brute' || key === 'elite') {
      // máscara de osso
      const mask = this.part(new THREE.SphereGeometry(hr * 1.02, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), this.toon(S.accent), head, [0, hr - 1, 0.6], 0.4);
      mask.rotation.x = Math.PI / 2.4;
      const eyeMat = new THREE.MeshBasicMaterial({ color: S.eye });
      for (const sx of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), eyeMat);
        e.position.set(sx * 2, hr, hr * 0.92);
        head.add(e);
      }
      for (const sx of [-1, 1]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 4), this.toon(0xffffff));
        tooth.position.set(sx * 1.2, hr - 3.6, hr * 0.85);
        tooth.rotation.x = Math.PI;
        head.add(tooth);
      }
      const horn = (sx) => {
        const h = this.part(new THREE.ConeGeometry(1.4, S.horns ? 7 : 4.5, 6), this.toon(0xe8e0d0), head, [sx * 3.6, hr * 1.7, 0], 0.3);
        h.rotation.z = -sx * 0.5;
      };
      horn(-1); horn(1);
      return;
    }
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const iris = new THREE.MeshBasicMaterial({ color: S.eye });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1b1424 });
    head.userData.eyes = [];
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(sx * 2.7, hr - 1.4, z * 0.98);
      g.rotation.y = sx * 0.28;
      const w = new THREE.Mesh(new THREE.CircleGeometry(1.7, 12), white); w.scale.set(0.85, 1.15, 1); g.add(w);
      const i = new THREE.Mesh(new THREE.CircleGeometry(1.25, 12), iris); i.position.z = 0.05; i.scale.set(0.85, 1.1, 1); g.add(i);
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.6, 10), dark); p.position.z = 0.1; g.add(p);
      const hl = new THREE.Mesh(new THREE.CircleGeometry(0.35, 8), white); hl.position.set(0.4, 0.5, 0.15); g.add(hl);
      head.add(g);
      head.userData.eyes.push(g);
    }
    head.userData.iris = iris;
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.4), dark);
    mouth.position.set(0, hr - 4.4, z * 0.97);
    head.add(mouth);
    const blush = new THREE.MeshBasicMaterial({ color: 0xff9a9a, transparent: true, opacity: 0.45 });
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.9, 10), blush);
      b.position.set(sx * 4, hr - 3.5, z * 0.88);
      b.rotation.y = sx * 0.5;
      head.add(b);
    }
  },

  hair(S, head, hr, key) {
    const H = this.toon(S.hair), H2 = this.toon(S.hair2);
    if (key === 'brute' || key === 'elite') return;
    // calota de cabelo
    const cap = this.part(new THREE.SphereGeometry(hr * 1.06, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), H, head, [0, hr - 0.6, -0.4]);
    cap.rotation.x = -0.25;
    if (S.hairStyle === 'spiky') {
      const spikes = [[0, 1, -0.2, 0], [-0.5, 0.9, -0.5, 0.5], [0.5, 0.9, -0.5, -0.5], [0, 0.6, -1, 0], [-0.8, 0.5, -0.4, 0.9], [0.8, 0.5, -0.4, -0.9], [-0.3, 0.8, 0.6, 0.3]];
      for (const [x, y, z, r] of spikes) {
        const c = this.part(new THREE.ConeGeometry(2.4, 7, 5), Math.abs(x) > 0.4 ? H2 : H, head, [x * hr, hr - 1 + y * hr, z * hr], 0.4);
        c.rotation.set(-z * 0.9, 0, r);
      }
      // franja
      for (let i = -1; i <= 1; i++) {
        const f = this.part(new THREE.ConeGeometry(1.6, 4.5, 4), H, head, [i * 2.6, hr + 2.6, hr * 0.78], 0.3);
        f.rotation.set(Math.PI + 0.5, 0, i * 0.2);
      }
    } else if (S.hairStyle === 'pony') {
      for (let i = 0; i < 4; i++) {
        this.part(new THREE.SphereGeometry(2.8 - i * 0.4, 10, 8), i % 2 ? H2 : H, head, [0, hr + 2 - i * 2.6, -hr - 1.5 - i * 1.6], 0.4);
      }
      for (let i = -1; i <= 1; i++) {
        const f = this.part(new THREE.ConeGeometry(1.8, 4.5, 4), H, head, [i * 2.8, hr + 2.4, hr * 0.78], 0.3);
        f.rotation.set(Math.PI + 0.5, 0, i * 0.25);
      }
      const flower = this.part(new THREE.SphereGeometry(1.6, 8, 6), this.toon(0xe86aa0), head, [hr * 0.7, hr + 4, 1], 0.3);
      flower.scale.set(1, 0.6, 1);
    } else if (S.hairStyle === 'band') {
      this.part(new THREE.TorusGeometry(hr * 0.98, 1.2, 6, 20), this.toon(S.accent), head, [0, hr + 1.2, 0], 0).rotation.x = Math.PI / 2 - 0.15;
      const knot = this.part(new THREE.BoxGeometry(2.5, 4, 1), this.toon(S.accent), head, [0, hr, -hr - 0.5], 0.3);
      knot.rotation.x = 0.4;
      const beard = this.part(new THREE.SphereGeometry(hr * 0.8, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), H, head, [0, hr - 2.4, 1.6], 0.4);
      beard.scale.set(1, 0.9, 0.9);
    }
  },

  weapon(S, hand, key) {
    const w = new THREE.Group();
    hand.add(w);
    const tip = new THREE.Object3D();
    const base = new THREE.Object3D();
    let glowMats = [];
    if (S.weapon === 'katana') {
      this.part(new THREE.CylinderGeometry(0.7, 0.7, 5, 6), this.toon(0x8e1f2c), w, [0, -1, 0], 0.3);
      this.part(new THREE.CylinderGeometry(2, 2, 0.6, 10), this.toon(0xf2c040), w, [0, -3.6, 0], 0.3);
      const bladeMat = this.toon(0xdfe8f4, { emissive: S.energy, emissiveIntensity: 0.15 });
      const blade = this.part(new THREE.BoxGeometry(0.5, 19, 1.8), bladeMat, w, [0, -13.6, 0], 0.3);
      glowMats.push(bladeMat);
      w.userData.blade = blade;
      tip.position.set(0, -23, 0); base.position.set(0, -5, 0);
    } else if (S.weapon === 'fan') {
      this.part(new THREE.CylinderGeometry(0.6, 0.6, 4, 6), this.toon(0x5a3a2a), w, [0, -1, 0], 0.3);
      const fanMat = this.toon(0xf6f1e7, { emissive: S.energy2, emissiveIntensity: 0.1, side: THREE.DoubleSide });
      const fan = new THREE.Mesh(new THREE.CircleGeometry(9, 12, Math.PI * 1.15, Math.PI * 0.7), fanMat);
      fan.rotation.y = Math.PI / 2;
      w.add(fan);
      const ribs = this.toon(0xe86aa0, { side: THREE.DoubleSide });
      const stripe = new THREE.Mesh(new THREE.RingGeometry(6, 8, 12, 1, Math.PI * 1.15, Math.PI * 0.7), ribs);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = 0.05;
      w.add(stripe);
      glowMats.push(fanMat);
      tip.position.set(0, -9, 0); base.position.set(0, -2, 0);
    } else if (S.weapon === 'hammer') {
      this.part(new THREE.CylinderGeometry(0.9, 0.9, 16, 6), this.toon(0x8090a8), w, [0, -6, 0], 0.3);
      const headMat = this.toon(0xf2c040, { emissive: S.energy, emissiveIntensity: 0.25 });
      const hd = this.part(new THREE.CylinderGeometry(4.2, 4.2, 9, 8), headMat, w, [0, -15, 0], 0.4);
      hd.rotation.z = Math.PI / 2;
      const win = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 9.4, 8, 1, true), this.glow(0xffa040, 0.55));
      win.rotation.z = Math.PI / 2;
      win.position.set(0, -15, 0);
      w.add(win);
      glowMats.push(headMat);
      tip.position.set(0, -15, 0); base.position.set(0, -10, 0);
    } else { // garras
      for (let i = -1; i <= 1; i++) {
        const c = this.part(new THREE.ConeGeometry(0.8, 6, 4), this.toon(0xe8e0d0), w, [i * 1.4, -3, 1.4], 0.25);
        c.rotation.x = Math.PI + 0.5;
      }
      tip.position.set(0, -6, 2); base.position.set(0, -1, 1);
    }
    w.add(tip, base);
    w.userData.tip = tip;
    w.userData.base = base;
    w.userData.glowMats = glowMats;
    return w;
  },

  scarf(S, neck, key) {
    const segs = [];
    const mat = this.toon(S.accent, { side: THREE.DoubleSide });
    this.part(new THREE.TorusGeometry(4.2, 1.3, 6, 14), mat, neck, [0, -0.6, 0], 0.3).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const m = this.part(new THREE.BoxGeometry(2.6 - i * 0.25, 1, 3.2), mat, null, null, 0.25);
      segs.push({ mesh: m, pos: new THREE.Vector3(), vel: new THREE.Vector3() });
    }
    return { segs, anchor: neck, ready: false };
  },

  // Formas evoluídas: Liberação (nível 6) e Ascensão (nível 14).
  forms(S, J, key) {
    const f1 = new THREE.Group(), f2 = new THREE.Group();
    const metal = this.toon(0xd7e2ee, { emissive: S.energy, emissiveIntensity: 0.35 });
    for (const side of [-1, 1]) {
      const pad = this.part(new THREE.SphereGeometry(3, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal, null, null, 0.3);
      pad.position.set(0, 0.5, 0);
      (side < 0 ? J.rSh : J.lSh).add(pad);
      pad.userData.form = 1;
      f1.userData[side] = pad;
    }
    // Ascensão: asas/chifres de energia na cor do herói
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(10, 8, 22, 18);
    wingShape.quadraticCurveTo(16, 8, 20, 2);
    wingShape.quadraticCurveTo(12, 2, 16, -6);
    wingShape.quadraticCurveTo(8, -2, 0, 0);
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const wingMat = this.glow(S.energy, 0.55);
    wingMat.side = THREE.DoubleSide;
    for (const side of [-1, 1]) {
      const wg = new THREE.Mesh(wingGeo, wingMat);
      wg.scale.set(side * 0.9, 0.9, 0.9);
      wg.position.set(side * 1.5, 7, -4);
      wg.rotation.y = side * 0.5;
      J.torso.add(wg);
      f2.userData[side] = wg;
    }
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.2, 8, 5), this.glow(S.energy2, 0.8));
    crown.position.set(0, 17, 1);
    J.head.add(crown);
    f2.userData.crown = crown;
    return {
      set(level) {
        f1.userData[-1].visible = f1.userData[1].visible = level >= 1;
        f2.userData[-1].visible = f2.userData[1].visible = f2.userData.crown.visible = level >= 2;
        const s = level >= 1 ? 1.15 : 1;
        J.weapon.scale.setScalar(s);
        for (const m of J.weapon.userData.glowMats) m.emissiveIntensity = level >= 2 ? 0.6 : level >= 1 ? 0.4 : 0.15;
      },
      wings: [f2.userData[-1], f2.userData[1]],
    };
  },

  // ------------------------------------------------------------ inimigos
  imp() {
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    const J = { root, body };
    const blob = this.part(new THREE.SphereGeometry(6.5, 14, 10), this.toon(0x3a2450), body, [0, 6.5, 0]);
    blob.scale.set(1, 0.9, 1);
    const mask = this.part(new THREE.SphereGeometry(5.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), this.toon(0xe8e0d0), body, [0, 7, 2.8], 0.3);
    mask.rotation.x = Math.PI / 2;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4a6a });
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), eyeMat);
      e.position.set(sx * 2, 8, 7.6);
      body.add(e);
      const h = this.part(new THREE.ConeGeometry(1.2, 4.5, 5), this.toon(0x22142e), body, [sx * 3.5, 12.5, 0], 0.3);
      h.rotation.z = -sx * 0.4;
      const ft = this.part(new THREE.SphereGeometry(1.8, 8, 6), this.toon(0x22142e), body, [sx * 3, 0.8, 1], 0.3);
      ft.scale.set(1, 0.6, 1.3);
    }
    J.blob = blob;
    return J;
  },
  wisp() {
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    const J = { root, body };
    const lan = this.part(new THREE.CylinderGeometry(4.5, 4, 8, 10), this.toon(0x7a5ac8, { emissive: 0x4a2a88, emissiveIntensity: 0.6 }), body, [0, 8, 0]);
    this.part(new THREE.CylinderGeometry(5, 5, 1.2, 10), this.toon(0xf2c040), body, [0, 12.4, 0], 0.3);
    this.part(new THREE.CylinderGeometry(4.6, 4.6, 1.2, 10), this.toon(0xf2c040), body, [0, 3.6, 0], 0.3);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe98a });
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.9, 6, 4), eyeMat); e.position.set(sx * 1.8, 8.5, 4.4); body.add(e); }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8, 8), this.glow(0xffb43a, 0.9));
    flame.position.set(0, 17.5, 0);
    body.add(flame);
    const core = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), this.glow(0xfff0a0, 0.9));
    core.position.set(0, 15, 0);
    body.add(core);
    J.flame = flame; J.lan = lan;
    return J;
  },
  boss() {
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    const J = { root, body };
    const skin = this.toon(0xb8406a), dark = this.toon(0x7a2448), bone = this.toon(0xece4d4);
    const torso = J.torso = this.joint(body, 0, 34, 0);
    const trunk = this.part(new THREE.SphereGeometry(30, 20, 14), skin, torso, [0, 0, 0], 1.2);
    trunk.scale.set(1.5, 0.75, 0.85);
    this.part(new THREE.SphereGeometry(26, 16, 10), this.toon(0xe070a0), torso, [-6, -6, 0], 0).scale.set(1.3, 0.55, 0.8);
    // pilares de osso nas costas
    for (let i = 0; i < 4; i++) {
      const p = this.part(new THREE.CylinderGeometry(3.2, 4.2, 26 - Math.abs(i - 1.5) * 4, 6), bone, torso, [-24 + i * 14, 26, 0], 0.8);
      p.rotation.z = 0.15;
    }
    // cabeça com mandíbula
    const neck = J.neck = this.joint(torso, 40, 4, 0);
    const head = J.head = this.joint(neck, 0, 0, 0);
    const skull = this.part(new THREE.BoxGeometry(26, 16, 22), bone, head, [10, 4, 0], 1);
    skull.geometry.translate(0, 0, 0);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe14a });
    for (const sz of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), eyeMat); e.position.set(16, 8, sz * 8); head.add(e);
      const horn = this.part(new THREE.ConeGeometry(3, 16, 6), bone, head, [2, 16, sz * 8], 0.6);
      horn.rotation.set(sz * 0.4, 0, 0.6);
    }
    const jaw = J.jaw = this.joint(head, 0, -2, 0);
    this.part(new THREE.BoxGeometry(22, 5, 18), this.toon(0xb0a690), jaw, [12, -3, 0], 0.8);
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4, 4), this.toon(0xffffff));
      t.position.set(4 + i * 4.5, 0.6, 7); jaw.add(t);
      const t2 = t.clone(); t2.position.z = -7; jaw.add(t2);
    }
    // patas
    J.legs = [];
    for (const [x, z] of [[-26, -14], [-26, 14], [24, -14], [24, 14]]) {
      const hip = this.joint(torso, x, -10, z);
      this.part(new THREE.CapsuleGeometry(5.5, 10, 4, 8), z < 0 ? dark : skin, hip, [0, -8, 0], 0.8);
      const knee = this.joint(hip, 0, -16, 0);
      this.part(new THREE.CapsuleGeometry(4.6, 6, 4, 8), z < 0 ? dark : skin, knee, [0, -5, 0], 0.8);
      const claw = this.part(new THREE.BoxGeometry(11, 3, 10), bone, knee, [2, -11, 0], 0.6);
      J.legs.push({ hip, knee, front: x > 0 });
    }
    const tail = J.tail = this.joint(torso, -44, 2, 0);
    let prev = tail;
    for (let i = 0; i < 5; i++) {
      const seg = this.joint(prev, -7, 0, 0);
      this.part(new THREE.SphereGeometry(5 - i * 0.8, 8, 6), skin, seg, [0, 0, 0], 0.6);
      prev = seg;
      J['tail' + i] = seg;
    }
    return J;
  },

  build(kind) {
    if (kind === 'imp') return this.imp();
    if (kind === 'wisp') return this.wisp();
    if (kind === 'boss') return this.boss();
    return this.humanoid(kind);
  },
};

// ------------------------------------------------------------- poses
// Cada animação: lista de quadros-chave {p: progresso 0..1, ...ângulos em graus}.
// Chaves: hy (altura do quadril), hrx/hry/hrz (quadril), trx/try (tronco), nrx (cabeça),
// rs/rsz/re (ombro/abdução/cotovelo direito), ls/lsz/le, rt/rk (coxa/joelho dir.), lt/lk, w*/wrx.
const BASE_POSE = { hy: 0, hrx: 0, hry: 0, hrz: 0, trx: 0, try: 0, nrx: 0, rs: 0, rsz: 0, re: 0, ls: 0, lsz: 0, le: 0,
  rt: 0, rk: 0, lt: 0, lk: 0, wrx: 0, wry: 0, wrz: 0 };
const K = (p, o) => Object.assign({ p }, o);

G.POSES = {
  idle: [K(0, { hy: 0, trx: 6, rs: -35, rsz: -10, re: -50, wrx: -60, ls: 8, lsz: 10, le: -20, lt: -12, lk: 14, rt: 14, rk: 8 }),
    K(0.5, { hy: -0.5, trx: 9, nrx: 3, rs: -38, rsz: -10, re: -55, wrx: -60, ls: 10, lsz: 12, le: -24, lt: -12, lk: 18, rt: 14, rk: 12 }),
    K(1, { hy: 0, trx: 6, rs: -35, rsz: -10, re: -50, wrx: -60, ls: 8, lsz: 10, le: -20, lt: -12, lk: 14, rt: 14, rk: 8 })],
  run: [K(0, { hy: 0, trx: 18, rs: 40, re: -40, wrx: -80, ls: -45, le: -50, lt: -50, lk: 30, rt: 35, rk: 60 }),
    K(0.25, { hy: 1.2, trx: 18, rs: 0, re: -40, wrx: -80, ls: 0, le: -50, lt: -10, lk: 70, rt: 0, rk: 20 }),
    K(0.5, { hy: 0, trx: 18, rs: -45, re: -40, wrx: -80, ls: 40, le: -50, lt: 35, lk: 60, rt: -50, rk: 30 }),
    K(0.75, { hy: 1.2, trx: 18, rs: 0, re: -40, wrx: -80, ls: 0, le: -50, lt: 0, lk: 20, rt: -10, rk: 70 }),
    K(1, { hy: 0, trx: 18, rs: 40, re: -40, wrx: -80, ls: -45, le: -50, lt: -50, lk: 30, rt: 35, rk: 60 })],
  jump: [K(0, { hy: 1, trx: -5, rs: -150, re: -20, wrx: -20, ls: -120, le: -20, lt: -70, lk: 90, rt: -30, rk: 70 })],
  fall: [K(0, { hy: 0, trx: 8, rs: -80, re: -30, wrx: -40, ls: -70, lsz: 30, le: -20, lt: -25, lk: 20, rt: 20, rk: 30 })],
  atk1: [K(0, { trx: -6, try: 20, rs: -170, rsz: -10, re: -10, wrx: 0, ls: 20, lt: -20, lk: 20, rt: 20 }),
    K(0.4, { trx: 22, try: -25, rs: -70, rsz: -5, re: 0, wrx: -10, ls: 30, le: -30, lt: -45, lk: 40, rt: 30, rk: 10, hy: -1 }),
    K(1, { trx: 18, try: -20, rs: -40, re: -10, wrx: -20, ls: 30, le: -30, lt: -40, lk: 40, rt: 30, rk: 10, hy: -1 })],
  atk2: [K(0, { trx: 10, try: -15, rs: 40, rsz: -20, re: -10, wrx: 0, lt: -30, lk: 30, rt: 20, hy: -1.5 }),
    K(0.45, { trx: -10, try: 25, rs: -160, rsz: -10, re: 0, wrx: 10, ls: 20, lt: -40, lk: 20, rt: 30, hy: 1 }),
    K(1, { trx: -8, try: 20, rs: -175, re: -10, wrx: 0, ls: 20, lt: -30, lk: 20, rt: 30, hy: 1 })],
  atk3: [K(0, { trx: -15, try: 35, rs: -200, rsz: -15, re: -30, wrx: 30, ls: -150, le: -40, lt: -10, lk: 20, rt: 30, rk: 20, hy: 1 }),
    K(0.3, { trx: -18, try: 40, rs: -210, re: -40, wrx: 40, ls: -160, le: -40, lt: -10, lk: 20, rt: 30, rk: 20, hy: 1.5 }),
    K(0.55, { trx: 35, try: -30, rs: -10, re: 0, wrx: -20, ls: -20, le: -20, lt: -70, lk: 60, rt: 45, rk: 10, hy: -3 }),
    K(1, { trx: 30, try: -25, rs: 10, re: -10, wrx: -30, ls: 0, le: -20, lt: -60, lk: 60, rt: 40, rk: 10, hy: -3 })],
  air: [K(0, { trx: -10, rs: -190, re: -20, wrx: 20, ls: -100, lt: -70, lk: 90, rt: -40, rk: 80 }),
    K(0.5, { trx: 25, rs: -30, re: 0, wrx: -20, ls: 20, lt: -60, lk: 80, rt: -20, rk: 60 }),
    K(1, { trx: 20, rs: -20, re: -10, wrx: -30, ls: 20, lt: -50, lk: 70, rt: -20, rk: 60 })],
  spup: [K(0, { hy: -3, trx: 20, rs: 30, re: -20, wrx: -40, ls: 20, lt: -60, lk: 80, rt: 30, rk: 60 }),
    K(0.3, { hy: 0, hry: 180, trx: -10, rs: -170, re: 0, wrx: 0, ls: -150, lt: -70, lk: 90, rt: -40, rk: 80 }),
    K(0.7, { hy: 0, hry: 540, trx: -10, rs: -175, re: 0, wrx: 0, ls: -160, lt: -70, lk: 90, rt: -40, rk: 80 }),
    K(1, { hy: 0, hry: 720, trx: 0, rs: -160, re: -10, wrx: 0, ls: -120, lt: -30, lk: 30, rt: 10, rk: 30 })],
  spdown: [K(0, { trx: -20, try: 10, rs: -200, rsz: 0, re: -10, wrx: 20, ls: -190, le: -10, lt: -10, lk: 10, rt: 10, hy: 1 }),
    K(0.4, { trx: -25, rs: -215, re: -20, wrx: 30, ls: -200, le: -10, hy: 2, lt: -10, lk: 10, rt: 10 }),
    K(0.6, { trx: 40, rs: 0, re: 0, wrx: -10, ls: 0, le: 0, hy: -4, lt: -70, lk: 70, rt: 50, rk: 20 }),
    K(1, { trx: 35, rs: 10, re: -10, wrx: -20, ls: 10, le: -10, hy: -4, lt: -65, lk: 70, rt: 45, rk: 20 })],
  dash: [K(0, { trx: 40, nrx: -20, rs: 60, rsz: -20, re: -20, wrx: -100, ls: 60, lsz: 20, le: -20, lt: -60, lk: 40, rt: 50, rk: 60, hy: -2 })],
  hurt: [K(0, { trx: -28, nrx: -25, rs: -60, rsz: -50, re: -30, wrx: -40, ls: -60, lsz: 50, le: -30, lt: -20, lk: 30, rt: 20, rk: 20 })],
  ko: [K(0, { hrx: -40, hy: -2, trx: -20, nrx: -20, rs: -80, rsz: -60, ls: -80, lsz: 60, lt: -30, lk: 40, rt: -20, rk: 30 }),
    K(1, { hrx: -88, hy: -9, trx: -5, nrx: -10, rs: -150, rsz: -70, ls: -150, lsz: 70, lt: -5, lk: 5, rt: 5, rk: 5 })],
  call: [K(0, { trx: -5, nrx: -10, ls: -175, lsz: 10, le: 0, rs: -40, re: -50, wrx: -50, lt: -10, lk: 10, rt: 10 }),
    K(1, { trx: -8, nrx: -15, ls: -180, lsz: 5, le: 0, rs: -40, re: -50, wrx: -50, lt: -10, lk: 10, rt: 10, hy: 0.5 })],
  awaken: [K(0, { hy: -3, trx: 25, nrx: 20, rs: 20, rsz: -20, re: -60, ls: 20, lsz: 20, le: -60, lt: -40, lk: 70, rt: 30, rk: 60 }),
    K(0.5, { hy: 1, trx: -15, nrx: -25, rs: -160, rsz: -50, re: 0, wrx: 0, ls: -160, lsz: 50, le: 0, lt: -10, lk: 10, rt: 10, rk: 10 }),
    K(1, { hy: 2, trx: -20, nrx: -30, rs: -170, rsz: -40, re: 0, wrx: 0, ls: -170, lsz: 40, le: 0, lt: -5, lk: 5, rt: 10, rk: 5 })],
  win: [K(0, { trx: -5, nrx: -10, rs: -175, re: 0, wrx: 0, ls: 10, lsz: 20, le: -60, lt: -10, lk: 10, rt: 15 }),
    K(0.5, { hy: 1, trx: -8, nrx: -15, rs: -180, re: 0, wrx: 0, ls: 10, lsz: 25, le: -70, lt: -10, lk: 10, rt: 15 }),
    K(1, { trx: -5, nrx: -10, rs: -175, re: 0, wrx: 0, ls: 10, lsz: 20, le: -60, lt: -10, lk: 10, rt: 15 })],
  // brutamontes
  windup: [K(0, { trx: -20, try: 30, rs: -200, rsz: -20, re: -40, ls: -190, lsz: 20, le: -40, lt: -10, lk: 20, rt: 30, rk: 10, hy: 1 })],
  attack: [K(0, { trx: 40, try: -20, rs: -20, re: 0, ls: -10, le: 0, lt: -70, lk: 60, rt: 45, hy: -3 }),
    K(1, { trx: 35, rs: 20, re: -20, ls: 10, le: -20, lt: -60, lk: 60, rt: 40, hy: -3 })],
};

G.samplePose = function (name, prog, loop) {
  const keys = G.POSES[name] || G.POSES.idle;
  if (keys.length === 1) return Object.assign({}, BASE_POSE, keys[0]);
  let p = loop ? prog - Math.floor(prog) : Math.min(1, Math.max(0, prog));
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (p >= keys[i].p && p <= keys[i + 1].p) { a = keys[i]; b = keys[i + 1]; break; }
  }
  const t = b.p === a.p ? 0 : (p - a.p) / (b.p - a.p);
  const s = t * t * (3 - 2 * t);
  const out = {};
  for (const k of Object.keys(BASE_POSE)) {
    const va = a[k] !== undefined ? a[k] : BASE_POSE[k];
    const vb = b[k] !== undefined ? b[k] : BASE_POSE[k];
    out[k] = va + (vb - va) * s;
  }
  return out;
};

G.applyPose = function (J, P) {
  J.hips.position.y = 11 + P.hy;
  J.hips.rotation.set(P.hrx * D2R, P.hry * D2R, P.hrz * D2R);
  J.torso.rotation.set(P.trx * D2R, P.try * D2R, 0);
  J.neck.rotation.set(P.nrx * D2R, 0, 0);
  J.rSh.rotation.set(P.rs * D2R, 0, P.rsz * D2R);
  J.rEl.rotation.set(P.re * D2R, 0, 0);
  J.lSh.rotation.set(P.ls * D2R, 0, P.lsz * D2R);
  J.lEl.rotation.set(P.le * D2R, 0, 0);
  J.rTh.rotation.set(P.rt * D2R, 0, 0);
  J.rKn.rotation.set(P.rk * D2R, 0, 0);
  J.lTh.rotation.set(P.lt * D2R, 0, 0);
  J.lKn.rotation.set(P.lk * D2R, 0, 0);
  J.weapon.rotation.set(P.wrx * D2R, P.wry * D2R, P.wrz * D2R);
};
