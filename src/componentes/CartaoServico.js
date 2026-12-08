// Cartão compacto de um serviço (usado nos resultados da Busca):
// foto do prestador, título, nome, categoria, cidade, nota e preço
// (e a distância, quando a busca é "perto de mim").
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES } from '../config';
import { cidadeEEstado } from '../estados';
import { formatarDistancia, formatarNota, formatarPreco, formatarUnidade } from '../formatar';
import Avatar from './Avatar';
import SeloVerificado from './SeloVerificado';

export default function CartaoServico({ servico }) {
  const router = useRouter();
  const { prestador } = servico;
  return (
    <Pressable
      style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(`/prestador/${prestador.id}`)}
      accessibilityRole="button"
    >
      <Avatar nome={prestador.nome} foto={prestador.foto_perfil} />
      <View style={{ flex: 1 }}>
        <Text style={estilos.titulo}>{servico.titulo}</Text>
        <Text style={estilos.detalhe}>
          {prestador.nome}
          {prestador.verificado ? <Text> <SeloVerificado tamanho={13} /></Text> : null}
          {' · '}{servico.categoria.nome}
          {prestador.cidade ? ` · ${cidadeEEstado(prestador)}` : ''}
        </Text>
        <Text style={estilos.detalhe}>
          <Text style={estilos.estrela}>★ {formatarNota(prestador.media_avaliacoes)}</Text>
          {prestador.total_avaliacoes > 0 ? ` (${prestador.total_avaliacoes})` : ''}
          {servico.distancia_km != null ? ` · ${formatarDistancia(servico.distancia_km)}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={estilos.preco}>{formatarPreco(servico.preco)}</Text>
        <Text style={estilos.unidade}>{formatarUnidade(servico.unidade_preco)}</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 14,
    padding: 14, marginBottom: 10,
  },
  titulo: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  estrela: { color: CORES.douradoEscuro, fontWeight: '600' },
  preco: { fontSize: 15, fontWeight: '700', color: CORES.texto },
  unidade: { fontSize: 12, color: CORES.textoSecundario },
});
