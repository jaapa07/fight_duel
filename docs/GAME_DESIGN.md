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
| Tetsu Gara — Lança de Prata | Lança (alcance longo) | Laranja-fogo `#ff6a3a` | Lança Giratória / Investida do Dragão / Hélice de Prata / Estocada Celeste |
| Kaito Kage — Adagas da Sombra | Adagas gêmeas | Violeta `#9a5aff` | Ascensão Sombria / Leque de Kunais / Passo Fantasma / Lua Negra |
| Yuki Shimo — Cajado da Geada | Cajado de gelo (à distância) | Azul-gelo `#6ad8ff` | Pilar de Gelo / Lança Glacial / Nevasca / Cometa de Gelo |
| Goro Iwa — Punhos de Pedra | Manoplas | Laranja `#ff8a2a` | Gancho Vulcânico / Punho Sísmico / Chuva de Socos / Queda de Rocha |
| Rin Tsukuyo — Foice da Lua | Foice | Magenta `#ff5ad8` | Lua Crescente / Ceifa Fantasma / Roda Lunar / Ceifa Final |
| Haru Hikari — Espada da Aurora | Espada e escudo | Dourado `#ffe060` | Escudo Ascendente / Lâmina da Aurora / Cruz de Luz / Julgamento |

### Passivas (o jeito de lutar de cada um)

| Herói | Passiva |
|---|---|
| Ren | Dash longo e esquiva no ar |
| Mika | Plana segurando o pulo |
| Bram | Não recua durante o golpe final |
| Aiko | Ataque básico são flechas (o 3º golpe solta três) |
| Tetsu | Maior alcance do jogo, dash no ar |
| Kaito | Golpes 60% mais rápidos; o dash atravessa os inimigos cortando |
| Yuki | Ataque básico são esferas de gelo que deixam os inimigos lentos; plana |
| Goro | Socos pesados, não recua; o 3º soco solta uma onda de choque no chão |
| Rin | A foice acerta na frente **e atrás**; cada golpe rouba um pouco de vida |
| Haru | O escudo segura golpes de frente (30% do dano, sem cambalear); técnicas de luz curam |

Cada herói tem suas 4 técnicas próprias (`src/techs.js` e `entities.js`), e o mergulho (↓C no ar)
termina com um efeito diferente para cada um.

### Heróis para conquistar (10)

Começa só com Ren. Os outros chegam por conquistas diferentes (a tela de resultado mostra
**NOVO ALIADO**, e a aba Heróis mostra o progresso de cada um):

| Herói | Como conquistar |
|---|---|
| Mika (leque) | Vencer a Fase 1 |
| Aiko (arco) | Vencer a Fase 2 |
| Bram (martelo) | Vencer a Fase 3 |
| Tetsu (lança) | Vencer a Fase 4 |
| Kaito (adagas) | Rank A ou S na Fase 1 |
| Yuki (cajado de gelo) | Derrotar 250 inimigos no total |
| Goro (manoplas) | Recrutar por 1500 Lúmens na aba Heróis |
| Rin (foice) | Rank S em qualquer fase |
| Haru (espada e escudo) | Somar 25 níveis entre todos os heróis |

**Upar vários:** cada herói tem nível próprio (até 50). O parceiro escolhido ganha **metade da EXP**
do herói principal, então dá para treinar dois de cada vez.

### Golpes direcionais

| Comando | Golpe |
|---|---|
| ↑ + ataque (chão) | Lançador: pulinho e corte que joga o inimigo para cima (para emendar no ar) |
| ↓ + ataque (chão) | Rasteira: baixa, larga, derruba |
| ↑ + ataque (ar) | Corte alto em arco |
| ↓ + ataque (ar) | Meteoro: desce cravando e solta uma onda ao tocar o chão |

Arqueiros e magos fazem a versão com disparo na diagonal (para cima, rasante e para baixo).

### Elementos e sinergia de dupla

Cada herói tem um elemento. Técnicas e o super do parceiro sempre aplicam o efeito; golpes
normais aplicam 30% das vezes (mais fraco).

