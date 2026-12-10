// Criar conta ("/cadastro"). Só existe para quem NÃO está logado (veja _layout.js).
//
// A conta é uma só: depois de criar, a pessoa contrata e, se quiser, oferece
// serviços pelo Perfil. Por isso aqui NÃO tem a pergunta "cliente ou prestador?".
//
// LGPD: os dois aceites são caixas que a PESSOA marca (nunca vêm marcadas).
// Consentimento tem que ser "livre, informado e inequívoco" (art. 8º): caixa já
// marcada não vale como consentimento. A API guarda a versão dos termos e a data.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { ErroDaApi } from '../api';
import Campo from '../componentes/Campo';
import CamposDeLocal, { dadosDoLocal, problemaNoLocal } from '../componentes/CamposDeLocal';
import { LogoApp } from '../componentes/Marca';
import { CORES } from '../config';
import { useSessao } from '../sessao';

const SENHA_MINIMA = 8;

export default function TelaCadastro() {
  const { cadastrar } = useSessao();
  const router = useRouter();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [telefone, setTelefone] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [aceitaTermos, setAceitaTermos] = useState(false);
  const [maiorDeIdade, setMaiorDeIdade] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const rolagem = useRef(null);

  const podeEnviar = aceitaTermos && maiorDeIdade && !enviando;

  // Confere no app para responder na hora (a API confere tudo DE NOVO)
  function problemaNoFormulario() {
    if (nome.trim().length < 2) return 'Escreva seu nome (pelo menos 2 letras).';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Confira o e-mail. Exemplo: maria@gmail.com';
    if (senha.length < SENHA_MINIMA) return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
    return problemaNoLocal({ uf, cidade, telefone });
  }

  async function criarConta() {
    const problema = problemaNoFormulario();
    if (problema) {
      setErro(problema);
      rolagem.current?.scrollToEnd({ animated: true }); // a mensagem fica perto do botão
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      // Deu certo? A pessoa já entra: o "portão" do _layout.js abre e o app vai para o Início sozinho
      await cadastrar({
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        senha,
        ...dadosDoLocal({ uf, cidade, telefone }),
        aceite_termos_e_privacidade: aceitaTermos,
        declara_maior_de_18: maiorDeIdade,
      });
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível criar a conta. Tente de novo.');
      setEnviando(false);
    }
  }

  return (
    // KeyboardAvoidingView: no iPhone, empurra o formulário para o teclado não cobrir o campo
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        ref={rolagem}
        style={estilos.tela}
        contentContainerStyle={estilos.conteudo}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <LogoApp tamanho={56} style={{ marginBottom: 14 }} />
        <Text style={estilos.titulo}>Crie sua conta</Text>
        <Text style={estilos.subtitulo}>
          Com uma conta só você contrata profissionais e, se quiser, também oferece os seus serviços.
        </Text>

        <Campo rotulo="Nome completo" valor={nome} aoMudar={setNome} placeholder="Seu nome" autoCapitalize="words" textContentType="name" autoComplete="name" />
        <Campo
          rotulo="E-mail"
          valor={email}
          aoMudar={setEmail}
          placeholder="Seu e-mail"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          autoComplete="email"
        />

        {/* Senha com botão de "olho": no celular é fácil errar uma letra sem ver */}
        <Text style={estilos.rotulo}>Senha</Text>
        <View style={estilos.campoSenha}>
          <TextInput
            style={estilos.entradaSenha}
            value={senha}
            onChangeText={setSenha}
            secureTextEntry={!verSenha}
            placeholder={`Pelo menos ${SENHA_MINIMA} caracteres`}
            placeholderTextColor={CORES.textoSecundario}
            // "newPassword": o iPhone oferece uma senha forte e guarda no Chaves do iCloud
            textContentType="newPassword"
            autoComplete="new-password"
            autoCapitalize="none"
            accessibilityLabel="Senha"
          />
          <Pressable
            onPress={() => setVerSenha((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={verSenha ? 'Esconder senha' : 'Mostrar senha'}
          >
            <Ionicons name={verSenha ? 'eye-off-outline' : 'eye-outline'} size={22} color={CORES.textoSecundario} />
          </Pressable>
        </View>
        <Text style={[estilos.dica, senha.length > 0 && senha.length < SENHA_MINIMA && { color: CORES.erro }]}>
          {senha.length > 0 && senha.length < SENHA_MINIMA
            ? `Faltam ${SENHA_MINIMA - senha.length} caracteres`
            : 'Use letras e números. Não use a mesma senha de outros sites.'}
        </Text>

        {/* Estado, cidade e telefone: obrigatórios (veja o porquê em CamposDeLocal.js) */}
        <CamposDeLocal
          uf={uf} setUf={setUf}
          cidade={cidade} setCidade={setCidade}
          telefone={telefone} setTelefone={setTelefone}
        />

        {/* ---------- Aceites (LGPD): a pessoa marca, nunca vem marcado ---------- */}
        <View style={estilos.aceites}>
          {/* Tocar na linha só MARCA a caixa. O texto completo fica no "Ler mais",
              separado: antes, o nome dos termos era um link dentro da linha e,
              ao tentar marcar, a pessoa caía na tela inteira de termos. */}
          <View>
            <Caixinha marcada={aceitaTermos} aoMudar={setAceitaTermos} rotulo="Li e aceito os Termos de Uso e a Política de Privacidade">
              <Text style={estilos.textoCaixinha}>Li e aceito os Termos de Uso e a Política de Privacidade</Text>
            </Caixinha>
            <Pressable
              onPress={() => router.push('/termos')}
              accessibilityRole="link"
              accessibilityLabel="Ler mais sobre os Termos de Uso e a Política de Privacidade"
              hitSlop={8}
              style={estilos.lerMais}
            >
              <Text style={estilos.linkPequeno}>Ler mais</Text>
            </Pressable>
          </View>
          <Caixinha marcada={maiorDeIdade} aoMudar={setMaiorDeIdade} rotulo="Declaro ter 18 anos ou mais">
            <Text style={estilos.textoCaixinha}>Declaro ter 18 anos ou mais</Text>
          </Caixinha>
        </View>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, !podeEnviar && estilos.desligado, pressed && { opacity: 0.85 }]}
          onPress={criarConta}
          disabled={!podeEnviar}
          accessibilityRole="button"
          accessibilityState={{ disabled: !podeEnviar }}
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Criar conta</Text>}
        </Pressable>
        {!aceitaTermos || !maiorDeIdade ? (
          <Text style={[estilos.dica, { textAlign: 'center', marginTop: 8 }]}>
            Marque as duas caixas acima para continuar.
          </Text>
        ) : null}

        <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ marginTop: 18 }}>
          <Text style={[estilos.link, { textAlign: 'center' }]}>Já tenho conta: entrar</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Caixa de marcar (checkbox). Tocar em qualquer parte da linha marca/desmarca.
