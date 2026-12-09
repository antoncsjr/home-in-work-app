// "Trocar senha" ("/conta/senha").
// Pede a senha atual (proteção contra quem pegar o celular desbloqueado)
// e a nova duas vezes (para não errar a digitação sem perceber).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text,
} from 'react-native';

import { ErroDaApi } from '../../../../api';
import Campo from '../../../../componentes/Campo';
import { CORES } from '../../../../config';
import { useAvisos } from '../../../../avisos';
import { useSessao } from '../../../../sessao';

const MINIMO = 8; // a mesma regra da API

export default function TelaTrocarSenha() {
  const { trocarSenha } = useSessao();
  const { registrarCelular } = useAvisos();
  const router = useRouter();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetida, setRepetida] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function salvar() {
    setErro('');
    if (!atual) return setErro('Digite sua senha atual.');
    if (nova.length < MINIMO) return setErro(`A nova senha precisa ter pelo menos ${MINIMO} caracteres.`);
    if (nova !== repetida) return setErro('As duas senhas novas não são iguais.');
    if (nova === atual) return setErro('A nova senha precisa ser diferente da atual.');

    setSalvando(true);
    try {
      await trocarSenha(atual, nova);
      // A API desliga o push de TODOS os celulares (o de um invasor para de
      // receber). Este celular se registra de novo na hora.
      registrarCelular();
      Alert.alert('Senha trocada', 'Se você estava logado em outro celular, lá vai ser preciso entrar de novo.');
      router.back();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível trocar a senha.');
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        {/* secureTextEntry: mostra bolinhas no lugar das letras.
            textContentType: o iPhone entende o campo e oferece o gerenciador de senhas. */}
        <Campo rotulo="Senha atual" valor={atual} aoMudar={setAtual} secureTextEntry textContentType="password" autoCapitalize="none" />
        <Campo
          rotulo={`Nova senha (mínimo ${MINIMO} caracteres)`}
          valor={nova}
          aoMudar={setNova}
          secureTextEntry
          textContentType="newPassword"
          autoCapitalize="none"
        />
        <Campo rotulo="Repita a nova senha" valor={repetida} aoMudar={setRepetida} secureTextEntry textContentType="newPassword" autoCapitalize="none" />

        <Text style={estilos.dica}>
          Por segurança, ao trocar a senha você sai da conta em todos os OUTROS aparelhos. Este continua conectado.
        </Text>
        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, (pressed || salvando) && { opacity: 0.7 }]}
          onPress={salvar}
          disabled={salvando}
          accessibilityRole="button"
        >
          {salvando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Trocar senha</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, paddingBottom: 40 },
  dica: { fontSize: 13, color: CORES.textoSecundario, marginBottom: 16, lineHeight: 19 },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
});
