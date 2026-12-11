import { useState } from 'react';
import { socket } from '../socket.js';
import { dinheiro } from '../formato.js';

function useAcao() {
  const [mensagem, setMensagem] = useState(null);
  const enviar = (evento, dados, ok) =>
    socket.emit(evento, dados, (r) => setMensagem(r?.erro ? { erro: r.erro } : { ok }));
  return [mensagem, enviar];
}

const Mensagem = ({ m }) => (m?.erro ? <p className="erro">{m.erro}</p> : m?.ok ? <p className="pronto">{m.ok}</p> : null);

// Regra do Elifoot: depois de uma derrota ou empate, com 10 ou mais jogos no clube e moral ≤ 0,65, é despedido
const JOGOS_ANTES_DE_DESPEDIR = 10;
const MORAL_DESPEDIMENTO = 0.65;

/** Situação do treinador: pontuação do ranking e risco de despedimento */
export function SituacaoTreinador({ equipa, treinador }) {
  if (!treinador) return null;
  const protegido = treinador.jogosNoClube < JOGOS_ANTES_DE_DESPEDIR;
  const emRisco = !protegido && equipa.moral <= MORAL_DESPEDIMENTO;
  const atencao = !protegido && !emRisco && equipa.moral <= 0.85;
  return (
    <div className="painel">
      <h3>Treinador</h3>
      <p>
        <b>{treinador.pontos}</b> pontos no ranking · {treinador.vitorias}V {treinador.empates}E {treinador.derrotas}D
      </p>
      <p className="suave">{treinador.jogosNoClube} jogos neste clube</p>
      {emRisco && <p className="erro">Com a moral assim, uma derrota ou um empate no próximo jogo custa-te o lugar!</p>}
      {atencao && <p className="aviso">A moral está a descer: a direção começa a ficar impaciente.</p>}
      {protegido && (
        <p className="suave">
          Só podes ser despedido a partir dos {JOGOS_ANTES_DE_DESPEDIR} jogos no clube.
        </p>
      )}
    </div>
  );
}

function PedidoAumento({ jogo, equipa }) {
  const [mensagem, enviar] = useAcao();
  const pedido = equipa.pedidoAumento;
  if (!pedido) return null;
  const j = equipa.jogadores.find((x) => x.id === pedido.jogadorId);
  if (!j) return null;
  return (
    <div className="painel aviso-leiloes">
      <h3>Pedido de aumento</h3>
      <p>
        <b>{j.nome}</b> ({j.posicao}, força {j.forca}) pede que lhe seja aumentado o salário de {dinheiro(j.salario)} para{' '}
        <b>{dinheiro(pedido.salario)}</b> por jogo.
      </p>
      <p className="suave">Se não aceitares o aumento, o jogador será posto à venda em leilão.</p>
      <div className="acoes">
        <button type="button" className="botao" onClick={() => enviar('responderAumento', { aceitar: true }, 'Aumento aceite.')}>
          Aceitar
        </button>
        <button
          type="button"
          className="botao sec"
          onClick={() => enviar('responderAumento', { aceitar: false }, `${j.nome} foi posto à venda em leilão.`)}
        >
          Recusar
        </button>
      </div>
      <Mensagem m={mensagem} />
    </div>
  );
}

function Propostas({ jogo, equipa }) {
  const [mensagem, enviar] = useAcao();
  const propostas = (equipa.propostas ?? [])
    .map((p) => ({ p, j: equipa.jogadores.find((x) => x.id === p.jogadorId), comprador: jogo.equipas[p.equipaId] }))
    .filter((x) => x.j);
  if (propostas.length === 0 && !mensagem) return null;
  return (
    <div className="painel aviso-leiloes">
      <h3>Propostas pelos teus jogadores</h3>
      {propostas.map(({ p, j, comprador }) => (
        <div key={p.id}>
          <p>
            O <b>{comprador.nome}</b> oferece <b>{dinheiro(p.valor)}</b> por {j.nome} ({j.posicao}, força {j.forca}).
          </p>
          <div className="acoes">
            <button
              type="button"
              className="botao"
              onClick={() => enviar('responderProposta', { id: p.id, aceitar: true }, `${j.nome} foi vendido ao ${comprador.nome}.`)}
            >
              Aceitar
            </button>
            <button
              type="button"
              className="botao sec"
              onClick={() => enviar('responderProposta', { id: p.id, aceitar: false }, 'Proposta recusada.')}
            >
              Recusar
            </button>
          </div>
        </div>
      ))}
      {propostas.length > 0 && <p className="suave">A proposta caduca no fim da próxima jornada.</p>}
      <Mensagem m={mensagem} />
    </div>
  );
}

