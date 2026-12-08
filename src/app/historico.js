// Tela "Histórico" ("/historico"): os pedidos que a pessoa tirou da lista.
//
// Tirar da lista NÃO apaga o pedido: ele fica aqui por alguns dias (o prazo vem
// da API) e depois some do app. No servidor o registro continua guardado, porque
// é prova para os dois lados (pagamento, avaliação, disputa) e o outro lado do
// pedido ainda pode precisar dele. Tirou sem querer? "Devolver para a lista".
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View,
} from 'react-native';

import { desarquivarPedido, ErroDaApi, listarMeusPedidos } from '../api';
import EtiquetaStatus from '../componentes/EtiquetaStatus';
import { CORES } from '../config';
import { dataDaApi, formatarDataHora, formatarPreco } from '../formatar';
import { useSessao } from '../sessao';

const DIAS_NO_HISTORICO = 14; // o mesmo prazo da API (config.DIAS_NO_HISTORICO)
const UM_DIA = 24 * 60 * 60 * 1000;

// "some em 3 dias" / "some amanhã" / "some hoje"
function quandoSome(arquivadoEm) {
  const fim = dataDaApi(arquivadoEm).getTime() + DIAS_NO_HISTORICO * UM_DIA;
  const dias = Math.ceil((fim - Date.now()) / UM_DIA);
  if (dias <= 0) return 'some hoje';
  if (dias === 1) return 'some amanhã';
  return `some em ${dias} dias`;
}

export default function TelaHistorico() {
  const { usuario, chamarLogado } = useSessao();
  const router = useRouter();
  const [pedidos, setPedidos] = useState(null); // null = carregando
  const [erro, setErro] = useState('');
  const [devolvendo, setDevolvendo] = useState(null); // id do pedido sendo devolvido

  useFocusEffect(useCallback(() => {
    let ativa = true;
    listarMeusPedidos(chamarLogado, { historico: true })
      .then((lista) => { if (ativa) { setPedidos(lista); setErro(''); } })
      .catch((e) => {
        if (!ativa) return;
        setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o histórico.');
        setPedidos((atuais) => atuais ?? []);
      });
    return () => { ativa = false; };
  }, [chamarLogado]));

  async function devolver(pedido) {
    setDevolvendo(pedido.id);
    try {
      await desarquivarPedido(chamarLogado, pedido.id);
      setPedidos((atuais) => atuais.filter((p) => p.id !== pedido.id));
    } catch (e) {
      Alert.alert('Não deu para devolver', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    } finally {
      setDevolvendo(null);
    }
  }

  if (pedidos === null) {
    return <ActivityIndicator color={CORES.primaria} style={{ marginTop: 40 }} />;
  }

  return (
    <FlatList
      style={estilos.tela}
      contentContainerStyle={estilos.lista}
      data={pedidos}
      keyExtractor={(pedido) => String(pedido.id)}
      ListHeaderComponent={
        <>
          <Text style={estilos.explicacao}>
            Pedidos que você tirou da lista ficam aqui por {DIAS_NO_HISTORICO} dias e depois somem do app.
            Somem só para você: a outra pessoa do pedido continua vendo normalmente.
          </Text>
          {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
        </>
      }
      ListEmptyComponent={
        !erro ? (
          <View style={estilos.vazio}>
            <Text style={estilos.vazioTitulo}>Seu histórico está vazio</Text>
            <Text style={estilos.cinza}>
              Na aba Serviços, toque em “Tirar da lista” num pedido terminado para guardá-lo aqui.
            </Text>
          </View>
        ) : null
      }
      renderItem={({ item: pedido }) => {
        const contratei = pedido.cliente.id === usuario.id;
        return (
          // Moldura com dois botões separados (abrir e devolver): sem botão dentro de botão
          <View style={estilos.cartao}>
            <Pressable
              style={({ pressed }) => [estilos.areaCartao, pressed && { opacity: 0.7 }]}
              onPress={() => router.push(`/pedido/${pedido.id}`)}
              accessibilityRole="button"
            >
              <View style={estilos.linha}>
                <Text style={estilos.titulo}>{pedido.servico.titulo}</Text>
                <Text style={estilos.preco}>{formatarPreco(pedido.preco_no_pedido)}</Text>
              </View>
              <Text style={estilos.cinza}>
                {contratei ? `Contratei · com ${pedido.prestador.nome}` : `Recebi · cliente ${pedido.cliente.nome}`}
              </Text>
              <Text style={estilos.cinza}>{formatarDataHora(pedido.data_desejada)}</Text>
              <View style={estilos.rodape}>
                <EtiquetaStatus status={pedido.status} />
                <Text style={estilos.prazo}>{quandoSome(pedido.arquivado_em)}</Text>
              </View>
            </Pressable>
            <Pressable
              style={({ pressed }) => [estilos.devolver, pressed && { opacity: 0.6 }]}
              onPress={() => devolver(pedido)}
              disabled={devolvendo === pedido.id}
              accessibilityRole="button"
            >
              {devolvendo === pedido.id ? (
                <ActivityIndicator color={CORES.primaria} />
              ) : (
                <Text style={estilos.textoDevolver}>Devolver para a lista</Text>
              )}
            </Pressable>
          </View>
        );
      }}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  lista: { padding: 20, paddingBottom: 40, flexGrow: 1 },
  explicacao: { fontSize: 13, color: CORES.textoSecundario, lineHeight: 19, marginBottom: 14 },
  erro: { color: CORES.erro, marginBottom: 12 },
  cartao: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, marginBottom: 10 },
  areaCartao: { gap: 2 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  titulo: { fontSize: 15, fontWeight: '600', color: CORES.texto, flexShrink: 1 },
  preco: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  prazo: { fontSize: 13, color: CORES.textoSecundario },
  devolver: {
    marginTop: 10, paddingVertical: 9, borderRadius: 10, alignItems: 'center',
    borderWidth: 1, borderColor: CORES.borda,
  },
  textoDevolver: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  vazio: { alignItems: 'center', marginTop: 40, gap: 6, paddingHorizontal: 20 },
  vazioTitulo: { fontSize: 17, fontWeight: '600', color: CORES.texto, textAlign: 'center' },
});
