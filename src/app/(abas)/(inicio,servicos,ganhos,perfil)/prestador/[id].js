// Perfil do prestador ("/prestador/7"). O [id] no nome do arquivo vira um
// parâmetro: abrindo "/prestador/7", useLocalSearchParams() devolve { id: "7" }.
// Usa o GET /prestadores/{id} da API, que traz TUDO numa chamada só.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert, Image, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';

import {
  desfavoritar, ErroDaApi, favoritar, listarFavoritos, marcarVerificacao, perfilDoPrestador, urlDaImagem,
} from '../../../../api';
import Avatar from '../../../../componentes/Avatar';
import SeloVerificado from '../../../../componentes/SeloVerificado';
import Esqueleto from '../../../../componentes/Esqueleto';
import { API_URL, CORES } from '../../../../config';
import { textoDuracao } from '../../../../duracao';
import { cidadeEEstado } from '../../../../estados';
import {
  contar, formatarNota, formatarPontoForte, formatarPreco, formatarUnidade,
} from '../../../../formatar';
import { abrirMenuDeSeguranca } from '../../../../seguranca';
import { useSessao } from '../../../../sessao';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function desdeQuando(data) {
  const d = new Date(data);
  return `${MESES[d.getMonth()]}/${d.getFullYear()}`;
}

