// "Dados pessoais" ("/conta/editar"): nome, estado, cidade, telefone e, para quem
// oferece serviços, "sobre você".
// Usa PATCH /me, a mesma rota do direito de CORREÇÃO de dados da LGPD (art. 18, III).
//
// Estado, cidade e telefone são OBRIGATÓRIOS: dá para trocar, mas não apagar
// (a API recusa null nesses campos). Para apagar tudo, existe "Excluir conta".
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text,
} from 'react-native';

import { atualizarMeusDados, ErroDaApi } from '../../../../api';
import Campo from '../../../../componentes/Campo';
import CamposDeLocal, { dadosDoLocal, problemaNoLocal } from '../../../../componentes/CamposDeLocal';
import { CORES } from '../../../../config';
import { useSessao } from '../../../../sessao';

const LIMITE_BIO = 500;

export default function TelaEditarPerfil() {
  const { usuario, chamarLogado, atualizarUsuario } = useSessao();
  const router = useRouter();
  // "Sobre você" aparece na vitrine pública: só faz sentido para quem oferece serviços
  const ofereceServicos = usuario.oferece_servicos;

  // Os campos já começam preenchidos com o que está salvo
  const [nome, setNome] = useState(usuario.nome);
  const [uf, setUf] = useState(usuario.uf ?? '');
  const [cidade, setCidade] = useState(usuario.cidade ?? '');
  const [telefone, setTelefone] = useState(usuario.telefone ?? '');
  const [bio, setBio] = useState(usuario.bio ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function salvar() {
    setErro('');
    // Conferimos no app para dar a resposta na hora, sem esperar a internet.
    // A API confere DE NOVO: nunca confiamos só no app (alguém poderia burlá-lo).
    const problema = nome.trim().length < 2
      ? 'Escreva seu nome (pelo menos 2 letras).'
      : problemaNoLocal({ uf, cidade, telefone });
    if (problema) {
      setErro(problema);
      return;
    }
    setSalvando(true);
    try {
      const atualizado = await atualizarMeusDados(chamarLogado, {
        nome: nome.trim(),
        ...dadosDoLocal({ uf, cidade, telefone }),
        // Quem não oferece serviços não vê o campo, então nem mandamos.
        // A bio continua opcional: apagada vira null.
        ...(ofereceServicos ? { bio: bio.trim() || null } : {}),
      });
      atualizarUsuario(atualizado);
      router.back();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  return (
    // KeyboardAvoidingView: no iPhone, empurra o conteúdo para o teclado não cobrir o campo
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <Campo rotulo="Nome" valor={nome} aoMudar={setNome} placeholder="Seu nome" autoCapitalize="words" textContentType="name" />
        <CamposDeLocal
          uf={uf} setUf={setUf}
          cidade={cidade} setCidade={setCidade}
          telefone={telefone} setTelefone={setTelefone}
        />
        {ofereceServicos ? (
          <Campo
            rotulo={`Sobre você (${bio.length}/${LIMITE_BIO})`}
            valor={bio}
            aoMudar={setBio}
            multiline
            maxLength={LIMITE_BIO}
            placeholder="Conte há quanto tempo trabalha, o que faz de melhor, região que atende..."
          />
        ) : null}

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, (pressed || salvando) && { opacity: 0.7 }]}
          onPress={salvar}
          disabled={salvando}
          accessibilityRole="button"
        >
          {salvando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Salvar</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
});
