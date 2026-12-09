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

const ZERO = { dono: null, total: 0, por_pedido: [] };

const ContextoNaoLidas = createContext({ total: 0, doPedido: () => 0, atualizar: () => {} });

export function ProvedorNaoLidas({ children }) {
  const { usuario, chamarLogado } = useSessao();
  // A contagem guarda de QUEM ela é ("dono"). Assim, ao sair ou trocar de conta,
  // o número da conta anterior simplesmente deixa de valer (veja "valida"
  // abaixo), sem precisar zerar o estado dentro de um useEffect.
  const [contagem, setContagem] = useState(ZERO);
  const usuarioId = usuario?.id ?? null;

  const atualizar = useCallback(async () => {
    if (usuarioId === null) return;
    try {
      setContagem({ ...(await contarNaoLidas(chamarLogado)), dono: usuarioId });
    } catch {
      // Sem internet: mantém o número anterior e tenta de novo na próxima volta
    }
  }, [chamarLogado, usuarioId]);

  useEffect(() => {
    if (usuarioId === null) return undefined; // sem conta: nada para perguntar
    // Primeira pergunta ao entrar (direto aqui: o número chega na resposta)
    contarNaoLidas(chamarLogado)
      .then((resposta) => setContagem({ ...resposta, dono: usuarioId }))
      .catch(() => {});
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
  }, [usuarioId, atualizar, chamarLogado]);

  // Saiu da conta (ou é de outra pessoa): vale zero
  const valida = contagem.dono !== null && contagem.dono === usuarioId ? contagem : ZERO;
  const valor = useMemo(() => ({
    total: valida.total,
    doPedido: (pedidoId) => valida.por_pedido.find((p) => p.pedido_id === pedidoId)?.quantidade ?? 0,
    atualizar,
  }), [valida, atualizar]);

  return <ContextoNaoLidas.Provider value={valor}>{children}</ContextoNaoLidas.Provider>;
}

export function useNaoLidas() {
  return useContext(ContextoNaoLidas);
}
