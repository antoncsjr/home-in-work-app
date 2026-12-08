// Gera os ícones e a tela de abertura com a marca Home In Work (azul-marinho, dourado e creme).
//
// Por que um script e não imagens feitas à mão? Porque assim todos os tamanhos
// saem iguais, e mudar a cor ou o desenho é mudar um número aqui e rodar de novo:
//
//     node scripts/gerar-icones.js
//
// O desenho ("ferramentas sob o telhado"): o telhado com chaminé e uma janelinha
// de 4 vidros e, embaixo dele, um martelo, uma chave de fenda, uma chave inglesa
// e um rolo de pintura, apoiados numa linha dourada. É a casa (home) cheia de
// trabalho (work).
//
// Cada parte é desenhada com "distância até a forma" (cada pixel pergunta "quão
// perto estou desta forma?"), o que deixa as bordas suaves, sem serrilhado.
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const AZUL = [0x1e, 0x2b, 0x3c];
const DOURADO = [0xc9, 0xa3, 0x5a];
const CREME = [0xf5, 0xf1, 0xe8];
const BRANCO = [0xff, 0xff, 0xff];

// ---------- Formas básicas ----------
// Todas em coordenadas de 0 a 100 (o centro do ícone é 50, 50).
// Cada uma devolve a distância do ponto até a borda: negativa = dentro.

// Retângulo de cantos arredondados: canto superior esquerdo (x, y), largura, altura, raio
function retangulo(px, py, x, y, largura, altura, raio = 0) {
  const meioX = largura / 2;
  const meioY = altura / 2;
  const qx = Math.abs(px - (x + meioX)) - meioX + raio;
  const qy = Math.abs(py - (y + meioY)) - meioY + raio;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - raio;
}

function circulo(px, py, cx, cy, raio) {
  return Math.hypot(px - cx, py - cy) - raio;
}

