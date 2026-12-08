// Funções pequenas para mostrar valores do jeito brasileiro.

// "120.00" (como a API manda) -> "R$ 120,00"
// Quanto o prestador recebe de um preço, com a taxa do app. Conta em CENTAVOS
// inteiros (sem vírgula) para o JavaScript não errar no arredondamento.
// É só uma prévia: o valor oficial é calculado pela API em cada pedido.
// minimo: a taxa nunca fica abaixo dele (nem acima do preço), a mesma regra da API.
export function calcularRecebimento(preco, percentual, minimo = 0) {
  const centavos = Math.round(Number(preco) * 100);
  let taxa = Math.round((centavos * Number(percentual)) / 100);
  if (Number(percentual) > 0) {
    taxa = Math.min(Math.max(taxa, Math.round(Number(minimo) * 100)), centavos);
  }
  return { taxa: taxa / 100, recebe: (centavos - taxa) / 100 };
}

// Plural certo: contar(1, 'avaliação', 'avaliações') -> "1 avaliação"; contar(3, ...) -> "3 avaliações"
export function contar(numero, singular, plural) {
  return `${numero} ${numero === 1 ? singular : plural}`;
}

// 3.2 -> "a 3,2 km"; 0.4 -> "a menos de 1 km" (a localização é aproximada: não dá para ser mais exato)
export function formatarDistancia(km) {
  if (km < 1) return 'a menos de 1 km';
  return `a ${String(Math.round(km * 10) / 10).replace('.', ',')} km`;
}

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
  // O valor do anúncio é só uma referência: o preço sai do orçamento de cada pedido
  sob_orcamento: 'sob orçamento',
};

// "1.500,50" ou "1500.5" -> "1500.50". Devolve null se não for um preço válido.
// Por que texto e não número? Dinheiro em número "quebrado" do JavaScript pode virar
// 0.30000000000000004; mandando texto, a API guarda o valor exato (Decimal).
export function lerPreco(texto) {
  let limpo = texto.replace(/\s|R\$/g, '');
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.'); // jeito brasileiro
  if (!/^\d+(\.\d{1,2})?$/.test(limpo) || Number(limpo) <= 0) return null;
  return Number(limpo).toFixed(2);
}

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

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Date -> "seg, 15 de jan às 14h"
export function formatarDataHora(data) {
  const d = data instanceof Date ? data : new Date(data);
  const minutos = d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : '';
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} às ${d.getHours()}h${minutos}`;
}

// Date -> "2027-01-15T14:00:00", o formato que a API espera (hora local, sem fuso).
// Montamos à mão porque toISOString() converteria para o horário de Londres (UTC).
export function paraFormatoDaApi(data) {
  const doisDigitos = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`
    + `T${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}:00`;
}

// Datas que o BANCO gera sozinho (ex.: quando a foto foi enviada) vêm em UTC,
// mas sem o "Z" no fim. Sem o Z, o celular acharia que é horário local e erraria
// em 3 horas (no horário de Brasília). Então colocamos o Z quando ele falta.
export function dataDaApi(texto) {
  const temFuso = /[zZ]|[+-]\d\d:?\d\d$/.test(texto);
  return new Date(temFuso ? texto : `${texto}Z`);
}

// Date -> "agora", "há 5 min", "há 3 h", "há 2 dias", "15 de jan"
export function tempoAtras(data) {
  const minutos = Math.floor((Date.now() - data.getTime()) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return dias === 1 ? 'ontem' : `há ${dias} dias`;
  return `${data.getDate()} de ${MESES[data.getMonth()]}`;
}

// Horário da mensagem do chat: hoje -> "14:05"; outro dia -> "15/01 14:05"
export function horaDaMensagem(data) {
  const doisDigitos = (n) => String(n).padStart(2, '0');
  const hora = `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
  const hoje = new Date();
  const ehHoje = data.toDateString() === hoje.toDateString();
  return ehHoje ? hora : `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)} ${hora}`;
}

// Telefone enquanto a pessoa digita: "81999990000" -> "(81) 99999-0000".
// Fixo (10 dígitos) -> "(81) 3333-0000". Aceita no máximo 11 dígitos (DDD + número).
export function formatarTelefone(texto) {
  const d = soDigitosDoTelefone(texto);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  const corte = d.length === 11 ? 5 : 4; // celular tem 9 dígitos depois do DDD
  if (resto.length <= corte) return `(${ddd}) ${resto}`;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

// Só os números (é assim que mandamos para a API; ela confere de novo)
// Se vier com o código do Brasil (+55), como no preenchimento automático do
// iPhone, tiramos o 55: DDD + número têm no máximo 11 dígitos.
export function soDigitosDoTelefone(texto) {
  let digitos = String(texto ?? '').replace(/\D/g, '');
  if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2);
  return digitos.slice(0, 11);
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

// "2027-03-31" -> "31/03/2027" (data sem hora, como a API manda)
export function formatarDataCurta(texto) {
  const [ano, mes, dia] = texto.split('-');
  return `${dia}/${mes}/${ano}`;
}

// 3.5 -> "3,5"
function porcento(valor) {
  return `${String(Number(valor)).replace('.', ',')}%`;
}

// Frase da taxa para mostrar ao profissional. No lançamento a API manda também
// "lancamento_ate" e "percentual_depois": avisamos a data para ninguém ser pego de surpresa.
export function textoTaxa(taxa) {
  const minimo = Number(taxa.minimo) > 0 ? ` (mínimo ${formatarPreco(taxa.minimo)})` : '';
  if (taxa.lancamento_ate) {
    return `Taxa de lançamento: ${porcento(taxa.percentual)}${minimo} até ${formatarDataCurta(taxa.lancamento_ate)}`
      + `; depois, ${porcento(taxa.percentual_depois)}.`;
  }
  return `Taxa do Home In Work: ${porcento(taxa.percentual)}${minimo}.`;
}
