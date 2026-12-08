// Faixa "Sem internet" que aparece por cima de qualquer tela quando o celular
// perde a conexão, e some sozinha quando ela volta.
//
// Por que avisar? Sem isso, um botão que "não faz nada" parece app quebrado.
// Com o aviso, a pessoa entende que é a internet (e o que já estava na tela
// continua lá para ela ver).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetInfo } from '@react-native-community/netinfo';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


export default function AvisoSemInternet() {
  const { isConnected } = useNetInfo();
  const margens = useSafeAreaInsets();
  // null = ainda não sabe (logo ao abrir): não mostra nada para não piscar
  if (isConnected !== false) return null;
  return (
    <View
      pointerEvents="none"
      style={[estilos.faixa, { bottom: margens.bottom + 64 }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="cloud-offline-outline" size={18} color="#FFFFFF" />
      <Text style={estilos.texto}>Sem internet. Confira o Wi-Fi ou os dados móveis.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  faixa: {
    position: 'absolute', left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#2A2F36', // escuro nos dois temas: chama atenção sem assustar
    borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  texto: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', flex: 1 },
});
