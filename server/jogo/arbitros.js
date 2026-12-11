// Árbitros do próximo turno, designados antes do jogo para os treinadores verem quem apita e a sua tendência,
// como no Elifoot ("Tendência do Árbitro"): a influência fixa de cada árbitro em cada equipa (0–10, a equipa da casa +2).

import { escolher } from './aleatorio.js';
import { influenciaArbitro } from './motor.js';

/** O árbitro designado para um jogo do turno atual (ou null) */
export function arbitroDesignado(jogo, casa, fora) {
  const p = jogo.proximo?.turno === jogo.numeroTurno && jogo.proximo.jogos.find((x) => x.casa === casa && x.fora === fora);
  return p ? { nome: p.arbitro } : null;
}

/** Designa os árbitros dos jogos do próximo turno (`pares` = [casa, fora, divisão]) */
export function designarArbitros(jogo, arbitros, pares) {
  jogo.proximo = {
    turno: jogo.numeroTurno,
    jogos: pares.map(([casa, fora, divisao]) => {
      const arbitro = escolher(arbitros);
      return {
        casa,
        fora,
        divisao,
        arbitro: arbitro.nome,
        tendencia: [influenciaArbitro(arbitro, jogo.equipas[casa]) + 2, influenciaArbitro(arbitro, jogo.equipas[fora])],
      };
    }),
  };
}
