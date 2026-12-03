# Ronin do Véu (fight_duel)

Jogo de ação/luta em 3D (three.js) com progressão ao estilo *beat 'em up* de mangá:
combos, técnicas que evoluem com o uso, suportes, Despertar com dragão e
transformações por nível. Personagens, nomes, cenários e história são **originais**.

![Inimigos](docs/img/3d_inimigos.png)

![Celular](docs/img/celular.png)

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
- **Despertar**: aura cheia → poder infinito por 10 s, explosão e um **dragão de energia**
  na cor do herói que atravessa a tela causando dano.
- **Evolução**: Base → *Liberação* (nível 5, ombreiras e arma maior/brilhante) →
  *Ascensão* (nível 10, asas e coroa de energia no Despertar, dragão mais forte).
- **Terreno com buracos e plataformas** nos trechos entre as arenas: fendas no chão (vãos entre
  os telhados na fase 2) com brilho no fundo, plataformas de mão única para subir (↓ + pulo desce).
  Cair no buraco tira 8% da vida e volta para a beirada.
- 4 fases (Rua das Lanternas, Telhados, Bosque, Portão do Véu) com ondas e chefe 3D
  (Carapaça do Véu) com 2 fases de luta.
- Rank D–S por fase, roleta de prêmios, Tabuleiro de Selos 3×3 com ligações por cor,
  Forja de estrelas, EXP e níveis. Salvo automaticamente no navegador.

Detalhes de design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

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
src/kaykit.js         carrega os modelos KayKit (GLB), animações, esqueletos e cenário
assets/models.js      modelos GLB embutidos em base64 (gerado por tools/pack_models.mjs)
src/actors3d.js       liga a lógica aos modelos 3D e efeitos
src/scenes.js         título, história, hub, fase, resultado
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
