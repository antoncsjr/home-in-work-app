// Pergunta "tem certeza?" antes de uma ação que não tem volta.
//
// No celular, usa o alerta nativo com os botões Cancelar / <ação>.
// No navegador, o Alert do React Native não mostra botões, então usamos o
// confirm() do próprio navegador. Devolve true se a pessoa confirmou.
import { Alert, Platform } from 'react-native';

export function confirmar({ titulo, mensagem, textoSim = 'Confirmar', perigoso = false }) {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm(mensagem ? `${titulo}\n\n${mensagem}` : titulo));
  }
  return new Promise((resolver) => {
    Alert.alert(titulo, mensagem, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolver(false) },
      { text: textoSim, style: perigoso ? 'destructive' : 'default', onPress: () => resolver(true) },
    ], { cancelable: true, onDismiss: () => resolver(false) });
  });
}
