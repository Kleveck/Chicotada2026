export const dinheiro = (v) => `${Math.round(v).toLocaleString('pt-PT')} €`;
export const numero = (v) => Math.round(v).toLocaleString('pt-PT');

/** Equipas do jogo com a divisão atual, para listas e nomes */
export function equipasComDivisao(jogo) {
  return jogo.divisoes.flatMap((d, i) => d.equipas.map((id) => ({ ...jogo.equipas[id], divisao: i })));
}

// Mesmas fórmulas do servidor (regras.js): valor do jogador e preço da compra direta do Elifoot ("cláusula")
export const valorJogador = (j, jogo) =>
  Math.round(
    2000 * Math.pow(j.forca, 1.04) * jogo.moeda.multiplicador * jogo.inflacao *
      (1 - 0.04 * (j.b17 ?? 0) - 0.02 * (j.b21 ?? 0) + 0.02 * (j.b23 ?? 0)) *
      Math.pow(j.forca / 30, 1.5)
  );

/** Perfil de agressividade (1 a 5): os mais agressivos levam mais cartões */
export const PERFIS = ['', 'Calmo', 'Tranquilo', 'Normal', 'Duro', 'Muito agressivo'];
export const perfil = (j) => PERFIS[j.agressividade ?? 3];
/** Renovou contrato nesta época: ninguém o pode comprar até ao fim da época */
export const renovado = (j, jogo) => j.renovadoEpoca === jogo.epoca;

const POSICOES = ['GR', 'DEF', 'MED', 'AV'];
const PLANTEL_IDEAL = [
  [3, 8, 7, 3, 22],
  [3, 8, 7, 4, 22],
  [3, 8, 8, 5, 23],
  [4, 8, 8, 5, 24],
  [4, 9, 8, 5, 25],
  [4, 9, 8, 5, 26],
];
const mediaForca = (e) => (e.jogadores.length ? Math.round(e.jogadores.reduce((s, j) => s + j.forca, 0) / e.jogadores.length) : 0);

function fatorEquipa(equipa, j) {
  const F = mediaForca(equipa);
  const L = Math.min(Math.floor(F / 10), PLANTEL_IDEAL.length - 1);
  const naPosicao = equipa.jogadores.filter((x) => x.posicao === j.posicao).length;
  const b17 = j.b17 ?? 0;
  let f = b17 + 1 > 0 ? Math.pow(5 / (b17 + 1), 0.25) : Infinity;
  f *= PLANTEL_IDEAL[L][POSICOES.indexOf(j.posicao)] / (naPosicao + 1);
  f *= PLANTEL_IDEAL[L][4] / (equipa.jogadores.length + 1);
  f *= j.forca / (F + 1);
  return f * (j.estrangeiro === 0 ? 1.5 : j.estrangeiro === 1 ? 1.2 : 1);
}

/** Preço da compra direta; 0 = o clube não vende (precisa dele ou renovou contrato) */
export function clausula(j, jogo, vendedor) {
  if (renovado(j, jogo)) return 0;
  const f = fatorEquipa(vendedor, j);
  if (f > 1.95) return 0;
  let p = Math.round(valorJogador(j, jogo) * 3.5 * f);
  if (j.estrangeiro === 0) p = Math.round((p + 30_000) * 1.6);
  else if (j.estrangeiro === 1) p = Math.round((p + 15_000) * 1.3);
  const passo = p >= 2_000_000 ? 100_000 : p >= 1_000_000 ? 50_000 : p > 500_000 ? 25_000 : p > 100_000 ? 10_000 : 1000;
  return Math.floor(p / passo) * passo;
}
