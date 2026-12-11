import { useState } from 'react';
import { socket } from '../socket.js';

const ORDEM = ['GR', 'DEF', 'MED', 'AV'];
const MAX_SUBSTITUICOES = 3;
const ordenar = (lista) => [...lista].sort((a, b) => ORDEM.indexOf(a.posicao) - ORDEM.indexOf(b.posicao) || b.forca - a.forca);

/** Substituições da equipa do treinador: ao intervalo, com o jogo em pausa ou depois de uma lesão ou expulsão */
export default function Intervalo({ jogo, ej, equipaId }) {
  const [sai, setSai] = useState(null);
  const [entra, setEntra] = useState(null);
  const [mensagem, setMensagem] = useState(null);

  const equipa = jogo.equipas[equipaId];
  const lado = ej.lados.find((l) => l.id === equipaId);
  const feitas = lado?.substituicoes ?? 0;
  const usados = new Set(lado?.usados ?? []);
  const amarelados = new Set(lado?.amarelados ?? []); // amarelo neste jogo: o segundo é expulsão
  // Lesionados à espera de substituto: aparecem primeiro na lista de quem sai
  const lesionados = (ej.ocorrencias ?? []).filter((o) => o.tipo === 'lesao' && o.equipa === equipaId).map((o) => o.id);
  const emCampo = [
    ...equipa.jogadores.filter((j) => lesionados.includes(j.id)),
    ...ordenar(equipa.jogadores.filter((j) => j.emCampo === 1)),
  ];
  const banco = ordenar(
    equipa.jogadores.filter((j) => j.emCampo !== 1 && j.lesao === 0 && j.castigo === 0 && !usados.has(j.id))
  );

  // Guarda-redes expulso: é obrigatório pôr o suplente (sai um jogador de campo)
  const semGuardaRedes =
    feitas < MAX_SUBSTITUICOES && !emCampo.some((j) => j.posicao === 'GR' && j.emCampo === 1) && banco.some((j) => j.posicao === 'GR');

  function substituir() {
    socket.emit('substituir', { saiId: sai, entraId: entra }, (r) => {
      if (r?.erro) setMensagem({ erro: r.erro });
      else {
        setMensagem({ ok: 'Substituição feita.' });
        setSai(null);
        setEntra(null);
      }
    });
  }

  const linha = (j, escolhido, escolher) => (
    <tr key={j.id} className={`linha-tatica ${escolhido === j.id ? 'sel' : ''}`} onClick={() => escolher(j.id)}>
      <td className="marca">{escolhido === j.id ? '●' : '○'}</td>
      <td>
        <span className={`pos pos-${j.posicao}`}>{j.posicao}</span>
      </td>
      <td>
        {j.nome}
        {lesionados.includes(j.id) && <span className="erro"> ✚ lesionado</span>}
        {amarelados.has(j.id) && <span title="Já tem amarelo neste jogo: o segundo é expulsão"> 🟨</span>}
        {!amarelados.has(j.id) && (j.amarelos ?? 0) % 5 === 4 && (
          <span className="suave" title="Mais um amarelo e cumpre 1 jogo de castigo"> (4🟨)</span>
        )}
      </td>
      <td className="n">
        <b>{j.forca}</b>
      </td>
    </tr>
  );

  return (
    <div className="painel">
      <div className="cabecalho-painel">
        <h3>Substituições</h3>
        <span className="suave">
          {feitas}/{MAX_SUBSTITUICOES}
        </span>
      </div>
      {semGuardaRedes && (
        <p className="erro">Ficaste sem guarda-redes: escolhe o jogador de campo que sai e põe o guarda-redes suplente.</p>
      )}
      {feitas >= MAX_SUBSTITUICOES ? (
        <p className="suave">Já fizeste todas as substituições.</p>
      ) : (
        <div className="substituicoes">
          <div>
            <p className="suave">Sai</p>
            <table>
              <tbody>{emCampo.map((j) => linha(j, sai, setSai))}</tbody>
            </table>
          </div>
          <div>
            <p className="suave">Entra</p>
            {banco.length === 0 ? (
              <p className="suave">Não há jogadores disponíveis no banco.</p>
            ) : (
              <table>
                <tbody>{banco.map((j) => linha(j, entra, setEntra))}</tbody>
              </table>
            )}
          </div>
        </div>
      )}
      <div className="acoes">
        <button type="button" className="botao" disabled={!sai || !entra} onClick={substituir}>
          Substituir
        </button>
        {mensagem?.erro && <span className="erro">{mensagem.erro}</span>}
        {mensagem?.ok && <span className="pronto">{mensagem.ok}</span>}
      </div>
    </div>
  );
}
