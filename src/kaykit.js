// Ronin do Véu — modelos prontos KayKit (CC0, Kay Lousberg): esqueletos
// animados (inimigos), armas e natureza (árvores, arbustos, pedras, grama).
// Os GLB vêm embutidos em assets/models.js (base64) para rodar em file://.
'use strict';

G.Kit = {
  ready: false,
  scenes: {},
  clips: {},
  mclips: {}, // animações próprias de cada monstro Quaternius (nomes repetem entre eles)
  async load() {
    if (!window.MODELS || !THREE.GLTFLoader) return;
    if (!G.Models.grad) G.Models.init();
    const loader = new THREE.GLTFLoader();
    const parse = (b64) => new Promise((ok, fail) => {
      const bin = atob(b64);
      const buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      loader.parse(buf.buffer, '', ok, fail);
    });
    try {
      for (const k of Object.keys(window.MODELS)) {
        const g = await parse(window.MODELS[k]);
        for (const s of g.scenes) { this.prepare(s); this.scenes[s.name] = s; }
        if (k.startsWith('q_')) this.mclips[k] = g.animations || [];
        else for (const a of g.animations || []) this.clips[a.name] = a;
      }
      this.ready = true;
    } catch (e) {
      console.warn('KayKit: não carregou', e);
    }
  },
  // materiais -> toon (mesmo estilo do resto do jogo) + contorno
  prepare(scene) {
    const weapon = /^w_/.test(scene.name); // armas importadas: mantêm textura + brilho emissivo
    const meshes = [];
    scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) {
      const src = o.material;
      if (src.map) src.map.colorSpace = THREE.NoColorSpace;
      const glow = /glow/i.test(src.name);
      if (weapon) {
        if (src.emissiveMap) src.emissiveMap.colorSpace = THREE.NoColorSpace;
        o.material = G.Models.toon(0xffffff, { map: src.map || null, emissive: src.emissiveMap ? 0xffffff : 0x000000, emissiveMap: src.emissiveMap || null, emissiveIntensity: 1.6 });
      } else o.material = glow
        ? new THREE.MeshBasicMaterial({ color: 0xff3a5a })
        : G.Models.toon(0xffffff, { map: src.map || null, color: src.map ? 0xffffff : src.color });
      o.material.name = glow ? 'glow' : 'kit';
      o.castShadow = !glow;
      o.receiveShadow = false;
      const line = new (o.isSkinnedMesh ? THREE.SkinnedMesh : THREE.Mesh)(o.geometry, this.outlineMat(o.isSkinnedMesh));
      line.name = 'outline';
      if (o.isSkinnedMesh) line.bind(o.skeleton, o.bindMatrix);
      line.castShadow = false;
      o.add(line);
    }
  },
  outlineMat(skinned) {
    const key = skinned ? '_olS' : '_olM';
    if (this[key]) return this[key];
    const m = new THREE.MeshBasicMaterial({ color: 0x0e0a16, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
        vec3 oN = normal;
        #ifdef USE_SKINNING
          mat4 sm = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW;
          oN = (bindMatrixInverse * sm * bindMatrix * vec4(normal, 0.0)).xyz;
        #endif
        transformed += normalize(oN) * ${skinned ? '0.022' : '0.009'};`);
    };
    this[key] = m;
    return m;
  },
  clone(name) {
    const s = this.scenes[name];
    if (!s) return null;
    const c = THREE.SkeletonUtils.clone(s);
    // materiais próprios por instância (para piscar/tingir sem afetar os outros)
    c.traverse((o) => { if (o.isMesh && o.name !== 'outline' && o.material.name === 'kit') { const m = o.material.clone(); m.name = 'kit'; o.material = m; } });
    return c;
  },

  // -------------------------------------------------------- personagens
  CHAR: {
    sk_minion:  { scene: 'Skeleton_Minion',  scale: 15, right: 'Skeleton_Blade', eye: 0xff3a5a },
    sk_warrior: { scene: 'Skeleton_Warrior', scale: 21, right: 'Skeleton_Axe', left: 'Skeleton_Shield_Large_B', eye: 0xff5a2a },
    sk_rogue:   { scene: 'Skeleton_Rogue',   scale: 24, right: 'Skeleton_Blade', left: 'Skeleton_Blade', eye: 0x7affc8 },
    sk_mage:    { scene: 'Skeleton_Mage',    scale: 16, right: 'Skeleton_Staff', eye: 0xb070ff },
  },
  character(kind) {
    const C = this.CHAR[kind];
    const model = this.clone(C.scene);
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    body.add(model);
    body.scale.setScalar(C.scale);
    const bones = {};
    model.traverse((o) => { if (o.isBone || /hand|arm|chest|spine|head|hips|upperleg|lowerleg/.test(o.name)) bones[o.name] = o; });
    model.traverse((o) => { if (o.isMesh && o.material.name === 'glow') { o.material = new THREE.MeshBasicMaterial({ color: C.eye }); o.material.name = 'glow'; } });
    const J = { root, body, kit: true, C, bones, model };
    const attach = (slot, name) => {
      const bone = bones[slot];
      const w = name && this.clone(name);
      if (!bone || !w) return null;
      bone.add(w);
      // ponta da arma = extremo da caixa ao longo do maior eixo
      const box = new THREE.Box3().setFromObject(w);
      const size = box.getSize(new THREE.Vector3());
      const inv = new THREE.Matrix4().copy(w.matrixWorld).invert();
      const tip = new THREE.Object3D(), base = new THREE.Object3D();
      const axis = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
      const pTip = box.getCenter(new THREE.Vector3()); pTip[axis] = box.max[axis];
      const pBase = box.getCenter(new THREE.Vector3()); pBase[axis] = box.min[axis] + size[axis] * 0.35;
      tip.position.copy(pTip.applyMatrix4(inv)); base.position.copy(pBase.applyMatrix4(inv));
      w.add(tip, base);
      w.userData.tip = tip; w.userData.base = base;
      return w;
    };
    model.updateMatrixWorld(true);
    J.weapon = attach('handslotr', C.right);
    J.weaponL = attach('handslotl', C.left);
    J.mixer = new THREE.AnimationMixer(model);
    J.actions = {};
    for (const [k, clip] of Object.entries(this.clips)) J.actions[k] = J.mixer.clipAction(clip);
    J.cur = null;
    J.play = (name, o = {}) => {
      const a = J.actions[name];
      if (!a || J.cur === name) return a;
      const prev = J.cur && J.actions[J.cur];
      a.reset();
      a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = !!o.once;
      a.timeScale = o.speed || 1;
      a.play();
      if (prev) prev.crossFadeTo(a, o.fade !== undefined ? o.fade : 0.15, false);
      J.cur = name;
      return a;
    };
    if (kind === 'sk_mage') { // orbe mágico na ponta do cajado
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), G.Models.glow(0xc080ff, 0.95));
      if (J.weapon) { J.weapon.userData.tip.add(orb); J.orb = orb; }
    }
    return J;
  },

  // ------------------------------------------- monstros (Quaternius, CC0)
  // altura em unidades do jogo; olhos: cor do brilho que aparece ao preparar golpe
  MON: {
    q_Demon:       { h: 40, eye: 0xff3030, atk: 'Weapon' },
    q_Orc_Skull:   { h: 42, eye: 0x9aff40, atk: 'Weapon' },
    q_Tribal:      { h: 44, eye: 0xffa020, atk: 'Weapon' },
    q_Yeti:        { h: 48, eye: 0x60d0ff, atk: 'Punch' },
    q_Dino:        { h: 54, eye: 0xff6020, atk: 'Punch' },
    q_Ghost:       { h: 24, eye: 0x80e0ff, atk: 'Punch', fly: true },
    q_Ghost_Skull: { h: 24, eye: 0xc080ff, atk: 'Headbutt', fly: true },
    q_Dragon:      { h: 17, eye: 0xff7020, atk: 'Headbutt', fly: true },
  },
  monster(name) {
    const C = Object.assign({ eye: 0xff3a5a }, this.MON[name]);
    const model = this.clone(name);
    const root = new THREE.Group(), body = new THREE.Group();
    root.add(body); body.add(model);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model, true);
    const sy = box.max.y - box.min.y || 1;
    body.scale.setScalar(C.h / sy);
    model.position.y = -box.min.y;
    const bones = {};
    model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const J = { root, body, kit: true, mon: true, C, bones, model };
    J.mixer = new THREE.AnimationMixer(model);
    J.actions = {};
    for (const clip of this.mclips[name] || []) J.actions[clip.name] = J.mixer.clipAction(clip);
    J.cur = null;
    J.play = (n, o = {}) => {
      const a = J.actions[n];
      if (!a || J.cur === n) return a;
      const prev = J.cur && J.actions[J.cur];
      a.reset();
      a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = !!o.once;
      a.timeScale = o.speed || 1;
      a.play();
      if (prev) prev.crossFadeTo(a, o.fade !== undefined ? o.fade : 0.15, false);
      J.cur = n;
      return a;
    };
    // mão/cabeça para o rastro do golpe
    const hand = Object.values(bones).find((b) => /^(Fist|Hand|LowerArm)\.?R/i.test(b.name)) || bones.Head;
    if (hand) { J.tip = new THREE.Object3D(); hand.add(J.tip); }
    return J;
  },
  animateMonster(J, e, dt) {
    const st = e.state, C = J.C, A = J.actions;
    const fly = C.fly;
    const idle = fly ? 'Flying_Idle' : 'Idle';
    let clip = idle, o = {};
    if (!J.spawned) { J.spawned = true; J.spawnT = fly ? 0 : 40; }
    if (e.dying) { clip = 'Death'; o = { once: true, fade: 0.08 }; }
    else if (st === 'hurt') { clip = 'HitReact'; o = { once: true, fade: 0.05 }; }
    else if (st === 'attack' || (st === 'lunge' && e.stateT >= 20)) { clip = C.atk; o = { once: true, fade: 0.06, speed: 1.6 }; }
    else if (st === 'windup' || st === 'lunge') { clip = idle; }
    else if (fly) clip = Math.abs(e.vx) > 0.6 && A.Fast_Flying ? 'Fast_Flying' : 'Flying_Idle';
    else if (st === 'walk' || Math.abs(e.vx) > 0.2) { clip = e.D.mini || e.D.lunge ? 'Run' : 'Walk'; o = { speed: e.slowT > 0 ? 0.5 : 1 }; }
    // mesmo golpe de novo: reinicia
    if ((clip === C.atk) && J.cur === clip && e.stateT === 1) J.cur = null;
    if (clip === 'HitReact' && J.cur === clip && e.stateT === 1) J.cur = null;
    J.play(clip, o);
    J.mixer.update(dt * (e.slowT > 0 ? 0.5 : 1));
    // surge do chão (sobe) ao aparecer
    if (J.spawnT > 0) { J.spawnT--; J.body.position.y = -C.h * (J.spawnT / 40) ** 2; } else J.body.position.y = 0;
    // preparo: inclina para trás e treme
    J.body.rotation.z = 0;
    if (st === 'windup' || (st === 'lunge' && e.stateT < 20)) {
      J.body.rotation.x = -0.18 * Math.min(1, e.stateT / 10);
      J.body.position.x = Math.sin(e.t * 1.7) * 0.6;
    } else { J.body.rotation.x = 0; J.body.position.x = 0; }
    if (fly && !e.dying) J.body.position.y += Math.sin(e.t * 0.08) * 1.5;
  },

  // gira um osso em torno de um eixo do espaço do modelo (sobre a animação)
  _q: new THREE.Quaternion(), _q2: new THREE.Quaternion(), _q3: new THREE.Quaternion(), _ax: new THREE.Vector3(),
  twist(J, boneName, axis, angle) {
    const b = J.bones[boneName];
    if (!b || !angle) return;
    b.parent.getWorldQuaternion(this._q2);
    J.root.getWorldQuaternion(this._q3);
    this._ax.copy(axis).applyQuaternion(this._q3).applyQuaternion(this._q2.clone().invert());
    this._q.setFromAxisAngle(this._ax.normalize(), angle);
    b.quaternion.premultiply(this._q);
  },

  // animação de um inimigo esqueleto a partir do estado da IA
  animateEnemy(J, e, dt) {
    const st = e.state;
    const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
    let clip = 'Idle_A', o = {};
    if (!J.spawned) { J.spawned = true; J.spawnT = 50; J.play(e.D.fly ? 'Spawn_Air' : 'Spawn_Ground', { once: true, fade: 0 }); }
    if (J.spawnT > 0) { J.spawnT--; clip = null; }
    if (e.dying) { clip = 'Death_A'; o = { once: true, fade: 0.1 }; }
    else if (clip && st === 'hurt') { clip = J.lastHit || (J.lastHit = Math.random() < 0.5 ? 'Hit_A' : 'Hit_B'); o = { once: true, fade: 0.05 }; }
    else if (clip) {
      J.lastHit = null;
      if ((e.D.ai || e.type) === 'imp') clip = e.y < G.GROUND - 1 ? 'Jump_Idle' : 'Idle_B';
      else if ((e.D.ai || e.type) === 'wisp') clip = 'Idle_B';
      else if (st === 'walk' || Math.abs(e.vx) > 0.2) { clip = e.D.mini ? 'Running_A' : 'Walking_A'; o = { speed: e.slowT > 0 ? 0.5 : 1.1 }; }
      else clip = 'Idle_A';
    }
    if (clip) J.play(clip, o);
    J.mixer.update(dt * (e.slowT > 0 ? 0.5 : 1));
    J.root.updateMatrixWorld(true);
    // golpes por código sobre a animação
    if (!e.dying && st !== 'hurt') {
      const k = e.stateT;
      if (st === 'windup' || (st === 'lunge' && k < 20)) {
        const t = Math.min(1, k / 12);
        this.twist(J, 'upperarmr', X, -2.6 * t);
        this.twist(J, 'chest', Y, 0.5 * t);
        this.twist(J, 'spine', X, 0.15 * t);
      } else if (st === 'attack' || st === 'lunge') {
        const t = Math.min(1, (st === 'lunge' ? k - 20 : k) / 6);
        this.twist(J, 'upperarmr', X, -2.6 + 3.3 * t);
        this.twist(J, 'chest', Y, 0.5 - 1.0 * t);
        this.twist(J, 'spine', X, 0.35 * t);
        if (J.weaponL) this.twist(J, 'upperarml', X, -1.6 * t);
      }
      if ((e.D.ai || e.type) === 'wisp') { // mago: ergue o cajado ao lançar
        const c = e.cool;
        if (c < 30 || c > 120) this.twist(J, 'upperarmr', X, -1.8);
        J.body.position.y = Math.sin(e.t * 0.08) * 1.5;
      }
      if (e.type === 'imp' && e.y < G.GROUND - 1) this.twist(J, 'upperarmr', X, -2.2);
    }
  },

  // --------------------------------------------------- natureza (cenários)
  FOREST: {
    trees: ['Tree_1_A', 'Tree_1_B', 'Tree_2_A', 'Tree_2_C', 'Tree_3_A', 'Tree_4_A', 'Tree_4_B'],
    bare: ['Tree_Bare_1_A', 'Tree_Bare_2_A'],
    bushes: ['Bush_1_A', 'Bush_2_A', 'Bush_3_A', 'Bush_4_A'],
    rocks: ['Rock_1_A', 'Rock_1_D', 'Rock_2_A', 'Rock_3_A', 'Rock_3_E'],
    grass: ['Grass_1_A', 'Grass_2_A'],
  },
  _norm: {},
  // cópia de um modelo estático com altura normalizada
  prop(name, height, opt = {}) {
    const s = this.scenes[name];
    if (!s) return null;
    if (!this._norm[name]) {
      const size = new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());
      this._norm[name] = size.y || 1;
    }
    const c = s.clone(true);
    c.scale.setScalar(height / this._norm[name]);
    c.traverse((o) => {
      if (!o.isMesh || o.name === 'outline') return;
      o.castShadow = !!opt.shadow; o.receiveShadow = true;
      if (opt.tint) { o.material = o.material.clone(); o.material.color.setHex(opt.tint); if (opt.flat) o.material.map = null; }
    });
    return c;
  },
  // espalha natureza ao longo da fase (determinístico)
  scatter(R, key) {
    if (!this.ready) return false;
    const F = this.FOREST;
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const add = (name, h, x, z, opt = {}) => {
      if (z > -40 && (R.pits || []).some(([a, b]) => x > a - 25 && x < b + 25)) return; // nada flutuando sobre buracos
      const p = this.prop(name, h, opt);
      if (!p) return;
      p.position.set(x, opt.y || 0, z);
      p.rotation.y = rnd() * Math.PI * 2;
      R.env.add(p);
    };
    const L = R.length;
    if (key === 'bosque') {
      for (const [z, n, h, tint] of [[-60, 26, 95, 0], [-160, 30, 130, 0xb0c0d0], [-300, 26, 170, 0x8090b0], [-470, 22, 210, 0x6070a0]]) {
        for (let i = 0; i < n; i++) add(pick(F.trees), h * (0.8 + rnd() * 0.4), -300 + (L + 600) * (i + rnd() * 0.6) / n, z - rnd() * 60, { shadow: z > -100, tint });
      }
      for (let i = 0; i < 40; i++) add(pick(F.bushes), 14 + rnd() * 14, -200 + rnd() * (L + 400), -20 - rnd() * 60);
      for (let i = 0; i < 18; i++) add(pick(F.rocks), 8 + rnd() * 14, -200 + rnd() * (L + 400), -18 - rnd() * 90, { shadow: true });
      for (let i = 0; i < 70; i++) add(pick(F.grass), 6 + rnd() * 6, -200 + rnd() * (L + 400), -12 - rnd() * 80);
      for (let i = 0; i < 12; i++) add(pick(F.bushes), 22 + rnd() * 10, -200 + rnd() * (L + 400), 60 + rnd() * 20, { tint: 0x405070 });
    } else if (key === 'rua') {
      for (let x = 60; x < L; x += 170 + rnd() * 80) add(pick(F.trees), 80 + rnd() * 30, x, -70 - rnd() * 20, { shadow: true, tint: 0xd0b8e0 });
      for (let i = 0; i < 26; i++) add(pick(F.bushes), 10 + rnd() * 8, rnd() * L, -36 - rnd() * 14);
      for (let i = 0; i < 30; i++) add(pick(F.grass), 5 + rnd() * 4, rnd() * L, -16 - rnd() * 30);
    } else if (key === 'portao') {
      for (let i = 0; i < 18; i++) add(pick(F.bare), 90 + rnd() * 70, -200 + rnd() * (L + 400), -120 - rnd() * 200, { tint: 0x9a70b0 });
      for (let i = 0; i < 26; i++) add(pick(F.rocks), 10 + rnd() * 26, -200 + rnd() * (L + 400), -30 - rnd() * 150, { shadow: true, tint: 0xa080c0 });
    } else if (key === 'cripta') {
      for (let i = 0; i < 16; i++) add(pick(F.bare), 70 + rnd() * 50, -200 + rnd() * (L + 400), -70 - rnd() * 60, { tint: 0x5a6a60, shadow: true, flat: true });
      for (let i = 0; i < 20; i++) add(pick(F.rocks), 8 + rnd() * 16, -200 + rnd() * (L + 400), -20 - rnd() * 80, { tint: 0x90a098 });
    } else if (key === 'neve') {
      for (let i = 0; i < 24; i++) add(pick(F.rocks), 10 + rnd() * 24, -200 + rnd() * (L + 400), -30 - rnd() * 120, { tint: 0xd0e0f8, shadow: true });
      for (let i = 0; i < 12; i++) add(pick(F.bare), 80 + rnd() * 40, -200 + rnd() * (L + 400), -160 - rnd() * 100, { tint: 0xe0ecff, flat: true });
    } else if (key === 'biblio') {
      for (let i = 0; i < 10; i++) add(pick(F.rocks), 8 + rnd() * 10, -200 + rnd() * (L + 400), -20 - rnd() * 60, { tint: 0x6a8aa0 });
    } else if (key === 'ninho') {
      for (let i = 0; i < 26; i++) add(pick(F.rocks), 12 + rnd() * 30, -200 + rnd() * (L + 400), -30 - rnd() * 100, { tint: 0x4a2a24, shadow: true });
      for (let i = 0; i < 8; i++) add(pick(F.bare), 70 + rnd() * 40, -200 + rnd() * (L + 400), -120 - rnd() * 80, { tint: 0x2a1610, flat: true });
    } else if (key === 'telhado') {
      for (let i = 0; i < 10; i++) add(pick(F.trees), 120 + rnd() * 40, -200 + rnd() * (L + 400), -260 - rnd() * 80, { tint: 0x7080b0 });
    }
    return key === 'bosque';
  },
};
