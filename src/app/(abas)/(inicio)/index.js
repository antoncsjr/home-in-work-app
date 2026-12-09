// Aba "Início" ("/"): a vitrine do app E a busca, numa tela só.
// Ao tocar na barra de busca (ou numa categoria), o Início vira a Busca, com
// Filtros e Ordenar; "Cancelar" (ou tocar de novo na aba Início) volta para a vitrine.
// A vitrine, de cima para baixo:
//  1. Barra de busca
//  2. "Seus pedidos em andamento": até 3 pedidos que ainda pedem atenção
//  3. Categorias com ícone: tocar abre a Busca já filtrada
//  4. "Bem avaliados na sua cidade": os profissionais com as melhores notas
//  5. "Contratar de novo": os favoritos da pessoa
//  6. "Trabalhos recentes": as fotos que os profissionais da cidade postaram
//     (a antiga timeline, agora como uma seção; some quando não há nada)
// Cada seção carrega sozinha: se uma falhar, as outras continuam aparecendo.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text,
  useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  buscarServicos, carregarTimeline, listarCategorias, listarFavoritos, listarMeusPedidos, urlDaImagem,
} from '../../../api';
import AvisoAgenda from '../../../componentes/AvisoAgenda';
import Avatar from '../../../componentes/Avatar';
import Busca from '../../../componentes/Busca';
import EtiquetaStatus from '../../../componentes/EtiquetaStatus';
import { MarcaCompleta } from '../../../componentes/Marca';
import Sininho from '../../../componentes/Sininho';
import { CORES } from '../../../config';
import {
  dataDaApi, formatarNota, formatarPreco, formatarUnidade, tempoAtras,
} from '../../../formatar';
import { useSessao } from '../../../sessao';
import { useToqueNaAba } from '../../../toqueNaAba';

const POR_PAGINA = 20;
// Pedido nestes status já terminou: não aparece em "em andamento"
const TERMINADOS = ['concluido', 'recusado', 'cancelado'];
// Quantas categorias aparecem antes do "Ver todas" (duas linhas de 4)
const CATEGORIAS_FECHADO = 7;

// Ícone de cada categoria (pelo nome que vem da API). Categoria nova sem
// ícone aqui ganha a maleta, então nada quebra se a lista da API crescer.
const ICONES_CATEGORIA = {
  'Ar-condicionado': 'snow-outline',
  Chaveiro: 'key-outline',
  'Dedetização': 'bug-outline',
  Diarista: 'home-outline',
  'Elétrica': 'flash-outline',
  'Hidráulica': 'water-outline',
  Jardinagem: 'leaf-outline',
  Limpeza: 'sparkles-outline',
  Marcenaria: 'hammer-outline',
  'Montagem de móveis': 'cube-outline',
  'Mudança e frete': 'car-outline',
  Pedreiro: 'construct-outline',
  Pintura: 'color-palette-outline',
  'Reparos gerais': 'build-outline',
};

