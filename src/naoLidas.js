// Contador de mensagens NÃO LIDAS, compartilhado pelo app inteiro.
//
// Quem usa: a "bolinha" na aba Serviços, a bolinha em cada pedido da lista e
// o botão "Conversar" do pedido. Fica num contexto (como a sessão) para todas
// essas telas verem o MESMO número, e para o chat poder dizer "acabei de ler,
// atualiza aí" e a bolinha sumir na hora.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { contarNaoLidas } from './api';
import { useSessao } from './sessao';

// De quanto em quanto tempo perguntar à API se chegou mensagem nova
const INTERVALO_MS = 15000;

const ContextoNaoLidas = createContext({ total: 0, doPedido: () => 0, atualizar: () => {} });

export function ProvedorNaoLidas({ children }) {
  const { usuario, chamarLogado } = useSessao();
  const [contagem, setContagem] = useState({ total: 0, por_pedido: [] });

  const atualizar = useCallback(async () => {
    try {
      setContagem(await contarNaoLidas(chamarLogado));
    } catch {
      // Sem internet: mantém o número anterior e tenta de novo na próxima volta
    }
  }, [chamarLogado]);

  useEffect(() => {
    if (!usuario) {
      setContagem({ total: 0, por_pedido: [] }); // saiu da conta: zera
      return undefined;
    }
    atualizar();
    const relogio = setInterval(() => {
      // Com o app em segundo plano não adianta perguntar (ninguém está vendo)
      if (AppState.currentState === 'active') atualizar();
    }, INTERVALO_MS);
    // Voltou para o app: atualiza na hora, sem esperar os 15 s
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') atualizar();
    });
    return () => {
      clearInterval(relogio);
      assinatura.remove();
    };
  }, [usuario, atualizar]);

  const valor = useMemo(() => ({
    total: contagem.total,
    doPedido: (pedidoId) => contagem.por_pedido.find((p) => p.pedido_id === pedidoId)?.quantidade ?? 0,
    atualizar,
  }), [contagem, atualizar]);

  return <ContextoNaoLidas.Provider value={valor}>{children}</ContextoNaoLidas.Provider>;
}

export function useNaoLidas() {
  return useContext(ContextoNaoLidas);
}
