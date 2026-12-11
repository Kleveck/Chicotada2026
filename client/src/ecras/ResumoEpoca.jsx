import { dinheiro, numero } from '../formato.js';

const SUBIDAS = 2; // os 2 primeiros sobem e os 2 últimos descem (jornada.js, fimDeEpoca)

/** Percurso de uma equipa na Taça dessa época */
function percursoTaca(rondas, id) {
  let ultimo = null;
  for (const ronda of rondas) {
    const jogo = ronda.jogos.find((g) => g.casa === id || g.fora === id);
    if (jogo) ultimo = { ronda, jogo };
  }
  if (!ultimo) return 'Não jogou a Taça.';
  if (ultimo.jogo.vencedor === id) return ultimo.ronda.nome === 'Final' ? '🏆 Venceu a Taça de Portugal!' : `Passou os ${ultimo.ronda.nome}.`;
  return ultimo.ronda.nome === 'Final' ? 'Perdeu a final da Taça.' : `Eliminado: ${ultimo.ronda.nome}.`;
}

/** O que aconteceu à equipa: campeão, subida, descida ou manutenção */
function destino(resumo, d, lugar) {
  const n = resumo.tabelas[d].length;
  const ultima = resumo.tabelas.length - 1;
  if (lugar === 0) return d === 0 ? '🏆 Campeão nacional!' : `🏆 Campeão da ${resumo.divisoes[d]} e sobe à ${resumo.divisoes[d - 1]}.`;
  if (d > 0 && lugar < SUBIDAS) return `⬆ Sobe à ${resumo.divisoes[d - 1]}.`;
  if (d < ultima && lugar >= n - SUBIDAS) return `⬇ Desce à ${resumo.divisoes[d + 1]}.`;
  return 'Mantém-se na divisão.';
}

