import { useState } from 'react';

function ordenar(divisao) {
  return [...divisao.equipas].sort((a, b) => {
    const x = divisao.classificacao[a];
    const y = divisao.classificacao[b];
    return y.p - x.p || y.gm - y.gs - (x.gm - x.gs) || y.gm - x.gm;
  });
}

export default function Classificacao({ jogo, minhaDivisao, minhaEquipa }) {
  const [indice, setIndice] = useState(minhaDivisao ?? 0);
  const divisao = jogo.divisoes[indice];
  const ultima = indice === jogo.divisoes.length - 1;

  return (
    <div className="painel">
      <div className="cabecalho-painel">
        <h3>{divisao.nome}</h3>
        <select value={indice} onChange={(e) => setIndice(Number(e.target.value))}>
          {jogo.divisoes.map((d, i) => (
            <option key={d.nome} value={i}>
              {d.nome}
            </option>
          ))}
        </select>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Equipa</th>
            <th className="n">J</th>
            <th className="n">V</th>
            <th className="n">E</th>
            <th className="n">D</th>
            <th className="n">GM</th>
            <th className="n">GS</th>
            <th className="n">DG</th>
            <th className="n">P</th>
          </tr>
        </thead>
        <tbody>
          {ordenar(divisao).map((id, i, lista) => {
            const l = divisao.classificacao[id];
            const sobe = indice > 0 && i < 2;
            const desce = !ultima && i >= lista.length - 2;
            return (
              <tr key={id} className={`${id === minhaEquipa ? 'sel' : ''} ${sobe ? 'sobe' : ''} ${desce ? 'desce' : ''}`}>
                <td>{i + 1}</td>
                <td>{jogo.equipas[id].curto}</td>
                <td className="n">{l.j}</td>
                <td className="n">{l.v}</td>
                <td className="n">{l.e}</td>
                <td className="n">{l.d}</td>
                <td className="n">{l.gm}</td>
                <td className="n">{l.gs}</td>
                <td className="n">{l.gm - l.gs}</td>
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
