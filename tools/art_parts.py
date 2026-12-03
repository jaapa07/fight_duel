"""Pixel art desenhada à mão para Ronin do Véu.

Cada sprite é uma string de linhas; cada caractere é um índice de paleta.
'.' = transparente. As letras são resolvidas pela paleta do personagem
(ver PALETTES). Tudo aqui é arte autoral: o build só recorta, espelha,
recolore e posiciona estas peças.
"""

# ---------------------------------------------------------------- paletas
BASE = {
    'k': '#1b1424',  # contorno
    'K': '#3a2f4a',  # contorno suave
    's': '#f5cfa8',  # pele
    'S': '#d9a07c',  # pele sombra
    'w': '#f6f1e7',  # branco
    'W': '#c9c2d6',  # branco sombra
    'm': '#d7e2ee',  # metal claro
    'M': '#8090a8',  # metal escuro
    'g': '#f2c040',  # ouro
    'G': '#b07a1c',  # ouro sombra
    'r': '#e8484a',  # vermelho
    'y': '#ffe98a',  # brilho amarelo
}

PALETTES = {
    'ren': {**BASE,
        'h': '#2b2f4a', 'H': '#4f5a8c',   # cabelo azul-noite
        'c': '#2d3a5c', 'C': '#1c2540',   # casaco
        'a': '#d83a3a', 'A': '#8e1f2c',   # cachecol
        'e': '#3ad0ff',                   # íris
        'p': '#1c2540', 'P': '#121830',   # calça
    },
    'mika': {**BASE,
        'h': '#3fb7a8', 'H': '#8be3d3',   # cabelo turquesa
        'c': '#f0eadc', 'C': '#c9bfae',   # quimono claro
        'a': '#e86aa0', 'A': '#a83e72',   # faixa rosa
        'e': '#e86aa0',
        'p': '#5a4a7a', 'P': '#3c3058',
    },
    'bram': {**BASE,
        'h': '#7a4a2a', 'H': '#a8703f',   # cabelo/barba castanho
        'c': '#5f7a3a', 'C': '#3e5226',   # colete verde-musgo
        'a': '#f2a03a', 'A': '#b0641c',   # bandana laranja
        'e': '#f2c040',
        'p': '#4a3a30', 'P': '#30251f',
        's': '#e2b28a', 'S': '#b9835e',
    },
    'aiko': {**BASE,
        'h': '#b8323e', 'H': '#e8606a',   # cabelo carmim
        'c': '#3a6a4a', 'C': '#244a32',   # roupa de caçadora verde
        'a': '#f2c040', 'A': '#b07a1c',   # faixa dourada
        'e': '#ffb030',
        'p': '#3a3048', 'P': '#262030',
    },
    'tetsu': {**BASE,
        'h': '#d8dce8', 'H': '#f6f8ff',   # cabelo prateado
        'c': '#7a2430', 'C': '#4e141e',   # armadura vermelha
        'a': '#e8c050', 'A': '#a07a20',   # lenço dourado
        'e': '#ff6a3a',
        'p': '#2a2430', 'P': '#1a1620',
    },
    'kaito': {**BASE,
        'h': '#2a1e3a', 'H': '#5a4278',   # cabelo roxo-noite
        'c': '#2a2a38', 'C': '#18181f',   # roupa de ninja
        'a': '#9a5aff', 'A': '#5a2aa8',   # lenço violeta
        'e': '#b88aff',
        'p': '#202028', 'P': '#141418',
    },
    'yuki': {**BASE,
        'h': '#dcecff', 'H': '#ffffff',   # cabelo branco-gelo
        'c': '#6aa8e8', 'C': '#3a70b0',   # manto azul
        'a': '#8ae8ff', 'A': '#3ab0d8',   # cristal
        'e': '#6ad8ff',
        'p': '#e8f0ff', 'P': '#b0c0dc',
    },
    'goro': {**BASE,
        'h': '#e86a1a', 'H': '#ffa040',   # cabelo laranja
        'c': '#c84a2a', 'C': '#8a2a18',   # quimono de luta
        'a': '#3a3a48', 'A': '#22222c',   # faixa preta
        'e': '#ffc040',
        'p': '#f0e4cc', 'P': '#c0b098',
        's': '#d89a6a', 'S': '#a86a44',
    },
    'rin': {**BASE,
        'h': '#1a1424', 'H': '#4a3a6a',   # cabelo preto-azulado
        'c': '#4a2a5a', 'C': '#2a1838',   # quimono roxo
        'a': '#d8d8f0', 'A': '#9090b0',   # faixa prateada
        'e': '#ff5ad8',
        'p': '#2a1838', 'P': '#1a1024',
    },
    'haru': {**BASE,
        'h': '#f2d050', 'H': '#fff2a0',   # cabelo dourado
        'c': '#e8ecf6', 'C': '#a8b4cc',   # armadura branca
        'a': '#3a6ae8', 'A': '#1a3aa0',   # capa azul
        'e': '#5ab8ff',
        'p': '#2a3a6a', 'P': '#1a2448',
    },
    'akira': {**BASE, 'h': '#e8c020', 'H': '#fff08a', 'c': '#2a2a3a', 'C': '#18181f', 'a': '#ffe23a', 'A': '#998722', 'e': '#ffe23a', 'p': '#2a2a38', 'P': '#1d1d27', 's': '#f2c8a4', 'S': '#bc9c7f'},
    'hotaru': {**BASE, 'h': '#e83a1a', 'H': '#ff9a4a', 'c': '#f2e8d8', 'C': '#c8b8a0', 'a': '#ff6a2a', 'A': '#993f19', 'e': '#ff8a3a', 'p': '#4a1a1a', 'P': '#331212', 's': '#f8d8bc', 'S': '#c1a892'},
    'nami': {**BASE, 'h': '#1a5ab0', 'H': '#4aa8ff', 'c': '#1a3a6a', 'C': '#0e2448', 'a': '#3a9aff', 'A': '#225c99', 'e': '#3a9aff', 'p': '#e8f0ff', 'P': '#a2a8b2', 's': '#f0c8a8', 'S': '#bb9c83'},
    'hayate': {**BASE, 'h': '#2a6a4a', 'H': '#5ae8a0', 'c': '#e8f0e0', 'C': '#a8c0a0', 'a': '#2a8a5a', 'A': '#195236', 'e': '#5affb0', 'p': '#3a4a3a', 'P': '#283328', 's': '#eec4a0', 'S': '#b9987c'},
    'kuro': {**BASE, 'h': '#101018', 'H': '#3a5a2a', 'c': '#1a2418', 'C': '#0e140e', 'a': '#8aff3a', 'A': '#529922', 'e': '#8aff3a', 'p': '#161c16', 'P': '#0f130f', 's': '#e0c0a8', 'S': '#ae9583'},
    'hana': {**BASE, 'h': '#f8a8d0', 'H': '#fff0f8', 'c': '#fff8f0', 'C': '#e8d8e0', 'a': '#ffb0e0', 'A': '#996986', 'e': '#ff8ad0', 'p': '#f0e0f0', 'P': '#a89ca8', 's': '#fae0cc', 'S': '#c3ae9f'},
    'daichi': {**BASE, 'h': '#1e1610', 'H': '#4a3420', 'c': '#6a5030', 'C': '#4a3820', 'a': '#c8963a', 'A': '#785a22', 'e': '#e8b050', 'p': '#4a3a2a', 'P': '#33281d', 's': '#e0b088', 'S': '#ae896a'},
    'tsubaki': {**BASE, 'h': '#a01020', 'H': '#ff3a5a', 'c': '#1a1018', 'C': '#0e080c', 'a': '#ff3a5a', 'A': '#992236', 'e': '#ff3a5a', 'p': '#2a1018', 'P': '#1d0b10', 's': '#f6d0bc', 'S': '#bfa292'},
    'sakura': {**BASE, 'h': '#ff8ac0', 'H': '#ffd0e8', 'c': '#f8f0f4', 'C': '#e0c8d4', 'a': '#5affb0', 'A': '#369969', 'e': '#ff7ab8', 'p': '#4a3a5a', 'P': '#33283e', 's': '#fad8c4', 'S': '#c3a898'},
    'jun': {**BASE, 'h': '#6a4ac8', 'H': '#b08aff', 'c': '#2a2050', 'C': '#1a143a', 'a': '#b08aff', 'A': '#695299', 'e': '#b08aff', 'p': '#2a2440', 'P': '#1d192c', 's': '#f0cca8', 'S': '#bb9f83'},
    'touya': {**BASE, 'h': '#e8f4ff', 'H': '#8ae8ff', 'c': '#2a4a7a', 'C': '#1a2e50', 'a': '#8ae8ff', 'A': '#528b99', 'e': '#8ae8ff', 'p': '#1a2a48', 'P': '#121d32', 's': '#f4dcc8', 'S': '#beab9c'},
    'brute': {**BASE,
        'h': '#3a2f4a', 'H': '#5a4a6e',
        'c': '#4a2a5a', 'C': '#2e1a3a',   # carne umbral
        'a': '#e8e0d0', 'A': '#a89e8c',   # máscara de osso
        'e': '#ff4a6a',
        'p': '#2e1a3a', 'P': '#1e1028',
        's': '#6a3f7a', 'S': '#4a2a5a',
    },
}

