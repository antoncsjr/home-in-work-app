// "Etiqueta" colorida com o status do pedido (Aguardando resposta, Aceito...).
// Cada status tem uma cor, para a pessoa entender de relance, sem ler.
import { StyleSheet, Text, View } from 'react-native';

import { STATUS } from '../pedidos';

export default function EtiquetaStatus({ status }) {
  const info = STATUS[status] ?? { rotulo: status, cor: '#444441', fundo: '#F1EFE8' };
  return (
    <View style={[estilos.etiqueta, { backgroundColor: info.fundo }]}>
      <Text style={[estilos.texto, { color: info.cor }]}>{info.rotulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  texto: { fontSize: 12, fontWeight: '600' },
});