function Caixinha({ marcada, aoMudar, rotulo, children }) {
  return (
    <Pressable
      style={estilos.linhaCaixinha}
      onPress={() => aoMudar(!marcada)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      accessibilityLabel={rotulo}
    >
      <Ionicons
        name={marcada ? 'checkbox' : 'square-outline'}
        size={26}
        color={marcada ? CORES.primaria : CORES.textoSecundario}
      />
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 24, paddingBottom: 48 },
  titulo: { fontSize: 26, fontWeight: '700', color: CORES.texto },
  subtitulo: { fontSize: 15, color: CORES.textoSecundario, marginTop: 6, marginBottom: 24, lineHeight: 21 },
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginBottom: 6 },
  campoSenha: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12, paddingHorizontal: 14,
  },
  entradaSenha: { flex: 1, paddingVertical: 12, fontSize: 16, color: CORES.texto },
  dica: { fontSize: 13, color: CORES.textoSecundario, marginTop: 6, marginBottom: 16 },
  aceites: { gap: 14, marginTop: 8, marginBottom: 8 },
  linhaCaixinha: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 2 },
  textoCaixinha: { fontSize: 15, color: CORES.texto, lineHeight: 22 },
  link: { color: CORES.primaria, fontWeight: '600', fontSize: 15 },
  // Alinhado com o texto da caixinha (26 do ícone + 10 de espaço)
  lerMais: { marginLeft: 36, marginTop: 4, alignSelf: 'flex-start' },
  linkPequeno: { color: CORES.primaria, fontWeight: '600', fontSize: 14 },
  erro: { color: CORES.erro, marginTop: 12, fontSize: 14 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginTop: 16,
  },
  desligado: { opacity: 0.45 },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
});
