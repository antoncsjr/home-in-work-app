// Aba "Início" ("/"): a TIMELINE.
// Mostra os trabalhos que os prestadores da SUA cidade postaram recentemente,
// do mais novo para o mais antigo, como um feed de rede social.
// Ideia: o cliente se inspira vendo trabalhos reais perto dele, e o prestador
// ganha vitrine toda vez que posta uma foto nova.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text,
  useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { carregarTimeline, ErroDaApi, urlDaImagem } from '../../api';
import Avatar from '../../componentes/Avatar';
import { MarcaCompleta } from '../../componentes/Marca';
import Sininho from '../../componentes/Sininho';
import Esqueleto from '../../componentes/Esqueleto';
import { CORES } from '../../config';
import {
  dataDaApi, formatarNota, formatarPreco, formatarUnidade, tempoAtras,
} from '../../formatar';
import { useSessao } from '../../sessao';

export default function TelaInicio() {
  const { usuario } = useSessao();
  // Cidade e estado são obrigatórios, então todo mundo logado aqui tem os dois.
  // O estado vai junto porque existe cidade com o mesmo nome em estados diferentes.
  const cidade = usuario.cidade?.trim() || null;
  const uf = usuario.uf || null;

  const [itens, setItens] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(true); // false quando a última página veio incompleta
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');

  // Busca uma página. Página 1 SUBSTITUI a lista; as outras ACRESCENTAM no fim.
  const buscarPagina = useCallback(async (numero) => {
    setErro('');
    try {
      const novos = await carregarTimeline({ cidade, uf, pagina: numero });
      setItens((atuais) => (numero === 1 ? novos : [...atuais, ...novos]));
      setPagina(numero);
      setTemMais(novos.length === 20); // veio menos de 20: acabou
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar os trabalhos.');
    }
  }, [cidade, uf]);

  useEffect(() => {
    setCarregando(true);
    buscarPagina(1).finally(() => setCarregando(false));
  }, [buscarPagina]);

  async function atualizar() {
    setAtualizando(true);
    await buscarPagina(1);
    setAtualizando(false);
  }

  // Rolagem infinita: chegou perto do fim, busca a próxima página
  async function carregarMais() {
    if (!temMais || carregandoMais || carregando) return;
    setCarregandoMais(true);
    await buscarPagina(pagina + 1);
    setCarregandoMais(false);
  }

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
      <Text style={estilos.titulo}>
        {cidade ? `Trabalhos recentes em ${cidade}` : 'Trabalhos recentes'}
      </Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      {carregando ? (
        <Esqueleto formato="trabalho" quantidade={3} />
      ) : (
        <FlatList
          data={itens}
          keyExtractor={(item) => String(item.servico.id)}
          ListHeaderComponent={cabecalho}
          contentContainerStyle={estilos.lista}
          refreshing={atualizando}
          onRefresh={atualizar}
          onEndReached={carregarMais}
          onEndReachedThreshold={0.5} // começa a buscar quando falta meia tela para o fim
          ListFooterComponent={carregandoMais ? <ActivityIndicator color={CORES.primaria} /> : null}
          ListEmptyComponent={
            !erro ? (
              <View style={estilos.vazio}>
                <Text style={estilos.vazioTitulo}>Nenhum trabalho postado por aqui ainda</Text>
                <Text style={estilos.cinza}>
                  Quando os prestadores {cidade ? `de ${cidade} ` : ''}postarem fotos dos trabalhos, elas aparecem aqui.
                  Enquanto isso, procure profissionais na Busca.
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => <CartaoTimeline item={item} />}
        />
      )}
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
  aviso: { backgroundColor: CORES.primariaClara, borderRadius: 12, padding: 12, marginTop: 12 },
  textoAviso: { color: CORES.primaria, fontSize: 14, fontWeight: '600' },
  erro: { color: CORES.erro, marginTop: 12 },
  vazio: { alignItems: 'center', marginTop: 60, gap: 8, paddingHorizontal: 12 },
  vazioTitulo: { fontSize: 17, fontWeight: '600', color: CORES.texto, textAlign: 'center' },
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