# ------------------------------------------------------------- cabeças
# 3/4 de perfil olhando para a direita.
HEAD_REN = """
....kk.kkkkk......
...khhkhhhhhkk....
..khhHHhhhhhhhkk..
.khhHhhhhhhhhhhhk.
khhhhhhhhhhhhhhhhk
.khhhhhhhhhhhhhhhk
khhhhhhkhhhhhkhhk.
khhhhhkskhhhkskhk.
.khhhkssskhksssk..
.khhkswkssssswksk.
.khhksekssssseksk.
..khksskssssssssk.
..kkkSssssskssSk..
....kkSSSSSSSkk...
......kkkkkkk.....
"""

HEAD_MIKA = """
.......kkkkkkk......
.....kkhhhhhhhkk....
....khhHHhhhhhhhk...
...khhHhhhhhhhhhhk..
.kkkhhhhhhhhhhhhhhk.
khhkhhhhhhhhhhhhhhk.
khhhkhhhhhkhhhhkhhk.
.khhkhhhhkskhhkskhk.
.khhkhhhkssskksssk..
..khkhhkswksssswksk.
..khkhhksekssssseksk
..khhkhkssksssssssk.
...kkkkkSssssskssSk.
.......kkSSSSSSkk...
.........kkkkkk.....
"""

HEAD_BRAM = """
.....kkkkkkkkk.....
...kkhhhhhhhhhkk...
..khhHHhhhhhhhhhk..
.kaaaaaaaaaaaaaaak.
kaAAaaaaaaaaaaaaak.
kaAkkaaaaaaaaaaak..
.khhhhhhkhhhhkhhk..
.khhhhhkskhhkskhk..
.khhhhkssskksssk...
.khhhkswkssssswksk.
.khhhksekssssseksk.
..khhkskssssssskk..
..khhhhkhhhkhhhhk..
...khhhhhhhhhhhk...
....kkhhhhhhhkk....
......kkkkkkk......
"""

