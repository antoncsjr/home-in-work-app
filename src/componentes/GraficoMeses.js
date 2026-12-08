// Gráfico de barras dos ganhos dos últimos meses, feito só com Views (sem
// biblioteca extra). Usado no "Meu painel" e na aba Ganhos.
// meses: [{ mes: "2026-12", ganhos: "114.00" }, ...] do mais antigo para o atual.
import { StyleSheet, Text, View } from 'react-native';

import { CORES, MODO_ESCURO } from '../config';
import { formatarPreco } from '../formatar';

const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ALTURA = 120;

// "2026-12" -> "dez"
export function nomeDoMes(texto) {
  return NOMES[Number(texto.split('-')[1]) - 1];
}

export default function GraficoMeses({ meses }) {
  // A barra mais alta é o mês que mais rendeu; as outras ficam proporcionais
  const maior = Math.max(...meses.map((m) => Number(m.ganhos)), 1);
  return (
    <View
      style={estilos.grafico}
      accessible
      accessibilityLabel={`Ganhos dos últimos ${meses.length} meses: ${meses
        .map((m) => `${nomeDoMes(m.mes)} ${formatarPreco(m.ganhos)}`).join(', ')}`}
    >
      {meses.map((m, i) => {
        const atual = i === meses.length - 1;
        const altura = Math.max(4, (Number(m.ganhos) / maior) * ALTURA);
        return (
          <View key={m.mes} style={estilos.coluna}>
            <View style={[estilos.barra, { height: altura }, atual && { backgroundColor: CORES.dourado }]} />
            <Text style={[estilos.mes, atual && { fontWeight: '700', color: CORES.texto }]}>{nomeDoMes(m.mes)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  grafico: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
    height: ALTURA + 24, marginTop: 14,
  },
  coluna: { flex: 1, alignItems: 'center', gap: 4 },
  // Meses passados num tom apagado e o mês atual em dourado (assim ele se destaca nos dois temas)
  barra: { width: 22, borderRadius: 6, backgroundColor: MODO_ESCURO ? CORES.textoSecundario : CORES.primaria },
  mes: { fontSize: 12, color: CORES.textoSecundario },
});
