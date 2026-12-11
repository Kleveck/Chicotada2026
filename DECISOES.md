# Chicotada 2026 — Decisões

Decisões tomadas sobre o jogo. Quando uma tarefa entrar em conflito com isto, manda este ficheiro.

---

## Regra geral: fiel ao Elifoot 98

A 1ª versão replica a jogabilidade do Elifoot 98. Mudanças só depois de a versão fiel estar a funcionar.

Sempre que uma regra do Elifoot não for conhecida ao certo, confirma-se no jogo original
(`D:\Games\Elifoot`, a correr no DOSBox) ou nos jogos guardados (`JOGOS/*.e98`) antes de a implementar.
Não se inventam regras "parecidas".

## Jogadores

| Atributo | Decisão |
|---|---|
| Força | De **1 a 50**, como no Elifoot. Muda ao longo do jogo segundo as regras do Elifoot. |
| Idade | **Não existe.** Os jogadores não têm idade nem envelhecem. |
| Valor / preço | Calculado com a **lógica do Elifoot** (a partir da força, etc.). **Não** se usa o valor de mercado do Transfermarkt. |
| Salário | Lógica do Elifoot. |
| Outros dados | Só os que o Elifoot tinha. Nada de atributos novos (altura, pé, contrato, …). |

Dados guardados por jogador nos ficheiros de equipa (como no `.EFT`): nacionalidade, nome, posição.
Os restantes atributos (força, salário, valor, …) são gerados/geridos pelo jogo, como no Elifoot.

## Finanças

Toda a lógica financeira é a do Elifoot 98: receitas, bilheteira, salários, empréstimos, estádio, prémios,
preços de transferência, etc.

## Equipas e divisões

- Só equipas portuguesas, nomes reais (uso não comercial).
- Plantéis atuais a partir das páginas do Transfermarkt guardadas em `Planteis_Transfermarket/`.
- Máximo de 20 jogadores por equipa (limite dos `.EFT`).
- Divisões de 8 equipas; com 40 equipas são 5 divisões. Pode mudar no futuro (`EQUIPAS_POR_DIVISAO` no importador).
- Nome curto e cores (fundo/texto, como no Elifoot) em `server/dados/equipas-extra.json`.

### Uso do Transfermarkt no importador

O valor de mercado do Transfermarkt é usado **só durante a importação**, para:
1. escolher os 20 jogadores de cada plantel;
2. calcular o **nível da equipa** (o mesmo campo que existe nos `.EFT` do Elifoot).

Não fica guardado em lado nenhum e não entra no jogo. *(Aprovado pelo Marco.)*

### Adaptação das escalas do Elifoot a 5 divisões (40 equipas)
O Elifoot tem 32 equipas em 4 divisões. Para manter as mesmas proporções:
- **Referência inicial** da equipa na posição `i` (0 = mais forte, pela ordem de `divisoes.json`):
  `máximo(arredondar(50 × (1 − i/40)) − 1, 5)` (no Elifoot divide por 32).
- **Referência da força durante a época**: mantém o topo (52) e o fundo (−4) da escala do Elifoot, com passo
  `56 / (7 × nº de divisões)` = 1,6 por lugar (no Elifoot é 2). Bases: 52 · 40,8 · 29,6 · 18,4 · 7,2.

### Valores provisórios (até se descobrir o valor real no executável)
- **Preço do bilhete**: calculado pelo jogo por divisão, como no Elifoot (já não é provisório).
- **Bancadas do computador**: regra do Elifoot: ocupação média ≥ 0,8 e caixa > preço + 2 × salários por jogo.
- **Empréstimos do computador**: como no Elifoot, nunca pedem (a condição do Elifoot nunca se cumpre).
- **Penáltis**: regra do Elifoot, no jogo e no desempate da Taça. O marcador é sempre escolhido
  pelo computador (no Elifoot o treinador humano escolhia numa janela; em rede pararia todos).
- **Marcador do golo**: sorteado com peso posição × força.
- **11 inicial**: antes de cada jogo a tática do treinador humano começa **vazia**. Ao carregar em "Pronto" sem tática, a aplicação abre o ecrã de tática; escolher uma formação (ou 11 jogadores à mão) grava logo, sem botão de confirmar.
- **Salários**: como no Elifoot, no fim de cada jornada do campeonato.
  Já não são recalculados à força no fim da época.
