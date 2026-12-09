// Novo pedido ("/pedido/novo?servico=3"). Duas etapas na mesma tela:
//   1. "formulario": escolher dia, horário e endereço
//   2. "confirmar":  resumo com o preço, e o botão que envia para a API
// Ficam na mesma tela para não perder o que a pessoa já preencheu ao voltar.
//
// O dia é escolhido num CALENDÁRIO. Se o profissional montou a AGENDA, só os dias
// livres dela podem ser tocados (com contorno). Se não montou, qualquer dia dos
// próximos 2 meses, com os horários de sempre.
//
// O horário escolhido é uma SUGESTÃO: o profissional pode propor outro dia,
// hora ou duração, e o pedido só muda se o cliente aceitar. Os horários livres
// já levam em conta quanto tempo o serviço leva (ele precisa caber inteiro).
//
// "Pedir de novo" (botão no pedido concluído) abre "/pedido/novo?servico=3&de=12":
// o endereço vem do pedido 12, e a pessoa só escolhe o dia e o horário.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import {
  buscarServico, criarPedido, ErroDaApi, horariosLivres, mandarFotosDoPedido, verPedido,
} from '../../../../api';
import Avatar from '../../../../componentes/Avatar';
import Calendario, { deTexto, paraTexto } from '../../../../componentes/Calendario';
import SeletorDeFotos from '../../../../componentes/SeletorDeFotos';
import { CORES } from '../../../../config';
import { textoDuracao } from '../../../../duracao';
import {
  formatarDataHora, formatarPreco, formatarUnidade, paraFormatoDaApi,
} from '../../../../formatar';
import { useSessao } from '../../../../sessao';


// "08:30" -> "8h30"; "09:00" -> "9h"
function textoDoHorario(horario) {
  const [h, m] = horario.split(':').map(Number);
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}
const QUANTOS_DIAS = 60; // o mesmo período que a API mostra da agenda

// De amanhã (o prestador precisa de um tempo para responder) até daqui a 60 dias
function periodo() {
  const hoje = new Date();
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const ultimo = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + QUANTOS_DIAS);
  return { amanha, ultimo };
}

