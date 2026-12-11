// Motor de jogo do Elifoot 98, minuto a minuto.

import { random, randomInt, escolher } from './aleatorio.js';
import { POSICOES } from './regras.js';

const MAX_SUBSTITUICOES = 3;
// Cartões amarelos: não existem no Elifoot 98 (decisão do Marco). ~3,5 por jogo; 5 amarelos = 1 jogo de castigo.
const PROB_AMARELO = 24; // em 1000, por minuto e por equipa (com a agressividade dá ~3,5 amarelos por jogo)
// Decisão do Marco: menos vermelhos (~0,6 por jogo, contando os segundos amarelos). Só esta parte dos vermelhos
// diretos da regra do Elifoot acontece.
const PROB_VERMELHO_DIRETO = 0.45;
export const AMARELOS_POR_CASTIGO = 5;

export const FORMACOES = {
  '4-4-2': { DEF: 4, MED: 4, AV: 2 },
  '4-3-3': { DEF: 4, MED: 3, AV: 3 },
  '3-5-2': { DEF: 3, MED: 5, AV: 2 },
  '4-5-1': { DEF: 4, MED: 5, AV: 1 },
  '5-3-2': { DEF: 5, MED: 3, AV: 2 },
  '3-4-3': { DEF: 3, MED: 4, AV: 3 },
  '5-4-1': { DEF: 5, MED: 4, AV: 1 },
  '4-2-4': { DEF: 4, MED: 2, AV: 4 },
  '3-6-1': { DEF: 3, MED: 6, AV: 1 },
  '5-2-3': { DEF: 5, MED: 2, AV: 3 },
};

export const disponivel = (j) => j.lesao === 0 && j.castigo === 0;

/** Os melhores disponíveis numa formação (1 GR + linhas), completando com os restantes se faltar alguém. */
export function melhores11(equipa, formacao = '4-4-2') {
  const linhas = { GR: 1, ...(FORMACOES[formacao] ?? FORMACOES['4-4-2']) };
  const livres = equipa.jogadores.filter(disponivel).sort((a, b) => b.forca - a.forca);
  const titulares = [];
  for (const [pos, n] of Object.entries(linhas)) {
    titulares.push(...livres.filter((j) => j.posicao === pos).slice(0, n));
  }
  for (const j of livres) {
    if (titulares.length >= 11) break;
    if (!titulares.includes(j) && j.posicao !== 'GR') titulares.push(j);
  }
  return titulares.slice(0, 11);
}

/**
 * Põe em campo o 11 escolhido pelo treinador (equipa.escalacao) ou, sem escolha, o 11 automático.
 * Quem estiver lesionado ou castigado é trocado pelo melhor disponível da mesma posição.
 */
export function prepararEscalacao(equipa) {
  for (const j of equipa.jogadores) j.emCampo = 0;
  if (!equipa.escalacao) {
    for (const j of melhores11(equipa)) j.emCampo = 1;
    return;
  }
  const porId = new Map(equipa.jogadores.map((j) => [j.id, j]));
  const escolhidos = equipa.escalacao.titulares.map((id) => porId.get(id)).filter(Boolean);
  const titulares = escolhidos.filter(disponivel);
  for (const fora of escolhidos.filter((j) => !disponivel(j))) {
    const livres = equipa.jogadores
      .filter((j) => disponivel(j) && !titulares.includes(j))
      .sort((a, b) => (b.posicao === fora.posicao) - (a.posicao === fora.posicao) || b.forca - a.forca);
    if (livres[0]) titulares.push(livres[0]);
  }
  // Se faltar alguém (ex.: jogador vendido), completa com os melhores disponíveis de campo
  for (const j of melhores11(equipa)) {
    if (titulares.length >= 11) break;
    if (!titulares.includes(j) && j.posicao !== 'GR') titulares.push(j);
  }
  for (const j of titulares.slice(0, 11)) j.emCampo = 1;
}

