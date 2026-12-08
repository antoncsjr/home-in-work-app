// "Sessão" = quem está logado no app, e os tokens dessa pessoa.
//
// Usamos um CONTEXTO do React: em vez de passar o usuário de tela em tela,
// qualquer tela pede com useSessao() e recebe { usuario, entrar, sair, ... }.
//
// Onde fica cada token, e por quê:
//   - access token (vale 30 min): só na MEMÓRIA. Fechou o app, ele some.
//   - refresh token (vale 30 dias): no COFRE do celular (SecureStore), que usa o
//     Keychain do iPhone e o Keystore do Android. Outros apps não conseguem ler.
//     É ele que deixa a pessoa logada por semanas sem digitar a senha.
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  cadastrarNaApi, chamar, entrar as entrarNaApi, ErroDaApi, redefinirSenhaNaApi, renovarTokens, sairDaApi,
  trocarSenhaNaApi,
} from './api';

// Nome da "gaveta" no cofre. Só pode ter letras, números, ".", "-" e "_".
const CHAVE_REFRESH = 'homeinwork.refresh_token';

const ContextoSessao = createContext(null);

export function ProvedorDeSessao({ children }) {
  const [usuario, setUsuario] = useState(null);
  // true enquanto o app confere, ao abrir, se já existe alguém logado
  const [carregando, setCarregando] = useState(true);

  // useRef = uma "caixinha" que guarda um valor SEM redesenhar a tela quando muda.
  // Os tokens não aparecem na tela, então não precisam de useState.
  const tokens = useRef(null);
  // Se duas chamadas precisarem renovar ao mesmo tempo, as duas esperam a MESMA
  // renovação. Sem isso, a segunda usaria um refresh token já trocado, e a API
  // acharia que foi roubado (detecção de reuso) e derrubaria todas as sessões!
  const renovacaoEmAndamento = useRef(null);

  async function guardarTokens(novos) {
    tokens.current = novos;
    await SecureStore.setItemAsync(CHAVE_REFRESH, novos.refresh_token);
  }

  async function esquecerSessao() {
    tokens.current = null;
    setUsuario(null);
    await SecureStore.deleteItemAsync(CHAVE_REFRESH);
  }

  const renovar = useCallback(async () => {
    if (!renovacaoEmAndamento.current) {
      const refreshAtual = tokens.current?.refresh_token;
      renovacaoEmAndamento.current = renovarTokens(refreshAtual)
        .then(guardarTokens)
        .finally(() => {
          renovacaoEmAndamento.current = null;
        });
    }
    return renovacaoEmAndamento.current;
  }, []);

  // Chamada para rotas que exigem login. Se o access token venceu (401),
  // renova UMA vez e tenta de novo, sem o usuário perceber.
  const chamarLogado = useCallback(async (caminho, opcoes = {}) => {
    const comToken = () => chamar(caminho, {
      ...opcoes,
      headers: { ...opcoes.headers, Authorization: `Bearer ${tokens.current?.access_token}` },
    });
    try {
      return await comToken();
    } catch (erro) {
      if (!(erro instanceof ErroDaApi) || erro.status !== 401) throw erro;
      try {
        await renovar();
      } catch {
        // Nem o refresh token funcionou (venceu ou foi cancelado): volta para o login
        await esquecerSessao();
        throw new ErroDaApi('Sua sessão expirou. Entre de novo.', 401);
      }
      return comToken();
    }
  }, [renovar]);

  // Cabeçalho de login para quem NÃO passa pelo chamarLogado: ex.: uma <Image>
  // de foto privada, que o próprio celular baixa (e precisa provar quem é).
  const cabecalhoDeLogin = useCallback(
    () => ({ Authorization: `Bearer ${tokens.current?.access_token}` }),
    [],
  );

  // Ao abrir o app: tem refresh token guardado? Então tenta entrar sozinho.
  useEffect(() => {
    async function restaurar() {
      try {
        const guardado = await SecureStore.getItemAsync(CHAVE_REFRESH);
        if (!guardado) return; // nunca entrou neste celular (ou saiu)
        tokens.current = { refresh_token: guardado };
        await renovar();
        setUsuario(await chamarLogado('/auth/me'));
      } catch (erro) {
        // 401 = token vencido ou cancelado: apagamos do cofre.
        // Sem internet (status 0): mantemos guardado para tentar na próxima vez.
        if (erro instanceof ErroDaApi && erro.status === 401) await esquecerSessao();
        tokens.current = null;
      } finally {
        setCarregando(false);
      }
    }
    restaurar();
  }, [renovar, chamarLogado]);

  const entrar = useCallback(async (email, senha) => {
    await guardarTokens(await entrarNaApi(email, senha));
    setUsuario(await chamarLogado('/auth/me'));
  }, [chamarLogado]);

  // "Esqueci minha senha": a API troca a senha e já devolve os tokens.
  // Guardamos e buscamos o usuário, como num login normal.
  const redefinirSenha = useCallback(async (email, codigo, novaSenha) => {
    await guardarTokens(await redefinirSenhaNaApi(email, codigo, novaSenha));
    setUsuario(await chamarLogado('/auth/me'));
  }, [chamarLogado]);

  // Criar conta e já entrar: ninguém quer digitar e-mail e senha de novo
  // logo depois de cadastrar
  const cadastrar = useCallback(async (dados) => {
    await cadastrarNaApi(dados);
    try {
      await entrar(dados.email, dados.senha);
    } catch {
      // A conta JÁ existe: tentar cadastrar de novo daria "e-mail já cadastrado".
      // Então avisamos do jeito certo.
      throw new ErroDaApi('Sua conta foi criada! Não deu para entrar agora: volte e entre com seu e-mail e senha.', 0);
    }
  }, [entrar]);

  // Tarefas que outras partes do app pedem para rodar ANTES de sair, enquanto
  // ainda dá para falar com a API logado (ex.: "este celular para de receber
  // os avisos desta conta"). Quem registra recebe uma função para desregistrar.
  const tarefasAoSair = useRef(new Set());
  const aoSair = useCallback((tarefa) => {
    tarefasAoSair.current.add(tarefa);
    return () => tarefasAoSair.current.delete(tarefa);
  }, []);

  const sair = useCallback(async () => {
    // Se alguma tarefa falhar (ex.: sem internet), saímos mesmo assim
    await Promise.all([...tarefasAoSair.current].map((tarefa) => Promise.resolve().then(tarefa).catch(() => {})));
    const refresh = tokens.current?.refresh_token;
    // Avisamos a API para cancelar a sessão. Se falhar (sem internet), saímos
    // do app mesmo assim: o usuário pediu para sair.
    if (refresh) await sairDaApi(refresh).catch(() => {});
    await esquecerSessao();
  }, []);

  // Depois de editar o perfil ou trocar a foto, a API devolve o usuário atualizado.
  // Guardamos aqui para TODAS as telas verem a mudança (ex.: o "Olá, nome" do Início).
  const atualizarUsuario = useCallback((novo) => setUsuario(novo), []);

  // Trocar a senha: a API derruba as sessões dos OUTROS aparelhos e devolve
  // tokens novos para ESTE. Guardamos os novos, senão este aparelho cairia também.
  const trocarSenha = useCallback(async (senhaAtual, novaSenha) => {
    await guardarTokens(await trocarSenhaNaApi(chamarLogado, senhaAtual, novaSenha));
  }, [chamarLogado]);

  // Depois de excluir a conta, a sessão some só daqui (na API ela já não existe)
  const esquecerDepoisDeExcluir = useCallback(() => esquecerSessao(), []);

  // useMemo: só cria um objeto novo quando algo muda de verdade (evita redesenhos à toa)
  const valor = useMemo(
    () => ({
      usuario, carregando, entrar, cadastrar, sair, chamarLogado, atualizarUsuario, trocarSenha,
      esquecerDepoisDeExcluir, aoSair, cabecalhoDeLogin, redefinirSenha,
    }),
    [usuario, carregando, entrar, cadastrar, sair, chamarLogado, atualizarUsuario, trocarSenha,
      esquecerDepoisDeExcluir, aoSair, cabecalhoDeLogin, redefinirSenha],
  );

  return <ContextoSessao.Provider value={valor}>{children}</ContextoSessao.Provider>;
}

export function useSessao() {
  return useContext(ContextoSessao);
}
