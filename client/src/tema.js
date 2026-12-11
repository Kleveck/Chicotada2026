// Tema "Estádio": as cores do ambiente vêm da equipa do treinador.
// A partir das duas cores do clube (fundo/texto, como no Elifoot) calcula
// as variáveis CSS usadas em index.css.

const CORES_NEUTRAS = { fundo: '#2E7D32', texto: '#FFFFFF' }; // relvado, antes de escolher equipa

const hexParaRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbParaHex = (c) =>
  '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

function luminancia(h) {
  const [r, g, b] = hexParaRgb(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function saturacao(h) {
  const c = hexParaRgb(h);
  return (Math.max(...c) - Math.min(...c)) / 255;
}

function misturar(h, alvo, t) {
  const a = hexParaRgb(alvo);
  return rgbParaHex(hexParaRgb(h).map((v, i) => v + (a[i] - v) * t));
}

const contraste = (h) => (luminancia(h) > 0.4 ? '#111111' : '#ffffff');

function clarear(h, minimo) {
  let c = h;
  for (let t = 0.1; luminancia(c) < minimo && t <= 1; t += 0.1) c = misturar(h, '#ffffff', t);
  return c;
}

function escurecer(h, maximo) {
  let c = h;
  for (let t = 0.1; luminancia(c) > maximo && t <= 1; t += 0.1) c = misturar(h, '#000000', t);
  return c;
}

/** Cores ao acaso para os ecrãs fora do jogo (mudam sempre que se volta a eles) */
export function coresAleatorias() {
  const hsl = (h, s, l) => {
    const f = (n) => {
      const k = (n + h / 30) % 12;
      return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return rgbParaHex([f(0), f(8), f(4)].map((v) => v * 255));
  };
  const h = Math.floor(Math.random() * 360);
  return { fundo: hsl(h, 0.65, 0.38), texto: hsl((h + 180) % 360, 0.25, 0.95) };
}

export function aplicarCores(cores = CORES_NEUTRAS) {
  // O acento é a cor mais viva do clube; equipas a preto e branco ficam em tons neutros
  const acento = saturacao(cores.texto) > saturacao(cores.fundo) + 0.2 ? cores.texto : cores.fundo;
  const led = clarear(acento, 0.3);
  const s = document.documentElement.style;
  s.setProperty('--acento', acento);
  s.setProperty('--acento-contra', contraste(acento));
  s.setProperty('--led', led);
  s.setProperty('--led-contra', contraste(led));
  s.setProperty('--acento-escuro', escurecer(acento, 0.12));
  s.setProperty('--camisola-fundo', cores.fundo);
  s.setProperty('--camisola-texto', cores.texto);
}

// ---------- Modo escuro ----------
// A escolha é de cada jogador, por isso fica no browser dele

export function lerModo() {
  try {
    return localStorage.getItem('chicotada-modo') === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

export function aplicarModo(modo) {
  document.documentElement.dataset.modo = modo;
  try {
    localStorage.setItem('chicotada-modo', modo);
  } catch {
    // sem localStorage (janela privada, etc.): o modo dura só esta sessão
  }
}
