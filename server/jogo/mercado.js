// Mercado de transferências por leilão, com as regras do Elifoot 98.

import { random, randomInt } from './aleatorio.js';
import { movimento } from './jornada.js';
import {
  MAX_JOGADORES,
  MAX_ESTRANGEIROS,
  MAX_EQUIPARADOS,
  PLANTEL_IDEAL,
  POSICOES,
  mediaForca,
  salario,
  valor,
  clausula,
  fatorEquipa,
} from './regras.js';

// Provisório: probabilidade de um treinador humano receber uma proposta do computador em cada jornada (decisão do Marco)
const PROB_PROPOSTA = 0.2;
// Vendas por acaso do computador: no Elifoot 1 em 20 por jornada; decisão do Marco: 1 em 10, para um mercado mais vivo
const VENDA_AO_ACASO = 10;

const arredondarMil = (v) => Math.round(v / 1000) * 1000;
const salariosPorJogo = (e) => e.jogadores.reduce((s, j) => s + j.salario, 0);
const contar = (e, pos) => e.jogadores.filter((j) => j.posicao === pos).length;
const estrangeiros = (e) => e.jogadores.filter((j) => j.estrangeiro === 2).length;
const equiparados = (e) => e.jogadores.filter((j) => j.estrangeiro === 1).length;
const LIMITE_EQUIPARADOS = `Limite de Bosman/PLOP: já tens ${MAX_EQUIPARADOS} (os portugueses e os estrangeiros não contam).`;

function idealDe(equipa) {
  return PLANTEL_IDEAL[Math.min(Math.floor(mediaForca(equipa) / 10), 5)];
}

/** Interesse de uma equipa num jogador */
export function interesse(equipa, jogador) {
  const F = mediaForca(equipa);
  const ideal = idealDe(equipa);
  const p = POSICOES.indexOf(jogador.posicao);
  let x = jogador.forca / (F + 5);
  x *= (ideal[p] + 1) / (contar(equipa, jogador.posicao) + 1);
  x *= ideal[4] / Math.pow(equipa.jogadores.length + 1, 0.25);
  x *= Math.pow(Math.max(F, 1), 0.1);
  if (jogador.posicao === 'GR' && contar(equipa, 'GR') === 1) x *= 1.5;
  const n = estrangeiros(equipa);
  x *= jogador.estrangeiro === 0 ? 1.5 + 0.05 * n : jogador.estrangeiro === 1 ? 1.15 + 0.05 * n : 1.0;
  if (jogador.craque) x *= 1.1;
  return x;
}

/** Pode esta equipa licitar neste leilão? Devolve '' se puder, ou o motivo. */
export function podeLicitar(jogo, equipa, leilao) {
  const vendedor = jogo.equipas[leilao.vendedor];
  const jogador = vendedor.jogadores.find((j) => j.id === leilao.jogadorId);
  if (!jogador) return 'O jogador já não está disponível.';
  if (equipa.id === vendedor.id) return 'É um jogador teu.';
  if (equipa.treinador && vendedor.treinador) return 'Dois treinadores humanos não podem negociar em leilão.';
  const pendentes = jogo.mercado.filter((l) => l.ofertas[equipa.id] && l.id !== leilao.id).length;
  if (equipa.jogadores.length + pendentes >= MAX_JOGADORES) return `O plantel não pode passar de ${MAX_JOGADORES} jogadores.`;
  if (jogador.estrangeiro === 2 && estrangeiros(equipa) >= MAX_ESTRANGEIROS) {
    return `Limite de estrangeiros: já tens ${MAX_ESTRANGEIROS} (os portugueses e os equiparados Bosman/PLOP não contam).`;
  }
  if (jogador.estrangeiro === 1 && equiparados(equipa) >= MAX_EQUIPARADOS) return LIMITE_EQUIPARADOS;
  if (equipa.caixa < leilao.base) return 'Não tens dinheiro para o preço base.';
  return '';
}

/** Oferta de uma equipa do computador */
export function ofertaComputador(equipa, leilao, jogador, jogo) {
  const p = POSICOES.indexOf(jogador.posicao);
  // No Elifoot a comparação é de igualdade: com o número ideal exato nessa posição não oferece
  if (contar(equipa, jogador.posicao) === idealDe(equipa)[p]) return 0;

  // No Elifoot a folga conta os salários por jogo mais o salário que o jogador vai ganhar no novo clube
  const novoSalario = salario(jogador, equipa.fatorSalarios, jogo);
  let oferta = valor(jogador, jogo) * interesse(equipa, jogador);
  const m = (equipa.caixa - oferta) / (salariosPorJogo(equipa) + 1 + novoSalario);
  if (m < 3) oferta = equipa.caixa - 3 * (salariosPorJogo(equipa) + novoSalario);
  else if (m > 5) oferta = (oferta * Math.log(m)) / 1.6;

  const fora = jogador.lesao + jogador.castigo;
  if (fora > 0) oferta /= 1 + 0.1 * Math.log(fora);

  oferta = arredondarMil(Math.min(oferta, equipa.caixa));
  return oferta >= leilao.base ? oferta : 0;
}

