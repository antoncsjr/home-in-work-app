// Formulário do "Fale com a gente": assunto (chips) + mensagem, e o e-mail
// só quando a pessoa NÃO está logada (é por onde a equipe responde).
// Usado na tela de ajuda (logado) e na tela aberta a partir do login.
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErroDaApi } from '../api';
import { CORES } from '../config';
import Chip from './Chip';

export const ASSUNTOS = [
  { valor: 'conta', texto: 'Minha conta' },
  { valor: 'pagamento', texto: 'Pagamento' },
  { valor: 'pedido', texto: 'Um pedido' },
  { valor: 'sugestao', texto: 'Sugestão' },
  { valor: 'outro', texto: 'Outro assunto' },
];

export function textoDoAssunto(valor) {
  return ASSUNTOS.find((a) => a.valor === valor)?.texto ?? valor;
}

const MINIMO = 10; // o mesmo da API

export default function FormularioContato({ pedirEmail = false, assuntoInicial = null, aoEnviar }) {
  const [assunto, setAssunto] = useState(assuntoInicial);
  const [mensagem, setMensagem] = useState('');
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);

  async function enviar() {
    // Mensagem clara do que falta, em vez de um botão "apagado" sem explicação
    if (!assunto) return setErro('Escolha o assunto.');
    if (mensagem.trim().length < MINIMO) return setErro('Conte um pouco mais (mínimo 10 caracteres).');
    if (pedirEmail && !email.includes('@')) return setErro('Informe um e-mail para receber a resposta.');
    setErro('');
    setEnviando(true);
    try {
      await aoEnviar({ assunto, mensagem: mensagem.trim(), email: email.trim() });
      setMensagem('');
      setEnviado(true);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  if (enviado) {
    return (
      <View style={estilos.enviado}>
        <Text style={estilos.tituloEnviado}>Mensagem enviada!</Text>
        <Text style={estilos.texto}>
          {pedirEmail
            ? 'A equipe vai responder no e-mail que você informou.'
            : 'A equipe vai responder aqui, e você recebe um aviso no celular.'}
        </Text>
        <Pressable onPress={() => setEnviado(false)} accessibilityRole="button" hitSlop={8}>
          <Text style={estilos.link}>Escrever outra mensagem</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={estilos.rotulo}>Assunto</Text>
      <View style={estilos.chips}>
        {ASSUNTOS.map((a) => (
          <Chip key={a.valor} texto={a.texto} ativo={assunto === a.valor} onPress={() => setAssunto(a.valor)} />
        ))}
      </View>
      <Text style={estilos.rotulo}>Mensagem</Text>
      <TextInput
        style={estilos.caixa}
        value={mensagem}
        onChangeText={setMensagem}
        placeholder="Conte o que aconteceu. Se for sobre um pedido, diga o número dele."
        placeholderTextColor={CORES.textoSecundario}
        multiline
        maxLength={2000}
        accessibilityLabel="Mensagem para a equipe"
      />
      {pedirEmail ? (
        <>
          <Text style={estilos.rotulo}>Seu e-mail (para a resposta)</Text>
          <TextInput
            style={estilos.campo}
            value={email}
            onChangeText={setEmail}
            placeholder="voce@exemplo.com"
            placeholderTextColor={CORES.textoSecundario}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            accessibilityLabel="Seu e-mail"
          />
        </>
      ) : null}
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
        onPress={enviar}
        disabled={enviando}
        accessibilityRole="button"
      >
        {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Enviar</Text>}
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caixa: {
    backgroundColor: CORES.campo, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    fontSize: 15, minHeight: 110, padding: 12, textAlignVertical: 'top', color: CORES.texto,
  },
  campo: {
    backgroundColor: CORES.campo, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: CORES.texto,
  },
  erro: { color: CORES.erro, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  enviado: { backgroundColor: CORES.primariaClara, borderRadius: 16, padding: 16, gap: 8 },
  tituloEnviado: { fontSize: 17, fontWeight: '700', color: CORES.texto },
  texto: { fontSize: 15, color: CORES.texto, lineHeight: 21 },
  link: { color: CORES.primaria, fontWeight: '600', fontSize: 15 },
});
