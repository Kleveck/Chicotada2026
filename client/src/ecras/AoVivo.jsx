import { useState } from 'react';
import { socket } from '../socket.js';
import { numero } from '../formato.js';
import Intervalo from './Intervalo.jsx';
import { notificar } from '../componentes/Notificacoes.jsx';

const ICONE = {
  golo: '⚽', penalti: '⚽ (g.p.)', penaltiFalhado: '✗ pen.', expulsao: '🟥', duploAmarelo: '🟨🟥', amarelo: '🟨',
  lesao: '✚', anulado: '⚑ anulado', substituicao: '⇄',
};
const VELOCIDADES = ['Normal', 'Rápido', 'Muito rápido']; // a duração de cada minuto está no servidor

/** Golos de uma equipa até ao minuto m (os anulados descontam) */
function golosAte(eventos, equipa, m) {
  let g = 0;
  for (const e of eventos) {
    if (e.minuto > m || e.equipa !== equipa) continue;
    if (e.tipo === 'golo' || e.tipo === 'penalti') g++;
    if (e.tipo === 'anulado') g--;
  }
  return g;
}

const eGolo = (e) => (e.tipo === 'golo' || e.tipo === 'penalti') && !e.anulado;
const CARTAO = { amarelo: '🟨', expulsao: '🟥', duploAmarelo: '🟥' };

/** Por baixo de cada equipa: os marcadores e os cartões (só símbolos) */
function LadoDoJogo({ eventos, equipa, minuto }) {
  const ate = eventos.filter((e) => e.minuto <= minuto && e.equipa === equipa);
  const golos = ate.filter(eGolo);
  const cartoes = ate.filter((e) => CARTAO[e.tipo]).map((e) => CARTAO[e.tipo]).join('');
  return (
    <span className="lado-jogo">
      {golos.map((e, i) => (
        <span key={i} className="marcador">
          ⚽ {e.jogador} {e.minuto}&apos;{e.tipo === 'penalti' ? ' (g.p.)' : ''}
        </span>
      ))}
      {cartoes && <span className="cartoes">{cartoes}</span>}
    </span>
  );
}

function Jogo({ g, jogo, minuto, meu, selecionado, aoSelecionar }) {
  const recente = g.eventos.some((e) => e.minuto <= minuto && eGolo(e) && minuto - e.minuto < 3);
  return (
    <div
      className={`jogo ${meu ? 'meu' : ''} ${selecionado ? 'selecionado' : ''} ${aoSelecionar ? 'clicavel' : ''}`}
      onClick={aoSelecionar}
      title={aoSelecionar ? 'Ver a ficha deste jogo' : undefined}
    >
      <span className="casa">{jogo.equipas[g.casa].curto}</span>
      <span className={`res ${recente ? 'golo-novo' : ''}`}>
        {golosAte(g.eventos, g.casa, minuto)} - {golosAte(g.eventos, g.fora, minuto)}
      </span>
      <span className="fora">{jogo.equipas[g.fora].curto}</span>
      <LadoDoJogo eventos={g.eventos} equipa={g.casa} minuto={minuto} />
      <span />
      <LadoDoJogo eventos={g.eventos} equipa={g.fora} minuto={minuto} />
      {g.penaltis && minuto >= 90 && (
        <span className="marcadores">
          Penáltis: {g.penaltis[0]} - {g.penaltis[1]} · passa {jogo.equipas[g.vencedor].curto}
        </span>
      )}
    </div>
  );
}

const DESCRICAO = {
  golo: 'Golo',
  penalti: 'Golo de penálti',
  penaltiFalhado: 'Penálti falhado',
  anulado: 'Golo anulado',
  amarelo: 'Cartão amarelo',
  duploAmarelo: 'Segundo amarelo: expulso',
  expulsao: 'Cartão vermelho',
  lesao: 'Lesão',
  substituicao: 'Substituição',
};

/** Tendência do árbitro neste jogo: a influência dele em cada equipa (0–10, a equipa da casa já com +2) */
function TendenciaArbitro({ g, casa, fora }) {
  const [c, f] = [g.lados?.[0]?.influencia, g.lados?.[1]?.influencia];
  if (c === undefined || f === undefined) return null;
  const leitura = c > f ? `favorece o ${casa.curto}` : c < f ? `favorece o ${fora.curto}` : 'imparcial';
  return (
    <div className="tendencia">
      <span>{casa.curto}</span>
      <div className="barra-moral">
        <span style={{ width: `${(c / 12) * 100}%` }} />
      </div>
      <b>{c}</b>
      <span>{fora.curto}</span>
      <div className="barra-moral">
        <span style={{ width: `${(f / 12) * 100}%` }} />
      </div>
      <b>{f}</b>
      <span className="suave" style={{ gridColumn: '1 / -1' }}>
        Tendência do árbitro: {leitura}
      </span>
    </div>
  );
}

