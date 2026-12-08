// Selo de PERFIL VERIFICADO: a equipe do Home In Work conferiu a identidade
// do profissional. Pequeno (ao lado do nome) ou com texto (no perfil).
import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { CORES } from '../config';

const EXPLICACAO = 'A equipe do Home In Work conferiu a identidade deste profissional com um documento com foto.';

export default function SeloVerificado({ comTexto = false, tamanho = 16 }) {
  if (!comTexto) {
    return (
      <Ionicons
        name="checkmark-circle"
        size={tamanho}
        color={CORES.douradoEscuro}
        accessibilityLabel="Perfil verificado"
      />
    );
  }
  // Com texto: tocar explica o que o selo quer dizer
  return (
    <Pressable
      style={estilos.selo}
      onPress={() => Alert.alert('Perfil verificado', EXPLICACAO)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Perfil verificado. Toque para saber mais."
    >
      <Ionicons name="checkmark-circle" size={tamanho} color={CORES.douradoEscuro} />
      <Text style={estilos.texto}>Perfil verificado</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  selo: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: CORES.douradoClaro,
  },
  texto: { fontSize: 13, fontWeight: '600', color: CORES.douradoEscuro },
});
