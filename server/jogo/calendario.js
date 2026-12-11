// Calendário de uma divisão: todos contra todos a duas voltas (método do círculo).

/** @returns {Array<Array<[casaId, foraId]>>} uma lista de jogos por jornada */
export function criarCalendario(idsEquipas) {
  const ids = [...idsEquipas];
  if (ids.length % 2) ids.push(null); // folga
  const n = ids.length;
  const primeiraVolta = [];

  for (let ronda = 0; ronda < n - 1; ronda++) {
    const jogos = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ids[i];
      const b = ids[n - 1 - i];
      if (a === null || b === null) continue;
      // alterna quem joga em casa para ninguém ficar sempre em casa
      jogos.push(ronda % 2 === 0 ? [a, b] : [b, a]);
    }
    primeiraVolta.push(jogos);
    ids.splice(1, 0, ids.pop()); // roda todos menos o primeiro
  }

  const segundaVolta = primeiraVolta.map((jogos) => jogos.map(([casa, fora]) => [fora, casa]));
  return [...primeiraVolta, ...segundaVolta];
}
