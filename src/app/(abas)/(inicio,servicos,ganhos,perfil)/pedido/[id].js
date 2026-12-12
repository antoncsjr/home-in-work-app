// Detalhe de um pedido ("/pedido/5"), com tudo que a pessoa pode fazer no
// status atual: aceitar, recusar, iniciar com o código, avisar que terminou,
// confirmar, contestar e cancelar. E combinar o horário: o profissional propõe
// outro dia/hora/duração e o cliente aceita ou recusa; durante o serviço, o
// profissional pode avisar que vai levar mais tempo.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Keyboard, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import {
  avaliarCliente, ErroDaApi, estenderTempo, mandarFotosDoPedido, iniciarPedido, mudarStatusDoPedido, opcoesDePagamento, pagarPedido, responderHorario, responderOrcamento,
  verificarPagamento, verPedido,
} from '../../../../api';
import { adicionarNaAgenda, agendaDisponivel } from '../../../../agenda';
import { useAvisos } from '../../../../avisos';
import EtiquetaStatus from '../../../../componentes/EtiquetaStatus';
import FotoProtegida from '../../../../componentes/FotoProtegida';
import JanelaMotivo from '../../../../componentes/JanelaMotivo';
import { CORES } from '../../../../config';
import { textoDuracao } from '../../../../duracao';
import { cidadeEEstado, mesmoLugar } from '../../../../estados';
import { compartilharRecibo } from '../../../../recibo';
import {
  dataDaApi, formatarDataHora, formatarPontoForte, formatarPreco, formatarTelefone,
} from '../../../../formatar';
import { escolherFoto } from '../../../../imagens';
import { useNaoLidas } from '../../../../naoLidas';
import { acoesPara, estaPago, situacaoPagamento, STATUS_FINAIS } from '../../../../pedidos';
import { abrirMenuDeSeguranca } from '../../../../seguranca';
import { useSessao } from '../../../../sessao';

// De quanto em quanto tempo a tela pergunta à API se algo mudou.
// Ex.: o cliente está com o código na tela e o prestador acabou de digitá-lo:
// em até 8 segundos o cliente vê "Em andamento" sem precisar fazer nada.
const INTERVALO_ATUALIZACAO = 8000;