/** Ficha de jogo detalhada (na pausa e ao intervalo): todos os acontecimentos, minuto a minuto, de cada lado */
function FichaDeJogo({ g, jogo, minuto }) {
  const casa = jogo.equipas[g.casa];
  const fora = jogo.equipas[g.fora];
  const ate = g.eventos.filter((e) => e.minuto <= minuto && DESCRICAO[e.tipo]);
  const resumo = (id) => {
    const lado = g.lados?.find((l) => l.id === id);
    const doLado = ate.filter((e) => e.equipa === id);
    return `${lado?.substituicoes ?? 0}/3 substituições · ${doLado.filter((e) => e.tipo === 'amarelo').length} 🟨 · ${
      doLado.filter((e) => e.tipo === 'expulsao' || e.tipo === 'duploAmarelo').length
    } 🟥`;
  };
  const texto = (e) => {
    if (e.tipo === 'substituicao') return `Entra ${e.jogador}, sai ${e.sai}`;
    if (e.tipo === 'lesao') return `${e.jogador} lesionado (${e.jogos} jogo${e.jogos === 1 ? '' : 's'})`;
    if (e.tipo === 'expulsao') return `${e.jogador} expulso (${e.jogos} jogo${e.jogos === 1 ? '' : 's'} de castigo)`;
    if (e.tipo === 'amarelo' && e.jogos) return `${e.jogador} (5º amarelo: 1 jogo de castigo)`;
    if (e.tipo === 'penaltiFalhado') return `${e.jogador} (${e.defesa ? `defendido por ${e.defesa}` : 'remate falhado'})`;
    return e.jogador;
  };
  return (
    <div className="painel ficha-jogo">
      <h3>Ficha de jogo</h3>
      <div className="ficha-jogo-cabecalho">
        <strong>{casa.nome}</strong>
        <span className="res">
          {golosAte(g.eventos, g.casa, minuto)} - {golosAte(g.eventos, g.fora, minuto)}
        </span>
        <strong>{fora.nome}</strong>
        <span className="suave">{resumo(g.casa)}</span>
        <span />
        <span className="suave">{resumo(g.fora)}</span>
      </div>
      <p className="suave">
        Árbitro: {g.arbitro} · {numero(g.espectadores)} espectadores · bilhete a {numero(g.preco ?? 0)} €
      </p>
      <TendenciaArbitro g={g} casa={casa} fora={fora} />
      {ate.length === 0 ? (
        <p className="suave">Ainda não aconteceu nada.</p>
      ) : (
        <table className="ficha-jogo-eventos">
          <tbody>
            {ate.map((e, i) => {
              const linha = (
                <>
                  <b>{ICONE[e.tipo]}</b> {DESCRICAO[e.tipo]}: {texto(e)}
                </>
              );
              return (
                <tr key={i} className={e.anulado ? 'riscado' : ''}>
                  <td>{e.equipa === g.casa ? linha : null}</td>
                  <td className="minuto-ficha">{e.minuto}&apos;</td>
                  <td>{e.equipa === g.fora ? linha : null}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/**
 * Jornada ao vivo. O relógio vem do servidor e é igual para todos os treinadores: quando um muda a velocidade
 * ou salta para o fim, muda para todos. Parte 1: minutos 1–45 dos jogos em curso; parte 2: 46–90 dos resultados.
 */
export default function AoVivo({ jogo, relogio, jogos, minhaEquipa, minhaDivisao }) {
  const { parte, minuto, fim, velocidade, pausada } = relogio;
  const ocorrencias = relogio.ocorrencias ?? [];
  const minhas = ocorrencias.filter((o) => o.equipa === minhaEquipa);
  // Parado por lesão ou expulsão noutra equipa: só esse treinador pode retomar
  const aEsperaDeOutro = ocorrencias.length > 0 && minhas.length === 0;
  const terminou = minuto >= fim;
  const relogioTexto = terminou ? (parte === 1 ? 'INTERVALO' : 'FINAL') : `${pausada ? '⏸ ' : ''}${minuto}'`;
  const podeSubstituir = (terminou && parte === 1) || pausada;
  const meuJogo = jogos.find((g) => g.casa === minhaEquipa || g.fora === minhaEquipa);
  // Na pausa e ao intervalo: ficha detalhada do jogo escolhido (por defeito, o do treinador)
  const [escolhido, setEscolhido] = useState(null);
  const verFicha = pausada || (terminou && parte === 1);
  const chave = (g) => `${g.casa}-${g.fora}`;
  const jogoDaFicha = jogos.find((g) => chave(g) === escolhido) ?? meuJogo ?? jogos[0];
  const daTaca = jogos.some((g) => g.divisao === 'taca');
  const nomeRonda = jogo.taca?.pendente?.nome;
  const divisoes = daTaca
    ? ['taca']
    : [minhaDivisao, ...jogo.divisoes.map((_, i) => i).filter((i) => i !== minhaDivisao)];
  const nomeGrupo = (d) => (d === 'taca' ? `Taça de Portugal · ${nomeRonda ?? ''}` : jogo.divisoes[d].nome);
  const titulo = daTaca ? `Taça · ${nomeRonda ?? ''}` : `Jornada ${jogo.jornada}`;

  return (
    <div className="lateral">
      <div className="painel">
        <div className="cabecalho-painel">
          <h3>
            {titulo} · <span className="minuto">{relogioTexto}</span>
          </h3>
          {!terminou && (
            <div className="acoes">
              <button
                type="button"
                className="botao"
                disabled={pausada && aEsperaDeOutro}
                title={pausada && aEsperaDeOutro ? 'À espera do treinador da equipa' : undefined}
                onClick={() => socket.emit('pausa', {}, (r) => r?.erro && notificar(r.erro, 'erro'))}
              >
                {pausada ? '▶ Retomar' : '⏸ Pausar'}
              </button>
              {VELOCIDADES.map((nome, i) => (
                <button
                  key={nome}
                  type="button"
                  className={`botao ${i === velocidade ? '' : 'sec'}`}
                  onClick={() => socket.emit('velocidade', { indice: i })}
                >
                  {nome}
                </button>
              ))}
              <button
                type="button"
                className="botao sec"
                onClick={() => socket.emit('saltar', {}, (r) => r?.erro && notificar(r.erro, 'erro'))}
              >
                Saltar
              </button>
            </div>
          )}
        </div>
        <p className="suave">
          A pausa, a velocidade e o &quot;Saltar&quot; são iguais para todos os treinadores. Com o jogo em pausa podes fazer
          substituições.
        </p>
        {pausada && minhas.length > 0 && (
          <p className="aviso">
            {minhas.map((o) => `${o.jogador} ${o.tipo === 'lesao' ? 'lesionou-se' : 'foi expulso'}`).join(' · ')}. O jogo
            está parado à tua espera: faz uma substituição (o jogo continua sozinho).
            {minhas.some((o) => o.tipo === 'lesao')
              ? ' Um lesionado tem de ser substituído; só podes carregar em "Retomar" sem o fazer se já não tiveres substituições ou jogadores no banco.'
              : ' Ou carrega em "Retomar" para continuar assim.'}
          </p>
        )}
        {pausada && aEsperaDeOutro && (
          <p className="aviso">
            Jogo parado:{' '}
            {ocorrencias
              .map((o) => `${o.jogador} (${jogo.equipas[o.equipa].curto}) ${o.tipo === 'lesao' ? 'lesionou-se' : 'foi expulso'}`)
              .join(' · ')}
            . À espera de {[...new Set(ocorrencias.map((o) => jogo.equipas[o.equipa].treinador))].join(', ')}.
          </p>
        )}
        {pausada && ocorrencias.length === 0 && (
          <p className="aviso">Jogo em pausa. Faz as substituições e carrega em &quot;Retomar&quot;.</p>
        )}
        {terminou && parte === 1 && (
          <p className="aviso">Intervalo! Faz as substituições e carrega em &quot;Pronto&quot; para a 2ª parte.</p>
        )}
      </div>

      {/* Ficha de jogo e substituições lado a lado */}
      {(verFicha || podeSubstituir) && (
        <div className="ficha-e-subs">
          {verFicha && jogoDaFicha && <FichaDeJogo g={jogoDaFicha} jogo={jogo} minuto={minuto} />}
          {podeSubstituir && meuJogo && <Intervalo jogo={jogo} ej={meuJogo} equipaId={minhaEquipa} />}
        </div>
      )}

      {divisoes.map((d) => (
        <div className="painel" key={d}>
          <h3>{nomeGrupo(d)}</h3>
          <div className="jogos">
            {jogos
              .filter((g) => g.divisao === d)
              .map((g) => (
                <Jogo
                  key={chave(g)}
                  g={g}
                  jogo={jogo}
                  minuto={minuto}
                  meu={g.casa === minhaEquipa || g.fora === minhaEquipa}
                  selecionado={verFicha && g === jogoDaFicha}
                  aoSelecionar={verFicha ? () => setEscolhido(chave(g)) : undefined}
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
