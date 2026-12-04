// Ronin do Véu — cenas.
'use strict';

G.go = function (scene) { G.scene = scene; if (scene.enter) scene.enter(); };

// Desenha um cenário em paralaxe.
// O cenário agora é 3D (render3d.js): aqui só escolhemos fase e câmera.
G.drawBackdrop = function (ctx, key, cam, focus) {
  const st = typeof key === 'object' ? key : G.STAGES.find((s) => s.id === key);
  const len = st ? st.length : 1600;
  G.R3.setStage(st ? st.id : key, len, st && st.look ? st : undefined);
  const c = ((cam % (len - G.W)) + (len - G.W)) % (len - G.W);
  G.R3.setCam(c, { focus: focus !== undefined ? focus : c + G.W / 2 });
};

const TAB_NAMES = ['Mapa', 'Selos', 'Forja', 'Heróis'];
const RANK_COL = { S: '#ffe14a', A: '#ff8a5a', B: '#8fd0ff', C: '#c9c2d6', D: '#8a7a9a' };

// =================================================================== TÍTULO
G.TitleScene = class {
  enter() {
    this.t = 0;
    this.sel = 0;
    this.has = !!G.load();
    this.items = this.has ? ['Continuar', 'Novo jogo', 'Como jogar'] : ['Novo jogo', 'Como jogar'];
    this.help = false;
    this.heroes = ['ren', 'mika', 'bram'].map((k) => { const a = new G.Anim(k); a.play('idle'); return a; });
    G.audio.playMusic(G.SONGS.title);
  }
  update(dt) {
    this.t++;
    this.heroes.forEach((a) => a.update(dt));
    if (this.help) { if (G.confirm() || G.cancel()) this.help = false; return; }
    if (G.hit('up')) { this.sel = (this.sel + this.items.length - 1) % this.items.length; G.audio.sfx('select'); }
    if (G.hit('down')) { this.sel = (this.sel + 1) % this.items.length; G.audio.sfx('select'); }
    if (G.confirm()) {
      G.audio.sfx('confirm');
      const it = this.items[this.sel];
      if (it === 'Continuar') { G.state = G.fixState(Object.assign(G.newState(), G.load())); G.go(new G.HubScene()); }
      else if (it === 'Novo jogo') { G.state = G.newState(); G.save(); G.go(new G.StoryScene(G.STORY.intro, () => G.go(new G.HubScene()))); }
      else this.help = true;
    }
  }
  draw(ctx) {
    G.drawBackdrop(ctx, 'rua', this.t * 0.4);
    ctx.fillStyle = 'rgba(14,10,30,0.35)';
    ctx.fillRect(0, 0, G.W, G.H);
    const bob = Math.sin(this.t * 0.05) * 2;
    G.text(ctx, 'RONIN DO VÉU', G.W / 2, 30 + bob, { size: 20, align: 'center', color: '#ffe98a', shadowColor: '#8e1f2c' });
    G.text(ctx, 'Guardiões de Lanterna', G.W / 2, 58, { size: 8, align: 'center', color: '#e86aa0' });
    this.heroes.forEach((a, i) => a.draw(ctx, 150 + i * 42, G.GROUND, false));
    if (this.help) return this.drawHelp(ctx);
    this.items.forEach((it, i) => {
      const y = 92 + i * 14;
      const on = i === this.sel;
      G.text(ctx, (on ? '> ' : '  ') + it, G.W / 2 - 50, y, { color: on ? '#ffe98a' : '#c9c2d6' });
    });
    if (this.t % 60 < 40) G.text(ctx, 'Z / Enter para confirmar', G.W / 2, 200, { size: 8, align: 'center', color: '#8090a8' });
  }
  drawHelp(ctx) {
    G.panel(ctx, 20, 70, G.W - 40, 136);
    const L = [
      ['Setas / WASD', 'Mover (↑/↓ mudam técnica, dash e suporte)'],
      ['Z / J', 'Combo de 3 golpes · no ar: golpe aéreo'],
      ['X / K', 'Pulo duplo · X ao ser arremessado: recupera'],
      ['C / L', '4 técnicas: C, ↑C, no ar C e ↑C (SP)'],
      ['Shift / U', 'Dash · ↑Shift sobe · ↓Shift no ar desce'],
      ['V / I', 'Suportes: V, ↑+V, ↓+V (selos do topo)'],
      ['Espaço / O', 'DESPERTAR: aura cheia, SP infinito'],
      ['Enter', 'Pausar  ·  Q/E trocam abas no hub'],
    ];
    L.forEach(([k, v], i) => {
      G.text(ctx, k, 30, 80 + i * 14, { color: '#ffe98a' });
      G.text(ctx, v, 130, 80 + i * 14, { color: '#f6f1e7' });
    });
    G.text(ctx, 'Controle também funciona (A pula, X ataca, Y especial).', G.W / 2, 194, { align: 'center', color: '#8090a8' });
  }
};

// ================================================================= HISTÓRIA
G.StoryScene = class {
  // linhas: texto simples (narração) ou [quem, texto]; quem = herói ou '?Nome' (vilão/NPC)
  constructor(lines, next, bg) { this.lines = lines.map((l) => (typeof l === 'string' ? [null, l] : l)); this.next = next; this.bg = bg || 'portao'; }
  enter() { this.i = 0; this.c = 0; this.t = 0; }
  update() {
    this.t++;
    const line = this.lines[this.i][1];
    if (this.c < line.length) this.c += 0.8;
    if (G.confirm() || G.hit('jump')) {
      if (this.c < line.length) this.c = line.length;
      else if (++this.i >= this.lines.length) this.next();
      else this.c = 0;
      G.audio.sfx('select');
    }
    if (G.hit('back')) this.next();
  }
  draw(ctx) {
    G.drawBackdrop(ctx, this.bg, 100 + this.t * 0.35);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, G.W, G.H);
    const [who, line] = this.lines[this.i] || [null, ''];
    const H = who && G.HEROES[who];
    const x0 = who ? 70 : 34;
    G.panel(ctx, 24, 146, G.W - 48, 54);
    if (H) { // retrato e nome de quem fala
      G.panel(ctx, 26, 112, 44, 40, { fill: '#1a1430', border: H.color });
      ctx.drawImage(G.img['portrait_' + who], 28, 115);
      G.text(ctx, H.name.split(' ')[0], 76, 136, { color: H.color });
    } else if (who) {
      G.text(ctx, who.slice(1), 34, 136, { color: '#ff6ad8' });
    }
    G.text(ctx, line.slice(0, Math.floor(this.c)), x0 - (who && !H ? 36 : 0), 156, { color: who && !H ? '#ffd0f4' : '#f6f1e7', maxW: G.W - 60 - x0 + (who && !H ? 36 : 0) });
    if (this.c >= line.length && this.t % 40 < 25) G.text(ctx, '▼', G.W - 40, 184, { color: '#ffe98a' });
    G.text(ctx, 'Esc pula', G.W - 30, 8, { color: '#8090a8', align: 'right' });
  }
};

