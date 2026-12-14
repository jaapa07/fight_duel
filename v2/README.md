# Ronin do Véu — Crônicas 2D (v2)

Versão **totalmente 2D** (canvas 2D, pixel-art) feita com o *Game Pixel-Art Concept Pack*.
Roda no PC e no celular. Não depende da v1 (three.js/3D), que continua como está.

## Como abrir
- **GitHub Pages**: com esta branch no `main` (ou o Pages apontado para a branch em Settings → Pages),
  a v2 fica em `https://jaapa07.github.io/fight_duel/v2/` e a v1 em `https://jaapa07.github.io/fight_duel/`.
- **No PC**: `git clone`, entrar na branch e rodar `python3 -m http.server` dentro de `v2/`, depois abrir
  `http://localhost:8000`. Abrir o `index.html` com dois cliques não funciona (o navegador bloqueia as imagens).

## Como jogar
| Ação | Teclado | Toque |
|---|---|---|
| Mover | ← → (ou A/D) | joystick esquerdo |
| Pulo / pulo duplo | Espaço | ▲ |
| Combo de 3 golpes | Z | Z |
| Lançador / rasteira / aéreo | ↑+Z / ↓+Z / Z no ar | joystick + Z |
| Especial (25 SP) | X | X |
| Meditar (cura, 40 SP) | ↓+X | joystick ↓ + X |
| Golpe máximo (100 SP) | C | C |
| Esquiva (invencível) | Shift | » |
| Esquiva perfeita (câmera lenta + contra-ataque) | Shift no último instante | » |
| Defesa / **aparar** (devolve projéteis) | segurar ↓ (no tempo certo = aparar) | joystick ↓ |
| Golpe carregado (2 níveis) | segurar Z e soltar | segurar Z |
| Correr / investida | ← ← ou → → (e Z correndo) | joystick até o fim |
| Mergulho com onda de choque | ↓+Z no ar | joystick ↓ + Z no ar |
| Assistência do parceiro | Q no meio de um golpe | ⇄ no meio de um golpe |
| Trocar herói (tag) | Q | ⇄ |
| Pausa | Esc / P | II |

