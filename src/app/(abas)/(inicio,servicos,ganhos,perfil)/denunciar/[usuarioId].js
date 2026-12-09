// "Denunciar" ("/denunciar/7?nome=João&pedido=5"): avisa a equipe do Home In Work.
//
// - motivo: um da lista (a equipe consegue contar e priorizar, ex.: ameaça primeiro);
// - descrição: o que aconteceu (mínimo 20 caracteres, como na API);
// - o pedido vai junto quando a denúncia começa dentro de um pedido.
// A pessoa denunciada NUNCA fica sabendo quem denunciou.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput,
} from 'react-native';

import { denunciarUsuario, ErroDaApi } from '../../../../api';
import { CORES } from '../../../../config';
import { confirmarBloqueio, MOTIVOS_DENUNCIA } from '../../../../seguranca';
import { useSessao } from '../../../../sessao';

const DESCRICAO_MINIMA = 20; // a mesma regra da API
const DESCRICAO_MAXIMA = 2000;

export default function TelaDenunciar() {
  const { usuarioId, nome, pedido } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [motivo, setMotivo] = useState(null);
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const primeiroNome = (nome ?? '').split(' ')[0] || 'esta pessoa';
  const tamanho = descricao.trim().replace(/\s+/g, ' ').length; // conta como a API conta
  const faltam = Math.max(0, DESCRICAO_MINIMA - tamanho);
  const pronto = motivo && faltam === 0 && !enviando;

  async function enviar() {
    setErro('');
    setEnviando(true);
    try {
      await denunciarUsuario(chamarLogado, usuarioId, {
        motivo, descricao: descricao.trim(), pedidoId: pedido ? Number(pedido) : null,
      });
      // Depois de denunciar, oferecemos bloquear também (muita gente quer as duas coisas)
      Alert.alert(
        'Denúncia enviada',
        `Obrigado por avisar. Nossa equipe vai analisar, e ${primeiroNome} não vai saber que foi você.`,
        [
          { text: 'Fechar', onPress: () => router.back() },
          {
            text: `Bloquear ${primeiroNome}`,
            style: 'destructive',
            onPress: () => confirmarBloqueio({
              pessoa: { id: usuarioId, nome: nome ?? '' }, chamarLogado, aoBloquear: () => router.back(),
            }),
          },
        ],
      );
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar. Confira a internet e tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        style={estilos.tela}
        contentContainerStyle={estilos.conteudo}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={estilos.titulo}>Denunciar {primeiroNome}</Text>
        <Text style={estilos.explicacao}>
          Sua denúncia vai só para a equipe do Home In Work. {primeiroNome} não fica sabendo quem denunciou.
          Em caso de perigo imediato, ligue 190.
        </Text>

        <Text style={estilos.subtitulo}>O que aconteceu?</Text>
        {MOTIVOS_DENUNCIA.map((opcao) => {
          const marcado = motivo === opcao.valor;
          return (
            <Pressable
              key={opcao.valor}
              style={({ pressed }) => [estilos.opcao, marcado && estilos.opcaoMarcada, pressed && { opacity: 0.7 }]}
              onPress={() => setMotivo(opcao.valor)}
              accessibilityRole="radio"
              accessibilityState={{ checked: marcado }}
            >
              <Ionicons
                name={marcado ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={marcado ? CORES.primaria : CORES.textoSecundario}
              />
              <Text style={estilos.textoOpcao}>{opcao.texto}</Text>
            </Pressable>
          );
        })}

        <Text style={estilos.subtitulo}>Conte com detalhes</Text>
        <TextInput
          style={estilos.campo}
          value={descricao}
          onChangeText={setDescricao}
          multiline
          maxLength={DESCRICAO_MAXIMA}
          placeholder="Ex.: pediu para eu pagar por Pix fora do app e depois parou de responder."
          placeholderTextColor={CORES.textoSecundario}
          accessibilityLabel="Descreva o que aconteceu"
        />
        <Text style={[estilos.contador, faltam > 0 && { color: CORES.erro }]}>
          {faltam > 0 ? `Faltam ${faltam} caracteres` : `${tamanho}/${DESCRICAO_MAXIMA}`}
        </Text>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, !pronto && estilos.desligado, pressed && { opacity: 0.85 }]}
          onPress={enviar}
          disabled={!pronto}
          accessibilityRole="button"
          accessibilityState={{ disabled: !pronto }}
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Enviar denúncia</Text>}
        </Pressable>
        {!pronto && !enviando ? (
          <Text style={estilos.nota}>
            {!motivo ? 'Escolha o que aconteceu.' : 'Escreva um pouco mais sobre o que aconteceu.'}
          </Text>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 48 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginBottom: 6 },
  subtitulo: { fontSize: 17, fontWeight: '700', color: CORES.texto, marginTop: 20, marginBottom: 8 },
  explicacao: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20 },
  opcao: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, marginBottom: 8,
  },
  opcaoMarcada: { borderColor: CORES.primaria, backgroundColor: CORES.primariaClara },
  textoOpcao: { fontSize: 15, color: CORES.texto, flex: 1 },
  campo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, padding: 14,
    minHeight: 120, fontSize: 16, color: CORES.texto, textAlignVertical: 'top',
  },
  contador: { fontSize: 13, color: CORES.textoSecundario, textAlign: 'right', marginTop: 6 },
  erro: { color: CORES.erro, fontSize: 14, marginTop: 14 },
  botao: { backgroundColor: CORES.erro, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 24 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  desligado: { opacity: 0.45 },
  nota: { fontSize: 13, color: CORES.textoSecundario, textAlign: 'center', marginTop: 8 },
});
