// Janela que sobe de baixo pedindo o MOTIVO de recusar ou cancelar um pedido.
// Os motivos prontos (chips) poupam digitação: tocar num deles preenche a caixa,
// e a pessoa pode completar. O motivo aparece para a outra pessoa NO PEDIDO
// (o aviso no celular só diz "toque para ver o motivo").
//
// "obrigatorio": o profissional cancelando um pedido já aceito precisa explicar
// (o cliente estava contando com ele). Nos outros casos dá para confirmar sem motivo.
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';

import { CORES } from '../config';
import Chip from './Chip';

const MINIMO = 5; // o mesmo mínimo que a API exige quando é obrigatório
const MAXIMO = 200;

export default function JanelaMotivo({
  visivel, titulo, explicacao, motivos = [], obrigatorio = false,
  rotuloConfirmar, enviando = false, aoConfirmar, aoFechar,
}) {
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState('');

  // Ao sair (voltando ou confirmando), limpa: na próxima vez começa do zero
  function limpar() {
    setTexto('');
    setAviso('');
  }

  function fechar() {
    limpar();
    aoFechar();
  }

  function confirmar() {
    const motivo = texto.trim();
    if (obrigatorio && motivo.length < MINIMO) {
      setAviso('Escolha um motivo ou escreva o que aconteceu.');
      return;
    }
    limpar();
    aoConfirmar(motivo || null);
  }

  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={fechar}>
      <KeyboardAvoidingView style={estilos.fundo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Tocar fora da janela fecha (como "Voltar") */}
        <Pressable style={{ flex: 1 }} onPress={fechar} accessibilityLabel="Fechar" />
        <View style={estilos.janela}>
          <Text style={estilos.titulo}>{titulo}</Text>
          {explicacao ? <Text style={estilos.explicacao}>{explicacao}</Text> : null}

          <Text style={estilos.rotulo}>{obrigatorio ? 'Motivo' : 'Motivo (opcional)'}</Text>
          <View style={estilos.chips}>
            {motivos.map((m) => (
              <Chip key={m} texto={m} ativo={texto === m} onPress={() => { setTexto(m); setAviso(''); }} />
            ))}
          </View>
          <TextInput
            style={estilos.caixa}
            value={texto}
            onChangeText={(t) => { setTexto(t); setAviso(''); }}
            placeholder="Ou escreva com as suas palavras"
            placeholderTextColor={CORES.textoSecundario}
            multiline
            maxLength={MAXIMO}
            accessibilityLabel="Motivo"
          />
          <Text style={estilos.contador}>{texto.length}/{MAXIMO}</Text>
          {aviso ? <Text style={estilos.aviso}>{aviso}</Text> : null}

          <Pressable
            style={({ pressed }) => [estilos.botaoPerigoso, pressed && { opacity: 0.85 }]}
            onPress={confirmar}
            disabled={enviando}
            accessibilityRole="button"
          >
            {enviando
              ? <ActivityIndicator color={CORES.sobreCor} />
              : <Text style={estilos.textoBotao}>{rotuloConfirmar}</Text>}
          </Pressable>
          <Pressable style={estilos.botaoVoltar} onPress={fechar} disabled={enviando} accessibilityRole="button">
            <Text style={estilos.textoVoltar}>Voltar</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  janela: {
    backgroundColor: CORES.fundo, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 32, gap: 10,
  },
  titulo: { fontSize: 20, fontWeight: '700', color: CORES.texto },
  explicacao: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20 },
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caixa: {
    backgroundColor: CORES.campo, borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    fontSize: 15, minHeight: 80, padding: 12, textAlignVertical: 'top', color: CORES.texto,
  },
  contador: { fontSize: 12, color: CORES.textoSecundario, textAlign: 'right' },
  aviso: { fontSize: 14, color: CORES.erro },
  botaoPerigoso: {
    backgroundColor: CORES.erro, borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 4,
  },
  textoBotao: { color: CORES.sobreCor, fontSize: 17, fontWeight: '600' },
  botaoVoltar: { paddingVertical: 12, alignItems: 'center' },
  textoVoltar: { color: CORES.primaria, fontSize: 16, fontWeight: '600' },
});