/** Põe um jogador em leilão */
export function porEmLeilao(jogo, equipa, jogador, base, origem) {
  if (jogo.mercado.some((l) => l.jogadorId === jogador.id)) return null;
  const leilao = {
    id: jogo.proximoLeilao++,
    jogadorId: jogador.id,
    vendedor: equipa.id,
    base: Math.max(arredondarMil(base), 1000),
    origem,
    ofertas: {}, // idEquipa -> valor (só as dos treinadores humanos ficam aqui antes da resolução)
  };
  jogo.mercado.push(leilao);
  return leilao;
}

export function precoSugerido(jogador, jogo) {
  return arredondarMil(valor(jogador, jogo) * (jogo.fatorMercado ?? 1) * 1.6);
}

/** Resolve todos os leilões: junta as ofertas do computador às dos humanos e transfere para a mais alta. */
export function resolverLeiloes(jogo) {
  const transferencias = [];
  for (const leilao of jogo.mercado) {
    const vendedor = jogo.equipas[leilao.vendedor];
    const jogador = vendedor.jogadores.find((j) => j.id === leilao.jogadorId);
    if (!jogador) continue;

    const ofertas = [];
    for (const equipa of Object.values(jogo.equipas)) {
      if (podeLicitar(jogo, equipa, leilao)) continue;
      const v = equipa.treinador ? leilao.ofertas[equipa.id] ?? 0 : ofertaComputador(equipa, leilao, jogador, jogo);
      if (v >= leilao.base && v <= equipa.caixa) ofertas.push({ equipa, v });
    }
    // Ganha a mais alta; em empate, a primeira (como no Elifoot)
    const vencedora = ofertas.reduce((melhor, o) => (!melhor || o.v > melhor.v ? o : melhor), null);
    if (!vencedora) {
      transferencias.push({
        jogador: jogador.nome, posicao: jogador.posicao, de: vendedor.id, para: null, valor: 0,
        ofertasHumanas: { ...leilao.ofertas },
      });
      continue;
    }

    const comprador = vencedora.equipa;
    transferir(jogo, vendedor, comprador, jogador, vencedora.v);
    transferencias.push({
      jogador: jogador.nome,
      posicao: jogador.posicao,
      forca: jogador.forca,
      de: vendedor.id,
      para: comprador.id,
      valor: vencedora.v,
      ofertas: ofertas.length,
      ofertasHumanas: { ...leilao.ofertas }, // o servidor só mostra a cada treinador a sua
    });
  }
  jogo.mercado = [];
  jogo.transferencias = transferencias;
  return transferencias;
}

/** Passa o jogador para o comprador, paga ao vendedor e limpa o que dependia do jogador no clube antigo */
export function transferir(jogo, vendedor, comprador, jogador, preco) {
  vendedor.jogadores = vendedor.jogadores.filter((j) => j.id !== jogador.id);
  if (vendedor.escalacao) {
    vendedor.escalacao.titulares = vendedor.escalacao.titulares.filter((id) => id !== jogador.id);
    // A tática do treinador humano deixa de ter 11: tem de a escolher outra vez
    if (vendedor.treinador && vendedor.escalacao.titulares.length < 11) vendedor.taticaTurno = null;
  }
  if (vendedor.pedidoAumento?.jogadorId === jogador.id) vendedor.pedidoAumento = null;
  vendedor.propostas = (vendedor.propostas ?? []).filter((p) => p.jogadorId !== jogador.id);
  jogo.mercado = jogo.mercado.filter((l) => l.jogadorId !== jogador.id);
  jogador.emCampo = 0;
  jogador.salario = salario(jogador, comprador.fatorSalarios, jogo);
  // Quem chega fica com contrato até ao fim da época: não pode voltar a ser transferido nesta época (decisão do Marco)
  jogador.contratadoEpoca = jogo.epoca;
  jogador.renovadoEpoca = jogo.epoca;
  comprador.jogadores.push(jogador);
  movimento(vendedor, preco, 'vendidos');
  movimento(comprador, -preco, 'comprados');
}

