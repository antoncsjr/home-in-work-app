// "E-mail da conta" ("/conta/email").
// Duas coisas, na mesma tela:
// 1. CONFIRMAR o e-mail do cadastro: a API mandou um código de 6 números.
// 2. TROCAR de e-mail: pede a senha atual (o celular pode estar na mão de outra
//    pessoa) e manda um código para o e-mail NOVO. Só depois do código ele vale.
//    O e-mail antigo recebe um aviso: se não foi a pessoa, ela fica sabendo.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

import { ErroDaApi, confirmarEmailNaApi, pedirTrocaDeEmail, reenviarConfirmacaoDeEmail } from '../../../../api';
import Campo from '../../../../componentes/Campo';
import { CORES } from '../../../../config';
import { useSessao } from '../../../../sessao';

export default function TelaEmail() {
  const { usuario, chamarLogado, atualizarUsuario } = useSessao();
  const router = useRouter();
  // "confirmar": digitando o código | "trocar": formulário de e-mail novo
  const [etapa, setEtapa] = useState(usuario?.email_confirmado ? 'trocar' : 'confirmar');
  // Para onde foi o último código (o atual ou o novo)
  const [destino, setDestino] = useState(usuario?.email_confirmado ? '' : usuario?.email ?? '');
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [emailNovo, setEmailNovo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  if (!usuario) return null;

  async function tentar(acao) {
    setErro('');
    setOcupado(true);
    try {
      await acao();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Algo deu errado. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  function confirmar() {
    if (!/^\d{6}$/.test(codigo)) return setErro('Digite os 6 números que chegaram no e-mail.');
    return tentar(async () => {
      const atualizado = await confirmarEmailNaApi(chamarLogado, codigo);
      const trocou = atualizado.email !== usuario.email;
      atualizarUsuario(atualizado);
      Alert.alert(
        trocou ? 'E-mail trocado' : 'E-mail confirmado',
        trocou ? `Agora você entra com ${atualizado.email}.` : 'Obrigado! Seu e-mail está confirmado.',
      );
      // Aberta por um link (sem tela anterior)? Vai para o Perfil em vez de dar erro
      if (router.canGoBack()) router.back();
      else router.replace('/perfil');
    });
  }

  function reenviar() {
    return tentar(async () => {
      if (destino && destino !== usuario.email) {
        // Era uma troca: pedir de novo precisa da senha, então volta ao formulário
        setEtapa('trocar');
        return;
      }
      await reenviarConfirmacaoDeEmail(chamarLogado);
      Alert.alert('Código enviado', 'Confira sua caixa de entrada (e a pasta de spam).');
    });
  }

  function pedirTroca() {
    if (!senha) return setErro('Digite sua senha atual.');
    if (!emailNovo.includes('@')) return setErro('Digite o novo e-mail.');
    return tentar(async () => {
      const email = emailNovo.trim().toLowerCase();
      await pedirTrocaDeEmail(chamarLogado, senha, email);
      setSenha('');
      setCodigo('');
      setDestino(email);
      setEtapa('confirmar');
    });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <View style={estilos.cartao}>
          <Text style={estilos.rotulo}>E-mail atual</Text>
          <Text style={estilos.email}>{usuario.email}</Text>
          <Text style={[estilos.situacao, { color: usuario.email_confirmado ? CORES.primaria : CORES.douradoEscuro }]}>
            {usuario.email_confirmado ? 'Confirmado' : 'Ainda não confirmado'}
          </Text>
        </View>

        {etapa === 'confirmar' ? (
          <>
            <Text style={estilos.titulo}>Digite o código</Text>
            <Text style={estilos.dica}>
              Mandamos um código de 6 números para {destino || usuario.email}. Ele vale por 30 minutos.
            </Text>
            <Campo
              rotulo="Código"
              valor={codigo}
              aoMudar={(texto) => setCodigo(texto.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
            />
            {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
            <Botao texto="Confirmar" aoTocar={confirmar} ocupado={ocupado} />
            <Pressable onPress={reenviar} disabled={ocupado} style={estilos.link} accessibilityRole="button">
              <Text style={estilos.textoLink}>Não chegou? Mandar outro código</Text>
            </Pressable>
            {usuario.email_confirmado || destino !== usuario.email ? null : (
              <Pressable onPress={() => { setErro(''); setEtapa('trocar'); }} style={estilos.link} accessibilityRole="button">
                <Text style={estilos.textoLink}>O e-mail está errado? Trocar e-mail</Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Text style={estilos.titulo}>Trocar e-mail</Text>
            <Text style={estilos.dica}>
              Por segurança, pedimos sua senha e mandamos um código para o e-mail novo. O e-mail atual
              continua valendo até você digitar o código, e recebe um aviso quando a troca acontecer.
            </Text>
            <Campo rotulo="Senha atual" valor={senha} aoMudar={setSenha} secureTextEntry textContentType="password" autoCapitalize="none" />
            <Campo
              rotulo="Novo e-mail"
              valor={emailNovo}
              aoMudar={setEmailNovo}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
            <Botao texto="Mandar código" aoTocar={pedirTroca} ocupado={ocupado} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Botao({ texto, aoTocar, ocupado }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botao, (pressed || ocupado) && { opacity: 0.7 }]}
      onPress={aoTocar}
      disabled={ocupado}
      accessibilityRole="button"
    >
      {ocupado ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>{texto}</Text>}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  cartao: {
    backgroundColor: CORES.cartao, borderRadius: 12, padding: 16, marginBottom: 20,
    borderWidth: StyleSheet.hairlineWidth, borderColor: CORES.borda,
  },
  rotulo: { fontSize: 13, color: CORES.textoSecundario },
  email: { fontSize: 17, fontWeight: '600', color: CORES.texto, marginTop: 2 },
  situacao: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  titulo: { fontSize: 18, fontWeight: '600', color: CORES.texto, marginBottom: 6 },
  dica: { fontSize: 13, color: CORES.textoSecundario, marginBottom: 16, lineHeight: 19 },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  link: { paddingVertical: 14, alignItems: 'center' },
  textoLink: { color: CORES.primaria, fontSize: 15, fontWeight: '500' },
});
