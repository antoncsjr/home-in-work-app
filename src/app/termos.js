// Termos de Uso e Política de Privacidade ("/termos").
// Abre por cima do cadastro, pelo "Ler mais". A parte "que dados
// coletamos" vem da API (GET /privacidade): assim o app mostra exatamente o que
// o servidor declara, e não um texto que pode ficar desatualizado.
//
// LGPD art. 9º: a pessoa tem direito a informação CLARA sobre o uso dos dados,
// antes de consentir. Por isso esta tela abre ANTES de criar a conta.
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ErroDaApi, verPrivacidade } from '../api';
import { CORES } from '../config';

// As regras principais do Home In Work, em linguagem simples
const REGRAS = [
  'Você precisa ter 18 anos ou mais. A conta é pessoal: com ela você contrata e, se quiser, oferece serviços.',
  'O cliente paga pelo app depois que o profissional aceita. O valor fica guardado pelo Home In Work e só é liberado ao profissional quando o serviço é concluído.',
  'O serviço começa quando o profissional digita o código que aparece no app do cliente. Passe o código só pessoalmente.',
  'Quando o profissional termina, o cliente tem 48 horas para confirmar ou contar um problema. Sem resposta, o pedido é concluído e o pagamento liberado.',
  'Se o cliente contestar, precisa explicar o motivo. O pagamento fica retido até cliente e profissional se acertarem, ou até a nossa equipe analisar os horários registrados, o motivo e a conversa.',
  'O Home In Work fica com uma taxa de 5% sobre cada serviço (mínimo de R$ 2,50), descontada do valor que o profissional recebe. No lançamento, nos pedidos feitos até 31/03/2027, a taxa é de 3,5% (mínimo de R$ 2,50), só para cobrir o custo do pagamento. O profissional vê o valor exato antes de aceitar.',
  'Quando o serviço é concluído, o valor vai para a conta de recebimento do profissional, aberta no nome dele no intermediador de pagamento (Asaas). Ele vê o saldo e transfere para o banco por lá.',
  'Pague só pelo app. Pagamentos feitos por fora não têm a proteção do Home In Work.',
  'É proibido anunciar serviço falso, contratar o próprio serviço, ofender outras pessoas no chat ou usar o app para algo ilegal. A conta pode ser suspensa.',
];

// Os direitos da pessoa (LGPD art. 18) e ONDE exercer cada um dentro do app
const DIREITOS = [
  ['Ver e corrigir seus dados', 'Perfil › Dados pessoais'],
  ['Baixar uma cópia de tudo (portabilidade)', 'Perfil › Privacidade e dados'],
  ['Excluir sua conta', 'Perfil › Privacidade e dados'],
];

// "endereco_do_pedido" -> "Endereco do pedido"
function nomeDoDado(chave) {
  const texto = chave.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export default function TelaTermos() {
  const [privacidade, setPrivacidade] = useState(null);
  const [erro, setErro] = useState('');
  const router = useRouter();

  // Botão "Fechar" sempre visível: uma tela nunca pode virar "beco sem saída".
  // Se houver tela por baixo, volta para ela; se não (o app abriu direto aqui),
  // vai para o começo do app, e os portões do _layout.js decidem qual tela é.
  function fechar() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  useEffect(() => {
    verPrivacidade()
      .then(setPrivacidade)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar.'));
  }, []);

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={fechar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar">
              <Text style={estilos.fechar}>Fechar</Text>
            </Pressable>
          ),
        }}
      />
      <Text style={estilos.titulo}>Termos de Uso</Text>
      {REGRAS.map((regra, i) => (
        <View key={regra} style={estilos.item}>
          <Text style={estilos.numero}>{i + 1}.</Text>
          <Text style={estilos.texto}>{regra}</Text>
        </View>
      ))}

      <Text style={[estilos.titulo, { marginTop: 28 }]}>Política de Privacidade</Text>
      <Text style={estilos.texto}>
        Coletamos só o necessário para o app funcionar. Seu e-mail e telefone nunca aparecem no perfil público.
      </Text>

      <Text style={estilos.secao}>O que coletamos e para quê</Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {!privacidade && !erro ? <ActivityIndicator color={CORES.primaria} style={{ marginVertical: 16 }} /> : null}
      {privacidade
        ? Object.entries(privacidade.dados_coletados).map(([dado, finalidade]) => (
          <View key={dado} style={estilos.dado}>
            <Text style={estilos.nomeDado}>{nomeDoDado(dado)}</Text>
            <Text style={estilos.texto}>{finalidade}</Text>
          </View>
        ))
        : null}

      <Text style={estilos.secao}>Seus direitos</Text>
      {DIREITOS.map(([direito, onde]) => (
        <View key={direito} style={estilos.dado}>
          <Text style={estilos.nomeDado}>{direito}</Text>
          <Text style={estilos.cinza}>{onde}</Text>
        </View>
      ))}
      {privacidade ? (
        <Text style={[estilos.texto, { marginTop: 8 }]}>
          Dúvidas sobre seus dados: fale com o encarregado de dados em {privacidade.contato_encarregado}.
        </Text>
      ) : null}

      <Text style={estilos.versao}>
        {privacidade ? `Versão ${privacidade.versao_termos}. ` : ''}
        Se estes termos mudarem, avisaremos no app antes de valerem.
      </Text>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  fechar: { color: CORES.primaria, fontSize: 16, fontWeight: '600' },
  conteudo: { padding: 22, paddingBottom: 48 },
  titulo: { fontSize: 22, fontWeight: '700', color: CORES.texto, marginBottom: 12 },
  secao: { fontSize: 17, fontWeight: '700', color: CORES.texto, marginTop: 22, marginBottom: 8 },
  item: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  numero: { fontSize: 15, fontWeight: '700', color: CORES.primaria, width: 20 },
  texto: { flex: 1, fontSize: 15, color: CORES.texto, lineHeight: 22 },
  dado: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: CORES.borda },
  nomeDado: { fontSize: 15, fontWeight: '600', color: CORES.texto, marginBottom: 2 },
  cinza: { fontSize: 14, color: CORES.textoSecundario },
  erro: { color: CORES.erro, fontSize: 14 },
  versao: { fontSize: 12, color: CORES.textoSecundario, marginTop: 28, textAlign: 'center' },
});
