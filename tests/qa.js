// Ronin do Véu — teste completo de QA (navegador real, via Playwright).
//
//   node tests/qa.js                 todos os testes, todos os heróis
//   node tests/qa.js --heroes=ren,goro   só esses heróis nos testes de golpes
//   node tests/qa.js --no-frames     sem as sequências de quadros dos golpes
//   node tests/qa.js --out=pasta     onde salvar relatório e imagens (padrão: tests/qa-out)
//
// O jogo roda passo a passo (60 quadros por segundo simulados), com as teclas
// escritas direto na entrada do jogo, então o resultado não depende da velocidade da máquina.
// Sai com código 1 se algum teste falhar. Relatório: <out>/qa-report.md
'use strict';
const path = require('path');
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('Precisa do Playwright: npm i -D playwright'); process.exit(2); }

const ROOT = path.resolve(__dirname, '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const OUT = path.resolve(arg('out', path.join(__dirname, 'qa-out')));
const FRAMES = !process.argv.includes('--no-frames');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const log = (ok, group, name, info = '') => {
  results.push({ ok, group, name, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${group}] ${name}${info ? ' — ' + info : ''}`);
};

// ----------------------------------------------------------------- no navegador
// Pausa o laço do jogo e expõe __qa.step(n, teclas) para avançar quadro a quadro.
const INIT = () => {
  window.__qa = { manual: false, pending: [] };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { if (window.__qa.manual) window.__qa.pending.push(cb); else cb(t); });
  window.__qa.resume = () => { window.__qa.manual = false; const p = window.__qa.pending; window.__qa.pending = []; for (const cb of p) raf(cb); };
  window.__qa.errors = [];
  addEventListener('error', (e) => window.__qa.errors.push(String(e.message)));
};

const HELPERS = () => {
  const Q = window.__qa;
  Q.render = () => {
    const ctx = document.getElementById('game').getContext('2d');
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, G.W, G.H);
    G.R3.begin(); G.scene.draw(ctx); G.R3.end();
  };
  // keys: { attack: [ini, fim], up: [ini, fim] ... } em quadros relativos
  Q.step = (n, keys = {}, from = 0) => {
    for (let i = 0; i < n; i++) {
      const f = from + i;
      for (const k of ['left', 'right', 'up', 'down', 'attack', 'jump', 'special', 'dash', 'awaken', 'partner', 'support', 'start', 'back']) {
        const r = keys[k]; const on = !!r && f >= r[0] && f < r[1];
        if (on && !G.input._raw[k]) G.input._queue = (G.input._queue || []).concat(k);
        G.input._raw[k] = on;
      }
      G.pollInput(); G.scene.update(1 / 60);
    }
  };
  // posição do herói na tela (pixels do canvas 3D)
  Q.playerPx = () => {
    const p = G.scene.player, c = G.R3.renderer.domElement;
    const v = new THREE.Vector3(p.x, G.GROUND - p.y + 14, 0).project(G.R3.camera);
    return { x: (v.x + 1) / 2 * c.width, y: (1 - v.y) / 2 * c.height };
  };
  Q.strip = null;
  Q.snapStart = (cols, rows, cw, ch) => {
    const s = document.createElement('canvas'); s.width = cols * cw; s.height = rows * ch + 0;
    const x = s.getContext('2d'); x.fillStyle = '#07050d'; x.fillRect(0, 0, s.width, s.height);
    Q.strip = { s, x, cw, ch };
  };
  Q.snap = (col, row, label) => {
    Q.render();
    const w = G.R3.renderer.domElement, g = document.getElementById('game');
    const full = document.createElement('canvas'); full.width = w.width; full.height = w.height;
    const fx = full.getContext('2d'); fx.drawImage(w, 0, 0); // só o 3D: sem números de dano e textos por cima
    const { x, cw, ch } = Q.strip; const c = Q.playerPx();
    x.drawImage(full, c.x - cw / 2, c.y - ch * 0.62, cw, ch, col * cw, row * ch, cw, ch);
    x.strokeStyle = '#2a2040'; x.strokeRect(col * cw + 0.5, row * ch + 0.5, cw - 1, ch - 1);
    if (label) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(col * cw, row * ch, cw, 16); x.fillStyle = '#ffe98a'; x.font = '12px monospace'; x.fillText(label, col * cw + 4, row * ch + 12); }
  };
  Q.snapData = () => Q.strip.s.toDataURL('image/png');
  // prepara a arena: herói parado, 3 inimigos de treino à frente que não morrem
  Q.arena = (hero) => {
    const sc = G.scene, p = sc.player;
    if (p.key !== hero) throw new Error('herói errado');
    sc.enemies.length = 0; sc.shots.length = 0; sc.partnerActive = null; sc.locked = false;
    p.x = sc.S.sections[0].at + 60; p.y = G.GROUND; p.vx = p.vy = 0; p.ground = true; p.face = 1;
    p.set('idle', 'idle'); p.inv = 99999; p.hp = p.st.hp; p.sp = p.st.sp; p.dashCd = 0; p.airDashed = false; p.jumps = 0; p.techLv = 1;
    for (const dx of [26, 44, 64]) {
      const e = new G.Enemy(sc, 'brute', p.x + dx, G.GROUND);
      e.hp = e.maxhp = 1e6; e.cool = 1e9; e.D = Object.assign({}, e.D, { speed: 0 });
      sc.enemies.push(e);
    }
  };
  Q.dmg = () => G.scene.enemies.reduce((a, e) => a + (1e6 - e.hp), 0);
};

// golpes testados em cada herói: teclas por quadro e duração
const MOVES = [
  { id: 'combo', label: 'Z Z Z (combo)', len: 54, keys: { attack: [0, 2] }, extra: [[14, 'attack'], [28, 'attack']] },
  { id: 'launch', label: '↑ + Z lançador', len: 40, keys: { up: [0, 6], attack: [0, 2] } },
  { id: 'sweep', label: '↓ + Z rasteira', len: 30, keys: { down: [0, 6], attack: [0, 2] } },
  { id: 'airatk', label: 'pulo + Z', len: 44, keys: { jump: [0, 3], attack: [9, 11] } },
  { id: 'airup', label: 'pulo + ↑Z corte alto', len: 44, keys: { jump: [0, 3], up: [9, 15], attack: [9, 11] } },
  { id: 'meteor', label: 'pulo + ↓Z meteoro', len: 50, keys: { jump: [0, 10], down: [16, 22], attack: [16, 18] } },
  { id: 'tdown', label: 'C técnica', len: 50, keys: { special: [0, 2] }, tech: true },
  { id: 'tup', label: '↑ + C técnica', len: 60, keys: { up: [0, 6], special: [0, 2] }, tech: true },
  { id: 'tair', label: 'pulo + ↑C técnica', len: 60, keys: { jump: [0, 3], up: [9, 15], special: [9, 11] }, tech: true },
  { id: 'dive', label: 'pulo + C mergulho', len: 60, keys: { jump: [0, 8], special: [14, 16] }, tech: true },
  { id: 'dash', label: 'dash', len: 26, keys: { dash: [0, 2] }, noDmg: true },
  { id: 'partner', label: 'F golpe em dupla', len: 120, keys: { partner: [0, 2] }, setup: 'pmeter' },
  { id: 'awaken', label: 'Espaço despertar', len: 90, keys: { awaken: [0, 2] }, setup: 'aura', noDmg: true },
];
const STRIP_MOVES = ['combo', 'launch', 'sweep', 'airatk', 'airup', 'meteor', 'tdown', 'tup'];
const IDLE_OK = ['idle', 'run'];

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 960, height: 540 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|serviceWorker|Failed to load resource/i.test(m.text())) pageErrors.push('console: ' + m.text()); });
  await page.addInitScript(INIT);
  const url = 'file://' + path.join(ROOT, 'index.html');
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.G && G.scene && G.scene.constructor === G.TitleScene, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  await page.evaluate(HELPERS);
  const errsSince = (n) => pageErrors.slice(n);

  // ------------------------------------------------------------- 1. carga
  const boot = await page.evaluate(() => ({
    imgs: Object.entries(G.img).filter(([, im]) => !im.naturalWidth).map(([k]) => k),
    kit: G.Kit.ready, ice: !!G.Kit.scenes.w_icesword, scenes: Object.keys(G.Kit.scenes).length,
  }));
  log(pageErrors.length === 0, 'carga', 'abre sem erros', pageErrors.slice(0, 3).join(' | '));
  log(boot.imgs.length === 0, 'carga', 'todas as imagens carregaram', boot.imgs.join(','));
  log(boot.kit && boot.scenes > 10, 'carga', 'modelos 3D carregados', `${boot.scenes} cenas`);
  log(boot.ice, 'carga', 'espada de gelo (GLB) carregada');
  log(true, 'carga', 'tempo até a tela título', `${((Date.now() - t0) / 1000).toFixed(1)} s`);

  // ------------------------------------------------------------- 2. dados
  const data = await page.evaluate(() => {
    const bad = [];
    const keys = Object.keys(G.HEROES);
    const names = new Set();
    for (const k of keys) {
      const H = G.HEROES[k];
      if (names.has(H.name)) bad.push(k + ': nome repetido'); names.add(H.name);
      if (!window.ATLAS.sheets[H.sheet]) bad.push(k + ': sem sprite');
      if (!G.img['portrait_' + k] || !G.img['portrait_' + k].naturalWidth) bad.push(k + ': sem retrato');
      if (!G.Models.HERO_SPECS[k]) bad.push(k + ': sem modelo 3D');
      if (!G.FACE_STYLES[k]) bad.push(k + ': sem rosto');
      if (!G.ELEM[H.el]) bad.push(k + ': sem elemento');
      const T = G.TECH[k];
      if (!T || !T.air || !T.land) bad.push(k + ': técnicas incompletas'); // ↑C/C dos 5 primeiros ficam em entities.js
      for (const f of ['hp', 'sp', 'atk', 'esp', 'def', 'speed', 'jump']) if (!(H[f] > 0)) bad.push(k + ': ' + f);
      if (!H.super || !H.techs || !H.techs.dive) bad.push(k + ': textos');
      if (k !== 'ren' && !G.heroReq(k).text) bad.push(k + ': sem requisito');
    }
    // sinergias: todas as duplas calculam status válidos
    let syn = 0, nan = 0;
    const save = G.state;
    G.state = G.newState();
    G.state.recruited = Object.fromEntries(keys.map((k) => [k, 1]));
    for (const a of keys) for (const c of keys) {
      if (a === c) continue;
      G.state.hero = a; G.state.partner = c;
      const st = G.calcStats(G.state, a);
      if (Object.values(st).some((v) => typeof v === 'number' && !isFinite(v))) nan++;
      if (G.synergy(a, c)) syn++;
    }
    G.state = save;
    return { n: keys.length, bad, syn, nan, pairs: keys.length * (keys.length - 1) };
  });
  log(data.bad.length === 0, 'dados', `${data.n} heróis completos (sprite, retrato, 3D, rosto, técnicas)`, data.bad.join('; '));
  log(data.nan === 0, 'dados', 'status de todas as duplas válidos', `${data.pairs} duplas, ${data.syn} com sinergia`);

  // ------------------------------------------------------------- 3. golpes de cada herói
  const heroes = (arg('heroes') || '').split(',').filter(Boolean);
  const allHeroes = heroes.length ? heroes : await page.evaluate(() => Object.keys(G.HEROES));
  await page.evaluate(() => { window.__qa.manual = true; });
  for (const h of allHeroes) {
    await page.evaluate((h) => {
      G.state = G.newState(); for (const s of G.STAGES) G.state.cleared[s.id] = true;
      G.state.recruited = Object.fromEntries(Object.keys(G.HEROES).map((k) => [k, 1]));
      G.state.hero = h; G.state.partner = h === 'mika' ? 'ren' : 'mika'; G.state.heroes[h].lv = 12;
      G.go(new G.StageScene(0)); window.__qa.step(5);
    }, h);
    const rowOf = Object.fromEntries(STRIP_MOVES.map((m, i) => [m, i]));
    if (FRAMES) await page.evaluate((rows) => window.__qa.snapStart(8, rows, 200, 170), STRIP_MOVES.length);
    const fails = [];
    const info = [];
    for (const M of MOVES) {
      const e0 = pageErrors.length;
      const r = await page.evaluate(([M, row, frames]) => {
        const Q = window.__qa;
        Q.arena(G.scene.player.key);
        const p = G.scene.player;
        if (M.setup === 'pmeter') p.pmeter = 100;
        if (M.setup === 'aura') p.aura = 100;
        const keys = Object.assign({}, M.keys);
        const d0 = Q.dmg();
        const states = new Set();
        let maxH = 0;
        const shots = row >= 0 && frames ? 8 : 0;
        for (let f = 0; f < M.len; f++) {
          const k = Object.assign({}, keys);
          for (const [at, key] of M.extra || []) if (f >= at && f < at + 2) k[key] = [f, f + 1];
          Q.step(1, k, f);
          states.add(p.state);
          maxH = Math.max(maxH, G.GROUND - p.y);
          if (shots && f % Math.max(1, Math.floor(M.len / shots)) === 0 && f / Math.floor(M.len / shots) < 8) Q.snap(f / Math.floor(M.len / shots), row, f === 0 ? M.label : '');
        }
        const dmg = Q.dmg() - d0;
        // espera voltar ao normal (máx. 4 s)
        let back = 0;
        while (!(['idle', 'run'].includes(p.state) && p.ground) && back < 240) { Q.step(1); back++; }
        const nan = !isFinite(p.x) || !isFinite(p.y) || G.scene.enemies.some((e) => !isFinite(e.hp) || !isFinite(e.x));
        return { dmg: Math.round(dmg), states: [...states].join('>'), back, end: p.state, nan, maxH: Math.round(maxH) };
      }, [M, FRAMES && rowOf[M.id] !== undefined ? rowOf[M.id] : -1, FRAMES]);
      const errs = errsSince(e0);
      const okDmg = M.noDmg || r.dmg > 0;
      const okBack = IDLE_OK.includes(r.end);
      if (!okDmg || !okBack || r.nan || errs.length) fails.push(`${M.id}: ${!okDmg ? 'sem dano ' : ''}${!okBack ? 'travou em ' + r.end + ' ' : ''}${r.nan ? 'NaN ' : ''}${errs.length ? errs[0] : ''}`);
      info.push(`${M.id} ${r.dmg}`);
      if (process.env.QA_VERBOSE) console.log('   ', h, M.id, JSON.stringify(r));
    }
    log(fails.length === 0, 'golpes', `${h}: ${MOVES.length} golpes acertam e voltam ao normal`, fails.length ? fails.join('; ') : info.join(', '));
    if (FRAMES) {
      const png = await page.evaluate(() => window.__qa.snapData());
      fs.writeFileSync(path.join(OUT, `golpes_${h}.png`), Buffer.from(png.split(',')[1], 'base64'));
    }
  }

  // ------------------------------------------------------------- 4. fases completas (bot simples)
  const RUNS = [0, 1, 2, 3, 4, 5, 6, 7, 't1', 't5', 't30'];
  for (const i of RUNS) {
    if (process.env.QA_STAGE && process.env.QA_STAGE !== String(i)) continue;
    const e0 = pageErrors.length;
    const r = await page.evaluate((i) => {
      const Q = window.__qa;
      G.state = G.newState(); G.state.hero = 'ren'; G.state.heroes.ren.lv = 30;
      const tw = typeof i === 'string' ? +i.slice(1) : 0;
      G.go(tw ? new G.StageScene(G.STAGES.length, { tower: tw }) : new G.StageScene(i));
      const sc = G.scene, p = sc.player;
      p.st.atk = 400; p.inv = 1e9;
      let f = 0, lastJump = -99, holdUntil = 0;
      for (; f < 60 * 60 * 6 && G.scene === sc; f++) {
        p.inv = 1e9; p.hp = p.st.hp;
        // anda para a direita batendo; pula buracos e de vez em quando
        const live = sc.enemies.filter((e) => !e.dead && !e.dying);
        const tgt = live.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        const dir = tgt ? Math.sign(tgt.x - p.x) || 1 : 1;
        const far = tgt ? Math.abs(tgt.x - p.x) > 22 : true;
        const k = {};
        if (far) k[dir > 0 ? 'right' : 'left'] = [f, f + 1];
        if (f % 8 < 2 && tgt && !far) k.attack = [f, f + 1];
        // pulo: aperta de novo (solta 1 quadro) e segura ~14 quadros para ir longe
        const pitAhead = sc.pitAt && sc.pitAt(p.x + dir * 20, -12);
        if (f >= holdUntil && p.ground && f - lastJump > 3 && (pitAhead || (f % 50 < 2 && far) || (tgt && tgt.y < G.GROUND - 20 && f % 30 < 2))) {
          lastJump = f; holdUntil = f + (pitAhead ? 16 : 6);
        }
        // pulo duplo no alto quando ainda há buraco embaixo/à frente
        if (!p.ground && p.vy > -0.5 && p.jumps < 2 && f >= holdUntil && sc.pitAt && (sc.pitAt(p.x, -4) || sc.pitAt(p.x + dir * 16, -4)) && f - lastJump > 8) {
          lastJump = f; holdUntil = f + 14;
        }
        if (f > lastJump && f < holdUntil) { k.jump = [f, f + 1]; k[dir > 0 ? 'right' : 'left'] = [f, f + 1]; }
        Q.step(1, k, f);
      }
      const live = sc.enemies.filter((e) => !e.dead && !e.dying).map((e) => `${e.type}@${Math.round(e.x)},${Math.round(e.y)}`);
      return { result: G.scene instanceof G.ResultScene || (G.scene && G.scene.constructor.name === 'StoryScene'), secs: Math.round(f / 60), name: sc.S.name, bossT: sc.boss ? sc.boss.type : (sc.S.sections.find((s) => s.boss) || { waves: [[['-']]] }).waves[0][0][0],
        diag: `herói x=${Math.round(p.x)} y=${Math.round(p.y)} estado=${p.state}, seção ${sc.section}/${sc.S.sections.length}, travado=${sc.locked}, chefe=${!!sc.boss}, vivos: ${live.join(' ')}` };
    }, i);
    const errs = errsSince(e0);
    const label = typeof i === 'string' ? `Torre andar ${i.slice(1)} (${r.name}, chefe ${r.bossT})` : `Fase ${i + 1} ${r.name} (chefe ${r.bossT})`;
    log(r.result && !errs.length, 'fases', `${label} do começo ao resultado`, `${r.secs} s de jogo${errs.length ? ' — ' + errs[0] : ''}${r.result ? '' : ' — não terminou: ' + r.diag}`);
  }

  // ------------------------------------------------------------- 4b. conteúdo: missões, dificuldades, Torre, final verdadeiro
  {
    const e0 = pageErrors.length;
    const c = await page.evaluate(() => {
      const Q = window.__qa, out = {};
      G.state = G.newState(); G.state.hero = 'ren';
      // vence a fase 5 no Difícil com tudo perfeito: 5 estrelas + ouro das missões
      G.go(new G.StageScene(4, { diff: 1 }));
      let sc = G.scene; sc.t = 60 * 80; sc.maxCombo = 45; sc.player.dmgTaken = 0; sc.falls = 0;
      const g0 = G.state.gold;
      sc.finish();
      out.stars = G.starCount(); out.missionGold = G.scene.missionGold; out.goldUp = G.state.gold - g0;
      out.hardOpen = G.diffOpen('cripta', 2);
      // Torre: andar 5 (chefe) → recorde e ponto de controle; Z vai para o andar 6
      G.go(new G.StageScene(-1, { tower: 5 })); sc = G.scene; out.t5boss = !!(sc.S.sections.find((s) => s.boss));
      sc.finish(); let r = G.scene; out.best = G.state.tower.best; out.ck = G.state.tower.ck;
      r.spinning = false; r.t = 40; Q.step(2, { attack: [0, 1] });
      out.next = G.scene instanceof G.StageScene ? G.scene.tower : 'não foi';
      out.hpCarry = !!G.scene.opt.hpFrac;
      // andar 30: vencer Sōen mostra o final verdadeiro
      G.go(new G.StageScene(-1, { tower: 30 })); sc = G.scene;
      out.soen = sc.S.sections.some((s) => s.waves.some((w) => w.some((e) => e[0] === 'soen')));
      sc.boss = { type: 'soen' }; sc.finish(); r = G.scene; r.spinning = false; r.t = 40; Q.step(2, { attack: [0, 1] });
      out.trueEnd = G.state.trueEnd && G.scene.constructor === G.StoryScene;
      out.jun = G.unlockedHeroes().includes('jun');
      // capítulo 2 libera a Torre só depois do ninho
      G.go(new G.HubScene()); out.towerLocked = !G.scene.unlocked(G.STAGES.length);
      G.state.cleared.ninho = true; out.towerOpen = G.scene.unlocked(G.STAGES.length);
      return out;
    });
    const errs = errsSince(e0);
    log(c.stars === 5 && c.missionGold === 1000 && c.hardOpen && !errs.length, 'conteudo', 'missões: 5 estrelas, ouro e libera Pesadelo', JSON.stringify({ estrelas: c.stars, ouro: c.missionGold, pesadelo: c.hardOpen }) + (errs[0] ? ' ' + errs[0] : ''));
    log(c.t5boss && c.best === 5 && c.ck === 6 && c.next === 6 && c.hpCarry, 'conteudo', 'Torre: chefe no andar 5, recorde, ponto de controle e próximo andar', JSON.stringify({ recorde: c.best, ck: c.ck, proximo: c.next }));
    log(c.soen && c.trueEnd && c.jun, 'conteudo', 'Torre 30: Sōen, final verdadeiro e herói da Torre', JSON.stringify({ soen: c.soen, final: c.trueEnd, jun: c.jun }));
    log(c.towerLocked && c.towerOpen, 'conteudo', 'Torre liberada só depois do Capítulo 2');
    const e1 = pageErrors.length;
    const story = await page.evaluate(() => {
      const Q = window.__qa; let n = 0;
      const all = [];
      for (const S of G.STAGES) { if (S.pre) all.push([S.pre, S.id]); if (S.post) all.push([S.post, S.id]); }
      for (const k of ['ending', 'ending2', 'trueEnd']) if (G.STORY[k]) all.push([G.STORY[k], 'portao']);
      for (const [lines, bg] of all) {
        let done = false;
        G.go(new G.StoryScene(lines, () => { done = true; }, bg));
        for (let f = 0; f < 60 * 40 && !done; f++) { Q.step(1, f % 20 < 2 ? { attack: [f, f + 1] } : {}, f); if (f % 30 === 0) Q.render(); }
        if (done) n++;
      }
      return { n, total: all.length };
    });
    const errs1 = errsSince(e1);
    log(story.n === story.total && !errs1.length, 'conteudo', 'todas as cenas de história abrem e terminam', `${story.n}/${story.total} cenas${errs1[0] ? ' — ' + errs1[0] : ''}`);
  }

  // ------------------------------------------------------------- 5. hub, recrutar, salvar
  {
    const e0 = pageErrors.length;
    const r = await page.evaluate(() => {
      const Q = window.__qa;
      G.state = G.newState(); G.state.gold = 5000; G.fixState(G.state);
      const h = new G.HubScene(); G.go(h); Q.step(3);
      const tabs = [];
      for (let i = 0; i < 4; i++) { Q.render(); tabs.push(h.tab); Q.step(2, { next: [0, 1] }); }
      h.tab = 3; Q.step(2);
      const keys = Object.keys(G.HEROES);
      // anda por todas as páginas
      const seen = new Set();
      for (let i = 0; i < keys.length; i++) { seen.add(Math.floor(h.heroSel / 10)); Q.render(); Q.step(2, { right: [0, 1] }); }
      // recruta Goro (1500 Lúmens) e escolhe como parceiro
      h.heroSel = keys.indexOf('goro'); Q.step(2, { attack: [0, 1] }); Q.step(2);
      const recruited = !!G.state.recruited.goro, gold = G.state.gold;
      Q.step(2, { jump: [0, 1] }); Q.step(2);
      const partner = G.state.partner;
      G.save(); const back = G.load();
      return { tabs, pages: seen.size, recruited, gold, partner, saved: back && back.recruited && back.recruited.goro && back.gold === gold };
    });
    const errs = errsSince(e0);
    log(!errs.length && r.pages === 3, 'hub', 'abas e 3 páginas de heróis', errs[0] || `páginas vistas: ${r.pages}`);
    log(r.recruited && r.gold === 3500, 'hub', 'recrutar com Lúmens', `ouro depois: ${r.gold}`);
    log(r.partner === 'goro', 'hub', 'escolher parceiro (X)', `parceiro: ${r.partner}`);
    log(!!r.saved, 'hub', 'salvar e carregar o progresso');
  }
  await page.evaluate(() => window.__qa.resume());

  // ------------------------------------------------------------- 6. desempenho (tempo real)
  {
    const fps = await page.evaluate(async () => {
      G.state = G.newState(); G.state.hero = 'ren'; G.go(new G.StageScene(2));
      await new Promise((r) => setTimeout(r, 800));
      let n = 0; const t = performance.now();
      await new Promise((res) => { const tick = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(tick); else res(); }; requestAnimationFrame(tick); });
      return Math.round(n / ((performance.now() - t) / 1000));
    });
    log(true, 'desempenho', 'quadros por segundo nesta máquina (informativo, sem GPU)', `${fps} fps`);
  }
  await b.close();

  // ------------------------------------------------------------- 7. celular (toque)
  {
    const b2 = await chromium.launch();
    const ctx = await b2.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const mp = await ctx.newPage();
    const errs = [];
    mp.on('pageerror', (e) => errs.push(e.message));
    await mp.goto(url);
    await mp.waitForFunction(() => window.G && G.scene && G.Touch && G.Touch.root, null, { timeout: 30000 });
    await mp.evaluate(() => { G.state = G.newState(); G.go(new G.StageScene(0)); });
    await mp.waitForTimeout(600);
    const btns = await mp.$$eval('#touch button', (bs) => bs.filter((b) => b.offsetParent && b.getBoundingClientRect().width > 20).map((b) => b.dataset.k));
    const need = ['attack', 'jump', 'special', 'dash'];
    log(need.every((k) => btns.includes(k)), 'celular', 'botões de toque na tela', btns.join(','));
    const box = await mp.$eval('#touch [data-k=attack]', (b) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await mp.evaluate(() => { window.__hit = 0; const o = G.scene.player.startAttack.bind(G.scene.player); G.scene.player.startAttack = function () { window.__hit++; return o(); }; });
    await mp.touchscreen.tap(box.x, box.y);
    await mp.waitForTimeout(300);
    const hit = await mp.evaluate(() => window.__hit);
    log(hit > 0, 'celular', 'tocar no botão de ataque ataca');
    await mp.screenshot({ path: path.join(OUT, 'celular.png') });
    log(!errs.length, 'celular', 'sem erros no celular', errs[0] || '');
    await b2.close();
  }

  // ------------------------------------------------------------- relatório
  const fail = results.filter((r) => !r.ok);
  let md = `# QA — Ronin do Véu\n\n${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${results.length - fail.length}/${results.length} passaram\n\n| | Grupo | Teste | Detalhe |\n|---|---|---|---|\n`;
  for (const r of results) md += `| ${r.ok ? '✅' : '❌'} | ${r.group} | ${r.name} | ${String(r.info).replace(/\|/g, '/')} |\n`;
  if (FRAMES) md += `\nSequências de quadros dos golpes: \`golpes_<herói>.png\` (cada linha é um golpe, da esquerda para a direita).\n`;
  fs.writeFileSync(path.join(OUT, 'qa-report.md'), md);
  console.log(`\n${results.length - fail.length}/${results.length} passaram · relatório em ${path.join(OUT, 'qa-report.md')}`);
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
