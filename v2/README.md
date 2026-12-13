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
| Trocar herói (tag) | Q | ⇄ |
| Pausa | Esc / P | II |

## Conteúdo
- **3 heróis com troca em tempo real**: Ren (fogo, lâmina), Yuki (gelo, magia à distância), Kuro (sombra, lâminas duplas). Cada um tem combo, lançador, golpe aéreo, especial e golpe máximo próprios (Chuva de Cometas, Zero Absoluto, Dragão Sombrio). Quem está no banco regenera vida; quem entra dá um golpe de entrada.
- **Elementos**: fogo queima, sombra envenena, gelo congela.
- **7 inimigos + 3 chefes**: ninja, ronin (armadura), oni vermelho (investida), oni roxo (mago), diabrete (kamikaze voador), fantasma, kitsune (teletransporte). Chefes: Kagero (investidas e corte triplo), Umbra (teleporte e pilares sombrios telegrafados), Gorramu (ondas de choque, esmagar, invoca diabretes). Todos ganham fúria abaixo de 50% de vida.
- **Capítulo 2 — Universo do Véu** (pack Universo): fases 4–6 (Templo Dourado, Cemitério do Shogun, Céu do Dragão Lunar) com fundos de parallax próprios, **27 monstros novos** (slimes que pulam e se dividem, goblins, cogumelos-bomba, esqueletos arqueiros, zumbis, cavaleiros, fogos-fátuos, olhos arcanos, wyverns, trolls que regeneram, golens…), 3 meio-chefes e **5 chefes**: Colosso de Pedra Ancestral, Lich do Véu Eterno, Shogun Kurogane, Asmor (Demônio Alado) e o Dragão Lunar. Golpes novos de chefe: rajada de orbes, chuva de meteoros/pedras telegrafada, sopro de fogo, onda no chão, invocação.
- **6 fases + Arena do Véu** (ondas sem fim, chefe a cada 5 ondas, alternando os 8 chefes), 3 dificuldades, rank S/A/B/C, progresso salvo no navegador.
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

Do pack Universo, os **12 heróis ainda não entraram como jogáveis**: cada um é um desenho único de ~55 px
sem quadros de ataque, pulo ou dano — ficariam bem piores que Ren/Yuki/Kuro. Assim que vierem as folhas
de animação (idle, run, jump, attack_1/2, special, cast, hurt, dodge, death, como o README do pack pede),
basta acrescentar a linha no recortador e a ficha em `HEROES` no `src/game.js`.

**Limitações honestas do pack**: a folha é uma arte de apresentação, não uma spritesheet técnica.
Os heróis têm ~11 quadros cada (idle x4, 3 ataques, conjuração, pulo, dano, derrota) e não têm
quadros de corrida — a corrida reaproveita o idle mais rápido. Os inimigos têm **uma pose só**; a
animação deles é procedural (balanço, inclinação, esmagar/esticar, flash). Para os outros 18 heróis
da v1 virarem 2D, é preciso arte nova no mesmo estilo.

## Testes
```
cd v2 && python3 -m http.server 8765 &
node tests/smoke.js    # bot joga as fases 1–3 e a arena, procura erros de página
node tests/universo.js # bot joga as fases 4–6 (pack Universo) e a arena
node tests/mobile.js   # toque real em viewport de celular
```
