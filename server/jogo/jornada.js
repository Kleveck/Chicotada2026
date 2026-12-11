// Processamento de uma jornada e do fim de época, com as regras do Elifoot 98.

import { random, escolher } from './aleatorio.js';
import { iniciarJogo, simularMinutos, terminarJogo } from './motor.js';
import { arbitroDesignado } from './arbitros.js';
import { criarCalendario } from './calendario.js';
import { novaConta, novaLinha } from './novoJogo.js';
import {
  MORAL_ALVO,
  MORAL_PESO,
  JUROS_POR_JOGO,
  INFLACAO_MIN,
  INFLACAO_MAX,
  espectadores,
  precoBilhete,
  atualizarOcupacao,
  mediaForca,
} from './regras.js';

/** Movimento de dinheiro: soma ao dinheiro em caixa e à rubrica da época atual */
export function movimento(equipa, valor, rubrica) {
  equipa.caixa += valor;
  equipa.contas.atual[rubrica] += valor;
}

export function atualizarMoral(equipa, alvo) {
  equipa.moral = MORAL_PESO * equipa.moral + (1 - MORAL_PESO) * alvo;
}

function registarResultado(divisao, casaId, foraId, gc, gf) {
  const c = divisao.classificacao[casaId];
  const f = divisao.classificacao[foraId];
  c.j++; f.j++;
  c.gm += gc; c.gs += gf;
  f.gm += gf; f.gs += gc;
  if (gc > gf) { c.v++; f.d++; c.p += 3; }
  else if (gc < gf) { f.v++; c.d++; f.p += 3; }
  else { c.e++; f.e++; c.p++; f.p++; }
}

/** Ordena as equipas de uma divisão pela classificação (pontos, diferença de golos, golos marcados) */
export function ordenarClassificacao(divisao) {
  return [...divisao.equipas].sort((a, b) => {
    const x = divisao.classificacao[a];
    const y = divisao.classificacao[b];
    return y.p - x.p || (y.gm - y.gs) - (x.gm - x.gs) || y.gm - x.gm;
  });
}

/** Evolução da força no fim de cada jornada */
function evoluirForca(jogo, divisao) {
  divisao.ordem.forEach((id, i) => {
    const referencia = Math.round(divisao.base - jogo.passoReferencia * i);
    for (const j of jogo.equipas[id].jogadores) {
      if (j.tendencia > 0) {
        if (j.posicao === 'GR' && random() >= 0.5) continue;
        if (j.forca < 50) {
          j.forca++;
          if (j.forca > referencia + 5 || j.forca > 50) j.forca--;
        }
      } else if (j.tendencia < 0) {
        if (random() >= 0.5) continue;
        if (j.forca > 1) {
          j.forca--;
          if (j.forca < referencia - 5 || j.forca < 1) j.forca++;
        }
      }
    }
  });
}

/** Fator dos salários de cada equipa: média móvel da riqueza da divisão */
function atualizarFatorSalarios(jogo, divisao) {
  const somaComputador = divisao.equipas
    .map((id) => jogo.equipas[id])
    .filter((e) => !e.treinador)
    .reduce((s, e) => s + e.caixa, 0);
  const x = Math.max(somaComputador / divisao.referenciaCaixa, 0.1);
  for (const id of divisao.equipas) {
    const e = jogo.equipas[id];
    e.fatorSalarios = 0.9 * e.fatorSalarios + 0.1 * x;
  }
}

/** Inflação */
function atualizarInflacao(jogo) {
  const subir = jogo.epoca % 100 < 50;
  const delta = subir ? random() + random() - random() : random() - random() - random();
  jogo.inflacao = Math.min(Math.max(jogo.inflacao + 0.01 * delta, INFLACAO_MIN), INFLACAO_MAX);
}

/**
 * Recordes para as estatísticas: maior goleada e maior assistência, da época e de sempre.
 * `ronda` = "Jornada N" ou o nome da eliminatória da Taça.
 */
export function registarRecordes(jogo, r, ronda) {
  jogo.recordes ??= { epoca: {}, sempre: {} };
  const registo = { casa: r.casa, fora: r.fora, golosCasa: r.golosCasa, golosFora: r.golosFora, espectadores: r.espectadores, epoca: jogo.epoca, ronda };
  const diferenca = (x) => Math.abs(x.golosCasa - x.golosFora) * 100 + x.golosCasa + x.golosFora;
  for (const grupo of [jogo.recordes.epoca, jogo.recordes.sempre]) {
    if (!grupo.goleada || diferenca(registo) > diferenca(grupo.goleada)) grupo.goleada = registo;
    if (!grupo.assistencia || registo.espectadores > grupo.assistencia.espectadores) grupo.assistencia = registo;
  }
}

