// "Ajuda e contato" ("/conta/ajuda"): perguntas frequentes, o "Fale com a
// gente" e as mensagens que a pessoa já mandou (com a resposta da equipe).
import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { falarComAEquipe, minhasMensagensAEquipe } from '../../../../api';
import FormularioContato, { textoDoAssunto } from '../../../../componentes/FormularioContato';
import { MarcaCompleta } from '../../../../componentes/Marca';
import { CORES } from '../../../../config';
import { dataDaApi, tempoAtras } from '../../../../formatar';
import { useSessao } from '../../../../sessao';

// As dúvidas que mais aparecem, respondidas sem precisar esperar a equipe
const PERGUNTAS = [
  {
    pergunta: 'Quando o profissional recebe o dinheiro?',
    resposta: 'O pagamento fica guardado pelo app enquanto o serviço acontece. Ele vai para a conta do '
      + 'profissional quando o cliente confirma que ficou pronto (ou depois de 48 horas sem resposta).',
  },
  {
    pergunta: 'Para que serve o código de início?',
    resposta: 'É a prova de que o profissional chegou. O cliente passa o código de 4 números que aparece no '
      + 'pedido, e o profissional digita no app dele para começar.',
  },
  {
    pergunta: 'Posso cancelar um pedido?',
    resposta: 'Sim, antes do serviço começar. Se já tiver pago, o dinheiro volta para você. O profissional '
      + 'também pode desistir de um pedido aceito, mas precisa dizer o motivo.',
  },
  {
    pergunta: 'O serviço ficou com problema. E agora?',
    resposta: 'Depois que o profissional disser que terminou, toque em "Tenho um problema com o serviço" e mande '
      + 'fotos. O pagamento fica retido até vocês se acertarem ou a equipe decidir.',
  },
  {
    pergunta: 'Acho que alguém entrou na minha conta.',
    resposta: 'Troque a senha em Perfil > Trocar senha (isso desconecta os outros celulares) e escreva para a '
      + 'gente aqui embaixo, escolhendo "Minha conta".',
  },
  {
    pergunta: 'Como excluo a minha conta?',
    resposta: 'Em Perfil > Privacidade e dados. Lá você também pode baixar uma cópia de tudo que o app guarda.',
  },
];

export default function TelaAjuda() {
  const { chamarLogado } = useSessao();
  const [aberta, setAberta] = useState(null); // qual pergunta está aberta
  const [mensagens, setMensagens] = useState([]);

  const carregar = useCallback(() => {
    minhasMensagensAEquipe(chamarLogado).then(setMensagens).catch(() => {});
  }, [chamarLogado]);
  useFocusEffect(carregar);

  async function enviar(dados) {
    await falarComAEquipe(chamarLogado, dados);
    carregar();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={estilos.tela}
        contentContainerStyle={estilos.conteudo}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={estilos.secao}>Perguntas frequentes</Text>
        <View style={estilos.cartao}>
          {PERGUNTAS.map((p, i) => (
            <View key={p.pergunta} style={i > 0 && estilos.divisor}>
              <Pressable
                style={estilos.linhaPergunta}
                onPress={() => setAberta(aberta === i ? null : i)}
                accessibilityRole="button"
                accessibilityState={{ expanded: aberta === i }}
              >
                <Text style={estilos.pergunta}>{p.pergunta}</Text>
                <Ionicons
                  name={aberta === i ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={CORES.textoSecundario}
                />
              </Pressable>
              {aberta === i ? <Text style={estilos.resposta}>{p.resposta}</Text> : null}
            </View>
          ))}
        </View>

        <Text style={estilos.secao}>Fale com a gente</Text>
        <Text style={estilos.cinza}>
          Não achou a resposta? Escreva para a equipe do Home In Work. Ela responde aqui mesmo.
        </Text>
        <FormularioContato aoEnviar={enviar} />

        {mensagens.length > 0 ? (
          <>
            <Text style={estilos.secao}>Suas mensagens</Text>
            {mensagens.map((m) => (
              <View key={m.id} style={estilos.cartaoMensagem}>
                <Text style={estilos.cinza}>
                  {textoDoAssunto(m.assunto)} · {tempoAtras(dataDaApi(m.criado_em))}
                </Text>
                <Text style={estilos.texto}>{m.mensagem}</Text>
                {m.resposta ? (
                  <View style={estilos.resposta2}>
                    <Text style={estilos.rotuloResposta}>Resposta da equipe</Text>
                    <Text style={estilos.texto}>{m.resposta}</Text>
                  </View>
                ) : (
                  <Text style={estilos.esperando}>Esperando resposta da equipe</Text>
                )}
              </View>
            ))}
          </>
        ) : null}
        {/* Sobre o app: a marca e a versão (ajuda quando a equipe pede "qual versão você tem?") */}
        <View style={estilos.sobre}>
          <MarcaCompleta />
          <Text style={estilos.versao}>Versão {Constants.expoConfig?.version ?? ''}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40, gap: 10 },
  secao: { fontSize: 18, fontWeight: '700', color: CORES.texto, marginTop: 12 },
  sobre: { alignItems: 'center', gap: 6, marginTop: 28 },
  versao: { fontSize: 12, color: CORES.textoSecundario },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 16, borderWidth: 1, borderColor: CORES.borda },
  divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: CORES.borda },
  linhaPergunta: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14 },
  pergunta: { flex: 1, fontSize: 15, fontWeight: '600', color: CORES.texto },
  resposta: { fontSize: 14, color: CORES.texto, lineHeight: 20, paddingHorizontal: 14, paddingBottom: 14 },
  cinza: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20 },
  cartaoMensagem: {
    backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 6,
  },
  texto: { fontSize: 15, color: CORES.texto, lineHeight: 21 },
  resposta2: { backgroundColor: CORES.primariaClara, borderRadius: 10, padding: 10, gap: 2 },
  rotuloResposta: { fontSize: 13, fontWeight: '700', color: CORES.primaria },
  esperando: { fontSize: 13, color: CORES.textoSecundario, fontStyle: 'italic' },
});
