// Aba "Ganhos" ("/ganhos"), só para quem oferece serviços: quanto o profissional
// tem a receber, quanto já recebeu e a conta de recebimento dele.
//
// O app NÃO tem carteira nem saque: quando o cliente confirma o serviço, a API
// manda a parte do profissional (já sem a taxa) para a conta de recebimento
// DELE, aberta no nome dele no Asaas (o intermediador de pagamento). Ele vê o
// saldo e transfere para o banco pelo site ou app do Asaas.
// Assim o dinheiro não fica "parado" no Home In Work, e o app não guarda chave Pix.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, View,
} from 'react-native';

import { abrirContaRecebimento, ErroDaApi, verGanhos } from '../../../api';
import Campo from '../../../componentes/Campo';
import Chip from '../../../componentes/Chip';
import GraficoMeses from '../../../componentes/GraficoMeses';
import RelatorioDoMes from '../../../componentes/RelatorioDoMes';
import { CORES } from '../../../config';
import { dataDaApi, formatarDataHora, formatarPreco, lerPreco } from '../../../formatar';
import { useSessao } from '../../../sessao';
import { useToqueNaAba } from '../../../toqueNaAba';

// Onde está o dinheiro de cada serviço pago
const SITUACAO = {
  a_receber: { texto: 'A receber', cor: CORES.douradoEscuro, icone: 'lock-closed-outline' },
  enviando: { texto: 'A caminho', cor: CORES.douradoEscuro, icone: 'time-outline' },
  recebido: { texto: 'Na sua conta', cor: CORES.primaria, icone: 'checkmark-circle-outline' },
  falhou: { texto: 'Tentando de novo', cor: CORES.erro, icone: 'refresh-outline' },
  verificar: { texto: 'Conferindo', cor: CORES.douradoEscuro, icone: 'search-outline' },
};

// O que a API manda -> nome que a pessoa entende
const TIPOS_EMPRESA = [
  { valor: 'MEI', texto: 'MEI' },
  { valor: 'INDIVIDUAL', texto: 'Empresário individual' },
  { valor: 'LIMITED', texto: 'Limitada (Ltda.)' },
  { valor: 'ASSOCIATION', texto: 'Associação' },
];

const soDigitos = (texto) => texto.replace(/\D/g, '');

