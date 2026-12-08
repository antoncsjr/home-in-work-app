// Caixa de senha com o botão de "olho" (mostrar / esconder).
//
// No celular é fácil errar uma letra sem ver o que digitou. O olho deixa a
// pessoa conferir antes de mandar. Começa sempre ESCONDIDA (alguém pode estar
// olhando a tela) e só mostra quando a pessoa pede.
//
// "estilo" é o visual da caixa (borda, cantos, espaçamento) de cada tela; o
// texto e o olho ficam lá dentro, lado a lado.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { CORES } from '../config';

export default function EntradaSenha({ estilo, ...resto }) {
  const [ver, setVer] = useState(false);
  return (
    <View style={[estilo, estilos.caixa]}>
      <TextInput
        placeholderTextColor={CORES.textoSecundario}
        autoCapitalize="none"
        autoCorrect={false}
        {...resto}
        style={estilos.texto}
        secureTextEntry={!ver}
      />
      <Pressable
        onPress={() => setVer((v) => !v)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={ver ? 'Esconder senha' : 'Mostrar senha'}
      >
        <Ionicons name={ver ? 'eye-off-outline' : 'eye-outline'} size={22} color={CORES.textoSecundario} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // padding 0: o espaçamento já vem da caixa (o "estilo" de cada tela)
  texto: { flex: 1, fontSize: 16, color: CORES.texto, padding: 0, outlineStyle: 'none' },
});
