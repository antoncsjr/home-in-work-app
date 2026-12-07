// Detalhe de um pedido ("/pedido/5"), com os botões que a pessoa pode usar
// no status atual (aceitar, recusar, iniciar, concluir, cancelar).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, mudarStatusDoPedido, verPedido } from '../../api';
import EtiquetaStatus from '../../componentes/EtiquetaStatus';
import { CORES } from '../../config';
import { formatarDataHora, formatarPontoForte, formatarPreco } from '../../formatar';
import { useNaoLidas } from '../../naoLidas';
import { acoesPara } from '../../pedidos';
import { useSessao } from '../../sessao';

export default function TelaDetalhePedido() {
  const { id } = useLocalSearchParams();
  const { usuario, chamarLogado } = useSessao();
  const { doPedido } = useNaoLidas();
  const router = useRouter();
  const [pedido, setPedido] = useState(null);
  const [erro, setErro] = useState('');
  const [mudando, setMudando] = useState(null); // qual botão está "carregando"

  const carregar = useCallback(() => {
    verPedido(chamarLogado, id)
      .then(setPedido)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir o pedido.'));
  }, [chamarLogado, id]);

  // Recarrega sempre que a tela volta a aparecer: ao voltar da tela de
  // avaliação, o pedido já aparece com a avaliação feita
  useFocusEffect(carregar);

  async function executar(acao) {
    setMudando(acao.novo);
    setErro('');
    try {
      setPedido(await mudarStatusDoPedido(chamarLogado, pedido.id, acao.novo));
    } catch (e) {
      // Ex.: o cliente cancelou um segundo antes de o prestador aceitar -> 409
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível atualizar o pedido.');
      carregar(); // recarrega para mostrar o status verdadeiro
    } finally {
      setMudando(null);
    }
  }

  function aoApertar(acao) {
    if (!acao.perigosa) return executar(acao);
    // Ações sem volta pedem confirmação, para evitar um toque sem querer
    Alert.alert(acao.rotulo, 'Tem certeza? Isso não pode ser desfeito.', [
      { text: 'Não', style: 'cancel' },
      { text: 'Sim', style: 'destructive', onPress: () => executar(acao) },
    ]);
  }

  if (!pedido) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  const souPrestador = usuario.tipo === 'prestador';
  // "A outra pessoa" do pedido: o contato dela aparece aqui porque existe um
  // pedido entre vocês (LGPD: fora disso, telefone nunca é público)
  const outraPessoa = souPrestador ? pedido.cliente : pedido.prestador;
  const acoes = acoesPara(usuario.tipo, pedido.status);
  const naoLidas = doPedido(pedido.id);

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} contentInsetAdjustmentBehavior="automatic">
      <EtiquetaStatus status={pedido.status} />
      <Text style={estilos.titulo}>{pedido.servico.titulo}</Text>
      <Text style={estilos.cinza}>Pedido nº {pedido.id}</Text>

      <View style={estilos.bloco}>
        <Linha rotulo="Quando" valor={formatarDataHora(pedido.data_desejada)} />
        <Linha rotulo="Onde" valor={pedido.endereco} />
        {pedido.observacoes ? <Linha rotulo="Observações" valor={pedido.observacoes} /> : null}
        <Linha rotulo="Valor combinado" valor={formatarPreco(pedido.preco_no_pedido)} destaque />
      </View>

      <Text style={estilos.secao}>{souPrestador ? 'Cliente' : 'Prestador'}</Text>
      <View style={estilos.bloco}>
        <Text style={estilos.nome}>{outraPessoa.nome}</Text>
        <Pressable
          style={({ pressed }) => [estilos.botaoConversar, pressed && { opacity: 0.8 }]}
          onPress={() => router.push(`/chat/${pedido.id}`)}
          accessibilityRole="button"
          accessibilityLabel={naoLidas > 0 ? `Conversar, ${naoLidas} mensagens não lidas` : 'Conversar'}
        >
          <Ionicons name="chatbubbles-outline" size={20} color={CORES.primaria} />
          <Text style={estilos.textoConversar}>Conversar com {outraPessoa.nome.split(' ')[0]}</Text>
          {naoLidas > 0 ? (
            <View style={estilos.bolinha}>
              <Text style={estilos.textoBolinha}>{naoLidas}</Text>
            </View>
          ) : null}
        </Pressable>
        {outraPessoa.telefone ? (
          // tel: abre o discador do celular com o número já digitado
          <Pressable onPress={() => Linking.openURL(`tel:${outraPessoa.telefone}`)} accessibilityRole="link">
            <Text style={estilos.link}>Ligar: {outraPessoa.telefone}</Text>
          </Pressable>
        ) : (
          <Text style={estilos.cinza}>Telefone não informado</Text>
        )}
      </View>

      {pedido.avaliacao ? (
        <>
          <Text style={estilos.secao}>Avaliação</Text>
          <View style={[estilos.bloco, { paddingVertical: 12 }]}>
            <Text style={estilos.estrelas}>
              {'★'.repeat(pedido.avaliacao.nota)}{'☆'.repeat(5 - pedido.avaliacao.nota)}
            </Text>
            {pedido.avaliacao.pontos_fortes.length > 0 ? (
              <Text style={estilos.cinza}>
                {pedido.avaliacao.pontos_fortes.map(formatarPontoForte).join(' · ')}
              </Text>
            ) : null}
            {pedido.avaliacao.comentario ? (
              <Text style={estilos.comentario}>“{pedido.avaliacao.comentario}”</Text>
            ) : null}
          </View>
        </>
      ) : null}

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      {/* Pedido concluído e ainda sem avaliação: o cliente é convidado a avaliar */}
      {!souPrestador && pedido.status === 'concluido' && !pedido.avaliacao ? (
        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/avaliar/${pedido.id}`)}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotao}>Avaliar serviço</Text>
        </Pressable>
      ) : null}

      {acoes.map((acao) => (
        <Pressable
          key={acao.novo}
          style={({ pressed }) => [
            acao.perigosa ? estilos.botaoPerigoso : estilos.botao,
            pressed && { opacity: 0.85 },
          ]}
          onPress={() => aoApertar(acao)}
          disabled={mudando !== null}
          accessibilityRole="button"
        >
          {mudando === acao.novo ? (
            <ActivityIndicator color={acao.perigosa ? CORES.erro : '#FFFFFF'} />
          ) : (
            <Text style={acao.perigosa ? estilos.textoPerigoso : estilos.textoBotao}>{acao.rotulo}</Text>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

// Componente pequeno, usado só aqui: uma linha "rótulo ........ valor"
function Linha({ rotulo, valor, destaque }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.cinza}>{rotulo}</Text>
      <Text style={[estilos.valor, destaque && estilos.valorDestaque]}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginTop: 12 },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  secao: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginTop: 24, marginBottom: 8 },
  bloco: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6, marginTop: 16, gap: 4 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 8 },
  valor: { fontSize: 15, color: CORES.texto, flexShrink: 1, textAlign: 'right' },
  valorDestaque: { fontWeight: '700' },
  nome: { fontSize: 16, fontWeight: '600', color: CORES.texto, paddingTop: 8 },
  link: { fontSize: 15, color: CORES.primaria, paddingVertical: 8 },
  botaoConversar: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6,
    backgroundColor: CORES.primariaClara, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11,
  },
  textoConversar: { flex: 1, fontSize: 15, fontWeight: '600', color: CORES.primaria },
  bolinha: {
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    backgroundColor: CORES.erro, alignItems: 'center', justifyContent: 'center',
  },
  textoBolinha: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  estrelas: { fontSize: 20, color: '#EF9F27' },
  comentario: { fontSize: 15, color: CORES.texto, lineHeight: 21, marginTop: 4 },
  erro: { color: CORES.erro, marginTop: 16, fontSize: 14 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginTop: 16,
  },
  textoBotao: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  botaoPerigoso: {
    borderWidth: 1, borderColor: CORES.erro, borderRadius: 12, paddingVertical: 15,
    alignItems: 'center', marginTop: 12,
  },
  textoPerigoso: { color: CORES.erro, fontSize: 16, fontWeight: '600' },
});
