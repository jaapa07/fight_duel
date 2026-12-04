// Ronin do Véu — dados de design (heróis, selos, fases, trilhas).
'use strict';

G.HEROES = {
  ren: {
    name: 'Ren Akagi', title: 'Lâmina do Crepúsculo', sheet: 'ren',
    desc: 'Espadachim veloz. Dash longo e esquiva no ar.',
    hp: 260, sp: 60, atk: 14, esp: 10, def: 6, speed: 1.75, jump: 5.3,
    reach: [26, 30, 34], dmg: [1.0, 1.1, 1.6],
    specUp: 'Corte Lunar', specDown: 'Onda Crescente',
    techs: { up: 'Corte Lunar', down: 'Onda Crescente', air: 'Espiral Lunar', dive: 'Queda Crepuscular' },
    core: ['R', 'B', 'R', 'W'],
    airDash: true, glide: false, armor: false, color: '#3ad0ff',
    super: 'Corte do Dragão Azul',
  },
  mika: {
    name: 'Mika Sora', title: 'Leque do Vento', sheet: 'mika',
    desc: 'Ágil e aérea. Plana segurando o pulo.',
    hp: 220, sp: 80, atk: 11, esp: 15, def: 5, speed: 1.85, jump: 5.6,
    reach: [24, 26, 32], dmg: [0.9, 1.0, 1.4],
    specUp: 'Redemoinho', specDown: 'Lâminas de Brisa',
    techs: { up: 'Redemoinho', down: 'Lâminas de Brisa', air: 'Ciclone', dive: 'Pena Cortante' },
    core: ['G', 'W', 'G', 'Y'],
    airDash: false, glide: true, armor: false, color: '#e86aa0',
    unlock: 'rua', super: 'Tufão de Pétalas',
  },
  bram: {
    name: 'Bram Kettle', title: 'Martelo-Lanterna', sheet: 'bram',
    desc: 'Lento e forte. Não recua durante o golpe final.',
    hp: 340, sp: 50, atk: 18, esp: 9, def: 10, speed: 1.4, jump: 4.9,
    reach: [28, 30, 38], dmg: [1.1, 1.2, 2.0],
    specUp: 'Erupção', specDown: 'Tremor',
    techs: { up: 'Erupção', down: 'Tremor', air: 'Lanterna Giratória', dive: 'Meteoro' },
    core: ['Y', 'R', 'B', 'R'],
    airDash: false, glide: false, armor: true, color: '#f2c040',
    unlock: 'bosque', super: 'Martelo do Trovão',
  },
  aiko: {
    name: 'Aiko Hiba', title: 'Arco do Crepúsculo', sheet: 'aiko',
    desc: 'Arqueira: ataca de longe com flechas.',
    hp: 210, sp: 75, atk: 12, esp: 14, def: 4, speed: 1.8, jump: 5.5,
    reach: [20, 20, 24], dmg: [0.75, 0.8, 0.7], ranged: true,
    specUp: 'Flecha Celeste', specDown: 'Flecha Perfurante',
    techs: { up: 'Flecha Celeste', down: 'Flecha Perfurante', air: 'Leque de Flechas', dive: 'Flecha Meteoro' },
    core: ['Y', 'G', 'R', 'Y'],
    airDash: false, glide: false, armor: false, color: '#ffb030',
    unlock: 'telhado', super: 'Chuva de Flechas',
  },
  tetsu: {
    name: 'Tetsu Gara', title: 'Lança de Prata', sheet: 'tetsu',
    desc: 'Lanceiro: alcance longo e investidas.',
    hp: 290, sp: 60, atk: 15, esp: 11, def: 8, speed: 1.6, jump: 5.1,
    reach: [40, 44, 56], dmg: [1.0, 1.05, 1.5],
    specUp: 'Lança Giratória', specDown: 'Investida do Dragão',
    techs: { up: 'Lança Giratória', down: 'Investida do Dragão', air: 'Hélice de Prata', dive: 'Estocada Celeste' },
    core: ['R', 'B', 'W', 'B'],
    airDash: true, glide: false, armor: false, color: '#ff6a3a',
    unlock: 'portao', super: 'Mil Estocadas',
  },
  kaito: {
    name: 'Kaito Kage', title: 'Adagas da Sombra', sheet: 'kaito',
    desc: 'Golpes rapidíssimos; o dash atravessa cortando.',
    hp: 200, sp: 70, atk: 11, esp: 12, def: 4, speed: 2.0, jump: 5.6,
    reach: [20, 22, 26], dmg: [0.75, 0.75, 1.3], fast: true, shadowDash: true,
    techs: { up: 'Ascensão Sombria', down: 'Leque de Kunais', air: 'Passo Fantasma', dive: 'Lua Negra' },
    core: ['B', 'W', 'B', 'R'],
    airDash: true, glide: false, armor: false, color: '#9a5aff',
    req: { rank: ['rua', 'A'] }, super: 'Dança das Mil Sombras',
  },
  yuki: {
    name: 'Yuki Shimo', title: 'Cajado da Geada', sheet: 'yuki',
    desc: 'Gelo à distância que deixa os inimigos lentos.',
    hp: 200, sp: 95, atk: 10, esp: 17, def: 4, speed: 1.65, jump: 5.3,
    reach: [24, 24, 28], dmg: [0.7, 0.75, 0.9], magic: true, chill: true,
    techs: { up: 'Pilar de Gelo', down: 'Lança Glacial', air: 'Nevasca', dive: 'Cometa de Gelo' },
    core: ['B', 'W', 'G', 'B'],
    airDash: false, glide: true, armor: false, color: '#6ad8ff',
    req: { kills: 250 }, super: 'Era do Gelo',
  },
  goro: {
    name: 'Goro Iwa', title: 'Punhos de Pedra', sheet: 'goro',
    desc: 'Socos pesados, não recua; o 3º soco solta onda de choque.',
    hp: 360, sp: 50, atk: 19, esp: 8, def: 11, speed: 1.55, jump: 5.0,
    reach: [18, 18, 26], dmg: [1.0, 1.0, 1.9], shockwave: true,
    techs: { up: 'Gancho Vulcânico', down: 'Punho Sísmico', air: 'Chuva de Socos', dive: 'Queda de Rocha' },
    core: ['R', 'Y', 'R', 'Y'],
    airDash: false, glide: false, armor: true, color: '#ff8a2a',
    req: { gold: 1500 }, super: 'Punho do Vulcão',
  },
  rin: {
    name: 'Rin Tsukuyo', title: 'Foice da Lua', sheet: 'rin',
    desc: 'A foice acerta na frente e atrás; cada golpe rouba vida.',
    hp: 240, sp: 70, atk: 14, esp: 13, def: 5, speed: 1.75, jump: 5.4,
    reach: [34, 34, 40], dmg: [0.9, 0.95, 1.4], wide: true, lifesteal: 0.012,
    techs: { up: 'Lua Crescente', down: 'Ceifa Fantasma', air: 'Roda Lunar', dive: 'Ceifa Final' },
    core: ['W', 'R', 'W', 'B'],
    airDash: true, glide: false, armor: false, color: '#ff5ad8',
    req: { rankAny: 'S' }, super: 'Eclipse Carmesim',
  },
  haru: {
    name: 'Haru Hikari', title: 'Espada da Aurora', sheet: 'haru',
    desc: 'O escudo segura golpes de frente; a luz cura.',
    hp: 320, sp: 65, atk: 15, esp: 12, def: 12, speed: 1.6, jump: 5.1,
    reach: [28, 30, 36], dmg: [1.0, 1.05, 1.5], shield: true,
    techs: { up: 'Escudo Ascendente', down: 'Lâmina da Aurora', air: 'Cruz de Luz', dive: 'Julgamento' },
    core: ['Y', 'W', 'Y', 'B'],
    airDash: false, glide: false, armor: false, color: '#ffe060',
    req: { levels: 25 }, super: 'Aurora Sagrada',
  },
  // ------------------------------------------- heróis de elemento (rodada 3)
  akira: {
    name: 'Akira Ikazuchi', title: 'Punho do Trovão', sheet: 'akira', el: 'raio',
    desc: 'Manoplas elétricas: socos rápidos que paralisam.',
    hp: 270, sp: 55, atk: 15, esp: 9, def: 8, speed: 1.85, jump: 5.3,
    reach: [22, 22, 26], dmg: [0.8, 0.85, 1.3], fast: true,
    techs: { up: 'Gancho Trovejante', down: 'Descarga', air: 'Martelo Voltaico', dive: 'Queda do Raio' },
    core: ['Y', 'W', 'Y', 'R'], color: '#ffe23a',
    req: { kills: 400 }, super: 'Mil Trovões',
  },
  hotaru: {
    name: 'Hotaru Hi', title: 'Leque Incandescente', sheet: 'hotaru', el: 'fogo',
    desc: 'Leque de brasas: incendeia tudo e plana no ar.',
    hp: 240, sp: 75, atk: 12, esp: 14, def: 6, speed: 1.7, jump: 5.4,
    reach: [26, 28, 32], dmg: [0.9, 0.95, 1.4], glide: true,
    techs: { up: 'Redemoinho de Brasas', down: 'Leque Flamejante', air: 'Chuva de Fagulhas', dive: 'Flor de Fogo' },
    core: ['R', 'Y', 'R', 'W'], color: '#ff6a2a',
    req: { rank: ['telhado', 'A'] }, super: 'Dança da Fênix',
  },
  nami: {
    name: 'Nami Umi', title: 'Lança das Marés', sheet: 'nami', el: 'agua',
    desc: 'Lança das ondas: empurra, afoga e deixa lentos.',
    hp: 290, sp: 65, atk: 13, esp: 12, def: 9, speed: 1.65, jump: 5.2,
    reach: [34, 36, 42], dmg: [0.95, 1.0, 1.45],
    techs: { up: 'Gêiser', down: 'Maré Alta', air: 'Bolhas Abissais', dive: 'Tsunami' },
    core: ['B', 'W', 'B', 'G'], color: '#3a9aff',
    req: { gold: 2500 }, super: 'Fúria do Oceano',
  },
  hayate: {
    name: 'Hayate Kaze', title: 'Flecha do Vendaval', sheet: 'hayate', el: 'vento',
    desc: 'Arco do vento: flechas que atravessam e dash no ar.',
    hp: 230, sp: 60, atk: 12, esp: 12, def: 5, speed: 1.8, jump: 5.6,
    reach: [24, 24, 28], dmg: [0.75, 0.8, 1.0], ranged: true, airDash: true,
    techs: { up: 'Ciclone', down: 'Lâmina de Vento', air: 'Rajada Celeste', dive: 'Furacão' },
    core: ['G', 'W', 'G', 'B'], color: '#5affb0',
    req: { levels: 40 }, super: 'Olho do Furacão',
  },
  kuro: {
    name: 'Kuro Hebi', title: 'Presa Venenosa', sheet: 'kuro', el: 'veneno',
    desc: 'Adagas envenenadas: veneno acumula e o dash vira sombra.',
    hp: 235, sp: 60, atk: 13, esp: 10, def: 6, speed: 1.9, jump: 5.4,
    reach: [20, 22, 24], dmg: [0.7, 0.75, 1.1], fast: true, shadowDash: true,
    techs: { up: 'Bote da Serpente', down: 'Névoa Tóxica', air: 'Agulhas', dive: 'Picada Mortal' },
    core: ['G', 'R', 'G', 'W'], color: '#8aff3a',
    req: { diff: ['cripta', 1] }, super: 'Ninho de Víboras',
  },
  hana: {
    name: 'Hana Iyashi', title: 'Flor Curandeira', sheet: 'hana', el: 'luz',
    desc: 'Cajado de luz: cura a cada golpe e protege o time.',
    hp: 250, sp: 80, atk: 11, esp: 15, def: 8, speed: 1.6, jump: 5.2,
    reach: [24, 24, 28], dmg: [0.75, 0.8, 1.0], magic: true, healer: true,
    techs: { up: 'Botão de Luz', down: 'Jardim Sagrado', air: 'Pétalas Brilhantes', dive: 'Florescer' },
    core: ['Y', 'G', 'W', 'G'], color: '#ffd0f0',
    req: { gold: 3000 }, super: 'Primavera Eterna',
  },
  daichi: {
    name: 'Daichi Iwao', title: 'Martelo da Montanha', sheet: 'daichi', el: 'terra',
    desc: 'Martelo de pedra: tremores e armadura de rocha.',
    hp: 380, sp: 50, atk: 18, esp: 8, def: 14, speed: 1.4, jump: 4.8,
    reach: [32, 34, 40], dmg: [1.2, 1.3, 1.9], armor: true, shockwave: true,
    techs: { up: 'Pilar de Pedra', down: 'Terremoto', air: 'Rocha Cadente', dive: 'Cratera' },
    core: ['Y', 'R', 'Y', 'B'], color: '#c8963a',
    req: { rank: ['bosque', 'A'] }, super: 'Fúria da Montanha',
  },
  tsubaki: {
    name: 'Tsubaki Hono', title: 'Foice Rubra', sheet: 'tsubaki', el: 'fogo',
    desc: 'Foice flamejante: acerta atrás e rouba vida das brasas.',
    hp: 270, sp: 60, atk: 15, esp: 11, def: 7, speed: 1.7, jump: 5.3,
    reach: [34, 36, 40], dmg: [0.95, 1.0, 1.5], wide: true, lifesteal: 0.01,
    techs: { up: 'Giro Carmesim', down: 'Ceifa Ardente', air: 'Lua de Fogo', dive: 'Inferno' },
    core: ['R', 'W', 'R', 'R'], color: '#ff3a5a',
    req: { stars: 30 }, super: 'Jardim de Chamas',
  },
  sakura: {
    name: 'Sakura Mai', title: 'Dança das Pétalas', sheet: 'sakura', el: 'vento',
    desc: 'Katana do vento: rápida, salta duas vezes no ar.',
    hp: 240, sp: 65, atk: 14, esp: 11, def: 6, speed: 1.95, jump: 5.6,
    reach: [26, 28, 32], dmg: [0.9, 1.0, 1.4], fast: true, airDash: true,
    techs: { up: 'Pétala Ascendente', down: 'Vendaval Rosa', air: 'Dança Aérea', dive: 'Tempestade de Pétalas' },
    core: ['G', 'R', 'W', 'G'], color: '#ff9ad0',
    req: { stars: 60 }, super: 'Mil Pétalas',
  },
  jun: {
    name: 'Jun Kaminari', title: 'Cajado Tempestade', sheet: 'jun', el: 'raio',
    desc: 'Cajado do trovão: raios que saltam entre inimigos.',
    hp: 230, sp: 85, atk: 10, esp: 16, def: 6, speed: 1.6, jump: 5.2,
    reach: [24, 24, 28], dmg: [0.8, 0.85, 1.1], magic: true,
    techs: { up: 'Coluna de Raios', down: 'Corrente Elétrica', air: 'Nuvem de Tempestade', dive: 'Juízo do Céu' },
    core: ['Y', 'B', 'Y', 'W'], color: '#b08aff',
    req: { tower: 15 }, super: 'Tempestade Final',
  },
  touya: {
    name: 'Touya Hyou', title: 'Lâmina Glacial', sheet: 'touya', el: 'gelo',
    desc: 'Espada de gelo eterno: congela e estilhaça.',
    hp: 300, sp: 70, atk: 16, esp: 13, def: 9, speed: 1.7, jump: 5.2,
    reach: [30, 32, 38], dmg: [1.0, 1.1, 1.6], chill: true,
    techs: { up: 'Espinhos de Gelo', down: 'Corte Glacial', air: 'Prisma Congelado', dive: 'Era do Gelo' },
    core: ['B', 'W', 'W', 'B'], color: '#8ae8ff',
    unlock: 'neve', super: 'Zero Absoluto',
  },
};
const OLD_EL = {'ren': 'raio', 'mika': 'vento', 'bram': 'fogo', 'aiko': 'luz', 'tetsu': 'fogo', 'kaito': 'sombra', 'yuki': 'gelo', 'goro': 'terra', 'rin': 'sombra', 'haru': 'luz'};
for (const k of Object.keys(G.HEROES)) { const H = G.HEROES[k]; H.el = H.el || OLD_EL[k]; H.specUp = H.specUp || H.techs.up; H.specDown = H.specDown || H.techs.down; }
// Elementos: cada golpe pode deixar um efeito no inimigo.
G.ELEM = {
  fogo:   { name: 'Fogo',   col: '#ff6a2a', fx: 'Queima (dano contínuo)' },
  gelo:   { name: 'Gelo',   col: '#8ae8ff', fx: 'Lentidão' },
  raio:   { name: 'Raio',   col: '#ffe23a', fx: 'Paralisa' },
  vento:  { name: 'Vento',  col: '#5affb0', fx: 'Arremessa' },
  terra:  { name: 'Terra',  col: '#c8963a', fx: 'Atordoa' },
  agua:   { name: 'Água',   col: '#3a9aff', fx: 'Lentidão + empurra' },
  luz:    { name: 'Luz',    col: '#ffe060', fx: 'Cura ao bater' },
  sombra: { name: 'Sombra', col: '#9a5aff', fx: 'Corrói (dano contínuo)' },
  veneno: { name: 'Veneno', col: '#8aff3a', fx: 'Veneno acumula' },
};
// Sinergia de dupla (elemento do herói + do parceiro): bônus de status.
// Valores < 1 são porcentagem; crit/regen somam direto.
G.SYNERGY = {
  'fogo+vento':   { name: 'Tornado de Brasas',  fx: { atk: 0.12 },            txt: 'ATK +12%' },
  'gelo+raio':    { name: 'Supercondutor',      fx: { crit: 8 },              txt: 'Crítico +8%' },
  'agua+raio':    { name: 'Tempestade',         fx: { esp: 0.15 },            txt: 'ESP +15%' },
  'fogo+terra':   { name: 'Magma',              fx: { def: 0.15, atk: 0.05 }, txt: 'DEF +15% ATK +5%' },
  'luz+sombra':   { name: 'Eclipse',            fx: { atk: 0.1, esp: 0.1 },   txt: 'ATK/ESP +10%' },
  'agua+gelo':    { name: 'Inverno Profundo',   fx: { hp: 0.12 },             txt: 'HP +12%' },
  'sombra+veneno':{ name: 'Peste Noturna',      fx: { crit: 5, atk: 0.06 },   txt: 'Crítico +5% ATK +6%' },
  'terra+vento':  { name: 'Tempestade de Areia',fx: { def: 0.1, sp: 0.1 },    txt: 'DEF/SP +10%' },
  'fogo+luz':     { name: 'Sol Nascente',       fx: { atk: 0.08, regen: 1 },  txt: 'ATK +8% e regenera' },
  'agua+terra':   { name: 'Fonte da Vida',      fx: { hp: 0.1, regen: 1 },    txt: 'HP +10% e regenera' },
  'gelo+vento':   { name: 'Nevasca',            fx: { esp: 0.1, sp: 0.1 },    txt: 'ESP/SP +10%' },
  'agua+veneno':  { name: 'Pântano',            fx: { esp: 0.12 },            txt: 'ESP +12%' },
  'raio+vento':   { name: 'Trovoada',           fx: { atk: 0.08, crit: 4 },   txt: 'ATK +8% Crítico +4%' },
  'fogo+gelo':    { name: 'Choque Térmico',     fx: { atk: 0.15 },            txt: 'ATK +15%' },
  'luz+terra':    { name: 'Templo',             fx: { def: 0.12, hp: 0.06 },  txt: 'DEF +12% HP +6%' },
  'raio+sombra':  { name: 'Relâmpago Negro',    fx: { crit: 6, esp: 0.06 },   txt: 'Crítico +6% ESP +6%' },
  'luz+veneno':   { name: 'Antídoto',           fx: { hp: 0.08, regen: 1 },   txt: 'HP +8% e regenera' },
  'fogo+veneno':  { name: 'Fumaça Tóxica',      fx: { atk: 0.1 },             txt: 'ATK +10%' },
};
G.synergy = (a, b) => {
  if (!a || !b) return null;
  const ea = G.HEROES[a].el, eb = G.HEROES[b].el;
  if (ea === eb) return { name: 'Ressonância de ' + G.ELEM[ea].name, fx: { atk: 0.06, hp: 0.06 }, txt: 'ATK/HP +6%' };
  return G.SYNERGY[[ea, eb].sort().join('+')] || null;
};
// herói liberado? (cada um chega ao vencer uma fase)
// Conquista: fase vencida, rank numa fase, abates, soma de níveis ou recrutar com Lúmens.
const RANK_ORDER = { D: 0, C: 1, B: 2, A: 3, S: 4 };
G.heroReq = (k) => {
  const H = G.HEROES[k], st = G.state || {};
  if (H.unlock) { const s = G.STAGES.find((x) => x.id === H.unlock); const i = G.STAGES.indexOf(s);
    return { ok: !!(st.cleared && st.cleared[H.unlock]), text: `Vença a Fase ${i + 1}`, short: `F${i + 1}` }; }
  const r = H.req;
  if (!r) return { ok: true, text: '' };
  if (r.rank) { const [id, rk] = r.rank; const i = G.STAGES.findIndex((x) => x.id === id); const b = st.best && st.best[id];
    return { ok: !!b && RANK_ORDER[b] >= RANK_ORDER[rk], text: `Rank ${rk} ou melhor na Fase ${i + 1}`, short: `${rk}·F${i + 1}` }; }
  if (r.rankAny) { const ok = Object.values(st.best || {}).some((b) => RANK_ORDER[b] >= RANK_ORDER[r.rankAny]);
    return { ok, text: `Rank ${r.rankAny} em qualquer fase`, short: `Rank ${r.rankAny}` }; }
  if (r.kills) { const n = st.kills || 0; return { ok: n >= r.kills, text: `Derrote ${r.kills} inimigos (${Math.min(n, r.kills)}/${r.kills})`, short: `${Math.floor(Math.min(1, n / r.kills) * 100)}%`, prog: n / r.kills }; }
  if (r.levels) { const n = Object.values(st.heroes || {}).reduce((a, h) => a + h.lv, 0);
    return { ok: n >= r.levels, text: `Soma dos níveis dos heróis: ${Math.min(n, r.levels)}/${r.levels}`, short: `${Math.floor(Math.min(1, n / r.levels) * 100)}%`, prog: n / r.levels }; }
  if (r.stars) { const n = G.starCount(); return { ok: n >= r.stars, text: `Junte ${r.stars} estrelas de missão (${Math.min(n, r.stars)}/${r.stars})`, short: `${Math.min(n, r.stars)}/${r.stars}`, prog: n / r.stars }; }
  if (r.tower) { const n = (st.tower && st.tower.best) || 0; return { ok: n >= r.tower, text: `Chegue ao andar ${r.tower} da Torre do Véu (${Math.min(n, r.tower)}/${r.tower})`, short: `T${r.tower}` }; }
  if (r.diff) { const [id, d] = r.diff; const i = G.STAGES.findIndex((x) => x.id === id);
    return { ok: !!(st.stars && st.stars[G.starKey(id, d, 'clear')]), text: `Vença a Fase ${i + 1} no ${G.DIFFS[d].name}`, short: `${G.DIFFS[d].name.slice(0, 3)}F${i + 1}` }; }
  if (r.gold) return { ok: !!(st.recruited && st.recruited[k]), text: `Recrute por ${r.gold} Lúmens`, short: `${r.gold} ◆`, gold: r.gold };
  return { ok: false, text: '?' };
};
G.heroUnlocked = (k) => !!(G.state && G.state.recruited && G.state.recruited[k]) || G.heroReq(k).ok;
G.unlockedHeroes = () => Object.keys(G.HEROES).filter(G.heroUnlocked);
// parceiro que entra no golpe em dupla (o escolhido, ou o primeiro liberado que não é o herói)
G.partnerOf = () => {
  const st = G.state;
  if (st.partner && st.partner !== st.hero && G.heroUnlocked(st.partner)) return st.partner;
  return G.unlockedHeroes().find((k) => k !== st.hero) || null;
};

