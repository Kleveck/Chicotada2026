// Criação de um jogo novo, como no Elifoot 98.

import { randomInt } from './aleatorio.js';
import { criarCalendario } from './calendario.js';
import {
  MOEDA,
  INFLACAO_INICIAL,
  REFERENCIA_TOPO,
  REFERENCIA_FUNDO,
  categoriaNacionalidade,
  salario,
  gerarAgressividade,
  atributosEscondidos,
} from './regras.js';

/** Base de referência da força de cada divisão e passo entre lugares (Elifoot: 52/38/24/10, passo 2). */
export function escalaReferencia(nDivisoes, equipasPorDivisao) {
  const passo = (REFERENCIA_TOPO - REFERENCIA_FUNDO) / ((equipasPorDivisao - 1) * nDivisoes);
  const bases = Array.from({ length: nDivisoes }, (_, d) => REFERENCIA_TOPO - passo * (equipasPorDivisao - 1) * d);
  return { bases, passo };
}

function criarJogador(dados, referencia, idJogador) {
  return {
    id: idJogador,
    nome: dados.nome,
    pais: dados.pais,
    posicao: dados.posicao,
    ...atributosEscondidos(dados.nome, dados.posicao), // b17, b21, b23 e o "*" de craque (+2 em jogo), como no Elifoot
    estrangeiro: categoriaNacionalidade(dados.pais),
    forca: Math.min(Math.max(referencia + 3 - randomInt(7), 1), 50),
    tendencia: 0,
    emCampo: 0, // 1 = titular/em campo
    castigo: 0,
    lesao: 0,
    salario: 0,
    jogos: 0,
    golos: 0,
    golosEpoca: 0,
    lesoes: 0,
    expulsoes: 0,
    agressividade: gerarAgressividade(dados.posicao), // 1 a 5: peso nos cartões
  };
}

/**
 * @param {object} dados  { equipas: [...equipas.json], divisoes: [...divisoes.json] }
 * @param {number} epoca  ano de início
 */
export function criarJogo(dados, epoca = 2026) {
  const porId = new Map(dados.equipas.map((e) => [e.id, e]));
  const ordemGlobal = dados.divisoes.flatMap((d) => d.equipas);
  const total = ordemGlobal.length;
  const equipasPorDivisao = dados.divisoes[0].equipas.length;
  const { bases, passo } = escalaReferencia(dados.divisoes.length, equipasPorDivisao);

  const jogo = {
    epoca,
    jornada: 1,
    totalJornadas: (equipasPorDivisao - 1) * 2,
    inflacao: INFLACAO_INICIAL,
    moeda: MOEDA,
    passoReferencia: passo,
    equipas: {},
    divisoes: [],
    resultados: [], // resultados da última jornada
    historico: [],
    mercado: [], // leilões abertos
    proximoLeilao: 1,
    transferencias: [], // resultado dos leilões da última ronda
    fatorMercado: 1.0, // [0x2b50] do Elifoot: multiplica o preço base das vendas do computador
  };

  let idJogador = 1;
  ordemGlobal.forEach((idEquipa, g) => {
    const e = porId.get(idEquipa);
    // Referência inicial: 50 × (1 − i/N) − 1, mínimo 5 (no Elifoot N = 32)
    const referencia = Math.max(Math.round(50 * (1 - g / total)) - 1, 5);
    const equipa = {
      id: e.id,
      nome: e.nome,
      curto: e.curto,
      cores: e.cores,
      pais: e.pais,
      treinador: null, // nome do treinador humano, se houver
      caixa: referencia * 50_000 * MOEDA.multiplicador,
      caixaInicial: referencia * 50_000 * MOEDA.multiplicador,
      divida: 0,
      moral: 1.0,
      fatorSalarios: 1.0,
      estadio: Math.max(Math.round(referencia * 0.3), 1), // nº de bancadas de 5000 lugares
      precoBilhete: 0, // preço do último jogo em casa (é calculado pelo jogo, ver regras.precoBilhete)
      ocupacao: 0.6, // ocupação média do estádio; o computador constrói bancadas quando passa de 0,8
      contas: { atual: novaConta(), anterior: novaConta(), haDuas: novaConta() },
      jogadores: e.jogadores.map((j) => criarJogador(j, referencia, idJogador++)),
    };
    for (const j of equipa.jogadores) j.salario = salario(j, equipa.fatorSalarios, jogo);
    jogo.equipas[e.id] = equipa;
  });

  dados.divisoes.forEach((d, i) => {
    jogo.divisoes.push({
      nome: d.nome,
      base: bases[i],
      ordem: [...d.equipas], // ordem usada na referência da força (época anterior)
      equipas: [...d.equipas],
      referenciaCaixa: d.equipas.reduce((s, id) => s + jogo.equipas[id].caixaInicial, 0),
      calendario: criarCalendario(d.equipas),
      classificacao: Object.fromEntries(d.equipas.map((id) => [id, novaLinha()])),
    });
  });

  return jogo;
}

export function novaConta() {
  return { bilhetes: 0, vendidos: 0, premios: 0, comprados: 0, salarios: 0, bancadas: 0, juros: 0 };
}

export function novaLinha() {
  return { j: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, p: 0 };
}