/** Forma: os últimos 5 resultados de cada equipa (campeonato e Taça), para o ecrã do adversário */
export function registarForma(jogo, casa, fora, gc, gf, competicao) {
  const r = (a, b) => (a > b ? 'V' : a < b ? 'D' : 'E');
  for (const [e, adv, gm, gs, emCasa] of [[casa, fora, gc, gf, true], [fora, casa, gf, gc, false]]) {
    e.forma = [{ r: r(gm, gs), gm, gs, adversario: adv.id, emCasa, competicao, epoca: jogo.epoca }, ...(e.forma ?? [])].slice(0, 5);
  }
}

/** Despesas e receitas de um jogo para as duas equipas */
export function financasDoJogo(casa, fora, esp, preco, taca = false) {
  if (taca) {
    // Taça: a bilheteira é dividida a meias
    movimento(casa, Math.round((esp * preco) / 2), 'bilhetes');
    movimento(fora, Math.round((esp * preco) / 2), 'bilhetes');
  } else {
    // Campeonato: a bilheteira é toda da equipa da casa
    movimento(casa, Math.round(esp * preco), 'bilhetes');
    casa.precoBilhete = preco;
  }
  atualizarOcupacao(casa, esp);
  for (const e of [casa, fora]) {
    const totalSalarios = e.jogadores.reduce((s, j) => s + j.salario, 0);
    movimento(e, -totalSalarios, 'salarios');
    if (e.divida > 0) movimento(e, -Math.round(e.divida * JUROS_POR_JOGO), 'juros');
  }
}

/** Castigos e lesões contam jogos: descontam-se antes de escolher a equipa de cada jogo (campeonato ou taça) */
export function descontarCastigos(jogo) {
  for (const e of Object.values(jogo.equipas)) {
    for (const j of e.jogadores) {
      if (j.castigoPorCumprir) j.castigo = Math.max(j.castigo - 1, 0);
      if (j.lesaoPorCumprir) j.lesao = Math.max(j.lesao - 1, 0);
      j.castigoPorCumprir = j.castigo > 0;
      j.lesaoPorCumprir = j.lesao > 0;
    }
  }
}

/** Primeira parte da jornada: começa todos os jogos e joga até ao intervalo (minuto 45). */
/** `ate` = até que minuto simular já (45 nas simulações; 0 no servidor, onde o relógio da transmissão avança minuto a minuto) */
export function iniciarJornada(jogo, arbitros, ate = 45) {
  const indice = jogo.jornada - 1;
  descontarCastigos(jogo);

  jogo.jogosEmCurso = [];
  jogo.divisoes.forEach((divisao, d) => {
    // Preço dos bilhetes da jornada nesta divisão
    const equipasDiv = divisao.equipas.map((id) => jogo.equipas[id]);
    const kMedio = equipasDiv.reduce((s, e) => s + e.fatorSalarios, 0) / equipasDiv.length;
    const forcaMedia = Math.round(equipasDiv.reduce((s, e) => s + mediaForca(e), 0) / equipasDiv.length);
    const preco = precoBilhete(kMedio, forcaMedia, false, jogo);
    for (const [casaId, foraId] of divisao.calendario[indice] ?? []) {
      const casa = jogo.equipas[casaId];
      const fora = jogo.equipas[foraId];
      const ej = iniciarJogo(casa, fora, arbitroDesignado(jogo, casaId, foraId) ?? escolher(arbitros));
      ej.divisao = d;
      ej.espectadores = espectadores(casa, fora);
      ej.preco = preco;
      simularMinutos(jogo, ej, ate);
      jogo.jogosEmCurso.push(ej);
    }
  });
  return jogo.jogosEmCurso;
}

/** Segunda parte: joga até ao minuto 90, fecha os jogos e trata do resto da jornada. Devolve os resultados. */
export function terminarJornada(jogo) {
  const resultados = [];
  for (const ej of jogo.jogosEmCurso ?? []) {
    simularMinutos(jogo, ej, 90);
    const { golosCasa, golosFora, eventos } = terminarJogo(jogo, ej);
    const casa = jogo.equipas[ej.casa];
    const fora = jogo.equipas[ej.fora];

    registarResultado(jogo.divisoes[ej.divisao], ej.casa, ej.fora, golosCasa, golosFora);
    financasDoJogo(casa, fora, ej.espectadores, ej.preco);

    const moralAntes = [casa.moral, fora.moral]; // o despedimento olha para a moral de antes do jogo
    const alvo =
      golosCasa > golosFora ? MORAL_ALVO.vitoriaCasa : golosCasa < golosFora ? MORAL_ALVO.vitoriaFora : MORAL_ALVO.empate;
    atualizarMoral(casa, alvo.casa);
    atualizarMoral(fora, alvo.fora);

    resultados.push({
      divisao: ej.divisao, casa: ej.casa, fora: ej.fora, golosCasa, golosFora,
      espectadores: ej.espectadores, preco: ej.preco, arbitro: ej.arbitro, eventos, moralAntes,
    });
    registarRecordes(jogo, resultados.at(-1), `Jornada ${jogo.jornada}`);
    registarForma(jogo, casa, fora, golosCasa, golosFora, `Jornada ${jogo.jornada}`);
  }
  jogo.jogosEmCurso = null;

  for (const divisao of jogo.divisoes) {
    evoluirForca(jogo, divisao);
    atualizarFatorSalarios(jogo, divisao);
  }
  atualizarInflacao(jogo);

  jogo.resultados = resultados;
  jogo.jornada += 1;
  // O fim de época (prémios, subidas e descidas) é feito em turno.js, depois da final da Taça
  return resultados;
}