/** Convites de outros clubes (no fim da época, ou para quem está sem clube) */
export function Convites({ jogo, treinador }) {
  const [mensagem, enviar] = useAcao();
  const convites = (treinador?.convites ?? []).filter((c) => !jogo.equipas[c.equipaId].treinador);
  return (
    <div className="painel">
      <h3>Convites</h3>
      {convites.length === 0 ? (
        <p className="suave">
          {treinador?.equipaId
            ? 'Não há convites. Quando um clube mais forte despede o treinador, pode convidar-te se a tua equipa estiver em boa forma (moral alta).'
            : 'Ainda não há convites. Os clubes mais fracos convidam treinadores sem clube quando despedem o seu. Carrega em "Pronto" e espera.'}
        </p>
      ) : (
        <table>
          <tbody>
            {convites.map((c) => {
              const e = jogo.equipas[c.equipaId];
              const divisao = jogo.divisoes.find((d) => d.equipas.includes(e.id));
              return (
                <tr key={c.equipaId}>
                  <td>
                    <b>{e.nome}</b> <span className="suave">{divisao?.nome}</span>
                  </td>
                  <td className="n">{dinheiro(e.caixa)}</td>
                  <td>
                    <div className="acoes">
                      <button
                        type="button"
                        className="botao"
                        onClick={() => {
                          const aviso = treinador.equipaId ? ` Deixas o ${jogo.equipas[treinador.equipaId].nome}.` : '';
                          if (window.confirm(`Aceitar o convite do ${e.nome}?${aviso}`)) {
                            enviar('aceitarConvite', { equipaId: e.id }, `Bem-vindo ao ${e.nome}!`);
                          }
                        }}
                      >
                        Aceitar
                      </button>
                      <button type="button" className="botao sec" onClick={() => enviar('recusarConvite', { equipaId: e.id }, 'Convite recusado.')}>
                        Recusar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <Mensagem m={mensagem} />
    </div>
  );
}

/** Notícias dos últimos turnos (despedimentos, cláusulas, vendas, novos treinadores) */
export function Noticias({ jogo }) {
  const lista = (jogo.noticias ?? []).slice(0, 15);
  if (lista.length === 0) return null;
  return (
    <div className="painel">
      <h3>Notícias</h3>
      <ul className="noticias">
        {lista.map((n, i) => (
          <li key={i} className={n.turno >= jogo.numeroTurno - 1 ? '' : 'suave'}>
            {n.texto}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Historico({ jogo, treinador }) {
  const lista = treinador?.historico ?? [];
  if (lista.length === 0) return null;
  const motivo = { despedido: 'despedido', saiu: 'saiu para outro clube' };
  return (
    <div className="painel">
      <h3>Carreira de {treinador.nome}</h3>
      <ul className="noticias">
        {lista.map((h, i) => (
          <li key={i}>
            {jogo.equipas[h.equipaId]?.nome}: {h.de.epoca} (jornada {h.de.jornada}) a {h.ate.epoca} (jornada {h.ate.jornada}) ·{' '}
            {motivo[h.motivo] ?? h.motivo}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Direcao({ jogo, equipa, treinador }) {
  return (
    <div className="lateral">
      <PedidoAumento jogo={jogo} equipa={equipa} />
      <Propostas jogo={jogo} equipa={equipa} />
      <Convites jogo={jogo} treinador={treinador} />
      <Noticias jogo={jogo} />
      <Historico jogo={jogo} treinador={treinador} />
    </div>
  );
}

/** Ecrã de quem está sem clube: só convites e notícias, e o "Pronto" para avançar */
export function SemClube({ jogo, treinador }) {
  return (
    <div className="lateral">
      <div className="painel aviso-leiloes">
        <h3>Sem clube</h3>
        <p>
          {treinador.nome}, estás sem clube. Aceita um dos convites que forem chegando para voltar a treinar. Enquanto
          esperas, carrega em &quot;Pronto&quot; para os outros poderem jogar.
        </p>
      </div>
      <Convites jogo={jogo} treinador={treinador} />
      <Noticias jogo={jogo} />
      <Historico jogo={jogo} treinador={treinador} />
    </div>
  );
}
