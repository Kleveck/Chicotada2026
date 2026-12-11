import { useState } from 'react';
import { socket } from '../socket.js';

const data = (ms) =>
  new Date(ms).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// Ecrã inicial: começar um jogo novo com nome ou continuar um jogo gravado
export default function Inicio({ jogos }) {
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');

  const responder = (r) => setErro(r?.erro ?? '');

  function novo(e) {
    e.preventDefault();
    setErro('');
    socket.emit('novoJogo', { nome }, responder);
  }

  function apagar(j) {
    if (!window.confirm(`Apagar o jogo "${j.nome}"? Esta ação não se pode desfazer.`)) return;
    socket.emit('apagarJogo', { id: j.id }, responder);
  }

  return (
    <div className="inicio">
      <form className="painel" onSubmit={novo}>
        <h3>Novo jogo</h3>
        <div className="campo">
          <label htmlFor="nome-jogo">Nome do jogo</label>
          <input
            id="nome-jogo"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={40}
            placeholder="ex.: Liga dos Amigos"
            autoFocus
          />
        </div>
        <button type="submit" className="botao" disabled={!nome.trim()}>
          Começar jogo novo
        </button>
      </form>

      <div className="painel">
        <h3>Continuar um jogo</h3>
        {jogos.length === 0 ? (
          <p className="suave">Ainda não há jogos gravados.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Jogo</th>
                <th>Época</th>
                <th>Treinadores</th>
                <th>Gravado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {jogos.map((j) => (
                <tr key={j.id}>
                  <td>
                    <b>{j.nome}</b>
                  </td>
                  <td>
                    {j.epoca} · J{j.jornada}
                  </td>
                  <td className="suave">
                    {j.treinadores.length ? j.treinadores.map((t) => `${t.nome} (${t.equipa})`).join(', ') : '—'}
                  </td>
                  <td className="suave">{data(j.gravado)}</td>
                  <td>
                    <div className="acoes" style={{ marginTop: 0 }}>
                      <button type="button" className="botao" onClick={() => socket.emit('continuarJogo', { id: j.id }, responder)}>
                        Continuar
                      </button>
                      <button type="button" className="botao sec" onClick={() => apagar(j)} title="Apagar este jogo">
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {erro && <p className="erro">{erro}</p>}
    </div>
  );
}
