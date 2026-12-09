import { textoAte, textoDuracao } from '../duracao';

describe('textoDuracao', () => {
  it.each([
    [null, 'A combinar'],
    [30, '30 min'],
    [60, '1h'],
    [90, '1h30'],
    [240, '4h (meio período)'],
    [480, '8h (dia inteiro)'],
  ])('%p minutos -> %s', (minutos, texto) => {
    expect(textoDuracao(minutos)).toBe(texto);
  });
});

describe('textoAte', () => {
  it('soma a duração ao começo', () => {
    expect(textoAte(new Date(2027, 0, 15, 14, 0), 90)).toBe('até 15h30');
    expect(textoAte(new Date(2027, 0, 15, 14, 0), 120)).toBe('até 16h');
  });

  it('sem duração, não mostra nada', () => {
    expect(textoAte(new Date(), null)).toBe('');
  });
});