/** Problemas de uma escalação (vazio = válida) */
export function validarEscalacao(equipa, titulares) {
  const porId = new Map(equipa.jogadores.map((j) => [j.id, j]));
  const jogadores = [...new Set(titulares)].map((id) => porId.get(id));
  if (jogadores.some((j) => !j)) return 'Há jogadores que não são do plantel.';
  if (jogadores.length !== 11) return `Tens de escolher 11 jogadores (tens ${jogadores.length}).`;
  // Sem nenhum guarda-redes disponível no plantel (vendidos, lesionados, castigados) joga-se sem ele
  const haGuardaRedes = equipa.jogadores.some((j) => j.posicao === 'GR' && disponivel(j));
  const gr = jogadores.filter((j) => j.posicao === 'GR').length;
  if (haGuardaRedes ? gr !== 1 : gr > 0) return 'Tem de jogar exatamente 1 guarda-redes.';
  const indisponivel = jogadores.find((j) => !disponivel(j));
  if (indisponivel) return `${indisponivel.nome} está ${indisponivel.lesao > 0 ? 'lesionado' : 'castigado'}.`;
  return '';
}

/** Força de cada setor: força + 3 se for nacional + 2 se for "craque" */
function setores(equipa) {
  const s = { GR: 0, DEF: 0, MED: 0, AV: 0 };
  for (const j of equipa.jogadores) {
    if (j.emCampo !== 1) continue;
    s[j.posicao] += j.forca + (j.estrangeiro === 0 ? 3 : 0) + (j.craque ? 2 : 0);
  }
  return s;
}

/** Influência do árbitro sobre uma equipa: 0 a 10, fixa para cada par */
export function influenciaArbitro(arbitro, equipa) {
  const a = arbitro.nome.toUpperCase();
  const b = equipa.nome.toUpperCase();
  let soma = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    soma += (a.charCodeAt(i) || 0) - (b.charCodeAt(i) || 0);
  }
  return Math.abs(soma % 11);
}

/** Probabilidade de golo de A contra D */
function potencialGolo(sa, sd, moral) {
  const ataque = sa.AV + sa.MED / 2;
  const defesa = 3 * sd.GR + sd.DEF + sd.MED / 2;
  let a = 1;
  let b = 1;
  let dominio = 0;
  a += sa.DEF; b += sd.AV; dominio += a / (a + b + 1);
  a += sa.MED; b += sd.MED; dominio += (2 * a) / (a + b + 1);
  a += sa.AV; b += 3 * sd.GR + sd.DEF; dominio += a / (a + b + 1);
  return Math.log(1 + (4 * ataque) / (defesa + 1)) * dominio * Math.pow(moral / 2, 0.25);
}

// ---------- Penáltis ----------
// O Elifoot usa o atributo escondido b23 (+0x2b, 1 a 10, regras.atributosEscondidos); sem ele, o valor do meio
const ATRIBUTO_PENALTI = 5;

/** Valor de penálti de um jogador: (posição + 1) × força × (10 / atributo + 1) / 2 */
export const valorPenalti = (j) =>
  Math.round(((POSICOES.indexOf(j.posicao) + 1) * j.forca * (10 / (j.b23 ?? ATRIBUTO_PENALTI) + 1)) / 2);

/** Jogadores em campo pela ordem em que marcam penáltis: o de maior valor primeiro */
export const marcadoresDePenaltis = (equipa) =>
  equipa.jogadores.filter((j) => j.emCampo === 1).sort((a, b) => valorPenalti(b) - valorPenalti(a));
const marcadorDePenaltis = (equipa) => marcadoresDePenaltis(equipa)[0] ?? null;

/** Quem defende: o guarda-redes em campo (sem ele, o jogador mais recuado) */
export function guardaRedesEmCampo(equipa) {
  return (
    equipa.jogadores
      .filter((j) => j.emCampo === 1)
      .sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.forca - a.forca)[0] ?? null
  );
}

/**
 * Um penálti: a = Random(valor do marcador), b = Random(força do guarda-redes).
 * Numa em cada quatro vezes, um a baixo é remate falhado (fora, poste...); senão, a < b é defesa e o resto é golo.
 */
export function cobrarPenalti(marcador, guardaRedes) {
  const a = randomInt(Math.max(valorPenalti(marcador), 1));
  const b = randomInt(Math.max(guardaRedes?.forca ?? 0, 1));
  if (randomInt(4) === 0 && a < 13) return 'falhado';
  return a < b ? 'defendido' : 'golo';
}

