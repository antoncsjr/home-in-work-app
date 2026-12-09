// "Onde atendo" ("/conta/onde-atendo"): o profissional diz em quais cidades,
// ALÉM da que mora, ele vai atender, e (se quiser) os bairros ou regiões.
// Assim ele aparece na busca de quem está nessas cidades.
//
// E a "busca por distância": se ele quiser, liga a localização APROXIMADA
// (~1 km, nunca o endereço) para aparecer quando um cliente procura "perto de mim".
// Liga e desliga na hora, sem precisar do botão Salvar.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import {
  apagarMinhaLocalizacao, ErroDaApi, lerAreaDeAtendimento, lerMinhaLocalizacao, salvarAreaDeAtendimento,
  salvarMinhaLocalizacao,
} from '../../../../api';
import { SeletorCidade, SeletorEstado } from '../../../../componentes/Seletores';
import { CORES } from '../../../../config';
import { cidadeEEstado } from '../../../../estados';
import { ErroLocalizacao, pegarPosicaoAproximada } from '../../../../localizacao';
import { useSessao } from '../../../../sessao';

const MAXIMO = 30; // a mesma regra da API

export default function TelaOndeAtendo() {
  const { usuario, chamarLogado } = useSessao();
  const router = useRouter();
  const [cidades, setCidades] = useState(null);
  const [bairros, setBairros] = useState('');
  const [novoUf, setNovoUf] = useState(usuario.uf || '');
  const [novaCidade, setNovaCidade] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  // Localização: undefined = carregando | { latitude, longitude, atualizada_em } (null = desligada)
  const [local, setLocal] = useState(undefined);
  const [mexendoLocal, setMexendoLocal] = useState(false);
  const [erroLocal, setErroLocal] = useState('');

  useEffect(() => {
    lerMinhaLocalizacao(chamarLogado).then(setLocal).catch(() => setLocal(null));
  }, [chamarLogado]);

  async function ligarLocalizacao() {
    setErroLocal('');
    setMexendoLocal(true);
    try {
      const posicao = await pegarPosicaoAproximada();
      setLocal(await salvarMinhaLocalizacao(chamarLogado, posicao));
    } catch (e) {
      setErroLocal(e instanceof ErroLocalizacao || e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.');
    } finally {
      setMexendoLocal(false);
    }
  }

  async function desligarLocalizacao() {
    setErroLocal('');
    setMexendoLocal(true);
    try {
      await apagarMinhaLocalizacao(chamarLogado);
      setLocal({ latitude: null, longitude: null, atualizada_em: null });
    } catch (e) {
      setErroLocal(e instanceof ErroDaApi ? e.message : 'Não foi possível desligar.');
    } finally {
      setMexendoLocal(false);
    }
  }

  useEffect(() => {
    lerAreaDeAtendimento(chamarLogado)
      .then((area) => {
        setCidades(area.cidades);
        setBairros(area.bairros_atendidos ?? '');
      })
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar.'));
  }, [chamarLogado]);

  function adicionar() {
    if (!novaCidade) return;
    const jaTem = cidades.some((c) => c.cidade === novaCidade && c.uf === novoUf)
      || (usuario.cidade === novaCidade && usuario.uf === novoUf);
    if (!jaTem) setCidades([...cidades, { cidade: novaCidade, uf: novoUf }]);
    setNovaCidade('');
  }

  async function salvar() {
    setErro('');
    setSalvando(true);
    try {
      await salvarAreaDeAtendimento(chamarLogado, { cidades, bairros_atendidos: bairros });
      Alert.alert('Pronto!', 'Agora você aparece na busca dessas cidades.');
      router.back();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  if (!cidades) {
    return erro
      ? <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>
      : <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
      <Text style={estilos.texto}>
        Você já aparece na busca de {usuario.cidade ? cidadeEEstado(usuario) : 'sua cidade'}. Acrescente outras
        cidades onde também atende.
      </Text>

      <Text style={estilos.secao}>Cidades onde também atendo</Text>
      {cidades.length === 0 ? <Text style={estilos.cinza}>Nenhuma cidade extra ainda.</Text> : null}
      <View style={estilos.chips}>
        {cidades.map((c) => (
          <Pressable
            key={`${c.cidade}-${c.uf}`}
            style={estilos.chip}
            onPress={() => setCidades(cidades.filter((x) => x !== c))}
            accessibilityRole="button"
            accessibilityLabel={`Tirar ${c.cidade}`}
          >
            <Text style={estilos.textoChip}>{c.cidade} - {c.uf}</Text>
            <Ionicons name="close" size={16} color={CORES.primaria} />
          </Pressable>
        ))}
      </View>

      {cidades.length < MAXIMO ? (
        <>
          <View style={estilos.linhaLocal}>
            <SeletorEstado
              uf={novoUf}
              aoEscolher={(uf) => { if (uf !== novoUf) setNovaCidade(''); setNovoUf(uf); }}
              vazio="Estado"
              semRotulo
            />
            <SeletorCidade uf={novoUf} cidade={novaCidade} aoEscolher={setNovaCidade} vazio="Cidade" semRotulo />
          </View>
          <Pressable
            style={[estilos.botaoAdicionar, !novaCidade && { opacity: 0.5 }]}
            onPress={adicionar}
            disabled={!novaCidade}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={18} color={CORES.primaria} />
            <Text style={estilos.textoAdicionar}>Adicionar cidade</Text>
          </Pressable>
        </>
      ) : null}

      <Text style={estilos.secao}>Busca por distância</Text>
      <View style={estilos.cartaoLocal}>
        <View style={estilos.linhaTitulo}>
          <Ionicons
            name={local?.latitude != null ? 'navigate' : 'navigate-outline'}
            size={20}
            color={local?.latitude != null ? CORES.primaria : CORES.textoSecundario}
          />
          <Text style={estilos.tituloLocal}>
            {local === undefined ? 'Carregando...' : local?.latitude != null ? 'Ativada' : 'Desativada'}
          </Text>
        </View>
        <Text style={estilos.textoLocal}>
          {local?.latitude != null
            ? 'Clientes que procuram "perto de mim" veem você e a distância (ex.: "a 3 km"). '
              + 'Guardamos só um ponto aproximado, de cerca de 1 km, nunca o seu endereço. '
              + 'Mudou de lugar? Atualize.'
            : 'Ative para aparecer quando um cliente procurar profissionais "perto de mim". '
              + 'Usamos sua localização aproximada (cerca de 1 km), nunca o seu endereço, e você desliga quando quiser.'}
        </Text>
        {erroLocal ? <Text style={estilos.erro}>{erroLocal}</Text> : null}
        <View style={estilos.linhaBotoesLocal}>
          <Pressable
            style={[estilos.botaoLocal, mexendoLocal && { opacity: 0.5 }]}
            onPress={ligarLocalizacao}
            disabled={mexendoLocal || local === undefined}
            accessibilityRole="button"
          >
            {mexendoLocal ? <ActivityIndicator color={CORES.primaria} /> : (
              <Text style={estilos.textoBotaoLocal}>
                {local?.latitude != null ? 'Atualizar localização' : 'Ativar com minha localização'}
              </Text>
            )}
          </Pressable>
          {local?.latitude != null ? (
            <Pressable
              style={estilos.botaoDesligar}
              onPress={desligarLocalizacao}
              disabled={mexendoLocal}
              accessibilityRole="button"
              accessibilityHint="Apaga sua localização e tira você da busca por distância"
            >
              <Text style={estilos.textoDesligar}>Desativar</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Text style={estilos.secao}>Bairros ou regiões (opcional)</Text>
      <TextInput
        style={estilos.campo}
        placeholderTextColor={CORES.textoSecundario}
        value={bairros}
        onChangeText={setBairros}
        placeholder="Ex.: Zona Norte, Centro e Boa Viagem"
        accessibilityLabel="Bairros e regiões onde você atende"
        maxLength={200}
      />

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
        onPress={salvar}
        disabled={salvando}
        accessibilityRole="button"
      >
        {salvando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Salvar</Text>}
      </Pressable>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  texto: { fontSize: 15, lineHeight: 21, color: CORES.textoSecundario },
  secao: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginTop: 24, marginBottom: 10 },
  cinza: { fontSize: 14, color: CORES.textoSecundario, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: CORES.primariaClara,
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7,
  },
  textoChip: { color: CORES.primaria, fontSize: 14, fontWeight: '600' },
  linhaLocal: { flexDirection: 'row', gap: 8, marginTop: 14 },
  botaoAdicionar: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 12 },
  textoAdicionar: { fontSize: 15, fontWeight: '600', color: CORES.primaria },
  campo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto,
  },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  cartaoLocal: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tituloLocal: { fontSize: 16, fontWeight: '600', color: CORES.texto },
  textoLocal: { fontSize: 14, lineHeight: 20, color: CORES.textoSecundario, marginTop: 6 },
  linhaBotoesLocal: { flexDirection: 'row', gap: 10, marginTop: 12 },
  botaoLocal: {
    flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: CORES.primaria,
  },
  textoBotaoLocal: { fontSize: 15, fontWeight: '600', color: CORES.primaria },
  botaoDesligar: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  textoDesligar: { fontSize: 15, fontWeight: '600', color: CORES.erro },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 24 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
});