// Selos de alma: bônus passivo por estrela + efeito de suporte (tecla V).
G.SIGILS = {
  chama:   { cd: 8, colors: ['R', 'R', 'Y', 'W'], name: 'Selo da Chama',   stat: 'atk', per: 3,   bonus: 'ATK +3/★',     support: 'Pilar de fogo à frente' },
  onda:    { cd: 12, colors: ['B', 'W', 'B', 'G'], name: 'Selo da Onda',    stat: 'sp',  per: 6,   bonus: 'SP +6/★',      support: 'Onda que varre a tela' },
  folha:   { cd: 30, colors: ['G', 'Y', 'G', 'Y'], name: 'Selo da Folha',   stat: 'hp',  per: 30,  bonus: 'HP +30/★',     support: 'Cura 25% do HP' },
  lua:     { cd: 20, colors: ['W', 'G', 'B', 'W'], name: 'Selo da Lua',     stat: 'esp', per: 3,   bonus: 'ESP +3/★',     support: 'Inimigos lentos 5s' },
  estrela: { cd: 25, colors: ['Y', 'Y', 'W', 'R'], name: 'Selo da Estrela', stat: 'gold', per: 8,  bonus: 'Lúmens +8%/★', support: 'Chuva de estrelas' },
  escudo:  { cd: 30, colors: ['B', 'B', 'Y', 'B'], name: 'Selo do Escudo',  stat: 'def', per: 3,   bonus: 'DEF +3/★',     support: 'Barreira 5s' },
  presa:   { cd: 10, colors: ['R', 'W', 'R', 'G'], name: 'Selo da Presa',   stat: 'crit', per: 3,  bonus: 'Crítico +3%/★', support: 'Presas nos 3 mais próximos' },
  olho:    { cd: 35, colors: ['G', 'B', 'W', 'R'], name: 'Selo do Olho',    stat: 'exp', per: 10,  bonus: 'EXP +10%/★',   support: 'Aura enche 40%' },
};

