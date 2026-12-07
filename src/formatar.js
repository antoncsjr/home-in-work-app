// Funções pequenas para mostrar valores do jeito brasileiro.

// "120.00" (como a API manda) -> "R$ 120,00"
export function formatarPreco(preco) {
  const [inteiro, centavos] = Number(preco).toFixed(2).split('.');
  // Coloca ponto a cada 3 dígitos: 1500 -> 1.500
  const comMilhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${comMilhar},${centavos}`;
}

const UNIDADES = {
  por_hora: 'por hora',
  por_dia: 'por dia',
  por_servico: 'por serviço',
  por_m2: 'por m²',
};

export function formatarUnidade(unidade) {
  return UNIDADES[unidade] ?? unidade;
}

const PONTOS_FORTES = {
  pontualidade: 'Pontualidade',
  capricho: 'Capricho',
  educacao: 'Educação',
  preco_justo: 'Preço justo',
  limpeza: 'Limpeza',
  comunicacao: 'Comunicação',
  rapidez: 'Rapidez',
};

export function formatarPontoForte(ponto) {
  return PONTOS_FORTES[ponto] ?? ponto;
}

// 4.9 -> "4,9"
export function formatarNota(nota) {
  return nota == null ? 'Novo' : nota.toFixed(1).replace('.', ',');
}

// "João Silva" -> "JS" (aparece no círculo quando não tem foto)
export function iniciais(nome) {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
}