| Elemento | Efeito | Heróis |
|---|---|---|
| Fogo | Queima (dano a cada 1/3 s) | Bram, Tetsu, Hotaru, Tsubaki |
| Gelo | Lentidão | Yuki, Touya |
| Raio | Paralisa (não em chefes) | Ren, Akira, Jun |
| Vento | Arremessa para cima | Mika, Hayate, Sakura |
| Terra | Atordoa | Goro, Daichi |
| Água | Lentidão e empurra | Nami |
| Luz | Cura o herói ao bater | Aiko, Haru, Hana |
| Sombra | Corrói (dano contínuo) | Kaito, Rin |
| Veneno | Veneno que acumula | Kuro |

Sinergias (herói + parceiro): Fogo+Vento Tornado de Brasas (ATK +12%), Gelo+Raio Supercondutor
(Crítico +8%), Água+Raio Tempestade (ESP +15%), Fogo+Terra Magma (DEF +15% ATK +5%), Luz+Sombra
Eclipse (ATK/ESP +10%), Água+Gelo Inverno Profundo (HP +12%), Sombra+Veneno Peste Noturna,
Terra+Vento Tempestade de Areia, Fogo+Luz Sol Nascente (regenera), Água+Terra Fonte da Vida,
Gelo+Vento Nevasca, Água+Veneno Pântano, Raio+Vento Trovoada, Fogo+Gelo Choque Térmico (ATK +15%),
Luz+Terra Templo, Raio+Sombra Relâmpago Negro, Luz+Veneno Antídoto, Fogo+Veneno Fumaça Tóxica.
Mesmo elemento: Ressonância (ATK/HP +6%). A aba Heróis mostra a sinergia com o líder, e a fase
anuncia a sinergia no começo.

### Heróis de elemento (11)

| Herói | Arma / elemento | Passiva | Como conquistar |
|---|---|---|---|
| Akira Ikazuchi | Manoplas, raio | Golpes rápidos | 400 abates |
| Hotaru Hi | Leque, fogo | Plana | Rank A na Fase 2 |
| Nami Umi | Lança, água | Alcance longo | 2500 Lúmens |
| Hayate Kaze | Arco, vento | Flechas, dash no ar | Somar 40 níveis |
| Kuro Hebi | Adagas, veneno | Rápido, dash de sombra | 600 abates |
| Hana Iyashi | Cajado, luz | Orbes que curam | 3000 Lúmens |
| Daichi Iwao | Martelo, terra | Armadura e onda de choque | Rank A na Fase 3 |
| Tsubaki Hono | Foice, fogo | Acerta atrás, rouba vida | Somar 60 níveis |
| Sakura Mai | Katana, vento | Rápida, dash no ar | 900 abates |
| Jun Kaminari | Cajado, raio | Raio que salta entre inimigos | 4000 Lúmens |
| Touya Hyou | Espada de gelo (modelo 3D importado) | Gelo | Rank S na Fase 4 |

Eles usam o kit de técnicas do seu elemento (`G.TL.elemKit` em `src/techs.js`): subida giratória,
técnica no chão própria do elemento (bolas de fogo, espinhos de gelo, raios do céu, lâmina de vento
que volta, terremoto, onda gigante, pilares de luz que curam, foice de sombra, nuvem tóxica), técnica
no ar (rajada ou investida) e queda com explosão. O super de dupla deles cai sobre o grupo com
pilares e ondas do elemento. A aba Heróis tem 3 páginas (↑/↓ pula linha).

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
| Kaito | Dança das Mil Sombras | Some e reaparece cortando cada inimigo, depois um corte em toda a tela |
| Yuki | Era do Gelo | Congela todos os inimigos, chuva de gelo e estilhaço final |
| Goro | Punho do Vulcão | Rajada de socos e gancho com três pilares de fogo |
| Rin | Eclipse Carmesim | Puxa os inimigos para a lua, ceifa e cura o herói a cada acerto |
| Haru | Aurora Sagrada | Cura 25% do herói, dá escudo e solta pilares de luz pela tela |

### Corpo e armaduras
`Models.ARMOR[key]` escolhe o tipo e `Models.armor()` monta as peças sobre o corpo; `Models.SLIM` lista as
heroínas (corpo mais fino, mesma armadura em escala 0,86). Heróis com armadura: peito ×1,16, cintura
×1,02, braços 1,62, pernas 1,95, cabeça 5,15 (era 5,6). Peças presas nas juntas (ombro, cotovelo,
joelho) acompanham a animação.

