// "Pessoas bloqueadas" ("/conta/bloqueados"): quem você bloqueou, com a opção
// de desbloquear. Desbloquear só desfaz o SEU bloqueio: se a outra pessoa
// também bloqueou você, o dela continua valendo.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View,
} from 'react-native';

import { desbloquearUsuario, ErroDaApi, listarBloqueios } from '../../../../api';
import Avatar from '../../../../componentes/Avatar';
import { CORES } from '../../../../config';
import { dataDaApi, formatarDataHora } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

export default function TelaBloqueados() {
  const { chamarLogado } = useSessao();
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  const [desbloqueando, setDesbloqueando] = useState(null);

  const carregar = useCallback(() => {
    setErro('');
    listarBloqueios(chamarLogado)
      .then(setLista)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a lista.'));
  }, [chamarLogado]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  function perguntarDesbloquear(pessoa) {
    const primeiroNome = pessoa.nome.split(' ')[0];
    Alert.alert(`Desbloquear ${primeiroNome}?`, 'Vocês voltam a poder fazer pedidos e trocar mensagens.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desbloquear',
        onPress: async () => {
          setDesbloqueando(pessoa.usuario_id);
          try {
            await desbloquearUsuario(chamarLogado, pessoa.usuario_id);
            setLista((atual) => atual.filter((p) => p.usuario_id !== pessoa.usuario_id));
          } catch (e) {
            Alert.alert('Não deu para desbloquear', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
          } finally {
            setDesbloqueando(null);
          }
        },
      },
    ]);
  }

  if (!lista) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  return (
    <FlatList
      style={estilos.tela}
      contentInsetAdjustmentBehavior="automatic"
      data={lista}
      keyExtractor={(item) => String(item.usuario_id)}
      ListEmptyComponent={
        <View style={estilos.vazio}>
          <Ionicons name="happy-outline" size={40} color={CORES.textoSecundario} />
          <Text style={estilos.textoVazio}>Você não bloqueou ninguém.</Text>
        </View>
      }
      ListFooterComponent={
        <Text style={estilos.nota}>
          Quem você bloqueia não é avisado. Para bloquear alguém, abra o perfil ou o pedido dessa pessoa e toque em
          “Denunciar ou bloquear”.
        </Text>
      }
      renderItem={({ item }) => (
        <View style={estilos.linha}>
          <Avatar nome={item.nome} tamanho={44} />
          <View style={{ flex: 1 }}>
            <Text style={estilos.nome}>{item.nome}</Text>
            <Text style={estilos.quando}>Bloqueado em {formatarDataHora(dataDaApi(item.bloqueado_em))}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.7 }]}
            onPress={() => perguntarDesbloquear(item)}
            disabled={desbloqueando !== null}
            accessibilityRole="button"
            accessibilityLabel={`Desbloquear ${item.nome}`}
          >
            {desbloqueando === item.usuario_id
              ? <ActivityIndicator color={CORES.primaria} />
              : <Text style={estilos.textoBotao}>Desbloquear</Text>}
          </Pressable>
        </View>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  linha: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CORES.borda,
  },
  nome: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  quando: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  botao: {
    borderWidth: 1, borderColor: CORES.primaria, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8,
    minWidth: 110, alignItems: 'center',
  },
  textoBotao: { color: CORES.primaria, fontSize: 14, fontWeight: '600' },
  vazio: { alignItems: 'center', gap: 12, padding: 32, marginTop: 40 },
  textoVazio: { color: CORES.textoSecundario, textAlign: 'center' },
  nota: { fontSize: 13, color: CORES.textoSecundario, lineHeight: 19, padding: 20 },
  erro: { color: CORES.erro },
});
