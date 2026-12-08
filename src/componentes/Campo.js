// Rótulo + caixa de texto, sempre com o mesmo visual.
// Fica em "componentes" (e não dentro de src/app/) porque tudo que está em
// src/app/ vira TELA no Expo Router; aqui é só uma peça usada por várias telas.
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { CORES } from '../config';
import EntradaSenha from './EntradaSenha';

export default function Campo({ rotulo, valor, aoMudar, multiline, ...resto }) {
  // Campo de senha: ganha o botão de "olho" para mostrar o que foi digitado
  if (resto.secureTextEntry) {
    const { secureTextEntry: _escondida, ...outros } = resto;
    return (
      <View style={{ marginBottom: 16 }}>
        <Text style={estilos.rotulo}>{rotulo}</Text>
        <EntradaSenha
          estilo={estilos.entrada}
          value={valor}
          onChangeText={aoMudar}
          accessibilityLabel={rotulo}
          {...outros}
        />
      </View>
    );
  }
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <TextInput
        style={[estilos.entrada, multiline && estilos.entradaGrande]}
        value={valor}
        onChangeText={aoMudar}
        multiline={multiline}
        placeholderTextColor={CORES.textoSecundario}
        accessibilityLabel={rotulo}
        {...resto}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginBottom: 6 },
  entrada: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto,
  },
  entradaGrande: { minHeight: 110, textAlignVertical: 'top' },
});
