// Layout RAIZ: o "esqueleto" que envolve todas as telas.
//
// No Expo Router, cada arquivo dentro de src/app/ vira uma tela:
//   src/app/login.js            -> tela "/login"
//   src/app/(abas)/(inicio)/index.js -> tela "/" (Início, dentro da barra de abas)
//   src/app/(abas)/(inicio,servicos,ganhos,perfil)/prestador/[id].js -> "/prestador/7"
//
// Stack = telas empilhadas: abrir um perfil "empilha" por cima do Início,
// e o botão voltar "desempilha".
import {
  DarkTheme, DefaultTheme, Stack, ThemeProvider,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { ProvedorApresentacao, useApresentacao } from '../apresentacao';
import { ProvedorAvisos } from '../avisos';
import AvisoSemInternet from '../componentes/AvisoSemInternet';
import { TituloComMarca } from '../componentes/Marca';
import { CORES, MODO_ESCURO } from '../config';
import { ProvedorNaoLidas } from '../naoLidas';
import { ProvedorDeSessao, useSessao } from '../sessao';

// Tema da navegação (cabeçalhos, fundo entre as telas, menus) com as cores do app.
// Sem isto, no modo escuro os cabeçalhos ficariam brancos no meio do app escuro.
const BASE = MODO_ESCURO ? DarkTheme : DefaultTheme;
const TEMA = {
  ...BASE,
  colors: {
    ...BASE.colors,
    primary: CORES.primaria,
    background: CORES.fundo,
    card: CORES.fundo,
    text: CORES.texto,
    border: CORES.borda,
  },
};

function Navegacao() {
  const { usuario, carregando } = useSessao();
  const { viu: viuApresentacao } = useApresentacao();

  // Enquanto confere se já tem alguém logado, mostra só um "carregando"
  // (senão a tela de login piscaria por um instante antes do Início)
  if (carregando || viuApresentacao === null) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: CORES.fundo }}>
        <ActivityIndicator size="large" color={CORES.primaria} />
      </View>
    );
  }

  const logado = usuario !== null;
  // Estado, cidade e telefone são obrigatórios. Quem não tem (conta antiga)
  // passa primeiro por "Complete seu cadastro". Quem calcula isso é a API.
  const completo = logado && usuario.cadastro_completo;
  // Primeira vez no app (e sem conta logada): as 3 telas de apresentação antes do login
  const apresentar = !logado && !viuApresentacao;
  return (
    <>
      {/* Relógio e bateria: letras brancas na apresentação (fundo azul).
          "auto" = letras escuras no tema claro e claras no escuro */}
      <StatusBar style={apresentar ? 'light' : 'auto'} />
      <Stack
        screenOptions={{
          headerTintColor: CORES.primaria, // cor do botão "voltar"
          headerTitleStyle: { color: CORES.texto },
          // Só o título, no centro (sem a logo, que empurrava o texto para o lado)
          headerTitle: (props) => <TituloComMarca {...props} />,
          headerBackButtonDisplayMode: 'minimal', // só a setinha, sem texto ao lado
          // Cabeçalho "sólido": o conteúdo da tela começa ABAIXO dele, e não por
          // baixo (no iPhone, o padrão novo é um cabeçalho transparente, "de vidro",
          // que deixava o primeiro item da lista escondido atrás do título)
          headerTransparent: false,
          headerStyle: { backgroundColor: CORES.fundo },
          contentStyle: { backgroundColor: CORES.fundo },
        }}
      >
        {/* Stack.Protected = "portão": as telas de dentro só existem se guard for true.
            Quando a pessoa entra ou sai, o portão muda e o app troca de tela sozinho. */}
        <Stack.Protected guard={completo}>
          {/* As 4 abas (Início, Serviços, Ganhos, Perfil). Cada aba tem a PRÓPRIA pilha
              de telas (perfil, pedido, chat...): a barra de abas fica sempre visível, como
              nas redes sociais. As telas de cada aba estão em src/app/(abas)/. */}
          <Stack.Screen name="(abas)" options={{ headerShown: false }} />
          {/* Guia rápido: cobre a tela toda, de baixo para cima, sem cabeçalho */}
          <Stack.Screen name="guia" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        </Stack.Protected>

        {/* Logado, mas faltando dados: só esta tela existe até completar */}
        <Stack.Protected guard={logado && !completo}>
          <Stack.Screen name="completar-cadastro" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={apresentar}>
          <Stack.Screen name="apresentacao" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={!logado && !apresentar}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="cadastro" options={{ title: '' }} />
          <Stack.Screen name="esqueci-senha" options={{ title: 'Esqueci minha senha' }} />
          {/* "Fale com a gente" de quem não consegue entrar (ex.: conta invadida) */}
          <Stack.Screen name="fale-conosco" options={{ title: 'Fale com a gente' }} />
          {/* Termos: abre pelo "Ler mais" do cadastro. Fica DENTRO deste portão:
              antes ficava fora, e o Expo Go, ao recarregar, podia reabrir o app
              direto nesta tela, sozinha, sem nada por baixo para voltar.
              "modal" = abre de baixo para cima, por cima do cadastro (padrão do iPhone) */}
          <Stack.Screen name="termos" options={{ title: 'Termos e privacidade', presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function LayoutRaiz() {
  return (
    // O provedor fica POR FORA de tudo, para qualquer tela conseguir usar useSessao()
    <ProvedorDeSessao>
      {/* Lembra se a pessoa já viu a apresentação (só na primeira vez) */}
      <ProvedorApresentacao>
        {/* Dentro da sessão, porque precisa saber quem está logado */}
        <ProvedorNaoLidas>
          {/* Avisos (sininho e banners): também precisa saber quem está logado */}
          <ProvedorAvisos>
            <ThemeProvider value={TEMA}>
              <Navegacao />
            </ThemeProvider>
            {/* Por cima de tudo: aparece em qualquer tela quando a internet cai */}
            <AvisoSemInternet />
          </ProvedorAvisos>
        </ProvedorNaoLidas>
      </ProvedorApresentacao>
    </ProvedorDeSessao>
  );
}
