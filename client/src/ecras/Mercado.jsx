import { useState } from 'react';
import { socket } from '../socket.js';
import { dinheiro, clausula, equipasComDivisao, valorJogador } from '../formato.js';
import { notificar } from '../componentes/Notificacoes.jsx';

const ORDEM = ['GR', 'DEF', 'MED', 'AV'];

// Mesmo cálculo do servidor (mercado.precoSugerido), só para sugerir preços
const precoSugerido = (j, jogo) => Math.round((valorJogador(j, jogo) * (jogo.fatorMercado ?? 1) * 1.6) / 1000) * 1000;

function Posicao({ p }) {
  return <span className={`pos pos-${p}`}>{p}</span>;
}

function useAcao() {
  const [mensagem, setMensagem] = useState(null);
  // Os erros (limite de estrangeiros, plantel cheio, dinheiro) aparecem também como notificação, para se verem bem
  const enviar = (evento, dados, ok) =>
    socket.emit(evento, dados, (r) => {
      if (r?.erro) notificar(r.erro, 'erro');
      setMensagem(r?.erro ? { erro: r.erro } : { ok });
    });
  return [mensagem, enviar];
}

// Nacionalidade: 0 = português, 1 = equiparado (Bosman/PLOP, não conta como estrangeiro), 2 = estrangeiro
const NACIONALIDADES = {
  pt: { nome: 'Só portugueses', inclui: (j) => j.estrangeiro === 0 },
  bosman: { nome: 'Só Bosman/PLOP', inclui: (j) => j.estrangeiro === 1 },
  livres: { nome: 'Portugueses e Bosman/PLOP', inclui: (j) => j.estrangeiro !== 2 },
  est: { nome: 'Só estrangeiros', inclui: (j) => j.estrangeiro === 2 },
};
const MAX_ESTRANGEIROS = 5;
const MAX_EQUIPARADOS = 10; // decisão do Marco (o Elifoot não tinha limite de Bosman/PLOP)

/** Marca de nacionalidade ao lado do nome */
function Nacionalidade({ j }) {
  if (j.estrangeiro === 2) return <span className="nac nac-est" title="Estrangeiro: conta para o limite de 5">EST</span>;
  if (j.estrangeiro === 1) return <span className="nac nac-bosman" title="Equiparado (Bosman/PLOP): não conta como estrangeiro">B</span>;
  return null;
}

/** Contador de estrangeiros do plantel (os equiparados não contam) */
function Estrangeiros({ equipa }) {
  const n = equipa.jogadores.filter((j) => j.estrangeiro === 2).length;
  const b = equipa.jogadores.filter((j) => j.estrangeiro === 1).length;
  return (
    <span className="limites">
      <span className={n >= MAX_ESTRANGEIROS ? 'erro' : 'suave'}>
        Limite Estrangeiros {n}/{MAX_ESTRANGEIROS}
        {n >= MAX_ESTRANGEIROS ? ' — não podes contratar mais estrangeiros' : ''}
      </span>
      <span className={b >= MAX_EQUIPARADOS ? 'erro' : 'suave'}>
        Limite Bosman/PLOP {b}/{MAX_EQUIPARADOS}
        {b >= MAX_EQUIPARADOS ? ' — não podes contratar mais Bosman/PLOP' : ''}
      </span>
    </span>
  );
}

// Intervalos predefinidos para procurar jogadores
const FAIXAS_FORCA = [
  { nome: '1–10', min: 1, max: 10 },
  { nome: '11–20', min: 11, max: 20 },
  { nome: '21–30', min: 21, max: 30 },
  { nome: '31–40', min: 31, max: 40 },
  { nome: '41–50', min: 41, max: 50 },
];
const FAIXAS_PRECO = [
  { nome: 'até 1 M€', min: 0, max: 1_000_000 },
  { nome: '1 – 5 M€', min: 1_000_000, max: 5_000_000 },
  { nome: '5 – 10 M€', min: 5_000_000, max: 10_000_000 },
  { nome: '10 – 20 M€', min: 10_000_000, max: 20_000_000 },
  { nome: 'mais de 20 M€', min: 20_000_000, max: Infinity },
];

