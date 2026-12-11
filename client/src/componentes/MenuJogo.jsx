import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';

// Menu do jogo (como o menu "Elifoot" do original): gravar, sair e fechar o jogo
export default function MenuJogo({ nomeJogo, aoSair, emJogo, copias = [] }) {
  const [aberto, setAberto] = useState(false);
  const [aviso, setAviso] = useState('');
  const raiz = useRef(null);

  // Fecha o menu ao carregar fora dele
  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => raiz.current && !raiz.current.contains(e.target) && setAberto(false);
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);

  const mostrar = (texto) => {
    setAviso(texto);
    setTimeout(() => setAviso(''), 2500);
  };

  function gravar() {
    setAberto(false);
    socket.emit('gravarJogo', {}, (r) => mostrar(r?.erro ?? `Jogo "${r.nome}" gravado.`));
  }

  function sair() {
    setAberto(false);
    socket.emit('sair', {}, () => aoSair());
  }

  // Volta ao início de um turno anterior (ficam as 3 últimas cópias), para todos os treinadores
  function restaurar(c) {
    setAberto(false);
    const quando = new Date(c.gravado).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
    if (!window.confirm(`Voltar ao início do turno ${c.turno} (${c.epoca}, jornada ${c.jornada}, gravado a ${quando})? Perde-se o que se jogou depois, para todos os treinadores.`)) return;
    socket.emit('restaurarCopia', { turno: c.turno }, (r) => mostrar(r?.erro ?? 'Jogo reposto: volta a entrar.'));
  }

  function fechar() {
    setAberto(false);
    if (!window.confirm(`Fechar o jogo "${nomeJogo}" para todos os treinadores? O jogo fica gravado e pode ser continuado mais tarde.`)) return;
    socket.emit('fecharJogo', {});
  }

  return (
    <div className="menu-jogo" ref={raiz}>
      <button type="button" className="modo" onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>
        ☰ Menu
      </button>
      {aviso && <span className="aviso-menu">{aviso}</span>}
      {aberto && (
        <div className="menu-jogo-lista" role="menu">
          <div className="menu-jogo-titulo">{nomeJogo}</div>
          <button type="button" role="menuitem" onClick={gravar}>
            💾 Gravar jogo
          </button>
          <button type="button" role="menuitem" onClick={sair} disabled={emJogo} title={emJogo ? 'Espera pelo fim do jogo' : undefined}>
            ↩ Sair (trocar de treinador)
          </button>
          <button type="button" role="menuitem" onClick={fechar} disabled={emJogo} title={emJogo ? 'Espera pelo fim do jogo' : undefined}>
            ✕ Fechar jogo (voltar à lista de jogos)
          </button>
          {copias.length > 0 && <div className="menu-jogo-titulo">Cópias de segurança</div>}
          {copias.map((c) => (
            <button key={c.turno} type="button" role="menuitem" onClick={() => restaurar(c)} disabled={emJogo}>
              ⟲ Voltar ao turno {c.turno} · {c.epoca}, jornada {c.jornada} ·{' '}
              {new Date(c.gravado).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