export default function TelaPerfilPrestador() {
  const { id } = useLocalSearchParams();
  const { usuario, chamarLogado } = useSessao();
  const router = useRouter();
  // Cada foto do álbum ocupa a largura do cartão:
  // tela - margens da tela (20+20) - espaço interno do cartão (14+14) - borda (1+1)
  const larguraAlbum = useWindowDimensions().width - 70;
  const [perfil, setPerfil] = useState(null);
  const [erro, setErro] = useState('');
  // null = ainda não sabemos (o coração só aparece depois de saber)
  const [favorito, setFavorito] = useState(null);
  const ehEuMesmo = String(usuario.id) === String(id);

  useEffect(() => {
    if (ehEuMesmo) return;
    listarFavoritos(chamarLogado)
      .then((lista) => setFavorito(lista.some((p) => String(p.id) === String(id))))
      .catch(() => {}); // sem coração não impede de ver o perfil
  }, [id, ehEuMesmo, chamarLogado]);

  async function alternarFavorito() {
    const novo = !favorito;
    setFavorito(novo); // muda na hora ("otimista"); se a API falhar, volta
    try {
      await (novo ? favoritar : desfavoritar)(chamarLogado, id);
    } catch (e) {
      setFavorito(!novo);
      Alert.alert('Não deu para salvar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    }
  }

  useEffect(() => {
    perfilDoPrestador(id, { contar: !ehEuMesmo })
      .then(setPerfil)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir o perfil.'));
  }, [id, ehEuMesmo]);

  // Compartilhar o perfil (WhatsApp, Instagram...): bom para o cliente indicar
  // um profissional a um amigo e para o profissional divulgar o próprio perfil.
  // Só vai o que já é público no perfil (nome, nota, cidade), nunca telefone ou
  // endereço. O link é a PÁGINA PÚBLICA do perfil, feita pela API (/p/7): abre
  // em qualquer celular, mesmo sem o app, e tem o botão "Abrir no app".
  async function compartilhar() {
    const link = `${API_URL}/p/${perfil.id}`;
    const categorias = [...new Set(perfil.servicos.map((s) => s.categoria.nome))].slice(0, 2).join(' e ');
    const nota = perfil.total_avaliacoes > 0
      ? ` ★ ${formatarNota(perfil.media_avaliacoes)} (${contar(perfil.total_avaliacoes, 'avaliação', 'avaliações')}).`
      : '';
    const mensagem = ehEuMesmo
      ? `Me encontre no Home In Work${categorias ? ` (${categorias})` : ''}.${nota} ${link}`
      : `Conheça ${perfil.nome}${categorias ? `, ${categorias}` : ''}${perfil.cidade ? ` em ${cidadeEEstado(perfil)}` : ''}, no Home In Work.${nota} ${link}`;
    try {
      await Share.share({ message: mensagem });
    } catch {
      Alert.alert('Não deu para compartilhar', 'Tente de novo.');
    }
  }

  // EQUIPE: dar ou tirar o selo. Pergunta antes, porque o selo diz aos clientes
  // que a identidade foi conferida: só marque depois de conferir o documento.
  function alternarSelo() {
    const dar = !perfil.verificado;
    Alert.alert(
      dar ? 'Dar o selo de verificado?' : 'Tirar o selo de verificado?',
      dar ? 'Só confirme se a equipe já conferiu o documento com foto desta pessoa.'
        : 'O perfil deixa de mostrar o selo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: dar ? 'Dar o selo' : 'Tirar o selo',
          style: dar ? 'default' : 'destructive',
          onPress: async () => {
            try {
              const r = await marcarVerificacao(chamarLogado, perfil.id, dar);
              setPerfil((atual) => ({ ...atual, verificado: r.verificado }));
            } catch (e) {
              Alert.alert('Não deu certo', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
            }
          },
        },
      ],
    );
  }

  if (erro) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!perfil) return <Esqueleto formato="perfil" style={{ padding: 20 }} />;

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} contentInsetAdjustmentBehavior="automatic">
      {/* O coração fica no topo, à direita (como nos outros apps) */}
      <Stack.Screen
        options={{
          // Compartilhar sempre; o coração só quando já sabemos se é favorito
          // (e nunca no próprio perfil: ninguém favorita a si mesmo).
          headerRight: () => (
            <View style={estilos.botoesTopo}>
              <Pressable onPress={compartilhar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Compartilhar perfil">
                <Ionicons name="share-social-outline" size={24} color={CORES.primaria} />
              </Pressable>
              {favorito === null ? null : (
                <Pressable
                  onPress={alternarFavorito}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={favorito ? 'Tirar dos favoritos' : 'Salvar nos favoritos'}
                >
                  <Ionicons name={favorito ? 'heart' : 'heart-outline'} size={26} color={favorito ? '#C0392B' : CORES.primaria} />
                </Pressable>
              )}
            </View>
          ),
        }}
      />
      {/* Cabeçalho: foto, nome e números que geram confiança */}
      <View style={estilos.cabecalho}>
        <Avatar nome={perfil.nome} foto={perfil.foto_perfil} tamanho={88} />
        <Text style={estilos.nome}>{perfil.nome}</Text>
        {perfil.verificado ? <SeloVerificado comTexto /> : null}
        {perfil.cidade ? <Text style={estilos.cinzaCentro}>{cidadeEEstado(perfil)}</Text> : null}
        <Text style={estilos.notaLinha}>
          <Text style={estilos.estrela}>★ {formatarNota(perfil.media_avaliacoes)}</Text>
          <Text style={estilos.cinza}> ({contar(perfil.total_avaliacoes, 'avaliação', 'avaliações')})</Text>
        </Text>
        <Text style={estilos.cinzaCentro}>
          {contar(perfil.servicos_concluidos, 'serviço concluído', 'serviços concluídos')} · No Home In Work desde {desdeQuando(perfil.criado_em)}
        </Text>
        {/* Transparência: pedidos que aceitou e depois cancelou (12 meses).
            Só aparece se houver; recusar um pedido novo não conta. */}
        {perfil.desistencias_12_meses > 0 ? (
          <Text style={estilos.desistencias}>
            Desistiu de {contar(perfil.desistencias_12_meses, 'pedido aceito', 'pedidos aceitos')} nos últimos 12 meses
          </Text>
        ) : null}
      </View>

      {perfil.pontos_fortes.length > 0 ? (
        <View style={estilos.chips}>
          {perfil.pontos_fortes.map((p) => (
            <View key={p.ponto_forte} style={estilos.chip}>
              <Text style={estilos.textoChip}>{formatarPontoForte(p.ponto_forte)} · {p.quantidade}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {perfil.atende_em.length > 0 || perfil.bairros_atendidos ? (
        <View style={estilos.ondeAtende}>
          <Ionicons name="map-outline" size={16} color={CORES.textoSecundario} />
          <Text style={[estilos.cinza, { flex: 1 }]}>
            {perfil.atende_em.length > 0
              ? `Também atende em ${perfil.atende_em.map((c) => `${c.cidade} - ${c.uf}`).join(', ')}`
              : ''}
            {perfil.atende_em.length > 0 && perfil.bairros_atendidos ? '. ' : ''}
            {perfil.bairros_atendidos ? `Regiões: ${perfil.bairros_atendidos}` : ''}
          </Text>
        </View>
      ) : null}

      {perfil.bio ? (
        <>
          <Text style={estilos.secao}>Sobre</Text>
          <Text style={estilos.texto}>{perfil.bio}</Text>
        </>
      ) : null}

      <Text style={estilos.secao}>Serviços</Text>
      {perfil.servicos.length === 0 ? (
        <Text style={estilos.cinza}>Nenhum serviço disponível no momento.</Text>
      ) : null}
      {perfil.servicos.map((servico) => (
        // Mesma ordem do formulário do prestador: categoria, foto, título grande, descrição, preço
        <View key={servico.id} style={estilos.cartao}>
          <Text style={estilos.categoria}>{servico.categoria.nome}</Text>
          {servico.fotos.length > 0 ? (
            // pagingEnabled: arrasta para o lado e "encaixa" de foto em foto, como um álbum
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={estilos.album}
            >
              {servico.fotos.map((foto) => (
                <Image
                  key={foto.id}
                  source={{ uri: urlDaImagem(foto.caminho) }}
                  style={[estilos.foto, { width: larguraAlbum }]}
                  accessibilityLabel={foto.legenda ?? `Foto de ${servico.titulo}`}
                />
              ))}
            </ScrollView>
          ) : null}
          {servico.fotos.length > 1 ? (
            <Text style={estilos.cinzaPequeno}>{servico.fotos.length} fotos · arraste para o lado</Text>
          ) : null}
          <Text style={estilos.tituloServico}>{servico.titulo}</Text>
          {servico.descricao ? <Text style={[estilos.texto, { marginTop: 6 }]}>{servico.descricao}</Text> : null}
          <Text style={estilos.linhaPreco}>
            <Text style={estilos.preco}>{formatarPreco(servico.preco)}</Text>
            <Text style={estilos.cinza}> {formatarUnidade(servico.unidade_preco)}</Text>
          </Text>
          <Text style={estilos.cinzaPequeno}>
            {servico.duracao_minutos ? `Leva cerca de ${textoDuracao(servico.duracao_minutos)}` : 'Tempo a combinar'}
          </Text>
          {/* Qualquer pessoa pede, menos o próprio dono do serviço (a API também barra) */}
          {usuario.id !== perfil.id ? (
            <Pressable
              style={({ pressed }) => [estilos.botaoPedir, pressed && { opacity: 0.85 }]}
              onPress={() => router.push(`/pedido/novo?servico=${servico.id}`)}
              accessibilityRole="button"
            >
              <Text style={estilos.textoBotaoPedir}>Pedir este serviço</Text>
            </Pressable>
          ) : null}
        </View>
      ))}

      <Text style={estilos.secao}>Avaliações recentes</Text>
      {perfil.ultimas_avaliacoes.length === 0 ? (
        <Text style={estilos.cinza}>Ainda sem avaliações.</Text>
      ) : null}
      {perfil.ultimas_avaliacoes.map((avaliacao) => (
        <View key={avaliacao.id} style={estilos.avaliacao}>
          <Text style={estilos.estrela}>{'★'.repeat(avaliacao.nota)}{'☆'.repeat(5 - avaliacao.nota)}</Text>
          {avaliacao.comentario ? <Text style={estilos.texto}>“{avaliacao.comentario}”</Text> : null}
          <Text style={estilos.cinzaPequeno}>{avaliacao.autor.nome}</Text>
          {avaliacao.resposta ? (
            <View style={estilos.resposta}>
              <Text style={estilos.rotuloResposta}>Resposta de {perfil.nome.split(' ')[0]}</Text>
              <Text style={estilos.texto}>{avaliacao.resposta}</Text>
            </View>
          ) : null}
        </View>
      ))}
      {ehEuMesmo && perfil.total_avaliacoes > 0 ? (
        <Pressable onPress={() => router.push('/conta/avaliacoes')} hitSlop={8} accessibilityRole="button">
          <Text style={estilos.linkResponder}>Ver todas e responder</Text>
        </Pressable>
      ) : null}

      {/* Segurança: discreto, no fim da página (como nos outros apps), mas sempre à mão.
          Não aparece no próprio perfil: ninguém denuncia ou bloqueia a si mesmo. */}
      {usuario.id !== perfil.id ? (
        <Pressable
          style={({ pressed }) => [estilos.linkSeguranca, pressed && { opacity: 0.6 }]}
          onPress={() => abrirMenuDeSeguranca({
            pessoa: { id: perfil.id, nome: perfil.nome }, router, chamarLogado, aoBloquear: () => router.back(),
          })}
          accessibilityRole="button"
        >
          <Ionicons name="flag-outline" size={16} color={CORES.textoSecundario} />
          <Text style={estilos.textoSeguranca}>Denunciar ou bloquear</Text>
        </Pressable>
      ) : null}

      {/* Só a equipe vê (e a API confere de novo: o app esconder não basta) */}
      {usuario.eh_admin && !ehEuMesmo ? (
        <Pressable
          style={({ pressed }) => [estilos.linkSeguranca, pressed && { opacity: 0.6 }]}
          onPress={alternarSelo}
          accessibilityRole="button"
        >
          <Ionicons name="shield-checkmark-outline" size={16} color={CORES.textoSecundario} />
          <Text style={estilos.textoSeguranca}>
            Equipe: {perfil.verificado ? 'tirar o selo de verificado' : 'dar o selo de verificado'}
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  cabecalho: { alignItems: 'center', gap: 4, marginBottom: 16 },
  desistencias: { fontSize: 13, color: CORES.textoSecundario, marginTop: 4, textAlign: 'center' },
  botoesTopo: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  nome: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginTop: 10 },
  notaLinha: { fontSize: 15, marginTop: 4 },
  estrela: { color: CORES.douradoEscuro, fontWeight: '600' },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  cinzaCentro: { fontSize: 14, color: CORES.textoSecundario, textAlign: 'center' },
  cinzaPequeno: { fontSize: 12, color: CORES.textoSecundario, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: { backgroundColor: CORES.primariaClara, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  textoChip: { color: CORES.primaria, fontSize: 13, fontWeight: '600' },
  secao: { fontSize: 17, fontWeight: '600', color: CORES.texto, marginTop: 24, marginBottom: 10 },
  texto: { fontSize: 15, color: CORES.texto, lineHeight: 21 },
  cartao: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 14, marginBottom: 10 },
  categoria: {
    fontSize: 12, fontWeight: '700', color: CORES.primaria,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
  },
  album: { borderRadius: 10, marginBottom: 4 },
  foto: { aspectRatio: 4 / 3, backgroundColor: CORES.primariaClara },
  tituloServico: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginTop: 8 },
  linhaPreco: { marginTop: 10 },
  preco: { fontSize: 18, fontWeight: '700', color: CORES.texto },
  botaoPedir: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 13,
    alignItems: 'center', marginTop: 12,
  },
  textoBotaoPedir: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  avaliacao: { borderBottomWidth: 1, borderBottomColor: CORES.borda, paddingVertical: 12, gap: 4 },
  resposta: { marginTop: 6, marginLeft: 12, padding: 10, borderRadius: 8, backgroundColor: CORES.primariaClara, gap: 2 },
  rotuloResposta: { fontSize: 13, fontWeight: '600', color: CORES.primaria },
  linkResponder: { color: CORES.primaria, fontWeight: '600', fontSize: 15, marginTop: 12 },
  erro: { color: CORES.erro, fontSize: 15 },
  ondeAtende: { flexDirection: 'row', gap: 6, marginTop: 14, alignItems: 'flex-start' },
  linkSeguranca: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 28, paddingVertical: 10,
  },
  textoSeguranca: { fontSize: 14, color: CORES.textoSecundario },
});
