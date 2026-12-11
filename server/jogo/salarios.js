// Salários ao longo da época, como no Elifoot 98.
//
// No fim de cada jornada, para cada equipa, compara-se o salário de cada jogador com o que a fórmula lhe dá agora
// (r = novo / atual):
//   - equipas do computador: o jogador com o maior r acima de 1,2 é aumentado e o com o menor r abaixo de 0,8 baixa;
//   - equipas humanas: o jogador com o maior r acima de 1,3 (e mais de 300 de diferença) pede aumento. Se o treinador
//     recusar, o jogador vai a leilão; se não puder ser vendido, o aumento é obrigatório.

import { salario } from './regras.js';
import { porEmLeilao, precoSugerido, podeSerVendido } from './mercado.js';

export function ajustarSalarios(jogo) {
  for (const equipa of Object.values(jogo.equipas)) {
    let subir = null;
    let baixar = null;
    let pedido = null;
    for (const j of equipa.jogadores) {
      const novo = salario(j, equipa.fatorSalarios, jogo);
      const r = novo / Math.max(j.salario, 1);
      if (!equipa.treinador) {
        if (r > 1.2 && (!subir || r > subir.r)) subir = { j, novo, r };
        if (r < 0.8 && (!baixar || r < baixar.r)) baixar = { j, novo, r };
      } else if (r > 1.3 && novo - j.salario > 300 && (!pedido || r > pedido.r)) {
        pedido = { j, novo, r };
      }
    }
    for (const x of [subir, baixar]) if (x) x.j.salario = x.novo;
    // Um pedido de cada vez: enquanto o treinador não responder, não aparece outro
    if (pedido && !equipa.pedidoAumento) equipa.pedidoAumento = { jogadorId: pedido.j.id, salario: pedido.novo };
  }
}

/** Resposta ao pedido de aumento. Devolve '' ou o motivo da recusa. */
export function responderAumento(jogo, equipa, aceitar) {
  const pedido = equipa.pedidoAumento;
  if (!pedido) return 'Não há nenhum pedido de aumento.';
  const jogador = equipa.jogadores.find((j) => j.id === pedido.jogadorId);
  equipa.pedidoAumento = null;
  if (!jogador) return '';
  if (aceitar) {
    jogador.salario = pedido.salario;
    return '';
  }
  if (jogo.mercado.some((l) => l.jogadorId === jogador.id)) return ''; // já está à venda
  if (podeSerVendido(jogo, equipa, jogador)) {
    equipa.pedidoAumento = pedido;
    return 'Uma vez que este jogador não pode ser vendido, tens de aceitar o aumento.';
  }
  porEmLeilao(jogo, equipa, jogador, precoSugerido(jogador, jogo), 'aumento');
  return '';
}
