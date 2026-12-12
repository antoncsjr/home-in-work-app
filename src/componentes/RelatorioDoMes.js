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

export default function RelatorioDoMes() {
  const { chamarLogado } = useSessao();
  const [mes, setMes] = useState(mesAtual);
  const [listaAberta, setListaAberta] = useState(false);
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
        onPress={() => setListaAberta(!listaAberta)}
        accessibilityRole="button"
        accessibilityLabel={`Mês do relatório: ${nomeDoMes(mes)}. Tocar para escolher outro`}
        accessibilityState={{ expanded: listaAberta }}
      >
        <Ionicons name="calendar-outline" size={20} color={CORES.primaria} />
        <Text style={estilos.mes}>{nomeDoMes(mes)}</Text>
        <Ionicons name={listaAberta ? 'chevron-up' : 'chevron-down'} size={20} color={CORES.primaria} />
      </Pressable>

      {listaAberta ? (
        <View style={estilos.lista}>
          {mesesDisponiveis().map((m, i, todos) => {
            const escolhido = m.ano === mes.ano && m.mes === mes.mes;
            const novoAno = i === 0 || todos[i - 1].ano !== m.ano;
            return (
              <View key={`${m.ano}-${m.mes}`}>
                {novoAno ? <Text style={estilos.ano}>{m.ano}</Text> : null}
                <Pressable
                  style={({ pressed }) => [estilos.itemMes, escolhido && estilos.itemEscolhido, pressed && { opacity: 0.7 }]}
                  onPress={() => { setMes(m); setListaAberta(false); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: escolhido }}
                >
                  <Text style={[estilos.textoMes, escolhido && estilos.textoEscolhido]}>
                    {nomeDoMes(m).split(' de ')[0]}
                  </Text>
                  {escolhido ? <Ionicons name="checkmark" size={18} color={CORES.primaria} /> : null}
                </Pressable>
              </View>
            );
          })}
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
  lista: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, paddingVertical: 4, marginBottom: 10 },
  ano: { fontSize: 13, fontWeight: '700', color: CORES.textoSecundario, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  itemMes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, paddingHorizontal: 14 },
  itemEscolhido: { backgroundColor: CORES.primariaClara },
  textoMes: { fontSize: 15, color: CORES.texto, textTransform: 'capitalize' },
  textoEscolhido: { fontWeight: '700', color: CORES.primaria },
  botoes: { flexDirection: 'row', gap: 10 },
  botao: { flex: 1, borderWidth: 1, borderColor: CORES.primaria, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  textoBotao: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  pequeno: { fontSize: 12, color: CORES.textoSecundario, marginTop: 6 },
  erro: { color: CORES.erro, marginTop: 6 },
});
