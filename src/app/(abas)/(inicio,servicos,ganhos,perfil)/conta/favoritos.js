// "Favoritos" ("/conta/favoritos"): os profissionais que a pessoa salvou no
// coração do perfil. Tocar abre o perfil; o coração aqui tira da lista.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert, FlatList, Pressable, StyleSheet, Text, View,
} from 'react-native';

import { desfavoritar, ErroDaApi, listarFavoritos } from '../../../../api';
import Avatar from '../../../../componentes/Avatar';
import SeloVerificado from '../../../../componentes/SeloVerificado';
import Esqueleto from '../../../../componentes/Esqueleto';
import { CORES } from '../../../../config';
import { cidadeEEstado } from '../../../../estados';
import { formatarNota } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

export default function TelaFavoritos() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');

  // useFocusEffect: recarrega ao VOLTAR para a tela (talvez tenha desfavoritado no perfil)
  useFocusEffect(useCallback(() => {
    setErro('');
    listarFavoritos(chamarLogado)
      .then(setLista)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar os favoritos.'));
  }, [chamarLogado]));

  async function tirar(pessoa) {
    const antes = lista;
    setLista((atual) => atual.filter((p) => p.id !== pessoa.id));
    try {
      await desfavoritar(chamarLogado, pessoa.id);
    } catch (e) {
      setLista(antes);
      Alert.alert('Não deu para tirar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    }
  }

  if (!lista) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <Esqueleto formato="cartao" quantidade={4} />;
  }

  return (
    <FlatList
      style={estilos.tela}
      contentInsetAdjustmentBehavior="automatic"
      data={lista}
      keyExtractor={(p) => String(p.id)}
      ListEmptyComponent={
        <View style={estilos.vazio}>
          <Ionicons name="heart-outline" size={40} color={CORES.textoSecundario} />
          <Text style={estilos.textoVazio}>
            Nenhum favorito ainda. No perfil de um profissional, toque no coração lá em cima para salvar.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={({ pressed }) => [estilos.linha, pressed && { backgroundColor: CORES.pressionado }]}
          onPress={() => router.push(`/prestador/${item.id}`)}
          accessibilityRole="button"
        >
          <Avatar nome={item.nome} foto={item.foto_perfil} tamanho={48} />
          <View style={{ flex: 1 }}>
            <Text style={estilos.nome}>
              {item.nome}{item.verificado ? <Text> <SeloVerificado tamanho={15} /></Text> : null}
            </Text>
            <Text style={estilos.cinza}>
              <Text style={estilos.estrela}>★ {formatarNota(item.media_avaliacoes)}</Text>
              {item.cidade ? ` · ${cidadeEEstado(item)}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => tirar(item)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Tirar ${item.nome} dos favoritos`}
          >
            <Ionicons name="heart" size={24} color="#C0392B" />
          </Pressable>
        </Pressable>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  linha: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: CORES.borda,
  },
  nome: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  cinza: { fontSize: 14, color: CORES.textoSecundario, marginTop: 2 },
  estrela: { color: CORES.douradoEscuro, fontWeight: '600' },
  vazio: { alignItems: 'center', gap: 10, marginTop: 80, paddingHorizontal: 40 },
  textoVazio: { fontSize: 15, color: CORES.textoSecundario, textAlign: 'center', lineHeight: 21 },
  erro: { color: CORES.erro, fontSize: 15 },
});
