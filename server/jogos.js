// Jogos gravados: um ficheiro JSON por jogo na pasta de saves, e as cópias de segurança dos últimos turnos em
// saves/copias/<id>/turno-<n>.json (ficam só as últimas COPIAS).

import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, unlinkSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

const COPIAS = 3;

/** Grava primeiro num ficheiro temporário e depois troca: um corte a meio não estraga o jogo */
function gravarSeguro(destino, conteudo) {
  const temporario = `${destino}.tmp`;
  writeFileSync(temporario, conteudo);
  renameSync(temporario, destino);
}

export function criarArquivo(pasta) {
  mkdirSync(pasta, { recursive: true });
  const ficheiro = (id) => path.join(pasta, `${id}.json`);
  const pastaCopias = (id) => path.join(pasta, 'copias', id);

  /** Cópias de um jogo, da mais recente para a mais antiga */
  function listarCopias(id) {
    if (!existsSync(pastaCopias(id))) return [];
    return readdirSync(pastaCopias(id))
      .map((f) => f.match(/^turno-(\d+)\.json$/))
      .filter(Boolean)
      .map((m) => {
        const caminho = path.join(pastaCopias(id), m[0]);
        try {
          const jogo = JSON.parse(readFileSync(caminho, 'utf8'));
          return { turno: Number(m[1]), epoca: jogo.epoca, jornada: jogo.jornada, gravado: statSync(caminho).mtimeMs };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.turno - a.turno);
  }

  /** Cópia do jogo no início de um turno; ficam só as últimas COPIAS */
  function guardarCopia(id, jogo) {
    mkdirSync(pastaCopias(id), { recursive: true });
    gravarSeguro(path.join(pastaCopias(id), `turno-${jogo.numeroTurno}.json`), JSON.stringify(jogo));
    for (const c of listarCopias(id).slice(COPIAS)) unlinkSync(path.join(pastaCopias(id), `turno-${c.turno}.json`));
  }

  /** Identificador do ficheiro a partir do nome: "Época dos Amigos" → "epoca-dos-amigos" (único) */
  function idPara(nome) {
    const base =
      nome
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'jogo';
    let id = base;
    for (let n = 2; existsSync(ficheiro(id)); n++) id = `${base}-${n}`;
    return id;
  }

  function listar() {
    return readdirSync(pasta)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const id = f.slice(0, -5);
        try {
          const jogo = JSON.parse(readFileSync(ficheiro(id), 'utf8'));
          return {
            id,
            nome: jogo.nome ?? id,
            epoca: jogo.epoca,
            jornada: jogo.jornada,
            treinadores: Object.values(jogo.equipas)
              .filter((e) => e.treinador)
              .map((e) => ({ nome: e.treinador, equipa: e.curto })),
            gravado: statSync(ficheiro(id)).mtimeMs,
          };
        } catch {
          return null; // ficheiro estragado: não aparece na lista
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.gravado - a.gravado);
  }

  return {
    idPara,
    listar,
    existe: (id) => existsSync(ficheiro(id)),
    ler: (id) => JSON.parse(readFileSync(ficheiro(id), 'utf8')),
    gravar: (id, jogo) => gravarSeguro(ficheiro(id), JSON.stringify(jogo)),
    apagar: (id) => {
      unlinkSync(ficheiro(id));
      rmSync(pastaCopias(id), { recursive: true, force: true });
    },
    listarCopias,
    guardarCopia,
    lerCopia: (id, turno) => JSON.parse(readFileSync(path.join(pastaCopias(id), `turno-${turno}.json`), 'utf8')),
  };
}