/** "Como correu a tua época" */
function MinhaEpoca({ jogo, resumo, equipa, ultima }) {
  const d = resumo.tabelas.findIndex((t) => t.some((l) => l.id === equipa.id));
  if (d < 0) return null;
  const lugar = resumo.tabelas[d].findIndex((l) => l.id === equipa.id);
  const l = resumo.tabelas[d][lugar];
  const marcador = resumo.melhorDaEquipa?.[equipa.id];
  const premios = (resumo.premios ?? []).filter((p) => p.equipa === equipa.id);
  // As contas da época que acabou só estão certas no resumo da última época (depois passam para "há duas épocas")
  const c = ultima ? equipa.contas?.anterior : null;
  const receitas = c ? c.bilhetes + c.vendidos + c.premios : 0;
  const despesas = c ? c.comprados + c.salarios + c.bancadas + c.juros : 0;
  return (
    <div className="painel resumo-minha">
      <h3>A tua época · {equipa.nome}</h3>
      <p className="resumo-destaque">{destino(resumo, d, lugar)}</p>
      <dl>
        <div>
          <dt>Classificação</dt>
          <dd>
            {lugar + 1}º na {resumo.divisoes[d]} · {l.p} pontos
          </dd>
        </div>
        <div>
          <dt>Jogos</dt>
          <dd>
            {l.v}V {l.e}E {l.d}D · golos {l.gm}-{l.gs}
          </dd>
        </div>
        <div>
          <dt>Taça de Portugal</dt>
          <dd>{percursoTaca(resumo.tacaRondas ?? [], equipa.id)}</dd>
        </div>
        <div>
          <dt>Melhor marcador</dt>
          <dd>{marcador ? `${marcador.nome} (${marcador.golos} golos)` : '—'}</dd>
        </div>
        {premios.length > 0 && (
          <div>
            <dt>Prémios</dt>
            <dd>{premios.map((p) => `${p.motivo}: ${dinheiro(p.valor)}`).join(' · ')}</dd>
          </div>
        )}
        {c && (
          <div>
            <dt>Finanças da época</dt>
            <dd>
              Receitas {dinheiro(receitas)} · Despesas {dinheiro(-despesas)} ·{' '}
              <b className={receitas + despesas >= 0 ? 'pronto' : 'erro'}>Saldo {dinheiro(receitas + despesas)}</b>
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** Classificação final de uma divisão, com campeão, subidas e descidas */
function TabelaFinal({ jogo, resumo, d, minhaEquipa }) {
  const tabela = resumo.tabelas[d];
  const ultima = resumo.tabelas.length - 1;
  return (
    <div className="painel">
      <h3>{resumo.divisoes[d]}</h3>
      <table>
        <tbody>
          {tabela.map((l, i) => {
            const sobe = d > 0 && i < SUBIDAS;
            const desce = d < ultima && i >= tabela.length - SUBIDAS;
            return (
              <tr key={l.id} className={`${l.id === minhaEquipa ? 'sel' : ''} ${sobe ? 'sobe' : ''} ${desce ? 'desce' : ''}`}>
                <td className="n suave">{i + 1}</td>
                <td>
                  {i === 0 ? '🏆 ' : ''}
                  {jogo.equipas[l.id]?.curto}
                  {sobe ? ' ⬆' : ''}
                  {desce ? ' ⬇' : ''}
                </td>
                <td className="n suave">
                  {l.gm}-{l.gs}
                </td>
                <td className="n">
                  <b>{l.p}</b>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Resumo de uma época: aparece sozinho quando a época acaba, e pode ser revisto no palmarés (Estatísticas) */
export default function ResumoEpoca({ jogo, resumo, minhaEquipa, aoFechar, textoFechar = 'Continuar ›', escolha }) {
  if (!resumo) return null;
  const nome = (id) => jogo.equipas[id]?.nome ?? '—';
  const final = resumo.tacaRondas?.find((r) => r.nome === 'Final')?.jogos[0];
  const ultima = jogo.historico.at(-1)?.epoca === resumo.epoca;
  const equipa = jogo.equipas[minhaEquipa];
  return (
    <div className="lateral">
      <div className="painel resumo-titulo">
        <div className="cabecalho-painel">
          <h3>Época {resumo.epoca} · Resumo</h3>
          {escolha}
          {aoFechar && (
            <button type="button" className="botao" onClick={aoFechar}>
              {textoFechar}
            </button>
          )}
        </div>
        <p className="resumo-destaque">🏆 Campeão nacional: {nome(resumo.campeoes[0])}</p>
        {resumo.taca && (
          <p>
            🏆 Taça de Portugal: <b>{nome(resumo.taca)}</b>
            {final && (
              <span className="suave">
                {' '}
                (final: {jogo.equipas[final.casa]?.curto} {final.golosCasa}-{final.golosFora} {jogo.equipas[final.fora]?.curto}
                {final.penaltis ? `, ${final.penaltis[0]}-${final.penaltis[1]} nos penáltis` : ''})
              </span>
            )}
          </p>
        )}
        {(resumo.melhoresMarcadores ?? []).length > 0 && (
          <p>
            ⚽ Melhor marcador:{' '}
            {resumo.melhoresMarcadores.map((m) => `${m.jogador} (${jogo.equipas[m.equipa]?.curto}, ${m.golos} golos)`).join(', ')}
          </p>
        )}
      </div>

      {equipa && resumo.tabelas && <MinhaEpoca jogo={jogo} resumo={resumo} equipa={equipa} ultima={ultima} />}

      {resumo.tabelas ? (
        <div className="estatisticas">
          {resumo.tabelas.map((_, d) => (
            <TabelaFinal key={d} jogo={jogo} resumo={resumo} d={d} minhaEquipa={minhaEquipa} />
          ))}
        </div>
      ) : (
        <div className="painel">
          <p className="suave">Esta época foi jogada antes de haver resumos: só há os campeões.</p>
          <ul className="noticias">
            {resumo.campeoes.map((id, d) => (
              <li key={d}>
                {d + 1}ª Divisão: {nome(id)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(resumo.premios ?? []).length > 0 && (
        <div className="painel">
          <h3>Prémios</h3>
          <ul className="noticias">
            {resumo.premios.map((p, i) => (
              <li key={i}>
                {nome(p.equipa)} · {p.motivo}: <b>{dinheiro(p.valor)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(resumo.recordes?.goleada || resumo.recordes?.assistencia) && (
        <div className="painel">
          <h3>Recordes da época</h3>
          <ul className="noticias">
            {resumo.recordes.goleada && (
              <li>
                Maior goleada: {jogo.equipas[resumo.recordes.goleada.casa]?.curto} {resumo.recordes.goleada.golosCasa}-
                {resumo.recordes.goleada.golosFora} {jogo.equipas[resumo.recordes.goleada.fora]?.curto}{' '}
                <span className="suave">({resumo.recordes.goleada.ronda})</span>
              </li>
            )}
            {resumo.recordes.assistencia && (
              <li>
                Maior assistência: {numero(resumo.recordes.assistencia.espectadores)} espectadores (
                {jogo.equipas[resumo.recordes.assistencia.casa]?.curto} -{' '}
                {jogo.equipas[resumo.recordes.assistencia.fora]?.curto})
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
