// Aba "Busca" ("/busca"): cliente e prestador procuram serviços por
// palavra-chave, categoria e cidade.
//
// Pensado para ser rápido: os resultados aparecem enquanto a pessoa digita,
// e a cidade já vem marcada com a dela (o mais comum é querer alguém perto).
import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [resultados, setResultados] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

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

  const buscar = useCallback(async () => {
    const numero = ++ultimaBusca.current;
    setErro('');
    setCarregando(true);
    try {
      const encontrados = await buscarServicos({
        q: palavras,
        cidade: cidadeDaBusca,
        uf: ufDaBusca,
        categoria_id: categoriaId,
        ordenar: 'melhor_avaliados',
      });
      if (numero === ultimaBusca.current) setResultados(encontrados);
    } catch (e) {
      if (numero === ultimaBusca.current) {
        setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível buscar.');
      }
    } finally {
      if (numero === ultimaBusca.current) setCarregando(false);
    }
  }, [palavras, cidadeDaBusca, ufDaBusca, categoriaId]);

  // Busca de novo sempre que algum filtro muda
  useEffect(() => {
    buscar();
  }, [buscar]);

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

      <Text style={estilos.contagem}>
        {carregando ? 'Buscando...' : `${resultados.length} resultado${resultados.length === 1 ? '' : 's'}`}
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
  contagem: { fontSize: 13, color: CORES.textoSecundario, marginTop: 18, marginBottom: 10 },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { color: CORES.textoSecundario, textAlign: 'center', marginTop: 24, lineHeight: 20 },
});
