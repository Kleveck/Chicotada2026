import { useEffect, useRef, useState } from 'react';
import { socket } from './socket.js';
import { aplicarCores, aplicarModo, lerModo, coresAleatorias } from './tema.js';
import { dinheiro, equipasComDivisao } from './formato.js';
import Placard from './componentes/Placard.jsx';
import BarraEquipa from './componentes/BarraEquipa.jsx';
import ProximoJogo from './componentes/ProximoJogo.jsx';
import Treinadores from './componentes/Treinadores.jsx';
import Entrada from './ecras/Entrada.jsx';
import Plantel from './ecras/Plantel.jsx';
import Classificacao from './ecras/Classificacao.jsx';
import Resultados from './ecras/Resultados.jsx';
import Financas from './ecras/Financas.jsx';
import Tatica from './ecras/Tatica.jsx';
import Mercado from './ecras/Mercado.jsx';
import AoVivo from './ecras/AoVivo.jsx';
import Taca from './ecras/Taca.jsx';
import Inicio from './ecras/Inicio.jsx';
import MenuJogo from './componentes/MenuJogo.jsx';
import EmConstrucao from './ecras/EmConstrucao.jsx';
import AvisoLeiloes from './componentes/AvisoLeiloes.jsx';
import Direcao, { SituacaoTreinador, SemClube } from './ecras/Direcao.jsx';
import Estatisticas from './ecras/Estatisticas.jsx';
import Adversario from './ecras/Adversario.jsx';
import ResumoEpoca from './ecras/ResumoEpoca.jsx';
import { notificar } from './componentes/Notificacoes.jsx';

const MENU = ['Plantel', 'Tática', 'Jogo', 'Classificação', 'Taça', 'Estatísticas', 'Finanças', 'Mercado', 'Direção'];
const SEPARADOR_DO_CODIGO = { tatica: 'Tática', direcao: 'Direção' }; // para onde o "Pronto" manda quando falta algo

