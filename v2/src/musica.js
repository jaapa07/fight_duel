/* Ronin do Véu — trilha sonora autoral.
   Composição própria em escalas japonesas, tocada por síntese no navegador:
   koto e shamisen (corda Karplus-Strong), shakuhachi (seno com sopro), baixo,
   taiko (odaiko e shime), kane (sino), hyoshigi (madeira) e pad de cordas.
   Nada é baixado: as notas são geradas uma vez e guardadas em cache.
   A camada "combate" (tambores, solo) sobe e desce com a intensidade da luta. */
window.RoninMusica = (() => {
  let AC = null, wet = null, cur = null, timer = null, vol = null, on = true, duck = 1, inten = 1, asked;
  const cache = new Map();
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ------------------------------------------------------------ instrumentos
  function make(seconds, fill) {
    const sr = AC.sampleRate, n = Math.ceil(seconds * sr), b = AC.createBuffer(1, n, sr), d = b.getChannelData(0);
    fill(d, sr, n);
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
    const fade = Math.min(n, sr * 0.03 | 0);
    for (let i = 0; i < n; i++) { d[i] *= 0.9 / (pk || 1); if (i > n - fade) d[i] *= (n - i) / fade; }
    return b;
  }
  // corda dedilhada com atraso fracionário (afinação precisa em qualquer nota)
  function string(f, seconds, bright, damp, buzz) {
    return make(seconds, (d, sr, n) => {
      let L = sr / f - 0.5, N = Math.floor(L), fr = L - N;
      if (fr < 0.1) { N -= 1; fr += 1; }
      const C = (1 - fr) / (1 + fr), buf = new Float32Array(N), a = Math.exp(-2 * Math.PI * (1200 + 9000 * bright) / sr);
      let s = 0; for (let i = 0; i < N; i++) { s = (1 - a) * (Math.random() * 2 - 1) + a * s; buf[i] = s; }
      let idx = 0, last = 0, ax = 0, ay = 0;
      for (let i = 0; i < n; i++) {
        const x = buf[idx], avg = damp * 0.5 * (x + last); last = x;
        const ap = C * avg + ax - C * ay; ax = avg; ay = ap;
        buf[idx] = ap; idx = (idx + 1) % N;
        d[i] = buzz ? Math.tanh(x * (1 + buzz)) : x;
      }
    });
  }
  function flute(f) {
    return make(3, (d, sr, n) => {
      let ph = 0, low = 0, band = 0;
      const F = 2 * Math.sin(Math.PI * Math.min(5000, f * 2) / sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr, vib = 1 + 0.006 * Math.min(1, Math.max(0, (t - 0.25) / 0.4)) * Math.sin(2 * Math.PI * 5.2 * t);
        ph += 2 * Math.PI * f * vib / sr;
        const nz = Math.random() * 2 - 1; low += F * band; const high = nz - low - 0.5 * band; band += F * high;
        const att = Math.min(1, t / 0.07), body = att * (0.78 + 0.22 * Math.exp(-t / 0.4)) * Math.exp(-t / 9);
        d[i] = body * (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.07 * Math.sin(3 * ph)) + band * (0.05 + 0.3 * Math.exp(-t / 0.06)) * att;
      }
    });
  }
  function bass(f) {
    return make(1.4, (d, sr, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / sr, e = Math.min(1, t / 0.004) * Math.exp(-t / 0.38), w = 2 * Math.PI * f * t;
        d[i] = e * (Math.sin(w) + 0.45 * Math.sin(2 * w) + 0.2 * Math.sin(3 * w) + 0.08 * Math.sin(4 * w));
      }
    });
  }
  const DRUM = {
    odaiko: () => make(1.3, (d, sr, n) => {
      let ph = 0, lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, f = 48 + 70 * Math.exp(-t / 0.045); ph += 2 * Math.PI * f / sr;
        lp += 0.08 * ((Math.random() * 2 - 1) - lp);
        d[i] = Math.sin(ph) * Math.exp(-t / 0.42) + 0.6 * Math.sin(2 * Math.PI * 205 * t) * Math.exp(-t / 0.08) + 0.3 * Math.sin(2 * Math.PI * 410 * t) * Math.exp(-t / 0.03) + 1.4 * lp * Math.exp(-t / 0.03);
      }
    }),
    shime: () => make(0.35, (d, sr, n) => {
      let lo = 0, b = 0; const F = 2 * Math.sin(Math.PI * 1900 / sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr, nz = Math.random() * 2 - 1; lo += F * b; b += F * (nz - lo - 0.6 * b);
        d[i] = Math.sin(2 * Math.PI * (370 + 60 * Math.exp(-t / 0.01)) * t) * Math.exp(-t / 0.08) + 0.6 * b * Math.exp(-t / 0.035);
      }
    }),
    kane: () => make(1.8, (d, sr, n) => {
      const R = [1, 2.41, 3.93, 5.32, 6.84], D = [0.9, 0.5, 0.35, 0.22, 0.15];
      for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; for (let k = 0; k < 5; k++) v += Math.sin(2 * Math.PI * 1180 * R[k] * t) * Math.exp(-t / D[k]) / (k + 1); d[i] = v; }
    }),
    chappa: () => make(0.4, (d, sr, n) => {
      let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, nz = Math.random() * 2 - 1; lp += 0.35 * (nz - lp);
        d[i] = (nz - lp) * Math.exp(-t / 0.11) + 0.25 * (Math.sin(2 * Math.PI * 3150 * t) + Math.sin(2 * Math.PI * 4720 * t) + Math.sin(2 * Math.PI * 6080 * t)) * Math.exp(-t / 0.07); }
    }),
    hyoshigi: () => make(0.16, (d, sr, n) => {
      for (let i = 0; i < n; i++) { const t = i / sr; d[i] = Math.sin(2 * Math.PI * 1650 * t) * Math.exp(-t / 0.025) + 0.6 * Math.sin(2 * Math.PI * 2380 * t) * Math.exp(-t / 0.014) + (Math.random() * 2 - 1) * Math.exp(-t / 0.004); }
    }),
  };
  function sample(inst, m) {
    const k = inst + m; if (cache.has(k)) return cache.get(k);
    let b;
    if (DRUM[inst]) b = DRUM[inst]();
    else { const f = mtof(m);
      b = inst === 'koto' ? string(f, 2.4, 0.55, 0.9985, 0) : inst === 'shamisen' ? string(f, 1.1, 0.95, 0.993, 0.8)
        : inst === 'flute' ? flute(f) : bass(f); }
    cache.set(k, b); return b;
  }
  function reverb() {
    const sr = AC.sampleRate, n = sr * 2.6 | 0, b = AC.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, k = 0.15 + 0.8 * Math.min(1, t / 2); lp += (1 - k) * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.exp(-t / 0.55) * (t < 0.012 ? t / 0.012 : 1); } }
    const cv = AC.createConvolver(); cv.buffer = b; return cv;
  }

  // ------------------------------------------------------------ composição
  // Cada parte: instrumento, volume, oitava (semitons), camada, envio para o reverb e compassos de 16 semicolcheias.
  // Notas: '1'..'9','a'..'f' = graus da escala (1 = tônica); '-' prolonga; '.' pausa. Tambores: 'X' forte, 'x' fraco.
  // Pad: um caractere por compasso (grau da fundamental do acorde).
  const HIRA = [0, 2, 3, 7, 8], YO = [0, 2, 5, 7, 9], INSEN = [0, 1, 5, 7, 10], IN = [0, 1, 5, 7, 8], IWATO = [0, 1, 5, 6, 10];
  const R = (s, n) => Array(n).fill(s), E = '................';
  const TRACKS = {
    // "Lua sobre o Véu" — menus
    titulo: { bpm: 72, root: 50, scale: HIRA, bars: 8, parts: [
      { i: 'koto', v: 0.42, o: 0, send: 0.5, p: ['1.4.6.4.8.6.4.6.', '1.4.6.4.9.8.6.4.', '3.5.8.5.a.8.5.8.', '2.4.7.4.9.7.4.7.', '4.6.9.6.b.9.6.9.', '3.6.8.6.a.8.6.8.', '2.4.7.4.9.7.6.4.', '1.4.6.9.b...6...'] },
      { i: 'flute', v: 0.36, o: 12, send: 0.6, p: ['6-------5---4---', '3-------4-------', '5---6---7-------', '6---------------', '8-------7---6---', '5-------6---4---', '3---4---5---7---', '6---------------'] },
      { i: 'pad', v: 0.09, o: 12, send: 0.7, p: '11324321' },
      { i: 'bass', v: 0.35, o: -12, send: 0.2, p: ['1' + E.slice(1), '1' + E.slice(1), '3' + E.slice(1), '2' + E.slice(1), '4' + E.slice(1), '3' + E.slice(1), '2' + E.slice(1), '1' + E.slice(1)] },
      { i: 'kane', v: 0.18, send: 0.8, p: ['x' + E.slice(1), E, E, E, 'x' + E.slice(1), E, E, E] },
    ] },
    // "Lanternas" — vilas
    vila: { bpm: 100, root: 55, scale: YO, bars: 8, parts: [
      { i: 'shamisen', v: 0.36, o: 0, send: 0.3, p: ['1.3.4.3.6.4.3.4.', '1.3.4.3.7.6.4.3.', '3.4.6.4.8.6.4.6.', '2.4.5.4.7.5.4.2.', '4.6.8.6.9.8.6.4.', '3.6.8.6.a.8.6.8.', '2.4.6.4.7.6.4.2.', '1.3.4.6.8...6...'] },
      { i: 'flute', v: 0.34, o: 12, send: 0.5, p: ['5-4-3---1-2-3---', '5-6-8---6-5-3---', '4-5-6---8-6-5---', '4-----3-2-------', '6-8-9---8-6-5---', '6-5-3---5-6-8---', '9-8-6---5-4-3---', '1---------------'] },
      { i: 'bass', v: 0.4, o: -12, send: 0.15, p: ['1.......4.......', '1.......4.......', '3.......4.......', '2.......4.......', '4.......6.......', '3.......6.......', '2.......4.......', '1.......1.......'] },
      { i: 'pad', v: 0.06, o: 12, send: 0.6, p: '11324321' },
      { i: 'hyoshigi', v: 0.22, send: 0.3, p: R('x.......x.......', 8) },
      { i: 'shime', v: 0.22, send: 0.3, p: R('....x.......x.x.', 8) },
    ] },
    // "Lâmina Rubra" — capítulo 1
    batalha1: { bpm: 138, root: 52, scale: INSEN, bars: 8, parts: [
      { i: 'shamisen', v: 0.4, o: 0, send: 0.2, p: ['1.1.3.1.4.1.5.4.', '1.1.3.1.4.3.2.1.', '1.1.3.1.4.1.6.5.', '4.4.3.4.5.4.3.2.', '6.6.5.6.8.6.5.4.', '6.6.5.6.9.8.6.5.', '4.4.3.4.6.5.4.3.', '2.2.1.2.3.2.1...'] },
      { i: 'bass', v: 0.38, o: -12, send: 0.1, p: ['1.....1.1.....1.', '1.....1.1.....1.', '1.....1.1.....1.', '4.....4.3.....2.', '6.....6.5.....4.', '6.....6.5.....4.', '4.....4.3.....3.', '2.....2.1.......'] },
      { i: 'odaiko', v: 0.6, send: 0.25, layer: 1, p: ['X.....x.X.....x.', 'X.....x.X.....x.', 'X.....x.X.....x.', 'X.....x.X.x.X.X.', 'X..x..x.X..x..x.', 'X..x..x.X..x..x.', 'X..x..x.X..x..x.', 'X.x.X.x.X.X.XX.X'] },
      { i: 'shime', v: 0.32, send: 0.2, layer: 1, p: [...R('..x...x...x.x.x.', 4), ...R('..x.x.x...x.xxx.', 4)] },
      { i: 'hyoshigi', v: 0.2, send: 0.3, p: R('....x.......x...', 8) },
      { i: 'chappa', v: 0.16, send: 0.3, layer: 1, p: [...R('..x...x...x...x.', 4), ...R('x.x.x.x.x.x.x.x.', 4)] },
      { i: 'flute', v: 0.34, o: 12, send: 0.45, layer: 1, p: [E, E, E, E, '6---5-4-6---8---', '9---8-6-5---4---', '6---8-9-a---9-8-', '6---------------'] },
      { i: 'kane', v: 0.2, send: 0.7, p: [E, E, E, E, 'X' + E.slice(1), E, E, E] },
    ] },
    // "Universo do Véu" — capítulo 2 e Arena
    batalha2: { bpm: 124, root: 50, scale: IN, bars: 8, parts: [
      { i: 'koto', v: 0.36, o: 0, send: 0.45, p: ['1.6.4.6.5.6.4.6.', '1.6.4.6.7.6.5.4.', '3.8.6.8.9.8.6.8.', '2.7.5.7.6.7.5.4.', '4.9.8.9.a.9.8.6.', '3.8.6.8.9.8.6.5.', '2.7.5.7.8.7.5.4.', '1.6.4.6.5.4.2.1.'] },
      { i: 'bass', v: 0.36, o: -12, send: 0.1, p: ['1.......1...1...', '1.......1...1...', '3.......3...3...', '2.......2...2...', '4.......4...4...', '3.......3...3...', '2.......2...2...', '1.......1...1...'] },
      { i: 'pad', v: 0.08, o: 12, send: 0.7, p: '11324321' },
      { i: 'odaiko', v: 0.55, send: 0.3, layer: 1, p: [...R('X.......X..x....', 4), ...R('X...x...X..x.x..', 4)] },
      { i: 'shime', v: 0.28, send: 0.25, layer: 1, p: R('....x..x....x.xx', 8) },
      { i: 'chappa', v: 0.14, send: 0.35, layer: 1, p: R('......x.......x.', 8) },
      { i: 'kane', v: 0.16, send: 0.8, p: ['x' + E.slice(1), E, 'x' + E.slice(1), E, 'x' + E.slice(1), E, 'x' + E.slice(1), E] },
      { i: 'flute', v: 0.32, o: 12, send: 0.55, layer: 1, p: ['6-------5-4-----', '3-------4-------', '8-------6-5-----', '7---------------', '9-------8-6-----', '8---6---5-------', '7---5---4---2---', '1---------------'] },
    ] },
    // "Sombra do Shogun" — chefes
    chefe: { bpm: 152, root: 49, scale: IWATO, bars: 8, parts: [
      { i: 'shamisen', v: 0.42, o: 0, send: 0.2, p: ['1.1.2.1.1.1.4.3.', '1.1.2.1.6.5.4.3.', '1.1.2.1.1.1.4.3.', '4.4.3.4.2.2.1...', '6.6.7.6.6.6.9.8.', '6.6.7.6.b.a.9.8.', '4.4.5.4.4.4.7.6.', '2.2.3.2.1.1.1...'] },
      { i: 'bass', v: 0.4, o: -12, send: 0.1, p: ['1.1.1.1.1.1.4.3.', '1.1.1.1.1.1.4.3.', '1.1.1.1.1.1.4.3.', '4.4.4.4.2.2.1...', '1.1.1.1.1.1.4.3.', '1.1.1.1.1.1.4.3.', '4.4.4.4.4.4.6.5.', '2.2.2.2.1.1.1...'] },
      { i: 'odaiko', v: 0.65, send: 0.25, layer: 1, p: [...R('X.x.X.x.X.x.X.xx', 4), ...R('X.xXX.x.X.xXX.x.', 4)] },
      { i: 'shime', v: 0.34, send: 0.2, layer: 1, p: [...R('..x...x...x...xx', 4), ...R('xxx.xxx.xxx.x.x.', 4)] },
      { i: 'chappa', v: 0.15, send: 0.3, layer: 1, p: [...R('..x...x...x...x.', 4), ...R('x.x.x.x.x.x.x.x.', 4)] },
      { i: 'kane', v: 0.24, send: 0.7, layer: 1, p: ['X' + E.slice(1), E, E, E, 'X.......X.......', 'X.......X.......', 'X.......X.......', 'X.......X.......'] },
      { i: 'pad', v: 0.09, o: 0, send: 0.5, p: '11146642' },
      { i: 'flute', v: 0.34, o: 12, send: 0.45, layer: 1, p: [E, E, E, E, 'b---a---9---8---', '6-------7---6---', '8---9---a---9---', '6---------------'] },
    ] },
    // vinhetas (tocam uma vez)
    vitoria: { bpm: 112, root: 55, scale: YO, bars: 3, once: true, parts: [
      { i: 'koto', v: 0.45, o: 0, send: 0.5, p: ['1.3.4.6.8.9.b...', '9.b.c...........', E] },
      { i: 'flute', v: 0.38, o: 0, send: 0.6, p: ['........6-8-9---', 'b---------------', E] },
      { i: 'odaiko', v: 0.6, send: 0.4, p: ['X.......x.x.X...', 'X...............', E] },
      { i: 'kane', v: 0.3, send: 0.9, p: [E, 'X...............', E] },
    ] },
    derrota: { bpm: 70, root: 50, scale: IN, bars: 3, once: true, parts: [
      { i: 'flute', v: 0.36, o: 12, send: 0.7, p: ['6---5---4-------', '2---------------', E] },
      { i: 'koto', v: 0.32, o: 0, send: 0.6, p: ['b.....9.....8...', '1...............', E] },
      { i: 'odaiko', v: 0.7, send: 0.5, p: ['X...............', 'x...............', E] },
    ] },
  };
  const DEG = '123456789abcdef';
  function note(T, part, ch) { const g = DEG.indexOf(ch), L = T.scale.length; return T.root + (part.o || 0) + 12 * Math.floor(g / L) + T.scale[g % L]; }

  // ------------------------------------------------------------ execução
  function bus() { const g = AC.createGain(); g.connect(vol); return g; }
  function voice(T, part, m, t, dur, vel, dest) {
    const src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = sample(part.i, m); g.gain.value = part.v * vel;
    src.connect(g); g.connect(dest);
    if (part.send) { const s = AC.createGain(); s.gain.value = part.send; g.connect(s); s.connect(wet); }
    src.start(t);
    if (part.i === 'flute') { g.gain.setValueAtTime(part.v * vel, t + Math.min(2.6, dur)); g.gain.setTargetAtTime(0, t + Math.min(2.6, dur), 0.07); src.stop(t + Math.min(2.6, dur) + 0.5); }
  }
  function chord(T, part, deg, t, dur, dest) {
    const base = DEG.indexOf(deg), filt = AC.createBiquadFilter(), g = AC.createGain();
    filt.type = 'lowpass'; filt.frequency.value = 1100; filt.Q.value = 0.4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(part.v, t + Math.min(0.6, dur / 3));
    g.gain.setValueAtTime(part.v, t + dur * 0.85); g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
    filt.connect(g); g.connect(dest);
    if (part.send) { const s = AC.createGain(); s.gain.value = part.send; g.connect(s); s.connect(wet); }
    for (const k of [0, 2, 4]) for (const det of [-7, 7]) {
      const o = AC.createOscillator(); o.type = 'sawtooth';
      o.frequency.value = mtof(note(T, part, DEG[base + k])); o.detune.value = det;
      o.connect(filt); o.start(t); o.stop(t + dur + 0.7);
    }
  }
  function schedule(c, step, t) {
    const T = c.T, bar = Math.floor(step / 16) % T.bars, s = step % 16, sd = 60 / T.bpm / 4;
    for (const part of T.parts) {
      const dest = part.layer ? c.combat : c.base;
      if (part.i === 'pad') { if (s === 0 && part.p[bar] && part.p[bar] !== '.') chord(T, part, part.p[bar], t, sd * 16, dest); continue; }
      const row = part.p[bar], ch = row && row[s];
      if (!ch || ch === '.' || ch === '-') continue;
      if (DRUM[part.i]) { voice(T, part, 0, t, 0, ch === 'X' ? 1 : 0.62, dest); continue; }
      let len = 1; while (s + len < 16 && row[s + len] === '-') len++;
      voice(T, part, note(T, part, ch), t, len * sd, 1, dest);
    }
  }
  function tick() {
    if (!cur || !AC) return;
    const now = AC.currentTime, sd = 60 / cur.T.bpm / 4;
    if (cur.next < now - 0.1 || !on) { cur.next = now + 0.05; if (!on) return; } // aba em segundo plano ou música desligada: não acumula notas
    while (cur.next < now + 0.18) {
      if (cur.T.once && cur.step >= cur.T.bars * 16) { cur = null; return; }
      schedule(cur, cur.step, cur.next); cur.next += sd; cur.step++;
    }
  }
  function level() {
    if (!vol) return;
    vol.gain.setTargetAtTime(on ? 0.45 * duck : 0, AC.currentTime, 0.15);
    if (cur) cur.combat.gain.setTargetAtTime(0.18 + 0.82 * inten, AC.currentTime, 0.6);
  }
  return {
    TRACKS,
    init(ctx, dest) {
      if (AC) return; AC = ctx;
      vol = AC.createGain(); vol.gain.value = 0; vol.connect(dest);
      wet = AC.createGain(); wet.gain.value = 0.32; const cv = reverb(); wet.connect(cv); cv.connect(vol);
      timer = setInterval(tick, 25);
      level();
    },
    play(name) {
      if (!AC || name === asked) return; // a cena pede a mesma faixa a cada quadro; vinhetas não se repetem
      asked = name;
      if (cur) { const old = cur; old.base.gain.setTargetAtTime(0, AC.currentTime, 0.35); old.combat.gain.setTargetAtTime(0, AC.currentTime, 0.35);
        setTimeout(() => { old.base.disconnect(); old.combat.disconnect(); }, 2500); }
      cur = null; if (!name || !TRACKS[name]) return;
      const c = { name, T: TRACKS[name], step: 0, next: AC.currentTime + 0.12, base: bus(), combat: bus() };
      c.base.gain.setValueAtTime(0, AC.currentTime); c.base.gain.linearRampToValueAtTime(1, AC.currentTime + 0.8);
      c.combat.gain.value = 0.18 + 0.82 * inten;
      cur = c; tick();
    },
    intensity(v) { if (Math.abs(v - inten) > 0.01) { inten = v; level(); } },
    set(enabled, d = 1) { if (enabled !== on || d !== duck) { on = enabled; duck = d; level(); } },
    state() { return { track: cur ? cur.name : null, on, inten, notes: cache.size }; },
    // grava uma faixa fora do tempo real (prévias e testes): devolve o AudioBuffer renderizado
    render(name, seconds, sr = 44100) {
      const saved = [AC, wet, vol], off = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr);
      AC = off;
      const comp = off.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 8; comp.connect(off.destination);
      vol = off.createGain(); vol.gain.value = 0.45; vol.connect(comp);
      wet = off.createGain(); wet.gain.value = 0.32; const cv = reverb(); wet.connect(cv); cv.connect(vol);
      const c = { name, T: TRACKS[name], step: 0, next: 0.05, base: bus(), combat: bus() }, sd = 60 / c.T.bpm / 4;
      while (c.next < seconds - 0.3 && !(c.T.once && c.step >= c.T.bars * 16)) { schedule(c, c.step, c.next); c.next += sd; c.step++; }
      [AC, wet, vol] = saved;
      return off.startRendering();
    },
  };
})();
