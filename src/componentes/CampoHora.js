// Escolher um horário (em minutos desde a meia-noite) com setinhas, sem
// relógio de girar. Usado na agenda e ao propor outro horário num pedido.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES } from '../config';

const PASSO = 5; // os minutos andam de 5 em 5

// Escolher a hora sem relógio de girar: setinhas para a hora e para os minutos
// (de 5 em 5). Os minutos dão a volta (55 -> 00) sem mexer na hora.
export default function CampoHora({ rotulo, valor, aoMudar }) {
  const hora = Math.floor(valor / 60);
  const minuto = valor % 60;
  const mudarHora = (passo) => aoMudar(((hora + passo + 24) % 24) * 60 + minuto);
  const mudarMinuto = (passo) => aoMudar(hora * 60 + ((minuto + passo + 60) % 60));
  return (
    <View style={estilos.campoHora}>
      <Text style={estilos.rotuloHora}>{rotulo}</Text>
      <View style={estilos.relogio}>
        <Roda
          valor={String(hora).padStart(2, '0')}
          aoSubir={() => mudarHora(1)}
          aoDescer={() => mudarHora(-1)}
          rotulo={`${rotulo}, hora`}
        />
        <Text style={estilos.doisPontos}>:</Text>
        <Roda
          valor={String(minuto).padStart(2, '0')}
          aoSubir={() => mudarMinuto(PASSO)}
          aoDescer={() => mudarMinuto(-PASSO)}
          rotulo={`${rotulo}, minutos`}
        />
      </View>
    </View>
  );
}

function Roda({ valor, aoSubir, aoDescer, rotulo }) {
  return (
    <View style={estilos.roda}>
      <Pressable onPress={aoSubir} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${rotulo}: mais`}>
        <Ionicons name="chevron-up" size={26} color={CORES.primaria} />
      </Pressable>
      <Text style={estilos.numeroHora}>{valor}</Text>
      <Pressable onPress={aoDescer} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${rotulo}: menos`}>
        <Ionicons name="chevron-down" size={26} color={CORES.primaria} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  campoHora: { alignItems: 'center', gap: 4 },
  rotuloHora: { fontSize: 13, fontWeight: '600', color: CORES.textoSecundario },
  relogio: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4,
  },
  roda: { alignItems: 'center' },
  numeroHora: { fontSize: 28, fontWeight: '700', color: CORES.texto, minWidth: 40, textAlign: 'center' },
  doisPontos: { fontSize: 26, fontWeight: '700', color: CORES.texto },
});
