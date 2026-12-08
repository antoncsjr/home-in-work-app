// Aba "Serviços" ("/pedidos"): os serviços que a pessoa contratou ou prestou.
// A conta é uma só: a mesma pessoa pode ter pedidos que FEZ e pedidos que RECEBEU.
// A API devolve todos juntos; aqui separamos em "Contratei" e "Recebi" olhando
// quem é o cliente de cada pedido. ("Recebi" só aparece para quem oferece serviços.)
//
// Pedido terminado (concluído, recusado ou cancelado) pode sair da lista:
// "Tirar da lista" leva para o Histórico, que guarda por 14 dias.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert, FlatList, Pressable, StyleSheet, Text, View,
} from 'react-native';

import {
  arquivarPedido, ErroDaApi, listarMeusPedidos, marcarMensagensComoLidas,
} from '../../api';
import EtiquetaStatus from '../../componentes/EtiquetaStatus';
import Esqueleto from '../../componentes/Esqueleto';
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
  const [lado, setLado] = useState('contratei'); // 'contratei' | 'recebi'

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

  // Sem pergunta de "tem certeza?": não apaga nada, e dá para devolver pelo Histórico
  async function tirarDaLista(pedido) {
    setPedidos((atuais) => atuais.filter((p) => p.id !== pedido.id)); // some na hora
    try {
      await arquivarPedido(chamarLogado, pedido.id);
      // Tirou da lista = já viu: as mensagens dele param de contar na bolinha da aba
      await marcarMensagensComoLidas(chamarLogado, pedido.id).catch(() => {});
      atualizarNaoLidas();
    } catch (e) {
      Alert.alert('Não deu para tirar da lista', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
      carregar(); // volta a lista como estava na API
    }
  }

  if (pedidos === null) {
    return <Esqueleto formato="cartao" quantidade={5} />;
  }

  // Separa pelo PAPEL em cada pedido (o mesmo que a API usa para as permissões)
  const contratei = pedidos.filter((p) => p.cliente.id === usuario.id);
  const recebi = pedidos.filter((p) => p.prestador.id === usuario.id);
  // A divisória aparece para quem oferece serviços (ou já recebeu algum pedido)
  const mostrarAbas = usuario.oferece_servicos || recebi.length > 0;
  const ladoAtual = mostrarAbas ? lado : 'contratei';
  const souPrestador = ladoAtual === 'recebi';
  const lista = souPrestador ? recebi : contratei;
  // Avisos em cada lado: pedidos novos esperando resposta e mensagens não lidas
  const novosRecebidos = recebi.filter((p) => p.status === 'pendente').length;
  const naoLidasDe = (grupo) => grupo.reduce((soma, p) => soma + doPedido(p.id), 0);

  return (
    <FlatList
      style={estilos.tela}
      // No iPhone, o cabeçalho é "de vidro" e o conteúdo passa por baixo dele.
      // "automatic" empurra a lista para começar logo abaixo do cabeçalho.
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={estilos.lista}
      data={lista}
      keyExtractor={(pedido) => String(pedido.id)}
      refreshing={atualizando}
      onRefresh={atualizar}
      ListHeaderComponent={
        <>
          {mostrarAbas ? (
            <View style={estilos.divisoria} accessibilityRole="tablist">
              <BotaoLado
                texto="Contratei"
                ativo={ladoAtual === 'contratei'}
                aviso={naoLidasDe(contratei)}
                onPress={() => setLado('contratei')}
              />
              <BotaoLado
                texto="Recebi"
                ativo={ladoAtual === 'recebi'}
                aviso={novosRecebidos + naoLidasDe(recebi)}
                onPress={() => setLado('recebi')}
              />
            </View>
          ) : null}
          {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
        </>
      }
      ListFooterComponent={
        <Pressable
          style={({ pressed }) => [estilos.linkHistorico, pressed && { opacity: 0.6 }]}
          onPress={() => router.push('/historico')}
          accessibilityRole="button"
        >
          <Ionicons name="time-outline" size={18} color={CORES.primaria} />
          <Text style={estilos.textoHistorico}>Ver histórico</Text>
        </Pressable>
      }
      ListEmptyComponent={
        !erro ? (
          <View style={estilos.vazio}>
            <Text style={estilos.vazioTitulo}>
              {souPrestador ? 'Nenhum serviço recebido ainda' : 'Você ainda não contratou nada'}
            </Text>
            <Text style={estilos.cinza}>
              {souPrestador
                ? 'Quando alguém pedir um serviço seu, ele aparece aqui.'
                : 'Encontre um profissional no Início ou na Busca e peça um serviço.'}
            </Text>
          </View>
        ) : null
      }
      // O cartão é uma moldura com DOIS botões separados (abrir o pedido e
      // "Tirar da lista"): botão dentro de botão confunde o toque e o leitor de tela
      renderItem={({ item: pedido }) => (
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
          {TERMINADOS.includes(pedido.status) ? (
            <Pressable
              style={({ pressed }) => [estilos.tirar, pressed && { opacity: 0.6 }]}
              onPress={() => tirarDaLista(pedido)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Tirar ${pedido.servico.titulo} da lista`}
            >
              <Ionicons name="archive-outline" size={16} color={CORES.textoSecundario} />
              <Text style={estilos.textoTirar}>Tirar da lista</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    />
  );
}

// Só pedido que já terminou pode sair da lista (os outros ainda pedem atenção)
const TERMINADOS = ['concluido', 'recusado', 'cancelado'];

// Um dos dois botões da divisória, com uma bolinha quando tem novidade daquele lado
function BotaoLado({ texto, ativo, aviso, onPress }) {
  return (
    <Pressable
      style={[estilos.botaoLado, ativo && estilos.botaoLadoAtivo]}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={aviso > 0 ? `${texto}, ${aviso} novidades` : texto}
    >
      <Text style={[estilos.textoLado, ativo && estilos.textoLadoAtivo]}>{texto}</Text>
      {aviso > 0 ? (
        <View style={estilos.bolinha}>
          <Text style={estilos.textoBolinha}>{aviso}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  divisoria: {
    flexDirection: 'row', backgroundColor: CORES.campo, borderRadius: 12, padding: 4, marginBottom: 14,
  },
  botaoLado: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 9, borderRadius: 9,
  },
  botaoLadoAtivo: {
    backgroundColor: CORES.cartao,
    boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
  },
  textoLado: { fontSize: 15, fontWeight: '600', color: CORES.textoSecundario },
  textoLadoAtivo: { color: CORES.texto },
  bolinha: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
    backgroundColor: CORES.erro, alignItems: 'center', justifyContent: 'center',
  },
  textoBolinha: { color: CORES.sobreCor, fontSize: 11, fontWeight: '700' },
  lista: { padding: 20, paddingBottom: 40, flexGrow: 1 },
  cartao: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, marginBottom: 10 },
  areaCartao: { gap: 2 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  titulo: { fontSize: 15, fontWeight: '600', color: CORES.texto, flexShrink: 1 },
  preco: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  lembrete: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  mensagemNova: { fontSize: 14, fontWeight: '700', color: CORES.erro },
  nota: { fontSize: 14, color: CORES.douradoEscuro },
  erro: { color: CORES.erro, marginBottom: 12 },
  tirar: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    marginTop: 10, paddingVertical: 4,
  },
  textoTirar: { fontSize: 13, color: CORES.textoSecundario, fontWeight: '600' },
  linkHistorico: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, marginTop: 6,
  },
  textoHistorico: { fontSize: 15, color: CORES.primaria, fontWeight: '600' },
  vazio: { alignItems: 'center', marginTop: 60, gap: 6, paddingHorizontal: 20 },
  vazioTitulo: { fontSize: 17, fontWeight: '600', color: CORES.texto, textAlign: 'center' },
});
