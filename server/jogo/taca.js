// Taça de Portugal, como a taça do Elifoot 98.
//
// No Elifoot, depois da jornada J há uma eliminatória com 2^((total de jornadas − J) div 2) equipas (a final depois da
// penúltima jornada). Decisão do Marco: a final joga-se depois da última jornada do campeonato, por isso aqui são
// 2^((total − J) / 2 + 1) equipas, depois das jornadas pares. Com 14 jornadas: 16 avos (32) depois da 6ª, oitavos depois
// da 8ª, quartos depois da 10ª, meias depois da 12ª e final depois da 14ª. Jogos a uma mão; empate → penáltis.

import { random, randomInt, escolher } from './aleatorio.js';
import { iniciarJogo, simularMinutos, terminarJogo, cobrarPenalti, marcadoresDePenaltis, guardaRedesEmCampo } from './motor.js';
import { arbitroDesignado } from './arbitros.js';
import { descontarCastigos, financasDoJogo, atualizarMoral, movimento, registarRecordes, registarForma } from './jornada.js';
import { MORAL_ALVO, espectadores, precoBilhete, mediaForca } from './regras.js';


const NOMES_RONDAS = { 2: 'Final', 4: 'Meias-finais', 8: 'Quartos de final', 16: 'Oitavos de final' };
export const nomeRonda = (n) => NOMES_RONDAS[n] ?? `${n / 2} avos de final`;

/** Nova Taça no início de cada época: entram as equipas pela ordem das divisões */
export function prepararTaca(jogo) {
  jogo.taca = {
    epoca: jogo.epoca,
    emProva: jogo.divisoes.flatMap((d) => d.equipas),
    pendente: null, // { equipas: n, nome } quando a próxima ronda é de taça
    rondas: [], // { nome, jogos: [{ casa, fora, golosCasa, golosFora, penaltis: [c, f] | null, vencedor }] }
    vencedor: null,
  };
}

/** Depois de cada jornada do campeonato: há eliminatória da taça a seguir? */
export function marcarRondaTaca(jogo, jornadaJogada) {
  const taca = jogo.taca;
  if (!taca || taca.vencedor) return;
  // A eliminatória joga-se depois das jornadas pares; a final depois da última
  if (jornadaJogada % 2 !== 0) return;
  const n = Math.pow(2, (jogo.totalJornadas - jornadaJogada) / 2 + 1);
  if (n >= 2 && n <= taca.emProva.length) taca.pendente = { equipas: n, nome: nomeRonda(n) };
}

/** Sorteio: as primeiras `n` equipas em prova, emparelhadas ao acaso; a primeira sorteada joga em casa */
function sortear(ids) {
  const bolas = [...ids];
  for (let i = bolas.length - 1; i > 0; i--) {
    const k = randomInt(i + 1);
    [bolas[i], bolas[k]] = [bolas[k], bolas[i]];
  }
  const pares = [];
  for (let i = 0; i + 1 < bolas.length; i += 2) pares.push([bolas[i], bolas[i + 1]]);
  return pares;
}

/** Sorteio da eliminatória marcada (feito antes do turno, para se saber o adversário e o árbitro) */
export function sortearRonda(jogo) {
  return sortear(jogo.taca.emProva.slice(0, jogo.taca.pendente.equipas));
}

/** Primeira parte da eliminatória */
export function iniciarRondaTaca(jogo, arbitros, ate = 45) {
  const taca = jogo.taca;
  const { equipas: n } = taca.pendente;
  taca.emProva = taca.emProva.slice(0, n);
  descontarCastigos(jogo);

  const participantes = taca.emProva.map((id) => jogo.equipas[id]);
  const kMedio = participantes.reduce((s, e) => s + e.fatorSalarios, 0) / participantes.length;
  const forcaMedia = Math.round(participantes.reduce((s, e) => s + mediaForca(e), 0) / participantes.length);
  const preco = precoBilhete(kMedio, forcaMedia, true, jogo);

  jogo.jogosEmCurso = (taca.pendente.jogos ?? sortearRonda(jogo)).map(([casaId, foraId]) => {
    const casa = jogo.equipas[casaId];
    const fora = jogo.equipas[foraId];
    const ej = iniciarJogo(casa, fora, arbitroDesignado(jogo, casaId, foraId) ?? escolher(arbitros));
    ej.divisao = 'taca';
    ej.espectadores = espectadores(casa, fora, true);
    ej.preco = preco;
    simularMinutos(jogo, ej, ate);
    return ej;
  });
}

