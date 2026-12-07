// Foto redonda do prestador. Sem foto, mostra as iniciais (como no WhatsApp).
// Fica em "componentes" porque várias telas usam: escrevemos uma vez só.
import { Image, StyleSheet, Text, View } from 'react-native';

import { urlDaImagem } from '../api';
import { CORES } from '../config';
import { iniciais } from '../formatar';

export default function Avatar({ nome, foto, tamanho = 44 }) {
  const redondo = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };

  if (foto) {
    // accessibilityLabel: o leitor de tela fala "Foto de João Silva"
    return <Image source={{ uri: urlDaImagem(foto) }} style={redondo} accessibilityLabel={`Foto de ${nome}`} />;
  }
  return (
    <View style={[estilos.circulo, redondo]}>
      <Text style={[estilos.letras, { fontSize: tamanho * 0.36 }]}>{iniciais(nome)}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  circulo: { backgroundColor: CORES.primariaClara, alignItems: 'center', justifyContent: 'center' },
  letras: { color: CORES.primaria, fontWeight: '600' },
});