// Ligações: dois selos vizinhos (horizontal/vertical) no Tabuleiro.
G.LINKS = [
  { a: 'chama', b: 'onda',    name: 'Vapor',          desc: 'Especiais +20%',         fx: { specMul: 0.2 } },
  { a: 'folha', b: 'lua',     name: 'Orvalho',        desc: 'Regenera HP',            fx: { regen: 1 } },
  { a: 'lua',   b: 'estrela', name: 'Céu Noturno',    desc: 'Aura +35%',              fx: { auraMul: 0.35 } },
  { a: 'escudo', b: 'presa',  name: 'Contra-golpe',   desc: 'ATK +6, DEF +6',         fx: { atk: 6, def: 6 } },
  { a: 'chama', b: 'presa',   name: 'Fera Ardente',   desc: 'Crítico +10%',           fx: { crit: 10 } },
  { a: 'onda',  b: 'folha',   name: 'Maré Verde',     desc: 'SP regenera 2x',         fx: { spRegen: 1 } },
  { a: 'olho',  b: 'estrela', name: 'Presságio',      desc: 'Lúmens +25%',            fx: { gold: 25 } },
  { a: 'escudo', b: 'folha',  name: 'Raiz Profunda',  desc: 'HP +80, sem recuo leve', fx: { hp: 80, poise: 1 } },
  { a: 'olho',  b: 'lua',     name: 'Terceiro Olho',  desc: 'Suporte recarrega 30% + rápido', fx: { cdMul: 0.3 } },
];

