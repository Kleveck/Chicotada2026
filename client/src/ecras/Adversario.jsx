import { perfil } from '../formato.js';

const ORDEM = ['GR', 'DEF', 'MED', 'AV'];
// Contributo em jogo, como no Elifoot: força + 3 se for nacional + 2 se tiver "*"
const contributo = (j) => j.forca + (j.estrangeiro === 0 ? 3 : 0) + (j.craque ? 2 : 0);
const disponivel = (j) => j.lesao === 0 && j.castigo === 0;
const COR_RESULTADO = { V: 'pronto', E: 'suave', D: 'erro' };

/** O adversário do próximo jogo (como o separador "Adversário" do Elifoot): plantel, força, moral e forma */
export default function Adversario({ jogo, equipa, aoVoltar }) {
  const divisao = jogo.divisoes.findIndex((d) => d.equipas.includes(equipa.id));
  const tabela = divisao >= 0 ? jogo.divisoes[divisao] : null;
  const lugar = tabela
    ? [...tabela.equipas].sort((a, b) => {
        const x = tabela.classificacao[a];
        const y = tabela.classificacao[b];
        return y.p - x.p || y.gm - y.gs - (x.gm - x.gs) || y.gm - x.gm;
      }).indexOf(equipa.id) + 1
    : null;
  const linha = tabela?.classificacao[equipa.id];
  const media = Math.round(equipa.jogadores.reduce((s, j) => s + j.forca, 0) / equipa.jogadores.length);
  const treinador = equipa.treinador ?? equipa.treinadorCpu;
  // Os 11 mais prováveis: o melhor guarda-redes e os 10 melhores de campo disponíveis
  const livres = equipa.jogadores.filter(disponivel).sort((a, b) => contributo(b) - contributo(a));
  const provaveis = new Set([...livres.filter((j) => j.posicao === 'GR').slice(0, 1), ...livres.filter((j) => j.posicao !== 'GR').slice(0, 10)].map((j) => j.id));
  const jogadores = [...equipa.jogadores].sort((a, b) => ORDEM.indexOf(a.posicao) - ORDEM.indexOf(b.posicao) || b.forca - a.forca);

  return (
    <div className="lateral">
      <div className="painel">
        <div className="cabecalho-painel">
          <h3>Adversário · {equipa.nome}</h3>
          <button type="button" className="botao sec" onClick={aoVoltar}>
            ← Voltar
          </button>
        </div>
        <div className="ficha">
          <dl>
            <div>
              <dt>Treinador</dt>
              <dd>
                {treinador ?? '—'}
                {equipa.treinador ? ' (humano)' : ''}
              </dd>
            </div>
            <div>
              <dt>Divisão</dt>
              <dd>
                {tabela ? `${tabela.nome} · ${lugar}º lugar` : '—'}
                {linha ? ` · ${linha.p} pontos (${linha.v}V ${linha.e}E ${linha.d}D, ${linha.gm}-${linha.gs})` : ''}
              </dd>
            </div>
            <div>
              <dt>Força média</dt>
              <dd>{media}</dd>
            </div>
            <div>
              <dt>Moral</dt>
              <dd>
                <div className="barra-moral">
                  <span style={{ width: `${Math.min(equipa.moral / 2, 1) * 100}%` }} />
                </div>
              </dd>
            </div>
          </dl>
        </div>
        <h3 style={{ marginTop: 12 }}>Forma (últimos jogos)</h3>
        {(equipa.forma ?? []).length === 0 ? (
          <p className="suave">Ainda não jogou.</p>
        ) : (
          <ul className="noticias">
            {equipa.forma.map((f, i) => (
              <li key={i}>
                <b className={COR_RESULTADO[f.r]}>{f.r}</b> {f.gm}-{f.gs} {f.emCasa ? 'com o' : 'no'} {jogo.equipas[f.adversario]?.nome}{' '}
                <span className="suave">({f.competicao})</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="painel">
        <h3>Plantel ({equipa.jogadores.length})</h3>
        <p className="suave">★ = no 11 mais provável (os melhores disponíveis).</p>
        <table>
          <thead>
            <tr>
              <th></th>
              <th>Pos</th>
              <th>Nome</th>
              <th className="n">Força</th>
              <th></th>
              <th>Nac</th>
              <th>Perfil</th>
              <th className="n">J</th>
              <th className="n">G</th>
            </tr>
          </thead>
          <tbody>
            {jogadores.map((j) => (
              <tr key={j.id} className={provaveis.has(j.id) ? 'sel' : ''}>
                <td>{provaveis.has(j.id) ? '★' : ''}</td>
                <td>
                  <span className={`pos pos-${j.posicao}`}>{j.posicao}</span>
                </td>
                <td>
                  {j.nome}
                  {j.craque ? '*' : ''}
                </td>
                <td className="n">
                  <b>{j.forca}</b>
                </td>
                <td>
                  {j.lesao > 0 && <span className="erro">L {j.lesao}</span>}
                  {j.castigo > 0 && <span className="erro">C {j.castigo}</span>}
                </td>
                <td>
                  {j.estrangeiro === 1 ? '* ' : ''}
                  {j.pais}
                </td>
                <td className="suave">{perfil(j)}</td>
                <td className="n">{j.jogosEpoca ?? 0}</td>
                <td className="n">{j.golosEpoca}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
