// Contestação com provas, nos DOIS lados ("/contestar/5"):
//
// - CLIENTE ("/contestar/5"): contesta o "terminei" do prestador. Isso SEGURA o
//   pagamento, então precisa de provas: texto bem explicado (mínimo 30
//   caracteres) e de 1 a 5 FOTOS do problema.
// - PRESTADOR ("/contestar/5?responder=1"): responde à contestação UMA vez, com
//   a versão dele (mínimo 30 caracteres) e até 5 fotos opcionais.
//
// É a mesma tela nos dois casos (o formulário é igual); só mudam os textos e se
// a foto é obrigatória. As fotos são privadas: só o cliente e o prestador deste
// pedido veem. A API confere tudo de novo (nunca confiamos só no app).
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { contestarPedido, ErroDaApi, responderContestacao } from '../../../../api';
import { CORES } from '../../../../config';
import { escolherFoto, SemPermissaoDeCamera } from '../../../../imagens';
import { useSessao } from '../../../../sessao';

const TEXTO_MINIMO = 30; // as mesmas regras da API
const TEXTO_MAXIMO = 2000;
const MAXIMO_FOTOS = 5;

// Tudo o que muda entre "contestar" (cliente) e "responder" (prestador)
const MODOS = {
  contestar: {
    tituloTela: 'Contar um problema',
    titulo: 'O que não ficou certo?',
    explicacao: 'Conte com detalhes: o que não foi feito ou ficou errado, em que lugar, e como está agora. '
      + 'Quanto mais claro, mais rápido se resolve.',
    exemplo: 'Ex.: o chuveiro continua sem esquentar e a fiação ficou exposta na parede do banheiro.',
    rotuloCampo: 'Explique o problema',
    tituloFotos: 'Fotos do problema',
    explicacaoFotos: 'Pelo menos 1 foto é obrigatória. Mostre bem o problema. Só você e o profissional veem estas fotos.',
    minimoFotos: 1,
    botao: 'Enviar contestação',
    pergunta: 'Enviar contestação?',
    detalhePergunta: 'O pagamento do profissional fica retido até vocês resolverem. Ele verá seu texto e suas fotos.',
    enviar: contestarPedido,
  },
  responder: {
    tituloTela: 'Responder à contestação',
    titulo: 'Qual é a sua versão?',
    explicacao: 'Explique com calma o que foi feito, o que foi combinado e como o serviço ficou. '
      + 'Você só pode responder uma vez; depois, a conversa continua pelo chat.',
    exemplo: 'Ex.: troquei a resistência do chuveiro e testei na frente do cliente; a fiação já estava assim antes.',
    rotuloCampo: 'Explique a sua versão',
    tituloFotos: 'Fotos do serviço (opcional)',
    explicacaoFotos: 'Se tiver, mostre como o serviço ficou. Só você e o cliente veem estas fotos.',
    minimoFotos: 0,
    botao: 'Enviar resposta',
    pergunta: 'Enviar resposta?',
    detalhePergunta: 'O cliente verá seu texto e suas fotos. Depois de enviada, a resposta não pode ser mudada.',
    enviar: responderContestacao,
  },
};

export default function TelaContestar() {
  const { pedidoId, responder } = useLocalSearchParams();
  const modo = responder ? MODOS.responder : MODOS.contestar;
  const { chamarLogado } = useSessao();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [fotos, setFotos] = useState([]); // [{ uri, name, type }]
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const tamanho = texto.trim().replace(/\s+/g, ' ').length; // conta como a API conta
  const faltam = Math.max(0, TEXTO_MINIMO - tamanho);
  const faltaFoto = fotos.length < modo.minimoFotos;
  const pronto = faltam === 0 && !faltaFoto && !enviando && !preparandoFoto;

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
    // Os dois envios têm consequência séria e não voltam atrás: pedimos confirmação
    Alert.alert(modo.pergunta, modo.detalhePergunta, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Enviar', style: responder ? 'default' : 'destructive', onPress: enviar },
    ]);
  }

  async function enviar() {
    setErro('');
    setEnviando(true);
    try {
      await modo.enviar(chamarLogado, pedidoId, texto.trim(), fotos);
      router.back(); // a tela do pedido se atualiza sozinha e mostra o que foi enviado
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar. Confira a internet e tente de novo.');
      setEnviando(false);
    }
  }

  let dica = '';
  if (faltam > 0 && faltaFoto) dica = 'Escreva um pouco mais e adicione pelo menos 1 foto.';
  else if (faltam > 0) dica = 'Escreva um pouco mais para explicar bem.';
  else if (faltaFoto) dica = 'Adicione pelo menos 1 foto.';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      {/* O título do topo muda conforme quem está usando a tela */}
      <Stack.Screen options={{ title: modo.tituloTela }} />
      <ScrollView
        style={estilos.tela}
        contentContainerStyle={estilos.conteudo}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={estilos.titulo}>{modo.titulo}</Text>
        <Text style={estilos.explicacao}>{modo.explicacao}</Text>

        <TextInput
          style={estilos.campoTexto}
          value={texto}
          onChangeText={setTexto}
          multiline
          maxLength={TEXTO_MAXIMO}
          placeholder={modo.exemplo}
          placeholderTextColor={CORES.textoSecundario}
          accessibilityLabel={modo.rotuloCampo}
        />
        <Text style={[estilos.contador, faltam > 0 && { color: CORES.erro }]}>
          {faltam > 0 ? `Faltam ${faltam} caracteres` : `${tamanho}/${TEXTO_MAXIMO}`}
        </Text>

        <Text style={estilos.subtitulo}>{modo.tituloFotos} ({fotos.length}/{MAXIMO_FOTOS})</Text>
        <Text style={estilos.explicacao}>{modo.explicacaoFotos}</Text>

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
          style={({ pressed }) => [
            estilos.botaoEnviar, responder && { backgroundColor: CORES.primaria },
            !pronto && estilos.desligado, pressed && { opacity: 0.85 },
          ]}
          onPress={confirmarEnvio}
          disabled={!pronto}
          accessibilityRole="button"
          accessibilityState={{ disabled: !pronto }}
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoEnviar}>{modo.botao}</Text>}
        </Pressable>
        {!pronto && !enviando && dica ? <Text style={estilos.nota}>{dica}</Text> : null}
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
  campoTexto: {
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
  textoEnviar: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  desligado: { opacity: 0.45 },
  nota: { fontSize: 13, color: CORES.textoSecundario, textAlign: 'center', marginTop: 8 },
});
