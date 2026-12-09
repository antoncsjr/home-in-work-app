// Conversa do pedido ("/chat/5"): cliente e prestador combinam os detalhes.
//
// Como as mensagens novas chegam? A cada 4 segundos, com a conversa aberta,
// o app pergunta à API "tem algo depois da última que eu já tenho?" (polling).
// Fechou a tela, para de perguntar: não gasta bateria nem internet à toa.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  enviarFotoNoChat, enviarMensagem, ErroDaApi, listarMensagens, marcarMensagensComoLidas, verPedido,
} from '../../../../api';
import FotoProtegida from '../../../../componentes/FotoProtegida';
import { CORES } from '../../../../config';
import { dataDaApi, horaDaMensagem } from '../../../../formatar';
import { escolherFoto, SemPermissaoDeCamera } from '../../../../imagens';
import { useNaoLidas } from '../../../../naoLidas';
import { useSessao } from '../../../../sessao';

const INTERVALO_MS = 4000;
const LIMITE = 2000; // o mesmo da API
const STATUS_FECHADOS = ['recusado', 'cancelado'];

// Junta duas listas de mensagens sem repetir nenhuma, em ordem de envio (id).
// Se a mesma mensagem vier nas duas, vale a versão NOVA (ex.: agora com lida_em).
function juntar(atuais, novas) {
  const porId = new Map(atuais.map((m) => [m.id, m]));
  novas.forEach((m) => porId.set(m.id, m));
  return [...porId.values()].sort((a, b) => a.id - b.id);
}

