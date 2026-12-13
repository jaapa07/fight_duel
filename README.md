# Ronin do Véu (fight_duel)

Jogo de ação/luta em 3D (three.js) com progressão ao estilo *beat 'em up* de mangá:
combos, técnicas que evoluem com o uso, suportes, Despertar com dragão e
transformações por nível. Personagens, nomes, cenários e história são **originais**.

![Inimigos](docs/img/3d_inimigos.png)

![Celular](docs/img/celular.png)

## v2 — Crônicas 2D (pixel-art)
Versão totalmente 2D feita com o pack pixel-art: veja [`v2/README.md`](v2/README.md).

![v2](docs/img/v2_s2_5400.png)

## Como jogar

**PC / Mac:** abra `index.html` direto no navegador (funciona em `file://`, sem servidor e sem build).

**Jogar online (PC e celular):** https://jaapa07.github.io/fight_duel/ (GitHub Pages).

**Celular (iPhone / Android):** abra o link acima. Dá para instalar como app ("Adicionar à tela inicial"): abre em tela cheia,
na horizontal, e funciona offline depois da primeira vez. No celular aparecem controles de toque:
analógico à esquerda; ataque ⚔, pulo ⤒, técnica ✦, dash », suporte ❖, Despertar 龍 e Golpe em Dupla 友 à direita.
Se não aparecerem, toque na tela uma vez ou abra com `?touch=1`.

A qualidade gráfica se ajusta sozinha pelo FPS (alta → média → baixa). Para forçar: `index.html?q=baixa`.

| Ação | Teclado | Controle |
|---|---|---|
| Mover / mirar técnica | Setas ou WASD | Analógico / D-pad |
| Ataque (combo de 3) | Z ou J | X |
| ↑ + ataque: lançador (joga para cima) · ↓ + ataque: rasteira | ↑/↓ + Z | ↑/↓ + X |
| No ar: ↑ + ataque corte alto · ↓ + ataque golpe meteoro | ↑/↓ + Z no ar | ↑/↓ + X no ar |
| Pulo (duplo) | X ou K | A |
| Descer da plataforma | ↓ + pulo | ↓ + A |
| Técnica (↑C, C, no ar ↑C, C) | C ou L | Y |
| Suporte (V, ↑V, ↓V) | V ou I | RB |
| Dash (↑ e ↓ no ar também) | Shift ou U | B |
| Despertar (aura cheia) | Espaço ou O | LB |
| Golpe em Dupla (medidor do parceiro cheio) | F ou P | LT / RT (gatilhos) |
| Hub, aba Heróis: principal / parceiro | Z / X | X / A |
| Confirmar / Pausa | Enter / Esc | Start |
| Trocar aba no hub | Q / E | — |

## O que tem