export default function TelaDetalhePedido() {
  const { id } = useLocalSearchParams();
  const { usuario, chamarLogado } = useSessao();
  const { doPedido } = useNaoLidas();
  const { marcarLidos } = useAvisos();
  const router = useRouter();
  const [pedido, setPedido] = useState(null);
  const [erro, setErro] = useState('');
  const [mudando, setMudando] = useState(null); // qual botão está "carregando"
  // Recusar/cancelar: a ação esperando o motivo (a janela fica aberta enquanto não for null)
  const [acaoComMotivo, setAcaoComMotivo] = useState(null);
  const [codigo, setCodigo] = useState('');
  // O intermediador (Asaas) pede o CPF no primeiro pagamento: o campo só aparece quando a API pede
  const [pedirCpf, setPedirCpf] = useState(false);
  const [cpf, setCpf] = useState('');
  const [fotoAberta, setFotoAberta] = useState(null); // foto da contestação em tela cheia
  const [estendendo, setEstendendo] = useState(false); // mostra as opções de "mais tempo"
  // Formas de pagar com o total de cada uma (Pix/boleto e, se ligado, cartão) e a escolhida
  const [opcoes, setOpcoes] = useState(null);
  const [forma, setForma] = useState(null);

  // O cliente precisa pagar? Então busca as formas, com o total de cada uma
  const precisaPagar = Boolean(pedido) && pedido.cliente.id === usuario.id && pedido.status === 'aceito'
    && !estaPago(pedido);
  const pedidoId = pedido?.id;
  const preco = pedido?.preco_no_pedido;
  useEffect(() => {
    if (!precisaPagar) return;
    opcoesDePagamento(chamarLogado, pedidoId).then(setOpcoes).catch(() => setOpcoes(null));
  }, [precisaPagar, pedidoId, preco, chamarLogado]);

  const carregar = useCallback(() => {
    verPedido(chamarLogado, id)
      .then(setPedido)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir o pedido.'));
  }, [chamarLogado, id]);

  // Carrega ao abrir a tela (e ao voltar da avaliação) e continua atualizando
  // enquanto ela estiver aberta. Ao sair da tela, o intervalo é desligado.
  useFocusEffect(useCallback(() => {
    carregar();
    // Abriu o pedido: os avisos dele (no sininho) já foram vistos
    marcarLidos(Number(id));
    const intervalo = setInterval(carregar, INTERVALO_ATUALIZACAO);
    return () => clearInterval(intervalo);
  }, [carregar, marcarLidos, id]));

  // Roda uma chamada à API mostrando o "carregando" no botão certo
  // Recibo em PDF: não muda o pedido, por isso não usa o rodar()
  async function baixarRecibo() {
    setMudando('recibo');
    setErro('');
    try {
      await compartilharRecibo(chamarLogado, pedido.id);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível gerar o recibo. Tente de novo.');
    } finally {
      setMudando(null);
    }
  }

  async function rodar(chave, chamada, mensagemPadrao) {
    setMudando(chave);
    setErro('');
    Keyboard.dismiss();
    try {
      setPedido(await chamada());
      return true;
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : mensagemPadrao);
      carregar(); // recarrega para mostrar o status verdadeiro
      return false;
    } finally {
      setMudando(null);
    }
  }

  function executar(acao) {
    return rodar(acao.novo, () => mudarStatusDoPedido(chamarLogado, pedido.id, acao.novo),
      'Não foi possível atualizar o pedido.');
  }

  function confirmarComMotivo(motivo) {
    const acao = acaoComMotivo;
    setAcaoComMotivo(null);
    return rodar(acao.novo, () => mudarStatusDoPedido(chamarLogado, pedido.id, acao.novo, motivo),
      'Não foi possível atualizar o pedido.');
  }

  function aoApertar(acao) {
    if (acao.motivo) return setAcaoComMotivo(acao);
    if (!acao.perigosa && !acao.pergunta) return executar(acao);
    // Ações importantes pedem confirmação, para evitar um toque sem querer
    Alert.alert(acao.rotulo, acao.pergunta ?? 'Tem certeza? Isso não pode ser desfeito.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Confirmar', style: acao.perigosa ? 'destructive' : 'default', onPress: () => executar(acao) },
    ]);
  }

  // Cliente, antes de começar: mais uma foto do que precisa ser feito (até 3)
  async function adicionarFoto() {
    let foto;
    try {
      foto = await escolherFoto();
    } catch {
      setErro('Não foi possível usar essa foto. Tente outra.');
      return;
    }
    if (foto) {
      rodar('fotos', () => mandarFotosDoPedido(chamarLogado, pedido.id, [foto]), 'Não foi possível enviar a foto.');
    }
  }

  async function iniciar() {
    const deuCerto = await rodar('iniciar', () => iniciarPedido(chamarLogado, pedido.id, codigo),
      'Não foi possível iniciar o serviço.');
    // Se errou, limpa para digitar de novo; se acertou, a caixa some sozinha
    setCodigo('');
    return deuCerto;
  }

  // Pagar: a API cria a cobrança e devolve o link da página do intermediador.
  // Abrimos essa página DENTRO do app (navegador embutido). Quando a pessoa
  // fecha, recarregamos o pedido para ver se o pagamento foi confirmado.
  async function pagar() {
    setMudando('pagar');
    setErro('');
    try {
      const { link_pagamento: link } = await pagarPedido(
        chamarLogado, pedido.id, pedirCpf ? cpf : undefined, formaEscolhida,
      );
      setPedirCpf(false);
      await WebBrowser.openBrowserAsync(link);
      // Voltou da página: pergunta (pela API) se o pagamento já caiu
      await verificarPagamento(chamarLogado, pedido.id).catch(() => {});
    } catch (e) {
      // 428 = falta o CPF: mostra o campo e a pessoa toca em "Pagar" de novo
      if (e instanceof ErroDaApi && e.status === 428) setPedirCpf(true);
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir o pagamento.');
    } finally {
      setMudando(null);
      carregar();
    }
  }

  if (!pedido) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  // O papel é DESTE pedido (a mesma pessoa pode ser cliente em outro)
  const souPrestador = pedido.prestador.id === usuario.id;
  const papel = souPrestador ? 'prestador' : 'cliente';
  // "A outra pessoa" do pedido: o contato dela aparece aqui porque existe um
  // pedido entre vocês (LGPD: fora disso, telefone nunca é público)
  const outraPessoa = souPrestador ? pedido.cliente : pedido.prestador;
  const primeiroNome = outraPessoa.nome.split(' ')[0];
  // Orçamento: mandado e ainda sem resposta do cliente?
  const orcamentoEsperando = Boolean(pedido.orcamento_enviado_em) && pedido.orcamento_aceito === null;
  const sobOrcamento = pedido.servico.unidade_preco === 'sob_orcamento';
  // Horário: o profissional propôs outro e o cliente ainda não respondeu?
  const horarioEsperando = Boolean(pedido.horario_proposto_em) && pedido.horario_aceito === null;
  const horarioAberto = pedido.status === 'pendente' || pedido.status === 'aceito';
  // "A combinar": o anúncio não diz quanto tempo leva, então o profissional propõe
  const aCombinar = pedido.duracao_minutos === null;
  // Com orçamento ou horário esperando (ou serviço sob orçamento), quem "aceita" é
  // o cliente, respondendo à proposta: o botão "Aceitar pedido" do profissional some
  const acoes = acoesPara(papel, pedido.status).filter(
    (a) => !(souPrestador && a.novo === 'aceito' && (orcamentoEsperando || sobOrcamento || horarioEsperando)),
  );
  const naoLidas = doPedido(pedido.id);
  const pagamento = situacaoPagamento(pedido);
  const pago = estaPago(pedido);
  const ocupado = mudando !== null;
  // Pagamento: a forma escolhida (ou a da cobrança já criada) e o total dela
  const temCartao = (opcoes ?? []).some((o) => o.forma === 'cartao');
  const formaEscolhida = forma ?? pedido.pagamento?.forma ?? 'pix_boleto';
  const opcaoEscolhida = (opcoes ?? []).find((o) => o.forma === formaEscolhida);
  const totalAPagar = opcaoEscolhida?.total ?? pedido.preco_no_pedido;
  // De onde o cliente está pedindo. O prestador vê ANTES de aceitar, para saber
  // se consegue ir até lá (ex.: um pedido de outro estado).
  const localCliente = cidadeEEstado(pedido.cliente);
  const clienteDeOutroLugar = souPrestador && !mesmoLugar(pedido.cliente, usuario);
  // Fotos da disputa separadas por quem mandou (provas do cliente x do prestador)
  const podeMandarFotos = !souPrestador && ['pendente', 'aceito'].includes(pedido.status)
    && (pedido.fotos?.length ?? 0) < 3;
  // Agenda do celular: só com o horário já fechado (aceito e sem proposta pendente)
  const podeIrParaAgenda = agendaDisponivel && pedido.status === 'aceito' && !horarioEsperando;
  async function irParaAgenda() {
    try {
      await adicionarNaAgenda(pedido, souPrestador);
    } catch {
      Alert.alert('Não deu para abrir a agenda', 'Confira se o celular tem um app de agenda e tente de novo.');
    }
  }
  const fotosDoLado = (lado) => (pedido.fotos_contestacao ?? []).filter((f) => (f.lado ?? 'cliente') === lado);

  return (
    <ScrollView
      style={estilos.tela}
      contentContainerStyle={estilos.conteudo}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled" // o toque no botão funciona mesmo com o teclado aberto
      automaticallyAdjustKeyboardInsets // no iPhone, a caixa de texto não fica escondida pelo teclado
    >
      <EtiquetaStatus status={pedido.status} />
      <Text style={estilos.titulo}>{pedido.servico.titulo}</Text>
      <Text style={estilos.cinza}>Pedido nº {pedido.id}</Text>

      {/* Recusado/cancelado com motivo: quem foi e por quê */}
      {pedido.motivo_cancelamento && ['recusado', 'cancelado'].includes(pedido.status) ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>
            {pedido.cancelado_por === papel
              ? 'O motivo que você deu'
              : `Por que ${primeiroNome} ${pedido.status === 'recusado' ? 'recusou' : 'cancelou'}`}
          </Text>
          <Text style={estilos.motivo}>“{pedido.motivo_cancelamento}”</Text>
          {pedido.cancelado_por === 'prestador' && !souPrestador && pedido.status === 'cancelado' ? (
            <Text style={estilos.explicacao}>
              {['retido', 'devolvido'].includes(pedido.pagamento?.status)
                ? 'O seu pagamento é devolvido. '
                : ''}
              Você pode procurar outro profissional na busca.
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* PRESTADOR: aviso quando o cliente é de outra cidade/estado */}
      {clienteDeOutroLugar && localCliente && !STATUS_FINAIS.includes(pedido.status) ? (
        <View style={[estilos.cartao, estilos.cartaoAlerta]}>
          <Text style={estilos.tituloCartao}>Pedido de outra cidade</Text>
          <Text style={estilos.explicacao}>
            {primeiroNome} está em <Text style={{ fontWeight: '700' }}>{localCliente}</Text>
            {usuario.cidade ? `, e você em ${cidadeEEstado(usuario)}` : ''}. Confira se consegue atender
            antes de aceitar.
          </Text>
        </View>
      ) : null}

      {/* ---------- Cartões de cada etapa do fluxo ---------- */}

      {/* ORÇAMENTO: os dois veem o valor e o que inclui; o cliente responde */}
      {pedido.orcamento_enviado_em && (pedido.status === 'pendente' || pedido.orcamento_aceito) ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>
            {pedido.orcamento_aceito === true ? 'Orçamento aceito' : 'Orçamento'}
            {pedido.orcamento_aceito === false ? ' recusado' : ''}
          </Text>
          <Text style={estilos.valorOrcamento}>{formatarPreco(pedido.orcamento_valor)}</Text>
          <Text style={estilos.explicacao}>{pedido.orcamento_descricao}</Text>
          {!souPrestador && orcamentoEsperando ? (
            <>
              <Pressable
                style={({ pressed }) => [estilos.botao, ocupado && estilos.desligado, pressed && { opacity: 0.85 }]}
                onPress={() => Alert.alert(
                  'Aceitar o orçamento?',
                  `O pedido fica confirmado por ${formatarPreco(pedido.orcamento_valor)}. Depois é só pagar pelo app.`,
                  [
                    { text: 'Voltar', style: 'cancel' },
                    {
                      text: 'Aceitar',
                      onPress: () => rodar('orcamento-sim', () => responderOrcamento(chamarLogado, pedido.id, true),
                        'Não foi possível aceitar o orçamento.'),
                    },
                  ],
                )}
                disabled={ocupado}
                accessibilityRole="button"
              >
                {mudando === 'orcamento-sim'
                  ? <ActivityIndicator color={CORES.sobreCor} />
                  : <Text style={estilos.textoBotao}>Aceitar orçamento</Text>}
              </Pressable>
              <Pressable
                style={({ pressed }) => [estilos.botaoPerigoso, pressed && { opacity: 0.85 }]}
                onPress={() => rodar('orcamento-nao', () => responderOrcamento(chamarLogado, pedido.id, false),
                  'Não foi possível recusar o orçamento.')}
                disabled={ocupado}
                accessibilityRole="button"
              >
                {mudando === 'orcamento-nao'
                  ? <ActivityIndicator color={CORES.erro} />
                  : <Text style={estilos.textoPerigoso}>Recusar</Text>}
              </Pressable>
              <Text style={estilos.nota}>Quer negociar? Converse com {primeiroNome} pelo chat antes de recusar.</Text>
            </>
          ) : null}
          {souPrestador && orcamentoEsperando ? (
            <Text style={estilos.nota}>Esperando {primeiroNome} responder.</Text>
          ) : null}
          {!souPrestador && pedido.orcamento_aceito === false ? (
            <Text style={estilos.nota}>Você recusou. {primeiroNome} pode mandar outro valor.</Text>
          ) : null}
        </View>
      ) : null}

      {/* PRESTADOR, pedido pendente: mandar (ou refazer) o orçamento */}
      {souPrestador && pedido.status === 'pendente' ? (
        <Pressable
          style={({ pressed }) => [sobOrcamento && !pedido.orcamento_enviado_em ? estilos.botao : estilos.botaoSecundario,
            pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/orcamento/${pedido.id}`)}
          accessibilityRole="button"
        >
          <Text style={sobOrcamento && !pedido.orcamento_enviado_em ? estilos.textoBotao : estilos.textoSecundario}>
            {pedido.orcamento_enviado_em ? 'Mandar outro orçamento' : 'Mandar orçamento'}
          </Text>
        </Pressable>
      ) : null}

      {/* HORÁRIO PROPOSTO: os dois veem; o cliente aceita ou recusa */}
      {pedido.horario_proposto_em && horarioAberto && pedido.horario_aceito !== true ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>
            {pedido.horario_aceito === false ? 'Novo horário recusado' : 'Novo horário proposto'}
          </Text>
          <Text style={estilos.valorHorario}>{formatarDataHora(pedido.horario_proposto)}</Text>
          <Text style={estilos.explicacao}>
            Leva cerca de {textoDuracao(pedido.duracao_proposta)}. No lugar de: {formatarDataHora(pedido.data_desejada)}.
          </Text>
          {!souPrestador && horarioEsperando ? (
            <>
              <Pressable
                style={({ pressed }) => [estilos.botao, ocupado && estilos.desligado, pressed && { opacity: 0.85 }]}
                onPress={() => rodar('horario-sim', () => responderHorario(chamarLogado, pedido.id, true),
                  'Não foi possível aceitar o horário.')}
                disabled={ocupado}
                accessibilityRole="button"
              >
                {mudando === 'horario-sim'
                  ? <ActivityIndicator color={CORES.sobreCor} />
                  : <Text style={estilos.textoBotao}>Aceitar este horário</Text>}
              </Pressable>
              <Pressable
                style={({ pressed }) => [estilos.botaoPerigoso, pressed && { opacity: 0.85 }]}
                onPress={() => rodar('horario-nao', () => responderHorario(chamarLogado, pedido.id, false),
                  'Não foi possível recusar o horário.')}
                disabled={ocupado}
                accessibilityRole="button"
              >
                {mudando === 'horario-nao'
                  ? <ActivityIndicator color={CORES.erro} />
                  : <Text style={estilos.textoPerigoso}>Recusar</Text>}
              </Pressable>
              <Text style={estilos.nota}>Não dá nesse horário? Converse com {primeiroNome} pelo chat.</Text>
            </>
          ) : null}
          {souPrestador && horarioEsperando ? (
            <Text style={estilos.nota}>Esperando {primeiroNome} responder.</Text>
          ) : null}
          {pedido.horario_aceito === false ? (
            <Text style={estilos.nota}>
              {souPrestador
                ? `${primeiroNome} não aceitou. Combinem pelo chat e proponha outro.`
                : `Você recusou. ${primeiroNome} pode propor outro horário.`}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* CLIENTE, serviço "a combinar": explica que o profissional vai propor o horário */}
      {!souPrestador && pedido.status === 'pendente' && aCombinar && !pedido.horario_proposto_em ? (
        <Text style={estilos.nota}>
          Quanto tempo o serviço leva é combinado: {primeiroNome} vai propor o horário com a duração, e você aceita
          ou recusa aqui.
        </Text>
      ) : null}

      {/* PRESTADOR, antes de começar: propor outro dia/hora/duração */}
      {souPrestador && horarioAberto ? (
        <>
          {aCombinar && pedido.status === 'pendente' && !pedido.horario_proposto_em ? (
            <Text style={estilos.nota}>
              Este serviço é “a combinar”: proponha o horário com quanto tempo o trabalho leva.
            </Text>
          ) : null}
          <Pressable
            style={({ pressed }) => [aCombinar && !pedido.horario_proposto_em ? estilos.botao : estilos.botaoSecundario,
              pressed && { opacity: 0.85 }]}
            onPress={() => router.push(`/horario/${pedido.id}`)}
            accessibilityRole="button"
          >
            <Text style={aCombinar && !pedido.horario_proposto_em ? estilos.textoBotao : estilos.textoSecundario}>
              {pedido.horario_proposto_em ? 'Propor outro horário' : 'Propor horário ou duração'}
            </Text>
          </Pressable>
        </>
      ) : null}

      {/* CLIENTE, pedido aceito e ainda não pago: pagar */}
      {!souPrestador && pedido.status === 'aceito' && !pago ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>{primeiroNome} aceitou! Falta o pagamento</Text>
          <Text style={estilos.explicacao}>
            O valor fica guardado com segurança pelo Home In Work e só é liberado para {primeiroNome} quando
            você confirmar que o serviço ficou pronto. Se o pedido for cancelado, você recebe de volta.
          </Text>
          {pedirCpf ? (
            <View style={{ marginTop: 12 }}>
              <Text style={estilos.rotuloCpf}>Seu CPF</Text>
              <TextInput
                style={estilos.campoCpf}
                value={cpf}
                onChangeText={setCpf}
                keyboardType="number-pad"
                maxLength={14}
                placeholder="000.000.000-00"
                placeholderTextColor={CORES.textoSecundario}
                accessibilityLabel="Seu CPF"
              />
              <Text style={estilos.nota}>
                Pedido só no primeiro pagamento: o intermediador de pagamento exige. O CPF vai direto para ele;
                o Home In Work não guarda o seu CPF.
              </Text>
            </View>
          ) : null}
          {/* Antes de tocar em "Pagar", a pessoa já sabe como vai pagar. Sem nomes de carteiras digitais
              (Apple Pay, Google Pay): a Apple não aceita citar outra plataforma nem um recurso que o app não tem */}
          {temCartao ? (
            <View style={{ gap: 8, marginTop: 12 }} accessibilityRole="radiogroup">
              <Text style={estilos.rotuloCpf}>Como você quer pagar?</Text>
              {opcoes.map((opcao) => (
                <OpcaoDePagamento
                  key={opcao.forma}
                  opcao={opcao}
                  escolhida={formaEscolhida === opcao.forma}
                  aoEscolher={() => setForma(opcao.forma)}
                  desligada={ocupado}
                />
              ))}
            </View>
          ) : (
            <Text style={estilos.formasDePagamento}>
              <Text style={{ fontWeight: '700' }}>Pague com Pix ou boleto.</Text> O Pix confirma na hora; o boleto, em
              até 1 dia útil. Pagamento com cartão chega em breve.
            </Text>
          )}
          <Pressable
            style={({ pressed }) => [estilos.botao, ocupado && estilos.desligado, pressed && { opacity: 0.85 }]}
            onPress={pagar}
            disabled={ocupado}
            accessibilityRole="button"
          >
            {mudando === 'pagar'
              ? <ActivityIndicator color={CORES.sobreCor} />
              : <Text style={estilos.textoBotao}>Pagar {formatarPreco(totalAPagar)}</Text>}
          </Pressable>
          <Text style={estilos.nota}>Pague só pelo app: fora dele você perde essa proteção.</Text>
        </View>
      ) : null}

      {/* PRESTADOR, pedido aceito e ainda não pago: esperar */}
      {souPrestador && pedido.status === 'aceito' && !pago ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>Aguardando o pagamento de {primeiroNome}</Text>
          <Text style={estilos.explicacao}>
            Não vá até o local antes da confirmação. Assim que {primeiroNome} pagar, esta tela muda sozinha e
            você poderá iniciar o serviço com o código.
          </Text>
        </View>
      ) : null}

      {/* CLIENTE, pedido aceito: o código que só ele vê (a API só manda depois do pagamento) */}
      {!souPrestador && pedido.status === 'aceito' && pedido.codigo_inicio ? (
        <View style={estilos.cartaoCodigo}>
          <Text style={estilos.rotuloCodigo}>Código de início</Text>
          <Text style={estilos.codigo} accessibilityLabel={`Código ${pedido.codigo_inicio.split('').join(' ')}`}>
            {pedido.codigo_inicio}
          </Text>
          <Text style={estilos.explicacao}>
            Passe este código <Text style={{ fontWeight: '700' }}>só pessoalmente</Text>, quando {primeiroNome} chegar.
            É assim que o app sabe que o serviço começou de verdade. Não envie pelo chat.
          </Text>
        </View>
      ) : null}

      {/* PRESTADOR, pedido aceito e pago: digita o código ao chegar */}
      {souPrestador && pedido.status === 'aceito' && pago ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>Chegou ao local?</Text>
          <Text style={estilos.explicacao}>
            Peça a {primeiroNome} o código de 4 números que aparece no celular dele(a) e digite aqui para iniciar.
          </Text>
          <TextInput
            style={estilos.campoCodigo}
            value={codigo}
            onChangeText={(t) => setCodigo(t.replace(/\D/g, ''))} // só números
            keyboardType="number-pad"
            maxLength={4}
            placeholder="0000"
            placeholderTextColor={CORES.borda}
            textContentType="oneTimeCode"
            accessibilityLabel="Código de início"
          />
          <Pressable
            style={({ pressed }) => [estilos.botao, (codigo.length < 4 || ocupado) && estilos.desligado, pressed && { opacity: 0.85 }]}
            onPress={iniciar}
            disabled={codigo.length < 4 || ocupado}
            accessibilityRole="button"
          >
            {mudando === 'iniciar'
              ? <ActivityIndicator color={CORES.sobreCor} />
              : <Text style={estilos.textoBotao}>Cheguei, iniciar serviço</Text>}
          </Pressable>
        </View>
      ) : null}

      {/* PRESTADOR, aceito ou em andamento: o trabalho vai passar do previsto */}
      {souPrestador && (pedido.status === 'aceito' || pedido.status === 'em_andamento') ? (
        <View style={estilos.cartao}>
          <Pressable
            style={estilos.linhaEstender}
            onPress={() => setEstendendo((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: estendendo }}
          >
            <Ionicons name="hourglass-outline" size={20} color={CORES.primaria} />
            <Text style={[estilos.tituloCartao, { flex: 1, marginBottom: 0 }]}>Vai levar mais tempo?</Text>
            <Ionicons name={estendendo ? 'chevron-up' : 'chevron-down'} size={20} color={CORES.textoSecundario} />
          </Pressable>
          {estendendo ? (
            <>
              <Text style={estilos.explicacao}>
                Avise quanto tempo a mais. Sua agenda fica ocupada por esse tempo e {primeiroNome} recebe um aviso.
                O valor não muda por aqui.
              </Text>
              <View style={estilos.opcoesTempo}>
                {[30, 60, 120, 180, 240].map((minutos) => (
                  <Pressable
                    key={minutos}
                    style={({ pressed }) => [estilos.opcaoTempo, (ocupado || pressed) && { opacity: 0.6 }]}
                    disabled={ocupado}
                    onPress={async () => {
                      const deuCerto = await rodar('estender', () => estenderTempo(chamarLogado, pedido.id, minutos),
                        'Não foi possível estender o tempo.');
                      if (deuCerto) setEstendendo(false);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={estilos.textoOpcaoTempo}>+{textoDuracao(minutos).replace(/ \(.*\)/, '')}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </View>
      ) : null}

      {/* AGUARDANDO CONFIRMAÇÃO: o prazo de 48h vale para os dois lados */}
      {pedido.status === 'aguardando_confirmacao' && pedido.prazo_confirmacao ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>
            {souPrestador ? 'Aguardando o cliente confirmar' : `${primeiroNome} disse que terminou`}
          </Text>
          <Text style={estilos.explicacao}>
            {souPrestador
              ? `Se ${primeiroNome} não responder até ${formatarDataHora(dataDaApi(pedido.prazo_confirmacao))}, `
                + 'o pedido é concluído sozinho e o pagamento é liberado para você.'
              : `Confira o serviço. Você tem até ${formatarDataHora(dataDaApi(pedido.prazo_confirmacao))} `
                + 'para confirmar ou contar um problema. Sem resposta, o pedido é concluído sozinho.'}
          </Text>
        </View>
      ) : null}

      {/* EM DISPUTA: os dois lados aparecem, um embaixo do outro */}
      {pedido.status === 'em_disputa' ? (
        <View style={[estilos.cartao, estilos.cartaoAlerta]}>
          <Text style={estilos.tituloCartao}>Serviço contestado pelo cliente</Text>
          <Text style={estilos.motivo}>“{pedido.motivo_contestacao}”</Text>
          <FotosDaDisputa fotos={fotosDoLado('cliente')} descricao="do problema" aoAbrir={setFotoAberta} />

          {/* O lado do prestador: a resposta dele, ou o botão para responder */}
          <Text style={[estilos.tituloCartao, { marginTop: 14 }]}>
            {souPrestador ? 'Sua resposta' : `Resposta de ${primeiroNome}`}
          </Text>
          {pedido.respondido_em ? (
            <>
              <Text style={estilos.motivo}>“{pedido.resposta_contestacao}”</Text>
              <FotosDaDisputa fotos={fotosDoLado('prestador')} descricao="do serviço" aoAbrir={setFotoAberta} />
            </>
          ) : souPrestador ? (
            <Pressable
              style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
              onPress={() => router.push(`/contestar/${pedido.id}?responder=1`)}
              accessibilityRole="button"
            >
              <Text style={estilos.textoBotao}>Responder à contestação</Text>
            </Pressable>
          ) : (
            <Text style={estilos.explicacao}>{primeiroNome} ainda não respondeu.</Text>
          )}

          <Text style={[estilos.explicacao, { marginTop: 10 }]}>
            O pagamento fica retido até resolver. Conversem pelo chat: se der certo, o cliente confirma a
            conclusão; se não, o profissional pode devolver o pagamento. Sem acordo, nossa equipe analisa
            os horários registrados, o motivo, as fotos e a conversa.
          </Text>
        </View>
      ) : null}

      {/* DECIDIDO PELA EQUIPE: sem acordo na disputa, o Home In Work decidiu e explica por quê */}
      {pedido.decisao_disputa ? (
        <View style={[estilos.cartao, estilos.cartaoDecisao]}>
          <Text style={estilos.tituloCartao}>Decisão do Home In Work</Text>
          <Text style={estilos.explicacao}>
            {pedido.decisao_disputa === 'liberar'
              ? (souPrestador
                ? 'Analisamos as provas dos dois lados e o pagamento foi liberado para você.'
                : `Analisamos as provas dos dois lados e o pagamento foi liberado para ${primeiroNome}.`)
              : (souPrestador
                ? `Analisamos as provas dos dois lados e o pagamento foi devolvido a ${primeiroNome}.`
                : 'Analisamos as provas dos dois lados e o seu pagamento foi devolvido.')}
          </Text>
          <Text style={estilos.motivo}>“{pedido.justificativa_decisao}”</Text>
          {pedido.decidido_em ? (
            <Text style={estilos.nota}>Decidido em {formatarDataHora(dataDaApi(pedido.decidido_em))}</Text>
          ) : null}
        </View>
      ) : null}

      {/* ---------- Dados do pedido ---------- */}
      <View style={estilos.bloco}>
        <Linha rotulo="Quando" valor={formatarDataHora(pedido.data_desejada)} />
        <Linha
          rotulo="Duração"
          valor={aCombinar
            ? 'a combinar'
            : `cerca de ${textoDuracao(pedido.duracao_minutos)}`}
        />
        {podeIrParaAgenda ? (
          <Pressable
            style={({ pressed }) => [estilos.linkAgenda, pressed && { opacity: 0.6 }]}
            onPress={irParaAgenda}
            accessibilityRole="button"
          >
            <Ionicons name="calendar-outline" size={16} color={CORES.primaria} />
            <Text style={estilos.textoLinkAgenda}>Adicionar à agenda do celular</Text>
          </Pressable>
        ) : null}
        {localCliente ? <Linha rotulo="Cidade do cliente" valor={localCliente} /> : null}
        <Linha rotulo="Onde" valor={pedido.endereco} />
        {pedido.observacoes ? <Linha rotulo="Observações" valor={pedido.observacoes} /> : null}
        <Linha
          rotulo={sobOrcamento && pedido.status === 'pendente' ? 'Valor de referência' : 'Valor combinado'}
          valor={formatarPreco(pedido.preco_no_pedido)} destaque={!souPrestador} />
        {/* Só o prestador vê a conta da taxa: é dele que ela sai */}
        {souPrestador ? (
          <>
            <Linha
              // 3.5 -> "3,5%". O valor ao lado pode ser o mínimo (R$ 2,50) em serviço barato
              rotulo={`Taxa Home In Work (${String(Number(pedido.taxa_percentual)).replace('.', ',')}%)`}
              valor={`- ${formatarPreco(pedido.valor_taxa)}`}
            />
            <Linha rotulo="Você recebe" valor={formatarPreco(pedido.valor_prestador)} destaque />
          </>
        ) : null}
        <View style={estilos.linha}>
          <Text style={estilos.cinza}>Pagamento</Text>
          <Text style={[estilos.valor, { color: pagamento.cor, fontWeight: '600' }]}>{pagamento.texto}</Text>
        </View>
      </View>
      <Text style={estilos.nota}>Pagamento em modo de teste (simulado): nenhum dinheiro de verdade é cobrado.</Text>

      {/* Fotos do que precisa ser feito: o cliente manda (até 3), os dois veem */}
      {pedido.fotos?.length || podeMandarFotos ? (
        <>
          <Text style={estilos.secao}>Fotos do serviço</Text>
          <View style={estilos.bloco}>
            {pedido.fotos?.length ? (
              <FotosDaDisputa fotos={pedido.fotos} descricao="do serviço" aoAbrir={setFotoAberta} />
            ) : (
              <Text style={estilos.cinza}>Mostre o que precisa ser feito. Só o profissional vê.</Text>
            )}
            {podeMandarFotos ? (
              <Pressable
                style={({ pressed }) => [estilos.botaoSecundario, pressed && { opacity: 0.85 }]}
                onPress={adicionarFoto}
                disabled={ocupado}
                accessibilityRole="button"
              >
                {mudando === 'fotos'
                  ? <ActivityIndicator color={CORES.primaria} />
                  : <Text style={estilos.textoSecundario}>Adicionar foto</Text>}
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}

      <Historico pedido={pedido} />

      <Text style={estilos.secao}>{souPrestador ? 'Cliente' : 'Prestador'}</Text>
      <View style={estilos.bloco}>
        <Text style={estilos.nome}>{outraPessoa.nome}</Text>
        {/* PROFISSIONAL: como outros profissionais avaliaram este cliente */}
        {souPrestador && pedido.reputacao_cliente ? (
          <View style={estilos.linhaReputacao}>
            <Ionicons name="star" size={15} color={CORES.dourado} />
            <Text style={estilos.cinza}>
              {pedido.reputacao_cliente.total > 0
                ? `${pedido.reputacao_cliente.media.toFixed(1).replace('.', ',')} · ${pedido.reputacao_cliente.total} `
                  + `${pedido.reputacao_cliente.total === 1 ? 'avaliação' : 'avaliações'} de profissionais`
                : 'Cliente novo: ainda sem avaliações de profissionais'}
            </Text>
          </View>
        ) : null}
        <Pressable
          style={({ pressed }) => [estilos.botaoConversar, pressed && { opacity: 0.8 }]}
          onPress={() => router.push(`/chat/${pedido.id}`)}
          accessibilityRole="button"
          accessibilityLabel={naoLidas > 0 ? `Conversar, ${naoLidas} mensagens não lidas` : 'Conversar'}
        >
          <Ionicons name="chatbubbles-outline" size={20} color={CORES.primaria} />
          <Text style={estilos.textoConversar}>Conversar com {primeiroNome}</Text>
          {naoLidas > 0 ? (
            <View style={estilos.bolinha}>
              <Text style={estilos.textoBolinha}>{naoLidas}</Text>
            </View>
          ) : null}
        </Pressable>
        {outraPessoa.telefone ? (
          // tel: abre o discador do celular com o número já digitado
          <Pressable onPress={() => Linking.openURL(`tel:${outraPessoa.telefone}`)} accessibilityRole="link">
            <Text style={estilos.link}>Ligar: {formatarTelefone(outraPessoa.telefone)}</Text>
          </Pressable>
        ) : (
          <Text style={estilos.cinza}>Telefone não informado</Text>
        )}
        {/* Denúncia feita daqui já vai ligada a este pedido (ajuda a equipe a achar as provas) */}
        <Pressable
          style={({ pressed }) => [estilos.linkSeguranca, pressed && { opacity: 0.6 }]}
          onPress={() => abrirMenuDeSeguranca({
            pessoa: { id: outraPessoa.id, nome: outraPessoa.nome }, pedidoId: pedido.id, router, chamarLogado,
          })}
          accessibilityRole="button"
        >
          <Ionicons name="flag-outline" size={16} color={CORES.textoSecundario} />
          <Text style={estilos.textoSeguranca}>Denunciar ou bloquear {primeiroNome}</Text>
        </Pressable>
      </View>

      {pedido.avaliacao ? (
        <>
          <Text style={estilos.secao}>Avaliação</Text>
          <View style={[estilos.bloco, { paddingVertical: 12 }]}>
            <Text style={estilos.estrelas}>
              {'★'.repeat(pedido.avaliacao.nota)}{'☆'.repeat(5 - pedido.avaliacao.nota)}
            </Text>
            {pedido.avaliacao.pontos_fortes.length > 0 ? (
              <Text style={estilos.cinza}>
                {pedido.avaliacao.pontos_fortes.map(formatarPontoForte).join(' · ')}
              </Text>
            ) : null}
            {pedido.avaliacao.comentario ? (
              <Text style={estilos.comentario}>“{pedido.avaliacao.comentario}”</Text>
            ) : null}
          </View>
        </>
      ) : null}

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      {/* Pedido concluído e ainda sem avaliação: o cliente é convidado a avaliar */}
      {!souPrestador && pedido.status === 'concluido' && !pedido.avaliacao ? (
        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/avaliar/${pedido.id}`)}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotao}>Avaliar serviço</Text>
        </Pressable>
      ) : null}

      {/* PROFISSIONAL, concluído: como foi atender este cliente? (só a nota, uma vez) */}
      {souPrestador && pedido.status === 'concluido' ? (
        <View style={estilos.cartao}>
          <Text style={estilos.tituloCartao}>
            {pedido.nota_cliente ? `Você avaliou ${primeiroNome}` : `Como foi atender ${primeiroNome}?`}
          </Text>
          <View style={estilos.estrelasCliente}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                disabled={Boolean(pedido.nota_cliente) || ocupado}
                onPress={() => rodar('avaliar_cliente', () => avaliarCliente(chamarLogado, pedido.id, n),
                  'Não foi possível salvar a nota.')}
                accessibilityRole="button"
                accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
                hitSlop={4}
              >
                <Ionicons
                  name={n <= (pedido.nota_cliente ?? 0) ? 'star' : 'star-outline'}
                  size={32}
                  color={CORES.dourado}
                />
              </Pressable>
            ))}
          </View>
          <Text style={estilos.explicacao}>
            {pedido.nota_cliente
              ? 'Obrigado! A nota ajuda outros profissionais.'
              : 'Só a nota, sem comentário. Ela ajuda outros profissionais a saber com quem vão lidar.'}
          </Text>
        </View>
      ) : null}

      {/* Gostou? Pede o mesmo serviço de novo: o endereço já vem preenchido,
          só falta escolher o dia (o formulário busca este pedido pelo "de") */}
      {!souPrestador && pedido.status === 'concluido' ? (
        <Pressable
          style={({ pressed }) => [estilos.botaoSecundario, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/pedido/novo?servico=${pedido.servico.id}&de=${pedido.id}`)}
          accessibilityRole="button"
        >
          <Text style={estilos.textoSecundario}>Pedir de novo</Text>
        </Pressable>
      ) : null}

      {/* Recibo em PDF, para o Imposto de Renda (os dois lados têm a sua cópia) */}
      {pedido.recibo_disponivel ? (
        <Pressable
          style={({ pressed }) => [estilos.botaoSecundario, pressed && { opacity: 0.85 }]}
          onPress={baixarRecibo}
          disabled={ocupado}
          accessibilityRole="button"
        >
          {mudando === 'recibo' ? (
            <ActivityIndicator color={CORES.primaria} />
          ) : (
            <Text style={estilos.textoSecundario}>
              <Ionicons name="document-text-outline" size={16} /> Baixar recibo (PDF)
            </Text>
          )}
        </Pressable>
      ) : null}
      {pedido.status === 'concluido' && !pedido.recibo_disponivel ? (
        <Text style={estilos.explicacao}>
          O recibo fica pronto quando o pagamento for liberado ao profissional.
        </Text>
      ) : null}

      {acoes.map((acao) => (
        <Pressable
          key={acao.novo}
          style={({ pressed }) => [
            acao.perigosa ? estilos.botaoPerigoso : estilos.botao,
            pressed && { opacity: 0.85 },
          ]}
          onPress={() => aoApertar(acao)}
          disabled={ocupado}
          accessibilityRole="button"
        >
          {mudando === acao.novo ? (
            <ActivityIndicator color={acao.perigosa ? CORES.erro : CORES.sobreCor} />
          ) : (
            <Text style={acao.perigosa ? estilos.textoPerigoso : estilos.textoBotao}>{acao.rotulo}</Text>
          )}
        </Pressable>
      ))}

      {/* CLIENTE, aguardando confirmação: contar um problema (com motivo obrigatório) */}
      {/* A contestação abre numa tela própria: texto detalhado + fotos do problema */}
      {!souPrestador && pedido.status === 'aguardando_confirmacao' ? (
        <Pressable
          style={({ pressed }) => [estilos.botaoPerigoso, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/contestar/${pedido.id}`)}
          disabled={ocupado}
          accessibilityRole="button"
        >
          <Text style={estilos.textoPerigoso}>Tenho um problema com o serviço</Text>
        </Pressable>
      ) : null}

      {STATUS_FINAIS.includes(pedido.status) ? null : (
        <Text style={[estilos.nota, { textAlign: 'center', marginTop: 20 }]}>
          Esta tela se atualiza sozinha.
        </Text>
      )}

      <JanelaMotivo
        visivel={acaoComMotivo !== null}
        titulo={acaoComMotivo?.rotulo ?? ''}
        explicacao={acaoComMotivo?.motivo.explicacao}
        motivos={acaoComMotivo?.motivo.opcoes}
        obrigatorio={acaoComMotivo?.motivo.obrigatorio}
        rotuloConfirmar={acaoComMotivo?.novo === 'recusado' ? 'Recusar pedido' : 'Cancelar pedido'}
        aoConfirmar={confirmarComMotivo}
        aoFechar={() => setAcaoComMotivo(null)}
      />

      {/* Foto da contestação em tela cheia: toque em qualquer lugar para fechar */}
      <Modal visible={fotoAberta !== null} transparent animationType="fade" onRequestClose={() => setFotoAberta(null)}>
        <Pressable
          style={estilos.fundoFoto}
          onPress={() => setFotoAberta(null)}
          accessibilityRole="button"
          accessibilityLabel="Fechar foto"
        >
          {fotoAberta ? <FotoProtegida url={fotoAberta} style={estilos.fotoCheia} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

// Miniaturas das fotos de um lado da disputa. São privadas: só os dois veem
// (a API exige login para entregar). Tocar abre a foto em tela cheia.
function FotosDaDisputa({ fotos, descricao, aoAbrir }) {
  if (!fotos.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.fotosProva}>
      {fotos.map((foto, i) => (
        <Pressable
          key={foto.id}
          onPress={() => aoAbrir(foto.url)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Foto ${i + 1} ${descricao}. Toque para ampliar`}
        >
          <FotoProtegida url={foto.url} style={estilos.fotoProva} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

// Linha do tempo com os horários registrados pela API. Serve de prova para os
// dois lados: quando o serviço começou (código digitado), quando o prestador
// disse que terminou, quando o cliente contestou e quando foi concluído.
function Historico({ pedido }) {
  const eventos = [
    pedido.iniciado_em && { texto: 'Serviço iniciado com o código', quando: pedido.iniciado_em },
    pedido.finalizado_em && { texto: 'Profissional avisou que terminou', quando: pedido.finalizado_em },
    pedido.contestado_em && { texto: 'Cliente contestou', quando: pedido.contestado_em },
    pedido.respondido_em && { texto: 'Profissional respondeu à contestação', quando: pedido.respondido_em },
    pedido.decidido_em && {
      texto: pedido.decisao_disputa === 'liberar'
        ? 'Equipe decidiu: pagamento liberado ao profissional'
        : 'Equipe decidiu: pagamento devolvido ao cliente',
      quando: pedido.decidido_em,
    },
    pedido.concluido_em && {
      texto: pedido.concluido_automaticamente ? 'Concluído automaticamente (prazo de 48h)' : 'Concluído',
      quando: pedido.concluido_em,
    },
  ].filter(Boolean);

  if (eventos.length === 0) return null;
  return (
    <>
      <Text style={estilos.secao}>Histórico</Text>
      <View style={[estilos.bloco, { paddingVertical: 10 }]}>
        {eventos.map((evento) => (
          <View key={evento.texto} style={estilos.evento}>
            <View style={estilos.pontinho} />
            <View style={{ flex: 1 }}>
              <Text style={estilos.valorEvento}>{evento.texto}</Text>
              <Text style={estilos.cinza}>{formatarDataHora(dataDaApi(evento.quando))}</Text>
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

// Componente pequeno, usado só aqui: uma linha "rótulo ........ valor"
// Uma forma de pagar, para tocar e escolher. No cartão, mostra a taxa ANTES de pagar
// (ela cobre o custo do intermediador e não muda o que o profissional recebe).
function OpcaoDePagamento({ opcao, escolhida, aoEscolher, desligada }) {
  const cartao = opcao.forma === 'cartao';
  const bloqueada = !opcao.disponivel;
  let detalhe = 'Sem taxa. O Pix confirma na hora; o boleto, em até 1 dia útil.';
  if (cartao) {
    detalhe = bloqueada
      ? opcao.motivo
      : `Crédito ou débito. Inclui ${formatarPreco(opcao.taxa_cartao)} de taxa do cartão.`;
  }
  return (
    <Pressable
      style={({ pressed }) => [
        estilos.opcaoPagamento, escolhida && estilos.opcaoEscolhida, bloqueada && estilos.desligado,
        pressed && { opacity: 0.85 },
      ]}
      onPress={aoEscolher}
      disabled={bloqueada || desligada}
      accessibilityRole="radio"
      accessibilityState={{ checked: escolhida, disabled: bloqueada }}
    >
      <Ionicons
        name={escolhida ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={escolhida ? CORES.primaria : CORES.textoSecundario}
      />
      <View style={{ flex: 1 }}>
        <View style={estilos.linhaOpcao}>
          <Text style={estilos.tituloOpcao}>{opcao.titulo}</Text>
          <Text style={estilos.tituloOpcao}>{formatarPreco(opcao.total)}</Text>
        </View>
        <Text style={estilos.detalheOpcao}>{detalhe}</Text>
      </View>
    </Pressable>
  );
}

function Linha({ rotulo, valor, destaque }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.cinza}>{rotulo}</Text>
      <Text style={[estilos.valor, destaque && estilos.valorDestaque]}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginTop: 12 },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  nota: { fontSize: 12, color: CORES.textoSecundario, marginTop: 6 },
  formasDePagamento: { fontSize: 13, color: CORES.textoSecundario, lineHeight: 18, marginTop: 12 },
  opcaoPagamento: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
  },
  opcaoEscolhida: { borderColor: CORES.primaria, borderWidth: 2, padding: 11 },
  linhaOpcao: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  tituloOpcao: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  detalheOpcao: { fontSize: 12, color: CORES.textoSecundario, marginTop: 2, lineHeight: 16 },
  secao: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginTop: 24, marginBottom: 8 },
  bloco: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6, marginTop: 16, gap: 4 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 8 },
  valor: { fontSize: 15, color: CORES.texto, flexShrink: 1, textAlign: 'right' },
  valorDestaque: { fontWeight: '700' },
  cartao: {
    backgroundColor: CORES.primariaClara, borderRadius: 16, padding: 16, marginTop: 16, gap: 8,
  },
  cartaoAlerta: { backgroundColor: CORES.alertaFundo },
  estrelasCliente: { flexDirection: 'row', gap: 8 },
  linhaReputacao: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tituloCartao: { fontSize: 17, fontWeight: '700', color: CORES.texto },
  explicacao: { fontSize: 14, color: CORES.texto, lineHeight: 20 },
  cartaoCodigo: {
    borderWidth: 2, borderColor: CORES.primaria, borderRadius: 18, padding: 18, marginTop: 16,
    alignItems: 'center', gap: 6,
  },
  rotuloCodigo: { fontSize: 14, fontWeight: '600', color: CORES.primaria, textTransform: 'uppercase', letterSpacing: 1 },
  codigo: { fontSize: 48, fontWeight: '800', color: CORES.texto, letterSpacing: 12, fontVariant: ['tabular-nums'] },
  campoCodigo: {
    backgroundColor: CORES.cartao, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    fontSize: 32, fontWeight: '700', textAlign: 'center', letterSpacing: 10, paddingVertical: 10,
    color: CORES.texto,
  },
  fotosProva: { gap: 8, marginVertical: 10 },
  fotoProva: { width: 88, height: 88, borderRadius: 10, backgroundColor: CORES.borda },
  rotuloCpf: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginBottom: 6 },
  campoCpf: {
    backgroundColor: CORES.campo, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto,
  },
  fundoFoto: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  fotoCheia: { width: '100%', height: '80%' },
  campoMotivo: {
    backgroundColor: CORES.cartao, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    fontSize: 15, minHeight: 100, padding: 12, textAlignVertical: 'top', color: CORES.texto,
  },
  motivo: { fontSize: 15, color: CORES.texto, fontStyle: 'italic', lineHeight: 21 },
  evento: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  pontinho: { width: 8, height: 8, borderRadius: 4, backgroundColor: CORES.primaria, marginTop: 6 },
  valorEvento: { fontSize: 15, color: CORES.texto },
  nome: { fontSize: 16, fontWeight: '600', color: CORES.texto, paddingTop: 8 },
  link: { fontSize: 15, color: CORES.primaria, paddingVertical: 8 },
  linkAgenda: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  textoLinkAgenda: { fontSize: 14, color: CORES.primaria, fontWeight: '600' },
  botaoConversar: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6,
    backgroundColor: CORES.primariaClara, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11,
  },
  textoConversar: { flex: 1, fontSize: 15, fontWeight: '600', color: CORES.primaria },
  bolinha: {
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    backgroundColor: CORES.erro, alignItems: 'center', justifyContent: 'center',
  },
  textoBolinha: { color: CORES.sobreCor, fontSize: 12, fontWeight: '700' },
  estrelas: { fontSize: 20, color: CORES.dourado },
  comentario: { fontSize: 15, color: CORES.texto, lineHeight: 21, marginTop: 4 },
  erro: { color: CORES.erro, marginTop: 16, fontSize: 14 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginTop: 16,
  },
  desligado: { opacity: 0.45 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  botaoPerigoso: {
    borderWidth: 1, borderColor: CORES.erro, borderRadius: 12, paddingVertical: 15,
    alignItems: 'center', marginTop: 12,
  },
  textoPerigoso: { color: CORES.erro, fontSize: 16, fontWeight: '600' },
  linkSeguranca: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  textoSeguranca: { fontSize: 14, color: CORES.textoSecundario },
  cartaoDecisao: { backgroundColor: CORES.primariaClara },
  valorOrcamento: { fontSize: 28, fontWeight: '800', color: CORES.texto },
  valorHorario: { fontSize: 20, fontWeight: '800', color: CORES.texto, marginBottom: 4 },
  linhaEstender: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  opcoesTempo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  opcaoTempo: {
    borderWidth: 1, borderColor: CORES.primaria, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
  },
  textoOpcaoTempo: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  botaoSecundario: {
    borderWidth: 1, borderColor: CORES.primaria, borderRadius: 12, paddingVertical: 15,
    alignItems: 'center', marginTop: 12,
  },
  textoSecundario: { color: CORES.primaria, fontSize: 16, fontWeight: '600' },
});
