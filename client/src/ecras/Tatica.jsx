import { useEffect, useState } from 'react';
import { socket } from '../socket.js';

// As mesmas formações do servidor (server/jogo/motor.js)
const FORMACOES = {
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
const POSICOES = ['GR', 'DEF', 'MED', 'AV'];
const NOMES = { GR: 'Guarda-redes', DEF: 'Defesas', MED: 'Médios', AV: 'Avançados' };

const disponivel = (j) => j.lesao === 0 && j.castigo === 0;
// Contributo em jogo, como no Elifoot: força + 3 se for nacional + 2 se tiver "*"
const contributo = (j) => j.forca + (j.estrangeiro === 0 ? 3 : 0) + (j.craque ? 2 : 0);

/** Os 11 melhores disponíveis (pelo contributo em jogo). Sem formação: o melhor guarda-redes e os 10 melhores de campo. */
function melhores11(jogadores, formacao) {
  const linhas = formacao ? { GR: 1, ...formacao } : { GR: 1 };
  const livres = jogadores.filter(disponivel).sort((a, b) => contributo(b) - contributo(a));
  const escolhidos = [];
  for (const [pos, n] of Object.entries(linhas)) {
    escolhidos.push(...livres.filter((j) => j.posicao === pos).slice(0, n));
  }
  for (const j of livres) {
    if (escolhidos.length >= 11) break;
    if (!escolhidos.includes(j) && j.posicao !== 'GR') escolhidos.push(j);
  }
  return escolhidos.slice(0, 11).map((j) => j.id);
}

export default function Tatica({ jogo, equipa }) {
  // Antes de cada jogo a tática começa vazia; a escolhida para este jogo fica gravada no servidor
  const escolhidaAgora = equipa.taticaTurno === jogo.numeroTurno && equipa.escalacao;
  const [formacao, setFormacao] = useState(escolhidaAgora ? equipa.escalacao.formacao : null);
  const [titulares, setTitulares] = useState(() => new Set(escolhidaAgora ? equipa.escalacao.titulares : []));
  const [erro, setErro] = useState('');

  // Novo jogo (ou outra jornada): volta a começar vazia
  useEffect(() => {
    if (!escolhidaAgora) {
      setTitulares(new Set());
      setFormacao(null);
    }
  }, [jogo.numeroTurno]); // eslint-disable-line react-hooks/exhaustive-deps

  const escolhidos = equipa.jogadores.filter((j) => titulares.has(j.id));
  const porPosicao = (pos) => escolhidos.filter((j) => j.posicao === pos);
  const setores = Object.fromEntries(POSICOES.map((p) => [p, porPosicao(p).reduce((s, j) => s + contributo(j), 0)]));
  const desenho = `${porPosicao('DEF').length}-${porPosicao('MED').length}-${porPosicao('AV').length}`;
  const proximo = jogo.taca?.pendente ? `Taça · ${jogo.taca.pendente.nome}` : `Jornada ${jogo.jornada}`;
  const pronta = Boolean(escolhidaAgora) && titulares.size === 11;

  // Grava logo que há 11 escolhidos; com menos, o "Pronto" volta a pedir tática
  function gravar(novos) {
    setErro('');
    if (novos.size === 11) {
      const ids = [...novos];
      const lista = equipa.jogadores.filter((j) => novos.has(j.id));
      const conta = (p) => lista.filter((j) => j.posicao === p).length;
      socket.emit('escalar', { formacao: `${conta('DEF')}-${conta('MED')}-${conta('AV')}`, titulares: ids }, (r) => {
        if (r?.erro) setErro(r.erro);
      });
    } else if (escolhidaAgora) {
      socket.emit('limparTatica', {});
    }
  }

  function alternar(j) {
    if (!disponivel(j)) return;
    const novo = new Set(titulares);
    if (novo.has(j.id)) novo.delete(j.id);
    else novo.add(j.id);
    setTitulares(novo);
    gravar(novo);
  }

  // "Pôr os melhores": mantém a formação atual (a escolhida ou a desenhada à mão); sem nenhuma, os 11 melhores
  function porMelhores() {
    const atual = formacao
      ? FORMACOES[formacao]
      : titulares.size === 11
        ? { DEF: porPosicao('DEF').length, MED: porPosicao('MED').length, AV: porPosicao('AV').length }
        : null;
    const novo = new Set(melhores11(equipa.jogadores, atual));
    setTitulares(novo);
    gravar(novo);
  }

  function automatico(f) {
    const novo = new Set(melhores11(equipa.jogadores, FORMACOES[f]));
    setFormacao(f);
    setTitulares(novo);
    gravar(novo);
  }

  return (
    <div className="lateral">
      <div className="painel">
        <div className="cabecalho-painel">
          <h3>Tática{titulares.size ? ` · ${desenho}` : ''}</h3>
          <span className={titulares.size === 11 ? 'pronto' : 'erro'}>{titulares.size}/11</span>
        </div>
        <p className={pronta ? 'pronto' : 'aviso'}>
          {pronta
            ? `Tática escolhida para o próximo jogo (${proximo}). Já podes carregar em "Pronto".`
            : `Escolhe a tática para o próximo jogo (${proximo}).`}
        </p>
        <div className="acoes formacoes">
          {Object.keys(FORMACOES).map((f) => (
            <button key={f} type="button" className={`botao ${f === formacao ? '' : 'sec'}`} onClick={() => automatico(f)}>
              {f}
            </button>
          ))}
          <button type="button" className="botao" onClick={porMelhores} title="Mantém a formação e põe os melhores disponíveis">
            ★ Pôr os melhores
          </button>
        </div>
        <p className="suave">
          Escolhe uma formação para pôr os melhores em campo, ou carrega nos jogadores para os trocar. &quot;Pôr os
          melhores&quot; mantém a formação atual (sem nenhuma, escolhe os 11 melhores). Fica escolhida assim que houver 11
          jogadores. Os melhores contam a força, +3 se for português e +2 se for craque (*), como no jogo.
        </p>
        <div className="setores">
          {POSICOES.map((p) => (
            <div key={p} className="setor">
              <span className={`pos pos-${p}`}>{p}</span>
              <b>{setores[p]}</b>
            </div>
          ))}
        </div>
        {erro && <p className="erro">{erro}</p>}
      </div>

      {POSICOES.map((pos) => (
        <div key={pos} className="painel">
          <h3>
            {NOMES[pos]} ({porPosicao(pos).length})
          </h3>
          <table>
            <tbody>
              {equipa.jogadores
                .filter((j) => j.posicao === pos)
                .sort((a, b) => b.forca - a.forca)
                .map((j) => (
                  <tr
                    key={j.id}
                    className={`linha-tatica ${titulares.has(j.id) ? 'sel' : ''} ${disponivel(j) ? '' : 'indisponivel'}`}
                    onClick={() => alternar(j)}
                  >
                    <td className="marca">{titulares.has(j.id) ? '●' : '○'}</td>
                    <td>
                      {j.nome}
                      {j.craque ? '*' : ''}
                    </td>
                    <td className="n">
                      <b>{j.forca}</b>
                    </td>
                    <td>
                      {j.lesao > 0 && <span className="erro">Lesionado ({j.lesao})</span>}
                      {j.castigo > 0 && <span className="erro">Castigado ({j.castigo})</span>}
                    </td>
                    <td className="suave">{j.pais}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
