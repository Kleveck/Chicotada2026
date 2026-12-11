// Carreira dos treinadores (humanos e do computador), como no Elifoot 98.
// ("Treinadores: pontuação, despedimentos e convites").
//
// Depois de cada jogo: pontuação do ranking e jogos no clube. Depois de uma derrota ou empate, o treinador é despedido
// se tiver pelo menos 10 jogos no clube e a moral da equipa (antes do jogo) for ≤ 0,65. O clube escolhe o substituto
// entre os treinadores com clube em boa forma e de equipas um pouco mais fracas (ou, se o clube for fraco, os sem
// clube), pelo currículo. Os humanos que ficarem à frente do escolhido recebem um convite.

import { randomInt } from './aleatorio.js';
import { mediaForca } from './regras.js';

const JOGOS_ANTES_DE_DESPEDIR = 10;
const MORAL_DESPEDIMENTO = 0.65;
const MORAL_CANDIDATO = 1.25;
const FORCA_CLUBE_FRACO = 15;
const VALIDADE_CONVITE = 1; // o convite vale neste turno e no seguinte
const DESEMPREGADOS_COMPUTADOR = 12; // treinadores do computador sem clube, à espera de um lugar
const MAX_NOTICIAS = 40;

// Nomes inventados para os treinadores do computador
const NOMES = ['António', 'Manuel', 'José', 'Carlos', 'Rui', 'Paulo', 'Jorge', 'Luís', 'Fernando', 'Nuno', 'Pedro',
  'Ricardo', 'Vítor', 'Sérgio', 'Hélder', 'Artur', 'Augusto', 'Domingos', 'Fausto', 'Joaquim', 'Mário', 'Rogério',
  'Abel', 'Álvaro', 'Belmiro', 'Custódio', 'Eurico', 'Filipe', 'Gonçalo', 'Henrique', 'Ivo', 'Leonel', 'Raul', 'Tiago'];
const APELIDOS = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa',
  'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Marques', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho', 'Teixeira', 'Moreira',
  'Correia', 'Mendes', 'Nunes', 'Soares', 'Vieira', 'Monteiro', 'Cardoso', 'Rocha', 'Neves', 'Coelho', 'Cunha', 'Pires',
  'Barbosa', 'Tavares', 'Macedo', 'Lobo', 'Valente', 'Brito', 'Quintela', 'Barros'];

export function divisaoDe(jogo, equipaId) {
  return jogo.divisoes.findIndex((d) => d.equipas.includes(equipaId));
}

export function noticia(jogo, texto, equipas = []) {
  jogo.noticias.unshift({ turno: jogo.numeroTurno, epoca: jogo.epoca, texto, equipas });
  jogo.noticias.length = Math.min(jogo.noticias.length, MAX_NOTICIAS);
}

/** O treinador de uma equipa (humano ou do computador) */
export const treinadorDa = (jogo, equipa) => jogo.treinadores[equipa.treinador ?? equipa.treinadorCpu] ?? null;

function novoTreinador(jogo, nome, humano) {
  return {
    nome,
    humano,
    equipaId: null,
    desde: { epoca: jogo.epoca, jornada: jogo.jornada },
    ultimaDivisao: jogo.divisoes.length - 1,
    jogosNoClube: 0,
    jogos: 0,
    vitorias: 0,
    empates: 0,
    derrotas: 0,
    pontos: 0, // pontuação do ranking: vitória em casa 2, fora 3; empate em casa 1, fora 2
    convites: [], // { equipaId, ate: numeroTurno } — só para humanos
    historico: [], // { equipaId, de, ate, motivo }
  };
}

function gerarNome(jogo) {
  for (let i = 0; i < 200; i++) {
    const nome = `${NOMES[randomInt(NOMES.length)]} ${APELIDOS[randomInt(APELIDOS.length)]}`;
    if (!jogo.treinadores[nome]) return nome;
  }
  return `Treinador ${Object.keys(jogo.treinadores).length + 1}`;
}

function treinadorComputador(jogo) {
  const t = novoTreinador(jogo, gerarNome(jogo), false);
  jogo.treinadores[t.nome] = t;
  return t;
}

/** Põe um treinador numa equipa (a equipa tem de estar sem treinador) */
function ocupar(jogo, t, equipa) {
  t.equipaId = equipa.id;
  t.jogosNoClube = 0;
  t.desde = { epoca: jogo.epoca, jornada: jogo.jornada };
  t.ultimaDivisao = divisaoDe(jogo, equipa.id);
  t.convites = [];
  if (t.humano) {
    equipa.treinador = t.nome;
    equipa.treinadorCpu = null;
  } else {
    equipa.treinadorCpu = t.nome;
  }
  equipa.escalacao = null;
  equipa.taticaTurno = null;
}

