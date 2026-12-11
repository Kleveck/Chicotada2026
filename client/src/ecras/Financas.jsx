import { useState } from 'react';
import { socket } from '../socket.js';
import { dinheiro, numero } from '../formato.js';

const RECEITAS = [
  ['bilhetes', 'Bilhetes'],
  ['vendidos', 'Jogadores vendidos'],
  ['premios', 'Prémios'],
];
const DESPESAS = [
  ['salarios', 'Salários'],
  ['comprados', 'Jogadores comprados'],
  ['bancadas', 'Bancadas'],
  ['juros', 'Juros'],
];
const LUGARES_POR_BANCADA = 5000;
const MAX_BANCADAS = 24;

// Mesmas fórmulas do servidor (server/jogo/regras.js), só para mostrar valores
const mediaForca = (e) => Math.round(e.jogadores.reduce((s, j) => s + j.forca, 0) / Math.max(e.jogadores.length, 1));
function emprestimoMaximo(e, jogo) {
  const passo = jogo.moeda.passoEmprestimo;
  const bruto = mediaForca(e) * e.moral * jogo.inflacao * jogo.moeda.multiplicador * 20000;
  return Math.max(Math.floor(bruto / passo) * passo, passo);
}
function precoBancada(bancadas, jogo) {
  const t = bancadas >= 14 ? 3 : bancadas >= 6 ? 2 : 1;
  const bruto = 35000 * jogo.moeda.multiplicador * jogo.inflacao * Math.sqrt(t);
  return Math.max(Math.round(bruto / 50000) * 50000, 50000);
}

function Balanco({ equipa }) {
  const contas = [equipa.contas.atual, equipa.contas.anterior, equipa.contas.haDuas];
  const total = (c, linhas) => linhas.reduce((s, [k]) => s + c[k], 0);
  const linha = ([k, nome]) => (
    <tr key={k}>
      <td>{nome}</td>
      {contas.map((c, i) => (
        <td key={i} className="n">
          {dinheiro(c[k])}
        </td>
      ))}
    </tr>
  );
  const totais = (nome, linhas) => (
    <tr>
      <td>
        <b>{nome}</b>
      </td>
      {contas.map((c, i) => (
        <td key={i} className="n">
          <b>{dinheiro(total(c, linhas))}</b>
        </td>
      ))}
    </tr>
  );

  return (
    <div className="painel">
      <h3>Balanço</h3>
      <table>
        <thead>
          <tr>
            <th></th>
            <th className="n">Esta época</th>
            <th className="n">Época anterior</th>
            <th className="n">Há duas épocas</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th colSpan={4}>Receitas</th>
          </tr>
          {RECEITAS.map(linha)}
          {totais('Total de receitas', RECEITAS)}
          <tr>
            <th colSpan={4}>Despesas</th>
          </tr>
          {DESPESAS.map(linha)}
          {totais('Total de despesas', DESPESAS)}
        </tbody>
      </table>
    </div>
  );
}

// Finanças como no Elifoot: dinheiro, empréstimo, estádio e balanço das últimas 3 épocas
export default function Financas({ jogo, equipa }) {
  const [mensagem, setMensagem] = useState(null);
  const intervalo = jogo.fase === 'intervalo';
  const enviar = (evento, ok) =>
    socket.emit(evento, {}, (r) => setMensagem(r?.erro ? { erro: r.erro } : { ok }));

  const passo = jogo.moeda.passoEmprestimo;
  const maximo = emprestimoMaximo(equipa, jogo);
  const juros = Math.round(equipa.divida * 0.05);
  const bancada = precoBancada(equipa.estadio, jogo);
  const salariosPorJogo = equipa.jogadores.reduce((s, j) => s + j.salario, 0);

  return (
    <div className="lateral">
      <div className="painel">
        <h3>Finanças</h3>
        <p>
          Dinheiro em caixa: <b>{dinheiro(equipa.caixa)}</b>
          <br />
          Salários por jogo: {dinheiro(salariosPorJogo)}
          <br />
          Preço dos bilhetes no último jogo em casa: {equipa.precoBilhete ? dinheiro(equipa.precoBilhete) : '—'}
          <span className="suave"> (definido pelo jogo, como no Elifoot)</span>
        </p>
        {intervalo && <p className="suave">Ao intervalo não se pode mexer nas finanças.</p>}
        {mensagem?.erro && <p className="erro">{mensagem.erro}</p>}
        {mensagem?.ok && <p className="pronto">{mensagem.ok}</p>}
      </div>

      <div className="painel">
        <h3>Empréstimo</h3>
        <p>
          Capital em dívida: <b>{dinheiro(equipa.divida)}</b>
          <br />
          Juro a pagar: {dinheiro(juros)} por jogo
          <br />
          Máximo que o banco empresta neste momento: {dinheiro(maximo)}
        </p>
        <p className="suave">
          Os juros são de 5% do capital em dívida por cada jogo efectuado. O montante máximo depende da confiança que o
          banco tem em ti: da força do plantel e da moral da equipa.
        </p>
        <div className="acoes">
          <button
            type="button"
            className="botao"
            disabled={intervalo || equipa.divida + passo > maximo}
            onClick={() => enviar('pedirEmprestimo', `Pediste ${dinheiro(passo)}.`)}
          >
            Pedir {dinheiro(passo)}
          </button>
          <button
            type="button"
            className="botao sec"
            disabled={intervalo || equipa.divida <= 0}
            onClick={() => enviar('pagarEmprestimo', 'Pagaste parte do empréstimo.')}
          >
            Pagar {dinheiro(Math.min(passo, equipa.divida))}
          </button>
        </div>
      </div>

      <div className="painel">
        <h3>Estádio</h3>
        <p>
          Lotação: <b>{numero(equipa.estadio * LUGARES_POR_BANCADA)} lugares</b> ({equipa.estadio}/{MAX_BANCADAS} bancadas)
          <br />
          Ocupação média: {Math.round((equipa.ocupacao ?? 0) * 100)}%
          <br />
          Preço de uma bancada com {numero(LUGARES_POR_BANCADA)} lugares: {dinheiro(bancada)}
        </p>
        <p className="suave">As novas bancadas só estarão disponíveis para o próximo jogo.</p>
        <div className="acoes">
          <button
            type="button"
            className="botao"
            disabled={intervalo || equipa.estadio >= MAX_BANCADAS || equipa.caixa < bancada}
            onClick={() => enviar('construirBancada', 'Bancada construída.')}
          >
            Construir mais {numero(LUGARES_POR_BANCADA)} lugares
          </button>
        </div>
      </div>

      <Balanco equipa={equipa} />
    </div>
  );
}