- **Mercado** (regras do Elifoot nos leilões, ofertas e limites; provisório o resto):
  - Os leilões resolvem-se no início de cada turno, antes da jornada; as ofertas dos humanos são secretas.
  - Vendas do computador: regra do Elifoot, uma vez por jornada do campeonato.
    Decisão do Marco: as vendas por acaso são 1 em 10 por jornada (no Elifoot 1 em 20), para um mercado mais vivo.
  - Plantel mínimo para vender: 13 jogadores.
  - Salário no novo clube: fórmula dos salários com o fator `k` do comprador.
  - Ainda não há empréstimos de jogadores.
  - Quem pode sair (regra do Elifoot, para leilões, cláusulas, propostas e aumentos): o clube fica com
    pelo menos 11 jogadores e 10 de campo, e nunca vende o único guarda-redes. Os jogadores já em leilão contam como saídos.
  - Um plantel sem guarda-redes disponível (lesionados, castigados) joga sem guarda-redes.
- **Compra por cláusula** = a "compra directa" do Elifoot registado, com o preço do Elifoot. Paga-se antes do jogo e o jogador muda logo, de qualquer equipa, incluindo as dos outros
  treinadores (que deixam de estar prontos e têm de rever a tática). Os jogadores de que o clube mais precisa não estão
  à venda. Os jogadores em leilão compram-se no leilão. Quem foi comprado assim não pode voltar a sair no mesmo turno.
  Nota: com esta regra a compra direta sai ~5–11 × o valor do jogador, mais barata do que os leilões (~20 ×).
- **Propostas do computador pelos jogadores humanos** (provisório, não se encontrou no Elifoot 98): em cada turno, com
  20% de probabilidade, o clube do computador mais interessado faz uma proposta (calculada como as ofertas dos leilões).
  Aceitar vende logo; a proposta caduca no turno seguinte.
- **Cartões amarelos** (não existem no Elifoot 98; decisão do Marco): ~3,5 por jogo (3% por minuto e por equipa).
  O 2º amarelo no mesmo jogo é vermelho (1 jogo de castigo) e não conta para a acumulação. 5 amarelos acumulados = 1 jogo
  de castigo. A acumulação volta a zero no fim de cada época. Os vermelhos diretos continuam com a regra do Elifoot.

- **Agressividade** (decisão do Marco; atributo novo, não existe no Elifoot): cada jogador tem um perfil de 1 a 5
  (Calmo, Tranquilo, Normal, Duro, Muito agressivo), gerado ao acaso com a posição (os defesas são mais duros). Quem leva
  um cartão é sorteado com peso na agressividade, e equipas mais agressivas levam mais amarelos.
- **Preço pela força** (decisão do Marco): o valor do Elifoot é multiplicado por (força / 30)^1,5 — força 50 vale 2,2 ×,
  40 vale 1,5 ×, 30 igual, 20 vale 0,5 ×. Entra nos leilões, propostas, compra direta e preço sugerido.
- **Quem é comprado** (leilão, cláusula ou proposta) fica com contrato até ao fim da época: não pode voltar a ser
  transferido nessa época, nem por quem o comprou (decisão do Marco). Com isto há menos transferências por época
  (~60 em vez de ~110), porque o computador já não revende quem acabou de comprar.
- **Renovar contrato** (decisão do Marco): na ficha do jogador. O salário passa a 1,3 × (o maior entre o atual e o da
  fórmula) e ninguém o pode comprar (cláusula ou propostas) até ao fim da época. Uma vez por época.
- **Limite de Bosman/PLOP** (decisão do Marco; o Elifoot 98 não tinha): no máximo 10 equiparados para contratar
  (humanos e computador). Com 5, 33 das 40 equipas começavam no limite e o mercado parava. Mostra-se como o dos
  estrangeiros: "Limite Estrangeiros X/5" e "Limite Bosman/PLOP X/10".
- O limite de 5 estrangeiros só impede contratar mais; os plantéis reais podem ter mais. Os erros do mercado aparecem
  também como notificação.
- **Cartões** (decisão do Marco): ~0,6 vermelhos por jogo, contando os segundos amarelos — só 45% dos vermelhos diretos
  da regra do Elifoot acontecem, e ~3,5 amarelos por jogo.
- **Atributos escondidos** (regra do Elifoot): b17, b21, b23 e a marca de craque (`*`, +2 em jogo) saem do
  nome do jogador. Entram no valor, no fator da equipa (compra direta; com b17 = −1 o clube nunca vende) e nos penáltis.
  Os jogos gravados antes receberam-nos uma vez.
- **Cópias de segurança**: no início de cada turno guarda-se uma cópia do jogo (ficam as 3 últimas, em
  saves/copias/<jogo>/). No menu do jogo pode-se voltar a uma delas (para todos; cada um volta a entrar). As gravações
  são feitas num ficheiro temporário e só depois trocadas, para um corte a meio não estragar o jogo.
