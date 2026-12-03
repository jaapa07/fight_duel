// Ronin do Véu — mundo 3D (three.js). A lógica do jogo continua em 2D
// (x horizontal, y vertical em pixels); aqui cada entidade vira um plano com
// a folha de sprite e o cenário é montado em 3D com as texturas desenhadas.
'use strict';

G.R3 = {
  init() {
    const canvas = document.getElementById('world');
    this.canvas = canvas;
    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.useLegacyLights = true;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = G.Quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, G.W / G.H, 1, 4000);
    this.ambient = new THREE.AmbientLight(0x8a7ac0, 0.85);
    this.moon = new THREE.DirectionalLight(0xb8c4ff, 0.55);
    this.moon.position.set(-200, 400, 300);
    this.moon.castShadow = G.Quality.shadows;
    const sc = this.moon.shadow.camera;
    sc.left = -260; sc.right = 260; sc.top = 200; sc.bottom = -120; sc.near = 10; sc.far = 1400;
    this.moon.shadow.mapSize.set(G.Quality.shadowMap, G.Quality.shadowMap);
    this.moon.shadow.bias = -0.0008;
    this.moon.shadow.normalBias = 0.6;
    this.rim = new THREE.DirectionalLight(0xff9ad0, 0.35); // contraluz colorido
    this.rim.position.set(300, 160, -400);
    this.scene.add(this.ambient, this.moon, this.moon.target, this.rim, this.rim.target);
    this.env = new THREE.Group();
    this.dyn = new THREE.Group();
    this.scene.add(this.env, this.dyn);
    this.texCache = {};
    this.views = new Map();
    this.pool = { ring: [], pillar: [], box: [], shadow: [] };
    this.used = { ring: 0, pillar: 0, box: 0, shadow: 0 };
    this.stage = null;
    this.camX = 0; this.shake = 0; this.zoom = 0; this.yaw = 0;
    this.heroLight = new THREE.PointLight(0xffffff, 0, 120);
    this.scene.add(this.heroLight);
    this.geo = {
      plane: new THREE.PlaneGeometry(1, 1),
      ring: new THREE.RingGeometry(0.82, 1, 40),
      pillar: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true),
      box: new THREE.BoxGeometry(1, 1, 1),
      disc: new THREE.CircleGeometry(1, 20),
    };
    this.initPost();
  },

  // ----------------------------------------------- pós-processamento
  initPost() {
    const r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: G.Quality.msaa });
    this.composer = new THREE.EffectComposer(r, rt);
    this.composer.addPass(new THREE.RenderPass(this.scene, this.camera));
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.5, 1.15);
    this.bloom.enabled = G.Quality.bloom;
    this.composer.addPass(this.bloom);
    this.grade = new THREE.ShaderPass({
      uniforms: { tDiffuse: { value: null }, vig: { value: 0.9 }, sat: { value: 1.12 }, tint: { value: new THREE.Color(1, 1, 1) }, flash: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float vig; uniform float sat; uniform vec3 tint; uniform float flash; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float l = dot(c, vec3(0.299,0.587,0.114));
          c = mix(vec3(l), c, sat) * tint;
          c = c / (1.0 + max(vec3(0.0), c - 1.0) * 0.5);
          vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * vig;
          c = mix(c, vec3(1.0), flash);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.composer.addPass(this.grade);
    this.composer.addPass(new THREE.OutputPass());
    this.resize();
    addEventListener('resize', () => setTimeout(() => this.resize(), 0));
  },
  applyQuality() {
    const Q = G.Quality;
    this.moon.castShadow = Q.shadows;
    this.bloom.enabled = Q.bloom;
    this.resize();
  },
  resize() {
    const cssW = parseFloat(this.canvas.style.width) || G.W * 2;
    const dpr = Math.min(G.Quality.dpr, window.devicePixelRatio || 1);
    const w = Math.max(G.W * 2, Math.min(G.isMobile ? 1600 : 2560, Math.round(cssW * dpr)));
    const h = Math.round(w * G.H / G.W);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
  },

  // ---------------------------------------------------------- texturas
  tex(name, rx = 1, ry = 1) {
    const key = `${name}|${rx}|${ry}`;
    if (this.texCache[key]) return this.texCache[key];
    const t = new THREE.Texture(G.img[name]);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    this.texCache[key] = t;
    return t;
  },
  lambert(name, rx, ry, extra = {}) {
    return new THREE.MeshLambertMaterial(Object.assign({ map: this.tex(name, rx, ry), alphaTest: 0.5, side: THREE.DoubleSide }, extra));
  },

  // ------------------------------------------------------------ cenários
  setStage(key, length = 1600, terrain) {
    if (this.stage === key && this.length === length && this.tobj === terrain) return;
    this.tobj = terrain;
    const tkey = terrain ? JSON.stringify([terrain.pits, terrain.plats]) : '';
    if (this.stage === key && this.length === length && this.tkey === tkey) return;
    this.stage = key;
    this.length = length;
    this.tkey = tkey;
    this.pits = (terrain && terrain.pits) || [];
    this.plats = (terrain && terrain.plats) || [];
    for (const c of [...this.env.children]) { this.env.remove(c); }
    const STY = {
      rua:     { fog: 0x1a1436, amb: 0x8a7ac0, ground: 0x6a6090 },
      telhado: { fog: 0x121a3a, amb: 0x7a8ac8, ground: 0x7a6a7a },
      bosque:  { fog: 0x0e2018, amb: 0x6aa08a, ground: 0x5a7a5a },
      portao:  { fog: 0x24102e, amb: 0xa070b0, ground: 0x6a5090 },
    }[key];
    this.scene.fog = new THREE.Fog(STY.fog, 380, 1500);
    this.scene.background = new THREE.Color(STY.fog);
    this.ambient.color.setHex(STY.amb);
    const L = length + 900;
    // céu: plano distante com as faixas e estrelas desenhadas
    const sky = new THREE.Mesh(this.geo.plane, new THREE.MeshBasicMaterial({ map: this.tex(`bg_${key}_sky`, 4, 1), fog: false }));
    sky.scale.set(384 * 4 * 2.2, 216 * 2.2, 1);
    sky.position.set(length / 2, 150, -1300);
    this.env.add(sky);
    if (key !== 'portao') {
      const moon = new THREE.Mesh(this.geo.plane, new THREE.MeshBasicMaterial({ map: this.tex('prop_moon'), transparent: true, fog: false }));
      moon.scale.set(110, 110, 1);
      moon.position.set(length * 0.55, 330, -1250);
      this.env.add(moon);
      this.skyMoon = moon;
    } else this.skyMoon = null;
    // chão: faixa de trás inteira + faixa da frente cortada pelos buracos
    const gtex = `bg_${key}_ground`;
    const BZ = -16; // fundo das fendas
    const back = new THREE.Mesh(this.geo.plane, this.lambert(gtex, L / 16, (BZ + 440) / 48, { alphaTest: 0, side: THREE.FrontSide }));
    back.rotation.x = -Math.PI / 2;
    back.scale.set(L, BZ + 440, 1);
    back.position.set(length / 2, 0, (BZ - 440) / 2);
    this.env.add(back);
    const solid = [];
    let x0 = -450;
    for (const [a, b] of [...this.pits].sort((p, q) => p[0] - q[0])) { solid.push([x0, a]); x0 = b; }
    solid.push([x0, length + 450]);
    for (const [a, b] of solid) {
      const w = b - a;
      const g = new THREE.Mesh(this.geo.plane, this.lambert(gtex, w / 16, (80 - BZ) / 48, { alphaTest: 0, side: THREE.FrontSide }));
      g.rotation.x = -Math.PI / 2;
      g.scale.set(w, 80 - BZ, 1);
      g.position.set(a + w / 2, 0, (BZ + 80) / 2);
      this.env.add(g);
      // borda frontal (degrau) para dar espessura ao chão
      const lip = new THREE.Mesh(this.geo.box, this.lambert(gtex, w / 16, 1, { alphaTest: 0 }));
      lip.scale.set(w, 24, 4);
      lip.position.set(a + w / 2, -12, 80);
      this.env.add(lip);
    }
    for (const P of this.pits) this.builders.pit.call(this, P, gtex, BZ, key);
    for (const P of this.plats) this.builders.platform.call(this, P, key);
    this.lights = [];
    const B = this.builders;
    const kit = G.Kit && G.Kit.ready;
    const TR = kit ? () => {} : B.trees; // árvores 3D do KayKit no lugar das planas
    if (key === 'rua') { B.houseRow.call(this, -120, 0.85, 0.1); B.houseRow.call(this, -300, 1.2, 0.6); B.lanterns.call(this, -26); TR.call(this, -170, 7, 0.9); B.fences.call(this, 62); }
    if (key === 'telhado') { B.houseRow.call(this, -170, 0.9, 0.3, -46); B.houseRow.call(this, -360, 1.3, 0.7, -20); B.roofTop.call(this); }
    if (key === 'bosque') { TR.call(this, -60, 34, 1); TR.call(this, -170, 30, 1.4); TR.call(this, -320, 24, 1.8); B.lanterns.call(this, -30); TR.call(this, 70, 9, 0.8, true); }
    if (key === 'portao') { B.gates.call(this); B.crystals.call(this); TR.call(this, -260, 14, 1.6); }
    this.env.traverse((o) => { const mt = o.isMesh && (Array.isArray(o.material) ? o.material[0] : o.material); if (mt && !mt.transparent && mt.isMeshLambertMaterial) { o.receiveShadow = true; o.castShadow = o.geometry === this.geo.box; } });
    if (kit) G.Kit.scatter(this, key);
    if (G.Ambient) G.Ambient.build(this, key);
  },

  builders: {
    // fenda no chão: paredes de pedra, fundo escuro com brilho e névoa
    pit([a, b], gtex, BZ, key) {
      const w = b - a, D = 170, depth = 80 - BZ;
      const glowC = { rua: 0x5a3aa0, telhado: 0x2a4a9a, bosque: 0x1a6a4a, portao: 0xb03a9a }[key] || 0x4a3a8a;
      const wallM = this.lambert(gtex, w / 16, D / 16, { alphaTest: 0, color: 0x8a80a8, emissive: glowC, emissiveIntensity: 0.25 });
      const backW = new THREE.Mesh(this.geo.box, wallM);
      backW.scale.set(w, D, 2);
      backW.position.set(a + w / 2, -D / 2, BZ - 1);
      this.env.add(backW);
      for (const x of [a, b]) {
        const side = new THREE.Mesh(this.geo.box, this.lambert(gtex, depth / 16, D / 16, { alphaTest: 0, color: 0x9a90b8, emissive: glowC, emissiveIntensity: 0.25 }));
        side.scale.set(2, D, depth);
        side.position.set(x + (x === a ? -1 : 1), -D / 2, (BZ + 80) / 2);
        this.env.add(side);
        // borda clara no topo da beirada
        const rim = new THREE.Mesh(this.geo.box, new THREE.MeshLambertMaterial({ color: 0xc8c0e0 }));
        rim.scale.set(3, 2, depth);
        rim.position.set(x, -0.5, (BZ + 80) / 2);
        this.env.add(rim);
      }
      const bottom = new THREE.Mesh(this.geo.plane, new THREE.MeshBasicMaterial({ color: 0x05030a }));
      bottom.rotation.x = -Math.PI / 2;
      bottom.scale.set(w, depth, 1);
      bottom.position.set(a + w / 2, -D, (BZ + 80) / 2);
      this.env.add(bottom);
      // brilho subindo do fundo
      for (let i = 0; i < 3; i++) {
        const gl = new THREE.Mesh(this.geo.plane, new THREE.MeshBasicMaterial({ map: G.VFX && G.VFX.tex ? G.VFX.tex.soft : null, color: glowC, transparent: true, opacity: 0.55 - i * 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
        gl.scale.set(w * 1.3, 70, 1);
        gl.position.set(a + w / 2, -62 + i * 16, BZ + 6 + i * 26);
        this.env.add(gl);
      }
    },
    // plataforma: tábua/laje com pilares até o chão (ou até o fundo da fenda)
    platform([a, b, h], key) {
      const w = b - a;
      const S = {
        rua:     { tex: 'tile_roof', color: 0xb08060, post: 0x6a4a3a },
        telhado: { tex: 'tile_roof', color: 0xc07080, post: 0x5a3a4a },
        bosque:  { tex: 'tile_wall', color: 0x8aa070, post: 0x5a4a30 },
        portao:  { tex: 'tile_wall', color: 0x9a80d0, post: 0x4a2a6a },
      }[key] || { tex: 'tile_wall', color: 0xa0a0a0, post: 0x505050 };
      const slab = new THREE.Mesh(this.geo.box, this.lambert(S.tex, w / 16, 1, { alphaTest: 0, color: S.color }));
      slab.scale.set(w, 8, 30);
      slab.position.set(a + w / 2, h - 4, 0);
      this.env.add(slab);
      const top = new THREE.Mesh(this.geo.box, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: key === 'portao' ? 0xa040c0 : 0x000000, emissiveIntensity: 0.6 }));
      top.scale.set(w, 1.2, 30.5);
      top.position.set(a + w / 2, h + 0.2, 0);
      top.material.color.setHex(key === 'portao' ? 0xe0a0ff : 0xe8dcc0);
      this.env.add(top);
      const overPit = (x) => this.pits.some(([p, q]) => x > p && x < q);
      for (const x of [a + 5, b - 5]) {
        const bottom = overPit(x) ? -170 : 0;
        const post = new THREE.Mesh(this.geo.box, new THREE.MeshLambertMaterial({ color: S.post }));
        post.scale.set(4, h - 8 - bottom, 4);
        post.position.set(x, (h - 8 + bottom) / 2, -12);
        this.env.add(post);
      }
      if (key === 'portao') { // cristal flutuando embaixo
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xe070a0, emissive: 0x8a2a6a, flatShading: true }));
        c.scale.set(5, 9, 5); c.position.set(a + w / 2, h - 18, 0);
        this.env.add(c);
      }
    },
    // Fileira de casas: caixas com as fachadas desenhadas + telhado em prisma.
    houseRow(z, scale, dark, yOff = 0) {
      const LAYOUT = [[3, 3], [4, 2], [3, 4], [5, 2], [3, 3], [4, 4], [3, 2], [4, 3], [2, 3], [5, 3]];
      let x = -300 + (z % 50);
      let i = Math.abs(Math.round(z)) % LAYOUT.length;
      const tint = new THREE.Color(1 - dark * 0.55, 1 - dark * 0.55, 1 - dark * 0.4);
      while (x < this.length + 300) {
        const [cols, floors] = LAYOUT[i++ % LAYOUT.length];
        const w = cols * 16 * scale, h = floors * 16 * scale, d = 46 * scale;
        const front = this.lambert('tile_window', cols, floors, { color: tint, emissive: 0x6a4a20, emissiveMap: this.tex('tile_window', cols, floors), emissiveIntensity: 0.55 - dark * 0.35, alphaTest: 0 });
        const side = this.lambert('tile_wall', 3, floors, { color: tint, alphaTest: 0 });
        const mats = [side, side, side, side, front, side];
        const box = new THREE.Mesh(this.geo.box, mats);
        box.scale.set(w, h, d);
        box.position.set(x + w / 2, h / 2 + yOff, z);
        this.env.add(box);
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.62, d * 0.62, w + 6, 3, 1),
          this.lambert('tile_roof', 1, cols * 2, { color: tint, alphaTest: 0 }));
        roof.rotation.z = Math.PI / 2;
        roof.rotation.x = Math.PI / 6;
        roof.position.set(x + w / 2, h + d * 0.28 + yOff, z);
        this.env.add(roof);
        x += w + (8 + (i * 13) % 22) * scale;
      }
    },
    lanterns(z) {
      for (let x = 120; x < this.length; x += 210) {
        const pole = new THREE.Mesh(this.geo.box, this.lambert('prop_pole', 1, 3, { alphaTest: 0 }));
        pole.scale.set(3, 46, 3);
        pole.position.set(x, 23, z);
        const lamp = new THREE.Mesh(this.geo.box, this.lambert('prop_lantern', 1, 1, { emissive: 0xffa040, emissiveMap: this.tex('prop_lantern'), emissiveIntensity: 1 }));
        lamp.scale.set(12, 15, 12);
        lamp.position.set(x, 52, z);
        this.env.add(pole, lamp);
        if (this.lights.length < 6) {
          const pl = new THREE.PointLight(0xffa040, 0.75, 150, 1.8);
          pl.position.set(x, 52, z + 10);
          this.env.add(pl);
          this.lights.push(pl);
        }
      }
    },
    trees(z, n, scale, front) {
      const step = (this.length + 600) / n;
      for (let i = 0; i < n; i++) {
        const x = -300 + i * step + ((i * 37) % 23);
        const s = scale * (0.85 + ((i * 17) % 10) / 30);
        const mat = this.lambert('prop_tree', 1, 1, front ? { color: 0x404060 } : {});
        for (const r of [0, Math.PI / 2]) {
          const t = new THREE.Mesh(this.geo.plane, mat);
          t.scale.set(28 * s * 1.6, 26 * s * 1.6, 1);
          t.rotation.y = r + 0.4;
          t.position.set(x, 13 * s * 1.6, z - ((i * 29) % 40));
          this.env.add(t);
        }
      }
    },
    fences(z) {
      for (let x = 40; x < this.length; x += 330) {
        if (this.pits.some(([a, b]) => x > a - 40 && x < b + 40)) continue;
        const f = new THREE.Mesh(this.geo.plane, this.lambert('prop_fence', 3, 1, { color: 0x8080a0 }));
        f.scale.set(48 * 1.4, 11 * 1.4, 1);
        f.position.set(x, 8, z);
        this.env.add(f);
      }
    },
    roofTop() {
      // borda de telhado em primeiro plano
      let x0 = -450;
      const segs = [];
      for (const [a, b] of [...this.pits].sort((p, q) => p[0] - q[0])) { segs.push([x0, a]); x0 = b; }
      segs.push([x0, this.length + 450]);
      for (const [a, b] of segs) {
        const edge = new THREE.Mesh(this.geo.box, this.lambert('tile_roof', (b - a) / 16, 1, { alphaTest: 0 }));
        edge.scale.set(b - a, 12, 30);
        edge.position.set((a + b) / 2, -2, 70);
        this.env.add(edge);
      }
    },
    gates() {
      const purple = new THREE.MeshLambertMaterial({ color: 0x7a4ac8, emissive: 0x2a1048 });
      const beam = new THREE.MeshLambertMaterial({ color: 0x5a3498, emissive: 0x1a0830 });
      for (let x = 200; x < this.length + 200; x += 420) {
        for (const dx of [-70, 70]) {
          const p = new THREE.Mesh(this.geo.box, purple);
          p.scale.set(12, 150, 12);
          p.position.set(x + dx, 75, -90);
          this.env.add(p);
        }
        for (const [y, w] of [[150, 190], [128, 160]]) {
          const b = new THREE.Mesh(this.geo.box, beam);
          b.scale.set(w, 8, 14);
          b.position.set(x, y, -90);
          this.env.add(b);
        }
        const glow = new THREE.Mesh(this.geo.plane, new THREE.MeshBasicMaterial({ color: 0xe070a0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
        glow.scale.set(128, 120, 1);
        glow.position.set(x, 64, -92);
        this.env.add(glow);
      }
    },
    crystals() {
      this.crystalMeshes = [];
      const mat = new THREE.MeshLambertMaterial({ color: 0xe070a0, emissive: 0x8a2a6a, flatShading: true });
      const geo = new THREE.OctahedronGeometry(1, 0);
      for (let i = 0; i < 18; i++) {
        const c = new THREE.Mesh(geo, mat);
        const s = 6 + (i * 7) % 10;
        c.scale.set(s, s * 1.8, s);
        c.position.set(-200 + i * (this.length + 400) / 18, 20 + (i * 23) % 50, -40 - (i * 53) % 200);
        c.userData.base = c.position.y;
        this.env.add(c);
        this.crystalMeshes.push(c);
        if (i % 4 === 0 && this.lights.length < 6) {
          const pl = new THREE.PointLight(0xe070a0, 1.1, 160, 1.6);
          pl.position.copy(c.position);
          this.env.add(pl);
          this.lights.push(pl);
        }
      }
    },
  },

  // ------------------------------------------------------------ câmera
  setCam(camX, opt = {}) {
    this.camX = camX;
    this.focus = opt.focus !== undefined ? opt.focus : camX + G.W / 2;
  },
  updateCamera() {
    const cx = this.camX + G.W / 2;
    const dist = 400 - this.zoom;
    const lead = (this.focus - cx) * 0.18 + this.yaw;
    const sx = this.shake ? (Math.random() * 2 - 1) * Math.min(5, this.shake / 2) : 0;
    const sy = this.shake ? (Math.random() * 2 - 1) * Math.min(4, this.shake / 3) : 0;
    this.camera.position.set(cx + lead + sx, 96 - this.zoom * 0.15 + sy, dist);
    this.camera.lookAt(cx + lead * 0.4, 56 - this.zoom * 0.08, 0);
    if (this.crystalMeshes && this.stage === 'portao') {
      const t = performance.now() / 1000;
      this.crystalMeshes.forEach((c, i) => { c.rotation.y = t * 0.6 + i; c.position.y = c.userData.base + Math.sin(t + i) * 4; });
    }
  },

  // ------------------------------------------- sprites de entidades
  begin() {
    this.touched = new Set();
    for (const k of Object.keys(this.used)) this.used[k] = 0;
  },
  sprite(owner, anim, x, y, flip, o = {}) {
    let v = this.views.get(owner);
    if (!v || v.sheet !== anim.sheet) {
      if (v) this.dyn.remove(v.mesh);
      const img = G.img[anim.sheet];
      const t = new THREE.Texture(img);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      const lit = o.unlit
        ? new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide })
        : new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0xb0b0b8, alphaTest: 0.5, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(this.geo.plane, lit);
      this.dyn.add(mesh);
      v = { sheet: anim.sheet, mesh, tex: t, mat: lit };
      this.views.set(owner, v);
    }
    this.touched.add(owner);
    const m = anim.meta;
    const [w, h] = m.cell;
    const [ox, oy] = m.origin;
    const img = G.img[anim.sheet];
    const a = m.anims[anim.name];
    v.tex.repeat.set(w / img.width, h / img.height);
    v.tex.offset.set((anim.frame * w) / img.width, 1 - ((a.row + 1) * h) / img.height);
    const s = o.scale || 1;
    const f = flip ? -1 : 1;
    const wy = G.GROUND - y;
    v.mesh.scale.set(w * f * s, h * s, 1);
    v.mesh.position.set(x + (w / 2 - ox) * f * s, wy + (oy - h / 2) * s, o.z || 0);
    const mat = v.mat;
    if (mat.emissive) {
      if (o.flash) mat.emissive.setHex(0xffffff);
      else mat.emissive.setHex(o.emissive || 0xb0b0b8);
      mat.color.setHex(o.tint || 0xffffff);
    }
    mat.opacity = o.alpha !== undefined ? o.alpha : 1;
    mat.transparent = o.unlit || mat.opacity < 1;
    v.mesh.visible = !o.hidden;
    if (o.shadow) this.shadow(x, o.shadow, o.z || 0);
  },
  _pool(kind, make) {
    const list = this.pool[kind];
    let m = list[this.used[kind]];
    if (!m) { m = make(); list.push(m); this.dyn.add(m); }
    this.used[kind]++;
    m.visible = true;
    return m;
  },
  shadow(x, r, z, y) {
    const m = this._pool('shadow', () => {
      const s = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
      s.rotation.x = -Math.PI / 2;
      return s;
    });
    m.scale.set(r, r * 0.6, 1);
    let gy = 0;
    if (y !== undefined && G.scene && G.scene.supportY) {
      const sy = G.scene.supportY(x, y);
      if (sy === Infinity) { m.visible = false; return; }
      gy = G.GROUND - sy;
    }
    m.position.set(x, gy + 0.4, z);
  },
  additive(color) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  },
  ring(x, y, r, color, alpha) {
    const m = this._pool('ring', () => { const k = new THREE.Mesh(this.geo.ring, this.additive(0xffffff)); k.rotation.x = -Math.PI / 2; return k; });
    m.material.color.set(color);
    m.material.opacity = alpha;
    m.scale.set(r, r, 1);
    m.position.set(x, G.GROUND - y + 1, 0);
  },
  pillar(x, w, color, alpha) {
    const m = this._pool('pillar', () => new THREE.Mesh(this.geo.pillar, this.additive(0xffffff)));
    m.material.color.set(color);
    m.material.opacity = alpha;
    m.scale.set(w / 2, 260, w / 2);
    m.position.set(x, 130, 0);
  },
  box(x, y, w, h, color, alpha) {
    const m = this._pool('box', () => new THREE.Mesh(this.geo.box, this.additive(0xffffff)));
    m.material.color.set(color);
    m.material.opacity = alpha;
    m.scale.set(w, h, 20);
    m.position.set(x, G.GROUND - y, 0);
  },
  setHeroLight(x, y, color, intensity) {
    this.heroLight.position.set(x, G.GROUND - y + 20, 30);
    this.heroLight.color.set(color);
    this.heroLight.intensity = intensity;
  },
  end() {
    for (const [owner, v] of this.views) {
      if (!this.touched.has(owner)) {
        this.dyn.remove(v.mesh);
        v.tex.dispose();
        v.mat.dispose();
        this.views.delete(owner);
      }
    }
    for (const k of Object.keys(this.pool)) this.pool[k].forEach((m, i) => { m.visible = i < this.used[k]; });
    if (this.shake > 0) this.shake--;
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  },
  clearSprites() {
    for (const v of this.views.values()) { this.dyn.remove(v.mesh); v.tex.dispose(); v.mat.dispose(); }
    this.views.clear();
    this.heroLight.intensity = 0;
  },

  // mundo (x, y do jogo) -> pixel da HUD
  project(x, y, z = 0) {
    const v = new THREE.Vector3(x, G.GROUND - y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * G.W, y: (1 - v.y) / 2 * G.H };
  },
};