/**
 * O jogador pode sair do clube? Devolve '' ou o motivo. Os jogadores já em leilão contam como saídos.
 * O Elifoot não vende se o clube ficar com menos de 11 jogadores ou de 10 jogadores de campo, nem o único
 * guarda-redes, nem um jogador que está a ser transferido.
 */
export function podeSerVendido(jogo, equipa, jogador) {
  const aSair = new Set(jogo.mercado.filter((l) => l.vendedor === equipa.id && l.jogadorId !== jogador.id).map((l) => l.jogadorId));
  const ficam = equipa.jogadores.filter((j) => !aSair.has(j.id));
  const gr = ficam.filter((j) => j.posicao === 'GR').length;
  if (ficam.length <= 11) return `O ${equipa.nome} não pode ficar com menos de 11 jogadores.`;
  if (jogador.posicao === 'GR' && gr <= 1) return `${jogador.nome} é o único guarda-redes do ${equipa.nome}.`;
  if (jogador.posicao !== 'GR' && ficam.length - gr <= 10) return `O ${equipa.nome} não pode ficar com menos de 10 jogadores de campo.`;
  if (jogador.contratadoEpoca === jogo.epoca) return `${jogador.nome} chegou ao clube nesta época: só pode sair na próxima.`;
  return '';
}

/** Pode esta equipa comprar já este jogador por este preço? Devolve '' ou o motivo. */
export function podeComprar(jogo, equipa, vendedor, jogador, preco) {
  if (equipa.id === vendedor.id) return 'É um jogador teu.';
  if (equipa.jogadores.length >= MAX_JOGADORES) return `O plantel não pode passar de ${MAX_JOGADORES} jogadores.`;
  if (jogador.estrangeiro === 2 && estrangeiros(equipa) >= MAX_ESTRANGEIROS) return `Limite de estrangeiros: já tens ${MAX_ESTRANGEIROS} (os portugueses e os equiparados Bosman/PLOP não contam).`;
  if (jogador.estrangeiro === 1 && equiparados(equipa) >= MAX_EQUIPARADOS) return LIMITE_EQUIPARADOS;
  const motivo = podeSerVendido(jogo, vendedor, jogador);
  if (motivo) return motivo;
  if (equipa.caixa < preco) return 'Não tens dinheiro para isso.';
  return '';
}

/**
 * Compra direta (a "cláusula de rescisão"), com o preço do Elifoot (regras.clausula). O jogador muda logo de clube.
 * Como qualquer jogador comprado, fica com contrato até ao fim da época (não volta a sair nesta época).
 */
export function pagarClausula(jogo, comprador, jogadorId) {
  const vendedor = Object.values(jogo.equipas).find((e) => e.jogadores.some((j) => j.id === jogadorId));
  if (!vendedor) return { erro: 'Esse jogador já não existe.' };
  const jogador = vendedor.jogadores.find((j) => j.id === jogadorId);
  if (jogo.mercado.some((l) => l.jogadorId === jogador.id)) return { erro: `${jogador.nome} está em leilão: licita no leilão.` };
  if (jogador.contratadoEpoca === jogo.epoca) return { erro: `${jogador.nome} chegou ao ${vendedor.nome} nesta época: só pode sair na próxima.` };
  if (renovado(jogo, jogador)) return { erro: `${jogador.nome} renovou contrato: não sai até ao fim da época.` };
  const preco = clausula(jogador, jogo, vendedor);
  if (!preco) return { erro: `O ${vendedor.nome} não vende ${jogador.nome}: precisa dele.` };
  const motivo = podeComprar(jogo, comprador, vendedor, jogador, preco);
  if (motivo) return { erro: motivo };
  transferir(jogo, vendedor, comprador, jogador, preco);
  return { vendedor, jogador, preco };
}

/**
 * Propostas do computador pelos jogadores dos treinadores humanos (provisório: não se encontrou isto no Elifoot 98).
 * Em cada jornada, com 20% de probabilidade, o clube do computador mais interessado faz uma proposta pelo jogador
 * que mais quer, calculada como as ofertas nos leilões. A proposta vale até ao fim do turno seguinte.
 */
export function propostasComputador(jogo) {
  const computador = Object.values(jogo.equipas).filter((e) => !e.treinador);
  for (const equipa of Object.values(jogo.equipas)) {
    if (!equipa.treinador) continue;
    equipa.propostas = [];
    if (random() >= PROB_PROPOSTA) continue;
    let melhor = null;
    for (const jogador of equipa.jogadores) {
      if (jogo.mercado.some((l) => l.jogadorId === jogador.id) || renovado(jogo, jogador) || podeSerVendido(jogo, equipa, jogador)) continue;
      const base = valor(jogador, jogo);
      for (const comprador of computador) {
        if (podeComprar(jogo, comprador, equipa, jogador, base)) continue;
        const v = ofertaComputador(comprador, { base }, jogador, jogo);
        if (v > 0 && (!melhor || v > melhor.valor)) melhor = { jogadorId: jogador.id, equipaId: comprador.id, valor: v };
      }
    }
    if (melhor) equipa.propostas.push({ id: jogo.proximoLeilao++, ...melhor });
  }
}

