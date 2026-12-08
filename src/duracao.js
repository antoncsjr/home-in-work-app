// Duração de um trabalho (em minutos), usada no anúncio e no pedido.
// A agenda usa a duração para não marcar dois clientes no mesmo horário
// quando o trabalho é longo. null = "a combinar" com o cliente.

// As opções que o profissional escolhe no anúncio
export const DURACOES = [
  { valor: 60, texto: '1 hora' },
  { valor: 120, texto: '2 horas' },
  { valor: 180, texto: '3 horas' },
  { valor: 240, texto: 'Meio período' },
  { valor: 480, texto: 'Dia inteiro' },
  { valor: null, texto: 'A combinar' },
];

// As opções do profissional ao propor outro horário ou estender o tempo:
// de meia em meia hora, de 30 minutos até 12 horas
export const DURACOES_PROPOSTA = Array.from({ length: 24 }, (_, i) => (i + 1) * 30);

// 90 -> "1h30", 240 -> "4h (meio período)", null -> "A combinar"
export function textoDuracao(minutos) {
  if (minutos === null || minutos === undefined) return 'A combinar';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  let texto;
  if (horas === 0) texto = `${resto} min`;
  else texto = resto ? `${horas}h${String(resto).padStart(2, '0')}` : `${horas}h`;
  if (minutos === 240) return `${texto} (meio período)`;
  if (minutos === 480) return `${texto} (dia inteiro)`;
  return texto;
}

// Quando termina: começo (Date) + duração. Só para mostrar ("até 17h"),
// sem contar a pausa do profissional (essa conta é da API).
export function textoAte(comeco, minutos) {
  if (!minutos) return '';
  const fim = new Date(comeco.getTime() + minutos * 60 * 1000);
  const m = fim.getMinutes();
  return `até ${fim.getHours()}h${m ? String(m).padStart(2, '0') : ''}`;
}
