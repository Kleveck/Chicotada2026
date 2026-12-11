// Taça de Portugal: eliminatórias jogadas, próxima ronda e quem ainda está em prova

function Eliminatoria({ ronda, jogo, minhaEquipa }) {
  return (
    <div className="painel">
      <h3>{ronda.nome}</h3>
      <div className="jogos">
        {ronda.jogos.map((r) => {
          const meu = r.casa === minhaEquipa || r.fora === minhaEquipa;
          return (
            <div key={`${r.casa}-${r.fora}`} className={`jogo ${meu ? 'meu' : ''}`}>
              <span className="casa" style={{ fontWeight: r.vencedor === r.casa ? 700 : 400 }}>
                {jogo.equipas[r.casa].curto}
              </span>
              <span className="res">
                {r.golosCasa} - {r.golosFora}
              </span>
              <span className="fora" style={{ fontWeight: r.vencedor === r.fora ? 700 : 400 }}>
                {jogo.equipas[r.fora].curto}
              </span>
              {r.penaltis && (
                <span className="marcadores">
                  Penáltis: {r.penaltis[0]} - {r.penaltis[1]}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Taca({ jogo, minhaEquipa }) {
  const taca = jogo.taca;
  if (!taca) return null;
  const emProva = taca.emProva.includes(minhaEquipa);
  const ronda = taca.rondas.length;

  return (
    <div className="lateral">
      <div className="painel">
        <h3>Taça de Portugal {taca.epoca}</h3>
        {taca.vencedor ? (
          <p className="aviso">Vencedor: {jogo.equipas[taca.vencedor].nome} 🏆</p>
        ) : taca.pendente ? (
          <p className="aviso">
            Próximo jogo: {taca.pendente.nome} ({taca.pendente.equipas} equipas). Sorteio quando todos carregarem em
            &quot;Pronto&quot;.
          </p>
        ) : (
          <p className="suave">
            {ronda === 0
              ? 'A 1ª eliminatória (32 equipas das quatro primeiras divisões) joga-se depois da 4ª jornada.'
              : 'A próxima eliminatória joga-se depois da próxima jornada par do campeonato.'}
          </p>
        )}
        <p className="suave">
          Jogos a uma mão, desempate por penáltis. A receita de bilheteira é dividida pelas duas equipas. O vencedor recebe{' '}
          {jogo.moeda.premios.taca.toLocaleString('pt-PT')} €.
        </p>
        {!taca.vencedor && (
          <p>{emProva ? 'A tua equipa está em prova.' : 'A tua equipa já não está em prova.'}</p>
        )}
      </div>
      {[...taca.rondas].reverse().map((r) => (
        <Eliminatoria key={r.nome} ronda={r} jogo={jogo} minhaEquipa={minhaEquipa} />
      ))}
    </div>
  );
}
