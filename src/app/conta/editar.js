// "Dados pessoais" ("/conta/editar"): nome, telefone, cidade e, para prestador, "sobre você".
// Usa PATCH /me, a mesma rota do direito de CORREÇÃO de dados da LGPD (art. 18, III).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text,
} from 'react-native';

import { atualizarMeusDados, ErroDaApi } from '../../api';
import Campo from '../../componentes/Campo';
import { CORES } from '../../config';
import { useSessao } from '../../sessao';

const LIMITE_BIO = 500;

export default function TelaEditarPerfil() {
  const { usuario, chamarLogado, atualizarUsuario } = useSessao();
  const router = useRouter();
  // "Sobre você" aparece na vitrine pública: só faz sentido para quem oferece serviços
  const ofereceServicos = usuario.oferece_servicos;

  // Os campos já começam preenchidos com o que está salvo
  const [nome, setNome] = useState(usuario.nome);
  const [telefone, setTelefone] = useState(usuario.telefone ?? '');
  const [cidade, setCidade] = useState(usuario.cidade ?? '');
  const [bio, setBio] = useState(usuario.bio ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function salvar() {
    setErro('');
    // Conferimos no app para dar a resposta na hora, sem esperar a internet.
    // A API confere DE NOVO: nunca confiamos só no app (alguém poderia burlá-lo).
    if (nome.trim().length < 2) {
      setErro('Escreva seu nome (pelo menos 2 letras).');
      return;
    }
    setSalvando(true);
    try {
      const atualizado = await atualizarMeusDados(chamarLogado, {
        nome: nome.trim(),
        // Campo apagado vira null: a informação sai do perfil de verdade
        telefone: telefone.trim() || null,
        cidade: cidade.trim() || null,
        // Quem não oferece serviços não vê o campo, então nem mandamos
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
        <Campo rotulo="Nome" valor={nome} aoMudar={setNome} autoCapitalize="words" textContentType="name" />
        <Campo
          rotulo="Telefone (WhatsApp)"
          valor={telefone}
          aoMudar={setTelefone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          placeholder="(11) 99999-9999"
        />
        <Campo rotulo="Cidade" valor={cidade} aoMudar={setCidade} autoCapitalize="words" placeholder="Ex.: São Paulo" />
        <Text style={[estilos.dica, { marginTop: -8 }]}>
          A cidade decide o que aparece no seu Início: os trabalhos feitos perto de você.
        </Text>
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
        <Text style={estilos.dica}>
          Seu telefone só aparece para quem tiver um pedido com você.
        </Text>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, (pressed || salvando) && { opacity: 0.7 }]}
          onPress={salvar}
          disabled={salvando}
          accessibilityRole="button"
        >
          {salvando ? <ActivityIndicator color="#FFFFFF" /> : <Text style={estilos.textoBotao}>Salvar</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  dica: { fontSize: 13, color: CORES.textoSecundario, marginBottom: 16 },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: {
    backgroundColor: CORES.primaria, borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  textoBotao: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
