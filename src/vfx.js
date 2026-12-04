// Ronin do Véu — efeitos 3D: fumaça, faíscas, brasas, arcos de corte,
// rastro de arma, ondas de choque, pilares de energia e dragões.
'use strict';

G.VFX = {
  init(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.tex = {
      soft: this.canvasTex(64, (c, s) => {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, s, s);
      }),
      smoke: this.canvasTex(64, (c, s) => {
        // nuvem: vários blobs sobrepostos (posições fixas)
        const blobs = [[32, 34, 20], [22, 28, 14], [42, 26, 15], [26, 42, 13], [40, 42, 14], [32, 20, 11]];
        for (const [x, y, r] of blobs) {
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g; c.fillRect(0, 0, s, s);
        }
      }),
      streak: this.canvasTex(64, (c, s) => {
        const g = c.createLinearGradient(0, 0, s, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, s * 0.42, s, s * 0.16);
      }),
      arc: this.canvasTex(128, (c, s) => {
        // gradiente radial para o arco do corte (borda brilhante, interior que some)
        const g = c.createLinearGradient(0, 0, 0, s);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
        g.addColorStop(0.85, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, s, s);
      }),
    };
    this.parts = [];
    this.free = [];
    this.meshes = []; // efeitos com malha (arcos, anéis, pilares, dragões)
    this.trails = new Map();
  },
  canvasTex(size, draw) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    draw(cv.getContext('2d'), size);
    const t = new THREE.CanvasTexture(cv);
    return t;
  },
  W(x, y, z = 0) { return new THREE.Vector3(x, G.GROUND - y, z); },

  // ------------------------------------------------------- partículas
  particle(o) {
    let p = this.free.pop();
    if (!p) {
      const mat = new THREE.SpriteMaterial({ map: this.tex.soft, transparent: true, depthWrite: false });
      p = { sprite: new THREE.Sprite(mat) };
      this.group.add(p.sprite);
    }
    const m = p.sprite.material;
    m.map = this.tex[o.tex || 'soft'];
    m.color.set(o.color || 0xffffff);
    m.blending = o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending;
    m.rotation = o.rot || 0;
    p.sprite.visible = true;
    p.sprite.position.copy(o.pos);
    p.vel = o.vel || new THREE.Vector3();
    p.life = p.max = o.life || 30;
    p.size0 = o.size || 4; p.size1 = o.size1 !== undefined ? o.size1 : p.size0;
    p.alpha = o.alpha !== undefined ? o.alpha : 1;
    p.grav = o.grav || 0;
    p.drag = o.drag !== undefined ? o.drag : 0.96;
    p.spin = o.spin || 0;
    p.stretch = o.stretch || 0;
    this.parts.push(p);
    return p;
  },
  smoke(x, y, color = 0x9a90b0, n = 6, size = 10, z = 4) {
    for (let i = 0; i < n; i++) {
      this.particle({ tex: 'smoke', additive: false, color, pos: this.W(x + G.rand(-4, 4), y - G.rand(0, 6), z + G.rand(-3, 3)),
        vel: new THREE.Vector3(G.rand(-0.5, 0.5), G.rand(0.2, 0.8), G.rand(-0.2, 0.2)), life: G.irand(35, 60),
        size: size * G.rand(0.5, 0.9), size1: size * G.rand(1.6, 2.4), alpha: 0.75, rot: G.rand(0, 6), spin: G.rand(-0.03, 0.03), drag: 0.97 });
    }
  },
  energySmoke(x, y, color, n = 8, size = 9) {
    for (let i = 0; i < n; i++) {
      this.particle({ tex: 'smoke', color, pos: this.W(x + G.rand(-6, 6), y - G.rand(0, 10), 6),
        vel: new THREE.Vector3(G.rand(-0.6, 0.6), G.rand(0.3, 1.1), 0), life: G.irand(25, 45),
        size: size * 0.6, size1: size * 2, alpha: 0.6, rot: G.rand(0, 6), spin: G.rand(-0.05, 0.05) });
    }
  },
  sparks(x, y, color = 0xfff0a0, n = 10, speed = 3) {
    for (let i = 0; i < n; i++) {
      const a = G.rand(0, Math.PI * 2);
      const v = G.rand(speed * 0.4, speed);
      this.particle({ tex: 'streak', color, pos: this.W(x, y, 8), vel: new THREE.Vector3(Math.cos(a) * v, Math.sin(a) * v, 0),
        life: G.irand(10, 20), size: G.rand(4, 8), size1: 1, rot: -a, grav: -0.08, drag: 0.9 });
    }
  },
  embers(x, y, color, n = 4) {
    for (let i = 0; i < n; i++) {
      this.particle({ color, pos: this.W(x + G.rand(-10, 10), y - G.rand(0, 24), G.rand(-6, 10)),
        vel: new THREE.Vector3(G.rand(-0.3, 0.3), G.rand(0.6, 1.4), 0), life: G.irand(25, 50), size: G.rand(1.5, 3), size1: 0.5, drag: 0.99 });
    }
  },
  dust(x, y) { this.smoke(x, y - 1, 0x8a8098, 3, 6, 2); },
  flash(x, y, color = 0xffffff, size = 22, alpha = 1) {
    this.particle({ color, pos: this.W(x, y, 10), life: 8, size, size1: size * 1.6, alpha });
  },
  // impacto: clarão curto e contido (vários golpes juntos não estouram a tela em branco)
  hit(x, y, color = 0xfff0a0, big) {
    const now = performance.now();
    if (now - (this._hitT || 0) > 30) { this._hitT = now; this._hitN = 0; }
    const k = ++this._hitN > 2 ? 0.45 : 1; // muitos acertos no mesmo instante: clarões menores
    this.particle({ color: 0xffffff, pos: this.W(x, y, 10), life: 6, size: (big ? 16 : 9) * k, size1: (big ? 22 : 13) * k, alpha: 0.9 });
    this.particle({ color, pos: this.W(x, y, 10), life: 7, size: (big ? 22 : 13) * k, size1: (big ? 30 : 18) * k, alpha: 0.7 });
    this.sparks(x, y, color, big ? 16 : 9, big ? 4.5 : 3);
    this.ring(x, y, color, big ? 26 : 14, 'v');
    if (big) this.smoke(x, y, 0x6a6080, 3, 8, 6);
  },

  // --------------------------------------------------------- malhas
  addMesh(mesh, o) {
    this.group.add(mesh);
    this.meshes.push(Object.assign({ mesh, t: 0, life: 20 }, o));
    return mesh;
  },
  // arco de corte em leque (crescente) na cor do golpe
  slash(x, y, dir, color, o = {}) {
    const r = o.r || 22;
    const geo = new THREE.RingGeometry(r * 0.45, r, 32, 1, o.start !== undefined ? o.start : -0.9, o.len || 2.2);
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, 0.5, (d - r * 0.45) / (r * 0.55));
    }
    const mat = new THREE.MeshBasicMaterial({ map: this.tex.arc, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(this.W(x, y, 9));
    m.scale.set(dir, 1, 1);
    if (o.tilt) m.rotation.z = o.tilt * dir;
    const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex.arc, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    core.scale.setScalar(0.92);
    core.position.z = 0.2;
    m.add(core);
    this.addMesh(m, { life: o.life || 12, kind: 'slash', grow: o.grow || 0.03, mats: [mat, core.material] });
    return m;
  },
  ring(x, y, color, max = 40, mode = 'h') {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.copy(this.W(x, y, mode === 'h' ? 0 : 9));
    if (mode === 'h') { m.rotation.x = -Math.PI / 2; m.position.y += 1; }
    this.addMesh(m, { life: 18, kind: 'ring', max, mats: [m.material] });
  },
  pillar(x, color, life = 30, w = 18) {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(outer, inner);
    g.position.set(x, 130, 0);
    g.scale.set(w / 2, 260, w / 2);
    this.addMesh(g, { life, kind: 'pillar', w, mats: [outer.material, inner.material], x, color });
    this.ring(x, G.GROUND, color, w * 2.5);
  },
  // espinhos de pedra que brotam do chão (tremor)
  spikes(x, color = 0xb0641c) {
    const mat = G.Models.toon(0x6a5a50, { emissive: color, emissiveIntensity: 0.35 });
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(G.rand(3, 5), G.rand(14, 22), 5), mat);
      c.position.set(x + G.rand(-6, 6), -12, G.rand(-8, 8));
      c.rotation.z = G.rand(-0.3, 0.3);
      this.addMesh(c, { life: 34, kind: 'spike', rise: G.rand(9, 14) });
    }
    this.smoke(x, G.GROUND, 0x8a7060, 3, 9);
    this.sparks(x, G.GROUND - 4, color, 5, 2.5);
  },
  // projétil 3D acompanhando um Shot (devolve uma malha controlada pelo jogo)
  orbMesh(color, r = 4) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.8, 12, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.group.add(g);
    return g;
  },
  crescentMesh(color, r) {
    const m = this.slash(0, 0, 1, color, { r, life: 9999, grow: 0 });
    this.meshes = this.meshes.filter((e) => e.mesh !== m);
    return m;
  },
  dispose(mesh) {
    this.group.remove(mesh);
    mesh.traverse((o) => { if (o.geometry && o.geometry.type !== 'SphereGeometry') o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
  },

  // ---------------------------------------------------------- dragão
  // Dragão de energia: corpo em segmentos que segue uma curva senoidal
  // atravessando a tela, cabeça com chifres, rastro de fumaça e brasas.
  dragon(x, y, dir, color, color2) {
    const g = new THREE.Group();
    const segs = [];
    const bodyMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: color2 || 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 44; i++) {
      const r = 14 * (1 - i / 56);
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bodyMat);
      const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.5, 8, 6), coreMat);
      s.add(c);
      if (i % 3 === 1) { // barbatanas
        const fin = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r * 1.6, 4), bodyMat);
        fin.position.y = r * 1.1;
        s.add(fin);
      }
      g.add(s);
      segs.push(s);
    }
    const head = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(15, 14, 10), bodyMat);
    skull.scale.set(1.5, 0.9, 1);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 8), bodyMat);
    snout.rotation.z = -Math.PI / 2; snout.position.x = 16;
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(4, 14, 6), coreMat);
    jaw.rotation.z = -Math.PI / 2 - 0.35; jaw.position.set(14, -6, 0);
    head.add(skull, snout, jaw);
    for (const sz of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(2.2, 16, 6), coreMat);
      horn.position.set(-6, 10, sz * 5); horn.rotation.z = 0.9; horn.rotation.x = sz * 0.3;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      eye.position.set(6, 4, sz * 7);
      const wh = new THREE.Mesh(new THREE.ConeGeometry(0.8, 14, 4), coreMat);
      wh.position.set(10, -2, sz * 5); wh.rotation.z = -2.4;
      head.add(horn, eye, wh);
    }
    head.scale.setScalar(1.3);
    g.add(head);
    this.group.add(g);
    const light = new THREE.PointLight(color, 1.6, 220, 1.6);
    g.add(light);
    this.addMesh(g, { kind: 'dragon', life: 120, segs, head, light, x0: x, y0: y, dir, color, color2, mats: [bodyMat, coreMat] });
  },

  // --------------------------------------------- rastro da arma (fita)
  trail(owner, tipW, baseW, color, active) {
    let t = this.trails.get(owner);
    if (!t) {
      const N = 9;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
      geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(N * 2), 1));
      const idx = [];
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color(color) } },
        vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(mix(color, vec3(1.0), vA*vA*0.4), vA*0.85); }',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      t = { mesh, pts: [], N, seen: true };
      this.trails.set(owner, t);
    }
    t.seen = true;
    t.mesh.material.uniforms.color.value.set(color);
    if (active) t.pts.unshift([tipW.clone(), baseW.clone()]);
    else if (t.pts.length) t.pts.pop();
    if (t.pts.length > t.N) t.pts.length = t.N;
    const pos = t.mesh.geometry.attributes.position;
    const al = t.mesh.geometry.attributes.alpha;
    for (let i = 0; i < t.N; i++) {
      const p = t.pts[Math.min(i, t.pts.length - 1)];
      const a = t.pts.length ? Math.max(0, 1 - i / t.pts.length) * (i < t.pts.length ? 1 : 0) : 0;
      if (p) { pos.setXYZ(i * 2, p[0].x, p[0].y, p[0].z); pos.setXYZ(i * 2 + 1, p[1].x, p[1].y, p[1].z); }
      al.setX(i * 2, a * 0.9); al.setX(i * 2 + 1, 0);
    }
    pos.needsUpdate = true;
    al.needsUpdate = true;
  },

  // ---------------------------------------------------------- update
  update() {
    for (const p of this.parts) {
      p.life--;
      const k = p.life / p.max;
      p.vel.multiplyScalar(p.drag);
      p.vel.y += p.grav;
      p.sprite.position.add(p.vel);
      const s = p.size1 + (p.size0 - p.size1) * k;
      p.sprite.scale.set(s * (p.stretch ? 2.5 : 1), s, 1);
      p.sprite.material.opacity = p.alpha * Math.min(1, k * 2.5);
      p.sprite.material.rotation += p.spin;
      if (p.life <= 0) { p.sprite.visible = false; this.free.push(p); }
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const e of this.meshes) {
      e.t++;
      const k = 1 - e.t / e.life;
      if (e.kind === 'slash') {
        e.mesh.scale.x += Math.sign(e.mesh.scale.x) * e.grow; e.mesh.scale.y += e.grow;
        for (const m of e.mats) m.opacity = Math.min(1, k * 1.6);
      } else if (e.kind === 'ring') {
        const r = 2 + (e.max - 2) * (1 - k * k);
        e.mesh.scale.set(r, r, 1);
        e.mats[0].opacity = k;
      } else if (e.kind === 'pillar') {
        const w = e.w * (0.4 + 0.6 * Math.sin(Math.min(1, e.t / 6) * Math.PI / 2)) * k + 1;
        e.mesh.scale.set(w / 2, 260, w / 2);
        e.mats[0].opacity = 0.65 * k; e.mats[1].opacity = 0.9 * k;
        e.mesh.rotation.y += 0.2;
        if (e.t % 3 === 0) this.embers(e.x, G.GROUND, e.color, 2);
      } else if (e.kind === 'spike') {
        if (e.t < 6) e.mesh.position.y += e.rise / 6;
        if (e.t > e.life - 10) e.mesh.position.y -= 2;
      } else if (e.kind === 'dragon') {
        this.updateDragon(e);
      }
      else if (e.tick) e.tick(e, k);
      if (e.t >= e.life) { this.dispose(e.mesh); e.dead = true; }
    }
    this.meshes = this.meshes.filter((e) => !e.dead);
    for (const [owner, t] of this.trails) {
      if (!t.seen) { this.dispose(t.mesh); this.trails.delete(owner); }
      t.seen = false;
    }
  },
  dragonPos(e, t) {
    const x = e.x0 - e.dir * 220 + e.dir * t * 5.2;
    const y = e.y0 - 40 + Math.sin(t * 0.09) * 26 - Math.max(0, 30 - t) * 2;
    const z = 30 + Math.cos(t * 0.06) * 30;
    return new THREE.Vector3(x, G.GROUND - y, z);
  },
  updateDragon(e) {
    const t = e.t;
    const hp = this.dragonPos(e, t);
    const ahead = this.dragonPos(e, t + 1);
    e.head.position.copy(hp);
    e.head.lookAt(ahead);
    e.head.rotateY(-Math.PI / 2);
    e.segs.forEach((s, i) => s.position.copy(this.dragonPos(e, t - (i + 1) * 1.3)));
    const fade = Math.min(1, (e.life - t) / 20, t / 8);
    e.mats[0].opacity = 0.85 * fade; e.mats[1].opacity = 0.9 * fade;
    e.light.position.copy(hp);
    e.light.intensity = 1.6 * fade;
    if (t % 2 === 0) {
      this.particle({ tex: 'smoke', color: e.color, pos: hp.clone(), vel: new THREE.Vector3(G.rand(-0.5, 0.5), G.rand(-0.5, 0.5), 0), life: 35, size: 10, size1: 26, alpha: 0.5 });
      this.particle({ color: e.color2 || 0xffffff, pos: e.segs[G.irand(0, e.segs.length - 1)].position.clone(), vel: new THREE.Vector3(G.rand(-1, 1), G.rand(-1, 1), 0), life: 20, size: 3, size1: 0.5 });
    }
  },
  clear() {
    for (const e of this.meshes) this.dispose(e.mesh);
    this.meshes = [];
    for (const p of this.parts) { p.sprite.visible = false; this.free.push(p); }
    this.parts = [];
    for (const t of this.trails.values()) this.dispose(t.mesh);
    this.trails.clear();
  },
};