## Conteúdo
- **3 heróis com troca em tempo real**: Ren (fogo, lâmina), Yuki (gelo, magia à distância), Kuro (sombra, lâminas duplas). Cada um tem combo, lançador, golpe aéreo, especial e golpe máximo próprios (Chuva de Cometas, Zero Absoluto, Dragão Sombrio). Quem está no banco regenera vida; quem entra dá um golpe de entrada.
- **Elementos**: fogo queima, sombra envenena, gelo congela.
- **7 inimigos + 3 chefes**: ninja, ronin (armadura), oni vermelho (investida), oni roxo (mago), diabrete (kamikaze voador), fantasma, kitsune (teletransporte). Chefes: Kagero (investidas e corte triplo), Umbra (teleporte e pilares sombrios telegrafados), Gorramu (ondas de choque, esmagar, invoca diabretes). Todos ganham fúria abaixo de 50% de vida.
- **Capítulo 2 — Universo do Véu** (pack Universo): fases 4–6 (Templo Dourado, Cemitério do Shogun, Céu do Dragão Lunar) com fundos de parallax próprios, **27 monstros novos** (slimes que pulam e se dividem, goblins, cogumelos-bomba, esqueletos arqueiros, zumbis, cavaleiros, fogos-fátuos, olhos arcanos, wyverns, trolls que regeneram, golens…), 3 meio-chefes e **5 chefes**: Colosso de Pedra Ancestral, Lich do Véu Eterno, Shogun Kurogane, Asmor (Demônio Alado) e o Dragão Lunar. Golpes novos de chefe: rajada de orbes, chuva de meteoros/pedras telegrafada, sopro de fogo, onda no chão, invocação.
- **Expansão (pack de assets expandido)**: **14 heróis novos jogáveis** — Akira (fogo), Hotaru (gelo), Nami (sombra), Hayate (vento, arqueiro), Raiden (raio), Hana (luz, cura), Tsubaki (espírito), Shiro (fogo-fátuo), Sakura (pétalas), Daichi (terra), Rin (sangue), Jun (dragão), Touya (alquimia, bombas) e Goro (oni). Cada um tem kit de luta (lâmina, pesado, lutador, mago, arqueiro, bombardeiro), especial e golpe máximo próprios (chuva, onda, fera, nova) e efeito elemental (crítico, roubo de vida, atordoar, queimar, ignorar armadura…).
- **Movimentos avançados (todos os heróis)**: defesa com escudo elemental; **aparar** no tempo certo atordoa quem está perto, dá SP, deixa o tempo lento e devolve projéteis; **esquiva perfeita** com câmera lenta; após aparar/esquivar, 1,5 s de **contra-ataque** (+50% de dano); **golpe carregado** em dois níveis que quebra armadura; **corrida** com **investida**; **mergulho** que cria onda de choque ao cair; **assistência**: um parceiro do banco entra, lança os inimigos para o alto e volta (recarga de 7 s).
- **Dojo do Véu**: o ouro das fases fica guardado e compra melhorias permanentes para a equipe — Vigor (+8% vida), Lâmina afiada (+6% dano), Couraça (−5% dano recebido) e Espírito desperto (+10 SP no início), 5 níveis cada.
- **Mapa do Véu**: trilha com uma bolinha por fase (cor e letra do rank conquistado, número nas liberadas, cadeado nas bloqueadas) e a Arena no fim. O fundo muda conforme a fase escolhida e um painel mostra chefe, tipos de inimigo, melhor rank/pontuação e a recompensa da fase. No celular: toque numa bolinha e toque de novo (ou em JOGAR).
- **Desafios e heróis secretos**: o jogo começa com Ren, Yuki e Kuro; os outros 14 heróis são liberados por desafios, e mais 8 desafios dão ouro. Veja tudo (com barra de progresso) em **Desafios** no título.

| Desafio | Recompensa |
|---|---|
| Concluir as fases 1, 2, 3, 4 e 6 | Akira, Hotaru, Raiden, Daichi, Goro |
| Combo de 30 / 60 golpes | Nami / Rin |
| Aparar 10 golpes · 10 esquivas perfeitas | Hayate · Shiro |
| Fase com menos de 60 de dano | Hana |
| Derrotar 300 inimigos | Tsubaki |
| Rank S numa fase | Sakura |
| 15 golpes carregados no nível máximo | Touya |
| Onda 10 da Arena | Jun |
| 20 assistências · 30 mergulhos · 5 melhorias no Dojo · 10 chefes · rank S em 4 fases · fase 7 · onda 20 · 1500 inimigos | 150 a 600 de ouro |

- **Celular deitado e em pé**: a tela é desenhada na resolução real do aparelho (texto e pixel-art nítidos). Deitado, o jogo ocupa a tela toda e os controles vão para as bordas; em pé, o placar fica em cima, o jogo no meio e controles grandes embaixo, sem tampar a luta.
- **Escolha de equipe**: no título, “Equipe” abre a grade com os 17 heróis; escolha até 3 (fica salvo).
- **Fase 7 — Lago das Lanternas**: Golem de Musgo, Gárgula, Wyvern Escarlate e o chefe **Mizuchi, Serpente do Lago**, com tartarugas de pedra no caminho. As fases 2, 3, 5, 6 e a arena ganharam os panoramas novos do pack.
- **7 fases + Arena do Véu** (ondas sem fim, chefe a cada 5 ondas, alternando 10 chefes), 3 dificuldades, rank S/A/B/C, progresso salvo no navegador.
- Juiciness: hitstop, tremor de tela, flash branco, números de dano, críticos, contador de combo, partículas, malabarismo (juggle) com quique.
- Caixas quebráveis com itens: coração, poções, estrela (dano x1,6), pergaminho (SP da equipe), gemas e baú do chefe.

