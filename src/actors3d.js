// Ronin do Véu — liga a lógica 2D aos modelos 3D (models.js) e aos efeitos
// (vfx.js). Substitui o desenho das entidades por personagens 3D animados,
// projéteis 3D, fumaça, rastros de arma e o dragão do Despertar.
'use strict';

(function () {
  const V3 = THREE.Vector3;
  const R3 = G.R3;
  const hex = (c) => (typeof c === 'number' ? c : new THREE.Color(String(c).replace(/rgba?\(([^)]+)\)/, (m, a) => `rgb(${a.split(',').slice(0, 3).join(',')})`)).getHex());
  const specOf = (key) => G.Models.HERO_SPECS[key] || G.Models.HERO_SPECS.ren;
  const heroColor = () => (G.scene && G.scene.player ? specOf(G.scene.player.key) : specOf('ren'));

  // Evolução: Liberação no nível 5, Ascensão no nível 10.
  G.FORMS = ['Base', 'Liberação', 'Ascensão'];
  G.formOf = (key) => { const lv = (G.state.heroes[key] || { lv: 1 }).lv; return lv >= 10 ? 2 : lv >= 5 ? 1 : 0; };

  // ------------------------------------------------------------ views 3D
  R3.dropView = function (v) {
    if (v.J) {
      this.dyn.remove(v.J.root);
      if (v.J.scarf) v.J.scarf.segs.forEach((s) => this.dyn.remove(s.mesh));
      if (v.J.kit) { v.J.mixer.stopAllAction(); v.J.root.traverse((o) => { if (o.material && o.material.name === 'kit') o.material.dispose(); }); return; }
      v.J.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material !== G.Models.outline && o.material.dispose) o.material.dispose();
      });
    } else if (v.obj) {
      G.VFX.dispose(v.obj);
    } else {
      this.dyn.remove(v.mesh); v.tex.dispose(); v.mat.dispose();
    }
  };
  R3.end = function () {
    for (const [owner, v] of this.views) {
      if (!this.touched.has(owner)) { this.dropView(v); this.views.delete(owner); }
    }
    for (const k of Object.keys(this.pool)) this.pool[k].forEach((m, i) => { m.visible = i < this.used[k]; });
    if (this.shake > 0) this.shake--;
    G.VFX.update();
    this.updateCamera();
    const cx = this.camX + G.W / 2;
    this.moon.position.set(cx - 200, 400, 300);
    this.moon.target.position.set(cx, 0, 0);
    this.rim.target.position.set(cx, 40, 0);
    if (G.Ambient) G.Ambient.update(this);
    this.composer.render();
  };
  R3.clearSprites = function () {
    for (const v of this.views.values()) this.dropView(v);
    this.views.clear();
    this.heroLight.intensity = 0;
    G.VFX.clear();
  };
  const setStage0 = R3.setStage;
  R3.setStage = function (key, length, terrain) {
    if (this.stage !== key || this.length !== length) G.VFX.clear();
    return setStage0.call(this, key, length, terrain);
  };

  // Personagem 3D: cria uma vez por dono e reaproveita a cada quadro.
  R3.model = function (owner, kind, o) {
    let v = this.views.get(owner);
    if (!v || v.kind !== kind) {
      if (v) this.dropView(v);
      const J = G.Models.build(kind);
      J.mats = [];
      J.root.traverse((m) => {
        if (m.isMesh && m.name !== 'outline' && m.material !== G.Models.outline && !m.material.transparent) m.castShadow = true;
        if (m.material && m.material.isMeshToonMaterial) {
          m.material.userData.e0 = m.material.emissive.getHex();
          m.material.userData.ei0 = m.material.emissiveIntensity;
          J.mats.push(m.material);
        }
      });
      if (J.forms) J.forms.set(0);
      this.dyn.add(J.root);
      if (J.scarf) J.scarf.segs.forEach((s) => this.dyn.add(s.mesh));
      v = { kind, J, yaw: o.face > 0 ? o.yawR : o.yawL, fx: '' };
      this.views.set(owner, v);
    }
    this.touched.add(owner);
    const J = v.J;
    J.root.visible = !o.hidden;
    J.root.position.set(o.x, G.GROUND - o.y, o.z || 0);
    J.root.scale.setScalar(o.scale || 1);
    const target = o.face > 0 ? o.yawR : o.yawL;
    let d = target - v.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    v.yaw += d * 0.35;
    J.root.rotation.y = v.yaw;
    // brilho de dano / lentidão / despertar
    const fx = o.flash ? 'f' : o.tint ? 't' + o.tint : o.glow ? 'g' + o.glow : '';
    if (fx !== v.fx) {
      v.fx = fx;
      for (const m of J.mats) {
        if (o.flash) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 0.9; }
        else if (o.tint) { m.emissive.setHex(o.tint); m.emissiveIntensity = 0.45; }
        else if (o.glow) { m.emissive.setHex(o.glow); m.emissiveIntensity = 0.16; }
        else { m.emissive.setHex(m.userData.e0); m.emissiveIntensity = m.userData.ei0; }
      }
    }
    return v;
  };

  const _a = new V3(), _b = new V3();
  R3.scarf = function (J, face, hidden) {
    const S = J.scarf;
    J.neck.localToWorld(_a.set(0, 1.3, -2.2));
    let prev = _a.clone();
    S.segs.forEach((s, i) => {
      s.mesh.visible = !hidden;
      if (!S.ready) s.pos.copy(_a).add(_b.set(-face * (i + 1) * 2.6, 0, 0));
      s.pos.y -= 0.32;
      s.pos.x -= face * 0.22 + Math.sin(performance.now() / 160 + i) * 0.06;
      const dv = _b.copy(s.pos).sub(prev);
      const L = dv.length() || 1;
      s.pos.copy(prev).add(dv.multiplyScalar(2.6 / L));
      s.mesh.position.copy(s.pos);
      s.mesh.lookAt(prev);
      prev = s.pos;
    });
    S.ready = true;
  };

  const HUMAN_YAW = { yawR: Math.PI / 2 - 0.6, yawL: -Math.PI / 2 + 0.6, scale: 1.22 };
  // heróis ficam mais de 3/4 de frente e viram a cabeça para a câmera (rosto legível)
  const HERO_YAW = { yawR: Math.PI / 2 - 0.78, yawL: -Math.PI / 2 + 0.78, scale: 1.22 };
  G.HERO_YAW = HERO_YAW;
  G.lookCam = (J, face, amt = 0.42) => { if (J.head) J.head.rotation.y = -Math.sign(face || 1) * amt; };
  const progOf = (anim) => {
    const a = anim.meta.anims[anim.name];
    if (!a) return 0;
    return anim.t / a.n;
  };
  const loops = (anim) => {
    const a = anim.meta.anims[anim.name];
    return anim.loop !== undefined ? anim.loop : a && a.loop;
  };

  // expressão do rosto + piscar
  const exprOf = (state, t, extra) => {
    if (extra) return extra;
    if ((t + 37) % 190 < 7) return 1;
    return 0;
  };
  const ATTACK_STATES = ['atk', 'airatk', 'spup', 'spdown', 'spdive', 'dash', 'tech', 'launch', 'sweep', 'airup', 'meteor'];

  // ----------------------------------------------------------- efeitos
  G.FX = class {
    constructor(sheet, x, y, opt = {}) {
      this.dead = true; // o efeito vive no sistema de partículas 3D
      const V = G.VFX;
      const pl = G.scene && G.scene.player;
      const S = heroColor();
      if (sheet === 'spark') V.hit(x, y, S.energy, Math.random() < 0.25);
      else if (sheet === 'dust') V.dust(x, y);
      else if (sheet === 'slash') {
        const n = pl ? pl.combo : 0;
        const dir = opt.flip ? -1 : 1;
        const air = pl && pl.state === 'airatk';
        const cfg = air ? { r: 36, start: -1.6, len: 3.4, tilt: 0 } : [
          { r: 34, start: -0.7, len: 2.1, tilt: -0.5 },
          { r: 34, start: -1.0, len: 2.2, tilt: 0.7 },
          { r: 44, start: -1.5, len: 3.0, tilt: -0.1 },
        ][n] || {};
        V.slash(x - dir * 14, y + 4, dir, S.energy, cfg);
        if (n === 2 || air) V.energySmoke(x, y + 6, S.energy, 3, 7);
        V.sparks(x + dir * 6, y, S.energy2, 3, 2);
      }
    }
    update() {}
    draw() {}
  };
  G.Ring = class {
    constructor(x, y, color, max) { this.dead = true; G.VFX.ring(x, y, hex(color), max || 40, 'h'); G.VFX.dust(x, y); }
    update() {}
    draw() {}
  };
  G.Pillar = class {
    constructor(x, color, life, w) {
      this.dead = true;
      const c = hex(color);
      G.VFX.pillar(x, c, life || 30, w || 18);
      G.VFX.energySmoke(x, G.GROUND, c, 6, 10);
      G.VFX.smoke(x, G.GROUND, 0x6a6080, 3, 9);
    }
    update() {}
    draw() {}
  };

  // ------------------------------------------------------- coletáveis 3D
  const PICKUP = {
    coin() {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 1, 14), G.Models.toon(0xf2c040, { emissive: 0x7a5010, emissiveIntensity: 0.6 })));
      g.children[0].rotation.x = Math.PI / 2;
      g.add(new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), G.Models.glow(0xffd040, 0.25)));
      return g;
    },
    orb() {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(4.6, 10, 8), G.Models.glow(0x5ac8ff, 0.5)));
      return g;
    },
    heart() {
      const g = new THREE.Group();
      const m = G.Models.toon(0xff4a6a, { emissive: 0x801020, emissiveIntensity: 0.6 });
      for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), m); s.position.set(sx * 1.7, 1, 0); g.add(s); }
      const c = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.6, 12), m); c.rotation.z = Math.PI; c.position.y = -1.6; g.add(c);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6), G.Models.glow(0xff6a8a, 0.2)));
      return g;
    },
  };
  R3.obj = function (owner, make) {
    let v = this.views.get(owner);
    if (!v) { v = { obj: make() }; G.VFX.group.add(v.obj); this.views.set(owner, v); }
    this.touched.add(owner);
    return v.obj;
  };
  G.Pickup.prototype.draw = function (ctx, R) {
    const o = R.obj(this, PICKUP[this.kind] || PICKUP.coin);
    o.visible = !(this.t > 600 && this.t % 8 < 4);
    o.position.set(this.x, G.GROUND - this.y + 4 + Math.sin(this.t * 0.12) * 1.2, 6);
    o.rotation.y = this.t * 0.12;
    R.shadow(this.x, 3, 6);
    if (this.t % 12 === 0) G.VFX.embers(this.x, this.y - 2, this.kind === 'coin' ? 0xffd040 : this.kind === 'orb' ? 0x5ac8ff : 0xff6a8a, 1);
  };

  // -------------------------------------------------------- projéteis 3D
  G.Shot.prototype.draw = function (ctx, R) {
    const V = G.VFX;
    const fade = Math.min(1, this.life / 12);
    if (this.owner === 'player' && !this.col) {
      const S = heroColor();
      this.col = this.color ? 0x5aa8ff : S.energy;
      this.col2 = S.energy2;
      this.mika = G.scene.player.key === 'mika';
    }
    if (this.kind === 'ice') {
      // cristal de gelo girando com halo e neve
      const k = this.huge ? 2.6 : this.big ? 1.6 : 1;
      const o = R.obj(this, () => {
        const g = new THREE.Group();
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(2.2 * k, 0), new THREE.MeshPhongMaterial({ color: 0xdff8ff, emissive: 0x3ab0ff, emissiveIntensity: 0.6, specular: 0xffffff, shininess: 100 }));
        c.scale.set(1.7, 0.8, 0.8); g.add(c);
        g.add(new THREE.Mesh(new THREE.SphereGeometry(4 * k, 8, 6), G.Models.glow(this.col || 0x6ad8ff, 0.4)));
        return g;
      });
      o.position.set(this.x, G.GROUND - this.y, 7);
      o.rotation.z = Math.atan2(-this.vy, this.vx);
      o.children[0].rotation.x = this.life * 0.3;
      if (this.life % 2 === 0) V.particle({ tex: 'smoke', additive: true, color: 0xcff4ff, pos: new V3(this.x, G.GROUND - this.y, 7), vel: new V3(-this.vx * 0.2, G.rand(-0.3, 0.3), 0), life: 16, size: 4 * k, size1: 1, alpha: 0.7 });
    } else if (this.kind === 'arrow') {
      // flecha de energia: haste, ponta luminosa e rastro
      const c = this.col || 0xffb030;
      const k = this.big ? 2 : 1;
      const o = R.obj(this, () => {
        const g = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * k, 0.28 * k, 13 * k, 5), G.Models.toon(0xe8dcc0));
        shaft.rotation.z = Math.PI / 2; g.add(shaft);
        const head = new THREE.Mesh(new THREE.ConeGeometry(1.2 * k, 3.4 * k, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        head.rotation.z = -Math.PI / 2; head.position.x = 7.6 * k; g.add(head);
        const aura = new THREE.Mesh(new THREE.SphereGeometry(3.2 * k, 8, 6), G.Models.glow(c, 0.55));
        aura.scale.set(2.6, 0.7, 0.7); aura.position.x = 3 * k; g.add(aura);
        for (const sy of [-1, 1]) {
          const f = new THREE.Mesh(new THREE.ConeGeometry(1.1 * k, 2.6 * k, 3), G.Models.glow(c, 0.9));
          f.position.set(-6 * k, sy * 0.9 * k, 0); f.rotation.z = Math.PI / 2 + sy * 0.6; g.add(f);
        }
        return g;
      });
      o.position.set(this.x, G.GROUND - this.y, 7);
      o.rotation.z = Math.atan2(-this.vy, this.vx);
      V.particle({ tex: 'streak', color: c, pos: new V3(this.x - Math.sign(this.vx || 1) * 6 * k, G.GROUND - this.y, 7), life: 8, size: 10 * k, size1: 2, rot: o.rotation.z, additive: true });
      if (this.big && this.life % 2 === 0) V.energySmoke(this.x, this.y + 4, c, 1, 8);
    } else if (this.sheet === 'slash') {
      const o = R.obj(this, () => {
        const c = this.mika && this.vy > 0 ? this.col2 : this.col;
        const m = V.crescentMesh(c, Math.max(this.w, this.h) * 1.15);
        m.userData.c = c;
        return m;
      });
      o.position.set(this.x - Math.sign(this.vx) * this.w * 0.35, G.GROUND - this.y, 8);
      o.scale.set(Math.sign(this.vx || 1), 1, 1);
      if (this.mika) o.rotation.z = Math.sin(this.life * 0.5) * 0.3;
      o.traverse((m) => { if (m.material) m.material.opacity = fade; });
      if (this.life % 2 === 0) V.energySmoke(this.x - Math.sign(this.vx) * 6, this.y + 4, o.userData.c, 1, 7);
    } else if (this.sheet === 'fireball') {
      const o = R.obj(this, () => V.orbMesh(this.owner === 'enemy' ? 0xff5a2a : this.col, 3));
      o.position.set(this.x, G.GROUND - this.y, 6);
      if (this.life % 3 === 0) {
        V.smoke(this.x, this.y, 0x4a3050, 1, 5, 4);
        V.embers(this.x, this.y, 0xff8a3a, 1);
      }
    } else if (this.sheet === 'dust') {
      // tremor: espinhos de pedra e fogo saindo do chão
      R.obj(this, () => new THREE.Group());
      if (this.owner === 'player') {
        if (!this.sp) { this.sp = true; V.spikes(this.x, this.col); V.energySmoke(this.x, G.GROUND, this.col, 2, 9); }
      } else if (this.life % 6 === 0) V.spikes(this.x, 0xe070a0);
    } else if (this.sheet === 'coin') {
      const o = R.obj(this, () => V.orbMesh(0xffd040, 2.6));
      o.position.set(this.x, G.GROUND - this.y, 6);
      V.particle({ tex: 'streak', color: 0xffe98a, pos: new V3(this.x, G.GROUND - this.y + 4, 6), life: 10, size: 8, size1: 2, rot: Math.PI / 2 });
    } else if (this.color) {
      // onda: parede de água translúcida com espuma
      const o = R.obj(this, () => {
        const g = new THREE.Group();
        const wave = new THREE.Mesh(new THREE.CylinderGeometry(this.h * 0.7, this.h * 0.7, 40, 18, 1, true, 0, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0x3a88ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        wave.rotation.x = Math.PI / 2;
        g.add(wave);
        return g;
      });
      o.position.set(this.x, G.GROUND - this.y - this.h / 2, 0);
      o.scale.set(Math.sign(this.vx || 1), 1, 1);
      o.children[0].material.opacity = 0.55 * fade;
      if (this.life % 2 === 0) {
        V.particle({ tex: 'smoke', additive: true, color: 0xbfe0ff, pos: new V3(this.x + G.rand(-10, 10), G.GROUND - this.y + G.rand(0, 16), G.rand(-8, 12)),
          vel: new V3(Math.sign(this.vx) * 0.8, G.rand(0.3, 1), 0), life: 25, size: 6, size1: 14, alpha: 0.6 });
      }
    }
  };

  // ------------------------------------------------------------- herói
  const TRAIL_STATES = ['atk', 'airatk', 'spup', 'spdown', 'spdive', 'tech', 'launch', 'sweep', 'airup', 'meteor'];
  const DIR_POSE = { launch: ['uppercut', 22], sweep: ['sweep', 16], airup: ['atk2', 14], meteor: ['meteor', 10] };
  const POSE_OF = { airatk: 'air', spdive: 'spdown' };
  G.Player.prototype.draw = function (ctx, R) {
    const S = specOf(this.key);
    const sc = this.scene;
    const blink = this.inv > 0 && !['dash', 'awaken', 'spup', 'spdown'].includes(this.state) && Math.floor(this.inv / 3) % 2 === 0;
    const aw = this.awakenT > 0;
    const v = R.model(this, this.key, Object.assign({ x: this.x, y: this.y, face: this.face, z: 2, hidden: blink && sc.t % 2 === 0, glow: aw ? S.energy : 0 }, HERO_YAW));
    const J = v.J;
    let pose = POSE_OF[this.state] || this.anim.name;
    let prog = progOf(this.anim);
    if (this.state === 'spdive') prog = 0.7;
    if (DIR_POSE[this.state]) { pose = DIR_POSE[this.state][0]; prog = Math.min(1, this.stateT / DIR_POSE[this.state][1]); }
    if (this.state === 'tech' && this.techData && this.techData.pose) { pose = this.techData.pose; if (this.techData.prog !== undefined) prog = this.techData.prog; }
    if (this.state === 'dash' && this.dashDir !== 'h') pose = this.dashDir === 'up' ? 'jump' : 'fall';
    G.applyPose(J, G.samplePose(pose, prog, loops(this.anim)));
    G.lookCam(J, this.face, this.state === 'ko' ? 0 : 0.42);
    G.hairSway(J, this.vx, this.vy, this.face, sc.t, this.state === 'run' || this.state === 'dash');
    // evolução visível
    const form = G.formOf(this.key);
    const lvl = aw ? Math.max(1, form) : Math.min(form, 1);
    if (v.form !== lvl) { v.form = lvl; J.forms.set(lvl); }
    if (lvl >= 2) J.forms.wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.5 + Math.sin(sc.t * 0.2) * 0.25); });
    if (J.scarf) R.scarf(J, this.face, J.root.visible === false);
    // rosto: raiva ao atacar, grito no despertar, dor ao apanhar
    const ex = this.state === 'hurt' || this.state === 'ko' ? 3 : this.state === 'awaken' || (aw && ATTACK_STATES.includes(this.state)) ? 4 : ATTACK_STATES.includes(this.state) ? 2 : 0;
    J.face.set(exprOf(this.state, sc.t, ex));
    // rabo de cavalo balançando
    if (J.pony) J.pony.forEach((sj, i) => {
      const run = this.state === 'run' || this.state === 'dash' ? 0.5 : 0;
      sj.rotation.x = (i ? 0.12 : 0.5 + run) + Math.sin(sc.t * 0.12 + i * 0.7) * (0.08 + run * 0.1) - (this.vy || 0) * 0.04;
      sj.rotation.z = Math.sin(sc.t * 0.07 + i) * 0.06;
    });
    // arma: raios do martelo, fio luminoso
    const wu = J.weapon.userData;
    const power = aw ? 1 : ATTACK_STATES.includes(this.state) ? 0.6 : 0.15;
    if (wu.update) wu.update(sc.t, power);
    if (wu.edgeMat) wu.edgeMat.opacity = 0.55 + power * 0.45 + Math.sin(sc.t * 0.3) * 0.1;
    if (wu.bolts && power > 0.5 && sc.t % 9 === 0) G.VFX.sparks(this.x + this.face * 14, this.y - 26, 0xfff6b0, 3, 2.5);
    // rastro colorido da arma
    const w = J.weapon.userData;
    const active = TRAIL_STATES.includes(this.state);
    G.VFX.trail(this, w.tip.getWorldPosition(new V3()), w.base.getWorldPosition(new V3()), aw ? S.energy2 : S.energy, active);
    R.shadow(this.x, 9, 2, this.y);
    if (aw) {
      R.setHeroLight(this.x, this.y, S.energy, 1.1 + Math.sin(sc.t * 0.3) * 0.3);
      if (sc.t % 3 === 0) G.VFX.particle({ tex: 'smoke', color: S.energy, pos: new V3(this.x + G.rand(-8, 8), G.GROUND - this.y + G.rand(0, 20), -4), vel: new V3(G.rand(-0.3, 0.3), G.rand(0.6, 1.2), 0), life: 30, size: 8, size1: 18, alpha: 0.35, rot: G.rand(0, 6) });
      if (sc.t % 3 === 0) G.VFX.embers(this.x, this.y, S.energy2, 1);
    } else {
      R.setHeroLight(this.x, this.y, S.energy, active ? 0.7 : 0);
    }
    if (this.shieldT > 0) R.ring(this.x, this.y - 1, 17, '#8fd0ff', 0.5 + 0.3 * Math.sin(sc.t * 0.4));
  };

  // Despertar: além da explosão, invoca o dragão do herói.
  const DRAGON = { ren: [0x3ad0ff, 0xffffff], mika: [0x7affc8, 0xff7ac0], bram: [0xff5a1a, 0xffd040], aiko: [0xffb030, 0xfff0b0], tetsu: [0xff6a3a, 0xffe0a0], kaito: [0x9a5aff, 0xe0c8ff], yuki: [0x6ad8ff, 0xffffff], goro: [0xff8a2a, 0xffe080], rin: [0xff5ad8, 0xffd0f4], haru: [0xffe060, 0xffffff] };
  const awaken0 = G.Player.prototype.startAwaken;
  G.Player.prototype.startAwaken = function () {
    const was = this.awakenT;
    awaken0.call(this);
    if (was > 0 || this.awakenT !== 600) return;
    const [c1, c2] = DRAGON[this.key] || (G.Models.HERO_SPECS[this.key] ? [G.Models.HERO_SPECS[this.key].energy, G.Models.HERO_SPECS[this.key].energy2] : DRAGON.ren);
    const form = G.formOf(this.key);
    G.VFX.dragon(this.x, this.y, this.face, c1, c2);
    G.VFX.energySmoke(this.x, this.y, c1, 14, 14);
    G.VFX.smoke(this.x, this.y, 0x5a5070, 8, 14);
    this.scene.shots.push(new G.Shot({ owner: 'player', x: this.x - this.face * 220, y: this.y - 40, vx: this.face * 5.2, w: 60, h: 70,
      life: 120, pierce: true, mult: this.specMult(form >= 2 ? 2.6 : form >= 1 ? 1.9 : 1.4), kb: 3 * this.face, launch: -3 }));
    if (form >= 1) this.scene.banner(`${G.FORMS[form]}: DRAGÃO!`, '#' + c1.toString(16).padStart(6, '0'));
  };

  // ----------------------------------------------------------- inimigos
  G.Enemy.prototype.draw = function (ctx, R) {
    const hidden = this.dying && this.dying > 30 && this.dying % 4 < 2;
    const tint = this.D.tint ? 0x206a40 : this.slowT > 0 ? 0x3040a0 : 0;
    const flash = this.flashT > 0 && this.flashT % 2 === 0;
    const t = this.t;
    if (this.D.mon && G.Kit.ready && G.Kit.scenes[this.D.mon]) { // monstros Quaternius animados
      const v = R.model(this, this.D.mon, { x: this.x, y: this.y, face: this.face, z: 0, hidden, flash, tint, yawR: Math.PI / 2 - 0.5, yawL: -Math.PI / 2 + 0.5 });
      const J = v.J;
      G.Kit.animateMonster(J, this, 1 / 60);
      if (J.tip) {
        const on = this.state === 'attack' || this.state === 'lunge' && this.stateT > 20;
        const p = J.tip.getWorldPosition(new V3());
        G.VFX.trail(this, p, p.clone().add(new V3(0, 4, 0)), J.C.eye, on);
      }
      if (this.state === 'windup' && t % 4 === 0) G.VFX.energySmoke(this.x, this.y, J.C.eye, 1, 7);
      if (J.spawnT === 39) { G.VFX.dust(this.x, this.y); G.VFX.smoke(this.x, this.y, 0x6a5a70, 4, 8); }
      if (this.D.fly && t % 7 === 0 && !this.dying) G.VFX.embers(this.x, this.y - 10, J.C.eye, 1);
      if (!hidden) R.shadow(this.x, this.w / 2 + 3, 0);
      const top = R.project(this.x, this.y - this.h - 8);
      if (this.state === 'windup' || this.state === 'lunge' && this.stateT < 20) G.text(ctx, '!', top.x, top.y - 14, { color: '#ff4a6a', align: 'center' });
      if (!this.dying && this.hp < this.maxhp) G.bar(ctx, Math.round(top.x - 10), Math.round(top.y - 6), 20, 2, this.hp, this.maxhp, '#ff4a6a');
      return;
    }
    if (G.Kit.ready) { // esqueletos KayKit animados
      const ai = this.D.ai || this.type;
      const kk = ai === 'imp' ? 'sk_minion' : ai === 'wisp' ? 'sk_mage' : this.D.mini ? 'sk_rogue' : 'sk_warrior';
      const v = R.model(this, kk, { x: this.x, y: this.y, face: this.face, z: 0, hidden, flash, tint, yawR: Math.PI / 2 - 0.5, yawL: -Math.PI / 2 + 0.5 });
      const J = v.J;
      G.Kit.animateEnemy(J, this, 1 / 60);
      if (J.weapon && kk !== 'sk_mage') {
        const w = J.weapon.userData;
        G.VFX.trail(this, w.tip.getWorldPosition(new V3()), w.base.getWorldPosition(new V3()), J.C.eye, this.state === 'attack' || this.state === 'lunge' && this.stateT > 20);
      }
      if (J.orb) J.orb.scale.setScalar(1 + Math.sin(t * 0.3) * 0.2 + (this.cool < 30 ? 0.8 : 0));
      if (kk === 'sk_mage' && t % 6 === 0 && !this.dying) G.VFX.embers(this.x, this.y - 10, 0xb070ff, 1);
      if (this.state === 'windup' && t % 4 === 0) G.VFX.energySmoke(this.x, this.y, J.C.eye, 1, 7);
      if (J.spawnT === 49 && !this.D.fly) { G.VFX.dust(this.x, this.y); G.VFX.smoke(this.x, this.y, 0x6a5a70, 4, 8); }
      if (!hidden) R.shadow(this.x, this.type === 'imp' ? 7 : this.w / 2 + 3, 0);
      const top = R.project(this.x, this.y - this.h - 8);
      if (this.state === 'windup' || this.state === 'lunge' && this.stateT < 20) G.text(ctx, '!', top.x, top.y - 14, { color: '#ff4a6a', align: 'center' });
      if (!this.dying && this.hp < this.maxhp) G.bar(ctx, Math.round(top.x - 10), Math.round(top.y - 6), 20, 2, this.hp, this.maxhp, '#ff4a6a');
      return;
    }
    const kind = (this.D.ai || this.type) === 'imp' ? 'imp' : (this.D.ai || this.type) === 'wisp' ? 'wisp' : this.D.mini ? 'elite' : 'brute';
    const v = R.model(this, kind, Object.assign({ x: this.x, y: this.y, face: this.face, z: 0, hidden, flash, tint }, HUMAN_YAW));
    const J = v.J;
    if (J.face) J.face.set(this.dying || this.state === 'hurt' ? 3 : this.state === 'windup' || this.state === 'attack' || this.state === 'lunge' ? 4 : exprOf(this.state, t + this.x | 0, 0));
    if (kind === 'imp') {
      J.wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.7 + Math.sin(t * 0.55) * 0.55); });
      const air = this.y < G.GROUND - 0.5;
      const sq = air ? 1.18 : 1 + Math.sin(t * 0.25) * 0.06;
      J.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      J.body.rotation.z = this.state === 'hurt' ? 0.5 * this.face : 0;
      if (this.dying) { J.body.rotation.x = -Math.min(1.5, this.dying * 0.08); }
    } else if (kind === 'wisp') {
      J.body.position.y = Math.sin(t * 0.1) * 1.5;
      J.lan.rotation.y = t * 0.03;
      const f = 1 + Math.sin(t * 0.6) * 0.15;
      J.flame.scale.set(f, 1 / f + 0.1, f);
      J.body.rotation.z = this.state === 'hurt' ? 0.6 : 0;
      J.tail.scale.y = 1 + Math.sin(t * 0.3) * 0.15;
      if (t % 5 === 0 && !this.dying) G.VFX.embers(this.x, this.y - 18, 0xffb43a, 1);
    } else {
      const pose = this.dying ? 'ko' : this.anim.name;
      G.applyPose(J, G.samplePose(pose, this.dying ? Math.min(1, this.dying / 20) : progOf(this.anim), !this.dying && loops(this.anim)));
      const w = J.weapon.userData;
      G.VFX.trail(this, w.tip.getWorldPosition(new V3()), w.base.getWorldPosition(new V3()), 0xff4a6a, this.state === 'attack' || this.state === 'lunge' && this.stateT > 20);
      if (this.state === 'windup' && t % 4 === 0) G.VFX.energySmoke(this.x, this.y, 0xff4a6a, 1, 7);
    }
    if (!hidden) R.shadow(this.x, kind === 'imp' ? 7 : kind === 'wisp' ? 6 : this.w / 2 + 2, 0);
    const top = R.project(this.x, this.y - this.h - 4);
    if (this.state === 'windup' || this.state === 'lunge' && this.stateT < 20) {
      G.text(ctx, '!', top.x, top.y - 14, { color: '#ff4a6a', align: 'center' });
    }
    if (!this.D.boss && !this.dying && this.hp < this.maxhp) {
      G.bar(ctx, Math.round(top.x - 10), Math.round(top.y - 6), 20, 2, this.hp, this.maxhp, '#ff4a6a');
    }
  };

  // -------------------------------------------------------------- chefe
  G.Boss.prototype.draw = function (ctx, R) {
    const hidden = this.dying > 100 && this.dying % 4 < 2;
    const flash = this.flashT > 0 && this.flashT % 2 === 0;
    const v = R.model(this, 'boss', { x: this.x, y: this.y, face: this.face, z: -8, hidden, flash, tint: this.phase === 2 ? 0x601010 : 0, yawR: -0.3, yawL: Math.PI + 0.3 });
    const J = v.J;
    const t = this.t, st = this.state, k = this.stateT;
    let jaw = 0, neckZ = 0, torsoZ = 0, bodyY = 0, legSpd = 0, legAmp = 0;
    if (st === 'walk' && this.vx) { legSpd = 0.16; legAmp = 0.35; }
    if (st === 'dash') { legSpd = 0.4; legAmp = 0.55; torsoZ = -0.12; jaw = 0.4; }
    if (st === 'roar' || st === 'intro') { const o = Math.min(1, k / 10); jaw = 0.7 * o; neckZ = 0.35 * o; torsoZ = 0.08 * o; }
    if (st === 'charge') { torsoZ = -0.15; bodyY = -4; jaw = 0.25 + Math.sin(k * 0.6) * 0.1; }
    if (st === 'stomp') { torsoZ = k < 26 ? 0.35 * Math.min(1, k / 18) : Math.max(0, 0.35 - (k - 26) * 0.08) - 0.08; }
    if (st === 'spit') { jaw = (k % 14) < 6 ? 0.6 : 0.15; neckZ = 0.15; }
    if (st === 'hurt') { torsoZ = Math.sin(k) * 0.08; }
    if (this.dying) { torsoZ = -Math.min(0.4, this.dying * 0.01); bodyY = -Math.min(14, this.dying * 0.12); jaw = 0.5; }
    J.jaw.rotation.z = -jaw;
    J.neck.rotation.z = neckZ + Math.sin(t * 0.05) * 0.05;
    J.torso.rotation.z = torsoZ;
    J.torso.position.y = 34 + bodyY + Math.sin(t * 0.08) * 0.8;
    J.legs.forEach((L, i) => {
      const ph = (i === 0 || i === 3) ? 0 : Math.PI;
      const s = legAmp ? Math.sin(t * legSpd + ph) * legAmp : 0;
      L.hip.rotation.z = s - torsoZ;
      L.knee.rotation.z = Math.max(0, -s) * 0.8;
    });
    J.crysMat.emissiveIntensity = (this.phase === 2 ? 1.5 : 1.0) + Math.sin(t * 0.12) * 0.35;
    J.eyes.forEach((e) => e.scale.setScalar(1 + Math.sin(t * 0.2) * 0.15 + (st === 'roar' || st === 'charge' ? 0.4 : 0)));
    J.throat.material.opacity = st === 'spit' || st === 'roar' || st === 'intro' ? 0.9 : 0.25;
    for (let i = 0; i < 5; i++) J['tail' + i].rotation.y = Math.sin(t * 0.07 + i * 0.6) * 0.18;
    if (st === 'dash' && t % 3 === 0) G.VFX.smoke(this.x - this.face * 40, this.y, 0x7a6080, 2, 10);
    if (st === 'spit' && k % 14 === 0) G.VFX.energySmoke(this.x + this.face * 50, this.y - 40, 0xff6a2a, 3, 8);
    if ((st === 'roar' || st === 'intro') && k > 10 && k < 50 && t % 3 === 0) G.VFX.ring(this.x + this.face * 48, this.y - 40, 0xe070a0, 40, 'v');
    if (this.phase === 2 && t % 4 === 0 && !this.dying) G.VFX.embers(this.x + G.rand(-40, 40), this.y - 30, 0xff4a6a, 1);
    if (this.dying && this.dying % 5 === 0) G.VFX.smoke(this.x + G.rand(-40, 40), this.y - G.rand(10, 50), 0x4a3050, 2, 14);
    R.shadow(this.x, 54, -8);
    if (st === 'charge' || st === 'stomp' && k < 26) {
      const p = R.project(this.x, this.y - 100);
      G.text(ctx, '!!', p.x, p.y, { color: '#ff4a6a', align: 'center', size: 10 });
    }
  };
})();