HEAD_BRUTE = """
......kkkkkkkk......
....kkhhhhhhhhkk....
...khhHkkkkkkkhhk...
..khhkaaaaaaaaakhk..
..khkaaAaaaaaaaakk..
..khkaAkkaaaakkaak..
..kkaaakeekaakeeak..
...kaaaakkaaaakkak..
...kaAaaaaaaaaaaak..
...kaAakkkkkkkkaak..
...kaAkwkwkwkwkak...
....kakkkkkkkkkk....
.....kkk......kk....
"""

# --------------------------------------------------------------- troncos
TORSO_REN = """
..kkaaaakk..
.kaaAaaaaak.
kcaAkaaaakck
kcckkaakkcck
kcccckwkccck
kccccckcccck
kcgggggggggk
kCCCCCCCCCCk
kCCk....kCCk
.kk......kk.
"""

TORSO_MIKA = """
..kkcccckk..
.kccwwwwcck.
kcccwkkwccck
kcccckkccc.k
kccccckcccck
kaaaaaaaaaak
kaAAaaaaAAak
kccccccccccK
kcCCk..kCCck
.kkk....kkk.
"""

TORSO_BRAM = """
...kkkkkkkk...
..kssssssssk..
.kccsssssscck.
kcccSssssScccck
kcccckssskcccck
kccccckskccccck
kcccccckcccccck
kGgggggggggggGk
kpppppppppppppk
kPPPk.....kPPPk
.kkk.......kkk.
"""

TORSO_BRUTE = """
....kkkkkkkk....
..kkccccccccck..
.kcccHccccccccck
kcccHccccccccccck
kccHcccckcccccck
kcccccckckccccck
kccccccckcccccck
kccccccckcccccck
kaaaaaaaaaaaaaak
kAAAAAAAAAAAAAAk
kCCCCk....kCCCCk
.kkkk......kkkk.
"""

# ---------------------------------------------------------------- braços
# Cada braço: (sprite, ombro(x,y), mão(x,y))
ARMS_STD = {
    'down': ("""
kcck
kcck
kcck
kCck
kssk
kssk
.kk.
""", (1, 0), (2, 5)),
    'fwd': ("""
.kkkkkk.
kccccssk
kCCCCssk
.kkkkkk.
""", (1, 1), (6, 1)),
    'up': ("""
.kk.
kssk
kssk
kcck
kcck
kcck
kcck
""", (1, 6), (1, 1)),
    'diag': ("""
....kk
...kssk
..kcssk
.kcck.
kccK..
kck...
""", (1, 5), (4, 2)),
    'bent': ("""
kcck..
kcck..
kcckkk
kCCssk
.kkssk
...kk.
""", (1, 0), (4, 4)),
}

ARMS_BIG = {
    'down': ("""
.kkk.
kccck
kccck
kcccck
kCccck
kssssk
kssssk
.kkkk.
""", (2, 0), (3, 6)),
    'fwd': ("""
.kkkkkkkk.
kccccccssk
kcccccsssk
kCCCCCsssk
.kkkkkkkk.
""", (1, 1), (7, 2)),
    'up': ("""
.kkkk.
kssssk
kssssk
kccccK
kcccck
kcccck
kcccck
kcccck
""", (2, 7), (2, 1)),
    'diag': ("""
.....kkk.
....kssssk
...kcsssk
..kccck.
.kccck..
kccck...
kcck....
""", (1, 6), (5, 2)),
    'bent': ("""
kccck...
kccck...
kccckkkk
kCCCsssk
.kkksssk
....kkk.
""", (2, 0), (5, 4)),
}

# ---------------------------------------------------------------- pernas
# (sprite, quadril(x,y))
LEGS_STD = {
    'stand': ("""
kppk.
kppk.
kpPk.
kpPk.
kwwkk
kkkkk
""", (1, 0)),
    'stepf': ("""
kppk..
.kppk.
.kpPk.
.kpPk.
.kwwkk
.kkkkk
""", (1, 0)),
    'stepb': ("""
.kppk
kppk.
kpPk.
kPk..
kwkk.
kkkk.
""", (2, 0)),
    'tuck': ("""
kpppk
.kpPk
.kwwk
.kkkk
""", (1, 0)),
    'kick': ("""
kpppppkk
kpPPPPwk
.kkkkkkk
""", (1, 0)),
}

LEGS_BIG = {
    'stand': ("""
kpppk.
kpppk.
kpPPk.
kpPPk.
kpPPk.
kwwwkk
kkkkkk
""", (1, 0)),
    'stepf': ("""
kpppk..
.kpppk.
.kpPPk.
.kpPPk.
.kpPPk.
.kwwwkk
.kkkkkk
""", (1, 0)),
    'stepb': ("""
.kpppk
kpppk.
kpPPk.
kpPPk.
kPPk..
kwwkk.
kkkkk.
""", (2, 0)),
    'tuck': ("""
kppppk
.kpPPk
.kpPPk
.kwwwk
.kkkkk
""", (1, 0)),
    'kick': ("""
kppppppkk
kpPPPPPwk
kpPPPPPwk
.kkkkkkkk
""", (1, 0)),
}

# ---------------------------------------------------------------- armas
# Forma base apontando para frente ('fwd') e na diagonal para cima ('diag').
# (sprite, empunhadura(x,y)). As demais direções saem de rotação/espelho.
WEAPON_KATANA = {
    'fwd': ("""
.k.kkkkkkkkkkkkk..
kAgkwwwwwwwwwwwwkk
.k.kmmmmmmmmmmmmk.
...kkkkkkkkkkkkk..
""", (1, 1)),
    'diag': ("""
............kk
...........kwk
..........kwmk
.........kwmk.
........kwmk..
.......kwmk...
......kwmk....
.....kwmk.....
....kwmk......
..kgkmk.......
...gkk........
..kAk.........
.kAk..........
.kk...........
""", (2, 11)),
}