/** Jornada completa de uma vez (simulações sem interface) */
export function jogarJornada(jogo, arbitros) {
  iniciarJornada(jogo, arbitros);
  return terminarJornada(jogo);
}

/** Fim de época: prémios, subidas e descidas (2 por divisão), contas e novo calendário */
export function fimDeEpoca(jogo) {
  const classificacoes = jogo.divisoes.map(ordenarClassificacao);
  const resumo = { epoca: jogo.epoca, campeoes: classificacoes.map((c) => c[0]), taca: jogo.taca?.vencedor ?? null, classificacoes };

  // Prémio de campeão para o vencedor da 1ª divisão
  movimento(jogo.equipas[classificacoes[0][0]], jogo.moeda.premios.campeao, 'premios');

  // Melhor(es) marcador(es) de todas as divisões: prémio para a equipa
  const todos = Object.values(jogo.equipas).flatMap((e) => e.jogadores.map((j) => ({ j, e })));
  const maxGolos = Math.max(...todos.map((x) => x.j.golosEpoca));
  if (maxGolos > 0) {
    const melhores = todos.filter((x) => x.j.golosEpoca === maxGolos);
    resumo.melhoresMarcadores = melhores.map((x) => ({ jogador: x.j.nome, equipa: x.e.id, golos: maxGolos }));
    for (const x of melhores) movimento(x.e, jogo.moeda.premios.melhorMarcador, 'premios');
  }

  // Para o ecrã do resumo da época: tabelas finais, percurso na Taça, melhor marcador de cada equipa e prémios
  resumo.divisoes = jogo.divisoes.map((d) => d.nome);
  resumo.tabelas = jogo.divisoes.map((d, i) => classificacoes[i].map((id) => ({ id, ...d.classificacao[id] })));
  resumo.tacaRondas = jogo.taca?.rondas ?? [];
  resumo.melhorDaEquipa = Object.fromEntries(
    Object.values(jogo.equipas).map((e) => {
      const j = [...e.jogadores].sort((a, b) => b.golosEpoca - a.golosEpoca)[0];
      return [e.id, j && j.golosEpoca > 0 ? { nome: j.nome, golos: j.golosEpoca } : null];
    })
  );
  resumo.premios = [
    { equipa: classificacoes[0][0], motivo: 'Campeão nacional', valor: jogo.moeda.premios.campeao },
    ...(jogo.taca?.vencedor ? [{ equipa: jogo.taca.vencedor, motivo: 'Vencedor da Taça', valor: jogo.moeda.premios.taca }] : []),
    ...(resumo.melhoresMarcadores ?? []).map((m) => ({
      equipa: m.equipa,
      motivo: `Melhor marcador (${m.jogador})`,
      valor: jogo.moeda.premios.melhorMarcador,
    })),
  ];

  // Subidas e descidas: os 2 últimos de cada divisão trocam com os 2 primeiros da seguinte
  const novas = classificacoes.map((c) => [...c]);
  for (let d = 0; d < novas.length - 1; d++) {
    const descem = classificacoes[d].slice(-2);
    const sobem = classificacoes[d + 1].slice(0, 2);
    novas[d] = novas[d].filter((id) => !descem.includes(id)).concat(sobem);
    novas[d + 1] = novas[d + 1].filter((id) => !sobem.includes(id));
    novas[d + 1].unshift(...descem);
  }

  jogo.divisoes.forEach((divisao, d) => {
    divisao.equipas = novas[d];
    // A ordem da época anterior define a referência da força na próxima época
    divisao.ordem = [...novas[d]];
    divisao.calendario = criarCalendario(novas[d]);
    divisao.classificacao = Object.fromEntries(novas[d].map((id) => [id, novaLinha()]));
    divisao.referenciaCaixa = novas[d].reduce((s, id) => s + jogo.equipas[id].caixaInicial, 0);
  });

  for (const e of Object.values(jogo.equipas)) {
    e.contas = { atual: novaConta(), anterior: e.contas.atual, haDuas: e.contas.anterior };
    // Os salários mudam ao longo da época (salarios.js); os amarelos acumulados começam do zero
    for (const j of e.jogadores) {
      j.golosEpoca = 0;
      j.jogosEpoca = 0;
      j.amarelos = 0;
      j.expulsoesEpoca = 0;
    }
  }

  resumo.recordes = jogo.recordes?.epoca ?? {};
  if (jogo.recordes) jogo.recordes.epoca = {};
  jogo.historico.push(resumo);
  jogo.taca = null; // a nova Taça é preparada no início da época seguinte (turno.js)
  jogo.epoca += 1;
  jogo.jornada = 1;
}
