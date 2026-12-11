import { useState } from 'react';
import { socket } from '../socket.js';
import { dinheiro, clausula, valorJogador, perfil, renovado } from '../formato.js';

const ORDEM = ['GR', 'DEF', 'MED', 'AV'];
const AMARELOS_POR_CASTIGO = 5;
const CATEGORIAS = ['Português', 'Equiparado (Bosman/PLOP)', 'Estrangeiro'];
const EFEITO_PERFIL = ['', 'raramente vê cartões', 'vê poucos cartões', 'normal', 'vê mais cartões', 'vê muitos cartões'];

function estado(j) {
  if (j.lesao > 0) return <span className="erro" title={`Lesionado por ${j.lesao} jogos`}>L {j.lesao}</span>;
  if (j.castigo > 0) return <span className="erro" title={`Suspenso por ${j.castigo} jogos`}>C {j.castigo}</span>;
  return null;
}

/** Ficha do jogador: dados da época e de sempre, perfil de agressividade e renovação de contrato */
function Ficha({ jogo, equipa, j, aoFechar }) {
  const [mensagem, setMensagem] = useState(null);
  const preco = clausula(j, jogo, equipa);
  const dados = [
    ['Posição', j.posicao],
    ['Nacionalidade', `${j.pais} · ${CATEGORIAS[j.estrangeiro]}`],
    ['Força', j.forca],
    ['Perfil', `${perfil(j)} (${j.agressividade ?? 3}/5) — ${EFEITO_PERFIL[j.agressividade ?? 3]}`],
    ['Salário', `${dinheiro(j.salario)} por jogo`],
    ['Valor', dinheiro(valorJogador(j, jogo))],
    [
      'Cláusula',
      j.contratadoEpoca === jogo.epoca
        ? `chegou nesta época: contrato até ao fim de ${jogo.epoca}`
        : renovado(j, jogo)
          ? `renovou: não sai até ao fim de ${jogo.epoca}`
          : preco
            ? dinheiro(preco)
            : 'não vende (o clube precisa dele)',
    ],
    ['Época', `${j.jogosEpoca ?? 0} jogos · ${j.golosEpoca} golos · ${(j.amarelos ?? 0)} 🟨 · ${j.expulsoesEpoca ?? 0} 🟥`],
    ['Sempre', `${j.jogos} jogos · ${j.golos} golos · ${j.amarelosTotal ?? 0} 🟨 · ${j.expulsoes} 🟥 · ${j.lesoes} lesões`],
  ];

  function renovar() {
    if (!window.confirm(`Renovar o contrato de ${j.nome}? O salário sobe 30% e ninguém o pode comprar até ao fim da época.`)) return;
    socket.emit('renovar', { jogadorId: j.id }, (r) =>
      setMensagem(r?.erro ? { erro: r.erro } : { ok: `Contrato renovado: novo salário ${dinheiro(r.salario)}.` })
    );
  }

  return (
    <div className="painel ficha">
      <div className="cabecalho-painel">
        <h3>
          {j.nome}
          {j.craque ? '*' : ''}
        </h3>
        <button type="button" className="botao sec" onClick={aoFechar} title="Fechar">
          ✕
        </button>
      </div>
      <dl>
        {dados.map(([nome, valor]) => (
          <div key={nome}>
            <dt>{nome}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="acoes">
        <button type="button" className="botao" disabled={renovado(j, jogo)} onClick={renovar}>
          {renovado(j, jogo) ? 'Contrato renovado' : 'Renovar contrato'}
        </button>
      </div>
      {mensagem?.erro && <p className="erro">{mensagem.erro}</p>}
      {mensagem?.ok && <p className="pronto">{mensagem.ok}</p>}
    </div>
  );
}

// Plantel com as colunas do Elifoot: posição, nome, força, nacionalidade, salário, jogos e golos. Mais os amarelos da
// época (5 = 1 jogo de castigo), o perfil de agressividade e a cláusula. Carregar num jogador abre a ficha dele.
export default function Plantel({ jogo, equipa }) {
  const [aberto, setAberto] = useState(null);
  const jogadores = [...equipa.jogadores].sort(
    (a, b) => ORDEM.indexOf(a.posicao) - ORDEM.indexOf(b.posicao) || b.forca - a.forca
  );
  const ficha = jogadores.find((j) => j.id === aberto);
  const estrangeiros = equipa.jogadores.filter((j) => j.estrangeiro === 2).length;
  const equiparados = equipa.jogadores.filter((j) => j.estrangeiro === 1).length;

  return (
    <>
      {ficha && <Ficha jogo={jogo} equipa={equipa} j={ficha} aoFechar={() => setAberto(null)} />}
      <div className="painel">
        <div className="cabecalho-painel">
          <h3>Plantel ({equipa.jogadores.length}/24)</h3>
          <span className="limites">
          <span className={estrangeiros >= 5 ? 'erro' : 'suave'} title="Os equiparados (Bosman/PLOP) não contam">
            Limite Estrangeiros {estrangeiros}/5
          </span>
          <span className={equiparados >= 10 ? 'erro' : 'suave'} title="Equiparados: Bosman (UE) e PLOP (lusófonos)">
            Limite Bosman/PLOP {equiparados}/10
          </span>
          </span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Pos</th>
              <th>Nome</th>
              <th className="n">Força</th>
              <th></th>
              <th>Nac</th>
              <th className="n">Salário</th>
              <th className="n">J</th>
              <th className="n">G</th>
              <th className="n" title={`Amarelos nesta época (${AMARELOS_POR_CASTIGO} = 1 jogo de castigo)`}>🟨</th>
              <th>Perfil</th>
              <th className="n">Cláusula</th>
            </tr>
          </thead>
          <tbody>
            {jogadores.map((j) => (
              <tr key={j.id} className={`linha-tatica ${aberto === j.id ? 'sel' : ''}`} onClick={() => setAberto(j.id)}>
                <td>
                  <span className={`pos pos-${j.posicao}`}>{j.posicao}</span>
                </td>
                <td>
                  {j.nome}
                  {j.craque ? '*' : ''}
                </td>
                <td className="n">
                  <b>{j.forca}</b>
                </td>
                <td>{estado(j)}</td>
                <td>
                  {j.estrangeiro === 1 ? '* ' : ''}
                  {j.pais}
                </td>
                <td className="n">{dinheiro(j.salario)}</td>
                <td className="n">{j.jogos}</td>
                <td className="n">{j.golos}</td>
                <td className="n">{(j.amarelos ?? 0) % AMARELOS_POR_CASTIGO || ''}</td>
                <td className="suave">{perfil(j)}</td>
                <td className="n suave">
                  {renovado(j, jogo) ? 'renovado' : clausula(j, jogo, equipa) ? dinheiro(clausula(j, jogo, equipa)) : 'não vende'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
