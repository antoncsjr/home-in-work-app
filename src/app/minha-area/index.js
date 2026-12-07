// "Minha área" ("/minha-area"): o painel do PRESTADOR.
// Aqui ele cuida da vitrine dele: foto, dados do perfil e serviços (com fotos dos trabalhos).
// Ideia de praticidade: tudo que o cliente vê no perfil público se muda a partir daqui.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import {
  enviarFotoPerfil, ErroDaApi, listarMeusServicos, removerFotoPerfil, urlDaImagem,
} from '../../api';
import Avatar from '../../componentes/Avatar';
import { CORES } from '../../config';
import { formatarNota, formatarPreco, formatarUnidade } from '../../formatar';
import { escolherFoto, formularioComFoto } from '../../imagens';
import { useSessao } from '../../sessao';

export default function TelaMinhaArea() {
  const { usuario, chamarLogado, atualizarUsuario } = useSessao();
  const router = useRouter();

  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erro, setErro] = useState('');

  // useFocusEffect: recarrega sempre que a tela VOLTA a aparecer
  // (ex.: depois de criar ou editar um serviço, a lista já vem atualizada)
  useFocusEffect(
    useCallback(() => {
      let ativa = true; // evita mexer na tela se a pessoa já saiu dela
      listarMeusServicos(chamarLogado)
        .then((lista) => ativa && setServicos(lista))
        .catch((e) => ativa && setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar seus serviços.'))
        .finally(() => ativa && setCarregando(false));
      return () => { ativa = false; };
    }, [chamarLogado]),
  );

  async function trocarFoto() {
    try {
      if (enviandoFoto) return;
      // O "carregando" aparece assim que a foto é escolhida, enquanto ela é preparada
      const foto = await escolherFoto({ quadrada: true, aoPreparar: () => setEnviandoFoto(true) });
      if (!foto) return; // desistiu de escolher
      atualizarUsuario(await enviarFotoPerfil(chamarLogado, formularioComFoto(foto)));
    } catch (e) {
      Alert.alert('Não deu para trocar a foto', e instanceof ErroDaApi ? e.message : 'Tente outra imagem.');
    } finally {
      setEnviandoFoto(false);
    }
  }

  function perguntarRemoverFoto() {
    // Ação que apaga algo: sempre confirmar antes (evita toque sem querer)
    Alert.alert('Remover foto?', 'Seu perfil vai mostrar suas iniciais no lugar.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            setEnviandoFoto(true);
            await removerFotoPerfil(chamarLogado);
            atualizarUsuario({ ...usuario, foto_perfil: null });
          } catch (e) {
            Alert.alert('Não deu para remover', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
          } finally {
            setEnviandoFoto(false);
          }
        },
      },
    ]);
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={estilos.conteudo}>
      {/* ---------- Foto e dados ---------- */}
      <View style={estilos.topo}>
        <View>
          <Avatar nome={usuario.nome} foto={usuario.foto_perfil} tamanho={88} />
          {enviandoFoto ? (
            <View style={estilos.carregandoFoto}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={estilos.nome}>{usuario.nome}</Text>
          <Text style={estilos.detalhe}>
            ★ {formatarNota(usuario.media_avaliacoes)}
            {usuario.total_avaliacoes > 0 ? ` (${usuario.total_avaliacoes} avaliações)` : ''}
          </Text>
          <View style={estilos.linhaBotoes}>
            <Pressable onPress={trocarFoto} disabled={enviandoFoto} hitSlop={8} accessibilityRole="button">
              <Text style={estilos.link}>{usuario.foto_perfil ? 'Trocar foto' : 'Adicionar foto'}</Text>
            </Pressable>
            {usuario.foto_perfil ? (
              <Pressable onPress={perguntarRemoverFoto} disabled={enviandoFoto} hitSlop={8} accessibilityRole="button">
                <Text style={[estilos.link, { color: CORES.erro }]}>Remover</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <View style={estilos.caixa}>
        <Linha rotulo="Cidade" valor={usuario.cidade} />
        <Linha rotulo="Telefone" valor={usuario.telefone} />
        <Linha rotulo="Sobre você" valor={usuario.bio} />
      </View>

      <View style={estilos.linhaBotoes}>
        <Botao texto="Editar perfil" onPress={() => router.push('/minha-area/perfil')} />
        <Botao texto="Ver como cliente" onPress={() => router.push(`/prestador/${usuario.id}`)} />
      </View>

      {/* ---------- Serviços ---------- */}
      <View style={estilos.cabecalhoSecao}>
        <Text style={estilos.secao}>Meus serviços</Text>
        <Pressable onPress={() => router.push('/minha-area/servico')} hitSlop={8} accessibilityRole="button">
          <Text style={estilos.link}>+ Novo serviço</Text>
        </Pressable>
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {carregando ? <ActivityIndicator color={CORES.primaria} style={{ marginTop: 16 }} /> : null}
      {!carregando && !erro && servicos.length === 0 ? (
        <Text style={estilos.vazio}>
          Você ainda não cadastrou nenhum serviço. Toque em “+ Novo serviço” para aparecer na busca dos clientes.
        </Text>
      ) : null}

      {servicos.map((servico) => (
        <Pressable
          key={servico.id}
          style={({ pressed }) => [estilos.cartao, !servico.ativo && { opacity: 0.6 }, pressed && { opacity: 0.5 }]}
          onPress={() => router.push(`/minha-area/servico?id=${servico.id}`)}
          accessibilityRole="button"
        >
          {servico.fotos.length > 0 ? (
            <Image source={{ uri: urlDaImagem(servico.fotos[0].caminho) }} style={estilos.miniatura} />
          ) : (
            <View style={[estilos.miniatura, estilos.semFoto]}>
              <Text style={estilos.semFotoTexto}>sem foto</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={estilos.tituloServico}>{servico.titulo}</Text>
            <Text style={estilos.detalhe}>
              {formatarPreco(servico.preco)} {formatarUnidade(servico.unidade_preco)}
            </Text>
            <Text style={estilos.detalhe}>
              {servico.categoria.nome} · {servico.fotos.length} foto{servico.fotos.length === 1 ? '' : 's'}
            </Text>
          </View>
          {/* Desativado = escondido da busca, mas não apagado (dá para reativar) */}
          <Text style={[estilos.etiqueta, !servico.ativo && estilos.etiquetaInativa]}>
            {servico.ativo ? 'Ativo' : 'Pausado'}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Linha({ rotulo, valor }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <Text style={[estilos.valor, !valor && { color: CORES.textoSecundario }]}>{valor || 'Não informado'}</Text>
    </View>
  );
}

function Botao({ texto, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.7 }]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={estilos.textoBotao}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  carregandoFoto: {
    ...StyleSheet.absoluteFillObject, borderRadius: 44,
    backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center',
  },
  nome: { fontSize: 20, fontWeight: '700', color: CORES.texto },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  linhaBotoes: { flexDirection: 'row', gap: 16, marginTop: 10 },
  link: { fontSize: 15, fontWeight: '600', color: CORES.primaria },
  caixa: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14,
    padding: 14, paddingBottom: 4, marginTop: 20,
  },
  rotulo: { fontSize: 12, color: CORES.textoSecundario },
  valor: { fontSize: 15, color: CORES.texto, marginTop: 2 },
  botao: {
    flex: 1, alignItems: 'center', paddingVertical: 12,
    borderRadius: 12, backgroundColor: CORES.primariaClara,
  },
  textoBotao: { fontSize: 15, fontWeight: '600', color: CORES.primaria },
  cabecalhoSecao: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 28, marginBottom: 12,
  },
  secao: { fontSize: 17, fontWeight: '600', color: CORES.texto },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { color: CORES.textoSecundario, lineHeight: 20 },
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14,
    padding: 12, marginBottom: 10,
  },
  miniatura: { width: 56, height: 56, borderRadius: 10 },
  semFoto: { backgroundColor: CORES.primariaClara, alignItems: 'center', justifyContent: 'center' },
  semFotoTexto: { fontSize: 10, color: CORES.primaria },
  tituloServico: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  etiqueta: {
    fontSize: 12, fontWeight: '600', color: CORES.primaria, backgroundColor: CORES.primariaClara,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden',
  },
  etiquetaInativa: { color: CORES.textoSecundario, backgroundColor: '#EEEEEE' },
});