// ===================================================================== HUB
G.HubScene = class {
  enter() {
    this.tab = 0; this.t = 0;
    this.mapSel = 0; this.diffSel = 0;
    for (let i = 0; i < G.STAGES.length; i++) if (this.unlocked(i)) this.mapSel = i;
    this.towerFloor = (G.state.tower && G.state.tower.ck) || 1;
    this.cell = 0; this.picking = false; this.pickSel = 0;
    this.forgeSel = 0;
    this.heroSel = Object.keys(G.HEROES).indexOf(G.state.hero);
    this.msg = ''; this.msgT = 0;
    this.heroAnims = Object.keys(G.HEROES).map((k) => { const a = new G.Anim(k); a.play('idle'); return a; });
    G.audio.playMusic(G.SONGS.title);
    G.save();
  }
  unlocked(i) {
    if (i === G.STAGES.length) return !!G.state.cleared.ninho; // Torre do Véu
    return i === 0 || !!G.state.cleared[G.STAGES[i - 1].id];
  }
  say(m) { this.msg = m; this.msgT = 120; }
  update(dt) {
    this.t++;
    if (this.msgT) this.msgT--;
    this.heroAnims.forEach((a) => a.update(dt));
    if (!this.picking) {
      if (G.hit('next') || G.hit('tab')) { this.tab = (this.tab + 1) % 4; G.audio.sfx('select'); }
      if (G.hit('prev')) { this.tab = (this.tab + 3) % 4; G.audio.sfx('select'); }
      if (G.hit('back')) { G.save(); G.go(new G.TitleScene()); return; }
    }
    [this.updMap, this.updBoard, this.updForge, this.updHero][this.tab].call(this);
  }
  // ---- mapa
  updMap() {
    const n = G.STAGES.length + 1; // + Torre
    if (G.hit('right')) { this.mapSel = Math.min(n - 1, this.mapSel + 1); this.diffSel = 0; G.audio.sfx('select'); }
    if (G.hit('left')) { this.mapSel = Math.max(0, this.mapSel - 1); this.diffSel = 0; G.audio.sfx('select'); }
    const tower = this.mapSel === G.STAGES.length;
    if (tower) { // ↑↓ escolhe o andar de partida (pontos de controle a cada 5)
      const ck = G.state.tower.ck || 1;
      if (G.hit('up')) { this.towerFloor = Math.min(ck, this.towerFloor + 5); G.audio.sfx('select'); }
      if (G.hit('down')) { this.towerFloor = Math.max(1, this.towerFloor - 5); G.audio.sfx('select'); }
    } else {
      const id = G.STAGES[this.mapSel].id;
      if (G.hit('up') && this.diffSel < 2) { if (G.diffOpen(id, this.diffSel + 1)) { this.diffSel++; G.audio.sfx('select'); } else { G.audio.sfx('deny'); this.say(`Vença no ${G.DIFFS[this.diffSel].name} para liberar o ${G.DIFFS[this.diffSel + 1].name}.`); } }
      if (G.hit('down') && this.diffSel > 0) { this.diffSel--; G.audio.sfx('select'); }
    }
    if (G.confirm()) {
      if (!this.unlocked(this.mapSel)) { G.audio.sfx('deny'); this.say(tower ? 'Vença o Capítulo 2 para abrir a Torre.' : 'Conclua a fase anterior.'); return; }
      G.audio.sfx('confirm');
      if (tower) { G.go(new G.StageScene(-1, { tower: this.towerFloor })); return; }
      const S = G.STAGES[this.mapSel], idx = this.mapSel, diff = this.diffSel;
      const play = () => G.go(new G.StageScene(idx, { diff }));
      if (S.pre && !G.state.seen[S.id]) { G.state.seen[S.id] = true; G.save(); G.go(new G.StoryScene(S.pre, play, S.id)); }
      else play();
    }
  }
  // ---- tabuleiro de selos
  freeSigils() {
    return Object.keys(G.state.owned).filter((k) => !G.state.board.includes(k));
  }
  cellXY(i) {
    const r = Math.floor(i / 3), c = i % 3;
    return [20 + c * 32, 44 + r * 32 + (r > 0 ? 6 : 0)];
  }
  updBoard() {
    const b = G.state.board;
    if (this.picking) {
      const opts = this.freeSigils().concat(b[this.cell] ? ['__remove'] : []);
      if (!opts.length) { this.picking = false; return; }
      if (G.hit('down')) { this.pickSel = (this.pickSel + 1) % opts.length; G.audio.sfx('select'); }
      if (G.hit('up')) { this.pickSel = (this.pickSel + opts.length - 1) % opts.length; G.audio.sfx('select'); }
      if (G.cancel()) { this.picking = false; return; }
      if (G.confirm()) {
        const o = opts[this.pickSel];
        b[this.cell] = o === '__remove' ? null : o;
        G.audio.sfx('confirm');
        this.picking = false;
        G.save();
      }
      return;
    }
    const r = Math.floor(this.cell / 3), c = this.cell % 3;
    if (G.hit('left') && c > 0) { this.cell--; G.audio.sfx('select'); }
    if (G.hit('right') && c < 2) { this.cell++; G.audio.sfx('select'); }
    if (G.hit('up') && r > 0) { this.cell -= 3; G.audio.sfx('select'); }
    if (G.hit('down') && r < 2) { this.cell += 3; G.audio.sfx('select'); }
    if (G.confirm()) {
      if (this.cell === 4) { G.audio.sfx('deny'); this.say('O centro é o seu herói.'); return; }
      if (!this.freeSigils().length && !b[this.cell]) { G.audio.sfx('deny'); this.say('Nenhum selo livre.'); return; }
      this.picking = true; this.pickSel = 0; G.audio.sfx('select');
    }
  }
  // ---- forja
  updForge() {
    const list = Object.keys(G.state.owned);
    if (G.hit('down')) { this.forgeSel = (this.forgeSel + 1) % list.length; G.audio.sfx('select'); }
    if (G.hit('up')) { this.forgeSel = (this.forgeSel + list.length - 1) % list.length; G.audio.sfx('select'); }
    if (G.confirm()) {
      const k = list[this.forgeSel];
      const star = G.state.owned[k];
      if (star >= 5) { G.audio.sfx('deny'); this.say('Já está no máximo.'); return; }
      const cost = G.forgeCost(star);
      if (G.state.gold < cost) { G.audio.sfx('deny'); this.say('Lúmens insuficientes.'); return; }
      G.state.gold -= cost;
      G.state.owned[k] = star + 1;
      G.audio.sfx('levelup');
      this.say(`${G.SIGILS[k].name} subiu para ${star + 1}★!`);
      G.save();
    }
  }
  // ---- heróis
  updHero() {
    const keys = Object.keys(G.HEROES), n = keys.length;
    if (G.hit('right')) { this.heroSel = (this.heroSel + 1) % n; G.audio.sfx('select'); }
    if (G.hit('left')) { this.heroSel = (this.heroSel + n - 1) % n; G.audio.sfx('select'); }
    if (G.hit('down')) { this.heroSel = (this.heroSel + 5) % n; G.audio.sfx('select'); }
    if (G.hit('up')) { this.heroSel = (this.heroSel + n - 5) % n; G.audio.sfx('select'); }
    const k = keys[this.heroSel], H = G.HEROES[k];
    if (!G.heroUnlocked(k)) {
      const r = G.heroReq(k);
      if (G.confirm()) {
        if (r.gold && G.state.gold >= r.gold) {
          G.state.gold -= r.gold; G.state.recruited[k] = true; G.save();
          G.audio.sfx('levelup'); this.say(`${H.name} entrou para o time!`);
        } else { G.audio.sfx('deny'); this.say(r.gold ? `Faltam ${r.gold - G.state.gold} Lúmens` : r.text); }
      } else if (G.hit('jump')) { G.audio.sfx('deny'); this.say(r.text); }
      return;
    }
    if (G.confirm()) {
      if (G.state.partner === k) G.state.partner = G.state.hero;
      G.state.hero = k; G.audio.sfx('confirm'); this.say(`${H.name} escolhido!`); G.save();
    } else if (G.hit('jump')) {
      if (k === G.state.hero) { G.audio.sfx('deny'); this.say('O parceiro precisa ser outro herói'); return; }
      G.state.partner = k; G.audio.sfx('confirm'); this.say(`Parceiro: ${H.name} — ${H.super}`); G.save();
    }
  }

  draw(ctx) {
    G.drawBackdrop(ctx, 'telhado', this.t * 0.3);
    ctx.fillStyle = 'rgba(10,8,24,0.5)';
    ctx.fillRect(0, 0, G.W, G.H);
    // abas
    TAB_NAMES.forEach((n, i) => {
      const x = 8 + i * 74;
      G.panel(ctx, x, 4, 70, 16, { fill: i === this.tab ? '#5a3a6a' : '#2a2040', border: i === this.tab ? '#ffe98a' : '#6a5a80' });
      G.text(ctx, n, x + 35, 9, { align: 'center', color: i === this.tab ? '#ffe98a' : '#c9c2d6' });
    });
    G.text(ctx, `${G.state.gold} ◆`, G.W - 8, 9, { align: 'right', color: '#f2c040' });
    G.text(ctx, 'Q/E abas · Esc título', G.W - 8, 205, { align: 'right', color: '#6a7090', size: 8 });
    [this.drawMap, this.drawBoard, this.drawForge, this.drawHero][this.tab].call(this, ctx);
    if (this.msgT) {
      G.panel(ctx, 60, 180, G.W - 120, 18, { fill: '#3a2050' });
      G.text(ctx, this.msg, G.W / 2, 185, { align: 'center', color: '#ffe98a' });
    }
  }
  drawMap(ctx) {
    G.panel(ctx, 8, 26, G.W - 16, 150, { fill: '#1a1430' });
    const pts = [[28, 160], [66, 132], [104, 162], [142, 128], [186, 158], [228, 124], [270, 154], [312, 120], [354, 100]];
    ctx.strokeStyle = '#6a5a80';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);
    G.text(ctx, 'CAP. 1', 86, 112, { align: 'center', color: '#6a5a80', size: 8 });
    G.text(ctx, 'CAP. 2', 250, 104, { align: 'center', color: '#6a5a80', size: 8 });
    const nodes = G.STAGES.concat([{ id: 'torre', name: 'Torre do Véu' }]);
    nodes.forEach((s, i) => {
      const [x, y] = pts[i];
      const open = this.unlocked(i);
      const on = i === this.mapSel;
      const tower = s.id === 'torre';
      const stars = tower ? 0 : [0, 1, 2].filter((d) => G.state.stars[G.starKey(s.id, d, 'clear')]).length;
      ctx.fillStyle = !open ? '#3a3058' : tower ? '#b050e0' : stars === 3 ? '#ff4a6a' : stars === 2 ? '#ff8a5a' : G.state.cleared[s.id] ? '#5ac85a' : '#f2a03a';
      ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.strokeStyle = on ? '#ffe98a' : '#120e1c';
      ctx.lineWidth = on ? 2 : 1;
      ctx.strokeRect(x - 7.5, y - 7.5, 15, 15);
      G.text(ctx, tower ? 'T' : String(i + 1), x, y - 3, { align: 'center', size: 8 });
      if (on) {
        const a = this.heroAnims[Object.keys(G.HEROES).indexOf(G.state.hero)];
        a.draw(ctx, x, y - 8 + Math.sin(this.t * 0.1), false);
      }
    });
    // quadro de informações (dificuldade e missões)
    const tower = this.mapSel === G.STAGES.length;
    G.panel(ctx, 12, 30, 250, 70, { fill: '#120e1c' });
    if (tower) {
      const T = G.state.tower;
      G.text(ctx, 'TORRE DO VÉU — modo infinito', 18, 36, { color: '#e070ff' });
      G.text(ctx, `Recorde: andar ${T.best || 0}`, 18, 50, { color: '#ffe98a' });
      G.text(ctx, `Começar no andar ${this.towerFloor}  (↑↓)`, 18, 62, { color: '#c9c2d6' });
      G.text(ctx, 'Chefe a cada 5 andares.', 18, 74, { color: '#8a7aa0' });
      G.text(ctx, G.state.trueEnd ? 'Sōen derrotado! Siga pelos recordes.' : 'Sōen espera no 30º andar.', 18, 86, { color: G.state.trueEnd ? '#7affa0' : '#ff6ad8' });
    } else {
      const S = G.STAGES[this.mapSel], D = G.DIFFS[this.diffSel];
      G.text(ctx, D.name, 18, 36, { color: D.col });
      G.text(ctx, '↑↓ muda a dificuldade', 256, 37, { align: 'right', color: '#6a5a80', size: 8 });
      G.MISSIONS.forEach((M, i) => {
        const ok = G.state.stars[G.starKey(S.id, this.diffSel, M.id)];
        G.stars(ctx, 18, 49 + i * 10, ok ? 1 : 0, 1);
        G.text(ctx, M.name, 28, 48 + i * 10, { color: ok ? '#ffe14a' : '#8a7aa0', size: 8 });
      });
    }
    G.text(ctx, `${G.starCount()}/${G.STAGES.length * 15}`, G.W - 14, 32, { align: 'right', color: '#ffe14a' });
    G.stars(ctx, G.W - 14 - 8 - ctx.measureText(`${G.starCount()}/${G.STAGES.length * 15}`).width * 0 - 52, 33, 1, 1);
    G.panel(ctx, 8, 178, 226, 34, { fill: '#2a2040' });
    if (tower) {
      G.text(ctx, 'T. Torre do Véu', 16, 184, { color: this.unlocked(this.mapSel) ? '#e070ff' : '#6a7090' });
      G.text(ctx, this.unlocked(this.mapSel) ? 'Z: subir' : 'Vença o Capítulo 2', 16, 198, { color: '#8090a8' });
      return;
    }
    const s = G.STAGES[this.mapSel];
    G.text(ctx, `${this.mapSel + 1}. ${s.name}`, 16, 184, { color: this.unlocked(this.mapSel) ? '#ffe98a' : '#6a7090', fit: 212 });
    const best = G.state.best[s.id];
    G.text(ctx, best ? `Melhor: ${best}` : this.unlocked(this.mapSel) ? 'Inédita' : 'Bloqueada', 16, 198, { color: best ? RANK_COL[best] : '#8090a8' });
    G.text(ctx, 'Recompensa:', 110, 198, { color: '#c9c2d6' });
    const bs = s.sections.find((x) => x.boss), bt = bs && bs.waves[bs.waves.length - 1][0][0], BB = bt && G.BOSSES[bt];
    if (BB && BB.weak && this.unlocked(this.mapSel)) {
      G.panel(ctx, 238, 178, 138, 34, { fill: '#2a2040' });
      G.text(ctx, BB.title.split(',')[0], 244, 184, { color: '#ff8ad0', fit: 126 });
      G.text(ctx, `Fraco a ${G.ELEM[BB.weak].name}`, 244, 198, { color: G.ELEM[BB.weak].col });
    }
    G.drawSigil(ctx, s.reward, 212, 193);
  }
  drawBoard(ctx) {
    const b = G.state.board;
    const hero = G.state.hero;
    G.panel(ctx, 8, 26, 120, 150, { fill: '#1a1430' });
    G.text(ctx, 'V  ↑V  ↓V', 66, 32, { align: 'center', color: '#ffe98a', size: 8 });
    const links = G.boardLinks(b);
    const cl = G.colorLinks(b, hero);
    for (let i = 0; i < 9; i++) {
      const [x, y] = this.cellXY(i);
      ctx.fillStyle = i < 3 ? '#3a2a50' : i === 4 ? '#4a2a3a' : '#2a2040';
      ctx.fillRect(x, y, 28, 28);
      const cols = G.cellColors(b, i, hero);
      if (cols) {
        // bordas coloridas (cima, direita, baixo, esquerda)
        const hx = (c) => G.COLORS[c].hex;
        ctx.fillStyle = hx(cols[0]); ctx.fillRect(x + 6, y, 16, 3);
        ctx.fillStyle = hx(cols[1]); ctx.fillRect(x + 25, y + 6, 3, 16);
        ctx.fillStyle = hx(cols[2]); ctx.fillRect(x + 6, y + 25, 16, 3);
        ctx.fillStyle = hx(cols[3]); ctx.fillRect(x, y + 6, 3, 16);
      }
      if (b[i] === 'HERO') {
        ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, 22, 22); ctx.clip();
        ctx.drawImage(G.img['portrait_' + hero], x - 6, y - 4);
        ctx.restore();
      } else if (b[i]) {
        G.drawSigil(ctx, b[i], x + 6, y + 5);
        G.stars(ctx, x + 14 - G.state.owned[b[i]] * 3, y + 20, G.state.owned[b[i]], G.state.owned[b[i]]);
      }
      ctx.strokeStyle = i === this.cell ? '#ffe98a' : '#120e1c';
      ctx.lineWidth = i === this.cell ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, 27, 27);
    }
    // links de cor: brilho entre as bordas que se tocam
    for (const [i, j, c] of cl.pairs) {
      const [xi, yi] = this.cellXY(i), [xj, yj] = this.cellXY(j);
      ctx.fillStyle = '#ffffff';
      if (j === i + 1) ctx.fillRect(xi + 27, yi + 10, xj - xi - 27 + 1, 8);
      else ctx.fillRect(xi + 10, yi + 27, 8, yj - yi - 27 + 1);
      ctx.fillStyle = G.COLORS[c].hex;
      if (j === i + 1) ctx.fillRect(xi + 27, yi + 11, xj - xi - 27 + 1, 6);
      else ctx.fillRect(xi + 11, yi + 27, 6, yj - yi - 27 + 1);
    }
    // contagem de links por cor
    Object.keys(G.COLORS).forEach((c, k) => {
      const n = cl.count[c] || 0;
      ctx.fillStyle = G.COLORS[c].hex;
      ctx.fillRect(16 + k * 22, 152, 6, 6);
      G.text(ctx, String(n), 24 + k * 22, 151, { color: n ? '#f6f1e7' : '#6a7090' });
    });
    G.text(ctx, 'Z: trocar', 16, 164, { color: '#8090a8' });
    // painel direito: atributos e ligações
    G.panel(ctx, 134, 26, G.W - 142, 150, { fill: '#1a1430' });
    const st = G.calcStats(G.state, G.state.hero);
    const H = G.HEROES[G.state.hero];
    G.text(ctx, `${H.name}  Nv ${G.state.heroes[G.state.hero].lv}`, 142, 32, { color: H.color });
    const rows = [['HP', st.hp], ['SP', st.sp], ['ATK', st.atk], ['ESP', st.esp], ['DEF', st.def], ['CRIT', st.crit + '%']];
    rows.forEach(([k, v], i) => G.text(ctx, `${k} ${v}`, 142 + (i % 3) * 76, 46 + Math.floor(i / 3) * 12, { color: '#f6f1e7' }));
    G.text(ctx, 'Links especiais:', 142, 76, { color: '#ff8ad0' });
    if (!links.length) G.text(ctx, 'Coloque selos afins lado a lado.', 142, 90, { color: '#8090a8', maxW: 226 });
    let ly = 90;
    links.slice(0, 4).forEach((L) => { ly += 12 * G.text(ctx, `${L.name}: ${L.desc}`, 142, ly, { color: '#ffe0f0', maxW: 226 }); });
    const cur = b[this.cell];
    if (cur === 'HERO' && !this.picking) {
      G.text(ctx, 'Bordas iguais vizinhas: +5% no atributo da cor.', 142, 140, { color: '#c9c2d6', maxW: 226 });
    } else if (cur && !this.picking) {
      G.text(ctx, `${G.SIGILS[cur].name} · ${G.SIGILS[cur].bonus}`, 142, 140, { color: '#ffe98a', maxW: 226 });
      G.text(ctx, `Suporte (${G.SIGILS[cur].cd}s): ${G.SIGILS[cur].support}`, 142, 152, { color: '#c9c2d6', maxW: 226 });
    }
    if (this.picking) {
      const opts = this.freeSigils().concat(b[this.cell] ? ['__remove'] : []);
      G.panel(ctx, 150, 60, 200, 14 + opts.length * 14, { fill: '#3a2050' });
      opts.forEach((o, i) => {
        const y = 66 + i * 14;
        const on = i === this.pickSel;
        if (o === '__remove') G.text(ctx, (on ? '> ' : '  ') + 'Remover', 158, y, { color: on ? '#ffe98a' : '#c9c2d6' });
        else {
          G.drawSigil(ctx, o, 170, y - 4);
          G.text(ctx, `${on ? '>' : ' '}   ${G.SIGILS[o].name}`, 158, y, { color: on ? '#ffe98a' : '#c9c2d6' });
        }
      });
    }
  }
  drawForge(ctx) {
    G.panel(ctx, 8, 26, G.W - 16, 150, { fill: '#1a1430' });
    G.text(ctx, 'Forja: Lúmens sobem estrelas', 16, 32, { color: '#ffe98a' });
    Object.keys(G.state.owned).forEach((k, i) => {
      const y = 48 + i * 15;
      const on = i === this.forgeSel;
      const star = G.state.owned[k];
      if (on) { ctx.fillStyle = '#3a2a50'; ctx.fillRect(14, y - 3, G.W - 28, 15); }
      G.drawSigil(ctx, k, 18, y - 3);
      G.text(ctx, G.SIGILS[k].name, 40, y, { color: on ? '#ffe98a' : '#f6f1e7' });
      G.stars(ctx, 196, y + 1, star);
      if (on) G.text(ctx, G.SIGILS[k].bonus, 40, 172 - 14, { color: '#c9c2d6' });
      G.text(ctx, star >= 5 ? 'MÁX' : `${G.forgeCost(star)} ◆`, G.W - 20, y, { align: 'right', color: G.state.gold >= G.forgeCost(star) ? '#5ac85a' : '#ff6a6a' });
    });
  }
  drawHero(ctx) {
    G.panel(ctx, 8, 26, G.W - 16, 150, { fill: '#1a1430' });
    const keys = Object.keys(G.HEROES);
    const partner = G.partnerOf();
    const owned = keys.filter(G.heroUnlocked).length;
    const page = Math.floor(this.heroSel / 10), pages = Math.ceil(keys.length / 10);
    keys.forEach((k, i) => {
      if (Math.floor(i / 10) !== page) return;
      const j = i % 10;
      const x = 12 + (j % 5) * 46, y = 30 + Math.floor(j / 5) * 72;
      const on = i === this.heroSel, H = G.HEROES[k], open = G.heroUnlocked(k);
      ctx.fillStyle = on ? '#3a2a50' : '#221a34';
      ctx.fillRect(x, y, 44, 68);
      if (open && (G.state.hero === k || partner === k)) { ctx.strokeStyle = G.state.hero === k ? '#ffe14a' : H.color; ctx.strokeRect(x + 0.5, y + 0.5, 43, 67); }
      if (on) { ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 2; ctx.strokeRect(x, y, 44, 68); ctx.lineWidth = 1; }
      if (!open) {
        ctx.globalAlpha = 0.3; ctx.drawImage(G.img['portrait_' + k], x + 2, y + 3); ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(8,6,16,0.6)'; ctx.fillRect(x + 2, y + 3, 40, 34);
        G.text(ctx, '?', x + 22, y + 13, { align: 'center', size: 12, color: '#6a5a80' });
        G.text(ctx, H.name.split(' ')[0], x + 22, y + 42, { align: 'center', color: '#8a7aa0', size: 8, fit: 42 });
        const r = G.heroReq(k);
        G.text(ctx, r.short || '', x + 22, y + 54, { align: 'center', color: r.gold ? '#f2c040' : '#ff8a5a', size: 8 });
        return;
      }
      ctx.drawImage(G.img['portrait_' + k], x + 2, y + 3);
      ctx.fillStyle = G.ELEM[H.el].col; ctx.fillRect(x + 36, y + 4, 5, 5); // elemento
      G.text(ctx, H.name.split(' ')[0], x + 22, y + 42, { align: 'center', color: H.color, size: 8, fit: 42 });
      G.text(ctx, G.state.hero === k ? 'LIDER' : partner === k ? 'DUPLA' : `Nv${G.state.heroes[k].lv}`, x + 22, y + 54, { align: 'center', size: 8, color: G.state.hero === k ? '#ffe14a' : partner === k ? H.color : '#f6f1e7' });
    });
    // painel de detalhes do selecionado
    const k = keys[this.heroSel], H = G.HEROES[k], open = G.heroUnlocked(k);
    const dx = 248, cx = dx + 62;
    ctx.fillStyle = '#120e1c'; ctx.fillRect(dx, 30, 124, 140);
    ctx.globalAlpha = open ? 1 : 0.25;
    this.heroAnims[this.heroSel].draw(ctx, cx, 92, false);
    ctx.globalAlpha = 1;
    G.text(ctx, H.name, cx, 96, { align: 'center', color: open ? H.color : '#8a7aa0', size: 8 });
    G.text(ctx, H.title, cx, 106, { align: 'center', color: '#c9c2d6', size: 8, fit: 120 });
    if (open) {
      const st = G.calcStats(G.state, k), h = G.state.heroes[k];
      G.text(ctx, `Nv${h.lv} HP${st.hp} ATK${st.atk}`, cx, 118, { align: 'center', size: 8, fit: 120 });
      G.bar(ctx, dx + 12, 128, 100, 2, h.exp, G.expNext(h.lv), '#8be3d3');
      G.text(ctx, `Dupla: ${H.super}`, cx, 134, { align: 'center', color: H.color, size: 8, fit: 120 });
      G.text(ctx, `${H.techs.up} · ${H.techs.down}`, cx, 146, { align: 'center', color: '#8a7aa0', size: 8, fit: 120 });
      const mate = k === G.state.hero ? partner : G.state.hero;
      const syn = mate && mate !== k ? G.synergy(k, mate) : null;
      G.text(ctx, syn ? `${syn.name}: ${syn.txt}` : `Elemento: ${G.ELEM[H.el].name}`, cx, 156, { align: 'center', color: syn ? '#7affa0' : G.ELEM[H.el].col, size: 8, fit: 120 });
    } else {
      const r = G.heroReq(k);
      G.text(ctx, 'BLOQUEADO', cx, 120, { align: 'center', color: '#ff8a5a', size: 8 });
      G.text(ctx, r.text, cx, 132, { align: 'center', color: '#ffe98a', size: 8, maxW: 118 });
      if (r.gold) G.text(ctx, G.state.gold >= r.gold ? (G.Touch && G.Touch.root ? '⚔ recrutar' : 'Z: recrutar') : 'Lúmens insuficientes', cx, 156, { align: 'center', color: G.state.gold >= r.gold ? '#7affa0' : '#8a7aa0', size: 8 });
    }
    G.text(ctx, `Time: ${owned}/${keys.length}`, dx + 4, 32, { color: '#8a7aa0', size: 8 });
    G.text(ctx, G.ELEM[H.el].name, dx + 120, 32, { align: 'right', color: G.ELEM[H.el].col, size: 8 });
    if (pages > 1) G.text(ctx, `Pág ${page + 1}/${pages}`, 12, 166, { color: '#8a7aa0', size: 8 });
    G.text(ctx, G.Touch && G.Touch.root ? '⚔ principal · ⤒ parceiro' : 'Z principal · X parceiro', G.W / 2, 166, { align: 'center', color: '#8a7aa0', size: 8 });
    G.text(ctx, H.desc, G.W / 2, 181, { align: 'center', color: '#ffe98a', maxW: G.W - 30 });
  }
};
G.forgeCost = (star) => 120 * star * star;

