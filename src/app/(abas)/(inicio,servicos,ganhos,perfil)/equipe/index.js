// Área da EQUIPE ("/equipe"): só aparece para quem tem eh_admin.
// Quatro filas: disputas sem acordo (pagamento retido), denúncias, as mensagens
// do "Fale com a gente" (a equipe responde por aqui) e os chargebacks do cartão
// (o cliente contestou a compra no banco: a equipe manda as provas pelo Asaas).
// Esconder no app é só conforto: quem protege de verdade é a API (403).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Pressable, RefreshControl,
  StyleSheet, Text, TextInput, View,
} from 'react-native';

import {
  analisarDenuncia, ErroDaApi, listarChargebacks, listarDenuncias, listarDisputas, listarMensagensDeSuporte,
  registrarChargeback, responderMensagemDeSuporte,
} from '../../../../api';
import Chip from '../../../../componentes/Chip';
import { textoDoAssunto } from '../../../../componentes/FormularioContato';
import { CORES } from '../../../../config';
import { dataDaApi, formatarPreco, tempoAtras } from '../../../../formatar';
import { MOTIVOS_DENUNCIA } from '../../../../seguranca';
import { useSessao } from '../../../../sessao';

const MINIMO_OBSERVACAO = 5; // o mesmo da API

// O andamento de um chargeback, em palavras
const SITUACAO_CHARGEBACK = {
  aberto: 'Aberto: mande as provas pelo Asaas',
  em_disputa: 'Em disputa: provas enviadas',
  revertido: 'Revertido: ganhamos',
  perdido: 'Perdido: o banco devolveu ao cliente',
};
const CHARGEBACK_ABERTO = ['aberto', 'em_disputa'];

function textoDoMotivo(valor) {
  return MOTIVOS_DENUNCIA.find((m) => m.valor === valor)?.texto ?? valor;
}