// Cores das bordas: duas bordas vizinhas da mesma cor = +5% no atributo.
G.COLORS = {
  Y: { name: 'Amarelo', stat: 'hp', label: 'HP', hex: '#f2d040' },
  W: { name: 'Branco', stat: 'sp', label: 'SP', hex: '#f6f1e7' },
  R: { name: 'Vermelho', stat: 'atk', label: 'ATK', hex: '#e8484a' },
  B: { name: 'Azul', stat: 'def', label: 'DEF', hex: '#3a8ad8' },
  G: { name: 'Verde', stat: 'esp', label: 'ESP', hex: '#5ac85a' },
};

G.ENEMIES = {
  imp:   { sheet: 'imp',   hp: 34,  atk: 10, exp: 3,  gold: 10, w: 12, h: 12, speed: 0.9 },
  wisp:  { sheet: 'wisp',  hp: 28,  atk: 12, exp: 5,  gold: 14, w: 12, h: 14, speed: 0.6, fly: true },
  brute: { sheet: 'brute', hp: 150, atk: 22, exp: 18, gold: 40, w: 18, h: 30, speed: 0.55, poise: 3 },
  elite: { sheet: 'brute', hp: 420, atk: 28, exp: 60, gold: 160, w: 18, h: 30, speed: 0.75, poise: 6, tint: true, mini: true },
  // monstros (modelos Quaternius); ai = comportamento reaproveitado
  demon:  { sheet: 'brute', ai: 'brute', mon: 'q_Demon',       hp: 130, atk: 20, exp: 16, gold: 36,  w: 16, h: 30, speed: 0.7, poise: 2, lunge: true },
  oskull: { sheet: 'brute', ai: 'brute', mon: 'q_Orc_Skull',   hp: 190, atk: 24, exp: 22, gold: 50,  w: 18, h: 32, speed: 0.5, poise: 3 },
  tribal: { sheet: 'brute', ai: 'brute', mon: 'q_Tribal',      hp: 150, atk: 22, exp: 20, gold: 44,  w: 16, h: 30, speed: 0.65, poise: 2, lunge: true },
  yeti:   { sheet: 'brute', ai: 'brute', mon: 'q_Yeti',        hp: 320, atk: 30, exp: 40, gold: 90,  w: 22, h: 36, speed: 0.45, poise: 5 },
  dino:   { sheet: 'brute', ai: 'brute', mon: 'q_Dino',        hp: 520, atk: 30, exp: 80, gold: 200, w: 24, h: 40, speed: 0.7, poise: 6, mini: true },
  ghost:  { sheet: 'wisp',  ai: 'wisp',  mon: 'q_Ghost',       hp: 32,  atk: 12, exp: 6,  gold: 16,  w: 12, h: 16, speed: 0.7, fly: true },
  gskull: { sheet: 'wisp',  ai: 'wisp',  mon: 'q_Ghost_Skull', hp: 40,  atk: 14, exp: 8,  gold: 20,  w: 12, h: 16, speed: 0.75, fly: true, alt: 48 },
  dragon: { sheet: 'wisp',  ai: 'wisp',  mon: 'q_Dragon',      hp: 60,  atk: 16, exp: 12, gold: 30,  w: 14, h: 18, speed: 0.6, fly: true, shot: 'big', alt: 70 },
  boss:  { sheet: 'boss',  hp: 2400, atk: 34, exp: 300, gold: 900, w: 120, h: 70, speed: 0.6, boss: true, title: 'Carapaça do Véu' },
  // chefes do Capítulo 2 e da Torre (src/bosses.js)
  garrak:  { sheet: 'brute', hp: 3600, atk: 38, exp: 420, gold: 1200, w: 44, h: 76, speed: 0.7, boss: true, title: 'Garrak, o Rei Ossudo' },
  hyoga:   { sheet: 'brute', hp: 4400, atk: 42, exp: 520, gold: 1400, w: 54, h: 100, speed: 0.6, boss: true, title: 'Hyōga, o Yeti Ancestral' },
  morvath: { sheet: 'brute', hp: 4200, atk: 44, exp: 560, gold: 1500, w: 40, h: 70, speed: 0.5, boss: true, fly: true, title: 'Morvath, o Lich' },
  vaalor:  { sheet: 'brute', hp: 5600, atk: 48, exp: 700, gold: 1900, w: 76, h: 60, speed: 0.9, boss: true, fly: true, title: 'Vaalor, Dragão do Véu' },
  soen:    { sheet: 'brute', hp: 7200, atk: 52, exp: 1000, gold: 3000, w: 34, h: 66, speed: 1.0, boss: true, title: 'Sōen, o Tecelão do Véu' },
};