// Máscaras enquanto digita: só para ficar fácil de ler (a API confere tudo de novo)
function mascaraDocumento(texto) {
  const d = soDigitos(texto).slice(0, 14);
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

function mascaraData(texto) {
  const d = soDigitos(texto).slice(0, 8);
  return d.replace(/(\d{2})(\d)/, '$1/$2').replace(/(\d{2})(\d)/, '$1/$2');
}

function mascaraCep(texto) {
  return soDigitos(texto).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');
}

// "20/05/1990" -> "1990-05-20" (o formato que a API entende); null se incompleta
function dataParaApi(texto) {
  const d = soDigitos(texto);
  if (d.length !== 8) return null;
  return `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`;
}

export default function TelaGanhos() {
  const { chamarLogado, usuario } = useSessao();
  const [ganhos, setGanhos] = useState(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);
  const [abrindoForm, setAbrindoForm] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setGanhos(await verGanhos(chamarLogado));
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar seus ganhos.');
    }
  }, [chamarLogado]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  // Tocar de novo na aba Ganhos: sobe ao topo e recarrega
  const rolagem = useRef(null);
  useToqueNaAba(rolagem, () => puxarParaAtualizar());

  async function puxarParaAtualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  if (erro && !ganhos) return <Text style={[estilos.erro, { margin: 24 }]}>{erro}</Text>;
  if (!ganhos) return <ActivityIndicator style={{ marginTop: 80 }} size="large" color={CORES.primaria} />;

  const conta = ganhos.conta_recebimento;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        ref={rolagem}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxarParaAtualizar} />}
      >
        {/* Conta de recebimento: vem primeiro quando ainda falta abrir (sem ela, nada chega) */}
        {conta.situacao === 'nao_cadastrada' ? (
          abrindoForm ? (
            <FormularioConta
              aoCancelar={() => setAbrindoForm(false)}
              aoAbrir={(nova) => { setAbrindoForm(false); setGanhos({ ...ganhos, conta_recebimento: nova }); }}
            />
          ) : (
            <View style={[estilos.cartao, estilos.convite]}>
              <Ionicons name="wallet-outline" size={28} color={CORES.primaria} />
              <Text style={estilos.titulo}>Abra sua conta de recebimento</Text>
              <Text style={estilos.texto}>
                É uma conta no seu nome no Asaas, o intermediador de pagamento do app. Quando o cliente
                confirma o serviço, o dinheiro cai nela, e você transfere para o seu banco quando quiser.
              </Text>
              {conta.exigida ? (
                <Text style={[estilos.texto, { fontWeight: '600' }]}>Sem ela, você ainda não consegue aceitar pedidos.</Text>
              ) : null}
              <Pressable
                style={({ pressed }) => [estilos.botao, { alignSelf: 'stretch', marginTop: 8 }, pressed && { opacity: 0.8 }]}
                onPress={() => setAbrindoForm(true)}
                accessibilityRole="button"
              >
                <Text style={estilos.textoBotao}>Abrir conta de recebimento</Text>
              </Pressable>
            </View>
          )
        ) : null}

        {/* Resumo */}
        <View style={estilos.cartao}>
          <Text style={estilos.rotulo}>Recebido neste mês</Text>
          <Text style={estilos.numeroGrande}>{formatarPreco(ganhos.recebido_no_mes)}</Text>
          <Text style={estilos.texto}>
            A receber: <Text style={{ fontWeight: '700' }}>{formatarPreco(ganhos.a_receber)}</Text>
            {' · já pago pelo cliente, guardado até ele confirmar o serviço'}
          </Text>
          <GraficoMeses meses={ganhos.meses} />
          <Text style={[estilos.cinzaPequeno, { textAlign: 'center' }]}>
            Ganhos dos serviços concluídos em cada mês, já sem a taxa do app
          </Text>
        </View>

        {/* Situação da conta, depois de aberta */}
        {conta.situacao !== 'nao_cadastrada' ? <SituacaoDaConta situacao={conta.situacao} email={usuario.email} /> : null}

        {/* Relatório do mês em PDF ou planilha (MEI, Carnê-Leão, contador) */}
        <RelatorioDoMes />

        {/* Cada serviço pago */}
        <View style={estilos.cartao}>
          <Text style={estilos.titulo}>Serviços pagos</Text>
          {ganhos.repasses.length === 0 ? (
            <Text style={estilos.texto}>
              Quando um cliente pagar um serviço seu, ele aparece aqui, com o valor, a taxa e quanto fica para você.
            </Text>
          ) : ganhos.repasses.map((r, i) => {
            const st = SITUACAO[r.situacao] ?? SITUACAO.a_receber;
            return (
              <View key={r.pedido_id} style={[estilos.repasse, i > 0 && estilos.separador]}>
                <Ionicons name={st.icone} size={22} color={st.cor} />
                <View style={{ flex: 1, marginLeft: 10, gap: 1 }}>
                  <Text style={estilos.textoForte} numberOfLines={1}>{r.servico}</Text>
                  <Text style={estilos.cinzaPequeno}>{formatarDataHora(r.data_servico)}</Text>
                  <Text style={estilos.cinzaPequeno}>
                    {formatarPreco(r.valor)} − taxa {formatarPreco(r.valor_taxa)}
                  </Text>
                  {r.recebido_em ? (
                    <Text style={estilos.cinzaPequeno}>Caiu em {formatarDataHora(dataDaApi(r.recebido_em))}</Text>
                  ) : null}
                </View>
                <View style={estilos.colunaValor}>
                  <Text style={estilos.textoForte}>{formatarPreco(r.valor_prestador)}</Text>
                  <Text style={[estilos.status, { color: st.cor }]}>{st.texto}</Text>
                </View>
              </View>
            );
          })}
        </View>
        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Depois de aberta: em análise, ativa ou com pendência
