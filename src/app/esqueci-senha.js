// "Esqueci minha senha" ("/esqueci-senha"), em dois passos:
//   1. a pessoa digita o e-mail e a API manda um código de 6 números;
//   2. digita o código e a senha nova, e já entra logada.
// Enquanto a API não tem serviço de e-mail, o código aparece no TERMINAL da API.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
} from 'react-native';

import { ErroDaApi, pedirCodigoDeSenha } from '../api';
import { CORES } from '../config';
import { useSessao } from '../sessao';

const MINIMO = 8; // a mesma regra da API

export default function TelaEsqueciSenha() {
  const { redefinirSenha } = useSessao();
  const params = useLocalSearchParams();
  // Já vem preenchido com o que a pessoa digitou no login
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [passo, setPasso] = useState('email'); // 'email' -> 'codigo'
  const [codigo, setCodigo] = useState('');
  const [nova, setNova] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  async function enviarCodigo() {
    if (!email.trim().includes('@')) {
      setErro('Digite o e-mail da sua conta.');
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      const resposta = await pedirCodigoDeSenha(email.trim());
      setAviso(resposta.mensagem);
      setPasso('codigo');
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar o código.');
    } finally {
      setEnviando(false);
    }
  }

  async function salvar() {
    if (!/^\d{6}$/.test(codigo)) return setErro('O código tem 6 números.');
    if (nova.length < MINIMO) return setErro(`A senha nova precisa de pelo menos ${MINIMO} caracteres.`);
    if (nova !== repetida) return setErro('As duas senhas novas não são iguais.');
    setErro('');
    setEnviando(true);
    try {
      // Deu certo: a sessão muda e o app vai sozinho para o Início
      await redefinirSenha(email.trim(), codigo, nova);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível trocar a senha.');
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        {passo === 'email' ? (
          <>
            <Text style={estilos.texto}>
              Digite o e-mail da sua conta. Vamos mandar um código de 6 números para você criar uma senha nova.
            </Text>
            <Text style={estilos.rotulo}>E-mail</Text>
            <TextInput
              style={estilos.campo}
              placeholderTextColor={CORES.textoSecundario}
              value={email}
              onChangeText={setEmail}
              placeholder="Seu e-mail"
              accessibilityLabel="E-mail"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              onSubmitEditing={enviarCodigo}
            />
          </>
        ) : (
          <>
            <Text style={estilos.texto}>{aviso}</Text>
            <Text style={estilos.rotulo}>Código</Text>
            <TextInput
              style={[estilos.campo, estilos.campoCodigo]}
              placeholderTextColor={CORES.textoSecundario}
              value={codigo}
              onChangeText={(t) => setCodigo(t.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              accessibilityLabel="Código de 6 números"
              keyboardType="number-pad"
              // iPhone: sugere o código que chegou por e-mail/SMS em cima do teclado
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
            />
            <Text style={estilos.rotulo}>Senha nova</Text>
            <TextInput
              style={estilos.campo}
              placeholderTextColor={CORES.textoSecundario}
              value={nova}
              onChangeText={setNova}
              placeholder={`Pelo menos ${MINIMO} caracteres`}
              accessibilityLabel="Senha nova"
              secureTextEntry
              textContentType="newPassword"
              autoComplete="new-password"
            />
            <Text style={estilos.rotulo}>Repita a senha nova</Text>
            <TextInput
              accessibilityLabel="Repita a senha nova"
              style={estilos.campo}
              placeholderTextColor={CORES.textoSecundario}
              value={repetida}
              onChangeText={setRepetida}
              secureTextEntry
              textContentType="newPassword"
              onSubmitEditing={salvar}
            />
          </>
        )}

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
          onPress={passo === 'email' ? enviarCodigo : salvar}
          disabled={enviando}
          accessibilityRole="button"
        >
          {enviando ? (
            <ActivityIndicator color={CORES.sobreCor} />
          ) : (
            <Text style={estilos.textoBotao}>{passo === 'email' ? 'Enviar código' : 'Salvar e entrar'}</Text>
          )}
        </Pressable>

        {passo === 'codigo' ? (
          <Pressable
            style={estilos.link}
            onPress={() => { setPasso('email'); setCodigo(''); setErro(''); }}
            accessibilityRole="button"
          >
            <Text style={estilos.textoLink}>Não chegou? Pedir outro código</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 24 },
  texto: { fontSize: 15, lineHeight: 21, color: CORES.textoSecundario, marginBottom: 20 },
  rotulo: { fontSize: 14, color: CORES.texto, marginBottom: 6 },
  campo: {
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginBottom: 16, color: CORES.texto,
  },
  campoCodigo: { fontSize: 24, letterSpacing: 8, textAlign: 'center', fontWeight: '600' },
  erro: { color: CORES.erro, marginBottom: 12, fontSize: 14 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  link: { paddingVertical: 16, alignItems: 'center' },
  textoLink: { fontSize: 15, color: CORES.primaria },
});
