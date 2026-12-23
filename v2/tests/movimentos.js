// Testa os movimentos novos: defesa/aparar, devolver projétil, golpe carregado, corrida+investida,
// mergulho, esquiva perfeita, assistência e o Dojo.
const { chromium } = require('playwright');
const OUT = __dirname + '/out/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME});
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.V2 && V2.ready());
  await p.evaluate(() => { V2.save.heroes = V2.HEROES.map((h) => h.key); });
  await p.evaluate(() => { window.__manual = true; localStorage.clear(); V2.save.up = {}; V2.save.gold = 0; });
  const setup = (team, etype = 'ninja') => p.evaluate(([team, etype]) => {
    V2.save.team = team; V2.start(99);
    const g = V2.game, h = g.hero; g.waveDelay = 1e9; g.enemies.length = 0;
    for (const k in V2.K) V2.K[k] = false;
    h.x = 300; h.face = 1;
    const e = new V2.Enemy(etype, 345); e.spawnT = 0; e.maxHp = e.hp = 1e5; e.cd = 1e6; g.enemies.push(e);
    window.__e = e; V2.step(2);
  }, [team, etype]);
  const ev = (fn) => p.evaluate(fn);
  const R = {};

  // 1) defesa e aparar
  await setup(['ren']);
  R.aparar = await ev(() => {
    const h = V2.game.hero, e = window.__e; V2.K.down = true; V2.step(2);
    const st = h.state, hp = h.hp; h.hurt(20, -1);
    return { estado: st, semDano: h.hp === hp, lenta: V2.slowmo > 0, inimigoAtordoado: e.stun > 0 };
  });
  R.defesa = await ev(() => {
    const h = V2.game.hero; V2.step(40); h.inv = 0; const hp = h.hp; h.hurt(20, -1);
    const r = { estado: h.state, dano: hp - h.hp }; V2.K.down = false; return r;
  });
  await p.screenshot({ path: OUT + 'mov_defesa.png' });
  // 2) aparar devolve projétil
  await setup(['yuki'], 'oni_purple');
  R.devolver = await ev(() => {
    const h = V2.game.hero, e = window.__e; V2.K.down = true; V2.step(2);
    const pr = new V2.Proj(e, null, h.x + 30, h.y - 30, -3.6, 0, { dmg: 10, r: 7, color: '#c070ff', life: 120 });
    V2.projs.push(pr); const hp0 = e.hp;
    for (let i = 0; i < 80 && e.hp === hp0; i++) V2.tick(1);
    V2.K.down = false; return { virouDoHeroi: !pr.enemy, inimigoLevouDano: e.hp < hp0 };
  });
  // 3) golpe carregado
  await setup(['akira']);
  R.carregado = await ev(() => {
    const h = V2.game.hero, e = window.__e; V2.K.atk = true; V2.KP.atk = true;
    let maxT = 0; for (let i = 0; i < 110; i++) { V2.tick(1); if (h.state === 'charge') maxT = h.chargeT; }
    const hp0 = e.hp; V2.K.atk = false; V2.tick(1); const lv = h.move && h.move.charged; V2.step(40);
    return { carregou: maxT, nivel: lv, dano: hp0 - e.hp };
  });
  await setup(['ren']);
  await ev(() => { V2.K.atk = true; V2.KP.atk = true; V2.step(90); });
  await p.screenshot({ path: OUT + 'mov_carga.png' });
  await ev(() => { V2.K.atk = false; V2.tick(1); });
  // 4) corrida + investida
  await setup(['raiden']);
  R.corrida = await ev(() => {
    const h = V2.game.hero, e = window.__e; h.x = 150;
    V2.KP.right = V2.K.right = true; V2.tick(1); V2.K.right = false; V2.step(3);
    V2.KP.right = V2.K.right = true; V2.tick(1); const sprint = h.sprint; const x0 = h.x; V2.step(10); const vel = (h.x - x0) / 10;
    for (let i = 0; i < 60 && Math.abs(e.x - h.x) > 70; i++) V2.tick(1);
    const hp0 = e.hp; V2.KP.atk = true; V2.tick(1); const rush = !!(h.move && h.move.rush); V2.step(30); V2.K.right = false;
    return { correndo: sprint, velocidade: +vel.toFixed(2), investida: rush, dano: hp0 - e.hp };
  });
  // 5) mergulho
  await setup(['daichi']);
  R.mergulho = await ev(() => {
    const h = V2.game.hero, e = window.__e; h.x = 320; V2.KP.jump = true; V2.step(14);
    const hp0 = e.hp; V2.K.down = true; V2.KP.atk = true; V2.tick(1); const dive = !!(h.move && h.move.dive);
    for (let i = 0; i < 60 && h.air; i++) V2.tick(1); V2.K.down = false; V2.step(5);
    return { mergulhou: dive, aterrissou: !h.air, dano: hp0 - e.hp };
  });
  // 6) esquiva perfeita
  await setup(['nami']);
  R.esquiva = await ev(() => {
    const h = V2.game.hero; V2.KP.dash = true; V2.step(2); const hp = h.hp; h.hurt(20, -1);
    return { semDano: h.hp === hp, lenta: V2.slowmo > 0, contra: h.counter > 0 };
  });
  // 7) assistência
  await setup(['ren', 'hana', 'jun']);
  R.assist = await ev(() => {
    const g = V2.game, h = g.hero, e = window.__e; const hp0 = e.hp;
    V2.KP.atk = true; V2.step(2); V2.KP.tag = true; V2.step(30);
    return { mesmoHeroi: g.hero === h, recarga: g.assistCd > 0, dano: hp0 - e.hp };
  });
  // 8) dojo
  R.dojo = await ev(() => {
    V2.save.gold = 1000; V2.setScene(V2.scenes.dojoScene); V2.scenes.dojoScene.sel = 0; V2.KP.ok = true; V2.tick(1);
    V2.scenes.dojoScene.sel = 1; V2.KP.ok = true; V2.tick(1); V2.KP.ok = true; V2.tick(1);
    const up = Object.assign({}, V2.save.up), gold = V2.save.gold;
    V2.save.team = ['ren']; V2.start(99); const hp = V2.game.hero.maxHp;
    V2.setScene(V2.scenes.dojoScene); V2.tick(1);
    return { up, ouro: gold, vidaRen: hp };
  });
  await p.screenshot({ path: OUT + 'mov_dojo.png' });
  console.log(JSON.stringify(R, null, 1));
  const ok = R.aparar.semDano && R.aparar.lenta && R.aparar.inimigoAtordoado && R.defesa.dano > 0 && R.defesa.dano <= 6 &&
    R.devolver.virouDoHeroi && R.devolver.inimigoLevouDano && R.carregado.nivel === 2 && R.carregado.dano > 0 &&
    R.corrida.correndo && R.corrida.velocidade > 3.5 && R.corrida.investida && R.corrida.dano > 0 &&
    R.mergulho.mergulhou && R.mergulho.dano > 0 && R.esquiva.semDano && R.esquiva.lenta && R.esquiva.contra &&
    R.assist.mesmoHeroi && R.assist.recarga && R.assist.dano > 0 && R.dojo.up.hp === 1 && R.dojo.up.atk === 2 && R.dojo.vidaRen === 130;
  console.log(errs.length ? 'ERROS:\n' + errs.join('\n') : 'sem erros', ok ? '— tudo OK' : '— FALHOU');
  await b.close();
  process.exit(errs.length || !ok ? 1 : 0);
})();
