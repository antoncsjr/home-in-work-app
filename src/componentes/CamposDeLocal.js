// Estado + cidade + telefone: os 3 dados OBRIGATÓRIOS da conta.
// Usado no cadastro, em "Complete seu cadastro" e em "Dados pessoais".
//
// Por que são obrigatórios:
//   - quem oferece serviços é encontrado pela cidade (filtro da busca e Início);
//   - quem contrata precisa mostrar de onde está pedindo, para o prestador
//     saber se consegue ir até lá ANTES de aceitar.
// O endereço completo NÃO é pedido aqui: ele vai no próprio pedido, quando precisa.
//
// O estado é escolhido numa LISTA (e não digitado): assim nunca chega "pe",
// "Pern." ou "Pernambuco" misturados, e o filtro por estado funciona sempre.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  FlatList, Modal, Pressable, StyleSheet, Text, View,
} from 'react-native';

import { CORES } from '../config';
import { ESTADOS, nomeDoEstado } from '../estados';
import { formatarTelefone, soDigitosDoTelefone } from '../formatar';
import Campo from './Campo';

// Confere no app para responder na hora. A API confere tudo DE NOVO.
export function problemaNoLocal({ uf, cidade, telefone }) {
  if (!uf) return 'Escolha seu estado.';
  if (cidade.trim().length < 2) return 'Escreva sua cidade.';
  const digitos = soDigitosDoTelefone(telefone);
  if (digitos.length < 10) return 'Confira o telefone: DDD + número. Ex.: (11) 99999-0000';
  return null;
}

// O que vai para a API (telefone só com números)
export function dadosDoLocal({ uf, cidade, telefone }) {
  return { uf, cidade: cidade.trim(), telefone: soDigitosDoTelefone(telefone) };
}

export default function CamposDeLocal({ uf, setUf, cidade, setCidade, telefone, setTelefone }) {
  const [listaAberta, setListaAberta] = useState(false);

  return (
    <View>
      <Text style={estilos.rotulo}>Estado</Text>
      <Pressable
        style={({ pressed }) => [estilos.seletor, pressed && { opacity: 0.7 }]}
        onPress={() => setListaAberta(true)}
        accessibilityRole="button"
        accessibilityLabel={uf ? `Estado: ${nomeDoEstado(uf)}. Toque para trocar` : 'Escolher estado'}
      >
        <Text style={[estilos.textoSeletor, !uf && { color: '#9A9A9A' }]}>
          {uf ? `${nomeDoEstado(uf)} (${uf})` : 'Escolha seu estado'}
        </Text>
        <Ionicons name="chevron-down" size={20} color={CORES.textoSecundario} />
      </Pressable>

      <Campo
        rotulo="Cidade"
        valor={cidade}
        aoMudar={setCidade}
        autoCapitalize="words"
        placeholder="Ex.: São Paulo"
        textContentType="addressCity"
      />
      <Text style={estilos.dica}>
        Quem oferece serviços é encontrado pela cidade. Quem contrata mostra ao profissional de onde está pedindo.
      </Text>

      <Campo
        rotulo="Telefone / WhatsApp"
        // A máscara é só visual: guardamos o que a pessoa digitou e mostramos formatado
        valor={formatarTelefone(telefone)}
        aoMudar={(texto) => setTelefone(soDigitosDoTelefone(texto))}
        keyboardType="phone-pad"
        placeholder="Informe seu DDD + número de telefone"
        textContentType="telephoneNumber"
        autoComplete="tel"
      />
      <Text style={estilos.dica}>Só aparece para quem tiver um pedido com você.</Text>

      {/* Lista de estados: abre de baixo para cima, como os seletores do iPhone */}
      <Modal
        visible={listaAberta}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setListaAberta(false)}
      >
        <View style={estilos.cabecalhoLista}>
          <Text style={estilos.tituloLista}>Seu estado</Text>
          <Pressable onPress={() => setListaAberta(false)} hitSlop={10} accessibilityRole="button">
            <Text style={estilos.fechar}>Fechar</Text>
          </Pressable>
        </View>
        <FlatList
          data={ESTADOS}
          keyExtractor={([sigla]) => sigla}
          renderItem={({ item: [sigla, nome] }) => (
            <Pressable
              style={({ pressed }) => [estilos.itemLista, pressed && { backgroundColor: CORES.borda }]}
              onPress={() => {
                setUf(sigla);
                setListaAberta(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sigla === uf }}
            >
              <Text style={estilos.textoItem}>{nome}</Text>
              <Text style={estilos.siglaItem}>{sigla}</Text>
              {sigla === uf ? <Ionicons name="checkmark" size={20} color={CORES.primaria} /> : null}
            </Pressable>
          )}
        />
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontSize: 13, fontWeight: '600', color: CORES.texto, marginBottom: 6 },
  seletor: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: CORES.borda, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16,
  },
  textoSeletor: { fontSize: 16, color: CORES.texto },
  dica: { fontSize: 13, color: CORES.textoSecundario, marginTop: -10, marginBottom: 16 },
  cabecalhoLista: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 20, borderBottomWidth: 1, borderBottomColor: CORES.borda,
  },
  tituloLista: { fontSize: 18, fontWeight: '700', color: CORES.texto },
  fechar: { fontSize: 16, color: CORES.primaria, fontWeight: '600' },
  itemLista: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CORES.borda,
  },
  textoItem: { flex: 1, fontSize: 16, color: CORES.texto },
  siglaItem: { fontSize: 14, color: CORES.textoSecundario },
});