export default function TelaNovoPedido() {
  const { servico: servicoId, de: pedidoAnteriorId } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();

  const [servico, setServico] = useState(null);
  const [dia, setDia] = useState(null);
  const [hora, setHora] = useState(null);
  const [endereco, setEndereco] = useState('');
  const [observacoes, setObservacoes] = useState('');
  // Fotos do que precisa ser feito (opcional, até 3): ficam no celular até confirmar
  const [fotos, setFotos] = useState([]);
  const [etapa, setEtapa] = useState('formulario');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  // Horários livres da agenda do profissional (null = ainda carregando)
  const [livres, setLivres] = useState(null);

  // useMemo: calcula o período uma vez só, e não a cada redesenho
  const { amanha, ultimo } = useMemo(() => periodo(), []);

  useEffect(() => {
    buscarServico(servicoId)
      .then(setServico)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o serviço.'));
  }, [servicoId]);

  // Pedir de novo: traz o endereço do pedido anterior (só se a pessoa ainda
  // não começou a digitar). Se não der para carregar, ela digita, sem erro na tela.
  useEffect(() => {
    if (!pedidoAnteriorId) return;
    verPedido(chamarLogado, pedidoAnteriorId)
      .then((anterior) => setEndereco((atual) => atual || anterior.endereco))
      .catch(() => {});
  }, [pedidoAnteriorId, chamarLogado]);

  const prestadorId = servico?.prestador.id;
  const idDoServico = servico?.id;
  const carregarLivres = useCallback(() => {
    if (!prestadorId) return;
    horariosLivres(prestadorId, idDoServico)
      .then(setLivres)
      // Sem resposta da agenda: fica sem horários (a API confere de qualquer jeito)
      .catch(() => setLivres({ tem_agenda: false, dias: [] }));
  }, [prestadorId, idDoServico]);
  useEffect(carregarLivres, [carregarLivres]);

  // Os dias livres da agenda, cada um com os seus horários livres ("08:30").
  // Dia que o profissional não marcou no calendário = ele não atende nesse dia.
  const horasPorDia = useMemo(
    () => new Map((livres?.dias ?? []).map((d) => [d.data, d.horarios])),
    [livres],
  );
  const diasLivres = useMemo(() => new Set(horasPorDia.keys()), [horasPorDia]);
  const diaTexto = dia ? paraTexto(dia) : null;
  const podeTocar = (texto) => diasLivres.has(texto);
  const horasDoDia = horasPorDia.get(diaTexto) ?? [];
  const semHorarios = diasLivres.size === 0;
  // O calendário abre no mês do primeiro dia livre (pode ser o mês que vem)
  const primeiroLivre = !semHorarios ? deTexto([...diasLivres][0]) : amanha;

  // Junta o dia e a hora escolhidos numa data só (ou null se faltar algum)
  const dataEscolhida = dia && hora !== null
    ? new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), ...hora.split(':').map(Number))
    : null;

  function revisar() {
    // Mensagem clara do que falta, em vez de um botão "apagado" sem explicação
    if (!dataEscolhida) return setErro('Escolha o dia e o horário.');
    if (endereco.trim().length < 5) return setErro('Informe o endereço completo.');
    setErro('');
    setEtapa('confirmar');
  }

  async function confirmar() {
    setEnviando(true);
    setErro('');
    try {
      const pedido = await criarPedido(chamarLogado, {
        servico_id: servico.id,
        data_desejada: paraFormatoDaApi(dataEscolhida),
        endereco: endereco.trim(),
        observacoes: observacoes.trim() || null,
      });
      // As fotos vão depois (o pedido é JSON; as fotos, arquivo). Se falharem,
      // o pedido já existe: a pessoa pode mandar de novo pela tela do pedido.
      if (fotos.length) await mandarFotosDoPedido(chamarLogado, pedido.id, fotos).catch(() => {});
      // replace (e não push): ao apertar "voltar" no pedido criado, a pessoa
      // não deve cair de novo no formulário e criar um pedido repetido
      router.replace(`/pedido/${pedido.id}`);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar o pedido.');
      setEnviando(false);
      // Alguém pegou o horário nesse meio tempo? Atualiza os livres e volta ao formulário
      if (e instanceof ErroDaApi && e.status === 409) {
        carregarLivres();
        setHora(null);
        setEtapa('formulario');
      }
    }
  }

  if (!servico || !livres) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  const resumoServico = (
    <View style={estilos.cartao}>
      <Avatar nome={servico.prestador.nome} foto={servico.prestador.foto_perfil} />
      <View style={{ flex: 1 }}>
        <Text style={estilos.tituloServico}>{servico.titulo}</Text>
        <Text style={estilos.cinza}>com {servico.prestador.nome}</Text>
      </View>
    </View>
  );

  if (etapa === 'confirmar') {
    return (
      <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} contentInsetAdjustmentBehavior="automatic">
        <Text style={estilos.titulo}>Confirme seu pedido</Text>
        {resumoServico}

        <View style={estilos.linha}>
          <Text style={estilos.cinza}>Quando</Text>
          <Text style={estilos.valor}>{formatarDataHora(dataEscolhida)}</Text>
        </View>
        <View style={estilos.linha}>
          <Text style={estilos.cinza}>Duração</Text>
          <Text style={estilos.valor}>
            {servico.duracao_minutos
              ? `cerca de ${textoDuracao(servico.duracao_minutos)}`
              : 'a combinar'}
          </Text>
        </View>
        <View style={estilos.linha}>
          <Text style={estilos.cinza}>Onde</Text>
          <Text style={[estilos.valor, { flexShrink: 1, textAlign: 'right' }]}>{endereco.trim()}</Text>
        </View>
        {fotos.length ? (
          <View style={estilos.linha}>
            <Text style={estilos.cinza}>Fotos</Text>
            <Text style={estilos.valor}>{fotos.length}</Text>
          </View>
        ) : null}
        {observacoes.trim() ? (
          <View style={estilos.linha}>
            <Text style={estilos.cinza}>Observações</Text>
            <Text style={[estilos.valor, { flexShrink: 1, textAlign: 'right' }]}>{observacoes.trim()}</Text>
          </View>
        ) : null}
        <View style={[estilos.linha, estilos.linhaTotal]}>
          <Text style={estilos.total}>Valor</Text>
          <Text style={estilos.total}>
            {formatarPreco(servico.preco)} <Text style={estilos.cinza}>{formatarUnidade(servico.unidade_preco)}</Text>
          </Text>
        </View>

        {servico.unidade_preco === 'sob_orcamento' ? (
          <Text style={[estilos.aviso, { fontWeight: '600' }]}>
            Este serviço é sob orçamento: o valor acima é só uma referência. Conte nas observações o que você
            precisa, e o profissional manda o orçamento com o valor certo. Você só aceita se concordar.
          </Text>
        ) : null}
        <Text style={estilos.aviso}>
          O horário é uma sugestão: o profissional pode propor outro dia, hora ou duração, e o pedido só muda se
          você aceitar.{'\n\n'}O valor fica registrado no pedido: se o prestador mudar o preço depois, o seu não muda.
          Você pode cancelar sem custo enquanto o pedido não estiver em andamento.
          {'\n\n'}Você só paga depois que o profissional aceitar, e o dinheiro fica guardado pelo app até
          você confirmar que o serviço ficou pronto.
        </Text>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={confirmar}
          disabled={enviando}
          accessibilityRole="button"
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Confirmar pedido</Text>}
        </Pressable>
        <Pressable style={estilos.botaoSecundario} onPress={() => setEtapa('formulario')} accessibilityRole="button">
          <Text style={estilos.textoSecundario}>Voltar e alterar</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
        {resumoServico}

        <Text style={estilos.secao}>Qual dia?</Text>
        {!semHorarios ? (
          <Text style={[estilos.cinza, { marginBottom: 10 }]}>
            Os dias com contorno são os que o profissional tem horário livre.
          </Text>
        ) : null}
        <Calendario
          marcados={diaTexto ? new Set([diaTexto]) : new Set()}
          disponiveis={diasLivres}
          podeTocar={podeTocar}
          aoTocar={(texto) => {
            setDia(deTexto(texto));
            setHora(null); // as horas livres mudam de um dia para o outro
          }}
          primeiroMes={primeiroLivre}
          ultimoMes={ultimo}
        />

        <Text style={estilos.secao}>Qual horário?</Text>
        <Text style={[estilos.cinza, { marginBottom: 10 }]}>
          {servico.duracao_minutos
            ? `Este serviço leva cerca de ${textoDuracao(servico.duracao_minutos)}: aparecem só os horários em que ele cabe na agenda do profissional.`
            : 'Quanto tempo leva é combinado com o profissional: escolha quando você prefere que ele comece.'}
        </Text>
        {semHorarios ? (
          <Text style={estilos.cinza}>
            {livres.tem_agenda
              ? 'O profissional não tem horário livre nos próximos 2 meses. Volte em alguns dias.'
              : 'Este profissional ainda não abriu horários na agenda. Volte em alguns dias.'}
          </Text>
        ) : null}
        {!semHorarios && !dia ? (
          <Text style={estilos.cinza}>Escolha o dia para ver os horários livres.</Text>
        ) : null}
        <View style={estilos.horarios}>
          {horasDoDia.map((h) => {
            const ativo = hora === h;
            return (
              <Pressable
                key={h}
                onPress={() => setHora(h)}
                style={[estilos.horario, ativo && estilos.ativo]}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
              >
                <Text style={[estilos.textoHorario, ativo && estilos.textoAtivo]}>{textoDoHorario(h)}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={estilos.secao}>Onde?</Text>
        <TextInput
          style={estilos.campo}
          value={endereco}
          onChangeText={setEndereco}
          placeholder="Rua, número, bairro"
          placeholderTextColor={CORES.textoSecundario}
          accessibilityLabel="Endereço do serviço"
          autoComplete="street-address"
          textContentType="fullStreetAddress"
        />
        {/* LGPD: o endereço só aparece para o prestador deste pedido */}
        <Text style={estilos.dica}>Só o prestador deste pedido vê o seu endereço.</Text>

        <Text style={estilos.secao}>Observações (opcional)</Text>
        <TextInput
          style={[estilos.campo, { minHeight: 80, textAlignVertical: 'top' }]}
          value={observacoes}
          onChangeText={setObservacoes}
          placeholder="Ex.: o chuveiro fica no banheiro do 2º andar"
          placeholderTextColor={CORES.textoSecundario}
          accessibilityLabel="Observações para o profissional"
          multiline
        />

        <Text style={estilos.secao}>Fotos (opcional)</Text>
        <SeletorDeFotos fotos={fotos} setFotos={setFotos} maximo={3} />
        <Text style={estilos.dica}>
          Mostre o que precisa ser feito: ajuda o profissional a entender e a dar um valor certo.
          Só ele vê as fotos.
        </Text>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={revisar}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotao}>Revisar pedido</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginBottom: 16 },
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14,
  },
  tituloServico: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  secao: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginTop: 22, marginBottom: 10 },
  horarios: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  horario: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  textoHorario: { fontSize: 15, color: CORES.texto },
  ativo: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoAtivo: { color: CORES.sobreCor },
  campo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto,
  },
  dica: { fontSize: 12, color: CORES.textoSecundario, marginTop: 6 },
  erro: { color: CORES.erro, marginTop: 16, fontSize: 14 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginTop: 24,
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  botaoSecundario: { alignItems: 'center', paddingVertical: 14 },
  textoSecundario: { color: CORES.primaria, fontSize: 15 },
  linha: {
    flexDirection: 'row', justifyContent: 'space-between', gap: 16,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: CORES.borda,
  },
  valor: { fontSize: 15, color: CORES.texto },
  linhaTotal: { borderBottomWidth: 0 },
  total: { fontSize: 17, fontWeight: '700', color: CORES.texto },
  aviso: { fontSize: 13, color: CORES.textoSecundario, lineHeight: 19, marginTop: 8 },
});
