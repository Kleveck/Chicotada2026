// Converte as páginas "Perfil do clube" guardadas do Transfermarkt em equipas do jogo,
// com os mesmos dados que o Elifoot 98 guardava nos ficheiros .EFT.
// Uso: npm run importar -w server
//
// Gera:
//   server/dados/equipas.json  - equipas e plantéis (reescrito a cada importação)
//   server/dados/divisoes.json - divisões iniciais (só é criado se ainda não existir,
//                                para poderes editá-lo à mão sem perder as alterações)

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

const EQUIPAS_POR_DIVISAO = 8;
const JOGADORES_POR_EQUIPA = 20; // máximo dos ficheiros .EFT do Elifoot
// Mínimo por posição, para o corte não deixar uma equipa sem guarda-redes suplente, etc.
const MINIMO_POR_POSICAO = { GR: 2, DEF: 5, MED: 5, AV: 3 };

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pastaPaginas = path.join(raiz, 'Planteis_Transfermarket');
const pastaDados = path.join(raiz, 'server/dados');

const paises = JSON.parse(readFileSync(path.join(pastaDados, 'paises.json'), 'utf8'));
const codigoPorNome = new Map(paises.map((p) => [p.nome, p.codigo]));

// Nome curto, cores e treinador, editados à mão (o Transfermarkt não os tem)
const ficheiroExtra = path.join(pastaDados, 'equipas-extra.json');
const extra = existsSync(ficheiroExtra) ? JSON.parse(readFileSync(ficheiroExtra, 'utf8')) : {};

// Nomes do Transfermarkt que não batem certo com os do Elifoot
const ALIASES_PAISES = {
  'República Central Africana': 'RCA',
  'Guiné Bissau': 'GBI',
  'Burkina Faso': 'BKF',
  'Bósnia-Herzegovina': 'BOS',
  'Suiça': 'SUI',
  'Bielorrússia': 'BLR',
  'RD do Congo': 'ZAI',
  'Maurícias': 'MRC',
};

// Classes de posição do Transfermarkt -> posições do Elifoot
const POSICOES = {
  bg_Torwart: 'GR',
  bg_Abwehr: 'DEF',
  bg_Mittelfeld: 'MED',
  bg_Sturm: 'AV',
};
const ORDEM_POSICOES = ['GR', 'DEF', 'MED', 'AV'];

// "20,0 M €" -> 20000000 ; "500 mil €" -> 500000
function lerValor(texto) {
  const m = texto.replace(/\s+/g, ' ').match(/([\d.,]+)\s*(M|mil)/);
  if (!m) return 0;
  const numero = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
  return Math.round(numero * (m[2] === 'M' ? 1_000_000 : 1_000));
}

// Nível da equipa (1 a 20, como no Elifoot) a partir do valor médio dos 11 jogadores
// mais valiosos, em escala logarítmica: 50 mil € -> 1, 30 M € -> 20
function calcularNivel(valores) {
  const top = [...valores].sort((a, b) => b - a).slice(0, 11);
  const media = top.reduce((s, v) => s + v, 0) / top.length;
  const min = Math.log10(50_000);
  const max = Math.log10(30_000_000);
  const t = (Math.log10(Math.max(media, 50_000)) - min) / (max - min);
  return Math.max(1, Math.min(20, Math.round(1 + 19 * t)));
}

// Fica com os jogadores mais valiosos, garantindo o mínimo de cada posição
function escolherPlantel(candidatos) {
  const porValor = [...candidatos].sort((a, b) => b.valor - a.valor);
  const escolhidos = new Set();
  for (const [posicao, minimo] of Object.entries(MINIMO_POR_POSICAO)) {
    porValor.filter((j) => j.posicao === posicao).slice(0, minimo).forEach((j) => escolhidos.add(j));
  }
  for (const j of porValor) {
    if (escolhidos.size >= JOGADORES_POR_EQUIPA) break;
    escolhidos.add(j);
  }
  return [...escolhidos];
}

function codigoPais(nome, contexto) {
  const codigo = ALIASES_PAISES[nome] ?? codigoPorNome.get(nome);
  if (!codigo) console.warn(`Aviso: país sem código no Elifoot: "${nome}" (${contexto})`);
  return codigo ?? 'POR';
}

