// Ronin do Véu — modelos 3D (three.js) com esqueleto de juntas e poses
// escritas à mão. Estilo anime: corpo esguio, cabeça com queixo, rosto
// pintado em textura (expressões), cabelo em mechas, armas detalhadas.
'use strict';

const D2R = Math.PI / 180;
const V2 = (x, y) => new THREE.Vector2(x, y);

// perfil da cabeça (raio, altura) em unidades de raio: queixo -> topo
const HEAD_PTS = [[0.001, -0.94], [0.3, -0.91], [0.56, -0.79], [0.76, -0.58], [0.9, -0.32], [0.98, -0.04], [1.01, 0.24],
  [0.98, 0.5], [0.89, 0.73], [0.72, 0.9], [0.49, 1.0], [0.25, 1.05], [0.001, 1.07]];
const FACE_A = 1.05; // meio ângulo da máscara do rosto
const headMap = (phi, hy) => {
  const n = HEAD_PTS.length;
  let j = 0;
  for (let i = 0; i < n - 1; i++) {
    if (hy >= HEAD_PTS[i][1] && hy <= HEAD_PTS[i + 1][1]) { j = i + (hy - HEAD_PTS[i][1]) / (HEAD_PTS[i + 1][1] - HEAD_PTS[i][1]); break; }
  }
  const F = G.Faces.F;
  return [(phi + FACE_A) / (2 * FACE_A) * F, (1 - j / (n - 1)) * F];
};
// esfera parcial (inimigos redondos): phi horizontal, hy = altura (-1..1)
const SPH_A = 1.2, SPH_T0 = 0.25, SPH_T1 = 2.5;
const sphMap = (phi, hy) => {
  const F = G.Faces.F;
  const theta = Math.acos(Math.max(-1, Math.min(1, hy)));
  return [(phi + SPH_A) / (2 * SPH_A) * F, (theta - SPH_T0) / (SPH_T1 - SPH_T0) * F];
};

