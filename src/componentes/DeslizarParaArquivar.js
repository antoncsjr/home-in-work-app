// Deslizar o cartão da ESQUERDA para a DIREITA para arquivar (como arquivar
// uma conversa no WhatsApp). Enquanto o dedo arrasta, aparece por trás a faixa
// "Arquivar"; soltou depois de mais ou menos 1/3 da tela (ou com um "peteleco"
// rápido), o cartão sai da tela e o pedido vai para o Histórico. Soltou antes,
// ele volta para o lugar.
//
// Feito com o PanResponder e o Animated que já vêm no React Native, sem
// biblioteca a mais (a de gestos instalada é de outra versão que a do Expo Go).
//
// Acessibilidade: quem usa leitor de tela não consegue "arrastar"; por isso o
// cartão (em quem usa este componente) oferece a ação "Arquivar" no menu de
// ações do leitor.
//
// demonstrar: na primeira vez, o cartão dá um "empurrãozinho" sozinho para a
// direita e volta, mostrando a faixa "Arquivar" (junto com o balão de dica).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import {
  Animated, PanResponder, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';

import { CORES } from '../config';

export default function DeslizarParaArquivar({ children, aoArquivar, ativo = true, demonstrar = false }) {
  const { width: largura } = useWindowDimensions();
  const [x] = useState(() => new Animated.Value(0));

  const gesto = useMemo(() => {
    const voltar = () => Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
    // Só "pega" o toque quando o arrasto é claramente para a DIREITA e mais
    // de lado do que para baixo: assim a lista continua rolando normalmente
    const arrastoDeLado = (_, g) => g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2;
    return PanResponder.create({
      onMoveShouldSetPanResponder: arrastoDeLado,
      // "Capture": decide ANTES do botão do cartão, senão o arrasto vira um toque
      // que abre o pedido
      onMoveShouldSetPanResponderCapture: arrastoDeLado,
      onPanResponderMove: (_, g) => x.setValue(Math.max(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (g.dx > largura * 0.35 || (g.dx > 40 && g.vx > 0.8)) {
          Animated.timing(x, { toValue: largura, duration: 180, useNativeDriver: true })
            .start(() => aoArquivar());
        } else {
          voltar();
        }
      },
      // Enquanto arrasta, a lista não "rouba" o gesto para rolar
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: voltar,
    });
  }, [x, largura, aoArquivar]);

  useEffect(() => {
    if (!demonstrar) return undefined;
    // Espera a tela aparecer, anda um pouco para a direita e volta (duas vezes)
    const ida = Animated.timing(x, { toValue: 90, duration: 350, useNativeDriver: true });
    const volta = Animated.timing(x, { toValue: 0, duration: 300, useNativeDriver: true });
    const animacao = Animated.sequence([Animated.delay(700), ida, volta, Animated.delay(250), ida, volta]);
    animacao.start();
    return () => animacao.stop();
  }, [demonstrar, x]);

  if (!ativo) return children;

  // A faixa de trás aparece aos poucos conforme o cartão anda
  const opacidade = x.interpolate({ inputRange: [0, 60], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <View style={estilos.moldura}>
      <Animated.View
        style={[estilos.fundo, { opacity: opacidade }]}
        // Só um desenho de fundo: o leitor de tela não precisa ler
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        aria-hidden
      >
        <Ionicons name="archive" size={22} color={CORES.sobreCor} />
        <Text style={estilos.textoFundo}>Arquivar</Text>
      </Animated.View>
      <Animated.View style={[estilos.frente, { transform: [{ translateX: x }] }]} {...gesto.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const estilos = StyleSheet.create({
  moldura: { marginBottom: 10, borderRadius: 14, overflow: 'hidden' },
  fundo: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: CORES.primaria,
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20,
  },
  textoFundo: { color: CORES.sobreCor, fontSize: 15, fontWeight: '700' },
  // Fundo cheio na frente, para a faixa de trás só aparecer quando o cartão anda
  frente: { backgroundColor: CORES.fundo, borderRadius: 14 },
});