- **21 heróis com elementos e sinergia de dupla**: 9 elementos (fogo, gelo, raio, vento, terra, água,
  luz, sombra, veneno). Cada golpe pode queimar, envenenar, paralisar, deixar lento ou curar. A dupla
  (herói + parceiro) ganha uma **sinergia** pela combinação dos elementos (ex.: Fogo + Vento = Tornado de
  Brasas, ATK +12%; Gelo + Raio = Supercondutor, Crítico +8%; mesmo elemento = Ressonância). 11 novos:
  Akira (manoplas de raio), Hotaru (leque de fogo), Nami (lança d'água), Hayate (arco de vento), Kuro
  (adagas venenosas), Hana (cajado de luz que cura), Daichi (martelo de terra), Tsubaki (foice de fogo),
  Sakura (katana de vento), Jun (cajado de raio que salta entre inimigos) e Touya (**espada de gelo** 3D).
- **Golpes direcionais**: ↑ + ataque lança o inimigo para o alto, ↓ + ataque é uma rasteira; no ar,
  ↑ + ataque corta para cima e ↓ + ataque desce como meteoro e solta uma onda ao tocar o chão.
  Arqueiros e magos atiram na diagonal.
- **Cabelo cheio que balança** com a corrida, e boca anime com expressões (sorriso, grito, dentes cerrados).
- **10 heróis originais para conquistar e upar**: começa com Ren (katana). Vencer fases libera Mika (leque),
  Aiko (arco), Bram (martelo) e Tetsu (lança); conquistas liberam Kaito (adagas: rank A na Fase 1),
  Yuki (cajado de gelo: 250 abates), Goro (manoplas: recrutar por 1500 Lúmens), Rin (foice: rank S)
  e Haru (espada e escudo: somar 25 níveis). Cada um tem nível próprio e o parceiro ganha metade da EXP.
- **Poderes diferentes para cada herói**: passiva própria (flechas, gelo que deixa lento, socos com
  onda de choque, foice que acerta atrás e rouba vida, escudo que segura golpes, dash que corta...),
  4 técnicas próprias e um super de dupla próprio.
- **Rostos anime**: olhos grandes com brilhos e cílios em alta resolução; a cabeça vira para a câmera.
- **Golpe em Dupla**: escolha um parceiro no hub. O medidor enche batendo e apanhando; cheio, aperte F
  (ou 友 no celular) e o parceiro entra para soltar o super dele (Chuva de Flechas, Mil Estocadas,
  Martelo do Trovão, Tufão de Pétalas, Corte do Dragão Azul, Era do Gelo, Eclipse Carmesim...).
- **Heróis em 3D estilo anime**: rosto desenhado com 5 expressões (normal, piscar, raiva,
  dor, grito), cabelo em mechas espetadas, roupas (casaco, quimono, colete), cachecol e
  rabo de cavalo com física. Cores de energia: Ren (azul), Mika (verde/rosa), Bram (fogo), Aiko (âmbar), Tetsu (laranja).
- **Armas detalhadas**: katana curva com fio luminoso, leque de guerra pintado com borda
  brilhante, martelo com runas acesas, núcleo-lanterna e **raios elétricos animados**.
- **Esqueletos KayKit animados** (CC0): os inimigos agora são esqueletos com animações de
  verdade (andar, correr, apanhar, morrer e **sair do chão** ao aparecer). Golpes são animados
  por código por cima da animação. Cenários com árvores, arbustos, pedras e grama do
  *KayKit Forest Nature Pack*. Se os modelos não carregarem, o jogo usa os modelos próprios.
- **Monstros animados (Quaternius, CC0)**: demônio, orc-caveira, tribal, yeti, dino (mini-chefe),
  fantasma, fantasma-caveira e dragãozinho, com animações próprias de andar, correr, golpe com
  arma, soco, cabeçada, dano e morte. Espalhados pelas 4 fases junto com os esqueletos.
- **Inimigos com personalidade** (modelos próprios, usados sem KayKit): diabrete com asas de morcego e cicatriz em X, lanterna de
  papel com rosto costurado, oni com chifres, presas, cortes no rosto e clava de cravos,
  chefe blindado com crânio cortado, cristais brilhantes e olhos em brasa.
- **Visual three.js**: bloom (brilho), sombras em tempo real, antisserrilhado, correção de cor,
  vinheta, pétalas/vaga-lumes/brasas por fase, névoa baixa e halo da lua.
- **Efeitos 3D**: fumaça, faíscas, brasas, arcos de corte coloridos, rastro da arma,
  ondas de choque, pilares de energia, espinhos de pedra, onda d'água, chuva de estrelas.
- **Despertar com golpe máximo próprio** (aura cheia → 10 s de poder): cada herói tem um golpe com
  forma, movimento e efeito diferentes — Ren: Dragão Azul · Mika: Tufão de Pétalas (anda e puxa) ·
  Bram: Martelo Titânico (cai do céu) · Aiko: Chuva Celeste de flechas · Tetsu: Lança do Cometa ·
  Kaito: Dança das Sombras (cortes em X em todos) · Yuki: Geleira Eterna · Goro: Punho do Vulcão (sai
  do chão) · Rin: Lua Sangrenta (rouba vida) · Haru: Domo da Aurora (cura e escudo) · Akira: Mil
  Trovões · Hotaru: Fênix · Nami: Fúria do Oceano (onda) · Hayate: Olho do Furacão (suga) · Kuro: Ninho
  de Víboras (envenena) · Hana: Lótus Sagrada (cura) · Daichi: Fúria da Montanha · Tsubaki: Jardim de
  Chamas · Sakura: Mil Pétalas · Jun: Tempestade Final (raios em cadeia) · Touya: Zero Absoluto
  (congela e estilhaça). Os 11 heróis de elemento usam esse golpe também como super de dupla.

  ![Golpes máximos](docs/img/golpes_maximos.png)
- **Evolução**: Base → *Liberação* (nível 5, ombreiras e arma maior/brilhante) →
  *Ascensão* (nível 10, asas e coroa de energia no Despertar, dragão mais forte).
- **Terreno com buracos e plataformas** nos trechos entre as arenas: fendas no chão (vãos entre
  os telhados na fase 2) com brilho no fundo, plataformas de mão única para subir (↓ + pulo desce).
  Cair no buraco tira 8% da vida e volta para a beirada.
- **8 fases em 2 capítulos + Torre infinita**. Capítulo 1: Rua das Lanternas, Telhados, Bosque, Portão do
  Véu (chefe Carapaça do Véu). Capítulo 2: **Catacumbas do Templo** (Garrak, o Rei Ossudo — esqueleto
  gigante com escudo de cravos), **Pico Hyōzan** (Hyōga, o Yeti Ancestral), **Biblioteca Afundada**
  (Morvath, o Lich, que flutua e teleporta) e **Ninho do Dragão do Véu** (Vaalor, dragão voador).
  Cada chefe tem fala de entrada/derrota, 2ª fase abaixo de 50% de vida e golpes próprios (pisão,
  investida, salto, chuva de pedras, pilares, rajadas, teleporte, giro, sopro, mergulho, invocação).
- **Torre do Véu** (depois do Capítulo 2): andares gerados, chefe a cada 5, a vida passa de um andar
  para o outro, ponto de controle a cada chefe. **Sōen, o Tecelão do Véu**, espera no 30º andar
  (final verdadeiro); depois disso a Torre segue para recordes.
- **3 dificuldades** (Normal, Difícil, Pesadelo) e **5 missões por fase e dificuldade** (vencer, não cair,
  combo de 40, rank A/S, terminar com metade da vida) = 120 estrelas. Estrelas, a Torre e o Pesadelo
  liberam heróis (Tsubaki 30★, Sakura 60★, Jun andar 15, Kuro: Catacumbas no Difícil, Touya: Pico Hyōzan).
- **História com diálogos** antes e depois de cada fase, retrato de quem fala e vilão com rosto —
  veja [docs/HISTORIA.md](docs/HISTORIA.md).
- **Heróis fortes e com armadura**: corpo em V (ombros largos, trapézio, deltoide e bíceps, cabeça
  menor) e 4 tipos de armadura — **samurai** (couraça laqueada *dō* com peitoral esculpido, ombreiras
  *sode* em 3 placas, saia de placas *kusazuri*, braçadeiras, caneleiras e placa na testa: Ren, Tetsu,
  Touya, Daichi, Sakura, Tsubaki), **placas** (ombreiras enormes, manoplas, peitoral de aço: Haru,
  Akira, Bram, Goro de peito nu musculoso), **leve** (correias de couro em X, ombreira de laca: Kaito,
  Kuro, Aiko, Hayate, Rin, Jun, Nami) e **manto de mago** (gola de metal, joia, ombreiras: Mika, Yuki,
  Hana, Hotaru).
- **Fraqueza elemental dos chefes** (mostrada no mapa): Garrak/Terra, Hyōga/Fogo, Morvath/Luz,
  Vaalor/Gelo, Sōen/Luz → dano ×1,5. Escolher a dupla certa vira estratégia.
- **Impacto pelo peso do golpe**: golpe leve congela 2 quadros, pesado 5–7, golpe final em chefe 10+.
- **Voadores ao alcance**: o combo no chão acerta inimigos que voam baixo; os que voam alto pedem
  pulo ou ↑ + ataque.
- Rank D–S por fase, roleta de prêmios, Tabuleiro de Selos 3×3 com ligações por cor,
  Forja de estrelas, EXP e níveis. Salvo automaticamente no navegador.

Detalhes de design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md). Próximos passos: [docs/ROADMAP.md](docs/ROADMAP.md).

