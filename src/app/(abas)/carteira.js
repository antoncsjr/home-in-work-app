// Aba "Carteira" ("/carteira"), só para quem oferece serviços: onde o profissional recebe o dinheiro.
// Quando o cliente confirma o serviço, o valor sai de "A receber" e entra no
// saldo; daqui ele saca por Pix para a chave que cadastrou.
// O saldo é sempre calculado pela API (nunca guardado no app), então o que
// aparece aqui é o que a API diz que pode ser sacado.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, View,
} from 'react-native';

import {
  ErroDaApi, removerChavePix, sacar, salvarChavePix, verCarteira,
} from '../../api';
import Campo from '../../componentes/Campo';
import Chip from '../../componentes/Chip';
import { CORES } from '../../config';
import { dataDaApi, formatarDataHora, formatarPreco, lerPreco } from '../../formatar';
import { useSessao } from '../../sessao';

// Os mesmos tipos de chave que a API aceita
const TIPOS = [
  { valor: 'cpf', texto: 'CPF', teclado: 'number-pad', exemplo: '000.000.000-00' },
  { valor: 'cnpj', texto: 'CNPJ', teclado: 'number-pad', exemplo: '00.000.000/0000-00' },
  { valor: 'email', texto: 'E-mail', teclado: 'email-address', exemplo: 'voce@email.com' },
  { valor: 'telefone', texto: 'Celular', teclado: 'phone-pad', exemplo: '(11) 91234-5678' },
  { valor: 'aleatoria', texto: 'Aleatória', teclado: 'default', exemplo: 'código que o banco gerou' },
];

const NOME_DO_TIPO = Object.fromEntries(TIPOS.map((t) => [t.valor, t.texto]));

const STATUS = {
  solicitado: { texto: 'Enviando', cor: CORES.douradoEscuro, icone: 'time-outline' },
  pago: { texto: 'Pago', cor: CORES.primaria, icone: 'checkmark-circle-outline' },
  falhou: { texto: 'Não foi enviado', cor: CORES.erro, icone: 'close-circle-outline' },
};

// 150.5 -> "150,50" (para deixar o campo do saque já preenchido)
function paraCampo(valor) {
  return Number(valor).toFixed(2).replace('.', ',');
}

