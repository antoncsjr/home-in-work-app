// A PILHA de telas de cada aba (como no Instagram e no Facebook).
//
// Esta pasta, "(inicio,servicos,ganhos,perfil)", é um jeito do Expo Router de
// dizer: "estas telas existem nas QUATRO abas". Cada aba ganha a sua cópia
// (perfil, pedido, chat, conta...). Assim:
//   - abrir um pedido pela aba Serviços abre DENTRO dela: a barra de abas
//     continua lá embaixo, e tocar em outra aba leva direto para ela;
//   - tocar na aba em que você está volta para a tela principal dela; tocar de
//     novo sobe a lista até o topo e recarrega (veja src/toqueNaAba.js).
//
// "segment" diz em qual aba esta pilha está: cada uma começa numa tela diferente.
import { Stack } from 'expo-router';

import { SetaDasAbas, TituloComMarca } from '../../../componentes/Marca';
import { CORES } from '../../../config';

// A tela principal de cada aba (a primeira da pilha)
const PRINCIPAL = {
  '(inicio)': { name: 'index', options: { headerShown: false } }, // o Início desenha o próprio topo
  '(servicos)': { name: 'pedidos', options: { title: 'Serviços' } },
  '(ganhos)': { name: 'ganhos', options: { title: 'Ganhos' } },
  '(perfil)': { name: 'perfil', options: { title: 'Perfil' } },
};

// A primeira tela de cada aba ("âncora"), separada pelo nome do grupo, sem os
// parênteses. Sem isso, tocar na aba podia abrir outra tela da pasta (ex.: o
// Perfil abria Serviços), porque a pilha pegava a primeira tela da lista.
export const unstable_settings = {
  inicio: { anchor: 'index' },
  servicos: { anchor: 'pedidos' },
  ganhos: { anchor: 'ganhos' },
  perfil: { anchor: 'perfil' },
};

export default function PilhaDaAba({ segment }) {
  const principal = PRINCIPAL[segment] ?? PRINCIPAL['(inicio)'];
  return (
    <Stack
      screenOptions={{
        headerTintColor: CORES.primaria, // cor do botão "voltar"
        headerTitleStyle: { color: CORES.texto },
        // Só o título, no centro (sem a logo, que empurrava o texto para o lado)
        headerTitle: (props) => <TituloComMarca {...props} />,
        headerBackButtonDisplayMode: 'minimal', // só a setinha, sem texto ao lado
        // Cabeçalho "sólido": o conteúdo começa ABAIXO dele (no iPhone, o padrão é um
        // cabeçalho "de vidro" que escondia o primeiro item da lista)
        headerTransparent: false,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: CORES.fundo },
        contentStyle: { backgroundColor: CORES.fundo },
      }}
    >
      {/* Na tela principal, a seta leva à aba anterior (ou ao Início) */}
      <Stack.Screen
        name={principal.name}
        options={({ navigation }) => ({
          headerLeft: () => <SetaDasAbas navigation={navigation} />,
          ...principal.options,
        })}
      />
      <Stack.Screen name="prestador/[id]" options={{ title: 'Perfil' }} />
      <Stack.Screen name="pedido/novo" options={{ title: 'Novo pedido' }} />
      <Stack.Screen name="pedido/[id]" options={{ title: 'Pedido' }} />
      <Stack.Screen name="avaliar/[pedidoId]" options={{ title: 'Avaliar' }} />
      <Stack.Screen name="chat/[pedidoId]" options={{ title: 'Conversa' }} />
      <Stack.Screen name="avisos" options={{ title: 'Avisos' }} />
      <Stack.Screen name="contestar/[pedidoId]" options={{ title: 'Contar um problema' }} />
      <Stack.Screen name="orcamento/[pedidoId]" options={{ title: 'Mandar orçamento' }} />
      <Stack.Screen name="horario/[pedidoId]" options={{ title: 'Propor horário' }} />
      <Stack.Screen name="conta/editar" options={{ title: 'Dados pessoais' }} />
      <Stack.Screen name="conta/email" options={{ title: 'E-mail da conta' }} />
      <Stack.Screen name="conta/senha" options={{ title: 'Trocar senha' }} />
      <Stack.Screen name="conta/privacidade" options={{ title: 'Privacidade e dados' }} />
      <Stack.Screen name="conta/bloqueados" options={{ title: 'Pessoas bloqueadas' }} />
      <Stack.Screen name="conta/favoritos" options={{ title: 'Favoritos' }} />
      <Stack.Screen name="conta/onde-atendo" options={{ title: 'Onde atendo' }} />
      <Stack.Screen name="conta/agenda" options={{ title: 'Minha agenda' }} />
      <Stack.Screen name="conta/painel" options={{ title: 'Meu painel' }} />
      <Stack.Screen name="conta/avaliacoes" options={{ title: 'Minhas avaliações' }} />
      <Stack.Screen name="conta/servicos" options={{ title: 'Meus anúncios' }} />
      <Stack.Screen name="historico" options={{ title: 'Histórico' }} />
      <Stack.Screen name="conta/aparencia" options={{ title: 'Aparência' }} />
      <Stack.Screen name="conta/avisos" options={{ title: 'Avisos no celular' }} />
      <Stack.Screen name="conta/ajuda" options={{ title: 'Ajuda e contato' }} />
      {/* Área da equipe: as telas existem para todos, mas só a equipe chega até
          elas pelo menu, e a API recusa (403) quem não é da equipe */}
      <Stack.Screen name="equipe/index" options={{ title: 'Área da equipe' }} />
      <Stack.Screen name="equipe/disputa/[pedidoId]" options={{ title: 'Disputa' }} />
      <Stack.Screen name="denunciar/[usuarioId]" options={{ title: 'Denunciar' }} />
      {/* Anunciar serviço: qualquer conta pode (a conta é uma só) */}
      <Stack.Screen name="servico/editar" options={{ title: 'Serviço' }} />
    </Stack>
  );
}
