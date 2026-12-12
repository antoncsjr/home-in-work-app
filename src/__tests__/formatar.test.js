// Testes das contas e formatos do app (rodar: npm test).
// Dinheiro é o que mais importa acertar: a prévia de quanto o profissional
// recebe precisa bater com a regra da API, e o preço digitado precisa virar
// exatamente o valor que a pessoa quis dizer.
import {
  calcularRecebimento, contar, formatarDistancia, formatarNota, formatarPreco, iniciais, lerPreco, textoTaxa,
} from '../formatar';

describe('calcularRecebimento', () => {
  it('desconta a taxa em centavos, sem erro de arredondamento', () => {
    expect(calcularRecebimento('120.00', 10)).toEqual({ taxa: 12, recebe: 108 });
    expect(calcularRecebimento('0.30', 10)).toEqual({ taxa: 0.03, recebe: 0.27 });
  });

  it('respeita a taxa mínima, mas nunca passa do preço', () => {
    expect(calcularRecebimento('20.00', 5, '3.00')).toEqual({ taxa: 3, recebe: 17 });
    expect(calcularRecebimento('2.00', 5, '3.00')).toEqual({ taxa: 2, recebe: 0 });
  });

  it('sem taxa (0%), o mínimo não se aplica', () => {
    expect(calcularRecebimento('50.00', 0, '3.00')).toEqual({ taxa: 0, recebe: 50 });
  });
});

describe('lerPreco', () => {
  it.each([
    ['120', '120.00'],
    ['1.500,50', '1500.50'],
    ['R$ 89,9', '89.90'],
    ['1500.5', '1500.50'],
  ])('"%s" vira "%s"', (digitado, esperado) => {
    expect(lerPreco(digitado)).toBe(esperado);
  });

  it.each(['', 'abc', '0', '-5', '10,999'])('"%s" não é preço válido', (digitado) => {
    expect(lerPreco(digitado)).toBeNull();
  });
});

describe('formatos', () => {
  it('preço com milhar e centavos', () => {
    expect(formatarPreco('1500.5')).toBe('R$ 1.500,50');
    expect(formatarPreco(0)).toBe('R$ 0,00');
  });

  it('plural certo', () => {
    expect(contar(1, 'avaliação', 'avaliações')).toBe('1 avaliação');
    expect(contar(0, 'avaliação', 'avaliações')).toBe('0 avaliações');
  });

  it('distância aproximada (nunca exata demais)', () => {
    expect(formatarDistancia(0.4)).toBe('a menos de 1 km');
    expect(formatarDistancia(3.24)).toBe('a 3,2 km');
  });

  it('nota com vírgula, e "Novo" sem avaliações', () => {
    expect(formatarNota(4)).toBe('4,0');
    expect(formatarNota(null)).toBe('Novo');
  });

  it('iniciais do nome', () => {
    expect(iniciais('João  Silva Souza')).toBe('JS');
  });

  it('taxa mostra só a porcentagem de hoje, sem falar de aumento', () => {
    expect(textoTaxa({ percentual: '3.5', minimo: '2.50' })).toMatch(/^Taxa do Home In Work: 3,5% \(mínimo R\$\s2,50\)\.$/);
    const comData = textoTaxa({ percentual: '3.5', minimo: '0', lancamento_ate: '2027-03-31', percentual_depois: '5' });
    expect(comData).toBe('Taxa do Home In Work: 3,5%.');
  });
});
