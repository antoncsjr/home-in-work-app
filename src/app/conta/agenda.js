// "Minha agenda" ("/conta/agenda"): em que dias e horários o profissional atende,
// e os dias de folga. Com a agenda montada, o cliente só consegue pedir nos
// horários LIVRES (sem pedido marcado). Sem agenda, qualquer horário vale.
//
// Para ficar simples no celular: um horário por dia (início e fim), com a
// opção de pausa para o almoço (12h às 13h).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';

import { ErroDaApi, lerAgenda, salvarAgenda } from '../../api';
import { CORES } from '../../config';
import { useSessao } from '../../sessao';

// A API conta 0 = segunda ... 6 = domingo (como o Python)
const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']; // do JavaScript (0 = domingo)
const ALMOCO = { inicio: 12, fim: 13 };
const DIAS_DE_FOLGA_VISIVEIS = 45;

// Um dia novo começa assim: das 8h às 18h, com almoço
const PADRAO = { ligado: true, inicio: 8, fim: 18, almoco: true };

// Faixas da API -> um "dia" da tela. Duas faixas com buraco 12-13 = "com almoço".
function paraTela(faixas) {
  return DIAS.map((_, dia) => {
    const doDia = faixas.filter((f) => f.dia_semana === dia).sort((a, b) => a.inicio - b.inicio);
    if (doDia.length === 0) return { ...PADRAO, ligado: false };
    const almoco = doDia.length === 2 && doDia[0].fim === ALMOCO.inicio && doDia[1].inicio === ALMOCO.fim;
    return { ligado: true, inicio: doDia[0].inicio, fim: doDia[doDia.length - 1].fim, almoco };
  });
}

// Um "dia" da tela -> faixas da API
function paraApi(dias) {
  return dias.flatMap((d, dia) => {
    if (!d.ligado) return [];
    const almocoCabe = d.almoco && d.inicio < ALMOCO.inicio && d.fim > ALMOCO.fim;
    return almocoCabe
      ? [{ dia_semana: dia, inicio: d.inicio, fim: ALMOCO.inicio }, { dia_semana: dia, inicio: ALMOCO.fim, fim: d.fim }]
      : [{ dia_semana: dia, inicio: d.inicio, fim: d.fim }];
  });
}

// Date -> "2027-01-15" (no horário local, sem passar por UTC)
function paraTexto(data) {
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${m}-${d}`;
}

export default function TelaAgenda() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [dias, setDias] = useState(null);
  const [folgas, setFolgas] = useState(new Set());
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const proximos = useMemo(() => {
    const hoje = new Date();
    return Array.from({ length: DIAS_DE_FOLGA_VISIVEIS }, (_, i) => (
      new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i + 1)
    ));
  }, []);

  useEffect(() => {
    lerAgenda(chamarLogado)
      .then((agenda) => {
        setDias(paraTela(agenda.faixas));
        setFolgas(new Set(agenda.folgas));
      })
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a agenda.'));
  }, [chamarLogado]);

  function mudarDia(indice, mudanca) {
    setDias((atuais) => atuais.map((d, i) => (i === indice ? { ...d, ...mudanca } : d)));
  }

  function alternarFolga(texto) {
    setFolgas((atuais) => {
      const novas = new Set(atuais);
      if (novas.has(texto)) novas.delete(texto); else novas.add(texto);
      return novas;
    });
  }

  async function salvar() {
    setErro('');
    setSalvando(true);
    try {
      await salvarAgenda(chamarLogado, { faixas: paraApi(dias), folgas: [...folgas] });
      const algumDia = dias.some((d) => d.ligado);
      Alert.alert(
        'Agenda salva',
        algumDia
          ? 'Os clientes agora só veem os seus horários livres.'
          : 'Sem nenhum dia marcado, os clientes podem pedir em qualquer horário.',
      );
      router.back();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar a agenda.');
      setSalvando(false);
    }
  }

  if (!dias) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <Text style={estilos.texto}>
        Marque os dias e horários em que você atende. Quando um cliente faz um pedido, aquele horário sai da lista
        dos outros.
      </Text>

      {dias.map((d, i) => (
        <View key={DIAS[i]} style={[estilos.dia, !d.ligado && { opacity: 0.6 }]}>
          <View style={estilos.linhaDia}>
            <Text style={estilos.nomeDia}>{DIAS[i]}</Text>
            <Switch
              value={d.ligado}
              onValueChange={(ligado) => mudarDia(i, { ligado })}
              trackColor={{ true: CORES.primaria }}
              accessibilityLabel={`Atendo na ${DIAS[i].toLowerCase()}`}
            />
          </View>
          {d.ligado ? (
            <>
              <View style={estilos.linhaHoras}>
                <Contador
                  rotulo="Das"
                  valor={d.inicio}
                  aoMudar={(inicio) => mudarDia(i, { inicio })}
                  minimo={0}
                  maximo={d.fim - 1}
                />
                <Contador
                  rotulo="às"
                  valor={d.fim}
                  aoMudar={(fim) => mudarDia(i, { fim })}
                  minimo={d.inicio + 1}
                  maximo={24}
                />
              </View>
              {d.inicio < ALMOCO.inicio && d.fim > ALMOCO.fim ? (
                <Pressable
                  style={estilos.linhaAlmoco}
                  onPress={() => mudarDia(i, { almoco: !d.almoco })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: d.almoco }}
                >
                  <Ionicons name={d.almoco ? 'checkbox' : 'square-outline'} size={20} color={CORES.primaria} />
                  <Text style={estilos.cinza}>Pausa para o almoço (12h às 13h)</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>
      ))}

      <Text style={estilos.secao}>Folgas</Text>
      <Text style={estilos.cinza}>Toque nos dias em que você NÃO vai atender (feriado, viagem...).</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.folgas}>
        {proximos.map((data) => {
          const texto = paraTexto(data);
          const folga = folgas.has(texto);
          return (
            <Pressable
              key={texto}
              onPress={() => alternarFolga(texto)}
              style={[estilos.diaFolga, folga && estilos.diaFolgaAtivo]}
              accessibilityRole="button"
              accessibilityState={{ selected: folga }}
            >
              <Text style={[estilos.semanaFolga, folga && estilos.textoAtivo]}>{DIAS_CURTOS[data.getDay()]}</Text>
              <Text style={[estilos.numeroFolga, folga && estilos.textoAtivo]}>{data.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
        onPress={salvar}
        disabled={salvando}
        accessibilityRole="button"
      >
        {salvando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Salvar agenda</Text>}
      </Pressable>
    </ScrollView>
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
  texto: { fontSize: 15, lineHeight: 21, color: CORES.textoSecundario, marginBottom: 12 },
  dia: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, marginTop: 10, gap: 10 },
  linhaDia: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nomeDia: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  linhaHoras: { flexDirection: 'row', justifyContent: 'space-between' },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hora: { fontSize: 18, fontWeight: '700', color: CORES.texto, minWidth: 40, textAlign: 'center' },
  linhaAlmoco: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  secao: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginTop: 24, marginBottom: 6 },
  folgas: { gap: 8, paddingVertical: 12 },
  diaFolga: {
    width: 52, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, alignItems: 'center',
  },
  diaFolgaAtivo: { backgroundColor: CORES.erro, borderColor: CORES.erro },
  semanaFolga: { fontSize: 12, color: CORES.textoSecundario },
  numeroFolga: { fontSize: 17, fontWeight: '700', color: CORES.texto },
  textoAtivo: { color: CORES.sobreCor },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
});
