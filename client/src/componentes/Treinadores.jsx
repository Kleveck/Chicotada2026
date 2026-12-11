import { useState } from 'react';
import { socket } from '../socket.js';

// Painel lateral com quem já está pronto. A jornada avança quando todos estiverem.
// `naoJoga(equipaId)`: ao intervalo, os treinadores cujas equipas não jogam não precisam de carregar em "Pronto"
export default function Treinadores({ treinadores, equipas, eu, aoPedir, naoJoga = () => false }) {
  const [erro, setErro] = useState('');
  const curto = (id) => equipas.find((e) => e.id === id)?.curto ?? 'sem clube';

  function alternarPronto() {
    setErro('');
    socket.emit('pronto', !eu?.pronto, (resposta) => {
      if (resposta?.erro) setErro(resposta.erro);
      // Falta alguma coisa (tática, pedido de aumento): vai para o ecrã onde se resolve
      if (resposta?.codigo) aoPedir?.(resposta.codigo);
    });
  }

  return (
    <div className="painel">
      <h3>Treinadores</h3>
      <ul className="treinadores">
        {treinadores.map((t) => (
          <li key={t.id}>
            <span>
              {t.nome} <span className="suave">({curto(t.equipaId)})</span>
            </span>
            {naoJoga(t.equipaId) ? (
              <span className="suave">não joga</span>
            ) : t.pronto ? (
              <span className="pronto">pronto ✓</span>
            ) : (
              <span className="suave">a decidir…</span>
            )}
          </li>
        ))}
      </ul>
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <button type="button" className="botao" onClick={alternarPronto}>
          {eu?.pronto ? 'Cancelar' : 'Pronto'}
        </button>
      </div>
    </div>
  );
}
