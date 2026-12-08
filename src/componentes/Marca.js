// A marca "home in work" espalhada pelo app, como fazem Instagram e YouTube:
//
// - No Início (a "vitrine" do app), a marca completa no canto de cima à
//   esquerda: logo + "home in work", com o "in" dourado igual ao do login.
// - Em todas as outras telas, a logo pequena ao lado do título do cabeçalho.
//   Discreta (do tamanho do texto), mas sempre à vista, sem roubar espaço.
//
// Também moram aqui a seta de voltar das abas (BotaoVoltar), que usa o mesmo
// lugar do cabeçalho.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES, MODO_ESCURO } from '../config';

const LOGO = require('../../assets/icon.png');

// Título do cabeçalho com a logo pequena à esquerda.
// O React Navigation chama com { children } = o título da tela.
export function TituloComMarca({ children }) {
  return (
    <View style={estilos.linhaTitulo}>
      <Image source={LOGO} style={estilos.logoPequena} accessibilityIgnoresInvertColors />
      <Text style={estilos.titulo} numberOfLines={1}>{children}</Text>
    </View>
  );
}

// Marca completa (logo + nome), usada no topo do Início
export function MarcaCompleta() {
  return (
    <View style={estilos.linhaMarca} accessibilityRole="header" accessibilityLabel="Home In Work">
      <Image source={LOGO} style={estilos.logoMedia} accessibilityIgnoresInvertColors />
      <Text style={estilos.nome}>
        home <Text style={estilos.destaque}>in</Text> work
      </Text>
    </View>
  );
}

// Setinha "voltar", do mesmo jeito da que aparece nas outras telas
export function BotaoVoltar({ onPress }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
      style={({ pressed }) => [estilos.voltar, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name="chevron-back" size={26} color={CORES.primaria} />
    </Pressable>
  );
}

// Seta das abas (Busca, Serviços e Perfil): aparece SEMPRE. O Início não tem:
// ele é a "casa" do app (como o feed do Instagram), o ponto de onde tudo parte.
// Volta para a aba em que a pessoa estava antes; se não houver uma (acabou
// de abrir o app, por exemplo), volta para o Início, a "casa" do app.
//
// Recebe a "navigation" da aba pelas props porque o cabeçalho das abas fica
// FORA da aba: lá dentro, useNavigation() devolveria a navegação de fora.
export function SetaDasAbas({ navigation }) {
  function voltar() {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('index');
  }
  return <BotaoVoltar onPress={voltar} />;
}

const estilos = StyleSheet.create({
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 260 },
  logoPequena: { width: 24, height: 24, borderRadius: 6 },
  titulo: { fontSize: 17, fontWeight: '700', color: CORES.texto, flexShrink: 1 },
  linhaMarca: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoMedia: { width: 32, height: 32, borderRadius: 8 },
  // Mesmas cores do nome no login (no escuro, o azul sumiria no fundo)
  nome: {
    fontSize: 22, fontWeight: '600', letterSpacing: 0.3,
    color: MODO_ESCURO ? CORES.texto : CORES.primaria,
  },
  destaque: { color: CORES.dourado },
  voltar: { paddingHorizontal: 10, paddingVertical: 4 },
});
