# Ronin do Véu — o que melhorar (visão de engenharia de jogos)

Prioridade = impacto no jogador ÷ esforço. ★★★ = fazer primeiro.

## 1. Sensação de combate (o que mais segura um jogador de ação)
| Ideia | Por quê | Esforço | Prioridade |
|---|---|---|---|
| **Esquiva perfeita / contra-ataque**: dash no último instante antes do golpe → câmera lenta 0,5 s e contra-golpe garantido | Dá ao jogador habilidoso uma recompensa; vira o "momento de highlight" | médio | ★★★ |
| **Cancelamentos**: golpe → dash, golpe → pulo, combo → técnica em janelas definidas | Combos criativos; tira a sensação de "travado na animação" | médio | ★★★ |
| **Hitstop por peso do golpe** (leve 2, pesado 6, finalizador 10 quadros) + tremor de câmera direcional | Hoje todo acerto tem quase o mesmo peso | baixo | ★★★ |
| Barra de **quebra (stagger)** nos chefes: encher a barra deixa o chefe atordoado 3 s com dano ×1,5 | Transforma luta de chefe em leitura e pressão, não só esquiva | médio | ★★ |
| Invencibilidade no dash visível (rastro) | Clareza | baixo | ★★ |

## 2. Camada de estratégia (escolhas antes da fase)
| Ideia | Por quê | Esforço | Prioridade |
|---|---|---|---|
| **Fraquezas elementais por fase/chefe** (Hyōga fraco a fogo, Vaalor fraco a gelo…) mostradas no mapa | Os 21 heróis e 9 elementos passam a importar na escolha da dupla | baixo | ★★★ |
| **Árvore de talentos por herói** (3 ramos: Ataque / Técnica / Dupla, 1 ponto por nível) | Dá identidade de build e motivo para upar heróis diferentes | médio | ★★ |
| **Elos de dupla** (cenas curtas desbloqueadas lutando junto, como "supports"): nível de elo aumenta a sinergia | Usa as 420 duplas como conteúdo de história e progressão | médio | ★★ |
| Inimigos com **papéis**: escudeiro (só apanha por trás/de cima), curandeiro, bombardeiro, invocador | Força prioridade de alvo e uso dos golpes direcionais | médio | ★★ |

## 3. Torre como roguelite (rejogabilidade infinita)
| Ideia | Por quê | Esforço | Prioridade |
|---|---|---|---|
| **Bênçãos a cada andar**: escolher 1 de 3 (ex.: "golpes de fogo explodem", "+1 pulo", "parceiro entra a cada 20 s") | Cada subida fica diferente (estilo Hades); a Torre deixa de ser só "mais vida" | médio | ★★★ |
| **Maldições opcionais** por mais recompensa | Risco × recompensa para jogador bom | baixo | ★★ |
| **Desafio diário** com semente fixa e placar local | Motivo para abrir o jogo todo dia | baixo | ★★ |

## 4. Chefes
- Transição de fase com mini-cena (câmera, fala, arena muda: lava sobe no Ninho, chão escorrega no Pico).
- Ponto fraco visível (cristal no escudo de Garrak, grimório de Morvath) que abre a barra de quebra.
- **Boss Rush** depois do final verdadeiro.

## 5. Progressão e UX
- Diário de missões / conquistas com dicas de como liberar cada herói (já existe a regra, falta a tela).
- Remapear teclas; opção "combo automático" no celular; vibração no toque ao acertar.
- Modo daltônico para os ícones de elemento; tamanho dos números de dano ajustável.
- Tutorial jogável de 2 minutos ensinando ↑Z / ↓Z / dash / dupla (hoje é texto).
- **Visuais desbloqueáveis** (cores de armadura, cabelo) como recompensa de estrelas: custo baixo, muito querido por quem joga RPG.

## 6. Técnico (escala e qualidade)
- **Pool de objetos** para efeitos e inimigos (menos lixo de memória = sem engasgos no celular).
- Fundir geometrias estáticas do cenário e usar instâncias nas árvores/pedras (menos draw calls).
- Contorno (outline) desligado nos níveis de qualidade baixa do celular.
- Versão no save + exportar/importar progresso por código (troca de aparelho).
- Dados (heróis, inimigos, fases) em JSON separado → balanceamento sem mexer no código.
- QA automático já existe (`tests/qa.js`): rodar no GitHub Actions a cada push.

## 7. Conteúdo futuro
- Capítulo 3 em **Yomihara** (mundo invertido, gravidade alterada em trechos).
- **Yuzuha** jogável; **Gekkō** sem máscara como chefe/aliado.
- **Co-op local para 2 jogadores** (o parceiro controlado pelo 2º jogador) — grande diferencial para brawler indie.
- Novo Jogo+ com inimigos remixados.

## Ordem sugerida para as próximas rodadas
1. Fraquezas elementais + hitstop por peso + cancelamentos (rápido, muda a sensação do jogo).
2. Esquiva perfeita + barra de quebra dos chefes.
3. Bênçãos da Torre (roguelite) + desafio diário.
4. Árvore de talentos + elos de dupla.
5. Visuais desbloqueáveis, co-op local, Capítulo 3.
