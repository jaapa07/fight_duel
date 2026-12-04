// Ronin do Véu — atmosfera: pétalas, vaga-lumes, brasas, poeira mágica,
// halo da lua e névoa baixa. Partículas em GPU (THREE.Points + shader).
'use strict';

G.Ambient = {
  STY: {
    rua:     { n: 260, color: [1.0, 0.62, 0.8], color2: [1.0, 0.85, 0.92], size: 5, fall: 0.25, drift: 0.5, kind: 0, fog: 0x3a2a60 },
    telhado: { n: 220, color: [1.0, 0.55, 0.25], color2: [1.0, 0.85, 0.4], size: 3.5, fall: -0.35, drift: 1.4, kind: 1, fog: 0x2a3a70 },
    bosque:  { n: 200, color: [0.7, 1.0, 0.45], color2: [1.0, 1.0, 0.6], size: 4, fall: 0.0, drift: 0.25, kind: 2, fog: 0x1a4030 },
    portao:  { n: 260, color: [1.0, 0.45, 0.85], color2: [0.7, 0.6, 1.0], size: 3.5, fall: -0.5, drift: 0.3, kind: 1, fog: 0x4a1a50 },
    cripta:  { n: 160, color: [0.5, 1.0, 0.8], color2: [0.8, 1.0, 0.9], size: 3, fall: -0.15, drift: 0.2, kind: 2, fog: 0x1a3a30 },
    neve:    { n: 360, color: [1.0, 1.0, 1.0], color2: [0.8, 0.9, 1.0], size: 4.5, fall: 0.6, drift: 0.8, kind: 0, fog: 0x6a8ab0 },
    biblio:  { n: 200, color: [0.5, 0.8, 1.0], color2: [0.9, 0.7, 1.0], size: 3, fall: -0.2, drift: 0.2, kind: 2, fog: 0x1a3a5a },
    ninho:   { n: 280, color: [1.0, 0.5, 0.15], color2: [1.0, 0.85, 0.3], size: 3.5, fall: -0.6, drift: 0.6, kind: 1, fog: 0x5a1a0a },
  },
  build(R, key) {
    const S = this.STY[key];
    if (this.points) { R.env.remove(this.points); }
    if (!S) { this.points = null; return; }
    const n = Math.round(S.n * (G.Quality ? G.Quality.particles : 1));
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = Math.random() * 700 - 350;
      pos[i * 3 + 1] = Math.random() * 220;
      pos[i * 3 + 2] = Math.random() * 360 - 260;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, camX: { value: 0 }, c1: { value: new THREE.Vector3(...S.color) }, c2: { value: new THREE.Vector3(...S.color2) },
        size: { value: S.size }, fall: { value: S.fall }, drift: { value: S.drift }, kind: { value: S.kind }, scale: { value: 400 } },
      vertexShader: `uniform float t; uniform float camX; uniform float size; uniform float fall; uniform float drift; uniform float scale;
        attribute float seed; varying float vSeed; varying float vA;
        void main(){
          vec3 p = position;
          float tt = t * (0.6 + seed * 0.8);
          p.y = mod(p.y - fall * tt * 0.5, 220.0);
          p.x = mod(p.x + drift * tt * 0.4 + sin(tt * 0.02 + seed * 40.0) * 12.0 - camX + 350.0, 700.0) - 350.0 + camX;
          p.z += cos(tt * 0.015 + seed * 20.0) * 8.0;
          vSeed = seed;
          vA = smoothstep(0.0, 20.0, p.y) * smoothstep(220.0, 180.0, p.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = size * (0.6 + seed) * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float t; uniform vec3 c1; uniform vec3 c2; uniform float kind; varying float vSeed; varying float vA;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float a;
          if (kind < 0.5) { // pétala
            float ang = t * 0.03 + vSeed * 6.28;
            q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
            q.x *= 2.0;
            a = smoothstep(0.25, 0.18, length(q)) ;
          } else { // brilho suave
            a = smoothstep(0.5, 0.0, length(q));
            a = a * a;
          }
          float blink = kind > 1.5 ? 0.35 + 0.65 * max(0.0, sin(t * 0.05 + vSeed * 30.0)) : 1.0;
          vec3 col = mix(c1, c2, vSeed) * (kind > 0.5 ? 1.6 : 1.0);
          gl_FragColor = vec4(col, a * vA * blink);
        }`,
      transparent: true, depthWrite: false,
      blending: S.kind === 0 ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    R.env.add(this.points);
    // névoa baixa: planos translúcidos que deslizam devagar
    this.mist = [];
    const mistTex = G.Models.canvasTex('mist', 256, 64, (c, W, H) => {
      for (let i = 0; i < 30; i++) {
        const x = (i * 97) % W, y = H / 2 + Math.sin(i) * 10, r = 20 + (i * 13) % 30;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
    });
    mistTex.wrapS = THREE.RepeatWrapping;
    for (let i = 0; i < 3; i++) {
      const t = mistTex.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, color: S.fog, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.scale.set(1400, 50, 1);
      m.position.set(R.length / 2, 14 + i * 6, -60 - i * 110);
      R.env.add(m);
      this.mist.push(m);
    }
    // halo da lua
    if (R.skyMoon) {
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: G.VFX.tex.soft, color: 0x8a90ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.set(420, 420, 1);
      halo.position.copy(R.skyMoon.position).add(new THREE.Vector3(0, 0, -5));
      R.env.add(halo);
    }
  },
  update(R) {
    if (!this.points) return;
    const u = this.points.material.uniforms;
    u.t.value += 1;
    u.camX.value = R.camX + G.W / 2;
    u.scale.value = R.renderer.domElement.height * 0.9;
    this.mist.forEach((m, i) => { m.material.map.offset.x += 0.0004 * (i + 1); });
  },
};
