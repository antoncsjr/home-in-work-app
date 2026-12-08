// Tela de login ("/login"). Só existe para quem NÃO está logado (veja _layout.js).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { ErroDaApi } from '../api';
import EntradaSenha from '../componentes/EntradaSenha';
import { CORES, MODO_ESCURO } from '../config';
import { useSessao } from '../sessao';

export default function TelaLogin() {
  const { entrar } = useSessao();
  const router = useRouter();
  // useState = uma "variável que a tela observa". Quando ela muda, a tela se redesenha.
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  async function fazerLogin() {
    // Validação simples antes de gastar internet com a API
    if (!email.trim() || !senha) {
      setErro('Preencha e-mail e senha.');
      return;
    }
    setErro('');
    setCarregando(true);
    try {
      // Deu certo? A sessão muda, o "portão" do _layout.js abre e o app
      // vai para o Início sozinho. Não precisamos navegar à mão.
      await entrar(email.trim(), senha);
    } catch (e) {
      // ErroDaApi já vem com uma mensagem amigável; qualquer outro erro é inesperado
      setErro(e instanceof ErroDaApi ? e.message : 'Erro inesperado. Tente de novo.');
    } finally {
      setCarregando(false); // roda dando certo ou errado
    }
  }

  return (
    // KeyboardAvoidingView: no iPhone, empurra o formulário para cima quando o teclado abre
    <KeyboardAvoidingView
      style={estilos.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Marca: a logo (a mesma do ícone do app) em cima, o nome embaixo, tudo no centro */}
      <View style={estilos.cabecalho}>
        <Image
          source={require('../../assets/icon.png')}
          style={estilos.logo}
          accessibilityIgnoresInvertColors
          accessible={false} // o nome logo abaixo já diz tudo para o leitor de tela
        />
        {/* O nome como na logo: tudo minúsculo, com o "in" em dourado. O leitor de tela
            lê o accessibilityLabel (senão soletraria as partes separadas). */}
        <Text style={estilos.marca} accessibilityRole="header" accessibilityLabel="Home In Work">
          home <Text style={estilos.marcaDestaque}>in</Text> work
        </Text>
        <Text style={estilos.slogan}>Profissionais de confiança para a sua casa</Text>
      </View>

      <Text style={estilos.rotulo}>E-mail</Text>
      <TextInput
        style={estilos.campo}
        value={email}
        onChangeText={setEmail}
        placeholder="Seu e-mail"
        placeholderTextColor={CORES.textoSecundario}
        accessibilityLabel="E-mail"
        keyboardType="email-address" // teclado com @ à mão
        autoCapitalize="none" // não colocar a 1ª letra maiúscula no e-mail
        autoComplete="email"
        textContentType="emailAddress"
      />

      <Text style={estilos.rotulo}>Senha</Text>
      {/* Bolinhas no lugar das letras, com o "olho" para conferir o que digitou */}
      <EntradaSenha
        estilo={estilos.campo}
        value={senha}
        onChangeText={setSenha}
        placeholder="Sua senha"
        accessibilityLabel="Senha"
        autoComplete="password"
        textContentType="password"
        onSubmitEditing={fazerLogin} // "Enter" do teclado também faz login
      />

      <Pressable
        style={estilos.linkEsqueci}
        onPress={() => router.push({ pathname: '/esqueci-senha', params: { email: email.trim() } })}
        accessibilityRole="link"
        hitSlop={8}
      >
        <Text style={estilos.textoEsqueci}>Esqueci minha senha</Text>
      </Pressable>

      {/* Só aparece quando existe mensagem de erro */}
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <Pressable
        style={({ pressed }) => [estilos.botao, pressed && estilos.botaoPressionado]}
        onPress={fazerLogin}
        disabled={carregando}
        accessibilityRole="button" // leitores de tela (acessibilidade) anunciam como botão
      >
        {carregando ? (
          <ActivityIndicator color={CORES.sobreCor} />
        ) : (
          <Text style={estilos.textoBotao}>Entrar</Text>
        )}
      </Pressable>

      <Pressable
        style={({ pressed }) => [estilos.botaoCriar, pressed && { opacity: 0.7 }]}
        onPress={() => router.push('/cadastro')}
        accessibilityRole="button"
      >
        <Text style={estilos.textoCriar}>
          Não tem conta? <Text style={{ fontWeight: '700' }}>Criar conta</Text>
        </Text>
      </Pressable>

      {/* Para quem não consegue entrar (ex.: alguém trocou a senha): fala com a equipe sem login */}
      <Pressable onPress={() => router.push('/fale-conosco')} accessibilityRole="button" style={estilos.botaoAjuda}>
        <Text style={estilos.textoAjuda}>Problemas para entrar? Fale com a gente</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

// StyleSheet parece CSS, mas os nomes são em camelCase (fontSize em vez de font-size)
const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: CORES.fundo,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  cabecalho: { marginBottom: 40, alignItems: 'center' },
  logo: { width: 96, height: 96, borderRadius: 22, marginBottom: 16 },
  // No escuro a "primaria" é dourada: aí "home" e "work" vão na cor do texto, para o
  // "in" dourado continuar se destacando. (Logo pode ter contraste menor: a regra de
  // contraste mínimo da acessibilidade não vale para logotipos.)
  marca: {
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: MODO_ESCURO ? CORES.texto : CORES.primaria,
    textAlign: 'center',
  },
  marcaDestaque: { color: CORES.dourado },
  slogan: { fontSize: 16, color: CORES.textoSecundario, marginTop: 6, textAlign: 'center' },
  rotulo: { fontSize: 14, color: CORES.texto, marginBottom: 6 },
  campo: {
    borderWidth: 1,
    borderColor: CORES.borda,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: CORES.texto,
    marginBottom: 16,
  },
  erro: { color: CORES.erro, marginBottom: 12, fontSize: 14 },
  linkEsqueci: { alignSelf: 'flex-end', marginTop: -6, marginBottom: 14 },
  textoEsqueci: { fontSize: 14, color: CORES.primaria, fontWeight: '600' },
  botao: {
    backgroundColor: CORES.primaria,
    borderRadius: 12,
    paddingVertical: 16, // botão alto: fácil de acertar com o dedo
    alignItems: 'center',
    marginTop: 8,
  },
  botaoPressionado: { opacity: 0.85 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  botaoCriar: { paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  textoCriar: { fontSize: 15, color: CORES.primaria },
  botaoAjuda: { paddingVertical: 8, alignItems: 'center' },
  textoAjuda: { fontSize: 14, color: CORES.textoSecundario, textDecorationLine: 'underline' },
});