WEAPON_FAN = {
    'fwd': ("""
......kkk..
....kkaaak.
...kawawak.
.kkawawawak
kAkkkkkkkkk
.kkawawawak
...kawawak.
....kkaaak.
......kkk..
""", (1, 4)),
    'diag': ("""
.....kkkk.
...kkawaak
..kawawawk
.kawawawak
kAkawawak.
kkkkawak..
.kAkkkk...
..kk......
""", (1, 6)),
}

WEAPON_HAMMER = {
    'fwd': ("""
...........kkkkkk.
..........kgggggGk
kkkkkkkkkkkgyyyyGk
kAMMMMMMMMkgyrryGk
kAMMMMMMMMkgyrryGk
kkkkkkkkkkkgyyyyGk
..........kgggggGk
...........kkkkkk.
""", (1, 3)),
    'diag': ("""
.........kkkkk..
........kgggggk.
.......kgyyyyGk.
......kgyrryGk..
.....kgyrryGk...
....kkgyyyyGk...
...kMkkgggkk....
..kMMk.kkk......
.kAMk...........
kAMk............
kkk.............
""", (1, 9)),
}

WEAPON_BOW = {
    'fwd': ("""
..kkk.
.kGgk.
kGk.wk
kgk..w
kgk..w
kAk..w
kAk..w
kgk..w
kgk..w
kGk.wk
.kGgk.
..kkk.
""", (1, 6)),
    'diag': ("""
......kkkk
....kkGggk
...kGk..wk
..kgk..w.k
.kgk..w..k
kAk..w...k
kAkkw...k.
.kkw...k..
..kAk.k...
...kkk....
""", (1, 6)),
}

WEAPON_SPEAR = {
    'fwd': ("""
....................kk...
..................kkmmk..
kkkkkkkkkkkkkkkkkkgmmmmk.
kAAAMAAAMAAAMAAAAkgmwwwwk
kkkkkkkkkkkkkkkkkkgmmmmk.
..................kkmmk..
....................kk...
""", (6, 3)),
    'diag': ("""
.............kk
............kmk
...........kwmk
..........kmmk.
........kgkkk..
.......kAk.....
......kAk......
.....kMk.......
....kAk........
...kAk.........
..kMk..........
.kAk...........
kAk............
kk.............
""", (4, 9)),
}

WEAPON_DAGGER = {  # adagas gêmeas (a do fundo fica na outra mão)
    'fwd': ("""
.k.kkkkkk.
kAgkwwwwwk
.k.kmmmmk.
...kkkkk..
""", (1, 1)),
    'diag': ("""
.......kk
......kwk
.....kwmk
....kwmk.
..kgkmk..
...gkk...
..kAk....
.kk......
""", (2, 6)),
}

WEAPON_STAFF = {  # cajado com cristal de gelo
    'fwd': ("""
...................kk..
.................kkaak..
kkkkkkkkkkkkkkkkkgawwak.
kGGGGGGGGGGGGGGGkgaawak.
kkkkkkkkkkkkkkkkkgaaak..
.................kkak...
...................k....
""", (5, 3)),
    'diag': ("""
...........kkk
..........kawk
.........kawak
.........kaak.
........kgkk..
.......kGk....
......kGk.....
.....kGk......
....kGk.......
...kGk........
..kGk.........
.kGk..........
kGk...........
kk............
""", (4, 9)),
}

WEAPON_FIST = {  # manopla de ferro
    'fwd': ("""
.kkkkk.
kmmmmMk
kmwmmMk
kmmmmMk
kMMMMMk
.kkkkk.
""", (1, 3)),
    'diag': ("""
..kkkk.
.kmmmMk
kmwmmMk
kmmmMk.
kMMMk..
.kkk...
""", (1, 4)),
}

WEAPON_SCYTHE = {  # foice lunar
    'fwd': ("""
..................kkkkk...
................kkwwwmmk..
...............kwmkkkkmMk.
kkkkkkkkkkkkkkkkmk....kMk.
kAAAAAAAAAAAAAAkgk.....kk.
kkkkkkkkkkkkkkkkk.........
""", (6, 4)),
    'diag': ("""
.......kkkkk..
.....kkwwmmMk.
....kwmkkkkMMk
...kmkk....kk.
..kgk.........
.kAk..........
kAk...........
kAk...........
.kk...........
""", (2, 6)),
}

WEAPON_SWORD = {  # espada larga sagrada
    'fwd': ("""
...k..kkkkkkkkkkkk..
.kkgk.kwwwwwwwwwwwk.
kAAgkkmmmmmmmmmmmmyk
.kkgk.kMMMMMMMMMMMk.
...k..kkkkkkkkkkkk..
""", (2, 2)),
    'diag': ("""
...........kkk
..........kwyk
.........kwmMk
........kwmMk.
.......kwmMk..
......kwmMk...
..k..kwmMk....
..kgkkmMk.....
...kgkMk......
...kAgk.......
..kAk.kk......
.kAk..........
.kk...........
""", (3, 10)),
}

WEAPON_CLAW = {  # o brutamontes usa garras de osso
    'fwd': ("""
.kk.kk..
kaakaak.
kAaaAaak
.kkkkkk.
""", (0, 2)),
    'diag': ("""
....kk
..kkak
.kaaAk
kAaakk
.kkk..
""", (0, 3)),
}