// Fases: cada trecho trava a câmera até as ondas serem derrotadas.
// spawn: [tipo, lado(-1 esquerda / 1 direita), atraso em quadros]
G.STAGES = [
  {
    id: 'rua', name: 'Rua das Lanternas', area: 'Hanamori', reward: 'onda', props: 'lantern', chapter: 1,
    pre: [['mika', 'Ren! As lanternas do festival estão se apagando sozinhas!'], ['ren', 'Sombras Umbrais… e presas por fios negros. Alguém está puxando essas cordas.']],
    post: [['ren', 'Os fios sumiram quando elas caíram. Vieram dos telhados.']],
    music: 'street', length: 2100,
    // buracos [x0, x1] e plataformas [x0, x1, altura] ficam nos trechos entre as arenas
    pits: [[628, 684], [1270, 1322], [1405, 1450]],
    plats: [[560, 615, 30], [700, 760, 38], [1335, 1392, 40], [1460, 1500, 26]],
    sections: [
      { at: 120, waves: [[['imp', 1, 0], ['imp', 1, 40], ['imp', -1, 80]]] },
      { at: 820, waves: [[['imp', 1, 0], ['imp', 1, 20], ['imp', -1, 30]], [['brute', 1, 0], ['imp', -1, 60]]] },
      { at: 1520, waves: [[['imp', 1, 0], ['imp', -1, 0], ['imp', 1, 50], ['imp', -1, 50]], [['brute', 1, 0], ['demon', -1, 40]]] },
    ],
  },
  {
    id: 'telhado', name: 'Telhados de Hanamori', area: 'Hanamori', reward: 'lua', props: 'none', chapter: 1,
    pre: [['mika', 'Lá em cima! Um mascarado comanda as Sombras.'], ['?Gekkō', 'Guardiões… o Tecelão mandou lembranças.']],
    post: [['?Gekkō', 'Tarde demais. O Tecelão já começou a desfazer a costura!'], ['ren', 'Ele fugiu para o bosque. Atrás dele!']],
    music: 'street', length: 2300,
    pits: [[140, 192], [730, 788], [872, 926], [1440, 1492], [1580, 1632]],
    plats: [[800, 858, 36], [1505, 1565, 44], [1640, 1680, 70]],
    sections: [
      { at: 280, waves: [[['ghost', 1, 0], ['imp', 1, 30], ['imp', -1, 60]]] },
      { at: 980, waves: [[['wisp', 1, 0], ['ghost', -1, 30]], [['tribal', 1, 0], ['wisp', 1, 40], ['imp', -1, 40]]] },
      { at: 1700, boss: 'Capataz Mascarado', waves: [[['imp', 1, 0], ['imp', -1, 0]], [['elite', 1, 0], ['wisp', -1, 120]]] },
    ],
  },
  {
    id: 'bosque', name: 'Bosque Sussurrante', area: 'Arredores', reward: 'presa', props: 'lantern', chapter: 1,
    pre: [['hana', 'As árvores daqui guardam ecos de Yomihara, o mundo afundado.'], ['hana', 'Cada Guardião carrega o núcleo de uma das 9 Lanternas Elementais. Elas costuram o Véu.'], ['ren', 'Então quem rouba as Lanternas… rasga o Véu.']],
    post: [['hana', 'O rastro dos fios leva ao Portão do Véu.']],
    music: 'forest', length: 2500,
    pits: [[760, 815], [1450, 1502], [1585, 1638]],
    plats: [[150, 210, 30], [840, 900, 36], [912, 962, 66], [1515, 1570, 42]],
    sections: [
      { at: 300, waves: [[['imp', 1, 0], ['imp', 1, 15], ['imp', -1, 15], ['wisp', 1, 60]]] },
      { at: 1000, waves: [[['oskull', 1, 0], ['brute', -1, 0]], [['gskull', 1, 0], ['wisp', -1, 0], ['imp', 1, 40]]] },
      { at: 1750, waves: [[['gskull', 1, 0], ['wisp', -1, 20], ['imp', 1, 40], ['imp', -1, 40]], [['yeti', -1, 0], ['tribal', 1, 60]]] },
    ],
  },
  {
    id: 'portao', name: 'Portão do Véu', area: 'O Véu', reward: 'estrela', props: 'crystal', chapter: 1,
    pre: [['ren', 'O portão está aberto. Uma criatura costurada o protege.'], ['mika', 'Se a gente fechar o portão, acabou, né?']],
    post: [['?Sōen', 'Muito bem, Guardiões. O portão era só uma distração.'], ['?Sōen', 'Eu sou Sōen, o Tecelão. E já tenho a Lanterna da Terra.'], ['ren', 'Sōen… o maior Guardião de Hanamori?!']],
    music: 'boss', length: 2000,
    pits: [[160, 215], [770, 830], [930, 988]],
    plats: [[850, 910, 40], [1005, 1060, 30]],
    sections: [
      { at: 320, waves: [[['demon', 1, 0], ['dragon', -1, 20], ['wisp', 1, 40]], [['dino', 1, 0], ['demon', -1, 60]]] },
      { at: 1100, boss: 'Carapaça do Véu', waves: [[['boss', 1, 0]]] },
    ],
  },
  // ------------------------------------------------ Capítulo 2: O Tecelão
  {
    id: 'cripta', name: 'Catacumbas do Templo', area: 'Sob Hanamori', reward: 'escudo', look: 'cripta', chapter: 2,
    music: 'forest', length: 2400,
    pre: [['hana', 'Sob o templo ficam as catacumbas dos antigos reis.'], ['ren', 'E os mortos estão de pé. É o trabalho dos fios de Sōen.']],
    post: [['ren', 'A Lanterna da Terra! Garrak a guardava no peito.'], ['mika', 'Uma lanterna a menos para o Tecelão. Para onde ele foi?'], ['hana', 'Para o norte. Para o Pico Hyōzan.']],
    pits: [[600, 652], [1240, 1296]],
    plats: [[520, 580, 34], [1180, 1230, 40], [1320, 1380, 30]],
    sections: [
      { at: 160, waves: [[['imp', 1, 0], ['imp', -1, 10], ['brute', 1, 40]], [['oskull', 1, 0], ['imp', -1, 20], ['imp', 1, 40]]] },
      { at: 860, waves: [[['brute', 1, 0], ['brute', -1, 30], ['gskull', 1, 50]], [['elite', 1, 0], ['ghost', -1, 40]]] },
      { at: 1500, boss: 'Garrak, o Rei Ossudo', waves: [[['oskull', 1, 0], ['imp', -1, 0]], [['garrak', 1, 0]]] },
    ],
  },
  {
    id: 'neve', name: 'Pico Hyōzan', area: 'Montanhas do Norte', reward: 'lua', look: 'neve', chapter: 2,
    music: 'forest', length: 2600,
    pre: [['touya', 'Quem sobe o meu pico sem ser chamado?'], ['ren', 'Guardiões de Hanamori. Sōen quer a sua Lanterna do Gelo.'], ['touya', 'Então o yeti ancestral não enlouqueceu sozinho… Venham.']],
    post: [['touya', 'Hyōga protegia este pico há mil anos. Os fios o obrigaram a atacar.'], ['touya', 'Eu vou com vocês. Sōen vai pagar.'], ['hana', 'Os fios descem para a Biblioteca Afundada.']],
    pits: [[700, 756], [1380, 1438], [1530, 1590]],
    plats: [[640, 690, 36], [1450, 1520, 46]],
    sections: [
      { at: 260, waves: [[['tribal', 1, 0], ['imp', -1, 20], ['imp', 1, 40]], [['yeti', 1, 0], ['wisp', -1, 30]]] },
      { at: 960, waves: [[['yeti', -1, 0], ['tribal', 1, 20]], [['dino', 1, 0], ['ghost', -1, 40], ['ghost', 1, 80]]] },
      { at: 1700, boss: 'Hyōga, o Yeti Ancestral', waves: [[['tribal', 1, 0], ['tribal', -1, 0]], [['hyoga', 1, 0]]] },
    ],
  },
  {
    id: 'biblio', name: 'Biblioteca Afundada', area: 'Fronteira de Yomihara', reward: 'olho', look: 'biblio', chapter: 2,
    music: 'boss', length: 2500,
    pre: [['hana', 'Esta biblioteca afundou com Yomihara. Só aparece quando o Véu afina.'], ['?Morvath', 'Visitantes vivos… há séculos não leio uma alma nova.']],
    post: [['ren', 'Sōen perdeu a irmã quando o Véu rasgou… Ele quer Yomihara de volta para trazê-la.'], ['touya', 'Isso não justifica destruir Hanamori.'], ['hana', 'O último fio está preso ao Dragão do Véu.']],
    pits: [[540, 596], [1180, 1236], [1330, 1384]],
    plats: [[470, 530, 38], [1250, 1320, 50], [1400, 1450, 30]],
    sections: [
      { at: 200, waves: [[['gskull', 1, 0], ['ghost', -1, 20], ['imp', 1, 30]], [['wisp', 1, 0], ['wisp', -1, 0], ['demon', 1, 40]]] },
      { at: 880, waves: [[['demon', 1, 0], ['gskull', -1, 20], ['gskull', 1, 40]], [['elite', 1, 0], ['dragon', -1, 30]]] },
      { at: 1600, boss: 'Morvath, o Lich', waves: [[['ghost', 1, 0], ['ghost', -1, 0], ['gskull', 1, 30]], [['morvath', 1, 0]]] },
    ],
  },
  {
    id: 'ninho', name: 'Ninho do Dragão do Véu', area: 'Fundo do Véu', reward: 'chama', look: 'ninho', chapter: 2,
    music: 'boss', length: 2700,
    pre: [['ren', 'Calor… o ninho fica dentro de um vulcão.'], ['touya', 'O dragão está acorrentado pelos fios. Ele não é o inimigo.'], ['mika', 'Mas vai lutar como se fosse!']],
    post: [['?Vaalor', 'Livre… Guardiões, ouçam: o Tecelão ergueu a Torre do Véu.'], ['?Sōen', 'Subam, se tiverem coragem. Espero no trigésimo andar.'], ['ren', 'Então é lá que isso termina.']],
    pits: [[620, 680], [880, 940], [1500, 1560], [1660, 1720]],
    plats: [[700, 760, 36], [1570, 1650, 44]],
    sections: [
      { at: 240, waves: [[['demon', 1, 0], ['dragon', -1, 20], ['dragon', 1, 40]], [['dino', 1, 0], ['demon', -1, 30]]] },
      { at: 1000, waves: [[['dragon', 1, 0], ['dragon', -1, 0], ['tribal', 1, 30]], [['dino', -1, 0], ['elite', 1, 20]]] },
      { at: 1800, boss: 'Vaalor, Dragão do Véu', waves: [[['dragon', 1, 0], ['demon', -1, 0]], [['vaalor', 1, 0]]] },
    ],
  },
];