export default function TelaEquipe() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [aba, setAba] = useState('disputas');
  const [abertas, setAbertas] = useState(true); // denúncias: só as não analisadas
  const [disputas, setDisputas] = useState(null);
  const [denuncias, setDenuncias] = useState(null);
  const [mensagens, setMensagens] = useState(null);
  const [chargebacks, setChargebacks] = useState(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);
  const [analisando, setAnalisando] = useState(null); // id da denúncia com a caixa aberta
  const [observacao, setObservacao] = useState('');
  const [enviando, setEnviando] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const [d, n, m, c] = await Promise.all([
        listarDisputas(chamarLogado), listarDenuncias(chamarLogado, abertas), listarMensagensDeSuporte(chamarLogado),
        listarChargebacks(chamarLogado),
      ]);
      setDisputas(d);
      setDenuncias(n);
      setMensagens(m);
      setChargebacks(c);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a área da equipe.');
    }
  }, [chamarLogado, abertas]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  async function puxar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  async function concluirAnalise(denuncia) {
    setEnviando(true);
    try {
      const atualizada = await analisarDenuncia(chamarLogado, denuncia.id, observacao.trim());
      // Na lista de abertas ela sai; na de todas, fica atualizada
      setDenuncias((atual) => (abertas
        ? atual.filter((d) => d.id !== denuncia.id)
        : atual.map((d) => (d.id === denuncia.id ? atualizada : d))));
      setAnalisando(null);
    } catch (e) {
      Alert.alert('Não deu para salvar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  async function responder(mensagem) {
    setEnviando(true);
    try {
      const respondida = await responderMensagemDeSuporte(chamarLogado, mensagem.id, observacao.trim());
      setMensagens((atual) => atual.map((m) => (m.id === mensagem.id ? respondida : m)));
      setAnalisando(null);
    } catch (e) {
      Alert.alert('Não deu para responder', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  // Registra o andamento que o Asaas informou. "Perdido" é definitivo: pede confirmação
  function mudarChargeback(caso, situacao) {
    async function salvar() {
      setEnviando(true);
      try {
        const atualizado = await registrarChargeback(chamarLogado, caso.pagamento_id, situacao);
        setChargebacks((atual) => atual.map((c) => (c.pagamento_id === caso.pagamento_id ? atualizado : c)));
      } catch (e) {
        Alert.alert('Não deu para salvar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
      } finally {
        setEnviando(false);
      }
    }
    if (situacao !== 'perdido') {
      salvar();
      return;
    }
    Alert.alert(
      'Marcar como perdido?',
      'Use só quando o Asaas confirmar. Se o profissional já recebeu, o valor dele é descontado dos próximos '
        + 'repasses. Não dá para desfazer.',
      [{ text: 'Voltar', style: 'cancel' }, { text: 'Marcar como perdido', style: 'destructive', onPress: salvar }],
    );
  }

  if (erro && !disputas) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!disputas || !denuncias || !mensagens || !chargebacks) {
    return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  const topo = (
    <View style={{ gap: 12, marginBottom: 4 }}>
      <View style={estilos.abas} accessibilityRole="tablist">
        <BotaoAba texto={`Disputas (${disputas.length})`} ativo={aba === 'disputas'} onPress={() => setAba('disputas')} />
        <BotaoAba
          texto={abertas ? `Denúncias (${denuncias.length})` : 'Denúncias'}
          ativo={aba === 'denuncias'}
          onPress={() => setAba('denuncias')}
        />
        <BotaoAba
          texto={`Mensagens (${mensagens.filter((m) => !m.respondido_em).length})`}
          ativo={aba === 'mensagens'}
          onPress={() => { setAba('mensagens'); setAnalisando(null); }}
        />
        <BotaoAba
          texto={`Cartão (${chargebacks.filter((c) => CHARGEBACK_ABERTO.includes(c.chargeback_status)).length})`}
          ativo={aba === 'cartao'}
          onPress={() => setAba('cartao')}
        />
      </View>
      {aba === 'denuncias' ? (
        <View style={estilos.chips}>
          <Chip texto="Abertas" ativo={abertas} onPress={() => setAbertas(true)} />
          <Chip texto="Todas" ativo={!abertas} onPress={() => setAbertas(false)} />
        </View>
      ) : null}
    </View>
  );

  if (aba === 'disputas') {
    return (
      <FlatList
        data={disputas}
        keyExtractor={(d) => String(d.pedido_id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxar} />}
        ListHeaderComponent={topo}
        ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma disputa esperando decisão. 🎉</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.7 }]}
            onPress={() => router.push(`/equipe/disputa/${item.pedido_id}`)}
            accessibilityRole="button"
          >
            <View style={estilos.linha}>
              <Text style={[estilos.titulo, { flex: 1 }]}>{item.servico}</Text>
              <Text style={estilos.valor}>{formatarPreco(item.valor)}</Text>
            </View>
            <Text style={estilos.cinza}>Cliente: {item.cliente} · Profissional: {item.prestador}</Text>
            <View style={estilos.linha}>
              <Text style={[estilos.cinza, { flex: 1 }]}>
                Contestado {item.contestado_em ? tempoAtras(dataDaApi(item.contestado_em)) : ''}
                {' · '}{item.prestador_respondeu ? 'profissional respondeu' : 'sem resposta do profissional'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={CORES.textoSecundario} />
            </View>
          </Pressable>
        )}
      />
    );
  }

  if (aba === 'cartao') {
    return (
      <FlatList
        data={chargebacks}
        keyExtractor={(c) => String(c.pagamento_id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxar} />}
        ListHeaderComponent={(
          <View style={{ gap: 12 }}>
            {topo}
            <Text style={estilos.cinza}>
              Chargeback: o cliente contestou a compra no banco do cartão. Enquanto está aberto, o dinheiro do
              pedido fica parado. Mande a defesa pelo painel do Asaas (código de início, confirmação, chat e fotos
              do pedido) e registre aqui o resultado.
            </Text>
          </View>
        )}
        ListEmptyComponent={<Text style={estilos.vazio}>Nenhum chargeback. 🎉</Text>}
        renderItem={({ item }) => {
          const aberto = CHARGEBACK_ABERTO.includes(item.chargeback_status);
          return (
            <View style={estilos.cartao}>
              <View style={estilos.linha}>
                <Text style={[estilos.titulo, { flex: 1 }]}>{item.servico}</Text>
                <Text style={estilos.valor}>{formatarPreco(item.valor)}</Text>
              </View>
              <Text style={estilos.cinza}>
                Pedido nº {item.pedido_id}
                {item.chargeback_em ? ` · contestado ${tempoAtras(dataDaApi(item.chargeback_em))}` : ''}
                {' · '}profissional: {formatarPreco(item.valor_prestador)}
              </Text>
              <Text style={aberto ? estilos.alerta : estilos.rotuloAnalise}>
                {SITUACAO_CHARGEBACK[item.chargeback_status] ?? item.chargeback_status}
              </Text>
              {aberto ? (
                <View style={[estilos.linha, { flexWrap: 'wrap', marginTop: 6 }]}>
                  {item.chargeback_status === 'aberto' ? (
                    <BotaoPequeno texto="Provas enviadas" onPress={() => mudarChargeback(item, 'em_disputa')} desligado={enviando} />
                  ) : null}
                  <BotaoPequeno texto="Ganhamos" onPress={() => mudarChargeback(item, 'revertido')} desligado={enviando} />
                  <BotaoPequeno texto="Perdemos" onPress={() => mudarChargeback(item, 'perdido')} desligado={enviando} />
                </View>
              ) : null}
            </View>
          );
        }}
      />
    );
  }

  if (aba === 'mensagens') {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <FlatList
          data={mensagens}
          keyExtractor={(m) => String(m.id)}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={estilos.conteudo}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxar} />}
          ListHeaderComponent={topo}
          ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma mensagem.</Text>}
          renderItem={({ item }) => (
            <View style={estilos.cartao}>
              <Text style={estilos.titulo}>{textoDoAssunto(item.assunto)}</Text>
              <Text style={estilos.cinza}>
                {item.usuario ? item.usuario.nome : `Sem login · responder em ${item.email_contato}`}
                {' · '}{tempoAtras(dataDaApi(item.criado_em))}
                {item.pedido_id ? ` · pedido nº ${item.pedido_id}` : ''}
              </Text>
              <Text style={estilos.texto}>{item.mensagem}</Text>
              {item.respondido_em ? (
                <View style={estilos.analise}>
                  <Text style={estilos.rotuloAnalise}>Respondida {tempoAtras(dataDaApi(item.respondido_em))}</Text>
                  <Text style={estilos.texto}>{item.resposta}</Text>
                </View>
              ) : analisando === item.id ? (
                <View style={{ gap: 8, marginTop: 6 }}>
                  <TextInput
                    style={estilos.caixa}
                    value={observacao}
                    onChangeText={setObservacao}
                    placeholder={item.usuario ? 'A resposta aparece no app da pessoa' : 'A resposta vai por e-mail'}
                    placeholderTextColor={CORES.textoSecundario}
                    multiline
                    maxLength={2000}
                    autoFocus
                    accessibilityLabel="Resposta da equipe"
                  />
                  <View style={estilos.linha}>
                    <Pressable onPress={() => setAnalisando(null)} hitSlop={8} accessibilityRole="button">
                      <Text style={estilos.link}>Cancelar</Text>
                    </Pressable>
                    <View style={{ flex: 1 }} />
                    <Pressable
                      style={[estilos.botao, (enviando || observacao.trim().length < MINIMO_OBSERVACAO) && { opacity: 0.5 }]}
                      onPress={() => responder(item)}
                      disabled={enviando || observacao.trim().length < MINIMO_OBSERVACAO}
                      accessibilityRole="button"
                    >
                      {enviando ? <ActivityIndicator color={CORES.sobreCor} />
                        : <Text style={estilos.textoBotao}>Enviar resposta</Text>}
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => { setAnalisando(item.id); setObservacao(''); }}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={{ marginTop: 6 }}
                >
                  <Text style={estilos.link}>Responder</Text>
                </Pressable>
              )}
            </View>
          )}
        />
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <FlatList
        data={denuncias}
        keyExtractor={(d) => String(d.id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxar} />}
        ListHeaderComponent={topo}
        ListEmptyComponent={<Text style={estilos.vazio}>{abertas ? 'Nenhuma denúncia aberta.' : 'Nenhuma denúncia.'}</Text>}
        renderItem={({ item }) => (
          <View style={estilos.cartao}>
            <Text style={estilos.titulo}>{textoDoMotivo(item.motivo)}</Text>
            <Text style={estilos.cinza}>
              {item.autor.nome} denunciou {item.denunciado.nome} · {tempoAtras(dataDaApi(item.criada_em))}
              {item.pedido_id ? ` · pedido nº ${item.pedido_id}` : ''}
            </Text>
            {item.denuncias_contra_essa_pessoa > 1 ? (
              <Text style={estilos.alerta}>
                {item.denunciado.nome} já tem {item.denuncias_contra_essa_pessoa} denúncias no total
              </Text>
            ) : null}
            <Text style={estilos.texto}>{item.descricao}</Text>

            {item.analisada_em ? (
              <View style={estilos.analise}>
                <Text style={estilos.rotuloAnalise}>Analisada {tempoAtras(dataDaApi(item.analisada_em))}</Text>
                {item.observacao_equipe ? <Text style={estilos.texto}>{item.observacao_equipe}</Text> : null}
              </View>
            ) : analisando === item.id ? (
              <View style={{ gap: 8, marginTop: 6 }}>
                <TextInput
                  style={estilos.caixa}
                  value={observacao}
                  onChangeText={setObservacao}
                  placeholder="O que a equipe fez ou concluiu (ex.: conta suspensa, sem provas...)"
                  placeholderTextColor={CORES.textoSecundario}
                  multiline
                  maxLength={2000}
                  autoFocus
                  accessibilityLabel="Observação da equipe"
                />
                <View style={estilos.linha}>
                  <Pressable onPress={() => setAnalisando(null)} hitSlop={8} accessibilityRole="button">
                    <Text style={estilos.link}>Cancelar</Text>
                  </Pressable>
                  <View style={{ flex: 1 }} />
                  <Pressable
                    style={[estilos.botao, (enviando || observacao.trim().length < MINIMO_OBSERVACAO) && { opacity: 0.5 }]}
                    onPress={() => concluirAnalise(item)}
                    disabled={enviando || observacao.trim().length < MINIMO_OBSERVACAO}
                    accessibilityRole="button"
                  >
                    {enviando ? <ActivityIndicator color={CORES.sobreCor} />
                      : <Text style={estilos.textoBotao}>Marcar como analisada</Text>}
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => { setAnalisando(item.id); setObservacao(''); }}
                hitSlop={8}
                accessibilityRole="button"
                style={{ marginTop: 6 }}
              >
                <Text style={estilos.link}>Analisar</Text>
              </Pressable>
            )}
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

function BotaoPequeno({ texto, onPress, desligado }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botaoPequeno, (desligado || pressed) && { opacity: 0.6 }]}
      onPress={onPress}
      disabled={desligado}
      accessibilityRole="button"
    >
      <Text style={estilos.link}>{texto}</Text>
    </Pressable>
  );
}