export default function TelaChat() {
  const { pedidoId } = useLocalSearchParams();
  const { usuario, chamarLogado } = useSessao();
  const { atualizar: atualizarNaoLidas } = useNaoLidas();
  const alturaCabecalho = useHeaderHeight();
  const margens = useSafeAreaInsets();

  const [pedido, setPedido] = useState(null);
  const [mensagens, setMensagens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [fotoAberta, setFotoAberta] = useState(null); // url da foto em tela cheia

  // Guardamos a lista também num ref: o "relógio" do polling precisa ler a
  // versão MAIS NOVA dela (um useState lido dentro do setInterval ficaria velho)
  const mensagensRef = useRef([]);
  function guardar(lista) {
    mensagensRef.current = lista;
    setMensagens(lista);
  }

  // Busca o que for novo. Se alguma mensagem MINHA ainda não foi lida, busca
  // a conversa inteira, para descobrir se a outra pessoa já leu (os ✓✓).
  const buscarNovas = useCallback(async () => {
    const atuais = mensagensRef.current;
    const tenhoNaoLidas = atuais.some((m) => m.autor_id === usuario.id && !m.lida_em);
    const ultimaId = atuais.length ? atuais[atuais.length - 1].id : null;

    const recebidas = await listarMensagens(chamarLogado, pedidoId, tenhoNaoLidas ? null : ultimaId);
    // Juntamos com a lista do MOMENTO (e não a de antes da busca): se uma
    // mensagem foi enviada enquanto esperávamos a resposta, ela não some
    const lista = juntar(mensagensRef.current, recebidas);
    guardar(lista);

    // Chegou mensagem da outra pessoa sem ler? Marca como lida (eu estou vendo)
    if (lista.some((m) => m.autor_id !== usuario.id && !m.lida_em)) {
      await marcarMensagensComoLidas(chamarLogado, pedidoId);
      atualizarNaoLidas(); // some a bolinha da aba Serviços
    }
  }, [chamarLogado, pedidoId, usuario.id, atualizarNaoLidas]);

  // useFocusEffect: começa a perguntar quando a tela aparece e PARA quando sai
  useFocusEffect(
    useCallback(() => {
      let ativa = true;
      Promise.all([verPedido(chamarLogado, pedidoId), buscarNovas()])
        .then(([p]) => ativa && setPedido(p))
        .catch((e) => ativa && setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir a conversa.'))
        .finally(() => ativa && setCarregando(false));

      const relogio = setInterval(() => {
        buscarNovas().catch(() => {}); // falhou (sem internet)? tenta na próxima volta
      }, INTERVALO_MS);
      return () => {
        ativa = false;
        clearInterval(relogio); // saiu da tela: para o polling
      };
    }, [chamarLogado, pedidoId, buscarNovas]),
  );

  async function enviar() {
    const limpo = texto.trim();
    if (!limpo || enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const nova = await enviarMensagem(chamarLogado, pedidoId, limpo);
      guardar(juntar(mensagensRef.current, [nova])); // juntar não repete se o polling já trouxe
      setTexto('');
    } catch (e) {
      // O texto continua na caixa: a pessoa não perde o que escreveu
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar. Confira sua internet.');
    } finally {
      setEnviando(false);
    }
  }

  // Foto: galeria ou câmera (o iPhone pergunta). A legenda é o que estiver escrito na caixa.
  function perguntarFoto() {
    Alert.alert('Mandar foto', 'Só você e a outra pessoa do pedido veem.', [
      { text: 'Tirar foto', onPress: () => mandarFoto(true) },
      { text: 'Escolher da galeria', onPress: () => mandarFoto(false) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  async function mandarFoto(camera) {
    setErro('');
    try {
      const foto = await escolherFoto({ camera, aoPreparar: () => setEnviando(true) });
      if (!foto) return;
      setEnviando(true);
      const nova = await enviarFotoNoChat(chamarLogado, pedidoId, foto, texto.trim());
      guardar(juntar(mensagensRef.current, [nova]));
      setTexto('');
    } catch (e) {
      setErro(e instanceof SemPermissaoDeCamera || e instanceof ErroDaApi
        ? e.message : 'Não foi possível mandar a foto.');
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) {
    return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  // "A outra pessoa" depende do papel NESTE pedido, não do tipo de conta
  const outraPessoa = pedido ? (pedido.prestador.id === usuario.id ? pedido.cliente : pedido.prestador) : null;
  const fechada = pedido && STATUS_FECHADOS.includes(pedido.status);

  return (
    // keyboardVerticalOffset: a altura do cabeçalho. Sem isso, o teclado
    // cobriria a caixa de texto pela diferença do cabeçalho.
    <KeyboardAvoidingView style={estilos.tela} behavior="padding" keyboardVerticalOffset={alturaCabecalho}>
      {outraPessoa ? <Stack.Screen options={{ title: outraPessoa.nome }} /> : null}

      {pedido ? (
        <Text style={estilos.assunto} numberOfLines={1}>
          Pedido nº {pedido.id} · {pedido.servico.titulo}
        </Text>
      ) : null}

      {/* inverted: a lista começa de BAIXO, como em todo app de mensagem.
          Por isso passamos as mensagens da mais nova para a mais antiga. */}
      <FlatList
        inverted
        data={[...mensagens].reverse()}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={estilos.lista}
        keyboardDismissMode="interactive" // arrastar a conversa para baixo fecha o teclado
        ListFooterComponent={
          // Num FlatList invertido, o "rodapé" aparece em CIMA
          mensagens.length === 0 ? (
            <Text style={estilos.dica}>
              Combine aqui os detalhes do serviço: horário, materiais, como chegar...
              {'\n'}Só você e {outraPessoa?.nome ?? 'a outra pessoa'} veem esta conversa.
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <Balao mensagem={item} minha={item.autor_id === usuario.id} aoAbrirFoto={setFotoAberta} />
        )}
      />

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      {fechada ? (
        <View style={[estilos.fechada, { paddingBottom: margens.bottom + 12 }]}>
          <Text style={estilos.textoFechada}>
            Conversa encerrada: o pedido foi {pedido.status === 'recusado' ? 'recusado' : 'cancelado'}.
          </Text>
        </View>
      ) : (
        <View style={[estilos.barra, { paddingBottom: margens.bottom + 8 }]}>
          <Pressable
            onPress={perguntarFoto}
            disabled={enviando}
            hitSlop={8}
            style={{ paddingBottom: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Mandar foto"
          >
            <Ionicons name="camera-outline" size={26} color={CORES.primaria} />
          </Pressable>
          <TextInput
            style={estilos.entrada}
            value={texto}
            onChangeText={setTexto}
            placeholder="Escreva uma mensagem"
            placeholderTextColor={CORES.textoSecundario}
            multiline
            maxLength={LIMITE}
            accessibilityLabel="Mensagem"
          />
          <Pressable
            style={[estilos.enviar, (!texto.trim() || enviando) && { opacity: 0.4 }]}
            onPress={enviar}
            disabled={!texto.trim() || enviando}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
          >
            {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Ionicons name="send" size={18} color={CORES.sobreCor} />}
          </Pressable>
        </View>
      )}
      {/* Foto em tela cheia: toque em qualquer lugar para fechar */}
      <Modal visible={fotoAberta !== null} transparent animationType="fade" onRequestClose={() => setFotoAberta(null)}>
        <Pressable style={estilos.fundoFoto} onPress={() => setFotoAberta(null)} accessibilityRole="button" accessibilityLabel="Fechar foto">
          {fotoAberta ? <FotoProtegida url={fotoAberta} style={estilos.fotoCheia} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

// Um balão: as minhas à direita (verde), as da outra pessoa à esquerda (cinza)
function Balao({ mensagem, minha, aoAbrirFoto }) {
  return (
    <View style={[estilos.balao, minha ? estilos.balaoMeu : estilos.balaoDele]}>
      {mensagem.foto_url ? (
        <Pressable onPress={() => aoAbrirFoto(mensagem.foto_url)} accessibilityRole="imagebutton" accessibilityLabel="Abrir foto">
          <FotoProtegida url={mensagem.foto_url} style={estilos.fotoBalao} />
        </Pressable>
      ) : null}
      {mensagem.texto ? (
        <Text style={[estilos.textoBalao, minha && { color: CORES.sobreCor }]}>{mensagem.texto}</Text>
      ) : null}
      <Text style={[estilos.hora, minha && { color: CORES.sobreCor, opacity: 0.8 }]}>
        {horaDaMensagem(dataDaApi(mensagem.enviada_em))}
        {/* ✓ = enviada; ✓✓ = a outra pessoa já leu (só nas minhas) */}
        {minha ? (mensagem.lida_em ? '  ✓✓' : '  ✓') : ''}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  assunto: {
    fontSize: 13, color: CORES.textoSecundario, textAlign: 'center',
    paddingVertical: 8, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: CORES.borda,
  },
  lista: { padding: 12, gap: 6 },
  dica: { textAlign: 'center', color: CORES.textoSecundario, fontSize: 14, lineHeight: 20, marginVertical: 24, paddingHorizontal: 16 },
  balao: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  fotoBalao: { width: 220, height: 220, borderRadius: 12, marginBottom: 4, backgroundColor: CORES.borda },
  fundoFoto: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  fotoCheia: { width: '100%', height: '80%' },
  balaoMeu: { alignSelf: 'flex-end', backgroundColor: CORES.primaria, borderBottomRightRadius: 4 },
  balaoDele: { alignSelf: 'flex-start', backgroundColor: CORES.campo, borderBottomLeftRadius: 4 },
  textoBalao: { fontSize: 16, color: CORES.texto, lineHeight: 21 },
  hora: { fontSize: 11, color: CORES.textoSecundario, alignSelf: 'flex-end', marginTop: 2 },
  erro: { color: CORES.erro, textAlign: 'center', paddingHorizontal: 16, paddingVertical: 4 },
  barra: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: CORES.borda, backgroundColor: CORES.fundo,
  },
  entrada: {
    flex: 1, maxHeight: 120, fontSize: 16, color: CORES.texto,
    backgroundColor: CORES.campo, borderRadius: 20, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10,
  },
  enviar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: CORES.primaria,
    alignItems: 'center', justifyContent: 'center',
  },
  fechada: { borderTopWidth: 1, borderTopColor: CORES.borda, paddingTop: 12, paddingHorizontal: 16 },
  textoFechada: { textAlign: 'center', color: CORES.textoSecundario, fontSize: 14 },
});
