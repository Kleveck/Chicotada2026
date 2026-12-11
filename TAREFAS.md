# Chicotada 2026 — Lista de tarefas

**Versão 1.0 — fechada a 29/10/2026.** Joga-se com amigos pela Tailscale, épocas completas com campeonato de 5 divisões e
Taça, com as regras do Elifoot 98 (lidas do executável) e as decisões do Marco por cima (ver DECISOES.md).

O que entrou na 1.0: plantéis reais do Transfermarkt; motor de jogo, força, moral, finanças, leilões, compra direta,
penáltis, atributos escondidos e craques do Elifoot; transmissão ao vivo partilhada com pausa, substituições, lesões e
expulsões; cartões amarelos e agressividade; tática com 10 formações; mercado com filtros, propostas e renovações;
carreira do treinador (chicotada, convites, ranking) com treinadores do computador; próximo jogo, árbitro e adversário;
estatísticas, resumo de fim de época e palmarés; jogos gravados com nome e cópias de segurança; design "Estádio" com as
cores do clube e modo escuro.

O que fica para depois da 1.0 está nas secções "Mais tarde" e "No fim da lista", e nas caixas por marcar.

Legenda: `[x]` feito · `[ ]` por fazer

Regras e decisões: ver [DECISOES.md](DECISOES.md). Em caso de dúvida, manda o Elifoot 98.

---

## Como jogar agora
- **Para jogar**: `npm run jogar` e abrir `http://localhost:5173`. Os amigos entram por `http://100.104.128.8:5173` (Tailscale ligada).
  Serve tudo a partir de um só endereço e não reinicia quando o código muda; para pôr uma versão nova, parar e voltar a correr.
- Para programar: `npm run dev` (reinicia a cada alteração; não usar enquanto se joga).
- Jogo novo: no ecrã inicial, escrever um nome e "Começar jogo novo". Os jogos ficam em `server/saves/<nome>.json`.
- Servidor de testes ao lado do jogo a sério: `PORT=3101 CHICOTADA_SAVES=<pasta> node server/index.js` (depois de `npm run build`).
- Testar regras sem interface: `node server/scripts/simular-epoca.js 3 42` (3 épocas, semente 42).

## 0. Base do projeto
- [x] Estrutura React (Vite) + Node (Express + Socket.IO)
- [x] Sistema de turnos: a jornada só avança quando todos os treinadores carregam em "Pronto"
- [x] Importador do Transfermarkt → `server/dados/equipas.json` (formato do Elifoot, 20 jogadores)
- [x] Países do Elifoot → `server/dados/paises.json`
- [x] 5 divisões de 8 equipas → `server/dados/divisoes.json`
- [x] Escolher o design → **Estádio** (`mockups/estadio.html`)
- [x] Nome curto e cores de cada equipa → `server/dados/equipas-extra.json`
- [ ] Confirmar as cores marcadas com `"confirmar": true` (9 equipas)
- [x] Treinadores das equipas do computador (nomes inventados)
- [x] Aplicar o design Estádio no cliente React: cores da equipa de cada treinador + botão de modo escuro sempre visível no placard
- [ ] Copiar bandeiras (`FLAGS/*.BMP`) e convertê-las para PNG

## 0.5. Descobrir as regras do Elifoot 98
Antes de programar cada sistema, confirmar como o original funciona (jogo no DOSBox + jogos guardados `.e98`).
- [x] Descodificar a estrutura dos jogos guardados `.e98` (equipas e jogadores) → `server/scripts/ler-e98.js`
- [ ] Identificar os campos que faltam comparando com os ecrãs do jogo original (plantel, jogador, finanças)
- [x] Evolução da força: tendência por minuto jogado/não jogado + atualização por jornada
- [ ] Ordem das equipas na lista da divisão (usada na referência da força)
- [ ] Referência da força para a 5ª divisão: o Elifoot 98 só tem 4 (bases 52/38/24/10) — decidir a base da 5ª
- [x] Valor/preço dos jogadores: fórmula a partir da força
- [x] Salários: fórmula e pagamento por jogo (falta o fator `k`)
- [x] Finanças: bilheteira, espectadores, juros, rubricas do balanço
- [x] Finanças: valores iniciais, moeda, inflação, bancadas, prémios, empréstimo máximo, moral, fator dos salários
- [x] Força inicial dos jogadores (referência ±3, por ordem de nível)
- [x] Preço dos bilhetes: calculado pelo jogo por divisão
- [x] Empréstimos do computador (no Elifoot nunca pedem)
- [ ] Propostas do computador pelos jogadores humanos: regra provisória (não existe no Elifoot 98)
- [x] Craques / jogadores especiais: o `*` vale +2 em jogo; nacionais +3
- [x] Motor de jogo: setores, remate, penáltis, expulsões, lesões, golos anulados, árbitro
- [x] Desempate por penáltis na Taça
- [x] Penáltis do Elifoot no jogo e no desempate da Taça
- [x] Substituições do computador como no Elifoot (só lesões e guarda-redes expulso)
- [x] Regras de despedimento e convites do Elifoot
- [x] Bosman / PLOP: equiparados não contam para o limite de 5 estrangeiros
- [x] Leilões e transferências: origem, quem licita, interesse, oferta do computador, plantel ideal
- [x] Pedidos de aumento e ajuste dos salários do computador
- [x] Vendas, empréstimos e bancadas do computador como no Elifoot; fator de mercado 1,0
- [x] Compra directa com o preço do Elifoot e a regra de quem pode sair
- [x] Confirmar se o nível da equipa pode continuar a vir do valor de mercado do Transfermarkt (só na importação) → sim

