// Constantes e fórmulas do Elifoot 98.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { random } from './aleatorio.js';

const pastaDados = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dados');
const { BOSMAN, PLOP } = JSON.parse(readFileSync(path.join(pastaDados, 'grupos-paises.json'), 'utf8'));

// Registo da moeda "Euros" do Elifoot
export const MOEDA = {
  nome: 'Euros',
  multiplicador: 4,
  passoEmprestimo: 500_000,
  premios: { campeao: 15_000_000, taca: 5_000_000, melhorMarcador: 3_000_000 },
  passoBilhete: 2.0, // o preço dos bilhetes é arredondado a múltiplos deste valor
};

export const INFLACAO_INICIAL = 2.0;
export const INFLACAO_MIN = 0.5;
export const INFLACAO_MAX = 10;

export const MAX_JOGADORES = 24;
export const MAX_ESTRANGEIROS = 5;
// Decisão do Marco (o Elifoot 98 não tinha): no máximo 10 equiparados Bosman/PLOP para contratar
export const MAX_EQUIPARADOS = 10;
export const LUGARES_POR_BANCADA = 5000;
export const MAX_BANCADAS = 24;
export const JUROS_POR_JOGO = 0.05;

export const POSICOES = ['GR', 'DEF', 'MED', 'AV'];

// Referência da força: no Elifoot (4 divisões de 8) as bases são 52, 38, 24, 10 e cada lugar desce 2.
// Generalizado para qualquer nº de divisões mantendo o topo (52) e o fundo (−4) da escala.
export const REFERENCIA_TOPO = 52;
export const REFERENCIA_FUNDO = -4;

export const MORAL_PESO = 0.85;
export const MORAL_ALVO = {
  vitoriaCasa: { casa: 2.0, fora: 0.0 },
  empate: { casa: 0.8, fora: 1.3 },
  vitoriaFora: { casa: 0.0, fora: 2.5 },
};

// Plantel ideal do computador por força média (L = média div 10): GR, DEF, MED, AV, total
export const PLANTEL_IDEAL = [
  [3, 8, 7, 3, 22],
  [3, 8, 7, 4, 22],
  [3, 8, 8, 5, 23],
  [4, 8, 8, 5, 24],
  [4, 9, 8, 5, 25],
  [4, 9, 8, 5, 26],
];

/** 0 = nacional, 1 = equiparado (Bosman/PLOP), 2 = estrangeiro */
export function categoriaNacionalidade(pais, paisClube = 'POR') {
  if (pais === paisClube) return 0;
  const grupoDoClube = (lista) => lista.includes(paisClube) && lista.includes(pais);
  return grupoDoClube(BOSMAN) || grupoDoClube(PLOP) ? 1 : 2;
}

const arredondarA = (valor, passo) => Math.round(valor / passo) * passo;

/** Salário */
export function salario(jogador, k, jogo) {
  const C = jogo.moeda.multiplicador;
  const bruto = Math.sqrt(k) * 35 * C * jogo.inflacao * Math.pow(jogador.forca, 1.04) * Math.pow(1000, 0.04);
  let s = Math.round(bruto / 50 / C) * 50 * C;
  s = Math.min(Math.max(s, 50 * C), 50_000 * C);
  if (jogador.lesao > 0) s = Math.max(s, jogador.salario ?? 0);
  return s;
}

/**
 * Valor do jogador (os 3 campos de ajuste do Elifoot ficam a 0) × (força / 30)^1,5 — decisão do Marco, para os
 * fortes custarem bastante mais: força 50 vale 2,2 × o do Elifoot, 40 vale 1,5 ×, 30 igual, 20 vale 0,5 ×.
 */
export function valor(jogador, jogo) {
  const ajuste = 1 - 0.04 * (jogador.b17 ?? 0) - 0.02 * (jogador.b21 ?? 0) + 0.02 * (jogador.b23 ?? 0);
  const elifoot = 2000 * Math.pow(jogador.forca, 1.04) * jogo.moeda.multiplicador * jogo.inflacao * ajuste;
  return Math.round(elifoot * Math.pow(jogador.forca / 30, 1.5));
}

/**
 * Atributos escondidos e marca de craque, como o Elifoot os dá a cada jogador quando cria o jogo: saem do
 * nome. S = soma dos códigos das letras; b17 = 5 − arredondar(√(S mod 36)) (nos defesas, (b17 + 2) mod 6);
 * b23 = S mod 10 + 1; b21 = S mod 11; craque ("*", +2 em jogo) se b23 ≥ 8 e for médio ou avançado.
 */
export function atributosEscondidos(nome, posicao) {
  let S = 0;
  for (const c of nome) S += c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63; // fora do Windows-1252 conta como "?"
  let b17 = 5 - Math.round(Math.sqrt(S % 36));
  if (posicao === 'DEF') b17 = (b17 + 2) % 6;
  const b23 = (S % 10) + 1;
  return { b17, b21: S % 11, b23, craque: b23 >= 8 && (posicao === 'MED' || posicao === 'AV') };
}

/** Agressividade de um jogador novo, de 1 (calmo) a 5 (muito agressivo): os defesas são, em média, mais duros */
export function gerarAgressividade(posicao) {
  const base = { GR: 1.5, DEF: 3.2, MED: 2.9, AV: 2.4 }[posicao] ?? 3;
  return Math.min(Math.max(Math.round(base + (random() + random() - 1) * 2), 1), 5);
}