/** Marcador sorteado com peso posição × força (GR 0, DEF 1, MED 2, AV 3) — hipótese forte */
function escolherMarcador(equipa) {
  const candidatos = equipa.jogadores.filter((j) => j.emCampo === 1);
  const peso = (j) => POSICOES.indexOf(j.posicao) * j.forca;
  const total = candidatos.reduce((s, j) => s + peso(j), 0);
  if (total <= 0) return escolher(candidatos);
  let r = random() * total;
  for (const j of candidatos) {
    r -= peso(j);
    if (r < 0) return j;
  }
  return candidatos.at(-1);
}

/**
 * Substituição automática de um jogador lesionado (modo 0). No Elifoot o computador só substitui nas lesões
 * e quando o guarda-redes é expulso (não faz substituições táticas). Entra o melhor suplente da mesma posição (o
 * Elifoot põe o primeiro suplente da lista do banco, que aqui não existe).
 */
function substituir(equipa, saiu, lado, minuto, eventos) {
  if (lado.substituicoes >= MAX_SUBSTITUICOES) return;
  const banco = equipa.jogadores
    .filter((j) => j.emCampo === 0 && disponivel(j) && !lado.usados.has(j.id) && (j.posicao !== 'GR' || saiu.posicao === 'GR'))
    .sort((a, b) => (b.posicao === saiu.posicao) - (a.posicao === saiu.posicao) || b.forca - a.forca);
  const entra = banco[0];
  if (!entra) return;
  entra.emCampo = 1;
  lado.substituicoes += 1;
  lado.usados.add(entra.id);
  eventos.push({ minuto, tipo: 'substituicao', equipa: equipa.id, jogador: entra.nome, sai: saiu.nome });
}

const semGuardaRedes = (equipa) => !equipa.jogadores.some((j) => j.emCampo === 1 && j.posicao === 'GR');

/** Guarda-redes suplente que pode entrar (disponível, ainda não jogou), se ainda houver substituições */
export function guardaRedesSuplente(equipa, lado) {
  if (lado.substituicoes >= MAX_SUBSTITUICOES) return null;
  const usados = new Set(lado.usados);
  return equipa.jogadores.find((j) => j.posicao === 'GR' && j.emCampo === 0 && disponivel(j) && !usados.has(j.id)) ?? null;
}

/**
 * Guarda-redes expulso numa equipa do computador (modo 1): entra o guarda-redes suplente para o lugar do
 * último jogador de campo da lista — o jogador mais adiantado e, entre esses, o mais fraco.
 */
function trocarGuardaRedes(equipa, lado, minuto, eventos) {
  const gr = semGuardaRedes(equipa) && guardaRedesSuplente(equipa, lado);
  if (!gr) return;
  const sai = equipa.jogadores
    .filter((j) => j.emCampo === 1)
    .sort((a, b) => POSICOES.indexOf(b.posicao) - POSICOES.indexOf(a.posicao) || a.forca - b.forca)[0];
  if (!sai) return;
  sai.emCampo = 0;
  gr.emCampo = 1;
  lado.substituicoes += 1;
  lado.usados.add(gr.id);
  eventos.push({ minuto, tipo: 'substituicao', equipa: equipa.id, jogador: gr.nome, sai: sai.nome });
}

/**
 * Lesionado que o treinador tem de substituir (ou null): ainda há substituições e há no banco quem possa entrar no
 * lugar dele (um guarda-redes só entra para o lugar de um guarda-redes).
 */
export function lesaoPorSubstituir(jogo, ej, equipaId) {
  const lado = ej.lados.find((l) => l.id === equipaId);
  if (!lado || lado.substituicoes >= MAX_SUBSTITUICOES) return null;
  const equipa = jogo.equipas[equipaId];
  const usados = new Set(lado.usados);
  for (const o of ej.ocorrencias ?? []) {
    if (o.tipo !== 'lesao' || o.equipa !== equipaId) continue;
    const lesionado = equipa.jogadores.find((j) => j.id === o.id);
    const haBanco = equipa.jogadores.some(
      (j) => j.emCampo === 0 && disponivel(j) && !usados.has(j.id) && (j.posicao !== 'GR' || lesionado?.posicao === 'GR')
    );
    if (haBanco) return o;
  }
  return null;
}