function BotaoAba({ texto, ativo, onPress }) {
  return (
    <Pressable
      style={[estilos.aba, ativo && estilos.abaAtiva]}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: ativo }}
    >
      <Text style={[estilos.textoAba, ativo && { color: CORES.sobreCor }]} numberOfLines={1} adjustsFontSizeToFit>
        {texto}
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, gap: 12 },
  abas: { flexDirection: 'row', backgroundColor: CORES.primariaClara, borderRadius: 10, padding: 4 },
  aba: { flex: 1, paddingVertical: 8, paddingHorizontal: 2, borderRadius: 8, alignItems: 'center' },
  abaAtiva: { backgroundColor: CORES.primaria },
  textoAba: { fontWeight: '600', fontSize: 13, color: CORES.primaria },
  chips: { flexDirection: 'row', gap: 8 },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 4 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  valor: { fontSize: 15, fontWeight: '700', color: CORES.primaria },
  texto: { fontSize: 15, color: CORES.texto, marginTop: 4 },
  cinza: { fontSize: 13, color: CORES.textoSecundario },
  alerta: { fontSize: 13, fontWeight: '600', color: CORES.erro },
  vazio: { textAlign: 'center', color: CORES.textoSecundario, marginTop: 24 },
  analise: { marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: CORES.primariaClara, gap: 2 },
  rotuloAnalise: { fontSize: 13, fontWeight: '600', color: CORES.primaria },
  caixa: {
    minHeight: 80, borderWidth: 1, borderColor: CORES.borda, borderRadius: 10, padding: 10,
    fontSize: 15, color: CORES.texto, textAlignVertical: 'top',
  },
  link: { color: CORES.primaria, fontWeight: '600', fontSize: 15 },
  botaoPequeno: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12,
  },
  botao: { backgroundColor: CORES.primaria, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 16 },
  textoBotao: { color: CORES.sobreCor, fontWeight: '600' },
  erro: { color: CORES.erro, fontSize: 15 },
});