export default function TelaInicio() {
  const { usuario, chamarLogado } = useSessao();
  const router = useRouter();
  // Cidade e estado são obrigatórios, então todo mundo logado aqui tem os dois.
  // O estado vai junto porque existe cidade com o mesmo nome em estados diferentes.
  const cidade = usuario.cidade?.trim() || null;
  const uf = usuario.uf || null;

  const [pedidos, setPedidos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [todasCategorias, setTodasCategorias] = useState(false);
  const [bemAvaliados, setBemAvaliados] = useState([]);
  const [favoritos, setFavoritos] = useState([]);
  // null = mostrando a vitrine; { categoria } = buscando (categoria: { id, nome } ou null)
  const [busca, setBusca] = useState(null);
  // Tocar de novo na aba Início (como no Instagram): sai da busca, sobe ao topo
  // e recarrega a vitrine com o que há de novo
  const lista = useRef(null);
  useToqueNaAba(lista, () => {
    setBusca(null);
    atualizar();
  });

  // Trabalhos recentes (a timeline), com rolagem infinita como antes
  const [itens, setItens] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  // Página 1 SUBSTITUI a lista; as outras ACRESCENTAM no fim.
  const buscarPagina = useCallback(async (numero) => {
    try {
      const novos = await carregarTimeline({ cidade, uf, pagina: numero });
      setItens((atuais) => (numero === 1 ? novos : [...atuais, ...novos]));
      setPagina(numero);
      setTemMais(novos.length === POR_PAGINA);
    } catch {
      setTemMais(false); // falhou: a seção só não aparece (o resto da tela continua)
    }
  }, [cidade, uf]);

  // O que muda pouco: categorias, bem avaliados e trabalhos recentes
  const carregarVitrine = useCallback(async () => {
    // allSettled: espera todas e não "derruba" a tela se uma der erro
    const [cats, melhores] = await Promise.allSettled([
      listarCategorias(),
      buscarServicos({ cidade, uf, ordenar: 'melhor_avaliados', limite: 10 }),
      buscarPagina(1),
    ]);
    if (cats.status === 'fulfilled') setCategorias(cats.value);
    if (melhores.status === 'fulfilled') {
      // Sem os anúncios da própria pessoa (ninguém contrata a si mesmo)
      setBemAvaliados(melhores.value.filter((sv) => sv.prestador.id !== usuario.id));
    }
  }, [cidade, uf, usuario.id, buscarPagina]);

  // O que muda toda hora: pedidos e favoritos. Recarrega sempre que a aba volta a aparecer.
  const carregarDaPessoa = useCallback(async () => {
    const [meus, favs] = await Promise.allSettled([
      listarMeusPedidos(chamarLogado),
      listarFavoritos(chamarLogado),
    ]);
    if (meus.status === 'fulfilled') {
      setPedidos(meus.value.filter((pd) => !TERMINADOS.includes(pd.status)));
    }
    if (favs.status === 'fulfilled') setFavoritos(favs.value);
  }, [chamarLogado]);

  useEffect(() => {
    // Falso alarme do lint: carregarVitrine só muda o estado DEPOIS de esperar a
    // internet (await), nunca na hora. O lint não consegue ver isso dentro de
    // outra função, então avisamos que aqui está tudo certo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregarVitrine().finally(() => setCarregando(false));
  }, [carregarVitrine]);

  useFocusEffect(useCallback(() => { carregarDaPessoa(); }, [carregarDaPessoa]));

  async function atualizar() {
    setAtualizando(true);
    await Promise.all([carregarVitrine(), carregarDaPessoa()]);
    setAtualizando(false);
  }

  async function carregarMais() {
    if (!temMais || carregandoMais || carregando) return;
    setCarregandoMais(true);
    await buscarPagina(pagina + 1);
    setCarregandoMais(false);
  }

  const categoriasVisiveis = todasCategorias ? categorias : categorias.slice(0, CATEGORIAS_FECHADO);
  const abrirCategoria = (c) => setBusca({ categoria: { id: c.id, nome: c.nome } });
  const sairDaBusca = useCallback(() => setBusca(null), []);

  const cabecalho = (
    <View style={estilos.topo}>
      {/* Linha de cima: a marca no MEIO e o sininho à direita. O espaço vazio à
          esquerda tem a largura do sininho: os dois lados iguais deixam a marca centralizada */}
      <View style={estilos.linhaOla}>
        <View style={estilos.ladoVazio} />
        <MarcaCompleta />
        <Sininho />
      </View>
      <Text style={estilos.ola}>Olá, {usuario.nome.split(' ')[0]}</Text>
      <Text style={estilos.titulo}>Do que você precisa hoje?</Text>

      {/* Parece uma caixa de texto, mas é um botão: ao tocar, a tela vira a Busca
          (com o teclado já aberto). Os Filtros só aparecem lá, para quem está buscando */}
      <Pressable
        style={({ pressed }) => [estilos.caixaBusca, pressed && { opacity: 0.7 }]}
        onPress={() => setBusca({ categoria: null })}
        accessibilityRole="search"
        accessibilityLabel="Buscar profissional ou serviço"
      >
        <Ionicons name="search" size={20} color={CORES.textoSecundario} />
        <Text style={estilos.textoBusca}>Nome do profissional ou serviço</Text>
      </Pressable>

      {/* Só para o profissional sem dias marcados: sem agenda, ninguém consegue contratá-lo */}
      <AvisoAgenda />

      {pedidos.length > 0 ? (
        <View style={estilos.cartaoPedidos}>
          <View style={estilos.linhaTituloSecao}>
            <Text style={estilos.tituloSecao}>Seus pedidos em andamento</Text>
            <Pressable onPress={() => router.navigate('/pedidos')} hitSlop={8} accessibilityRole="button">
              <Text style={estilos.verTodos}>Ver todos</Text>
            </Pressable>
          </View>
          {pedidos.slice(0, 3).map((pd, i) => {
            const souPrestador = pd.prestador.id === usuario.id;
            return (
              <Pressable
                key={pd.id}
                style={({ pressed }) => [estilos.linhaPedido, i > 0 && estilos.separador, pressed && { opacity: 0.7 }]}
                onPress={() => router.push(`/pedido/${pd.id}`)}
                accessibilityRole="button"
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={estilos.nomePedido} numberOfLines={1}>{pd.servico.titulo}</Text>
                  <Text style={estilos.cinzaPequeno} numberOfLines={1}>
                    {souPrestador ? `Cliente: ${pd.cliente.nome}` : `Com ${pd.prestador.nome}`}
                  </Text>
                  <EtiquetaStatus status={pd.status} />
                </View>
                <Ionicons name="chevron-forward" size={18} color={CORES.textoSecundario} />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {categorias.length > 0 ? (
        <>
          <Text style={estilos.tituloSecao}>Categorias</Text>
          <View style={estilos.gradeCategorias}>
            {categoriasVisiveis.map((c) => (
              <Pressable
                key={c.id}
                style={({ pressed }) => [estilos.categoriaItem, pressed && { opacity: 0.6 }]}
                onPress={() => abrirCategoria(c)}
                accessibilityRole="button"
                accessibilityLabel={`Procurar ${c.nome}`}
              >
                <View style={estilos.iconeCategoria}>
                  <Ionicons name={ICONES_CATEGORIA[c.nome] ?? 'briefcase-outline'} size={24} color={CORES.primaria} />
                </View>
                <Text style={estilos.nomeCategoria} numberOfLines={2}>{c.nome}</Text>
              </Pressable>
            ))}
            {categorias.length > CATEGORIAS_FECHADO ? (
              <Pressable
                style={({ pressed }) => [estilos.categoriaItem, pressed && { opacity: 0.6 }]}
                onPress={() => setTodasCategorias((v) => !v)}
                accessibilityRole="button"
              >
                <View style={estilos.iconeCategoria}>
                  <Ionicons name={todasCategorias ? 'chevron-up' : 'grid-outline'} size={24} color={CORES.primaria} />
                </View>
                <Text style={estilos.nomeCategoria}>{todasCategorias ? 'Menos' : 'Ver todas'}</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}

      {bemAvaliados.length > 0 ? (
        <>
          <Text style={estilos.tituloSecao}>{cidade ? `Bem avaliados em ${cidade}` : 'Bem avaliados'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.carrossel}>
            {bemAvaliados.map((sv) => (
              <Pressable
                key={sv.id}
                style={({ pressed }) => [estilos.cartaoMini, pressed && { opacity: 0.7 }]}
                onPress={() => router.push(`/prestador/${sv.prestador.id}`)}
                accessibilityRole="button"
              >
                <Avatar nome={sv.prestador.nome} foto={sv.prestador.foto_perfil} tamanho={44} />
                <Text style={estilos.nomeMini} numberOfLines={1}>{sv.prestador.nome}</Text>
                <Text style={estilos.cinzaPequeno} numberOfLines={1}>{sv.categoria.nome}</Text>
                <Text style={estilos.notaMini}>
                  ★ {formatarNota(sv.prestador.media_avaliacoes)}
                </Text>
                <Text style={estilos.precoMini} numberOfLines={1}>
                  {formatarPreco(sv.preco)} <Text style={estilos.cinzaPequeno}>{formatarUnidade(sv.unidade_preco)}</Text>
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      {favoritos.length > 0 ? (
        <>
          <Text style={estilos.tituloSecao}>Contratar de novo</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.carrossel}>
            {favoritos.map((f) => (
              <Pressable
                key={f.id}
                style={({ pressed }) => [estilos.favorito, pressed && { opacity: 0.7 }]}
                onPress={() => router.push(`/prestador/${f.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`Ver o perfil de ${f.nome}`}
              >
                <Avatar nome={f.nome} foto={f.foto_perfil} tamanho={56} />
                <Text style={estilos.nomeFavorito} numberOfLines={1}>{f.nome.split(' ')[0]}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      {itens.length > 0 ? (
        <Text style={estilos.tituloSecao}>
          {cidade ? `Trabalhos recentes em ${cidade}` : 'Trabalhos recentes'}
        </Text>
      ) : null}
    </View>
  );

  if (busca) {
    return (
      <SafeAreaView style={estilos.tela} edges={['top']}>
        <Busca
          categoria={busca.categoria}
          aoTirarCategoria={() => setBusca({ categoria: null })}
          aoSair={sairDaBusca}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <FlatList
        ref={lista}
        data={itens}
        keyExtractor={(item) => String(item.servico.id)}
        ListHeaderComponent={cabecalho}
        contentContainerStyle={estilos.lista}
        refreshing={atualizando}
        onRefresh={atualizar}
        onEndReached={carregarMais}
        onEndReachedThreshold={0.5} // começa a buscar quando falta meia tela para o fim
        ListFooterComponent={
          carregando || carregandoMais ? <ActivityIndicator color={CORES.primaria} style={{ marginVertical: 16 }} /> : null
        }
        renderItem={({ item }) => <CartaoTimeline item={item} />}
      />
    </SafeAreaView>
  );
}

// Um "post" da timeline: quem fez, quando, as fotos, o título e o preço
function CartaoTimeline({ item }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { servico } = item;
  const { prestador } = servico;
  const larguraFoto = width - 32; // largura da tela menos as margens (16 + 16)
  const abrirPerfil = () => router.push(`/prestador/${prestador.id}`);

  return (
    <View style={estilos.post}>
      <Pressable style={estilos.autor} onPress={abrirPerfil} accessibilityRole="button">
        <Avatar nome={prestador.nome} foto={prestador.foto_perfil} tamanho={40} />
        <View style={{ flex: 1 }}>
          <Text style={estilos.nomeAutor}>{prestador.nome}</Text>
          <Text style={estilos.cinzaPequeno}>
            ★ {formatarNota(prestador.media_avaliacoes)} · {tempoAtras(dataDaApi(item.ultima_foto_em))}
          </Text>
        </View>
        <Text style={estilos.categoria}>{servico.categoria.nome}</Text>
      </Pressable>

      {/* Fotos: arrasta para o lado e "encaixa" de uma em uma (pagingEnabled) */}
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={estilos.album}>
        {servico.fotos.map((foto) => (
          <Image
            key={foto.id}
            source={{ uri: urlDaImagem(foto.caminho) }}
            style={[estilos.foto, { width: larguraFoto }]}
            accessibilityLabel={foto.legenda ?? `Trabalho de ${prestador.nome}: ${servico.titulo}`}
          />
        ))}
      </ScrollView>
      {servico.fotos.length > 1 ? (
        <Text style={estilos.cinzaPequeno}>{servico.fotos.length} fotos · arraste para o lado</Text>
      ) : null}

      <Text style={estilos.tituloServico}>{servico.titulo}</Text>
      {servico.descricao ? (
        <Text style={estilos.descricao} numberOfLines={2}>{servico.descricao}</Text>
      ) : null}
      <View style={estilos.rodape}>
        <Text>
          <Text style={estilos.preco}>{formatarPreco(servico.preco)}</Text>
          <Text style={estilos.cinza}> {formatarUnidade(servico.unidade_preco)}</Text>
        </Text>
        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.7 }]}
          onPress={abrirPerfil}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotao}>Ver perfil</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  lista: { paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 },
  topo: { paddingTop: 12, paddingBottom: 8 },
  linhaOla: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ladoVazio: { width: 26 }, // a mesma largura do ícone do sininho
  ola: { fontSize: 15, color: CORES.textoSecundario, marginTop: 14 },
  titulo: { fontSize: 24, fontWeight: '700', color: CORES.texto, marginTop: 4 },
  caixaBusca: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14,
    backgroundColor: CORES.campo, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda,
    paddingHorizontal: 14, paddingVertical: 13,
  },
  textoBusca: { fontSize: 16, color: CORES.textoSecundario },
  tituloSecao: { fontSize: 18, fontWeight: '700', color: CORES.texto, marginTop: 22, marginBottom: 10 },
  linhaTituloSecao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  verTodos: { fontSize: 14, fontWeight: '600', color: CORES.primaria, marginTop: 12 },
  cartaoPedidos: {
    backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda,
    paddingHorizontal: 14, paddingBottom: 6, marginTop: 16,
  },
  linhaPedido: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  separador: { borderTopWidth: 1, borderTopColor: CORES.borda },
  nomePedido: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  gradeCategorias: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  categoriaItem: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  iconeCategoria: {
    width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: CORES.primariaClara,
  },
  nomeCategoria: { fontSize: 12, color: CORES.texto, textAlign: 'center' },
  carrossel: { gap: 10, paddingRight: 16 },
  cartaoMini: {
    width: 140, backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda,
    padding: 12, gap: 2,
  },
  nomeMini: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginTop: 8 },
  notaMini: { fontSize: 13, fontWeight: '600', color: CORES.douradoEscuro, marginTop: 4 },
  precoMini: { fontSize: 14, fontWeight: '700', color: CORES.texto, marginTop: 2 },
  favorito: { width: 72, alignItems: 'center', gap: 6 },
  nomeFavorito: { fontSize: 13, color: CORES.texto },
  cinza: { fontSize: 14, color: CORES.textoSecundario, textAlign: 'center' },
  cinzaPequeno: { fontSize: 12, color: CORES.textoSecundario, marginTop: 2 },
  post: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: CORES.borda },
  autor: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  nomeAutor: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  categoria: {
    fontSize: 11, fontWeight: '700', color: CORES.primaria, backgroundColor: CORES.primariaClara,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden',
    textTransform: 'uppercase',
  },
  album: { borderRadius: 12 },
  foto: { aspectRatio: 4 / 3, backgroundColor: CORES.primariaClara },
  tituloServico: { fontSize: 20, fontWeight: '700', color: CORES.texto, marginTop: 10 },
  descricao: { fontSize: 14, color: CORES.textoSecundario, marginTop: 4, lineHeight: 20 },
  rodape: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  preco: { fontSize: 17, fontWeight: '700', color: CORES.texto },
  botao: { backgroundColor: CORES.primaria, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  textoBotao: { color: CORES.sobreCor, fontSize: 14, fontWeight: '600' },
});