/** O treinador tem de pôr o guarda-redes suplente? (a equipa ficou sem guarda-redes e há um no banco) */
export function faltaGuardaRedes(jogo, ej, equipaId) {
  const lado = ej.lados.find((l) => l.id === equipaId);
  const equipa = jogo.equipas[equipaId];
  return Boolean(lado && semGuardaRedes(equipa) && guardaRedesSuplente(equipa, lado));
}

/**
 * Estado de um jogo em curso. É gravável em JSON (para o intervalo, quando os treinadores fazem substituições):
 * as equipas e jogadores são guardados por id.
 */
export function iniciarJogo(casa, fora, arbitro) {
  const ej = {
    casa: casa.id,
    fora: fora.id,
    arbitro: arbitro.nome,
    minuto: 0,
    eventos: [],
    ultimoGolo: null, // { minuto, lado, evento, jogador } — índices e ids
    lados: [
      { id: casa.id, golos: 0, anulados: 0, influencia: influenciaArbitro(arbitro, casa) + 2, substituicoes: 0, usados: [], amarelados: [] },
      { id: fora.id, golos: 0, anulados: 0, influencia: influenciaArbitro(arbitro, fora), substituicoes: 0, usados: [], amarelados: [] },
    ],
  };
  for (const [i, equipa] of [casa, fora].entries()) {
    prepararEscalacao(equipa);
    ej.lados[i].usados = equipa.jogadores.filter((j) => j.emCampo === 1).map((j) => j.id);
  }
  return ej;
}

/**
 * Simula do minuto seguinte ao atual até ao minuto `ate` (inclusive).
 * `escolheTreinador(equipaId)`: se devolver true, as lesões e expulsões dessa equipa ficam em `ej.ocorrencias` para o
 * treinador decidir (o servidor para o jogo); um lesionado dessa equipa não é substituído automaticamente.
 */
export function simularMinutos(jogo, ej, ate, escolheTreinador = () => false) {
  ej.ocorrencias ??= [];
  const ocorrencia = (tipo, lado, j, minuto) => {
    if (!escolheTreinador(lado.id)) return false;
    ej.ocorrencias.push({ tipo, equipa: lado.id, id: j.id, jogador: j.nome, minuto });
    return true;
  };
  const lados = ej.lados.map((l) => ({ ...l, equipa: jogo.equipas[l.id], usados: new Set(l.usados), amarelados: l.amarelados ?? [] }));
  let ultimoGolo = null;
  if (ej.ultimoGolo) {
    const lado = lados[ej.ultimoGolo.lado];
    ultimoGolo = {
      minuto: ej.ultimoGolo.minuto,
      lado,
      evento: ej.eventos[ej.ultimoGolo.evento],
      jogador: lado.equipa.jogadores.find((j) => j.id === ej.ultimoGolo.jogador),
    };
  }
  const eventos = ej.eventos;
  // Expulsão: o treinador humano decide; no computador, se foi o guarda-redes, entra o suplente
  const expulso = (lado, j) => {
    if (!ocorrencia('expulsao', lado, j, minutoAtual)) trocarGuardaRedes(lado.equipa, lado, minutoAtual, eventos);
  };
  let minutoAtual = ej.minuto;

  for (let minuto = ej.minuto + 1; minuto <= ate; minuto++) {
    minutoAtual = minuto;
    const s = lados.map((l) => setores(l.equipa));
    const aconteceu =
      tentarGolo(minuto, lados, s, eventos, (g) => (ultimoGolo = g)) ||
      tentarExpulsao(minuto, lados, eventos, expulso) ||
      tentarLesao(minuto, lados, eventos, (lado, j) => {
        if (!ocorrencia('lesao', lado, j, minuto)) substituir(lado.equipa, j, lado, minuto, eventos);
      }) ||
      (ultimoGolo?.jogador ? tentarAnular(minuto, lados, ultimoGolo, eventos) : false) ||
      tentarAmarelo(minuto, lados, eventos, expulso);
    if (!aconteceu && ultimoGolo && ultimoGolo.minuto < minuto) ultimoGolo = null;

    // Tendência: um jogador sorteado de cada equipa
    for (const l of lados) {
      const j = escolher(l.equipa.jogadores);
      if (j) j.tendencia += j.emCampo === 1 ? -1 : 1;
    }
  }

  ej.minuto = ate;
  ej.lados = lados.map(({ equipa, usados, ...l }) => ({ ...l, usados: [...usados] }));
  ej.ultimoGolo = ultimoGolo
    ? { minuto: ultimoGolo.minuto, lado: lados.indexOf(ultimoGolo.lado), evento: eventos.indexOf(ultimoGolo.evento), jogador: ultimoGolo.jogador.id }
    : null;
}

