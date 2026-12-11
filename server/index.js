import express from 'express';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Server } from 'socket.io';
import { criarJogo } from './jogo/novoJogo.js';
import { iniciarTurno, continuarTurno, atualizarJogoAntigo, jogaNoProximoTurno, prepararProximo } from './jogo/turno.js';
import {
  validarEscalacao,
  substituicaoHumana,
  substituirLesionado,
  esquecerOcorrencias,
  simularMinutos,
  faltaGuardaRedes,
  lesaoPorSubstituir,
} from './jogo/motor.js';
import {
  porEmLeilao,
  podeLicitar,
  precoSugerido,
  pagarClausula,
  responderProposta,
  podeSerVendido,
  renovarContrato,
} from './jogo/mercado.js';
import { responderAumento } from './jogo/salarios.js';
import { contratar, aceitarConvite, recusarConvite, noticia } from './jogo/carreira.js';
import { pedirEmprestimo, pagarEmprestimo, construirBancada } from './jogo/financas.js';
import { criarArquivo } from './jogos.js';

// Porta: --porta N (o modo "jogar" usa a 5173, o endereço que os amigos já conhecem), PORT, ou 3001
const argPorta = process.argv.indexOf('--porta');
const PORT = (argPorta > 0 && Number(process.argv[argPorta + 1])) || process.env.PORT || 3001;
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const raiz = path.dirname(fileURLToPath(import.meta.url));

