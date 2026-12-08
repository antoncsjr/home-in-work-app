// Barra de abas lá embaixo: Início, Busca, Serviços e Perfil.
//
// No Expo Router, uma pasta com nome entre parênteses, como "(abas)", é um GRUPO:
// ela organiza os arquivos mas NÃO aparece no endereço. Então:
//   src/app/(abas)/index.js   -> "/"        (Início)
//   src/app/(abas)/busca.js   -> "/busca"
//   src/app/(abas)/pedidos.js -> "/pedidos"  (Serviços)
//   src/app/(abas)/perfil.js  -> "/perfil"
//
// Por que abas? É o jeito que a pessoa já conhece dos apps que usa todo dia:
// as 4 coisas principais sempre a um toque, em qualquer tela.
//
// A aba se chama "Serviços" para a pessoa (é o serviço que ela contratou ou
// prestou), mas o arquivo e o endereço continuam "pedidos": é o nome que a API
// usa. Trocar só o rótulo evita mexer em todos os links do app.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

import { CORES } from '../../config';
import { useNaoLidas } from '../../naoLidas';

// Ícone "cheio" na aba escolhida e "contorno" nas outras: fica fácil ver onde você está
function icone(nome) {
  return function Icone({ focused, color, size }) {
    return <Ionicons name={focused ? nome : `${nome}-outline`} size={size} color={color} />;
  };
}

export default function LayoutAbas() {
  const { total } = useNaoLidas();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: CORES.primaria,
        tabBarInactiveTintColor: CORES.textoSecundario,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: { backgroundColor: CORES.fundo, borderTopColor: CORES.borda },
        headerStyle: { backgroundColor: CORES.fundo },
        headerTitleStyle: { color: CORES.texto, fontSize: 18, fontWeight: '700' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: CORES.fundo },
      }}
    >
      {/* O Início desenha o próprio topo ("Olá, nome"), por isso sem cabeçalho */}
      <Tabs.Screen name="index" options={{ title: 'Início', headerShown: false, tabBarIcon: icone('home') }} />
      <Tabs.Screen name="busca" options={{ title: 'Busca', tabBarIcon: icone('search') }} />
      {/* tabBarBadge: a bolinha vermelha com o número de mensagens não lidas.
          undefined = sem bolinha (zero não aparece). */}
      <Tabs.Screen
        name="pedidos"
        options={{ title: 'Serviços', tabBarIcon: icone('receipt'), tabBarBadge: total > 0 ? total : undefined }}
      />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icone('person') }} />
    </Tabs>
  );
}
