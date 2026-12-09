// "Aparência" ("/conta/aparencia"): a pessoa escolhe o tema do app.
//   - Igual ao celular (padrão): segue o claro/escuro dos Ajustes do aparelho
//   - Claro ou Escuro: fica sempre assim, não importa o celular
//
// As cores são montadas quando o app abre (veja config.js), então, para trocar,
// o app reinicia sozinho. A sessão continua: a pessoa não precisa entrar de novo.
import Ionicons from '@expo/vector-icons/Ionicons';
import { reloadAppAsync } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import {
  CHAVE_TEMA, CORES, MARCA, TEMA_ESCOLHIDO,
} from '../../../../config';

const OPCOES = [
  {
    valor: 'sistema', icone: 'phone-portrait-outline', titulo: 'Igual ao celular',
    detalhe: 'Fica claro de dia e escuro à noite, se o seu celular fizer isso',
  },
  { valor: 'claro', icone: 'sunny-outline', titulo: 'Claro', detalhe: 'Fundo branco, sempre' },
  { valor: 'escuro', icone: 'moon-outline', titulo: 'Escuro', detalhe: 'Fundo azul-marinho, cansa menos a vista à noite' },
];

export default function TelaAparencia() {
  const [escolhido, setEscolhido] = useState(TEMA_ESCOLHIDO);
  const [aplicando, setAplicando] = useState(false);
  const mudou = escolhido !== TEMA_ESCOLHIDO;

  async function aplicar() {
    setAplicando(true);
    try {
      await SecureStore.setItemAsync(CHAVE_TEMA, escolhido);
      await reloadAppAsync('Troca de tema');
    } catch {
      setAplicando(false);
      Alert.alert('Não deu para trocar agora', 'Feche o app e abra de novo para ver o tema novo.');
    }
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <Text style={estilos.explicacao}>Escolha as cores do app. Dá para mudar quando quiser.</Text>

      <View style={estilos.grupo} accessibilityRole="radiogroup">
        {OPCOES.map((opcao, i) => {
          const ativo = escolhido === opcao.valor;
          return (
            <Pressable
              key={opcao.valor}
              style={({ pressed }) => [
                estilos.item,
                i < OPCOES.length - 1 && estilos.itemComLinha,
                pressed && { backgroundColor: CORES.pressionado },
              ]}
              onPress={() => setEscolhido(opcao.valor)}
              accessibilityRole="radio"
              accessibilityState={{ checked: ativo }}
            >
              <Miniatura tema={opcao.valor} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.titulo}>{opcao.titulo}</Text>
                <Text style={estilos.detalhe}>{opcao.detalhe}</Text>
              </View>
              <Ionicons
                name={ativo ? 'radio-button-on' : 'radio-button-off'}
                size={24}
                color={ativo ? CORES.primaria : CORES.textoSecundario}
              />
            </Pressable>
          );
        })}
      </View>

      {mudou ? (
        <>
          <Pressable
            style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.8 }]}
            onPress={aplicar}
            disabled={aplicando}
            accessibilityRole="button"
          >
            {aplicando
              ? <ActivityIndicator color={CORES.sobreCor} />
              : <Text style={estilos.textoBotao}>Aplicar tema</Text>}
          </Pressable>
          <Text style={estilos.aviso}>
            O app reinicia rapidinho para trocar as cores. Você continua conectado.
          </Text>
        </>
      ) : null}
    </ScrollView>
  );
}

// Desenho pequenininho de uma tela em cada tema, para a pessoa ver antes de escolher.
// Usa as cores FIXAS (não as do tema atual): a miniatura do "Claro" é clara
// mesmo quando o app está escuro.
function Miniatura({ tema }) {
  if (tema === 'sistema') {
    return (
      <View style={[estilos.miniatura, { flexDirection: 'row', overflow: 'hidden' }]}>
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />
        <View style={{ flex: 1, backgroundColor: '#0C1427' }} />
      </View>
    );
  }
  const escuro = tema === 'escuro';
  return (
    <View style={[estilos.miniatura, { backgroundColor: escuro ? '#0C1427' : '#FFFFFF' }]}>
      <View style={[estilos.linhaMini, { backgroundColor: escuro ? '#ECEEF1' : '#1F1F1F', width: 22 }]} />
      <View style={[estilos.linhaMini, { backgroundColor: escuro ? '#A3AAB5' : '#6B6B6B', width: 16 }]} />
      <View style={[estilos.botaoMini, { backgroundColor: escuro ? MARCA.dourado : MARCA.azul }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  explicacao: { fontSize: 15, color: CORES.textoSecundario, marginBottom: 16, lineHeight: 21 },
  grupo: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 14 },
  itemComLinha: { borderBottomWidth: 1, borderBottomColor: CORES.borda },
  titulo: { fontSize: 16, color: CORES.texto, fontWeight: '600' },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  miniatura: {
    width: 40, height: 56, borderRadius: 8, borderWidth: 1, borderColor: CORES.borda,
    padding: 6, gap: 4,
  },
  linhaMini: { height: 4, borderRadius: 2 },
  botaoMini: { height: 8, borderRadius: 3, marginTop: 'auto' },
  botao: {
    marginTop: 24, backgroundColor: CORES.primaria, borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '700' },
  aviso: { textAlign: 'center', color: CORES.textoSecundario, fontSize: 13, marginTop: 10 },
});
