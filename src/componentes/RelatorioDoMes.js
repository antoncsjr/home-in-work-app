// Cartão "Relatório do mês" da aba Ganhos: escolhe o mês e baixa em PDF ou planilha.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ErroDaApi } from '../api';
import { CORES } from '../config';
import {
  andarMes, compartilharRelatorioPdf, compartilharRelatorioPlanilha, ehMesAtual, mesAtual, nomeDoMes,
} from '../relatorio';
import { useSessao } from '../sessao';

export default function RelatorioDoMes() {
  const { chamarLogado } = useSessao();
  const [mes, setMes] = useState(mesAtual);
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

      <View style={estilos.seletor}>
        <Pressable onPress={() => setMes(andarMes(mes, -1))} hitSlop={10} accessibilityRole="button"
          accessibilityLabel="Mês anterior">
          <Ionicons name="chevron-back" size={24} color={CORES.primaria} />
        </Pressable>
        <Text style={estilos.mes}>{nomeDoMes(mes)}</Text>
        <Pressable onPress={() => setMes(andarMes(mes, 1))} disabled={noMesAtual} hitSlop={10}
          accessibilityRole="button" accessibilityLabel="Próximo mês">
          <Ionicons name="chevron-forward" size={24} color={noMesAtual ? CORES.borda : CORES.primaria} />
        </Pressable>
      </View>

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
  seletor: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 10 },
  mes: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  botoes: { flexDirection: 'row', gap: 10 },
  botao: { flex: 1, borderWidth: 1, borderColor: CORES.primaria, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  textoBotao: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  pequeno: { fontSize: 12, color: CORES.textoSecundario, marginTop: 6 },
  erro: { color: CORES.erro, marginTop: 6 },
});
