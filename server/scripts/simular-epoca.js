// Simula épocas completas sem interface, para verificar se as regras dão números razoáveis.
// Uso: node server/scripts/simular-epoca.js [nº de épocas] [semente]

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarJogo } from '../jogo/novoJogo.js';
import { ordenarClassificacao } from '../jogo/jornada.js';
import { jogarTurno } from '../jogo/turno.js';
import { definirSemente } from '../jogo/aleatorio.js';

const pastaDados = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dados');
const ler = (f) => JSON.parse(readFileSync(path.join(pastaDados, f), 'utf8'));

const epocas = Number(process.argv[2] ?? 1);
if (process.argv[3]) definirSemente(Number(process.argv[3]));

const jogo = criarJogo({ equipas: ler('equipas.json'), divisoes: ler('divisoes.json') });
const arbitros = ler('arbitros.json').filter((a) => a.pais === 'POR');
const media = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const fmt = (n) => Math.round(n).toLocaleString('pt-PT');

function resumoForca(titulo) {
  console.log(`\n${titulo}`);
  jogo.divisoes.forEach((d) => {
    const medias = d.equipas.map((id) => media(jogo.equipas[id].jogadores.map((j) => j.forca)));
    console.log(`  ${d.nome}: força média ${Math.min(...medias).toFixed(1)}–${Math.max(...medias).toFixed(1)}`);
  });
}

let transferencias = 0, semOfertas = 0, valorTransf = 0;
function jogarTurnoContando(j, a) {
  const r = jogarTurno(j, a);
  for (const t of j.transferencias) { if (t.para) { transferencias++; valorTransf += t.valor; } else semOfertas++; }
  return r;
}
resumoForca('Início');
for (let e = 0; e < epocas; e++) {
  const golos = [];
  const esp = [];
  let expulsoes = 0, lesoes = 0, penaltis = 0, anulados = 0, vitCasa = 0, empates = 0, jogos = 0;
  const epoca = jogo.epoca;
  while (jogo.epoca === epoca) {
    const daTaca = Boolean(jogo.taca?.pendente);
    const res = jogarTurnoContando(jogo, arbitros);
    if (!daTaca) contar(res); // as estatísticas são só do campeonato
  }
  function contar(res) {
    for (const r of res) {
      jogos++;
      golos.push(r.golosCasa + r.golosFora);
      esp.push(r.espectadores);
      if (r.golosCasa > r.golosFora) vitCasa++;
      else if (r.golosCasa === r.golosFora) empates++;
      for (const ev of r.eventos) {
        if (ev.tipo === 'expulsao') expulsoes++;
        if (ev.tipo === 'lesao') lesoes++;
        if (ev.tipo === 'penalti' || ev.tipo === 'penaltiFalhado') penaltis++;
        if (ev.tipo === 'anulado') anulados++;
      }
    }
  }

  console.log(`\n=== Época ${epoca} (${jogos} jogos) ===`);
  console.log(`Golos por jogo: ${media(golos).toFixed(2)} | vitórias em casa ${((vitCasa / jogos) * 100).toFixed(0)}%, empates ${((empates / jogos) * 100).toFixed(0)}%`);
  console.log(`Por jogo: expulsões ${(expulsoes / jogos).toFixed(2)}, lesões ${(lesoes / jogos).toFixed(2)}, penáltis ${(penaltis / jogos).toFixed(2)}, anulados ${(anulados / jogos).toFixed(2)}`);
  console.log(`Espectadores: média ${fmt(media(esp))}, máx ${fmt(Math.max(...esp))}`);
  console.log(`Inflação: ${jogo.inflacao.toFixed(3)}`);
  console.log(`Transferências: ${transferencias} (valor médio ${fmt(valorTransf / Math.max(transferencias, 1))}), leilões sem ofertas: ${semOfertas}`);
  transferencias = 0; semOfertas = 0; valorTransf = 0;
  const tamanhos = Object.values(jogo.equipas).map((e) => e.jogadores.length);
  console.log(`Plantéis: ${Math.min(...tamanhos)}–${Math.max(...tamanhos)} jogadores`);
  const h = jogo.historico.at(-1);
  console.log(`Campeões: ${h.campeoes.map((id) => jogo.equipas[id].curto).join(', ')}`);
  console.log(`Melhor marcador: ${h.melhoresMarcadores?.map((m) => `${m.jogador} (${jogo.equipas[m.equipa].curto}) ${m.golos}`).join(', ')}`);
  for (const nome of ['Benfica', 'Sporting', 'Arouca', 'Santarém']) {
    const eq = Object.values(jogo.equipas).find((x) => x.curto === nome);
    const c = eq.contas.anterior;
    console.log(`  ${nome.padEnd(9)} caixa ${fmt(eq.caixa).padStart(12)} | bilhetes ${fmt(c.bilhetes).padStart(11)} salários ${fmt(c.salarios).padStart(12)} | moral ${eq.moral.toFixed(2)} k ${eq.fatorSalarios.toFixed(2)}`);
  }
  resumoForca('Força no fim da época');
}
void ordenarClassificacao;