/** O jogador renovou contrato nesta época? Então ninguém o pode comprar (cláusula ou propostas) até ao fim da época. */
export const renovado = (jogo, jogador) => jogador.renovadoEpoca === jogo.epoca;

// Renovar custa um aumento de 30% sobre o salário que a fórmula dá agora (ou o atual, se for maior) — decisão do Marco
const AUMENTO_RENOVACAO = 1.3;

/** Renovação de contrato pelo treinador: salário mais alto e o jogador fica fora do mercado até ao fim da época */
export function renovarContrato(jogo, equipa, jogadorId) {
  const jogador = equipa.jogadores.find((j) => j.id === jogadorId);
  if (!jogador) return { erro: 'Esse jogador não é teu.' };
  if (renovado(jogo, jogador)) return { erro: `${jogador.nome} já renovou nesta época.` };
  if (jogo.mercado.some((l) => l.jogadorId === jogador.id)) return { erro: `${jogador.nome} está à venda: retira-o do leilão primeiro.` };
  const passo = 50 * jogo.moeda.multiplicador;
  const base = Math.max(jogador.salario, salario(jogador, equipa.fatorSalarios, jogo));
  jogador.salario = Math.round((base * AUMENTO_RENOVACAO) / passo) * passo;
  jogador.renovadoEpoca = jogo.epoca;
  if (equipa.pedidoAumento?.jogadorId === jogador.id) equipa.pedidoAumento = null;
  equipa.propostas = (equipa.propostas ?? []).filter((p) => p.jogadorId !== jogador.id);
  return { jogador };
}

/** Resposta do treinador a uma proposta do computador */
export function responderProposta(jogo, equipa, propostaId, aceitar) {
  const proposta = (equipa.propostas ?? []).find((p) => p.id === propostaId);
  if (!proposta) return { erro: 'Essa proposta já não existe.' };
  equipa.propostas = equipa.propostas.filter((p) => p !== proposta);
  if (!aceitar) return {};
  const comprador = jogo.equipas[proposta.equipaId];
  const jogador = equipa.jogadores.find((j) => j.id === proposta.jogadorId);
  if (!jogador) return { erro: 'O jogador já não está no plantel.' };
  const motivo = podeComprar(jogo, comprador, equipa, jogador, proposta.valor);
  if (motivo) return { erro: `O ${comprador.nome} já não pode comprar: ${motivo}` };
  transferir(jogo, equipa, comprador, jogador, proposta.valor);
  return { jogador, comprador };
}

/**
 * Vendas das equipas do computador, como no Elifoot. A partir da 2ª jornada, uma equipa do computador põe
 * um jogador em leilão quando:
 *   - a caixa não chega para 3 jornadas de salários (caixa / 3 < salários por jogo); ou
 *   - calha uma vez em vinte (Random(20) = 0; aqui 1 em VENDA_AO_ACASO, decisão do Marco); ou
 *   - tem 5 estrangeiros e pelo menos 21 jogadores (então vende um estrangeiro).
 * Vende o jogador de que menos precisa (o menor fator da equipa) que possa sair; preço base = valor × fator
 * de mercado × 1,6.
 */
export function computadorVende(jogo) {
  if (jogo.jornada <= 1) return;
  for (const equipa of Object.values(jogo.equipas)) {
    if (equipa.treinador) continue;
    const cincoEstrangeiros = estrangeiros(equipa) >= MAX_ESTRANGEIROS;
    const semDinheiro = equipa.caixa / 3 < salariosPorJogo(equipa);
    const vende = semDinheiro || randomInt(VENDA_AO_ACASO) === 0 || (cincoEstrangeiros && equipa.jogadores.length >= 21);
    if (!vende) continue;
    let escolhido = null;
    let menor = 0;
    for (const j of equipa.jogadores) {
      if (cincoEstrangeiros && j.estrangeiro !== 2) continue;
      if (podeSerVendido(jogo, equipa, j) || jogo.mercado.some((l) => l.jogadorId === j.id)) continue;
      const f = fatorEquipa(equipa, j);
      if (!escolhido || f < menor) {
        escolhido = j;
        menor = f;
      }
    }
    if (escolhido) porEmLeilao(jogo, equipa, escolhido, precoSugerido(escolhido, jogo), 'computador');
  }
}