# -------------------------------------------------------------- efeitos
SLASH_ARCS = [
"""
......................kk....
....................kkwk....
..................kkwwk.....
................kkwwk.......
...............kwwk.........
..............kwk...........
.............kwk............
............kwk.............
""",
"""
.............kkkkkkk..........
.........kkkkwwwwwwwkkk.......
.......kkwwwwyyyyyyyywwkk.....
.....kkwwyyyk.......kkywwk....
....kwwyykk...........kkywk...
...kwyyk................kwwk..
..kwyk...................kwk..
..kwk.....................kk..
.kwk..........................
.kk...........................
""",
"""
..............................
..........kkkkkkkkk...........
.......kkkWWWWWWWWWkkk........
.....kkWWkkk.......kkWWkk.....
....kWWk...............kWk....
...kWk...................kk...
..kWk.........................
..kk..........................
""",
]

HIT_SPARK = [
"""
.....k.....
.....y.....
..k..y..k..
...y.w.y...
....www....
kyywwwwwyyk
....www....
...y.w.y...
..k..y..k..
.....y.....
.....k.....
""",
"""
...k.....k...
....y...y....
.....y.y.....
.k....w....k.
..yy.www.yy..
....wwwww....
..yy.www.yy..
.k....w....k.
.....y.y.....
....y...y....
...k.....k...
""",
"""
..y.......y..
.............
....y...y....
.............
......w......
.............
....y...y....
.............
..y.......y..
""",
]

DUST = [
"""
..WWW...
.WwwwW..
WwwwwwW.
.WWWWW..
""",
"""
.W..WW..
WwW.WwW.
.W...W..
..WW....
""",
"""
.W....W.
........
...W....
W.......
""",
]

COIN = [
"""
..kkkk..
.kggggk.
kggyygGk
kgyGgyGk
kgygGyGk
kggyygGk
.kGGGGk.
..kkkk..
""",
"""
...kk...
..kggk..
..kgyk..
..kyGk..
..kgGk..
..kgyk..
..kGGk..
...kk...
""",
"""
....k...
....k...
....k...
....k...
....k...
....k...
....k...
....k...
""",
"""
...kk...
..kggk..
..kygk..
..kGyk..
..kGgk..
..kygk..
..kGGk..
...kk...
""",
]

HEART = """
.kk.kk.
krrkrrk
krwrrrk
krrrrrk
.krrrk.
..krk..
...k...
"""

SOUL_ORB = """
..kkk..
.kHhhk.
kHwhhhk
khhhhhk
khhhhhk
.khhhk.
..kkk..
"""

# ---------------------------------------------------- inimigos menores
IMP_FRAMES = [
"""
....k......k....
...kck....kck...
...kcck..kcck...
..kccccckcccck..
.kcccccccccccck.
.kcaaaaaaaaaack.
kccakkaaaakkacck
kccaekaaaaekacck
kccaaaaaaaaaacck
.kcaakkkkkkaack.
.kccaaaaaaaacck.
..kccccccccccck.
...kCCk...kCCk..
....kk.....kk...
""",
"""
................
....k......k....
...kck....kck...
..kccckkkkccck..
.kcccccccccccck.
kccaaaaaaaaaacck
kcakkaaaaaakkack
kcaekaaaaaaekack
kccaaaaaaaaaacck
kccaakkkkkkaacck
.kccaaaaaaaaack.
.kCCCCCCCCCCCCk.
..kkkk....kkkk..
................
""",
"""
...k........k...
..kck......kck..
..kcck....kcck..
..kccccckcccck..
.kcccccccccccck.
.kcaaaaaaaaaack.
kccakkaaaakkacck
kccaekaaaaekacck
kccaaaaaaaaaacck
.kcaaakkkkaaack.
.kccaaakkaaacck.
..kcccccccccck..
..kCk......kCk..
..kk........kk..
""",
"""
....k......k....
...kck....kck...
...kcck..kcck...
..kccccckcccck..
.kcccccccccccck.
.kcaaaaaaaaaack.
kccakwkaakwkacck
kccakkkaakkkacck
kccaaaaaaaaaacck
.kcaaakkkkaaack.
.kccaakwwkaacck.
..kccccccccccck.
...kCCk...kCCk..
....kk.....kk...
""",
]

WISP_FRAMES = [
"""
.....kk.......
....kyk.......
...kyyk.kk....
...kyyykyk....
..kyywyyyk....
..kywwwyyk....
.kkkkkkkkkk...
.kgaaaaaagk...
.kaawaawaak...
.kaaeaaeaak...
.kaaaaaaaak...
.kAaakkaaAk...
.kgAAAAAAgk...
..kkkkkkkk....
...k.k.k......
..k.k.k.......
""",
"""
......kk......
.....kyk......
....kyyk......
...kyyyyk.....
...kywyyk.....
..kywwwyk.....
.kkkkkkkkkk...
.kgaaaaaagk...
.kaawaawaak...
.kaaeaaeaak...
.kaaaaaaaak...
.kAaakkaaAk...
.kgAAAAAAgk...
..kkkkkkkk....
....k.k.k.....
...k.k.k......
""",
"""
....kk........
....kyk.......
....kyyk......
...kyyyyk.....
...kyywyk.....
..kyywwwk.....
.kkkkkkkkkk...
.kgaaaaaagk...
.kaawaawaak...
.kaaeaaeaak...
.kaaaaaaaak...
.kAaakkaaAk...
.kgAAAAAAgk...
..kkkkkkkk....
...k.k.k......
....k.k.k.....
""",
]

