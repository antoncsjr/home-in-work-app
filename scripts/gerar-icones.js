// Gera os ícones e a tela de abertura com a marca Home In Work (azul-marinho e dourado).
//
// Por que um script e não imagens feitas à mão? Porque assim todos os tamanhos
// saem iguais, e mudar a cor ou o desenho é mudar um número aqui e rodar de novo:
//
//     node scripts/gerar-icones.js
//
// O desenho: o telhado de uma casa (dourado), as paredes e a porta. Tudo
// desenhado com "distância até a forma" (cada pixel pergunta "quão perto estou
// da linha?"), o que deixa as bordas suaves, sem serrilhado.
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const AZUL = [0x1e, 0x2b, 0x3c];
const DOURADO = [0xc9, 0xa3, 0x5a];
const BRANCO = [0xff, 0xff, 0xff];

// Distância de um ponto (px, py) até o segmento de reta A-B
function distanciaAoSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// A marca, em coordenadas de 0 a 1 (o centro é 0.5, 0.5).
// Devolve a distância até a forma mais próxima (negativa = dentro).
function distanciaAMarca(x, y) {
  const GROSSURA_TELHADO = 0.035;
  const GROSSURA_PAREDE = 0.028;
  const telhado = Math.min(
    distanciaAoSegmento(x, y, 0.2, 0.5, 0.5, 0.22),
    distanciaAoSegmento(x, y, 0.5, 0.22, 0.8, 0.5),
  ) - GROSSURA_TELHADO;
  const paredes = Math.min(
    distanciaAoSegmento(x, y, 0.3, 0.5, 0.3, 0.78),
    distanciaAoSegmento(x, y, 0.3, 0.78, 0.7, 0.78),
    distanciaAoSegmento(x, y, 0.7, 0.78, 0.7, 0.5),
  ) - GROSSURA_PAREDE;
  // Porta: um retângulo cheio, com o topo arredondado
  const porta = Math.min(
    Math.max(Math.abs(x - 0.5) - 0.06, Math.abs(y - 0.7) - 0.08),
    Math.hypot(x - 0.5, y - 0.62) - 0.06,
  );
  return { telhado, resto: Math.min(paredes, porta) };
}

// Desenha um PNG quadrado.
//  tamanho: lado em pixels
//  fundo: [r,g,b] ou null (transparente)
//  escala: quanto da imagem a marca ocupa (1 = toda; o Android precisa de margem)
//  corTelhado / corResto: as cores das partes
//  marca: false = só o fundo (o fundo do ícone do Android)
function desenhar({
  tamanho, fundo, escala = 1, corTelhado = DOURADO, corResto = DOURADO, marca = true,
}) {
  const png = new PNG({ width: tamanho, height: tamanho });
  const pixel = 1 / (tamanho * escala); // o tamanho de 1 pixel em coordenadas da marca
  for (let py = 0; py < tamanho; py += 1) {
    for (let px = 0; px < tamanho; px += 1) {
      // Centro do pixel, levado para as coordenadas da marca
      const x = ((px + 0.5) / tamanho - 0.5) / escala + 0.5;
      const y = ((py + 0.5) / tamanho - 0.5) / escala + 0.5;
      const { telhado, resto } = marca ? distanciaAMarca(x, y) : { telhado: 1, resto: 1 };
      // Cobertura de 0 a 1: borda suave de 1 pixel
      const cobreTelhado = Math.max(0, Math.min(1, 0.5 - telhado / pixel));
      const cobreResto = Math.max(0, Math.min(1, 0.5 - resto / pixel));

      let cor = fundo ? [...fundo] : [0, 0, 0];
      let alfa = fundo ? 1 : 0;
      for (const [cobertura, corDaParte] of [[cobreResto, corResto], [cobreTelhado, corTelhado]]) {
        if (cobertura === 0) continue;
        // Mistura "por cima" (como camadas no editor de imagem)
        const novoAlfa = cobertura + alfa * (1 - cobertura);
        cor = cor.map((c, i) => (corDaParte[i] * cobertura + c * alfa * (1 - cobertura)) / novoAlfa);
        alfa = novoAlfa;
      }
      const i = (py * tamanho + px) * 4;
      png.data[i] = Math.round(cor[0]);
      png.data[i + 1] = Math.round(cor[1]);
      png.data[i + 2] = Math.round(cor[2]);
      png.data[i + 3] = Math.round(alfa * 255);
    }
  }
  return PNG.sync.write(png);
}

const PASTA = path.join(__dirname, '..', 'assets');
const arquivos = {
  // iPhone: fundo azul cheio (o iOS não aceita transparência no ícone)
  'icon.png': { tamanho: 1024, fundo: AZUL, escala: 0.95 },
  // Abertura: só a marca; o fundo azul vem do app.json (backgroundColor)
  'splash-icon.png': { tamanho: 1024, fundo: null, escala: 1 },
  // Android: o sistema recorta o ícone em círculo/gota; a marca fica no meio (zona segura)
  'android-icon-foreground.png': { tamanho: 1024, fundo: null, escala: 0.62 },
  'android-icon-background.png': { tamanho: 1024, fundo: AZUL, marca: false },
  'android-icon-monochrome.png': {
    tamanho: 1024, fundo: null, escala: 0.62, corTelhado: BRANCO, corResto: BRANCO,
  },
  'favicon.png': { tamanho: 48, fundo: AZUL, escala: 0.95 },
};

for (const [nome, opcoes] of Object.entries(arquivos)) {
  fs.writeFileSync(path.join(PASTA, nome), desenhar(opcoes));
  console.log(`ok: assets/${nome}`);
}