function SituacaoDaConta({ situacao, email }) {
  const textos = {
    em_analise: {
      icone: 'hourglass-outline', cor: CORES.douradoEscuro, titulo: 'Conta em análise',
      texto: `O Asaas mandou um e-mail para ${email}. Crie sua senha lá e envie os documentos que ele pedir. `
        + 'Você já pode aceitar pedidos: o dinheiro fica guardado na conta até a análise terminar.',
    },
    aprovada: {
      icone: 'checkmark-circle', cor: CORES.primaria, titulo: 'Conta de recebimento ativa',
      texto: 'Os serviços confirmados caem nela. Veja o saldo e transfira para o seu banco no site ou no app do Asaas.',
    },
    recusada: {
      icone: 'alert-circle', cor: CORES.erro, titulo: 'A conta tem uma pendência',
      texto: `O Asaas pediu ajustes no cadastro. Confira o e-mail que ele mandou para ${email}.`,
    },
  }[situacao];
  if (!textos) return null;
  return (
    <View style={[estilos.cartao, estilos.linha, { alignItems: 'flex-start' }]}>
      <Ionicons name={textos.icone} size={24} color={textos.cor} />
      <View style={{ flex: 1, marginLeft: 10, gap: 2 }}>
        <Text style={estilos.rotulo}>{textos.titulo}</Text>
        <Text style={estilos.texto}>{textos.texto}</Text>
      </View>
    </View>
  );
}

