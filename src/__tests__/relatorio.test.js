// Relatório do mês: navegação entre meses e geração de PDF / planilha
import { andarMes, compartilharRelatorioPdf, compartilharRelatorioPlanilha, ehMesAtual, mesAtual, nomeDoMes } from '../relatorio';

const arquivos = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: jest.fn().mockImplementation((pasta, nome) => {
    const arquivo = { uri: `${pasta}/${nome}`, exists: false, delete: jest.fn(), create: jest.fn(), write: jest.fn(async () => {}) };
    arquivos.push(arquivo);
    return arquivo;
  }),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn(async () => ({ uri: 'file:///r.pdf' })), printAsync: jest.fn() }));

const Sharing = jest.requireMock('expo-sharing');
const Print = jest.requireMock('expo-print');

beforeEach(() => { jest.clearAllMocks(); arquivos.length = 0; });

test('andar entre meses vira o ano certo', () => {
  expect(andarMes({ ano: 2026, mes: 1 }, -1)).toEqual({ ano: 2025, mes: 12 });
  expect(andarMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 });
  expect(andarMes({ ano: 2026, mes: 6 }, -1)).toEqual({ ano: 2026, mes: 5 });
});

test('nome do mês em português e mês atual', () => {
  expect(nomeDoMes({ ano: 2026, mes: 3 })).toBe('março de 2026');
  const hoje = new Date(2026, 11, 10);
  expect(mesAtual(hoje)).toEqual({ ano: 2026, mes: 12 });
  expect(ehMesAtual({ ano: 2026, mes: 12 }, hoje)).toBe(true);
  expect(ehMesAtual({ ano: 2026, mes: 11 }, hoje)).toBe(false);
});

test('PDF: pede o relatório do mês escolhido e compartilha', async () => {
  const chamarLogado = jest.fn(async () => '<h1>Relatório</h1>');
  await compartilharRelatorioPdf(chamarLogado, { ano: 2026, mes: 11 });
  expect(chamarLogado).toHaveBeenCalledWith('/me/ganhos/relatorio?ano=2026&mes=11', { formato: 'texto' });
  expect(Print.printToFileAsync).toHaveBeenCalledWith({ html: '<h1>Relatório</h1>' });
  expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///r.pdf', expect.objectContaining({ dialogTitle: 'Ganhos de novembro de 2026' }));
});

test('planilha: salva o arquivo com o nome do mês e compartilha como CSV', async () => {
  const chamarLogado = jest.fn(async () => 'a;b\r\n');
  await compartilharRelatorioPlanilha(chamarLogado, { ano: 2026, mes: 3 });
  expect(chamarLogado).toHaveBeenCalledWith('/me/ganhos/relatorio.csv?ano=2026&mes=3', { formato: 'texto' });
  const [arquivo] = arquivos;
  expect(arquivo.uri).toBe('file:///cache/ganhos-2026-03.csv');
  expect(arquivo.write).toHaveBeenCalledWith('a;b\r\n');
  expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/ganhos-2026-03.csv', expect.objectContaining({ mimeType: 'text/csv' }));
});

test('a lista vai do mês atual até janeiro do ano passado (o ano do IR sempre inteiro)', () => {
  const { mesesDisponiveis } = jest.requireActual('../relatorio');
  const meses = mesesDisponiveis(new Date(2027, 2, 15)); // março de 2027, época do IR
  expect(meses[0]).toEqual({ ano: 2027, mes: 3 });
  expect(meses[meses.length - 1]).toEqual({ ano: 2026, mes: 1 });
  expect(meses).toHaveLength(15);
  expect(meses).toContainEqual({ ano: 2026, mes: 12 });
  expect(mesesDisponiveis(new Date(2026, 11, 12))).toHaveLength(24); // dezembro: 2 anos inteiros
});
