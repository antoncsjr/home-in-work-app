// "Esqueleto" de carregamento: blocos cinza no formato do conteúdo que vai
// chegar (em vez de uma bolinha girando). A pessoa já vê COMO a tela vai ser,
// e a espera parece menor. Os blocos "respiram" (ficam mais claros e mais
// escuros); quem pediu menos movimento no iPhone (Acessibilidade) vê parado.
import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';

import { CORES } from '../config';

// Uma animação só para todos os blocos da tela (ficam no mesmo ritmo)
const Pulso = createContext(null);

function ProvedorPulso({ children }) {
  // useState com função: cria o valor animado UMA vez só (e não a cada desenho)
  const [opacidade] = useState(() => new Animated.Value(1));
  const [semMovimento, setSemMovimento] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSemMovimento).catch(() => {});
  }, []);

  useEffect(() => {
    if (semMovimento) return undefined;
    const vaiEVolta = Animated.loop(Animated.sequence([
      Animated.timing(opacidade, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      Animated.timing(opacidade, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]));
    vaiEVolta.start();
    return () => vaiEVolta.stop();
  }, [semMovimento, opacidade]);

  return <Pulso.Provider value={opacidade}>{children}</Pulso.Provider>;
}

// Um bloco cinza. largura/altura como em qualquer estilo (número ou '60%')
export function Bloco({ largura = '100%', altura = 14, redondo = false, style }) {
  const opacidade = useContext(Pulso) ?? 1;
  return (
    <Animated.View
      style={[
        estilos.bloco,
        { width: largura, height: altura, opacity: opacidade },
        redondo && { borderRadius: altura / 2 },
        style,
      ]}
    />
  );
}

// Cartão de lista: bolinha (foto) + duas linhas de texto + preço
function Cartao() {
  return (
    <View style={estilos.cartao}>
      <Bloco largura={48} altura={48} redondo />
      <View style={{ flex: 1, gap: 8 }}>
        <Bloco largura="70%" altura={15} />
        <Bloco largura="45%" altura={12} />
      </View>
      <Bloco largura={56} altura={15} />
    </View>
  );
}

// Item da timeline do Início: nome em cima e a foto grande do trabalho
function Trabalho() {
  return (
    <View style={{ gap: 10, marginBottom: 24 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Bloco largura={40} altura={40} redondo />
        <View style={{ flex: 1, gap: 6 }}>
          <Bloco largura="50%" altura={14} />
          <Bloco largura="30%" altura={11} />
        </View>
      </View>
      <Bloco altura={260} style={{ borderRadius: 14 }} />
    </View>
  );
}

// Perfil do profissional: foto redonda, nome, nota e alguns serviços
function Perfil() {
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <Bloco largura={88} altura={88} redondo />
      <Bloco largura="55%" altura={22} />
      <Bloco largura="35%" altura={14} />
      <Bloco largura="70%" altura={12} />
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 20 }}>
        <Cartao />
        <Cartao />
      </View>
    </View>
  );
}

const FORMATOS = { cartao: Cartao, trabalho: Trabalho, perfil: Perfil };

// Uso: <Esqueleto formato="cartao" quantidade={6} />
export default function Esqueleto({ formato = 'cartao', quantidade = 5, style }) {
  const Formato = FORMATOS[formato];
  const vezes = formato === 'perfil' ? 1 : quantidade;
  return (
    <ProvedorPulso>
      {/* Para o leitor de tela, tudo isto é uma coisa só: "Carregando" */}
      <View
        style={[{ padding: 16 }, style]}
        accessible
        accessibilityLabel="Carregando"
        accessibilityRole="progressbar"
      >
        {Array.from({ length: vezes }, (_, i) => <Formato key={i} />)}
      </View>
    </ProvedorPulso>
  );
}

const estilos = StyleSheet.create({
  bloco: { backgroundColor: CORES.esqueleto, borderRadius: 6 },
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, marginBottom: 10,
  },
});
