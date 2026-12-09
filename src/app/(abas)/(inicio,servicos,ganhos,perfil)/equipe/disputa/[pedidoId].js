// Uma disputa, para a EQUIPE julgar ("/equipe/disputa/12").
// Mostra tudo numa tela: o pedido, o problema que o cliente contou, a resposta
// do profissional, as fotos dos dois lados e a conversa inteira. No fim, a
// decisão: liberar o dinheiro ao profissional ou devolver ao cliente,
// sempre com uma justificativa que os DOIS vão ler.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { decidirDisputa, ErroDaApi, verDisputa } from '../../../../../api';
import Chip from '../../../../../componentes/Chip';
import FotoProtegida from '../../../../../componentes/FotoProtegida';
import { CORES } from '../../../../../config';
import { dataDaApi, formatarDataHora, formatarPreco } from '../../../../../formatar';
import { useSessao } from '../../../../../sessao';

const MINIMO_JUSTIFICATIVA = 30; // o mesmo da API

export default function TelaDisputa() {
  const { pedidoId } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [disputa, setDisputa] = useState(null);
  const [erro, setErro] = useState('');
  const [decisao, setDecisao] = useState(null); // 'liberar' | 'devolver'
  const [justificativa, setJustificativa] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [fotoAberta, setFotoAberta] = useState(null);

  useEffect(() => {
    verDisputa(chamarLogado, pedidoId)
      .then(setDisputa)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir a disputa.'));
  }, [chamarLogado, pedidoId]);

  const tamanho = justificativa.trim().length;
  const podeDecidir = decisao && tamanho >= MINIMO_JUSTIFICATIVA && !enviando;

  function confirmar() {
    const { pedido } = disputa;
    const texto = decisao === 'liberar'
      ? `${formatarPreco(pedido.valor_prestador)} vão para ${pedido.prestador.nome} e o pedido fica concluído.`
      : `${formatarPreco(pedido.preco_no_pedido)} voltam para ${pedido.cliente.nome} e o pedido fica cancelado.`;
    Alert.alert('Confirmar a decisão?', `${texto} Não dá para desfazer.`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Confirmar', style: 'destructive', onPress: enviar },
    ]);
  }

  async function enviar() {
    setEnviando(true);
    try {
      await decidirDisputa(chamarLogado, pedidoId, decisao, justificativa.trim());
      Alert.alert('Decisão registrada', 'Os dois lados foram avisados.');
      router.back();
    } catch (e) {
      Alert.alert('Não deu certo', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
      setEnviando(false);
    }
  }

  if (erro) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!disputa) return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;

  const { pedido, fotos, mensagens } = disputa;
  const nomeDe = (autorId) => (autorId === pedido.cliente.id
    ? `${pedido.cliente.nome} (cliente)` : `${pedido.prestador.nome} (profissional)`);
  const fotosCliente = fotos.filter((f) => f.lado === 'cliente');
  const fotosPrestador = fotos.filter((f) => f.lado === 'prestador');

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <View style={estilos.cartao}>
          <Text style={estilos.titulo}>{pedido.servico.titulo}</Text>
          <Text style={estilos.cinza}>Pedido nº {pedido.id} · {formatarDataHora(pedido.data_desejada)}</Text>
          <Linha rotulo="Cliente" valor={pedido.cliente.nome} />
          <Linha rotulo="Profissional" valor={pedido.prestador.nome} />
          <Linha rotulo="Valor pago" valor={formatarPreco(pedido.preco_no_pedido)} />
          <Linha rotulo="Parte do profissional" valor={formatarPreco(pedido.valor_prestador)} />
        </View>

        <Text style={estilos.secao}>O que o cliente contou</Text>
        <View style={estilos.cartao}>
          <Text style={estilos.texto}>{pedido.motivo_contestacao}</Text>
          {pedido.contestado_em ? <Text style={estilos.cinza}>{formatarDataHora(dataDaApi(pedido.contestado_em))}</Text> : null}
          <Fotos fotos={fotosCliente} aoAbrir={setFotoAberta} />
        </View>

        <Text style={estilos.secao}>Resposta do profissional</Text>
        <View style={estilos.cartao}>
          {pedido.resposta_contestacao
            ? <Text style={estilos.texto}>{pedido.resposta_contestacao}</Text>
            : <Text style={estilos.cinza}>O profissional não respondeu.</Text>}
          <Fotos fotos={fotosPrestador} aoAbrir={setFotoAberta} />
        </View>

        <Text style={estilos.secao}>Conversa ({mensagens.length})</Text>
        <View style={estilos.cartao}>
          {mensagens.length === 0 ? <Text style={estilos.cinza}>Os dois não trocaram mensagens.</Text> : null}
          {mensagens.map((m) => (
            <View key={m.id} style={estilos.mensagem}>
              <Text style={estilos.autor}>{nomeDe(m.autor_id)} · {formatarDataHora(dataDaApi(m.enviada_em))}</Text>
              {m.foto_url ? (
                <Pressable onPress={() => setFotoAberta(m.foto_url)} accessibilityRole="imagebutton" accessibilityLabel="Abrir foto">
                  <FotoProtegida url={m.foto_url} style={estilos.fotoMensagem} />
                </Pressable>
              ) : null}
              {m.texto ? <Text style={estilos.texto}>{m.texto}</Text> : null}
            </View>
          ))}
        </View>

        <Text style={estilos.secao}>Decisão</Text>
        <View style={estilos.cartao}>
          <View style={estilos.chips}>
            <Chip texto="Liberar ao profissional" ativo={decisao === 'liberar'} onPress={() => setDecisao('liberar')} />
            <Chip texto="Devolver ao cliente" ativo={decisao === 'devolver'} onPress={() => setDecisao('devolver')} />
          </View>
          <TextInput
            style={estilos.caixa}
            value={justificativa}
            onChangeText={setJustificativa}
            placeholder="Por que essa decisão? Os dois lados vão ler."
            placeholderTextColor={CORES.textoSecundario}
            multiline
            maxLength={2000}
            accessibilityLabel="Justificativa da decisão"
          />
          <Text style={estilos.cinza}>
            {tamanho < MINIMO_JUSTIFICATIVA ? `Mínimo de ${MINIMO_JUSTIFICATIVA} caracteres (faltam ${MINIMO_JUSTIFICATIVA - tamanho}).` : 'Pronto para decidir.'}
          </Text>
          <Pressable
            style={[estilos.botao, !podeDecidir && { opacity: 0.5 }]}
            onPress={confirmar}
            disabled={!podeDecidir}
            accessibilityRole="button"
          >
            {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Registrar decisão</Text>}
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={fotoAberta !== null} transparent animationType="fade" onRequestClose={() => setFotoAberta(null)}>
        <Pressable style={estilos.fundoFoto} onPress={() => setFotoAberta(null)} accessibilityRole="button" accessibilityLabel="Fechar foto">
          {fotoAberta ? <FotoProtegida url={fotoAberta} style={estilos.fotoCheia} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function Linha({ rotulo, valor }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.cinza}>{rotulo}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

function Fotos({ fotos, aoAbrir }) {
  if (fotos.length === 0) return null;
  return (
    <View style={estilos.fotos}>
      {fotos.map((f) => (
        <Pressable key={f.id} onPress={() => aoAbrir(f.url)} accessibilityRole="imagebutton" accessibilityLabel="Abrir foto">
          <FotoProtegida url={f.url} style={estilos.miniatura} />
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, gap: 10, paddingBottom: 40 },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 6 },
  titulo: { fontSize: 18, fontWeight: '700', color: CORES.texto },
  secao: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginTop: 8 },
  texto: { fontSize: 15, color: CORES.texto, lineHeight: 21 },
  cinza: { fontSize: 13, color: CORES.textoSecundario },
  linha: { flexDirection: 'row', justifyContent: 'space-between' },
  valor: { fontSize: 14, fontWeight: '600', color: CORES.texto },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  miniatura: { width: 90, height: 90, borderRadius: 8, backgroundColor: CORES.borda },
  mensagem: { borderTopWidth: 1, borderTopColor: CORES.borda, paddingTop: 8, gap: 4 },
  autor: { fontSize: 12, fontWeight: '600', color: CORES.textoSecundario },
  fotoMensagem: { width: 160, height: 160, borderRadius: 8, backgroundColor: CORES.borda },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caixa: {
    minHeight: 100, borderWidth: 1, borderColor: CORES.borda, borderRadius: 10, padding: 10,
    fontSize: 15, color: CORES.texto, textAlignVertical: 'top',
  },
  botao: { backgroundColor: CORES.primaria, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontWeight: '700', fontSize: 16 },
  fundoFoto: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  fotoCheia: { width: '100%', height: '80%' },
  erro: { color: CORES.erro, fontSize: 15 },
});