/** Substituição feita por um treinador humano (no intervalo). Devolve "" ou o motivo da recusa. */
export function substituicaoHumana(jogo, ej, equipaId, saiId, entraId) {
  const lado = ej.lados.find((l) => l.id === equipaId);
  if (!lado) return "A tua equipa não está neste jogo.";
  if (lado.substituicoes >= MAX_SUBSTITUICOES) return `Já fizeste ${MAX_SUBSTITUICOES} substituições.`;
  const equipa = jogo.equipas[equipaId];
  const sai = equipa.jogadores.find((j) => j.id === saiId);
  const entra = equipa.jogadores.find((j) => j.id === entraId);
  if (!sai || sai.emCampo !== 1) return "Esse jogador não está em campo.";
  if (!entra || entra.emCampo === 1) return "Esse jogador já está em campo.";
  if (!disponivel(entra)) return `${entra.nome} não está disponível.`;
  if (lado.usados.includes(entra.id)) return `${entra.nome} já saiu do jogo e não pode voltar.`;
  // Sem guarda-redes em campo (expulso) pode sair um jogador de campo para entrar o guarda-redes suplente
  const entraGuardaRedes = entra.posicao === "GR" && sai.posicao !== "GR" && semGuardaRedes(equipa);
  if ((sai.posicao === "GR") !== (entra.posicao === "GR") && !entraGuardaRedes) {
    return "O guarda-redes só pode ser trocado por outro guarda-redes.";
  }
  if (faltaGuardaRedes(jogo, ej, equipaId) && entra.posicao !== "GR") return "Primeiro tens de pôr o guarda-redes suplente.";
  esquecerOcorrencias(ej, equipaId, 'expulsao'); // depois de uma expulsão, qualquer substituição responde ao treinador
  return trocar(ej, lado, equipaId, sai, entra);
}

/**
 * Entrada de um suplente para o lugar de um jogador lesionado que já saiu do campo (o jogo parou para o treinador
 * escolher). Qualquer posição serve, mas um guarda-redes só entra para o lugar de um guarda-redes.
 */
export function substituirLesionado(jogo, ej, equipaId, lesionadoId, entraId) {
  const pendente = (ej.ocorrencias ?? []).find((p) => p.tipo === 'lesao' && p.equipa === equipaId && p.id === lesionadoId);
  if (!pendente) return "Esse jogador não está à espera de ser substituído.";
  const lado = ej.lados.find((l) => l.id === equipaId);
  if (lado.substituicoes >= MAX_SUBSTITUICOES) return `Já fizeste ${MAX_SUBSTITUICOES} substituições.`;
  const equipa = jogo.equipas[equipaId];
  const sai = equipa.jogadores.find((j) => j.id === lesionadoId);
  const entra = equipa.jogadores.find((j) => j.id === entraId);
  if (!entra || entra.emCampo === 1) return "Esse jogador já está em campo.";
  if (!disponivel(entra)) return `${entra.nome} não está disponível.`;
  if (lado.usados.includes(entra.id)) return `${entra.nome} já saiu do jogo e não pode voltar.`;
  if (entra.posicao === "GR" && sai.posicao !== "GR") return "Um guarda-redes só entra para o lugar de outro guarda-redes.";
  ej.ocorrencias = ej.ocorrencias.filter((p) => p !== pendente);
  return trocar(ej, lado, equipaId, sai, entra);
}

