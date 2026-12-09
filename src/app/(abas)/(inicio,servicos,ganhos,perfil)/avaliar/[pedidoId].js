// Avaliar um pedido concluído ("/avaliar/5"): estrelas, pontos fortes e comentário.
// Pensada para ser RÁPIDA: só a nota é obrigatória, o resto é opcional.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { avaliarPedido, ErroDaApi } from '../../../../api';
import { CORES } from '../../../../config';
import { formatarPontoForte } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

// Mesma lista fechada da API (enum PontoForte em app/models.py)
const PONTOS_FORTES = [
  'pontualidade', 'capricho', 'educacao', 'preco_justo', 'limpeza', 'comunicacao', 'rapidez',
];
const MAXIMO_PONTOS = 3; // a API também recusa mais de 3
const TEXTO_DA_NOTA = ['', 'Ruim', 'Regular', 'Bom', 'Muito bom', 'Excelente'];

export default function TelaAvaliar() {
  const { pedidoId } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();

  const [nota, setNota] = useState(0); // 0 = ainda não escolheu
  const [pontos, setPontos] = useState([]);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  function alternarPonto(ponto) {
    setErro('');
    if (pontos.includes(ponto)) {
      setPontos(pontos.filter((p) => p !== ponto)); // tocou de novo = desmarca
    } else if (pontos.length < MAXIMO_PONTOS) {
      setPontos([...pontos, ponto]);
    } else {
      setErro(`Escolha no máximo ${MAXIMO_PONTOS} pontos fortes.`);
    }
  }

  async function enviar() {
    if (nota === 0) return setErro('Toque nas estrelas para dar uma nota.');
    setEnviando(true);
    setErro('');
    try {
      await avaliarPedido(chamarLogado, pedidoId, {
        nota,
        comentario: comentario.trim() || null,
        pontos_fortes: pontos,
      });
      router.back(); // volta para o pedido, que se atualiza sozinho e mostra a avaliação
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar a avaliação.');
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
        <Text style={estilos.titulo}>Como foi o serviço?</Text>

        <View style={estilos.estrelas}>
          {[1, 2, 3, 4, 5].map((valor) => (
            <Pressable
              key={valor}
              onPress={() => { setNota(valor); setErro(''); }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`${valor} estrela${valor > 1 ? 's' : ''}`}
              accessibilityState={{ selected: valor <= nota }}
            >
              <Text style={[estilos.estrela, valor <= nota && estilos.estrelaAcesa]}>
                {valor <= nota ? '★' : '☆'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={estilos.textoNota}>{TEXTO_DA_NOTA[nota] || ' '}</Text>

        <Text style={estilos.secao}>Pontos fortes (até 3)</Text>
        <View style={estilos.chips}>
          {PONTOS_FORTES.map((ponto) => {
            const marcado = pontos.includes(ponto);
            return (
              <Pressable
                key={ponto}
                onPress={() => alternarPonto(ponto)}
                style={[estilos.chip, marcado && estilos.chipMarcado]}
                accessibilityRole="button"
                accessibilityState={{ selected: marcado }}
              >
                <Text style={[estilos.textoChip, marcado && estilos.textoChipMarcado]}>
                  {formatarPontoForte(ponto)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={estilos.secao}>Comentário (opcional)</Text>
        <TextInput
          style={estilos.campo}
          value={comentario}
          onChangeText={setComentario}
          placeholder="Conte como foi para ajudar outros clientes"
          placeholderTextColor={CORES.textoSecundario}
          accessibilityLabel="Comentário (opcional)"
          multiline
          maxLength={1000} // o mesmo limite da API
        />
        <Text style={estilos.dica}>Sua avaliação aparece no perfil do prestador só com o seu nome.</Text>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={enviar}
          disabled={enviando}
          accessibilityRole="button"
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Enviar avaliação</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, textAlign: 'center', marginTop: 8 },
  estrelas: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 20 },
  estrela: { fontSize: 44, color: CORES.borda },
  estrelaAcesa: { color: CORES.dourado },
  textoNota: { textAlign: 'center', fontSize: 16, color: CORES.textoSecundario, marginTop: 6 },
  secao: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginTop: 24, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  chipMarcado: { backgroundColor: CORES.primariaClara, borderColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipMarcado: { color: CORES.primaria, fontWeight: '600' },
  campo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, minHeight: 100,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto, textAlignVertical: 'top',
  },
  dica: { fontSize: 12, color: CORES.textoSecundario, marginTop: 6 },
  erro: { color: CORES.erro, marginTop: 16, fontSize: 14 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginTop: 24,
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
});
