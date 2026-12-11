// Barra do jogo, presente em todos os ecrãs: menu e modo escuro à esquerda, o nome do jogo ao meio e, à direita,
// uma informação curta (o jogo aberto, o estado da ligação).
export default function Placard({ info, modo, alternarModo, menu }) {
  return (
    <header className="placard">
      <div className="placard-lado">
        {menu}
        <button type="button" className="modo" onClick={alternarModo} title={modo === 'escuro' ? 'Modo claro' : 'Modo escuro'}>
          {modo === 'escuro' ? '☀' : '☾'}
          <span className="modo-texto">{modo === 'escuro' ? ' Modo claro' : ' Modo escuro'}</span>
        </button>
      </div>
      <span className="placard-titulo">CHICOTADA 2026</span>
      <div className="placard-lado placard-info">{info}</div>
    </header>
  );
}
