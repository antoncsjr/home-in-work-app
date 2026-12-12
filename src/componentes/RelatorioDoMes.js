// Cartão "Relatório do mês" da aba Ganhos: escolhe o mês e baixa em PDF ou planilha.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ErroDaApi } from '../api';
import { CORES } from '../config';
import {
  compartilharRelatorioPdf, compartilharRelatorioPlanilha, ehMesAtual, mesAtual, mesesDisponiveis, nomeDoMes,
} from '../relatorio';
import { useSessao } from '../sessao';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default function RelatorioDoMes() {
  const { chamarLogado } = useSessao();
  const [mes, setMes] = useState(mesAtual);
  const [listaAberta, setListaAberta] = useState(false);
  const [anoDaGrade, setAnoDaGrade] = useState(mes.ano);
  const disponiveis = mesesDisponiveis();
  const anoMaximo = disponiveis[0].ano;
  const anoMinimo = disponiveis[disponiveis.length - 1].ano;
  const [gerando, setGerando] = useState(null); // 'pdf' | 'planilha' | null
  const [erro, setErro] = useState('');

  async function baixar(tipo) {
    setGerando(tipo);
    setErro('');
    try {
      await (tipo === 'pdf' ? compartilharRelatorioPdf : compartilharRelatorioPlanilha)(chamarLogado, mes);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível gerar o relatório. Tente de novo.');
    } finally {
      setGerando(null);
    }
  }

  const noMesAtual = ehMesAtual(mes);
  return (
    <View style={estilos.cartao}>
      <Text style={estilos.titulo}>Relatório do mês</Text>
      <Text style={estilos.texto}>
        Os serviços concluídos e pagos no mês, com o valor, a taxa e quanto ficou para você. Serve para o
        relatório mensal do MEI, o Carnê-Leão ou para mandar ao contador.
      </Text>

      {/* O mês escolhido; tocar abre a lista de meses (sem precisar "caçar" de um em um) */}
      <Pressable
        style={({ pressed }) => [estilos.seletor, pressed && { opacity: 0.7 }]}
        onPress={() => { setAnoDaGrade(mes.ano); setListaAberta(!listaAberta); }}
        accessibilityRole="button"
        accessibilityLabel={`Mês do relatório: ${nomeDoMes(mes)}. Tocar para escolher outro`}
        accessibilityState={{ expanded: listaAberta }}
      >
        <Ionicons name="calendar-outline" size={20} color={CORES.primaria} />
        <Text style={estilos.mes}>{nomeDoMes(mes)}</Text>
        <Ionicons name={listaAberta ? 'chevron-up' : 'chevron-down'} size={20} color={CORES.primaria} />
      </Pressable>

      {/* Grade compacta: o ano em cima e os 12 meses em 3 linhas de 4 */}
      {listaAberta ? (
        <View style={estilos.grade}>
          <View style={estilos.linhaDoAno}>
            <Pressable onPress={() => setAnoDaGrade(anoDaGrade - 1)} disabled={anoDaGrade <= anoMinimo} hitSlop={12}
              accessibilityRole="button" accessibilityLabel="Ano anterior">
              <Ionicons name="chevron-back" size={20} color={anoDaGrade <= anoMinimo ? CORES.borda : CORES.primaria} />
            </Pressable>
            <Text style={estilos.ano}>{anoDaGrade}</Text>
            <Pressable onPress={() => setAnoDaGrade(anoDaGrade + 1)} disabled={anoDaGrade >= anoMaximo} hitSlop={12}
              accessibilityRole="button" accessibilityLabel="Próximo ano">
              <Ionicons name="chevron-forward" size={20} color={anoDaGrade >= anoMaximo ? CORES.borda : CORES.primaria} />
            </Pressable>
          </View>
          <View style={estilos.meses}>
            {MESES_CURTOS.map((curto, i) => {
              const m = { ano: anoDaGrade, mes: i + 1 };
              const permitido = disponiveis.some((d) => d.ano === m.ano && d.mes === m.mes);
              const escolhido = m.ano === mes.ano && m.mes === mes.mes;
              return (
                <Pressable
                  key={curto}
                  style={({ pressed }) => [estilos.chip, escolhido && estilos.chipEscolhido, pressed && { opacity: 0.7 }]}
                  onPress={() => { setMes(m); setListaAberta(false); }}
                  disabled={!permitido}
                  accessibilityRole="button"
                  accessibilityLabel={nomeDoMes(m)}
                  accessibilityState={{ selected: escolhido, disabled: !permitido }}
                >
                  <Text style={[estilos.textoChip, escolhido && estilos.textoChipEscolhido,
                    !permitido && estilos.textoChipApagado]}>
                    {curto}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={estilos.botoes}>
        {[['pdf', 'document-text-outline', 'PDF'], ['planilha', 'grid-outline', 'Planilha']].map(([tipo, icone, texto]) => (
          <Pressable key={tipo} style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
            onPress={() => baixar(tipo)} disabled={gerando !== null} accessibilityRole="button"
            accessibilityLabel={`Baixar relatório em ${texto}`}>
            {gerando === tipo ? <ActivityIndicator color={CORES.primaria} /> : (
              <Text style={estilos.textoBotao}><Ionicons name={icone} size={16} /> {texto}</Text>
            )}
          </Pressable>
        ))}
      </View>
      {noMesAtual ? <Text style={estilos.pequeno}>O mês ainda não acabou: o relatório mostra até hoje.</Text> : null}
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 4 },
  titulo: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginBottom: 4 },
  texto: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20 },
  seletor: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 10, paddingVertical: 12, paddingHorizontal: 14,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
  },
  mes: { flex: 1, fontSize: 16, fontWeight: '600', color: CORES.texto, textTransform: 'capitalize' },
  grade: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, padding: 10, marginBottom: 10 },
  linhaDoAno: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, marginBottom: 8 },
  ano: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  meses: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  chip: { width: '23%', paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  chipEscolhido: { backgroundColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipEscolhido: { color: CORES.fundo, fontWeight: '700' },
  textoChipApagado: { color: CORES.borda },
  botoes: { flexDirection: 'row', gap: 10 },
  botao: { flex: 1, borderWidth: 1, borderColor: CORES.primaria, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  textoBotao: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  pequeno: { fontSize: 12, color: CORES.textoSecundario, marginTop: 6 },
  erro: { color: CORES.erro, marginTop: 6 },
});