WISP_PAL = {**BASE, 'a': '#7a5ac8', 'A': '#4a3488', 'e': '#ffe98a'}
IMP_PAL = {**BASE, 'c': '#3a2450', 'C': '#22142e', 'a': '#e8e0d0', 'e': '#ff4a6a'}

FIREBALL = [
"""
..kkk...
.kyyrk..
kywwyrk.
kywwyrrk
kyyyyrk.
.krrrk..
..kkk...
""",
"""
...kkk..
..kyyrk.
.kywwyrk
kywwyrrk
.kyyyrk.
..krrk..
...kk...
""",
]

# --------------------------------------------------------------- chefe
# "Carapaça do Véu": besta quadrúpede com pilares de osso nas costas.
BOSS_BODY = """
..............kk....kk....kk..............
.............kwwk..kwwk..kwwk.............
.............kwWk..kwWk..kwWk.............
.............kwWk..kwWk..kwWk.............
............kkwWkkkkwWkkkkwWkk............
.........kkkccwWccccwWccccwWcckkk.........
.......kkccccccccccccccccccccccccckk......
.....kkccccHHHccccccccccccccccccccccck....
....kcccccHHccccccccccccccccccccccccccck..
...kcccccHcccccccccHHHccccccccccccccccck..
..kccccccccccccccccHccccccccccccccccccck..
..kcccccccccccccccccccccccccccccccccccck..
.kccccccccccccccccccccccccccccccccccccck..
.kcCcccccccccccccccccccccccccccccccccCck..
.kcCCccccccccccccccccccccccccccccccCCck...
..kcCCCcccccccccccccccccccccccccCCCCck....
..kkcCCCCCCCcccccccccccccccCCCCCCCkkk.....
....kkkCCCCCCCCCCCCCCCCCCCCCCCCkkk........
.......kkkkkkkkkkkkkkkkkkkkkkkk...........
"""

BOSS_HEAD = """
......kkkkkkkkkk...
....kkaaaaaaaaaakk.
...kaaaaaaaaaaaaaak
..kaaAaaaaaaaaaaaak
..kaAkkkaaaaaaaaaak
.kaaAkeekaaaaakkaak
.kaaakkkaaaaakeekak
.kaaaaaaaaaaaakkkak
kaaaaaaaaaaaaaaaaak
kaAaaaakkkkkkkkkkk.
kaAaaak............
kaAaak.............
"""

BOSS_JAW = """
kkkkkkkkkkkk.
kwkwkwkwkwkk.
kaaaaaaaaaak.
kAaaaaaaaaAk.
.kAAAAAAAAk..
..kkkkkkkk...
"""

BOSS_LEG = {
    'stand': """
.kkkk.
kcccck
kcccck
kcCcck
kcCcck
kcCcck
kcCCck
kaaaak
kwkwkk
kkkkk.
""",
    'lift': """
.kkkk..
kcccck.
kcccck.
.kcCcck
.kcCcck
..kCCck
..kaaak
..kwkwk
..kkkk.
""",
}

BOSS_PAL = {**BASE, 'c': '#b8406a', 'C': '#7a2448', 'H': '#e070a0',
            'a': '#ece4d4', 'A': '#b0a690', 'e': '#ffe14a'}

# -------------------------------------------------------- ícones de selo
# Selos de alma ("Sigilos") 16x16.
SIGILS = {
    'chama': ("""
.......kk.......
......kyk.......
.....kyyk.k.....
....kyyykkyk....
....kyrryyyk....
...kyrrrryyk....
...kyrrwrryyk...
..kyrrwwwrryk...
..kyrwwwwwryk...
..kyrrwwwrryk...
...kyrrrrryk....
....kkyyyykk....
......kkkk......
""", {'y': '#ffb43a', 'r': '#e8484a'}),
    'onda': ("""
................
.....kkkk.......
...kkwwwwkk.....
..kwwbbbbwwk....
.kwbbkkkkbbwk...
.kwbk....kbbk...
..kk......kbk...
.........kbk....
..kkk...kbbk....
.kbbbkkkbbk.....
kbbwbbbbbk......
.kkbbbbkk.......
...kkkk.........
""", {'b': '#3a8ad8'}),
    'folha': ("""
...........kk...
.........kkgk...
.......kkgggk...
.....kkggGggk...
....kgggGgggk...
...kgggGggggk...
..kgggGgggggk...
..kggGgggggk....
.kggGgggggk.....
.kgGgggggk......
.kGggggkk.......
kGkkkkk.........
kk..............
""", {'g': '#5ac85a', 'G': '#2e8a3a'}),
    'lua': ("""
.....kkkkk......
...kkyyyykk.....
..kyyykkkk......
.kyyyk..........
.kyyk...........
kyyyk...........
kyyyk...........
kyyyk...........
.kyyyk..........
.kyyyykkkk......
..kyyyyyyykk....
...kkyyyykk.....
.....kkkkk......
""", {'y': '#ffe98a'}),
    'estrela': ("""
.......kk.......
......kyyk......
......kyyk......
.....kyyyyk.....
kkkkkkyyyykkkkkk
.kyyyyyyyyyyyyk.
..kyyyywwyyyyk..
...kyyywwyyyk...
...kyyyyyyyyk...
..kyyyykkyyyyk..
..kyyyk..kyyyk..
.kyyk......kyyk.
.kkk........kkk.
""", {'y': '#f2c040'}),
    'escudo': ("""
.kkkkkkkkkkkkk..
.kmmmmmmmmmmmk..
.kmwwmmmmmmmMk..
.kmwmmmbbmmmMk..
.kmmmmbbbbmmMk..
.kmmmbbbbbbmMk..
.kmmmmbbbbmmMk..
..kmmmmbbmmMk...
..kmmmmmmmmMk...
...kmmmmmmMk....
....kmmmmMk.....
.....kmmMk......
......kkk.......
""", {'b': '#3a8ad8'}),
    'presa': ("""
..kk........kk..
.kwwk......kwwk.
.kwWk......kwWk.
.kwWk......kwWk.
..kwWk....kwWk..
..kwWk....kwWk..
...kwk....kwk...
...kwk....kwk...
....kk....kk....
..kkrrkkkkrrkk..
.krrrrrrrrrrrrk.
..kkkkkkkkkkkk..
""", {}),
    'olho': ("""
................
.....kkkkkk.....
...kkwwwwwwkk...
..kwwwwbbwwwwk..
.kwwwwbbbbwwwwk.
kwwwwbbkkbbwwwwk
kwwwwbbkkbbwwwwk
.kwwwwbbbbwwwwk.
..kwwwwbbwwwwk..
...kkwwwwwwkk...
.....kkkkkk.....
""", {'b': '#a858d8'}),
}