G.Models = {
  init() {
    const g = new Uint8Array([80, 80, 80, 255, 165, 165, 165, 255, 255, 255, 255, 255]);
    this.grad = new THREE.DataTexture(g, 3, 1, THREE.RGBAFormat);
    this.grad.magFilter = this.grad.minFilter = THREE.NearestFilter;
    this.grad.needsUpdate = true;
    this.outline = new THREE.MeshBasicMaterial({ color: 0x0e0a16, side: THREE.BackSide });
    this.texCache = {};
  },
  toon(color, o = {}) {
    return new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: this.grad }, o));
  },
  glow(color, opacity = 0.9) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  },
  // malha + contorno (casco invertido)
  part(geo, mat, parent, pos, line = 0.45) {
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
  // segmento afunilado pendurado para baixo a partir da junta
  limb(parent, rTop, rBot, len, mat, seg = 10, line = 0.4) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1);
    geo.translate(0, -len / 2, 0);
    const m = this.part(geo, mat, parent, null, line);
    // tampas arredondadas nas articulações
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rTop, seg, 6), mat);
    m.add(cap);
    return m;
  },
  lathe(pts, mat, parent, pos, seg = 18, line = 0.45, sz = 1) {
    const geo = new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg);
    const m = this.part(geo, mat, parent, pos, line);
    m.scale.z = sz;
    return m;
  },
  // mecha de cabelo: cone achatado apontando na direção dir
  lock(parent, pos, dir, len, w, mat, flat = 0.55, line = 0.3) {
    const geo = new THREE.ConeGeometry(w, len, 5, 1);
    geo.translate(0, len / 2, 0);
    const m = this.part(geo, mat, parent, pos, line);
    m.scale.z = flat;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    m.userData.len = len;
    if (this._locks) this._locks.push(m);
    return m;
  },
  canvasTex(key, w, h, draw) {
    if (this.texCache[key]) return this.texCache[key];
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    this.texCache[key] = t;
    return t;
  },

  // ------------------------------------------------------------- heróis
  HERO_SPECS: {
    ren: { skin: 0xf6d2b0, hair: 0x232a4a, hair2: 0x3d4f8a, cloth: 0x1f2a48, cloth2: 0x141b30, trim: 0xd8b04a, accent: 0xd8323a,
      pants: 0x1a2038, boots: 0x2a1c18, eye: 0x3ad0ff, energy: 0x3ad0ff, energy2: 0xffffff, weapon: 'katana', hairStyle: 'spiky', scale: 1 },
    mika: { skin: 0xf8d8bc, hair: 0x33b0a0, hair2: 0x8be8d6, cloth: 0xf4efe4, cloth2: 0xd8cfc0, trim: 0xe86aa0, accent: 0xe86aa0,
      pants: 0x4a3a6a, boots: 0x3a2a4a, eye: 0xe86aa0, energy: 0x7affc8, energy2: 0xff7ac0, weapon: 'fan', hairStyle: 'pony', scale: 0.94 },
    bram: { skin: 0xe4b48c, hair: 0x6a3a1e, hair2: 0x9a6034, cloth: 0x4f6a30, cloth2: 0x34481e, trim: 0xb07a3a, accent: 0xe8902a,
      pants: 0x463428, boots: 0x2a1c14, eye: 0xf2c040, energy: 0xff5a1a, energy2: 0xffd040, weapon: 'hammer', hairStyle: 'band', scale: 1.12, bulky: true },
    aiko: { skin: 0xf6d0b0, hair: 0xb8203a, hair2: 0xff5a6a, cloth: 0x2f5a3a, cloth2: 0x1e3a26, trim: 0xd8a040, accent: 0xffb030,
      pants: 0x3a2a22, boots: 0x2a1a12, eye: 0xffb030, energy: 0xffb030, energy2: 0xfff0b0, weapon: 'bow', hairStyle: 'pony', scale: 0.95 },
    tetsu: { skin: 0xeec4a0, hair: 0xc8ccd8, hair2: 0xffffff, cloth: 0x8a1e1e, cloth2: 0x5a1010, trim: 0xc0c4d0, accent: 0xff6a3a,
      pants: 0x2a2228, boots: 0x1a1418, eye: 0xff6a3a, energy: 0xff6a3a, energy2: 0xffe0a0, weapon: 'spear', hairStyle: 'spiky', scale: 1.04 },
    kaito: { skin: 0xf0cca8, hair: 0x2a1e3a, hair2: 0x6a4a90, cloth: 0x2a2a38, cloth2: 0x18181f, trim: 0x9a5aff, accent: 0x9a5aff,
      pants: 0x202028, boots: 0x141418, eye: 0xb88aff, energy: 0x9a5aff, energy2: 0xe0c8ff, weapon: 'dagger', offhand: 'dagger', hairStyle: 'spiky', scale: 0.97, mask: true },
    yuki: { skin: 0xfae0cc, hair: 0xdcecff, hair2: 0xffffff, cloth: 0x6aa8e8, cloth2: 0x3a70b0, trim: 0xe8f4ff, accent: 0x8ae8ff,
      pants: 0xe8f0ff, boots: 0x6a88b0, eye: 0x6ad8ff, energy: 0x6ad8ff, energy2: 0xffffff, weapon: 'staff', hairStyle: 'long', scale: 0.93 },
    goro: { skin: 0xd89a6a, hair: 0xe86a1a, hair2: 0xffa040, cloth: 0xc84a2a, cloth2: 0x8a2a18, trim: 0x3a3a48, accent: 0x3a3a48,
      pants: 0xf0e4cc, boots: 0x3a2a20, eye: 0xffc040, energy: 0xff8a2a, energy2: 0xffe080, weapon: 'fist', offhand: 'fist', hairStyle: 'spiky', scale: 1.1, bulky: true },
    rin: { skin: 0xf4d8c4, hair: 0x1a1424, hair2: 0x4a3a6a, cloth: 0x4a2a5a, cloth2: 0x2a1838, trim: 0xd8d8f0, accent: 0xd8d8f0,
      pants: 0x2a1838, boots: 0x1a1024, eye: 0xff5ad8, energy: 0xff5ad8, energy2: 0xffd0f4, weapon: 'scythe', hairStyle: 'long', scale: 0.96 },
    haru: { skin: 0xf6d2b0, hair: 0xf2d050, hair2: 0xfff2a0, cloth: 0xe8ecf6, cloth2: 0xa8b4cc, trim: 0xf2c040, accent: 0x3a6ae8,
      pants: 0x2a3a6a, boots: 0x3a3048, eye: 0x5ab8ff, energy: 0xffe060, energy2: 0xffffff, weapon: 'sword', offhand: 'shield', hairStyle: 'spiky', scale: 1.02 },
    akira: { skin: 0xf2c8a4, hair: 0xe8c020, hair2: 0xfff08a, cloth: 0x2a2a3a, cloth2: 0x18181f, trim: 0xffe23a, accent: 0xffe23a,
      pants: 0x2a2a38, boots: 0x1a1418, eye: 0xffe23a, energy: 0xffe23a, energy2: 0xffffff, weapon: 'fist', offhand: 'fist', hairStyle: 'spiky', scale: 1.0 },
    hotaru: { skin: 0xf8d8bc, hair: 0xe83a1a, hair2: 0xff9a4a, cloth: 0xf2e8d8, cloth2: 0xc8b8a0, trim: 0xff6a2a, accent: 0xff6a2a,
      pants: 0x4a1a1a, boots: 0x2a1010, eye: 0xff8a3a, energy: 0xff6a2a, energy2: 0xffd040, weapon: 'fan', hairStyle: 'pony', scale: 0.94 },
    nami: { skin: 0xf0c8a8, hair: 0x1a5ab0, hair2: 0x4aa8ff, cloth: 0x1a3a6a, cloth2: 0x0e2448, trim: 0xe8f4ff, accent: 0x3a9aff,
      pants: 0xe8f0ff, boots: 0x2a3a5a, eye: 0x3a9aff, energy: 0x3a9aff, energy2: 0xe0f4ff, weapon: 'spear', hairStyle: 'long', scale: 0.95 },
    hayate: { skin: 0xeec4a0, hair: 0x2a6a4a, hair2: 0x5ae8a0, cloth: 0xe8f0e0, cloth2: 0xa8c0a0, trim: 0x5affb0, accent: 0x2a8a5a,
      pants: 0x3a4a3a, boots: 0x2a2018, eye: 0x5affb0, energy: 0x5affb0, energy2: 0xffffff, weapon: 'bow', hairStyle: 'spiky', scale: 1.0 },
    kuro: { skin: 0xe0c0a8, hair: 0x101018, hair2: 0x3a5a2a, cloth: 0x1a2418, cloth2: 0x0e140e, trim: 0x8aff3a, accent: 0x8aff3a,
      pants: 0x161c16, boots: 0x0e100e, eye: 0x8aff3a, energy: 0x8aff3a, energy2: 0xe0ffb0, weapon: 'dagger', offhand: 'dagger', mask: true, hairStyle: 'spiky', scale: 0.97 },
    hana: { skin: 0xfae0cc, hair: 0xf8a8d0, hair2: 0xfff0f8, cloth: 0xfff8f0, cloth2: 0xe8d8e0, trim: 0xffd060, accent: 0xffb0e0,
      pants: 0xf0e0f0, boots: 0xb08aa0, eye: 0xff8ad0, energy: 0xffd0f0, energy2: 0xfff8a0, weapon: 'staff', hairStyle: 'long', scale: 0.92 },
    daichi: { skin: 0xe0b088, hair: 0x1e1610, hair2: 0x4a3420, cloth: 0x6a5030, cloth2: 0x4a3820, trim: 0xc8963a, accent: 0xc8963a,
      pants: 0x4a3a2a, boots: 0x2a1c14, eye: 0xe8b050, energy: 0xc8963a, energy2: 0xffe0a0, weapon: 'hammer', bulky: true, hairStyle: 'band', scale: 1.14 },
    tsubaki: { skin: 0xf6d0bc, hair: 0xa01020, hair2: 0xff3a5a, cloth: 0x1a1018, cloth2: 0x0e080c, trim: 0xff3a5a, accent: 0xff3a5a,
      pants: 0x2a1018, boots: 0x1a0a10, eye: 0xff3a5a, energy: 0xff3a5a, energy2: 0xffd040, weapon: 'scythe', hairStyle: 'long', scale: 0.96 },
    sakura: { skin: 0xfad8c4, hair: 0xff8ac0, hair2: 0xffd0e8, cloth: 0xf8f0f4, cloth2: 0xe0c8d4, trim: 0xff9ad0, accent: 0x5affb0,
      pants: 0x4a3a5a, boots: 0x3a2a3a, eye: 0xff7ab8, energy: 0xff9ad0, energy2: 0xffffff, weapon: 'katana', hairStyle: 'pony', scale: 0.93 },
    jun: { skin: 0xf0cca8, hair: 0x6a4ac8, hair2: 0xb08aff, cloth: 0x2a2050, cloth2: 0x1a143a, trim: 0xffe23a, accent: 0xb08aff,
      pants: 0x2a2440, boots: 0x1a1428, eye: 0xb08aff, energy: 0xb08aff, energy2: 0xffe23a, weapon: 'staff', hairStyle: 'spiky', scale: 0.98 },
    touya: { skin: 0xf4dcc8, hair: 0xe8f4ff, hair2: 0x8ae8ff, cloth: 0x2a4a7a, cloth2: 0x1a2e50, trim: 0xdff8ff, accent: 0x8ae8ff,
      pants: 0x1a2a48, boots: 0x2a3a5a, eye: 0x8ae8ff, energy: 0x8ae8ff, energy2: 0xffffff, weapon: 'icesword', hairStyle: 'spiky', scale: 1.02 },
    brute: { skin: 0x7a3c8a, hair: 0x1a1222, hair2: 0x3a2a4a, cloth: 0x3a1a2a, cloth2: 0x24101a, trim: 0xb0a080, accent: 0xe8e0d0,
      pants: 0x2a1420, boots: 0x1a0e14, eye: 0xff4a6a, energy: 0xff4a6a, energy2: 0xffffff, weapon: 'club', hairStyle: 'oni', scale: 1.3, bulky: true, oni: true },
    elite: { skin: 0x2f7a5a, hair: 0xe8e0d0, hair2: 0xffffff, cloth: 0x1a3a30, cloth2: 0x10261e, trim: 0xd8b04a, accent: 0xf0e8c0,
      pants: 0x10261e, boots: 0x0a1a14, eye: 0x7affc8, energy: 0x7affc8, energy2: 0xffffff, weapon: 'club', hairStyle: 'oni', scale: 1.45, bulky: true, oni: true, horns: true, armor: true },
  },

  // tipo de armadura de cada herói
  ARMOR: {
    ren: 'samurai', tetsu: 'samurai', sakura: 'samurai', touya: 'samurai', tsubaki: 'samurai', daichi: 'samurai',
    haru: 'plate', bram: 'plate', goro: 'plate', akira: 'plate',
    kaito: 'light', kuro: 'light', aiko: 'light', hayate: 'light', rin: 'light', jun: 'light', nami: 'light',
    mika: 'robe', yuki: 'robe', hana: 'robe', hotaru: 'robe',
  },
  SLIM: ['mika', 'aiko', 'yuki', 'rin', 'hotaru', 'nami', 'hana', 'tsubaki', 'sakura'],

  // peitoral e abdômen definidos (peito nu)
  muscles(skin, torso, bw, bww) {
    const z = 3.0 * bw;
    for (const sx of [-1, 1]) {
      const pec = this.part(new THREE.SphereGeometry(2.3 * bw, 12, 8), skin, torso, [sx * 1.75 * bw, 8.6, z * 0.78], 0.2);
      pec.scale.set(1.05, 0.68, 0.5); pec.rotation.z = -sx * 0.18;
      for (let r = 0; r < 3; r++) {
        const ab = this.part(new THREE.SphereGeometry(0.95, 8, 6), skin, torso, [sx * 0.85, 5.6 - r * 1.75, 2.45 * bww], 0.12);
        ab.scale.set(0.95, 0.75, 0.45);
      }
      const ob = this.part(new THREE.SphereGeometry(1.2, 8, 6), skin, torso, [sx * 2.4 * bww, 3.5, 1.4], 0.12); ob.scale.set(0.5, 1.5, 0.6);
    }
  },

  // armaduras: samurai (dō, sode, kusazuri, kote, suneate), placas, leve e manto de mago
  armor(type, S, J, key, bw, bww, slim) {
    const T = (c, o) => this.toon(c, o);
    const ds = { side: THREE.DoubleSide };
    const lac = T(S.cloth2, ds);                 // laca da armadura
    const lace = T(S.accent);                    // amarração colorida
    const gold = T(S.trim, { emissive: S.trim, emissiveIntensity: 0.12 });
    const steel = T(key === 'bram' || key === 'daichi' ? 0xb07a40 : 0xb8c2d0, { emissive: 0x202830, emissiveIntensity: 0.2 });
    const torso = J.torso;
    const zs = 0.76;
    const ring = (r, y, mat, t = 0.28, par = torso) => { const m = this.part(new THREE.TorusGeometry(r, t, 4, 22), mat, par, [0, y, 0], 0); m.rotation.x = Math.PI / 2; m.scale.y = zs; return m; };
    const shoulders = [[J.rSh, -1], [J.lSh, 1]], elbows = [[J.rEl, -1], [J.lEl, 1]], knees = [[J.rKn, -1], [J.lKn, 1]];
    const s = slim ? 0.86 : 1;
    // braçadeira (kote) e caneleira (suneate) para todos
    const kote = (mat, plate) => elbows.forEach(([el]) => {
      const c = this.part(new THREE.CylinderGeometry(1.55 * s * (S.bulky ? 1.25 : 1.08), 1.3 * s * (S.bulky ? 1.25 : 1.08), 3.6, 10, 1, true), T(plate ? 0x9aa4b0 : S.cloth2, ds), el, [0, -2.9, 0], 0.22);
      c.scale.z = 1.05;
      ring(1.55 * s * (S.bulky ? 1.25 : 1.08), -1.2, mat, 0.22, el).scale.y = 1;
      const hp = this.part(new THREE.BoxGeometry(1.8 * s, 1.6, 0.5), plate ? steel : lac, el, [0, -5.6, -1.1], 0.15); hp.rotation.x = 0.15;
    });
    const sune = (mat) => knees.forEach(([kn]) => {
      const g = this.part(new THREE.CylinderGeometry(2.0 * s * (S.bulky ? 1.25 : 1.1), 1.65 * s * (S.bulky ? 1.25 : 1.1), 4.4, 10, 1, true, -1.2, 2.4), mat, kn, [0, -2.9, 0.2], 0.2);
      g.material = mat.side === THREE.DoubleSide ? mat : T(mat.color.getHex(), ds);
      const kp = this.part(new THREE.SphereGeometry(1.4 * s * (S.bulky ? 1.25 : 1.1), 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), type === 'plate' ? steel : gold, kn, [0, 0.1, 1.1], 0.2);
      kp.rotation.x = Math.PI / 2; kp.scale.z = 0.6;
    });

    if (type === 'samurai') {
      // dō: couraça de laca com peitoral esculpido e faixas de amarração
      const r = (y) => y < 4 ? 3.45 * bww : y < 8 ? 4.45 * bw : 4.85 * bw;
      this.lathe([[3.35 * bww, 0.6], [3.75 * bww, 4.4], [4.5 * bw, 7.6], [4.85 * bw, 9.5], [4.1 * bw, 10.8]], lac, torso, [0, 0, 0], 18, 0.35, zs);
      for (const y of [1.6, 3.2]) ring(r(y) - 0.1 + (y > 2 ? 0.25 : 0), y, lace);
      ring(4.55 * bw, 7.6, gold, 0.3);
      ring(4.15 * bw, 10.7, gold, 0.35);
      for (const sx of [-1, 1]) { // peitoral moldado na couraça
        const pec = this.part(new THREE.SphereGeometry(2.4 * bw, 12, 8), lac, torso, [sx * 1.85 * bw, 8.7, 4.85 * bw * zs * 0.82], 0.2);
        pec.scale.set(1.0, 0.62, 0.42); pec.rotation.z = -sx * 0.15;
      }
      this.part(new THREE.BoxGeometry(0.5, 4.5, 0.5), gold, torso, [0, 8.2, 4.85 * bw * zs * 0.98], 0); // linha central
      // emblema (mon) da Lanterna no peito
      const mon = this.part(new THREE.CircleGeometry(1.0, 12), this.glow(S.energy, 0.85), torso, [0, 5.4, 3.75 * bww * zs + 0.25], 0);
      // sode: 3 placas largas em cada ombro, amarradas com cordão colorido
      shoulders.forEach(([sh, side]) => {
        for (let i = 0; i < 3; i++) {
          const w = 4.4 + i * 0.5, pl = this.part(new THREE.BoxGeometry(w * s, 1.7, 4.6 * s + i * 0.3), i === 0 ? gold : lac, sh, [side * (0.9 + i * 0.35), 1.2 - i * 1.55, 0], 0.22);
          pl.rotation.z = side * (0.32 + i * 0.06);
          if (i > 0) { const ln = this.part(new THREE.BoxGeometry(w * s + 0.1, 0.32, 4.7 * s + i * 0.3), lace, pl, [0, -0.45, 0], 0); }
        }
      });
      // kusazuri: saia de placas na cintura
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI + (i + 0.5) * (Math.PI * 2 / n);
        const g = new THREE.Group(); g.rotation.y = a; torso.add(g);
        const pr = 3.55 * bww;
        const pl = this.part(new THREE.BoxGeometry(2.9 * s, 5.2, 0.55), lac, g, [0, -2.4, pr * 0.92], 0.18);
        pl.rotation.x = 0.22;
        for (const yy of [0.8, -1.0]) this.part(new THREE.BoxGeometry(2.95 * s, 0.32, 0.6), lace, pl, [0, yy, 0.05], 0);
        this.part(new THREE.BoxGeometry(2.95 * s, 0.4, 0.62), gold, pl, [0, -2.45, 0.05], 0);
      }
      kote(gold, false);
      sune(lac);
      // hachigane: placa de metal na testa (amarrada pela faixa)
      if (!slim || key === 'sakura') {
        const hp = this.part(new THREE.CylinderGeometry(J.hr * 1.03, J.hr * 1.03, 1.0, 16, 1, true, -0.6, 1.2), steel, J.head, [0, J.headC + J.hr * 0.56, 0], 0.15);
        hp.material = T(0x7a8698, ds);
        hp.scale.z = 0.95;
      }
    } else if (type === 'plate') {
      // ombreiras enormes em camadas e manoplas
      shoulders.forEach(([sh, side]) => {
        const big = S.bulky ? 1.3 : 1.1;
        const p1 = this.part(new THREE.SphereGeometry(3.0 * big, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel, sh, [side * 0.6, 0.9, 0], 0.3);
        p1.scale.set(1.15, 0.85, 1.1); p1.rotation.z = -side * 0.35;
        const p2 = this.part(new THREE.SphereGeometry(3.4 * big, 12, 6, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.18), steel, sh, [side * 0.7, 0.2, 0], 0.25);
        p2.material = T(steel.color.getHex(), ds); p2.rotation.z = -side * 0.35;
        const rim = this.part(new THREE.TorusGeometry(3.05 * big, 0.3, 4, 18), gold, p1, [0, 0, 0], 0); rim.rotation.x = Math.PI / 2;
      });
      if (key === 'haru' || key === 'akira') { // peitoral de aço com músculos esculpidos
        this.lathe([[3.3 * bww, 1.0], [3.7 * bww, 4.4], [4.45 * bw, 7.6], [4.8 * bw, 9.5], [4.0 * bw, 10.8]], T(key === 'haru' ? 0xd8dee8 : 0x3a3a48, ds), torso, [0, 0, 0], 18, 0.35, zs);
        for (const sx of [-1, 1]) {
          const pec = this.part(new THREE.SphereGeometry(2.4 * bw, 12, 8), key === 'haru' ? T(0xe4eaf2) : T(0x4a4a5a), torso, [sx * 1.85 * bw, 8.7, 4.8 * bw * zs * 0.82], 0.2);
          pec.scale.set(1.0, 0.62, 0.42);
        }
        ring(4.75 * bw, 9.6, gold, 0.3);
        const mon = this.part(new THREE.CircleGeometry(1.1, 6), this.glow(S.energy, 0.85), torso, [0, 6.0, 3.8 * bww * zs + 0.3], 0);
      }
      // cinto largo com fivela
      ring(3.35 * bww, 0.6, T(0x4a3020), 0.7);
      this.part(new THREE.BoxGeometry(2.4, 2, 0.6), gold, torso, [0, 0.6, 3.35 * bww * zs + 0.4], 0.15);
      // manoplas grandes
      elbows.forEach(([el]) => {
        const g = this.part(new THREE.CylinderGeometry(1.9 * (S.bulky ? 1.25 : 1), 1.6 * (S.bulky ? 1.25 : 1), 3.8, 10), steel, el, [0, -3.0, 0], 0.25);
        ring(1.95 * (S.bulky ? 1.25 : 1), -1.1, gold, 0.25, el).scale.y = 1;
      });
      sune(steel);
    } else if (type === 'light') {
      // couro: correias em X, uma ombreira de laca e protetor de peito
      for (const sx of [-1, 1]) {
        const st = this.part(new THREE.BoxGeometry(1.0, 13.5, 0.4), T(0x4a2e1c), torso, [0, 6.2, 3.35 * bw * zs + 0.35], 0.12);
        st.rotation.z = sx * 0.55;
        const bk = this.part(new THREE.BoxGeometry(1.0, 13.5, 0.4), T(0x4a2e1c), torso, [0, 6.2, -3.3 * bw * zs - 0.35], 0.12);
        bk.rotation.z = sx * 0.55;
      }
      this.part(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 8), gold, torso, [0, 6.6, 3.5 * bw * zs + 0.6], 0.12).rotation.x = Math.PI / 2;
      const [sh, side] = shoulders[1];
      for (let i = 0; i < 2; i++) {
        const pl = this.part(new THREE.BoxGeometry(3.8 * s + i * 0.4, 1.5, 4.0 * s), i === 0 ? gold : lac, sh, [side * (0.8 + i * 0.3), 1.0 - i * 1.4, 0], 0.2);
        pl.rotation.z = side * 0.35;
      }
      const [sh2, side2] = shoulders[0];
      const pd = this.part(new THREE.SphereGeometry(1.9 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lac, sh2, [side2 * 0.3, 0.7, 0], 0.2); pd.scale.set(1.1, 0.8, 1.05);
      ring(3.3 * bww, 0.6, lace, 0.45);
      kote(gold, false);
      sune(lac);
    } else if (type === 'robe') {
      // manto de mago: gola de metal, ombreiras pequenas com borda dourada e braçadeiras
      const gor = this.part(new THREE.CylinderGeometry(2.6 * bw, 4.4 * bw, 2.2, 16, 1, true), T(S.trim, Object.assign({ emissive: S.trim, emissiveIntensity: 0.12 }, ds)), torso, [0, 10.9, 0], 0.22);
      gor.scale.z = zs;
      const gem = this.part(new THREE.OctahedronGeometry(0.9, 0), this.glow(S.energy, 0.95), torso, [0, 9.6, 3.6 * bw * zs + 0.3], 0);
      shoulders.forEach(([sh, side]) => {
        const p = this.part(new THREE.SphereGeometry(2.0, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lac, sh, [side * 0.3, 0.6, 0], 0.2); p.scale.set(1.15, 0.75, 1.05);
        const rim = this.part(new THREE.TorusGeometry(2.05, 0.22, 4, 16), gold, p, [0, 0, 0], 0); rim.rotation.x = Math.PI / 2;
      });
      kote(gold, false);
    }
  },

  humanoid(key) {
    const S = this.HERO_SPECS[key];
    const T = (c, o) => this.toon(c, o);
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    body.scale.setScalar(S.scale);
    const AR = this.ARMOR[key];
    const slim = this.SLIM.includes(key);
    const bw = S.bulky ? 1.34 : slim ? 1.02 : AR ? 1.16 : 1;
    const bww = S.bulky ? 1.18 : slim ? 0.96 : AR ? 1.02 : 1; // cintura: mais fina que o peito
    const J = { root, body, hipY: 14.5, spec: S, updaters: [] };
    const hips = J.hips = this.joint(body, 0, J.hipY, 0);
    const skin = T(S.skin), cloth = T(S.cloth), cloth2 = T(S.cloth2), trim = T(S.trim), pants = T(S.pants), boots = T(S.boots);
    // ---------------- tronco (torno: cintura fina, peito largo)
    const torso = J.torso = this.joint(hips, 0, 0, 0);
    const chestMat = key === 'bram' || key === 'goro' ? skin : cloth;
    this.lathe([[0.001, -0.6], [3.0 * bww, -0.4], [3.1 * bww, 1.5], [3.5 * bww, 4.5], [4.2 * bw, 7.5], [4.6 * bw, 9.6], [3.8 * bw, 11.2], [1.9 * Math.max(1, bw * 0.95), 12.4], [0.001, 12.6]],
      chestMat, torso, [0, 0, 0], 16, 0.45, 0.72);
    if (!slim) { // trapézio: ombros que sobem até o pescoço
      for (const sx of [-1, 1]) {
        const tr = this.part(new THREE.SphereGeometry(1.7 * bw, 10, 6), chestMat, torso, [sx * 2.2 * bw, 11.3, -0.3], 0.25);
        tr.scale.set(1.35, 0.6, 0.95); tr.rotation.z = sx * 0.35;
      }
    }
    if (key === 'bram') { // colete aberto sobre o peito nu
      for (const sx of [-1, 1]) {
        const v = this.part(new THREE.BoxGeometry(3.2 * bw, 10, 1), cloth, torso, [sx * 2.6 * bw, 6, 2.2], 0.3);
        v.rotation.y = sx * 0.35; v.rotation.z = -sx * 0.08;
        const back = this.part(new THREE.BoxGeometry(4.6 * bw, 10.5, 1), cloth, torso, [sx * 2.2 * bw, 6, -2.4], 0.3);
        back.rotation.y = -sx * 0.25;
      }
      // peitorais e abdômen
      for (const sx of [-1, 1]) this.part(new THREE.SphereGeometry(2.1, 10, 8), skin, torso, [sx * 1.6, 8, 2.1], 0).scale.set(1.1, 0.75, 0.55);
    }
    if (key === 'bram' || key === 'goro') this.muscles(skin, torso, bw, bww);
    if (key === 'goro') { // corda shimenawa grossa na cintura e faixa no ombro
      const rope = this.part(new THREE.TorusGeometry(3.4 * bww, 0.85, 6, 20), T(0xe8dcc0), torso, [0, 0.9, 0], 0.2); rope.rotation.x = Math.PI / 2; rope.scale.y = 0.78;
      for (const sx of [-0.7, 0.7]) { const t = this.part(new THREE.ConeGeometry(0.7, 3.2, 5), T(0xe8dcc0), torso, [sx, -1.2, 3.0 * bww], 0.15); t.rotation.x = Math.PI; }
    }
    if (key === 'ren') { // casaco: gola alta, lapelas e abas longas
      const collar = this.part(new THREE.CylinderGeometry(2.4, 2.8, 2.6, 12, 1, true, 0.6, Math.PI * 2 - 1.2), cloth2, torso, [0, 12.2, 0], 0.25);
      collar.material = T(S.cloth2, { side: THREE.DoubleSide });
      const skirtMat = T(S.cloth, { side: THREE.DoubleSide });
      const coat = this.part(new THREE.CylinderGeometry(3.4, 6.2, 9.5, 14, 1, true, 0.5, Math.PI * 2 - 1.0), skirtMat, torso, [0, -4.2, 0], 0.3);
      coat.scale.z = 0.8; coat.scale.y = 0.75; coat.position.y = -5.2; // hakama por baixo das placas
      J.coat = coat;
      const hem = this.part(new THREE.TorusGeometry(6.2, 0.35, 4, 24, Math.PI * 2 - 1.0), trim, coat, [0, -4.75, 0], 0);
      hem.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.5);
    }
    if (key === 'mika') { // quimono curto com obi e saia plissada
      const obi = this.part(new THREE.CylinderGeometry(3.3, 3.2, 2.6, 16), T(S.trim), torso, [0, 1.6, 0], 0.3);
      obi.scale.z = 0.75;
      const bow = this.part(new THREE.TorusKnotGeometry(1.2, 0.45, 32, 6, 2, 3), T(S.trim), torso, [0, 1.8, -2.8], 0.2);
      bow.scale.set(1.2, 0.8, 0.6);
      const skirt = this.part(new THREE.CylinderGeometry(3.2, 6, 6, 16, 1, true), T(S.cloth2, { side: THREE.DoubleSide, flatShading: true }), torso, [0, -2.6, 0], 0.3);
      skirt.scale.z = 0.8;
      for (const sx of [-1, 1]) {
        const lap = this.part(new THREE.BoxGeometry(1, 7.5, 0.4), T(S.accent), torso, [sx * 0.9, 7.6, 3.1], 0.15);
        lap.rotation.z = -sx * 0.35;
      }
    }
    if (S.oni) { // tanga, corda e armadura de ombro
      const loin = this.part(new THREE.CylinderGeometry(3.6 * bw, 5 * bw, 5, 12, 1, true), T(S.cloth, { side: THREE.DoubleSide }), torso, [0, -2.2, 0], 0.3);
      loin.scale.z = 0.8;
      this.part(new THREE.TorusGeometry(3.3 * bw, 0.7, 6, 18), T(0xc8a870), torso, [0, 0.4, 0], 0.2).rotation.x = Math.PI / 2;
      const skull = this.part(new THREE.SphereGeometry(1.4, 8, 6), T(0xece4d4), torso, [0, 0.3, 3.4], 0.2);
      skull.scale.set(1, 1.1, 0.8);
      if (S.armor) {
        const plate = this.part(new THREE.CylinderGeometry(4.2 * bw, 4.8 * bw, 5, 12, 1, true, -1.2, 2.4), T(0x3a4a50, { side: THREE.DoubleSide }), torso, [0, 7.5, 0], 0.3);
        plate.scale.z = 0.8;
      }
    }
    // cinto
    if (key !== 'mika') this.part(new THREE.TorusGeometry(3.15 * bw, 0.55, 6, 20), key === 'ren' ? trim : T(0x5a3a22), torso, [0, 0.6, 0], 0).rotation.x = Math.PI / 2;
    // ---------------- cabeça
    const neck = J.neck = this.joint(torso, 0, 12.4, 0);
    this.limb(neck, 1.3 * bw, 1.5 * bw, 1.8, skin, 8, 0.25).position.y = 1.4;
    const head = J.head = this.joint(neck, 0, 0.6, 0);
    const hr = S.oni ? 5.2 : AR && !slim ? 5.15 : 5.45; // cabeça menor = herói mais imponente
    J.hr = hr;
    const hc = hr * 1.0 + 0.6; // centro da cabeça acima do pescoço
    J.headC = hc;
    const headMesh = this.part(new THREE.LatheGeometry(HEAD_PTS.map(([x, y]) => V2(x * hr, y * hr)), 20), skin, head, [0, hc, 0], 0.45);
    headMesh.scale.z = 0.92;
    // orelhas
    for (const sx of [-1, 1]) {
      const ear = this.part(new THREE.SphereGeometry(S.oni ? 1.5 : 1.1, 8, 6), skin, head, [sx * hr * 0.93, hc - 0.2, -0.3], 0.25);
      ear.scale.set(0.5, 1.15, 0.8);
      if (S.oni) { ear.scale.set(0.45, 1.6, 0.7); ear.rotation.z = -sx * 0.6; ear.position.y += 1; }
    }
    // rosto (textura com expressões)
    const fstyle = G.FACE_STYLES[key];
    const ftex = G.Faces.instance('face_' + key, headMap, fstyle);
    const fgeo = new THREE.LatheGeometry(HEAD_PTS.map(([x, y]) => V2(x * hr * 1.012, y * hr)), 18, -FACE_A, FACE_A * 2);
    const fmat = new THREE.MeshBasicMaterial({ map: ftex, transparent: true, alphaTest: 0.04, polygonOffset: true, polygonOffsetFactor: -2 });
    const faceMesh = new THREE.Mesh(fgeo, fmat);
    faceMesh.position.set(0, hc, 0);
    faceMesh.scale.z = 0.92 * 1.012;
    head.add(faceMesh);
    J.face = { tex: ftex, cur: 0, set(i) { if (i !== this.cur) { this.cur = i; ftex.offset.x = i / G.Faces.N; } } };
    if (S.oni) this.oniHead(S, head, hr, hc);
    this.hair(S, J, head, hr, hc, key);
    // mechas que balançam (pivô na raiz de cada mecha)
    J.hairLocks = (this._locks || []).map((m) => ({ m, q: m.quaternion.clone(), w: Math.min(1.3, Math.max(0.25, (m.userData.len || 4) / 9)) }));
    J.sw = { x: 0, v: 0, z: 0 };
    this._locks = null;
    // ---------------- braços
    const arm = (side) => {
      const sh = this.joint(torso, side * (4.1 * bw + 0.7), 10.2, 0);
      const ar = S.bulky ? 2.05 : slim ? 1.38 : AR ? 1.62 : 1.35;
      const upMat = key === 'bram' || key === 'goro' || S.oni ? skin : cloth;
      this.limb(sh, ar * 1.05, ar * 0.9, 5.6, upMat);
      if (!slim && !S.oni) { // deltoide e bíceps
        const dl = this.part(new THREE.SphereGeometry(ar * 1.22, 10, 8), upMat, sh, [side * 0.25, -0.4, 0], 0.3); dl.scale.set(1, 1.05, 1.05);
        const bi = this.part(new THREE.SphereGeometry(ar * 0.82, 10, 8), upMat, sh, [0, -2.9, ar * 0.32], 0.2); bi.scale.set(0.95, 1.45, 0.95);
      }
      if (key === 'ren' || key === 'mika') { // manga
        const sl = this.part(new THREE.CylinderGeometry(ar * 1.2, ar * 1.5, 3, 10, 1, true), T(key === 'ren' ? S.cloth2 : S.cloth, { side: THREE.DoubleSide }), sh, [0, -1.2, 0], 0.25);
        sl.userData.sleeve = true;
      }
      const el = this.joint(sh, 0, -5.6, 0);
      const foreMat = key === 'mika' ? cloth : skin;
      this.limb(el, ar * 0.9, ar * 0.75, 5.0, foreMat);
      if (key === 'mika') { // manga larga de quimono
        this.part(new THREE.CylinderGeometry(ar * 1.1, ar * 2.4, 4.5, 12, 1, true), T(S.cloth, { side: THREE.DoubleSide }), el, [0, -3, 0], 0.25);
      } else { // faixas / braçadeira
        const wrapMat = key === 'ren' ? T(0xe8e4dc) : key === 'bram' ? T(0x6a4a2a) : T(0x3a3040);
        this.part(new THREE.CylinderGeometry(ar * 0.86, ar * 0.82, 2.8, 10), wrapMat, el, [0, -3.4, 0], 0.2);
      }
      const hand = this.joint(el, 0, -5.0, 0);
      const fist = this.part(new THREE.SphereGeometry(ar * 0.95, 10, 8), skin, hand, [0, -0.2, 0], 0.25);
      fist.scale.set(0.95, 1.1, 1.0);
      const thumb = this.part(new THREE.CapsuleGeometry(ar * 0.3, ar * 0.5, 3, 6), skin, hand, [0, 0, ar * 0.7], 0);
      thumb.rotation.x = 0.8;
      if (S.oni) for (let k = -1; k <= 1; k++) { const cl = this.part(new THREE.ConeGeometry(0.35, 1.6, 4), T(0xece4d4), hand, [k * 0.7, -1.4, 0.8], 0); cl.rotation.x = Math.PI + 0.3; }
      return { sh, el, hand };
    };
    const R = arm(-1), L = arm(1);
    Object.assign(J, { rSh: R.sh, rEl: R.el, rHand: R.hand, lSh: L.sh, lEl: L.el, lHand: L.hand });
    // ---------------- pernas
    const leg = (side) => {
      const th = this.joint(hips, side * 2.0 * bw, 0.2, 0);
      const lr = S.bulky ? 2.3 : slim ? 1.72 : AR ? 1.95 : 1.7;
      this.limb(th, lr * 1.08, lr * 0.85, 7.0, pants);
      const kn = this.joint(th, 0, -7.0, 0);
      this.limb(kn, lr * 0.85, lr * (key === 'bram' || S.oni ? 0.95 : 0.7), 6.4, key === 'mika' ? T(0xf4efe4) : pants);
      // bota com cano
      this.part(new THREE.CylinderGeometry(lr * 0.82, lr * 0.75, 2.6, 10), boots, kn, [0, -5.4, 0], 0.25);
      const foot = this.part(new THREE.BoxGeometry(lr * 1.6, 1.5, lr * 2.8), boots, kn, [0, -6.7, lr * 0.55], 0.25);
      foot.geometry.translate(0, 0, 0);
      return { th, kn };
    };
    const RL = leg(-1), LL = leg(1);
    Object.assign(J, { rTh: RL.th, rKn: RL.kn, lTh: LL.th, lKn: LL.kn });
    // ---------------- arma, cachecol, formas
    if (AR) this.armor(AR, S, J, key, bw, bww, slim);
    J.weapon = this.weapon(S, J.rHand, key);
    if (S.offhand) J.off = this.offhand(S, J);
    if (S.mask) { // máscara ninja cobrindo nariz e boca
      const mk = this.part(new THREE.SphereGeometry(hr * 1.02, 16, 8, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.6, Math.PI * 0.32), T(S.cloth2, { side: THREE.DoubleSide }), head, [0, hc, 0.1], 0.25);
      mk.scale.z = 0.95;
      for (const sx of [-1, 1]) this.lock(head, [sx * 0.6, hc - 0.4, -hr * 0.95], new THREE.Vector3(sx * 0.4, -0.5, -1), 6, 0.8, T(S.accent), 0.3);
    }
    if (key === 'ren' || key === 'mika') J.scarf = this.scarf(S, neck, key);
    if (key === 'aiko') { // aljava nas costas com flechas
      const q = this.part(new THREE.CylinderGeometry(1.4, 1.1, 9, 8), T(0x5a3a22), torso, [1.5, 7.5, -4.2], 0.25);
      q.rotation.z = -0.45;
      this.part(new THREE.TorusGeometry(1.4, 0.25, 4, 10), T(S.trim), q, [0, 4.4, 0], 0).rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) {
        this.part(new THREE.CylinderGeometry(0.15, 0.15, 3, 4), T(0xd8c8a0), q, [(i - 1) * 0.6, 5.8, 0], 0);
        this.part(new THREE.ConeGeometry(0.5, 1.4, 3), this.glow(S.energy, 0.9), q, [(i - 1) * 0.6, 7.6, 0], 0);
      }
    }
    if (key === 'tetsu') { // ombreiras de armadura
      for (const sx of [-1, 1]) {
        const sp = this.part(new THREE.SphereGeometry(2.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), T(S.trim, { emissive: 0x302020, emissiveIntensity: 0.3 }), torso, [sx * 4.6, 10.4, 0], 0.3);
        sp.scale.set(1, 0.7, 1.1); sp.rotation.z = -sx * 0.5;
      }
    }
    J.forms = this.forms(S, J, key);
    return J;
  },

  oniHead(S, head, hr, hc) {
    const bone = this.toon(0xece4d4);
    // chifres curvos
    const horn = (sx, big) => {
      let prev = this.joint(head, sx * hr * 0.45, hc + hr * 0.75, 0.3);
      prev.rotation.z = -sx * 0.35;
      const n = big ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const r = (big ? 1.5 : 1.1) * (1 - i / (n + 0.5));
        const seg = this.joint(prev, 0, i ? 1.7 : 0, 0);
        seg.rotation.z = -sx * 0.18;
        this.part(i === n - 1 ? new THREE.ConeGeometry(r, 2.6, 7) : new THREE.CylinderGeometry(r * 0.85, r, 1.9, 7), bone, seg, [0, 0.9, 0], 0.2);
        prev = seg;
      }
    };
    horn(-1, S.horns); horn(1, S.horns);
    if (!S.horns) { const c = this.part(new THREE.ConeGeometry(0.9, 3, 6), bone, head, [0, hc + hr * 1.0, 1.2], 0.2); c.rotation.x = 0.3; }
    // presas para fora da boca
    for (const sx of [-1, 1]) {
      const t = this.part(new THREE.ConeGeometry(0.55, 2.4, 6), bone, head, [sx * 1.7, hc - hr * 0.62, hr * 0.62], 0.15);
      t.rotation.x = 0.2;
    }
  },

  hair(S, J, head, hr, hc, key) {
    const H = this.toon(S.hair), H2 = this.toon(S.hair2);
    J.hairMats = [H, H2];
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    if (S.oni) {
      // coque no topo + tufos laterais
      this.part(new THREE.SphereGeometry(1.8, 10, 8), H, head, [0, hc + hr * 0.95, -1.8], 0.3);
      for (const sx of [-1, 1]) this.lock(head, [sx * hr * 0.8, hc + 1, -1.5], V(sx, -0.4, -0.6), 4, 1.5, H);
      return;
    }
    this._locks = [];
    // calota cheia: cobre o topo inteiro e desce até a linha da franja
    const cap = this.part(new THREE.SphereGeometry(hr * 1.08, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.53), H, head, [0, hc + 0.15, -0.15], 0.4);
    cap.rotation.x = -0.36;
    cap.scale.z = 0.98;
    // laterais e nuca (sem buraco de pele): tudo menos o rosto
    const back = this.part(new THREE.SphereGeometry(hr * 1.05, 22, 12, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, Math.PI * 0.18, Math.PI * 0.55), H, head, [0, hc, -0.15], 0.3);
    // tufos sobre as têmporas (cobrem o espaço entre franja e orelha)
    for (const sx of [-1, 1]) {
      const t = this.part(new THREE.SphereGeometry(hr * 0.5, 10, 8), H, head, [sx * hr * 0.72, hc + hr * 0.45, hr * 0.28], 0.25);
      t.scale.set(0.7, 1.0, 0.8);
    }
    if (S.hairStyle === 'spiky') {
      // espetos irradiando para cima e para trás (estilo shonen)
      const spikes = [];
      for (let ring = 0; ring < 3; ring++) {
        const n = [5, 7, 6][ring];
        const el = [0.95, 0.55, 0.15][ring];
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (0.15 + 1.7 * (i + (ring % 2) * 0.5) / n) + Math.PI / 2; // atrás/lados
          const dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el) - 0.35, dy = Math.sin(el) + 0.25;
          spikes.push([dx, dy, dz, ring]);
        }
      }
      for (const [dx, dy, dz, ring] of spikes) {
        const p = [dx * hr * 0.75, hc + dy * hr * 0.55 + 0.6, dz * hr * 0.7 - 0.6];
        this.lock(head, p, V(dx, dy + 0.3, dz - 0.25), 6.5 - ring * 0.8 + ((dx * 7) % 1.2), 2.0, ring === 1 ? H2 : H);
      }
      // franja caindo sobre a testa + costeletas
      const bangs = [[-0.7, 0.15, -0.7], [-0.42, 0.05, -0.4], [-0.15, 0.0, -0.1], [0.12, 0.0, 0.15], [0.4, 0.05, 0.45], [0.68, 0.15, 0.7]];
      for (const [x, tilt, sx] of bangs) this.lock(head, [x * hr, hc + hr * 0.84, hr * 0.58], V(sx * 0.5, -1, 0.7 + tilt), 4.0, 1.6, (x * 10 | 0) % 2 ? H2 : H, 0.45);
      for (const sx of [-1, 1]) {
        this.lock(head, [sx * hr * 0.9, hc + hr * 0.35, hr * 0.2], V(sx * 0.15, -1, 0.1), 5.5, 1.3, H, 0.5);
        this.lock(head, [sx * hr * 0.95, hc + hr * 0.1, -hr * 0.3], V(sx * 0.3, -1, -0.2), 5, 1.4, H, 0.5);
      }
      // nuca: mechas para baixo e para trás
      for (let i = -2; i <= 2; i++) this.lock(head, [i * hr * 0.28, hc - hr * 0.1, -hr * 0.85], V(i * 0.2, -1, -0.5), 4.5, 1.6, H, 0.5);
    } else if (S.hairStyle === 'pony') {
      // franja lateral + rabo de cavalo longo em segmentos (balança)
      const bangs = [[-0.72, -0.7], [-0.45, -0.45], [-0.18, -0.15], [0.08, 0.1], [0.36, 0.45], [0.6, 0.7], [0.78, 0.9]];
      for (const [x, sx] of bangs) this.lock(head, [x * hr, hc + hr * 0.85, hr * 0.55], V(sx * 0.6, -1, 0.78), 3.8, 1.7, H, 0.45);
      for (let i = -2; i <= 2; i++) this.lock(head, [i * hr * 0.3, hc + hr * 0.1, -hr * 0.85], V(i * 0.15, -1, -0.35), 4.5, 1.6, H, 0.5);
      for (const sx of [-1, 1]) this.lock(head, [sx * hr * 0.9, hc + hr * 0.2, hr * 0.25], V(sx * 0.1, -1, 0.15), 7.5, 1.3, H2, 0.5);
      const tie = this.joint(head, 0, hc + hr * 0.75, -hr * 0.85);
      this.part(new THREE.TorusGeometry(1.1, 0.5, 6, 12), this.toon(S.accent), tie, [0, 0, 0], 0.2);
      const segs = [];
      let prev = tie;
      for (let i = 0; i < 6; i++) {
        const sj = this.joint(prev, 0, i ? -2.6 : 0, i ? -0.3 : -0.6);
        const r = 2.1 - i * 0.25;
        const geo = new THREE.SphereGeometry(r, 10, 8);
        const m = this.part(geo, i % 2 ? H2 : H, sj, [0, -1.3, 0], 0.3);
        m.scale.set(0.9, 1.5, 0.75);
        segs.push(sj);
        prev = sj;
      }
      const tip = this.lock(prev, [0, -2.5, 0], V(0, -1, -0.2), 4, 1.2, H2);
      J.pony = segs;
      // enfeite de flor
      const fl = this.joint(head, hr * 0.72, hc + hr * 0.75, hr * 0.2);
      for (let i = 0; i < 5; i++) {
        const pet = this.part(new THREE.SphereGeometry(0.9, 8, 6), this.toon(0xffa0c8), fl, [Math.cos(i * 1.256) * 0.9, Math.sin(i * 1.256) * 0.9, 0], 0.12);
        pet.scale.set(1, 0.7, 0.4);
      }
      this.part(new THREE.SphereGeometry(0.5, 6, 4), this.toon(0xffe14a), fl, [0, 0, 0.3], 0);
    } else if (S.hairStyle === 'long') {
      // franja reta + cabelo longo e liso caindo pelas costas
      const bangs = [[-0.65, -0.5], [-0.35, -0.2], [0, 0], [0.35, 0.2], [0.65, 0.5]];
      for (const [x, sx] of bangs) this.lock(head, [x * hr, hc + hr * 0.86, hr * 0.5], V(sx * 0.35, -1, 0.75), 3.8, 1.7, H, 0.45);
      for (const sx of [-1, 1]) this.lock(head, [sx * hr * 0.92, hc + hr * 0.3, hr * 0.2], V(sx * 0.08, -1, 0.1), 10, 1.5, H2, 0.5);
      for (const x of [-0.82, 0.82]) this.lock(head, [x * hr, hc + hr * 0.7, hr * 0.45], V(x * 0.3, -1, 0.6), 4.5, 1.7, H, 0.45);
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.55 + 0.9 * i / 10);
        this.lock(head, [Math.cos(a) * hr * 0.85, hc + hr * 0.4, Math.sin(a) * hr * 0.75 - 0.4], V(Math.cos(a) * 0.15, -1, -0.22), 13 + (i % 2) * 2, 2.1, i % 2 ? H2 : H, 0.6);
      }
      const orn = this.joint(head, -hr * 0.75, hc + hr * 0.7, hr * 0.15);
      this.part(new THREE.OctahedronGeometry(1.1, 0), this.glow(S.energy, 0.9), orn, [0, 0, 0], 0.1);
    } else if (S.hairStyle === 'band') {
      // cabelo curto bagunçado, faixa na testa com pontas soltas, barba
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * 2 * i / 14;
        this.lock(head, [Math.cos(a) * hr * 0.6, hc + hr * 0.8, Math.sin(a) * hr * 0.55 - 0.8], V(Math.cos(a), 0.9, Math.sin(a) - 0.3), 3.6, 1.7, i % 2 ? H2 : H);
      }
      const band = this.part(new THREE.CylinderGeometry(hr * 1.0, hr * 1.02, 1.6, 22, 1, true), this.toon(S.accent, { side: THREE.DoubleSide }), head, [0, hc + hr * 0.42, 0], 0.2);
      band.rotation.x = -0.12;
      this.part(new THREE.BoxGeometry(2.2, 1.2, 0.4), this.toon(0xd8d8e0), head, [0, hc + hr * 0.5, hr * 0.98], 0.15).rotation.x = -0.12;
      for (const sx of [-1, 1]) {
        const tail = this.part(new THREE.BoxGeometry(0.9, 4.5, 0.25), this.toon(S.accent), head, [sx * 0.8, hc + hr * 0.2, -hr * 1.05], 0.15);
        tail.rotation.set(0.5, 0, sx * 0.4);
      }
      // barba cheia
      const beard = this.part(new THREE.SphereGeometry(hr * 0.78, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), H, head, [0, hc - hr * 0.42, 0.9], 0.35);
      beard.scale.set(1.05, 1.05, 0.95);
      for (let i = -2; i <= 2; i++) this.lock(head, [i * 1.2, hc - hr * 0.95, hr * 0.45], V(i * 0.15, -1, 0.35), 2.6, 0.9, H);
      // bigode
      for (const sx of [-1, 1]) this.lock(head, [sx * 0.4, hc - hr * 0.42, hr * 0.92], V(sx, -0.5, 0.1), 2.8, 0.7, H);
    }
  },

  // ------------------------------------------------------------- armas
  weapon(S, hand, key) {
    const w = new THREE.Group();
    hand.add(w);
    const tip = new THREE.Object3D();
    const base = new THREE.Object3D();
    const glowMats = [];
    const T = (c, o) => this.toon(c, o);
    w.userData.update = null;
    if (S.weapon === 'katana') {
      // cabo com amarração em losangos
      const grip = this.part(new THREE.CylinderGeometry(0.62, 0.7, 6.8, 8), T(0x1a1018), w, [0, -0.8, 0], 0.2);
      const wrapM = T(0x8e1f2c);
      for (let i = 0; i < 6; i++) {
        const d = this.part(new THREE.BoxGeometry(1.0, 0.5, 1.5), wrapM, w, [0, 2.0 - i * 1.1, 0], 0);
        d.rotation.y = Math.PI / 4; d.rotation.x = i % 2 ? 0.5 : -0.5;
      }
      this.part(new THREE.SphereGeometry(0.85, 8, 6), T(0xd8b04a), w, [0, 2.8, 0], 0.15).scale.y = 0.6;
      // guarda (tsuba) octogonal com recortes
      const tsuba = this.part(new THREE.CylinderGeometry(2.3, 2.3, 0.55, 8), T(0x2a2430, { emissive: 0x3a2a10, emissiveIntensity: 0.4 }), w, [0, -4.4, 0], 0.2);
      this.part(new THREE.TorusGeometry(2.0, 0.22, 4, 8), T(0xd8b04a), tsuba, [0, 0, 0], 0).rotation.x = Math.PI / 2;
      this.part(new THREE.BoxGeometry(1.0, 0.9, 1.8), T(0xd8b04a), w, [0, -5.1, 0], 0.1);
      // lâmina curva (extrudada) + fio que brilha na cor do herói
      const L = 23, sh = new THREE.Shape(), edge = new THREE.Shape();
      const curve = (t) => 1.6 * t * t;
      const width = (t) => 1.55 * (1 - 0.3 * t);
      const N = 16;
      sh.moveTo(curve(0) + width(0) / 2, 0);
      for (let i = 1; i <= N; i++) { const t = i / N; sh.lineTo(curve(t) + width(t) / 2 * (t > 0.92 ? (1 - t) / 0.08 : 1), -L * t); }
      for (let i = N; i >= 0; i--) { const t = i / N; sh.lineTo(curve(t) - width(t) / 2, -L * t + (t > 0.92 ? (t - 0.92) * 6 : 0)); }
      edge.moveTo(curve(0) - width(0) / 2, 0);
      for (let i = 0; i <= N; i++) { const t = i / N; edge.lineTo(curve(t) - width(t) / 2, -L * t); }
      for (let i = N; i >= 0; i--) { const t = i / N; edge.lineTo(curve(t) - width(t) / 2 + 0.35, -L * t); }
      const bladeGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 1 });
      bladeGeo.translate(0, 0, -0.11);
      const bladeMat = new THREE.MeshPhongMaterial({ color: 0xdfe8f4, specular: 0xffffff, shininess: 120, emissive: S.energy, emissiveIntensity: 0.12 });
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.rotation.y = Math.PI / 2; // fio voltado para frente
      blade.position.y = -5.5;
      w.add(blade);
      const edgeMat = this.glow(S.energy, 0.85);
      const edgeMesh = new THREE.Mesh(new THREE.ShapeGeometry(edge), edgeMat);
      edgeMesh.rotation.y = Math.PI / 2; edgeMesh.position.set(0.18, -5.5, 0);
      const edge2 = edgeMesh.clone(); edge2.position.x = -0.18;
      w.add(edgeMesh, edge2);
      glowMats.push(bladeMat);
      w.userData.edgeMat = edgeMat;
      tip.position.set(0, -28, -1.4); base.position.set(0, -7, 0);
    } else if (S.weapon === 'fan') {
      // leque de guerra: varetas metálicas + tecido pintado + borda luminosa
      this.part(new THREE.CylinderGeometry(0.55, 0.55, 3.6, 6), T(0x3a2430), w, [0, -0.6, 0], 0.2);
      const pivot = this.joint(w, 0, -2.4, 0);
      pivot.rotation.y = Math.PI / 2;
      const R = 11.5, A0 = -Math.PI / 2 - 0.75, AL = 1.5;
      const fabTex = this.canvasTex('fan_' + key, 256, 256, (c, W, H) => {
        const g = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W / 2);
        g.addColorStop(0, '#f6f1e7'); g.addColorStop(0.7, '#ffd6e8'); g.addColorStop(1, '#e86aa0');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.strokeStyle = 'rgba(58,176,160,0.8)'; c.lineWidth = 6;
        for (let r = 40; r < 128; r += 22) { c.beginPath(); c.arc(W / 2, H / 2, r, 0, Math.PI * 2); c.stroke(); }
        // flores
        for (const [x, y] of [[90, 190], [160, 200], [128, 220]]) {
          c.fillStyle = '#ff7ac0';
          for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + Math.cos(i * 1.256) * 9, y + Math.sin(i * 1.256) * 9, 8, 5, i * 1.256, 0, Math.PI * 2); c.fill(); }
          c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill();
        }
      });
      const fab = new THREE.Mesh(new THREE.RingGeometry(3, R, 20, 1, A0, AL), T(0xffffff, { map: fabTex, side: THREE.DoubleSide, emissive: S.energy2, emissiveIntensity: 0.12 }));
      pivot.add(fab);
      glowMats.push(fab.material);
      const ribM = T(0x2a2430);
      for (let i = 0; i <= 8; i++) {
        const a = A0 + AL * i / 8;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.35, R, 0.3), ribM);
        rib.geometry.translate(0, R / 2, 0);
        rib.rotation.z = a - Math.PI / 2;
        rib.position.z = 0.15;
        pivot.add(rib);
      }
      const rim = new THREE.Mesh(new THREE.RingGeometry(R - 0.5, R + 0.4, 24, 1, A0, AL), this.glow(S.energy, 0.9));
      rim.material.side = THREE.DoubleSide;
      pivot.add(rim);
      w.userData.edgeMat = rim.material;
      tip.position.set(0, -13, 0); base.position.set(0, -4, 0);
    } else if (S.weapon === 'hammer') {
      // martelo de guerra com runas, núcleo-lanterna e raios
      const shaft = this.part(new THREE.CylinderGeometry(0.75, 0.85, 22, 8), T(0x3a2a22), w, [0, -7.5, 0], 0.2);
      for (let i = 0; i < 4; i++) this.part(new THREE.TorusGeometry(0.85, 0.22, 4, 10), T(0xb07a3a), w, [0, 1 - i * 1.3, 0], 0).rotation.x = Math.PI / 2;
      this.part(new THREE.OctahedronGeometry(1.3, 0), T(0xd8b04a), w, [0, 3.4, 0], 0.15);
      const hd = this.joint(w, 0, -19, 0);
      hd.rotation.z = Math.PI / 2;
      const steel = new THREE.MeshPhongMaterial({ color: 0x5a6070, specular: 0xaab0c0, shininess: 60 });
      this.part(new THREE.CylinderGeometry(3.8, 3.8, 12, 8), steel, hd, [0, 0, 0], 0.4);
      for (const s of [-1, 1]) {
        this.part(new THREE.CylinderGeometry(4.8, 4.4, 2.2, 8), T(0xd8b04a), hd, [0, s * 5.4, 0], 0.3);
        this.part(new THREE.CylinderGeometry(4.0, 4.8, 1, 8), steel, hd, [0, s * 6.9, 0], 0.25);
      }
      // faixa de runas que brilha
      const runeTex = this.canvasTex('runes', 256, 64, (c, W, H) => {
        c.fillStyle = '#100808'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#ffd040'; c.lineWidth = 4; c.shadowColor = '#ff8a2a'; c.shadowBlur = 8;
        for (let i = 0; i < 8; i++) {
          const x = 16 + i * 30;
          c.beginPath();
          const k = (i * 7) % 5;
          if (k === 0) { c.moveTo(x, 14); c.lineTo(x, 50); c.moveTo(x - 8, 24); c.lineTo(x + 8, 40); }
          else if (k === 1) { c.moveTo(x - 8, 14); c.lineTo(x + 8, 32); c.lineTo(x - 8, 50); }
          else if (k === 2) { c.moveTo(x, 14); c.lineTo(x, 50); c.moveTo(x, 22); c.lineTo(x + 9, 30); c.lineTo(x, 38); }
          else if (k === 3) { c.moveTo(x - 9, 50); c.lineTo(x, 14); c.lineTo(x + 9, 50); c.moveTo(x - 5, 36); c.lineTo(x + 5, 36); }
          else { c.moveTo(x - 8, 14); c.lineTo(x + 8, 50); c.moveTo(x + 8, 14); c.lineTo(x - 8, 50); }
          c.stroke();
        }
      });
      runeTex.wrapS = THREE.RepeatWrapping;
      const runeMat = new THREE.MeshBasicMaterial({ map: runeTex, color: 0xffffff });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(3.95, 3.95, 3.2, 16, 1, true), runeMat);
      hd.add(band);
      glowMats.push(steel);
      // núcleo-lanterna (janelas na frente e atrás)
      for (const s of [-1, 1]) {
        const core = new THREE.Mesh(new THREE.CircleGeometry(2.2, 12), this.glow(0xffb040, 0.95));
        core.position.set(0, 2.6, s * 3.9); core.rotation.y = s < 0 ? Math.PI : 0;
        hd.add(core);
      }
      // espigão no topo
      this.part(new THREE.ConeGeometry(1.4, 5, 6), T(0xd8b04a), hd, [-4.6, 0, 0], 0.2).rotation.z = Math.PI / 2;
      // raios elétricos animados em volta da cabeça
      const bolts = [];
      for (let i = 0; i < 4; i++) bolts.push(this.bolt(w, i < 2 ? 0xfff6b0 : 0xffa030));
      w.userData.bolts = bolts;
      w.userData.runeMat = runeMat;
      w.userData.update = (t, power) => {
        runeMat.color.setScalar(0.75 + Math.sin(t * 0.2) * 0.25 + power * 0.4);
        bolts.forEach((b, i) => {
          if (t % 3 !== i % 3) return;
          const on = Math.random() < 0.35 + power * 0.6;
          b.mesh.visible = on;
          if (!on) return;
          const a = new THREE.Vector3((Math.random() - 0.5) * 12, -19 + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8);
          const len = 6 + power * 12;
          const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(len);
          b.set(a, a.clone().add(d), 0.35 + power * 0.25);
        });
      };
      tip.position.set(0, -19, 0); base.position.set(0, -14, 0);
    } else if (S.weapon === 'bow') {
      // arco recurvo: duas lâminas curvas + corda de energia
      this.part(new THREE.CylinderGeometry(0.7, 0.7, 3.4, 8), T(0x3a2418), w, [0, 0, 0], 0.2);
      const arm = new THREE.MeshPhongMaterial({ color: 0x6a3a1e, specular: 0xd8a040, shininess: 50, emissive: S.energy, emissiveIntensity: 0.1 });
      const bowG = this.joint(w, 0, 0, 0);
      bowG.rotation.y = Math.PI / 2;
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12 * 2 - 1; // -1..1
        pts.push(new THREE.Vector3(-3.4 * (1 - t * t) + 1.4 * Math.pow(Math.abs(t), 6), t * 13, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.55, 6), arm);
      bowG.add(limb);
      const ends = [pts[0], pts[12]];
      for (const e of ends) this.part(new THREE.SphereGeometry(0.75, 6, 4), T(S.trim), bowG, [e.x, e.y, 0], 0.1);
      const strMat = this.glow(S.energy, 0.9);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 26, 4), strMat);
      str.position.x = ends[0].x;
      bowG.add(str);
      glowMats.push(arm);
      w.userData.edgeMat = strMat;
      tip.position.set(0, -13, 0); base.position.set(0, 13, 0);
    } else if (S.weapon === 'spear') {
      // lança longa: haste com faixas, lâmina luminosa e borla
      const shaft = T(0x2a1a14);
      this.part(new THREE.CylinderGeometry(0.55, 0.6, 38, 8), shaft, w, [0, -8, 0], 0.2);
      for (let i = 0; i < 5; i++) this.part(new THREE.TorusGeometry(0.62, 0.18, 4, 8), T(S.trim), w, [0, 6 - i * 7.5, 0], 0).rotation.x = Math.PI / 2;
      this.part(new THREE.SphereGeometry(0.9, 8, 6), T(S.trim), w, [0, 11.2, 0], 0.1);
      const collar = this.part(new THREE.CylinderGeometry(1.0, 0.7, 2.2, 8), T(S.trim), w, [0, -27.6, 0], 0.15);
      collar.name = 'collar';
      const bladeMat = new THREE.MeshPhongMaterial({ color: 0xe8eef8, specular: 0xffffff, shininess: 120, emissive: S.energy, emissiveIntensity: 0.15 });
      const blade = this.part(new THREE.OctahedronGeometry(1, 0), bladeMat, w, [0, -33, 0], 0.15);
      blade.scale.set(1.9, 5.2, 0.45);
      blade.rotation.y = Math.PI / 2;
      const edgeMat = this.glow(S.energy, 0.75);
      const eg = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), edgeMat);
      eg.scale.set(2.5, 6, 0.6); eg.position.y = -33; eg.rotation.y = Math.PI / 2;
      w.add(eg);
      // borla vermelha
      for (let i = 0; i < 5; i++) {
        const t = this.part(new THREE.ConeGeometry(0.35, 3, 4), T(0xd8323a), w, [Math.cos(i * 1.26) * 0.6, -25, Math.sin(i * 1.26) * 0.6], 0);
        t.rotation.z = Math.PI + (i - 2) * 0.12;
      }
      glowMats.push(bladeMat);
      w.userData.edgeMat = edgeMat;
      tip.position.set(0, -38, 0); base.position.set(0, -27, 0);
    } else if (S.weapon === 'dagger') {
      this.dagger(S, w, glowMats);
      tip.position.set(0, -12, 0); base.position.set(0, -3, 0);
    } else if (S.weapon === 'fist') {
      this.gauntlet(S, w, glowMats);
      tip.position.set(0, -2.4, 1.6); base.position.set(0, 0.6, 0);
    } else if (S.weapon === 'staff') {
      // cajado de madeira clara com cristal de gelo flutuando
      this.part(new THREE.CylinderGeometry(0.5, 0.6, 30, 8), T(0xd8c8b0), w, [0, -6, 0], 0.2);
      for (let i = 0; i < 3; i++) this.part(new THREE.TorusGeometry(0.62, 0.18, 4, 8), T(0x8ab0d8), w, [0, 5 - i * 9, 0], 0).rotation.x = Math.PI / 2;
      const fork = this.joint(w, 0, -21, 0);
      for (const sx of [-1, 1]) { const f = this.part(new THREE.ConeGeometry(0.5, 4.5, 5), T(0xd8c8b0), fork, [sx * 1.0, -1.8, 0], 0.15); f.rotation.z = sx * 0.5 + Math.PI; }
      const crysMat = new THREE.MeshPhongMaterial({ color: 0xcff4ff, specular: 0xffffff, shininess: 100, emissive: S.energy, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 });
      const crys = this.part(new THREE.OctahedronGeometry(1.8, 0), crysMat, fork, [0, -5, 0], 0.15);
      crys.scale.set(1, 1.7, 1);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), this.glow(S.energy, 0.35));
      halo.position.y = -5; fork.add(halo);
      glowMats.push(crysMat);
      w.userData.edgeMat = halo.material;
      w.userData.update = (t, power) => { crys.rotation.y = t * 0.06; crys.position.y = -5 + Math.sin(t * 0.08) * 0.4; halo.scale.setScalar(0.8 + power * 0.5); };
      tip.position.set(0, -26, 0); base.position.set(0, -20, 0);
    } else if (S.weapon === 'scythe') {
      // foice: haste longa escura, lâmina curva luminosa no topo
      this.part(new THREE.CylinderGeometry(0.5, 0.55, 34, 8), T(0x2a1a30), w, [0, -8, 0], 0.2);
      for (let i = 0; i < 4; i++) this.part(new THREE.TorusGeometry(0.58, 0.16, 4, 8), T(S.trim), w, [0, 6 - i * 7, 0], 0).rotation.x = Math.PI / 2;
      this.part(new THREE.SphereGeometry(1.0, 8, 6), T(S.trim), w, [0, -25.5, 0], 0.15);
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.quadraticCurveTo(9, 3, 15, -5);
      sh.quadraticCurveTo(9, -0.5, 0, -2.2);
      sh.closePath();
      const bladeMat = new THREE.MeshPhongMaterial({ color: 0xe0e4f0, specular: 0xffffff, shininess: 120, emissive: S.energy, emissiveIntensity: 0.18, side: THREE.DoubleSide });
      const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), bladeMat);
      blade.rotation.set(0, -Math.PI / 2, Math.PI / 2);
      blade.position.set(0, -25, 0);
      w.add(blade);
      const edgeMat = this.glow(S.energy, 0.7);
      const eg = new THREE.Mesh(new THREE.ShapeGeometry(sh), edgeMat);
      eg.rotation.copy(blade.rotation); eg.position.copy(blade.position); eg.scale.setScalar(1.08);
      w.add(eg);
      glowMats.push(bladeMat);
      w.userData.edgeMat = edgeMat;
      tip.position.set(0, -27, 13); base.position.set(0, -25, 1);
    } else if (S.weapon === 'sword') {
      // espada larga sagrada: guarda dourada em cruz, lâmina reta com runa de luz
      this.part(new THREE.CylinderGeometry(0.62, 0.7, 5.2, 8), T(0x3a2a6a), w, [0, -0.4, 0], 0.2);
      this.part(new THREE.SphereGeometry(0.95, 8, 6), T(S.trim), w, [0, 2.4, 0], 0.15);
      const guard = this.part(new THREE.BoxGeometry(1.2, 1.1, 7), T(S.trim, { emissive: 0x403010, emissiveIntensity: 0.4 }), w, [0, -3.4, 0], 0.15);
      this.part(new THREE.OctahedronGeometry(0.9, 0), this.glow(0x5ab8ff, 0.9), w, [0, -3.4, 0.7], 0);
      const bladeMat = new THREE.MeshPhongMaterial({ color: 0xeef2fa, specular: 0xffffff, shininess: 120, emissive: S.energy, emissiveIntensity: 0.14 });
      const blade = this.part(new THREE.BoxGeometry(0.5, 20, 2.6), bladeMat, w, [0, -14, 0], 0.15);
      const pt = this.part(new THREE.ConeGeometry(1.84, 3, 4), bladeMat, w, [0, -25.5, 0], 0.15);
      pt.rotation.set(Math.PI, Math.PI / 4, 0); pt.scale.set(0.27, 1, 1);
      const edgeMat = this.glow(S.energy, 0.7);
      const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 16), edgeMat);
      rune.rotation.y = Math.PI / 2; rune.position.set(0.3, -13, 0);
      const rune2 = rune.clone(); rune2.position.x = -0.3; rune2.rotation.y = -Math.PI / 2;
      w.add(rune, rune2);
      glowMats.push(bladeMat);
      w.userData.edgeMat = edgeMat;
      tip.position.set(0, -26, 0); base.position.set(0, -6, 0);
    } else if (S.weapon === 'icesword' && G.Kit.scenes.w_icesword) {
      // espada de gelo importada (GLB): lâmina para baixo, cabo na mão
      const m = G.Kit.scenes.w_icesword.clone(true);
      const sc = 6.8;
      m.scale.setScalar(sc); m.rotation.set(Math.PI, Math.PI / 2, 0); m.position.y = -5.7;
      m.traverse((o) => { if (o.isMesh && o.name !== 'outline') { o.material = o.material.clone(); glowMats.push(o.material); } });
      w.add(m);
      const edgeMat = this.glow(0x8ae8ff, 0.5);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.05, 20, 5), edgeMat);
      core.position.y = -16; w.add(core);
      w.userData.edgeMat = edgeMat;
      tip.position.set(0, -27, 0); base.position.set(0, -6, 0);
    } else if (S.weapon === 'icesword') {
      S.weapon = 'katana'; w.parent.remove(w); return this.weapon(S, hand, key);
    } else if (S.weapon === 'club') {
      // kanabō: clava de ferro com cravos
      this.part(new THREE.CylinderGeometry(0.8, 0.9, 8, 8), T(0x3a2a22), w, [0, -1, 0], 0.2);
      const clubMat = new THREE.MeshPhongMaterial({ color: 0x3a3440, specular: 0x8080a0, shininess: 40 });
      const club = this.part(new THREE.CylinderGeometry(2.6, 1.2, 14, 8), clubMat, w, [0, -11.5, 0], 0.35);
      const stud = this.toon(0xd8c8a0);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + r * 0.5;
        const rad = 1.5 + r * 0.35;
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.4, 5), stud);
        c.position.set(Math.cos(a) * rad, -8 - r * 3.4, Math.sin(a) * rad);
        c.lookAt(c.position.clone().multiplyScalar(2).setY(c.position.y));
        c.rotateX(Math.PI / 2);
        w.add(c);
      }
      glowMats.push(clubMat);
      tip.position.set(0, -18, 0); base.position.set(0, -6, 0);
    }
    w.add(tip, base);
    w.userData.tip = tip;
    w.userData.base = base;
    w.userData.glowMats = glowMats;
    return w;
  },

  dagger(S, w, glowMats) {
    const T = (c, o) => this.toon(c, o);
    this.part(new THREE.CylinderGeometry(0.55, 0.6, 3.6, 8), T(0x1a1420), w, [0, 0.2, 0], 0.2);
    this.part(new THREE.TorusGeometry(0.9, 0.3, 4, 10), T(S.trim), w, [0, 2.6, 0], 0.1);
    this.part(new THREE.BoxGeometry(0.8, 0.6, 3.2), T(0x3a3448), w, [0, -1.9, 0], 0.15);
    const bladeMat = new THREE.MeshPhongMaterial({ color: 0xd8dcea, specular: 0xffffff, shininess: 120, emissive: S.energy, emissiveIntensity: 0.2 });
    const b = this.part(new THREE.ConeGeometry(1.0, 10, 4), bladeMat, w, [0, -7.2, 0], 0.15);
    b.rotation.set(Math.PI, Math.PI / 4, 0); b.scale.set(0.35, 1, 1);
    const eg = new THREE.Mesh(new THREE.ConeGeometry(1.25, 10.6, 4), this.glow(S.energy, 0.5));
    eg.rotation.copy(b.rotation); eg.scale.set(0.45, 1, 1.2); eg.position.copy(b.position);
    w.add(eg);
    glowMats.push(bladeMat);
    w.userData.edgeMat = eg.material;
  },
  gauntlet(S, w, glowMats) {
    const steel = new THREE.MeshPhongMaterial({ color: 0x5a5e6a, specular: 0xb0b4c0, shininess: 60, emissive: S.energy, emissiveIntensity: 0.06 });
    const g = this.part(new THREE.SphereGeometry(2.0, 10, 8), steel, w, [0, -0.6, 0.4], 0.3);
    g.scale.set(1.05, 1.15, 1.2);
    this.part(new THREE.CylinderGeometry(1.6, 1.9, 3.4, 10), steel, w, [0, 2.2, 0], 0.25);
    for (let i = -1; i <= 1; i++) {
      const sp = this.part(new THREE.ConeGeometry(0.4, 1.4, 5), this.toon(S.trim), w, [i * 0.9, -1.0, 2.6], 0);
      sp.rotation.x = Math.PI / 2;
    }
    const edge = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.22, 5, 16), this.glow(S.energy, 0.8));
    edge.position.y = 1.0; edge.rotation.x = Math.PI / 2; w.add(edge);
    glowMats.push(steel);
    w.userData.edgeMat = edge.material;
  },
  offhand(S, J) {
    const g = new THREE.Group();
    if (S.offhand === 'dagger') { J.lHand.add(g); this.dagger(S, g, []); g.rotation.x = -1.2; }
    else if (S.offhand === 'fist') { J.lHand.add(g); this.gauntlet(S, g, []); }
    else if (S.offhand === 'shield') {
      J.lEl.add(g);
      g.position.set(1.8, -3.2, 0.6);
      const face = this.part(new THREE.CylinderGeometry(4.4, 4.4, 0.8, 6), this.toon(0xe8ecf6), g, [0, 0, 0], 0.3);
      face.rotation.z = Math.PI / 2; face.scale.set(1, 1, 1.25);
      const rim = this.part(new THREE.TorusGeometry(4.4, 0.45, 5, 6), this.toon(S.trim), g, [0, 0, 0], 0);
      rim.rotation.y = Math.PI / 2; rim.scale.set(1.25, 1, 1);
      const cross = this.part(new THREE.BoxGeometry(0.3, 6, 1.2), this.toon(S.accent), g, [0.5, 0, 0], 0);
      const emb = this.part(new THREE.OctahedronGeometry(1.6, 0), this.glow(S.energy, 0.9), g, [0.75, 0.6, 0], 0);
      emb.scale.set(0.4, 1.3, 1);
      J.shield = g;
    }
    return g;
  },

  // raio: duas fitas cruzadas cujos pontos são refeitos a cada atualização
  bolt(parent, color) {
    const N = 9;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 4 * 3), 3));
    const idx = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < N - 1; i++) { const a = r * N * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    parent.add(mesh);
    return {
      mesh,
      set(a, b, w) {
        const pos = geo.attributes.position;
        const d = b.clone().sub(a);
        for (let i = 0; i < N; i++) {
          const t = i / (N - 1);
          const j = i === 0 || i === N - 1 ? 0 : 1;
          const p = a.clone().addScaledVector(d, t).add(new THREE.Vector3((Math.random() - 0.5) * 3 * j, (Math.random() - 0.5) * 3 * j, (Math.random() - 0.5) * 3 * j));
          const ww = w * (1 - Math.abs(t - 0.5));
          pos.setXYZ(i * 2, p.x - ww, p.y, p.z); pos.setXYZ(i * 2 + 1, p.x + ww, p.y, p.z);
          pos.setXYZ(N * 2 + i * 2, p.x, p.y, p.z - ww); pos.setXYZ(N * 2 + i * 2 + 1, p.x, p.y, p.z + ww);
        }
        pos.needsUpdate = true;
      },
    };
  },

  scarf(S, neck, key) {
    const segs = [];
    const mat = this.toon(S.accent, { side: THREE.DoubleSide });
    this.part(new THREE.TorusGeometry(2.0, 0.9, 6, 14), mat, neck, [0, 1.6, 0], 0.25).rotation.x = Math.PI / 2;
    const n = key === 'ren' ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const m = this.part(new THREE.BoxGeometry(2.4 - i * 0.18, 0.5, 3.2), mat, null, null, 0.2);
      segs.push({ mesh: m, pos: new THREE.Vector3(), vel: new THREE.Vector3() });
    }
    return { segs, anchor: neck, ready: false };
  },

  // Formas evoluídas: Liberação (nível 5) e Ascensão (nível 10).
  forms(S, J, key) {
    const f1 = [], f2 = [];
    const metal = new THREE.MeshPhongMaterial({ color: 0xd7e2ee, specular: 0xffffff, shininess: 80, emissive: S.energy, emissiveIntensity: 0.25 });
    for (const side of [-1, 1]) {
      const sh = side < 0 ? J.rSh : J.lSh;
      const big = this.ARMOR[key] ? 1.35 : 1;
      const pad = this.part(new THREE.SphereGeometry(2.6 * big, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal, sh, [side * 0.4 * (big - 1) * 3, 0.6 + (big - 1) * 4, 0], 0.25);
      pad.scale.set(1.15, 0.9, 1.1);
      const spike = this.part(new THREE.ConeGeometry(0.7, 3, 5), metal, pad, [side * 1.6, 1.4, 0], 0.15);
      spike.rotation.z = -side * 0.9;
      f1.push(pad);
    }
    // Ascensão: asas de energia, coroa e cabelo brilhando
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(10, 10, 24, 20);
    wingShape.quadraticCurveTo(18, 10, 23, 4);
    wingShape.quadraticCurveTo(14, 4, 19, -4);
    wingShape.quadraticCurveTo(10, 0, 13, -10);
    wingShape.quadraticCurveTo(6, -4, 0, 0);
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const wingMat = this.glow(S.energy, 0.55);
    wingMat.side = THREE.DoubleSide;
    const wings = [];
    for (const side of [-1, 1]) {
      const wg = new THREE.Mesh(wingGeo, wingMat);
      wg.scale.set(side * 0.85, 0.85, 0.85);
      wg.position.set(side * 1.5, 9, -3.4);
      wg.rotation.y = side * 0.5;
      J.torso.add(wg);
      wings.push(wg);
      f2.push(wg);
    }
    const crown = new THREE.Group();
    for (let i = -2; i <= 2; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.7, 4 - Math.abs(i) * 0.8, 5), this.glow(S.energy2, 0.85));
      c.position.set(i * 1.3, 0, 0); c.rotation.z = -i * 0.15;
      crown.add(c);
    }
    crown.position.set(0, J.headC + J.hr * 1.15, 0.8);
    J.head.add(crown);
    f2.push(crown);
    const aura = new THREE.Mesh(new THREE.SphereGeometry(J.hr * 1.25, 14, 10), this.glow(S.energy, 0.12));
    aura.position.y = J.headC;
    J.head.add(aura);
    f2.push(aura);
    return {
      set(level) {
        f1.forEach((m) => { m.visible = level >= 1; });
        f2.forEach((m) => { m.visible = level >= 2; });
        J.weapon.scale.setScalar(level >= 1 ? 1.12 : 1);
        for (const m of J.weapon.userData.glowMats) if (m.emissiveIntensity !== undefined) m.emissiveIntensity = level >= 2 ? 0.45 : level >= 1 ? 0.28 : 0.12;
        for (const m of J.hairMats || []) { m.emissive.setHex(level >= 2 ? S.energy : 0x000000); m.emissiveIntensity = level >= 2 ? 0.35 : 0; }
      },
      wings,
    };
  },

  // ------------------------------------------------------------ inimigos
  // Diabrete: diabinho com asas de morcego, chifres, rabo e rosto com cicatriz
  imp() {
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    const J = { root, body };
    const skin = this.toon(0x4a2a6a), belly = this.toon(0x8a5aa0), dark = this.toon(0x22142e), bone = this.toon(0xece4d4);
    const blob = this.part(new THREE.SphereGeometry(6.4, 22, 16), skin, body, [0, 7.4, 0], 0.5);
    blob.scale.set(1, 1.05, 0.95);
    this.part(new THREE.SphereGeometry(4.2, 14, 10), belly, body, [0, 5.6, 2.8], 0).scale.set(1, 1, 0.6);
    const tex = G.Faces.instance('face_imp', sphMap, G.FACE_STYLES.imp);
    const face = new THREE.Mesh(new THREE.SphereGeometry(6.48, 22, 14, Math.PI / 2 - SPH_A, SPH_A * 2, SPH_T0, SPH_T1 - SPH_T0),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, polygonOffset: true, polygonOffsetFactor: -2 }));
    face.position.copy(blob.position); face.scale.copy(blob.scale);
    body.add(face);
    J.face = { tex, cur: 0, set(i) { if (i !== this.cur) { this.cur = i; tex.offset.x = i / G.Faces.N; } } };
    for (const sx of [-1, 1]) {
      // chifres curvos
      let prev = this.joint(body, sx * 3.4, 12.2, 0.5);
      prev.rotation.z = -sx * 0.5;
      for (let i = 0; i < 3; i++) {
        const seg = this.joint(prev, 0, i ? 1.5 : 0, 0);
        seg.rotation.z = sx * 0.35;
        this.part(i === 2 ? new THREE.ConeGeometry(0.7 - i * 0.15, 2.2, 6) : new THREE.CylinderGeometry(0.65 - i * 0.18, 0.8 - i * 0.18, 1.7, 6), bone, seg, [0, 0.8, 0], 0.2);
        prev = seg;
      }
      // pés com garras e bracinhos
      const ft = this.part(new THREE.SphereGeometry(1.8, 10, 8), dark, body, [sx * 2.8, 0.9, 1], 0.3);
      ft.scale.set(1, 0.6, 1.4);
      const arm = this.joint(body, sx * 5.6, 7, 1);
      this.limb(arm, 0.9, 0.7, 3.2, skin, 6, 0.25).rotation.z = sx * 0.6;
      // asas de morcego
      const wj = this.joint(body, sx * 3.5, 10, -4.5);
      const shp = new THREE.Shape();
      shp.moveTo(0, 0); shp.lineTo(4, 6); shp.lineTo(11, 7); shp.quadraticCurveTo(9, 4, 10, 1);
      shp.quadraticCurveTo(7, 2, 7, -1); shp.quadraticCurveTo(4, 0, 4, -3); shp.closePath();
      const wing = new THREE.Mesh(new THREE.ShapeGeometry(shp), this.toon(0x5a2a5a, { side: THREE.DoubleSide }));
      wing.scale.set(sx, 1, 1);
      wj.add(wing);
      wj.rotation.y = sx * 0.6;
      (J.wings = J.wings || []).push(wj);
    }
    // rabo com ponta de espada
    let prev = this.joint(body, 0, 4, -5.5);
    for (let i = 0; i < 4; i++) {
      const seg = this.joint(prev, 0, i ? 0 : 0, i ? -1.8 : 0);
      seg.rotation.x = 0.35;
      this.part(new THREE.SphereGeometry(0.6, 6, 4), skin, seg, [0, 0, -0.9], 0.2);
      prev = seg;
    }
    const spade = this.part(new THREE.ConeGeometry(1.2, 2.4, 4), this.toon(0xd83a5a), prev, [0, 0.5, -2.2], 0.2);
    spade.rotation.x = -1.2;
    J.blob = blob;
    return J;
  },
  // Lanterna-fantasma: lanterna de papel com rosto pintado, chama e cauda espectral
  wisp() {
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    const J = { root, body };
    const tex = G.Faces.instance('face_wisp', (phi, hy) => [(phi + Math.PI / 2) / Math.PI * G.Faces.F, (0.5 - hy * 0.5) * G.Faces.F],
      { eyeX: 0.55, eyeY: 0.25, eyeW: 22, eyeH: 26, iris: '#ff8a2a', sclera: '#2a1408', slit: true, irisW: 0.5, noseY: 5, mouthY: -0.35, mouthW: 40, fangs: true, grin: true, alwaysAngry: true, browW: 5,
        scars: [[0.25, 0.75, 0.75, -0.05, '#7a2a10']], ink: '#2a1008' });
    // fundo de papel aceso
    const paper = G.Models.canvasTex('wisp_paper', 512, 256, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#ff9a3a'); g.addColorStop(0.5, '#ffe0a0'); g.addColorStop(1, '#ff8a2a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(120,40,10,0.35)'; c.lineWidth = 3;
      for (let y = 16; y < H; y += 26) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    });
    const prof = [[3.2, -5.2], [4.6, -4], [5.4, -2], [5.6, 0], [5.4, 2], [4.6, 4], [3.2, 5.2]];
    const lan = this.lathe(prof, new THREE.MeshBasicMaterial({ map: paper }), body, [0, 9, 0], 20, 0.45);
    const faceMesh = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, y]) => V2(x * 1.015, y)), 24, -Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04 }));
    faceMesh.rotation.y = 0;
    tex.repeat.set(1 / G.Faces.N, 1);
    lan.add(faceMesh);
    J.face = { tex, cur: 0, set(i) { if (i !== this.cur) { this.cur = i; tex.offset.x = i / G.Faces.N; } } };
    const lac = this.toon(0x1a1018);
    this.part(new THREE.CylinderGeometry(3.6, 3.4, 1.4, 12), lac, body, [0, 14.6, 0], 0.3);
    this.part(new THREE.CylinderGeometry(3.4, 3.6, 1.4, 12), lac, body, [0, 3.4, 0], 0.3);
    this.part(new THREE.TorusGeometry(1.2, 0.3, 4, 10), lac, body, [0, 16, 0], 0.15);
    // borlas
    for (const sx of [-1, 1]) {
      const ts = this.part(new THREE.ConeGeometry(0.6, 3.5, 6), this.toon(0xd83a3a), body, [sx * 2.4, 1, 0], 0.15);
      ts.rotation.x = Math.PI;
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 10), this.glow(0xffa03a, 0.9));
    flame.position.set(0, 20.5, 0);
    body.add(flame);
    const core = new THREE.Mesh(new THREE.SphereGeometry(2.0, 10, 8), this.glow(0xfff0a0, 1));
    core.position.set(0, 18, 0);
    body.add(core);
    // cauda espectral
    const tail = new THREE.Mesh(new THREE.ConeGeometry(3, 10, 10, 1, true), this.glow(0xff7a3a, 0.35));
    tail.rotation.x = Math.PI; tail.position.y = -3;
    tail.material.side = THREE.DoubleSide;
    body.add(tail);
    J.flame = flame; J.lan = lan; J.tail = tail;
    return J;
  },
  // Carapaça do Véu: fera blindada com cicatrizes, cristais e núcleo brilhante
  boss() {
    const root = new THREE.Group();
    const body = this.joint(root, 0, 0, 0);
    const J = { root, body };
    const skin = this.toon(0xa83a64), dark = this.toon(0x6a2044), bone = this.toon(0xece4d4);
    const armor = new THREE.MeshPhongMaterial({ color: 0x3a2a48, specular: 0xa080c0, shininess: 50 });
    const torso = J.torso = this.joint(body, 0, 34, 0);
    const trunk = this.part(new THREE.SphereGeometry(30, 28, 18), skin, torso, [0, 0, 0], 1.2);
    trunk.scale.set(1.5, 0.75, 0.85);
    this.part(new THREE.SphereGeometry(26, 20, 12), this.toon(0xd86a9a), torso, [-4, -7, 0], 0).scale.set(1.35, 0.52, 0.82);
    // placas de armadura nas costas
    for (let i = 0; i < 5; i++) {
      const p = this.part(new THREE.CylinderGeometry(24 - Math.abs(i - 2) * 3, 24 - Math.abs(i - 2) * 3, 9, 16, 1, true, -1.3, 2.6), armor, torso, [-30 + i * 14, 4, 0], 0.8);
      p.rotation.set(0, Math.PI / 2, Math.PI / 2);
      p.material = armor;
      p.scale.set(0.8, 1, 0.9);
    }
    // cristais nas costas (brilham com o bloom)
    J.crystals = [];
    const crysMat = new THREE.MeshPhongMaterial({ color: 0xff7ac8, emissive: 0xc0306a, emissiveIntensity: 1.1, shininess: 100, flatShading: true });
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(4.5 - Math.abs(i - 2) * 0.8, 0), crysMat);
      c.scale.set(0.7, 2.6, 0.7);
      c.position.set(-28 + i * 13, 26 - Math.abs(i - 2) * 3, 0);
      c.rotation.z = 0.2 - i * 0.08;
      torso.add(c);
      J.crystals.push(c);
    }
    J.crysMat = crysMat;
    // cabeça: crânio com cicatrizes e olhos brilhantes
    const neck = J.neck = this.joint(torso, 40, 4, 0);
    this.part(new THREE.CylinderGeometry(9, 12, 14, 12), dark, neck, [-4, 0, 0], 0.8).rotation.z = Math.PI / 2;
    const head = J.head = this.joint(neck, 0, 0, 0);
    const skullTex = this.canvasTex('boss_skull', 256, 128, (c, W, H) => {
      c.fillStyle = '#ece4d4'; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(160,140,120,0.35)';
      for (let i = 0; i < 40; i++) { c.beginPath(); c.arc((i * 53) % W, (i * 31) % H, 3 + (i % 5), 0, Math.PI * 2); c.fill(); }
      // cortes profundos
      const cut = (x1, y1, x2, y2) => {
        c.strokeStyle = '#6a1a2a'; c.lineWidth = 7; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        c.strokeStyle = '#ff4a6a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      };
      cut(60, 10, 110, 110); cut(80, 8, 130, 100); cut(170, 20, 210, 90);
    });
    const skull = this.part(new THREE.SphereGeometry(13, 18, 12), this.toon(0xffffff, { map: skullTex }), head, [12, 4, 0], 1);
    skull.scale.set(1.35, 0.85, 0.95);
    const snout = this.part(new THREE.BoxGeometry(14, 8, 15), this.toon(0xffffff, { map: skullTex }), head, [24, 1, 0], 0.8);
    snout.rotation.z = -0.1;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe14a });
    const eyeGlow = this.glow(0xff8a2a, 0.6);
    J.eyes = [];
    for (const sz of [-1, 1]) {
      const sock = this.part(new THREE.SphereGeometry(3.4, 10, 8), this.toon(0x1a0a10), head, [18, 8, sz * 9.5], 0);
      sock.scale.set(1, 0.7, 0.6);
      const e = new THREE.Mesh(new THREE.SphereGeometry(2.0, 10, 8), eyeMat); e.position.set(19.5, 8, sz * 10.4); head.add(e);
      const eg = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 8), eyeGlow); eg.position.copy(e.position); head.add(eg);
      J.eyes.push(eg);
      // chifres grandes curvados para trás
      let prev = this.joint(head, 6, 13, sz * 8);
      prev.rotation.set(sz * 0.5, 0, 0.9);
      for (let i = 0; i < 4; i++) {
        const seg = this.joint(prev, 0, i ? 5 : 0, 0);
        seg.rotation.z = 0.28;
        this.part(i === 3 ? new THREE.ConeGeometry(2.6 - i * 0.5, 7, 7) : new THREE.CylinderGeometry(2.6 - i * 0.55, 3.2 - i * 0.55, 5.4, 7), bone, seg, [0, 2.6, 0], 0.5);
        prev = seg;
      }
    }
    const jaw = J.jaw = this.joint(head, 4, -3, 0);
    this.part(new THREE.BoxGeometry(24, 5, 16), this.toon(0xb0a690), jaw, [12, -3, 0], 0.8);
    for (let i = 0; i < 6; i++) {
      for (const sz of [-1, 1]) {
        const t = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.4, 5), this.toon(0xffffff));
        t.position.set(5 + i * 3.6, 1.6, sz * 6.6); jaw.add(t);
        const u = t.clone(); u.rotation.x = Math.PI; u.position.set(16 + i * 2.2, -1.5, sz * 6.6); head.add(u);
      }
    }
    // brilho na garganta
    const throat = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), this.glow(0xff6a2a, 0.5));
    throat.position.set(14, -2, 0); jaw.add(throat);
    J.throat = throat;
    // patas blindadas com garras
    J.legs = [];
    for (const [x, z] of [[-26, -15], [-26, 15], [24, -15], [24, 15]]) {
      const hip = this.joint(torso, x, -10, z);
      this.part(new THREE.CylinderGeometry(7, 5, 18, 10), z < 0 ? dark : skin, hip, [0, -8, 0], 0.8);
      this.part(new THREE.SphereGeometry(7.5, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), armor, hip, [0, -1, 0], 0.6);
      const knee = this.joint(hip, 0, -16, 0);
      this.part(new THREE.CylinderGeometry(5, 4.4, 10, 10), z < 0 ? dark : skin, knee, [0, -5, 0], 0.8);
      for (let k = -1; k <= 1; k++) {
        const cl = this.part(new THREE.ConeGeometry(1.4, 5, 5), bone, knee, [5, -11, k * 2.8], 0.4);
        cl.rotation.z = -Math.PI / 2 - 0.4;
      }
      J.legs.push({ hip, knee, front: x > 0 });
    }
    const tail = J.tail = this.joint(torso, -44, 2, 0);
    let prev = tail;
    for (let i = 0; i < 5; i++) {
      const seg = this.joint(prev, -7, 0, 0);
      this.part(new THREE.SphereGeometry(5.5 - i * 0.9, 10, 8), i % 2 ? skin : armor, seg, [0, 0, 0], 0.6);
      prev = seg;
      J['tail' + i] = seg;
    }
    const club = new THREE.Mesh(new THREE.OctahedronGeometry(4, 0), crysMat);
    club.scale.set(1.6, 1, 1); club.position.x = -5;
    prev.add(club);
    return J;
  },

  build(kind) {
    if (kind.startsWith('sk_')) return G.Kit.character(kind);
    if (kind.startsWith('q_')) return G.Kit.monster(kind);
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

// cabelo balançando: mola que segue a velocidade (corre -> joga para trás, pulo -> sobe/desce)
const _sq = new THREE.Quaternion(), _se = new THREE.Euler();
G.hairSway = function (J, vx, vy, face, t, running) {
  if (!J.hairLocks || !J.hairLocks.length) return;
  const S = J.sw;
  const fwd = vx * (face || 1);
  const bob = running ? Math.sin(t * 0.45) * 0.09 : Math.sin(t * 0.05) * 0.025;
  const tx = G.clamp(fwd * 0.16 - vy * 0.035, -0.45, 0.6) + bob;
  S.v += (tx - S.x) * 0.16; S.v *= 0.74; S.x += S.v;
  S.z = (running ? Math.sin(t * 0.225) * 0.07 : Math.sin(t * 0.03) * 0.03) - S.v * 0.3;
  for (const L of J.hairLocks) {
    _se.set(S.x * L.w, 0, S.z * L.w);
    L.m.quaternion.copy(_sq.setFromEuler(_se)).multiply(L.q);
  }
};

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
  // golpes direcionais
  uppercut: [K(0, { hy: -4, trx: 30, try: 20, rs: 40, rsz: -10, re: -30, wrx: -80, ls: 20, le: -40, lt: -70, lk: 90, rt: 40, rk: 70 }),
    K(0.35, { hy: 1, trx: -10, try: -10, rs: -150, re: -10, wrx: 0, ls: -40, le: -30, lt: -20, lk: 20, rt: 10, rk: 10 }),
    K(1, { hy: 2, trx: -20, try: -20, rs: -205, re: 0, wrx: 20, ls: -60, le: -30, lt: -5, lk: 10, rt: 5, rk: 30 })],
  sweep: [K(0, { hy: -5, trx: 25, try: 30, rs: -60, re: -20, wrx: -40, ls: 20, le: -40, lt: -80, lk: 110, rt: 50, rk: 40 }),
    K(0.4, { hy: -7, trx: 35, try: -20, rs: 30, rsz: -30, re: 0, wrx: -100, ls: 40, le: -20, lt: -95, lk: 125, rt: 80, rk: 0 }),
    K(1, { hy: -7, trx: 35, try: -25, rs: 40, rsz: -30, re: 0, wrx: -105, ls: 40, le: -20, lt: -95, lk: 125, rt: 80, rk: 0 })],
  meteor: [K(0, { trx: -20, rs: -200, re: -20, wrx: 30, ls: -150, lt: -60, lk: 90, rt: -50, rk: 90 }),
    K(0.3, { trx: 45, rs: -20, re: 0, wrx: -95, ls: -20, le: -20, lt: -80, lk: 100, rt: -60, rk: 100 }),
    K(1, { trx: 50, rs: -10, re: 0, wrx: -100, ls: -10, le: -20, lt: -80, lk: 100, rt: -60, rk: 100 })],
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
  J.hips.position.y = (J.hipY || 11) + P.hy;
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
