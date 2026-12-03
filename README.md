# Ronin do Véu (fight_duel)

Jogo de ação/luta em 3D (three.js) com progressão ao estilo *beat 'em up* de mangá:
combos, técnicas que evoluem com o uso, suportes, Despertar com dragão e
transformações por nível. Personagens, nomes, cenários e história são **originais**.

![Dragão de Ren](docs/img/3d_dragao_ren.png)

## Como jogar

Abra `index.html` direto no navegador (funciona em `file://`, sem servidor e sem build).

| Ação | Teclado | Controle |
|---|---|---|
| Mover / mirar técnica | Setas ou WASD | Analógico / D-pad |
| Ataque (combo de 3) | Z ou J | A/X |
| Pulo (duplo) | X ou K | B |
| Técnica (↑C, C, no ar ↑C, C) | C ou L | Y |
| Suporte (V, ↑V, ↓V) | V ou I | LB |
| Dash (↑ e ↓ no ar também) | Shift ou U | RB |
| Despertar (aura cheia) | Espaço ou O | RT |
| Confirmar / Pausa | Enter / Esc | Start |
| Trocar aba no hub | Q / E | LT / RT |

## O que tem

- **3 heróis em 3D** com esqueleto, poses animadas, contorno toon, cachecol com física
  e cores de energia próprias: Ren (azul), Mika (verde/rosa), Bram (vermelho/fogo).
- **Efeitos 3D**: fumaça, faíscas, brasas, arcos de corte coloridos, rastro da arma,
  ondas de choque, pilares de energia, espinhos de pedra, onda d'água, chuva de estrelas.
- **Despertar**: aura cheia → poder infinito por 10 s, explosão e um **dragão de energia**
  na cor do herói que atravessa a tela causando dano.
- **Evolução**: Base → *Liberação* (nível 5, ombreiras e arma maior/brilhante) →
  *Ascensão* (nível 10, asas e coroa de energia no Despertar, dragão mais forte).
- 4 fases (Rua das Lanternas, Telhados, Bosque, Portão do Véu) com ondas e chefe 3D
  (Carapaça do Véu) com 2 fases de luta.
- Rank D–S por fase, roleta de prêmios, Tabuleiro de Selos 3×3 com ligações por cor,
  Forja de estrelas, EXP e níveis. Salvo automaticamente no navegador.

Detalhes de design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## Estrutura

```
index.html            canvas 3D (WebGL) + canvas 2D da HUD por cima
vendor/three.min.js   three.js r149 (licença MIT em vendor/THREE_LICENSE)
src/core.js           laço, entrada, áudio, salvamento, utilitários de texto
src/data.js           heróis, selos, ligações, inimigos, fases, história
src/entities.js       lógica do jogador, inimigos, chefe, projéteis (plano 2D)
src/render3d.js       cena, câmera e cenários 3D
src/models.js         modelos 3D dos personagens + poses
src/vfx.js            partículas, fumaça, cortes, rastros, dragões
src/actors3d.js       liga a lógica aos modelos 3D e efeitos
src/scenes.js         título, história, hub, fase, resultado
tools/                geradores dos sprites/retratos/texturas (Python + Pillow)
assets/               imagens geradas (retratos, ícones, texturas de cenário)
```

Para regenerar as imagens: `python3 tools/build_assets.py`.
