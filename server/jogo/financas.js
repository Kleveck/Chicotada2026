// Empréstimos e estádio.

import { movimento } from './jornada.js';
import { MAX_BANCADAS, emprestimoMaximo, precoBancada } from './regras.js';

/** Pede mais um "passo" de empréstimo (500 000 € em euros). Devolve "" ou o motivo da recusa. */
export function pedirEmprestimo(equipa, jogo) {
  const passo = jogo.moeda.passoEmprestimo;
  const maximo = emprestimoMaximo(equipa, jogo);
  if (equipa.divida + passo > maximo) return `O banco não empresta mais: o máximo neste momento é ${maximo.toLocaleString('pt-PT')} €.`;
  // O empréstimo entra no dinheiro em caixa mas não é uma receita do balanço
  equipa.caixa += passo;
  equipa.divida += passo;
  return '';
}

/** Paga um "passo" da dívida */
export function pagarEmprestimo(equipa, jogo) {
  const passo = Math.min(jogo.moeda.passoEmprestimo, equipa.divida);
  if (passo <= 0) return 'Não tens empréstimos.';
  if (equipa.caixa < passo) return 'Não tens dinheiro para pagar.';
  equipa.caixa -= passo;
  equipa.divida -= passo;
  return '';
}

/** Constrói uma bancada de 5000 lugares (fica disponível a partir do próximo jogo) */
export function construirBancada(equipa, jogo) {
  if (equipa.estadio >= MAX_BANCADAS) return `O estádio já tem o máximo de ${MAX_BANCADAS} bancadas.`;
  const preco = precoBancada(equipa.estadio, jogo);
  if (equipa.caixa < preco) return 'Não tens dinheiro para a bancada.';
  movimento(equipa, -preco, 'bancadas');
  equipa.estadio += 1;
  equipa.ocupacao = 0.6; // como no Elifoot
  return '';
}

/**
 * As equipas do computador constroem uma bancada quando o estádio anda cheio (ocupação média ≥ 0,8)
 * e têm dinheiro para ela com folga (preço + 2 × salários por jogo — a folga exata é provisória).
 */
export function computadorConstroi(jogo) {
  for (const equipa of Object.values(jogo.equipas)) {
    if (equipa.treinador || equipa.estadio >= MAX_BANCADAS || (equipa.ocupacao ?? 0) < 0.8) continue;
    const salarios = equipa.jogadores.reduce((s, j) => s + j.salario, 0);
    if (equipa.caixa > precoBancada(equipa.estadio, jogo) + 2 * salarios) construirBancada(equipa, jogo);
  }
}
