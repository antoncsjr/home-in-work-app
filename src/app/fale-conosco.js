// "Fale com a gente" SEM login ("/fale-conosco"), aberto pelo link da tela de login.
// Para quem não consegue entrar (ex.: alguém trocou a senha da conta): a pessoa
// informa um e-mail e a equipe responde por lá.
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';

import { falarComAEquipeSemLogin } from '../api';
import FormularioContato from '../componentes/FormularioContato';
import { CORES } from '../config';

export default function TelaFaleConosco() {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={estilos.tela}
        contentContainerStyle={estilos.conteudo}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={estilos.titulo}>Não consegue entrar?</Text>
        <Text style={estilos.texto}>
          Se esqueceu a senha, use &quot;Esqueci minha senha&quot; na tela de entrar. Se acha que alguém
          entrou na sua conta, ou se o problema é outro, escreva para a equipe: a resposta vai para o seu e-mail.
        </Text>
        <FormularioContato pedirEmail assuntoInicial="conta" aoEnviar={falarComAEquipeSemLogin} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40, gap: 12 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto },
  texto: { fontSize: 15, color: CORES.textoSecundario, lineHeight: 21 },
});