/** O treinador já respondeu (ou carregou em Retomar): as ocorrências da equipa deixam de estar pendentes */
export function esquecerOcorrencias(ej, equipaId, tipo = null) {
  ej.ocorrencias = (ej.ocorrencias ?? []).filter((p) => p.equipa !== equipaId || (tipo && p.tipo !== tipo));
}

function trocar(ej, lado, equipaId, sai, entra) {
  sai.emCampo = 0;
  entra.emCampo = 1;
  lado.substituicoes += 1;
  lado.usados.push(entra.id);
  ej.eventos.push({ minuto: ej.minuto, tipo: "substituicao", equipa: equipaId, jogador: entra.nome, sai: sai.nome });
  return "";
}

/** Fecha o jogo: conta um jogo a quem entrou em campo */
export function terminarJogo(jogo, ej) {
  for (const l of ej.lados) {
    const usados = new Set(l.usados);
    for (const j of jogo.equipas[l.id].jogadores) {
      if (!usados.has(j.id)) continue;
      j.jogos += 1;
      j.jogosEpoca = (j.jogosEpoca ?? 0) + 1;
    }
  }
  return { golosCasa: ej.lados[0].golos, golosFora: ej.lados[1].golos, eventos: ej.eventos };
}

/** Simula um jogo completo de uma vez (usado nas simulações sem interface) */
export function simularJogo(jogo, casa, fora, arbitro) {
  const ej = iniciarJogo(casa, fora, arbitro);
  simularMinutos(jogo, ej, 90);
  return terminarJogo(jogo, ej);
}

function marcarGolo(minuto, lado, jogador, penalti, eventos, registarGolo) {
  lado.golos += 1;
  jogador.golos += 1;
  jogador.golosEpoca += 1;
  const evento = { minuto, tipo: penalti ? 'penalti' : 'golo', equipa: lado.equipa.id, jogador: jogador.nome, id: jogador.id };
  eventos.push(evento);
  registarGolo({ minuto, lado, evento, jogador });
  return true;
}

function tentarGolo(minuto, lados, s, eventos, registarGolo) {
  const [casa, fora] = lados;
  // Penáltis, cobrados como no Elifoot
  for (const [lado, dado, outro] of [[casa, 6000, fora], [fora, 7000, casa]]) {
    if (randomInt(dado) < lado.influencia) {
      const marcador = marcadorDePenaltis(lado.equipa);
      const guardaRedes = guardaRedesEmCampo(outro.equipa);
      const resultado = marcador ? cobrarPenalti(marcador, guardaRedes) : 'falhado';
      if (resultado === 'golo') return marcarGolo(minuto, lado, marcador, true, eventos, registarGolo);
      eventos.push({
        minuto, tipo: 'penaltiFalhado', equipa: lado.equipa.id, jogador: marcador?.nome,
        defesa: resultado === 'defendido' ? guardaRedes?.nome : undefined,
      });
      return true;
    }
  }
  // Remates: primeiro a casa, depois fora
  const tentativas = [
    { lado: casa, sa: s[0], sd: s[1], dado: 90, sorte: 180 },
    { lado: fora, sa: s[1], sd: s[0], dado: 120, sorte: 270 },
  ];
  for (const t of tentativas) {
    const G = potencialGolo(t.sa, t.sd, t.lado.equipa.moral);
    const n = t.lado.golos + t.lado.anulados;
    let golo = randomInt(t.dado) < G - n || randomInt(t.sorte) === 0;
    if (golo && minuto <= 45) golo = minuto > randomInt(45);
    if (golo) {
      const marcador = escolherMarcador(t.lado.equipa);
      if (marcador) return marcarGolo(minuto, t.lado, marcador, false, eventos, registarGolo);
    }
  }
  return false;
}

/** Jogador que leva o cartão: sorteado com peso na agressividade (1 a 5; decisão do Marco, não existe no Elifoot) */
function escolherAgressivo(jogadores) {
  const total = jogadores.reduce((s, j) => s + (j.agressividade ?? 3), 0);
  let r = random() * total;
  for (const j of jogadores) {
    r -= j.agressividade ?? 3;
    if (r < 0) return j;
  }
  return jogadores.at(-1);
}

