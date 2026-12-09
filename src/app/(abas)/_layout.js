// Barra de abas lá embaixo: Início, Serviços, Ganhos e Perfil.
// Ganhos só aparece para quem oferece serviços (só o profissional recebe
// dinheiro); para o cliente ficam 3 abas. A busca fica dentro do Início.
//
// No Expo Router, uma pasta com nome entre parênteses, como "(abas)", é um GRUPO:
// ela organiza os arquivos mas NÃO aparece no endereço. Então:
//   src/app/(abas)/index.js   -> "/"        (Início)
//   src/app/(abas)/pedidos.js -> "/pedidos"  (Serviços)
//   src/app/(abas)/ganhos.js   -> "/ganhos"
//   src/app/(abas)/perfil.js  -> "/perfil"
//
// Por que abas? É o jeito que a pessoa já conhece dos apps que usa todo dia:
// as 4 coisas principais sempre a um toque, em qualquer tela.
//
// A aba se chama "Serviços" para a pessoa (é o serviço que ela contratou ou
// prestou), mas o arquivo e o endereço continuam "pedidos": é o nome que a API
// usa. Trocar só o rótulo evita mexer em todos os links do app.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useDicaVista } from '../../componentes/BalaoDica';
import { SetaDasAbas, TituloComMarca } from '../../componentes/Marca';
import { useAvisos } from '../../avisos';
import { CORES } from '../../config';
import { useNaoLidas } from '../../naoLidas';
import { useSessao } from '../../sessao';

// Ícone "cheio" na aba escolhida e "contorno" nas outras: fica fácil ver onde você está
function icone(nome) {
  return function Icone({ focused, color, size }) {
    return <Ionicons name={focused ? nome : `${nome}-outline`} size={size} color={color} />;
  };
}

export default function LayoutAbas() {
  const { total } = useNaoLidas();
  const { avisosEmPedidos } = useAvisos();
  // Bolinha da aba Serviços: mensagens não lidas + avisos de pedido (novo pedido,
  // aceito, pago, terminado...). Assim a pessoa vê que tem novidade sem abrir a aba.
  const novidades = total + avisosEmPedidos;
  const { usuario } = useSessao();
  const router = useRouter();

  // Primeira vez que a pessoa chega às abas: abre o guia rápido por cima.
  // Já marca como visto ao abrir (se fechar no meio, não volta a cada vez);
  // dá para rever em Perfil > Como usar o app.
  const [abrirGuia, marcarGuiaVisto] = useDicaVista('ja_viu_guia');
  useEffect(() => {
    if (!abrirGuia) return;
    marcarGuiaVisto();
    router.push('/guia');
  }, [abrirGuia, marcarGuiaVisto, router]);

  return (
    <Tabs
      // "history": o voltar (seta do topo e botão do Android) leva para a aba
      // em que a pessoa ESTAVA antes, e não sempre para o Início
      backBehavior="history"
      screenOptions={({ navigation }) => ({
        tabBarActiveTintColor: CORES.primaria,
        tabBarInactiveTintColor: CORES.textoSecundario,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: { backgroundColor: CORES.fundo, borderTopColor: CORES.borda },
        headerStyle: { backgroundColor: CORES.fundo },
        headerTitleStyle: { color: CORES.texto, fontSize: 18, fontWeight: '700' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: CORES.fundo },
        // Só o título, no centro (sem a logo, que empurrava o texto para o lado)
        headerTitle: (props) => <TituloComMarca {...props} />,
        // Seta de voltar: leva à aba anterior (ou ao Início). O Início não tem
        // cabeçalho nem seta: ele é a "casa" do app, de onde tudo parte.
        headerLeft: () => <SetaDasAbas navigation={navigation} />,
      })}
    >
      {/* O Início desenha o próprio topo ("Olá, nome"), por isso sem cabeçalho */}
      <Tabs.Screen name="index" options={{ title: 'Início', headerShown: false, tabBarIcon: icone('home') }} />
      {/* tabBarBadge: a bolinha vermelha com o número de novidades (mensagens e avisos).
          undefined = sem bolinha (zero não aparece). */}
      <Tabs.Screen
        name="pedidos"
        options={{ title: 'Serviços', tabBarIcon: icone('receipt'), tabBarBadge: novidades > 0 ? novidades : undefined }}
      />
      {/* href: null esconde o botão da aba (a tela continua existindo) */}
      <Tabs.Screen
        name="ganhos"
        options={{ title: 'Ganhos', tabBarIcon: icone('wallet'), href: usuario?.oferece_servicos ? undefined : null }}
      />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icone('person') }} />
    </Tabs>
  );
}
