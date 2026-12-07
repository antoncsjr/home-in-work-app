// Aba "Pedidos" ("/pedidos").
// Cliente: os pedidos que FEZ. Prestador: os pedidos que RECEBEU.
// Quem decide isso é a API (GET /pedidos já devolve só os da pessoa logada).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, listarMeusPedidos } from '../../api';
import EtiquetaStatus from '../../componentes/EtiquetaStatus';
import { CORES } from '../../config';
import { formatarDataHora, formatarPreco } from '../../formatar';
import { useNaoLidas } from '../../naoLidas';
import { useSessao } from '../../sessao';

export default function TelaMeusPedidos() {
  const { usuario, chamarLogado } = useSessao();
  const { doPedido, atualizar: atualizarNaoLidas } = useNaoLidas();
  const router = useRouter();
  const [pedidos, setPedidos] = useState(null); // null = ainda carregando
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setPedidos(await listarMeusPedidos(chamarLogado));
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar seus pedidos.');
      setPedidos((atuais) => atuais ?? []);
    }
  }, [chamarLogado]);

  // useFocusEffect: roda toda vez que a tela VOLTA a aparecer (não só na 1ª vez).
  // Assim, ao voltar do detalhe depois de aceitar um pedido, a lista já vem atualizada.
  useFocusEffect(useCallback(() => {
    carregar();
    atualizarNaoLidas(); // as bolinhas de mensagem nova também
  }, [carregar, atualizarNaoLidas]));

  async function atualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  if (pedidos === null) {
    return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  const souPrestador = usuario.tipo === 'prestador';

  return (
    <FlatList
      style={estilos.tela}
      // No iPhone, o cabeçalho é "de vidro" e o conteúdo passa por baixo dele.
      // "automatic" empurra a lista para começar logo abaixo do cabeçalho.
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={estilos.lista}
      data={pedidos}
      keyExtractor={(pedido) => String(pedido.id)}
      refreshing={atualizando}
      onRefresh={atualizar}
      ListHeaderComponent={erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      ListEmptyComponent={
        !erro ? (
          <View style={estilos.vazio}>
            <Text style={estilos.vazioTitulo}>
              {souPrestador ? 'Nenhum pedido recebido ainda' : 'Você ainda não fez pedidos'}
            </Text>
            <Text style={estilos.cinza}>
              {souPrestador
                ? 'Quando um cliente pedir um serviço seu, ele aparece aqui.'
                : 'Encontre um profissional no Início ou na Busca e peça um serviço.'}
            </Text>
          </View>
        ) : null
      }
      renderItem={({ item: pedido }) => (
        <Pressable
          style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.7 }]}
          onPress={() => router.push(`/pedido/${pedido.id}`)}
          accessibilityRole="button"
        >
          <View style={estilos.linha}>
            <Text style={estilos.titulo}>{pedido.servico.titulo}</Text>
            <Text style={estilos.preco}>{formatarPreco(pedido.preco_no_pedido)}</Text>
          </View>
          {doPedido(pedido.id) > 0 ? (
            <Text style={estilos.mensagemNova}>
              💬 {doPedido(pedido.id)} mensage{doPedido(pedido.id) === 1 ? 'm nova' : 'ns novas'}
            </Text>
          ) : null}
          <Text style={estilos.cinza}>
            {/* Mostra "a outra pessoa" do pedido */}
            {souPrestador ? `Cliente: ${pedido.cliente.nome}` : `Com ${pedido.prestador.nome}`}
          </Text>
          <Text style={estilos.cinza}>{formatarDataHora(pedido.data_desejada)}</Text>
          <View style={estilos.rodape}>
            <EtiquetaStatus status={pedido.status} />
            {/* Lembrete para o cliente: pedido concluído que ainda não foi avaliado */}
            {!souPrestador && pedido.status === 'concluido' && !pedido.avaliacao ? (
              <Text style={estilos.lembrete}>Avaliar ›</Text>
            ) : null}
            {pedido.avaliacao ? <Text style={estilos.nota}>{'★'.repeat(pedido.avaliacao.nota)}</Text> : null}
          </View>
        </Pressable>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  lista: { padding: 20, paddingBottom: 40, flexGrow: 1 },
  cartao: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, marginBottom: 10, gap: 2 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  titulo: { fontSize: 15, fontWeight: '600', color: CORES.texto, flexShrink: 1 },
  preco: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  lembrete: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  mensagemNova: { fontSize: 14, fontWeight: '700', color: CORES.erro },
  nota: { fontSize: 14, color: '#EF9F27' },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { alignItems: 'center', marginTop: 60, gap: 6, paddingHorizontal: 20 },
  vazioTitulo: { fontSize: 17, fontWeight: '600', color: CORES.texto, textAlign: 'center' },
});
