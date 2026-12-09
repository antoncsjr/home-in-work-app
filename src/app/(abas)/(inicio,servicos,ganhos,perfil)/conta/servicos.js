// Tela "Meus anúncios" ("/conta/servicos"): os serviços que a pessoa anuncia.
//
// Antes essa lista ficava no meio do Perfil e ia crescendo a cada anúncio,
// empurrando o resto do menu para baixo. Agora o Perfil mostra só um atalho
// com o resumo ("3 anúncios · 2 ativos") e a lista completa mora aqui.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, listarMeusServicos, urlDaImagem } from '../../../../api';
import AvisoAgenda from '../../../../componentes/AvisoAgenda';
import { CORES } from '../../../../config';
import { formatarPreco, formatarUnidade } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

export default function TelaMeusAnuncios() {
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [servicos, setServicos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // useFocusEffect: recarrega sempre que a tela VOLTA a aparecer
  // (ex.: depois de criar ou editar um serviço, a lista já vem atualizada)
  useFocusEffect(
    useCallback(() => {
      let ativa = true; // evita mexer na tela se a pessoa já saiu dela
      listarMeusServicos(chamarLogado)
        .then((lista) => { if (ativa) { setServicos(lista); setErro(''); } })
        .catch((e) => ativa && setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar seus anúncios.'))
        .finally(() => ativa && setCarregando(false));
      return () => { ativa = false; };
    }, [chamarLogado]),
  );

  const ativos = servicos.filter((s) => s.ativo).length;

  const topo = (
    <View>
      <Pressable
        style={({ pressed }) => [estilos.botaoAnunciar, pressed && { opacity: 0.8 }]}
        onPress={() => router.push('/servico/editar')}
        accessibilityRole="button"
      >
        <Ionicons name="add-circle" size={22} color={CORES.sobreCor} />
        <Text style={estilos.textoAnunciar}>Anunciar um serviço</Text>
      </Pressable>
      <AvisoAgenda />
      {servicos.length > 0 ? (
        <Text style={estilos.resumo}>
          {ativos} {ativos === 1 ? 'ativo' : 'ativos'} de {servicos.length} · toque num anúncio para editar ou pausar
        </Text>
      ) : null}
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {carregando ? <ActivityIndicator color={CORES.primaria} style={{ marginTop: 12 }} /> : null}
    </View>
  );

  return (
    <FlatList
      style={estilos.tela}
      contentContainerStyle={estilos.conteudo}
      data={servicos}
      keyExtractor={(servico) => String(servico.id)}
      ListHeaderComponent={topo}
      ListEmptyComponent={
        !carregando && !erro ? (
          <Text style={estilos.vazio}>
            Você ainda não anunciou nenhum serviço. Anuncie para aparecer na busca e na timeline dos clientes.
          </Text>
        ) : null
      }
      renderItem={({ item: servico }) => (
        <Pressable
          style={({ pressed }) => [estilos.cartao, !servico.ativo && { opacity: 0.6 }, pressed && { opacity: 0.5 }]}
          onPress={() => router.push(`/servico/editar?id=${servico.id}`)}
          accessibilityRole="button"
        >
          {servico.fotos.length > 0 ? (
            <Image source={{ uri: urlDaImagem(servico.fotos[0].caminho) }} style={estilos.miniatura} />
          ) : (
            <View style={[estilos.miniatura, estilos.semFoto]}>
              <Ionicons name="image-outline" size={22} color={CORES.primaria} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={estilos.tituloServico}>{servico.titulo}</Text>
            <Text style={estilos.detalhe}>
              {formatarPreco(servico.preco)} {formatarUnidade(servico.unidade_preco)}
            </Text>
            <Text style={estilos.detalhe}>{servico.categoria.nome}</Text>
          </View>
          {/* Pausado = escondido da busca, mas não apagado (dá para reativar) */}
          <Text style={[estilos.etiqueta, !servico.ativo && estilos.etiquetaInativa]}>
            {servico.ativo ? 'Ativo' : 'Pausado'}
          </Text>
        </Pressable>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  botaoAnunciar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 13, marginBottom: 12,
  },
  textoAnunciar: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  resumo: { fontSize: 13, color: CORES.textoSecundario, marginBottom: 12 },
  erro: { color: CORES.erro, marginBottom: 12 },
  vazio: { color: CORES.textoSecundario, lineHeight: 20 },
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, padding: 12, marginBottom: 10,
  },
  miniatura: { width: 56, height: 56, borderRadius: 10 },
  semFoto: { backgroundColor: CORES.primariaClara, alignItems: 'center', justifyContent: 'center' },
  tituloServico: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  etiqueta: {
    fontSize: 12, fontWeight: '600', color: CORES.primaria, backgroundColor: CORES.primariaClara,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden',
  },
  etiquetaInativa: { color: CORES.textoSecundario, backgroundColor: CORES.campo },
});