/**
 * Desempate por penáltis: 5 para cada lado e depois morte súbita. Cada penálti é cobrado como no jogo:
 * marcam os jogadores em campo pela ordem do valor de penálti, contra o guarda-redes do adversário.
 */
function desempatePenaltis(casa, fora) {
  const lados = [casa, fora].map((equipa, i) => ({
    marcadores: marcadoresDePenaltis(equipa),
    guardaRedes: guardaRedesEmCampo(i === 0 ? fora : casa),
    golos: 0,
  }));
  const marca = (lado, n) => {
    const marcador = lado.marcadores[n % lado.marcadores.length];
    if (marcador && cobrarPenalti(marcador, lado.guardaRedes) === 'golo') lado.golos += 1;
  };
  let n = 0;
  for (; n < 5; n++) lados.forEach((l) => marca(l, n));
  while (lados[0].golos === lados[1].golos && n < 100) {
    lados.forEach((l) => marca(l, n));
    n += 1;
  }
  return lados.map((l) => l.golos);
}

/** Segunda parte, desempates e passagem à ronda seguinte. Devolve os resultados. */
export function terminarRondaTaca(jogo) {
  const taca = jogo.taca;
  const resultados = [];
  const apurados = [];

  for (const ej of jogo.jogosEmCurso) {
    simularMinutos(jogo, ej, 90);
    const { golosCasa, golosFora, eventos } = terminarJogo(jogo, ej);
    const casa = jogo.equipas[ej.casa];
    const fora = jogo.equipas[ej.fora];
    financasDoJogo(casa, fora, ej.espectadores, ej.preco, true);

    const moralAntes = [casa.moral, fora.moral]; // o despedimento olha para a moral de antes do jogo
    let penaltis = null;
    let ganhaCasa = golosCasa > golosFora;
    let alvo = ganhaCasa ? MORAL_ALVO.vitoriaCasa : MORAL_ALVO.vitoriaFora;
    if (golosCasa === golosFora) {
      penaltis = desempatePenaltis(casa, fora);
      ganhaCasa = penaltis[0] > penaltis[1];
      // Alvos de moral dos dois casos restantes do Elifoot (1,5/0 e 0/2,0): atribuídos ao desempate — hipótese
      alvo = ganhaCasa ? { casa: 1.5, fora: 0 } : { casa: 0, fora: 2.0 };
    }
    atualizarMoral(casa, alvo.casa);
    atualizarMoral(fora, alvo.fora);
    const vencedor = ganhaCasa ? ej.casa : ej.fora;
    apurados.push(vencedor);
    resultados.push({
      divisao: 'taca', casa: ej.casa, fora: ej.fora, golosCasa, golosFora, penaltis, vencedor,
      espectadores: ej.espectadores, preco: ej.preco, arbitro: ej.arbitro, eventos, moralAntes,
    });
    registarRecordes(jogo, resultados.at(-1), `Taça · ${taca.pendente.nome}`);
    registarForma(jogo, casa, fora, golosCasa, golosFora, `Taça · ${taca.pendente.nome}`);
  }

  taca.rondas.push({ nome: taca.pendente.nome, jogos: resultados.map(({ eventos, moralAntes, ...r }) => r) });
  // Os apurados seguem pela ordem original (as primeiras do sorteio seguinte continuam a ser as melhores)
  taca.emProva = taca.emProva.filter((id) => apurados.includes(id));
  if (taca.emProva.length === 1) {
    taca.vencedor = taca.emProva[0];
    movimento(jogo.equipas[taca.vencedor], jogo.moeda.premios.taca, 'premios');
  }
  taca.pendente = null;
  jogo.jogosEmCurso = null;
  jogo.resultados = resultados;
  return resultados;
}