/** O treinador deixa a equipa (despedido ou para ir para outro clube); a equipa fica sem treinador */
function sairDoClube(jogo, t, motivo) {
  const equipa = jogo.equipas[t.equipaId];
  t.historico.push({ equipaId: t.equipaId, de: t.desde, ate: { epoca: jogo.epoca, jornada: jogo.jornada }, motivo });
  t.ultimaDivisao = divisaoDe(jogo, t.equipaId);
  t.equipaId = null;
  t.jogosNoClube = 0;
  if (equipa.treinador === t.nome) {
    equipa.treinador = null;
    equipa.escalacao = null;
    equipa.taticaTurno = null;
    equipa.pedidoAumento = null;
    equipa.propostas = [];
    for (const l of jogo.mercado) delete l.ofertas[equipa.id]; // as ofertas do treinador nos leilões caem com ele
  }
  if (equipa.treinadorCpu === t.nome) equipa.treinadorCpu = null;
  return equipa;
}

/** Jogos gravados antes desta versão: treinadores do computador para todas as equipas e campos novos */
export function prepararCarreira(jogo) {
  jogo.noticias ??= [];
  jogo.treinadores ??= {};
  for (const e of Object.values(jogo.equipas)) {
    if (e.treinador && !jogo.treinadores[e.treinador]) jogo.treinadores[e.treinador] = { nome: e.treinador, equipaId: e.id };
  }
  for (const [nome, t] of Object.entries(jogo.treinadores)) {
    const base = novoTreinador(jogo, nome, t.humano ?? true);
    jogo.treinadores[nome] = { ...base, ...t, humano: t.humano ?? true };
    delete jogo.treinadores[nome].confianca;
  }
  for (const e of Object.values(jogo.equipas)) {
    e.treinadorCpu ??= null;
    if (!e.treinador && !e.treinadorCpu) ocupar(jogo, treinadorComputador(jogo), e);
  }
  const semClube = Object.values(jogo.treinadores).filter((t) => !t.humano && !t.equipaId).length;
  for (let i = semClube; i < DESEMPREGADOS_COMPUTADOR; i++) treinadorComputador(jogo);
}

/** Um treinador humano (novo ou sem clube) entra numa equipa que não tem treinador humano */
export function contratar(jogo, nome, equipaId) {
  const equipa = jogo.equipas[equipaId];
  const t = (jogo.treinadores[nome] ??= novoTreinador(jogo, nome, true));
  const anterior = equipa.treinadorCpu && jogo.treinadores[equipa.treinadorCpu];
  if (anterior) sairDoClube(jogo, anterior, 'saiu');
  ocupar(jogo, t, equipa);
  return t;
}

// ---------- Escolha do substituto ----------

/** Currículo: vitórias, depois empates, depois pontuação */
const curriculo = (a, b) => b.vitorias - a.vitorias || b.empates - a.empates || b.pontos - a.pontos;

function candidatos(jogo, equipa, excluir, semHumanos) {
  const F = mediaForca(equipa);
  const fraco = F < FORCA_CLUBE_FRACO;
  const lista = Object.values(jogo.treinadores).filter((t) => {
    if (t === excluir || (semHumanos && t.humano)) return false;
    if (!t.equipaId) return fraco; // os sem clube só vão para clubes fracos
    if (t.equipaId === equipa.id) return false;
    const atual = jogo.equipas[t.equipaId];
    const diferenca = F - mediaForca(atual);
    return atual.moral >= MORAL_CANDIDATO && diferenca > 10 && diferenca < 20;
  });
  // Nos clubes fracos os humanos vêm primeiro
  return lista.sort((a, b) => (fraco ? b.humano - a.humano : 0) || curriculo(a, b));
}

/**
 * Preenche o lugar de treinador de uma equipa. Contrata o primeiro candidato do computador; os humanos que ficarem à
 * frente dele recebem um convite (se um aceitar, fica com o lugar). Se o contratado treinava outro clube, esse clube
 * escolhe também um substituto. Devolve as notícias.
 */
