// Edição 9: animação dos monstros, golpe-assinatura dos chefes, objetivos de área, história, controle e código do progresso.
const { chromium } = require('playwright');
const OUT = __dirname + '/out/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message + (e.stack || '').split('\n')[1]));
  const ok = (c, m, x = '') => { if (!c) errs.push('FALHOU: ' + m + ' ' + JSON.stringify(x)); else console.log('ok', m); };
  await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.V2 && V2.ready());
  await p.evaluate(() => { window.__manual = true; });

  // ---- monstros: toda criatura tem quadros próprios, sólidos e que mudam ao longo do ciclo
  const mon = await p.evaluate(() => {
    const M = V2.monstros, ruim = [], names = [...new Set(Object.values(V2.ETYPES).map((t) => t.s))].filter((n) => n !== 'e_selo');
    const px = (n, st, i) => { const f = M.frame(n, st, i), c = f.c || f.cv || f; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
    for (const n of names) for (const st of ['idle', 'walk', 'wind', 'atk', 'hurt']) {
      const N = M.FR[st], a = px(n, st, 0); let dif = 0, solid = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 200) solid++;
      for (let j = 1; j < N; j++) { const z = px(n, st, j); let d = 0; for (let i = 3; i < a.length; i += 4) if (a.length !== z.length || Math.abs(a[i] - z[i]) > 40) d++; dif = Math.max(dif, d); }
      if (dif < 20 || solid < 200) ruim.push([n, st, dif, solid]);
    }
    return { n: names.length, ruim };
  });
  ok(mon.n >= 30 && !mon.ruim.length, mon.n + ' criaturas animadas em 5 estados', mon);

  // ---- chefes: o golpe-assinatura sai, avisa antes, acerta quem fica parado, acaba e devolve o chefe ao normal
  const chefes = await p.evaluate(() => {
    const out = {};
    for (const k of Object.keys(V2.SIG)) for (const form of [1, 2, 3]) {
      V2.start(0); const g = V2.game, h = g.hero; g.waveDelay = 1e9; V2.tick(5); g.enemies.length = 0; g.locked = true; g.minX = 0; g.maxX = 640; h.x = 260;
      const e = new V2.Enemy(k, 430); e.spawnT = 0; g.enemies.push(e); g.bossRef = e; e.form = form; e.phase2 = form > 1; if (form === 3) { e.hp = e.maxHp * 0.2; } else if (form === 2) e.hp = e.maxHp * 0.5; e.sigN = 99;
      let n = 0, aviso = 0; const T = [h, ...g.team]; const cura = () => T.forEach((q) => { q.hp = q.maxHp; });
      while (!(e.state === 'attack' && e.move === 'sig') && n++ < 700) { cura(); V2.tick(1); }
      const d0 = g.dmgTaken; let t = 0, first = 0; while (e.state === 'attack' && t++ < 1200) { cura(); V2.tick(1); if (!first && (V2.warns.length || V2.hazards.length || V2.projs.length || g.darkTo)) aviso = 1; if (!first && g.dmgTaken > d0) first = t; }
      V2.tick(4);
      out[k + form] = { n, t, aviso, first, dano: Math.round(g.dmgTaken - d0), solto: !e.hide && !e.sink && !g.darkTo, y: Math.round(e.y - e.baseY), dentro: e.x >= 0 && e.x <= 640 };
    }
    return out;
  });
  const ruins = Object.entries(chefes).filter(([, r]) => r.n > 690 || r.t > 1190 || !r.aviso || !r.solto || Math.abs(r.y) > 60 || !r.dentro || (r.first && r.first < 30));
  ok(Object.keys(chefes).length === 30 && !ruins.length, '10 chefes × 3 fases: golpe com aviso de pelo menos meio segundo e volta ao normal', ruins);
  const perigo = Object.entries(chefes).filter(([, r]) => r.dano > 0).length; ok(perigo >= 24, 'parado, o herói apanha (' + perigo + ' de 30)', chefes);
  // chefe derrotado no meio do golpe não deixa a tela escura nem perigos soltos
  const morto = await p.evaluate(() => {
    V2.start(1); const g = V2.game; g.waveDelay = 1e9; V2.tick(5); g.enemies.length = 0; g.locked = true; g.minX = 0; g.maxX = 640; const e = new V2.Enemy('shadow', 430); e.spawnT = 0; e.sigN = 99; g.enemies.push(e); g.bossRef = e; g.hero.inv = 1e9;
    let n = 0; while (!(e.state === 'attack' && e.move === 'sig') && n++ < 500) V2.tick(1); V2.tick(30); const antes = g.dark; e.form = 3; e.hp = 0; e.die(1); V2.tick(90); return [antes, g.dark, V2.warns.length, V2.hazards.length, e.hide];
  });
  ok(morto[0] > 0.3 && morto[1] < 0.05 && !morto[2] && !morto[3] && !morto[4], 'vencer no meio do golpe limpa a tela', morto);

  // ---- objetivos: os três tipos terminam, pagam e liberam a próxima área
  const area = (st, z) => p.evaluate(([st, z]) => { V2.start(st); const g = V2.game, Z = g.stage.zones[z]; V2.tick(5); g.zone = z; let n = 0; while (!g.locked && n++ < 400) { g.hero.x = Z.x - 330; V2.tick(1); } g.hero.inv = 1e9; V2.step(1); return Z.obj; }, [st, z]);
  const fim = (limpa) => p.evaluate((limpa) => { const g = V2.game, z0 = g.zone; let n = 0; while (g.zone === z0 && n++ < 4000) { for (const e of g.enemies) if (!e.dead && n % 30 === 0 && (limpa || e.T.fixo)) { e.hp = 0; e.die(1); } V2.tick(1); if (limpa === 0 && g.obj.done) limpa = 1; } return { n, ok: g.obj.ok, ouro: g.gold, avancou: g.zone > z0 }; }, limpa);
  for (const [st, z, nome, l] of [[1, 1, 'selos', 0], [2, 1, 'resistir', 0], [0, 2, 'proteger', 1]]) {
    const t = await area(st, z); await p.screenshot({ path: OUT + 'obj_' + nome + '.png' }); const r = await fim(l); ok(t === nome && r.ok && r.avancou && r.ouro >= 40, 'objetivo ' + nome, [t, r]);
  }
  await area(0, 2); const lamp = await p.evaluate(() => { const g = V2.game; g.lamp.hurt(999); V2.tick(2); const perdeu = g.obj.done && !g.obj.ok; let n = 0; const z0 = g.zone; while (g.zone === z0 && n++ < 3000) { for (const e of g.enemies) if (!e.dead && n % 30 === 0) { e.hp = 0; e.die(1); } V2.tick(1); } return [perdeu, g.zone > z0]; });
  ok(lamp[0] && lamp[1], 'perder a lanterna não trava a fase', lamp);

  // ---- história: aparece uma vez, avança, pula e não trava; todas as falas têm quem fale
  const hist = await p.evaluate(() => {
    V2.save.hist = {}; V2.save.unlocked = 7; const o = { fases: Object.keys(RoninHistoria).length, longas: [] };
    for (const [f, c] of Object.entries(RoninHistoria)) for (const k of ['ini', 'chefe', 'fim']) { V2.start(+f - 1); V2.game.story = true; V2.tick(2); if (!V2.startTalk(k) || V2.game.talk.cast.some((q, i) => !q && c[k][i][0] !== '*')) o.longas.push(f + k); for (const [, t] of c[k]) if (t.length > 118) o.longas.push(t); V2.tick(1); }
    V2.save.hist = {}; V2.scenes.mapScene.sel = 0; V2.setScene(V2.scenes.mapScene); V2.tick(3); V2.KP.ok = true; V2.tick(1); let n = 0; while (!V2.game.talk && n++ < 200) V2.tick(1); o.abriu = n; const f0 = V2.game.frame; V2.tick(50); o.parou = V2.game.frame === f0;
    let k = 0; while (V2.game.talk && k++ < 40) { V2.tick(16); V2.KP.atk = true; V2.tick(1); } o.toques = k; V2.tick(20); o.segue = V2.game.frame > f0;
    V2.setScene(V2.scenes.mapScene); V2.tick(3); V2.KP.ok = true; V2.tick(140); o.repete = !!V2.game.talk;
    V2.setScene(V2.scenes.mapScene); V2.tick(3); V2.KP.tag = true; V2.tick(1); V2.KP.ok = true; V2.tick(140); o.rever = !!V2.game.talk; V2.KP.pause = true; V2.tick(1); o.pulou = !V2.game.talk && !V2.scenes.stageScene.paused; return o;
  });
  ok(hist.fases === 7 && !hist.longas.length && hist.abriu < 120 && hist.parou && hist.toques < 12 && hist.segue && !hist.repete && hist.rever && hist.pulou, 'conversas da história', hist);

  // ---- controle: anda, ataca, pausa, menus; soltar o controle pausa a luta
  const pad = await p.evaluate(() => {
    const G = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; let on = true; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => (on ? [null, G] : [null]) });
    const press = (i, n = 2) => { G.buttons[i].pressed = true; V2.tick(n); G.buttons[i].pressed = false; V2.tick(2); }, o = {};
    V2.setScene(V2.scenes.mapScene); V2.scenes.mapScene.sel = 0; V2.tick(3); press(15); o.mapa = V2.scenes.mapScene.sel; press(14); V2.save.hist = { '1ini': 1 }; press(0, 1); o.entrou = V2.scene === V2.scenes.stageScene; o.modo = V2.padMode; o.nome = V2.kn('X  usa o especial') + '|' + V2.kn('Esc pula');
    const h = V2.game.hero, x = h.x; G.axes[0] = 0.9; V2.tick(20); G.axes[0] = 0; V2.tick(12); o.andou = h.x - x > 20; press(2); o.bateu = h.state === 'atk'; V2.tick(40); press(0); o.pulou = h.air; V2.tick(60); G.buttons[6].value = 1; V2.tick(4); o.defende = h.state === 'guard'; G.buttons[6].value = 0; V2.tick(20);
    press(9); o.pausa = V2.scenes.stageScene.paused; press(1); o.volta = !V2.scenes.stageScene.paused; on = false; V2.tick(2); o.caiu = V2.scenes.stageScene.paused; delete navigator.getGamepads; return o;
  });
  ok(pad.mapa === 1 && pad.entrou && pad.modo && pad.nome === 'Y  usa o especial|B pula' && pad.andou && pad.bateu && pad.pulou && pad.defende && pad.pausa && pad.volta && pad.caiu, 'controle de videogame', pad);

  // nenhum barril perto do ponto de partida: o primeiro golpe da partida não pode explodir em quem joga
  const perto = await p.evaluate(() => { let n = 0; for (let k = 0; k < 140; k++) { V2.start(k % 7); if (V2.props.some((q) => q.keg && q.x < 380)) n++; } return n; }); ok(perto === 0, 'sem barril na largada', perto);

  // ---- código do progresso: ida e volta igual, e código estragado ou malicioso é recusado
  const cod = await p.evaluate(() => {
    V2.save.gold = 777; V2.save.unlocked = 5; V2.save.xp = { ren: 500 }; const c = V2.saveCode(), ref = JSON.stringify(V2.readCode(c)), o = { tam: c.length };
    V2.save.gold = 1; V2.save.unlocked = 1; V2.useCode(V2.readCode('  ' + c.slice(0, 40) + '\n' + c.slice(40))); o.volta = V2.save.gold === 777 && V2.save.unlocked === 5 && V2.save.xp.ren === 500; o.igual = JSON.stringify(V2.readCode(V2.saveCode())) === ref;
    o.guardado = JSON.parse(localStorage.getItem('ronin2d_v1')).gold === 777 && JSON.parse(localStorage.getItem('ronin2d_v1_antes')).gold === 1;
    o.ruim = [c.slice(0, -3), c.replace('RV1', 'RV2'), '', 'abc', c.slice(0, 60) + 'A' + c.slice(61)].filter((q) => q !== c).map((q) => V2.readCode(q)); return o;
  });
  ok(cod.volta && cod.igual && cod.guardado && cod.ruim.every((q) => q === null), 'código do progresso', cod);
  // pela tela: configurações → levar progresso → colar → confirmar em dois toques
  await p.evaluate(() => { window.CODE = V2.saveCode(); V2.save.gold = 3; V2.setScene(V2.scenes.titleScene); V2.tick(5); });
  await p.click('[data-id=prefs]'); await p.waitForTimeout(80); await p.screenshot({ path: OUT + 'config.png' }); await p.click('[data-id=code]'); await p.fill('#codebox', await p.evaluate(() => CODE)); await p.screenshot({ path: OUT + 'codigo.png' });
  await p.click('[data-id=codeuse]'); const g1 = await p.evaluate(() => V2.save.gold); await p.click('[data-id=codeuse]'); const g2 = await p.evaluate(() => [V2.save.gold, document.querySelector('.sheet .msg').textContent]);
  await p.focus('#codebox'); await p.keyboard.press('Control+A'); await p.keyboard.type('zxc'); const dig = await p.inputValue('#codebox'); await p.click('[data-id=codeuse]'); const g3 = await p.evaluate(() => [V2.save.gold, document.querySelector('.sheet .msg').textContent]);
  ok(g1 === 3 && g2[0] === 777 && dig === 'zxc' && g3[0] === 777 && /não é válido/.test(g3[1]), 'tela do código', [g1, g2, dig, g3]);
  await b.close(); if (errs.length) { console.log(errs.join('\n')); process.exit(1); } console.log('EDIÇÃO 9 OK');
})();
