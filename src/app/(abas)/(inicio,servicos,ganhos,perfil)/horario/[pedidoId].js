// "Propor outro horário" ("/horario/5"): o profissional escolhe outro dia, a
// hora de começar e QUANTO TEMPO o trabalho leva. O cliente recebe um aviso e
// aceita ou recusa no pedido. Nada muda no pedido antes do cliente aceitar.
// Ex.: o cliente pediu "terça às 14h", mas a pintura leva o dia inteiro:
// o profissional propõe "quarta às 8h, 8 horas".
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, proporHorario, verPedido } from '../../../../api';
import Calendario, { deTexto, paraTexto } from '../../../../componentes/Calendario';
import CampoHora from '../../../../componentes/CampoHora';
import { CORES } from '../../../../config';
import { textoAte, textoDuracao } from '../../../../duracao';
import { formatarDataHora, paraFormatoDaApi } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

const DIAS_A_FRENTE = 92; // o mesmo limite da API (3 meses)
const PASSO_DURACAO = 30; // a duração anda de meia em meia hora
const DURACAO_MAXIMA = 720; // 12 horas

export default function TelaProporHorario() {
  const { pedidoId } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [pedido, setPedido] = useState(null);
  const [dia, setDia] = useState(null); // "AAAA-MM-DD"
  const [comeco, setComeco] = useState(8 * 60); // minutos desde a meia-noite
  const [duracao, setDuracao] = useState(60);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const { hoje, ultimo } = useMemo(() => {
    const agora = new Date();
    return {
      hoje: new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()),
      ultimo: new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + DIAS_A_FRENTE),
    };
  }, []);

  // Começa com o que o cliente pediu: fica fácil mudar só a duração, ou só a hora
  useEffect(() => {
    verPedido(chamarLogado, pedidoId)
      .then((p) => {
        const quando = new Date(p.data_desejada);
        setPedido(p);
        setDia(paraTexto(quando));
        setComeco(quando.getHours() * 60 + quando.getMinutes());
        setDuracao(p.duracao_minutos ?? 60);
      })
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir o pedido.'));
  }, [chamarLogado, pedidoId]);

  if (!pedido) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  // Junta o dia escolhido com a hora de começar
  const base = dia ? deTexto(dia) : null;
  const dataEscolhida = base
    ? new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.floor(comeco / 60), comeco % 60)
    : null;
  const terminaAmanha = comeco + duracao > 24 * 60;
  const jaPassou = dataEscolhida !== null && dataEscolhida <= new Date();

  async function enviar() {
    if (!dataEscolhida) return setErro('Escolha o dia.');
    if (jaPassou) return setErro('Escolha um horário que ainda não passou.');
    if (terminaAmanha) return setErro('O trabalho precisa terminar no mesmo dia. Comece mais cedo ou diminua a duração.');
    setErro('');
    setEnviando(true);
    try {
      await proporHorario(chamarLogado, pedido.id, paraFormatoDaApi(dataEscolhida), duracao);
      router.back(); // o pedido se atualiza sozinho e mostra a proposta
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível mandar o horário.');
      setEnviando(false);
    }
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <Text style={estilos.texto}>
        {pedido.cliente.nome.split(' ')[0]} pediu para {formatarDataHora(pedido.data_desejada)}. Proponha o dia, a
        hora e quanto tempo o trabalho leva. O pedido só muda se o cliente aceitar.
      </Text>

      <Text style={estilos.rotulo}>Dia</Text>
      <Calendario
        marcados={dia ? new Set([dia]) : new Set()}
        podeTocar={(texto) => texto >= paraTexto(hoje) && texto <= paraTexto(ultimo)}
        aoTocar={setDia}
        primeiroMes={dia ? deTexto(dia) : hoje}
        ultimoMes={ultimo}
      />

      <View style={estilos.linhaHora}>
        <CampoHora rotulo="Começa" valor={comeco} aoMudar={setComeco} />
        <View style={estilos.campoDuracao}>
          <Text style={estilos.rotuloPequeno}>Leva</Text>
          <View style={estilos.duracao}>
            <Pressable
              onPress={() => setDuracao((d) => Math.max(PASSO_DURACAO, d - PASSO_DURACAO))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Menos meia hora"
            >
              <Ionicons name="remove-circle-outline" size={30} color={CORES.primaria} />
            </Pressable>
            <Text style={estilos.textoDuracao}>{textoDuracao(duracao).replace(/ \(.*\)/, '')}</Text>
            <Pressable
              onPress={() => setDuracao((d) => Math.min(DURACAO_MAXIMA, d + PASSO_DURACAO))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Mais meia hora"
            >
              <Ionicons name="add-circle-outline" size={30} color={CORES.primaria} />
            </Pressable>
          </View>
        </View>
      </View>

      {dataEscolhida ? (
        <Text style={estilos.resumo}>
          {formatarDataHora(dataEscolhida)}, {textoAte(dataEscolhida, duracao)}
          {' '}({textoDuracao(duracao)}){'\n'}
          <Text style={estilos.nota}>Se você tem pausa (almoço) nesse dia, o trabalho termina mais tarde.</Text>
        </Text>
      ) : null}

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
        onPress={enviar}
        disabled={enviando}
        accessibilityRole="button"
      >
        {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Mandar para o cliente</Text>}
      </Pressable>
      <Text style={[estilos.nota, { textAlign: 'center' }]}>
        Combine os detalhes pelo chat, se precisar. Mandar de novo substitui esta proposta.
      </Text>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  texto: { fontSize: 15, lineHeight: 21, color: CORES.textoSecundario, marginBottom: 16 },
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginBottom: 8 },
  rotuloPequeno: { fontSize: 13, fontWeight: '600', color: CORES.textoSecundario },
  linhaHora: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start', marginTop: 20 },
  campoDuracao: { alignItems: 'center', gap: 4 },
  duracao: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 104,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, paddingHorizontal: 12,
  },
  textoDuracao: { fontSize: 24, fontWeight: '700', color: CORES.texto, minWidth: 64, textAlign: 'center' },
  resumo: { fontSize: 15, fontWeight: '600', color: CORES.texto, marginTop: 20, lineHeight: 22 },
  nota: { fontSize: 12, fontWeight: '400', color: CORES.textoSecundario, marginTop: 8 },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
});
