// "Privacidade e dados" ("/conta/privacidade"): os direitos da LGPD (art. 18) no app.
//   - Baixar meus dados: uma cópia de tudo o que o Home In Work guarda sobre você
//   - Excluir conta: apaga seus dados pessoais (pede a senha para confirmar)
import { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, Share, StyleSheet, Text,
} from 'react-native';

import { ErroDaApi, excluirMinhaConta, exportarMeusDados } from '../../../../api';
import Campo from '../../../../componentes/Campo';
import { CORES } from '../../../../config';
import { useSessao } from '../../../../sessao';

export default function TelaPrivacidade() {
  const { chamarLogado, esquecerDepoisDeExcluir } = useSessao();
  const [exportando, setExportando] = useState(false);
  const [mostrarExclusao, setMostrarExclusao] = useState(false);
  const [senha, setSenha] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState('');

  async function baixarDados() {
    setExportando(true);
    try {
      const dados = await exportarMeusDados(chamarLogado);
      // Share abre o menu do iPhone ("Salvar em Arquivos", e-mail, WhatsApp...):
      // a pessoa escolhe para onde mandar a cópia dos dados dela
      await Share.share({
        title: 'Meus dados no Home In Work',
        message: JSON.stringify(dados, null, 2), // null, 2 = texto organizado, com recuo
      });
    } catch (e) {
      Alert.alert('Não deu para baixar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    } finally {
      setExportando(false);
    }
  }

  function confirmarExclusao() {
    setErro('');
    if (!senha) {
      setErro('Digite sua senha para confirmar.');
      return;
    }
    // Último aviso antes de algo que não tem volta
    Alert.alert('Excluir sua conta?', 'Seus dados pessoais serão apagados e isso não pode ser desfeito.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: excluir },
    ]);
  }

  async function excluir() {
    setExcluindo(true);
    try {
      await excluirMinhaConta(chamarLogado, senha);
      await esquecerDepoisDeExcluir(); // volta para a tela de login sozinho
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível excluir a conta.');
      setExcluindo(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={estilos.titulo}>Seus dados são seus</Text>
        <Text style={estilos.texto}>
          Pela Lei Geral de Proteção de Dados (LGPD), você pode ver tudo o que guardamos sobre você,
          corrigir o que estiver errado (em Dados pessoais) e pedir para apagar.
        </Text>

        <Pressable
          style={({ pressed }) => [estilos.botaoClaro, pressed && { opacity: 0.7 }]}
          onPress={baixarDados}
          disabled={exportando}
          accessibilityRole="button"
        >
          {exportando ? <ActivityIndicator color={CORES.primaria} /> : <Text style={estilos.textoClaro}>Baixar uma cópia dos meus dados</Text>}
        </Pressable>

        <Text style={[estilos.titulo, { marginTop: 32 }]}>Excluir conta</Text>
        <Text style={estilos.texto}>
          Apagamos seu nome, e-mail, telefone, foto e o que identifica você. Pedidos antigos continuam
          no histórico de quem trabalhou com você, mas sem o seu nome. Não é possível excluir com um
          pedido em andamento.
        </Text>

        {!mostrarExclusao ? (
          <Pressable onPress={() => setMostrarExclusao(true)} accessibilityRole="button" style={estilos.linkPerigo}>
            <Text style={estilos.textoPerigo}>Quero excluir minha conta</Text>
          </Pressable>
        ) : (
          <>
            <Campo
              rotulo="Sua senha, para confirmar"
              valor={senha}
              aoMudar={setSenha}
              secureTextEntry
              textContentType="password"
              autoCapitalize="none"
            />
            {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
            <Pressable
              style={({ pressed }) => [estilos.botaoPerigo, (pressed || excluindo) && { opacity: 0.7 }]}
              onPress={confirmarExclusao}
              disabled={excluindo}
              accessibilityRole="button"
            >
              {excluindo ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotaoPerigo}>Excluir minha conta</Text>}
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  titulo: { fontSize: 18, fontWeight: '700', color: CORES.texto, marginBottom: 8 },
  texto: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20, marginBottom: 16 },
  botaoClaro: { backgroundColor: CORES.primariaClara, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  textoClaro: { color: CORES.primaria, fontSize: 15, fontWeight: '600' },
  linkPerigo: { paddingVertical: 8 },
  textoPerigo: { color: CORES.erro, fontSize: 15, fontWeight: '600' },
  erro: { color: CORES.erro, marginBottom: 12 },
  botaoPerigo: { backgroundColor: CORES.erro, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  textoBotaoPerigo: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
});