// ---------------------------------------------------- dificuldade e missões
// Difícil libera ao vencer a fase no Normal; Pesadelo ao vencer no Difícil.
G.DIFFS = [
  { name: 'Normal', hp: 1, atk: 1, gold: 1, exp: 1, col: '#5ac85a' },
  { name: 'Difícil', hp: 1.9, atk: 1.5, gold: 1.8, exp: 1.7, col: '#ff8a5a' },
  { name: 'Pesadelo', hp: 3.2, atk: 2.2, gold: 3, exp: 2.6, col: '#ff4a6a' },
];
// 5 missões por fase em cada dificuldade (cada uma vale uma estrela e Lúmens)
G.MISSIONS = [
  { id: 'clear', name: 'Vencer a fase', test: (r) => true },
  { id: 'nofall', name: 'Não cair em buracos', test: (r) => r.falls === 0 },
  { id: 'combo', name: 'Combo de 40 cortes', test: (r) => r.maxCombo >= 40 },
  { id: 'rank', name: 'Rank A ou S', test: (r) => r.total === 'S' || r.total === 'A' },
  { id: 'hp', name: 'Terminar com metade da vida', test: (r) => r.hpFrac >= 0.5 },
];
G.starKey = (id, d, m) => `${id}:${d}:${m}`;
G.starCount = () => Object.keys((G.state && G.state.stars) || {}).length;
G.diffOpen = (id, d) => d === 0 || !!(G.state.stars && G.state.stars[G.starKey(id, d - 1, 'clear')]);

