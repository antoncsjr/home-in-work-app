// "Avisos no celular" ("/conta/avisos"): a pessoa escolhe quais avisos OPCIONAIS
// fazem o celular tocar. Desligar só tira o push: o aviso continua no sininho.
// Avisos de pedido, pagamento e segurança da conta não aparecem aqui porque
// chegam sempre (a API também garante isso: o app esconder não basta).
//
// Cada chave salva na hora (sem botão "Salvar"), como nos Ajustes do celular.
// Se a API falhar, a chave volta para onde estava.
import { useEffect, useState } from 'react';
import {
  Alert, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';

import { ErroDaApi, mudarPreferenciasDeAvisos, verPreferenciasDeAvisos } from '../../../../api';
import Esqueleto from '../../../../componentes/Esqueleto';
import { CORES } from '../../../../config';
import { useSessao } from '../../../../sessao';

const OPCOES = [
  { chave: 'push_mensagens', titulo: 'Mensagens do chat', detalhe: 'Quando alguém escreve num pedido seu' },
  { chave: 'push_lembretes', titulo: 'Lembretes', detalhe: 'Véspera e 1 hora antes do serviço, e para avaliar' },
  { chave: 'push_avaliacoes', titulo: 'Respostas às avaliações', detalhe: 'Quando o profissional responde o que você escreveu' },
];

export default function TelaAvisos() {
  const { chamarLogado } = useSessao();
  const [preferencias, setPreferencias] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    verPreferenciasDeAvisos(chamarLogado)
      .then(setPreferencias)
      .catch((e) => setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar.'));
  }, [chamarLogado]);

  async function alternar(chave, valor) {
    const antes = preferencias;
    const novas = { ...preferencias, [chave]: valor };
    setPreferencias(novas); // muda na hora ("otimista")
    try {
      setPreferencias(await mudarPreferenciasDeAvisos(chamarLogado, novas));
    } catch (e) {
      setPreferencias(antes);
      Alert.alert('Não deu para salvar', e instanceof ErroDaApi ? e.message : 'Tente de novo.');
    }
  }

  if (erro) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!preferencias) return <Esqueleto quantidade={3} style={{ padding: 20 }} />;

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <Text style={estilos.explicacao}>
        Escolha o que faz o celular tocar. Mesmo desligados, os avisos continuam no sininho do app.
      </Text>

      <View style={estilos.grupo}>
        {OPCOES.map((opcao, i) => (
          <View key={opcao.chave} style={[estilos.item, i < OPCOES.length - 1 && estilos.itemComLinha]}>
            <View style={{ flex: 1 }}>
              <Text style={estilos.titulo}>{opcao.titulo}</Text>
              <Text style={estilos.detalhe}>{opcao.detalhe}</Text>
            </View>
            <Switch
              value={preferencias[opcao.chave]}
              onValueChange={(valor) => alternar(opcao.chave, valor)}
              trackColor={{ true: CORES.primaria }}
              accessibilityLabel={opcao.titulo}
            />
          </View>
        ))}
      </View>

      <Text style={estilos.nota}>
        Avisos sobre seus pedidos, pagamentos e a segurança da sua conta sempre chegam: são eles que
        mantêm o serviço andando e protegem você.
      </Text>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: CORES.fundo },
  conteudo: { padding: 20, paddingBottom: 40 },
  explicacao: { fontSize: 15, color: CORES.textoSecundario, marginBottom: 16, lineHeight: 21 },
  grupo: { borderWidth: 1, borderColor: CORES.borda, borderRadius: 14, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 14 },
  itemComLinha: { borderBottomWidth: 1, borderBottomColor: CORES.borda },
  titulo: { fontSize: 16, color: CORES.texto, fontWeight: '600' },
  detalhe: { fontSize: 13, color: CORES.textoSecundario, marginTop: 2 },
  nota: { fontSize: 13, color: CORES.textoSecundario, marginTop: 14, lineHeight: 19 },
  erro: { color: CORES.erro, fontSize: 15 },
});
