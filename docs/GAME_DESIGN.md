# Ronin do Véu — Documento de design

## 1. Referência de jogabilidade

A estrutura de sistemas toma como modelo os *beat 'em ups* de ação em PSP do
gênero "luta de anime" (combos curtos, técnicas especiais que sobem de nível,
suportes, transformação temporária, rank por fase e tabuleiro de bônus). Só a
**mecânica** foi usada como referência; personagens, nomes, visuais, golpes e
história são originais.

Sistemas adotados (com nomes próprios):

| Sistema de referência | Neste jogo |
|---|---|
| Combo de 3 golpes, pulo duplo, recuperação no ar | Igual (Z, X) |
| Dash horizontal e vertical | Shift; com ↑ sobe, com ↓ desce no ar |
| 4 especiais por personagem (chão ↑/neutro, ar ↑/neutro) que sobem de nível com o uso | **Técnicas** Nv1→Nv3 (15 e 40 usos) |
| 3 personagens de apoio | **Suportes** V / ↑V / ↓V com recarga, vindos da linha de cima do Tabuleiro |
| Barra de aura → modo liberado com SP infinito | **Despertar**: 10 s, SP infinito, explosão + **dragão** |
| Combo ≥ 50 deixa os inimigos lentos | Igual ("50 CORTES! TEMPO LENTO") |
| Rank por tempo, combo máximo e dano recebido | Rank D, C, B, A, S |
| Roleta de prêmios conforme o rank | Roleta de selos/lúmens/EXP |
| Tabuleiro de almas com bordas coloridas | **Tabuleiro de Selos** 3×3, herói no centro, bordas da mesma cor = +5%, pares especiais = ligações |
| Fusão para subir estrelas | **Forja** |

## 2. Heróis

| Herói | Arma | Cor da energia | Técnicas (↑C chão / C chão / ↑C ar / C ar) |
|---|---|---|---|
| Ren Akagi — Lâmina do Crepúsculo | Katana | Azul `#3ad0ff` | Corte Lunar / Onda Crescente / Espiral Lunar / Queda Crepuscular |
| Mika Sora — Leque do Vento | Leque | Verde `#7affc8` + rosa `#ff7ac0` | Redemoinho / Lâminas de Brisa / Ciclone / Pena Cortante |
| Bram Kettle — Martelo-Lanterna | Martelo | Vermelho `#ff5a1a` + ouro `#ffd040` | Erupção / Tremor / Lanterna Giratória / Meteoro |
| Aiko Hiba — Arco do Crepúsculo | Arco (ataque à distância) | Âmbar `#ffb030` | Flechas para o alto / Flecha perfurante gigante / Flechas aéreas / Mergulho |
| Tetsu Gara — Lança de Prata | Lança (alcance longo) | Laranja-fogo `#ff6a3a` | Varredura alta / Investida com estocada / Giro aéreo / Mergulho |

### Heróis desbloqueáveis

Começa só com Ren. Cada fase vencida pela primeira vez libera um aliado novo
(aparece na tela de resultado como **NOVO ALIADO**):

| Fase vencida | Herói liberado |
|---|---|
| 1 — Rua das Lanternas | Mika (leque) |
| 2 — Telhados | Aiko (arco) |
| 3 — Bosque Sussurrante | Bram (martelo) |
| 4 — Portão do Véu | Tetsu (lança) |

### Golpe em Dupla (super do parceiro)

No hub (aba Heróis): **Z** escolhe o herói principal e **X** escolhe o **parceiro**.
Durante a fase, um medidor ao lado dos suportes (retrato do parceiro com um anel) enche
batendo nos inimigos e apanhando. Cheio, aperte **F** (ou P / gatilhos LT·RT / botão 友 no
celular): o parceiro entra na tela, solta o super e some. Os inimigos ficam lentos enquanto isso.