// ===================================================================== FASE
G.StageScene = class {
  // opt.diff: 0 Normal, 1 Difícil, 2 Pesadelo · opt.tower: andar da Torre do Véu
  constructor(idx, opt = {}) {
    this.opt = opt;
    this.idx = idx;
    this.diff = opt.diff || 0;
    const D = G.DIFFS[this.diff];
    if (opt.tower) {
      this.tower = opt.tower;
      this.S = G.towerStage(opt.tower);
      this.difficulty = 1 + opt.tower * 0.16;
      this.atkMul = 1 + opt.tower * 0.03; this.goldMul = 1 + opt.tower * 0.05; this.expMul = 1 + opt.tower * 0.05;
    } else {
      this.S = G.STAGES[idx];
      this.difficulty = (1 + idx * 0.3) * D.hp;
      this.atkMul = D.atk; this.goldMul = D.gold; this.expMul = D.exp;
    }
  }
  enter() {
    this.t = 0;
    this.cam = 0;
    this.minX = 0; this.maxX = this.S.length;
    this.player = new G.Player(this, G.state.hero);
    this.enemies = []; this.shots = []; this.fx = []; this.pickups = [];
    this.section = 0; this.locked = false; this.waveIdx = 0; this.spawnQ = [];
    this.combo = 0; this.comboT = 0; this.maxCombo = 0;
    this.runGold = 0; this.runExp = 0;
    this.shakeT = 0; this.flash = 0; this.hitstop = 0;
    this.bannerT = 0; this.bannerText = ''; this.bannerCol = '#fff';
    this.goT = 0;
    this.paused = false; this.pauseSel = 0;
    this.koT = 0; this.endT = 0;
    this.boss = null;
    this.partnerActive = null;
        G.audio.playMusic(G.SONGS[this.S.music]);
    this.banner(this.tower ? this.S.name : this.diff ? `${this.S.name} (${G.DIFFS[this.diff].name})` : this.S.name, this.diff ? G.DIFFS[this.diff].col : '#ffe98a');
    // Torre: a vida passa de um andar para o outro
    if (this.opt.hpFrac) this.player.hp = Math.max(1, Math.round(this.player.st.hp * this.opt.hpFrac));
  }
  // ---- terreno: buracos e plataformas
  pitAt(x, m = 3) {
    for (const P of this.S.pits || []) if (x > P[0] + m && x < P[1] - m) return P;
    return null;
  }
  // altura do apoio mais alto abaixo de y (Infinity = buraco sem fundo)
  supportY(x, y, noPlat) {
    let best = this.pitAt(x) ? Infinity : G.GROUND;
    if (!noPlat) for (const [a, b, h] of this.S.plats || []) {
      const top = G.GROUND - h;
      if (x >= a && x <= b && y <= top + 0.5 && top < best) best = top;
    }
    return best;
  }
  banner(text, col) { this.bannerText = text; this.bannerCol = col; this.bannerT = 110; }
  popup(text, x, y, col, size) { this.fx.push(new G.Popup(text, x, y, col, size)); }
  shake(n) { this.shakeT = Math.max(this.shakeT, n); }

  spawn(type, side, delay) {
    if (delay) { this.spawnQ.push({ type, side, t: delay }); return; }
    const x = side < 0 ? this.cam - 16 : this.cam + G.W + 16;
    let e;
    if (type === 'boss') { e = new G.Boss(this, this.cam + G.W - 70); this.boss = e; }
    else if (G.BOSSES[type]) { e = new G.KitBoss(this, type, this.cam + G.W - 80); this.boss = e; }
    else e = new G.Enemy(this, type, x, type === 'wisp' ? G.GROUND - 50 : G.GROUND);
    this.enemies.push(e);
  }
  startWave() {
    const sec = this.S.sections[this.section];
    const wave = sec.waves[this.waveIdx];
    for (const [type, side, delay] of wave) this.spawn(type, side, delay + 1);
    // Pesadelo: um inimigo a mais em cada onda comum
    if (this.diff === 2 && !wave.some(([t]) => G.ENEMIES[t].boss)) this.spawn(wave[0][0], -wave[0][1], 30);
    if (sec.boss && this.waveIdx === sec.waves.length - 1) this.banner(sec.boss, '#ff4a6a');
  }

  // ---- combate
  damageEnemy(e, mult, o) {
    const p = this.player;
    // fraqueza elemental dos chefes: dano ×1,5
    const atkEl = o.partner ? (o.el || (this.partnerActive && this.partnerActive.H.el)) : p.H.el;
    const weak = !!(e.B && e.B.weak && atkEl === e.B.weak);
    let { dmg, crit } = G.calcDamage(p.atk, mult, e.def, p.st.crit);
    if (weak) dmg = Math.round(dmg * 1.5);
    e.hp -= dmg;
    this.popup(String(dmg), e.x + G.rand(-6, 6), e.y - e.h - 6, weak ? G.ELEM[atkEl].col : crit ? '#ffe14a' : '#f6f1e7', crit || weak ? 10 : 8);
    if (weak && this.t - (this.weakT || -99) > 50) { this.weakT = this.t; this.popup('FRAQUEZA!', e.x, e.y - e.h - 18, G.ELEM[atkEl].col, 9); }
    this.fx.push(new G.FX('spark', o.x !== undefined ? o.x : e.x, (o.y !== undefined ? o.y : e.y - e.h / 2) + G.rand(-4, 4)));
    // congelamento de impacto proporcional ao peso do golpe (sem reiniciar no multi-acerto)
    const hs = (mult < 0.9 ? 2 : mult < 1.4 ? 3 : mult < 2.2 ? 5 : 7) + (crit ? 2 : 0) + (e.hp <= 0 && (e.D.boss || e.D.mini) ? 10 : 0);
    this.hitstop = Math.max(this.hitstop, Math.min(o.partner ? 4 : 14, hs));
    this.combo++; this.comboT = 100;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (this.combo === 50) this.banner('50 CORTES! TEMPO LENTO', '#8fd0ff');
    if (this.combo % 10 === 0) { this.popup(`${this.combo} CORTES!`, p.x, p.y - 50, '#ff8a5a'); this.dropCoins(p.x, p.y - 30, Math.floor(this.combo / 10)); }
    p.gainAura(o.special ? 1.5 : 3);
    if (!o.partner) p.gainPartner(o.special ? 1.2 : 2.2);
    if (p.H.lifesteal && !o.partner) p.hp = Math.min(p.st.hp, p.hp + Math.max(1, Math.round(p.st.hp * p.H.lifesteal)));
    // elemento: técnicas e o parceiro sempre aplicam; golpes normais às vezes
    const el = o.partner ? (o.el || (this.partnerActive && this.partnerActive.H.el)) : p.H.el;
    if (el && e.hp > 0 && (o.special || o.partner || Math.random() < 0.3)) G.applyElem(e, el, p, o.special || o.partner ? 1 : 0.6);
    G.audio.sfx(crit || mult > 1.4 ? 'heavy' : 'hit');
    if (e.hp <= 0) this.kill(e);
    else e.takeHit(o);
  }
  kill(e) {
    e.hp = 0;
    e.die();
    G.audio.sfx('kill');
    const D = e.D;
    this.dropCoins(e.x, e.y - e.h / 2, Math.ceil(D.gold / 10 * (this.goldMul || 1)));
    if (Math.random() < 0.35) this.pickups.push(new G.Pickup('orb', e.x, e.y - 10));
    if (Math.random() < (D.mini || D.boss ? 1 : 0.08)) this.pickups.push(new G.Pickup('heart', e.x, e.y - 10));
    G.state.kills = (G.state.kills || 0) + 1;
    this.gainExp(Math.round(D.exp * (1 + this.player.st.exp / 100) * (this.expMul || 1)));
    if (D.boss) { this.flash = 30; this.shake(30); this.banner('VITÓRIA!', '#ffe14a'); }
  }
  dropCoins(x, y, n) {
    for (let i = 0; i < Math.min(n, 30); i++) this.pickups.push(new G.Pickup('coin', x, y, 10));
  }
  gainExp(n) {
    const key = this.player.key;
    const h = G.state.heroes[key];
    // o parceiro também treina: metade da EXP
    const pk = this.player.partner;
    if (pk && G.state.heroes[pk]) {
      const ph = G.state.heroes[pk];
      ph.exp += Math.ceil(n / 2);
      while (ph.lv < 50 && ph.exp >= G.expNext(ph.lv)) { ph.exp -= G.expNext(ph.lv); ph.lv++; this.popup(`${G.HEROES[pk].name.split(' ')[0]} Nv ${ph.lv}!`, this.player.x, this.player.y - 56, G.HEROES[pk].color, 8); }
    }
    this.runExp += n;
    this.popup(`+${n} EXP`, this.player.x, this.player.y - 40, '#8be3d3');
    if (h.lv >= 50) return;
    h.exp += n;
    while (h.exp >= G.expNext(h.lv) && h.lv < 50) {
      h.exp -= G.expNext(h.lv);
      h.lv++;
      const p = this.player;
      const r = p.hp / p.st.hp;
      p.st = G.calcStats(G.state, key);
      p.hp = Math.max(p.hp, Math.round(p.st.hp * r)) + Math.round(p.st.hp * 0.2);
      p.hp = Math.min(p.hp, p.st.hp);
      this.banner(`NÍVEL ${h.lv}!`, '#8be3d3');
      G.audio.sfx('levelup');
      this.fx.push(new G.Pillar(p.x, '#8be3d3', 30, 20));
    }
  }
  hurtPlayer(dmg, dir) {
    const p = this.player;
    if (p.inv > 0 || p.state === 'ko' || p.state === 'dash') return false;
    if (p.shieldT > 0) {
      p.inv = 30;
      this.fx.push(new G.Ring(p.x, p.y - 14, '#8fd0ff', 30, 2));
      this.popup('BLOQUEIO', p.x, p.y - 40, '#8fd0ff');
      G.audio.sfx('hit');
      return true;
    }
    const d = Math.max(1, Math.round((dmg * G.rand(0.9, 1.1) - p.st.def * 0.6) * (p.awakenT > 0 ? 0.5 : 1)));
    // paladino: o escudo segura golpes de frente (sem cambalear)
    if (p.H.shield && dir === -p.face && ['idle', 'run', 'atk'].includes(p.state)) {
      const b = Math.max(1, Math.round(d * 0.3));
      p.hp = Math.max(1, p.hp - b); p.dmgTaken += b; p.gainPartner(4);
      p.inv = 36; p.x -= p.face * 3;
      this.popup('DEFESA ' + b, p.x, p.y - 40, '#ffe060');
      this.fx.push(new G.Ring(p.x + p.face * 8, p.y - 14, '#ffe060', 22, 2));
      G.audio.sfx('hit');
      return true;
    }
    p.hp -= d;
    p.dmgTaken += d;
    p.gainPartner(6);
    this.combo = 0;
    this.popup(String(d), p.x, p.y - 36, '#ff6a6a');
    this.shake(4);
    G.audio.sfx('hurt');
    p.inv = 60;
    if (p.hp <= 0) {
      p.hp = 0;
      p.set('ko', 'ko');
      p.vx = dir * 2;
      this.koT = 1;
      G.audio.stopMusic();
      return true;
    }
    const armored = (p.H.armor && p.state === 'atk' && p.combo === 2) || p.awakenT > 0 || (p.st.poise && d < p.st.hp * 0.08);
    if (!armored) { p.set('hurt', 'hurt'); p.vx = dir * 2.4; p.vy = -1.5; }
    return true;
  }
  collect(pk) {
    const p = this.player;
    if (pk.kind === 'coin') {
      const v = Math.round(pk.value * (1 + p.st.gold / 100));
      this.runGold += v;
      G.audio.sfx('coin');
    } else if (pk.kind === 'orb') {
      p.sp = Math.min(p.st.sp, p.sp + 10);
      p.gainAura(8);
      G.audio.sfx('orb');
    } else {
      const h = Math.round(p.st.hp * 0.2);
      p.hp = Math.min(p.st.hp, p.hp + h);
      this.popup(`+${h}`, p.x, p.y - 36, '#5ac85a');
      G.audio.sfx('orb');
    }
  }
  runSupport(key, p) {
    const stars = G.state.owned[key] || 1;
    const power = (1 + 0.25 * (stars - 1)) * (p.st.esp / p.st.atk) * 1.2;
    const live = this.enemies.filter((e) => !e.dead && !e.dying);
    const col = { chama: '#ff8a3a', onda: '#5aa8ff', folha: '#5ac85a', lua: '#ffe98a', estrela: '#f2c040', escudo: '#8fd0ff', presa: '#ff4a6a', olho: '#a858d8' }[key];
    this.popup(G.SIGILS[key].name, p.x, p.y - 48, col);
    switch (key) {
      case 'chama':
        for (let i = 1; i <= 3; i++) {
          const x = p.x + p.face * i * 30;
          this.fx.push(new G.Pillar(x, col, 30 + i * 4, 16));
          this.shots.push(new G.Shot({ owner: 'player', x, y: G.GROUND - 30, w: 22, h: 60, life: 20, pierce: true, mult: 1.3 * power, kb: 2 * p.face, launch: -3 }));
        }
        break;
      case 'onda':
        this.shots.push(new G.Shot({ owner: 'player', x: p.x, y: G.GROUND - 18, vx: p.face * 3.5, w: 30, h: 36, life: 120, pierce: true, mult: 1.0 * power, kb: 4 * p.face, color: 'rgba(90,168,255,0.45)' }));
        break;
      case 'folha':
        p.hp = Math.min(p.st.hp, p.hp + Math.round(p.st.hp * 0.25 * (1 + 0.1 * (stars - 1))));
        this.fx.push(new G.Pillar(p.x, col, 40, 26));
        break;
      case 'lua':
        for (const e of live) e.slowT = 300;
        this.flash = 8;
        break;
      case 'estrela':
        for (let i = 0; i < 10; i++) {
          this.shots.push(new G.Shot({ owner: 'player', x: this.cam + G.rand(20, G.W - 20), y: -10 - i * 18, vy: 4.5, w: 10, h: 10, life: 80, pierce: true, mult: 0.6 * power, kb: 1, sheet: 'coin' }));
        }
        break;
      case 'escudo':
        p.shieldT = 300 + 60 * (stars - 1);
        break;
      case 'presa':
        live.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).slice(0, 3).forEach((e) => {
          this.fx.push(new G.Pillar(e.x, col, 18, 10));
          this.damageEnemy(e, 1.6 * power, { kb: Math.sign(e.x - p.x) * 2, special: true });
        });
        break;
      case 'olho':
        p.gainAura(40);
        this.fx.push(new G.Ring(p.x, p.y - 14, col, 80, 3));
        break;
    }
  }

  // ---- laço
  update(dt) {
    if (this.paused) return this.updatePause();
    if (G.hit('start') && !this.koT && !this.endT) { this.paused = true; this.pauseSel = 0; G.audio.sfx('select'); return; }
    // congelamento de impacto: guarda os botões apertados e aplica quando o jogo volta
    if (this.hitstop > 0) {
      this.hitstop--;
      this.bufKeys = this.bufKeys || {};
      for (const k in G.input.pressed) if (G.input.pressed[k]) this.bufKeys[k] = true;
      return;
    }
    if (this.bufKeys) { for (const k in this.bufKeys) G.input.pressed[k] = true; this.bufKeys = null; }
    this.t++;
    if (this.t === 110 && this.player.partner) { // sinergia da dupla
      const syn = G.synergy(this.player.key, this.player.partner);
      if (syn) this.banner(`SINERGIA ${syn.name.toUpperCase()}: ${syn.txt}`, '#7affa0');
    }
    if (this.shakeT > 0) this.shakeT--;
    if (this.flash > 0) this.flash--;
    if (this.bannerT > 0) this.bannerT--;
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;
    if (this.combo >= 50) for (const e of this.enemies) e.slowT = Math.max(e.slowT, 2);
    const p = this.player;

    if (this.koT) {
      this.koT++;
      p.update(dt);
      if (this.koT > 150) { this.bankGold(); G.go(new G.GameOverScene(this.idx, this.tower ? { tower: G.state.tower.ck || 1 } : this.opt)); }
      return;
    }

    if (!this.endT) p.update(dt);
    else { p.anim.play('win'); p.anim.update(dt); p.vx = 0; }

    // fila de spawns
    for (const s of this.spawnQ) if (--s.t <= 0) this.spawn(s.type, s.side);
    this.spawnQ = this.spawnQ.filter((s) => s.t > 0);

    for (const e of this.enemies) e.update(dt);
    if (this.partnerActive) { this.partnerActive.update(); if (this.partnerActive.done) this.partnerActive = null; }
    for (const s of this.shots) s.update(dt, this);
    for (const f of this.fx) f.update(dt, this);
    for (const k of this.pickups) k.update(dt, this);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.shots = this.shots.filter((s) => !s.dead);
    this.fx = this.fx.filter((f) => !f.dead);
    this.pickups = this.pickups.filter((k) => !k.dead);

    this.updateSections();
    // câmera
    if (!this.locked) {
      const target = G.clamp(p.x - G.W * 0.4, this.minX, this.S.length - G.W);
      this.cam += (target - this.cam) * 0.12;
    } else this.cam += (this.minX - this.cam) * 0.2;
    if (this.endT && ++this.endT > 150) this.finish();
  }
  updateSections() {
    const p = this.player;
    const secs = this.S.sections;
    if (this.endT) return;
    if (!this.locked && this.section < secs.length) {
      const sec = secs[this.section];
      if (p.x > sec.at + G.W * 0.45) {
        this.locked = true;
        this.minX = sec.at; this.maxX = sec.at + G.W;
        this.waveIdx = 0;
        this.startWave();
        if (!sec.boss) this.banner('ARENA!', '#ff8a5a');
      }
    } else if (this.locked) {
      const alive = this.enemies.some((e) => !e.dying) || this.spawnQ.length;
      if (!alive) {
        const sec = secs[this.section];
        if (++this.waveIdx < sec.waves.length) this.startWave();
        else {
          this.locked = false;
          this.section++;
          this.maxX = this.S.length;
          this.goT = 180;
          if (this.boss) this.endT = 1;
          else if (this.section < secs.length) this.banner('SIGA EM FRENTE →', '#5ac85a');
        }
      }
    }
    if (this.goT) this.goT--;
    if (!this.locked && this.section >= secs.length && !this.endT && p.x > this.S.length - 40) this.endT = 1;
    if (this.endT === 1) { G.audio.playMusic(G.SONGS.win); this.banner('FASE CONCLUÍDA!', '#ffe14a'); }
  }
  updatePause() {
    if (G.hit('up') || G.hit('down')) { this.pauseSel ^= 1; G.audio.sfx('select'); }
    if (G.hit('start') || G.hit('back')) { this.paused = false; return; }
    if (G.hit('attack')) {
      if (this.pauseSel === 0) this.paused = false;
      else { this.bankGold(); G.go(new G.HubScene()); }
    }
  }
  bankGold() { G.state.gold += this.runGold; this.runGold = 0; G.save(); }
  finish() {
    G.go(new G.ResultScene(this));
  }

  // ---- desenho (mundo em 3D + HUD 2D por cima)
  draw(ctx) {
    const R = G.R3;
    R.setStage(this.S.id, this.S.length, this.S);
    R.setCam(this.cam, { focus: this.player.x });
    R.shake = Math.max(R.shake, this.shakeT);
    const zoomTarget = this.player.state === 'awaken' ? 120 : this.boss && this.boss.state === 'intro' ? 70 : this.endT ? 90 : 0;
    R.zoom += (zoomTarget - R.zoom) * 0.08;
    R.yaw += ((this.boss && this.boss.state === 'intro' ? 70 : 0) - R.yaw) * 0.05;
    for (const k of this.pickups) k.draw(ctx, R);
    for (const e of this.enemies) e.draw(ctx, R);
    this.player.draw(ctx, R);
    if (this.partnerActive) this.partnerActive.draw(ctx, R);
    for (const s of this.shots) s.draw(ctx, R);
    for (const f of this.fx) f.draw(ctx, R);
    if (this.locked) {
      const a = 0.4 + 0.2 * Math.sin(this.t * 0.2);
      ctx.fillStyle = `rgba(255,74,106,${a})`;
      ctx.fillRect(0, 40, 2, G.H - 80);
      ctx.fillRect(G.W - 2, 40, 2, G.H - 80);
    }
    if (this.flash) { ctx.fillStyle = `rgba(255,255,255,${this.flash / 30})`; ctx.fillRect(0, 0, G.W, G.H); }
    this.drawHUD(ctx);
    if (this.paused) this.drawPause(ctx);
    if (this.koT > 40) {
      ctx.fillStyle = `rgba(0,0,0,${Math.min(0.7, (this.koT - 40) / 80)})`;
      ctx.fillRect(0, 0, G.W, G.H);
    }
  }
  drawHUD(ctx) {
    const p = this.player;
    const H = p.H;
    // retrato com anel de aura
    ctx.fillStyle = '#120e1c';
    ctx.beginPath(); ctx.arc(22, 22, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2f4a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(22, 22, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = p.aura >= 100 && this.t % 20 < 10 ? '#ffffff' : H.color;
    ctx.beginPath(); ctx.arc(22, 22, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.aura / 100); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(22, 22, 15, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(G.img['portrait_' + p.key], 2, 4);
    ctx.restore();
    const lv = G.state.heroes[p.key].lv;
    G.text(ctx, `Nv${lv}`, 44, 5, { color: '#ffe98a', size: 8 });
    G.text(ctx, 'HP', 44, 16, { color: '#5ac85a', size: 8 });
    G.bar(ctx, 62, 17, 80, 5, p.hp, p.st.hp, '#5ac85a');
    G.text(ctx, `${Math.ceil(p.hp)}`, 146, 16, { size: 8 });
    G.text(ctx, 'SP', 44, 27, { color: '#5ac8ff', size: 8 });
    G.bar(ctx, 62, 28, 60, 4, p.sp, p.st.sp, '#5ac8ff');
    const h = G.state.heroes[p.key];
    G.bar(ctx, 62, 35, 60, 1, h.exp, G.expNext(h.lv), '#8be3d3');
    // suportes: V / ↑V / ↓V
    p.supports().forEach((k, i) => {
      const x = 44 + i * 19, y = 40;
      ctx.fillStyle = '#120e1c'; ctx.fillRect(x - 1, y - 1, 18, 18);
      if (!k) return;
      G.drawSigil(ctx, k, x, y);
      const cd = p.supportCd[i];
      if (cd > 0) {
        const h = Math.ceil(16 * cd / p.supportMax(k));
        ctx.fillStyle = 'rgba(10,8,20,0.75)';
        ctx.fillRect(x, y + 16 - h, 16, h);
      }
    });
    // parceiro: retrato pequeno com anel do golpe em dupla (F / P / 友)
    if (p.partner) {
      const cx = 113, cy = 49, full = p.pmeter >= 100;
      const PH = G.HEROES[p.partner];
      ctx.fillStyle = '#120e1c';
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2f4a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = full && this.t % 16 < 8 ? '#ffffff' : PH.color;
      ctx.beginPath(); ctx.arc(cx, cy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.pmeter / 100); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.clip();
      if (!this.partnerActive) ctx.globalAlpha = full ? 1 : 0.55;
      ctx.drawImage(G.img['portrait_' + p.partner], cx - 10, cy - 9, 20, 20);
      ctx.restore();
      if (full && !this.partnerActive) G.text(ctx, G.Touch && G.Touch.root ? 'DUPLA! 友' : 'DUPLA! [F]', cx + 13, cy - 4, { size: 8, color: this.t % 16 < 8 ? '#ffe14a' : PH.color });
    }
    // lúmens e progresso
    G.text(ctx, `${this.runGold} ◆`, G.W - 8, 5, { align: 'right', color: '#f2c040' });
    const pw = 90, px0 = G.W - pw - 8;
    ctx.fillStyle = '#120e1c'; ctx.fillRect(px0 - 1, 17, pw + 2, 5);
    ctx.fillStyle = '#3a2f4a'; ctx.fillRect(px0, 18, pw, 3);
    for (const s of this.S.sections) {
      ctx.fillStyle = s.boss ? '#ff4a6a' : '#f2a03a';
      ctx.fillRect(px0 + Math.round(pw * (s.at + G.W / 2) / this.S.length), 17, 2, 5);
    }
    ctx.fillStyle = '#5ac8ff';
    ctx.fillRect(px0 + Math.round(pw * p.x / this.S.length) - 1, 16, 3, 7);
    if (this.locked) G.text(ctx, 'ARENA', G.W - 8, 26, { align: 'right', color: '#ff8a5a', size: 8 });
    // combo
    if (this.combo > 1) {
      const s = this.combo >= 20 ? 14 : this.combo >= 10 ? 12 : 10;
      G.text(ctx, String(this.combo), G.W - 12, 40, { align: 'right', size: s, color: '#ffe14a' });
      G.text(ctx, 'Cortes!', G.W - 12, 40 + s + 2, { align: 'right', size: 8, color: '#ff8a5a' });
      G.bar(ctx, G.W - 60, 40 + s + 13, 48, 2, this.comboT, 100, '#ff8a3a');
    }
    // chefe
    const boss = this.boss || this.enemies.find((e) => e.D.mini);
    if (boss && !boss.dead && boss.hp > 0) {
      const name = boss.D.title || (boss.D.boss ? 'Carapaça do Véu' : 'Capataz Mascarado');
      ctx.fillStyle = 'rgba(10,6,20,0.6)'; ctx.fillRect(G.W / 2 - ctx.measureText(name).width * 0 - 90, 192, 180, 11);
      G.text(ctx, name, G.W / 2, 194, { align: 'center', color: '#ff8ad0', size: 8 });
      G.bar(ctx, 60, 205, G.W - 120, 5, boss.hp, boss.maxhp, '#e070a0');
    }
    // aviso de aura
    if (p.aura >= 100 && p.awakenT === 0 && this.t % 40 < 26) G.text(ctx, 'ESPAÇO: DESPERTAR', 8, 64, { color: H.color, size: 8 });
    // faixa / banner
    if (this.bannerT > 0) {
      const k = Math.min(1, this.bannerT / 15, (110 - this.bannerT) / 10);
      ctx.fillStyle = `rgba(10,8,24,${0.7 * k})`;
      ctx.fillRect(0, 84, G.W, 28);
      ctx.save(); ctx.globalAlpha = k;
      G.text(ctx, this.bannerText, G.W / 2, 92, { align: 'center', size: 12, color: this.bannerCol });
      ctx.restore();
    }
    if (this.goT > 0 && !this.locked && this.goT % 30 < 18 && this.section < this.S.sections.length) G.text(ctx, 'GO →', G.W - 50, 120, { size: 12, color: '#5ac85a' });
  }
  drawPause(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, G.W, G.H);
    G.panel(ctx, G.W / 2 - 80, 70, 160, 70);
    G.text(ctx, 'PAUSA', G.W / 2, 80, { align: 'center', color: '#ffe98a', size: 10 });
    ['Continuar', 'Voltar ao mapa'].forEach((s, i) => {
      G.text(ctx, (i === this.pauseSel ? '> ' : '  ') + s, G.W / 2 - 60, 100 + i * 14, { color: i === this.pauseSel ? '#ffe98a' : '#c9c2d6' });
    });
  }
};

// ================================================================ RESULTADO
G.ResultScene = class {
  constructor(stage) { this.stage = stage; }
  enter() {
    const st = this.stage;
    const p = st.player;
    const secs = Math.floor(st.t / 60);
    const rT = secs < 100 ? 'S' : secs < 160 ? 'A' : secs < 240 ? 'B' : secs < 360 ? 'C' : 'D';
    const rC = st.maxCombo >= 50 ? 'S' : st.maxCombo >= 30 ? 'A' : st.maxCombo >= 15 ? 'B' : st.maxCombo >= 6 ? 'C' : 'D';
    const ratio = p.dmgTaken / p.st.hp;
    const rD = ratio < 0.1 ? 'S' : ratio < 0.4 ? 'A' : ratio < 0.8 ? 'B' : ratio < 1.5 ? 'C' : 'D';
    const val = { S: 4, A: 3, B: 2, C: 1, D: 0 };
    const avg = (val[rT] + val[rC] + val[rD]) / 3;
    this.total = avg >= 3.4 ? 'S' : avg >= 2.6 ? 'A' : avg >= 1.7 ? 'B' : avg >= 0.8 ? 'C' : 'D';
    this.rows = [['Tempo', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, rT],
      ['Max Cortes', String(st.maxCombo), rC], ['Dano', String(p.dmgTaken), rD]];
    this.t = 0;
    this.mult = { S: 3, A: 2, B: 1.5, C: 1, D: 1 }[this.total];
    // a roleta melhora com o rank: S tira os prêmios pequenos
    this.wheel = {
      S: [150, 'SELO', 300, 600, 'SELO', 150, 300, 'SELO'],
      A: [50, 150, 'SELO', 300, 80, 150, 50, 'SELO'],
      B: [20, 50, 80, 150, 50, 300, 20, 'SELO'],
      C: [20, 50, 20, 80, 50, 150, 20, 50],
      D: [10, 20, 10, 50, 20, 80, 10, 20],
    }[this.total];
    this.wi = 0; this.spinning = true; this.speed = 1; this.stopping = false;
    this.prize = null;
    // recompensa fixa da primeira vitória
    const S = st.S;
    const had = G.unlockedHeroes();
    this.newSigil = null; this.newStars = []; this.missionGold = 0;
    if (st.tower) { // Torre: recorde, ponto de controle e bônus de chefe
      const T = G.state.tower, n = st.tower;
      this.firstClear = n > (T.best || 0);
      T.best = Math.max(T.best || 0, n);
      if (n % 5 === 0) T.ck = Math.max(T.ck || 1, n + 1);
      if (this.firstClear) { this.missionGold = n % 5 === 0 ? 300 * n / 5 : 40 + n * 6; }
      this.towerMsg = n % 5 === 0 ? `Chefe do andar ${n} vencido! Ponto de controle: ${n + 1}` : `Andar ${n} concluído`;
    } else {
      this.firstClear = !G.state.cleared[S.id];
      G.state.cleared[S.id] = true;
      const order = { S: 4, A: 3, B: 2, C: 1, D: 0 };
      if (!G.state.best[S.id] || order[this.total] > order[G.state.best[S.id]]) G.state.best[S.id] = this.total;
      if (this.firstClear && !G.state.owned[S.reward]) { G.state.owned[S.reward] = 1; this.newSigil = S.reward; }
      // missões (estrelas) da dificuldade jogada
      const r = { falls: st.falls || 0, maxCombo: st.maxCombo, total: this.total, hpFrac: p.hp / p.st.hp };
      this.missions = G.MISSIONS.map((M) => {
        const key = G.starKey(S.id, st.diff, M.id), had = !!G.state.stars[key], ok = M.test(r);
        if (ok && !had) { G.state.stars[key] = 1; this.newStars.push(M.name); this.missionGold += 100 * (st.diff + 1); }
        return { name: M.name, ok: ok || had, fresh: ok && !had };
      });
    }
    G.state.gold += this.missionGold;
    this.newHeroes = G.unlockedHeroes().filter((k) => !had.includes(k));
    this.newHero = this.newHeroes[0] || null;
    if (this.newHero && !G.state.partner) G.state.partner = this.newHero;
    G.state.gold += st.runGold;
    G.save();
  }
  update() {
    this.t++;
    if (this.spinning) {
      this.acc = (this.acc || 0) + this.speed;
      if (this.acc >= 4) { this.acc = 0; this.wi = (this.wi + 1) % this.wheel.length; G.audio.sfx('roulette'); }
      if (this.stopping) { this.speed *= 0.965; if (this.speed < 0.12) this.land(); }
      if (this.t > 40 && (G.hit('attack') || G.hit('start'))) this.stopping = true;
      return;
    }
    const st = this.stage;
    if (st.tower && this.t > 30 && G.hit('jump')) { G.audio.sfx('select'); G.go(new G.HubScene()); return; }
    if (this.t > 30 && (G.confirm())) {
      G.audio.sfx('confirm');
      const hub = () => G.go(new G.HubScene());
      if (st.tower) {
        const n = st.tower;
        const next = () => G.go(new G.StageScene(-1, { tower: n + 1, hpFrac: Math.min(1, st.player.hp / st.player.st.hp + 0.25) }));
        if (n >= 30 && this.stage.boss && this.stage.boss.type === 'soen' && !G.state.trueEnd) {
          G.state.trueEnd = true; G.save();
          G.go(new G.StoryScene(G.STORY.trueEnd, hub, 'ninho'));
        } else next();
        return;
      }
      // história depois da fase (primeira vitória) e fins de capítulo
      const S = st.S, chain = [];
      if (this.firstClear && S.post) chain.push([S.post, S.id]);
      if (S.id === 'portao' && !G.state.finished) { G.state.finished = true; chain.push([G.STORY.ending, 'portao']); }
      if (S.id === 'ninho' && !G.state.chapter2) { G.state.chapter2 = true; chain.push([G.STORY.ending2, 'ninho']); }
      G.save();
      const run = (i) => (i < chain.length ? G.go(new G.StoryScene(chain[i][0], () => run(i + 1), chain[i][1])) : hub());
      run(0);
    }
  }
  land() {
    this.spinning = false;
    this.t = 0;
    let v = this.wheel[this.wi];
    if (v === 'SELO') {
      const missing = Object.keys(G.SIGILS).filter((k) => !G.state.owned[k]);
      if (missing.length) { const k = G.pick(missing); G.state.owned[k] = 1; this.prize = `Novo selo: ${G.SIGILS[k].name}!`; this.prizeSigil = k; }
      else { v = 300; }
    }
    if (typeof v === 'number') { const g = Math.round(v * this.mult); G.state.gold += g; this.prize = `+${g} Lúmens (x${this.mult})`; }
    G.audio.sfx('levelup');
    G.save();
  }
  draw(ctx) {
    G.drawBackdrop(ctx, this.stage.S, this.stage.cam);
    ctx.fillStyle = 'rgba(10,8,24,0.7)';
    ctx.fillRect(0, 0, G.W, G.H);
    G.panel(ctx, 12, 12, 170, 130);
    G.text(ctx, 'RESULTADO', 20, 20, { color: '#ffe98a', size: 10 });
    this.rows.forEach(([k, v, r], i) => {
      const y = 42 + i * 22;
      G.text(ctx, k, 22, y, { color: '#c9c2d6' });
      G.text(ctx, v, 22, y + 10, {});
      if (this.t > 10 + i * 10 || !this.spinning) G.text(ctx, r, 166, y + 2, { size: 14, align: 'right', color: RANK_COL[r] });
    });
    G.text(ctx, 'TOTAL', 22, 114, { color: '#c9c2d6' });
    G.text(ctx, this.total, 166, 108, { size: 20, align: 'right', color: RANK_COL[this.total] });
    G.panel(ctx, 12, 148, 170, 56);
    G.text(ctx, `Lúmens +${this.stage.runGold + this.missionGold}  EXP +${this.stage.runExp}`, 22, 154, { color: '#f2c040', fit: 152 });
    if (this.stage.tower) {
      G.text(ctx, this.towerMsg, 22, 168, { color: '#e070ff', fit: 152 });
      G.text(ctx, `Recorde: andar ${G.state.tower.best}`, 22, 182, { color: '#ffe98a' });
    } else {
      const ok = this.missions.filter((m) => m.ok).length;
      G.stars(ctx, 22, 167, ok, 5);
      G.text(ctx, this.newStars.length ? `+${this.newStars.length} missão(ões)!` : `Missões ${ok}/5`, 56, 166, { color: this.newStars.length ? '#ffe14a' : '#c9c2d6', fit: 120 });
      if (this.newStars.length) G.text(ctx, this.newStars[0], 22, 178, { color: '#ffe98a', fit: 152, size: 8 });
      if (this.newSigil) { G.text(ctx, 'Selo:', 22, 190, { color: '#ff8ad0' }); G.drawSigil(ctx, this.newSigil, 66, 185); G.text(ctx, G.SIGILS[this.newSigil].name.replace('Selo da ', '').replace('Selo do ', ''), 86, 190, { color: '#ff8ad0' }); }
    }
    // roleta
    G.panel(ctx, 196, 30, 176, 120, { fill: '#2a1a30', border: '#f2c040' });
    G.text(ctx, 'ROLETA BÔNUS', 284, 38, { align: 'center', color: '#ffe98a' });
    if (this.newHero) {
      const H = G.HEROES[this.newHero];
      G.panel(ctx, 196, 4, 176, 24, { fill: '#3a1a40', border: H.color });
      ctx.drawImage(G.img['portrait_' + this.newHero], 198, 5, 26, 22);
      G.text(ctx, `NOVO ALIADO: ${H.name.split(' ')[0]}!${this.newHeroes.length > 1 ? ' +' + (this.newHeroes.length - 1) : ''}`, 298, 8, { align: 'center', color: this.t % 30 < 20 ? '#ffe14a' : H.color, size: 8 });
      G.text(ctx, H.super, 298, 18, { align: 'center', color: H.color, size: 8 });
    }
    for (let k = -2; k <= 2; k++) {
      const i = (this.wi + k + this.wheel.length) % this.wheel.length;
      const v = this.wheel[i];
      const y = 84 + k * 16;
      const on = k === 0;
      if (on) { ctx.fillStyle = '#8e1f2c'; ctx.fillRect(204, y - 3, 160, 15); }
      G.text(ctx, v === 'SELO' ? '★ SELO ★' : `${v} ◆`, 284, y, { align: 'center', color: on ? '#ffe98a' : '#8090a8' });
    }
    if (this.spinning) G.text(ctx, this.stopping ? '...' : 'Z: parar', 284, 134, { align: 'center', color: '#f6f1e7' });
    else {
      G.text(ctx, this.prize || '', 284, 160, { align: 'center', color: '#ffe14a' });
      if (this.t > 30 && this.t % 40 < 26) G.text(ctx, this.stage.tower ? 'Z: próximo andar · X: sair' : 'Z: continuar', 284, 186, { align: 'center' });
    }
  }
};

// ================================================================ GAME OVER
G.GameOverScene = class {
  constructor(idx, opt) { this.idx = idx; this.opt = opt || {}; }
  enter() { this.t = 0; this.sel = 0; G.save(); }
  update() {
    this.t++;
    if (G.hit('up') || G.hit('down')) { this.sel ^= 1; G.audio.sfx('select'); }
    if (this.t > 30 && G.confirm()) {
      G.audio.sfx('confirm');
      G.go(this.sel === 0 ? new G.StageScene(this.idx, this.opt) : new G.HubScene());
    }
  }
  draw(ctx) {
    ctx.fillStyle = '#0a0612';
    ctx.fillRect(0, 0, G.W, G.H);
    G.text(ctx, 'O VÉU TE ENGOLIU...', G.W / 2, 70, { align: 'center', size: 12, color: '#ff4a6a' });
    G.text(ctx, 'A EXP e os Lúmens coletados foram mantidos.', G.W / 2, 96, { align: 'center', color: '#8090a8', size: 8 });
    if (this.opt.tower) G.text(ctx, `Torre: recomeça no andar ${this.opt.tower} (ponto de controle)`, G.W / 2, 108, { align: 'center', color: '#e070ff', size: 8 });
    ['Tentar de novo', 'Voltar ao mapa'].forEach((s, i) => G.text(ctx, (i === this.sel ? '> ' : '  ') + s, G.W / 2 - 60, 124 + i * 16, { color: i === this.sel ? '#ffe98a' : '#c9c2d6' }));
  }
};
