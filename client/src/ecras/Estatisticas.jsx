import { useState } from 'react';
import { numero, equipasComDivisao } from '../formato.js';
import ResumoEpoca from './ResumoEpoca.jsx';

const TOP = 10;

/** Top 10 de jogadores por um campo (só quem tem mais de 0) */
function TopJogadores({ titulo, todos, campo, coluna, extra, minhaEquipa }) {
  const lista = todos
    .filter((x) => (x.j[campo] ?? 0) > 0)
    .sort((a, b) => b.j[campo] - a.j[campo] || (extra ? (b.j[extra.campo] ?? 0) - (a.j[extra.campo] ?? 0) : 0))
    .slice(0, TOP);
  return (
    <div className="painel">
      <h3>{titulo}</h3>
      {lista.length === 0 ? (
        <p className="suave">Ainda não há registos.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th className="n">#</th>
              <th>Jogador</th>
              <th>Clube</th>
              {extra && <th className="n">{extra.coluna}</th>}
              <th className="n">{coluna}</th>
            </tr>
          </thead>
          <tbody>
            {lista.map(({ j, e }, i) => (
              <tr key={j.id} className={e.id === minhaEquipa ? 'sel' : ''}>
                <td className="n suave">{i + 1}</td>
                <td>
                  <span className={`pos pos-${j.posicao}`}>{j.posicao}</span> {j.nome}
                </td>
                <td>{e.curto}</td>
                {extra && <td className="n suave">{j[extra.campo] ?? 0}</td>}
                <td className="n">
                  <b>{j[campo]}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Recorde({ jogo, titulo, r, texto }) {
  if (!r) return null;
  return (
    <tr>
      <td className="suave">{titulo}</td>
      <td>
        {jogo.equipas[r.casa]?.curto} {r.golosCasa}-{r.golosFora} {jogo.equipas[r.fora]?.curto}
      </td>
      <td className="suave">
        {r.epoca} · {r.ronda}
      </td>
      <td className="n">{texto(r)}</td>
    </tr>
  );
}

/** Melhor ataque, melhor defesa e mais vitórias de cada divisão na época atual */
function Equipas({ jogo }) {
  const linhas = jogo.divisoes.map((d) => {
    const c = d.equipas.map((id) => ({ id, ...d.classificacao[id] }));
    const melhor = (f) => c.reduce((a, b) => (f(b) > f(a) ? b : a));
    return {
      nome: d.nome,
      ataque: melhor((x) => x.gm),
      defesa: melhor((x) => -x.gs),
      vitorias: melhor((x) => x.v),
    };
  });
  if (!jogo.divisoes[0] || Object.values(jogo.divisoes[0].classificacao).every((x) => x.j === 0)) return null;
  const curto = (id) => jogo.equipas[id]?.curto;
  return (
    <div className="painel">
      <h3>Equipas da época</h3>
      <table>
        <thead>
          <tr>
            <th>Divisão</th>
            <th>Melhor ataque</th>
            <th>Melhor defesa</th>
            <th>Mais vitórias</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.nome}>
              <td className="suave">{l.nome}</td>
              <td>
                {curto(l.ataque.id)} <span className="suave">({l.ataque.gm} golos)</span>
              </td>
              <td>
                {curto(l.defesa.id)} <span className="suave">({l.defesa.gs} sofridos)</span>
              </td>
              <td>
                {curto(l.vitorias.id)} <span className="suave">({l.vitorias.v})</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Ranking de treinadores do Elifoot: vitória em casa 2 pontos, fora 3; empate em casa 1, fora 2 */
function RankingTreinadores({ jogo }) {
  const todos = Object.values(jogo.treinadores ?? {}).sort((a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias);
  // Os 15 primeiros e, mais abaixo, os humanos que não estiverem lá
  const lista = todos.filter((t, i) => i < 15 || t.humano);
  return (
    <div className="painel">
      <h3>Ranking de treinadores</h3>
      <table>
        <thead>
          <tr>
            <th className="n">#</th>
            <th>Treinador</th>
            <th>Clube</th>
            <th className="n">V</th>
            <th className="n">E</th>
            <th className="n">D</th>
            <th className="n">Pontos</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((t) => (
            <tr key={t.nome} className={t.humano ? 'sel' : ''}>
              <td className="n suave">{todos.indexOf(t) + 1}</td>
              <td>{t.humano ? <b>{t.nome}</b> : t.nome}</td>
              <td>{t.equipaId ? jogo.equipas[t.equipaId]?.curto : <span className="suave">sem clube</span>}</td>
              <td className="n">{t.vitorias}</td>
              <td className="n">{t.empates}</td>
              <td className="n">{t.derrotas}</td>
              <td className="n">
                <b>{t.pontos}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Campeões, vencedores da Taça e títulos por clube */
function Palmares({ jogo, aoVerResumo }) {
  const historico = jogo.historico ?? [];
  if (historico.length === 0) return null;
  const titulos = {};
  for (const h of historico) {
    const t = (id) => (titulos[id] ??= { id, campeonatos: 0, tacas: 0 });
    t(h.campeoes[0]).campeonatos++;
    if (h.taca) t(h.taca).tacas++;
  }
  const ranking = Object.values(titulos).sort((a, b) => b.campeonatos + b.tacas - (a.campeonatos + a.tacas) || b.campeonatos - a.campeonatos);
  const nome = (id) => jogo.equipas[id]?.nome ?? '—';
  return (
    <div className="painel">
      <h3>Palmarés</h3>
      <table>
        <thead>
          <tr>
            <th>Época</th>
            <th>Campeão</th>
            <th>Taça</th>
            <th>Melhor marcador</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {[...historico].reverse().map((h) => (
            <tr key={h.epoca}>
              <td className="suave">{h.epoca}</td>
              <td>{nome(h.campeoes[0])}</td>
              <td>{h.taca ? nome(h.taca) : '—'}</td>
              <td>
                {(h.melhoresMarcadores ?? []).map((m) => `${m.jogador} (${m.golos})`).join(', ') || '—'}
              </td>
              <td>
                <button type="button" className="botao sec" onClick={() => aoVerResumo?.(h.epoca)}>
                  Resumo
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 style={{ marginTop: 12 }}>Títulos por clube</h3>
      <table>
        <tbody>
          {ranking.map((t) => (
            <tr key={t.id}>
              <td>{nome(t.id)}</td>
              <td className="n">{t.campeonatos} campeonato(s)</td>
              <td className="n">{t.tacas} taça(s)</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Os resumos de fim de época anteriores, com um seletor de época */
function ResumosAnteriores({ jogo, minhaEquipa, epoca, aoEscolher }) {
  const historico = jogo.historico ?? [];
  if (historico.length === 0) return null;
  const resumo = historico.find((h) => h.epoca === epoca) ?? historico.at(-1);
  const escolha = (
    <select value={resumo.epoca} onChange={(e) => aoEscolher(Number(e.target.value))} aria-label="Época">
      {[...historico].reverse().map((h) => (
        <option key={h.epoca} value={h.epoca}>
          Época {h.epoca}
        </option>
      ))}
    </select>
  );
  return (
    <div id="fim-de-epoca">
      <ResumoEpoca jogo={jogo} resumo={resumo} minhaEquipa={minhaEquipa} escolha={escolha} />
    </div>
  );
}

const SUBMENUS = ['Marcadores', 'Jogadores', 'Disciplina', 'Equipas e recordes', 'Treinadores', 'Palmarés', 'Fim de época'];

/** Estatísticas divididas em submenus, como o Mercado */
export default function Estatisticas({ jogo, minhaEquipa }) {
  const [sub, setSub] = useState(SUBMENUS[0]);
  const [epocaResumo, setEpocaResumo] = useState(null);
  const verResumo = (epoca) => {
    setEpocaResumo(epoca);
    setSub('Fim de época');
  };
  const todos = equipasComDivisao(jogo).flatMap((e) => e.jogadores.map((j) => ({ j, e })));
  const recordes = jogo.recordes ?? { epoca: {}, sempre: {} };
  const golos = (r) => `${r.golosCasa + r.golosFora} golos`;
  const espectadores = (r) => numero(r.espectadores);
  const comum = { todos, minhaEquipa };

  const conteudo = {
    Marcadores: (
      <div className="estatisticas">
        <TopJogadores titulo={`Melhores marcadores ${jogo.epoca}`} campo="golosEpoca" coluna="Golos" extra={{ campo: 'jogosEpoca', coluna: 'Jogos' }} {...comum} />
        <TopJogadores titulo="Melhores marcadores de sempre" campo="golos" coluna="Golos" extra={{ campo: 'jogos', coluna: 'Jogos' }} {...comum} />
      </div>
    ),
    Jogadores: (
      <div className="estatisticas">
        <TopJogadores titulo={`Mais utilizados ${jogo.epoca}`} campo="jogosEpoca" coluna="Jogos" {...comum} />
        <TopJogadores titulo="Os mais fortes" campo="forca" coluna="Força" {...comum} />
        <TopJogadores titulo="Mais lesões de sempre" campo="lesoes" coluna="✚" {...comum} />
      </div>
    ),
    Disciplina: (
      <div className="estatisticas">
        <TopJogadores titulo={`Cartões amarelos ${jogo.epoca}`} campo="amarelos" coluna="🟨" {...comum} />
        <TopJogadores titulo={`Expulsões ${jogo.epoca}`} campo="expulsoesEpoca" coluna="🟥" {...comum} />
        <TopJogadores titulo="Expulsões de sempre" campo="expulsoes" coluna="🟥" extra={{ campo: 'amarelosTotal', coluna: '🟨' }} {...comum} />
      </div>
    ),
    'Equipas e recordes': (
      <div className="lateral">
        <Equipas jogo={jogo} />
        <div className="painel">
          <h3>Recordes</h3>
          {!recordes.sempre.goleada ? (
            <p className="suave">Ainda não se jogou nenhum jogo.</p>
          ) : (
            <table>
              <tbody>
                <Recorde jogo={jogo} titulo="Maior goleada da época" r={recordes.epoca.goleada} texto={golos} />
                <Recorde jogo={jogo} titulo="Maior goleada de sempre" r={recordes.sempre.goleada} texto={golos} />
                <Recorde jogo={jogo} titulo="Maior assistência da época" r={recordes.epoca.assistencia} texto={espectadores} />
                <Recorde jogo={jogo} titulo="Maior assistência de sempre" r={recordes.sempre.assistencia} texto={espectadores} />
              </tbody>
            </table>
          )}
        </div>
      </div>
    ),
    Treinadores: <RankingTreinadores jogo={jogo} />,
    Palmarés: (jogo.historico ?? []).length ? (
      <Palmares jogo={jogo} aoVerResumo={verResumo} />
    ) : (
      <div className="painel">
        <p className="suave">Ainda não acabou nenhuma época.</p>
      </div>
    ),
    'Fim de época': (jogo.historico ?? []).length ? (
      <ResumosAnteriores jogo={jogo} minhaEquipa={minhaEquipa} epoca={epocaResumo} aoEscolher={setEpocaResumo} />
    ) : (
      <div className="painel">
        <p className="suave">Ainda não acabou nenhuma época: o resumo aparece aqui no fim da primeira.</p>
      </div>
    ),
  }[sub];

  return (
    <div className="lateral">
      <nav className="menu submenu">
        {SUBMENUS.map((m) => (
          <button key={m} type="button" className={m === sub ? 'ativo' : ''} onClick={() => setSub(m)}>
            {m}
          </button>
        ))}
      </nav>
      {conteudo}
    </div>
  );
}
