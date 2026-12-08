// "Minha agenda" ("/conta/agenda"): um CALENDÁRIO em que o profissional toca
// nos dias em que vai atender. Ao tocar num dia, abre um painel com o horário
// DAQUELE dia (com minutos e pausa): segunda das 8h às 17h30, sábado só de manhã...
// Com a agenda ligada, o cliente só consegue pedir nos horários LIVRES desses
// dias. Com ela desligada, o cliente escolhe qualquer dia e horário.
//
// Horários em MINUTOS desde a meia-noite, como na API: 8h30 = 510.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';

import { ErroDaApi, lerAgenda, salvarAgenda } from '../../api';
import Calendario, { deTexto, diasDoMes, paraTexto } from '../../componentes/Calendario';
import { CORES } from '../../config';
import { useSessao } from '../../sessao';

const DIAS_MAXIMOS = 92; // a mesma regra da API: até 3 meses para a frente
const PASSO = 5; // minutos de 5 em 5, como a API aceita
// Um horário novo começa assim: das 8h às 18h, com almoço das 12h às 13h
const HORARIO_INICIAL = { inicio: 8 * 60, fim: 18 * 60, pausa_inicio: 12 * 60, pausa_fim: 13 * 60 };
const NOMES_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// 510 -> "08:30"
function textoHora(minutos) {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
}

// Só os campos do horário (a API devolve o dia com "data" junto)
function soHorario({ inicio, fim, pausa_inicio: pausaInicio, pausa_fim: pausaFim }) {
  return { inicio, fim, pausa_inicio: pausaInicio ?? null, pausa_fim: pausaFim ?? null };
}

// O que está errado neste horário (ou null se está tudo certo)
function problemaNoHorario(h) {
  if (h.fim <= h.inicio) return 'O fim precisa ser depois do começo.';
  if (h.pausa_inicio !== null && !(h.inicio < h.pausa_inicio && h.pausa_inicio < h.pausa_fim && h.pausa_fim < h.fim)) {
    return 'A pausa precisa ficar dentro do horário, com o fim depois do começo.';
  }
  return null;
}

// "08:00 às 18:00, pausa 12:00 às 13:00"
function resumoHorario(h) {
  const base = `${textoHora(h.inicio)} às ${textoHora(h.fim)}`;
  return h.pausa_inicio !== null ? `${base}, pausa ${textoHora(h.pausa_inicio)} às ${textoHora(h.pausa_fim)}` : base;
}

