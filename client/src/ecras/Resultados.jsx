import { numero } from '../formato.js';

const ICONE = { golo: '⚽', penalti: '⚽ (g.p.)', penaltiFalhado: '✗ pen.', expulsao: '🟥', duploAmarelo: '🟨🟥', lesao: '✚', anulado: '⚑ anulado' };

function Jogo({ r, jogo, minhaEquipa }) {
  const casa = jogo.equipas[r.casa];
  const fora = jogo.equipas[r.fora];
  const meu = r.casa === minhaEquipa || r.fora === minhaEquipa;
  const eventos = r.eventos.filter((e) => ICONE[e.tipo]);
  return (
    <div className={`jogo ${meu ? 'meu' : ''}`}>
      <span className="casa">{casa.curto}</span>
      <span className="res">
        {r.golosCasa} - {r.golosFora}
      </span>
      <span className="fora">{fora.curto}</span>
      {eventos.length > 0 && (
        <span className="marcadores">
          {eventos.map((e, i) => (
            <span key={i}>
              {i > 0 ? ' · ' : ''}
              {e.minuto}&apos; {ICONE[e.tipo]} {e.jogador}
              {e.anulado ? ' (anulado)' : ''}
            </span>
          ))}
        </span>
      )}
      {meu && (
        <span className="marcadores">
          {numero(r.espectadores)} espectadores · Árbitro: {r.arbitro}
        </span>
      )}
    </div>
  );
}

export default function Resultados({ jogo, minhaDivisao, minhaEquipa }) {
  if (jogo.resultados.length === 0) {
    return (
      <div className="painel">
        <h3>Resultados</h3>
        <p className="suave">Ainda não se jogou nenhuma jornada. Carrega em "Pronto" para jogar a primeira.</p>
      </div>
    );
  }
  const daTaca = jogo.resultados.some((r) => r.divisao === 'taca');
  const ordem = daTaca ? ['taca'] : [minhaDivisao, ...jogo.divisoes.map((_, i) => i).filter((i) => i !== minhaDivisao)];
  const titulo = (d) => (d === 'taca' ? `Taça de Portugal · ${jogo.taca?.rondas?.at(-1)?.nome ?? ''}` : `${jogo.divisoes[d].nome} · última jornada`);
  return (
    <div className="lateral">
      {ordem.map((d) => (
        <div className="painel" key={d}>
          <h3>{titulo(d)}</h3>
          <div className="jogos">
            {jogo.resultados
              .filter((r) => r.divisao === d)
              .map((r) => (
                <Jogo key={`${r.casa}-${r.fora}`} r={r} jogo={jogo} minhaEquipa={minhaEquipa} />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
