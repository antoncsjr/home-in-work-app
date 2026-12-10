// Apresentação ("/apresentacao"): 3 telas que explicam o app na primeira vez.
// Arrasta para o lado (ou toca em "Próximo"); "Pular" vai direto para o login.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApresentacao } from '../apresentacao';
import { MarcaCompleta } from '../componentes/Marca';
import { MARCA } from '../config';

const TELAS = [
  {
    icone: 'search',
    titulo: 'Profissionais perto de você',
    texto: 'Eletricista, diarista, encanador e muito mais. Filtre por cidade, nota e preço, e veja as avaliações de quem já contratou.',
  },
  {
    icone: 'chatbubbles',
    titulo: 'Combine tudo pelo app',
    texto: 'Escolha o horário na agenda do profissional, receba o orçamento e converse pelo chat, sem precisar passar seu telefone.',
  },
  {
    icone: 'shield-checkmark',
    titulo: 'Pagamento protegido',
    texto: 'O dinheiro fica guardado e só vai para o profissional quando você confirma que o serviço ficou pronto.',
  },
];

export default function TelaApresentacao() {
  const { marcarComoVista } = useApresentacao();
  const { width: largura } = useWindowDimensions();
  const margens = useSafeAreaInsets();
  const rolagem = useRef(null);
  const [atual, setAtual] = useState(0);
  const ultima = atual === TELAS.length - 1;

  function proximo() {
    if (ultima) {
      marcarComoVista(); // o "portão" do _layout troca para o login sozinho
      return;
    }
    rolagem.current?.scrollTo({ x: largura * (atual + 1), animated: true });
    setAtual(atual + 1);
  }

  return (
    <View style={[estilos.tela, { paddingTop: margens.top, paddingBottom: margens.bottom + 16 }]}>
      <View style={estilos.topo}>
        <MarcaCompleta claro />
        {!ultima ? (
          <Pressable style={estilos.botaoPular} onPress={marcarComoVista} hitSlop={12} accessibilityRole="button">
            <Text style={estilos.pular}>Pular</Text>
          </Pressable>
        ) : null}
      </View>

      {/* pagingEnabled: o arrasto para sempre numa tela inteira, como um carrossel */}
      <ScrollView
        ref={rolagem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setAtual(Math.round(e.nativeEvent.contentOffset.x / largura))}
      >
        {TELAS.map((tela) => (
          <View key={tela.titulo} style={[estilos.pagina, { width: largura }]}>
            <View style={estilos.circulo}>
              <Ionicons name={tela.icone} size={64} color={MARCA.dourado} />
            </View>
            <Text style={estilos.titulo} accessibilityRole="header">{tela.titulo}</Text>
            <Text style={estilos.texto}>{tela.texto}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={estilos.pontos} accessible accessibilityLabel={`Tela ${atual + 1} de ${TELAS.length}`}>
        {TELAS.map((tela, i) => (
          <View key={tela.titulo} style={[estilos.ponto, i === atual && estilos.pontoAtual]} />
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.8 }]}
        onPress={proximo}
        accessibilityRole="button"
      >
        <Text style={estilos.textoBotao}>{ultima ? 'Começar' : 'Próximo'}</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: MARCA.azul },
  // A marca no centro; o "Pular" fica por cima, no canto direito (sem empurrar a marca)
  topo: { height: 52, alignItems: 'center', justifyContent: 'center' },
  botaoPular: { position: 'absolute', right: 24 },
  pular: { color: '#FFFFFF', fontSize: 16, opacity: 0.85 },
  pagina: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, gap: 18 },
  circulo: {
    width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 12,
  },
  titulo: { color: '#FFFFFF', fontSize: 26, fontWeight: '700', textAlign: 'center' },
  texto: { color: '#FFFFFF', fontSize: 16, lineHeight: 24, textAlign: 'center', opacity: 0.9 },
  pontos: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 24 },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  pontoAtual: { width: 24, backgroundColor: MARCA.dourado },
  botao: {
    marginHorizontal: 24, backgroundColor: MARCA.dourado, borderRadius: 12,
    paddingVertical: 16, alignItems: 'center',
  },
  textoBotao: { color: MARCA.azul, fontSize: 17, fontWeight: '700' },
});
