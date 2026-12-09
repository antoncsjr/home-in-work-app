// "Minhas avaliações" ("/conta/avaliacoes"): TODAS as avaliações que o
// profissional recebeu, com um botão para responder cada uma (uma vez só).
// A resposta é PÚBLICA: aparece no perfil, logo abaixo do comentário do cliente.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { avaliacoesDoPrestador, ErroDaApi, responderAvaliacao } from '../../../../api';
import { CORES } from '../../../../config';
import {
  contar, dataDaApi, formatarNota, tempoAtras,
} from '../../../../formatar';
import { useSessao } from '../../../../sessao';

const LIMITE = 1000; // o mesmo da API

export default function TelaMinhasAvaliacoes() {
  const { usuario, chamarLogado } = useSessao();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [respondendo, setRespondendo] = useState(null); // id da avaliação com a caixa aberta
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  useFocusEffect(useCallback(() => {
    setErro('');
    avaliacoesDoPrestador(usuario.id)
      .then(setDados)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar as avaliações.'));
  }, [usuario.id]));

  function abrir(avaliacao) {
    setRespondendo(avaliacao.id);
    setTexto('');
  }

  async function enviar(avaliacao) {
    if (texto.trim().length < 2) return;
    setEnviando(true);
    try {
      const atualizada = await responderAvaliacao(chamarLogado, avaliacao.id, texto.trim());
      setDados((atual) => ({
        ...atual,
        avaliacoes: atual.avaliacoes.map((a) => (a.id === atualizada.id ? atualizada : a)),
      }));
      setRespondendo(null);
    } catch (e) {
      Alert.alert('Não deu para responder', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  if (erro) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!dados) return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <FlatList
        data={dados.avaliacoes}
        keyExtractor={(a) => String(a.id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={(
          <Text style={estilos.resumo}>
            {dados.total === 0 ? 'Você ainda não recebeu avaliações.'
              : `★ ${formatarNota(dados.media)} · ${contar(dados.total, 'avaliação', 'avaliações')}`}
          </Text>
        )}
        renderItem={({ item }) => (
          <View style={estilos.cartao}>
            <Text style={estilos.estrela} accessibilityLabel={`Nota ${item.nota} de 5`}>
              {'★'.repeat(item.nota)}{'☆'.repeat(5 - item.nota)}
            </Text>
            {item.comentario ? <Text style={estilos.texto}>“{item.comentario}”</Text> : null}
            <Text style={estilos.cinza}>{item.autor.nome} · {tempoAtras(dataDaApi(item.criado_em))}</Text>

            {item.resposta ? (
              <View style={estilos.resposta}>
                <Text style={estilos.rotuloResposta}>Sua resposta</Text>
                <Text style={estilos.texto}>{item.resposta}</Text>
              </View>
            ) : respondendo === item.id ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                <TextInput
                  style={estilos.caixa}
                  value={texto}
                  onChangeText={setTexto}
                  placeholder="Agradeça ou explique com educação. Todos vão ver."
                  placeholderTextColor={CORES.textoSecundario}
                  multiline
                  maxLength={LIMITE}
                  autoFocus
                  accessibilityLabel="Sua resposta"
                />
                <View style={estilos.linha}>
                  <Pressable onPress={() => setRespondendo(null)} hitSlop={8} accessibilityRole="button">
                    <Text style={estilos.link}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    style={[estilos.botao, (enviando || texto.trim().length < 2) && { opacity: 0.5 }]}
                    onPress={() => enviar(item)}
                    disabled={enviando || texto.trim().length < 2}
                    accessibilityRole="button"
                  >
                    {enviando ? <ActivityIndicator color={CORES.sobreCor} />
                      : <Text style={estilos.textoBotao}>Publicar resposta</Text>}
                  </Pressable>
                </View>
                <Text style={estilos.cinza}>Só dá para responder uma vez, e não dá para editar depois.</Text>
              </View>
            ) : (
              <Pressable onPress={() => abrir(item)} hitSlop={8} accessibilityRole="button" style={{ marginTop: 6 }}>
                <Text style={estilos.link}>Responder</Text>
              </Pressable>
            )}
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, gap: 12 },
  resumo: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginBottom: 4 },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 4 },
  estrela: { color: CORES.dourado, fontSize: 16 },
  texto: { fontSize: 15, color: CORES.texto },
  cinza: { fontSize: 13, color: CORES.textoSecundario },
  resposta: { marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: CORES.primariaClara, gap: 2 },
  rotuloResposta: { fontSize: 13, fontWeight: '600', color: CORES.primaria },
  caixa: {
    minHeight: 80, borderWidth: 1, borderColor: CORES.borda, borderRadius: 10, padding: 10,
    fontSize: 15, color: CORES.texto, textAlignVertical: 'top',
  },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: CORES.primaria, fontWeight: '600', fontSize: 15 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 16 },
  textoBotao: { color: CORES.sobreCor, fontWeight: '600' },
  erro: { color: CORES.erro, fontSize: 15 },
});
