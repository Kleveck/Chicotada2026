import { useEffect, useState } from 'react';

// Avisos breves no canto do ecrã (golos, limites do mercado). Qualquer parte da aplicação chama notificar().
const ouvintes = new Set();
let proximoId = 1;
const DURACAO_MS = 5000;
const MAXIMO = 5;

/** tipo: 'golo' | 'meu-golo' | 'sofrido' | 'erro' | 'info' */
export function notificar(texto, tipo = 'info') {
  const aviso = { id: proximoId++, texto, tipo };
  for (const f of ouvintes) f(aviso);
}

export default function Notificacoes() {
  const [avisos, setAvisos] = useState([]);

  useEffect(() => {
    const ouvir = (aviso) => {
      setAvisos((lista) => [...lista, aviso].slice(-MAXIMO));
      setTimeout(() => setAvisos((lista) => lista.filter((a) => a.id !== aviso.id)), DURACAO_MS);
    };
    ouvintes.add(ouvir);
    return () => ouvintes.delete(ouvir);
  }, []);

  return (
    <div className="notificacoes" aria-live="polite">
      {avisos.map((a) => (
        <button
          key={a.id}
          type="button"
          className={`notificacao notificacao-${a.tipo}`}
          onClick={() => setAvisos((lista) => lista.filter((x) => x.id !== a.id))}
        >
          {a.texto}
        </button>
      ))}
    </div>
  );
}