## Assets
`tools/cut_v2.py` recorta o `concept_sheet.png` do pack (fundo removido por chave de cor) e gera
`assets/atlas.png` + `assets/atlas.js` (102 sprites) e `assets/bg_town.png` (panorama do topo da folha).

```
python3 tools/cut_v2.py caminho/concept_sheet.png assets
```

`tools/cut_universe.py` recorta a prancha do pack Universo (`full_universe_atlas_concept.png`) em
`assets/atlas2.png` + `assets/atlas2.js` (43 sprites, guardando só os componentes de cada desenho para
não puxar pedaços dos vizinhos) e `assets/bg_band1-3.png` (fundos de parallax).

```
python3 tools/cut_universe.py caminho/full_universe_atlas_concept.png assets
```

`tools/cut_expansion.py` recorta as duas pranchas do pack expandido (`concept_art/expanded_atlas_concept_1.png`
e `_2.png`) em `assets/atlas3.png` + `assets/atlas3.js` (47 sprites: poses dos 14 heróis, criaturas,
efeitos) e `assets/pano_*.png` (6 panoramas).

```
python3 tools/cut_expansion.py caminho/expanded_atlas_concept_1.png caminho/expanded_atlas_concept_2.png assets
```

Os 14 heróis da expansão têm **só 1 a 5 poses** cada (parado, ataque, conjuração). O resto da animação
(corrida, pulo, dano, golpes do combo) é procedural: inclinação, esmagar/esticar, balanço e um arco de
golpe na cor do elemento. Ficam jogáveis e distintos, mas menos fluidos que Ren/Yuki/Kuro. Quando vierem
folhas de animação de verdade (idle, run, jump, attack_1/2, special, cast, hurt, dodge, death — como o
`docs/ASSET_PIPELINE.md` do pack recomenda), basta trocar as caixas em `HERO_FRAMES` no recortador.

**Limitações honestas do pack**: a folha é uma arte de apresentação, não uma spritesheet técnica.
Os heróis têm ~11 quadros cada (idle x4, 3 ataques, conjuração, pulo, dano, derrota) e não têm
quadros de corrida — a corrida reaproveita o idle mais rápido. Os inimigos têm **uma pose só**; a
animação deles é procedural (balanço, inclinação, esmagar/esticar, flash). Para os outros 18 heróis
da v1 virarem 2D, é preciso arte nova no mesmo estilo.

## Áudio
Os sons de combate vêm do **Combat SFX Pack** (17 efeitos originais sintetizados, sem samples de terceiros —
ver `assets/sfx/LEIA-ME.txt`), convertidos para WAV mono 32 kHz (`ffmpeg -i x.wav -ar 32000 -ac 1 assets/sfx/x.wav`).
Seguindo o guia do pack: o corte de espada toca no movimento e o impacto só quando acerta; as variantes se
alternam com tom aleatório de 0,94–1,06; pesado no golpe final, crítico no crítico, metal em defesa/armadura,
carga e impacto mágico no especial e no golpe máximo, derrota só ao derrotar, esquiva no dash. Um compressor
no fim do mix segura os picos e o mesmo som não se empilha no mesmo instante. Se um arquivo ainda não carregou,
o jogo usa o som sintetizado antigo. Interface, moedas, pulo e o golpe máximo continuam sintetizados.

## Testes
```
cd v2 && python3 -m http.server 8765 &
node tests/smoke.js    # bot joga as fases 1–3 e a arena, procura erros de página
node tests/universo.js # bot joga as fases 4–6 (pack Universo) e a arena
node tests/mobile.js   # toque real no celular deitado e em pé (título → mapa → jogar → joystick e Z)
node tests/herois.js   # os 17 heróis: combo, lançador, especial e máximo causam dano
node tests/expansao.js # fase 7, fases 2/5 e arena com equipes da expansão
node tests/audio.js     # os 17 efeitos carregam e tocam nos golpes, impactos, esquiva, especial e derrota
node tests/movimentos.js # aparar, defesa, devolver projétil, carga, corrida, mergulho, esquiva, assistência, Dojo
```