// ---------------------------------------------------- Torre do Véu (infinita)
// Andar gerado: duas arenas; a cada 5 andares um chefe; Sōen no 30º.
G.TOWER_BOSSES = ['boss', 'garrak', 'hyoga', 'morvath', 'vaalor'];
G.towerStage = (n) => {
  let seed = n * 7919 + 13;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const looks = G.STAGES.map((s) => s.id);
  const tier = Math.min(4, Math.floor((n - 1) / 6));
  const pools = [['imp', 'imp', 'brute', 'ghost', 'wisp'], ['brute', 'demon', 'tribal', 'ghost', 'gskull'], ['oskull', 'demon', 'tribal', 'gskull', 'yeti'],
    ['yeti', 'oskull', 'demon', 'dragon', 'gskull', 'elite'], ['yeti', 'dino', 'dragon', 'elite', 'demon', 'oskull']][tier];
  const wave = (k) => Array.from({ length: k }, (_, i) => [pick(pools), i % 2 ? -1 : 1, i * 25]);
  const boss = n % 5 === 0;
  const S = { id: 'torre', tower: n, name: `Torre do Véu — Andar ${n}`, look: looks[(n - 1) % looks.length], reward: null,
    music: boss ? 'boss' : pick(['street', 'forest']), length: boss ? 900 : 1500, pits: [], plats: [] };
  if (boss) {
    const b = n === 30 || (n > 30 && n % 10 === 0) ? 'soen' : G.TOWER_BOSSES[(n / 5 - 1) % G.TOWER_BOSSES.length];
    S.sections = [{ at: 260, boss: G.ENEMIES[b].title, waves: [wave(2 + tier), [[b, 1, 0]]] }];
  } else {
    S.pits = rnd() < 0.6 ? [[560 + Math.floor(rnd() * 120), 0]] : [];
    for (const P of S.pits) P[1] = P[0] + 44 + Math.floor(rnd() * 14);
    S.sections = [{ at: 120, waves: [wave(3 + tier), wave(2 + tier)] }, { at: 920, waves: [wave(3 + tier), wave(3 + tier)] }];
  }
  return S;
};