- **Adversário**: carregando no adversário do "Próximo jogo" vê-se o plantel dele, o 11 mais provável, a força média,
  a moral, a classificação e a forma (os últimos 5 resultados).
- **Lesão**: o lesionado tem de ser substituído antes de retomar o jogo, a não ser que já não haja substituições ou
  ninguém no banco que possa entrar. Com o jogo parado por uma lesão ou expulsão também não se pode "Saltar".
- **Guarda-redes expulso**: se houver guarda-redes no banco e substituições, é obrigatório pô-lo (sai um jogador de
  campo); o jogo não retoma nem há "Pronto" ao intervalo sem isso. O computador faz o mesmo sozinho.
- **Árbitro designado antes do jogo** (e a Taça sorteada antes do turno): o painel "Próximo jogo" mostra o adversário,
  casa ou fora, o árbitro e a sua tendência para cada equipa (a influência do Elifoot, 0–10, casa +2).

## Carreira do treinador (regras do Elifoot)

- Todas as equipas têm treinador: os humanos e os do computador (nomes inventados; há também treinadores do computador
  sem clube, à espera de lugar).
- **Ranking**: em cada jogo (campeonato e Taça) o treinador soma vitória em casa 2, fora 3; empate em casa 1, fora 2.
- **Chicotada**: depois de uma derrota ou empate, quem tem 10 ou mais jogos no clube e a moral da equipa (antes do jogo)
  ≤ 0,65 é despedido — humanos e computador. O dinheiro não conta.
- **Substituto e convites**: o clube escolhe, pelo currículo (vitórias, empates, pontos), entre os treinadores com
  clube cuja equipa tem moral ≥ 1,25 e é 11 a 19 pontos de força média mais fraca; os sem clube só entram se o clube
  for fraco (força média < 15), e aí os humanos vêm primeiro. Na última jornada só se contratam treinadores do computador.
  Adaptação ao jogo em rede: o clube contrata logo o primeiro do computador, e os humanos que estavam à frente dele
  recebem um convite (vale este turno e o seguinte); se um aceitar, fica com o lugar. Aceitar deixa o clube atual,
  que contrata outro treinador.
- **Entrar num jogo gravado**: numa equipa que já tem treinador entra-se com o nome dele (não se pode mudar). Numa equipa
  sem treinador entra um treinador novo. Um treinador sem clube entra pelo nome e só pode aceitar convites.
- **Pedido de aumento**: tem de ter resposta antes de carregar em "Pronto" (separador Direção).
- O painel "Treinador" mostra a pontuação, os jogos no clube e avisa quando a moral põe o lugar em risco.

## Estatísticas

Dividido em submenus, como o Mercado: Marcadores, Jogadores, Disciplina, Equipas e recordes, Treinadores, Palmarés e
Fim de época.

Separador com os 10 melhores marcadores (da época e de sempre), amarelos e expulsões (da época e de sempre), os mais
utilizados, as lesões, os mais fortes, o melhor ataque, a melhor defesa e mais vitórias por divisão, os recordes
(maior goleada e maior assistência, da época e de sempre) e o palmarés (campeões, Taça e títulos por clube).
- **Resumo da época**: quando a época acaba, o resumo (campeões, Taça, melhor marcador, prémios, a tua época com lugar,
  Taça, melhor marcador e finanças, classificações finais com subidas e descidas, recordes) aparece por cima do jogo a
  todos os treinadores e só fecha quando um deles carrega em "Continuar" (fecha para todos). É o servidor que guarda
  que o resumo está por ver. Nas Estatísticas, o quadro "Fim de época" mostra os resumos anteriores, com um seletor de
  época (os botões "Resumo" do palmarés escolhem a época).
- **Taça de Portugal**: eliminatórias depois das jornadas 6, 8, 10 e 12 e **final depois da última jornada** (decisão do
  Marco; no Elifoot a final era depois da 12ª). Cada uma é um turno à parte, com intervalo. O fim de época (prémios,
  subidas e descidas) só acontece depois da final.
  Entram as 32 equipas das 4 primeiras divisões (a 5ª divisão não joga a Taça, como as equipas fora das divisões no Elifoot).
  Sorteio ao acaso, joga em casa a primeira sorteada. Empate → penáltis (regra do Elifoot).
  Moral no desempate: vencedor em casa 1,5 / fora 2,0, vencido 0 (os dois casos de moral do Elifoot que sobravam — hipótese).
  Prémio de 5 M € ao vencedor; o campeão da 1ª divisão recebe 15 M €.

## Multijogador