// Em produção (npm run build + npm start) o servidor também entrega o cliente
const distDir = path.join(raiz, '../client/dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

// Dados das equipas gerados pelo importador (npm run importar -w server)
const lerJson = (ficheiro) => JSON.parse(readFileSync(path.join(raiz, 'dados', ficheiro), 'utf8'));
const arbitros = lerJson('arbitros.json').filter((a) => a.pais === 'POR');

// Jogos gravados, um ficheiro por jogo. CHICOTADA_SAVES permite usar outra pasta (ex.: um servidor de testes).
const arquivo = criarArquivo(process.env.CHICOTADA_SAVES ?? path.join(raiz, 'saves'));

// O jogo aberto: todos os que estão ligados jogam o mesmo. null = ecrã inicial com a lista de jogos.
let jogo = null;
let idJogo = null;

function gravar() {
  if (jogo) arquivo.gravar(idJogo, jogo);
}

function abrirJogo(id, novo) {
  pararTransmissao();
  jogo = atualizarJogoAntigo(novo ?? arquivo.ler(id));
  jogo.nome ??= id;
  idJogo = id;
  ligacoes.clear();
  gravar();
  // Jogo gravado a meio de uma jornada (ex.: o servidor reiniciou): retoma em pausa no minuto em que estava
  if (jogo.fase === 'intervalo' && jogo.jogosEmCurso?.length) {
    const minuto = Math.min(...jogo.jogosEmCurso.map((ej) => ej.minuto));
    if (minuto >= 90) continuarTurno(jogo); // a 2ª parte já tinha acabado: só falta fechar a jornada
    else if (minuto > 45) iniciarTransmissao(2, minuto, true);
    else if (minuto === 45) iniciarTransmissao(1, 45); // intervalo
    else iniciarTransmissao(1, minuto, true);
  }
  // Antes do jogo: adversários e árbitros do próximo turno já conhecidos
  if (jogo.fase === 'preparacao') prepararProximo(jogo, arbitros);
  gravar();
  if (jogo.fase === 'preparacao' && arquivo.listarCopias(idJogo).length === 0) arquivo.guardarCopia(idJogo, jogo);
}

function fecharJogo() {
  pararTransmissao();
  gravar();
  jogo = null;
  idJogo = null;
  ligacoes.clear();
}

const ligacoes = new Map(); // socket.id -> { nome, equipaId, pronto }

/** Depois de despedimentos e convites aceites, cada ligação fica com a equipa atual do seu treinador */
function sincronizarLigacoes() {
  for (const t of ligacoes.values()) t.equipaId = jogo.treinadores[t.nome]?.equipaId ?? null;
}

/** Equipas com treinador ligado: as suas lesões e expulsões param o jogo para ele decidir */
const equipasLigadas = () => new Set([...ligacoes.values()].map((t) => t.equipaId).filter(Boolean));
// Só contam as de treinadores ligados: se o treinador sair, qualquer um pode retomar o jogo
const ocorrenciasPendentes = () => {
  const ligadas = equipasLigadas();
  return (jogo?.jogosEmCurso ?? []).flatMap((ej) => ej.ocorrencias ?? []).filter((o) => ligadas.has(o.equipa));
};

// ---------- Transmissão ao vivo ----------
// O relógio corre no servidor e é igual para todos. Cada minuto é simulado quando o relógio lá chega, por isso
// uma substituição feita durante uma pausa conta a partir desse minuto.
const VELOCIDADES_MS = [450, 150, 50]; // milissegundos por minuto de jogo (Normal, Rápido, Muito rápido)
let velocidade = 0; // a última escolhida mantém-se de jogo para jogo
let transmissao = null; // { parte, minuto, fim, pausada, timer, porOcorrencia }

const relogio = () =>
  transmissao && {
    parte: transmissao.parte,
    minuto: transmissao.minuto,
    fim: transmissao.fim,
    pausada: transmissao.pausada,
    // Parado por uma lesão ou expulsão: só os treinadores dessas equipas podem retomar
    ocorrencias: transmissao.pausada ? ocorrenciasPendentes() : [],
    velocidade,
  };

/** Relógio + jogos em curso (golos, eventos, substituições), enviado a cada minuto */
function emitirRelogio() {
  io.emit('relogio', { ...relogio(), jogos: jogo?.jogosEmCurso ?? [] });
}

function pararTransmissao() {
  if (transmissao?.timer) clearTimeout(transmissao.timer);
  transmissao = null;
}

function iniciarTransmissao(parte, minuto = parte === 1 ? 0 : 45, pausada = false) {
  pararTransmissao();
  transmissao = { parte, minuto, fim: parte === 1 ? 45 : 90, pausada, timer: null };
  if (!pausada && minuto < transmissao.fim) agendarMinuto();
  emitirRelogio();
}

function agendarMinuto() {
  clearTimeout(transmissao.timer);
  transmissao.timer = transmissao.pausada ? null : setTimeout(avancarMinuto, VELOCIDADES_MS[velocidade]);
}

/** `minutoAMinuto`: lesões e expulsões das equipas com treinador ligado ficam à espera dele (no "Saltar" não) */
function simularAte(minuto, minutoAMinuto = false) {
  const ligadas = minutoAMinuto ? equipasLigadas() : new Set();
  for (const ej of jogo.jogosEmCurso ?? []) simularMinutos(jogo, ej, minuto, (id) => ligadas.has(id));
}

function avancarMinuto() {
  if (!transmissao || transmissao.pausada) return;
  transmissao.minuto += 1;
  simularAte(transmissao.minuto, transmissao.minuto < transmissao.fim);
  if (ocorrenciasPendentes().length) {
    // Lesão ou expulsão numa equipa humana: o jogo para para todos até o treinador decidir
    transmissao.pausada = true;
    transmissao.porOcorrencia = true;
    agendarMinuto();
    emitirRelogio();
    difundir();
    return;
  }
  if (transmissao.minuto >= transmissao.fim) terminarParte();
  else {
    agendarMinuto();
    emitirRelogio();
  }
}

function retomar() {
  transmissao.pausada = false;
  transmissao.porOcorrencia = false;
  agendarMinuto();
  emitirRelogio();
  difundir();
}

/** Fim de uma parte. Ao intervalo fica parado nos 45'; no fim do jogo fecha-se a jornada e a transmissão acaba. */
function terminarParte() {
  clearTimeout(transmissao.timer);
  transmissao.timer = null;
  transmissao.pausada = false;
  transmissao.porOcorrencia = false;
  for (const ej of jogo.jogosEmCurso ?? []) ej.ocorrencias = [];
  simularAte(transmissao.fim); // "Saltar": simula de uma vez os minutos que faltam
  transmissao.minuto = transmissao.fim;
  emitirRelogio();
  if (transmissao.parte === 2) {
    transmissao = null;
    continuarTurno(jogo);
    prepararProximo(jogo, arbitros);
    sincronizarLigacoes();
    gravar();
    arquivo.guardarCopia(idJogo, jogo); // cópia de segurança no início de cada turno (ficam as 3 últimas)
    io.emit('transmissaoFim');
  } else {
    gravar();
    verificarAvanco(); // ao intervalo: se nenhum treinador ligado está a jogar, a 2ª parte começa logo
  }
  difundir();
}

// O guarda-redes foi expulso e há outro no banco: o treinador tem de o pôr (sai um jogador de campo)
const GUARDA_REDES_OBRIGATORIO = 'Ficaste sem guarda-redes: tens de pôr o guarda-redes suplente (sai um jogador de campo).';
// Um jogador lesionado tem de ser substituído, a não ser que já não haja substituições ou ninguém no banco
const lesaoObrigatoria = (equipa) =>
  (jogo.jogosEmCurso ?? []).map((ej) => lesaoPorSubstituir(jogo, ej, equipa.id)).find(Boolean) ?? null;
const precisaGuardaRedes = (equipa) =>
  (jogo.jogosEmCurso ?? []).some((ej) => (ej.casa === equipa.id || ej.fora === equipa.id) && faltaGuardaRedes(jogo, ej, equipa.id));

const aJogar = (equipaId) => (jogo?.jogosEmCurso ?? []).some((ej) => ej.casa === equipaId || ej.fora === equipaId);

const aTransmitir = () => Boolean(transmissao && transmissao.minuto < transmissao.fim);
const aoIntervalo = () => Boolean(transmissao && transmissao.parte === 1 && transmissao.minuto >= 45);

// Cada treinador só vê as suas ofertas nos leilões (como a opção "Não quero que os outros vejam as minhas ofertas")
function estadoPara(socketId) {
  if (!jogo) return { jogo: null, jogos: arquivo.listar(), treinadores: [] };
  const minha = ligacoes.get(socketId)?.equipaId;
  const mercado = jogo.mercado.map((l) => ({
    ...l,
    ofertas: minha && l.ofertas[minha] ? { [minha]: l.ofertas[minha] } : {},
  }));
  // Resultado dos leilões: cada treinador só vê a sua própria oferta
  const transferencias = (jogo.transferencias ?? []).map(({ ofertasHumanas, ...t }) => ({
    ...t,
    minhaOferta: minha ? ofertasHumanas?.[minha] ?? null : null,
  }));
  return {
    jogo: { ...jogo, mercado, transferencias },
    treinadores: [...ligacoes].map(([id, t]) => ({ id, ...t })),
    relogio: relogio(),
    copias: arquivo.listarCopias(idJogo),
  };
}

function difundir() {
  for (const [id, s] of io.sockets.sockets) s.emit('estado', estadoPara(id));
}

// Quando todos os treinadores ligados carregam em "Pronto": antes do jogo joga-se a 1ª parte,
// ao intervalo joga-se a 2ª parte
function verificarAvanco() {
  const lista = [...ligacoes.values()];
  if (!jogo || lista.length === 0) return;

  if (jogo.fase === 'intervalo') {
    // Durante o jogo o "Pronto" só serve ao intervalo, para começar a 2ª parte. Só esperam os treinadores cujas
    // equipas estão a jogar (os outros não têm nada para decidir).
    if (!aoIntervalo()) return;
    if (!lista.filter((t) => aJogar(t.equipaId)).every((t) => t.pronto)) return;
    lista.forEach((t) => (t.pronto = false));
    iniciarTransmissao(2);
  } else {
    if (!lista.every((t) => t.pronto)) return;
    lista.forEach((t) => (t.pronto = false));
    iniciarTurno(jogo, arbitros, 0); // os minutos são simulados pelo relógio da transmissão
    gravar();
    iniciarTransmissao(1);
  }
}

const soAntesDoJogo = (responder) => {
  if (jogo.fase === 'intervalo') {
    responder({ erro: 'Agora é o intervalo: só podes fazer substituições.' });
    return false;
  }
  return true;
};

// Eventos que funcionam sem nenhum jogo aberto
const SEM_JOGO = new Set(['novoJogo', 'continuarJogo', 'apagarJogo']);

io.on('connection', (socket) => {
  socket.emit('estado', estadoPara(socket.id));

  // Com o jogo fechado, os eventos do jogo são recusados
  socket.use(([evento, ...args], next) => {
    if (jogo || SEM_JOGO.has(evento)) return next();
    const responder = args.at(-1);
    if (typeof responder === 'function') responder({ erro: 'Não há nenhum jogo aberto.' });
  });

  // ---------- Menu do jogo ----------
  socket.on('novoJogo', ({ nome } = {}, responder = () => {}) => {
    if (jogo) return responder({ erro: `Já está aberto o jogo "${jogo.nome}". Fecha-o primeiro.` });
    const limpo = String(nome ?? '').trim().slice(0, 40);
    if (!limpo) return responder({ erro: 'Dá um nome ao jogo.' });
    const novo = criarJogo({ equipas: lerJson('equipas.json'), divisoes: lerJson('divisoes.json') });
    novo.nome = limpo;
    abrirJogo(arquivo.idPara(limpo), novo);
    responder({ ok: true });
    difundir();
  });

  socket.on('continuarJogo', ({ id } = {}, responder = () => {}) => {
    if (jogo) return responder({ erro: `Já está aberto o jogo "${jogo.nome}".` });
    if (!arquivo.existe(id)) return responder({ erro: 'Esse jogo já não existe.' });
    abrirJogo(id);
    responder({ ok: true });
    difundir();
  });

  socket.on('apagarJogo', ({ id } = {}, responder = () => {}) => {
    if (id === idJogo) return responder({ erro: 'Não podes apagar o jogo que está aberto.' });
    if (!arquivo.existe(id)) return responder({ erro: 'Esse jogo já não existe.' });
    arquivo.apagar(id);
    responder({ ok: true });
    difundir();
  });

  // Voltar a uma cópia de segurança: o jogo volta ao início desse turno, para todos (cada um volta a entrar)
  socket.on('restaurarCopia', ({ turno } = {}, responder = () => {}) => {
    if (!arquivo.listarCopias(idJogo).some((c) => c.turno === turno)) return responder({ erro: 'Essa cópia já não existe.' });
    abrirJogo(idJogo, arquivo.lerCopia(idJogo, turno));
    responder({ ok: true });
    io.emit('jogoRestaurado');
    difundir();
  });

  // Resumo do fim de época: fica no ecrã de todos até um treinador carregar em "Continuar"
  socket.on('fecharResumo', (_dados, responder = () => {}) => {
    jogo.resumoPorVer = null;
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('gravarJogo', (_dados, responder = () => {}) => {
    gravar();
    responder({ ok: true, nome: jogo.nome });
  });

  // Sair: o treinador deixa de estar ligado (a equipa continua a ser dele para voltar mais tarde)
  socket.on('sair', (_dados, responder = () => {}) => {
    ligacoes.delete(socket.id);
    responder({ ok: true });
    verificarAvanco();
    difundir();
  });

  // Fechar: grava e fecha o jogo para todos, voltando à lista de jogos
  socket.on('fecharJogo', (_dados, responder = () => {}) => {
    fecharJogo();
    responder({ ok: true });
    io.emit('jogoFechado');
    difundir();
  });

  // Entrar numa equipa com treinador é entrar como esse treinador (o nome é o dele). Numa equipa sem treinador entra
  // um treinador novo. Um treinador sem clube entra pelo nome e espera por convites.
  socket.on('entrar', ({ nome, equipaId, semClube } = {}, responder = () => {}) => {
    let limpo = String(nome ?? '').trim().slice(0, 30);
    let equipa = null;
    if (semClube) {
      const t = jogo.treinadores[limpo];
      if (!t?.humano || t.equipaId) return responder({ erro: 'Esse treinador não está sem clube.' });
    } else {
      equipa = jogo.equipas[equipaId];
      if (!equipa) return responder({ erro: 'Escolhe uma equipa.' });
      if (equipa.treinador) limpo = equipa.treinador;
      if (!limpo) return responder({ erro: 'Escreve o teu nome.' });
      const existente = jogo.treinadores[limpo];
      if (!equipa.treinador && existente) {
        return responder({
          erro: !existente.humano
            ? `${limpo} é um treinador do computador: escolhe outro nome.`
            : existente.equipaId
              ? `${limpo} já treina o ${jogo.equipas[existente.equipaId].nome}.`
              : `${limpo} está sem clube: entra como treinador sem clube e aceita um convite.`,
        });
      }
    }
    const ligadoNoutro = [...ligacoes].some(([id, t]) => id !== socket.id && t.nome === limpo);
    if (ligadoNoutro) return responder({ erro: `${limpo} já está ligado noutro computador.` });

    if (equipa && !equipa.treinador) {
      contratar(jogo, limpo, equipa.id);
      noticia(jogo, `${limpo} é o novo treinador do ${equipa.nome}.`, [equipa.id]);
    }
    ligacoes.set(socket.id, { nome: limpo, equipaId: equipa?.id ?? null, pronto: false });
    gravar();
    responder({ ok: true });
    difundir();
  });

  // Escalação escolhida no ecrã de tática; mantém-se de jornada para jornada até ser mudada
  socket.on('escalar', ({ formacao, titulares } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const treinador = ligacoes.get(socket.id);
    if (!treinador) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const equipa = jogo.equipas[treinador.equipaId];
    const erro = validarEscalacao(equipa, titulares ?? []);
    if (erro) return responder({ erro });
    equipa.escalacao = { formacao: String(formacao ?? ''), titulares: [...new Set(titulares)] };
    equipa.taticaTurno = jogo.numeroTurno; // tática confirmada para este jogo
    gravar();
    responder({ ok: true });
    difundir();
  });

  // ---------- Mercado ----------
  const minhaEquipa = () => {
    const treinador = ligacoes.get(socket.id);
    return treinador ? jogo.equipas[treinador.equipaId] : null;
  };

  socket.on('vender', ({ jogadorId, preco } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const jogador = equipa.jogadores.find((j) => j.id === jogadorId);
    if (!jogador) return responder({ erro: 'Esse jogador não é teu.' });
    const motivo = podeSerVendido(jogo, equipa, jogador);
    if (motivo) return responder({ erro: motivo });
    const base = Number(preco) > 0 ? Number(preco) : precoSugerido(jogador, jogo);
    if (!porEmLeilao(jogo, equipa, jogador, base, 'treinador')) return responder({ erro: 'Esse jogador já está à venda.' });
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('retirar', ({ leilaoId } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    const leilao = jogo.mercado.find((l) => l.id === leilaoId);
    if (!equipa || !leilao || leilao.vendedor !== equipa.id) return responder({ erro: 'Não podes retirar esse leilão.' });
    jogo.mercado = jogo.mercado.filter((l) => l.id !== leilaoId);
    gravar();
    responder({ ok: true });
    difundir();
  });

  // Compra direta: paga a cláusula de rescisão e o jogador muda logo de clube
  socket.on('pagarClausula', ({ jogadorId } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const r = pagarClausula(jogo, equipa, jogadorId);
    if (r.erro) return responder(r);
    const preco = r.preco.toLocaleString('pt-PT');
    noticia(jogo, `O ${equipa.nome} pagou a cláusula de ${r.jogador.nome} ao ${r.vendedor.nome} (${preco} €).`, [equipa.id, r.vendedor.id]);
    // O treinador que perdeu o jogador tem de rever a tática: deixa de estar pronto
    for (const t of ligacoes.values()) if (t.equipaId === r.vendedor.id) t.pronto = false;
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('renovar', ({ jogadorId } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const r = renovarContrato(jogo, equipa, jogadorId);
    if (r.erro) return responder(r);
    gravar();
    responder({ ok: true, salario: r.jogador.salario });
    difundir();
  });

  socket.on('responderProposta', ({ id, aceitar } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const r = responderProposta(jogo, equipa, id, Boolean(aceitar));
    if (r.erro) return responder(r);
    if (r.jogador) noticia(jogo, `O ${equipa.nome} vendeu ${r.jogador.nome} ao ${r.comprador.nome}.`, [equipa.id, r.comprador.id]);
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('responderAumento', ({ aceitar } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const erro = responderAumento(jogo, equipa, Boolean(aceitar));
    if (erro) return responder({ erro });
    gravar();
    responder({ ok: true });
    difundir();
  });

  // ---------- Carreira ----------
  socket.on('aceitarConvite', ({ equipaId } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const treinador = ligacoes.get(socket.id);
    if (!treinador) return responder({ erro: 'Entra primeiro no jogo.' });
    const erro = aceitarConvite(jogo, treinador.nome, equipaId);
    if (erro) return responder({ erro });
    sincronizarLigacoes();
    treinador.pronto = false;
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('recusarConvite', ({ equipaId } = {}, responder = () => {}) => {
    const treinador = ligacoes.get(socket.id);
    if (!treinador) return responder({ erro: 'Entra primeiro no jogo.' });
    recusarConvite(jogo, treinador.nome, equipaId);
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('licitar', ({ leilaoId, valor } = {}, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    const leilao = jogo.mercado.find((l) => l.id === leilaoId);
    if (!equipa || !leilao) return responder({ erro: 'Esse leilão já não existe.' });
    const v = Math.round(Number(valor) || 0);
    if (v === 0) {
      delete leilao.ofertas[equipa.id];
    } else {
      const motivo = podeLicitar(jogo, equipa, leilao);
      if (motivo) return responder({ erro: motivo });
      if (v < leilao.base) return responder({ erro: 'A oferta tem de ser pelo menos o preço base.' });
      if (v > equipa.caixa) return responder({ erro: 'Não tens dinheiro para essa oferta.' });
      leilao.ofertas[equipa.id] = v;
    }
    gravar();
    responder({ ok: true });
    difundir();
  });

  // ---------- Empréstimos e estádio ----------
  const acaoFinanceira = (acao) => (_dados, responder = () => {}) => {
    if (!soAntesDoJogo(responder)) return;
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    const erro = acao(equipa, jogo);
    if (erro) return responder({ erro });
    gravar();
    responder({ ok: true });
    difundir();
  };
  socket.on('pedirEmprestimo', acaoFinanceira(pedirEmprestimo));
  socket.on('pagarEmprestimo', acaoFinanceira(pagarEmprestimo));
  socket.on('construirBancada', acaoFinanceira(construirBancada));

  // Substituições ao intervalo ou com o jogo parado. Para o lugar de um lesionado, `saiId` é o lesionado.
  // Quando já não há lesões nem expulsões à espera, o jogo parado por elas recomeça sozinho.
  socket.on('substituir', ({ saiId, entraId } = {}, responder = () => {}) => {
    const equipa = minhaEquipa();
    if (!equipa) return responder({ erro: 'Não estás a treinar nenhuma equipa.' });
    if (jogo.fase !== 'intervalo' || !(aoIntervalo() || transmissao?.pausada)) {
      return responder({ erro: 'Só podes fazer substituições ao intervalo ou com o jogo em pausa.' });
    }
    const ej = jogo.jogosEmCurso.find((j) => j.casa === equipa.id || j.fora === equipa.id);
    if (!ej) return responder({ erro: 'A tua equipa não joga nesta jornada.' });
    const lesionado = (ej.ocorrencias ?? []).some((o) => o.tipo === 'lesao' && o.equipa === equipa.id && o.id === saiId);
    const erro = lesionado
      ? substituirLesionado(jogo, ej, equipa.id, saiId, entraId)
      : substituicaoHumana(jogo, ej, equipa.id, saiId, entraId);
    if (erro) return responder({ erro });
    gravar();
    responder({ ok: true });
    if (transmissao?.porOcorrencia && ocorrenciasPendentes().length === 0) retomar();
    else {
      difundir();
      emitirRelogio();
    }
  });

  // Velocidade e "Saltar" da transmissão: quando um treinador muda, muda para todos
  socket.on('velocidade', ({ indice } = {}) => {
    if (!(indice in VELOCIDADES_MS)) return;
    velocidade = indice;
    if (aTransmitir()) agendarMinuto();
    emitirRelogio();
  });

  // Com o jogo parado por uma lesão ou expulsão, não se salta: primeiro o treinador decide
  socket.on('saltar', (_dados, responder = () => {}) => {
    if (transmissao?.porOcorrencia && ocorrenciasPendentes().length) {
      return responder({ erro: 'O jogo está parado à espera de uma decisão do treinador.' });
    }
    if (aTransmitir()) terminarParte();
    responder({ ok: true });
  });

  // Pausa: para o relógio para todos; com o jogo parado cada treinador pode fazer substituições.
  // Se o jogo parou por uma lesão ou expulsão, só o treinador dessa equipa o pode retomar (desiste de substituir).
  socket.on('pausa', (_dados, responder = () => {}) => {
    if (!aTransmitir()) return responder({ ok: false });
    if (!transmissao.pausada) {
      transmissao.pausada = true;
      agendarMinuto();
      emitirRelogio();
      difundir();
      return responder({ ok: true });
    }
    const pendentes = ocorrenciasPendentes();
    if (pendentes.length) {
      const equipa = minhaEquipa();
      if (!equipa || !pendentes.some((o) => o.equipa === equipa.id)) {
        return responder({ erro: 'O jogo está parado à espera de outro treinador.' });
      }
      if (precisaGuardaRedes(equipa)) return responder({ erro: GUARDA_REDES_OBRIGATORIO });
      const lesao = lesaoObrigatoria(equipa);
      if (lesao) {
        return responder({ erro: `${lesao.jogador} lesionou-se: tens de o substituir (ainda tens substituições e jogadores no banco).` });
      }
      for (const ej of jogo.jogosEmCurso) esquecerOcorrencias(ej, equipa.id);
      if (ocorrenciasPendentes().length) {
        emitirRelogio();
        difundir();
        return responder({ ok: true });
      }
    }
    retomar();
    responder({ ok: true });
  });

  // A tática deixou de estar completa (menos de 11): o "Pronto" volta a pedir tática
  socket.on('limparTatica', (_dados, responder = () => {}) => {
    const equipa = minhaEquipa();
    if (!equipa || jogo.fase === 'intervalo') return responder({ ok: false });
    equipa.taticaTurno = null;
    gravar();
    responder({ ok: true });
    difundir();
  });

  socket.on('pronto', (valor, responder = () => {}) => {
    const treinador = ligacoes.get(socket.id);
    if (!treinador) return;
    // Antes de cada jogo é obrigatório responder ao pedido de aumento e confirmar a tática, com um 11 válido.
    // Um treinador sem clube só carrega em "Pronto".
    const equipa = jogo.equipas[treinador.equipaId];
    if (valor && aTransmitir()) return responder({ erro: 'Espera pelo fim da transmissão.' });
    if (valor && equipa && jogo.fase === 'intervalo' && precisaGuardaRedes(equipa)) {
      return responder({ erro: GUARDA_REDES_OBRIGATORIO });
    }
    if (valor && equipa && jogo.fase !== 'intervalo' && equipa.pedidoAumento) {
      return responder({ erro: 'Um jogador pediu aumento: responde-lhe na Direção.', codigo: 'direcao' });
    }
    if (valor && equipa && jogo.fase !== 'intervalo' && jogaNoProximoTurno(jogo, equipa.id)) {
      if (equipa.taticaTurno !== jogo.numeroTurno || !equipa.escalacao) {
        return responder({ erro: 'Escolhe a tática para este jogo.', codigo: 'tatica' });
      }
      const erro = validarEscalacao(equipa, equipa.escalacao.titulares);
      if (erro) return responder({ erro: `Corrige a tática: ${erro}`, codigo: 'tatica' });
    }
    treinador.pronto = Boolean(valor);
    responder({ ok: true });
    verificarAvanco();
    difundir();
  });

  socket.on('disconnect', () => {
    ligacoes.delete(socket.id);
    verificarAvanco();
    difundir();
  });
});

httpServer.listen(PORT, () => {
  console.log(`Servidor Chicotada 2026 a correr em http://localhost:${PORT} — ${arquivo.listar().length} jogo(s) gravado(s)`);
});
