// Ponto de partida do app. Por enquanto decide só uma coisa:
// ninguém logado -> tela de login; alguém logado -> tela de boas-vindas.
// (Na próxima etapa entra a navegação de verdade, com várias telas.)
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES } from './src/config';
import TelaLogin from './src/telas/TelaLogin';

export default function App() {
  // null = ninguém logado. Depois do login: { usuario, tokens }
  const [sessao, setSessao] = useState(null);

  if (!sessao) {
    return (
      <>
        <TelaLogin aoEntrar={setSessao} />
        <StatusBar style="dark" />
      </>
    );
  }

  const primeiroNome = sessao.usuario.nome.split(' ')[0];
  return (
    <View style={estilos.tela}>
      <Text style={estilos.titulo}>Olá, {primeiroNome}!</Text>
      <Text style={estilos.texto}>
        Você entrou como {sessao.usuario.tipo === 'prestador' ? 'prestador' : 'cliente'}.
      </Text>
      <Pressable style={estilos.botaoSair} onPress={() => setSessao(null)} accessibilityRole="button">
        <Text style={estilos.textoSair}>Sair</Text>
      </Pressable>
      <StatusBar style="dark" />
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1, backgroundColor: CORES.fundo, alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  titulo: { fontSize: 28, fontWeight: '700', color: CORES.texto },
  texto: { fontSize: 16, color: CORES.textoSecundario, marginTop: 8 },
  botaoSair: {
    marginTop: 32, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 32,
  },
  textoSair: { fontSize: 16, color: CORES.texto },
});
