// "Minha agenda" ("/conta/agenda"): um CALENDÁRIO em que o profissional toca
// nos dias em que vai atender, e o horário dele (um só, igual em todos os dias).
// Com a agenda ligada, o cliente só consegue pedir nos horários LIVRES desses
// dias. Com ela desligada, o cliente escolhe qualquer dia e horário.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';

import { ErroDaApi, lerAgenda, salvarAgenda } from '../../api';
import Calendario, { diasDoMes, paraTexto } from '../../componentes/Calendario';
import { CORES } from '../../config';
import { useSessao } from '../../sessao';

const ALMOCO = { inicio: 12, fim: 13 };
const DIAS_MAXIMOS = 92; // a mesma regra da API: até 3 meses para a frente

// Um horário novo começa assim: das 8h às 18h, com almoço
const PADRAO = { inicio: 8, fim: 18, almoco: true };

// Faixas da API -> o horário da tela. Duas faixas com buraco 12-13 = "com almoço".
function paraTela(faixas) {
  if (faixas.length === 0) return PADRAO;
  const ordem = [...faixas].sort((a, b) => a.inicio - b.inicio);
  const almoco = ordem.length === 2 && ordem[0].fim === ALMOCO.inicio && ordem[1].inicio === ALMOCO.fim;
  return { inicio: ordem[0].inicio, fim: ordem[ordem.length - 1].fim, almoco };
}

// O horário da tela -> faixas da API
function paraApi({ inicio, fim, almoco }) {
  const almocoCabe = almoco && inicio < ALMOCO.inicio && fim > ALMOCO.fim;
  return almocoCabe
    ? [{ inicio, fim: ALMOCO.inicio }, { inicio: ALMOCO.fim, fim }]
    : [{ inicio, fim }];
}

export default function TelaAgenda() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [ligada, setLigada] = useState(null); // null = carregando
  const [horario, setHorario] = useState(PADRAO);
  const [dias, setDias] = useState(new Set());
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
        setLigada(agenda.faixas.length > 0);
        setHorario(paraTela(agenda.faixas));
        setDias(new Set(agenda.dias));
      })
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a agenda.'));
  }, [chamarLogado]);

  function alternarDia(texto) {
    setDias((atuais) => {
      const novos = new Set(atuais);
      if (novos.has(texto)) novos.delete(texto); else novos.add(texto);
      return novos;
    });
  }

  // Atalhos para não precisar tocar dia por dia
  const diasDoMesNaTela = diasDoMes(mesNaTela.ano, mesNaTela.mes)
    .filter(Boolean)
    .map(paraTexto)
    .filter(podeTocar);
  const marcadosNoMes = diasDoMesNaTela.filter((t) => dias.has(t)).length;

  function marcarSegASex() {
    setDias((atuais) => {
      const novos = new Set(atuais);
      for (const texto of diasDoMesNaTela) {
        const semana = new Date(`${texto}T12:00:00`).getDay();
        if (semana >= 1 && semana <= 5) novos.add(texto);
      }
      return novos;
    });
  }

  function limparMes() {
    setDias((atuais) => new Set([...atuais].filter((t) => !diasDoMesNaTela.includes(t))));
  }

  async function salvar() {
    setErro('');
    setSalvando(true);
    try {
      await salvarAgenda(
        chamarLogado,
        ligada ? { faixas: paraApi(horario), dias: [...dias] } : { faixas: [], dias: [] },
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

  const almocoCabe = horario.inicio < ALMOCO.inicio && horario.fim > ALMOCO.fim;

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
          <Text style={estilos.secao}>Seu horário</Text>
          <View style={estilos.cartao}>
            <View style={estilos.linhaHoras}>
              <Contador
                rotulo="Das"
                valor={horario.inicio}
                aoMudar={(inicio) => setHorario((h) => ({ ...h, inicio }))}
                minimo={0}
                maximo={horario.fim - 1}
              />
              <Contador
                rotulo="às"
                valor={horario.fim}
                aoMudar={(fim) => setHorario((h) => ({ ...h, fim }))}
                minimo={horario.inicio + 1}
                maximo={24}
              />
            </View>
            {almocoCabe ? (
              <Pressable
                style={estilos.linhaAlmoco}
                onPress={() => setHorario((h) => ({ ...h, almoco: !h.almoco }))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: horario.almoco }}
              >
                <Ionicons name={horario.almoco ? 'checkbox' : 'square-outline'} size={20} color={CORES.primaria} />
                <Text style={estilos.cinza}>Pausa para o almoço (12h às 13h)</Text>
              </Pressable>
            ) : null}
            <Text style={estilos.dica}>Vale para todos os dias marcados no calendário.</Text>
          </View>

          <Text style={estilos.secao}>Dias em que você atende</Text>
          <Text style={[estilos.cinza, { marginBottom: 10 }]}>
            Toque num dia para marcar. Toque de novo para desmarcar.
          </Text>
          <Calendario
            marcados={dias}
            podeTocar={podeTocar}
            aoTocar={alternarDia}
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
            <Atalho icone="briefcase-outline" texto="Marcar seg. a sex." aoTocar={marcarSegASex} />
            <Atalho icone="close-circle-outline" texto="Limpar este mês" aoTocar={limparMes} />
          </View>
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
    </ScrollView>
  );
}

function Atalho({ icone, texto, aoTocar }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.atalho, pressed && { opacity: 0.7 }]}
      onPress={aoTocar}
      accessibilityRole="button"
    >
      <Ionicons name={icone} size={18} color={CORES.primaria} />
      <Text style={estilos.textoAtalho}>{texto}</Text>
    </Pressable>
  );
}

// "Das [-] 8h [+]": botões grandes, mais fáceis que um relógio para girar
function Contador({ rotulo, valor, aoMudar, minimo, maximo }) {
  return (
    <View style={estilos.contador}>
      <Text style={estilos.cinza}>{rotulo}</Text>
      <Pressable
        onPress={() => aoMudar(Math.max(minimo, valor - 1))}
        disabled={valor <= minimo}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}: uma hora antes`}
      >
        <Ionicons name="remove-circle-outline" size={28} color={valor <= minimo ? CORES.borda : CORES.primaria} />
      </Pressable>
      <Text style={estilos.hora}>{valor}h</Text>
      <Pressable
        onPress={() => aoMudar(Math.min(maximo, valor + 1))}
        disabled={valor >= maximo}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}: uma hora depois`}
      >
        <Ionicons name="add-circle-outline" size={28} color={valor >= maximo ? CORES.borda : CORES.primaria} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  cartao: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, gap: 10 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titulo: { fontSize: 16, fontWeight: '600', color: CORES.texto, marginBottom: 2 },
  linhaHoras: { flexDirection: 'row', justifyContent: 'space-between' },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hora: { fontSize: 18, fontWeight: '700', color: CORES.texto, minWidth: 40, textAlign: 'center' },
  linhaAlmoco: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cinza: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 19 },
  dica: { fontSize: 12, color: CORES.textoSecundario },
  secao: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginTop: 24, marginBottom: 8 },
  atalhos: { flexDirection: 'row', gap: 10, marginTop: 12 },
  atalho: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, paddingVertical: 11,
  },
  textoAtalho: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 24 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
});