- Vários jogos gravados com nome; o servidor tem **um jogo aberto de cada vez** e todos os ligados jogam esse.
  Menu do jogo (☰ no placard): Gravar, Sair (deixa de treinar mas a equipa continua a ser sua) e Fechar jogo (para todos).

- Durante o jogo (da 1ª parte até ao fim da transmissão da 2ª) só o separador "Jogo" está disponível. No fim, todos vão para o Plantel, com o resultado dos leilões em que licitaram.
- A transmissão corre no servidor: o minuto, a velocidade (450 / 150 / 50 ms por minuto) e o "Saltar" são iguais para todos.

- Cada jornada tem duas paragens: antes do jogo (tática, mercado) e ao intervalo (substituições). Em ambas, a jornada
  só continua quando todos carregarem em "Pronto".
- O jogo é simulado minuto a minuto ao ritmo do relógio do servidor (o resultado não está decidido de antemão).
- **Pausa**: qualquer treinador pode carregar em ⏸ Pausar; o jogo para para todos e qualquer um o retoma (▶ Retomar).
  Com o jogo em pausa pode-se substituir (máx. 3 por jogo, como ao intervalo); a substituição conta a partir desse minuto.
- Se o servidor reiniciar a meio de um jogo, o jogo é reaberto em pausa no minuto em que estava.
- **Lesão ou expulsão** (vermelho direto ou 2º amarelo) numa equipa com treinador ligado: o jogo para para todos e só
  esse treinador o pode retomar. Ou faz uma substituição (para um lesionado escolhe quem entra; o jogo continua
  sozinho), ou carrega em "Retomar" para continuar assim. Se o treinador sair, qualquer um pode retomar. No último
  minuto de cada parte e no "Saltar" não se para: o lesionado é substituído automaticamente.
- Ao intervalo só esperam pelo "Pronto" os treinadores cujas equipas estão a jogar.
- Golos nos jogos com equipas de treinadores humanos aparecem a todos numa notificação breve. No jogo do treinador
  mostram-se os cartões, e nas substituições os amarelados (🟨) e quem está a um amarelo do castigo.
- Importação: um jogador que está na página da equipa A e da equipa B (mesmo id no Transfermarkt) fica só na equipa A.
  Os jogos gravados antes disto foram corrigidos uma vez (a cópia na equipa B passa a ser outro jogador dessa equipa).
- Jogo ao vivo: por baixo de cada equipa só aparecem os marcadores (nome e minuto) e os cartões (símbolos). Na pausa
  e ao intervalo aparece a **ficha de jogo** detalhada (todos os acontecimentos, substituições, árbitro, público); por
  defeito é a do jogo do treinador, e carregando noutro jogo vê-se a dele. Mostra a tendência do árbitro nesse jogo e
  fica ao lado da caixa de substituições (empilhadas em ecrãs estreitos).
- Tática: formações 4-4-2, 4-3-3, 3-5-2, 4-5-1, 5-3-2, 3-4-3, 5-4-1, 4-2-4, 3-6-1 e 5-2-3. "Pôr os melhores" mantém a
  formação (sem nenhuma, escolhe o melhor guarda-redes e os 10 melhores de campo), contando força +3 se for português
  e +2 se for craque, como no jogo.
- O Mercado está dividido em submenus (Leilões, Comprar por cláusula, Vender, Transferências), com filtros por posição,
  intervalo de força, intervalo de preço, divisão e nome.

- Cada treinador joga no seu PC; os amigos fora de casa ligam-se pela Tailscale (http://100.104.128.8:5173).
- Turnos como o hot seat do Elifoot: cada treinador faz as suas tarefas e carrega em "Pronto";
  a jornada só avança quando todos estiverem prontos.
- Uma equipa por treinador.

## Interface

- Design **Estádio** (`mockups/estadio.html`).
- **Barra do jogo** (placard escuro) sempre no topo: menu e modo escuro à esquerda, "CHICOTADA 2026" ao meio, o nome
  do jogo aberto à direita. Fora de um jogo as cores do ambiente são escolhidas ao acaso de cada vez.
- **Barra da equipa** por baixo, numa faixa às riscas com as cores da camisola: escudo, nome do clube e do treinador,
  divisão, época, jornada (ou eliminatória da Taça) e caixa, e os separadores do jogo.
- As cores do ambiente são as da equipa que o treinador está a treinar (mudam se mudar de clube).
- Modo escuro com o mesmo design, num botão sempre visível no placard, em qualquer ecrã.
  A escolha fica guardada no browser de cada jogador.

## Projeto

- Por agora tudo fica só local, sem commits.
