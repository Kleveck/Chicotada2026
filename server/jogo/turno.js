// O que acontece quando todos os treinadores carregam em "Pronto".
// Cada jornada (do campeonato ou da Taça) tem duas paragens, como no Elifoot (versão não registada):
//   fase "preparacao" → (todos prontos) → leilões + 1ª parte → fase "intervalo"
//   fase "intervalo"  → (todos prontos) → 2ª parte + fecho + vendas e obras do computador → fase "preparacao"
// Depois de certas jornadas do campeonato, o turno seguinte é uma eliminatória da Taça (ver taca.js).

import { iniciarJornada, terminarJornada, fimDeEpoca as terminarEpoca } from './jornada.js';
import { resolverLeiloes, computadorVende, propostasComputador } from './mercado.js';
import { ajustarSalarios } from './salarios.js';
import { gerarAgressividade } from './regras.js';
import { prepararCarreira, atualizarCarreira } from './carreira.js';
import { aplicarCorrecoes } from './correcoes.js';
import { computadorConstroi } from './financas.js';
import { prepararTaca, marcarRondaTaca, iniciarRondaTaca, terminarRondaTaca, sortearRonda } from './taca.js';
import { designarArbitros } from './arbitros.js';

/** Acrescenta campos novos a jogos guardados com versões anteriores */
export function atualizarJogoAntigo(jogo) {
  jogo.mercado ??= [];
  jogo.proximoLeilao ??= 1;
  jogo.transferencias ??= [];
  jogo.fatorMercado ??= 1.0;
  jogo.fase ??= 'preparacao';
  jogo.numeroTurno ??= 1; // conta os jogos (campeonato e taça); a tática é confirmada para cada um
  jogo.jogosEmCurso ??= null;
  jogo.moeda.passoBilhete ??= 2.0;
  for (const e of Object.values(jogo.equipas)) {
    e.ocupacao ??= 0.6;
    e.propostas ??= [];
    e.pedidoAumento ??= null;
    for (const j of e.jogadores) {
      j.amarelos ??= 0;
      j.agressividade ??= gerarAgressividade(j.posicao);
    }
  }
  prepararCarreira(jogo);
  aplicarCorrecoes(jogo);
  if (!jogo.taca || jogo.taca.epoca !== jogo.epoca) prepararTaca(jogo);
  return jogo;
}

/** O próximo jogo é da Taça? */
export const vezDaTaca = (jogo) => Boolean(jogo.taca?.pendente);

/** A equipa joga no próximo turno? (na Taça só jogam as que estão em prova) */
export function jogaNoProximoTurno(jogo, equipaId) {
  if (!vezDaTaca(jogo)) return true;
  return jogo.taca.emProva.slice(0, jogo.taca.pendente.equipas).includes(equipaId);
}

/** Jogos do próximo turno (sorteio da Taça incluído) com os árbitros designados. Só faz alguma coisa uma vez por turno. */
export function prepararProximo(jogo, arbitros) {
  if (jogo.proximo?.turno === jogo.numeroTurno) return;
  let pares;
  if (vezDaTaca(jogo)) {
    jogo.taca.pendente.jogos ??= sortearRonda(jogo);
    pares = jogo.taca.pendente.jogos.map(([casa, fora]) => [casa, fora, 'taca']);
  } else {
    pares = jogo.divisoes.flatMap((d, i) => (d.calendario[jogo.jornada - 1] ?? []).map(([casa, fora]) => [casa, fora, i]));
  }
  designarArbitros(jogo, arbitros, pares);
}

export function iniciarTurno(jogo, arbitros, ate = 45) {
  atualizarJogoAntigo(jogo);
  prepararProximo(jogo, arbitros);
  resolverLeiloes(jogo);
  jogo.turnoDaTaca = vezDaTaca(jogo);
  if (jogo.turnoDaTaca) iniciarRondaTaca(jogo, arbitros, ate);
  else iniciarJornada(jogo, arbitros, ate);
  jogo.fase = 'intervalo';
}

export function continuarTurno(jogo) {
  let resultados;
  let fimDeEpoca = null;
  if (jogo.turnoDaTaca) {
    resultados = terminarRondaTaca(jogo);
  } else {
    const jornada = jogo.jornada;
    resultados = terminarJornada(jogo);
    marcarRondaTaca(jogo, jornada);
    ajustarSalarios(jogo); // aumentos e pedidos de aumento, no fim de cada jornada do campeonato
  }
  // Fim de época: depois da última jornada e da final da Taça (que se joga a seguir)
  if (jogo.jornada > jogo.totalJornadas && !vezDaTaca(jogo)) {
    terminarEpoca(jogo);
    prepararTaca(jogo); // nova Taça
    fimDeEpoca = jogo.historico.at(-1);
    jogo.resumoPorVer = fimDeEpoca.epoca; // o resumo aparece a todos até um treinador carregar em "Continuar"
  }
  if (!jogo.turnoDaTaca) computadorVende(jogo); // no Elifoot, uma vez por jornada do campeonato
  computadorConstroi(jogo);
  jogo.numeroTurno += 1;
  atualizarCarreira(jogo, resultados, fimDeEpoca);
  propostasComputador(jogo);
  // A tática dos treinadores humanos escolhe-se de novo antes de cada jogo
  for (const e of Object.values(jogo.equipas)) {
    if (e.treinador) {
      e.escalacao = null;
      e.taticaTurno = null;
    }
  }
  jogo.fase = 'preparacao';
  return resultados;
}

/** Turno completo de uma vez (simulações sem interface) */
export function jogarTurno(jogo, arbitros) {
  iniciarTurno(jogo, arbitros);
  return continuarTurno(jogo);
}
