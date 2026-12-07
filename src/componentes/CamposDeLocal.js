// Estado + cidade + telefone: os 3 dados OBRIGATÓRIOS da conta.
// Usado no cadastro, em "Complete seu cadastro" e em "Dados pessoais".
//
// Por que são obrigatórios:
//   - quem oferece serviços é encontrado pela cidade (filtro da busca e Início);
//   - quem contrata precisa mostrar de onde está pedindo, para o prestador
//     saber se consegue ir até lá ANTES de aceitar.
// O endereço completo NÃO é pedido aqui: ele vai no próprio pedido, quando precisa.
//
// Estado e cidade são escolhidos em LISTAS (a de cidades é a oficial do IBGE):
// assim nunca chega "pe", "Pern." ou "sao paulo" misturados, e os filtros
// por cidade e estado funcionam sempre.
import { StyleSheet, Text, View } from 'react-native';

import { CORES } from '../config';
import { formatarTelefone, soDigitosDoTelefone } from '../formatar';
import Campo from './Campo';
import { SeletorCidade, SeletorEstado } from './Seletores';

// Confere no app para responder na hora. A API confere tudo DE NOVO.
export function problemaNoLocal({ uf, cidade, telefone }) {
  if (!uf) return 'Escolha seu estado.';
  if (!cidade.trim()) return 'Escolha sua cidade.';
  const digitos = soDigitosDoTelefone(telefone);
  if (digitos.length < 10) return 'Confira o telefone: DDD + número. Ex.: (11) 99999-0000';
  return null;
}

// O que vai para a API (telefone só com números)
export function dadosDoLocal({ uf, cidade, telefone }) {
  return { uf, cidade: cidade.trim(), telefone: soDigitosDoTelefone(telefone) };
}

export default function CamposDeLocal({ uf, setUf, cidade, setCidade, telefone, setTelefone }) {
  // Trocou de estado? A cidade escolhida era do estado ANTERIOR, então sai.
  // (Exceção: conta antiga sem estado, que já tinha a cidade: ela fica, e a
  // API confere se existe no estado escolhido.)
  function escolherEstado(novo) {
    if (uf && novo !== uf) setCidade('');
    setUf(novo);
  }

  return (
    <View>
      <SeletorEstado uf={uf} aoEscolher={escolherEstado} />
      <SeletorCidade uf={uf} cidade={cidade} aoEscolher={setCidade} />
      <Text style={estilos.dica}>
        Quem oferece serviços é encontrado pela cidade. Quem contrata mostra ao profissional de onde está pedindo.
      </Text>

      <Campo
        rotulo="Telefone / WhatsApp"
        // A máscara é só visual: guardamos só os números e mostramos formatado
        valor={formatarTelefone(telefone)}
        aoMudar={(texto) => setTelefone(soDigitosDoTelefone(texto))}
        keyboardType="phone-pad"
        placeholder="Informe seu DDD + número de telefone"
        textContentType="telephoneNumber"
        autoComplete="tel"
      />
      <Text style={estilos.dica}>Só aparece para quem tiver um pedido com você.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  dica: { fontSize: 13, color: CORES.textoSecundario, marginTop: -10, marginBottom: 16 },
});
