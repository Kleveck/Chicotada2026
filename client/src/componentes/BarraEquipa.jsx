// Barra da equipa, por baixo da barra do jogo: uma faixa com as cores da camisola, o nome do clube e do treinador,
// os dados do momento (divisão, época, jornada, caixa) e os separadores do jogo.
export default function BarraEquipa({ titulo, subtitulo, dados = [], separadores, ativo, bloqueado, aoEscolher }) {
  return (
    <section className="barra-equipa">
      <div className="barra-equipa-topo">
        <span className="escudo" aria-hidden="true" />
        <div className="barra-equipa-nome">
          <strong>{titulo}</strong>
          {subtitulo && <small>{subtitulo}</small>}
        </div>
        {dados.length > 0 && (
          <dl className="barra-equipa-dados">
            {dados.map(([nome, valor]) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {separadores && (
        <nav className="barra-equipa-separadores">
          {separadores.map((m) => (
            <button
              key={m}
              type="button"
              className={m === ativo ? 'ativo' : ''}
              disabled={bloqueado?.(m)}
              title={bloqueado?.(m) ? 'Disponível no fim do jogo' : undefined}
              onClick={() => aoEscolher(m)}
            >
              {m}
            </button>
          ))}
        </nav>
      )}
    </section>
  );
}