/** Filtros de procura: posição, força, preço, divisão e texto. `passa(j, preco, e)` diz se um jogador aparece. */
function useFiltros() {
  const [f, setF] = useState({ posicao: '', forca: '', preco: '', divisao: '', texto: '', nacionalidade: '', soDinheiro: false });
  const mudar = (campo) => (e) => setF({ ...f, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const passa = (j, preco, e, caixa) => {
    const forca = FAIXAS_FORCA[f.forca];
    const faixa = FAIXAS_PRECO[f.preco];
    const texto = f.texto.trim().toLowerCase();
    return (
      (!f.posicao || j.posicao === f.posicao) &&
      (!f.nacionalidade || NACIONALIDADES[f.nacionalidade].inclui(j)) &&
      (!forca || (j.forca >= forca.min && j.forca <= forca.max)) &&
      (!faixa || (preco >= faixa.min && preco < faixa.max)) &&
      (f.divisao === '' || e.divisao === Number(f.divisao)) &&
      (!texto || `${j.nome} ${e.nome}`.toLowerCase().includes(texto)) &&
      (!f.soDinheiro || preco <= caixa)
    );
  };
  return { f, mudar, passa };
}

function Filtros({ jogo, filtros }) {
  const { f, mudar } = filtros;
  return (
    <div className="acoes filtros">
      <select value={f.posicao} onChange={mudar('posicao')}>
        <option value="">Todas as posições</option>
        {ORDEM.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <select value={f.forca} onChange={mudar('forca')}>
        <option value="">Qualquer força</option>
        {FAIXAS_FORCA.map((x, i) => (
          <option key={x.nome} value={i}>
            Força {x.nome}
          </option>
        ))}
      </select>
      <select value={f.preco} onChange={mudar('preco')}>
        <option value="">Qualquer preço</option>
        {FAIXAS_PRECO.map((x, i) => (
          <option key={x.nome} value={i}>
            {x.nome}
          </option>
        ))}
      </select>
      <select value={f.nacionalidade} onChange={mudar('nacionalidade')}>
        <option value="">Todas as nacionalidades</option>
        {Object.entries(NACIONALIDADES).map(([chave, x]) => (
          <option key={chave} value={chave}>
            {x.nome}
          </option>
        ))}
      </select>
      <select value={f.divisao} onChange={mudar('divisao')}>
        <option value="">Todas as divisões</option>
        {jogo.divisoes.map((d, i) => (
          <option key={d.nome} value={i}>
            {d.nome}
          </option>
        ))}
      </select>
      <input placeholder="Procurar jogador ou clube" value={f.texto} onChange={mudar('texto')} />
      <label className="suave">
        <input type="checkbox" checked={f.soDinheiro} onChange={mudar('soDinheiro')} /> Só o que posso pagar
      </label>
    </div>
  );
}

/** Leilões abertos: cada treinador vê só a sua oferta */
function Leiloes({ jogo, equipa }) {
  const [mensagem, enviar] = useAcao();
  const [rascunho, setRascunho] = useState({});
  const filtros = useFiltros();
  const divisaoDe = new Map(equipasComDivisao(jogo).map((e) => [e.id, e]));
  const todos = jogo.mercado
    .filter((l) => l.vendedor !== equipa.id)
    .map((l) => ({ l, vendedor: jogo.equipas[l.vendedor], j: jogo.equipas[l.vendedor].jogadores.find((x) => x.id === l.jogadorId) }))
    .filter((x) => x.j);
  const leiloes = todos
    .filter((x) => filtros.passa(x.j, x.l.base, divisaoDe.get(x.vendedor.id), equipa.caixa))
    .sort((a, b) => ORDEM.indexOf(a.j.posicao) - ORDEM.indexOf(b.j.posicao) || b.j.forca - a.j.forca);

  return (
    <div className="painel">
      <h3>
        Leilões a decorrer ({leiloes.length}
        {leiloes.length !== todos.length ? ` de ${todos.length}` : ''})
      </h3>
      <p className="suave">
        As ofertas são secretas. Os leilões resolvem-se quando todos carregarem em &quot;Pronto&quot;: ganha a oferta mais
        alta, sem ofertas o jogador fica no clube. O preço dos filtros é o preço base.
      </p>
      <Estrangeiros equipa={equipa} />
      <Filtros jogo={jogo} filtros={filtros} />
      {leiloes.length === 0 ? (
        <p className="suave">{todos.length ? 'Nenhum leilão corresponde aos filtros.' : 'Não há jogadores à venda nesta jornada.'}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Pos</th>
              <th>Jogador</th>
              <th className="n">Força</th>
              <th>Clube</th>
              <th className="n">Base</th>
              <th>A tua oferta</th>
            </tr>
          </thead>
          <tbody>
            {leiloes.map(({ l, vendedor, j }) => {
              const minha = l.ofertas[equipa.id];
              return (
                <tr key={l.id} className={minha ? 'sel' : ''}>
                  <td>
                    <Posicao p={j.posicao} />
                  </td>
                  <td>
                    {j.nome}
                    {j.craque ? '*' : ''} <span className="suave">{j.pais}</span> <Nacionalidade j={j} />
                    {j.lesao > 0 && <span className="erro"> L{j.lesao}</span>}
                  </td>
                  <td className="n">
                    <b>{j.forca}</b>
                  </td>
                  <td>{vendedor.curto}</td>
                  <td className="n">{dinheiro(l.base)}</td>
                  <td>
                    <form
                      className="oferta"
                      onSubmit={(e) => {
                        e.preventDefault();
                        enviar('licitar', { leilaoId: l.id, valor: Number(rascunho[l.id] ?? minha ?? l.base) }, 'Oferta registada.');
                      }}
                    >
                      <input
                        type="number"
                        min={l.base}
                        step={1000}
                        value={rascunho[l.id] ?? minha ?? l.base}
                        onChange={(e) => setRascunho({ ...rascunho, [l.id]: e.target.value })}
                      />
                      <button type="submit" className="botao">
                        {minha ? 'Mudar' : 'Licitar'}
                      </button>
                      {minha && (
                        <button type="button" className="botao sec" onClick={() => enviar('licitar', { leilaoId: l.id, valor: 0 }, 'Oferta retirada.')}>
                          ✕
                        </button>
                      )}
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {mensagem?.erro && <p className="erro">{mensagem.erro}</p>}
      {mensagem?.ok && <p className="pronto">{mensagem.ok}</p>}
    </div>
  );
}

/** Pôr jogadores do próprio plantel à venda */
function Vender({ jogo, equipa }) {
  const [mensagem, enviar] = useAcao();
  const [precos, setPrecos] = useState({});
  const aVenda = new Map(jogo.mercado.filter((l) => l.vendedor === equipa.id).map((l) => [l.jogadorId, l]));
  const jogadores = [...equipa.jogadores].sort(
    (a, b) => ORDEM.indexOf(a.posicao) - ORDEM.indexOf(b.posicao) || b.forca - a.forca
  );

  return (
    <div className="painel">
      <h3>Vender jogadores</h3>
      <p className="suave">Define o preço base e põe o jogador em leilão. Continua a jogar até ser vendido.</p>
      <table>
        <tbody>
          {jogadores.map((j) => {
            const leilao = aVenda.get(j.id);
            return (
              <tr key={j.id} className={leilao ? 'sel' : ''}>
                <td>
                  <Posicao p={j.posicao} />
                </td>
                <td>
                  {j.nome}
                  {j.craque ? '*' : ''} <span className="suave">{j.pais}</span> <Nacionalidade j={j} />
                </td>
                <td className="n">
                  <b>{j.forca}</b>
                </td>
                <td className="n suave">{dinheiro(j.salario)}</td>
                <td>
                  {j.contratadoEpoca === jogo.epoca ? (
                    <span className="suave" title="Quem chega fica com contrato até ao fim da época">
                      Chegou nesta época: só pode sair na próxima
                    </span>
                  ) : leilao ? (
                    <span>
                      À venda por {dinheiro(leilao.base)}{' '}
                      <button type="button" className="botao sec" onClick={() => enviar('retirar', { leilaoId: leilao.id }, 'Retirado do mercado.')}>
                        Retirar
                      </button>
                    </span>
                  ) : (
                    <form
                      className="oferta"
                      onSubmit={(e) => {
                        e.preventDefault();
                        enviar('vender', { jogadorId: j.id, preco: Number(precos[j.id] ?? precoSugerido(j, jogo)) }, `${j.nome} posto à venda.`);
                      }}
                    >
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={precos[j.id] ?? precoSugerido(j, jogo)}
                        onChange={(e) => setPrecos({ ...precos, [j.id]: e.target.value })}
                      />
                      <button type="submit" className="botao sec">
                        Vender
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {mensagem?.erro && <p className="erro">{mensagem.erro}</p>}
      {mensagem?.ok && <p className="pronto">{mensagem.ok}</p>}
    </div>
  );
}

const MAX_LINHAS = 40;

/** Compra direta: pagar a cláusula de rescisão de um jogador de outra equipa (o jogador muda logo de clube) */
function Clausulas({ jogo, equipa }) {
  const [mensagem, enviar] = useAcao();
  const filtros = useFiltros();

  const jogadores = equipasComDivisao(jogo)
    .filter((e) => e.id !== equipa.id)
    .flatMap((e) => e.jogadores.map((j) => ({ j, e, preco: clausula(j, jogo, e) })))
    .filter(({ j, e, preco }) => preco > 0 && !jogo.mercado.some((l) => l.jogadorId === j.id) && filtros.passa(j, preco, e, equipa.caixa))
    .sort((a, b) => b.j.forca - a.j.forca || a.preco - b.preco);

  function pagar({ j, e, preco }) {
    const humano = e.treinador ? ` (treinado por ${e.treinador})` : '';
    if (!window.confirm(`Pagar a cláusula de ${j.nome} ao ${e.nome}${humano} por ${dinheiro(preco)}?`)) return;
    enviar('pagarClausula', { jogadorId: j.id }, `${j.nome} é teu.`);
  }

  return (
    <div className="painel">
      <h3>Comprar</h3>
      <p className="suave">
        Compra direta, como no Elifoot: pagas a cláusula e o jogador passa logo para o teu plantel, de qualquer equipa,
        incluindo as dos outros treinadores. O preço depende de quanto o clube precisa do jogador (força face à equipa,
        jogadores na posição, nacionalidade); os que fazem muita falta não estão à venda. Também não se vende o único
        guarda-redes nem se deixa um clube com menos de 11 jogadores. O preço dos filtros é a cláusula.
      </p>
      <Estrangeiros equipa={equipa} />
      <Filtros jogo={jogo} filtros={filtros} />
      <table>
        <thead>
          <tr>
            <th>Pos</th>
            <th>Jogador</th>
            <th className="n">Força</th>
            <th>Clube</th>
            <th className="n">Cláusula</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {jogadores.slice(0, MAX_LINHAS).map((x) => (
            <tr key={x.j.id}>
              <td>
                <Posicao p={x.j.posicao} />
              </td>
              <td>
                {x.j.nome}
                {x.j.craque ? '*' : ''} <span className="suave">{x.j.pais}</span> <Nacionalidade j={x.j} />
                {x.j.lesao > 0 && <span className="erro"> L{x.j.lesao}</span>}
              </td>
              <td className="n">
                <b>{x.j.forca}</b>
              </td>
              <td>
                {x.e.curto}
                {x.e.treinador && <span className="suave"> ({x.e.treinador})</span>}
              </td>
              <td className="n">{dinheiro(x.preco)}</td>
              <td>
                <button type="button" className="botao sec" disabled={x.preco > equipa.caixa} onClick={() => pagar(x)}>
                  Pagar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {jogadores.length > MAX_LINHAS && (
        <p className="suave">
          A mostrar {MAX_LINHAS} de {jogadores.length}: usa os filtros para encontrar outros.
        </p>
      )}
      {mensagem?.erro && <p className="erro">{mensagem.erro}</p>}
      {mensagem?.ok && <p className="pronto">{mensagem.ok}</p>}
    </div>
  );
}

/** Resultado dos leilões da última ronda */
function Ultimas({ jogo, equipa }) {
  const lista = jogo.transferencias ?? [];
  if (lista.length === 0) return null;
  const minhas = lista.filter((t) => t.de === equipa.id || t.para === equipa.id);
  const outras = lista.filter((t) => t.para && t.de !== equipa.id && t.para !== equipa.id);
  const linha = (t, i) => (
    <tr key={i} className={t.de === equipa.id || t.para === equipa.id ? 'sel' : ''}>
      <td>
        <Posicao p={t.posicao} />
      </td>
      <td>{t.jogador}</td>
      <td>{jogo.equipas[t.de]?.curto}</td>
      <td>→ {t.para ? jogo.equipas[t.para]?.curto : <span className="suave">Não houve ofertas</span>}</td>
      <td className="n">{t.para ? dinheiro(t.valor) : ''}</td>
    </tr>
  );
  return (
    <div className="painel">
      <h3>Últimas transferências</h3>
      <table>
        <tbody>
          {minhas.map(linha)}
          {outras.map(linha)}
        </tbody>
      </table>
    </div>
  );
}

const SUBMENUS = ['Comprar', 'Leilões', 'Vender', 'Transferências'];

/** O mercado está dividido em submenus, para não ter tudo no mesmo ecrã */
export default function Mercado({ jogo, equipa }) {
  const [sub, setSub] = useState(SUBMENUS[0]);
  return (
    <div className="lateral">
      <nav className="menu submenu">
        {SUBMENUS.map((m) => (
          <button key={m} type="button" className={m === sub ? 'ativo' : ''} onClick={() => setSub(m)}>
            {m}
          </button>
        ))}
      </nav>
      {sub === 'Leilões' && <Leiloes jogo={jogo} equipa={equipa} />}
      {sub === 'Comprar' && <Clausulas jogo={jogo} equipa={equipa} />}
      {sub === 'Vender' && <Vender jogo={jogo} equipa={equipa} />}
      {sub === 'Transferências' &&
        ((jogo.transferencias ?? []).length ? (
          <Ultimas jogo={jogo} equipa={equipa} />
        ) : (
          <div className="painel">
            <p className="suave">Ainda não houve transferências por leilão.</p>
          </div>
        ))}
    </div>
  );
}