export default function TelaCarteira() {
  const { chamarLogado } = useSessao();
  const [carteira, setCarteira] = useState(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);

  // Formulário da chave Pix (aberto quando não há chave ou ao tocar em "Trocar")
  const [editandoPix, setEditandoPix] = useState(false);
  const [tipo, setTipo] = useState('cpf');
  const [chave, setChave] = useState('');
  const [senha, setSenha] = useState('');
  const [salvandoPix, setSalvandoPix] = useState(false);
  const [erroPix, setErroPix] = useState('');

  // Saque
  const [valor, setValor] = useState('');
  const [sacando, setSacando] = useState(false);
  const [erroSaque, setErroSaque] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const nova = await verCarteira(chamarLogado);
      setCarteira(nova);
      // Já sugere sacar tudo: é o que a maioria quer fazer
      setValor(Number(nova.saldo_disponivel) > 0 ? paraCampo(nova.saldo_disponivel) : '');
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a carteira.');
    }
  }, [chamarLogado]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  async function puxarParaAtualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  async function guardarPix() {
    setErroPix('');
    if (!chave.trim()) return setErroPix('Digite a chave Pix.');
    if (!senha) return setErroPix('Digite sua senha para confirmar.');
    setSalvandoPix(true);
    try {
      setCarteira(await salvarChavePix(chamarLogado, tipo, chave.trim(), senha));
      setEditandoPix(false);
      setChave('');
      setSenha('');
    } catch (e) {
      setErroPix(e instanceof ErroDaApi ? e.message : 'Não foi possível salvar a chave.');
    } finally {
      setSalvandoPix(false);
    }
  }

  function tirarPix() {
    Alert.alert('Remover chave Pix?', 'Sem chave você não consegue sacar até cadastrar outra.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            await removerChavePix(chamarLogado);
            await carregar();
          } catch (e) {
            setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível remover a chave.');
          }
        },
      },
    ]);
  }

  async function fazerSaque() {
    setErroSaque('');
    const lido = lerPreco(valor);
    if (!lido || Number(lido) <= 0) return setErroSaque('Digite um valor válido.');
    setSacando(true);
    try {
      const nova = await sacar(chamarLogado, lido);
      setCarteira(nova);
      // Sobrou saldo? O campo já mostra o resto, para sacar de uma vez se quiser
      setValor(Number(nova.saldo_disponivel) > 0 ? paraCampo(nova.saldo_disponivel) : '');
      Alert.alert('Saque enviado', `O Pix de ${formatarPreco(lido)} foi enviado para a sua chave.`);
    } catch (e) {
      setErroSaque(e instanceof ErroDaApi ? e.message : 'Não foi possível sacar.');
    } finally {
      setSacando(false);
    }
  }

  if (erro && !carteira) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!carteira) return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;

  const saldo = Number(carteira.saldo_disponivel);
  const tipoEscolhido = TIPOS.find((t) => t.valor === tipo);
  const mostrarFormPix = editandoPix || !carteira.pix;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxarParaAtualizar} />}
      >
        {/* Saldo */}
        <View style={estilos.cartao}>
          <Text style={estilos.rotulo}>Disponível para sacar</Text>
          <Text style={estilos.numeroGrande}>{formatarPreco(carteira.saldo_disponivel)}</Text>
          <Text style={estilos.cinza}>
            A receber: {formatarPreco(carteira.a_receber)} · entra aqui quando o cliente confirmar o serviço
          </Text>
          {Number(carteira.total_sacado) > 0 ? (
            <Text style={estilos.cinza}>Já sacado: {formatarPreco(carteira.total_sacado)}</Text>
          ) : null}
        </View>

        {/* Chave Pix */}
        <View style={estilos.cartao}>
          <Text style={estilos.titulo}>Chave Pix para receber</Text>
          {carteira.pix && !editandoPix ? (
            <View style={[estilos.linha, { marginTop: 6 }]}>
              <Ionicons name="key-outline" size={20} color={CORES.primaria} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={estilos.textoChave}>{carteira.pix.chave_mascarada}</Text>
                <Text style={estilos.cinzaPequeno}>{NOME_DO_TIPO[carteira.pix.tipo] ?? carteira.pix.tipo}</Text>
              </View>
              <Pressable onPress={() => setEditandoPix(true)} accessibilityRole="button" hitSlop={8}>
                <Text style={estilos.link}>Trocar</Text>
              </Pressable>
              <Pressable onPress={tirarPix} accessibilityRole="button" hitSlop={8} style={{ marginLeft: 16 }}>
                <Text style={[estilos.link, { color: CORES.erro }]}>Remover</Text>
              </Pressable>
            </View>
          ) : null}

          {mostrarFormPix ? (
            <View style={{ marginTop: 8 }}>
              <View style={estilos.chips}>
                {TIPOS.map((t) => (
                  <Chip key={t.valor} texto={t.texto} ativo={tipo === t.valor} onPress={() => setTipo(t.valor)} />
                ))}
              </View>
              <Campo
                rotulo="Chave"
                valor={chave}
                aoMudar={setChave}
                placeholder={tipoEscolhido.exemplo}
                keyboardType={tipoEscolhido.teclado}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {/* A senha protege contra quem pegar o celular desbloqueado e tentar
                  trocar a chave para receber o dinheiro no lugar do profissional */}
              <Campo rotulo="Sua senha (para confirmar)" valor={senha} aoMudar={setSenha} secureTextEntry textContentType="password" autoCapitalize="none" />
              <Text style={estilos.dica}>
                A chave precisa estar no seu nome. Por segurança ela aparece escondida no app.
              </Text>
              {erroPix ? <Text style={estilos.erro}>{erroPix}</Text> : null}
              <View style={estilos.linha}>
                {carteira.pix ? (
                  <Pressable
                    style={({ pressed }) => [estilos.botaoSecundario, pressed && { opacity: 0.7 }]}
                    onPress={() => { setEditandoPix(false); setErroPix(''); setSenha(''); }}
                    accessibilityRole="button"
                  >
                    <Text style={estilos.textoBotaoSecundario}>Cancelar</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  style={({ pressed }) => [estilos.botao, { flex: 1 }, (pressed || salvandoPix) && { opacity: 0.7 }]}
                  onPress={guardarPix}
                  disabled={salvandoPix}
                  accessibilityRole="button"
                >
                  {salvandoPix ? <ActivityIndicator color={CORES.sobreCor} />
                    : <Text style={estilos.textoBotao}>Salvar chave</Text>}
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {/* Sacar */}
        {carteira.pix && !editandoPix ? (
          <View style={estilos.cartao}>
            <Text style={estilos.titulo}>Sacar</Text>
            {saldo > 0 ? (
              <>
                <Campo
                  rotulo="Valor (R$)"
                  valor={valor}
                  aoMudar={setValor}
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                />
                <Text style={estilos.dica}>
                  Mínimo de {formatarPreco(carteira.saque_minimo)} por saque (ou o saldo todo, se for menos). O Pix cai na hora.
                </Text>
                {erroSaque ? <Text style={estilos.erro}>{erroSaque}</Text> : null}
                <Pressable
                  style={({ pressed }) => [estilos.botao, (pressed || sacando) && { opacity: 0.7 }]}
                  onPress={fazerSaque}
                  disabled={sacando}
                  accessibilityRole="button"
                >
                  {sacando ? <ActivityIndicator color={CORES.sobreCor} />
                    : <Text style={estilos.textoBotao}>Sacar para {carteira.pix.chave_mascarada}</Text>}
                </Pressable>
              </>
            ) : (
              <Text style={estilos.cinza}>
                Sem saldo para sacar agora. O dinheiro entra aqui quando o cliente confirma que o serviço foi feito.
              </Text>
            )}
          </View>
        ) : null}

        {/* Histórico */}
        {carteira.saques.length > 0 ? (
          <View style={estilos.cartao}>
            <Text style={estilos.titulo}>Seus saques</Text>
            {carteira.saques.map((s, i) => {
              const st = STATUS[s.status] ?? STATUS.solicitado;
              return (
                <View key={s.id} style={[estilos.saque, i > 0 && estilos.separador]}>
                  <Ionicons name={st.icone} size={22} color={st.cor} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={estilos.textoChave}>{formatarPreco(s.valor)}</Text>
                    <Text style={estilos.cinzaPequeno}>
                      {formatarDataHora(dataDaApi(s.criado_em))} · {s.chave_mascarada}
                    </Text>
                    {s.motivo_falha ? (
                      <Text style={[estilos.cinzaPequeno, { color: s.status === 'falhou' ? CORES.erro : CORES.textoSecundario }]}>
                        {s.status === 'falhou' ? `${s.motivo_falha.replace(/\.$/, '')}. O valor voltou para a carteira.` : s.motivo_falha}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[estilos.status, { color: st.cor }]}>{st.texto}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, gap: 12, paddingBottom: 40 },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 4 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto },
  titulo: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginBottom: 4 },
  numeroGrande: { fontSize: 32, fontWeight: '700', color: CORES.primaria },
  cinza: { fontSize: 13, color: CORES.textoSecundario, lineHeight: 19 },
  cinzaPequeno: { fontSize: 12, color: CORES.textoSecundario },
  textoChave: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  link: { fontSize: 14, fontWeight: '600', color: CORES.primaria },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  dica: { fontSize: 13, color: CORES.textoSecundario, marginBottom: 12, lineHeight: 19 },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 15, paddingHorizontal: 12, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  botaoSecundario: { borderRadius: 12, paddingVertical: 15, paddingHorizontal: 18, borderWidth: 1, borderColor: CORES.borda },
  textoBotaoSecundario: { color: CORES.texto, fontSize: 16, fontWeight: '600' },
  saque: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  separador: { borderTopWidth: 1, borderTopColor: CORES.borda },
  status: { fontSize: 13, fontWeight: '600' },
});
