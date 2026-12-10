// "Complete seu cadastro" ("/completar-cadastro").
//
// Aparece SOZINHA para quem está logado mas ainda não tem estado, cidade e
// telefone (contas antigas, de antes desses campos virarem obrigatórios).
// Quem decide isso é o "portão" do _layout.js, olhando usuario.cadastro_completo,
// que vem da API. Enquanto não completar, o resto do app fica fechado.
// Mesmo que alguém burlasse o app, a API recusa pedir ou anunciar serviço (409).
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text,
} from 'react-native';

import { atualizarMeusDados, ErroDaApi } from '../api';
import CamposDeLocal, { dadosDoLocal, problemaNoLocal } from '../componentes/CamposDeLocal';
import { LogoApp } from '../componentes/Marca';
import { CORES } from '../config';
import { useSessao } from '../sessao';

export default function TelaCompletarCadastro() {
  const { usuario, chamarLogado, atualizarUsuario, sair } = useSessao();
  // Começa com o que já existe (ex.: a pessoa já tinha cidade, só falta o estado)
  const [uf, setUf] = useState(usuario.uf ?? '');
  const [cidade, setCidade] = useState(usuario.cidade ?? '');
  const [telefone, setTelefone] = useState(usuario.telefone ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function salvar() {
    const problema = problemaNoLocal({ uf, cidade, telefone });
    if (problema) {
      setErro(problema);
      return;
    }
    setErro('');
    setSalvando(true);
    try {
      // A API devolve o usuário com cadastro_completo = true: o portão abre e o
      // app vai para o Início sozinho (não precisa de router.replace)
      atualizarUsuario(await atualizarMeusDados(chamarLogado, dadosDoLocal({ uf, cidade, telefone })));
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar. Tente de novo.');
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        style={{ flex: 1, backgroundColor: CORES.fundo }}
        contentContainerStyle={estilos.conteudo}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <LogoApp tamanho={56} style={{ marginBottom: 14 }} />
        <Text style={estilos.titulo}>Complete seu cadastro</Text>
        <Text style={estilos.subtitulo}>
          Olá, {usuario.nome.split(' ')[0]}! Agora pedimos seu estado, cidade e telefone. Assim os profissionais
          sabem de onde você está pedindo, e quem oferece serviços é encontrado na sua região.
        </Text>

        <CamposDeLocal
          uf={uf} setUf={setUf}
          cidade={cidade} setCidade={setCidade}
          telefone={telefone} setTelefone={setTelefone}
        />

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, (pressed || salvando) && { opacity: 0.7 }]}
          onPress={salvar}
          disabled={salvando}
          accessibilityRole="button"
        >
          {salvando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Continuar</Text>}
        </Pressable>

        {/* Saída: a pessoa pode não querer informar agora (ou entrou na conta errada) */}
        <Pressable onPress={sair} accessibilityRole="button" style={{ marginTop: 20 }}>
          <Text style={estilos.sair}>Sair da conta</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 24, paddingBottom: 48 },
  titulo: { fontSize: 26, fontWeight: '700', color: CORES.texto },
  subtitulo: { fontSize: 15, color: CORES.textoSecundario, marginTop: 6, marginBottom: 24, lineHeight: 21 },
  erro: { color: CORES.erro, marginBottom: 12, fontSize: 14 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 8,
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  sair: { color: CORES.textoSecundario, fontSize: 15, textAlign: 'center' },
});