// Linha grossa (com pontas arredondadas) passando pelos pontos [[x, y], ...]
function linha(px, py, pontos, grossura) {
  let menor = Infinity;
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const [ax, ay] = pontos[i];
    const [bx, by] = pontos[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    menor = Math.min(menor, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return menor - grossura / 2;
}

// ---------- A marca ----------
const TELHADO = [[13, 50], [50, 19], [87, 50]];

// Distância "assinada" até a reta do lado direito do telhado: positiva ACIMA dela.
// Serve para cortar a chaminé exatamente no telhado (sem aparecer dentro da casa).
function acimaDoTelhado(px, py) {
  const [[ax, ay], [bx, by]] = [TELHADO[1], TELHADO[2]];
  return ((px - ax) * (by - ay) - (py - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay);
}

// As partes, na ordem em que são pintadas (a de baixo primeiro).
// cor: 'creme', 'dourado' ou 'recorte' (apaga o que já foi pintado: o "dente" da chave inglesa).
const PARTES = [
  // Chaminé: um retângulo cortado pela linha do telhado
  { cor: 'creme', forma: (x, y) => Math.max(retangulo(x, y, 64, 25, 7, 16), -acimaDoTelhado(x, y)) },
  { cor: 'creme', forma: (x, y) => linha(x, y, TELHADO, 4.5) },
  // Janela de 4 vidros
  {
    cor: 'creme',
    forma: (x, y) => Math.min(
      retangulo(x, y, 45.5, 30, 4, 4), retangulo(x, y, 50.5, 30, 4, 4),
      retangulo(x, y, 45.5, 35, 4, 4), retangulo(x, y, 50.5, 35, 4, 4),
    ),
  },
  // Martelo: cabo creme, cabeça dourada
  { cor: 'creme', forma: (x, y) => retangulo(x, y, 27.5, 51, 3.5, 27, 1.5) },
  { cor: 'dourado', forma: (x, y) => retangulo(x, y, 21, 48, 17, 6) },
  // Chave de fenda: cabo dourado, haste creme
  { cor: 'dourado', forma: (x, y) => retangulo(x, y, 39.5, 49, 5, 13, 2.2) },
  { cor: 'creme', forma: (x, y) => linha(x, y, [[42, 62], [42, 77]], 2.2) },
  // Chave inglesa: cabeça redonda com um dente aberto em cima, e o cabo
  { cor: 'creme', forma: (x, y) => circulo(x, y, 56, 53, 6) },
  { cor: 'recorte', forma: (x, y) => retangulo(x, y, 54, 45, 4, 7) },
  { cor: 'creme', forma: (x, y) => retangulo(x, y, 54, 56, 4, 22, 2) },
  // Rolo de pintura: rolo dourado, braço e cabo creme
  { cor: 'dourado', forma: (x, y) => retangulo(x, y, 63, 48, 14, 6, 2) },
  { cor: 'creme', forma: (x, y) => linha(x, y, [[77, 51], [80, 51], [80, 59], [71, 59], [71, 64]], 2) },
  { cor: 'creme', forma: (x, y) => retangulo(x, y, 69, 63, 4, 15, 2) },
  // A linha dourada onde as ferramentas se apoiam
  { cor: 'dourado', forma: (x, y) => linha(x, y, [[18, 80.5], [82, 80.5]], 2) },
];

// Desenha um PNG quadrado.
//  tamanho: lado em pixels
//  fundo: [r,g,b] ou null (transparente)
//  escala: quanto da imagem a marca ocupa (1 = toda; o Android precisa de margem)
//  cores: qual cor usar para 'creme' e 'dourado' (o ícone monocromático usa branco nas duas)
//  marca: false = só o fundo (o fundo do ícone do Android)
function desenhar({
  tamanho, fundo, escala = 1, cores = { creme: CREME, dourado: DOURADO }, marca = true,
}) {
  const png = new PNG({ width: tamanho, height: tamanho });
  const pixel = 100 / (tamanho * escala); // o tamanho de 1 pixel em coordenadas da marca
  for (let py = 0; py < tamanho; py += 1) {
    for (let px = 0; px < tamanho; px += 1) {
      // Centro do pixel, levado para as coordenadas da marca (0 a 100)
      const x = (((px + 0.5) / tamanho - 0.5) / escala + 0.5) * 100;
      const y = (((py + 0.5) / tamanho - 0.5) / escala + 0.5) * 100;

      let cor = fundo ? [...fundo] : [0, 0, 0];
      let alfa = fundo ? 1 : 0;
      for (const parte of marca ? PARTES : []) {
        // Cobertura de 0 a 1: borda suave de 1 pixel
        const cobertura = Math.max(0, Math.min(1, 0.5 - parte.forma(x, y) / pixel));
        if (cobertura === 0) continue;
        if (parte.cor === 'recorte') {
          if (fundo) {
            // Com fundo, "apagar" é pintar com a cor do fundo
            cor = cor.map((c, i) => fundo[i] * cobertura + c * (1 - cobertura));
          } else {
            alfa *= 1 - cobertura; // sem fundo, fica transparente de verdade
          }
          continue;
        }
        const corDaParte = cores[parte.cor];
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
const SO_BRANCO = { creme: BRANCO, dourado: BRANCO };
const arquivos = {
  // iPhone: fundo azul cheio (o iOS não aceita transparência no ícone)
  'icon.png': { tamanho: 1024, fundo: AZUL, escala: 1 },
  // Abertura: só a marca; o fundo azul vem do app.json (backgroundColor)
  'splash-icon.png': { tamanho: 1024, fundo: null, escala: 1 },
  // Android: o sistema recorta o ícone em círculo/gota; a marca fica no meio (zona segura)
  'android-icon-foreground.png': { tamanho: 1024, fundo: null, escala: 0.62 },
  'android-icon-background.png': { tamanho: 1024, fundo: AZUL, marca: false },
  'android-icon-monochrome.png': { tamanho: 1024, fundo: null, escala: 0.62, cores: SO_BRANCO },
  'favicon.png': { tamanho: 48, fundo: AZUL, escala: 1 },
};

for (const [nome, opcoes] of Object.entries(arquivos)) {
  fs.writeFileSync(path.join(PASTA, nome), desenhar(opcoes));
  console.log(`ok: assets/${nome}`);
}