# ------------------------------------------------------------ cenário
# Tiles 16x16 e objetos de cena (paleta CITY_PAL).
CITY_PAL = {
    'k': '#120e1c', 'd': '#221a34', 'D': '#2c2442', 'n': '#3a3058',
    'N': '#4a3e6c', 'b': '#5a4e80', 'B': '#7a6ea0', 'w': '#f6e6b0',
    'W': '#d8b870', 'o': '#f2a03a', 'O': '#b0641c', 'r': '#c83a4a',
    'R': '#8a2434', 'g': '#2e4a3a', 'G': '#3e6a4a', 'l': '#5a8a5a',
    't': '#4a3428', 'T': '#6a4a36', 's': '#9aa0b8', 'S': '#6a7090',
    'y': '#ffe98a', 'm': '#d8e4f4', 'M': '#a8b4d0', 'p': '#7a5ac8',
    'P': '#4a3488', 'v': '#e070a0',
}

TILE_GROUND = """
SsssssSSsssssssS
sSSSSSsSSSSSSSSs
sSnnnSsSnnnnnnSs
SnnnnnSSnnnnnnnS
kkkkkkkkkkkkkkkk
nNNNNNknNNNNNNNk
nNbbbNknNbbbbNNk
nNbbbNknNbbbbNNk
nNNNNNknNNNNNNNk
kkkkkkkkkkkkkkkk
NNNNknNNNNNNknNN
NbbNknNbbbbNknNb
NbbNknNbbbbNknNb
NNNNknNNNNNNknNN
kkkkkkkkkkkkkkkk
nNNNNNNknNNNNNNN
"""

TILE_WALL = """
DDDDDDDDDDDDDDDD
DnnnnnnnnnnnnnnD
DnNNNNNNNNNNNNnD
DnNnnnnnnnnnnNnD
DnNnnnnnnnnnnNnD
DnNnnnnnnnnnnNnD
DnNnnnnnnnnnnNnD
DnNNNNNNNNNNNNnD
DnnnnnnnnnnnnnnD
DDDDDDDDDDDDDDDD
ddddtttttttttdddd
dddtTTTTTTTTTtddd
ddtTttttttttTTtdd
ddtTtdddddddtTtdd
ddtTtdddddddtTtdd
ddtTtdddddddtTtdd
"""

TILE_WINDOW = """
tttttttttttttttt
tTTTTTTTTTTTTTTt
tTkkkkkkkkkkkkTt
tTkwwwwwkwwwwkTt
tTkwyywwkwyywkTt
tTkwywwwkwywwkTt
tTkwwwwwkwwwwkTt
tTkkkkkkkkkkkkTt
tTkwwwwwkwwwwkTt
tTkwwwwWkwwwWkTt
tTkwwwWWkwwWWkTt
tTkWWWWWkWWWWkTt
tTkkkkkkkkkkkkTt
tTTTTTTTTTTTTTTt
ttttttttttttttt.
.ttttttttttttt..
"""

TILE_ROOF = """
.......kk.......
.....kkrrkk.....
...kkrrrrrrkk...
.kkrrrrrrrrrrkk.
krrrrrrrrrrrrrrk
kRRRRRRRRRRRRRRk
krrkrrkrrkrrkrrk
kRRkRRkRRkRRkRRk
krrkrrkrrkrrkrrk
kRRkRRkRRkRRkRRk
kkkkkkkkkkkkkkkk
"""

PROP_LANTERN = """
....kkkk....
.....kk.....
...kkkkkk...
..kooooook..
.koywwwyook.
.kowwwwwyok.
.korrrrrrok.
.kowwwwwyok.
.koywwwyook.
.korrrrrrok.
.koowwwwook.
..kooooook..
...kkkkkk...
.....kk.....
.....kk.....
"""

PROP_POLE = """
.kk.
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
kTtk
"""

PROP_TREE = """
...........kkkkkk...........
........kkkGGGGGGkkk........
......kkGGGlllGGGGGGkk......
.....kGGGllllllGGGGGGGk.....
....kGGllllGGGGGGGGGGGGk....
...kGGlllGGGGGGgGGGGGGGGk...
..kGGllGGGGGgggGGGGllGGGGk..
..kGllGGGGGggggGGGlllGGGGk..
.kGGlGGGGGGGgGGGGGllGGGgGGk.
.kGGGGGgGGGGGGGGGGGGGGGggGk.
.kGGGGggGGGGllGGGGGGGGGgGGk.
kGGGGGgGGGGlllGGGGGgGGGGGGGk
kGGGGGGGGGGllGGGGGggGGGGGGGk
kgGGGGGGGGGGGGGGGgGGGGGGGGgk
.kgGGGGGgGGGGGGGGGGGGGGGGgk.
.kggGGGggGGGGtGGGGGGGGGggk..
..kkggggggGGgtTgGGGGggggk...
....kkkkggggktTkggggkkkk....
........kkkkktTkkkkk........
.............tTk............
............ktTk............
............ktTk............
............ktTk............
............ktTk............
...........kttTTk...........
..........kktttTkk..........
"""

