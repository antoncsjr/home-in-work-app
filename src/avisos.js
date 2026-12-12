// Avisos ("notificações") do app: o sininho, o número de não lidos e os
// banners no celular. Compartilhado pelo app todo, como a sessão.
//
// Dois jeitos de o aviso chegar:
//
// 1. PUSH (com o app fechado): a API manda pela Expo, que entrega pela Apple.
//    Para isso o celular precisa de um "endereço de push" (Expo push token),
//    que só existe quando o app tem um projeto na Expo (veja o README).
//    Sem ele (ex.: hoje, no Expo Go), o app segue só com o jeito 2.
//
// 2. PERGUNTANDO À API (com o app aberto): a cada 15 s o app pergunta "tem
//    aviso novo?" e, se tiver, mostra um banner LOCAL (criado pelo próprio
//    celular, sem passar pela internet). Funciona no Expo Go.
//
// Tocar no banner (de qualquer um dos dois jeitos) abre o pedido.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  contarAvisosNaoLidos, listarAvisos, marcarAvisosComoLidos, registrarAparelho, removerAparelho,
} from './api';
import { useSessao } from './sessao';

const INTERVALO_MS = 15000;

// Com o app ABERTO, o celular por padrão não mostra o banner. Aqui dizemos que
// mostre sim (é assim que o usuário fica sabendo do pedido novo na hora).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const ContextoAvisos = createContext({
  naoLidos: 0, avisosEmPedidos: 0, avisosDoPedido: () => 0,
  atualizar: () => {}, marcarLidos: () => {}, registrarCelular: () => {},
});

// O "endereço de push" deste celular, ou null se não der (sem permissão, sem
// projeto na Expo, simulador...). Nunca trava o app: no pior caso, fica sem push.
async function pedirEnderecoDePush() {
  const { status } = await Notifications.getPermissionsAsync();
  let permitido = status === 'granted';
  if (!permitido) {
    // No iPhone, esta pergunta aparece UMA vez só. Se a pessoa disser não,
    // só dá para mudar depois em Ajustes > Home In Work > Notificações.
    const pedido = await Notifications.requestPermissionsAsync();
    permitido = pedido.status === 'granted';
  }
  if (!permitido) return { permitido: false, token: null };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return { permitido: true, token: null }; // ainda sem projeto na Expo: só banners locais
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { permitido: true, token: data };
  } catch {
    return { permitido: true, token: null };
  }
}

