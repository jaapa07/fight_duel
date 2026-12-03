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

## 4. Arte 3D (sem arquivos externos)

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

### Trocar por modelos prontos (opcional)

Para substituir as primitivas por modelos com textura, dá para usar pacotes
gratuitos CC0, por exemplo **KayKit Adventurers / Skeletons** (Kay Lousberg) ou
os pacotes de personagens da **Quaternius**, em glTF/GLB. Seria preciso empacotar
o `GLTFLoader` (o three.js r149 em UMD não traz os exemplos) e servir os arquivos
por HTTP (ou embuti-los em base64, como as texturas já são).

## 5. Fases

1. **Rua das Lanternas** — casas com janelas acesas, postes com luz.
2. **Telhados** — corrida sobre os telhados, borda em primeiro plano.
3. **Bosque** — árvores em três camadas de profundidade.
4. **Portão do Véu** — portais roxos e cristais flutuantes; chefe.

![Combate](img/3d_combate.png)
