// Gerador aleatório do jogo. Por omissão usa Math.random; pode receber uma semente
// para simulações reproduzíveis (testes, depuração).

let gerador = Math.random;

export function definirSemente(semente) {
  // mulberry32
  let a = semente >>> 0;
  gerador = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Número decimal em [0, 1) — o Random do Delphi */
export const random = () => gerador();

/** Inteiro em [0, n) — o Random(n) do Delphi */
export const randomInt = (n) => Math.floor(gerador() * n);

export const escolher = (lista) => lista[randomInt(lista.length)];