export default function TelaAgenda() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [ligada, setLigada] = useState(null); // null = carregando
  // O último horário usado: é o que já vem preenchido ao marcar um dia novo
  const [padrao, setPadrao] = useState(HORARIO_INICIAL);
  const [dias, setDias] = useState(new Map()); // "AAAA-MM-DD" -> horário daquele dia
  const [diaAberto, setDiaAberto] = useState(null); // o dia do painel aberto
  const [mesNaTela, setMesNaTela] = useState(() => {
    const hoje = new Date();
    return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  // De hoje até 3 meses: só esses dias podem ser tocados
  const { hoje, limite, ultimoMes } = useMemo(() => {
    const agora = new Date();
    const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + DIAS_MAXIMOS);
    return { hoje: paraTexto(agora), limite: paraTexto(fim), ultimoMes: fim };
  }, []);
  const podeTocar = (texto) => texto >= hoje && texto <= limite; // "AAAA-MM-DD" compara como texto

  useEffect(() => {
    lerAgenda(chamarLogado)
      .then((agenda) => {
        setLigada(agenda.padrao !== null);
        if (agenda.padrao) setPadrao(soHorario(agenda.padrao));
        setDias(new Map(agenda.dias.map((d) => [d.data, soHorario(d)])));
      })
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a agenda.'));
  }, [chamarLogado]);

  // O painel do dia: confirma (marca com este horário) ou desmarca
  // emTodos = true: o mesmo horário vale para TODOS os dias marcados (de todos os meses),
  // para quem trabalha sempre no mesmo horário não precisar acertar dia por dia
  function guardarDia(texto, horario, emTodos = false) {
    setDias((atuais) => {
      const novos = new Map(atuais).set(texto, horario);
      if (emTodos) for (const dia of novos.keys()) novos.set(dia, horario);
      return novos;
    });
    setPadrao(horario); // o próximo dia marcado já vem com este horário
    setDiaAberto(null);
  }

  function desmarcarDia(texto) {
    setDias((atuais) => {
      const novos = new Map(atuais);
      novos.delete(texto);
      return novos;
    });
    setDiaAberto(null);
  }

  // Atalhos para não precisar tocar dia por dia (valem para o mês na tela)
  const diasDoMesNaTela = diasDoMes(mesNaTela.ano, mesNaTela.mes)
    .filter(Boolean)
    .map(paraTexto)
    .filter(podeTocar);
  const marcadosNoMes = diasDoMesNaTela.filter((t) => dias.has(t)).length;
  const diasUteis = diasDoMesNaTela.filter((t) => {
    const semana = deTexto(t).getDay();
    return semana >= 1 && semana <= 5;
  });
  // "Seg. a sex." fica DESTACADO quando todos os dias úteis do mês estão marcados
  const segASexLigado = diasUteis.length > 0 && diasUteis.every((t) => dias.has(t));

  function alternarSegASex() {
    setDias((atuais) => {
      const novos = new Map(atuais);
      for (const texto of diasUteis) {
        if (segASexLigado) novos.delete(texto);
        // Dia que já tinha horário próprio continua com o dele
        else if (!novos.has(texto)) novos.set(texto, padrao);
      }
      return novos;
    });
  }

  function limparMes() {
    setDias((atuais) => new Map([...atuais].filter(([t]) => !diasDoMesNaTela.includes(t))));
  }

  async function salvar() {
    setErro('');
    setSalvando(true);
    try {
      await salvarAgenda(
        chamarLogado,
        ligada
          ? { padrao, dias: [...dias].map(([data, horario]) => ({ data, ...horario })) }
          : { padrao: null, dias: [] },
      );
      let mensagem = 'Sem agenda, os clientes podem pedir em qualquer dia e horário.';
      if (ligada) {
        mensagem = dias.size > 0
          ? 'Os clientes agora só veem os horários livres dos dias que você marcou.'
          : 'Nenhum dia marcado: os clientes não conseguem fazer pedidos até você marcar algum dia.';
      }
      Alert.alert('Agenda salva', mensagem);
      if (router.canGoBack()) router.back();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar a agenda.');
    } finally {
      setSalvando(false);
    }
  }

  if (ligada === null) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <View style={estilos.cartao}>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.titulo}>Usar agenda</Text>
            <Text style={estilos.cinza}>
              {ligada
                ? 'Os clientes só pedem nos dias e horários que você marcar.'
                : 'Desligada: os clientes escolhem qualquer dia e horário.'}
            </Text>
          </View>
          <Switch
            value={ligada}
            onValueChange={setLigada}
            trackColor={{ true: CORES.primaria }}
            accessibilityLabel="Usar agenda"
          />
        </View>
      </View>

      {ligada ? (
        <>
          <Text style={estilos.secao}>Dias em que você atende</Text>
          <Text style={[estilos.cinza, { marginBottom: 10 }]}>
            Toque num dia para marcar e escolher o horário dele. Toque num dia marcado para mudar o horário ou
            desmarcar.
          </Text>
          <Calendario
            marcados={new Set(dias.keys())}
            podeTocar={podeTocar}
            aoTocar={setDiaAberto}
            primeiroMes={new Date()}
            ultimoMes={ultimoMes}
            aoMudarMes={setMesNaTela}
          />
          <Text style={[estilos.cinza, { marginTop: 10 }]}>
            {marcadosNoMes === 0
              ? 'Nenhum dia marcado neste mês.'
              : `${marcadosNoMes} ${marcadosNoMes === 1 ? 'dia marcado' : 'dias marcados'} neste mês.`}
          </Text>
          <View style={estilos.atalhos}>
            <Atalho
              icone={segASexLigado ? 'checkmark-circle' : 'briefcase-outline'}
              texto="Seg. a sex."
              ligado={segASexLigado}
              aoTocar={alternarSegASex}
            />
            <Atalho icone="close-circle-outline" texto="Limpar este mês" aoTocar={limparMes} />
          </View>
          <Text style={[estilos.dica, { marginTop: 8 }]}>
            “Seg. a sex.” marca os dias úteis deste mês com o horário {resumoHorario(padrao)}. Toque de novo para
            desmarcar.
          </Text>
        </>
      ) : null}

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <Pressable
        style={({ pressed }) => [estilos.botao, (pressed || salvando) && { opacity: 0.85 }]}
        onPress={salvar}
        disabled={salvando}
        accessibilityRole="button"
      >
        {salvando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Salvar agenda</Text>}
      </Pressable>

      {diaAberto ? (
        <PainelDoDia
          // key: ao abrir outro dia, o painel começa do zero com o horário dele
          key={diaAberto}
          texto={diaAberto}
          marcado={dias.has(diaAberto)}
          horarioInicial={dias.get(diaAberto) ?? padrao}
          outrosMarcados={[...dias.keys()].filter((t) => t !== diaAberto).length}
          aoGuardar={(horario, emTodos) => guardarDia(diaAberto, horario, emTodos)}
          aoDesmarcar={() => desmarcarDia(diaAberto)}
          aoFechar={() => setDiaAberto(null)}
        />
      ) : null}
    </ScrollView>
  );
}