export default function App() {
  const [estado, setEstado] = useState(null);
  const [entrou, setEntrou] = useState(false);
  const [preVisualizacao, setPreVisualizacao] = useState(null);
  const [separador, setSeparador] = useState('Plantel');
  const [modo, setModo] = useState(lerModo);
  const [relogio, setRelogio] = useState(null); // relógio da transmissão, comum a todos ({ parte, minuto, fim, velocidade })
  const [avisoLeiloes, setAvisoLeiloes] = useState(false); // mostrar o resultado dos leilões depois do jogo
  const [jogosVivo, setJogosVivo] = useState(null); // jogos em curso, atualizados a cada minuto
  const [adversarioId, setAdversarioId] = useState(null); // equipa vista no ecrã "Adversário"

  useEffect(() => {
    const onEstado = (novo) => {
      setEstado(novo);
      if ('relogio' in novo) setRelogio(novo.relogio);
    };
    // A transmissão é comandada pelo servidor: o mesmo minuto e a mesma velocidade para todos
    // Cada minuto o servidor envia o relógio e os jogos em curso (golos, eventos, substituições)
    const onRelogio = (r) => {
      if (!r || r.parte === undefined) {
        setRelogio(null);
        return;
      }
      const { jogos, ...resto } = r;
      setRelogio(resto);
      setJogosVivo(jogos);
      if (r.minuto === 0) setSeparador('Jogo');
    };
    // Fim do jogo: vai para o plantel e mostra o resultado dos leilões
    const onFim = () => {
      setRelogio(null);
      setSeparador('Plantel');
      setAvisoLeiloes(true);
    };
    // O jogo foi fechado (por qualquer treinador): volta-se à lista de jogos
    const onJogoFechado = () => {
      setEntrou(false);
      setRelogio(null);
      setPreVisualizacao(null);
      setSeparador('Plantel');
    };
    socket.on('estado', onEstado);
    socket.on('relogio', onRelogio);
    socket.on('transmissaoFim', onFim);
    socket.on('jogoFechado', onJogoFechado);
    socket.on('jogoRestaurado', onJogoFechado); // voltou a uma cópia: cada treinador volta a entrar
    return () => {
      socket.off('estado', onEstado);
      socket.off('relogio', onRelogio);
      socket.off('transmissaoFim', onFim);
      socket.off('jogoFechado', onJogoFechado);
      socket.off('jogoRestaurado', onJogoFechado);
    };
  }, []);

  const jogo = estado?.jogo;
  const treinadores = estado?.treinadores ?? [];
  const eu = treinadores.find((t) => t.id === socket.id);
  const treinador = eu ? jogo?.treinadores?.[eu.nome] : null;
  const equipaId = entrou ? eu?.equipaId : preVisualizacao;
  const equipa = jogo?.equipas[equipaId];
  const equipas = jogo ? equipasComDivisao(jogo) : [];
  const minhaDivisao = equipas.find((e) => e.id === equipaId)?.divisao ?? 0;

  // Durante o jogo (da 1ª parte até ao fim da transmissão da 2ª) só o separador "Jogo" está disponível
  const emJogo = Boolean(jogo && entrou && (jogo.fase === 'intervalo' || relogio));
  useEffect(() => {
    if (emJogo) setSeparador('Jogo');
  }, [emJogo]);

  // Golos nos jogos com equipas de treinadores humanos: aviso breve para todos
  const eventosVistos = useRef(new Map()); // "casa-fora" -> nº de eventos já vistos
  useEffect(() => {
    if (!jogosVivo || !jogo) return;
    if (relogio?.parte === 1 && relogio.minuto === 0) eventosVistos.current.clear();
    for (const g of jogosVivo) {
      const chave = `${g.casa}-${g.fora}`;
      const antes = eventosVistos.current.get(chave);
      eventosVistos.current.set(chave, g.eventos.length);
      const casa = jogo.equipas[g.casa];
      const fora = jogo.equipas[g.fora];
      if (antes === undefined || !(casa.treinador || fora.treinador)) continue;
      g.eventos.slice(antes).forEach((e, i) => {
        if (e.tipo !== 'golo' && e.tipo !== 'penalti') return;
        const ate = g.eventos.slice(0, antes + i + 1);
        const golos = (id) =>
          ate.filter((x) => x.equipa === id && (x.tipo === 'golo' || x.tipo === 'penalti')).length -
          ate.filter((x) => x.equipa === id && x.tipo === 'anulado').length;
        const marcou = jogo.equipas[e.equipa];
        const meuJogo = g.casa === equipaId || g.fora === equipaId;
        const tipo = !meuJogo ? 'golo' : e.equipa === equipaId ? 'meu-golo' : 'sofrido';
        notificar(
          `⚽ ${e.minuto}' Golo do ${marcou.curto}${e.tipo === 'penalti' ? ' (g.p.)' : ''}: ${e.jogador} · ${casa.curto} ${golos(g.casa)}-${golos(g.fora)} ${fora.curto}`,
          tipo
        );
      });
    }
  }, [jogosVivo]); // eslint-disable-line react-hooks/exhaustive-deps

  // O ambiente ganha as cores da equipa que o treinador está a treinar; fora do jogo, cores ao acaso
  useEffect(() => aplicarCores(equipa?.cores ?? coresAleatorias()), [equipa?.cores]);
  useEffect(() => aplicarModo(modo), [modo]);

  const alternarModo = () => setModo((m) => (m === 'escuro' ? 'claro' : 'escuro'));

  if (!estado) {
    return (
      <main className="ecra">
        <Placard info="A ligar ao servidor…" modo={modo} alternarModo={alternarModo} />
      </main>
    );
  }

  // Nenhum jogo aberto: ecrã inicial com os jogos gravados
  if (!jogo) {
    return (
      <main className="ecra">
        <Placard info="Escolhe um jogo" modo={modo} alternarModo={alternarModo} />
        <Inicio jogos={estado.jogos ?? []} />
      </main>
    );
  }

  const menu = (
    <MenuJogo
      nomeJogo={jogo.nome}
      emJogo={emJogo}
      copias={estado.copias ?? []}
      aoSair={() => {
        setEntrou(false);
        setSeparador('Plantel');
      }}
    />
  );

  const painelTreinadores = (
    <Treinadores
      treinadores={treinadores}
      equipas={equipas}
      eu={eu}
      aoPedir={(codigo) => SEPARADOR_DO_CODIGO[codigo] && setSeparador(SEPARADOR_DO_CODIGO[codigo])}
      naoJoga={(id) =>
        jogo.fase === 'intervalo' && !(jogo.jogosEmCurso ?? []).some((ej) => ej.casa === id || ej.fora === id)
      }
    />
  );

  // Fim de época: o resumo fica por cima do jogo, para todos, até um treinador carregar em "Continuar"
  const resumoPorVer = entrou && eu && jogo.resumoPorVer && jogo.historico?.find((h) => h.epoca === jogo.resumoPorVer);
  const sobreposicaoResumo = resumoPorVer && (
    <div className="sobreposicao">
      <div className="sobreposicao-conteudo">
        <ResumoEpoca
          jogo={jogo}
          resumo={resumoPorVer}
          minhaEquipa={eu.equipaId}
          aoFechar={() => socket.emit('fecharResumo', {})}
          textoFechar="Continuar (fecha para todos) ›"
        />
      </div>
    </div>
  );

  // Treinador sem clube (despedido ou à espera de convite)
  if (entrou && eu && !eu.equipaId) {
    return (
      <main className="ecra">
        {sobreposicaoResumo}
        <Placard menu={menu} info={jogo.nome} modo={modo} alternarModo={alternarModo} />
        <BarraEquipa
          titulo={eu.nome}
          subtitulo="Sem clube"
          dados={[
            ['Época', jogo.epoca],
            ['Jornada', `${jogo.jornada}/${jogo.totalJornadas}`],
          ]}
        />
        <div className="conteudo">
          <SemClube jogo={jogo} treinador={treinador} />
          <div className="lateral">{painelTreinadores}</div>
        </div>
      </main>
    );
  }

  if (!entrou || !eu) {
    return (
      <main className="ecra">
        <Placard menu={menu} info={jogo.nome} modo={modo} alternarModo={alternarModo} />
        {equipa && (
          <BarraEquipa
            titulo={equipa.nome}
            subtitulo={equipa.treinador ? `Treinador: ${equipa.treinador}` : 'Sem treinador humano'}
            dados={[['Divisão', jogo.divisoes[minhaDivisao].nome]]}
          />
        )}
        <Entrada
          equipas={equipas}
          divisoes={jogo.divisoes.map((d) => d.nome)}
          semClube={Object.values(jogo.treinadores ?? {}).filter((t) => t.humano && !t.equipaId).map((t) => t.nome)}
          aoEntrar={() => setEntrou(true)}
          aoPreVisualizar={setPreVisualizacao}
        />
      </main>
    );
  }

  const conteudo = {
    Plantel: (
      <div className="lateral">
        {avisoLeiloes && <AvisoLeiloes jogo={jogo} equipa={equipa} aoFechar={() => setAvisoLeiloes(false)} />}
        {(equipa.pedidoAumento || equipa.propostas?.length > 0 || treinador?.convites?.length > 0) && (
          <div className="painel aviso-leiloes">
            <p className="aviso">Tens assuntos à espera na Direção.</p>
            <div className="acoes">
              <button type="button" className="botao" onClick={() => setSeparador('Direção')}>
                Ir para a Direção
              </button>
            </div>
          </div>
        )}
        <Plantel jogo={jogo} equipa={equipa} />
      </div>
    ),
    Tática: <Tatica jogo={jogo} equipa={equipa} />,
    Jogo:
      relogio || jogo.fase === 'intervalo' ? (
        <AoVivo
          jogo={jogo}
          relogio={relogio ?? { parte: 1, minuto: 45, fim: 45, velocidade: 0 }}
          jogos={(relogio && jogosVivo) || jogo.jogosEmCurso || []}
          minhaEquipa={equipa.id}
          minhaDivisao={minhaDivisao}
        />
      ) : (
        <Resultados jogo={jogo} minhaDivisao={minhaDivisao} minhaEquipa={equipa.id} />
      ),
    Classificação: <Classificacao jogo={jogo} minhaDivisao={minhaDivisao} minhaEquipa={equipa.id} />,
    Finanças: <Financas jogo={jogo} equipa={equipa} />,
    Taça: <Taca jogo={jogo} minhaEquipa={equipa.id} />,
    Mercado: <Mercado jogo={jogo} equipa={equipa} />,
    Direção: <Direcao jogo={jogo} equipa={equipa} treinador={treinador} />,
    Estatísticas: <Estatisticas jogo={jogo} minhaEquipa={equipa.id} />,
    Adversário: jogo.equipas[adversarioId] && (
      <Adversario jogo={jogo} equipa={jogo.equipas[adversarioId]} aoVoltar={() => setSeparador('Plantel')} />
    ),
  }[separador] ?? <EmConstrucao titulo={separador} />;

  return (
    <main className="ecra">
      {sobreposicaoResumo}
      <Placard menu={menu} info={jogo.nome} modo={modo} alternarModo={alternarModo} />
      <BarraEquipa
        titulo={equipa.nome}
        subtitulo={`Treinador: ${eu.nome}`}
        dados={[
          ['Divisão', jogo.divisoes[minhaDivisao].nome],
          ['Época', jogo.epoca],
          jogo.taca?.pendente || (jogo.fase === 'intervalo' && jogo.turnoDaTaca)
            ? ['Taça', jogo.taca?.pendente?.nome ?? 'a decorrer']
            : ['Jornada', `${jogo.jornada}/${jogo.totalJornadas}`],
          ['Caixa', dinheiro(equipa.caixa)],
        ]}
        separadores={MENU}
        ativo={separador}
        bloqueado={(m) => emJogo && m !== 'Jogo'}
        aoEscolher={setSeparador}
      />
      <div className="conteudo">
        {conteudo}
        <div className="lateral">
          {emJogo && (
            <div className="painel">
              <p className="aviso">Jogo a decorrer: os outros separadores ficam disponíveis no fim do jogo.</p>
            </div>
          )}
          <ProximoJogo
            jogo={jogo}
            equipa={equipa}
            aoVerAdversario={(id) => {
              setAdversarioId(id);
              setSeparador('Adversário');
            }}
          />
          <div className="painel">
            <h3>Moral</h3>
            <div className="barra-moral">
              <span style={{ width: `${Math.min(equipa.moral / 2, 1) * 100}%` }} />
            </div>
          </div>
          <SituacaoTreinador equipa={equipa} treinador={treinador} />
          {painelTreinadores}
        </div>
      </div>
    </main>
  );
}
