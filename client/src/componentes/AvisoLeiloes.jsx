import { dinheiro } from '../formato.js';

// Depois do jogo: o que aconteceu aos leilões em que o treinador licitou e aos jogadores que pôs à venda
export default function AvisoLeiloes({ jogo, equipa, aoFechar }) {
  const curto = (id) => jogo.equipas[id]?.curto ?? '?';
  const mensagens = [];

  for (const t of jogo.transferencias ?? []) {
    if (t.minhaOferta) {
      if (t.para === equipa.id) {
        mensagens.push({ ok: true, texto: `Compraste ${t.jogador} (${curto(t.de)}) por ${dinheiro(t.valor)}.` });
      } else if (t.para) {
        mensagens.push({
          ok: false,
          texto: `Perdeste o leilão de ${t.jogador}: foi para o ${curto(t.para)} por ${dinheiro(t.valor)} (a tua oferta: ${dinheiro(t.minhaOferta)}).`,
        });
      } else {
        mensagens.push({ ok: false, texto: `O leilão de ${t.jogador} ficou sem vencedor (a tua oferta: ${dinheiro(t.minhaOferta)}).` });
      }
    } else if (t.de === equipa.id) {
      mensagens.push(
        t.para
          ? { ok: true, texto: `Vendeste ${t.jogador} ao ${curto(t.para)} por ${dinheiro(t.valor)}.` }
          : { ok: false, texto: `Ninguém licitou ${t.jogador}: continua no plantel.` }
      );
    }
  }

  if (mensagens.length === 0) return null;

  return (
    <div className="painel aviso-leiloes">
      <div className="cabecalho-painel">
        <h3>Resultado dos leilões</h3>
        <button type="button" className="botao sec" onClick={aoFechar} title="Fechar">
          ✕
        </button>
      </div>
      <ul>
        {mensagens.map((m, i) => (
          <li key={i} className={m.ok ? 'pronto' : 'erro'}>
            {m.texto}
          </li>
        ))}
      </ul>
    </div>
  );
}
