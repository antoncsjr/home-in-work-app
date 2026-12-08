// Aviso para o PROFISSIONAL que não tem nenhum dia marcado na agenda.
//
// Dia que ele não marca no calendário = ele não atende nesse dia. Sem nenhum
// dia marcado (de amanhã em diante), nenhum cliente consegue contratá-lo:
// por isso o aviso aparece no Início e em "Meus serviços" até ele marcar os dias.
// Para quem só contrata (não oferece serviços), não aparece nada.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { lerAgenda } from '../api';
import { paraTexto } from './Calendario';
import { CORES } from '../config';
import { useSessao } from '../sessao';

// O cliente pede a partir de amanhã: o dia de hoje não conta
function temDiaAberto(agenda) {
  const hoje = new Date();
  const amanha = paraTexto(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1));
  return Boolean(agenda?.padrao) && (agenda?.dias ?? []).some((d) => d.data >= amanha);
}

export default function AvisoAgenda() {
  const { usuario, chamarLogado } = useSessao();
  const router = useRouter();
  // null = ainda não sabe (não mostra nada para não piscar)
  const [aberta, setAberta] = useState(null);
  const oferece = Boolean(usuario?.oferece_servicos);

  // Confere toda vez que a tela volta a aparecer: ao marcar os dias e voltar, o aviso some
  useFocusEffect(useCallback(() => {
    if (!oferece) return undefined;
    let ativa = true;
    lerAgenda(chamarLogado)
      .then((agenda) => { if (ativa) setAberta(temDiaAberto(agenda)); })
      .catch(() => {}); // sem internet: melhor não mostrar do que mostrar errado
    return () => { ativa = false; };
  }, [oferece, chamarLogado]));

  if (!oferece || aberta !== false) return null;
  return (
    <Pressable
      onPress={() => router.push('/conta/agenda')}
      style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel="Monte sua agenda para começar a receber pedidos. Toque para marcar os dias."
    >
      <Ionicons name="calendar-outline" size={26} color={CORES.douradoEscuro} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilos.titulo}>Monte sua agenda para receber pedidos</Text>
        <Text style={estilos.texto}>
          Você não tem dias marcados no calendário, então os clientes não conseguem te contratar.
          Marque os dias e horários em que você atende.
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={CORES.textoSecundario} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: CORES.douradoClaro, borderRadius: 14, padding: 14, marginTop: 16,
    borderWidth: 1, borderColor: CORES.dourado,
  },
  titulo: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  texto: { fontSize: 13, lineHeight: 18, color: CORES.textoSecundario },
});