## 1. Novo jogo e lobby
- [x] Ecrã inicial: Novo jogo / Carregar jogo
- [x] Lobby: cada amigo entra com o seu nome e escolhe uma equipa (uma equipa por treinador)
- [ ] O anfitrião escolhe as opções e começa o jogo
- [x] Gerar os atributos dos jogadores a partir do nível da equipa, com as regras do Elifoot (força 1–50, salário, valor)
- [x] Atribuir treinadores do computador às restantes equipas
- [x] Reentrar no jogo com o mesmo nome se a ligação cair

## 2. Gestão da equipa (o turno de cada treinador)
- [x] Ecrã do plantel com as colunas do Elifoot: posição, nome, nacionalidade, força, salário, valor, jogos, golos, estado (lesionado/castigado) — sem idade
- [x] Escolher o 11 inicial e os suplentes; a tática (4-4-2, 4-3-3, 3-5-2, …) resulta das posições escolhidas
- [x] Escolha automática do 11 (melhores disponíveis)
- [x] Impedir alinhar jogadores lesionados ou castigados
- [x] Botão "Pronto" fica bloqueado enquanto o 11 for inválido

## 3. Simulação dos jogos
- [x] Calendário: todos contra todos a duas voltas (14 jornadas por divisão de 8)
- [x] Motor de jogo: força do 11 por setor + fator casa + sorte → golos ao minuto
- [x] Ecrã da jornada ao vivo: todos os jogos da divisão ao mesmo tempo, com os golos a aparecer minuto a minuto
- [x] Cartões amarelos e vermelhos, castigos por acumulação
- [x] Lesões com duração em jornadas
- [x] Intervalo: cada treinador humano pode fazer substituições (com "Pronto" para retomar)
- [x] Árbitros (lista do `REFEREE.TXE`)
- [x] Marcadores e estatísticas dos jogadores (jogos, golos)

## 4. Classificações e competições
- [x] Classificação de cada divisão (P, J, V, E, D, GM, GS, DG)
- [x] Melhores marcadores
- [x] Taça de Portugal com eliminatórias entre todas as divisões
- [x] Fim de época: sobem 2, descem 2 entre divisões vizinhas
- [x] Campeão e vencedor da taça guardados no histórico

## 5. Mercado de transferências
- [x] Lista de transferências: pôr jogadores à venda com preço base
- [x] Leilões: várias equipas (humanas e do computador) licitam; ganha a proposta mais alta
- [x] Propostas espontâneas de outros clubes pelos teus jogadores (aceitar/recusar)
- [x] Equipas do computador compram e vendem jogadores
- [x] Limite de 24 jogadores no plantel (como no Elifoot) e mínimo para poder jogar
- [x] Limite de 5 estrangeiros não equiparados (Bosman / PLOP)

## 6. Finanças (todas com a lógica do Elifoot)
- [x] Saldo do clube, receitas e despesas por jornada
- [x] Bilheteira: preço do bilhete, lotação do estádio, assistência depende dos resultados e da divisão
- [x] Salários dos jogadores pagos a cada jornada
- [x] Empréstimos bancários com juros
- [x] Ampliar o estádio
- [x] Prémios de fim de época (campeão, subida, taça)

## 7. Carreira do treinador
- [x] Confiança da direção baseada nos resultados
- [x] A chicotada: despedimento por maus resultados ou saldo negativo
- [x] Convites de outros clubes (no fim de época ou após despedimento)
- [x] Treinador desempregado pode aceitar convites a meio da época
- [x] Histórico do treinador (clubes e saídas)
- [x] Ranking de treinadores (pontuação do Elifoot)
- [x] Separador de estatísticas (marcadores, cartões, recordes, palmarés)
- [x] Compra por cláusula de rescisão
- [x] Lesões e expulsões param o jogo para o treinador decidir

## 8. Fim de época
- [x] Evolução da força dos jogadores segundo as regras do Elifoot (sem idade nem envelhecimento)
- [x] Nova época com as novas divisões

## 9. Guardar e carregar
- [x] Guardar o estado do jogo em ficheiro (JSON) no servidor no fim de cada jornada
- [x] Carregar jogo guardado e os amigos voltarem a entrar com os seus nomes
- [x] Vários jogos guardados com nome

## 10. Jogar com os amigos
- [ ] Testar com 2+ PCs na mesma rede (firewall do Windows)
- [x] `npm run jogar`: build + servidor num só endereço (porta 5173)
- [x] Indicador de quem ainda está a decidir e quem já está pronto em todos os ecrãs
- [ ] Mensagens / chat simples entre treinadores (opcional)
- [x] Resumo de fim de época
- [x] Atributos escondidos e craques como no Elifoot
- [x] Cópias de segurança (3 últimos turnos) e voltar a uma pelo menu
- [x] Ecrã do adversário (a partir do "Próximo jogo")

## Mais tarde (fora da 1ª versão)
- [ ] Renovar contrato negociando com o jogador (pedido, contraproposta, recusa), em vez do aumento fixo de 30%
- [ ] Efeitos visuais e animações
- [ ] Editor de equipas no browser (tipo `EDITEQ.EXE`)
- [ ] Ligas de outro tamanho e mais divisões
- [ ] Competições europeias
- [ ] Atualizar plantéis automaticamente

## No fim da lista (decisão do Marco)
- [ ] Juniores e novos jogadores, como no Elifoot (sem eles nunca entram jogadores novos no jogo)
- [ ] Seleção nacional (separador "Selecção" do Elifoot: convocatórias e jogos internacionais)
