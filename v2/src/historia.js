// História original de Ronin do Véu, contada em conversas curtas (pode pular).
// Falas: [quem, texto]. '@' = herói em campo, '@2' = segundo da equipe (ou o próprio herói),
// 'itsu' e 'mei' = moradores da vila, '*' = narração, os demais = chefe da fase.
window.RoninHistoria = {
  1: {
    ini: [
      ['*', 'Toda noite, mil lanternas mantêm fechado o Véu, a fronteira entre os vivos e os espíritos.'],
      ['*', 'Hoje a Lanterna-Mãe sumiu do altar. E o Véu começou a rasgar.'],
      ['@', 'As lanternas da vila criaram dentes. Vamos apagar essas antes de acender as nossas.'],
    ],
    chefe: [
      ['ronin_boss', 'Guardei esta vila por trinta anos. Ninguém nunca agradeceu.'],
      ['@', 'Kagero... foi você quem levou a Lanterna-Mãe?'],
      ['ronin_boss', 'Levar? Não. Eu só parei de vigiar. Agora saque a lâmina.'],
    ],
    fim: [
      ['ronin_boss', 'Boa lâmina. Melhor que a minha, hoje.'],
      ['ronin_boss', 'Siga as sombras até o portal. Quem levou a luz passou por lá, e eu fingi não ver.'],
    ],
  },
  2: {
    ini: [
      ['@2', 'O portal torii está aberto. Do outro lado não tem estrela nenhuma.'],
      ['itsu', 'O que sai do Véu tem fome de lembranças. Repitam o próprio nome enquanto andam.'],
    ],
    chefe: [
      ['shadow', 'Eu sou o que sobra quando uma luz se apaga.'],
      ['shadow', 'Me dê o seu nome. Prometo comer devagar.'],
      ['@', 'O nome fica comigo. A espada, essa eu entrego.'],
    ],
    fim: [['shadow', 'A luz desceu pela raiz... O ogro viu tudo... Ele vê tudo e não conta nada...']],
  },
  3: {
    ini: [
      ['@', 'Cerejeiras floridas fora de época. A raiz do Véu passa bem aqui embaixo.'],
      ['@2', 'E alguém andou cortando. A seiva ainda está quente.'],
    ],
    chefe: [
      ['ogre', 'Pequenos pisam na raiz. Raiz dói. Gorramu esmaga pequenos.'],
      ['@', 'Você protege a raiz? Então estamos do mesmo lado!'],
      ['ogre', 'Todo mundo diz isso. Depois corta.'],
    ],
    fim: [
      ['ogre', 'Pequeno bate forte e não corta raiz. Gorramu gosta.'],
      ['ogre', 'Homens de armadura levaram a luz. Mortos. Marchando para o cemitério atrás do templo.'],
    ],
  },
  4: {
    ini: [
      ['mei', 'O único caminho para o cemitério passa pelo Templo Dourado. Ninguém entra lá no pôr do sol.'],
      ['@', 'Que horas são?'],
      ['mei', 'Pôr do sol.'],
    ],
    chefe: [
      ['golem_boss', 'Mil anos de silêncio. Quem quebrou o voto?'],
      ['@2', 'Foi um acidente. Um acidente com muitos goblins.'],
      ['golem_boss', 'Então o voto passa a ser outro: ninguém sai.'],
    ],
    fim: [['golem_boss', 'Voto... quebrado. Estranho. O peito ficou mais leve. Passem. A porta dos mortos está aberta.']],
  },
  5: {
    ini: [
      ['@', 'Um exército inteiro marchando, e nenhum deles faz sombra.'],
      ['itsu', 'Kurogane nunca perdeu uma batalha. Morreu dormindo, e isso ele não perdoou.'],
    ],
    chefe: [
      ['shogun', 'Com o Véu rasgado, a morte não me cobra mais nada.'],
      ['@', 'E quem paga a conta são os vivos?'],
      ['shogun', 'Os vivos sempre pagam. Ajoelhe-se ou lute de pé.'],
    ],
    fim: [
      ['shogun', 'Então é assim... perder. Não dói tanto quanto eu pensava.'],
      ['shogun', 'A luz não está comigo. O dragão a tomou de mim. Até ele tem medo do escuro.'],
    ],
  },
  6: {
    ini: [
      ['*', 'Dizem que o Véu é só o sonho de um dragão que dorme na lua.'],
      ['@2', 'Então alguém anda tirando o sono dele.'],
    ],
    chefe: [
      ['dragon_boss', 'Cada corte no Véu é um corte em mim. Tomei a luz para enxergar quem me fere.'],
      ['@', 'Viemos costurar, não cortar.'],
      ['dragon_boss', 'Palavras são leves. Mostre com as mãos.'],
    ],
    fim: [
      ['dragon_boss', 'Mãos firmes. Eu acredito em você.'],
      ['dragon_boss', 'Mas na luta a lanterna caiu no lago. E alguma coisa lá embaixo a engoliu.'],
    ],
  },
  7: {
    ini: [
      ['mei', 'O lago está brilhando por baixo da água. Os pescadores foram todos embora.'],
      ['@', 'É a Lanterna-Mãe. Última parada.'],
    ],
    chefe: [
      ['serpent', 'Nunca houve luz no fundo do lago. Agora há. E é minha.'],
      ['@', 'Se ela ficar aí, o Véu inteiro rasga.'],
      ['serpent', 'Que rasgue. Pela primeira vez eu vejo as minhas próprias escamas.'],
    ],
    fim: [
      ['serpent', 'Levem. Mas deixem uma pequena. Só para o fundo não voltar a ser escuro.'],
      ['@', 'Uma, não. Vamos trazer uma nova toda noite.'],
      ['*', 'A Lanterna-Mãe voltou ao altar, o Véu se fechou, e o lago nunca mais ficou no escuro.'],
      ['*', 'Na vila, um velho ronin voltou a fazer a ronda. Desta vez, alguém deixou chá na porta.'],
    ],
  },
};
