// Guia rápido ("/guia"): a "primeira ajuda" depois de entrar no app.
// Abre sozinho UMA vez (na primeira vez que a pessoa chega às abas) e pode
// ser revisto quando quiser em Perfil > Como usar o app.
//
// Por que, se já existe a apresentação? A apresentação (antes do login) conta
// O QUE é o app. Este guia mostra ONDE fica cada coisa, já dentro dele: o app
// é para todo tipo de pessoa, inclusive quem não tem costume com celular.
//
// Mesmo jeito da apresentação: arrasta para o lado ou toca em "Próximo";
// "Pular" fecha. Para quem oferece serviços, entra uma tela sobre os Ganhos.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MARCA } from '../config';
import { useSessao } from '../sessao';

function montarTelas(usuario) {
  const primeiroNome = usuario.nome.split(' ')[0];
  return [
    {
      icone: 'hand-left',
      titulo: `Olá, ${primeiroNome}!`,
      texto: 'Vamos mostrar rapidinho onde fica cada coisa. Leva menos de um minuto.',
    },
    {
      icone: 'home',
      titulo: 'Início: encontre quem precisa',
      texto: 'Busque pelo serviço, filtre por cidade, nota e preço, e toque no profissional para ver o perfil e as avaliações.',
    },
    {
      icone: 'calendar',
      titulo: 'Escolha o horário',
      texto: 'No pedido, você escolhe um dia livre na agenda do profissional. O horário fica guardado para você até ele responder.',
    },
    {
      icone: 'receipt',
      titulo: 'Serviços: acompanhe tudo',
      texto: 'Veja seus pedidos, converse pelo chat e aceite o orçamento. Terminou? Deslize o pedido para a direita para arquivar.',
    },
    {
      icone: 'shield-checkmark',
      titulo: 'Pague sempre pelo app',
      texto: 'O dinheiro fica guardado e só vai para o profissional quando você confirma que ficou pronto. Fora do app, não tem essa proteção.',
    },
    ...(usuario.oferece_servicos ? [{
      icone: 'wallet',
      titulo: 'Ganhos: o que você recebe',
      texto: 'Abra sua conta de recebimento na aba Ganhos. Quando o cliente confirma o serviço, o dinheiro cai nela.',
    }] : []),
    {
      icone: 'person',
      titulo: 'Perfil: do seu jeito',
      texto: 'Ofereça seus serviços com a mesma conta, escolha o tema claro ou escuro e veja este guia de novo em “Como usar o app”.',
    },
  ];
}

export default function TelaGuia() {
  const { usuario } = useSessao();
  const router = useRouter();
  const { width: largura } = useWindowDimensions();
  const margens = useSafeAreaInsets();
  const rolagem = useRef(null);
  const [atual, setAtual] = useState(0);
  const telas = montarTelas(usuario);
  const ultima = atual === telas.length - 1;

  function fechar() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function proximo() {
    if (ultima) {
      fechar();
      return;
    }
    rolagem.current?.scrollTo({ x: largura * (atual + 1), animated: true });
    setAtual(atual + 1);
  }

  return (
    <View style={[estilos.tela, { paddingTop: margens.top, paddingBottom: margens.bottom + 16 }]}>
      <View style={estilos.topo}>
        {!ultima ? (
          <Pressable onPress={fechar} hitSlop={12} accessibilityRole="button">
            <Text style={estilos.pular}>Pular</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={rolagem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setAtual(Math.round(e.nativeEvent.contentOffset.x / largura))}
      >
        {telas.map((tela) => (
          <View key={tela.titulo} style={[estilos.pagina, { width: largura }]}>
            <View style={estilos.circulo}>
              <Ionicons name={tela.icone} size={60} color={MARCA.dourado} />
            </View>
            <Text style={estilos.titulo} accessibilityRole="header">{tela.titulo}</Text>
            <Text style={estilos.texto}>{tela.texto}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={estilos.pontos} accessible accessibilityLabel={`Passo ${atual + 1} de ${telas.length}`}>
        {telas.map((tela, i) => (
          <View key={tela.titulo} style={[estilos.ponto, i === atual && estilos.pontoAtual]} />
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.8 }]}
        onPress={proximo}
        accessibilityRole="button"
      >
        <Text style={estilos.textoBotao}>{ultima ? 'Começar a usar' : 'Próximo'}</Text>
      </Pressable>
    </View>
  );
}

// Cores fixas da marca (como a apresentação): o guia é igual nos dois temas
const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: MARCA.azul },
  topo: { height: 44, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 24 },
  pular: { color: '#FFFFFF', fontSize: 16, opacity: 0.85 },
  pagina: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, gap: 18 },
  circulo: {
    width: 130, height: 130, borderRadius: 65, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 12,
  },
  titulo: { color: '#FFFFFF', fontSize: 24, fontWeight: '700', textAlign: 'center' },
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