| Parceiro | Super | O que faz |
|---|---|---|
| Ren | Corte do Dragão Azul | Atravessa a tela num avanço relâmpago e volta com uma meia-lua gigante |
| Mika | Tufão de Pétalas | Sobe girando, puxa os inimigos para o tufão e lança todos para cima |
| Bram | Martelo do Trovão | Salto enorme e martelada que racha o chão com pilares de fogo |
| Aiko | Chuva de Flechas | Atira para o céu e cai uma chuva de flechas na frente |
| Tetsu | Mil Estocadas | Investida, sequência de estocadas e golpe final que lança |

### Evolução (formas)

| Forma | Requisito | Visual | Efeito |
|---|---|---|---|
| Base | — | — | Dragão do Despertar 1,4× ESP |
| Liberação | Nível 5 | Ombreiras metálicas, arma 15% maior e brilhando | Dragão 1,9× |
| Ascensão | Nível 10 | No Despertar: asas e coroa de energia, arma brilhando forte | Dragão 2,6× |

![Técnica de Ren](img/3d_tecnica_ren.png)
![Dragão de Mika](img/3d_dragao_mika.png)
![Dragão de Bram](img/3d_dragao_bram.png)

## 3. Inimigos

| Inimigo | Modelo 3D | Comportamento |
|---|---|---|
| Diabrete | Bolota com máscara e chifres | Pula em direção ao herói, dano por contato |
| Lanterna-fantasma | Lanterna voadora com chama | Mantém distância e cospe bolas de fogo |
| Brutamontes | Humanoide grande com garra | Prepara (!) e golpeia; aguenta 3 golpes sem recuar |
| Elite | Brutamontes verde com chifres | Mais rápido, investida longa |
| Carapaça do Véu (chefe) | Quadrúpede com crânio, mandíbula, espinhos de osso e cauda | Investida, pisão (onda de espinhos), rugido (chama ajudantes), cuspe; fase 2 com 50% de vida |

![Chefe](img/3d_chefe.png)

## 4. Arte 3D

![Rostos](img/3d_rostos.png)

**Rostos:** pintados em canvas (`src/faces.js`) e aplicados numa máscara que segue o perfil
da cabeça. Cada personagem tem um atlas com 5 expressões trocadas em tempo real: normal,
piscar (a cada ~3 s), raiva (atacando), dor (apanhando) e grito (Despertar). Olhos grandes
com íris em degradê, pupila e dois brilhos, cílio grosso com ponta, sobrancelhas que mudam
com a emoção. Bram e os inimigos têm cicatrizes com pontos de sutura.

**Armas:** katana com lâmina curva extrudada, tsuba octogonal e cabo amarrado, fio que brilha
(bloom) na cor do herói; leque com 9 varetas, tecido pintado e borda luminosa; martelo com
cabeça de aço octogonal, anéis dourados, faixa de runas acesas, núcleo-lanterna e 4 raios
que se refazem a cada poucos quadros (mais fortes ao atacar e no Despertar).


Todos os modelos são montados em código (`src/models.js`) com primitivas do
three.js: material *toon* com degradê de 3 tons, contorno por casco invertido e
uma hierarquia de juntas (quadril → tronco → pescoço/cabeça, ombro → cotovelo →
mão, coxa → joelho). As animações são poses-chave escritas à mão e interpoladas
(`G.POSES`): parado, correr, pulo, queda, 3 golpes do combo, golpe aéreo,
técnicas, dash, dano, nocaute, chamar suporte, Despertar e vitória.

Efeitos (`src/vfx.js`): partículas com textura gerada em canvas (fumaça em
mistura normal; brilho, faíscas e brasas em mistura aditiva), arcos de corte em
anel com degradê, fita de rastro da arma por shader, anéis de choque, pilares,
espinhos de pedra e o dragão (44 segmentos seguindo uma curva senoidal em 3D,
cabeça com chifres e bigodes, luz própria e rastro de fumaça).

### Modelos KayKit (integrados)

![KayKit no Bosque](img/kaykit_bosque.png)

Os pacotes CC0 **KayKit Skeletons 1.1** e **KayKit Forest Nature Pack 1.0** (Kay Lousberg)
estão no jogo:

- `tools/pack_models.mjs` junta os arquivos glTF em um GLB por personagem, um por arquivo de
  animação (Rig_Medium General / MovementBasic), um de armas e um de natureza, e gera
  `assets/models.js` em base64 (abre em `file://`, sem servidor).
- `src/kaykit.js` carrega com `GLTFLoader`, troca os materiais para *toon* com contorno
  (o contorno dos esqueletos acompanha os ossos), clona cada inimigo com `SkeletonUtils` e toca
  as animações com `AnimationMixer`.
- Inimigos: Diabrete → Esqueleto Lacaio (espada), Lanterna → Esqueleto Mago (cajado com orbe),
  Brutamontes → Esqueleto Guerreiro (machado e escudo), Elite → Esqueleto Ladino (duas lâminas).
  Aparecem saindo do chão (*Spawn_Ground*), apanham (*Hit*) e caem (*Death*).
- A versão grátis não tem animações de ataque; os golpes são feitos girando os ossos
  (braço, peito) por código em cima da animação. O pacote *KayKit Character Animations*
  traria golpes prontos.
- Cenários: árvores, arbustos, pedras e grama espalhados de forma fixa (mesmo layout
  sempre), com tons diferentes por fase.

### Monstros Quaternius (integrados)

![Monstros no Portão](img/monstros_portao.png)

Do pacote CC0 **Ultimate Monsters** (Quaternius) entraram 8 monstros, cada um num GLB com só as
animações usadas e malha quantizada (`tools/pack_monsters.mjs`). Reaproveitam as IAs existentes
(`ai` em `G.ENEMIES`):

| Tipo | Modelo | IA | Notas |
|---|---|---|---|
| demon | Demon | brutamontes + investida | tridente (*Weapon*) |
| oskull | Orc_Skull | brutamontes | aguenta 3 golpes |
| tribal | Tribal | brutamontes + investida | lança |
| yeti | Yeti | brutamontes | pesado, soco, aguenta 5 golpes |
| dino | Dino | mini-chefe | rápido, investida longa |
| ghost / gskull | Ghost / Ghost_Skull | voador que atira | |
| dragon | Dragon | voador | bola de fogo maior |

Animações por estado da IA: Idle/Walk/Run, golpe (*Weapon*, *Punch* ou *Headbutt*) no ataque,
*HitReact* ao apanhar e *Death* ao morrer. Ao aparecer, sobem do chão com poeira; no preparo do
golpe inclinam para trás, tremem e soltam fumaça na cor dos olhos.

## 5. Fases

### Terreno: buracos e plataformas

![Telhados](img/terreno_telhado.png)

Cada fase define `pits: [[x0, x1]]` e `plats: [[x0, x1, altura]]` em `G.STAGES`, sempre nos trechos
de travessia entre as arenas (os inimigos nunca chegam lá). Buracos têm 50–60 de largura (um pulo
duplo sempre passa); plataformas ficam a 26–70 de altura (as mais altas pedem pulo duplo).

- Física (`Player.update`): `scene.supportY(x, yAnterior)` devolve o apoio mais alto abaixo do
  herói: plataforma (só por cima, de mão única), chão, ou `Infinity` sobre buraco. Dentro do buraco
  as paredes seguram o herói; abaixo de 70 da borda ele cai (`fallOut`): perde 8% do HP (nunca
  morre por queda), volta para o último ponto seguro no chão e fica invencível 1,5 s.
- ↓ + pulo em cima de plataforma: desce atravessando.
- Visual (`render3d`): a faixa da frente do chão é cortada; cada fenda tem paredes de pedra, borda
  clara, fundo escuro e brilho na cor da fase. Plataformas: laje com borda clara e dois pilares.
  Cercas, beirada do telhado e plantas do KayKit não ficam sobre os buracos.


1. **Rua das Lanternas** — casas com janelas acesas, postes com luz.
2. **Telhados** — corrida sobre os telhados, borda em primeiro plano.
3. **Bosque** — árvores em três camadas de profundidade.
4. **Portão do Véu** — portais roxos e cristais flutuantes; chefe.

![Combate](img/3d_combate.png)