function preencherVaga(jogo, equipa, excluir, semHumanos, despedido) {
  const vagas = [{ equipa, excluir, despedido }];
  for (let i = 0; i < vagas.length && i < 40; i++) {
    const vaga = vagas[i];
    const lista = candidatos(jogo, vaga.equipa, vaga.excluir, semHumanos);
    const indice = lista.findIndex((t) => !t.humano);
    let escolhido = indice >= 0 ? lista[indice] : null;
    for (const humano of lista.slice(0, indice >= 0 ? indice : lista.length)) {
      if (!humano.convites.some((c) => c.equipaId === vaga.equipa.id)) {
        humano.convites.push({ equipaId: vaga.equipa.id, ate: jogo.numeroTurno + VALIDADE_CONVITE });
      }
    }
    // Sem candidatos do computador: um treinador do computador sem clube (ou um novo)
    if (!escolhido) {
      const livres = Object.values(jogo.treinadores).filter(
        (t) => !t.humano && !t.equipaId && t !== vaga.excluir && t.despedidoTurno !== jogo.numeroTurno
      );
      escolhido = livres.sort(curriculo)[0] ?? treinadorComputador(jogo);
    }
    let origem = null;
    if (escolhido.equipaId) {
      origem = sairDoClube(jogo, escolhido, 'saiu');
      vagas.push({ equipa: origem, excluir: escolhido });
    }
    ocupar(jogo, escolhido, vaga.equipa);
    const de = origem ? ` (deixa o ${origem.nome})` : '';
    noticia(
      jogo,
      vaga.despedido
        ? `${vaga.despedido} foi despedido do ${vaga.equipa.nome}. Para o seu lugar foi contratado ${escolhido.nome}${de}.`
        : `${escolhido.nome} é o novo treinador do ${vaga.equipa.nome}${de}.`,
      [vaga.equipa.id]
    );
  }
}

// ---------- Depois de cada turno ----------

function registarJogo(jogo, r, aDespedir) {
  for (const [lado, casa] of [[r.casa, true], [r.fora, false]]) {
    const equipa = jogo.equipas[lado];
    const t = treinadorDa(jogo, equipa);
    if (!t) continue;
    const meus = casa ? r.golosCasa : r.golosFora;
    const deles = casa ? r.golosFora : r.golosCasa;
    t.jogos += 1;
    t.jogosNoClube += 1;
    if (meus > deles) {
      t.vitorias += 1;
      t.pontos += casa ? 2 : 3;
      continue;
    }
    if (meus === deles) {
      t.empates += 1;
      t.pontos += casa ? 1 : 2;
    } else {
      t.derrotas += 1;
    }
    // Despedimento: depois de uma derrota ou empate, com a moral de antes do jogo
    const moral = r.moralAntes?.[casa ? 0 : 1] ?? equipa.moral;
    if (t.jogosNoClube >= JOGOS_ANTES_DE_DESPEDIR && moral <= MORAL_DESPEDIMENTO) aDespedir.push(t);
  }
}

/**
 * Depois de cada turno: ranking, despedimentos e substitutos. `fimDeEpoca` = a época acabou neste turno
 * (na última jornada só se contratam treinadores do computador).
 */
export function atualizarCarreira(jogo, resultados, fimDeEpoca) {
  for (const t of Object.values(jogo.treinadores)) {
    t.convites = t.convites.filter((c) => c.ate >= jogo.numeroTurno && !jogo.equipas[c.equipaId].treinador);
  }
  const aDespedir = [];
  for (const r of resultados) registarJogo(jogo, r, aDespedir);
  for (const t of aDespedir) {
    if (!t.equipaId) continue; // já mudou de clube neste turno
    const equipa = sairDoClube(jogo, t, 'despedido');
    t.despedidoTurno = jogo.numeroTurno;
    preencherVaga(jogo, equipa, t, Boolean(fimDeEpoca), t.nome);
  }
}

/** Um humano aceita um convite: o treinador do computador que lá estava sai, e o clube antigo do humano procura outro */
export function aceitarConvite(jogo, nome, equipaId) {
  const t = jogo.treinadores[nome];
  const convite = t?.convites.find((c) => c.equipaId === equipaId && c.ate >= jogo.numeroTurno);
  if (!convite) return 'Esse convite já não está válido.';
  const equipa = jogo.equipas[equipaId];
  if (equipa.treinador) return `O ${equipa.nome} já contratou outro treinador.`;
  const interino = equipa.treinadorCpu && jogo.treinadores[equipa.treinadorCpu];
  if (interino) sairDoClube(jogo, interino, 'saiu');
  const antiga = t.equipaId ? sairDoClube(jogo, t, 'saiu') : null;
  ocupar(jogo, t, equipa);
  noticia(jogo, antiga ? `${nome} trocou o ${antiga.nome} pelo ${equipa.nome}.` : `${nome} é o novo treinador do ${equipa.nome}.`, [equipaId]);
  if (antiga) preencherVaga(jogo, antiga, t, false, null);
  return '';
}

export function recusarConvite(jogo, nome, equipaId) {
  const t = jogo.treinadores[nome];
  if (t) t.convites = t.convites.filter((c) => c.equipaId !== equipaId);
}
