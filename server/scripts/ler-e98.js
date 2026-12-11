// Leitor dos jogos guardados do Elifoot 98 (.e98), para descobrir as regras do jogo original.
// Uso: node server/scripts/ler-e98.js "D:/Games/Elifoot/JOGOS/MADURO.e98" [NOME CURTO DA EQUIPA]
// Sem equipa: lista as equipas. Com equipa: mostra os campos de todos os jogadores.
// O formato dos campos está documentado nas notas locais do projeto (não publicadas).

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const td = new TextDecoder('windows-1252');
const MAIUSCULAS = /^[A-Z0-9ÁÉÍÓÚÃÕÇÂÊÔ'.\- ºª]+$/;
const TAMANHO_JOGADOR = 50; // bytes de atributos depois do nome
const TAMANHO_CABECALHO = 170; // bytes entre o país da equipa e o nº de jogadores

export function lerSave(ficheiro) {
  const buf = readFileSync(ficheiro);
  const u16 = (p) => buf.readUInt16LE(p);

  // Strings: byte de comprimento + caracteres, cada um somado ao byte anterior
  const texto = (pos) => {
    const len = buf[pos];
    let anterior = len;
    const bytes = [];
    for (let k = 1; k <= len; k++) {
      const c = buf[pos + k];
      bytes.push((c - anterior + 256) & 0xff);
      anterior = c;
    }
    return td.decode(new Uint8Array(bytes));
  };

  // Cada equipa começa por: nome longo, nome curto, 8 bytes de cores, país
  const equipas = [];
  for (let i = 0; i < buf.length - 40; i++) {
    const l1 = buf[i];
    if (l1 < 3 || l1 > 40 || !MAIUSCULAS.test(texto(i))) continue;
    const j = i + l1 + 1;
    const l2 = buf[j];
    if (l2 < 2 || l2 > 30 || !MAIUSCULAS.test(texto(j))) continue;
    const p = j + l2 + 1 + 8;
    if (buf[p] !== 3 || !/^[A-Z]{3}$/.test(texto(p))) continue;

    const cab = p + 4;
    const total = u16(cab + TAMANHO_CABECALHO);
    if (total > 40) continue;

    const jogadores = [];
    let q = cab + TAMANHO_CABECALHO + 4;
    for (let k = 0; k < total; k++) {
      const pais = texto(q);
      q += buf[q] + 1;
      const nome = texto(q);
      q += buf[q] + 1;
      const b = buf.subarray(q, q + TAMANHO_JOGADOR);
      jogadores.push({
        pais,
        nome,
        posicao: ['GR', 'DEF', 'MED', 'AV'][b[0]],
        forca: b[2],
        salario: b.readUInt16LE(25), // provável: múltiplos de 200, correlação 0,94 com a força
        jogos: b.readUInt16LE(32), // provável
        golos: b.readUInt16LE(36), // provável
        bytes: [...b],
      });
      q += TAMANHO_JOGADOR;
    }
    equipas.push({
      nome: texto(i),
      curto: texto(j),
      cores: [...buf.subarray(j + l2 + 1, p)],
      nivel: buf[cab],
      cabecalho: [...buf.subarray(cab, cab + TAMANHO_CABECALHO)],
      jogadores,
    });
    i = q - 1;
  }
  return equipas;
}

if (process.argv[1] && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])) {
  const [ficheiro, curto] = process.argv.slice(2);
  const equipas = lerSave(ficheiro);
  if (!curto) {
    for (const e of equipas) console.log(`nível ${String(e.nivel).padStart(2)}  ${e.jogadores.length} jog.  ${e.curto}`);
  } else {
    const e = equipas.find((x) => x.curto === curto.toUpperCase());
    if (!e) throw new Error(`Equipa "${curto}" não encontrada`);
    console.log(`${e.nome} · nível ${e.nivel}`);
    for (const j of e.jogadores) {
      console.log(
        `${j.posicao.padEnd(3)} ${j.nome.padEnd(20)} força ${String(j.forca).padStart(2)}  salário ${String(j.salario).padStart(5)}  jogos ${String(j.jogos).padStart(3)}  golos ${String(j.golos).padStart(2)}`
      );
    }
  }
}
