// O sininho do Início: mostra quantos avisos não lidos existem e abre a lista.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAvisos } from '../avisos';
import { CORES } from '../config';

export default function Sininho() {
  const { naoLidos } = useAvisos();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/avisos')}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={naoLidos > 0 ? `Avisos, ${naoLidos} não lidos` : 'Avisos'}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
    >
      <Ionicons name={naoLidos > 0 ? 'notifications' : 'notifications-outline'} size={26} color={CORES.texto} />
      {naoLidos > 0 ? (
        <View style={estilos.bolinha}>
          {/* Mais de 9: "9+" (número grande não cabe na bolinha) */}
          <Text style={estilos.numero}>{naoLidos > 9 ? '9+' : naoLidos}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  bolinha: {
    position: 'absolute', top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9,
    backgroundColor: CORES.erro, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  numero: { color: CORES.sobreCor, fontSize: 11, fontWeight: '700' },
});
