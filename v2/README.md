# Ronin do Véu — Crônicas 2D (v2)

Versão **totalmente 2D** (canvas 2D, pixel-art) feita com o *Game Pixel-Art Concept Pack*.
Roda no PC e no celular. Não depende da v1 (three.js); abra `v2/index.html` por um servidor HTTP.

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
- **3 fases + Arena do Véu** (ondas sem fim, chefe a cada 5 ondas), 3 dificuldades, rank S/A/B/C, progresso salvo no navegador.
- Juiciness: hitstop, tremor de tela, flash branco, números de dano, críticos, contador de combo, partículas, malabarismo (juggle) com quique.
- Caixas quebráveis com itens: coração, poções, estrela (dano x1,6), pergaminho (SP da equipe), gemas e baú do chefe.

## Assets
`tools/cut_v2.py` recorta o `concept_sheet.png` do pack (fundo removido por chave de cor) e gera
`assets/atlas.png` + `assets/atlas.js` (102 sprites) e `assets/bg_town.png` (panorama do topo da folha).

```
python3 tools/cut_v2.py caminho/concept_sheet.png assets
```

**Limitações honestas do pack**: a folha é uma arte de apresentação, não uma spritesheet técnica.
Os heróis têm ~11 quadros cada (idle x4, 3 ataques, conjuração, pulo, dano, derrota) e não têm
quadros de corrida — a corrida reaproveita o idle mais rápido. Os inimigos têm **uma pose só**; a
animação deles é procedural (balanço, inclinação, esmagar/esticar, flash). Para os outros 18 heróis
da v1 virarem 2D, é preciso arte nova no mesmo estilo.

## Testes
```
cd v2 && python3 -m http.server 8765 &
node tests/smoke.js    # bot joga as 3 fases e a arena, procura erros de página
node tests/mobile.js   # toque real em viewport de celular
```
