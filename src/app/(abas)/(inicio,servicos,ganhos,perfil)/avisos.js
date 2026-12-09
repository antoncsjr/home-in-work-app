// "Avisos" ("/avisos"): a lista do sininho, do mais novo para o mais antigo.
// Tocar num aviso abre o pedido dele. Ao abrir a tela, todos viram "lidos"
// (a bolinha some), mas os que eram novos continuam destacados até sair daqui.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  FlatList, Pressable, RefreshControl, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, listarAvisos } from '../../../api';
import { useAvisos } from '../../../avisos';
import Esqueleto from '../../../componentes/Esqueleto';
import { CORES } from '../../../config';
import { dataDaApi, tempoAtras } from '../../../formatar';
import { useSessao } from '../../../sessao';

// Ícone de cada tipo de aviso (o tipo vem da API)
const ICONES = {
  novo_pedido: 'briefcase-outline',
  pedido_aceito: 'checkmark-circle-outline',
  pedido_recusado: 'close-circle-outline',
  pedido_cancelado: 'close-circle-outline',
  pagamento_confirmado: 'card-outline',
  servico_iniciado: 'play-circle-outline',
  aguardando_confirmacao: 'time-outline',
  pedido_concluido: 'trophy-outline',
  servico_contestado: 'alert-circle-outline',
  contestacao_respondida: 'chatbox-ellipses-outline',
  disputa_decidida: 'shield-checkmark-outline',
  senha_redefinida: 'key-outline',
  orcamento_recebido: 'document-text-outline',
  orcamento_aceito: 'checkmark-circle-outline',
  orcamento_recusado: 'close-circle-outline',
  horario_proposto: 'calendar-outline',
  horario_aceito: 'calendar-clear-outline',
  horario_recusado: 'close-circle-outline',
  tempo_estendido: 'hourglass-outline',
  lembrete_horario: 'alarm-outline',
  lembrete_avaliar: 'star-outline',
  avaliacao_respondida: 'chatbubble-ellipses-outline',
  perfil_verificado: 'shield-checkmark-outline',
  mensagem: 'chatbubble-outline',
  conta_recebimento: 'wallet-outline',
  pix_alterado: 'key-outline',
  resposta_suporte: 'chatbubbles-outline',
};

// Avisos da conta de recebimento não são de um pedido: abrem a aba Ganhos
const AVISOS_DOS_GANHOS = ['conta_recebimento'];

export default function TelaAvisos() {
  const { chamarLogado } = useSessao();
  const { marcarLidos } = useAvisos();
  const router = useRouter();

  function abrir(item) {
    if (item.pedido_id) router.push(`/pedido/${item.pedido_id}`);
    else if (AVISOS_DOS_GANHOS.includes(item.tipo)) router.navigate('/ganhos');
    else if (item.tipo === 'resposta_suporte') router.push('/conta/ajuda');
  }
  const [avisos, setAvisos] = useState(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setAvisos(await listarAvisos(chamarLogado));
      marcarLidos(); // abriu a lista = viu os avisos
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar os avisos.');
    }
  }, [chamarLogado, marcarLidos]);

  // Toda vez que a tela aparece (inclusive ao voltar de um pedido)
  useFocusEffect(useCallback(() => {
    carregar();
  }, [carregar]));

  async function puxarParaAtualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  if (!avisos) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <Esqueleto formato="cartao" quantidade={6} />;
  }

  return (
    <FlatList
      style={estilos.tela}
      contentInsetAdjustmentBehavior="automatic"
      data={avisos}
      keyExtractor={(aviso) => String(aviso.id)}
      refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxarParaAtualizar} />}
      ListEmptyComponent={
        <View style={estilos.vazio}>
          <Ionicons name="notifications-off-outline" size={40} color={CORES.textoSecundario} />
          <Text style={estilos.textoVazio}>
            Nenhum aviso ainda. Quando alguém pedir seu serviço, aceitar seu pedido ou mandar mensagem, aparece aqui.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={({ pressed }) => [estilos.aviso, !item.lida_em && estilos.novo, pressed && { opacity: 0.7 }]}
          onPress={() => abrir(item)}
          accessibilityRole="button"
          accessibilityLabel={`${item.lida_em ? '' : 'Novo. '}${item.titulo}. ${item.texto}`}
        >
          <Ionicons name={ICONES[item.tipo] ?? 'notifications-outline'} size={24} color={CORES.primaria} />
          <View style={{ flex: 1 }}>
            <Text style={estilos.titulo}>{item.titulo}</Text>
            <Text style={estilos.texto}>{item.texto}</Text>
            <Text style={estilos.quando}>{tempoAtras(dataDaApi(item.criada_em))}</Text>
          </View>
          {!item.lida_em ? <View style={estilos.ponto} /> : null}
        </Pressable>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  aviso: {
    flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CORES.borda,
  },
  novo: { backgroundColor: CORES.primariaClara },
  titulo: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  texto: { fontSize: 14, color: CORES.texto, marginTop: 2, lineHeight: 20 },
  quando: { fontSize: 12, color: CORES.textoSecundario, marginTop: 4 },
  ponto: { width: 10, height: 10, borderRadius: 5, backgroundColor: CORES.primaria, marginTop: 6 },
  vazio: { alignItems: 'center', gap: 12, padding: 32, marginTop: 40 },
  textoVazio: { color: CORES.textoSecundario, textAlign: 'center', lineHeight: 20 },
  erro: { color: CORES.erro },
});
