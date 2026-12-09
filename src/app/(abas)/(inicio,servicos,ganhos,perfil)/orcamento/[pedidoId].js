// "Mandar orçamento" ("/orcamento/5"): o profissional diz quanto vai cobrar
// por ESTE pedido e o que está incluído. O cliente vê no pedido e aceita ou recusa.
// Mandar de novo substitui o orçamento anterior (ex.: depois de negociar no chat).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
} from 'react-native';

import { enviarOrcamento, ErroDaApi } from '../../../../api';
import { CORES } from '../../../../config';
import { formatarPreco, lerPreco } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

const DESCRICAO_MINIMA = 10; // as mesmas regras da API
const VALOR_MAXIMO = 100000;

export default function TelaOrcamento() {
  const { pedidoId } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  async function enviar() {
    const valorApi = lerPreco(valor);
    if (!valorApi) return setErro('Valor inválido. Exemplo: 850,00');
    if (Number(valorApi) > VALOR_MAXIMO) return setErro(`O valor máximo é ${formatarPreco(VALOR_MAXIMO)}.`);
    if (descricao.trim().length < DESCRICAO_MINIMA) {
      return setErro('Explique o que o orçamento inclui (material, prazo...).');
    }
    setErro('');
    setEnviando(true);
    try {
      await enviarOrcamento(chamarLogado, pedidoId, valorApi, descricao.trim());
      router.back(); // o pedido se atualiza sozinho e mostra o orçamento
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível mandar o orçamento.');
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <Text style={estilos.texto}>
          Leia o que o cliente escreveu no pedido (e converse no chat, se precisar). Depois diga quanto vai cobrar.
          O cliente aceita ou recusa pelo app.
        </Text>

        <Text style={estilos.rotulo}>Valor total</Text>
        <TextInput
          style={[estilos.campo, estilos.campoValor]}
          placeholderTextColor={CORES.textoSecundario}
          value={valor}
          onChangeText={setValor}
          placeholder="R$ 0,00"
          accessibilityLabel="Valor total"
          keyboardType="decimal-pad"
        />

        <Text style={estilos.rotulo}>O que está incluído</Text>
        <TextInput
          style={[estilos.campo, estilos.campoDescricao]}
          placeholderTextColor={CORES.textoSecundario}
          value={descricao}
          onChangeText={setDescricao}
          placeholder="Ex.: pintura de 2 quartos, tinta acrílica branca e material inclusos, 3 dias de trabalho."
          accessibilityLabel="O que está incluído"
          multiline
          maxLength={2000}
        />

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={enviar}
          disabled={enviando}
          accessibilityRole="button"
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Mandar orçamento</Text>}
        </Pressable>
        <Text style={estilos.nota}>A taxa do Home In Work é descontada deste valor, como nos outros pedidos.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  texto: { fontSize: 15, lineHeight: 21, color: CORES.textoSecundario, marginBottom: 16 },
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginBottom: 6, marginTop: 8 },
  campo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto,
  },
  campoValor: { fontSize: 24, fontWeight: '700' },
  campoDescricao: { minHeight: 120, textAlignVertical: 'top' },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  nota: { fontSize: 12, color: CORES.textoSecundario, marginTop: 8, textAlign: 'center' },
});
