// Aba "Busca" ("/busca"): cliente e prestador procuram serviços por
// palavra-chave, categoria e cidade, com filtros de preço e nota e a ordem.
// Os resultados vêm de 20 em 20: rolou até o fim, carrega mais.
//
// Pensado para ser rápido: os resultados aparecem enquanto a pessoa digita,
// e a cidade já vem marcada com a dela (o mais comum é querer alguém perto).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { buscarServicos, ErroDaApi, listarCategorias } from '../../api';
import CartaoServico from '../../componentes/CartaoServico';
import { SeletorCidade, SeletorEstado } from '../../componentes/Seletores';
import { CORES } from '../../config';
import { useSessao } from '../../sessao';

// Esperar a pessoa parar de digitar antes de buscar ("debounce").
// Sem isso, digitar "pintura" faria 7 buscas, uma por letra.
const ESPERA_AO_DIGITAR_MS = 400;
const POR_PAGINA = 20; // o mesmo padrão da API

const ORDENS = [
  { valor: 'melhor_avaliados', texto: 'Melhor avaliados' },
  { valor: 'mais_avaliados', texto: 'Mais avaliados' },
  { valor: 'menor_preco', texto: 'Menor preço' },
  { valor: 'maior_preco', texto: 'Maior preço' },
  { valor: 'recentes', texto: 'Mais novos' },
];

const FAIXAS_DE_PRECO = [
  { valor: null, texto: 'Qualquer preço' },
  { valor: 'ate100', texto: 'Até R$ 100', preco_max: 100 },
  { valor: '100a300', texto: 'R$ 100 a 300', preco_min: 100, preco_max: 300 },
  { valor: 'acima300', texto: 'Acima de R$ 300', preco_min: 300 },
];

