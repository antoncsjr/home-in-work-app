// "Contar um problema" ("/contestar/5"): o cliente contesta o "terminei" do prestador.
//
// Contestar SEGURA o pagamento do prestador, então precisa de provas:
//   - um texto bem explicado (mínimo 30 caracteres): o que, onde, como ficou;
//   - de 1 a 5 FOTOS do problema (da câmera, na hora, ou da galeria).
// As fotos são privadas: só o cliente e o prestador deste pedido veem.
// A API confere tudo de novo (nunca confiamos só no app).
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { contestarPedido, ErroDaApi } from '../../api';
import { CORES } from '../../config';
import { escolherFoto, SemPermissaoDeCamera } from '../../imagens';
import { useSessao } from '../../sessao';

const MOTIVO_MINIMO = 30; // as mesmas regras da API
const MOTIVO_MAXIMO = 2000;
const MAXIMO_FOTOS = 5;

export default function TelaContestar() {
  const { pedidoId } = useLocalSearchParams();
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [motivo, setMotivo] = useState('');
  const [fotos, setFotos] = useState([]); // [{ uri, name, type }]
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const tamanho = motivo.trim().replace(/\s+/g, ' ').length; // conta como a API conta
  const faltam = Math.max(0, MOTIVO_MINIMO - tamanho);
  const pronto = faltam === 0 && fotos.length > 0 && !enviando && !preparandoFoto;

  async function adicionarFoto(camera) {
    setErro('');
    try {
      const foto = await escolherFoto({ camera, aoPreparar: () => setPreparandoFoto(true) });
      if (foto) setFotos((atuais) => [...atuais, foto].slice(0, MAXIMO_FOTOS));
    } catch (e) {
      setErro(e instanceof SemPermissaoDeCamera ? e.message : 'Não foi possível usar essa foto. Tente outra.');
    } finally {
      setPreparandoFoto(false);
    }
  }

  function removerFoto(indice) {
    setFotos((atuais) => atuais.filter((_, i) => i !== indice));
  }

  function confirmarEnvio() {
    // Contestar tem consequência séria (segura o pagamento): pedimos confirmação
    Alert.alert(
      'Enviar contestação?',
      'O pagamento do profissional fica retido até vocês resolverem. Ele verá seu texto e suas fotos.',
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Enviar', style: 'destructive', onPress: enviar },
      ],
    );
  }

  async function enviar() {
    setErro('');
    setEnviando(true);
    try {
      await contestarPedido(chamarLogado, pedidoId, motivo.trim(), fotos);
      router.back(); // a tela do pedido se atualiza sozinha e mostra "contestado"
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar. Confira a internet e tente de novo.');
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
        <Text style={estilos.titulo}>O que não ficou certo?</Text>
        <Text style={estilos.explicacao}>
          Conte com detalhes: o que não foi feito ou ficou errado, em que lugar, e como está agora. Quanto mais
          claro, mais rápido se resolve.
        </Text>

        <TextInput
          style={estilos.campoMotivo}
          value={motivo}
          onChangeText={setMotivo}
          multiline
          maxLength={MOTIVO_MAXIMO}
          placeholder="Ex.: o chuveiro continua sem esquentar e a fiação ficou exposta na parede do banheiro."
          placeholderTextColor={CORES.textoSecundario}
          accessibilityLabel="Explique o problema"
        />
        <Text style={[estilos.contador, faltam > 0 && { color: CORES.erro }]}>
          {faltam > 0 ? `Faltam ${faltam} caracteres` : `${tamanho}/${MOTIVO_MAXIMO}`}
        </Text>

        <Text style={estilos.subtitulo}>Fotos do problema ({fotos.length}/{MAXIMO_FOTOS})</Text>
        <Text style={estilos.explicacao}>
          Pelo menos 1 foto é obrigatória. Mostre bem o problema. Só você e o profissional veem estas fotos.
        </Text>

        <View style={estilos.grade}>
          {fotos.map((foto, i) => (
            <View key={foto.uri} style={estilos.miniatura}>
              <Image source={{ uri: foto.uri }} style={estilos.imagem} accessibilityLabel={`Foto ${i + 1}`} />
              <Pressable
                style={estilos.remover}
                onPress={() => removerFoto(i)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remover foto ${i + 1}`}
              >
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {preparandoFoto ? (
            <View style={[estilos.miniatura, estilos.centro]}>
              <ActivityIndicator color={CORES.primaria} />
            </View>
          ) : null}
        </View>

        {fotos.length < MAXIMO_FOTOS ? (
          <View style={estilos.linhaBotoes}>
            <BotaoFoto icone="camera-outline" texto="Tirar foto" onPress={() => adicionarFoto(true)} desligado={preparandoFoto || enviando} />
            <BotaoFoto icone="images-outline" texto="Da galeria" onPress={() => adicionarFoto(false)} desligado={preparandoFoto || enviando} />
          </View>
        ) : null}

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botaoEnviar, !pronto && estilos.desligado, pressed && { opacity: 0.85 }]}
          onPress={confirmarEnvio}
          disabled={!pronto}
          accessibilityRole="button"
          accessibilityState={{ disabled: !pronto }}
        >
          {enviando ? <ActivityIndicator color="#FFFFFF" /> : <Text style={estilos.textoEnviar}>Enviar contestação</Text>}
        </Pressable>
        {!pronto && !enviando ? (
          <Text style={estilos.nota}>
            {faltam > 0 && fotos.length === 0
              ? 'Explique o problema e adicione pelo menos 1 foto.'
              : faltam > 0 ? 'Explique um pouco mais o problema.' : 'Adicione pelo menos 1 foto.'}
          </Text>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function BotaoFoto({ icone, texto, onPress, desligado }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botaoFoto, desligado && estilos.desligado, pressed && { opacity: 0.7 }]}
      onPress={onPress}
      disabled={desligado}
      accessibilityRole="button"
    >
      <Ionicons name={icone} size={20} color={CORES.primaria} />
      <Text style={estilos.textoBotaoFoto}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 48 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginBottom: 6 },
  subtitulo: { fontSize: 17, fontWeight: '700', color: CORES.texto, marginTop: 20, marginBottom: 4 },
  explicacao: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20, marginBottom: 12 },
  campoMotivo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, padding: 14,
    minHeight: 140, fontSize: 16, color: CORES.texto, textAlignVertical: 'top',
  },
  contador: { fontSize: 13, color: CORES.textoSecundario, textAlign: 'right', marginTop: 6 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  miniatura: { width: 96, height: 96, borderRadius: 10, overflow: 'hidden', backgroundColor: CORES.borda },
  imagem: { width: '100%', height: '100%' },
  remover: {
    position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  centro: { alignItems: 'center', justifyContent: 'center' },
  linhaBotoes: { flexDirection: 'row', gap: 10 },
  botaoFoto: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: CORES.primaria, borderRadius: 12, paddingVertical: 12,
  },
  textoBotaoFoto: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  erro: { color: CORES.erro, fontSize: 14, marginTop: 14 },
  botaoEnviar: {
    backgroundColor: CORES.erro, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 24,
  },
  textoEnviar: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  desligado: { opacity: 0.45 },
  nota: { fontSize: 13, color: CORES.textoSecundario, textAlign: 'center', marginTop: 8 },
});