function tentarExpulsao(minuto, lados, eventos, aoExpulsar) {
  for (const lado of lados) {
    const r = randomInt(1000);
    if (r < 10 && r > lado.influencia && random() < PROB_VERMELHO_DIRETO) {
      const emCampo = lado.equipa.jogadores.filter((j) => j.emCampo === 1);
      if (emCampo.length === 0) continue;
      const j = escolherAgressivo(emCampo);
      j.emCampo = 0;
      j.castigo = randomInt(4) + 1;
      j.expulsoes += 1;
      j.expulsoesEpoca = (j.expulsoesEpoca ?? 0) + 1;
      eventos.push({ minuto, tipo: 'expulsao', equipa: lado.equipa.id, jogador: j.nome, jogos: j.castigo });
      aoExpulsar(lado, j);
      return true;
    }
  }
  return false;
}

function tentarLesao(minuto, lados, eventos, aoLesionar) {
  const r = randomInt(500);
  if (r > 1) return false;
  const lado = lados[r];
  const emCampo = lado.equipa.jogadores.filter((j) => j.emCampo === 1);
  if (emCampo.length === 0) return false;
  const j = escolher(emCampo);
  j.emCampo = 0;
  j.lesao = randomInt(randomInt(20) || 1) + 1;
  j.lesoes += 1;
  j.forca = Math.max(j.forca - 10, 1);
  eventos.push({ minuto, tipo: 'lesao', equipa: lado.equipa.id, jogador: j.nome, jogos: j.lesao });
  aoLesionar(lado, j);
  return true;
}

/** Cartão amarelo; o segundo no mesmo jogo é vermelho (1 jogo de castigo) e não conta para a acumulação */
function tentarAmarelo(minuto, lados, eventos, aoExpulsar) {
  for (const lado of lados) {
    const emCampo = lado.equipa.jogadores.filter((j) => j.emCampo === 1);
    if (emCampo.length === 0) continue;
    // Equipas mais agressivas levam mais amarelos (agressividade média 3 = probabilidade base)
    const media = emCampo.reduce((s, j) => s + (j.agressividade ?? 3), 0) / emCampo.length;
    if (randomInt(1000) >= (PROB_AMARELO * media) / 3) continue;
    const j = escolherAgressivo(emCampo);
    if (lado.amarelados.includes(j.id)) {
      j.emCampo = 0;
      j.castigo = Math.max(j.castigo, 1);
      j.expulsoes += 1;
      j.expulsoesEpoca = (j.expulsoesEpoca ?? 0) + 1;
      eventos.push({ minuto, tipo: 'duploAmarelo', equipa: lado.equipa.id, jogador: j.nome, jogos: 1 });
      aoExpulsar(lado, j);
    } else {
      lado.amarelados.push(j.id);
      j.amarelos = (j.amarelos ?? 0) + 1;
      j.amarelosTotal = (j.amarelosTotal ?? 0) + 1;
      const evento = { minuto, tipo: 'amarelo', equipa: lado.equipa.id, jogador: j.nome };
      if (j.amarelos % AMARELOS_POR_CASTIGO === 0) {
        j.castigo = Math.max(j.castigo, 1);
        evento.jogos = 1;
      }
      eventos.push(evento);
    }
    return true;
  }
  return false;
}

function tentarAnular(minuto, lados, ultimoGolo, eventos) {
  if (!ultimoGolo || ultimoGolo.minuto !== minuto - 1) return false;
  const lado = ultimoGolo.lado;
  const r = randomInt(200);
  if (r < 10 && r > lado.influencia) {
    lado.golos -= 1;
    lado.anulados += 1;
    ultimoGolo.jogador.golos -= 1;
    ultimoGolo.jogador.golosEpoca -= 1;
    ultimoGolo.evento.anulado = true;
    eventos.push({ minuto, tipo: 'anulado', equipa: lado.equipa.id, jogador: ultimoGolo.jogador.nome });
    return true;
  }
  return false;
}
