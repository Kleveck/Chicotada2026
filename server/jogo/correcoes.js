// Correções a jogos gravados com versões antigas dos dados. Cada uma corre uma única vez por jogo.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categoriaNacionalidade, atributosEscondidos } from './regras.js';

const pastaDados = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dados');
const chave = (j) => `${j.nome}|${j.posicao}|${j.pais}`;

/**
 * A importação antiga punha os jogadores das equipas B que também estão na equipa A nos dois plantéis (o mesmo
 * jogador duas vezes). A cópia que ficou na equipa B passa a ser um dos jogadores que a importação corrigida lhe dá,
 * com a mesma força e o mesmo salário (a equipa não fica mais fraca nem com menos jogadores).
 */
function corrigirRepetidos(jogo) {
  const importadas = new Map(JSON.parse(readFileSync(path.join(pastaDados, 'equipas.json'), 'utf8')).map((e) => [e.id, e]));
  const fora = (e) => Object.values(jogo.equipas).filter((x) => x !== e).flatMap((x) => x.jogadores.map(chave));
  const corrigidos = [];
  for (const equipa of Object.values(jogo.equipas)) {
    const dados = importadas.get(equipa.id);
    if (!/ B$/.test(equipa.nome) || !dados) continue;
    const noutras = new Set(fora(equipa));
    const nomesNoJogo = new Set(Object.values(jogo.equipas).flatMap((x) => x.jogadores.map((j) => j.nome)));
    const novos = dados.jogadores.filter((j) => !nomesNoJogo.has(j.nome));
    for (const j of equipa.jogadores) {
      const repetido = noutras.has(chave(j)) && !dados.jogadores.some((d) => chave(d) === chave(j));
      if (!repetido || novos.length === 0) continue;
      const i = Math.max(novos.findIndex((n) => n.posicao === j.posicao), 0);
      const [novo] = novos.splice(i, 1);
      corrigidos.push(`${equipa.curto}: ${j.nome} → ${novo.nome}`);
      Object.assign(j, {
        nome: novo.nome,
        pais: novo.pais,
        posicao: novo.posicao,
        craque: Boolean(novo.craque),
        estrangeiro: categoriaNacionalidade(novo.pais),
        jogos: 0,
        jogosEpoca: 0,
        golos: 0,
        golosEpoca: 0,
        amarelos: 0,
        amarelosTotal: 0,
        expulsoes: 0,
        expulsoesEpoca: 0,
        lesoes: 0,
      });
    }
  }
  return corrigidos;
}

/** Jogos criados antes dos atributos escondidos: recebem-nos agora (e a marca de craque), como num jogo novo */
function darAtributos(jogo) {
  let n = 0;
  for (const e of Object.values(jogo.equipas)) {
    for (const j of e.jogadores) {
      Object.assign(j, atributosEscondidos(j.nome, j.posicao));
      if (j.craque) n += 1;
    }
  }
  return n;
}

export function aplicarCorrecoes(jogo) {
  jogo.correcoes ??= {};
  if (!jogo.correcoes.repetidos) {
    jogo.correcoes.repetidos = corrigirRepetidos(jogo);
  }
  // Depois dos repetidos, que mudam nomes (os atributos saem do nome)
  if (jogo.correcoes.atributos === undefined) jogo.correcoes.atributos = darAtributos(jogo);
}