/** Lê uma página de clube: id, nome e todos os jogadores do plantel (com o id do Transfermarkt, só para a importação) */
function lerPagina(html) {
  const $ = cheerio.load(html);
  const id = Number($('link[rel="canonical"]').attr('href')?.match(/verein\/(\d+)/)?.[1]);
  const nome = $('h1').first().text().trim();

  const candidatos = [];
  $('table.items > tbody > tr').each((_, tr) => {
    const linha = $(tr);
    const celulas = linha.children('td');
    const classeNumero = celulas.eq(0).attr('class') ?? '';
    const posicao = Object.entries(POSICOES).find(([classe]) => classeNumero.includes(classe))?.[1];
    const nomeJogador = linha.find('td.hauptlink a').first().text().trim();
    if (!posicao || !nomeJogador) return;

    const nacionalidade = celulas.eq(3).find('img').first().attr('title') ?? '';
    candidatos.push({
      tm: Number(linha.find('td.hauptlink a').first().attr('href')?.match(/spieler\/(\d+)/)?.[1]) || null,
      pais: codigoPais(nacionalidade, `${nomeJogador}, ${nome}`),
      nome: nomeJogador,
      posicao,
      valor: lerValor(celulas.eq(4).text()),
    });
  });
  return { id, nome, candidatos };
}

/**
 * Um jogador que aparece em duas páginas (equipa A e equipa B) é o mesmo jogador: fica só numa equipa, a principal
 * (a que não é "B"). Reconhece-se pelo id do Transfermarkt, porque há jogadores diferentes com o mesmo nome.
 */
function tirarRepetidos(paginas) {
  const donos = new Map();
  for (const p of paginas) {
    for (const j of p.candidatos) {
      if (!j.tm) continue;
      const dono = donos.get(j.tm);
      if (!dono || (/ B$/.test(dono.nome) && !/ B$/.test(p.nome))) donos.set(j.tm, p);
    }
  }
  for (const p of paginas) {
    const antes = p.candidatos.length;
    p.candidatos = p.candidatos.filter((j) => !j.tm || donos.get(j.tm) === p);
    const tirados = antes - p.candidatos.length;
    if (tirados) console.log(`${p.nome}: ${tirados} jogador(es) que também estão noutra equipa ficam só lá`);
  }
}

function montarEquipa({ id, nome, candidatos }) {
  const plantel = escolherPlantel(candidatos);
  const valores = plantel.map((j) => j.valor);
  const jogadores = plantel.map(({ pais, nome, posicao }) => ({ pais, nome, posicao }));

  // O Elifoot guarda os jogadores ordenados por posição e depois por nome
  jogadores.sort(
    (a, b) =>
      ORDEM_POSICOES.indexOf(a.posicao) - ORDEM_POSICOES.indexOf(b.posicao) ||
      a.nome.localeCompare(b.nome, 'pt')
  );

  const info = extra[id] ?? {};
  if (!info.cores) console.warn(`Aviso: ${nome} (${id}) sem cores em equipas-extra.json`);
  return {
    id,
    nome,
    curto: info.curto ?? nome,
    cores: info.cores ?? { fundo: '#FFFFFF', texto: '#000000' },
    pais: 'POR',
    nivel: valores.length ? calcularNivel(valores) : 1,
    treinador: info.treinador ?? null,
    jogadores,
  };
}

const paginas = readdirSync(pastaPaginas)
  .filter((f) => f.endsWith('.html'))
  .map((f) => ({ f, ...lerPagina(readFileSync(path.join(pastaPaginas, f), 'utf8')) }));
tirarRepetidos(paginas);

const equipas = paginas
  .map(({ f, ...pagina }) => {
    const equipa = montarEquipa(pagina);
    if (!equipa.id || equipa.jogadores.length === 0) console.warn(`Aviso: ${f} sem dados válidos`);
    return equipa;
  })
  .filter((e) => e.id && e.jogadores.length > 0)
  .sort((a, b) => b.nivel - a.nivel || a.nome.localeCompare(b.nome, 'pt'));

writeFileSync(path.join(pastaDados, 'equipas.json'), JSON.stringify(equipas, null, 2));
console.log(`${equipas.length} equipas importadas para server/dados/equipas.json`);

const ficheiroDivisoes = path.join(pastaDados, 'divisoes.json');
if (existsSync(ficheiroDivisoes)) {
  console.log('divisoes.json já existe, não foi alterado');
} else {
  const divisoes = [];
  for (let i = 0; i < equipas.length; i += EQUIPAS_POR_DIVISAO) {
    divisoes.push({
      nome: `${divisoes.length + 1}ª Divisão`,
      equipas: equipas.slice(i, i + EQUIPAS_POR_DIVISAO).map((e) => e.id),
    });
  }
  writeFileSync(ficheiroDivisoes, JSON.stringify(divisoes, null, 2));
  console.log(`${divisoes.length} divisões criadas em server/dados/divisoes.json`);
}

for (const e of equipas) {
  console.log(`nível ${String(e.nivel).padStart(2)}  ${String(e.jogadores.length).padStart(2)} jog.  ${e.nome}`);
}
