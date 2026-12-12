// Relatório de ganhos do mês (para o MEI e o Carnê-Leão), em PDF ou planilha.
// A API monta (GET /me/ganhos/relatorio e .csv); o celular gera o arquivo e
// abre o "Compartilhar". O arquivo fica só no celular.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { compartilharComoPdf } from './recibo';

const NOMES_DOS_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const nomeDoMes = ({ ano, mes }) => `${NOMES_DOS_MESES[mes - 1]} de ${ano}`;

export function mesAtual(hoje = new Date()) {
  return { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 };
}

// Anda um mês para trás (-1) ou para frente (+1)
export function andarMes({ ano, mes }, passo) {
  const total = ano * 12 + (mes - 1) + passo;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
}

// Os meses que dá para escolher: do atual até JANEIRO DO ANO PASSADO (o mais
// novo primeiro). Assim o ano anterior inteiro está sempre na lista na época do
// Imposto de Renda (que vai até maio), e nenhum recibo fica de fora.
export function mesesDisponiveis(hoje = new Date()) {
  const meses = [];
  let m = mesAtual(hoje);
  while (m.ano >= hoje.getFullYear() - 1) {
    meses.push(m);
    m = andarMes(m, -1);
  }
  return meses;
}

export const ehMesAtual = (m, hoje = new Date()) => m.ano === hoje.getFullYear() && m.mes === hoje.getMonth() + 1;

const consulta = ({ ano, mes }) => `ano=${ano}&mes=${mes}`;

export async function compartilharRelatorioPdf(chamarLogado, mes) {
  const html = await chamarLogado(`/me/ganhos/relatorio?${consulta(mes)}`, { formato: 'texto' });
  await compartilharComoPdf(html, `Ganhos de ${nomeDoMes(mes)}`);
}

export async function compartilharRelatorioPlanilha(chamarLogado, mes) {
  const texto = await chamarLogado(`/me/ganhos/relatorio.csv?${consulta(mes)}`, { formato: 'texto' });
  // Salva no cache do app (o sistema limpa sozinho) e compartilha
  const arquivo = new File(Paths.cache, `ganhos-${mes.ano}-${String(mes.mes).padStart(2, '0')}.csv`);
  if (arquivo.exists) arquivo.delete();
  arquivo.create();
  await arquivo.write(texto);
  await Sharing.shareAsync(arquivo.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: `Planilha de ${nomeDoMes(mes)}`,
  });
}
