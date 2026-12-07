// Tela de Início ("/"): categorias no topo e serviços dos melhor avaliados.
// Regra de ouro do app: chegar no profissional em poucos toques.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { buscarServicos, ErroDaApi, listarCategorias } from '../api';
import Avatar from '../componentes/Avatar';
import { CORES } from '../config';
import { formatarNota, formatarPreco, formatarUnidade } from '../formatar';
import { useSessao } from '../sessao';

export default function TelaInicio() {
  const { usuario, sair } = useSessao();
  const router = useRouter();

  const [categorias, setCategorias] = useState([]);
  const [categoriaEscolhida, setCategoriaEscolhida] = useState(null); // null = todas
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false); // "puxar para atualizar"
  const [erro, setErro] = useState('');

  const carregarServicos = useCallback(async () => {
    setErro('');
    try {
      setServicos(await buscarServicos({
        categoria_id: categoriaEscolhida,
        ordenar: 'melhor_avaliados',
      }));
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar os serviços.');
    }
  }, [categoriaEscolhida]);

  // Categorias: carregam uma vez, quando a tela abre ([] = sem dependências)
  useEffect(() => {
    listarCategorias().then(setCategorias).catch(() => {
      // Sem categorias o app continua funcionando: só não mostra os filtros
    });
  }, []);

  // Serviços: carregam ao abrir E toda vez que a categoria escolhida mudar
  useEffect(() => {
    setCarregando(true);
    carregarServicos().finally(() => setCarregando(false));
  }, [carregarServicos]);

  async function atualizar() {
    setAtualizando(true);
    await carregarServicos();
    setAtualizando(false);
  }

  const primeiroNome = usuario.nome.split(' ')[0];

  // Parte de cima da lista: saudação + categorias. Fica DENTRO da lista para
  // rolar junto com ela (senão o topo ficaria parado ocupando a tela).
  const cabecalho = (
    <View>
      <View style={estilos.topo}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.ola}>Olá, {primeiroNome}</Text>
          <Text style={estilos.pergunta}>Do que sua casa precisa hoje?</Text>
        </View>
        <Pressable onPress={sair} accessibilityRole="button" hitSlop={12}>
          <Text style={estilos.sair}>Sair</Text>
        </Pressable>
      </View>

      <Pressable
        style={({ pressed }) => [estilos.meusPedidos, pressed && { opacity: 0.7 }]}
        onPress={() => router.push('/pedidos')}
        accessibilityRole="button"
      >
        <Text style={estilos.textoMeusPedidos}>
          {usuario.tipo === 'prestador' ? 'Pedidos recebidos' : 'Meus pedidos'}
        </Text>
        <Text style={estilos.textoMeusPedidos}>›</Text>
      </Pressable>

      {/* Só o prestador vê: atalho para cuidar do perfil e dos serviços */}
      {usuario.tipo === 'prestador' ? (
        <Pressable
          style={({ pressed }) => [estilos.meusPedidos, estilos.minhaArea, pressed && { opacity: 0.7 }]}
          onPress={() => router.push('/minha-area')}
          accessibilityRole="button"
        >
          <Text style={estilos.textoMinhaArea}>Minha área · perfil e serviços</Text>
          <Text style={estilos.textoMinhaArea}>›</Text>
        </Pressable>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={estilos.categorias}
      >
        {[{ id: null, nome: 'Todas' }, ...categorias].map((categoria) => {
          const ativa = categoria.id === categoriaEscolhida;
          return (
            <Pressable
              key={String(categoria.id)}
              onPress={() => setCategoriaEscolhida(categoria.id)}
              style={[estilos.chip, ativa && estilos.chipAtivo]}
              accessibilityRole="button"
              accessibilityState={{ selected: ativa }}
            >
              <Text style={[estilos.textoChip, ativa && estilos.textoChipAtivo]}>{categoria.nome}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={estilos.secao}>Melhor avaliados</Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
    </View>
  );

  return (
    // SafeAreaView: não deixa o conteúdo ficar embaixo do relógio/"notch" do iPhone
    <SafeAreaView style={estilos.tela} edges={['top']}>
      {carregando ? (
        <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />
      ) : (
        // FlatList: lista eficiente, só desenha o que aparece na tela (bom para listas longas)
        <FlatList
          data={servicos}
          keyExtractor={(servico) => String(servico.id)}
          ListHeaderComponent={cabecalho}
          contentContainerStyle={estilos.lista}
          refreshing={atualizando}
          onRefresh={atualizar}
          ListEmptyComponent={
            !erro ? <Text style={estilos.vazio}>Nenhum serviço nesta categoria ainda.</Text> : null
          }
          renderItem={({ item: servico }) => (
            <Pressable
              style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.7 }]}
              onPress={() => router.push(`/prestador/${servico.prestador.id}`)}
              accessibilityRole="button"
            >
              <Avatar nome={servico.prestador.nome} foto={servico.prestador.foto_perfil} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.tituloServico}>{servico.titulo}</Text>
                <Text style={estilos.detalhe}>
                  {servico.prestador.nome} · {servico.categoria.nome}
                  {servico.prestador.cidade ? ` · ${servico.prestador.cidade}` : ''}
                </Text>
                <Text style={estilos.detalhe}>
                  <Text style={estilos.estrela}>★ {formatarNota(servico.prestador.media_avaliacoes)}</Text>
                  {servico.prestador.total_avaliacoes > 0 ? ` (${servico.prestador.total_avaliacoes})` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={estilos.preco}>{formatarPreco(servico.preco)}</Text>
                <Text style={estilos.unidade}>{formatarUnidade(servico.unidade_preco)}</Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  lista: { paddingHorizontal: 20, paddingBottom: 32 },
  topo: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 12 },
  ola: { fontSize: 15, color: CORES.textoSecundario },
  pergunta: { fontSize: 24, fontWeight: '700', color: CORES.texto, marginTop: 4 },
  sair: { fontSize: 15, color: CORES.primaria, paddingTop: 2 },
  meusPedidos: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: CORES.primariaClara, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14, marginTop: 16,
  },
  textoMeusPedidos: { fontSize: 15, fontWeight: '600', color: CORES.primaria },
  minhaArea: { backgroundColor: CORES.primaria, marginTop: 10 },
  textoMinhaArea: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  categorias: { gap: 8, paddingVertical: 20 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999,
    borderWidth: 1, borderColor: CORES.borda,
  },
  chipAtivo: { backgroundColor: CORES.primaria, borderColor: CORES.primaria },
  textoChip: { fontSize: 14, color: CORES.texto },
  textoChipAtivo: { color: '#FFFFFF', fontWeight: '600' },
  secao: { fontSize: 17, fontWeight: '600', color: CORES.texto, marginBottom: 12 },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { color: CORES.textoSecundario, textAlign: 'center', marginTop: 24 },
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14,
    padding: 14, marginBottom: 10,
  },
  tituloServico: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  estrela: { color: '#BA7517', fontWeight: '600' },
  preco: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  unidade: { fontSize: 12, color: CORES.textoSecundario },
});
