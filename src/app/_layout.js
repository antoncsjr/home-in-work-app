// Layout RAIZ: o "esqueleto" que envolve todas as telas.
//
// No Expo Router, cada arquivo dentro de src/app/ vira uma tela:
//   src/app/login.js            -> tela "/login"
//   src/app/index.js            -> tela "/" (Início)
//   src/app/prestador/[id].js   -> tela "/prestador/7" ([id] = parte que muda)
//
// Stack = telas empilhadas: abrir um perfil "empilha" por cima do Início,
// e o botão voltar "desempilha".
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { CORES } from '../config';
import { ProvedorDeSessao, useSessao } from '../sessao';

function Navegacao() {
  const { usuario, carregando } = useSessao();

  // Enquanto confere se já tem alguém logado, mostra só um "carregando"
  // (senão a tela de login piscaria por um instante antes do Início)
  if (carregando) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: CORES.fundo }}>
        <ActivityIndicator size="large" color={CORES.primaria} />
      </View>
    );
  }

  const logado = usuario !== null;
  return (
    <Stack
      screenOptions={{
        headerTintColor: CORES.primaria, // cor do botão "voltar"
        headerTitleStyle: { color: CORES.texto },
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
      <Stack.Protected guard={logado}>
        <Stack.Screen name="index" options={{ title: 'Início', headerShown: false }} />
        <Stack.Screen name="prestador/[id]" options={{ title: 'Perfil' }} />
        <Stack.Screen name="pedido/novo" options={{ title: 'Novo pedido' }} />
        <Stack.Screen name="pedidos/index" options={{ title: 'Meus pedidos' }} />
        <Stack.Screen name="pedidos/[id]" options={{ title: 'Pedido' }} />
        <Stack.Screen name="avaliar/[pedidoId]" options={{ title: 'Avaliar' }} />
        {/* Área do prestador: um portão DENTRO do outro. Além de logado,
            precisa ser prestador; um cliente nem consegue abrir essas telas. */}
        <Stack.Protected guard={usuario?.tipo === 'prestador'}>
          <Stack.Screen name="minha-area/index" options={{ title: 'Minha área' }} />
          <Stack.Screen name="minha-area/perfil" options={{ title: 'Editar perfil' }} />
          <Stack.Screen name="minha-area/servico" options={{ title: 'Serviço' }} />
        </Stack.Protected>
      </Stack.Protected>

      <Stack.Protected guard={!logado}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function LayoutRaiz() {
  return (
    // O provedor fica POR FORA de tudo, para qualquer tela conseguir usar useSessao()
    <ProvedorDeSessao>
      <Navegacao />
      <StatusBar style="dark" />
    </ProvedorDeSessao>
  );
}