![Heróis com armadura](docs/img/herois_armadura.png)

### Quanto tempo de jogo
Capítulos 1 e 2 no Normal: ~1h30. Difícil e Pesadelo nas 8 fases: +3h. Todas as 120 estrelas: +2–3h.
Torre até o 30º andar (final verdadeiro): +2–3h. Recrutar e upar os 21 heróis: +2h. **Total: 10–12 h**
para completar tudo, e a Torre continua sem fim depois disso.

### Teste de QA
`node tests/qa.js` (precisa do Playwright) roda o jogo num navegador real, passo a passo: carga, dados
dos 21 heróis, 13 golpes de cada herói, as 8 fases jogadas por um robô do começo ao resultado, andares
1, 5 e 30 da Torre, missões/dificuldades/final verdadeiro, todas as cenas de história, hub e celular.
Relatório em `tests/qa-out/qa-report.md`. Opções: `--heroes=ren,goro`, `--no-frames`, `QA_STAGE=4`.

## Estrutura

```
index.html            canvas 3D (WebGL) + canvas 2D da HUD por cima
vendor/three.bundle.js three.js r160 + pós-processamento (EffectComposer, UnrealBloom, Output)
manifest.webmanifest, sw.js, icons/   app instalável/offline
src/core.js           laço, entrada, áudio, salvamento, utilitários de texto
src/platform.js       celular x PC, qualidade automática, PWA
src/touch.js          controles de toque
src/faces.js          rostos anime pintados em canvas (expressões)
src/ambient.js        partículas de atmosfera, névoa, halo
src/data.js           heróis, selos, ligações, inimigos, fases, história
src/entities.js       lógica do jogador, inimigos, chefe, projéteis (plano 2D)
src/render3d.js       cena, câmera e cenários 3D
src/models.js         modelos 3D dos personagens + poses
src/vfx.js            partículas, fumaça, cortes, rastros, dragões
src/techs.js          técnicas e passivas próprias de cada herói
src/partner.js        Golpe em Dupla: o parceiro entra e solta o super
src/ults.js           golpes máximos únicos de cada herói (Despertar e super de dupla)
src/kaykit.js         carrega os modelos KayKit (GLB), animações, esqueletos e cenário
assets/models.js      modelos GLB embutidos em base64 (gerado por tools/pack_models.mjs)
src/actors3d.js       liga a lógica aos modelos 3D e efeitos
src/bosses.js         chefes do Capítulo 2 e da Torre (modelos KayKit/Quaternius gigantes)
src/scenes.js         título, história, hub, fase, resultado
tests/qa.js           teste completo de QA (Playwright)
tools/                geradores dos sprites/retratos/texturas (Python + Pillow)
assets/               imagens geradas (retratos, ícones, texturas de cenário)
```

Para regenerar as imagens: `python3 tools/build_assets.py`.

Para reempacotar os modelos 3D:
`npm i @gltf-transform/core@4 @gltf-transform/functions@4` e
`node tools/pack_models.mjs <pasta KayKit_Skeletons> <pasta KayKit_Forest_Nature_Pack>` e
`node tools/pack_monsters.mjs <pasta com os .gltf do Ultimate Monsters>` (precisa também de
`@gltf-transform/extensions@4`).

## Créditos

- Modelos 3D de esqueletos e natureza: **KayKit** por Kay Lousberg, www.kaylousberg.com
  (CC0, licenças em `assets/models/`).
- Monstros: **Ultimate Monsters** por Quaternius, quaternius.com (CC0).
- Espada de gelo (Touya): modelo **Ice Sword** por veransi7 (`assets/models/w_icesword.glb`,
  otimizado). Confirmar a licença do autor antes de distribuir.
- three.js (MIT), licença em `vendor/THREE_LICENSE`.
