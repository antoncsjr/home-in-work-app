// Balãozinho de dica que aparece SÓ NA PRIMEIRA VEZ (até a pessoa tocar em
// "Entendi"). Fica guardado no próprio celular que ela já viu: não é dado
// pessoal, é só um "sim, já vi" (igual à apresentação do app).
//
// Uso: const [mostrar, fechar] = useDicaVista('dica_arquivar');
//      {mostrar ? <BalaoDica titulo="..." itens={[...]} aoFechar={fechar} /> : null}
import Ionicons from '@expo/vector-icons/Ionicons';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES } from '../config';

// true = mostrar a dica; false = já viu (ou ainda lendo do celular: não pisca)
export function useDicaVista(chave) {
  const [mostrar, setMostrar] = useState(false);
  useEffect(() => {
    let ativa = true;
    SecureStore.getItemAsync(chave)
      .then((valor) => { if (ativa) setMostrar(valor !== 'sim'); })
      .catch(() => {}); // não deu para ler: melhor não mostrar
    return () => { ativa = false; };
  }, [chave]);

  const fechar = useCallback(() => {
    setMostrar(false);
    SecureStore.setItemAsync(chave, 'sim').catch(() => {
      // Sem problema: no pior caso, a dica aparece de novo na próxima vez
    });
  }, [chave]);

  return [mostrar, fechar];
}

// itens: [{ icone: 'archive-outline', texto: 'Arquivar: ...' }]
export default function BalaoDica({ titulo, itens, aoFechar }) {
  return (
    <View style={estilos.envelope} accessibilityRole="summary">
      <View style={estilos.balao}>
        <View style={estilos.topo}>
          <Ionicons name="bulb" size={18} color={CORES.dourado} />
          <Text style={estilos.titulo}>{titulo}</Text>
        </View>
        {itens.map((item) => (
          <View key={item.texto} style={estilos.linha}>
            <Ionicons name={item.icone} size={18} color={CORES.texto} style={{ marginTop: 1 }} />
            <Text style={estilos.texto}>{item.texto}</Text>
          </View>
        ))}
        <Pressable
          onPress={aoFechar}
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          hitSlop={6}
        >
          <Text style={estilos.textoBotao}>Entendi</Text>
        </Pressable>
      </View>
      {/* A "pontinha" do balão, apontando para o primeiro cartão logo abaixo */}
      <View style={estilos.ponta} />
    </View>
  );
}

const estilos = StyleSheet.create({
  envelope: { marginBottom: 14 },
  balao: {
    backgroundColor: CORES.cartao, borderRadius: 14, padding: 14, gap: 8,
    borderWidth: 1, borderColor: CORES.dourado,
  },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  linha: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  texto: { flex: 1, fontSize: 14, lineHeight: 20, color: CORES.texto },
  botao: {
    alignSelf: 'flex-end', marginTop: 2, paddingVertical: 7, paddingHorizontal: 16,
    borderRadius: 10, backgroundColor: CORES.primaria,
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 14, fontWeight: '700' },
  // Um quadradinho girado 45° com a mesma borda: vira o "bico" do balão
  ponta: {
    width: 14, height: 14, marginLeft: 36, marginTop: -8,
    backgroundColor: CORES.cartao, transform: [{ rotate: '45deg' }],
    borderRightWidth: 1, borderBottomWidth: 1, borderColor: CORES.dourado,
  },
});
