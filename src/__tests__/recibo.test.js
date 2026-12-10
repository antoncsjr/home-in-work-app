// Recibo: o app pede o HTML à API, vira PDF no celular e abre o "Compartilhar"
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { compartilharRecibo } from '../recibo';

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => ({ uri: 'file:///recibo.pdf' })),
  printAsync: jest.fn(async () => {}),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

beforeEach(() => jest.clearAllMocks());

test('pede o recibo como texto, gera o PDF e compartilha', async () => {
  const chamarLogado = jest.fn(async () => '<h1>Recibo</h1>');
  await compartilharRecibo(chamarLogado, 7);
  expect(chamarLogado).toHaveBeenCalledWith('/pedidos/7/recibo', { formato: 'texto' });
  expect(Print.printToFileAsync).toHaveBeenCalledWith({ html: '<h1>Recibo</h1>' });
  expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///recibo.pdf', expect.objectContaining({ mimeType: 'application/pdf' }));
});

test('sem "Compartilhar" no aparelho, abre a tela de imprimir', async () => {
  Sharing.isAvailableAsync.mockResolvedValueOnce(false);
  await compartilharRecibo(jest.fn(async () => '<p>x</p>'), 1);
  expect(Print.printAsync).toHaveBeenCalledWith({ html: '<p>x</p>' });
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
});

test('erro da API chega para a tela mostrar', async () => {
  const chamarLogado = jest.fn(async () => { throw new Error('O recibo fica pronto quando...'); });
  await expect(compartilharRecibo(chamarLogado, 1)).rejects.toThrow('O recibo fica pronto');
  expect(Print.printToFileAsync).not.toHaveBeenCalled();
});