export function ProvedorAvisos({ children }) {
  const { usuario, chamarLogado, aoSair } = useSessao();
  const router = useRouter();
  const [naoLidos, setNaoLidos] = useState(0);
  // Avisos não lidos de cada pedido (aceito, pago...): a bolinha da aba Serviços
  const [porPedido, setPorPedido] = useState([]);
  const ultimoId = useRef(null); // o aviso mais novo que já vimos (null = ainda não sabemos)
  const push = useRef({ permitido: false, token: null });

  const atualizar = useCallback(async () => {
    try {
      const { total, por_pedido: doPedido = [] } = await contarAvisosNaoLidos(chamarLogado);
      setNaoLidos(total);
      setPorPedido(doPedido);

      if (ultimoId.current === null) {
        // Primeira vez: só anota onde estamos. Avisos antigos não viram banner.
        const [maisNovo] = await listarAvisos(chamarLogado, { limite: 1 });
        ultimoId.current = maisNovo?.id ?? 0;
        return;
      }
      const novos = await listarAvisos(chamarLogado, { depoisDe: ultimoId.current });
      if (novos.length === 0) return;
      ultimoId.current = novos[0].id; // vêm do mais novo para o mais antigo

      // Com push funcionando, o banner já veio pela Apple: não repetimos.
      if (push.current.token || !push.current.permitido) return;
      for (const aviso of novos.slice(0, 3).reverse()) { // no máximo 3 de uma vez
        await Notifications.scheduleNotificationAsync({
          content: { title: aviso.titulo, body: aviso.texto, data: { pedido_id: aviso.pedido_id } },
          trigger: null, // null = mostrar agora
        });
      }
    } catch {
      // Sem internet: tenta de novo na próxima volta
    }
  }, [chamarLogado]);

  // Pede permissão e registra o celular na API (pode repetir: não duplica)
  const registrarCelular = useCallback(async () => {
    try {
      push.current = await pedirEnderecoDePush();
      if (push.current.token) await registrarAparelho(chamarLogado, push.current.token);
    } catch {
      // Sem internet ou sem permissão: o app funciona igual, só sem push
    }
  }, [chamarLogado]);

  // Entrou na conta: registra o celular e começa a perguntar por avisos
  useEffect(() => {
    if (!usuario) return undefined;
    registrarCelular().then(atualizar);
    const relogio = setInterval(() => {
      if (AppState.currentState === 'active') atualizar();
    }, INTERVALO_MS);
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') atualizar();
    });
    return () => {
      clearInterval(relogio);
      assinatura.remove();
      // Saiu (ou trocou de conta): zera, para a próxima pessoa não ver o número desta.
      // Na "faxina" do efeito, e não no começo dele: assim o React não desenha duas vezes.
      setNaoLidos(0);
      setPorPedido([]);
      ultimoId.current = null;
    };
    // usuario?.id: só refaz quando troca de PESSOA (editar o perfil não reinicia nada)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.id, registrarCelular, atualizar]);

  // Ao sair da conta: este celular para de receber os avisos dela
  useEffect(() => aoSair(async () => {
    if (push.current.token) await removerAparelho(chamarLogado, push.current.token);
  }), [aoSair, chamarLogado]);

  const marcarLidos = useCallback(async (pedidoId = null) => {
    try {
      await marcarAvisosComoLidos(chamarLogado, pedidoId);
      const { total, por_pedido: doPedido = [] } = await contarAvisosNaoLidos(chamarLogado);
      setNaoLidos(total);
      setPorPedido(doPedido);
    } catch {
      // tenta de novo na próxima atualização
    }
  }, [chamarLogado]);

  // Tocou no banner: abre o pedido daquele aviso.
  // useLastNotificationResponse também pega o toque que ABRIU o app (estava fechado).
  const resposta = Notifications.useLastNotificationResponse();
  const respostaTratada = useRef(null);
  useEffect(() => {
    if (!usuario || !resposta) return;
    const id = resposta.notification.request.identifier;
    if (respostaTratada.current === id) return; // cada toque abre o pedido uma vez só
    respostaTratada.current = id;
    // "Gasta" o toque: sem isto, o celular guarda o último toque e o app o tratava
    // DE NOVO a cada vez que abria ou entrava na conta (ex.: caía sempre em Ganhos)
    Notifications.clearLastNotificationResponse?.();
    const dados = resposta.notification.request.content.data ?? {};
    if (dados.pedido_id) router.push(`/pedido/${dados.pedido_id}`);
    else if (dados.tipo === 'resposta_suporte') router.push('/conta/ajuda');
    else if (dados.tipo === 'conta_recebimento') router.navigate('/ganhos');
  }, [resposta, usuario, router]);

  const valor = useMemo(() => ({
    naoLidos,
    avisosEmPedidos: porPedido.reduce((soma, p) => soma + p.quantidade, 0),
    avisosDoPedido: (pedidoId) => porPedido.find((p) => p.pedido_id === pedidoId)?.quantidade ?? 0,
    atualizar,
    marcarLidos,
    registrarCelular,
  }), [naoLidos, porPedido, atualizar, marcarLidos, registrarCelular]);
  return <ContextoAvisos.Provider value={valor}>{children}</ContextoAvisos.Provider>;
}

export function useAvisos() {
  return useContext(ContextoAvisos);
}
