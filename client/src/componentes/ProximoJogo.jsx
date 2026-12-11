// Próximo jogo: adversário, casa ou fora, competição e árbitro com a sua tendência (como no Elifoot).
// A tendência é a influência fixa do árbitro em cada equipa, de 0 a 10 (a equipa da casa tem +2): quanto mais alta,
// mais o árbitro a favorece (penáltis a favor, menos expulsões e golos anulados).
export default function ProximoJogo({ jogo, equipa, aoVerAdversario }) {
  if (jogo.fase === 'intervalo') return null;
  const p = jogo.proximo?.jogos.find((x) => x.casa === equipa.id || x.fora === equipa.id);
  const competicao = jogo.taca?.pendente ? `Taça · ${jogo.taca.pendente.nome}` : `Jornada ${jogo.jornada}/${jogo.totalJornadas}`;
  if (!p) {
    return (
      <div className="painel">
        <h3>Próximo jogo</h3>
        <p className="suave">{competicao}: a tua equipa não joga.</p>
      </div>
    );
  }
  const emCasa = p.casa === equipa.id;
  const adversario = jogo.equipas[emCasa ? p.fora : p.casa];
  const [minha, dele] = emCasa ? p.tendencia : [p.tendencia[1], p.tendencia[0]];
  const leitura = minha > dele ? 'favorece-te' : minha < dele ? `favorece o ${adversario.curto}` : 'imparcial';
  return (
    <div className="painel">
      <h3>Próximo jogo</h3>
      <p className="suave">{competicao}</p>
      <p>
        <button type="button" className="link" onClick={() => aoVerAdversario?.(adversario.id)} title="Ver o adversário">
          {adversario.nome} ›
        </button>{' '}
        · {emCasa ? 'em casa' : 'fora'}
      </p>
      <p className="suave" style={{ marginTop: 6 }}>
        Árbitro: <b>{p.arbitro}</b>
      </p>
      <div className="tendencia">
        <span>{equipa.curto}</span>
        <div className="barra-moral">
          <span style={{ width: `${(minha / 12) * 100}%` }} />
        </div>
        <b>{minha}</b>
        <span>{adversario.curto}</span>
        <div className="barra-moral">
          <span style={{ width: `${(dele / 12) * 100}%` }} />
        </div>
        <b>{dele}</b>
      </div>
      <p className={minha < dele ? 'erro' : minha > dele ? 'pronto' : 'suave'}>Tendência: {leitura}</p>
    </div>
  );
}
