// "Meu painel" ("/conta/painel"): os números do negócio do profissional.
// Ganhos dos últimos 6 meses (em barras), o que está a receber, o que espera
// resposta, a nota e quantas pessoas viram o perfil nos últimos 30 dias.
// Tudo vem numa chamada só (GET /me/painel).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, verPainel } from '../../../../api';
import GraficoMeses from '../../../../componentes/GraficoMeses';
import { CORES } from '../../../../config';
import { contar, formatarNota, formatarPreco } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

export default function TelaPainel() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [painel, setPainel] = useState(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setPainel(await verPainel(chamarLogado));
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o painel.');
    }
  }, [chamarLogado]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  async function puxarParaAtualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  if (erro && !painel) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!painel) return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;

  const mesAtual = painel.meses[painel.meses.length - 1];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={estilos.conteudo}
      refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxarParaAtualizar} />}
    >
      <View style={estilos.cartao}>
        <Text style={estilos.rotulo}>Ganhos neste mês</Text>
        <Text style={estilos.numeroGrande}>{formatarPreco(mesAtual.ganhos)}</Text>
        <Text style={estilos.cinza}>
          {contar(mesAtual.servicos_concluidos, 'serviço concluído', 'serviços concluídos')}
          {' · já descontada a taxa do app, se houver'}
        </Text>

        <GraficoMeses meses={painel.meses} />
      </View>

      <View style={estilos.grade}>
        <Numero icone="wallet-outline" titulo="A receber" valor={formatarPreco(painel.a_receber)}
          dica="Pago pelo cliente; vai para a sua conta quando ele confirmar"
          onPress={() => router.navigate('/ganhos')} />
        <Numero icone="eye-outline" titulo="Visitas ao perfil" valor={String(painel.visitas_perfil_30_dias)}
          dica="Nos últimos 30 dias" />
        <Numero icone="time-outline" titulo="Esperando você" valor={String(painel.pedidos_esperando_resposta)}
          dica="Pedidos para aceitar ou recusar" onPress={() => router.navigate('/pedidos')} />
        <Numero icone="construct-outline" titulo="Em andamento" valor={String(painel.servicos_em_andamento)}
          dica="Serviços que você está fazendo" onPress={() => router.navigate('/pedidos')} />
      </View>

      <Pressable
        style={({ pressed }) => [estilos.cartao, estilos.linha, pressed && { opacity: 0.7 }]}
        onPress={() => router.push('/conta/avaliacoes')}
        accessibilityRole="button"
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={estilos.rotulo}>Sua nota</Text>
          <Text style={estilos.numeroMedio}>
            {painel.total_avaliacoes === 0 ? 'Sem avaliações ainda'
              : `★ ${formatarNota(painel.media_avaliacoes)}  (${painel.total_avaliacoes})`}
          </Text>
          {painel.avaliacoes_sem_resposta > 0 ? (
            <Text style={estilos.destaque}>
              {painel.avaliacoes_sem_resposta === 1 ? '1 avaliação sem resposta'
                : `${painel.avaliacoes_sem_resposta} avaliações sem resposta`}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={20} color={CORES.textoSecundario} />
      </Pressable>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </ScrollView>
  );
}

function Numero({ icone, titulo, valor, dica, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.cartao, estilos.celula, pressed && onPress && { opacity: 0.7 }]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${titulo}: ${valor}. ${dica}`}
    >
      <Ionicons name={icone} size={20} color={CORES.primaria} />
      <Text style={estilos.numeroMedio}>{valor}</Text>
      <Text style={estilos.rotulo}>{titulo}</Text>
      <Text style={estilos.cinzaPequeno}>{dica}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, gap: 12 },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 4 },
  linha: { flexDirection: 'row', alignItems: 'center' },
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto },
  numeroGrande: { fontSize: 30, fontWeight: '700', color: CORES.primaria },
  numeroMedio: { fontSize: 20, fontWeight: '700', color: CORES.primaria },
  cinza: { fontSize: 13, color: CORES.textoSecundario },
  cinzaPequeno: { fontSize: 12, color: CORES.textoSecundario },
  destaque: { fontSize: 13, fontWeight: '600', color: CORES.douradoEscuro },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  celula: { width: '47.5%' },
  erro: { color: CORES.erro, fontSize: 15 },
});
