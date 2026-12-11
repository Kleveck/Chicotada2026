import { useState } from 'react';
import { socket } from '../socket.js';

// Escolha da equipa e nome do treinador. Uma equipa que já tem treinador entra com o nome dele (não se muda);
// numa equipa sem treinador escreve-se o nome. Os treinadores sem clube entram pelo nome, para aceitar convites.
export default function Entrada({ equipas, divisoes, semClube, aoEntrar, aoPreVisualizar }) {
  const [nome, setNome] = useState('');
  const [escolha, setEscolha] = useState(''); // id da equipa, ou "t:<nome>" para um treinador sem clube
  const [erro, setErro] = useState('');

  const treinadorSemClube = escolha.startsWith('t:') ? escolha.slice(2) : null;
  const equipa = treinadorSemClube ? null : equipas.find((e) => e.id === Number(escolha));
  const nomeFixo = treinadorSemClube ?? equipa?.treinador ?? null;
  const nomeFinal = nomeFixo ?? nome;

  function escolher(valor) {
    setEscolha(valor);
    setErro('');
    aoPreVisualizar(valor.startsWith('t:') ? null : Number(valor) || null);
  }

  function entrar(e) {
    e.preventDefault();
    setErro('');
    const dados = treinadorSemClube
      ? { nome: treinadorSemClube, semClube: true }
      : { nome: nomeFinal, equipaId: Number(escolha) };
    socket.emit('entrar', dados, (resposta) => {
      if (resposta?.erro) setErro(resposta.erro);
      else aoEntrar();
    });
  }

  return (
    <form className="painel entrada" onSubmit={entrar}>
      <h3>Treinador</h3>
      <div className="campo">
        <label htmlFor="equipa">Equipa</label>
        <select id="equipa" value={escolha} onChange={(e) => escolher(e.target.value)} autoFocus>
          <option value="">— Escolhe uma equipa —</option>
          {divisoes.map((divisao, i) => (
            <optgroup key={divisao} label={divisao}>
              {equipas
                .filter((eq) => eq.divisao === i)
                .map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.nome}
                    {eq.treinador ? ` (${eq.treinador})` : ''}
                  </option>
                ))}
            </optgroup>
          ))}
          {semClube.length > 0 && (
            <optgroup label="Treinadores sem clube">
              {semClube.map((n) => (
                <option key={n} value={`t:${n}`}>
                  {n}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="nome">Nome</label>
        <input
          id="nome"
          value={nomeFinal}
          onChange={(e) => setNome(e.target.value)}
          maxLength={30}
          readOnly={nomeFixo !== null}
          title={nomeFixo !== null ? 'Esta equipa já tem treinador: entras com o nome dele.' : undefined}
        />
      </div>
      {equipa?.treinador && <p className="suave">O {equipa.nome} já é treinado por {equipa.treinador}: entras como {equipa.treinador}.</p>}
      {erro && <p className="erro">{erro}</p>}
      <button type="submit" className="botao" disabled={!nomeFinal.trim() || !escolha}>
        Entrar
      </button>
    </form>
  );
}