/**
 * Fator da equipa: quanto um clube precisa de um jogador seu. Cresce com a força do jogador face à média
 * da equipa e com a falta de jogadores nessa posição e no plantel (face ao plantel ideal), e é maior nos nacionais.
 * O 1º termo usa o atributo escondido b17 (atributosEscondidos).
 */
export function fatorEquipa(equipa, jogador) {
  const F = mediaForca(equipa);
  const L = Math.min(Math.floor(F / 10), PLANTEL_IDEAL.length - 1);
  const p = POSICOES.indexOf(jogador.posicao);
  const naPosicao = equipa.jogadores.filter((j) => j.posicao === jogador.posicao).length;
  // Com b17 = −1 a divisão dá infinito: como no Elifoot, o clube nunca vende esse jogador
  const b17 = jogador.b17 ?? 0;
  let f = b17 + 1 > 0 ? Math.pow(5 / (b17 + 1), 0.25) : Infinity;
  f *= PLANTEL_IDEAL[L][p] / (naPosicao + 1);
  f *= PLANTEL_IDEAL[L][4] / (equipa.jogadores.length + 1);
  f *= jogador.forca / (F + 1);
  if (jogador.estrangeiro === 0) f *= 1.5;
  else if (jogador.estrangeiro === 1) f *= 1.2;
  return f;
}

/** Arredondamento do preço da compra direta (para baixo, em escalões) */
function arredondarPreco(p) {
  const passo = p >= 2_000_000 ? 100_000 : p >= 1_000_000 ? 50_000 : p > 500_000 ? 25_000 : p > 100_000 ? 10_000 : 1000;
  return Math.floor(p / passo) * passo;
}

/**
 * Preço da compra direta, a "cláusula de rescisão" do Chicotada. 0 = o clube não vende (fator > 1,95).
 * Valor × 3,5 × fator da equipa; um jogador nacional custa (preço + 30 000) × 1,6 e um equiparado (preço + 15 000) × 1,3
 * (todos os clubes são portugueses, por isso conta a nacionalidade do jogador).
 */
export function clausula(jogador, jogo, vendedor) {
  const f = fatorEquipa(vendedor, jogador);
  if (f > 1.95) return 0;
  let p = Math.round(valor(jogador, jogo) * 3.5 * f);
  if (jogador.estrangeiro === 0) p = Math.round((p + 30_000) * 1.6);
  else if (jogador.estrangeiro === 1) p = Math.round((p + 15_000) * 1.3);
  return arredondarPreco(p);
}

/** Preço de uma bancada de 5000 lugares */
export function precoBancada(bancadas, jogo) {
  const t = bancadas >= 14 ? 3 : bancadas >= 6 ? 2 : 1;
  const bruto = 35_000 * jogo.moeda.multiplicador * jogo.inflacao * Math.sqrt(t);
  return Math.max(arredondarA(bruto, 50_000), 50_000);
}

export function mediaForca(equipa) {
  if (equipa.jogadores.length === 0) return 0;
  return Math.round(equipa.jogadores.reduce((s, j) => s + j.forca, 0) / equipa.jogadores.length);
}

/** Empréstimo máximo — "confiança do banco" */
export function emprestimoMaximo(equipa, jogo) {
  const passo = jogo.moeda.passoEmprestimo;
  const bruto = mediaForca(equipa) * equipa.moral * jogo.inflacao * jogo.moeda.multiplicador * 20_000;
  return Math.max(Math.floor(bruto / passo) * passo, passo);
}

/**
 * Preço dos bilhetes de um jogo. Não é escolhido pelo treinador: depende da força média e do fator dos
 * salários médio das equipas da divisão. Divisões ricas (k alto) têm bilhetes mais baratos.
 */
export function precoBilhete(kMedio, forcaMediaDivisao, taca, jogo) {
  const C = jogo.moeda.multiplicador;
  const x = Math.max(kMedio, 0.1);
  let p = Math.round((C * jogo.inflacao * forcaMediaDivisao * (taca ? 1.5 : 1)) / (5 * Math.sqrt(x))) / 2;
  p = Math.max(p, 0.5 * C);
  const passo = jogo.moeda.passoBilhete;
  if (passo > 1) p = Math.round(p / passo) * passo;
  return p;
}

/** Ocupação média do estádio: média móvel de espectadores / lotação */
export function atualizarOcupacao(equipa, esp) {
  const lotacao = equipa.estadio * LUGARES_POR_BANCADA;
  equipa.ocupacao = 0.9 * (equipa.ocupacao ?? 0.6) + 0.1 * (esp / (lotacao + 1));
}

/** Espectadores */
export function espectadores(casa, fora, taca = false) {
  const base = 3 * mediaForca(casa) + mediaForca(fora) + 3 * random();
  let esp = Math.pow(Math.round(base * 200 * Math.sqrt(casa.moral) * Math.sqrt(fora.moral)), 1.04);
  if (taca) esp *= 1.3;
  return Math.min(Math.round(esp), casa.estadio * LUGARES_POR_BANCADA);
}