export default function TelaBusca() {
  const { usuario } = useSessao();
  const minhaCidade = usuario.cidade?.trim() || '';

  const [texto, setTexto] = useState('');
  const [palavras, setPalavras] = useState(''); // o texto "assentado", que vai para a API
  // Região: 'minha' = só na minha cidade | 'todas' | 'outra' = cidade digitada
  const [regiao, setRegiao] = useState(minhaCidade ? 'minha' : 'todas');
  // "Outra cidade": estado e cidade escolhidos nas listas (o estado começa com o da pessoa)
  const [outroUf, setOutroUf] = useState(usuario.uf || '');
  const [outraCidade, setOutraCidade] = useState('');
  const [categorias, setCategorias] = useState([]);
  const [categoriaId, setCategoriaId] = useState(null);
  const [ordenar, setOrdenar] = useState('melhor_avaliados');
  const [faixa, setFaixa] = useState(null);
  const [soBemAvaliados, setSoBemAvaliados] = useState(false);
  const [soVerificados, setSoVerificados] = useState(false);
  const [verFiltros, setVerFiltros] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  // Paginação: em que página estamos e se a API ainda tem mais para mandar
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);

  useEffect(() => {
    listarCategorias().then(setCategorias).catch(() => {});
  }, []);

  // Debounce: cada letra digitada "reinicia o relógio"; só busca quando passa
  // 400 ms sem digitar. O "return" limpa o relógio anterior.
  useEffect(() => {
    const relogio = setTimeout(() => setPalavras(texto.trim()), ESPERA_AO_DIGITAR_MS);
    return () => clearTimeout(relogio);
  }, [texto]);

  // A cidade sempre vai com o estado (há cidades com o mesmo nome em estados diferentes).
  // "Outra cidade" só com o estado escolhido = todo o estado.
  const cidadeDaBusca = regiao === 'minha' ? minhaCidade : regiao === 'outra' ? outraCidade : '';
  const ufDaBusca = regiao === 'minha' ? usuario.uf || '' : regiao === 'outra' ? outroUf : '';

  // Numeramos cada busca. Se a resposta de uma busca ANTIGA chegar depois da
  // nova (a internet às vezes troca a ordem), ela é ignorada. Sem isso, a tela
  // poderia mostrar o resultado de "pin" mesmo depois de você digitar "pintura".
  const ultimaBusca = useRef(0);

  const faixaEscolhida = FAIXAS_DE_PRECO.find((f) => f.valor === faixa);
  const filtros = useMemo(() => ({
    q: palavras,
    cidade: cidadeDaBusca,
    uf: ufDaBusca,
    categoria_id: categoriaId,
    ordenar,
    preco_min: faixaEscolhida?.preco_min,
    preco_max: faixaEscolhida?.preco_max,
    nota_minima: soBemAvaliados ? 4 : null,
    verificados: soVerificados ? true : null,
    limite: POR_PAGINA,
  }), [palavras, cidadeDaBusca, ufDaBusca, categoriaId, ordenar, faixaEscolhida, soBemAvaliados, soVerificados]);

  // Quantos filtros extras estão ligados (aparece no botão "Filtros")
  const filtrosLigados = (faixa ? 1 : 0) + (soBemAvaliados ? 1 : 0) + (soVerificados ? 1 : 0) + (ordenar !== 'melhor_avaliados' ? 1 : 0);

  const buscar = useCallback(async () => {
    const numero = ++ultimaBusca.current;
    setErro('');
    setCarregando(true);
    try {
      const encontrados = await buscarServicos({ ...filtros, pagina: 1 });
      if (numero === ultimaBusca.current) {
        setResultados(encontrados);
        setPagina(1);
        // Veio uma página CHEIA? Talvez exista a próxima.
        setTemMais(encontrados.length === POR_PAGINA);
      }
    } catch (e) {
      if (numero === ultimaBusca.current) {
        setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível buscar.');
      }
    } finally {
      if (numero === ultimaBusca.current) setCarregando(false);
    }
  }, [filtros]);

  // Busca de novo sempre que algum filtro muda
  useEffect(() => {
    buscar();
  }, [buscar]);

  // A pessoa chegou perto do fim da lista: pede a próxima página e junta embaixo
  async function carregarMais() {
    if (!temMais || carregandoMais || carregando) return;
    const numero = ultimaBusca.current; // se um filtro mudar no meio, a resposta é ignorada
    setCarregandoMais(true);
    try {
      const proxima = await buscarServicos({ ...filtros, pagina: pagina + 1 });
      if (numero === ultimaBusca.current) {
        // Sem repetir: se alguém anunciou algo novo nesse meio tempo, um item poderia vir duas vezes
        setResultados((atuais) => {
          const jaTem = new Set(atuais.map((s) => s.id));
          return [...atuais, ...proxima.filter((s) => !jaTem.has(s.id))];
        });
        setPagina((p) => p + 1);
        setTemMais(proxima.length === POR_PAGINA);
      }
    } catch {
      // Falhou? Fica como está; rolar de novo tenta outra vez
    } finally {
      setCarregandoMais(false);
    }
  }

  const cabecalho = (
    <View>
      <View style={estilos.caixaBusca}>
        <Ionicons name="search" size={20} color={CORES.textoSecundario} />
        <TextInput
          style={estilos.entradaBusca}
          value={texto}
          onChangeText={setTexto}
          placeholder="Ex.: pintura, chuveiro, diarista..."
          placeholderTextColor="#9A9A9A"
          returnKeyType="search"
          onSubmitEditing={() => setPalavras(texto.trim())} // "Buscar" do teclado: busca na hora
          autoCorrect={false}
          clearButtonMode="while-editing" // o "x" para apagar (iPhone)
          accessibilityLabel="Buscar serviço"
        />
      </View>

      <Text style={estilos.rotulo}>Onde</Text>
      <View style={estilos.chips}>
        {minhaCidade ? (
          <Chip texto={`Em ${minhaCidade}`} ativo={regiao === 'minha'} onPress={() => setRegiao('minha')} />
        ) : null}
        <Chip texto="Todas as cidades" ativo={regiao === 'todas'} onPress={() => setRegiao('todas')} />
        <Chip texto="Outra cidade" ativo={regiao === 'outra'} onPress={() => setRegiao('outra')} />
      </View>
      {regiao === 'outra' ? (
        <View style={estilos.linhaLocal}>
          <SeletorEstado
            uf={outroUf}
            aoEscolher={(novo) => {
              if (novo !== outroUf) setOutraCidade(''); // a cidade era do estado anterior
              setOutroUf(novo);
            }}
            vazio="Estado"
            semRotulo
          />
          <SeletorCidade
            uf={outroUf}
            cidade={outraCidade}
            aoEscolher={setOutraCidade}
            vazio="Todas do estado"
            semRotulo
          />
        </View>
      ) : null}

      <Text style={estilos.rotulo}>Categoria</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chipsRolagem}>
        {[{ id: null, nome: 'Todas' }, ...categorias].map((c) => (
          <Chip key={String(c.id)} texto={c.nome} ativo={c.id === categoriaId} onPress={() => setCategoriaId(c.id)} />
        ))}
      </ScrollView>

      <Pressable
        style={[estilos.botaoFiltros, filtrosLigados > 0 && estilos.botaoFiltrosAtivo]}
        onPress={() => setVerFiltros((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: verFiltros }}
      >
        <Ionicons name="options-outline" size={18} color={filtrosLigados > 0 ? '#FFFFFF' : CORES.primaria} />
        <Text style={[estilos.textoFiltros, filtrosLigados > 0 && { color: '#FFFFFF' }]}>
          Filtros e ordem{filtrosLigados > 0 ? ` (${filtrosLigados})` : ''}
        </Text>
        <Ionicons
          name={verFiltros ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={filtrosLigados > 0 ? '#FFFFFF' : CORES.primaria}
        />
      </Pressable>

      {verFiltros ? (
        <View>
          <Text style={estilos.rotulo}>Ordenar por</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chipsRolagem}>
            {ORDENS.map((o) => (
              <Chip key={o.valor} texto={o.texto} ativo={ordenar === o.valor} onPress={() => setOrdenar(o.valor)} />
            ))}
          </ScrollView>
          <Text style={estilos.rotulo}>Preço</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chipsRolagem}>
            {FAIXAS_DE_PRECO.map((f) => (
              <Chip key={String(f.valor)} texto={f.texto} ativo={faixa === f.valor} onPress={() => setFaixa(f.valor)} />
            ))}
          </ScrollView>
          <Text style={estilos.rotulo}>Avaliação</Text>
          <View style={estilos.chips}>
            <Chip texto="Qualquer nota" ativo={!soBemAvaliados} onPress={() => setSoBemAvaliados(false)} />
            <Chip texto="★ 4 ou mais" ativo={soBemAvaliados} onPress={() => setSoBemAvaliados(true)} />
          </View>
          <Text style={estilos.rotulo}>Confiança</Text>
          <View style={estilos.chips}>
            <Chip texto="Todos" ativo={!soVerificados} onPress={() => setSoVerificados(false)} />
            <Chip texto="Só perfis verificados" ativo={soVerificados} onPress={() => setSoVerificados(true)} />
          </View>
          {filtrosLigados > 0 ? (
            <Pressable
              onPress={() => { setOrdenar('melhor_avaliados'); setFaixa(null); setSoBemAvaliados(false); setSoVerificados(false); }}
              style={estilos.limpar}
              accessibilityRole="button"
            >
              <Text style={estilos.textoLimpar}>Limpar filtros</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Text style={estilos.contagem}>
        {carregando
          ? 'Buscando...'
          // Com paginação não sabemos o total: "20+" quando ainda há mais
          : `${resultados.length}${temMais ? '+' : ''} resultado${resultados.length === 1 && !temMais ? '' : 's'}`}
      </Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </View>
  );

  return (
    <FlatList
      style={estilos.tela}
      contentContainerStyle={estilos.lista}
      keyboardShouldPersistTaps="handled" // tocar num chip com o teclado aberto já funciona
      keyboardDismissMode="on-drag" // rolar a lista fecha o teclado
      // Os resultados antigos ficam na tela enquanto a nova busca carrega (sem "piscar")
      data={resultados}
      keyExtractor={(servico) => String(servico.id)}
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={
        carregando ? (
          <ActivityIndicator color={CORES.primaria} style={{ marginTop: 24 }} />
        ) : !erro ? (
          <Text style={estilos.vazio}>
            Nada encontrado. Tente outras palavras ou procure em todas as cidades.
          </Text>
        ) : null
      }
      renderItem={({ item }) => <CartaoServico servico={item} />}
      // Faltando meia tela para o fim, já pede a próxima página (a pessoa nem espera)
      onEndReached={carregarMais}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        carregandoMais ? <ActivityIndicator color={CORES.primaria} style={{ marginVertical: 16 }} /> : null
      }
    />
  );
}

function Chip({ texto, ativo, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[estilos.chip, ativo && estilos.chipAtivo]}
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
    >
      <Text style={[estilos.textoChip, ativo && estilos.textoChipAtivo]}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  lista: { padding: 16, paddingBottom: 32 },
  caixaBusca: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#F3F3F3', borderRadius: 12, paddingHorizontal: 12,
  },
  entradaBusca: { flex: 1, fontSize: 16, paddingVertical: 12, color: CORES.texto },
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginTop: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipsRolagem: { gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  chipAtivo: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipAtivo: { color: '#FFFFFF', fontWeight: '600' },
  linhaLocal: { flexDirection: 'row', gap: 8, marginTop: 10 },
  botaoFiltros: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 16,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: CORES.primaria,
  },
  botaoFiltrosAtivo: { backgroundColor: CORES.primaria },
  textoFiltros: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  limpar: { alignSelf: 'flex-start', paddingVertical: 10 },
  textoLimpar: { fontSize: 14, color: CORES.erro, fontWeight: '600' },
  contagem: { fontSize: 13, color: CORES.textoSecundario, marginTop: 18, marginBottom: 10 },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { color: CORES.textoSecundario, textAlign: 'center', marginTop: 24, lineHeight: 20 },
});