// Painel que sobe de baixo ao tocar num dia: o horário DAQUELE dia
function PainelDoDia({ texto, marcado, horarioInicial, outrosMarcados, aoGuardar, aoDesmarcar, aoFechar }) {
  const [horario, setHorario] = useState(horarioInicial);
  const [emTodos, setEmTodos] = useState(false); // "usar este horário em todos os dias"
  const comPausa = horario.pausa_inicio !== null;
  const problema = problemaNoHorario(horario);
  const data = deTexto(texto);
  const titulo = `${NOMES_SEMANA[data.getDay()]}, ${data.getDate()} de ${MESES[data.getMonth()]}`;

  function mudar(campo, valor) {
    setHorario((h) => ({ ...h, [campo]: valor }));
  }

  function alternarPausa() {
    setHorario((h) => {
      if (h.pausa_inicio !== null) return { ...h, pausa_inicio: null, pausa_fim: null };
      // Sugere 1 hora de pausa no meio do expediente (de 5 em 5 minutos)
      const meio = Math.round((h.inicio + h.fim) / 2 / PASSO) * PASSO;
      return {
        ...h,
        pausa_inicio: Math.max(h.inicio + PASSO, meio - 30),
        pausa_fim: Math.min(h.fim - PASSO, meio + 30),
      };
    });
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={aoFechar}>
      <Pressable style={estilos.fundoEscuro} onPress={aoFechar} accessibilityLabel="Fechar" />
      <View style={estilos.painel}>
        <View style={estilos.linha}>
          <Text style={[estilos.titulo, { flex: 1, fontSize: 18 }]}>{titulo}</Text>
          <Pressable onPress={aoFechar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar">
            <Ionicons name="close" size={26} color={CORES.textoSecundario} />
          </Pressable>
        </View>
        <Text style={estilos.cinza}>Em que horário você atende neste dia?</Text>

        <View style={estilos.linhaHoras}>
          <CampoHora rotulo="Começa" valor={horario.inicio} aoMudar={(v) => mudar('inicio', v)} />
          <CampoHora rotulo="Termina" valor={horario.fim} aoMudar={(v) => mudar('fim', v)} />
        </View>

        <Pressable
          style={estilos.linhaPausa}
          onPress={alternarPausa}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: comPausa }}
        >
          <Ionicons name={comPausa ? 'checkbox' : 'square-outline'} size={22} color={CORES.primaria} />
          <Text style={estilos.textoPausa}>Pausa (ex.: almoço)</Text>
        </Pressable>
        {comPausa ? (
          <View style={estilos.linhaHoras}>
            <CampoHora rotulo="Pausa de" valor={horario.pausa_inicio} aoMudar={(v) => mudar('pausa_inicio', v)} />
            <CampoHora rotulo="até" valor={horario.pausa_fim} aoMudar={(v) => mudar('pausa_fim', v)} />
          </View>
        ) : null}

        {/* Só aparece se houver outros dias marcados para receber o horário */}
        {outrosMarcados > 0 ? (
          <Pressable
            style={estilos.linhaPausa}
            onPress={() => setEmTodos((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: emTodos }}
          >
            <Ionicons name={emTodos ? 'checkbox' : 'square-outline'} size={22} color={CORES.primaria} />
            <Text style={[estilos.textoPausa, { flex: 1 }]}>
              Usar este horário em todos os dias marcados ({outrosMarcados + 1} dias)
            </Text>
          </Pressable>
        ) : null}

        {problema ? <Text style={estilos.erro}>{problema}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, { marginTop: 16 }, (pressed || problema) && { opacity: 0.6 }]}
          onPress={() => aoGuardar(horario, emTodos)}
          disabled={Boolean(problema)}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotao}>
            {emTodos ? 'Guardar em todos os dias' : marcado ? 'Guardar horário' : 'Marcar este dia'}
          </Text>
        </Pressable>
        {marcado ? (
          <Pressable
            style={({ pressed }) => [estilos.botaoDesmarcar, pressed && { opacity: 0.6 }]}
            onPress={aoDesmarcar}
            accessibilityRole="button"
          >
            <Text style={estilos.textoDesmarcar}>Não atendo neste dia</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

// Escolher a hora sem relógio de girar: setinhas para a hora e para os minutos
// (de 5 em 5). Os minutos dão a volta (55 -> 00) sem mexer na hora.
function CampoHora({ rotulo, valor, aoMudar }) {
  const hora = Math.floor(valor / 60);
  const minuto = valor % 60;
  const mudarHora = (passo) => aoMudar(((hora + passo + 24) % 24) * 60 + minuto);
  const mudarMinuto = (passo) => aoMudar(hora * 60 + ((minuto + passo + 60) % 60));
  return (
    <View style={estilos.campoHora}>
      <Text style={estilos.rotuloHora}>{rotulo}</Text>
      <View style={estilos.relogio}>
        <Roda
          valor={String(hora).padStart(2, '0')}
          aoSubir={() => mudarHora(1)}
          aoDescer={() => mudarHora(-1)}
          rotulo={`${rotulo}, hora`}
        />
        <Text style={estilos.doisPontos}>:</Text>
        <Roda
          valor={String(minuto).padStart(2, '0')}
          aoSubir={() => mudarMinuto(PASSO)}
          aoDescer={() => mudarMinuto(-PASSO)}
          rotulo={`${rotulo}, minutos`}
        />
      </View>
    </View>
  );
}

function Roda({ valor, aoSubir, aoDescer, rotulo }) {
  return (
    <View style={estilos.roda}>
      <Pressable onPress={aoSubir} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${rotulo}: mais`}>
        <Ionicons name="chevron-up" size={26} color={CORES.primaria} />
      </Pressable>
      <Text style={estilos.numeroHora}>{valor}</Text>
      <Pressable onPress={aoDescer} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${rotulo}: menos`}>
        <Ionicons name="chevron-down" size={26} color={CORES.primaria} />
      </Pressable>
    </View>
  );
}

// Botão de atalho. "ligado" = pintado, para a pessoa ver que a opção está ativa
function Atalho({ icone, texto, aoTocar, ligado = false }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.atalho, ligado && estilos.atalhoLigado, pressed && { opacity: 0.7 }]}
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityState={{ selected: ligado }}
    >
      <Ionicons name={icone} size={18} color={ligado ? CORES.sobreCor : CORES.primaria} />
      <Text style={[estilos.textoAtalho, ligado && { color: CORES.sobreCor }]}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  cartao: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, gap: 10 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titulo: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginBottom: 2 },
  cinza: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 19 },
  dica: { fontSize: 12, color: CORES.textoSecundario, lineHeight: 17 },
  secao: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginTop: 24, marginBottom: 8 },
  atalhos: { flexDirection: 'row', gap: 10, marginTop: 12 },
  atalho: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, paddingVertical: 11,
  },
  atalhoLigado: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoAtalho: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 24 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  // Painel do dia
  fundoEscuro: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  painel: {
    backgroundColor: CORES.fundo, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 36, gap: 6,
  },
  linhaHoras: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 10 },
  campoHora: { alignItems: 'center', gap: 4 },
  rotuloHora: { fontSize: 13, fontWeight: '600', color: CORES.textoSecundario },
  relogio: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4,
  },
  roda: { alignItems: 'center' },
  numeroHora: { fontSize: 28, fontWeight: '700', color: CORES.texto, minWidth: 40, textAlign: 'center' },
  doisPontos: { fontSize: 26, fontWeight: '700', color: CORES.texto },
  linhaPausa: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  textoPausa: { fontSize: 15, color: CORES.texto },
  botaoDesmarcar: {
    marginTop: 10, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
    borderWidth: 1, borderColor: CORES.borda,
  },
  textoDesmarcar: { color: CORES.erro, fontSize: 16, fontWeight: '600' },
});