PROP_MOON = """
...........kkkkkkkkkk...........
........kkkmmmmmmmmmmkkk........
......kkmmmmmmmmmmmmmmmmkk......
.....kmmmmmmmmmmMMmmmmmmmmk.....
....kmmmmmMMmmmmMMMmmmmmmmmk....
...kmmmmmMMMMmmmmMmmmmmmmmmmk...
..kmmmmmmMMMMmmmmmmmmmmmmmmmmk..
..kmmmmmmmMMmmmmmmmmmmmMMmmmmk..
.kmmmmmmmmmmmmmmmmmmmmMMMMmmmmk.
.kmmmmmmmmmmmmmmmmmmmmmMMmmmmmk.
.kmmmMMmmmmmmmmmmmmmmmmmmmmmmmk.
kmmmMMMMmmmmmmmMMmmmmmmmmmmmmmmk
kmmmmMMmmmmmmmMMMMmmmmmmmmmmmmmk
kmmmmmmmmmmmmmMMMMmmmmmmmmmmmmmk
kmmmmmmmmmmmmmmMMmmmmmmmmMMmmmmk
kmmmmmmmmmmmmmmmmmmmmmmmMMMMmmmk
kmmmmmmmmMMmmmmmmmmmmmmmmMMmmmmk
kmmmmmmmMMMMmmmmmmmmmmmmmmmmmmmk
kmmmmmmmmMMmmmmmmmmmmmmmmmmmmmmk
kmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmk
kmmmmmmmmmmmmmmmmmmmmMMmmmmmmmmk
.kmmmmmmmmmmmmmmmmmmMMMMmmmmmmk.
.kmmmmmMMmmmmmmmmmmmmMMmmmmmmmk.
.kmmmmMMMMmmmmmmmmmmmmmmmmmmmmk.
..kmmmmMMmmmmmmmmmmmmmmmmmmmmk..
..kmmmmmmmmmmmmmMMmmmmmmmmmmmk..
...kmmmmmmmmmmmMMMMmmmmmmmmmk...
....kmmmmmmmmmmmMMmmmmmmmmmk....
.....kmmmmmmmmmmmmmmmmmmmmk.....
......kkmmmmmmmmmmmmmmmmkk......
........kkkmmmmmmmmmmkkk........
...........kkkkkkkkkk...........
"""

PROP_GATE = """
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
kpppppppppppppppppppppppppppppppppppppppppppppk.
.kPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPk..
..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...
.....kppk..............kvvk..............kppk....
.....kPpk..............kvvk..............kPpk....
..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk..
..kppppppppppppppppppppppppppppppppppppppppppk...
...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....
.....kppk................................kppk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
.....kPpk................................kPpk....
....kkPpkk..............................kkPpkk...
...kSSSSSSk............................kSSSSSSk..
...kkkkkkkk............................kkkkkkkk..
"""

PROP_FENCE = """
.kk...kk...kk...
kTTk.kTTk.kTTk..
kTtkkkTtkkkTtkkk
kTtTTTTtTTTTtTTT
kTtkkkTtkkkTtkkk
kTtk.kTtk.kTtk..
kTtkkkTtkkkTtkkk
kTtTTTTtTTTTtTTT
kTtkkkTtkkkTtkkk
kTtk.kTtk.kTtk..
kkkk.kkkk.kkkk..
"""

PROP_CRYSTAL = """
.....kk.....
....kvvk....
...kvmvvk...
...kvmvPk...
..kvmvvvPk..
..kvmvvvPk..
.kvmvvvvvPk.
.kvvvvvvvPk.
..kvvvvvPk..
..kPvvvPPk..
...kPPPPk...
....kkkk....
"""

# heróis de elemento: cabeça, torso, braços, pernas, arma, célula, origem
NEW_HEROES = {
    'akira': ('REN', 'REN', 'STD', 'STD', 'FIST', (64, 56), (24, 52)),
    'hotaru': ('MIKA', 'MIKA', 'STD', 'STD', 'FAN', (64, 56), (24, 52)),
    'nami': ('MIKA', 'MIKA', 'STD', 'STD', 'SPEAR', (72, 56), (28, 52)),
    'hayate': ('REN', 'REN', 'STD', 'STD', 'BOW', (64, 56), (24, 52)),
    'kuro': ('REN', 'REN', 'STD', 'STD', 'DAGGER', (64, 56), (24, 52)),
    'hana': ('MIKA', 'MIKA', 'STD', 'STD', 'STAFF', (72, 56), (28, 52)),
    'daichi': ('BRAM', 'BRAM', 'BIG', 'BIG', 'HAMMER', (72, 60), (28, 56)),
    'tsubaki': ('MIKA', 'MIKA', 'STD', 'STD', 'SCYTHE', (72, 56), (28, 52)),
    'sakura': ('MIKA', 'MIKA', 'STD', 'STD', 'KATANA', (64, 56), (24, 52)),
    'jun': ('REN', 'REN', 'STD', 'STD', 'STAFF', (72, 56), (28, 52)),
    'touya': ('REN', 'REN', 'STD', 'STD', 'SWORD', (64, 56), (24, 52)),
}