// O cadastro que o Asaas exige. Os dados passam pela API direto para o Asaas:
// o Home In Work não guarda CPF, nascimento, renda nem endereço.
function FormularioConta({ aoCancelar, aoAbrir }) {
  const { chamarLogado } = useSessao();
  const [documento, setDocumento] = useState('');
  const [nascimento, setNascimento] = useState('');
  const [tipoEmpresa, setTipoEmpresa] = useState('MEI');
  const [renda, setRenda] = useState('');
  const [cep, setCep] = useState('');
  const [endereco, setEndereco] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const ehEmpresa = soDigitos(documento).length > 11;

  async function enviar() {
    setErro('');
    const digitos = soDigitos(documento);
    if (digitos.length !== 11 && digitos.length !== 14) return setErro('Digite seu CPF (11 números) ou CNPJ (14 números).');
    const dataApi = ehEmpresa ? null : dataParaApi(nascimento);
    if (!ehEmpresa && !dataApi) return setErro('Digite a data de nascimento, ex.: 20/05/1990.');
    const rendaApi = lerPreco(renda);
    if (!rendaApi || Number(rendaApi) <= 0) return setErro('Digite quanto você ganha por mês, mais ou menos.');
    if (soDigitos(cep).length !== 8) return setErro('Digite o CEP com 8 números.');
    if (!endereco.trim() || !numero.trim() || !bairro.trim()) return setErro('Preencha rua, número e bairro.');
    if (!senha) return setErro('Digite sua senha para confirmar.');
    setEnviando(true);
    try {
      const nova = await abrirContaRecebimento(chamarLogado, {
        cpf_cnpj: digitos,
        data_nascimento: dataApi,
        tipo_empresa: ehEmpresa ? tipoEmpresa : null,
        renda_mensal: rendaApi,
        cep: soDigitos(cep),
        endereco: endereco.trim(),
        numero: numero.trim(),
        complemento: complemento.trim() || null,
        bairro: bairro.trim(),
        senha,
      });
      aoAbrir(nova);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir a conta agora.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={estilos.cartao}>
      <Text style={estilos.titulo}>Conta de recebimento</Text>
      <Text style={[estilos.texto, { marginBottom: 14 }]}>
        O Asaas pede estes dados para abrir uma conta no seu nome (é lei para contas de pagamento).
        Eles vão direto para o Asaas: o Home In Work não guarda.
      </Text>
      <Campo
        rotulo="CPF ou CNPJ"
        valor={documento}
        aoMudar={(t) => setDocumento(mascaraDocumento(t))}
        keyboardType="number-pad"
        placeholder="000.000.000-00"
      />
      {ehEmpresa ? (
        <>
          <Text style={estilos.rotulo}>Tipo da empresa</Text>
          <View style={estilos.chips}>
            {TIPOS_EMPRESA.map((t) => (
              <Chip key={t.valor} texto={t.texto} ativo={tipoEmpresa === t.valor} onPress={() => setTipoEmpresa(t.valor)} />
            ))}
          </View>
        </>
      ) : (
        <Campo
          rotulo="Data de nascimento"
          valor={nascimento}
          aoMudar={(t) => setNascimento(mascaraData(t))}
          keyboardType="number-pad"
          placeholder="20/05/1990"
        />
      )}
      <Campo
        rotulo={ehEmpresa ? 'Faturamento por mês (R$)' : 'Renda por mês (R$), mais ou menos'}
        valor={renda}
        aoMudar={setRenda}
        keyboardType="decimal-pad"
        placeholder="0,00"
      />
      <Campo rotulo="CEP" valor={cep} aoMudar={(t) => setCep(mascaraCep(t))} keyboardType="number-pad" placeholder="00000-000" />
      <Campo rotulo="Rua" valor={endereco} aoMudar={setEndereco} placeholder="Rua, avenida..." />
      <View style={estilos.linha}>
        <View style={{ flex: 1 }}>
          <Campo rotulo="Número" valor={numero} aoMudar={setNumero} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 2, marginLeft: 10 }}>
          <Campo rotulo="Complemento (opcional)" valor={complemento} aoMudar={setComplemento} placeholder="Apto, bloco..." />
        </View>
      </View>
      <Campo rotulo="Bairro" valor={bairro} aoMudar={setBairro} />
      {/* A senha protege contra quem pegar o celular destravado e tentar abrir
          uma conta em nome do profissional */}
      <Campo rotulo="Sua senha do app (para confirmar)" valor={senha} aoMudar={setSenha} secureTextEntry textContentType="password" autoCapitalize="none" />
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      <View style={estilos.linha}>
        <Pressable
          style={({ pressed }) => [estilos.botaoSecundario, pressed && { opacity: 0.7 }]}
          onPress={aoCancelar}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotaoSecundario}>Cancelar</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [estilos.botao, { flex: 1, marginLeft: 10 }, (pressed || enviando) && { opacity: 0.7 }]}
          onPress={enviar}
          disabled={enviando}
          accessibilityRole="button"
        >
          {enviando ? <ActivityIndicator color={CORES.sobreCor} /> : <Text style={estilos.textoBotao}>Abrir conta</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: 20, gap: 12, paddingBottom: 40 },
  cartao: { backgroundColor: CORES.cartao, borderRadius: 12, borderWidth: 1, borderColor: CORES.borda, padding: 14, gap: 4 },
  convite: { backgroundColor: CORES.primariaClara, alignItems: 'center', gap: 6 },
  linha: { flexDirection: 'row', alignItems: 'center' },
  rotulo: { fontSize: 14, fontWeight: '600', color: CORES.texto, marginBottom: 4 },
  titulo: { fontSize: 16, fontWeight: '700', color: CORES.texto, marginBottom: 4 },
  numeroGrande: { fontSize: 32, fontWeight: '700', color: CORES.primaria },
  texto: { fontSize: 14, color: CORES.textoSecundario, lineHeight: 20 },
  cinzaPequeno: { fontSize: 12, color: CORES.textoSecundario },
  textoForte: { fontSize: 15, fontWeight: '600', color: CORES.texto },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  erro: { color: CORES.erro, marginBottom: 12 },
  botao: { backgroundColor: CORES.primaria, borderRadius: 12, paddingVertical: 15, paddingHorizontal: 12, alignItems: 'center' },
  textoBotao: { color: CORES.sobreCor, fontSize: 16, fontWeight: '600' },
  botaoSecundario: { borderRadius: 12, paddingVertical: 15, paddingHorizontal: 18, borderWidth: 1, borderColor: CORES.borda },
  textoBotaoSecundario: { color: CORES.texto, fontSize: 16, fontWeight: '600' },
  repasse: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  separador: { borderTopWidth: 1, borderTopColor: CORES.borda },
  colunaValor: { alignItems: 'flex-end', marginLeft: 10, flexShrink: 0 },
  status: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});