![Armaduras](img/herois_armadura_close.png)

### Golpes máximos (src/ults.js)
`G.ULT[herói](fonte)` monta malhas 3D próprias (martelo, punho de rocha, fênix, onda, tornado,
serpentes, lótus, nuvem, blocos de gelo...) e uma linha do tempo (`Seq` dentro de `scene.fx`, que
respeita o hitstop) com o dano. A fonte vem de `G.ultFromPlayer` (Despertar; dano pelo melhor entre
ATK e ESP × forma 1/1,35/1,85) ou `G.ultFromPartner` (super de dupla dos heróis de elemento, ×0,8).

![Supers de dupla](img/golpes_dupla.png)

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

### Rostos

Rostos pintados em textura de alta resolução (512 px por expressão): olhos grandes de anime com íris
em camadas, anel claro, pupila, três brilhos, cílio grosso com pontas, dobra da pálpebra e cílio
inferior. Os heróis ficam de 3/4 para a câmera e **viram a cabeça para o jogador**, então os dois
olhos aparecem durante a luta. Cabeça com bochechas mais cheias e queixo menor.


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
5. **Catacumbas do Templo** — colunas, lápides com velas e luz verde. Chefe **Garrak** (esqueleto KayKit
   ×2,4): pisão com onda, investida com escudo, salto; 2ª fase invoca esqueletos e chama pilares.
6. **Pico Hyōzan** — pinheiros nevados, montanhas, cristais de gelo e neve caindo. Chefe **Hyōga**
   (Yeti Quaternius ×2,5): pisão, chuva de gelo, investida; gelo deixa lento.
7. **Biblioteca Afundada** — estantes, livros que voam e luzes arcanas. Chefe **Morvath** (mago
   KayKit ×2,2, flutua): rajadas de orbes, teleporte, pilares, invoca fantasmas.
8. **Ninho do Dragão do Véu** — rio de lava, basalto, ossos e brasas subindo. Chefe **Vaalor**
   (dragão Quaternius ×4,6, voa a 72): sopro de fogo, mergulho, chuva de brasas.
- **Torre do Véu** — `G.towerStage(n)`: andar gerado com semente, visual de uma das 8 fases, ondas
  crescentes (vida ×(1+0,16n), ataque ×(1+0,03n)), chefe a cada 5 andares (chefes das fases), Sōen no
  30º e a cada 10 depois. A vida passa de um andar ao outro (+25%).

![Garrak](img/chefe_garrak.png) ![Hyōga](img/chefe_hyoga.png)
![Morvath](img/chefe_morvath.png) ![Vaalor](img/chefe_vaalor.png)
![Sōen](img/chefe_soen.png) ![Mapa](img/mapa_cap2.png)

### Chefes (src/bosses.js)
`G.BOSSES[tipo]` define modelo, escala, cor, altura de voo, falas e listas de golpes (`moves` e
`moves2` para a 2ª fase, abaixo de 50%). `G.KitBoss` (estende `G.Enemy`) é uma máquina de estados:
`intro → move (windup '!' → golpe) → walk → move...`, com `hurt` só por acúmulo de golpes pesados. O
desenho reaproveita os animadores dos esqueletos/monstros com o modelo em escala gigante.

### Dificuldades, missões e progressão
| | Vida inimigos | Ataque | Ouro | EXP | Extra |
|---|---|---|---|---|---|
| Normal | ×1 | ×1 | ×1 | ×1 | — |
| Difícil | ×1,9 | ×1,5 | ×1,8 | ×1,7 | libera com a missão "vencer" no Normal |
| Pesadelo | ×3,2 | ×2,2 | ×3 | ×2,6 | +1 inimigo por onda |

Além disso cada fase escala por posição (×(1+0,3·índice)). Missões (`G.MISSIONS`): vencer, não cair,
combo 40, rank A/S, terminar com ≥50% da vida — 5 × 3 dificuldades × 8 fases = 120 estrelas; cada
estrela nova dá 100 × (dificuldade+1) Lúmens.

### Entrada durante o congelamento de impacto
Botões apertados durante o hitstop (3–5 quadros após acertar) ficam guardados e são aplicados no
primeiro quadro seguinte — antes eles se perdiam e o ↑Z logo depois de um combo pesado às vezes falhava.

![Combate](img/3d_combate.png)