// Trilhas (notas MIDI em colcheias; 0 = pausa). Escritas à mão.
G.SONGS = {
  title: { bpm: 96, leadType: 'triangle',
    lead: [69, 0, 72, 0, 76, 0, 74, 72, 71, 0, 72, 0, 69, 0, 0, 0, 67, 0, 69, 0, 72, 0, 71, 69, 67, 0, 64, 0, 69, 0, 0, 0],
    bass: [45, 0, 45, 0, 41, 0, 41, 0, 43, 0, 43, 0, 40, 0, 40, 0],
    drum: [1, 0, 2, 0, 3, 0, 2, 0] },
  street: { bpm: 138,
    lead: [76, 0, 76, 79, 0, 76, 74, 0, 72, 0, 74, 76, 0, 0, 69, 0, 72, 0, 72, 74, 0, 72, 71, 0, 69, 0, 71, 72, 0, 0, 0, 0],
    bass: [45, 45, 57, 45, 45, 57, 45, 57, 41, 41, 53, 41, 43, 43, 55, 43],
    drum: [1, 2, 3, 2, 1, 2, 3, 2] },
  forest: { bpm: 120, leadType: 'triangle',
    lead: [74, 0, 77, 0, 81, 0, 79, 77, 76, 0, 74, 0, 72, 0, 74, 0, 77, 0, 76, 74, 72, 0, 69, 0, 70, 0, 72, 0, 74, 0, 0, 0],
    bass: [50, 0, 57, 0, 46, 0, 53, 0, 48, 0, 55, 0, 45, 0, 52, 0],
    drum: [1, 0, 2, 2, 3, 0, 2, 0] },
  boss: { bpm: 156, leadType: 'sawtooth',
    lead: [64, 0, 64, 67, 64, 0, 63, 0, 64, 0, 64, 70, 69, 0, 67, 0, 64, 0, 64, 67, 64, 0, 63, 0, 60, 0, 62, 63, 62, 0, 59, 0],
    bass: [40, 40, 52, 40, 40, 52, 40, 51, 36, 36, 48, 36, 38, 38, 50, 38],
    drum: [1, 2, 3, 2, 1, 1, 3, 2] },
  win: { bpm: 140,
    lead: [72, 76, 79, 84, 0, 79, 84, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [48, 0, 55, 0, 60, 0, 0, 0],
    drum: [1, 0, 3, 0] },
};

G.STORY = {
  intro: [
    'Hanamori, cidade das mil lanternas.',
    'Toda lua cheia, o Véu entre os mundos afina...',
    'e as Sombras Umbrais atravessam para devorar memórias.',
    'Os Guardiões de Lanterna erguem suas armas mais uma vez.',
  ],
  // fim do Capítulo 1 (fase 4)
  ending: [
    'A Carapaça do Véu cai, e o portão se fecha.',
    'Mas a voz de Sōen, o Tecelão, ecoa sob a cidade.',
    'Quatro Lanternas Elementais já foram roubadas.',
    'FIM DO CAPÍTULO 1 — Capítulo 2: O Tecelão foi liberado no mapa.',
  ],
  ending2: [
    'Vaalor, o Dragão do Véu, está livre.',
    'No horizonte, uma torre de fios negros rasga as nuvens.',
    'No topo, Sōen espera com as Lanternas roubadas.',
    'FIM DO CAPÍTULO 2 — A Torre do Véu (modo infinito) foi aberta. Sōen espera no 30º andar.',
  ],
  trueEnd: [
    'Sōen cai de joelhos. As Lanternas roubadas brilham de novo.',
    'A irmã que ele tentou trazer de volta era só uma lembrança costurada nos fios.',
    '"Yuzuha… me perdoe." Sōen desfaz o último nó, e o Véu se fecha.',
    'Hanamori acende mil lanternas pelos Guardiões.',
    'FINAL VERDADEIRO — Obrigado por jogar! A Torre continua para recordes.',
  ],
};

// Corrige saves antigos (antes do herói ocupar o centro do tabuleiro).
G.fixState = function (st) {
  for (const k of Object.keys(G.HEROES)) if (!st.heroes[k]) st.heroes[k] = { lv: 1, exp: 0 };
  st.recruited = st.recruited || {}; st.kills = st.kills || 0;
  st.stars = st.stars || {}; st.seen = st.seen || {}; st.tower = st.tower || { best: 0, ck: 1 };
  const prev = G.state; G.state = st;
  if (!G.HEROES[st.hero] || !G.heroUnlocked(st.hero)) st.hero = 'ren';
  G.state = prev;
  if (st.board[4] !== 'HERO') {
    const moved = st.board[4];
    st.board[4] = 'HERO';
    if (moved) { const free = st.board.indexOf(null); if (free >= 0) st.board[free] = moved; }
  }
  return st;
};

G.newState = function () {
  const heroes = {};
  for (const k of Object.keys(G.HEROES)) heroes[k] = { lv: 1, exp: 0 };
  return {
    hero: 'ren', heroes, gold: 0,
    owned: { chama: 1, folha: 1 },          // selo -> estrelas
    // 3x3: centro = herói; linha de cima = suportes (V, ↑V, ↓V)
    board: ['chama', 'folha', null, null, 'HERO', null, null, null, null],
    cleared: {}, best: {}, introSeen: false, finished: false, recruited: {}, kills: 0, stars: {}, seen: {}, tower: { best: 0, ck: 1 }, chapter2: false, trueEnd: false,
  };
};
