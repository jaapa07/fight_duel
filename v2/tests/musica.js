// Trilha autoral: cada cena pede sua faixa, a luta sobe a camada de tambores, o chefe troca a música,
// o botão Música desliga só a trilha, disparos soam pelo elemento e cada faixa renderizada não estoura.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.V2 && V2.ready());
  await p.keyboard.press('ArrowDown'); // gesto: cria o áudio e a trilha
  await p.waitForFunction(() => V2.audio().loaded === V2.audio().total, null, { timeout: 10000 });
  const ok = (c, m) => { if (!c) errs.push('FALHOU: ' + m); else console.log('ok', m); };
  await p.evaluate(() => { window.__manual = true; window.S = V2.scenes; V2.save.heroes = V2.HEROES.map((h) => h.key); V2.step(); });
  const track = () => p.evaluate(() => V2.music().track);
  ok((await track()) === 'titulo', 'menu toca "titulo"');
  await p.evaluate(() => { V2.setScene(S.village); V2.step(); });
  ok((await track()) === 'vila', 'vila toca "vila"');
  await p.evaluate(() => { V2.save.team = ['ren']; V2.start(0); V2.step(); });
  ok((await track()) === 'batalha1', 'fase 1 toca "batalha1"');
  const low = await p.evaluate(() => { V2.game.enemies.length = 0; V2.game.waveDelay = 1e9; V2.step(); return V2.music().inten; });
  ok(low < 0.5, 'sem inimigos a camada de combate baixa (' + low + ')');
  await p.evaluate(() => { V2.start(5); V2.step(); });
  ok((await track()) === 'batalha2', 'capítulo 2 toca "batalha2"');
  const boss = await p.evaluate(() => { const k = Object.keys(V2.ETYPES).find((k) => V2.ETYPES[k].boss); const e = new V2.Enemy(k, V2.game.hero.x + 200);
    e.spawnT = 0; V2.game.enemies.push(e); V2.game.bossRef = e; V2.step(); return V2.music(); });
  ok(boss.track === 'chefe' && boss.inten === 1, 'chefe vivo troca para "chefe"');
  await p.evaluate(() => { const h = V2.game.hero; for (const el of ['fogo', 'gelo', 'raio', 'vento', 'sombra', 'luz', 'terra']) { new V2.Proj(h, 'v_bolt2', h.x, h.y - 40, 6, 0, { elem: el }); V2.step(6); } });
  const plays = (await p.evaluate(() => V2.audio().plays));
  const shots = ['fogo', 'gelo', 'raio', 'vento', 'sombra', 'luz', 'terra'].filter((k) => !plays['shot_' + k]);
  ok(!shots.length, 'disparos soam por elemento' + (shots.length ? ' (faltou ' + shots + ')' : ''));
  await p.evaluate(() => { V2.setScene(S.overScene); V2.step(); });
  ok((await track()) === 'derrota', 'derrota toca a vinheta');
  await p.evaluate(() => { V2.setScene(S.titleScene); V2.step(); document.querySelector('[data-id=prefs]').click(); document.querySelector('[data-id=music]').click(); V2.step(); });
  const st = await p.evaluate(() => ({ m: V2.music(), save: V2.save.music, mute: V2.save.mute, label: document.querySelector('[data-id=music] b').textContent }));
  ok(st.save === false && st.m.on === false && !st.mute && st.label === 'Desligada', 'botão Música desliga só a trilha');
  await p.evaluate(() => { document.querySelector('[data-id=music]').click(); V2.step(); });
  ok(await p.evaluate(() => V2.music().on && V2.save.music === true), 'botão Música religa');
  // cada faixa: renderiza um trecho e confere pico e volume
  for (const n of await p.evaluate(() => Object.keys(RoninMusica.TRACKS))) {
    const r = await p.evaluate(async (n) => { const buf = await RoninMusica.render(n, 6); let pk = 0, ss = 0; const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) { pk = Math.max(pk, Math.abs(d[i])); ss += d[i] * d[i]; } return { pk, rms: Math.sqrt(ss / d.length) }; }, n);
    ok(r.pk < 0.98 && r.rms > 0.02, 'faixa ' + n + ' pico ' + r.pk.toFixed(2) + ' rms ' + r.rms.toFixed(3));
  }
  console.log(errs.length ? errs.join('\n') : 'sem erros — tudo OK');
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
